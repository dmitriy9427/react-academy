// @vitest-environment happy-dom
// Библиотеки практикумов модулей 10–12 (LIST.md) в задачах env: 'react': код ученика импортирует пакет из
// LAZY_MODULES, рендерит, Testing Library видит результат. Плюс свои модули песочницы @academy/api и @academy/address-bar.
import { it, expect } from 'vitest';
import { runReactTests } from './react-env';

async function check(code: string, tests: string) {
  const res = await runReactTests(code, tests);
  const failed = res.tests?.filter((t) => !t.passed) ?? [];
  if (res.error || failed.length) console.log(res.error, JSON.stringify(failed), res.logs?.map((l) => l.text).join('\n'));
  expect(res.error).toBeFalsy();
  expect(failed).toEqual([]);
  expect(res.tests?.length).toBeGreaterThan(0);
  return res;
}

it('@academy/api: страницы, курсоры, ошибки, отмена, fetch, сброс между тестами', async () => {
  await check(
    `import { api, createApi, ApiError } from '@academy/api';
export { api, createApi, ApiError };`,
    `
it('данные и страницы', async () => {
  const page = await api.products.list({ page: 2, pageSize: 5, category: 'phones', sort: '-price' });
  expect(page.total).toBe(8);
  expect(page.pageCount).toBe(2);
  expect(page.items.length).toBe(3);
  const again = await api.products.list({ page: 2, pageSize: 5, category: 'phones', sort: '-price' });
  expect(again).toEqual(page); // детерминированно
  const r1 = await api.reviews.list({ productId: 1, limit: 4 });
  expect(r1.items.length).toBe(4);
  const r3 = await api.reviews.list({ productId: 1, limit: 4, cursor: 8 });
  expect(r3.nextCursor).toBe(null);
});
it('ошибки и журнал', async () => {
  api.failNext(1, 503);
  await expect(api.orders.list()).rejects.toThrow('Сервер недоступен');
  const ok = await api.orders.list({ status: 'paid' });
  expect(ok.items.every((o) => o.status === 'paid')).toBe(true);
  await expect(api.orders.update(1, { status: 'lost' })).rejects.toBeInstanceOf(ApiError);
  expect(api.log.map((r) => r.status)).toEqual([503, 200, 400]);
});
it('отмена через signal', async () => {
  const slow = createApi({ delay: 50 });
  const c = new AbortController();
  const p = slow.tasks.list({ projectId: 1 }, { signal: c.signal });
  c.abort();
  await expect(p).rejects.toThrow('Запрос отменён');
});
it('fetch: Response с JSON и статусом', async () => {
  const res = await api.fetch('/api/orders/2', { method: 'PATCH', body: JSON.stringify({ status: 'shipped' }) });
  expect(res.ok).toBe(true);
  expect((await res.json()).status).toBe('shipped');
  const missing = await api.fetch('/api/orders/999');
  expect(missing.status).toBe(404);
  expect((await api.orders.get(2)).status).toBe('shipped');
});
it('после теста данные сброшены', async () => {
  expect((await api.orders.get(2)).status).not.toBe('shipped');
  expect(api.log.length).toBe(1);
});`,
  );
});

it('@reduxjs/toolkit + react-redux: слайс, thunk, Provider, useSelector', async () => {
  await check(
    `import { configureStore, createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { useEffect } from 'react';
import { api } from '@academy/api';
export const fetchOrders = createAsyncThunk('orders/fetch', (_, { signal }) => api.orders.list({ pageSize: 3 }, { signal }));
const slice = createSlice({
  name: 'orders',
  initialState: { items: [], status: 'idle' },
  reducers: {},
  extraReducers: (b) => b
    .addCase(fetchOrders.pending, (s) => { s.status = 'loading'; })
    .addCase(fetchOrders.fulfilled, (s, a) => { s.status = 'ok'; s.items = a.payload.items; }),
});
export const makeStore = () => configureStore({ reducer: { orders: slice.reducer } });
function Orders() {
  const { items, status } = useSelector((s) => s.orders);
  const dispatch = useDispatch();
  useEffect(() => { dispatch(fetchOrders()); }, [dispatch]);
  return status === 'ok' ? <ul>{items.map((o) => <li key={o.id}>{o.number}</li>)}</ul> : <p>Загрузка…</p>;
}
export default function App() { return <Provider store={makeStore()}><Orders /></Provider>; }`,
    `it('ok', async () => {
  render(<App />);
  expect(screen.getByText('Загрузка…')).toBeTruthy();
  expect((await screen.findAllByRole('listitem')).length).toBe(3);
});`,
  );
});

it('RTK Query: createApi + fetchBaseQuery({ fetchFn: api.fetch }), теги', async () => {
  await check(
    `import { configureStore } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { Provider } from 'react-redux';
import { api } from '@academy/api';
export const shop = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: '/api', fetchFn: api.fetch }),
  tagTypes: ['Order'],
  endpoints: (b) => ({
    order: b.query({ query: (id) => '/orders/' + id, providesTags: (r, e, id) => [{ type: 'Order', id }] }),
    setStatus: b.mutation({
      query: ({ id, status }) => ({ url: '/orders/' + id, method: 'PATCH', body: { status } }),
      invalidatesTags: (r, e, { id }) => [{ type: 'Order', id }],
    }),
  }),
});
const store = configureStore({ reducer: { [shop.reducerPath]: shop.reducer }, middleware: (g) => g().concat(shop.middleware) });
function Order() {
  const { data, isLoading, isFetching } = shop.useOrderQuery(2);
  const [setStatus] = shop.useSetStatusMutation();
  if (isLoading) return <p>Загрузка…</p>;
  return <div><p>{data.number}: {data.status}{isFetching ? ' (обновляю)' : ''}</p>
    <button onClick={() => setStatus({ id: 2, status: 'delivered' })}>Доставлен</button></div>;
}
export default function App() { return <Provider store={store}><Order /></Provider>; }`,
    `it('ok', async () => {
  render(<App />);
  await screen.findByText(/A-1002: /);
  fireEvent.click(screen.getByText('Доставлен'));
  await screen.findByText('A-1002: delivered');
});`,
  );
});

it('@tanstack/react-query: useQuery + useMutation + invalidateQueries', async () => {
  await check(
    `import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@academy/api';
function Product() {
  const qc = useQueryClient();
  const { data, isPending } = useQuery({ queryKey: ['product', 5], queryFn: ({ signal }) => api.products.get(5, { signal }) });
  const fav = useMutation({
    mutationFn: () => api.products.toggleFavorite(5),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['product', 5] }),
  });
  if (isPending) return <p>Загрузка…</p>;
  return <button onClick={() => fav.mutate()}>{data.title} {data.favorite ? '★' : '☆'}</button>;
}
export default function App() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}><Product /></QueryClientProvider>;
}`,
    `it('ok', async () => {
  render(<App />);
  const btn = await screen.findByText(/☆$/);
  fireEvent.click(btn);
  await screen.findByText(/★$/);
});`,
  );
});

it('jotai + jotai/utils: атомы, производный атом, atomWithStorage', async () => {
  await check(
    `import { atom, useAtom, useAtomValue, Provider } from 'jotai';
import { atomWithStorage } from 'jotai/utils';
const countAtom = atom(1);
const doubleAtom = atom((get) => get(countAtom) * 2);
const themeAtom = atomWithStorage('theme', 'light');
function Counter() {
  const [n, setN] = useAtom(countAtom);
  const d = useAtomValue(doubleAtom);
  const [theme] = useAtom(themeAtom);
  return <button onClick={() => setN((x) => x + 1)}>{n}·2={d} {theme}</button>;
}
export default function App() { return <Provider><Counter /></Provider>; }`,
    `it('ok', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('2·2=4 light');
});`,
  );
});

it('xstate + @xstate/react: машина с invoke(fromPromise) и useMachine', async () => {
  await check(
    `import { setup, fromPromise, assign } from 'xstate';
import { useMachine } from '@xstate/react';
import { api } from '@academy/api';
const machine = setup({
  actors: { load: fromPromise(() => api.orders.get(1)) },
}).createMachine({
  initial: 'idle',
  context: { order: null },
  states: {
    idle: { on: { LOAD: 'loading' } },
    loading: { invoke: { src: 'load', onDone: { target: 'done', actions: assign({ order: ({ event }) => event.output }) }, onError: 'failed' } },
    done: {},
    failed: {},
  },
});
export default function App() {
  const [state, send] = useMachine(machine);
  return <div><p>{String(state.value)}{state.context.order ? ' ' + state.context.order.number : ''}</p>
    <button onClick={() => send({ type: 'LOAD' })}>Загрузить</button></div>;
}`,
    `it('ok', async () => {
  render(<App />);
  fireEvent.click(screen.getByText('Загрузить'));
  expect(screen.getByText('loading')).toBeTruthy();
  await screen.findByText('done A-1001');
});`,
  );
});

it('mobx + mobx-react-lite: класс-стор, computed, observer', async () => {
  await check(
    `import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';
class Cart {
  items = [{ price: 100, qty: 1 }];
  constructor() { makeAutoObservable(this); }
  get total() { return this.items.reduce((s, i) => s + i.price * i.qty, 0); }
  inc() { this.items[0].qty++; }
}
export const cart = new Cart();
const App = observer(function App() {
  return <button onClick={() => cart.inc()}>Итого {cart.total}</button>;
});
export default App;`,
    `it('ok', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('Итого 200');
});`,
  );
});

it('effector + effector-react: событие, стор, эффект, sample, useUnit', async () => {
  await check(
    `import { createEvent, createStore, createEffect, sample } from 'effector';
import { useUnit } from 'effector-react';
import { api } from '@academy/api';
export const search = createEvent();
const searchFx = createEffect((q) => api.products.list({ q, pageSize: 50 }));
const $total = createStore(null).on(searchFx.doneData, (_, page) => page.total);
sample({ clock: search, target: searchFx });
export default function App() {
  const [total, pending, onSearch] = useUnit([$total, searchFx.pending, search]);
  return <div><button onClick={() => onSearch('pro')}>Искать</button><p>{pending ? 'Ищу…' : total === null ? '—' : 'Найдено ' + total}</p></div>;
}`,
    `it('ok', async () => {
  render(<App />);
  fireEvent.click(screen.getByText('Искать'));
  await screen.findByText(/^Найдено \\d+$/);
});`,
  );
});

it('react-hook-form + zod + @hookform/resolvers/zod: ошибки схемы и с сервера', async () => {
  await check(
    `import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@academy/api';
const schema = z.object({ name: z.string().min(2, 'Имя короче 2 букв'), email: z.email('Нужен email') });
export const sent = [];
export default function App() {
  const { register, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), defaultValues: { name: '', email: '' } });
  const onSubmit = async (v) => {
    try { sent.push(await api.employees.create(v)); }
    catch (e) { for (const [k, m] of Object.entries(e.data?.fieldErrors ?? {})) setError(k, { message: m }); }
  };
  return <form onSubmit={handleSubmit(onSubmit)}>
    <input aria-label="Имя" {...register('name')} />{errors.name && <span>{errors.name.message}</span>}
    <input aria-label="Email" {...register('email')} />{errors.email && <span>{errors.email.message}</span>}
    <button>Отправить</button></form>;
}`,
    `it('ok', async () => {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByText('Отправить'));
  await screen.findByText('Имя короче 2 букв');
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.type(screen.getByLabelText('Email'), 'user1@shop.test');
  await user.click(screen.getByText('Отправить'));
  await screen.findByText('Этот email уже занят');
  expect(sent.length).toBe(0);
});`,
  );
});

it('zod сам по себе: safeParse, transform, z.infer не мешает рантайму', async () => {
  await check(
    `import { z } from 'zod';
export const Env = z.object({ PORT: z.coerce.number().default(3000), MODE: z.enum(['dev', 'prod']) });
export type EnvT = z.infer<typeof Env>;`,
    `it('ok', () => {
  expect(Env.parse({ MODE: 'dev' })).toEqual({ PORT: 3000, MODE: 'dev' });
  expect(Env.parse({ PORT: '8080', MODE: 'prod' }).PORT).toBe(8080);
  expect(Env.safeParse({ MODE: 'x' }).success).toBe(false);
});`,
  );
});

it('react-router: createMemoryRouter, loader с @academy/api, AddressBar', async () => {
  await check(
    `import { createMemoryRouter, RouterProvider, Link, Outlet, useLoaderData } from 'react-router';
import { AddressBar } from '@academy/address-bar';
import { api } from '@academy/api';
function Layout() { return <div><Link to="/orders/4?tab=items">Заказ 4</Link><Outlet /></div>; }
function OrderPage() { const o = useLoaderData(); return <h1>{o.number}</h1>; }
export const router = createMemoryRouter([
  { path: '/', Component: Layout, children: [
    { index: true, element: <p>Главная</p> },
    { path: 'orders/:id', loader: ({ params, request }) => api.orders.get(Number(params.id), { signal: request.signal }), Component: OrderPage },
  ] },
]);
export default function App() { return <><AddressBar router={router} /><RouterProvider router={router} /></>; }`,
    `it('ok', async () => {
  render(<App />);
  expect(screen.getByLabelText('Адрес').value).toBe('/');
  fireEvent.click(await screen.findByText('Заказ 4'));
  await screen.findByRole('heading', { name: 'A-1004' });
  expect(screen.getByLabelText('Адрес').value).toBe('/orders/4?tab=items');
  fireEvent.click(screen.getByLabelText('Назад'));
  await screen.findByText('Главная');
  fireEvent.change(screen.getByLabelText('Адрес'), { target: { value: '/orders/7' } });
  fireEvent.submit(screen.getByLabelText('Адресная строка'));
  await screen.findByRole('heading', { name: 'A-1007' });
});`,
  );
});

it('@tanstack/react-router: createMemoryHistory, loader, search, AddressBar', async () => {
  await check(
    `import { createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Link, Outlet } from '@tanstack/react-router';
import { AddressBar } from '@academy/address-bar';
import { api } from '@academy/api';
const rootRoute = createRootRoute({ component: () => <div><AddressBar router={router} /><Link to="/projects/$projectId" params={{ projectId: '2' }} search={{ status: 'done' }}>Проект 2</Link><Outlet /></div> });
const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <p>Главная</p> });
const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/projects/$projectId',
  validateSearch: (s) => ({ status: s.status ?? 'todo' }),
  loaderDeps: ({ search }) => ({ status: search.status }),
  loader: ({ params, deps }) => api.tasks.list({ projectId: Number(params.projectId), status: deps.status, pageSize: 100 }),
  component: function Project() {
    const page = projectRoute.useLoaderData();
    const { status } = projectRoute.useSearch();
    return <h1>Задач «{status}»: {page.total}</h1>;
  },
});
export const router = createRouter({ routeTree: rootRoute.addChildren([indexRoute, projectRoute]), history: createMemoryHistory({ initialEntries: ['/'] }) });
export default function App() { return <RouterProvider router={router} />; }`,
    `it('ok', async () => {
  render(<App />);
  fireEvent.click(await screen.findByText('Проект 2'));
  await screen.findByRole('heading', { name: /^Задач «done»: \\d+$/ });
  expect(screen.getByLabelText('Адрес').value).toBe('/projects/2?status=done');
});`,
  );
});
