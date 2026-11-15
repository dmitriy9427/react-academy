# Модуль 06 — Встроенные хуки (`content/06-hooks/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «06»: для каждого хука — API → ментальная модель → краевые случаи → под
капотом → задачи. Готовые визуализации: `Sequence`, `HookList`, `RerenderTree`, `Playground` (`env: 'react'`).

Статусы: ⬜ · 🟡 · ✅.

## 01-state-reducer — useState и useReducer (J→M) ✅

Добавить: ленивая инициализация (функция против значения — пример с дорогим `JSON.parse`); `Object.is` и
bailout; функциональные обновления в очереди — таблица; state-объект против нескольких state; `useReducer`: когда
лучше (связанные поля, сложные переходы), редьюсер как чистая функция, стабильность `dispatch`; `useReducer` +
контекст (отсылка к 05).
Есть: `lazyInit`, `whenReducer`, `cartReducer`, `reducerComponent`.
Новые: `reducerMutationBug` (js, M, 🐞 — редьюсер мутирует state), `undoReducer` (js, S, 🔧 — undo/redo поверх
любого редьюсера), `initPredict` (quiz, J).
Собеседование: «`useState` против `useReducer`», «зачем ленивая инициализация», «почему `dispatch` стабилен».
**Статус 🟢 (Sonnet, 2026-11-10).** Урок переписан: ленивая инициализация (CodeSteps), функция в state, `Object.is` и
bailout (таблица, нюанс «лишний вызов тела, но не детей»), один объект или несколько, `useReducer` (`init`, стабильный
`dispatch`, чистота, таблица мутаций в StrictMode), `useState` против `useReducer`, undo/redo (таблица), 1 ⚒ (редьюсер +
контекст), 5 вопросов собеседования. Задачи: `lazyInit`, `initPredict`, `bailoutQuiz`, `whenReducer` (квизы),
`cartReducer`, `reducerComponent` (+walkthrough), `reducerMutationBug` (🐞 M), `undoReducer` (🔧 S). Тесты, typecheck зелёные,
мутации 25/25. Поведение сверено запуском React 19.3.1 (число вызовов инициализатора, bailout, `dispatch`,
StrictMode+мутации, функция в state, `init`). Не сверено: ничего. Запросов визуализаций нет.
 **Проверка волны 2 (Opus, 2026-11-11) ✅:** сверять нечего.

## 02-effects [Opus] — useEffect (M→S) ✅

Добавить: введение с проблемой (подписка без отписки, гонка ответов); когда запускается эффект: после commit и
отрисовки — временная шкала; порядок cleanup/setup при смене зависимостей и у родителя с детьми; сравнение
зависимостей `Object.is` — объекты и функции в зависимостях; StrictMode (отсылка 05/03); «тебе может быть не нужен
эффект» — таблица из 6 случаев с правильной заменой; загрузка данных и гонки (`ignore`, `AbortController`);
бесконечный цикл эффекта — почему; `useLayoutEffect`/`useInsertionEffect` — в 03.
Есть: `depsQuiz`, `notNeeded`, `lifecycle`, `race`, `listenerLeak`, `derivedEffect`.
Новые: `infiniteLoopBug` (react, M, 🐞 — объект в зависимостях), `effectOrderPredict` (quiz, S — порядок
setup/cleanup родителя и детей), `syncExternal` (react, M — синхронизация с «виджетом» через ref и эффект).
Собеседование: «когда запускается `useEffect`», «зачем cleanup», «как избежать гонки при загрузке данных», «когда
эффект не нужен», «`useEffect` против `useLayoutEffect`».
**Статус ✅ (Opus, 2026-11-10).** Урок переписан (~3 900 слов): модель синхронизации (пары setup/cleanup — таблица, почему
cleanup видит старые значения), когда запускается эффект — новая визуализация `EffectTimelineViz`
(`src/components/viz/react/`, модель `effects.ts` + тест: 5 сценариев, переключатель `useLayoutEffect`), три правила порядка
(setup снизу вверх; обновление — все cleanup, потом все setup; размонтирование и StrictMode — сверху вниз), исключение для
кликов, зависимости и `Object.is` (таблица), бесконечный цикл (CodeSteps), «зависимости — факт», cleanup и StrictMode, гонка на
числах (таблица времени), сторонний виджет, 6 случаев «эффект не нужен» (таблица), три эффект-хука (таблица), 1 ⚒ (SSR, свои
хуки), 6 вопросов собеседования. Задачи: `depsQuiz`, `effectOrderPredict`, `notNeeded` (квизы), `lifecycle` (песочница,
добавлена кнопка «Перерисовать»), `race` (+walkthrough, +тест с клиентом без отмены — иначе выживала мутация «без `ignore`»),
`listenerLeak`, `derivedEffect` (+walkthrough), `infiniteLoopBug` (🐞 M), `syncExternal` (🔧 S, StrictMode в тестах). Исправлено:
старый текст утверждал, что превью работает в StrictMode, — нет (`src/preview/runtime.tsx`). Сверено запуском React 19.3.1:
порядок эффектов родителя и детей (mount/update/удаление ребёнка/unmount, с layout и без, StrictMode), «Maximum update depth
exceeded» при объекте в зависимостях — только предупреждение, цикл продолжается. По react.dev (useEffect.md, Caveats;
you-might-not-need-an-effect.md): эффект до отрисовки при клике, эффекты только на клиенте, StrictMode. Ручные мутации
(9 штук) — выживших нет. Визуализация пройдена мышью, на 375 px без переполнения. Не сверено: `useEffectEvent` «с React 19.2»
(в 19.3.1 экспорт есть, версию появления не проверял); `useInsertionEffect` «до изменений DOM» (по памяти из react.dev).

## 03-refs — useRef, DOM, useLayoutEffect, useImperativeHandle (M) ✅

Добавить: ref — изменяемая коробка вне рендера, почему чтение в рендере — ошибка; DOM-рефы, когда `ref.current`
заполнен (commit); callback refs и cleanup рефа в React 19; `ref` как prop (19) и `forwardRef` раньше;
`useImperativeHandle`; `useLayoutEffect` для измерений без мигания — временная шкала против `useEffect`;
хранение предыдущего значения и таймеров.
Есть: `refVsState`, `readRefInRender`, `stopwatch`, `focusInput`.
Новые: `tooltipPosition` (react, S, 🔧 — измерить и разместить без мигания), `imperativeVideo` (react, M —
`useImperativeHandle` с `play/pause`), `measureListRef` (react, M — callback ref для списка).
Собеседование: «`useRef` против `useState`», «когда `useLayoutEffect`», «как передать ref в свой компонент».
**Статус 🟢 (Sonnet, 2026-11-10).** Урок переписан: ref против state, чтение в рендере (и исключение), когда DOM-ref заполнен
(CodeSteps по порядку render/layout/effect), `ref` как prop и `forwardRef`, `useImperativeHandle`, callback ref с cleanup
(список), `useLayoutEffect` против `useEffect` (Flow + таблица), 2 ⚒-callout (ResizeObserver в callback ref; `flushSync`,
`usePrevious`, сервер), 5 вопросов собеседования. Задачи: `refVsState`, `readRefInRender`, `refTimeline`, `callbackRefQuiz`
(квизы), `stopwatch`, `focusInput` (+walkthrough), `tooltipPosition` (🔧 S), `imperativeVideo`, `measureListRef`. Тесты и
typecheck зелёные. Сверено запуском React 19.3.1: `ref.current` в рендере/layout/effect, callback ref с cleanup и без,
StrictMode, `ref` как prop, `useImperativeHandle`, `null` после скрытия. Не сверено: `forwardRef` «будет объявлен устаревшим»
(по памяти из react.dev); предупреждение и `undefined` в `props.ref` на React 18; `flushSync` и `usePrevious` (react.dev);
мигание `useEffect` против `useLayoutEffect` (в тестовой среде нет отрисовки — тест проверяет результат, а не отсутствие
кадра). Мутации не гонялись (все задачи react). Запросов визуализаций нет.
 **Проверка волны 2 (Opus, 2026-11-11) ✅:** `forwardRef` «объявят устаревшим в будущих версиях» и `undefined` + предупреждение для `props.ref` в React 18 — верно по react.dev.

## 04-memo — memo, useMemo, useCallback (M→S) ✅

Добавить: что именно кэшируют (таблица), сравнение зависимостей; стоимость мемоизации; когда memo бесполезен
(инлайн-объекты, `children`); стабильные ссылки для зависимостей эффектов; React Compiler — что делает
автоматически (отсылка к 13/02); альтернативы мемоизации (state вниз, `children`).
Есть: `memoWhen`, `brokenMemo`.
Новые: `memoChildrenBug` (react, M, 🐞 — `memo` ломается из-за `children`), `useMemoDeps` (quiz, M),
`stableCallback` (react, S, 🔧 — список строк с `memo` и стабильным `onToggle(id)`), `expensiveFilter` (react, M).
Собеседование: «когда нужны `useMemo` и `useCallback`», «почему `memo` не сработал», «что меняет React Compiler».
**Статус 🟢 (Sonnet, 2026-11-10).** Урок переписан: ре-рендер идёт вниз, что проверяет `memo` (RerenderTree), ссылочное равенство
(таблица), `useMemo`/`useCallback` (CodeSteps, deps, функциональное обновление для стабильного колбэка), три поломки `memo`
(объект, функция, `children`) и чего `memo` не останавливает (свой state, контекст), структура вместо мемоизации, стоимость и
когда не нужна, React Compiler, 1 ⚒ (свой компаратор, значение `Provider`), 5 вопросов собеседования. Задачи: `memoWhen`,
`whoRerenders`, `useMemoDeps` (квизы), `brokenMemo` (+walkthrough), `memoChildrenBug` (🐞 M), `expensiveFilter` (M),
`stableCallback` (🔧 S). Тесты, typecheck зелёные. Сверено запуском React 19.3.1: кто перерисовывается при смене state
родителя (примитив, литерал, `children`, `useMemo`-объект), `memo` не защищает от собственного state и контекста, свой
компаратор, `useMemo` в StrictMode (2 вызова), счётчик вызовов по deps, `useMemo(() => <Report/>)` как запасной вариант.
Сверено по react.dev (memo.md, useMemo.md, react-compiler/introduction.md): `Object.is`, `arePropsEqual`, «useMemo — подсказка,
а не гарантия», что мемоизирует компилятор. Не сверено: дата выхода 1.0 компилятора (на npm 1.0.0, дату не указал); «в продакшене
`useMemo` вызывается один раз» (по react.dev про StrictMode). Мутации не гонялись (все задачи react). Запросов визуализаций нет.
 **Проверка волны 2 (Opus, 2026-11-11) ✅:** компилятор 1.0 — октябрь 2025; двойной вызов `useMemo` только в разработке под StrictMode — верно.

## 05-context — useContext (M) ✅

Добавить: проблема prop drilling; как распространяются изменения (все потребители, мимо `memo`) — RerenderTree;
сравнение `value` по ссылке и мемоизация value; разделение контекстов (данные / действия); паттерн провайдер +
хук с проверкой; контекст против стор-менеджера (отсылка к 10/01); `use(Context)` в 19.
Есть: `contextRerender`, `contextVsState`, `themeProvider`.
Новые: `valueObjectBug` (react, M, 🐞 — новый объект value на каждом рендере), `splitActions` (react, S, 🔧),
`missingProvider` (react, J — хук бросает понятную ошибку).
Собеседование: «почему контекст ререндерит всех потребителей», «как оптимизировать контекст», «контекст против
Redux/Zustand».
**Статус 🟢 (Sonnet, 2026-11-10).** Урок переписан: prop drilling и композиция вместо контекста, три шага (`createContext`,
провайдер, `useContext`) и таблица выбора значения (ближайший, вложенные, умолчание, `value={undefined}`), смена `value`
мимо `memo` (RerenderTree + таблица из 4 случаев), `useMemo` для `value`, разделение данных и действий, провайдер + хук с
проверкой `null`, `use(Context)` и `<Ctx value>` из 19, контекст против стора (таблица), 1 ⚒ (`useReducer` + два контекста),
5 вопросов собеседования. Задачи: `providerValueQuiz`, `contextRerender`, `contextVsState` (квизы), `missingProvider` (J),
`themeProvider` (+walkthrough), `valueObjectBug` (🐞 M), `splitActions` (🔧 S). Тесты, typecheck зелёные. Сверено запуском
React 19.3.1: потребитель в `memo` при новом объекте `value` (перерисован) и при `useMemo` (пропущен), не читающий
контекст пропущен, значение по умолчанию, вложенные провайдеры, `value={undefined}` (потребитель получает `undefined`),
`use(Context)` после `if`, разделение (кнопка действий 0 рендеров, данные 1). Не сверено: «Redux-провайдер использует
контекст» (по памяти из react-redux). Мутации не гонялись (все задачи react). Запросов визуализаций нет.
 **Проверка волны 2 (Opus, 2026-11-11) ✅:** `<Provider>` react-redux раздаёт через контекст стор (не state), подписка — через `useSyncExternalStore`; формулировка урока верна.

## 06-concurrent [Opus] — useTransition, useDeferredValue, useSyncExternalStore, useId (S) ⬜

Добавить: срочные и несрочные обновления на примере ввода и тяжёлого списка, что значит «прерываемый рендер»
(отсылка 05/04); `useTransition` и `isPending`; `useDeferredValue` против debounce таблицей; tearing и зачем
`useSyncExternalStore` (getSnapshot, кэширование снимка — бесконечный цикл, если новый объект); `useId` и SSR.
Есть: `transitionDemo`, `transitionQuiz`, `onlineStatus`.
Новые: `deferredSearch` (react, M), `snapshotBug` (react, S, 🐞 — `getSnapshot` возвращает новый объект),
`windowSizeStore` (react, S, 🔧), `useIdQuiz` (quiz, M).
Собеседование: «что такое concurrent rendering», «`useTransition` против `useDeferredValue` против debounce», «что
такое tearing».

## 07-react19 — use, Actions, useOptimistic, useActionState, useFormStatus, useEffectEvent (S) ⬜

Добавить: `use` с промисом и Suspense (кэш промиса вне рендера), `use` с контекстом в условии; Actions:
`<form action>`, `useActionState`, `useFormStatus` (почему только в дочернем компоненте); `useOptimistic` и откат;
`useEffectEvent`; что изменилось в 19 ещё (ref как prop, `<Context>` как провайдер, метаданные документа).
Есть: `useQuiz`, `subscribeForm`, `optimistic`, `effectEvent`.
Новые: `usePromiseBug` (react, S, 🐞 — промис создаётся в рендере), `formStatusButton` (react, M),
`whatsNew19` (quiz, M).
Собеседование: «что нового в React 19», «что такое Actions», «как работает `useOptimistic`».

## Запросы визуализаций

- ~~02: временная шкала «рендер → commit → отрисовка → эффект» с порядком cleanup/setup родителя и детей.~~ ✅ `EffectTimelineViz`.
- 06: два обновления в разных приоритетах (ввод срочный, список — с прерыванием).
