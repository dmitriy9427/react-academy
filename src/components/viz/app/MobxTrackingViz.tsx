import { memo, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { autorun, getObserverTree, observable, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';

/*
 * Отслеживание зависимостей на настоящем MobX: стор `observable({ flag, x, y, note })` и четыре «подписчика» —
 * `autorun(() => flag ? x : y)`, два компонента-`observer` (читают `x` и `note`) и обычный компонент без `observer`.
 * Стрелки «читает» берутся у самого MobX: `getObserverTree(store, поле)` возвращает реакции, подписанные на поле
 * (у `observer` реакция называется `observer<ИмяКомпонента>`). Запуски `autorun` считает сама функция, рендеры
 * компонентов — коммиты (жетон рендера + эффект, как в ContextRerenderViz). Дерево компонентов обёрнуто в `memo`
 * и не перерисовывается вместе со схемой: иначе обычный компонент обновился бы «за компанию».
 */

type Field = 'flag' | 'x' | 'y' | 'note';
type SubId = 'pick' | 'showX' | 'showNote' | 'plain';
interface Store {
  flag: boolean;
  x: number;
  y: number;
  note: number;
}

const FIELDS: Field[] = ['flag', 'x', 'y', 'note'];
const SUBS: SubId[] = ['pick', 'showX', 'showNote', 'plain'];
/** Имя реакции в MobX — по нему ищем подписчика в дереве наблюдателей. */
const REACTION: Record<SubId, string> = {
  pick: 'autorun pick',
  showX: 'observerShowX',
  showNote: 'observerShowNote',
  plain: 'Plain',
};
const TITLE: Record<SubId, string> = {
  pick: 'autorun(() => flag ? x : y)',
  showX: '<ShowX> observer',
  showNote: '<ShowNote> observer',
  plain: '<Plain> обычный',
};
const UNIT: Record<SubId, string> = { pick: 'запусков', showX: 'рендеров', showNote: 'рендеров', plain: 'рендеров' };

// ── счётчики и журнал: внешний стор, на который подписана схема ─────────────────────────
class Tracker {
  counts: Record<SubId, number> = { pick: 0, showX: 0, showNote: 0, plain: 0 };
  delta: Partial<Record<SubId, number>> = {};
  reads: Record<SubId, Field[]> = { pick: [], showX: [], showNote: [], plain: [] };
  dropped: Partial<Record<SubId, Field[]>> = {};
  added: Partial<Record<SubId, Field[]>> = {};
  changed: Field | null = null;
  log: string[] = [];
  version = 0;
  private base: Record<SubId, number> | null = null;
  private label = '';
  private listeners = new Set<() => void>();

  constructor(private store: Store) {}
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;

  hit(id: SubId) {
    this.counts[id]++;
  }
  /** Перед записью в поле: запомнить счётчики и подписки, итог подвести, когда React закоммитит. */
  begin(field: Field, label: string) {
    if (this.base) this.flush(); // быстрый клик до таймера: сначала итог прошлого шага
    this.base = { ...this.counts };
    this.label = label;
    this.changed = field;
    setTimeout(() => this.flush(), 0);
  }
  /** Списки зависимостей — у MobX: кто из реакций подписан на каждое поле прямо сейчас. */
  readTree() {
    const reads: Record<SubId, Field[]> = { pick: [], showX: [], showNote: [], plain: [] };
    for (const f of FIELDS) {
      const names = (getObserverTree(this.store, f).observers ?? []).map((o) => o.name);
      for (const s of SUBS) if (names.some((n) => n.startsWith(REACTION[s]))) reads[s].push(f);
    }
    return reads;
  }
  flush(initial = false) {
    const prev = this.reads;
    this.reads = this.readTree();
    this.dropped = {};
    this.added = {};
    if (!initial)
      for (const s of SUBS) {
        const gone = prev[s].filter((f) => !this.reads[s].includes(f));
        const fresh = this.reads[s].filter((f) => !prev[s].includes(f));
        if (gone.length) this.dropped[s] = gone;
        if (fresh.length) this.added[s] = fresh;
      }
    if (this.base) {
      const base = this.base;
      this.base = null;
      this.delta = Object.fromEntries(SUBS.map((s) => [s, this.counts[s] - base[s]]));
      const woke = SUBS.filter((s) => (this.delta[s] ?? 0) > 0).map((s) => SHORT[s]);
      const moved = SUBS.flatMap((s) => [
        ...(this.dropped[s] ?? []).map((f) => `${SHORT[s]} перестал читать ${f}`),
        ...(this.added[s] ?? []).map((f) => `${SHORT[s]} читает ${f}`),
      ]);
      this.log = [
        ...this.log.slice(-4),
        `${this.label}: ` +
          (woke.length ? `сработали — ${woke.join(', ')}` : 'на это поле никто не подписан — тишина') +
          (moved.length ? `; ${moved.join(', ')}` : ''),
      ];
    }
    this.version++;
    this.listeners.forEach((fn) => fn());
  }
}
const SHORT: Record<SubId, string> = { pick: 'autorun', showX: 'ShowX', showNote: 'ShowNote', plain: 'Plain' };

/** Засчитать коммит компонента: один раз на рендер, попавший на экран (StrictMode не удваивает). */
function useCommit(t: Tracker, id: SubId) {
  const token = {};
  const last = useRef<object | null>(null);
  useLayoutEffect(() => {
    if (last.current === token) return;
    last.current = token;
    t.hit(id);
  });
}

// ── настоящие компоненты: observer и обычный ────────────────────────────────────────────
const ShowX = observer(function ShowX({ s, t }: { s: Store; t: Tracker }) {
  useCommit(t, 'showX');
  return (
    <div className="mtv-out">
      <code>ShowX</code> x = <b>{s.x}</b>
    </div>
  );
});
const ShowNote = observer(function ShowNote({ s, t }: { s: Store; t: Tracker }) {
  useCommit(t, 'showNote');
  return (
    <div className="mtv-out">
      <code>ShowNote</code> note = <b>{s.note}</b>
    </div>
  );
});
function Plain({ s, t }: { s: Store; t: Tracker }) {
  useCommit(t, 'plain');
  return (
    <div className="mtv-out">
      <code>Plain</code> x = <b>{s.x}</b>
    </div>
  );
}
/** Живое дерево: рисуется один раз, дальше его перерисовывает только MobX (у observer-детей). */
const Live = memo(function Live({ s, t }: { s: Store; t: Tracker }) {
  return (
    <div className="mtv-live">
      <ShowX s={s} t={t} />
      <ShowNote s={s} t={t} />
      <Plain s={s} t={t} />
    </div>
  );
});

// ── схема ───────────────────────────────────────────────────────────────────────────────
const F = { x: 14, w: 120, h: 40, y0: 14, gap: 54 };
const S = { x: 380, w: 300, h: 48, y0: 10, gap: 54 };
const fy = (i: number) => F.y0 + i * F.gap;
const sy = (i: number) => S.y0 + i * S.gap;

function Diagram({ s, t }: { s: Store; t: Tracker }) {
  useSyncExternalStore(t.subscribe, t.getVersion);
  const woke = (id: SubId) => (t.delta[id] ?? 0) > 0;
  const edges: { f: Field; s: SubId; kind: 'live' | 'gone' }[] = [];
  for (const id of SUBS) {
    for (const f of t.reads[id]) edges.push({ f, s: id, kind: 'live' });
    for (const f of t.dropped[id] ?? []) edges.push({ f, s: id, kind: 'gone' });
  }
  const value = (f: Field) => String(s[f]);
  const pickValue = s.flag ? s.x : s.y;

  return (
    <div className="ag-scroll">
      <svg className="mtv-svg" viewBox="0 0 700 226" role="img" aria-label="Кто какие поля стора читает">
        <defs>
          <marker id="mtv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead" />
          </marker>
          <marker id="mtv-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead hot" />
          </marker>
        </defs>
        {edges.map((e) => {
          const x1 = F.x + F.w;
          const y1 = fy(FIELDS.indexOf(e.f)) + F.h / 2;
          const x2 = S.x - 2;
          const y2 = sy(SUBS.indexOf(e.s)) + S.h / 2;
          const hot = e.kind === 'live' && t.changed === e.f && woke(e.s);
          const fresh = e.kind === 'live' && (t.added[e.s] ?? []).includes(e.f);
          return (
            <path
              key={`${e.f}-${e.s}-${e.kind}`}
              d={`M${x1},${y1} C${x1 + 110},${y1} ${x2 - 110},${y2} ${x2},${y2}`}
              className={`ag-edge ${e.kind === 'gone' ? 'idle mtv-gone' : ''} ${hot ? 'hot' : ''} ${fresh ? 'mtv-fresh' : ''}`}
              markerEnd={e.kind === 'live' ? `url(#${hot ? 'mtv-arrow-hot' : 'mtv-arrow'})` : undefined}
            />
          );
        })}
        {FIELDS.map((f, i) => (
          <g key={f} className={`ag-node prim ${t.changed === f ? 'written' : ''}`} transform={`translate(${F.x},${fy(i)})`}>
            <rect width={F.w} height={F.h} rx={6} />
            <text x={10} y={25} className="ag-name">
              {f}: {value(f)}
            </text>
          </g>
        ))}
        {SUBS.map((id, i) => {
          const reads = t.reads[id];
          return (
            <g key={id} className={`ag-node sub ${woke(id) ? 'changed' : ''}`} transform={`translate(${S.x},${sy(i)})`}>
              <rect width={S.w} height={S.h} rx={id === 'pick' ? 6 : 14} />
              <text x={10} y={18} className="ag-name">
                {TITLE[id]}
              </text>
              <text x={10} y={37} className="ag-val">
                {reads.length ? `читает: ${reads.join(', ')}` : 'читает: — (MobX о нём не знает)'}
                {id === 'pick' ? ` → ${pickValue}` : ''}
              </text>
              <text x={S.w - 8} y={37} textAnchor="end" className="ag-runs">
                {UNIT[id]}: {t.counts[id]}
                {woke(id) ? ' +1' : ''}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function Journal({ t }: { t: Tracker }) {
  useSyncExternalStore(t.subscribe, t.getVersion);
  return (
    <div className="cm-log" aria-live="polite">
      {t.log.length === 0 ? (
        <span className="muted">Нажми «y++», потом «x++», потом «flag переключить» — сверь с шагами выше.</span>
      ) : (
        t.log.map((l, i) => <div key={i}>{l}</div>)
      )}
    </div>
  );
}

function Demo() {
  const [s] = useState(() => observable<Store>({ flag: true, x: 1, y: 1, note: 0 }));
  const [t] = useState(() => new Tracker(s));
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const dispose = autorun(
      () => {
        void (s.flag ? s.x : s.y);
        t.hit('pick');
      },
      { name: REACTION.pick },
    );
    // В StrictMode (dev) React монтирует дерево дважды: observer теряет реакцию и перерисовывается ещё раз,
    // чтобы подписаться заново. Дожидаемся этого и считаем монтирование одним рендером — как в продакшене.
    const timer = setTimeout(() => {
      t.counts.showX = t.counts.showNote = t.counts.plain = 1;
      t.flush(true);
      setReady(true);
    }, 0);
    return () => {
      clearTimeout(timer);
      dispose();
      t.counts.pick = 0; // StrictMode: эффект снимается и ставится заново, первый запуск — один
    };
  }, [s, t]);

  const write = (f: Field, label: string, fn: () => void) => {
    t.begin(f, label);
    runInAction(fn);
  };

  return (
    <>
      <Diagram s={s} t={t} />
      <div className="mtv-panel">
        <div className="ag-writes">
          <div className="mtv-row">
            <code>стор</code>
            <button className="chip" disabled={!ready} onClick={() => write('x', `x = ${s.x + 1}`, () => s.x++)}>
              x++
            </button>
            <button className="chip" disabled={!ready} onClick={() => write('y', `y = ${s.y + 1}`, () => s.y++)}>
              y++
            </button>
            <button className="chip" disabled={!ready} onClick={() => write('flag', `flag = ${!s.flag}`, () => (s.flag = !s.flag))}>
              flag переключить
            </button>
            <button className="chip" disabled={!ready} onClick={() => write('note', `note = ${s.note + 1}`, () => s.note++)}>
              note++
            </button>
          </div>
        </div>
        <div>
          <div className="muted small">Что сейчас на экране у компонентов:</div>
          <Live s={s} t={t} />
        </div>
      </div>
      <Journal t={t} />
    </>
  );
}

/** Как MobX отслеживает зависимости: кто прочитал поле, тот и просыпается; список перестраивается на каждом запуске. */
export function MobxTrackingViz() {
  const [key, setKey] = useState(0);
  return (
    <figure className="viz mobx-tracking">
      <figcaption className="viz-title">Кого будит запись в поле: зависимости MobX вживую</figcaption>
      <div className="viz-controls">
        <button className="btn" onClick={() => setKey((k) => k + 1)}>
          Сначала
        </button>
      </div>
      <Demo key={key} />
      <div className="ag-legend small">
        <span className="ag-key written">поле, в которое записали</span>
        <span className="ag-key changed">подписчик сработал (+1)</span>
        <span className="muted">пунктир — связь, выпавшая на этом запуске; стрелки — из getObserverTree</span>
      </div>
    </figure>
  );
}
