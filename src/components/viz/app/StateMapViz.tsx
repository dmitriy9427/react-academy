import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import {
  QueryClient,
  QueryClientProvider,
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { createStore, useStore, type StoreApi } from 'zustand';
import { createApi, type AcademyApi, type Product } from '../../../engine/academy-api';

/*
 * Экран магазина из ТЗ SHOP-900 (урок 10/14) на настоящих библиотеках: кэш запросов — TanStack Query, корзина и
 * выбранный товар — стор Zustand, фильтры — адрес (своя история в памяти с push/replace/«назад»), поле поиска и меню —
 * useState, форма — своё состояние формы. Что изменилось после действия, берётся из самих механизмов: события
 * `queryCache`/`mutationCache` (новый ключ, запрос, «помечен устаревшим», данные пришли), подписка стора Zustand
 * (`subscribe(state, prev)`), смена записи истории. Зоны макета подсвечиваются по этим записям, а не по своей копии логики.
 */

type Zone = 'url' | 'cache' | 'store' | 'local' | 'form' | 'server';
type Spot = 'filters' | 'search' | 'menu' | 'list' | 'card' | 'selected' | 'cart' | 'prices' | 'form';
const ZONE_OF: Record<Spot, Zone> = {
  filters: 'url',
  search: 'local',
  menu: 'local',
  list: 'cache',
  card: 'cache',
  selected: 'store',
  cart: 'store',
  prices: 'cache',
  form: 'form',
};
const ZONE_NAME: Record<Zone, string> = {
  url: 'адрес',
  cache: 'кэш запросов',
  store: 'Zustand',
  local: 'useState',
  form: 'форма',
  server: 'сервер',
};
const CATS: Record<string, string> = { '': 'Все', phones: 'Смартфоны', laptops: 'Ноутбуки', audio: 'Наушники' };
const NOVA = 1; // Nova S1 — первый товар каталога, 32 989 ₽ (числа урока)
const PAGE_SIZE = 4;
const DELAY = 300;
const DEBOUNCE = 400;

// ── фильтры ⇄ адрес: те же правила, что в задаче filtersToUrl ───────────────────────────
interface Filters {
  category: string;
  q: string;
  sort: string;
  page: number;
}
const DEFAULTS: Filters = { category: '', q: '', sort: 'popular', page: 1 };
const SORTS = ['popular', 'price', '-price'];
const ORDER: (keyof Filters)[] = ['category', 'q', 'sort', 'page'];
function parseFilters(search: string): Filters {
  const p = new URLSearchParams(search);
  const raw = p.get('page');
  const sort = p.get('sort') ?? '';
  return {
    category: p.get('category') ?? '',
    q: p.get('q') ?? '',
    sort: SORTS.includes(sort) ? sort : 'popular',
    page: raw !== null && /^[0-9]+$/.test(raw) && Number(raw) >= 1 ? Number(raw) : 1,
  };
}
function toSearch(f: Filters) {
  const p = new URLSearchParams();
  for (const k of ORDER) if (f[k] !== DEFAULTS[k]) p.set(k, String(f[k]));
  const s = p.toString();
  return s ? `?${s}` : '';
}
const patchFilters = (cur: Filters, patch: Partial<Filters>): Filters =>
  'page' in patch ? { ...cur, ...patch } : { ...cur, ...patch, page: 1 };

// ── журнал действия: внешний стор для зон ───────────────────────────────────────────────
interface Entry {
  zone: Zone;
  spot?: Spot;
  text: string;
}
class Tracker {
  action = '';
  entries: Entry[] = [];
  version = 0;
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  getVersion = () => this.version;
  private emit() {
    this.version++;
    this.listeners.forEach((fn) => fn());
  }
  begin(action: string) {
    this.action = action;
    this.entries = [];
    this.emit();
  }
  note(where: Spot | 'server', text: string) {
    if (this.entries.some((e) => e.text === text)) return; // StrictMode и повторные подписки
    this.entries = [...this.entries, where === 'server' ? { zone: 'server', text } : { zone: ZONE_OF[where], spot: where, text }];
    this.emit();
  }
  /** Номер первой записи, тронувшей место (с 1), или 0. */
  hit(spot: Spot) {
    return this.entries.findIndex((e) => e.spot === spot) + 1;
  }
}

/** История браузера в памяти: адрес — единственный источник фильтров. */
class History {
  stack = [''];
  index = 0;
  private listeners = new Set<() => void>();
  constructor(private t: Tracker) {}
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => void this.listeners.delete(fn);
  };
  get = () => this.stack[this.index];
  private go(next: string, how: string) {
    const prev = this.get();
    if (how === 'push') {
      this.stack = [...this.stack.slice(0, this.index + 1), next];
      this.index++;
    } else if (how === 'replace') this.stack = this.stack.map((s, i) => (i === this.index ? next : s));
    this.t.note('filters', `${how}: /${prev} → /${this.get()}`);
    this.listeners.forEach((fn) => fn());
  }
  push(next: string) {
    if (next !== this.get()) this.go(next, 'push');
  }
  replace(next: string) {
    if (next !== this.get()) this.go(next, 'replace');
  }
  back() {
    if (this.index === 0) return;
    this.index--;
    this.go(this.get(), 'назад');
  }
}

// ── клиентский стор: корзина и выбранный товар ──────────────────────────────────────────
interface Shop {
  /** Правильно: только id, объект — из кэша. */
  selectedId: number | null;
  /** Ошибка из урока: снимок объекта сервера в сторе. */
  selected: Product | null;
  lines: Record<number, number>;
  select: (p: Product, copy: boolean) => void;
  add: (id: number) => void;
  dec: (id: number) => void;
}
const makeStore = () =>
  createStore<Shop>((set) => ({
    selectedId: null,
    selected: null,
    lines: {},
    select: (p, copy) => set(copy ? { selectedId: p.id, selected: { ...p } } : { selectedId: p.id, selected: null }),
    add: (id) => set((s) => ({ lines: { ...s.lines, [id]: (s.lines[id] ?? 0) + 1 } })),
    dec: (id) =>
      set((s) => {
        const { [id]: qty, ...rest } = s.lines;
        return { lines: qty > 1 ? { ...rest, [id]: qty - 1 } : rest };
      }),
  }));

const rub = (n: number) => `${n.toLocaleString('ru')} ₽`;
const keyText = (k: QueryKey) => JSON.stringify(k);
const spotOfKey = (k: QueryKey): Spot => (k[1] === 'detail' ? 'card' : k[1] === 'all' ? 'prices' : 'list');

interface Model {
  api: AcademyApi;
  client: QueryClient;
  store: StoreApi<Shop>;
  hist: History;
  t: Tracker;
}
function createModel(): Model {
  const t = new Tracker();
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } });
  return { api: createApi({ delay: DELAY }), client, store: makeStore(), hist: new History(t), t };
}

// ── зоны макета ─────────────────────────────────────────────────────────────────────────
function SpotBox({ m, spot, title, children, className = '' }: { m: Model; spot: Spot; title: string; children: ReactNode; className?: string }) {
  useSyncExternalStore(m.t.subscribe, m.t.getVersion);
  const n = m.t.hit(spot);
  return (
    <div className={`smap-spot smap-${ZONE_OF[spot]} ${n ? 'hit' : ''} ${className}`} data-spot={spot}>
      <div className="smap-tag">
        {title} · <b>{ZONE_NAME[ZONE_OF[spot]]}</b>
        {n > 0 && <span className="smap-n">#{n}</span>}
      </div>
      {children}
    </div>
  );
}

const useFilters = (m: Model) => parseFilters(useSyncExternalStore(m.hist.subscribe, m.hist.get));

function useAll(m: Model) {
  return useQuery({
    queryKey: ['products', 'all'],
    queryFn: ({ signal }) => m.api.products.list({ pageSize: 48 }, { signal }),
  });
}
function useFavorite(m: Model) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (p: Product) => m.api.products.toggleFavorite(p.id, !p.favorite),
    onSuccess: (p) => {
      m.t.note('server', `200 OK: ${p.title} ${p.favorite ? '★' : '☆'} → invalidateQueries(["products"])`);
      return qc.invalidateQueries({ queryKey: ['products'] });
    },
  });
}

function Toolbar({ m }: { m: Model }) {
  const f = useFilters(m);
  const set = (label: string, patch: Partial<Filters>) => {
    m.t.begin(label);
    m.hist.push(toSearch(patchFilters(f, patch)));
  };
  return (
    <SpotBox m={m} spot="filters" title="Фильтры и страница">
      <div className="smap-addr">
        <button className="chip" onClick={() => (m.t.begin('«назад» в браузере'), m.hist.back())} aria-label="Назад">
          ←
        </button>
        <code>/{m.hist.get()}</code>
      </div>
      <div className="smap-row">
        <select
          aria-label="Категория"
          value={f.category}
          onChange={(e) => set(`сменить категорию на «${CATS[e.target.value]}»`, { category: e.target.value })}
        >
          {Object.entries(CATS).map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
        <select aria-label="Сортировка" value={f.sort} onChange={(e) => set('сменить сортировку', { sort: e.target.value })}>
          <option value="popular">Популярные</option>
          <option value="price">Дешевле</option>
          <option value="-price">Дороже</option>
        </select>
      </div>
    </SpotBox>
  );
}

function Search({ m }: { m: Model }) {
  const f = useFilters(m);
  const [draft, setDraft] = useState(f.q);
  const [menu, setMenu] = useState(false);
  const [seenQ, setSeenQ] = useState(f.q);
  if (f.q !== seenQ) {
    // адрес сменили снаружи («назад»): черновик догоняет адрес, иначе пауза записала бы старый текст обратно
    setSeenQ(f.q);
    if (draft.trim() !== f.q) setDraft(f.q);
  }
  useEffect(() => {
    if (draft.trim() === f.q) return;
    const id = setTimeout(() => m.hist.replace(toSearch(patchFilters(f, { q: draft.trim() }))), DEBOUNCE);
    return () => clearTimeout(id);
  }, [draft, f, m]);
  return (
    <div className="smap-pair">
      <SpotBox m={m} spot="search" title="Поле поиска">
        <input
          className="ag-input"
          aria-label="Поиск"
          placeholder="nova, pro…"
          value={draft}
          onChange={(e) => {
            m.t.begin('печатать в поиске');
            m.t.note('search', `draft: "${draft}" → "${e.target.value}"`);
            setDraft(e.target.value);
          }}
        />
        <div className="muted small">{draft.trim() === f.q ? 'совпадает с адресом' : `ещё не в адресе (пауза ${DEBOUNCE} мс)`}</div>
      </SpotBox>
      <SpotBox m={m} spot="menu" title="Меню в шапке">
        <button
          className="chip"
          onClick={() => {
            m.t.begin(menu ? 'закрыть меню' : 'открыть меню');
            m.t.note('menu', `open: ${menu} → ${!menu}`);
            setMenu(!menu);
          }}
        >
          Профиль {menu ? '▴' : '▾'}
        </button>
        {menu && <div className="small">Заказы · Выйти</div>}
      </SpotBox>
    </div>
  );
}

function List({ m, copy }: { m: Model; copy: boolean }) {
  const f = useFilters(m);
  const store = useStore(m.store);
  const fav = useFavorite(m);
  const q = useQuery({
    queryKey: ['products', 'list', f],
    queryFn: ({ signal }) =>
      m.api.products.list(
        { category: f.category || undefined, q: f.q || undefined, sort: f.sort === 'popular' ? undefined : f.sort, page: f.page, pageSize: PAGE_SIZE },
        { signal },
      ),
    placeholderData: keepPreviousData,
  });
  const data = q.data;
  return (
    <SpotBox m={m} spot="list" title="Список" className="smap-list">
      {!data ? (
        <div className="muted small">загрузка…</div>
      ) : (
        <>
          {data.items.length === 0 && <div className="muted small">ничего не найдено</div>}
          {data.items.map((p) => (
            <div key={p.id} className={`smap-item ${store.selectedId === p.id ? 'sel' : ''}`}>
              <button className="smap-link" onClick={() => (m.t.begin(`открыть ${p.title}`), store.select(p, copy))} aria-label={`Открыть ${p.title}`}>
                {p.title}
              </button>
              <span className="smap-price">{rub(p.price)}</span>
              <button className="chip" aria-label={`★ ${p.title}`} onClick={() => (m.t.begin(`нажать ★ у ${p.title}`), fav.mutate(p))}>
                {p.favorite ? '★' : '☆'}
              </button>
              <button className="chip" aria-label={`В корзину ${p.title}`} onClick={() => (m.t.begin(`добавить в корзину ${p.title}`), store.add(p.id))}>
                +
              </button>
            </div>
          ))}
          <div className="smap-row small">
            <button
              className="chip"
              disabled={f.page <= 1}
              onClick={() => (m.t.begin('страница назад'), m.hist.push(toSearch(patchFilters(f, { page: f.page - 1 }))))}
            >
              ←
            </button>
            {data.page} / {data.pageCount}
            <button
              className="chip"
              aria-label="Следующая страница"
              disabled={f.page >= data.pageCount}
              onClick={() => (m.t.begin('следующая страница'), m.hist.push(toSearch(patchFilters(f, { page: f.page + 1 }))))}
            >
              →
            </button>
            {q.isFetching && <span className="muted">обновляется…</span>}
          </div>
        </>
      )}
    </SpotBox>
  );
}

function Card({ m, copy }: { m: Model; copy: boolean }) {
  const { selectedId, selected } = useStore(m.store);
  const fav = useFavorite(m);
  const detail = useQuery({
    queryKey: ['products', 'detail', copy ? null : selectedId],
    queryFn: ({ signal }) => m.api.products.get(selectedId!, { signal }),
    enabled: selectedId !== null && !copy,
  });
  const all = useAll(m);
  const p = copy ? selected : detail.data;
  const truth = all.data?.items.find((x) => x.id === selectedId);
  const diverged = copy && p && truth && (truth.favorite !== p.favorite || truth.price !== p.price);
  return (
    <div className="smap-card">
      <SpotBox m={m} spot="card" title={copy ? 'Карточка — из снимка в сторе' : 'Карточка'} className={diverged ? 'smap-bad' : ''}>
        {selectedId === null ? (
          <div className="muted small">нажми на название товара в списке</div>
        ) : !p ? (
          <div className="muted small">загрузка…</div>
        ) : (
          <>
            <div>
              <b>{p.title}</b>{' '}
              <button className="chip" aria-label="★ в карточке" onClick={() => (m.t.begin(`нажать ★ в карточке ${p.title}`), fav.mutate(truth ?? p))}>
                {p.favorite ? '★' : '☆'}
              </button>
            </div>
            <div>Цена: {rub(p.price)}</div>
            {diverged && (
              <div className="egv-warn small" role="alert">
                Расхождение: в сторе {p.favorite ? '★' : '☆'} {rub(p.price)}, на сервере {truth.favorite ? '★' : '☆'} {rub(truth.price)}
              </div>
            )}
          </>
        )}
      </SpotBox>
      <SpotBox m={m} spot="selected" title="Какой товар открыт">
        <code className="small">
          {copy ? `selected: ${selected ? `{ id: ${selected.id}, title, price, favorite… }` : 'null'}` : `selectedId: ${selectedId}`}
        </code>
      </SpotBox>
    </div>
  );
}

function Cart({ m }: { m: Model }) {
  const { lines, dec } = useStore(m.store);
  const all = useAll(m);
  const byId = new Map((all.data?.items ?? []).map((p) => [p.id, p]));
  const rows = Object.entries(lines).map(([id, qty]) => ({ id: Number(id), qty, p: byId.get(Number(id)) }));
  const total = rows.reduce((s, r) => s + (r.p ? r.p.price * r.qty : 0), 0);
  return (
    <SpotBox m={m} spot="cart" title={`Корзина (${rows.reduce((s, r) => s + r.qty, 0)})`}>
      <code className="small">lines: {JSON.stringify(lines)}</code>
      {rows.map((r) => (
        <div key={r.id} className="smap-item small">
          <span>
            {r.p?.title ?? `#${r.id}`} × {r.qty}
          </span>
          <span className="smap-price">{r.p ? rub(r.p.price * r.qty) : '…'}</span>
          <button className="chip" aria-label={`Убавить ${r.p?.title ?? r.id}`} onClick={() => (m.t.begin('убавить в корзине'), dec(r.id))}>
            −
          </button>
        </div>
      ))}
      <SpotBox m={m} spot="prices" title="Цены для корзины">
        <div className="small">
          <code>["products","all"]</code> · Итого: <b className="smap-total">{rub(total)}</b> <span className="muted">— считается при чтении</span>
        </div>
      </SpotBox>
    </SpotBox>
  );
}

function Checkout({ m }: { m: Model }) {
  const [name, setName] = useState('');
  return (
    <SpotBox m={m} spot="form" title="Оформление заказа">
      <input
        className="ag-input"
        aria-label="Имя получателя"
        placeholder="Имя получателя"
        value={name}
        onChange={(e) => {
          m.t.begin('печатать в форме');
          m.t.note('form', `name: "${name}" → "${e.target.value}"`);
          setName(e.target.value);
        }}
      />
      <div className="muted small">черновик живёт в форме, в общий стор не поднимается</div>
    </SpotBox>
  );
}

function Journal({ m }: { m: Model }) {
  useSyncExternalStore(m.t.subscribe, m.t.getVersion);
  const touched = new Set(m.t.entries.map((e) => e.zone));
  const untouched = (['url', 'cache', 'store', 'local', 'form'] as Zone[]).filter((z) => !touched.has(z));
  return (
    <div className="cm-log smap-log" aria-live="polite">
      {!m.t.action ? (
        <span className="muted">Нажимай прямо в макете: ★, «+», категория, поиск. Здесь — что изменилось и по какой связи.</span>
      ) : (
        <>
          <div className="smap-act">Действие: {m.t.action}</div>
          {m.t.entries.map((e, i) => (
            <div key={i} className={`smap-entry smap-${e.zone}`}>
              #{i + 1} {ZONE_NAME[e.zone]}: {e.text}
            </div>
          ))}
          {untouched.length > 0 && <div className="smap-same">Не изменилось: {untouched.map((z) => ZONE_NAME[z]).join(', ')}</div>}
        </>
      )}
    </div>
  );
}

function Demo({ copy }: { copy: boolean }) {
  const [m] = useState(createModel);
  useEffect(() => {
    const offQ = m.client.getQueryCache().subscribe((ev) => {
      const k = ev.query.queryKey;
      if (k[0] !== 'products' || (k[1] === 'detail' && k[2] === null)) return;
      const spot = spotOfKey(k);
      if (ev.type === 'added') m.t.note(spot, `новый ключ ${keyText(k)}`);
      else if (ev.type === 'observerAdded' && ev.query.state.status === 'success' && !ev.query.isStale())
        m.t.note(spot, `${keyText(k)} уже в кэше и свежий — без запроса`);
      else if (ev.type === 'updated') {
        const a = ev.action.type;
        if (a === 'invalidate') m.t.note(spot, `${keyText(k)} помечен устаревшим (префикс ["products"])`);
        else if (a === 'fetch') m.t.note(spot, `${keyText(k)} — запрос к серверу`);
        else if (a === 'success') m.t.note(spot, `${keyText(k)} — данные пришли`);
      }
    });
    const offM = m.client.getMutationCache().subscribe((ev) => {
      if (ev.type !== 'updated' || !ev.mutation) return;
      const p = ev.mutation.state.variables as Product;
      if (ev.action.type === 'pending') m.t.note('server', `POST /products/${p.id}/favorite — мутация, стор не участвует`);
    });
    const offS = m.store.subscribe((s, prev) => {
      if (s.lines !== prev.lines) m.t.note('cart', `lines: ${JSON.stringify(prev.lines)} → ${JSON.stringify(s.lines)}`);
      if (s.selected !== prev.selected && s.selected)
        m.t.note('selected', `selected: снимок «${s.selected.title}», ${s.selected.favorite ? '★' : '☆'}, ${rub(s.selected.price)}`);
      else if (s.selectedId !== prev.selectedId) m.t.note('selected', `selectedId: ${prev.selectedId} → ${s.selectedId}`);
    });
    return () => {
      offQ();
      offM();
      offS();
    };
  }, [m]);

  const priceDrop = async () => {
    m.t.begin('на сервере изменили цену Nova S1');
    await m.api.products.update(NOVA, { price: 1000 }, { delay: 0 });
    m.t.note('server', 'PATCH /products/1 { price: 1000 } — меняет кто-то другой; кэш перезапрашивает при возврате на вкладку');
    await m.client.invalidateQueries({ queryKey: ['products'] });
  };

  return (
    <QueryClientProvider client={m.client}>
      <div className="smap-shop">
        <Toolbar m={m} />
        <Search m={m} />
        <div className="smap-main">
          <List m={m} copy={copy} />
          <Card m={m} copy={copy} />
        </div>
        <div className="smap-main">
          <Cart m={m} />
          <Checkout m={m} />
        </div>
      </div>
      <div className="viz-controls">
        <button className="chip" onClick={priceDrop}>
          Сервер: цена Nova S1 → 1 000 ₽
        </button>
      </div>
      <Journal m={m} />
    </QueryClientProvider>
  );
}

/** Карта состояния магазина SHOP-900: пять мест, где живут данные, и какие из них меняет каждое действие. */
export function StateMapViz() {
  const [key, setKey] = useState(0);
  const [copy, setCopy] = useState(false);
  return (
    <figure className="viz state-map">
      <figcaption className="viz-title">Где живёт каждое значение экрана и что меняет действие</figcaption>
      <div className="viz-controls">
        <button className="btn" onClick={() => setKey((k) => k + 1)}>
          Сначала
        </button>
        <label className="small">
          <input
            type="checkbox"
            checked={copy}
            onChange={(e) => {
              setCopy(e.target.checked);
              setKey((k) => k + 1);
            }}
          />{' '}
          положить копию товара в стор (ошибка из слоя 2)
        </label>
      </div>
      <Demo key={key} copy={copy} />
      <div className="ag-legend small">
        {(['url', 'cache', 'store', 'local', 'form'] as Zone[]).map((z) => (
          <span key={z} className={`smap-key smap-${z}`}>
            {ZONE_NAME[z]}
          </span>
        ))}
        <span className="muted">яркая рамка и #n — место изменилось в этом действии (n — порядок); события — из queryCache, подписки Zustand и истории</span>
      </div>
    </figure>
  );
}
