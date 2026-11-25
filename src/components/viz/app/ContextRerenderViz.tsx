import {
  createContext,
  memo,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
  type Dispatch,
  type ReactNode,
} from 'react';
import { createApi, type Product } from '../../../engine/academy-api';

/*
 * Перерисовки потребителей контекста на настоящем React: внутри живёт маленький магазин
 * (Витрина → провайдер корзины → значок, 4 строки товара, промокод) в двух вариантах — один контекст
 * `{ items, dispatch, promo, setPromo }` или три (`items`, `dispatch`, промокод), как в живом примере урока.
 * Каждый компонент считает свои коммиты: в рендере создаётся новый жетон, эффект без зависимостей
 * засчитывает его один раз (в StrictMode повторный запуск эффекта при монтировании тот же жетон не считает).
 * Провайдер после коммита сравнивает значения контекстов по ссылке (`Object.is`) — так схема видит,
 * какой канал сменился. Схема подписана на счётчики снаружи дерева и сама его не перерисовывает.
 */

type Mode = 'single' | 'split';
type NodeId = 'shop' | 'provider' | 'badge' | 'row0' | 'row1' | 'row2' | 'row3' | 'promo';
type Channel = 'cart' | 'items' | 'dispatch' | 'promo';
interface Item {
  id: number;
  title: string;
  price: number;
  stock: number;
  qty: number;
}
type Action = { type: 'add'; product: Product };

const CONSUMERS: NodeId[] = ['badge', 'row0', 'row1', 'row2', 'row3', 'promo'];
const ALL: NodeId[] = ['shop', 'provider', ...CONSUMERS];

function cartReducer(items: Item[], action: Action): Item[] {
  const p = action.product;
  const found = items.find((i) => i.id === p.id);
  if (!found) return p.stock < 1 ? items : [...items, { id: p.id, title: p.title, price: p.price, stock: p.stock, qty: 1 }];
  if (found.qty >= found.stock) return items;
  return items.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i));
}

// ── счётчики: внешний стор, на который подписана схема ─────────────────────────────────
class Tracker {
  counts: Record<string, number> = {};
  delta: Record<string, number> = {};
  changed: Channel[] = [];
  log: string[] = [];
  state = { qty: 0, promo: '' };
  setPromo: ((v: string) => void) | null = null;
  names: Record<NodeId, string>;
  version = 0;
  private base: Record<string, number> | null = null;
  private label = '';
  private scheduled = false;
  private listeners = new Set<() => void>();

  constructor(names: Record<NodeId, string>) {
    this.names = names;
  }
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;

  /** Перед действием: запомнить счётчики, чтобы потом показать «+1». */
  begin(label: string) {
    this.base = { ...this.counts };
    this.label = label;
    this.changed = [];
    // если React никого не перерисует (значение то же), коммитов не будет — подведём итог сами
    setTimeout(() => this.flush(), 0);
  }
  commit(id: NodeId) {
    this.counts[id] = (this.counts[id] ?? 0) + 1;
    this.schedule();
  }
  channels(changed: Channel[]) {
    if (this.base) this.changed = changed;
  }
  report(qty: number, promo: string) {
    this.state = { qty, promo };
  }
  private schedule() {
    if (this.scheduled) return;
    this.scheduled = true;
    queueMicrotask(() => {
      this.scheduled = false;
      this.flush();
    });
  }
  private flush() {
    if (this.base) {
      const base = this.base;
      this.base = null;
      this.delta = Object.fromEntries(ALL.map((id) => [id, (this.counts[id] ?? 0) - (base[id] ?? 0)]));
      const woke = ALL.filter((id) => this.delta[id] > 0).map((id) => this.names[id]);
      const slept = CONSUMERS.filter((id) => !(this.delta[id] > 0)).map((id) => this.names[id]);
      const ch = this.changed.map((c) => CHANNEL_NAME[c]);
      this.log = [
        ...this.log.slice(-3),
        woke.length === 0
          ? `${this.label}: состояние то же — React никого не перерисовал`
          : `${this.label}: новое значение — ${ch.join(', ') || 'нет'}; перерисованы — ${woke.join(', ')}` +
            (slept.length ? `; спят — ${slept.join(', ')}` : ''),
      ];
    }
    this.version++;
    this.listeners.forEach((fn) => fn());
  }
}

const CHANNEL_NAME: Record<Channel, string> = {
  cart: 'CartContext',
  items: 'ItemsContext',
  dispatch: 'DispatchContext',
  promo: 'PromoContext',
};

/** Засчитать коммит компонента: один раз на рендер, попавший на экран. */
function useCommit(t: Tracker, id: NodeId) {
  const token = {};
  const last = useRef<object | null>(null);
  useLayoutEffect(() => {
    if (last.current === token) return;
    last.current = token;
    t.commit(id);
  });
}

// ── два варианта провайдера, как в живом примере урока ──────────────────────────────────
interface Kit {
  t: Tracker;
  Provider: (props: { children: ReactNode }) => ReactNode;
  useItems: () => Item[];
  useDispatch: () => Dispatch<Action>;
  usePromo: () => readonly [string, (v: string) => void];
}
interface SingleValue {
  items: Item[];
  dispatch: Dispatch<Action>;
  promo: string;
  setPromo: (v: string) => void;
}
const SingleContext = createContext<SingleValue | null>(null);
const ItemsContext = createContext<Item[]>([]);
const DispatchContext = createContext<Dispatch<Action>>(() => {});
const PromoContext = createContext<readonly [string, (v: string) => void]>(['', () => {}]);

const totalQty = (items: Item[]) => items.reduce((n, i) => n + i.qty, 0);

function makeKit(mode: Mode, t: Tracker): Kit {
  if (mode === 'single') {
    function SingleProvider({ children }: { children: ReactNode }) {
      const [items, dispatch] = useReducer(cartReducer, []);
      const [promo, setPromo] = useState('');
      const value = { items, dispatch, promo, setPromo }; // новый объект на каждый рендер провайдера
      useCommit(t, 'provider');
      const prev = useRef<SingleValue | null>(null);
      useLayoutEffect(() => {
        if (prev.current) t.channels(Object.is(prev.current, value) ? [] : ['cart']);
        prev.current = value;
        t.report(totalQty(items), promo);
        t.setPromo = setPromo;
      });
      return <SingleContext value={value}>{children}</SingleContext>;
    }
    const use = () => useContext(SingleContext)!;
    return {
      t,
      Provider: SingleProvider,
      useItems: () => use().items,
      useDispatch: () => use().dispatch,
      usePromo: () => {
        const c = use();
        return [c.promo, c.setPromo] as const;
      },
    };
  }
  function SplitProvider({ children }: { children: ReactNode }) {
    const [items, dispatch] = useReducer(cartReducer, []);
    const [promo, setPromo] = useState('');
    const promoValue = useMemo(() => [promo, setPromo] as const, [promo]);
    useCommit(t, 'provider');
    const prev = useRef<{ items: Item[]; dispatch: Dispatch<Action>; promo: readonly unknown[] } | null>(null);
    useLayoutEffect(() => {
      const p = prev.current;
      if (p) {
        const ch: Channel[] = [];
        if (!Object.is(p.items, items)) ch.push('items');
        if (!Object.is(p.dispatch, dispatch)) ch.push('dispatch');
        if (!Object.is(p.promo, promoValue)) ch.push('promo');
        t.channels(ch);
      }
      prev.current = { items, dispatch, promo: promoValue };
      t.report(totalQty(items), promo);
      t.setPromo = setPromo;
    });
    return (
      <DispatchContext value={dispatch}>
        <ItemsContext value={items}>
          <PromoContext value={promoValue}>{children}</PromoContext>
        </ItemsContext>
      </DispatchContext>
    );
  }
  return {
    t,
    Provider: SplitProvider,
    useItems: () => useContext(ItemsContext),
    useDispatch: () => useContext(DispatchContext),
    usePromo: () => useContext(PromoContext),
  };
}

// ── компоненты магазина: настоящие, рисуют настоящий экран ──────────────────────────────
function Badge({ kit }: { kit: Kit }) {
  useCommit(kit.t, 'badge');
  const items = kit.useItems();
  return (
    <div className="crv-badge">
      🛒 штук: <b>{totalQty(items)}</b>
    </div>
  );
}

function Row({ kit, product, id }: { kit: Kit; product: Product; id: NodeId }) {
  useCommit(kit.t, id);
  const dispatch = kit.useDispatch(); // читает ТОЛЬКО dispatch
  return (
    <div className="crv-row">
      <span>
        {product.title} · {product.price.toLocaleString('ru-RU')} ₽
      </span>
      <button
        className="chip"
        onClick={() => {
          kit.t.begin(`«В корзину» у ${product.title}`);
          dispatch({ type: 'add', product });
        }}
      >
        В корзину
      </button>
    </div>
  );
}

function PromoBox({ kit }: { kit: Kit }) {
  useCommit(kit.t, 'promo');
  const items = kit.useItems();
  const [promo, setPromo] = kit.usePromo();
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const discount = promo.trim().toUpperCase() === 'SAVE10' ? Math.round(subtotal / 10) : 0;
  return (
    <div className="crv-promo">
      <label>
        Промокод{' '}
        <input
          className="ag-input"
          value={promo}
          placeholder="SAVE10"
          onChange={(e) => {
            kit.t.begin(`ввод «${e.target.value}» в промокод`);
            setPromo(e.target.value);
          }}
        />
      </label>
      <span>
        итого <b>{(subtotal - discount).toLocaleString('ru-RU')} ₽</b>
        {discount > 0 && <span className="muted"> (скидка {discount.toLocaleString('ru-RU')} ₽)</span>}
      </span>
    </div>
  );
}

/** Витрина: родитель провайдера. Элементы потомков создаёт она и передаёт провайдеру как children. */
const Shop = memo(function Shop({ kit, products }: { kit: Kit; products: Product[] }) {
  useCommit(kit.t, 'shop');
  return (
    <kit.Provider>
      <Badge kit={kit} />
      {products.map((p, i) => (
        <Row key={p.id} kit={kit} product={p} id={`row${i}` as NodeId} />
      ))}
      <PromoBox kit={kit} />
    </kit.Provider>
  );
});

// ── схема ───────────────────────────────────────────────────────────────────────────────
const VW = 720;
const BOX = { w: 112, h: 70, y: 244 };
const boxX = (i: number) => 9 + i * 118;
const CH_Y = 156;
const CH_H = 40;
const CHANNELS: Record<Mode, { id: Channel; x: number; w: number; text: string }[]> = {
  single: [{ id: 'cart', x: 150, w: 420, text: 'CartContext = { items, dispatch, promo, setPromo }' }],
  split: [
    { id: 'items', x: 8, w: 220, text: 'ItemsContext = items' },
    { id: 'dispatch', x: 250, w: 220, text: 'DispatchContext = dispatch' },
    { id: 'promo', x: 492, w: 220, text: 'PromoContext = [promo, setPromo]' },
  ],
};
const READS: Record<Mode, Record<string, { from: Channel[]; text: string }>> = {
  single: {
    badge: { from: ['cart'], text: 'ctx.items' },
    row: { from: ['cart'], text: 'ctx.dispatch' },
    promo: { from: ['cart'], text: 'ctx.items, .promo' },
  },
  split: {
    badge: { from: ['items'], text: 'items' },
    row: { from: ['dispatch'], text: 'dispatch' },
    promo: { from: ['items', 'promo'], text: 'items, promo' },
  },
};
const readsOf = (mode: Mode, id: NodeId) => READS[mode][id.startsWith('row') ? 'row' : id];

function Diagram({ mode, t }: { mode: Mode; t: Tracker }) {
  useSyncExternalStore(t.subscribe, t.getVersion);
  const n = (id: NodeId) => t.counts[id] ?? 0;
  const hit = (id: NodeId) => (t.delta[id] ?? 0) > 0;
  const chs = CHANNELS[mode];
  const chPos = Object.fromEntries(chs.map((c) => [c.id, c]));

  const box = (id: NodeId, x: number, y: number, w: number, h: number, title: string, sub: string) => (
    <g key={id} className={`crv-node ${hit(id) ? 'hit' : ''}`} transform={`translate(${x},${y})`}>
      <rect width={w} height={h} rx={8} />
      <text x={w / 2} y={18} textAnchor="middle" className="crv-name">
        {title}
      </text>
      <text x={w / 2} y={34} textAnchor="middle" className="crv-sub">
        {sub}
      </text>
      <text x={w / 2} y={h - 9} textAnchor="middle" className="crv-count">
        рендеров: {n(id)}
        {hit(id) ? ` (+${t.delta[id]})` : ''}
      </text>
    </g>
  );

  return (
    <div className="ag-scroll">
      <svg className="crv-svg" viewBox={`0 0 ${VW} 322`} role="img" aria-label="Дерево компонентов и контексты корзины">
        <defs>
          <marker id="crv-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead" />
          </marker>
          <marker id="crv-arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" className="ag-arrowhead hot" />
          </marker>
        </defs>

        {/* Витрина → провайдер */}
        <path d={`M360,62 L360,${80 - 2}`} className="ag-edge" markerEnd="url(#crv-arrow)" />
        <text x={372} y={74} className="ag-note">
          рендерит провайдер и создаёт элементы потомков (children)
        </text>
        {/* провайдер → контексты */}
        {chs.map((c) => (
          <path
            key={c.id}
            d={`M360,136 L${c.x + c.w / 2},${CH_Y - 2}`}
            className={`ag-edge ${t.changed.includes(c.id) ? 'hot' : ''}`}
            markerEnd={`url(#${t.changed.includes(c.id) ? 'crv-arrow-hot' : 'crv-arrow'})`}
          />
        ))}
        {/* контексты → потребители */}
        {CONSUMERS.flatMap((id, i) =>
          readsOf(mode, id).from.map((ch) => {
            const c = chPos[ch];
            const x1 = c.x + c.w / 2;
            const y1 = CH_Y + CH_H;
            const x2 = boxX(i) + BOX.w / 2;
            const y2 = BOX.y - 2;
            const h = t.changed.includes(ch) && hit(id);
            return (
              <path
                key={`${ch}-${id}`}
                d={`M${x1},${y1} C${x1},${y1 + 26} ${x2},${y2 - 26} ${x2},${y2}`}
                className={`ag-edge ${h ? 'hot' : ''}`}
                markerEnd={`url(#${h ? 'crv-arrow-hot' : 'crv-arrow'})`}
              />
            );
          }),
        )}

        {box('shop', 285, 6, 150, 56, 'Витрина', 'родитель провайдера')}
        {box(
          'provider',
          230,
          80,
          260,
          56,
          'CartProvider',
          `items: ${t.state.qty} шт. · promo: «${t.state.promo}»`,
        )}
        {chs.map((c) => (
          <g key={c.id} className={`crv-ch ${t.changed.includes(c.id) ? 'changed' : ''}`} transform={`translate(${c.x},${CH_Y})`}>
            <rect width={c.w} height={CH_H} rx={20} />
            <text x={c.w / 2} y={25} textAnchor="middle" className="crv-ch-text">
              {c.text}
            </text>
          </g>
        ))}
        {CONSUMERS.map((id, i) =>
          box(id, boxX(i), BOX.y, BOX.w, BOX.h, t.names[id], readsOf(mode, id).text),
        )}
      </svg>
    </div>
  );
}

function Controls({ t }: { t: Tracker }) {
  useSyncExternalStore(t.subscribe, t.getVersion);
  const promo = t.state.promo;
  return (
    <>
      <button
        className="chip"
        onClick={() => {
          const next = promo ? '' : 'SAVE10';
          t.begin(next ? 'промокод SAVE10 целиком' : 'промокод стёрт');
          t.setPromo?.(next);
        }}
      >
        {promo ? 'стереть промокод' : 'ввести промокод SAVE10'}
      </button>
      <div className="cm-log" aria-live="polite">
        {t.log.length === 0 ? (
          <span className="muted">Нажми «В корзину» у любого товара, потом «ввести промокод SAVE10». Потом смени режим.</span>
        ) : (
          t.log.map((l, i) => <div key={i}>{l}</div>)
        )}
      </div>
    </>
  );
}

export function ContextRerenderViz() {
  const [mode, setMode] = useState<Mode>('split');
  const [run, setRun] = useState(0);
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    createApi()
      .products.list({ category: 'phones', pageSize: 4 }, { signal: ctrl.signal, delay: 0 })
      .then((page) => setProducts(page.items), () => {});
    return () => ctrl.abort();
  }, []);

  // новый трекер и набор провайдеров на каждый режим и «Сначала»: магазин монтируется заново, счётчики с 1
  const kit = useMemo(() => {
    const names = {
      shop: 'Витрина',
      provider: 'CartProvider',
      badge: 'Значок',
      promo: 'Промокод',
    } as Record<NodeId, string>;
    (products ?? []).forEach((p, i) => (names[`row${i}` as NodeId] = p.title));
    for (let i = 0; i < 4; i++) names[`row${i}` as NodeId] ??= `Строка ${i + 1}`;
    return makeKit(mode, new Tracker(names));
    // run — намеренно: «Сначала» создаёт новый набор
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, run, products]);

  return (
    <figure className="viz context-rerender">
      <figcaption className="viz-title">Кого будит смена контекста: один контекст против трёх</figcaption>
      <div className="viz-controls">
        <button className={`chip ${mode === 'single' ? 'active' : ''}`} onClick={() => setMode('single')}>
          Один контекст
        </button>
        <button className={`chip ${mode === 'split' ? 'active' : ''}`} onClick={() => setMode('split')}>
          Три контекста
        </button>
        <button className="btn" onClick={() => setRun((r) => r + 1)}>
          Сначала
        </button>
      </div>

      <Diagram key={`d-${mode}-${run}`} mode={mode} t={kit.t} />

      <div className="ag-legend small">
        <span className="crv-key changed">значение контекста сменилось (другая ссылка)</span>
        <span className="crv-key hit">компонент перерисован этим действием</span>
        <span className="muted">под именем — что компонент читает из контекста; «рендеров» — сколько раз его функция дошла до экрана</span>
      </div>

      <div className="crv-shop">
        <div className="crv-shop-title muted small">Экран магазина — настоящие компоненты, нажимай здесь:</div>
        {products ? <Shop key={`${mode}-${run}`} kit={kit} products={products} /> : <span className="muted">Загрузка…</span>}
      </div>

      <Controls key={`c-${mode}-${run}`} t={kit.t} />
    </figure>
  );
}
