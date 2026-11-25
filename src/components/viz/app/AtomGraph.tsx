import { useEffect, useRef, useState } from 'react';
import { atom, createStore, type Atom, type PrimitiveAtom } from 'jotai';
import { createApi, type Product } from '../../../engine/academy-api';

/*
 * Граф атомов на настоящем Jotai 3: свой стор, настоящие подписки `store.sub`.
 * Каждая функция чтения обёрнута: считает свои запуски и запоминает, какие атомы прочитала через `get`
 * в последний запуск, — стрелки на схеме берутся из этих записей (динамические зависимости видны как есть).
 */

type Get = <V>(a: Atom<V>) => V;
type ProductsState = { state: 'loading' } | { state: 'hasData'; data: Product[] };

interface Meta {
  runs: number;
  deps: string[];
}
interface Sub {
  reads: string[];
  wakes: number;
}
interface NodePos {
  id: string;
  kind: 'prim' | 'derived' | 'sub';
  x: number;
  y: number;
}
interface Model {
  store: ReturnType<typeof createStore>;
  atoms: Record<string, Atom<unknown>>;
  meta: Record<string, Meta>;
  subs: Record<string, Sub>;
  fired: Set<string>;
  nodes: NodePos[];
  height: number;
}
interface Step {
  written: string;
  recomputed: string[];
  changed: string[];
  woken: string[];
}

const W = 150;
const H = 46;
const SUB_W = 120;

function makeModel(nodes: NodePos[], height: number) {
  const m: Model = { store: createStore(), atoms: {}, meta: {}, subs: {}, fired: new Set(), nodes, height };
  const prim = <T,>(id: string, init: T) => {
    const a = atom(init);
    a.debugLabel = id;
    m.atoms[id] = a as Atom<unknown>;
    return a;
  };
  const derived = <T,>(id: string, read: (get: Get) => T) => {
    const meta: Meta = { runs: 0, deps: [] };
    m.meta[id] = meta;
    const a = atom((get) => {
      meta.runs++;
      const deps: string[] = [];
      const tracked: Get = (x) => {
        if (x.debugLabel && !deps.includes(x.debugLabel)) deps.push(x.debugLabel);
        return get(x);
      };
      const value = read(tracked);
      meta.deps = deps;
      return value;
    });
    a.debugLabel = id;
    m.atoms[id] = a as Atom<unknown>;
    return a;
  };
  const subscribe = (name: string, reads: string[]) => {
    m.subs[name] = { reads, wakes: 0 };
    for (const id of reads) m.store.sub(m.atoms[id], () => m.fired.add(name));
  };
  return { m, prim, derived, subscribe };
}

const SORTERS: Record<string, (a: Product, b: Product) => number> = {
  price: (a, b) => a.price - b.price,
  '-price': (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating,
};

function buildCatalog(): Model {
  const { m, prim, derived, subscribe } = makeModel(
    [
      { id: 'searchAtom', kind: 'prim', x: 10, y: 10 },
      { id: 'maxPriceAtom', kind: 'prim', x: 10, y: 66 },
      { id: 'categoriesAtom', kind: 'prim', x: 10, y: 122 },
      { id: 'sortAtom', kind: 'prim', x: 10, y: 178 },
      { id: 'productsStateAtom', kind: 'prim', x: 10, y: 234 },
      { id: 'activeCountAtom', kind: 'derived', x: 225, y: 38 },
      { id: 'visibleAtom', kind: 'derived', x: 225, y: 178 },
      { id: 'countAtom', kind: 'derived', x: 410, y: 108 },
      { id: 'Summary', kind: 'sub', x: 590, y: 70 },
      { id: 'List', kind: 'sub', x: 590, y: 234 },
    ],
    290,
  );
  const search = prim('searchAtom', '');
  const maxPrice = prim<number | null>('maxPriceAtom', null);
  const categories = prim<string[]>('categoriesAtom', []);
  const sort = prim('sortAtom', 'price');
  const productsState = prim<ProductsState>('productsStateAtom', { state: 'loading' });
  const visible = derived('visibleAtom', (get) => {
    const state = get(productsState);
    if (state.state !== 'hasData') return [] as Product[];
    const q = get(search).trim().toLowerCase();
    const cats = get(categories);
    const max = get(maxPrice);
    return state.data
      .filter((p) => !q || p.title.toLowerCase().includes(q))
      .filter((p) => cats.length === 0 || cats.includes(p.category))
      .filter((p) => max === null || p.price <= max)
      .sort(SORTERS[get(sort)]);
  });
  derived('countAtom', (get) => get(visible).length);
  derived(
    'activeCountAtom',
    (get) => [get(search).trim() !== '', get(maxPrice) !== null, get(categories).length > 0].filter(Boolean).length,
  );
  subscribe('Summary', ['countAtom', 'activeCountAtom']);
  subscribe('List', ['visibleAtom']);
  return m;
}

function buildPick(): Model {
  const { m, prim, derived, subscribe } = makeModel(
    [
      { id: 'flag', kind: 'prim', x: 10, y: 10 },
      { id: 'a', kind: 'prim', x: 10, y: 80 },
      { id: 'b', kind: 'prim', x: 10, y: 150 },
      { id: 'pick', kind: 'derived', x: 300, y: 80 },
      { id: 'Подписчик', kind: 'sub', x: 590, y: 80 },
    ],
    206,
  );
  const flag = prim('flag', true);
  const a = prim('a', 1);
  const b = prim('b', 10);
  derived('pick', (get) => (get(flag) ? get(a) : get(b)));
  subscribe('Подписчик', ['pick']);
  return m;
}

const refIds = new WeakMap<object, number>();
let nextRef = 1;
function refOf(v: object) {
  if (!refIds.has(v)) refIds.set(v, nextRef++);
  return refIds.get(v)!;
}

function show(v: unknown): string {
  if (v === null) return 'null';
  if (typeof v === 'string') return JSON.stringify(v);
  if (Array.isArray(v)) {
    if (v.length > 0 && typeof v[0] === 'object') return `[${v.length} шт.] #${refOf(v)}`;
    return `${JSON.stringify(v)} #${refOf(v)}`;
  }
  if (typeof v === 'object') {
    const s = v as ProductsState;
    return s.state === 'hasData' ? `{hasData: ${s.data.length}} #${refOf(s)}` : '{loading}';
  }
  return String(v);
}

function snapshot(m: Model) {
  const values: Record<string, unknown> = {};
  const runs: Record<string, number> = {};
  for (const id of Object.keys(m.atoms)) values[id] = m.store.get(m.atoms[id]);
  for (const id of Object.keys(m.meta)) runs[id] = m.meta[id].runs;
  return { values, runs };
}

type Mode = 'catalog' | 'pick';
const BUILD: Record<Mode, () => Model> = { catalog: buildCatalog, pick: buildPick };

/** Граф атомов каталога: кто пересчитался, чьё значение изменилось и кого разбудили после записи. */
export function AtomGraph() {
  const [mode, setMode] = useState<Mode>('catalog');
  const [model, setModel] = useState<Model>(buildCatalog);
  const [step, setStep] = useState<Step | null>(null);
  const [log, setLog] = useState<string[]>([]);
  const [, setTick] = useState(0);
  const products = useRef<Product[] | null>(null);
  const [reload, setReload] = useState(0);

  function write(id: string, value: unknown, m = model) {
    const before = snapshot(m);
    m.fired.clear();
    m.store.set(m.atoms[id] as PrimitiveAtom<unknown>, value);
    const after = snapshot(m);
    const woken = [...m.fired];
    for (const name of woken) m.subs[name].wakes++;
    const s: Step = {
      written: id,
      recomputed: Object.keys(m.meta).filter((k) => after.runs[k] > before.runs[k]),
      changed: Object.keys(m.atoms).filter((k) => !Object.is(after.values[k], before.values[k])),
      woken,
    };
    setStep(s);
    const derivedOnly = (ids: string[]) => ids.filter((k) => k in m.meta);
    const rec = s.recomputed.length ? s.recomputed.join(', ') : 'никто';
    const ch = derivedOnly(s.changed);
    const line =
      `${id} = ${show(value)} → пересчитаны: ${rec}` +
      (s.recomputed.length ? `; значение сменили: ${ch.length ? ch.join(', ') : 'никто'}` : '') +
      `; разбужены: ${woken.length ? woken.join(', ') : 'никто'}`;
    setLog((l) => [...l, line].slice(-5));
    setTick((t) => t + 1);
  }

  // загрузка 48 товаров из фейкового API песочницы (как productsAtom в уроке)
  useEffect(() => {
    if (mode !== 'catalog') return;
    const ctrl = new AbortController();
    const api = createApi();
    api.products
      .list({ pageSize: 48 }, { signal: ctrl.signal, delay: 600 })
      .then((page) => {
        products.current = page.items;
        write('productsStateAtom', { state: 'hasData', data: page.items });
      })
      .catch(() => {});
    return () => ctrl.abort();
    // write берёт текущую модель; перезапуск — по смене модели или кнопке
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [model, reload]);

  function switchMode(next: Mode) {
    setMode(next);
    setModel(BUILD[next]());
    setStep(null);
    setLog([]);
  }

  const m = model;
  const get = (id: string) => m.store.get(m.atoms[id]);
  const isOn = (cls: string[], id: string) => cls.includes(id);

  function nodeClass(n: NodePos) {
    if (!step) return '';
    if (n.kind === 'sub') return isOn(step.woken, n.id) ? 'changed' : '';
    if (n.kind === 'prim') {
      if (n.id !== step.written) return '';
      return isOn(step.changed, n.id) ? 'changed' : 'written';
    }
    if (isOn(step.changed, n.id)) return 'changed';
    if (isOn(step.recomputed, n.id)) return 'recomputed';
    return '';
  }

  // стрелки «читает»: у производных — из последнего запуска функции чтения, у подписчиков — их атомы
  type Edge = { from: string; to: string; live: boolean };
  const edges: Edge[] = [];
  for (const [id, meta] of Object.entries(m.meta)) {
    const all = mode === 'pick' && id === 'pick' ? ['flag', 'a', 'b'] : meta.deps;
    for (const from of all) edges.push({ from, to: id, live: meta.deps.includes(from) });
    if (mode === 'catalog' && id === 'visibleAtom') {
      for (const from of ['searchAtom', 'maxPriceAtom', 'categoriesAtom', 'sortAtom'])
        if (!meta.deps.includes(from)) edges.push({ from, to: id, live: false });
    }
  }
  for (const [name, sub] of Object.entries(m.subs)) for (const from of sub.reads) edges.push({ from, to: name, live: true });

  const pos = Object.fromEntries(m.nodes.map((n) => [n.id, n]));
  const width = (n: NodePos) => (n.kind === 'sub' ? SUB_W : W);
  const hot = (e: Edge) =>
    !!step &&
    e.live &&
    isOn(step.changed, e.from) &&
    (isOn(step.recomputed, e.to) || isOn(step.woken, e.to));

  const sort = mode === 'catalog' ? (get('sortAtom') as string) : '';
  const cats = mode === 'catalog' ? (get('categoriesAtom') as string[]) : [];
  const toggleCat = (c: string) => write('categoriesAtom', cats.includes(c) ? cats.filter((x) => x !== c) : [...cats, c]);

  return (
    <figure className="viz atom-graph">
      <figcaption className="viz-title">Граф атомов: что пересчитано, что изменилось, кого разбудили</figcaption>
      <div className="viz-controls">
        <button className={`chip ${mode === 'catalog' ? 'active' : ''}`} onClick={() => switchMode('catalog')}>
          Каталог
        </button>
        <button className={`chip ${mode === 'pick' ? 'active' : ''}`} onClick={() => switchMode('pick')}>
          Динамические зависимости: pick
        </button>
        <button className="btn" onClick={() => (switchMode(mode), setReload((r) => r + 1))}>
          Сначала
        </button>
      </div>

      <div className="ag-scroll">
        <svg className="ag-svg" viewBox={`0 0 720 ${m.height}`} role="img" aria-label="Граф зависимостей атомов">
          <defs>
            <marker id="ag-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead" />
            </marker>
            <marker id="ag-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead hot" />
            </marker>
          </defs>
          {edges.map((e) => {
            const a = pos[e.from];
            const b = pos[e.to];
            const x1 = a.x + width(a);
            const y1 = a.y + H / 2;
            const x2 = b.x - 2;
            const y2 = b.y + H / 2;
            const dx = Math.max(30, (x2 - x1) / 2);
            const h = hot(e);
            return (
              <path
                key={`${e.from}-${e.to}`}
                d={`M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`}
                className={`ag-edge ${e.live ? '' : 'idle'} ${h ? 'hot' : ''}`}
                markerEnd={e.live ? `url(#${h ? 'ag-arrow-hot' : 'ag-arrow'})` : undefined}
              />
            );
          })}
          {m.nodes.map((n) => {
            const w = width(n);
            const meta = m.meta[n.id];
            let second: string;
            if (n.kind === 'sub') {
              const sub = m.subs[n.id];
              second = `перерисовок: ${1 + sub.wakes}`;
            } else {
              second = show(get(n.id));
            }
            const delta = meta && step && isOn(step.recomputed, n.id) ? ' +1' : '';
            return (
              <g key={n.id} className={`ag-node ${n.kind} ${nodeClass(n)}`} transform={`translate(${n.x},${n.y})`}>
                <rect width={w} height={H} rx={n.kind === 'sub' ? 14 : 6} />
                <text x={8} y={17} className="ag-name">
                  {n.kind === 'sub' ? `<${n.id}>` : n.id}
                </text>
                <text x={8} y={35} className="ag-val">
                  {second}
                </text>
                {meta && (
                  <text x={w - 6} y={35} textAnchor="end" className="ag-runs">
                    ×{meta.runs}
                    {delta}
                  </text>
                )}
              </g>
            );
          })}
          {mode === 'pick' &&
            (['a', 'b'] as const).map((id) =>
              m.meta.pick.deps.includes(id) ? null : (
                <text key={id} x={190} y={pos[id].y + H / 2 + (id === 'a' ? -6 : 16)} className="ag-note">
                  не читается
                </text>
              ),
            )}
        </svg>
      </div>

      <div className="ag-legend small">
        <span className="ag-key written">записали, значение то же</span>
        <span className="ag-key recomputed">функция чтения запустилась, значение то же</span>
        <span className="ag-key changed">значение сменилось → подписчики разбужены</span>
        <span className="muted">×N — сколько раз запускалась функция чтения</span>
      </div>

      {mode === 'catalog' ? (
        <div className="ag-writes">
          <label>
            <code>searchAtom</code>
            <input
              className="ag-input"
              value={get('searchAtom') as string}
              onChange={(e) => write('searchAtom', e.target.value)}
              placeholder="поиск"
            />
            <button className="chip" onClick={() => write('searchAtom', 'orbit')}>
              «orbit»
            </button>
            <button className="chip" onClick={() => write('searchAtom', '')}>
              «»
            </button>
          </label>
          <label>
            <code>maxPriceAtom</code>
            <button className="chip" onClick={() => write('maxPriceAtom', null)}>
              null
            </button>
            <button className="chip" onClick={() => write('maxPriceAtom', 15000)}>
              15 000
            </button>
          </label>
          <label>
            <code>categoriesAtom</code>
            {['audio', 'phones'].map((c) => (
              <button key={c} className={`chip ${cats.includes(c) ? 'active' : ''}`} onClick={() => toggleCat(c)}>
                {cats.includes(c) ? '−' : '+'} {c}
              </button>
            ))}
          </label>
          <label>
            <code>sortAtom</code>
            {Object.keys(SORTERS).map((s) => (
              <button key={s} className={`chip ${sort === s ? 'active' : ''}`} onClick={() => write('sortAtom', s)}>
                {s}
              </button>
            ))}
          </label>
          <label>
            <code>productsStateAtom</code>
            <button
              className="chip"
              disabled={!products.current}
              onClick={() => write('productsStateAtom', { state: 'hasData', data: [...products.current!] })}
            >
              те же товары, новый ответ
            </button>
          </label>
        </div>
      ) : (
        <div className="ag-writes">
          <label>
            <code>flag</code>
            <button className="chip" onClick={() => write('flag', !get('flag'))}>
              flag = {String(!get('flag'))}
            </button>
          </label>
          <label>
            <code>a</code>
            <button className="chip" onClick={() => write('a', (get('a') as number) + 1)}>
              a + 1
            </button>
          </label>
          <label>
            <code>b</code>
            <button className="chip" onClick={() => write('b', (get('b') as number) + 1)}>
              b + 1
            </button>
          </label>
          <span className="muted small">
            <code>pick = atom((get) =&gt; get(flag) ? get(a) : get(b))</code>
          </span>
        </div>
      )}

      <div className="cm-log" aria-live="polite">
        {log.length === 0 ? (
          <span className="muted">
            {mode === 'catalog'
              ? 'Товары загружаются: пока visibleAtom читает только productsStateAtom.'
              : 'Запиши в b, потом в a, потом переключи flag.'}
          </span>
        ) : (
          log.map((l, i) => <div key={i}>{l}</div>)
        )}
      </div>
    </figure>
  );
}
