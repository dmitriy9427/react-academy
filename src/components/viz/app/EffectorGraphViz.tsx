import { useEffect, useState, useSyncExternalStore } from 'react';
import { combine, createEffect, createEvent, createStore, sample } from 'effector';
import { inspect, type Message } from 'effector/inspect';
import { createApi } from '../../../engine/academy-api';

/*
 * Волна в графе на настоящем Effector: `queryChanged`/`pageChanged` → `$query`, `$page` → `combine` `$filters` →
 * `sample` → `searchFx` (настоящий фейковый API песочницы, те же товары, что в задачах урока) → `searchFx.done` →
 * `sample` с `filter: isLatest` → `$result`. Порядок шагов берётся у самого Effector: `inspect` сообщает о каждом
 * вычисленном узле в том порядке, в каком ядро их выполнило; узлы узнаём по `graphite.id` (у `sample` — по имени),
 * чужие юниты страницы отбрасываются. Решение `filter` — сама функция `filter` из графа. Шаги проигрываются по очереди
 * с паузой, чтобы волну было видно глазом; значения на узлах — из сообщений `inspect`, а не из своей копии логики.
 */

type NodeKey = 'qEv' | 'pEv' | 'query' | 'page' | 'filters' | 'run' | 'fx' | 'done' | 'latest' | 'result';
type Verdict = 'pass' | 'drop' | 'unguarded';
interface Filters {
  q: string;
  page: number;
}
interface Found {
  n: number;
  q: string;
  page: number;
  total: number;
  titles: string[];
}
interface Req {
  n: number;
  q: string;
  page: number;
  delay: number;
  status: 'flying' | 'arrived' | Verdict;
}
interface Step {
  node: NodeKey | 'inFlight';
  value: unknown;
  verdict?: Verdict;
  /** Для вызова эффекта: задержка ответа, посчитанная в момент вызова. */
  delay?: number;
  /** Для хранилища: `false`, пока за его сообщением не пришло `updates` (inspect сообщает и о «том же» значении). */
  changed?: boolean;
}
interface Cfg {
  mixed: boolean;
  guard: boolean;
}

const STEP_MS = 220;
const NORMAL_MS = 600;
/** «Вперемешку»: короткий запрос сервер считает долго, длинный — быстро (как `lag` в задаче raceBug). */
const lag = (cfg: Cfg, f: Filters) => (cfg.mixed && f.q.trim().length <= 2 ? 2400 : NORMAL_MS);

const ROOTS: NodeKey[] = ['qEv', 'pEv', 'done'];
const NAME: Record<NodeKey, string> = {
  qEv: 'queryChanged',
  pEv: 'pageChanged',
  query: '$query',
  page: '$page',
  filters: '$filters',
  run: 'sample',
  fx: 'searchFx',
  done: 'searchFx.done',
  latest: 'sample + filter',
  result: '$result',
};

// ── модель: обычный граф Effector, как в уроке ──────────────────────────────────────────
/** Id узла ядра: его же присылает inspect в `message.id` (поле `graphite` есть у каждого юнита, но не в типах). */
const idOf = (unit: unknown) => (unit as { graphite: { id: string } }).graphite.id;

function createModel(cfg: Cfg, onFilter: (n: number, verdict: Verdict) => void) {
  const api = createApi({ delay: NORMAL_MS });
  let calls = 0;
  const queryChanged = createEvent<string>({ name: 'queryChanged' });
  const pageChanged = createEvent<number>({ name: 'pageChanged' });
  const $query = createStore('', { name: '$query' }).on(queryChanged, (_, q) => q);
  const $page = createStore(1, { name: '$page' })
    .on(pageChanged, (_, n) => Math.max(1, n))
    .reset(queryChanged);
  const $filters = combine({ q: $query, page: $page });
  const searchFx = createEffect<Filters, Found>({
    name: 'searchFx',
    handler: async (f) => {
      const n = ++calls;
      const res = await api.products.list({ q: f.q, page: f.page, pageSize: 6 }, { delay: lag(cfg, f) });
      return { n, q: f.q, page: f.page, total: res.total, titles: res.items.map((i) => i.title) };
    },
  });
  const $result = createStore<Found | null>(null, { name: '$result' });

  sample({ clock: $filters, target: searchFx, name: 'egv runSearch' });
  sample({
    clock: searchFx.done,
    source: $filters,
    filter: (now, { params, result }) => {
      const fresh = now.q === params.q && now.page === params.page;
      const pass = fresh || !cfg.guard;
      onFilter(result.n, fresh ? 'pass' : pass ? 'unguarded' : 'drop');
      return pass;
    },
    fn: (_, { result }) => result,
    target: $result,
    name: 'egv keepLatest',
  });

  const ids = new Map<string, NodeKey | 'inFlight'>([
    [idOf(queryChanged), 'qEv'],
    [idOf(pageChanged), 'pEv'],
    [idOf($query), 'query'],
    [idOf($page), 'page'],
    [idOf($filters), 'filters'],
    [idOf(searchFx), 'fx'],
    [idOf(searchFx.inFlight), 'inFlight'],
    [idOf(searchFx.done), 'done'],
    [idOf($result), 'result'],
  ]);
  /** `store.updates` срабатывает только при настоящем изменении — по нему отличаем «пересчитал» от «изменил». */
  const updates = new Map<string, NodeKey>([
    [idOf($query.updates), 'query'],
    [idOf($page.updates), 'page'],
    [idOf($filters.updates), 'filters'],
    [idOf($result.updates), 'result'],
  ]);
  /** Узел схемы по сообщению inspect; `null` — служебный узел или чужой юнит страницы. */
  const nodeOf = (m: Message): NodeKey | 'inFlight' | null => {
    if (m.kind === 'sample') return m.name === 'egv runSearch' ? 'run' : null; // keepLatest показываем по filter
    return ids.get(m.id) ?? null;
  };
  const updatedStore = (m: Message) => updates.get(m.id) ?? null;
  return { queryChanged, pageChanged, nodeOf, updatedStore };
}

// ── проигрыватель волны: внешний стор для схемы ─────────────────────────────────────────
class Player {
  lit: NodeKey[] = [];
  /** Хранилища этой волны, которые пересчитались в то же значение. */
  same = new Set<NodeKey>();
  verdict: Verdict | null = null;
  /** Начальные значения хранилищ — те, с которыми они созданы в модели. */
  values: Partial<Record<NodeKey, string>> = { query: '""', page: '1', filters: '{q:"",page:1}', result: 'null' };
  inFlight = 0;
  result: Found | null = null;
  query = '';
  reqs: Req[] = [];
  log: string[] = [];
  version = 0;
  private queue: Step[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<() => void>();

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  push(step: Step) {
    this.queue.push(step);
    if (!this.timer) this.timer = setTimeout(this.tick, 0);
  }
  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }
  private tick = () => {
    this.timer = null;
    let step = this.queue.shift();
    while (step && step.node === 'inFlight') {
      this.inFlight = step.value as number; // служебный шаг — без паузы
      step = this.queue.shift();
    }
    if (step) this.apply(step as Step & { node: NodeKey });
    this.version++;
    this.listeners.forEach((fn) => fn());
    if (this.queue.length) this.timer = setTimeout(this.tick, STEP_MS);
  };
  private apply({ node, value, verdict, delay, changed }: Step & { node: NodeKey }) {
    if (ROOTS.includes(node)) {
      this.lit = [];
      this.same = new Set();
      this.verdict = null;
      this.log = [...this.log.slice(-5), ''];
    }
    this.lit.push(node);
    let text = '';
    if (node === 'qEv') text = `("${value}")`;
    else if (node === 'pEv') text = `(${value})`;
    else if (node === 'query') {
      this.query = value as string;
      text = `"${value}"`;
    } else if (node === 'page') text = String(value);
    else if (node === 'filters') {
      const f = value as Filters;
      text = `{q:"${f.q}",page:${f.page}}`;
    } else if (node === 'run') text = '→ searchFx';
    else if (node === 'fx') {
      const f = value as Filters;
      const n = this.reqs.length + 1;
      this.reqs = [...this.reqs, { n, q: f.q, page: f.page, delay: delay ?? NORMAL_MS, status: 'flying' }];
      text = `вызов №${n}`;
    } else if (node === 'done') {
      const r = (value as { result: Found }).result;
      this.setReq(r.n, 'arrived');
      text = `№${r.n} «${r.q}»: ${r.total} шт.`;
    } else if (node === 'latest') {
      const n = value as number;
      this.verdict = verdict!;
      this.setReq(n, verdict!);
      text = verdict === 'pass' ? `пропустил №${n}` : verdict === 'drop' ? `выбросил №${n}` : `filter выкл.: №${n}`;
    } else if (node === 'result') {
      this.result = value as Found;
      text = `«${this.result.q}» с.${this.result.page}: ${this.result.total}`;
    }
    if (changed === false) this.same.add(node);
    this.values[node] = changed === false ? `${text} (то же)` : text;
    const head = this.log.length - 1;
    const part = node === 'latest' ? `sample filter → ${VERDICT[verdict!]}` : `${NAME[node]}${node === 'run' ? '' : ' ' + text}${changed === false ? ' (не изменилось)' : ''}`;
    this.log[head] = this.log[head] ? `${this.log[head]} → ${part}` : part;
  }
  private setReq(n: number, status: Req['status']) {
    this.reqs = this.reqs.map((r) => (r.n === n ? { ...r, status } : r));
  }
}
const VERDICT: Record<Verdict, string> = {
  pass: 'пропустил (ответ на текущие фильтры)',
  drop: 'выбросил (ответ на старые фильтры)',
  unguarded: 'пропустил старый ответ (filter выключен)',
};

// ── схема ───────────────────────────────────────────────────────────────────────────────
const W = 120;
const H = 46;
const POS: Record<NodeKey, { x: number; y: number; w?: number; shape: 'event' | 'store' | 'derived' | 'sample' | 'fx' }> = {
  qEv: { x: 10, y: 14, shape: 'event' },
  pEv: { x: 10, y: 84, shape: 'event' },
  query: { x: 165, y: 14, shape: 'store' },
  page: { x: 165, y: 84, shape: 'store' },
  filters: { x: 305, y: 49, w: 140, shape: 'derived' },
  run: { x: 475, y: 49, shape: 'sample' },
  fx: { x: 630, y: 49, shape: 'fx' },
  done: { x: 615, y: 176, w: 135, shape: 'event' },
  latest: { x: 385, y: 176, w: 170, shape: 'sample' },
  result: { x: 165, y: 176, shape: 'store' },
};
const wOf = (k: NodeKey) => POS[k].w ?? W;
type Side = 'l' | 'r' | 't' | 'b';
const at = (k: NodeKey, s: Side): [number, number] => {
  const { x, y } = POS[k];
  const w = wOf(k);
  return s === 'l' ? [x, y + H / 2] : s === 'r' ? [x + w, y + H / 2] : s === 't' ? [x + w / 2, y] : [x + w / 2, y + H];
};
interface Edge {
  from: NodeKey;
  to: NodeKey;
  a: Side;
  b: Side;
  label?: string;
  kind?: 'async' | 'read';
}
const EDGES: Edge[] = [
  { from: 'qEv', to: 'query', a: 'r', b: 'l', label: '.on' },
  { from: 'qEv', to: 'page', a: 'r', b: 'l', label: '.reset' },
  { from: 'pEv', to: 'page', a: 'r', b: 'l', label: '.on' },
  { from: 'query', to: 'filters', a: 'r', b: 'l' },
  { from: 'page', to: 'filters', a: 'r', b: 'l' },
  { from: 'filters', to: 'run', a: 'r', b: 'l', label: 'clock' },
  { from: 'run', to: 'fx', a: 'r', b: 'l', label: 'target' },
  { from: 'fx', to: 'done', a: 'b', b: 't', label: 'ответ сервера', kind: 'async' },
  { from: 'done', to: 'latest', a: 'l', b: 'r', label: 'clock' },
  { from: 'filters', to: 'latest', a: 'b', b: 't', label: 'source', kind: 'read' },
  { from: 'latest', to: 'result', a: 'l', b: 'r', label: 'target' },
];
const path = ([x1, y1]: [number, number], [x2, y2]: [number, number], vertical: boolean) =>
  vertical
    ? `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2}`
    : `M${x1},${y1} C${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y2} ${x2},${y2}`;
const clip = (s: string, w: number) => {
  const max = Math.floor((w - 16) / 6.7);
  return s.length > max ? s.slice(0, max - 1) + '…' : s;
};

function Diagram({ p }: { p: Player }) {
  useSyncExternalStore(p.subscribe, p.getVersion);
  const order = (k: NodeKey) => p.lit.indexOf(k);
  const current = p.lit[p.lit.length - 1];
  const edgeHot = (e: Edge) => {
    const j = order(e.to);
    if (j < 0) return false;
    if (e.kind === 'read' || e.kind === 'async') return true; // источник прочитан / ответ пришёл
    const i = order(e.from);
    return i >= 0 && i < j && !p.same.has(e.from) && !(e.to === 'result' && p.verdict === 'drop');
  };
  return (
    <div className="ag-scroll">
      <svg className="egv-svg" viewBox="0 0 760 236" role="img" aria-label="Граф модели поиска на Effector">
        <defs>
          <marker id="egv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead" />
          </marker>
          <marker id="egv-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead hot" />
          </marker>
        </defs>
        {EDGES.map((e) => {
          const s = at(e.from, e.a);
          const t = at(e.to, e.b);
          const hot = edgeHot(e);
          const vertical = e.a === 'b';
          const mx = (s[0] + t[0]) / 2;
          const my = (s[1] + t[1]) / 2;
          return (
            <g key={`${e.from}-${e.to}`}>
              <path
                d={path(s, t, vertical)}
                className={`ag-edge ${e.kind ? 'idle' : ''} ${hot ? 'hot' : ''}`}
                markerEnd={`url(#${hot ? 'egv-arrow-hot' : 'egv-arrow'})`}
              />
              {e.label && (
                <text
                  x={vertical ? mx - 6 : mx}
                  y={vertical ? my + 4 : my - 5}
                  textAnchor={vertical ? 'end' : 'middle'}
                  className="ag-note"
                >
                  {e.label}
                </text>
              )}
            </g>
          );
        })}
        {(Object.keys(POS) as NodeKey[]).map((k) => {
          const { x, y, shape } = POS[k];
          const w = wOf(k);
          const i = order(k);
          const cls =
            k === 'latest' && i >= 0 && p.verdict !== 'pass' ? 'changed' : k === current ? 'written' : i >= 0 ? 'recomputed' : '';
          return (
            <g key={k} className={`ag-node egv-${shape} ${cls} ${p.same.has(k) ? 'egv-same' : ''}`} transform={`translate(${x},${y})`}>
              <rect width={w} height={H} rx={shape === 'event' ? 16 : shape === 'sample' ? 2 : 6} />
              <text x={10} y={18} className="ag-name">
                {NAME[k]}
              </text>
              {i >= 0 && (
                <text x={w - 8} y={18} textAnchor="end" className="ag-runs">
                  #{i + 1}
                </text>
              )}
              {k === 'fx' && i < 0 && p.inFlight > 0 && (
                <text x={w - 8} y={18} textAnchor="end" className="ag-runs">
                  ⏳{p.inFlight}
                </text>
              )}
              <text x={10} y={36} className="ag-val">
                {clip(k === 'fx' && p.inFlight > 0 ? `в полёте: ${p.inFlight}` : (p.values[k] ?? '—'), w)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

const STATUS: Record<Req['status'], string> = {
  flying: 'летит…',
  arrived: 'пришёл',
  pass: 'принят',
  drop: 'выброшен filter-ом',
  unguarded: 'принят, хотя устарел',
};

function Screen({ p }: { p: Player }) {
  useSyncExternalStore(p.subscribe, p.getVersion);
  const r = p.result;
  const mismatch = r !== null && r.q !== p.query;
  return (
    <div>
      <div className="muted small">Что видит человек (по уже проигранным шагам):</div>
      <div className={`mtv-live ${mismatch ? 'egv-bad' : ''}`}>
        <div>
          Поле поиска: <b>«{p.query}»</b>
        </div>
        <div>
          {r === null ? (
            <span className="muted">Список пуст — ответов ещё не было</span>
          ) : (
            <>
              Список: ответ на <b>«{r.q}»</b>, стр. {r.page} — найдено <b>{r.total}</b>
              {r.titles.length > 0 && <span className="muted">: {r.titles.join(', ')}</span>}
            </>
          )}
        </div>
        {mismatch && <div className="egv-warn">Расхождение: в поле «{p.query}», а в списке ответ на «{r!.q}»</div>}
      </div>
      {p.reqs.length > 0 && (
        <ol className="egv-reqs small">
          {p.reqs.slice(-5).map((q) => (
            <li key={q.n} className={`egv-req ${q.status}`}>
              №{q.n} «{q.q}», стр. {q.page} — сервер отвечает {(q.delay / 1000).toLocaleString('ru')} с — <b>{STATUS[q.status]}</b>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function Journal({ p }: { p: Player }) {
  useSyncExternalStore(p.subscribe, p.getVersion);
  return (
    <div className="cm-log" aria-live="polite">
      {p.log.length === 0 ? (
        <span className="muted">Нажми «queryChanged» — шаги волны появятся здесь в том порядке, в каком их выполнил Effector.</span>
      ) : (
        p.log.map((l, i) => <div key={i}>{l}</div>)
      )}
    </div>
  );
}

function Demo({ mixed, guard }: Cfg) {
  const [cfg] = useState<Cfg>(() => ({ mixed, guard }));
  cfg.mixed = mixed; // читаются в момент вызова — граф не пересоздаётся
  cfg.guard = guard;
  const [p] = useState(() => new Player());
  const [m] = useState(() => createModel(cfg, (n, verdict) => p.push({ node: 'latest', value: n, verdict })));
  const [text, setText] = useState('nova');

  useEffect(() => {
    const lastStore = new Map<NodeKey, Step>();
    const sub = inspect({
      fn: (msg) => {
        if (msg.type !== 'update') return;
        const upd = m.updatedStore(msg);
        if (upd) {
          const step = lastStore.get(upd);
          if (step) step.changed = true; // шаг ещё в очереди: сообщение updates идёт сразу за хранилищем
          return;
        }
        const node = m.nodeOf(msg);
        if (!node) return;
        const step: Step = { node, value: msg.value };
        if (node === 'fx') step.delay = lag(cfg, msg.value as Filters);
        if (node === 'query' || node === 'page' || node === 'filters' || node === 'result') {
          step.changed = false;
          lastStore.set(node, step);
        }
        p.push(step);
      },
    });
    return () => {
      sub.unsubscribe();
      p.stop();
    };
  }, [cfg, m, p]);

  const race = () => {
    m.queryChanged('no');
    setTimeout(() => m.queryChanged('nova'), 10);
  };

  return (
    <>
      <Diagram p={p} />
      <div className="mtv-panel">
        <div className="ag-writes">
          <div className="mtv-row">
            <input className="ag-input" value={text} onChange={(e) => setText(e.target.value)} aria-label="Данные события" />
            <button className="chip" onClick={() => m.queryChanged(text)}>
              queryChanged
            </button>
          </div>
          <div className="mtv-row">
            <button className="chip" onClick={() => m.pageChanged(1)}>
              pageChanged(1)
            </button>
            <button className="chip" onClick={() => m.pageChanged(2)}>
              pageChanged(2)
            </button>
          </div>
          <div className="mtv-row">
            <button className="chip" onClick={race}>
              «no», через 10 мс «nova»
            </button>
          </div>
        </div>
        <Screen p={p} />
      </div>
      <Journal p={p} />
    </>
  );
}

/** Волна Effector по графу поиска: настоящий порядок шагов из inspect, гонка ответов и filter, который её гасит. */
export function EffectorGraphViz() {
  const [key, setKey] = useState(0);
  const [mixed, setMixed] = useState(false);
  const [guard, setGuard] = useState(true);
  return (
    <figure className="viz effector-graph">
      <figcaption className="viz-title">Как волна бежит по графу Effector: поиск с фильтрами</figcaption>
      <div className="viz-controls">
        <button className="btn" onClick={() => setKey((k) => k + 1)}>
          Сначала
        </button>
        <label className="small">
          <input type="checkbox" checked={mixed} onChange={(e) => setMixed(e.target.checked)} /> ответы приходят вперемешку
          (короткий запрос — 2,4 с, длинный — 0,6 с)
        </label>
        <label className="small">
          <input type="checkbox" checked={guard} onChange={(e) => setGuard(e.target.checked)} /> в <code>sample</code> стоит{' '}
          <code>filter: isLatest</code>
        </label>
      </div>
      <Demo key={key} mixed={mixed} guard={guard} />
      <div className="ag-legend small">
        <span className="ag-key written">шаг, который выполняется сейчас</span>
        <span className="ag-key recomputed">уже выполнен в этой волне (#— порядок)</span>
        <span className="ag-key changed">filter выбросил ответ или пропустил устаревший</span>
        <span className="muted">пунктир — связь не «по вызову»: ответ сервера и чтение source; порядок — из effector/inspect</span>
      </div>
    </figure>
  );
}
