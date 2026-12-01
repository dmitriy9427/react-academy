# Модуль 10 — Управление состоянием (`content/10-state/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «10». `walkthrough` уже есть; добавить введения, глубину, «На
собеседовании». Готовые визуализации: `StatePlacement`, `SelectorRerenders`, `QueryCacheViz`, `StateMachineViz`,
`TimeTravel`, `CodeSteps`, `Sequence`.

Статусы: ⬜ · 🟡 · ✅.

## 01-where-state — где хранить состояние (M) ⬜

Добавить: классификация (локальное, общее UI, серверное, URL, форма) таблицей «пример → где хранить → чем»
(StatePlacement); контекст — механизм доставки, а не стор; когда контекста мало (частые обновления, селекторы);
критерии выбора менеджера; как объяснить выбор на собеседовании.
Есть: `kindsQuiz`, `splitContext`, `contextQuiz`.
Новые: `contextSelector` (react, S, 🔧 — контекст с подпиской по селектору), `serverInReduxBug` (quiz, M, 🐞 — ответы
API в глобальном сторе без инвалидации), `classifyState` (js, J — разложить поля по видам).
Собеседование: «какой стейт-менеджер выбрать», «чем плох глобальный стор для всего», «контекст — это стейт-менеджер?».

## 02-redux — Redux изнутри (S) ⬜

**Дотяжка 2026-11-10 ✅ (проверено Opus 2026-11-11):** добавлены «На собеседовании» (5 вопросов) и ⚒ (createEntityAdapter, абзац про configureStore/createAsyncThunk/RTK Query). Остальные «Добавить/Новые» из плана ниже не делались (хвост).

Добавить: три принципа; `createStore` по строкам; нормализация (`ids` + `entities`) на числах; middleware как
луковица — CodeSteps по `applyMiddleware`; thunk; RTK (`createSlice` и Immer — как работает мутация «понарошку»,
`createEntityAdapter`, RTK Query коротко); селекторы, `reselect` и мемоизация; `useSelector` и ререндеры
(SelectorRerenders); DevTools и time travel (TimeTravel).
Есть: `createStoreEx`, `combine`, `middleware`, `selectorQuiz`.
Новые: `miniThunk` (js, M), `createSelectorEx` (js, S, 🔧 — мемоизированный селектор), `selectorNewObjectBug`
(react, M, 🐞 — селектор возвращает новый объект), `normalize` (js, M).
Собеседование: «как работает Redux», «что такое middleware», «зачем нормализация», «почему `useSelector` вызывает
лишние рендеры».

## 03-zustand-atoms — Zustand, атомы, сигналы (S) ⬜

Добавить: стор вне React; `useSyncExternalStore` и tearing (отсылка 06/06); Zustand изнутри (`create`, `set`,
селекторы, `shallow`, middleware `persist`/`devtools`); атомы (Jotai) — граф зависимостей; сигналы (Preact, Solid,
TC39 proposal) — точечные обновления без VDOM, сравнение моделей таблицей.
Есть: `miniZustand`, `signals`, `atomsQuiz`.
Новые: `zustandPersist` (js, M — middleware сохранения), `miniAtoms` (js, S, 🔧 — производные атомы),
`shallowBug` (react, M, 🐞 — селектор с объектом без `shallow`).
Собеседование: «Zustand против Redux», «что такое сигналы и почему о них говорят», «атомарный подход».

## 04-server-state — TanStack Query (S) ⬜

**Дотяжка 2026-11-10 ✅ (проверено Opus 2026-11-11: staleTime 0, gcTime 5 мин и детерминированный хеш ключа с сортировкой полей объекта — верно для TanStack Query v5):** добавлены «На собеседовании» (5 вопросов) и ⚒ (таблица «Что ещё умеет», `useOptimistic`). Не сверено с документацией: значения по умолчанию (staleTime 0, gcTime 5 мин) и сортировка ключей объектов — из текста урока.

Добавить: серверное состояние — это кэш; ключи и их сравнение; `staleTime` против `gcTime` на временной шкале
(QueryCacheViz) с числами; дедупликация, повторы, refetch при фокусе; инвалидация; мутации с оптимистичным
обновлением и откатом; infinite queries; prefetch и SSR-гидратация (отсылка 14).
Есть: `queryClient`, `optimistic`, `staleQuiz`.
Новые: `queryKeyHash` (js, M — стабильный хэш ключа независимо от порядка полей), `invalidatePrefix` (js, S),
`infiniteQuery` (js, S, 🔧 — страницы и `getNextPageParam`), `staleTimeBug` (quiz, M, 🐞 — лишние запросы при
`staleTime: 0`).
Собеседование: «`staleTime` против `gcTime`», «как сделать оптимистичное обновление», «зачем TanStack Query, если
есть Redux».

## 05-machines-url — конечные автоматы и state в URL (S) ⬜

Добавить: проблема булевых флагов (невозможные состояния — таблица комбинаций); автомат: состояния, события,
переходы, guards, actions (StateMachineViz); XState коротко; URL как источник правды: search params, синхронизация,
`replace` против `push`, сериализация.
Есть: `machine`, `urlState`, `machineQuiz`.
Новые: `fetchMachine` (js, M — автомат загрузки с retry), `wizardMachine` (js, S, 🔧 — многошаговая форма с
guards), `urlSyncBug` (react, M, 🐞 — каждый ввод пишет историю).
Собеседование: «зачем конечные автоматы в UI», «что хранить в URL».

---

# Практикумы на настоящих библиотеках (LIST.md, решение пользователя 2026-11-24)

Уроки 01–05 остаются: в них объясняется, как всё устроено изнутри. Практикумы 06–14 идут после них, по одному уроку
на технологию. Пожелание пользователя: «для каждой технологии сложный пример из практики, описать пример, разобрать,
хранилище/подключение/использование в компоненте».

**Общие правила практикумов (модули 10, 11, 12):**

1. **Начало — по TEMPLATE.md**, затем **«Задача из практики»**: короткое ТЗ, как его ставят на работе (экраны, данные,
   что должно происходить), схема данных и дерево файлов фичи (`features/orders/{api,model,ui}`), картинка или ASCII
   «как выглядит экран».
2. **Разбор слоями, в таком порядке:** хранилище (создание, типы) → подключение (провайдер, настройка, где лежит в
   дереве) → использование в компоненте (чтение, запись, подписка) → асинхронность и ошибки → тестирование ⚒. Каждый
   слой — код целиком, без «…», и объяснение по строкам.
3. **Все возможности библиотеки:** для каждого API таблица «опция → что делает → когда нужна → пример одной
   строкой». Частые на собеседовании — в тексте, редкие — в `<Callout type="work">`. Список API брать из официальной
   документации актуальной версии (`npm view <пакет> version`), в статусе урока записать версию.
4. **Живой пример** — весь пример приложения в песочнице (среда `react`, настоящая библиотека из `LAZY_MODULES`), данные —
   из общего фейкового API (задача Opus «Песочница для практикумов»), с задержкой и ошибками.
5. **Задачи (4–6) — на настоящей библиотеке и на коде примера:** «допиши кусок фичи» (J/M), 🐞 частая ошибка из
   практики, 🔧 S «собери фичу целиком», при необходимости quiz. `walkthrough`, `mistakes`, `hints` у всех.
6. **«Частые ошибки в проектах»**, **«На собеседовании»** (4–6 вопросов), **«Сравнение с соседями»** (таблица:
   когда эта библиотека, когда другая), Cheatsheet.
7. **Объём — 4 000–7 000 слов** (больше обычных 2 500–4 000: пользователь просит разобрать каждое свойство).
8. Факты — из документации и запуска, «не сверено» — списком в статусе.

Статусы: ⬜ · 🟢 · ✅.

## Песочница практикумов (Opus, 2026-11-24)

**Библиотеки** (среда `react`, `LAZY_MODULES` в `src/engine/react-env.ts`, грузятся, только если код их импортирует):
`@reduxjs/toolkit` 2.15 (+ `/query`, `/query/react`), `redux`, `react-redux` 9.3, `@tanstack/react-query` 5.108,
`jotai` 3.0 (+ `jotai/utils`, `jotai/vanilla`), `xstate` 5.33, `@xstate/react` 6.1, `mobx` 7.1, `mobx-react-lite` 5.1,
`effector` 23.5, `effector-react` 23.3, `react-hook-form` 7.92, `@hookform/resolvers/zod` 7.0, `zod` 4.6 (+ `zod/mini`),
`react-router` 8.5, `@tanstack/react-router` 1.170; zustand 5 был раньше. Нужен новый подпуть — одна строка в
`LAZY_MODULES` и smoke-тест (запрос Opus). Smoke-тесты всех библиотек — `src/engine/practice-libs.test.ts` (там же
рабочие образцы кода на каждую: RTK Query с `fetchFn`, RHF + zodResolver + ошибки сервера, оба роутера с loader).

**Фейковый API `@academy/api`** (`src/engine/academy-api.ts`): `import { api, createApi, ApiError, ORDER_STATUS_LABELS,
TASK_STATUS_LABELS } from '@academy/api'`.
- Данные детерминированные: 48 товаров (6 категорий × 8), 60 отзывов (по 10 у товаров 1–6), 30 заказов (по 6 на
  статус; новые первыми: A-1030 `new`, A-1029 `shipped`, A-1028 `cancelled`, A-1027 `paid`, A-1026 `delivered`),
  8 пользователей (1 — admin, 2–3 — manager; пароль у всех `secret`), 4 проекта, 40 задач, комментарии, гео (страна →
  регион → город). Точные числа для текста — запустить запрос в тесте, не выдумывать.
- Методы: `api.products.list/get/update/toggleFavorite`, `api.categories()`, `api.reviews.list({ productId, cursor,
  limit })` → `{ items, nextCursor }`, `api.orders.list/get/update/create`, `api.users.list/get/checkLogin/login`,
  `api.projects.list/get`, `api.tasks.list/get/create/update/remove`, `api.comments.list/create`,
  `api.employees.create` (422 «Этот email уже занят» для `user1@shop.test` и т. п.), `api.applications.create`
  (422, если доход < 20 000), `api.geo.countries/regions/cities`. Списки — страницы `{ items, total, page, pageSize,
  pageCount }`, параметры `page`, `pageSize`, `sort` (`'price'`, `'-createdAt'`), фильтры (`status`, `category`, `q`…).
- Последний аргумент любого метода — `{ signal, delay, fail }`. Ошибки — `ApiError` (`status`, `data.message`,
  `data.fieldErrors`). Бизнес-правила: 409 — отменённый заказ вернуть в работу; 400 — неизвестный статус; 404.
- `api.fetch(url, init)` — совместим с `fetch`, адреса `/api/...`, ответ — настоящий `Response`: для RTK Query
  `fetchBaseQuery({ baseUrl: '/api', fetchFn: api.fetch })`, для loaders и `queryFn`.
- `api.delay` — задержка (по умолчанию 300 мс в превью, 0 в тестах; ответ всё равно асинхронный); `api.failNext(n,
  status)` — следующие n запросов упадут (0 — «Failed to fetch»); `api.log` — журнал `{ method, url, status, start,
  end }` (`status -1` — отменён, `end -1` — ещё идёт) для тестов «один запрос», «водопад», «отмена».
- **После каждого теста** общий `api` сбрасывается (данные, `delay`, `failNext`, журнал). Кэш библиотек — нет: в
  задачах стор/клиент создавать на тест (`makeStore()`, `new QueryClient()` в компоненте или фабрике), иначе тесты
  зависят от порядка. Отдельный экземпляр — `createApi({ delay })`.

**Адресная строка `@academy/address-bar`**: `<AddressBar router={router} />` над превью — путь, search, hash, «назад»,
«вперёд», ввод адреса (Enter). Понимает `createMemoryRouter` (React Router) и `createRouter` с `createMemoryHistory`
(TanStack). В тестах: `screen.getByLabelText('Адрес').value`, кнопки `Назад`/`Вперёд`.

**Как писать задачи** (образец — 10/06): компонент принимает стор/клиент пропсом или создаёт его в фабрике; тест —
`render(<App store={makeStore()} />)`, `findBy…` для асинхронного; промежуточное состояние (оптимистично, загрузка) —
`api.delay = 60…200` и `waitFor(…, { timeout })` меньше задержки; после теста дождаться конца запроса, чтобы его
таймер не попал в следующий тест. Песочница-пример (`playground`, `env: 'react'`) — вся фича одним файлом с
комментариями-«путями» (`// ── features/orders/api.js`), кнопка «Сломать следующий запрос» (`api.failNext`) и журнал.
Проверить сценарий песочницы в happy-dom временным тестом через `runReactTests(demo.code, …)`. Новый урок — сразу в
`src/data/roadmap.ts` (тест «каждый урок есть в дорожной карте» в `src/data/roadmap.test.ts`).

**Suspense и `use()` в задачах (Opus, 2026-11-25).** Обычный `render(<App />)` + `await screen.findBy…` работает с
`use(promise)`, `useAtomValue` на асинхронном атоме, `useSuspenseQuery` и т. п. — без `await act(...)`. Раньше компонент
навсегда оставался на fallback: синхронный `act` внутри `render` Testing Library останавливается на задаче, где
компонент вызвал `use()` с невыполненным промисом, и выбрасывает остаток очереди, а у корня остаётся фальшивый
`callbackNode` от act-очереди — когда промис выполнялся, React считал задачу уже запланированной (React 19.3.1, ветка
`scheduleTaskForRootDuringMicrotask`; `throw promise` в неё не попадает). Починка — `rescueDroppedActWork` в
`react-env.ts`: брошенный act остаток отдаётся настоящему `scheduler`. Тест — `src/engine/react-suspense.test.ts`
(смена промиса, отклонённый промис в границу ошибок, `useTransition`, готовый промис, `userEvent`, Jotai).
Заодно `content/react.test.ts` очищает `document.body` перед каждой задачей: 34/14 клал `<li>` в body, и при полном
прогоне они попадали в `queryAllByRole('listitem')` урока 52/05.

## 06-redux-toolkit-practice — Redux Toolkit и RTK Query: админка заказов (S) ✅ `[Opus — образец]`

**Статус (Opus, 2026-11-24):** ✅ урок ~6 500 слов, 90 мин. Версии: `@reduxjs/toolkit` 2.15.0, `react-redux` 9.3.1.
Сделано по плану: «Задача из практики» (ТЗ ADM-112, ASCII-экран, тип `Order`, таблица «чьи данные», дерево
`features/*`, Flow пути клика); слои — `configureStore` (таблицы опций и `getDefaultMiddleware`), `withTypes`,
`createSlice` (`selectors`, `prepare`, builder и порядок методов), `createEntityAdapter` (таблица методов),
Provider/хуки (таблица, CodeSteps `useSelector`), `createSelector`, `createAsyncThunk` (Flow, thunkAPI, опции,
`unwrap`), listener (таблицы отбора и `listenerApi`), RTK Query (опции `createApi`, Flow тегов, поля и опции хуков,
CodeSteps оптимистичного обновления, `injectEndpoints` ⚒), живой пример, тестирование ⚒, частые ошибки, сравнение,
5 вопросов собеседования, Cheatsheet. Задачи: `ordersSlice` (M), `statusThunk` (M), 🐞 `staleOrdersBug`,
🐞 `selectorRerenderBug`, 🔧 `optimisticStatus` (S), квиз `loadingQuiz`, песочница `adminDemo` (сценарий прогнан в
happy-dom: фильтр, страницы, карточка, статус, уведомление, откат при `failNext`).
Отличия от плана: тестирование показано кодом в тексте, без отдельной задачи; `connect` — строкой таблицы ⚒.
Сверено по типам и коду пакета: `keepUnusedDataFor` 60 с, `actionCreatorCheck`, `selectors`/`combineSlices`/
`injectInto`, `infiniteQuery`, `selectCachedArgsForQuery`, тексты предупреждений react-redux и RTK Query; теги
инвалидируются и после ошибки мутации — проверено тестом `staleOrdersBug`.
Не сверено: рекомендация «папки по фичам» — по памяти о Redux Style Guide; `build.infiniteQuery` упомянут без примера.

## 06-redux-toolkit-practice — план (исходный)

Пример: админка интернет-магазина. Таблица заказов с фильтром по статусу, карточка заказа, смена статуса, корзина
менеджера, уведомления.
Разобрать: `configureStore` (reducer, middleware, devTools, preloadedState, проверки immutable/serializable); структура
`features/*`; `createSlice` (reducers, prepare, extraReducers и builder: addCase/addMatcher/addDefaultCase, selectors
в слайсе); `createEntityAdapter` (sortComparer, selectId, CRUD-методы, getSelectors); `createAsyncThunk`
(thunkAPI: rejectWithValue, getState, signal, condition, статусы pending/fulfilled/rejected); `createSelector`;
`createListenerMiddleware` (вместо саг: «после смены статуса показать уведомление»); типы `RootState`/`AppDispatch`,
`useAppSelector`/`useAppDispatch` (`withTypes`); react-redux: `Provider`, `useSelector` (equalityFn, shallowEqual),
`useDispatch`, `useStore`, `connect` ⚒ (легаси). RTK Query: `createApi`, `fetchBaseQuery`, endpoints query/mutation,
теги `providesTags`/`invalidatesTags`, сгенерированные хуки и их поля (`isLoading` против `isFetching`, `refetch`,
`skip`/`skipToken`, `pollingInterval`, `selectFromResult`), оптимистичное обновление через `onQueryStarted` +
`updateQueryData` и откат `patchResult.undo()`, `keepUnusedDataFor`, prefetch, `transformResponse`, code splitting
`injectEndpoints` ⚒. Тестирование слайса и компонента со стором ⚒.
Задачи: `ordersSlice` (M), `statusThunk` (M — `rejectWithValue`), `optimisticStatus` (S, 🔧 — RTK Query оптимистично
с откатом), `staleOrdersBug` (🐞 — забыли `invalidatesTags`, список не обновился), `selectorRerenderBug` (🐞).
Собеседование: «зачем RTK, если есть Redux», «RTK Query против TanStack Query», «где хранить статус загрузки»,
«listener middleware против саг».

## 07-zustand-practice — Zustand: канбан-доска (S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 300 слов прозы (7 500 с кодом), 80 мин. Версия `zustand` 5.1.0.
Сделано по плану: ТЗ KAN-57 (ASCII-экран, типы `Card`/`Board`, таблица «чьи данные», дерево `features/board`, Flow пути клика);
слои — `create` (исходники `createStore` из пакета, таблица `set`/`get`/`replace`, CodeSteps `addCard`), `createStore` + `useStore`,
типы (`create<State>()`, слайсы `StateCreator`, `combine`), чтение (селекторы, три способа взять действие, исходники `useStore`,
ловушка нового объекта в v5, `useShallow`, `createWithEqualityFn` ⚒, `SelectorRerenders`), `moveCard` с числами, действия вне React
и transient, middleware (таблица, `persist` — все 8 опций и 7 проверенных поведений, `devtools`, `subscribeWithSelector`, порядок,
`immer` ⚒), асинхронность (таблица проблем), история `past`/`future` (`TimeTravel`), стор на контексте ⚒ SSR+persist, живой пример,
тестирование ⚒, ошибки, сравнение, 5 вопросов собеседования, Cheatsheet.
Задачи: `boardStore` (M), `moveCard` (M), 🐞 `newObjectSelectorBug` (M), 🔧 `persistMigrate` (S), 🔧 `undoRedo` (S), квиз `selectorQuiz`,
песочница `kanbanDemo` (сценарий прогнан в happy-dom: добавление, перенос, отмена, фильтр, persist, загрузка из API, `failNext`).
Мутации: 29 мутантов решений, 3 выжили → добавлены проверки (индекс −1 и 99, `nextId` по максимуму id, `undo` после `redo`) → все убиты.
Отличия от плана: `immer` показан кодом ⚒ (пакет не подключён); `zundo` упомянут одной врезкой; devtools без отдельной задачи.
Проверено запуском (zustand 5.1): `persist` читает localStorage синхронно, при создании не пишет; без `migrate` и при другой версии
данные игнорируются + `console.error`; слияние поверхностное; `skipHydration` + `rehydrate()`; битый JSON → `hasHydrated() === false`;
`subscribeWithSelector`; `setState` с той же ссылкой не будит; объектный селектор → «Maximum update depth exceeded».
Не сверено: совет документации Zustand про Context в Next.js (по памяти); опции `zundo` (`partialize`, `limit`, `equality` — по памяти);
`immer` не запускался (пакет не подключён).
Запросов визуализаций нет (использованы готовые `SelectorRerenders`, `TimeTravel`).

Пример: канбан. Колонки, карточки, перетаскивание, фильтр по исполнителю, отмена действия, сохранение доски.
Разобрать: `create` и `createStore` (vanilla) + `useStore`; `set`/`get`, `replace`; паттерн слайсов (`StateCreator`
с типами); `useShallow` и селекторы; middleware `immer`, `persist` (name, storage, partialize, version + migrate,
`onRehydrateStorage`, `hasHydrated`), `devtools` (имена действий), `subscribeWithSelector`, `combine`, порядок
middleware; действия вне React (`getState`/`setState`/`subscribe`), transient updates (частые обновления без
ререндера); стор на контексте (изоляция, SSR, тесты); сброс стора; undo через историю (или `zundo` ⚒ упомянуть);
тестирование ⚒.
Задачи: `boardStore` (M), `moveCard` (M), `persistMigrate` (S, 🔧 — версия 1 → 2 с миграцией), `newObjectSelectorBug`
(🐞 — селектор возвращает объект без `useShallow`, бесконечный ререндер), `undoRedo` (S).
Собеседование: «Zustand против Redux и Context», «как избежать лишних ререндеров», «как хранить в localStorage и
мигрировать».

## 08-tanstack-query-practice — TanStack Query: каталог и лента (S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 600 слов прозы (7 500 с кодом), 90 мин. Версия `@tanstack/react-query` 5.108.4.
Сделано по плану: ТЗ CAT-203 (ASCII-экран, типы, таблица «чьи данные», дерево `features/catalog`, Flow пути клика); слои — `QueryClient`
(таблица умолчаний из исходников, `staleTime` против `gcTime`, `QueryCacheViz`), провайдер (где создавать клиента, DevTools ⚒), ключи
(таблица сравнения, префикс, фабрика, `queryOptions`), `queryFn` и `signal`, `status` против `fetchStatus` (таблица, квиз), таблица опций,
`staleTime`/дедупликация/перезапросы на числах, `retry`, `select`, `placeholderData` против `initialData`, `enabled` и водопад, `throwOnError`
и Suspense ⚒, редкие опции ⚒; страницы без мигания (`keepPreviousData`); `useInfiniteQuery` (+ `maxPages` ⚒); мутации (колбэки, три способа
обновления, `invalidateQueries` с `refetchType`/`exact`, `setQueriesData`, оптимистично через кэш и через `variables`); prefetch/ensure/fetch,
`useQueries`/`useIsFetching` ⚒, гидратация ⚒; живой пример; тестирование ⚒; ошибки; сравнение; 5 вопросов собеседования; Cheatsheet.
Задачи: `keyFactory` (M), `paginatedCatalog` (M), `infiniteReviews` (S), 🔧 `optimisticFavorite` (S), 🐞 `queryKeyBug` (M), квиз `statusQuiz`,
песочница `shopDemo` (сценарий прогнан в happy-dom: страницы, избранное, карточка + отзывы, `failNext`, категории).
Мутации: 38 мутантов решений, 1 выживший эквивалентный (откат «инверсией» при единичном клике); 3 пробела закрыты (откат при падении и мутации, и
перезапроса — `failNext(2)`; отмена запроса при быстрой смене категории; `getNextPageParam` возвращает `null`).
Отличия от плана: `useQueries` и `useIsFetching` показаны ⚒ (в живом примере `useIsFetching` работает); `ensureQueryData` — в таблице; `useSuspenseQuery`
— ⚒ без задачи; для SSR — отсылка в 14/01.
Проверено запуском (5.108): `status`/`fetchStatus`/`isLoading` в четырёх состояниях; три компонента с одним ключом → 1 запрос; повторное монтирование при
`staleTime` 0 → 1 запрос, при `Infinity` → 0; фокус окна → 1 запрос (с `refetchOnWindowFocus: false` — 0); `refetchInterval`; `initialData` и `placeholderData`;
`keepPreviousData` (две строки состояния); `useInfiniteQuery` (`pageParams [0, 4, 8]`) и `maxPages`; оптимистичная мутация (успех и ошибка); `signal`
(отмена `-1`); `retry`; структурное разделение; `invalidateQueries` (активные/неактивные, `refetchType`, `exact`); `gcTime` (удаление между 40 и 140 мс);
порядок свойств в ключе, `undefined` в объекте, число против строки; `prefetch`/`ensure`/`fetchQuery` при свежей записи; зависимый запрос (водопад);
`throwOnError`, `useSuspenseQuery`, `useQueries` с `combine`; `invalidateQueries(['a'])` в v5 помечает все записи.
Не сверено: DevTools (`@tanstack/react-query-devtools` — по документации, в песочнице нет); ESLint-правило `exhaustive-deps` из
`@tanstack/eslint-plugin-query` (имя по памяти); в v4 `isLoading` означал «данных нет» (из памяти); `mutate(vars, { onSuccess })` не срабатывает после
размонтирования (по документации); `networkMode`, `notifyOnChangeProps`, `scope` — по описанию типов, не запускалось; `HydrationBoundary` — по типам;
порог паузы React Suspense (~300 мс) не измерялся; MSW упомянут без запуска.
Запросов визуализаций нет (использованы `QueryCacheViz`, `Flow`, `Sequence`).

Исходный план:

Пример: каталог товаров с фильтрами и пагинацией, лента отзывов с бесконечной прокруткой, «в избранное»
оптимистично, карточка с зависимыми запросами.
Разобрать: `QueryClient` и его defaultOptions, `QueryClientProvider`, DevTools ⚒; `useQuery` — все важные опции
(`queryKey`, `queryFn` и `signal`, `enabled`, `staleTime`, `gcTime`, `retry`/`retryDelay`, `refetchOnWindowFocus`,
`refetchInterval`, `select`, `placeholderData` и `keepPreviousData`, `initialData`, `throwOnError`), поля результата
(`status` против `fetchStatus`, `isPending`/`isFetching`/`isLoading`); фабрика ключей и `queryOptions`;
`useInfiniteQuery` (`initialPageParam`, `getNextPageParam`, `maxPages` ⚒); `useMutation` (`onMutate`/`onError`/
`onSettled`, контекст отката, оптимистично через кэш и через `variables`), `invalidateQueries`, `setQueryData`;
`prefetchQuery` по наведению, `ensureQueryData`; `useSuspenseQuery` + Error Boundary; `useQueries`; `useIsFetching`
⚒; гидратация SSR ⚒ (отсылка 14).
Задачи: `keyFactory` (M), `paginatedCatalog` (M — без мигания через `placeholderData`), `infiniteReviews` (S),
`optimisticFavorite` (S, 🔧), `queryKeyBug` (🐞 — фильтр не в ключе, показываются старые данные).
Собеседование: «`isLoading` против `isFetching`», «как сделать оптимистичное обновление», «зачем фабрика ключей»,
«где хранить серверные данные и почему не в Redux».

## 09-jotai-practice — Jotai: фильтры каталога и настройки (M→S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 500 слов прозы (7 450 с кодом), 90 мин. Версия `jotai` 3.0.2 (в песочнице; `npm view` показывает ту же).
Сделано по плану: ТЗ CAT-231 (ASCII-экран, типы, таблица «чьи данные», дерево `features/catalog`, Flow пути ввода в поиск); слой 1 — четыре вида атомов (таблица),
граф зависимостей (ASCII), динамические зависимости, ленивость и кэш, «подписчик слышит только смену значения» — всё таблицами с числами запусков; слой 2 — стор
(`get`/`set`/`sub`), `Provider`, `createStore`, стор по умолчанию (что просачивается между тестами); слой 3 — `useAtom`/`useAtomValue`/`useSetAtom`, таблица «кто
перерисовался» (опыт на 4 компонентах), `selectAtom` ⚒, изменения v3 ⚒; слой 4 — асинхронные атомы, отмена по `signal`, `unwrap` (таблица состояний), собственный
`loadable`, `atomWithRefresh`; слой 5 — перечень `jotai/utils` 3.0, `atomWithStorage` (два слоя, `getOnInit`, `RESET`, два стора, SSR), `atomWithReset`,
`atomWithDefault` (числа), `splitAtom` (числа), семейство атомов; ⚒ `onMount`, `useHydrateAtoms`, `useAtomCallback`, devtools; живой пример; тестирование ⚒;
ошибки; сравнение; 6 вопросов собеседования; Cheatsheet.
Задачи: `filterAtoms` (M), `derivedCount` (M), `storageSettings` (M), 🐞 `familyBug` (M), 🔧 `asyncCategories` (S), квиз `atomQuiz`, песочница `catalogDemo`
(сценарий прогнан в happy-dom: загрузка 48 товаров, поиск, сортировка (счётчики перерисовок), категории, сброс, настройки в `localStorage`, `RESET`).
Мутации: 43 мутанта решений (12 + 12 + 8 + 4 + 8), 2 выжили (`min`/`max` в чтении `filtersAtom`, `search: ''` в записи) → добавлены проверки → все убиты.
**Отличия от плана (важное — версия 3):** `atomFamily` и `loadable` **убраны из `jotai/utils`** (руководство «Migrating to v3»): семейство — в пакете `jotai-family`
(в песочнице его нет → в задаче 🐞 мини-версия на 15 строк), `loadable` собирается из `unwrap` (задача `asyncCategories` — написать самому). Suspense с `useAtomValue`
в задачах не используется (см. «не сверено»). `getOnInit` читает хранилище при **создании атома**, а не при первом `get` — тесты `storageSettings` работают через
подписку; сам `getOnInit` в тестах не проверяется (атом создаётся при загрузке модуля), разобран в тексте и walkthrough.
Проверено запуском (jotai 3.0.2): динамические зависимости (6 шагов), ленивость/кэш, уведомление только при смене значения, одно уведомление на запись в два атома;
перерисовки (`useAtom`/`useSetAtom`/`useAtomValue`/`selectAtom` с массивом и строкой); стор по умолчанию общий между рендерами и тестами; отмена по `signal` (`-1`) и `unwrap` с
`prev`; `unwrap` без `try/catch` бросает ошибку; `atomWithRefresh`; `atomWithStorage` (до подписки — начальное, после — сохранённое, `getOnInit`, битый JSON, `RESET`
удаляет ключ, запись без подписки, два стора + событие `storage`, `sessionStorage`, свой storage); `atomWithReset`, `atomWithDefault`, `splitAtom`
(`remove`/`insert`/`move`), `atomWithLazy`, `atomWithReducer`, `selectAtom`, `onMount`, `useHydrateAtoms` (второй вызов игнорируется), `useAtomCallback`.
Не сверено: `jotai-devtools`, `jotai-babel`,
`jotai-effect`, `jotai-family` (`remove`, `setShouldRemove`) — по документации, не запускались; `atomWithObservable` (RxJS) и `freezeAtom` — по описанию типов;
`dangerouslyForceHydrate` — по типам; `useAtomValueRaw`/`useAtomValueRawSync` — по документации.
**Визуализация `AtomGraph` (Opus, 2026-11-25):** после таблицы «подписчик слышит только смену значения». Настоящий
Jotai: свой `createStore`, `store.sub` за `<Summary>` (`countAtom`, `activeCountAtom`) и `<List>` (`visibleAtom`);
функции чтения обёрнуты — считают запуски и запоминают прочитанные через `get` атомы, стрелки рисуются по ним
(во время загрузки `visibleAtom` читает только `productsStateAtom` — остальные стрелки пунктиром). Товары — 48 из
`createApi()` песочницы с задержкой 600 мс. Цвета: синий — записали то же значение, жёлтый — пересчитан без смены,
красный — значение сменилось / подписчик разбужен. Вкладка `pick` (`flag ? a : b`). Проверено мышью: `-price` →
`visibleAtom` красный, `countAtom` 48 → 48 жёлтый, разбужен только `List`; ввод «orbit» → 6 товаров, `countAtom` 6;
`pick` — b, a, flag, a, b → ×4 (как в таблице урока). Отличие от запроса: добавлен подписчик `<List>`, чтобы было
видно, кого будит новый массив; запись «те же товары, новый ответ» показывает пересчёт всей цепочки без смены числа.
**Opus, 2026-11-25 — Suspense вернули в задачи.** Среда тестов починена (см. «Песочница практикумов»), поэтому в
`asyncCategories` добавлена часть 4: `CategoryCount` читает `categoriesAtom` через `useAtomValue` внутри
`<Suspense fallback="Считаем…">` (`CountApp`); тест — fallback → «Категорий: 6» и один запрос на оба компонента
(`unwrap` и Suspense ждут один промис). В тексте урока убрана оговорка «в тестовой среде не удалось», описание задачи
и walkthrough (шаг «Второй путь: Suspense», подсказка) дополнены. `useAtomValue` + Suspense сверено запуском
(в т. ч. перезапрос при смене зависимости — `src/engine/react-suspense.test.ts`).

Исходный план:

Пример: панель фильтров каталога (цена, категории, сортировка), производные «найдено N», настройки пользователя
в localStorage, асинхронная загрузка категорий.
Разобрать: `atom` (примитивный, производный только для чтения, для записи, чтение+запись); `useAtom`,
`useAtomValue`, `useSetAtom`; `Provider` и `createStore` (изоляция, тесты); `jotai/utils`: `atomWithStorage`,
`atomFamily`, `splitAtom`, `selectAtom`, `loadable`, `unwrap`, `atomWithReset`/`RESET`, `atomWithDefault`;
асинхронные атомы и Suspense; `onMount` ⚒; DevTools ⚒; как граф атомов решает лишние ререндеры (отсылка 10/03).
Задачи: `filterAtoms` (M), `derivedCount` (M), `storageSettings` (M), `familyBug` (🐞 — `atomFamily` с объектом без
сравнения → утечка), `asyncCategories` (S, 🔧 — Suspense и `loadable`).
Собеседование: «атомарный подход против одного стора», «Jotai против Zustand».

## 10-xstate-practice — XState: оформление заказа (S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~7 400 слов без блоков кода (8 250 с кодом), 100 мин. Версии: `xstate` 5.33.4, `@xstate/react` 6.1.0 (в песочнице).
Сделано по плану: ТЗ CHK-317 (ASCII-экран и диаграмма состояний, типы, таблица «чьи данные», дерево `features/checkout`, Flow пути клика); слой 1 — автомат: `setup`/`createMachine` по строкам,
таблица полей перехода (`target`, `guard`, `actions`, `reenter`, `description`, `meta`), массив переходов, виды состояний (таблица), вложенные и `matches`, ⚒ параллельные и история, события/guard
(`and`/`or`/`not`/`stateIn`, параметры)/actions (таблица, `assign`, порядок), порядок `exit` → действия → `entry` (таблица на числах), переход в себя без `reenter`, ⚒ теги и `meta`, квиз; слой 2 — актор (`createActor`,
`subscribe`, снимок — таблица полей, `can`, `input`, `provide`), ⚒ сохранение и инспектор; слой 3 — пять хуков `@xstate/react` (таблица), `createActorContext`, таблица «кто перерисовался», ловушка селектора, `can` как
селектор; слой 4 — `invoke` + `fromPromise` (`signal`, отмена), `after` (динамическая задержка), `always` и лимит повторов (Flow трёх неудач), таблица 8 сочетаний флагов, ⚒ `fromCallback`; живой пример; тесты ⚒
(`provide`, `SimulatedClock`, `getNextSnapshot`/`initialTransition`, `waitFor`, `toPromise`); частые ошибки (таблица); сравнение; 6 вопросов собеседования; Cheatsheet.
Задачи: `checkoutMachine` (M), `paymentRetry` (S, `invoke` + `after` + `always` + счётчик; запрос и задержка подменяются через `provide`), 🐞 `impossibleStateBug` (M, флаги → `payMachine`), `machineInReact` (M, `createActorContext`,
счётчики перерисовок через `globalThis.__renders`), квиз `xstateQuiz`, песочница `checkoutDemo` (стенд: `failNext`, медленная сеть, журнал переходов через `subscribe`).
Мутации: 46 мутантов решений (12 + 13 + 8 + 13), 2 выжили (`trim` у улицы — не было проверки «город заполнен, улица из пробелов»; `paid` без `final` — не было проверки `status`) → добавлены тесты → все убиты.
Проверено запуском (xstate 5.33.4, Node 24): переходы и guards, вложенные состояния и `matches` (три записи), `can`, `after` и снятие таймера при выходе, `invoke` + `signal` (abort при таймауте и `CANCEL`, поздний ответ
игнорируется), `always` и счётчик, лимит попыток, `getNextSnapshot`/`transition`/`initialTransition` (неизвестное событие — тот же объект), `getPersistedSnapshot` и восстановление, порядок `entry`/`exit`, переход в себя без
`reenter`, `always` с guard, `parallel`, `history` (shallow), `final` + `onDone` + `output`, теги и `getMeta` (формат ключа `"(machine).a"`), `and`/`not`/`stateIn`/параметры guards, массив переходов (второй guard не вызывается),
динамическая задержка + `SimulatedClock`, `waitFor` (сообщение таймаута), `raise`/`emit`/`sendTo`/`enqueueActions`, `fromCallback` (`sendBack`, `receive`, `cleanup`), `'*'`, `toPromise`, порядок `actions` с `assign`,
`inspect` (типы событий), отправка после `stop()`, `provide` возвращает новый автомат, `subscribe` до `start`, `invoke` без `onError` → `status: 'error'`, ключ `children` (`id`), аргументы `fromPromise`
(`input`, `system`, `self`, `signal`, `emit`), цель в «папке» ищется среди соседей (ошибка при создании); React: `useMachine` + `input`, `useActorRef` + `useSelector`, `createActorContext` (`Provider options`, счётчики
перерисовок: кнопка с `useActorRef` — 1 рендер), два провайдера независимы, `useMachine` — псевдоним `useActor` (по типам пакета).
**Отличия от плана:** вместо `SUBMIT` с адресом в событии — `SET_ADDRESS` по полям + `NEXT` с guard по контексту (так делают формы; guard остаётся чистым и работает с `can`); `createActorContext` вынесен в задачу
`machineInReact` (в плане было «`machineInReact` (M)» без уточнений); `history` и `parallel` — в ⚒ (на собеседованиях редко).
Не сверено: Stately Inspector (`@statelyai/inspect`) и редактор stately.ai — по документации, не запускались; `@xstate/test` (модельное тестирование) — по документации; `history: 'deep'` — по документации (запускался `shallow`);
порядок `assign` и остальных действий в XState 4 (для сравнения с 5) — по руководству по миграции, не запускалось; типизация `setup({ types })` в TypeScript — в уроке только JS-код, `types` не показан;
`fromObservable`/`fromEventObservable`/`fromTransition` — по описанию типов.
**Визуализация (Opus, 2026-11-25):** `StateChartViz` (`src/components/viz/app/StateChartViz.tsx`, стили `sc-*` в `viz-app.css`) — после ASCII-диаграммы «Задача из практики», с абзацем-инструкцией. Настоящий XState: автомат из `checkoutDemo`, актор `pay` подменён через `provide` «сервером» (успех / ошибка / молчит, ответ за 1 с, `payTimeout` 3 с). Кнопки `NEXT`/`BACK`/`RETRY`/`CANCEL`/`SET_ADDRESS` серые по `snapshot.can`; журнал строится из `inspect` (`@xstate.microstep` → `_transitions`), exit/действия/entry — из определений узлов (`getStateNodeById`); отсчёт таймера в `paying`, список запросов с `abort`. Проверено мышью: три ошибки → `always` → `exhausted`, `RETRY` серая, `CANCEL` доступна; «молчит» → `after` → запрос #1 «отменён (abort)», `RETRY` при успехе → `done`, `A-1032`. Отличие от запроса: события `PAY` в автомате нет — «оплатить» это `NEXT` из `shipping` (подпись на кнопке); добавлены «пустая корзина» (guard `hasItems`) и «Казань, Баумана 1».

Исходный план:

Пример: оформление заказа — корзина → доставка → оплата (с таймаутом и повтором) → готово / ошибка.
Разобрать: `setup({ types, actions, guards, actors })` и `createMachine`; состояния (вложенные, параллельные,
финальные, history ⚒); события и `assign`; guards; `invoke` + `fromPromise` (onDone/onError); отложенные переходы
`after`; `always`; акторы и `createActor` вне React; `@xstate/react`: `useMachine`, `useActor`, `useSelector`,
`createActorContext`; Stately Inspector / визуальный редактор ⚒; тестирование автомата (без React) ⚒. Связь с
StateMachineViz (10/05).
Задачи: `checkoutMachine` (M), `paymentRetry` (S, 🔧 — повтор с `after` и счётчиком в контексте),
`impossibleStateBug` (🐞 — те же переходы на булевых флагах, двойная оплата), `machineInReact` (M).
Собеседование: «когда автомат оправдан», «XState против useReducer».

## 11-context-reducer-practice — Context + useReducer без библиотек: корзина (M) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 500 слов прозы (7 700 с кодом), 80 мин. React 19.3 (в песочнице). Структура: ТЗ SHOP-512 (ASCII-экран, таблица «чьи данные», дерево `features/cart`, Flow клика);
слой 1 — действия (таблица), редьюсер по строкам, `StrictMode` вызывает редьюсер дважды (⚠ deep), «та же ссылка» (CodeSteps на числах), `cartTotals`, промокод (таблица ветвей на числах), три формы `useReducer`,
⚒ типизированные действия (TS проверен `tsc --strict`); слой 2 — один контекст и таблица «кто перерисуется» (`RerenderTree`, квиз), два контекста, хуки с `=== null`, мемоизация `value` (`useMemo`/`useCallback`/устаревшее
замыкание), ⚒ `composeProviders`, `use(Context)`; слой 3 — чтение и запись, фасад `useCart`, «чего контекст не умеет» (таблица приёмов), ⚒ стор в контексте на `useSyncExternalStore`, тема и язык; слой 4 — `localStorage`
(`readCart`, `try/catch`, фейковое хранилище), ⚒ две вкладки; живой пример (таблица счётчиков); ⚒ тесты; «когда пора на библиотеку» (таблица); ошибки (таблица); сравнение; 6 вопросов собеседования; Cheatsheet.
Задачи: `cartReducer` (M, `env: js`), `promoCode` (M, `env: js`), `splitProviders` (M), 🐞 `valueMemoBug` (M), 🔧 `cartProvider` (S: ленивое чтение, запись, битые данные, переполнение, два контекста, стабильный `useCart`), квиз `contextQuiz`,
песочница `cartDemo` (режим «один / три контекста», счётчики рендеров, `failNext`).
Мутации: 44 мутанта решений, один выжил (скидка не больше суммы корзины — при исходной таблице кодов недостижима) → в `PROMOS` добавлен `GIFT1500` (фиксированная, без минимума) и тест → все убиты.
Проверено запуском (React 19.3, happy-dom): число вызовов `Footer` / `Header` / `Badge` / `BuyButton` после клика при одном контексте (1 / 0 / 1 / 1); `memo`-потребитель контекста перерисовывается; условный `use(Ctx)` и значение по умолчанию;
двойной вызов редьюсера в `StrictMode` (2 вызова, состояние выросло на 1); `init` третьего аргумента — 1 вызов на 3 рендера; ближайший провайдер; `composeProviders`; `value={{…}}` — новый объект на каждый рендер;
возврат того же состояния (провайдер вызван 1 раз, потребитель 0) и копии (1 / 1); стор в контексте + `useSyncExternalStore` с селектором (счётчик 0 лишних вызовов); счётчики живого примера в обоих режимах.
**Отличия от плана:** добавлены 🔧 `cartProvider` и квиз; `promoCode` — чистая функция `priceCart` (состояние хранит только код), а не часть редьюсера; тема и язык вынесены в раздел «Слой 3» с кодом провайдеров (в задачи не вошли).
Не сверено: лимит `localStorage` «около 5 МБ» — по общему знанию, зависит от браузера; поведение `QuotaExceededError` в приватном режиме Safari — по документации MDN, не запускалось; событие `storage` для двух вкладок — только описание (не запускалось);
React DevTools Profiler — описание без запуска.
Визуализации: `RerenderTree`, `Flow`, `CodeSteps`, песочница со счётчиками и **`ContextRerenderViz` (Opus, 2026-11-25)** — после квиза `contextQuiz`: магазин живого примера на настоящем React (Витрина, `CartProvider`, значок, 4 строки, промокод), режимы «один контекст / три контекста» (по живому примеру, а не «два», как в запросе — числа таблицы взяты для трёх), кнопки «В корзину» в настоящих строках и «ввести промокод SAVE10». Счётчик — коммиты компонента (жетон рендера, эффект без зависимостей; StrictMode не удваивает), сменившийся канал — сравнение значений по ссылке в провайдере. Тест `src/components/viz/app/ContextRerenderViz.test.ts` сверяет с таблицей «Живой пример»: три контекста — значок 1→2→2, строки 1→1→1, промокод 1→2→3; один — значок и строки 1→2→3; Витрина 1.

Исходный план:

Пример: корзина магазина (добавить, количество, промокод, итог) и тема/язык.
Разобрать: редьюсер с типизированными действиями (discriminated union), `useReducer` + ленивая инициализация; два
контекста (state и dispatch) и почему; провайдер-обёртка и хук `useCart` с ошибкой вне провайдера; мемоизация
value; композиция провайдеров; `use(Context)` (React 19); когда переходить на библиотеку (таблица признаков).
Задачи: `cartReducer` (J/M), `splitProviders` (M), `valueMemoBug` (🐞 — новый объект value на каждый рендер),
`promoCode` (M).
Собеседование: «Context — это стейт-менеджер?», «почему ререндерится весь контекст и как с этим жить».

## 12-mobx-practice — MobX: редактор профиля и корзина (S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 700 слов прозы (7 000 с кодом), 90 мин. Версии: `mobx` 7.1.7, `mobx-react-lite` 5.1.4. Структура: ТЗ SHOP-640 (экран, таблица «чьи данные», дерево `features/shop`, Flow клика); «Как устроен MobX» (пять понятий, `CodeSteps` с динамическими зависимостями на числах); слой 1 — `makeAutoObservable` (таблица «что во что превращается»), таблица аннотаций (в 7.1 это экспорты `observableRef/Shallow/Deep/Struct`, `observable.ref` нет), `{ api: false }`, `autoBind`, поля вне класса, наследование ⚒ `makeObservable`, `computed` и его кэш на числах, `enforceActions`; слой 2 — `RootStore`, контекст и `useStore`, `useLocalObservable`; слой 3 — `observer`, правило «читай там, где показываешь» (таблица вызовов, квиз), застывшие числа, мигающая таблица, `Observer` ⚒, что передавать в пропсы; слой 4 — `flow` против `async`, отмена, сохранение формы, `autorun`/`reaction`/`when`, опции `reaction`, две ловушки реакций; живой пример (таблица счётчиков); тесты ⚒; ошибки; сравнение; 6 вопросов собеседования; Cheatsheet.
Задачи: `cartStore` (M), `profileComputed` (M), 🐞 `destructureBug` (M), `autosaveDraft` (M), 🔧 `saveFlow` (S), квиз `mobxQuiz`, песочница `shopDemo`. Все в `env: 'react'` (стор без React тоже там).
Мутации: 46 мутантов решений; после первого прогона выжили 11 → 5 эквивалентных/пустых убраны из списка, остальные закрыты тестами (граница `MINUS500` ровно 3000, округление `SAVE10`, граница имени/телефона, `isDirty` по каждому полю, очистка `fieldErrors` в начале `save`) → все убиты.
Проверено запуском (mobx 7.1.7, Node 24 и happy-dom): аннотации `makeAutoObservable` (поле, геттер, метод, генератор, `Map`/`Set`); число вычислений геттера (3 / 1 / 2 / `keepAlive` 1); `computed` не будит при том же ответе; пачка действия (3 запуска против 1); динамические зависимости (`flag ? x : y`: 1-1-2-3-3-4); `autorun`/`reaction`/`fireImmediately`/`when`; деструктуризация и потерянный `this` (текст ошибки), `autoBind`; предупреждение `async` без `runInAction`, генератор без предупреждений; `cancel()` у `flow` (`FlowCancellationError`, `finally` выполнен); `delay` — окно от первого изменения, не debounce; отписка отменяет ожидающий эффект; `reaction(() => store.draft)` не срабатывает на вложенное (0 / 1 / 1 / 1 и после замены 1 / 1 / 2 / 1); поле вне класса не наблюдается; `makeAutoObservable` в подклассе — исключение (текст); `enforceActions` три значения, `computedRequiresReaction`; `observer` = `memo` (1 вызов на 2 клика родителя); `useLocalObservable`; счётчики перерисовок `List/Row/Total/Note/Plain`; счётчики живого примера; `observableMap.get(k)` подписывает на ключ.
**Отличия от плана:** добавлены `profileComputed` и `autosaveDraft` (вместо `computedTotal` и `asyncFlow` отдельно: сохранение формы — 🔧 `saveFlow`); `RootStore` в живом примере без ссылки на корень у сторов.
Не сверено: `<Observer>` и `makeObservable` с явным списком (⚒) — по документации, не запускались; поведение `Proxy` и `spy` — описание без запуска; рекомендации «когда брать MobX» — общее мнение, не факт из документации; `destructureBug` без `observer` у обычного родителя проверен тестами задачи (заготовка падает 5 из 6), отдельным опытом — только вариант с `observer`-родителем.
Визуализаций новых нет: `Flow`, `CodeSteps`, песочница со счётчиками. Запрос (не блокирует): `MobxTrackingViz` — в OPUS-TASKS.
**Визуализация (Opus, 2026-11-25):** `MobxTrackingViz` (`src/components/viz/app/MobxTrackingViz.tsx`, стили `mtv-*` в `viz-app.css`) — после `CodeSteps` «Зависимости перестраиваются», с абзацем-подводкой. Настоящий `mobx`: `observable({ flag, x, y, note })`, `autorun(() => flag ? x : y)`, `observer`-компоненты `ShowX`/`ShowNote` и обычный `Plain`; стрелки «читает» — из `getObserverTree(store, поле)` (реакция `observer` называется `observer<Имя>`), пунктир — выпавшая на шаге связь. Тест `MobxTrackingViz.test.ts` (StrictMode): `autorun` 1-1-2-3-3-4, `flag, x` → `flag, y`, `ShowX` 3 рендера после двух `x++`, `ShowNote` 1, `Plain` застыл на `x = 1`. Проверено мышью в браузере. Тонкости: в StrictMode `observer` теряет реакцию при повторном монтировании и перерисовывается ещё раз — монтирование засчитано одним рендером, кнопки активны после этого; кнопки не класть в `<label>` — happy-dom при клике по кнопке внутри `label` «нажимает» и первую (браузер по спецификации — нет).

Исходный план:

Разобрать: `makeAutoObservable` и `makeObservable` с аннотациями; observable, computed, action, `flow` /
`runInAction`; `observer` из `mobx-react-lite`; `reaction`, `autorun`, `when`; сторы-классы и RootStore, передача
через контекст; `configure({ enforceActions })`; как MobX отслеживает зависимости (на числах); частые ошибки
(деструктуризация вне observer, асинхронность без action).
Задачи: `cartStore` (M), `computedTotal` (M), `destructureBug` (🐞), `asyncFlow` (S, 🔧).
Собеседование: «MobX против Redux», «как MobX понимает, что перерисовать».

## 13-effector-practice — Effector: поиск с фильтрами (S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 500 слов прозы (с кодом больше), 90 мин. Версии: `effector` 23.5.1, `effector-react` 23.3.0. Структура: ТЗ SHOP-712 (экран, таблица «чьи данные», дерево `features/search`, Flow «печатаем nova»); «Как устроен Effector» (три юнита, `.on` и `sample`, `CodeSteps` «когда sample читает хранилище» + квиз); слой 1 — `createEvent`/`createStore`, `.on`, `.reset`, таблица «что вернул обработчик», `combine`/`map`, модуль против фабрики; слой 2 — `createEffect` (`CodeSteps` с порядком событий, таблица свойств), `sample` (таблицы полей и форм), ⚒ `attach`, `restore`, `createApi`, `merge`/`split`; слой 3 — `useUnit` (три формы), запуск `appStarted`, ⚒ `Gate`, `Provider` и scope; слой 4 — ошибки и `.reset(effect)`, гонка (`Sequence`), debounce на числах (таблица по миллисекундам), ⚒ отмена и номер запроса, ⚒ `patronum`; живой пример; тесты ⚒ (`fork`, `allSettled`, `scopeBind`, `serialize`); ошибки; сравнение; 6 вопросов собеседования; Cheatsheet.
Задачи: `searchModel` (M), `searchView` (M), 🐞 `raceBug` (M), 🔧 `debouncedSearch` (S), квиз `effectorQuiz`, песочница `searchDemo`. Все в `env: 'react'` (модель без React там же).
Мутации: 50 мутантов решений; первый прогон оставил 4 выживших — пробелы тестов: `loading` при пустом списке (не было проверки «Ничего не найдено» во время загрузки), гонка по `page` (оба запроса шли 10 мс — добавлен медленный запрос страницы 2), сброс `$error` в `raceBug`, сброс страницы при смене категории в `debouncedSearch` → все убиты.
Проверено запуском (Node 24 и happy-dom): `.on` — тот же результат не обновляет, `undefined` — пропуск и `console.error`, начальное `undefined` — исключение; порядок событий эффекта (`finally` → `done` → `doneData` → `inFlight`/`pending`), `pending` синхронно `true`, параллельные вызовы завершаются в порядке готовности; `sample` (`fn(source, clock)`, `filter` функцией и хранилищем, `clock` массивом и хранилищем, массив `target`, без `target`, чтение хранилища после `.on` того же события); `combine` — одно обновление за волну; `attach` (`mapParams`, форма с функцией), `restore`, `createApi`, `merge`, `split` (`__`); `fork` (`values`, `handlers`), `allSettled` (`status`/`value`, для ошибки `fail`), `pending` в каждой копии свой, событие после `await` теряет копию, `scopeBind` возвращает, `serialize` без `sid` пуст; `forward` и `guard` помечены `@deprecated` в `index.d.ts`; `useUnit` (объект, массив, одно хранилище, перерисовывается только читающий, события снаружи — одна перерисовка), `Provider` + `fork`, `createGate`/`useGate` (`open` со свойствами, `close`, `status`); сценарии песочницы (один запрос на «nov», ответ на «nov» без категории выброшен после смены категории).
**Отличия от плана:** вместо `debouncedSearch` через `patronum` — свой `debounce` на эффекте-таймере (patronum не установлен, остаётся ⚒-упоминанием); добавлена `searchView` (по плану её не было, но раздел про `useUnit` без задачи — неполный); `searchModel` — M-задача про события и хранилища без эффектов.
Не сверено: рекомендации «когда брать Effector» и «часто встречается в российских компаниях» — общее мнение, не факт из документации; `patronum` (названия функций) — по памяти, не устанавливался; `Gate` с `initial`-свойствами при повторном рендере (при смене свойств `open` не вызывался повторно — оставлено без утверждений); совместное использование `Provider` с SSR-рендером — описано без запуска.
Визуализаций новых нет: `Flow`, `CodeSteps`, `Sequence`, песочница с журналом. Запрос (не блокирует): `EffectorGraphViz` — в OPUS-TASKS.
**Визуализация (Opus, 2026-11-25):** `EffectorGraphViz` (`src/components/viz/app/EffectorGraphViz.tsx`, стили `egv-*` в `viz-app.css`, тест `EffectorGraphViz.test.ts`) — в «Гонке запросов», после абзаца про `pending`, перед задачей `raceBug`, с четырьмя шагами «что попробовать». Настоящий `effector`: `queryChanged`/`pageChanged` → `$query`, `$page` → `combine` `$filters` → `sample` → `searchFx` (фейковый `createApi` песочницы, те же товары) → `searchFx.done` → `sample` с `filter: isLatest` → `$result`. Порядок шагов — из `effector/inspect` (узлы узнаются по `graphite.id`, `sample` — по `name`), шаги проигрываются с паузой 220 мс; решение `filter` — сама функция `filter` графа. Переключатели: «ответы вперемешку» (короткий запрос 2,4 с, длинный 0,6 с) и «`filter: isLatest`» (без него — расхождение «в поле nova, в списке 8 на no»). Числа: «nova» — 6, «no» — 8. Проверено мышью в браузере.
Находка при проверке: **`inspect` сообщает об узле хранилища и тогда, когда значение не изменилось** (`.reset` на `$page`, который и так 1); настоящее изменение отмечает следующее за ним сообщение `store.updates`. В визуализации такой узел бледный и подписан «(то же)», стрелка дальше от него не горит.

Исходный план:

Разобрать: `createEvent`, `createStore` (`.on`, `.reset`), `createEffect` (`.pending`, `.doneData`, `.failData`),
`sample` (clock, source, filter, fn, target), `combine`, `attach` ⚒; `effector-react`: `useUnit`; scope и `fork`
(тесты, SSR) ⚒; модель фичи в файле `model.ts`.
Задачи: `searchModel` (M), `debouncedSearch` (S, 🔧 — через `sample` и эффект-таймер или `patronum` ⚒ упомянуть),
`raceBug` (🐞 — старый ответ перезаписывает новый).
Собеседование: «Effector — в чём идея», «sample — зачем».

## 14-state-architecture — состояние в реальном приложении (S) ✅

**Статус (Sonnet, 2026-11-24):** 🟢 урок ~5 300 слов (с кодом), 80 мин. Библиотеки: `zustand` 5, `@tanstack/react-query` 5.108, `react-router` 8.5 (в живом примере). Структура: ТЗ SHOP-900 (экран, таблица «что чьё»); слой 1 — пять вопросов «куда положить» + `Flow` + таблица по экрану + квиз `classifyApp`; слой 2 — граница сервер/клиент («один владелец», три способа получить копию), 🐞 `duplicateServerStateBug`; слой 3 — адрес как хранилище фильтров, `parseFilters`/`toSearch`/`patchFilters`, квиз `urlOrStoreQuiz`, задача `filtersToUrl`, ⚒ `push`/`replace` и поле поиска; слой 4 — корзина в Zustand (id и количество), `cartView` на числах, `persist`+`partialize`, 🔧 `cartLayers`; слой 5 — локальное и формы, ⚒ сброс по `key`; слой 6 — `Sequence` «★ в карточке» и таблица связей; живой пример (`shopArchitectureDemo` с панелью «что где лежит»); ⚒ слои FSD; ⚒ миграция Redux → Query + Zustand; ошибки; сравнение; 5 вопросов собеседования; Cheatsheet.
Задачи: `filtersToUrl` (M, env js), 🐞 `duplicateServerStateBug` (M), 🔧 `cartLayers` (S), квизы `classifyApp`, `urlOrStoreQuiz`, песочница `shopArchitectureDemo`.
Мутации: 37 мутантов решений; первый прогон оставил 7 выживших: 3 — пробелы тестов (нет проверки «карточка не запрашивается, пока ничего не выбрано»; «Убрать» при количестве больше 1; позиция вне каталога в интерфейсе) → добавлены тесты, убиты; 4 эквивалентных (`staleTime: Infinity` — инвалидация всё равно перезапрашивает; `partialize` — пока в сторе одно поле, JSON отбрасывает функции; `sort` ключей `lines` — целочисленные ключи объекта уже по возрастанию; `rows.length ? total : 0` — то же значение).
Проверено запуском: сценарий живого примера (адрес `/` → `/?category=laptops` → `&page=2` → смена сортировки убирает `page` → `q=pro` появляется через 400 мс, а не сразу; корзина `{"16":2}`, цены из `/products?pageSize=48`; ключ списка в кэше); `navigate` с `replace` заменяет запись, «назад» идёт на предыдущую; формат `persist` `{"state":{"lines":{"1":2}},"version":0}`; префиксная инвалидация `['products']` обновляет и список, и карточку; поведение `URLSearchParams` (`+` как пробел, первый из повторённых параметров, порядок).
Не сверено: слои FSD (`app → pages → widgets → features → entities → shared`) — по памяти, сайт проекта открыть не удалось (в тексте оговорено «сверяйся с актуальной документацией»); общие рассуждения о миграции с Redux — опыт, не документация.
Визуализаций новых нет: `Flow`, `Sequence`, песочница с панелью. Запрос (не блокирует): `StateMapViz` — в OPUS-TASKS.
**Визуализация (Opus, 2026-11-25):** `StateMapViz` (`src/components/viz/app/StateMapViz.tsx`, стили `smap-*`, тест `StateMapViz.test.ts` на фейковых таймерах) — после таблицы связей слоя 6, с «Что попробовать». Настоящие TanStack Query 5 + Zustand 5 (`createStore`) + история в памяти (`push`/`replace`/«назад») + `createApi` с задержкой 300 мс; `parseFilters`/`toSearch`/`patchFilters` — по правилам `filtersToUrl`. Девять зон пяти владельцев (фильтры — адрес; поле поиска и меню — `useState`; список, карточка, цены корзины `["products","all"]` — кэш; `selectedId` и корзина — Zustand; форма). Журнал — из событий `queryCache` (`added`, `observerAdded` у свежей записи — «без запроса», `invalidate`, `fetch`, `success`), `mutationCache` (`pending`), `store.subscribe(state, prev)` и истории; строка «Не изменилось». Проверено тестом и мышью в браузере: ★ у Nova S1 светит только список и цены корзины (8 записей, адрес/Zustand/useState/форма не тронуты); категория → `push` → новый ключ → запрос, «назад» — из кэша без запроса (`staleTime` 30 с); поиск — 400 мс и `replace`; «+» ×2 → 65 978 ₽, цена на сервере 1 000 ₽ → итог 2 000 ₽ при `lines: {"1":2}`; режим «копия в сторе» — «Расхождение: в сторе ☆ 32 989 ₽, на сервере ★ 1 000 ₽». Отличие от запроса: цена меняется кнопкой «Сервер: цена Nova S1 → 1 000 ₽» (PATCH + инвалидация, как при возврате на вкладку), «печатать в форме» добавлено пятой зоной.

Исходный план:

Итог модуля: одно приложение (каталог + корзина + профиль), где каждое состояние лежит в своём месте: серверное —
TanStack Query, клиентское общее — Zustand, URL — фильтры, форма — RHF (отсылка 11), локальное — `useState`.
Разобрать: таблица «данные → где → почему», границы между слоями (не копировать серверные данные в стор), FSD-
структура ⚒, миграция с Redux на Query + Zustand по шагам ⚒, как объяснить архитектуру на собеседовании.
Задачи: `classifyApp` (quiz, M), `duplicateServerStateBug` (🐞 — данные с сервера скопированы в Zustand и
расходятся), `filtersToUrl` (M).
Собеседование: «как устроено состояние в вашем проекте», «как выбирали библиотеки».

**Проверка практикумов Opus (2026-11-25):** уроки 06–14 — тесты решений и заготовок проходят (`content/react.test.ts`,
`practice-libs.test.ts`). Сверено запуском: `history: 'deep'` в xstate 5 восстанавливает всю цепочку (`{a:{x:'q'}}`),
`shallow` — только прямого потомка (вложенное состояние с начала) — как в тексте 10/10; `makeObservable` с явным
списком (mobx 7): поле вне списка не отслеживается — как в 10/12; совет «стор в фабрике + контекст для SSR» (10/07)
и слои FSD (10/14) совпадают с документацией. Открыто: `use(promise)` в happy-dom (10/09) — отдельный запрос в OPUS-TASKS.

**Проверка модуля Opus (2026-12-01, «Проверка модулей Sonnet»):** тесты модуля 296 проходят, 10 уже в
`WALKTHROUGH_REQUIRED`. Выборочно задачи 🔧 `optimisticFavorite` (08) и 🐞 `valueMemoBug` (11): тесты ловят пропуск отката
(кейс «упал и перезапрос»), пропуск `cancelQueries`, инвалидацию только в `onSuccess`, `value` без `useMemo` и устаревшее
замыкание; сигнатура `onError(error, variables, context)` совпадает с установленным TanStack Query 5.108. Практикум 11
прочитан целиком глазами новичка. Исправлено: «StrictMode вызывает редьюсер дважды и сравнивает результаты» — React не
сравнивает, а выбрасывает один результат (в 11 — дважды, и та же фраза в 06/01); в 11 переписана преувеличенная «типичная
ошибка» про `useCallback(…, [items])`. Песочницы в браузере не открывались (CLAUDE.md). Практикумы Sonnet 07–14 — ✅.
