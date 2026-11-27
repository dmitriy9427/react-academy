import { exercise, playground, quiz } from '../../src/data/types';

// Общий код админки: статусы и подписи. Повторяется в заготовках, чтобы каждая задача читалась сама по себе.

export const ordersSlice = exercise({
  id: 'rtk-practice-orders-slice',
  title: 'Слайс заказов: createEntityAdapter, prepare и мемоизированный селектор',
  level: 'M',
  env: 'react',
  starter: `
import { createSlice, createEntityAdapter, createSelector, configureStore } from '@reduxjs/toolkit';

// Заказ: { id, number, customer, status, total, createdAt } — createdAt строкой ISO.
// 1. ordersAdapter: заказы отсортированы от новых к старым (по createdAt).
export const ordersAdapter = createEntityAdapter();

// 2. Слайс 'orders'. Состояние — состояние адаптера плюс поле statusFilter: 'all' | статус.
//    received(orders)          — заменить все заказы;
//    statusChanged(id, status) — ДВА аргумента, payload { id, changes: { status } } (prepare);
//    filterChanged(status)     — поменять statusFilter.
const slice = createSlice({
  name: 'orders',
  initialState: ordersAdapter.getInitialState(),
  reducers: {},
});

export const { received, statusChanged, filterChanged } = slice.actions;
export const makeStore = () => configureStore({ reducer: { orders: slice.reducer } });

// 3. Селекторы адаптера и selectVisibleOrders — заказы под фильтром.
//    Один и тот же state → один и тот же массив (createSelector).
export const ordersSelectors = ordersAdapter.getSelectors();
export const selectVisibleOrders = (state) => ordersSelectors.selectAll(state);
`,
  solution: `
import { createSlice, createEntityAdapter, createSelector, configureStore } from '@reduxjs/toolkit';

export const ordersAdapter = createEntityAdapter({
  sortComparer: (a, b) => b.createdAt.localeCompare(a.createdAt),
});

const slice = createSlice({
  name: 'orders',
  initialState: ordersAdapter.getInitialState({ statusFilter: 'all' }),
  reducers: {
    received: ordersAdapter.setAll,
    statusChanged: {
      reducer: ordersAdapter.updateOne,
      prepare: (id, status) => ({ payload: { id, changes: { status } } }),
    },
    filterChanged(state, action) {
      state.statusFilter = action.payload;
    },
  },
});

export const { received, statusChanged, filterChanged } = slice.actions;
export const makeStore = () => configureStore({ reducer: { orders: slice.reducer } });

export const ordersSelectors = ordersAdapter.getSelectors((state) => state.orders);
const selectFilter = (state) => state.orders.statusFilter;
export const selectVisibleOrders = createSelector(
  [ordersSelectors.selectAll, selectFilter],
  (orders, filter) => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)),
);
`,
  tests: `
const sample = [
  { id: 1, number: 'A-1001', customer: 'Анна', status: 'new', total: 100, createdAt: '2026-11-01T10:00:00.000Z' },
  { id: 2, number: 'A-1002', customer: 'Борис', status: 'paid', total: 200, createdAt: '2026-11-03T10:00:00.000Z' },
  { id: 3, number: 'A-1003', customer: 'Вера', status: 'new', total: 300, createdAt: '2026-11-02T10:00:00.000Z' },
];

it('received кладёт заказы, адаптер сортирует от новых к старым', () => {
  const store = makeStore();
  store.dispatch(received(sample));
  expect(store.getState().orders.ids).toEqual([2, 3, 1]);
  expect(ordersSelectors.selectTotal(store.getState())).toBe(3);
  expect(ordersSelectors.selectById(store.getState(), 3).customer).toBe('Вера');
});

it('statusChanged(id, status) — prepare собирает payload для updateOne', () => {
  const action = statusChanged(3, 'paid');
  expect(action.payload).toEqual({ id: 3, changes: { status: 'paid' } });
  const store = makeStore();
  store.dispatch(received(sample));
  store.dispatch(action);
  expect(ordersSelectors.selectById(store.getState(), 3).status).toBe('paid');
});

it('фильтр по статусу и начальное значение all', () => {
  const store = makeStore();
  store.dispatch(received(sample));
  expect(store.getState().orders.statusFilter).toBe('all');
  expect(selectVisibleOrders(store.getState())).toHaveLength(3);
  store.dispatch(filterChanged('new'));
  expect(selectVisibleOrders(store.getState()).map((o) => o.id)).toEqual([3, 1]);
});

it('селектор мемоизирован: тот же state — тот же массив', () => {
  const store = makeStore();
  store.dispatch(received(sample));
  store.dispatch(filterChanged('new'));
  const s = store.getState();
  expect(selectVisibleOrders(s)).toBe(selectVisibleOrders(s));
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Адаптер: где лежат сущности',
        text: '`createEntityAdapter` хранит коллекцию нормализованно: `ids` — порядок, `entities` — словарь по id. `sortComparer` держит `ids` отсортированными после каждого изменения; сравниваем строки ISO — у них лексикографический порядок совпадает с хронологическим.',
        code: `export const ordersAdapter = createEntityAdapter({
  sortComparer: (a, b) => b.createdAt.localeCompare(a.createdAt),
});`,
      },
      {
        title: 'Дополнительные поля состояния',
        text: '`getInitialState(extra)` добавляет свои поля к `{ ids, entities }` — так фильтр живёт рядом с коллекцией.',
        code: `initialState: ordersAdapter.getInitialState({ statusFilter: 'all' }),`,
      },
      {
        title: 'Методы адаптера — готовые редьюсеры',
        text: 'Методы адаптера имеют сигнатуру `(state, action)` и сами берут `action.payload`, поэтому их можно отдать в `reducers` как есть. `updateOne` ждёт `{ id, changes }` — эту форму собирает `prepare` из двух аргументов.',
        code: `received: ordersAdapter.setAll,
statusChanged: {
  reducer: ordersAdapter.updateOne,
  prepare: (id, status) => ({ payload: { id, changes: { status } } }),
},`,
      },
      {
        title: 'Селекторы',
        text: '`getSelectors(selectState)` получает функцию «где в корне лежит срез» и возвращает `selectAll`, `selectById`, `selectTotal`… уже для корневого state. `createSelector` пересчитывает фильтр только при смене входов — иначе отдаёт тот же массив, и `useSelector` не перерисует компонент.',
        code: `export const ordersSelectors = ordersAdapter.getSelectors((state) => state.orders);
export const selectVisibleOrders = createSelector(
  [ordersSelectors.selectAll, (state) => state.orders.statusFilter],
  (orders, filter) => (filter === 'all' ? orders : orders.filter((o) => o.status === filter)),
);`,
      },
    ],
    mistakes: [
      '`getSelectors()` без аргумента: селекторы ждут сам срез, а им передают корневой state — `selectAll` возвращает пустой массив.',
      '`statusChanged: ordersAdapter.updateOne` без `prepare`: `statusChanged(3, "paid")` кладёт в payload только `3`, второй аргумент теряется.',
      'Фильтр через обычную функцию с `.filter`: каждый вызов — новый массив, `useSelector` перерисует компонент на любом dispatch.',
      'Сортировка в селекторе (`[...all].sort()`), а не в `sortComparer`: работает, но сортирует при каждом пересчёте и всё равно нужен `createSelector`.',
    ],
  },
  hints: [
    '`createEntityAdapter({ sortComparer: (a, b) => … })`; для строк — `localeCompare`, от новых к старым — `b` слева.',
    'Редьюсер с подготовкой: `statusChanged: { reducer, prepare: (id, status) => ({ payload: … }) }`.',
    '`ordersAdapter.getSelectors((state) => state.orders)` и `createSelector([вход1, вход2], (a, b) => …)`.',
  ],
});

export const statusThunk = exercise({
  id: 'rtk-practice-status-thunk',
  title: 'Смена статуса: createAsyncThunk с rejectWithValue, signal и condition',
  level: 'M',
  env: 'react',
  starter: `
import { createSlice, createAsyncThunk, configureStore } from '@reduxjs/toolkit';
import { api } from '@academy/api';

// changeStatus({ id, status }) — PATCH заказа через api.orders.update(id, { status }, { signal }).
// - ошибка API → rejectWithValue(текст ошибки сервера: error.data.message), а не сериализованный Error;
// - пока заказ сохраняется (saving[id] === true), повторный вызов для него НЕ отправляет запрос (condition);
// - signal из thunkAPI передать в API, чтобы promise.abort() отменял запрос.
export const changeStatus = createAsyncThunk('orders/changeStatus', async ({ id, status }) => {
  return api.orders.update(id, { status });
});

// saving: { [id]: true } пока идёт запрос; errors: { [id]: текст } после неудачи, стирается при новом запросе.
const slice = createSlice({
  name: 'orders',
  initialState: { saving: {}, errors: {}, byId: {} },
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(changeStatus.fulfilled, (state, action) => {
      state.byId[action.payload.id] = action.payload;
    });
  },
});

export const makeStore = () => configureStore({ reducer: { orders: slice.reducer } });
`,
  solution: `
import { createSlice, createAsyncThunk, configureStore } from '@reduxjs/toolkit';
import { api } from '@academy/api';

export const changeStatus = createAsyncThunk(
  'orders/changeStatus',
  async ({ id, status }, { rejectWithValue, signal }) => {
    try {
      return await api.orders.update(id, { status }, { signal });
    } catch (error) {
      return rejectWithValue(error.data?.message ?? error.message);
    }
  },
  { condition: ({ id }, { getState }) => !getState().orders.saving[id] },
);

const slice = createSlice({
  name: 'orders',
  initialState: { saving: {}, errors: {}, byId: {} },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(changeStatus.pending, (state, action) => {
        const { id } = action.meta.arg;
        state.saving[id] = true;
        delete state.errors[id];
      })
      .addCase(changeStatus.fulfilled, (state, action) => {
        state.byId[action.payload.id] = action.payload;
        delete state.saving[action.meta.arg.id];
      })
      .addCase(changeStatus.rejected, (state, action) => {
        const { id } = action.meta.arg;
        delete state.saving[id];
        state.errors[id] = action.payload ?? action.error.message;
      });
  },
});

export const makeStore = () => configureStore({ reducer: { orders: slice.reducer } });
`,
  tests: `
import { api } from '@academy/api';

it('успех: заказ сохранён, saving снят', async () => {
  const store = makeStore();
  const p = store.dispatch(changeStatus({ id: 2, status: 'shipped' }));
  expect(store.getState().orders.saving[2]).toBe(true);
  const action = await p;
  expect(action.type).toBe('orders/changeStatus/fulfilled');
  expect(store.getState().orders.byId[2].status).toBe('shipped');
  expect(store.getState().orders.saving[2]).toBeFalsy();
});

it('ошибка сервера: rejectWithValue с текстом из ответа', async () => {
  const store = makeStore();
  api.failNext(1, 503);
  const action = await store.dispatch(changeStatus({ id: 2, status: 'shipped' }));
  expect(action.payload).toBe('Сервер недоступен, попробуйте ещё раз');
  expect(store.getState().orders.errors[2]).toBe('Сервер недоступен, попробуйте ещё раз');
  expect(store.getState().orders.saving[2]).toBeFalsy();
  // бизнес-ошибка 409: отменённый заказ (id 3) нельзя вернуть в работу
  const conflict = await store.dispatch(changeStatus({ id: 3, status: 'new' }));
  expect(store.getState().orders.errors[3]).toBe('Отменённый заказ нельзя вернуть в работу');
  expect(conflict.meta.rejectedWithValue).toBe(true);
});

it('новый запрос стирает старую ошибку', async () => {
  const store = makeStore();
  api.failNext(1);
  await store.dispatch(changeStatus({ id: 2, status: 'shipped' }));
  const p = store.dispatch(changeStatus({ id: 2, status: 'shipped' }));
  expect(store.getState().orders.errors[2]).toBeUndefined();
  await p;
});

it('condition: второй клик, пока идёт запрос, не шлёт запрос', async () => {
  const store = makeStore();
  const a = store.dispatch(changeStatus({ id: 2, status: 'shipped' }));
  const b = store.dispatch(changeStatus({ id: 2, status: 'delivered' }));
  await Promise.all([a, b]);
  expect(api.log.filter((r) => r.method === 'PATCH')).toHaveLength(1);
  expect(store.getState().orders.byId[2].status).toBe('shipped');
});

it('signal: abort() отменяет запрос', async () => {
  api.delay = 50;
  const store = makeStore();
  const p = store.dispatch(changeStatus({ id: 2, status: 'shipped' }));
  p.abort();
  const action = await p;
  expect(action.meta.aborted).toBe(true);
  expect(api.log[0].status).toBe(-1); // журнал API: запрос отменён, ответа не было
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Три action на один вызов',
        text: '`createAsyncThunk(type, payloadCreator, options)` создаёт thunk, который диспатчит `type/pending`, затем `type/fulfilled` с результатом или `type/rejected`. Аргумент вызова лежит в `action.meta.arg` у всех трёх — по нему находим заказ.',
      },
      {
        title: 'rejectWithValue — своя ошибка вместо сериализованного Error',
        text: 'Если payloadCreator бросает, RTK кладёт в `action.error` только `{ name, message, stack }` — поля `status` и `data` ответа теряются. `return rejectWithValue(x)` даёт `rejected` с `action.payload = x` и `meta.rejectedWithValue: true`.',
        code: `try {
  return await api.orders.update(id, { status }, { signal });
} catch (error) {
  return rejectWithValue(error.data?.message ?? error.message);
}`,
      },
      {
        title: 'condition — не отправлять дубль',
        text: '`condition(arg, { getState })` вызывается до `pending`. Вернула `false` — thunk не запускается вовсе (и по умолчанию не диспатчит `rejected`). Это защита от двойного клика на уровне данных, а не кнопки.',
        code: `{ condition: ({ id }, { getState }) => !getState().orders.saving[id] }`,
      },
      {
        title: 'signal — отмена',
        text: 'У каждого вызова свой `AbortController`; промис, который вернул `dispatch`, имеет метод `abort()`. Передаём `signal` в API — запрос снимается, thunk завершается `rejected` с `meta.aborted: true`.',
      },
      {
        title: 'Статусы в слайсе',
        text: '`pending` ставит `saving[id]` и стирает старую ошибку, `fulfilled` и `rejected` снимают `saving`. Для `rejected` берём `action.payload` (наш текст), а если его нет (отмена, `condition`) — `action.error.message`.',
      },
    ],
    mistakes: [
      '`throw error` вместо `return rejectWithValue(…)`: в `action.error.message` будет текст, но `status` и `fieldErrors` с сервера пропадут.',
      '`rejectWithValue(error)` целиком: объект ошибки несериализуем, middleware `serializableCheck` в dev-режиме предупредит в консоли.',
      'Флаг `saving` проверяют в компоненте (`disabled`), а не в `condition`: второй dispatch из другого места (горячая клавиша, listener) всё равно уйдёт.',
      'Забыли `return` перед `rejectWithValue` — thunk завершится `fulfilled` с `undefined`.',
    ],
  },
  hints: [
    'Второй аргумент payloadCreator — thunkAPI: `{ rejectWithValue, signal, getState, dispatch }`.',
    'Третий аргумент `createAsyncThunk` — опции: `{ condition: (arg, { getState }) => boolean }`.',
    'В `extraReducers` для всех трёх статусов: `action.meta.arg.id`.',
  ],
});

export const staleOrdersBug = exercise({
  id: 'rtk-practice-stale-orders-bug',
  title: 'Список заказов не обновился после смены статуса',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { configureStore } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { Provider } from 'react-redux';
import { api } from '@academy/api';

// Баг из тикета: «нажимаю "Оплачен" — запрос уходит (200 OK), а в таблице статус старый, пока не перезагружу страницу».
export const shopApi = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: '/api', fetchFn: api.fetch }),
  tagTypes: ['Order'],
  endpoints: (build) => ({
    getOrders: build.query({
      query: (status) => (status === 'all' ? '/orders' : '/orders?status=' + status),
    }),
    updateStatus: build.mutation({
      query: ({ id, status }) => ({ url: '/orders/' + id, method: 'PATCH', body: { status } }),
    }),
  }),
});

export const makeStore = () =>
  configureStore({
    reducer: { [shopApi.reducerPath]: shopApi.reducer },
    middleware: (getDefault) => getDefault().concat(shopApi.middleware),
  });

function Orders() {
  const { data, isLoading } = shopApi.useGetOrdersQuery('new');
  const [updateStatus] = shopApi.useUpdateStatusMutation();
  if (isLoading) return <p>Загрузка…</p>;
  return (
    <ul>
      {data.items.map((o) => (
        <li key={o.id}>
          {o.number}
          <button onClick={() => updateStatus({ id: o.id, status: 'paid' })}>Оплачен</button>
        </li>
      ))}
    </ul>
  );
}

export default function App({ store }) {
  return <Provider store={store}><Orders /></Provider>;
}
`,
  solution: `
import { configureStore } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { Provider } from 'react-redux';
import { api } from '@academy/api';

export const shopApi = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: '/api', fetchFn: api.fetch }),
  tagTypes: ['Order'],
  endpoints: (build) => ({
    getOrders: build.query({
      query: (status) => (status === 'all' ? '/orders' : '/orders?status=' + status),
      providesTags: (result) =>
        result
          ? [...result.items.map((o) => ({ type: 'Order', id: o.id })), { type: 'Order', id: 'LIST' }]
          : [{ type: 'Order', id: 'LIST' }],
    }),
    updateStatus: build.mutation({
      query: ({ id, status }) => ({ url: '/orders/' + id, method: 'PATCH', body: { status } }),
      invalidatesTags: (result, error, { id }) => [{ type: 'Order', id }, { type: 'Order', id: 'LIST' }],
    }),
  }),
});

export const makeStore = () =>
  configureStore({
    reducer: { [shopApi.reducerPath]: shopApi.reducer },
    middleware: (getDefault) => getDefault().concat(shopApi.middleware),
  });

function Orders() {
  const { data, isLoading } = shopApi.useGetOrdersQuery('new');
  const [updateStatus] = shopApi.useUpdateStatusMutation();
  if (isLoading) return <p>Загрузка…</p>;
  return (
    <ul>
      {data.items.map((o) => (
        <li key={o.id}>
          {o.number}
          <button onClick={() => updateStatus({ id: o.id, status: 'paid' })}>Оплачен</button>
        </li>
      ))}
    </ul>
  );
}

export default function App({ store }) {
  return <Provider store={store}><Orders /></Provider>;
}
`,
  tests: `
import { api } from '@academy/api';

it('после «Оплачен» заказ уходит из списка новых — список перезапрошен', async () => {
  render(<App store={makeStore()} />);
  const items = await screen.findAllByRole('listitem');
  expect(items).toHaveLength(6);
  fireEvent.click(within(items[0]).getByText('Оплачен'));
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(5));
  const gets = api.log.filter((r) => r.method === 'GET' && r.url.startsWith('/orders'));
  expect(gets).toHaveLength(2);
});

it('мутация с ошибкой тоже ведёт к перезапросу и не роняет список', async () => {
  render(<App store={makeStore()} />);
  const items = await screen.findAllByRole('listitem');
  api.failNext(1, 500);
  fireEvent.click(within(items[0]).getByText('Оплачен'));
  await waitFor(() => expect(api.log.filter((r) => r.method === 'GET')).toHaveLength(2));
  expect(screen.getAllByRole('listitem')).toHaveLength(6);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему список старый',
        text: 'RTK Query кэширует ответ `getOrders("new")` и не знает, что PATCH заказа как-то связан с этим кэшем. Связь задают **теги**: запрос объявляет, какие данные он «предоставляет» (`providesTags`), мутация — какие «делает устаревшими» (`invalidatesTags`). Совпали — RTK Query сам перезапрашивает все активные запросы с этими тегами.',
      },
      {
        title: 'providesTags у списка',
        text: 'Тег на каждый заказ плюс общий `LIST`: по `{ type: "Order", id }` обновятся все списки, где этот заказ был; `LIST` — на случай, когда заказ должен появиться в списке, где его раньше не было (сменил статус на тот, что отфильтрован).',
        code: `providesTags: (result) =>
  result
    ? [...result.items.map((o) => ({ type: 'Order', id: o.id })), { type: 'Order', id: 'LIST' }]
    : [{ type: 'Order', id: 'LIST' }],`,
      },
      {
        title: 'invalidatesTags у мутации',
        text: 'Функция получает `(result, error, arg)`. Инвалидируем заказ и `LIST`. Теги срабатывают и после ошибки мутации — список перезапросится и покажет то, что на самом деле на сервере.',
        code: `invalidatesTags: (result, error, { id }) => [{ type: 'Order', id }, { type: 'Order', id: 'LIST' }],`,
      },
    ],
    mistakes: [
      'Добавить `tagTypes` и забыть `providesTags`: инвалидировать нечего, баг остаётся.',
      'Только `{ type: "Order", id }` без `LIST`: заказ, перешедший в другой статус, не появится в чужом отфильтрованном списке.',
      'Ручной `refetch()` после `await updateStatus()` в компоненте: работает только для этого компонента, остальные списки на экране останутся старыми.',
      '`providesTags: ["Order"]` и `invalidatesTags: ["Order"]` — работает, но любая мутация перезапрашивает все запросы с заказами.',
    ],
  },
  hints: [
    'Сравни запрос и мутацию: у кого из них есть теги?',
    '`providesTags: (result) => …` у query, `invalidatesTags: (result, error, arg) => …` у mutation.',
  ],
});

export const selectorRerenderBug = exercise({
  id: 'rtk-practice-selector-rerender-bug',
  title: 'Таблица заказов перерисовывается от каждого уведомления',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { configureStore, createSlice, createSelector } from '@reduxjs/toolkit';
import { Provider, useSelector } from 'react-redux';

const orders = createSlice({
  name: 'orders',
  initialState: {
    filter: 'new',
    items: [
      { id: 1, number: 'A-1001', status: 'new' },
      { id: 2, number: 'A-1002', status: 'paid' },
      { id: 3, number: 'A-1003', status: 'new' },
    ],
  },
  reducers: {
    filterChanged(state, action) { state.filter = action.payload; },
  },
});
const notifications = createSlice({
  name: 'notifications',
  initialState: [],
  reducers: { pushed: (state, action) => { state.push(action.payload); } },
});
export const { filterChanged } = orders.actions;
export const { pushed } = notifications.actions;
export const makeStore = () =>
  configureStore({ reducer: { orders: orders.reducer, notifications: notifications.reducer } });

// Профилировщик показал: таблица перерисовывается на каждое уведомление (их приходит десятки в минуту).
export let renders = 0; // не удаляй
export function OrdersTable() {
  renders++;
  const visible = useSelector((state) =>
    state.orders.items.filter((o) => o.status === state.orders.filter),
  );
  return <ul>{visible.map((o) => <li key={o.id}>{o.number}</li>)}</ul>;
}

export default function App({ store }) {
  return <Provider store={store}><OrdersTable /></Provider>;
}
`,
  solution: `
import { configureStore, createSlice, createSelector } from '@reduxjs/toolkit';
import { Provider, useSelector } from 'react-redux';

const orders = createSlice({
  name: 'orders',
  initialState: {
    filter: 'new',
    items: [
      { id: 1, number: 'A-1001', status: 'new' },
      { id: 2, number: 'A-1002', status: 'paid' },
      { id: 3, number: 'A-1003', status: 'new' },
    ],
  },
  reducers: {
    filterChanged(state, action) { state.filter = action.payload; },
  },
});
const notifications = createSlice({
  name: 'notifications',
  initialState: [],
  reducers: { pushed: (state, action) => { state.push(action.payload); } },
});
export const { filterChanged } = orders.actions;
export const { pushed } = notifications.actions;
export const makeStore = () =>
  configureStore({ reducer: { orders: orders.reducer, notifications: notifications.reducer } });

const selectVisible = createSelector(
  [(state) => state.orders.items, (state) => state.orders.filter],
  (items, filter) => items.filter((o) => o.status === filter),
);

export let renders = 0; // не удаляй
export function OrdersTable() {
  renders++;
  const visible = useSelector(selectVisible);
  return <ul>{visible.map((o) => <li key={o.id}>{o.number}</li>)}</ul>;
}

export default function App({ store }) {
  return <Provider store={store}><OrdersTable /></Provider>;
}
`,
  tests: `
it('уведомления не перерисовывают таблицу', () => {
  const store = makeStore();
  render(<App store={store} />);
  renders = 0;
  act(() => {
    store.dispatch(pushed('Заказ A-1002 оплачен'));
    store.dispatch(pushed('Новый заказ A-1004'));
  });
  expect(renders).toBe(0);
});

it('смена фильтра перерисовывает и показывает нужные заказы', () => {
  const store = makeStore();
  render(<App store={store} />);
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['A-1001', 'A-1003']);
  act(() => { store.dispatch(filterChanged('paid')); });
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['A-1002']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Как useSelector решает перерисовать',
        text: 'После **каждого** dispatch react-redux вызывает селектор и сравнивает результат с прошлым через `===`. `.filter` всегда возвращает новый массив — сравнение ложно, компонент перерисовывается, даже если пришло уведомление, к заказам не относящееся. В dev-режиме react-redux ещё и предупреждает в консоли: селектор вернул другой результат на тех же входах.',
      },
      {
        title: 'createSelector',
        text: 'Мемоизированный селектор запоминает входы (`items`, `filter`). На уведомлении срез `orders` не изменился (Immer не тронул его), входы те же — возвращается тот же массив, `===` истинно, перерисовки нет.',
        code: `const selectVisible = createSelector(
  [(state) => state.orders.items, (state) => state.orders.filter],
  (items, filter) => items.filter((o) => o.status === filter),
);`,
      },
      {
        title: 'Селектор — вне компонента',
        text: '`createSelector` внутри тела компонента создавал бы новый мемоизированный селектор на каждый рендер, и кэш не работал бы. Объявляем на уровне модуля (или `useMemo`, если у селектора параметр, свой на каждый экземпляр).',
      },
    ],
    mistakes: [
      '`useSelector(fn, shallowEqual)` — здесь тоже помогает (элементы массива те же объекты), но вычисление фильтра идёт на каждом dispatch; для тяжёлых выборок `createSelector` дешевле.',
      '`createSelector` внутри компонента без `useMemo`: на каждый рендер новый кэш.',
      'Входной селектор `(state) => state.orders` и фильтр по нему: срез меняется при любом изменении заказов — тоже нормально, но шире, чем нужно.',
      'Вернуть объект `{ visible, count }` из обычного селектора — та же проблема, новая ссылка на каждый вызов.',
    ],
  },
  hints: [
    'Что возвращает `.filter` при каждом вызове? С чем `useSelector` его сравнивает?',
    '`createSelector` уже импортирован. Входы — `items` и `filter`.',
  ],
});

export const optimisticStatus = exercise({
  id: 'rtk-practice-optimistic-status',
  title: '🔧 Оптимистичная смена статуса в RTK Query с откатом',
  level: 'S',
  env: 'react',
  starter: `
import { configureStore } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { Provider } from 'react-redux';
import { api, ORDER_STATUS_LABELS } from '@academy/api';

// Менеджер жмёт «Оплачен» — статус в таблице меняется СРАЗУ, не дожидаясь ответа (сеть медленная).
// Сервер ответил ошибкой — статус возвращается к прежнему, внизу сообщение «Не удалось: <текст сервера>».
// Сделай в updateStatus:
//   onQueryStarted({ id, status }, { dispatch, queryFulfilled }):
//     1) dispatch(shopApi.util.updateQueryData('getOrders', 'all', (draft) => { ... })) → patchResult;
//     2) await queryFulfilled; при ошибке — patchResult.undo().
export const shopApi = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: '/api', fetchFn: api.fetch }),
  endpoints: (build) => ({
    getOrders: build.query({
      query: (status) => (status === 'all' ? '/orders?pageSize=5' : '/orders?pageSize=5&status=' + status),
    }),
    updateStatus: build.mutation({
      query: ({ id, status }) => ({ url: '/orders/' + id, method: 'PATCH', body: { status } }),
    }),
  }),
});

export const makeStore = () =>
  configureStore({
    reducer: { [shopApi.reducerPath]: shopApi.reducer },
    middleware: (getDefault) => getDefault().concat(shopApi.middleware),
  });

function Orders() {
  const { data, isLoading } = shopApi.useGetOrdersQuery('all');
  const [updateStatus, { error }] = shopApi.useUpdateStatusMutation();
  if (isLoading) return <p>Загрузка…</p>;
  return (
    <>
      <ul>
        {data.items.map((o) => (
          <li key={o.id} data-testid={'order-' + o.id}>
            {o.number}: <b>{ORDER_STATUS_LABELS[o.status]}</b>
            <button onClick={() => updateStatus({ id: o.id, status: 'paid' })}>Оплачен</button>
          </li>
        ))}
      </ul>
      {error && <p role="alert">Не удалось: {error.data?.message}</p>}
    </>
  );
}

export default function App({ store }) {
  return <Provider store={store}><Orders /></Provider>;
}
`,
  solution: `
import { configureStore } from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { Provider } from 'react-redux';
import { api, ORDER_STATUS_LABELS } from '@academy/api';

export const shopApi = createApi({
  baseQuery: fetchBaseQuery({ baseUrl: '/api', fetchFn: api.fetch }),
  endpoints: (build) => ({
    getOrders: build.query({
      query: (status) => (status === 'all' ? '/orders?pageSize=5' : '/orders?pageSize=5&status=' + status),
    }),
    updateStatus: build.mutation({
      query: ({ id, status }) => ({ url: '/orders/' + id, method: 'PATCH', body: { status } }),
      async onQueryStarted({ id, status }, { dispatch, queryFulfilled }) {
        const patchResult = dispatch(
          shopApi.util.updateQueryData('getOrders', 'all', (draft) => {
            const order = draft.items.find((o) => o.id === id);
            if (order) order.status = status;
          }),
        );
        try {
          await queryFulfilled;
        } catch {
          patchResult.undo();
        }
      },
    }),
  }),
});

export const makeStore = () =>
  configureStore({
    reducer: { [shopApi.reducerPath]: shopApi.reducer },
    middleware: (getDefault) => getDefault().concat(shopApi.middleware),
  });

function Orders() {
  const { data, isLoading } = shopApi.useGetOrdersQuery('all');
  const [updateStatus, { error }] = shopApi.useUpdateStatusMutation();
  if (isLoading) return <p>Загрузка…</p>;
  return (
    <>
      <ul>
        {data.items.map((o) => (
          <li key={o.id} data-testid={'order-' + o.id}>
            {o.number}: <b>{ORDER_STATUS_LABELS[o.status]}</b>
            <button onClick={() => updateStatus({ id: o.id, status: 'paid' })}>Оплачен</button>
          </li>
        ))}
      </ul>
      {error && <p role="alert">Не удалось: {error.data?.message}</p>}
    </>
  );
}

export default function App({ store }) {
  return <Provider store={store}><Orders /></Provider>;
}
`,
  tests: `
import { api } from '@academy/api';

it('статус меняется сразу, до ответа сервера', async () => {
  render(<App store={makeStore()} />);
  const row = await screen.findByTestId('order-30');
  expect(row).toHaveTextContent('A-1030: Новый');
  api.delay = 200;
  fireEvent.click(within(row).getByText('Оплачен'));
  await waitFor(() => expect(screen.getByTestId('order-30')).toHaveTextContent('A-1030: Оплачен'), { timeout: 100 });
  // В браузере PATCH может уйти чуть позже перерисовки — ищем его, а не последнюю запись журнала.
  const patch = () => api.log.findLast((r) => r.method === 'PATCH');
  expect(patch()?.end ?? -1).toBe(-1); // ответа ещё нет
  await waitFor(() => expect(patch()?.end ?? -1).not.toBe(-1), { timeout: 500 });
});

it('ошибка сервера: статус откатился, показано сообщение', async () => {
  render(<App store={makeStore()} />);
  const row = await screen.findByTestId('order-30');
  api.delay = 60;
  api.failNext(1, 500);
  fireEvent.click(within(row).getByText('Оплачен'));
  await waitFor(() => expect(screen.getByTestId('order-30')).toHaveTextContent('A-1030: Оплачен'), { timeout: 50 });
  await screen.findByRole('alert');
  expect(screen.getByRole('alert')).toHaveTextContent('Не удалось: Сервер недоступен');
  expect(screen.getByTestId('order-30')).toHaveTextContent('A-1030: Новый');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'План',
        text: 'Оптимистичное обновление — три шага: (1) сразу поправить кэш запроса, который показан на экране; (2) дождаться ответа сервера; (3) при ошибке вернуть кэш как было. В RTK Query место для этого — колбэк мутации `onQueryStarted`: он вызывается в момент старта запроса.',
      },
      {
        title: 'updateQueryData — правка кэша черновиком Immer',
        text: '`shopApi.util.updateQueryData(endpoint, arg, recipe)` — это thunk: находит в кэше запись `getOrders("all")` и применяет к ней `recipe` через Immer. `dispatch` возвращает `patchResult` с патчами и методом `undo()`. Аргумент должен совпасть с тем, с которым запрос вызван в компоненте (`"all"`), иначе правится другая (или несуществующая) запись.',
        code: `const patchResult = dispatch(
  shopApi.util.updateQueryData('getOrders', 'all', (draft) => {
    const order = draft.items.find((o) => o.id === id);
    if (order) order.status = status;
  }),
);`,
      },
      {
        title: 'queryFulfilled и откат',
        text: '`queryFulfilled` — промис ответа мутации: отклоняется, если сервер вернул ошибку. В `catch` применяем обратные патчи — `undo()`. Ошибку не пробрасываем: её и так покажет хук мутации (`error`).',
        code: `try {
  await queryFulfilled;
} catch {
  patchResult.undo();
}`,
      },
      {
        title: 'Что ещё бывает на работе',
        text: 'Если статус меняется в нескольких списках (`all`, `new`, `paid`), правят все — перебирают аргументы через `shopApi.util.selectCachedArgsForQuery(state, "getOrders")`. Вместо отката иногда делают «пессимистичное» обновление: после `await queryFulfilled` кладут в кэш ответ сервера.',
      },
    ],
    mistakes: [
      'Аргумент `updateQueryData` не совпадает с аргументом хука (`undefined` вместо `"all"`) — кэш не найден, ничего не меняется.',
      '`return { ...draft, … }` и мутация черновика одновременно — Immer бросит ошибку; либо мутируем, либо возвращаем новое значение.',
      'Нет `try/catch` вокруг `await queryFulfilled` — откат не выполнится, а в консоли появится необработанное отклонение.',
      'Оптимистично правят `useState` в компоненте — другие компоненты с тем же запросом показывают старое.',
    ],
  },
  hints: [
    'Колбэк мутации: `async onQueryStarted(arg, { dispatch, queryFulfilled }) { … }`.',
    '`dispatch(shopApi.util.updateQueryData("getOrders", "all", (draft) => { … }))` возвращает объект с `undo()`.',
    '`try { await queryFulfilled } catch { patchResult.undo() }`.',
  ],
});

export const loadingQuiz = quiz({
  id: 'rtk-practice-loading-quiz',
  level: 'M',
  question:
    'Таблица заказов на `useGetOrdersQuery(status)`. Данные для «Новые» уже загружены; менеджер переключает фильтр на «Оплаченные» (первый раз), потом обратно на «Новые» (кэш ещё жив). Что верно?',
  code: `const { data, isLoading, isFetching } = useGetOrdersQuery(status);`,
  options: [
    {
      text: 'При первом переходе на «Оплаченные» isLoading = false, isFetching = true, а в data пока лежат «Новые»',
      correct: true,
      explain:
        '`isLoading` — «у хука ещё ни разу не было данных». Хук уже показывал «Новые», поэтому `isLoading` ложно; идёт запрос — `isFetching` истинно. `data` — последний успешный результат хука (прошлые аргументы), свежий для текущих аргументов — `currentData` (пока `undefined`).',
    },
    {
      text: 'При возврате на «Новые» данные из кэша показываются сразу, запроса нет',
      correct: true,
      explain:
        'Запись `getOrders("new")` ещё в кэше (`keepUnusedDataFor` — 60 с по умолчанию, отсчёт с момента, как её никто не использует). Без `refetchOnMountOrArgChange` и инвалидации RTK Query отдаёт её без запроса.',
    },
    {
      text: 'isLoading становится true при каждой смене фильтра',
      explain: 'Нет: `isLoading` — только первая загрузка хука. Для «идёт любой запрос» — `isFetching`.',
    },
    {
      text: 'Чтобы не мигала таблица, нужно хранить прошлый ответ в useState',
      explain:
        'Не нужно: `data` у RTK Query уже держит прошлый результат на время загрузки нового. Мигание бывает, когда рисуют по `currentData` или по `isFetching`.',
    },
  ],
});

export const adminDemo = playground({
  id: 'rtk-practice-admin-demo',
  env: 'react',
  title: 'Админка заказов целиком: RTK Query, слайсы, listener middleware',
  code: `
import { useState } from 'react';
import {
  configureStore, createSlice, createEntityAdapter, createListenerMiddleware, isAnyOf, nanoid,
} from '@reduxjs/toolkit';
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { Provider, useSelector, useDispatch } from 'react-redux';
import { api, ORDER_STATUS_LABELS } from '@academy/api';

// ── features/orders/api.js — серверные данные: RTK Query ─────────────────────────────
const shopApi = createApi({
  reducerPath: 'shopApi',
  baseQuery: fetchBaseQuery({ baseUrl: '/api', fetchFn: api.fetch }),
  tagTypes: ['Order'],
  endpoints: (build) => ({
    getOrders: build.query({
      query: ({ status, page }) => ({ url: '/orders', params: { status: status === 'all' ? undefined : status, page, pageSize: 6 } }),
      providesTags: (r) => [...(r?.items ?? []).map((o) => ({ type: 'Order', id: o.id })), { type: 'Order', id: 'LIST' }],
    }),
    getOrder: build.query({
      query: (id) => '/orders/' + id,
      providesTags: (r, e, id) => [{ type: 'Order', id }],
    }),
    updateStatus: build.mutation({
      query: ({ id, status }) => ({ url: '/orders/' + id, method: 'PATCH', body: { status } }),
      async onQueryStarted({ id, status }, { dispatch, queryFulfilled }) {
        const patch = dispatch(shopApi.util.updateQueryData('getOrder', id, (d) => { d.status = status; }));
        try { await queryFulfilled; } catch { patch.undo(); }
      },
      invalidatesTags: (r, e, { id }) => [{ type: 'Order', id }, { type: 'Order', id: 'LIST' }],
    }),
  }),
});

// ── features/orders/model.js — состояние интерфейса: фильтр, страница, выбранный заказ ─
const ordersUi = createSlice({
  name: 'ordersUi',
  initialState: { status: 'all', page: 1, selectedId: null },
  reducers: {
    statusFiltered: (s, a) => { s.status = a.payload; s.page = 1; },
    pageChanged: (s, a) => { s.page = a.payload; },
    orderSelected: (s, a) => { s.selectedId = a.payload; },
  },
  selectors: { selectUi: (s) => s },
});

// ── features/notifications — уведомления на entity adapter ───────────────────────────
const toastsAdapter = createEntityAdapter();
const toasts = createSlice({
  name: 'toasts',
  initialState: toastsAdapter.getInitialState(),
  reducers: {
    toastAdded: {
      reducer: toastsAdapter.addOne,
      prepare: (text, tone = 'ok') => ({ payload: { id: nanoid(), text, tone } }),
    },
    toastRemoved: toastsAdapter.removeOne,
  },
});
const { selectAll: selectToasts } = toastsAdapter.getSelectors((s) => s.toasts);

// ── app/listeners.js — «после смены статуса показать уведомление» без кода в компонентах ─
const listener = createListenerMiddleware();
listener.startListening({
  matcher: isAnyOf(shopApi.endpoints.updateStatus.matchFulfilled, shopApi.endpoints.updateStatus.matchRejected),
  effect: async (action, { dispatch, delay }) => {
    const ok = shopApi.endpoints.updateStatus.matchFulfilled(action);
    const text = ok
      ? 'Заказ ' + action.payload.number + ': ' + ORDER_STATUS_LABELS[action.payload.status]
      : 'Ошибка: ' + (action.payload?.data?.message ?? 'сеть');
    const { payload } = dispatch(toasts.actions.toastAdded(text, ok ? 'ok' : 'fail'));
    await delay(2500);
    dispatch(toasts.actions.toastRemoved(payload.id));
  },
});

// ── app/store.js ─────────────────────────────────────────────────────────────────────
const store = configureStore({
  reducer: { [shopApi.reducerPath]: shopApi.reducer, ordersUi: ordersUi.reducer, toasts: toasts.reducer },
  middleware: (getDefault) => getDefault().prepend(listener.middleware).concat(shopApi.middleware),
});

// ── ui ───────────────────────────────────────────────────────────────────────────────
const STATUSES = ['all', 'new', 'paid', 'shipped', 'delivered', 'cancelled'];
const rub = (n) => n.toLocaleString('ru-RU') + ' ₽';

function Filters() {
  const { status } = useSelector(ordersUi.selectors.selectUi);
  const dispatch = useDispatch();
  return (
    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 8 }}>
      {STATUSES.map((s) => (
        <button key={s} aria-pressed={s === status} style={{ fontWeight: s === status ? 700 : 400 }}
          onClick={() => dispatch(ordersUi.actions.statusFiltered(s))}>
          {s === 'all' ? 'Все' : ORDER_STATUS_LABELS[s]}
        </button>
      ))}
    </div>
  );
}

function OrdersTable() {
  const { status, page, selectedId } = useSelector(ordersUi.selectors.selectUi);
  const dispatch = useDispatch();
  const { data, isLoading, isFetching, isError, refetch } = shopApi.useGetOrdersQuery({ status, page });
  if (isLoading) return <p>Загрузка заказов…</p>;
  if (isError) return <p>Не загрузилось. <button onClick={refetch}>Повторить</button></p>;
  return (
    <div style={{ opacity: isFetching ? 0.5 : 1, transition: 'opacity .2s' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
        <tbody>
          {data.items.map((o) => (
            <tr key={o.id} onClick={() => dispatch(ordersUi.actions.orderSelected(o.id))}
              style={{ cursor: 'pointer', background: o.id === selectedId ? 'color-mix(in srgb, var(--accent) 15%, transparent)' : undefined }}>
              <td>{o.number}</td><td>{o.customer}</td><td>{ORDER_STATUS_LABELS[o.status]}</td>
              <td style={{ textAlign: 'right' }}>{rub(o.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        <button disabled={page <= 1} onClick={() => dispatch(ordersUi.actions.pageChanged(page - 1))}>←</button>
        {' '}стр. {data.page} из {data.pageCount} · всего {data.total}{' '}
        <button disabled={page >= data.pageCount} onClick={() => dispatch(ordersUi.actions.pageChanged(page + 1))}>→</button>
      </p>
    </div>
  );
}

function OrderCard() {
  const { selectedId } = useSelector(ordersUi.selectors.selectUi);
  const { data, isFetching } = shopApi.useGetOrderQuery(selectedId ?? 0, { skip: selectedId === null });
  const [updateStatus, { isLoading: saving }] = shopApi.useUpdateStatusMutation();
  if (selectedId === null) return <p style={{ color: 'var(--muted)' }}>Выбери заказ в таблице.</p>;
  if (!data) return <p>Загрузка карточки…</p>;
  return (
    <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: 10 }}>
      <b>{data.number}</b> · {data.customer} · {ORDER_STATUS_LABELS[data.status]}{isFetching ? ' (обновляю)' : ''}
      <ul style={{ margin: '6px 0' }}>{data.items.map((it) => <li key={it.productId}>{it.title} × {it.qty}</li>)}</ul>
      {['paid', 'shipped', 'delivered', 'cancelled'].map((s) => (
        <button key={s} disabled={saving || data.status === s} onClick={() => updateStatus({ id: data.id, status: s })}>
          {ORDER_STATUS_LABELS[s]}
        </button>
      ))}
    </div>
  );
}

function Toasts() {
  const list = useSelector(selectToasts);
  return (
    <div style={{ minHeight: 28 }}>
      {list.map((t) => <div key={t.id} style={{ color: t.tone === 'ok' ? 'inherit' : 'var(--fail)' }}>🔔 {t.text}</div>)}
    </div>
  );
}

function DevPanel() {
  const [, force] = useState(0);
  return (
    <p style={{ fontSize: 13, color: 'var(--muted)' }}>
      <button onClick={() => { api.failNext(1, 500); force((n) => n + 1); }}>Сломать следующий запрос</button>{' '}
      <button onClick={() => force((n) => n + 1)}>Обновить журнал</button>{' '}
      запросов: {api.log.length}; последний: {api.log.at(-1) ? api.log.at(-1).method + ' ' + api.log.at(-1).url + ' → ' + api.log.at(-1).status : '—'}
    </p>
  );
}

export default function App() {
  return (
    <Provider store={store}>
      <Filters />
      <OrdersTable />
      <OrderCard />
      <Toasts />
      <DevPanel />
    </Provider>
  );
}
`,
});
