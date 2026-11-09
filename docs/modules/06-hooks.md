# Модуль 06 — Встроенные хуки (`content/06-hooks/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «06»: для каждого хука — API → ментальная модель → краевые случаи → под
капотом → задачи. Готовые визуализации: `Sequence`, `HookList`, `RerenderTree`, `Playground` (`env: 'react'`).

Статусы: ⬜ · 🟡 · ✅.

## 01-state-reducer — useState и useReducer (J→M) ⬜

Добавить: ленивая инициализация (функция против значения — пример с дорогим `JSON.parse`); `Object.is` и
bailout; функциональные обновления в очереди — таблица; state-объект против нескольких state; `useReducer`: когда
лучше (связанные поля, сложные переходы), редьюсер как чистая функция, стабильность `dispatch`; `useReducer` +
контекст (отсылка к 05).
Есть: `lazyInit`, `whenReducer`, `cartReducer`, `reducerComponent`.
Новые: `reducerMutationBug` (js, M, 🐞 — редьюсер мутирует state), `undoReducer` (js, S, 🔧 — undo/redo поверх
любого редьюсера), `initPredict` (quiz, J).
Собеседование: «`useState` против `useReducer`», «зачем ленивая инициализация», «почему `dispatch` стабилен».

## 02-effects [Opus] — useEffect (M→S) ⬜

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

## 03-refs — useRef, DOM, useLayoutEffect, useImperativeHandle (M) ⬜

Добавить: ref — изменяемая коробка вне рендера, почему чтение в рендере — ошибка; DOM-рефы, когда `ref.current`
заполнен (commit); callback refs и cleanup рефа в React 19; `ref` как prop (19) и `forwardRef` раньше;
`useImperativeHandle`; `useLayoutEffect` для измерений без мигания — временная шкала против `useEffect`;
хранение предыдущего значения и таймеров.
Есть: `refVsState`, `readRefInRender`, `stopwatch`, `focusInput`.
Новые: `tooltipPosition` (react, S, 🔧 — измерить и разместить без мигания), `imperativeVideo` (react, M —
`useImperativeHandle` с `play/pause`), `measureListRef` (react, M — callback ref для списка).
Собеседование: «`useRef` против `useState`», «когда `useLayoutEffect`», «как передать ref в свой компонент».

## 04-memo — memo, useMemo, useCallback (M→S) ⬜

Добавить: что именно кэшируют (таблица), сравнение зависимостей; стоимость мемоизации; когда memo бесполезен
(инлайн-объекты, `children`); стабильные ссылки для зависимостей эффектов; React Compiler — что делает
автоматически (отсылка к 13/02); альтернативы мемоизации (state вниз, `children`).
Есть: `memoWhen`, `brokenMemo`.
Новые: `memoChildrenBug` (react, M, 🐞 — `memo` ломается из-за `children`), `useMemoDeps` (quiz, M),
`stableCallback` (react, S, 🔧 — список строк с `memo` и стабильным `onToggle(id)`), `expensiveFilter` (react, M).
Собеседование: «когда нужны `useMemo` и `useCallback`», «почему `memo` не сработал», «что меняет React Compiler».

## 05-context — useContext (M) ⬜

Добавить: проблема prop drilling; как распространяются изменения (все потребители, мимо `memo`) — RerenderTree;
сравнение `value` по ссылке и мемоизация value; разделение контекстов (данные / действия); паттерн провайдер +
хук с проверкой; контекст против стор-менеджера (отсылка к 10/01); `use(Context)` в 19.
Есть: `contextRerender`, `contextVsState`, `themeProvider`.
Новые: `valueObjectBug` (react, M, 🐞 — новый объект value на каждом рендере), `splitActions` (react, S, 🔧),
`missingProvider` (react, J — хук бросает понятную ошибку).
Собеседование: «почему контекст ререндерит всех потребителей», «как оптимизировать контекст», «контекст против
Redux/Zustand».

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

- 02: временная шкала «рендер → commit → отрисовка → эффект» с порядком cleanup/setup родителя и детей.
- 06: два обновления в разных приоритетах (ввод срочный, список — с прерыванием).
