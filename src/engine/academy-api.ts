// Общий фейковый API для практикумов модулей 10–12 (импорт в песочнице: `import { api } from '@academy/api'`).
//
// Данные детерминированные (без Math.random): одни и те же товары, заказы, задачи в каждом запуске и тесте.
// Два способа звать: методы (`api.products.list({ page: 2 })`) и fetch (`api.fetch('/api/products?page=2')`) — второй
// нужен библиотекам, которые сами делают HTTP-запросы (RTK Query `fetchBaseQuery({ fetchFn })`, loaders роутеров).
//
// Задержка: по умолчанию 300 мс в превью и 0 в тестах (ответ всё равно асинхронный — состояние загрузки видно на
// первом рендере). Ошибки: `api.failNext(n, status)` — следующие n запросов упадут; `{ fail: true }` — один вызов.
// Отмена: `{ signal }` — запрос отклоняется с `AbortError`, таймер снимается. Журнал запросов — `api.log`.

export type OrderStatus = 'new' | 'paid' | 'shipped' | 'delivered' | 'cancelled';
export type TaskStatus = 'todo' | 'doing' | 'done';
export type Role = 'admin' | 'manager' | 'user';

export interface Category { id: string; title: string }
export interface Product {
  id: number;
  title: string;
  category: string;
  price: number;
  rating: number;
  stock: number;
  favorite: boolean;
  description: string;
}
export interface Review { id: number; productId: number; author: string; rating: number; text: string; createdAt: string }
export interface OrderItem { productId: number; title: string; price: number; qty: number }
export interface Order {
  id: number;
  number: string;
  customer: string;
  status: OrderStatus;
  items: OrderItem[];
  total: number;
  createdAt: string;
}
export interface User { id: number; name: string; email: string; login: string; role: Role }
export interface Project { id: number; title: string; color: string }
export interface Task {
  id: number;
  projectId: number;
  title: string;
  status: TaskStatus;
  priority: 1 | 2 | 3;
  assigneeId: number;
  createdAt: string;
}
export interface Comment { id: number; author: string; text: string; createdAt: string }
export interface Region { id: string; country: string; title: string }
export interface City { id: string; region: string; title: string }

export interface Page<T> { items: T[]; total: number; page: number; pageSize: number; pageCount: number }
export interface CursorPage<T> { items: T[]; nextCursor: number | null }
export interface CallOptions { signal?: AbortSignal; delay?: number; fail?: boolean | number }

export class ApiError extends Error {
  status: number;
  data: { message: string; fieldErrors?: Record<string, string> };
  constructor(status: number, data: { message: string; fieldErrors?: Record<string, string> }) {
    super(data.message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export interface LogRecord { method: string; url: string; status: number; start: number; end: number }

// ── Данные ────────────────────────────────────────────────────────────────────────────────────────────────

const CATEGORIES: Category[] = [
  { id: 'phones', title: 'Смартфоны' },
  { id: 'laptops', title: 'Ноутбуки' },
  { id: 'audio', title: 'Наушники и колонки' },
  { id: 'watches', title: 'Часы' },
  { id: 'tablets', title: 'Планшеты' },
  { id: 'accessories', title: 'Аксессуары' },
];
const BRANDS = ['Nova', 'Orbit', 'Pixelon', 'Kvant', 'Sever', 'Luna', 'Vega', 'Altai'];
const MODELS: Record<string, string[]> = {
  phones: ['S1', 'S2 Pro', 'Mini', 'Max'],
  laptops: ['Air 13', 'Pro 14', 'Book 15', 'Studio 16'],
  audio: ['Buds', 'Buds Pro', 'Bass', 'Home'],
  watches: ['Fit', 'Run', 'Classic', 'Kids'],
  tablets: ['Tab 8', 'Tab 10', 'Tab 11 Pro', 'Note'],
  accessories: ['Чехол', 'Зарядка 65 Вт', 'Кабель USB-C', 'Подставка'],
};
const BASE_PRICE: Record<string, number> = { phones: 29990, laptops: 74990, audio: 6990, watches: 12990, tablets: 24990, accessories: 990 };
const NAMES = ['Анна Смирнова', 'Борис Петров', 'Вера Иванова', 'Глеб Соколов', 'Дарья Кузнецова', 'Егор Попов', 'Жанна Волкова', 'Илья Морозов'];
const REVIEW_TEXTS = [
  'Пользуюсь месяц, всё устраивает.',
  'Цена кусается, но качество на уровне.',
  'Доставили быстро, упаковка целая.',
  'Батарея держит меньше, чем обещали.',
  'Лучшее, что брал за последний год.',
  'Есть мелкие недочёты, но в целом хорошо.',
];
const TASK_TITLES = [
  'Сверстать карточку товара', 'Подключить оплату', 'Починить фильтр по цене', 'Написать тесты корзины',
  'Обновить зависимости', 'Ускорить список заказов', 'Добавить тёмную тему', 'Перевести на TypeScript',
  'Настроить CI', 'Разобрать ошибки Sentry',
];
const ORDER_STATUSES: OrderStatus[] = ['new', 'paid', 'shipped', 'delivered', 'cancelled'];
const COUNTRIES = [{ id: 'ru', title: 'Россия' }, { id: 'kz', title: 'Казахстан' }];
const REGIONS: Region[] = [
  { id: 'msk', country: 'ru', title: 'Москва и область' },
  { id: 'spb', country: 'ru', title: 'Санкт-Петербург и область' },
  { id: 'tat', country: 'ru', title: 'Татарстан' },
  { id: 'ala', country: 'kz', title: 'Алматинская область' },
  { id: 'ast', country: 'kz', title: 'Астана' },
];
const CITIES: City[] = [
  { id: 'msk-1', region: 'msk', title: 'Москва' }, { id: 'msk-2', region: 'msk', title: 'Подольск' },
  { id: 'spb-1', region: 'spb', title: 'Санкт-Петербург' }, { id: 'spb-2', region: 'spb', title: 'Гатчина' },
  { id: 'tat-1', region: 'tat', title: 'Казань' }, { id: 'tat-2', region: 'tat', title: 'Набережные Челны' },
  { id: 'ala-1', region: 'ala', title: 'Алматы' }, { id: 'ast-1', region: 'ast', title: 'Астана' },
];

/** Дата «2026-11-01 + n часов» строкой ISO: одинаковая в любом часовом поясе. */
const isoAt = (hours: number) => new Date(Date.UTC(2026, 10, 1) + hours * 3_600_000).toISOString();

interface Db {
  products: Product[];
  reviews: Review[];
  orders: Order[];
  users: User[];
  projects: Project[];
  tasks: Task[];
  comments: Comment[];
  employees: { id: number; email: string; [key: string]: unknown }[];
  applications: { id: number; [key: string]: unknown }[];
}

function seed(): Db {
  const products: Product[] = [];
  CATEGORIES.forEach((cat, c) => {
    for (let i = 0; i < 8; i++) {
      const id = c * 8 + i + 1;
      const brand = BRANDS[(c * 3 + i) % BRANDS.length];
      const model = MODELS[cat.id][i % 4];
      products.push({
        id,
        title: `${brand} ${model}`,
        category: cat.id,
        price: BASE_PRICE[cat.id] + ((id * 37) % 9) * Math.round(BASE_PRICE[cat.id] / 10),
        rating: Math.round((3 + ((id * 7) % 21) / 10) * 10) / 10,
        stock: (id * 5) % 13,
        favorite: false,
        description: `${cat.title}: ${brand} ${model}. Гарантия ${1 + (id % 3)} г.`,
      });
    }
  });
  const reviews: Review[] = [];
  for (let id = 1; id <= 60; id++) {
    reviews.push({
      id,
      productId: ((id - 1) % 6) + 1,
      author: NAMES[(id * 3) % NAMES.length],
      rating: 1 + ((id * 4) % 5),
      text: REVIEW_TEXTS[id % REVIEW_TEXTS.length],
      createdAt: isoAt(1000 - id * 7),
    });
  }
  const orders: Order[] = [];
  for (let id = 1; id <= 30; id++) {
    const items: OrderItem[] = [];
    for (let k = 0; k < 1 + (id % 3); k++) {
      const p = products[(id * 7 + k * 11) % products.length];
      items.push({ productId: p.id, title: p.title, price: p.price, qty: 1 + ((id + k) % 2) });
    }
    orders.push({
      id,
      number: `A-${String(1000 + id)}`,
      customer: NAMES[id % NAMES.length],
      status: ORDER_STATUSES[(id * 3) % 5],
      items,
      total: items.reduce((s, it) => s + it.price * it.qty, 0),
      createdAt: isoAt(id * 9),
    });
  }
  const users: User[] = NAMES.map((name, i) => ({
    id: i + 1,
    name,
    email: `user${i + 1}@shop.test`,
    login: ['anna', 'boris', 'vera', 'gleb', 'dasha', 'egor', 'zhanna', 'ilya'][i],
    role: i === 0 ? 'admin' : i < 3 ? 'manager' : 'user',
  }));
  const projects: Project[] = [
    { id: 1, title: 'Магазин', color: '#3b82f6' },
    { id: 2, title: 'Админка', color: '#22c55e' },
    { id: 3, title: 'Мобильное приложение', color: '#f59e0b' },
    { id: 4, title: 'Сайт компании', color: '#a855f7' },
  ];
  const statuses: TaskStatus[] = ['todo', 'doing', 'done'];
  const tasks: Task[] = [];
  for (let id = 1; id <= 40; id++) {
    tasks.push({
      id,
      projectId: ((id - 1) % 4) + 1,
      title: `${TASK_TITLES[(id - 1) % TASK_TITLES.length]} #${id}`,
      status: statuses[(id * 2) % 3],
      priority: (((id * 5) % 3) + 1) as 1 | 2 | 3,
      assigneeId: ((id * 3) % 8) + 1,
      createdAt: isoAt(id * 5),
    });
  }
  const comments: Comment[] = [
    { id: 1, author: 'Анна Смирнова', text: 'Отличная статья!', createdAt: isoAt(10) },
    { id: 2, author: 'Борис Петров', text: 'А можно пример с формой?', createdAt: isoAt(20) },
  ];
  return { products, reviews, orders, users, projects, tasks, comments, employees: [], applications: [] };
}

// ── Запросы ───────────────────────────────────────────────────────────────────────────────────────────────

type Query = Record<string, string>;
type Handler = (params: string[], query: Query, body: Record<string, unknown> | undefined, db: Db) => unknown;

const notFound = (what: string): never => {
  throw new ApiError(404, { message: `${what} не найден` });
};
const int = (v: string | undefined, def: number) => (v === undefined || v === '' ? def : Number(v));

function paginate<T>(list: T[], query: Query, defSize = 10): Page<T> {
  const pageSize = int(query.pageSize, defSize);
  const pageCount = Math.max(1, Math.ceil(list.length / pageSize));
  const page = int(query.page, 1);
  return { items: list.slice((page - 1) * pageSize, page * pageSize), total: list.length, page, pageSize, pageCount };
}

function sortBy<T>(list: T[], sort: string | undefined): T[] {
  if (!sort) return list;
  const desc = sort.startsWith('-');
  const key = (desc ? sort.slice(1) : sort) as keyof T;
  return [...list].sort((a, b) => {
    const x = a[key], y = b[key];
    const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'ru');
    return desc ? -r : r;
  });
}

const ROUTES: [string, string, Handler][] = [
  ['GET', '/categories', () => CATEGORIES],
  ['GET', '/products', (_, q, __, db) => {
    let list = db.products;
    if (q.category) list = list.filter((p) => p.category === q.category);
    if (q.q) list = list.filter((p) => p.title.toLowerCase().includes(q.q.toLowerCase()));
    if (q.minPrice) list = list.filter((p) => p.price >= Number(q.minPrice));
    if (q.maxPrice) list = list.filter((p) => p.price <= Number(q.maxPrice));
    if (q.favorite === 'true') list = list.filter((p) => p.favorite);
    return paginate(sortBy(list, q.sort), q, 12);
  }],
  ['GET', '/products/:id', ([id], _, __, db) => db.products.find((p) => p.id === Number(id)) ?? notFound('Товар')],
  ['PATCH', '/products/:id', ([id], _, body, db) => {
    const p = db.products.find((x) => x.id === Number(id)) ?? notFound('Товар');
    return Object.assign(p, body);
  }],
  ['POST', '/products/:id/favorite', ([id], _, body, db) => {
    const p = db.products.find((x) => x.id === Number(id)) ?? notFound('Товар');
    p.favorite = typeof body?.favorite === 'boolean' ? body.favorite : !p.favorite;
    return p;
  }],
  ['GET', '/reviews', (_, q, __, db) => {
    const list = q.productId ? db.reviews.filter((r) => r.productId === Number(q.productId)) : db.reviews;
    const start = int(q.cursor, 0);
    const limit = int(q.limit, 5);
    const items = list.slice(start, start + limit);
    return { items, nextCursor: start + limit < list.length ? start + limit : null } satisfies CursorPage<Review>;
  }],
  ['GET', '/orders', (_, q, __, db) => {
    let list = db.orders;
    if (q.status) list = list.filter((o) => o.status === q.status);
    if (q.q) list = list.filter((o) => (o.number + o.customer).toLowerCase().includes(q.q.toLowerCase()));
    return paginate(sortBy(list, q.sort ?? '-createdAt'), q, 10);
  }],
  ['GET', '/orders/:id', ([id], _, __, db) => db.orders.find((o) => o.id === Number(id)) ?? notFound('Заказ')],
  ['PATCH', '/orders/:id', ([id], _, body, db) => {
    const o = db.orders.find((x) => x.id === Number(id)) ?? notFound('Заказ');
    if (body?.status !== undefined && !ORDER_STATUSES.includes(body.status as OrderStatus)) {
      throw new ApiError(400, { message: 'Неизвестный статус', fieldErrors: { status: 'Неизвестный статус' } });
    }
    if (o.status === 'cancelled' && body?.status && body.status !== 'cancelled') {
      throw new ApiError(409, { message: 'Отменённый заказ нельзя вернуть в работу' });
    }
    return Object.assign(o, body);
  }],
  ['POST', '/orders', (_, __, body, db) => {
    const items = (body?.items as OrderItem[] | undefined) ?? [];
    if (!items.length) throw new ApiError(400, { message: 'Пустой заказ', fieldErrors: { items: 'Добавьте товары' } });
    const id = Math.max(0, ...db.orders.map((o) => o.id)) + 1;
    const order: Order = {
      id,
      number: `A-${1000 + id}`,
      customer: String(body?.customer ?? 'Гость'),
      status: 'new',
      items,
      total: items.reduce((s, it) => s + it.price * it.qty, 0),
      createdAt: isoAt(id * 9),
    };
    db.orders.push(order);
    return order;
  }],
  ['GET', '/users', (_, __, ___, db) => db.users],
  ['GET', '/users/:id', ([id], _, __, db) => db.users.find((u) => u.id === Number(id)) ?? notFound('Пользователь')],
  ['GET', '/logins/check', (_, q, __, db) => ({ login: q.value, available: !db.users.some((u) => u.login === q.value) })],
  ['POST', '/login', (_, __, body, db) => {
    const user = db.users.find((u) => u.email === body?.email || u.login === body?.email);
    if (!user || body?.password !== 'secret') throw new ApiError(401, { message: 'Неверный логин или пароль' });
    return { token: `token-${user.id}`, user };
  }],
  ['GET', '/projects', (_, __, ___, db) => db.projects],
  ['GET', '/projects/:id', ([id], _, __, db) => db.projects.find((p) => p.id === Number(id)) ?? notFound('Проект')],
  ['GET', '/tasks', (_, q, __, db) => {
    let list = db.tasks;
    if (q.projectId) list = list.filter((t) => t.projectId === Number(q.projectId));
    if (q.status) list = list.filter((t) => t.status === q.status);
    if (q.assigneeId) list = list.filter((t) => t.assigneeId === Number(q.assigneeId));
    if (q.q) list = list.filter((t) => t.title.toLowerCase().includes(q.q.toLowerCase()));
    return paginate(sortBy(list, q.sort), q, 10);
  }],
  ['GET', '/tasks/:id', ([id], _, __, db) => db.tasks.find((t) => t.id === Number(id)) ?? notFound('Задача')],
  ['POST', '/tasks', (_, __, body, db) => {
    if (!body?.title || String(body.title).trim().length < 3) {
      throw new ApiError(400, { message: 'Ошибка в полях', fieldErrors: { title: 'Не короче 3 символов' } });
    }
    const id = Math.max(0, ...db.tasks.map((t) => t.id)) + 1;
    const task: Task = { id, projectId: 1, status: 'todo', priority: 2, assigneeId: 1, createdAt: isoAt(id * 5), ...(body as object), title: String(body.title) };
    db.tasks.push(task);
    return task;
  }],
  ['PATCH', '/tasks/:id', ([id], _, body, db) => Object.assign(db.tasks.find((t) => t.id === Number(id)) ?? notFound('Задача'), body)],
  ['DELETE', '/tasks/:id', ([id], _, __, db) => {
    const i = db.tasks.findIndex((t) => t.id === Number(id));
    if (i < 0) notFound('Задача');
    db.tasks.splice(i, 1);
    return { ok: true };
  }],
  ['GET', '/comments', (_, __, ___, db) => db.comments],
  ['POST', '/comments', (_, __, body, db) => {
    const text = String(body?.text ?? '').trim();
    if (text.length < 2) throw new ApiError(400, { message: 'Ошибка в полях', fieldErrors: { text: 'Слишком короткий комментарий' } });
    const comment: Comment = { id: db.comments.length + 1, author: String(body?.author ?? 'Гость'), text, createdAt: isoAt(100 + db.comments.length) };
    db.comments.push(comment);
    return comment;
  }],
  ['POST', '/employees', (_, __, body, db) => {
    const email = String(body?.email ?? '');
    if (db.users.some((u) => u.email === email) || db.employees.some((e) => e.email === email)) {
      throw new ApiError(422, { message: 'Проверьте поля', fieldErrors: { email: 'Этот email уже занят' } });
    }
    const employee = { ...(body as object), id: db.employees.length + 1, email };
    db.employees.push(employee);
    return employee;
  }],
  ['POST', '/applications', (_, __, body, db) => {
    const income = Number(body?.income ?? 0);
    if (income > 0 && income < 20000) {
      throw new ApiError(422, { message: 'Проверьте поля', fieldErrors: { income: 'Доход ниже минимального (20 000 ₽)' } });
    }
    const application = { ...(body as object), id: db.applications.length + 1 };
    db.applications.push(application);
    return application;
  }],
  ['GET', '/countries', () => COUNTRIES],
  ['GET', '/regions', (_, q) => REGIONS.filter((r) => r.country === q.country)],
  ['GET', '/cities', (_, q) => CITIES.filter((c) => c.region === q.region)],
];

function match(method: string, path: string): { handler: Handler; params: string[] } | null {
  const parts = path.split('/').filter(Boolean);
  for (const [m, pattern, handler] of ROUTES) {
    if (m !== method) continue;
    const pp = pattern.split('/').filter(Boolean);
    if (pp.length !== parts.length) continue;
    const params: string[] = [];
    if (pp.every((seg, i) => (seg.startsWith(':') ? (params.push(decodeURIComponent(parts[i])), true) : seg === parts[i]))) {
      return { handler, params };
    }
  }
  return null;
}

const defaultDelay = () => ((globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT ? 0 : 300);
const abortError = () => new DOMException('Запрос отменён', 'AbortError');
const clone = <T,>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)));

export interface AcademyApi {
  /** Журнал запросов: метод, адрес, статус, время начала и конца (мс от создания API). */
  log: LogRecord[];
  /** Задержка ответа, мс. `null` — по умолчанию (300 в превью, 0 в тестах). */
  delay: number | null;
  /** Следующие `count` запросов закончатся ошибкой `status` (0 — «сеть недоступна»). */
  failNext(count?: number, status?: number): void;
  /** Вернуть данные и настройки к исходным. */
  reset(): void;
  /** Универсальный запрос: `request('PATCH', '/orders/3', { status: 'paid' })`. */
  request<T = unknown>(method: string, url: string, body?: unknown, options?: CallOptions): Promise<T>;
  /** Совместим с `fetch`: адреса `/api/...` (префикс `/api` необязателен), ответ — настоящий `Response` с JSON. */
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
  categories(o?: CallOptions): Promise<Category[]>;
  products: {
    list(q?: { page?: number; pageSize?: number; category?: string; q?: string; sort?: string; minPrice?: number; maxPrice?: number; favorite?: boolean }, o?: CallOptions): Promise<Page<Product>>;
    get(id: number, o?: CallOptions): Promise<Product>;
    update(id: number, patch: Partial<Product>, o?: CallOptions): Promise<Product>;
    toggleFavorite(id: number, favorite?: boolean, o?: CallOptions): Promise<Product>;
  };
  reviews: { list(q?: { productId?: number; cursor?: number; limit?: number }, o?: CallOptions): Promise<CursorPage<Review>> };
  orders: {
    list(q?: { page?: number; pageSize?: number; status?: OrderStatus; q?: string; sort?: string }, o?: CallOptions): Promise<Page<Order>>;
    get(id: number, o?: CallOptions): Promise<Order>;
    update(id: number, patch: Partial<Order>, o?: CallOptions): Promise<Order>;
    create(body: { customer: string; items: OrderItem[] }, o?: CallOptions): Promise<Order>;
  };
  users: {
    list(o?: CallOptions): Promise<User[]>;
    get(id: number, o?: CallOptions): Promise<User>;
    checkLogin(value: string, o?: CallOptions): Promise<{ login: string; available: boolean }>;
    login(email: string, password: string, o?: CallOptions): Promise<{ token: string; user: User }>;
  };
  projects: { list(o?: CallOptions): Promise<Project[]>; get(id: number, o?: CallOptions): Promise<Project> };
  tasks: {
    list(q?: { page?: number; pageSize?: number; projectId?: number; status?: TaskStatus; assigneeId?: number; q?: string; sort?: string }, o?: CallOptions): Promise<Page<Task>>;
    get(id: number, o?: CallOptions): Promise<Task>;
    create(body: Partial<Task> & { title: string }, o?: CallOptions): Promise<Task>;
    update(id: number, patch: Partial<Task>, o?: CallOptions): Promise<Task>;
    remove(id: number, o?: CallOptions): Promise<{ ok: true }>;
  };
  comments: { list(o?: CallOptions): Promise<Comment[]>; create(body: { text: string; author?: string }, o?: CallOptions): Promise<Comment> };
  employees: { create(body: Record<string, unknown> & { email: string }, o?: CallOptions): Promise<Record<string, unknown>> };
  applications: { create(body: Record<string, unknown>, o?: CallOptions): Promise<Record<string, unknown>> };
  geo: {
    countries(o?: CallOptions): Promise<{ id: string; title: string }[]>;
    regions(country: string, o?: CallOptions): Promise<Region[]>;
    cities(region: string, o?: CallOptions): Promise<City[]>;
  };
}

const qs = (q: object = {}) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : '';
};

export function createApi(options: { delay?: number } = {}): AcademyApi {
  let db = seed();
  let failQueue: number[] = [];
  const born = Date.now();

  const api: AcademyApi = {
    log: [],
    delay: options.delay ?? null,
    failNext(count = 1, status = 500) {
      for (let i = 0; i < count; i++) failQueue.push(status);
    },
    reset() {
      db = seed();
      failQueue = [];
      api.log.length = 0;
      api.delay = options.delay ?? null;
    },
    request<T>(method: string, url: string, body?: unknown, o: CallOptions = {}): Promise<T> {
      method = method.toUpperCase();
      const parsed = new URL(url, 'http://api.local');
      const path = parsed.pathname.replace(/^\/api(?=\/|$)/, '') || '/';
      const query = Object.fromEntries(parsed.searchParams) as Query;
      const record: LogRecord = { method, url: path + parsed.search, status: 0, start: Date.now() - born, end: -1 };
      api.log.push(record);
      const forced = o.fail ? (o.fail === true ? 500 : o.fail) : failQueue.shift();
      const ms = o.delay ?? api.delay ?? defaultDelay();
      return new Promise<T>((resolve, reject) => {
        if (o.signal?.aborted) return reject(abortError());
        const finish = () => {
          o.signal?.removeEventListener('abort', onAbort);
          record.end = Date.now() - born;
          try {
            if (forced !== undefined) {
              record.status = forced;
              if (forced === 0) throw new TypeError('Failed to fetch');
              throw new ApiError(forced, { message: forced >= 500 ? 'Сервер недоступен, попробуйте ещё раз' : `Ошибка ${forced}` });
            }
            const found = match(method, path);
            if (!found) throw new ApiError(404, { message: `Нет такого адреса: ${method} ${path}` });
            const result = clone(found.handler(found.params, query, clone(body) as Record<string, unknown>, db)) as T;
            record.status = 200;
            resolve(result);
          } catch (error) {
            if (error instanceof ApiError) record.status = error.status;
            reject(error);
          }
        };
        const timer = setTimeout(finish, ms);
        const onAbort = () => {
          clearTimeout(timer);
          record.status = -1;
          record.end = Date.now() - born;
          reject(abortError());
        };
        o.signal?.addEventListener('abort', onAbort, { once: true });
      });
    },
    async fetch(input, init = {}) {
      const req = typeof Request !== 'undefined' && input instanceof Request ? input : null;
      const url = req ? req.url : String(input);
      const method = init.method ?? req?.method ?? 'GET';
      let raw: unknown = init.body;
      if (raw === undefined && req && method !== 'GET' && method !== 'HEAD') raw = await req.clone().text();
      const body = typeof raw === 'string' && raw ? JSON.parse(raw) : undefined;
      const signal = init.signal ?? req?.signal ?? undefined;
      try {
        const data = await api.request(method, url, body, { signal });
        return new Response(JSON.stringify(data ?? null), { status: 200, headers: { 'Content-Type': 'application/json' } });
      } catch (error) {
        if (error instanceof ApiError) {
          return new Response(JSON.stringify(error.data), { status: error.status, headers: { 'Content-Type': 'application/json' } });
        }
        throw error;
      }
    },
    categories: (o) => api.request('GET', '/categories', undefined, o),
    products: {
      list: (q, o) => api.request('GET', `/products${qs(q)}`, undefined, o),
      get: (id, o) => api.request('GET', `/products/${id}`, undefined, o),
      update: (id, patch, o) => api.request('PATCH', `/products/${id}`, patch, o),
      toggleFavorite: (id, favorite, o) => api.request('POST', `/products/${id}/favorite`, { favorite }, o),
    },
    reviews: { list: (q, o) => api.request('GET', `/reviews${qs(q)}`, undefined, o) },
    orders: {
      list: (q, o) => api.request('GET', `/orders${qs(q)}`, undefined, o),
      get: (id, o) => api.request('GET', `/orders/${id}`, undefined, o),
      update: (id, patch, o) => api.request('PATCH', `/orders/${id}`, patch, o),
      create: (body, o) => api.request('POST', '/orders', body, o),
    },
    users: {
      list: (o) => api.request('GET', '/users', undefined, o),
      get: (id, o) => api.request('GET', `/users/${id}`, undefined, o),
      checkLogin: (value, o) => api.request('GET', `/logins/check${qs({ value })}`, undefined, o),
      login: (email, password, o) => api.request('POST', '/login', { email, password }, o),
    },
    projects: {
      list: (o) => api.request('GET', '/projects', undefined, o),
      get: (id, o) => api.request('GET', `/projects/${id}`, undefined, o),
    },
    tasks: {
      list: (q, o) => api.request('GET', `/tasks${qs(q)}`, undefined, o),
      get: (id, o) => api.request('GET', `/tasks/${id}`, undefined, o),
      create: (body, o) => api.request('POST', '/tasks', body, o),
      update: (id, patch, o) => api.request('PATCH', `/tasks/${id}`, patch, o),
      remove: (id, o) => api.request('DELETE', `/tasks/${id}`, undefined, o),
    },
    comments: {
      list: (o) => api.request('GET', '/comments', undefined, o),
      create: (body, o) => api.request('POST', '/comments', body, o),
    },
    employees: { create: (body, o) => api.request('POST', '/employees', body, o) },
    applications: { create: (body, o) => api.request('POST', '/applications', body, o) },
    geo: {
      countries: (o) => api.request('GET', '/countries', undefined, o),
      regions: (country, o) => api.request('GET', `/regions${qs({ country })}`, undefined, o),
      cities: (region, o) => api.request('GET', `/cities${qs({ region })}`, undefined, o),
    },
  };
  return api;
}

/** Общий экземпляр: один на превью, сбрасывается после каждого теста. */
export const api = createApi();

/** Подписи статусов заказа — чтобы не повторять в каждом примере. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  new: 'Новый',
  paid: 'Оплачен',
  shipped: 'Отправлен',
  delivered: 'Доставлен',
  cancelled: 'Отменён',
};
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = { todo: 'К работе', doing: 'В работе', done: 'Готово' };
