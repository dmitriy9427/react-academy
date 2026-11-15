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
