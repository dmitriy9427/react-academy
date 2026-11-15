# Модуль 05 — Модель рендеринга изнутри (`content/05-rendering/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «05». Самый частый блок вопросов на собеседованиях по React уровня
middle+/senior. Готовые визуализации: `RerenderTree`, `FiberTree`, `Playground` (`env: 'react'`), `Sequence`,
`CodeSteps`. Опираться на исходники React (`ReactFiberWorkLoop`, `ReactChildFiber`) — версия из `package.json`.

Статусы: ⬜ · 🟡 · ✅.

## 01-render-commit — render и commit (M) ✅

Добавить: три шага (триггер → render → commit) на временной шкале; render = вызов функции и построение дерева,
не DOM; что запускает рендер (state, родитель, контекст; props — нет сами по себе) — RerenderTree; почему лишний
рендер — не проблема сам по себе; bailout при том же state (`Object.is`); оптимизация без memo: state вниз,
`children` как props.
Есть: `triggers`, `renderLog`, `moveStateDown`.
Новые: `renderCountPredict` (quiz/predict, M — сколько раз отрендерится каждый компонент), `childrenTrick`
(react, M — тяжёлый ребёнок через `children` не рендерится), `sameStateBailout` (quiz, M).
Собеседование: «что вызывает ререндер», «render и commit — в чём разница», «ререндерится ли ребёнок, если пропсы не
изменились».

**Статус (2026-11-10, Sonnet): 🟢 готов к учёбе.** Переписан `.mdx` (~3 300 слов): три шага + таблица, «рендер» на числах (CodeSteps),
таблица триггеров и «что не триггер», RerenderTree, таблица `memo`/`Object.is` для props, раздел про тот же state (таблица `Object.is`),
«лишний ре-рендер не проблема» (Profiler), два приёма без memo (таблица шагов для `children`), ⚒ про React Compiler и
`useSyncExternalStore`, 5 вопросов собеседования. Задачи: `triggers`, `renderLog`, `moveStateDown` (добавлены walkthrough/mistakes),
новые `renderCountPredict` (квиз), `sameStateBailout` (квиз), `childrenTrick` (🐞 M, react), `whoRenders` (🔧 S, js, id `who-renders`).
Проверки: тесты 05-rendering 95 passed, typecheck чист, мутации `whoRenders` убито 9/9; поведение (`Shell,Badge`; `setUser` с тем же
объектом / функцией / мутацией; лишний вызов компонента без вызова детей после реальной смены) сверено запуском React 19 в happy-dom.
Не сверено: формулировка «Record why each component rendered» в DevTools и версия React Compiler 1.0 (по памяти).
Запросов на визуализации нет.
 **Проверка волны 2 (Opus, 2026-11-11) ✅:** опция Profiler «Record why each component rendered while profiling» и React Compiler 1.0 (октябрь 2025) верны.

## 02-reconciliation [Opus] — сравнение деревьев (S) ✅

Добавить: почему не точный diff (O(n³)) и две эвристики React (тип и ключ) → O(n); правила сравнения таблицей
(тот же тип / другой тип / список); состояние привязано к позиции в дереве — примеры с условным рендером в одной
позиции и в разных; компонент, объявленный внутри компонента, — сброс state при каждом рендере; сброс через `key`;
алгоритм сравнения списков детей (два прохода) — для любопытных.
Есть: `positionQuiz`, `typeQuiz`, `resetDemo`, `chatReset`.
Новые: `reconcile` (js, S, 🔧 — модель: два дерева элементов → список операций create/update/delete/move),
`nestedComponentBug` (react, M, 🐞 — компонент объявлен внутри другого), `positionPredict` (quiz, S).
Собеседование: «как работает reconciliation», «что такое virtual DOM и зачем», «почему state сбрасывается при смене
типа», «как сбросить state компонента».

**Статус (2026-11-10): ✅.** Написан на Sonnet (сессия по ошибке шла не на Opus), затем проверен Opus. Переписан `.mdx` (~3 300 слов): O(n³) на числах и две эвристики, таблица правил,
state в позиции (`false`/`null` занимают слот; другая глубина = другой узел), вложенный компонент, сброс через `key`
(против `useEffect`), требования к `key`, два прохода `reconcileChildrenArray` с `lastPlacedIndex` на числах (`B C D A` — один
move, `D A B C` — три), «virtual DOM» без мифов, 5 вопросов собеседования. Новая визуализация `ReconcileViz` (10 сценариев, номера
экземпляров #N, state) на модели `src/components/viz/react/reconcile.ts` (тест 6 шт.; проверена мышью, 375 px без переполнения).
Задачи: `reconcile` (🔧 S, js, мутации 13/13), `nestedComponentBug` (🐞 M, react), `positionPredict` (квиз, мультивыбор), прежние
`positionQuiz`, `typeQuiz`, `resetDemo`, `chatReset`. Проверка Opus: алгоритм сверен с `react-dom` 19.3.1
(`reconcileChildrenArray`, `placeChild`, `mapRemainingChildren`); запуском React в happy-dom подтверждены ответы `positionPredict`
A–E, «`false` держит позицию», сброс при другой глубине, число вставок DOM (`B C D A` — 1, `D A B C` — 3, вставка в начало с
key — 1). Исправлено: `ref` с React 19 — обычный prop (было «как и `ref`, не попадает в props»); сброс через `useEffect` не
обязательно «успевает отрисоваться» (после клика эффект идёт до отрисовки) — переписано точно; невалидный JSX `step=1` в
таблице; разбор ошибок в `nestedComponentBug` (`useCallback` с `[name]`, вызов как функции); расшифровано `lp`.

## 03-batching-strict — батчинг, flushSync, StrictMode (M→S) ✅

Добавить: автоматический батчинг с 18 (в таймерах, промисах) — таблица «до 18 / после»; когда state применяется;
`flushSync` и его цена; StrictMode: двойной рендер, двойные эффекты (mount → unmount → mount) — зачем, что ловит
(нечистый рендер, эффекты без cleanup); в продакшене этого нет.
Есть: `batchingQuiz`, `strictQuiz`, `strictDemo`, `flushSync`.
Новые: `batchPredict` (quiz, M — сколько рендеров в обработчике с await), `impureRenderBug` (react, M, 🐞 — мутация
внешней переменной в рендере видна в StrictMode), `scrollAfterAdd` (react, S — прокрутка к добавленному элементу).
Собеседование: «что такое батчинг», «зачем StrictMode вызывает эффекты дважды», «когда нужен `flushSync`».

**Статус (2026-11-10, Sonnet): 🟢 готов к учёбе.** Переписан `.mdx` (~3 300 слов): снимок state и очередь (CodeSteps, таблица
значение/функция-обновление), автоматический батчинг (Sequence, таблица «17 / 18+», граница `await` CodeSteps), `flushSync` и
его цена, StrictMode (таблица «что вызывается дважды», CodeSteps порядка вывода, два типичных бага), 2 раздела ⚒ (старый корень и
`unstable_batchedUpdates`; запросы/аналитика/виджеты при двойном запуске), 5 вопросов собеседования. Задачи: `batchingQuiz`
(переписан: `count + 1` ×3), `batchPredict` (квиз), `strictOrder` (квиз), `flushSync` (+walkthrough), `scrollAfterAdd` (S, react,
эффект вместо flushSync), `impureRenderBug` (🐞 M, react, тесты в StrictMode), `miniBatch` (🔧 S, js: очередь, `Object.is`,
`flushSync`), прежние `strictQuiz`, `strictDemo`. Проверки: тесты 05-rendering 122 passed, typecheck чист, мутации `miniBatch` 8/8
(после добавления теста на повторное применение очереди; первый прогон оставил 1 выжившего).
Сверено запуском React 19.3.1 (happy-dom): батчинг в клике до/после `await`, в таймере и `then`; `flushSync` (DOM новый сразу);
StrictMode — двойной рендер/инициализатор/редьюсер, `mount→cleanup→mount`, ref-колбэк `set,null,set`, два слушателя без очистки,
`id` 1,2 → на экране 2; `flushSync` в эффекте — предупреждение; `ReactDOM.render` отсутствует, `unstable_batchedUpdates` есть.
По react.dev (upgrade guide 18, StrictMode): батчинг до 18 только в обработчиках React. Не сверено: «вторая строка бледнее в DevTools»
(по документации), повторное использование `useMemo` при втором рендере в 19 — запуском НЕ подтвердилось (функция вызвана 2 раза),
в уроке не утверждается. Запросов на визуализации нет.
 **Проверка волны 2 (Opus, 2026-11-11) ✅:** в StrictMode React 19 логи второго рендера DevTools показывает приглушёнными (по умолчанию) — верно.

## 04-fiber [Opus] — Fiber, work loop, планировщик (S+) ⬜

Добавить: почему понадобился Fiber (стек-реконсилер не прерывается) — пример с замёрзшим вводом; узел Fiber:
поля `type`, `child`/`sibling`/`return`, `alternate`, `flags`, `lanes`, `memoizedState` — FiberTree; обход
`beginWork`/`completeWork` по шагам на дереве из 5 узлов (таблица порядка); current и workInProgress (двойная
буферизация); фазы commit (before mutation → mutation → layout → passive); Scheduler, кванты по 5 мс через
`MessageChannel`, lanes и приоритеты таблицей.
Есть: `whyFiber`, `doubleBuffer`, `lanesQuiz` (только квизы).
Новые: `fiberWalk` (js, S, 🔧 — обход дерева Fiber без рекурсии по `child/sibling/return`, порядок begin/complete),
`workLoop` (js, S+, 🔧 — прерываемый цикл с `shouldYield` и продолжением), `commitOrderPredict` (quiz, S — порядок
layout- и passive-эффектов родителя и детей).
Собеседование: «что такое Fiber», «почему React может прерывать рендер», «в каком порядке вызываются эффекты
родителя и ребёнка».

## 05-mini-react [Opus] — свой mini-React (S+) ⬜

Добавить: пошаговый план всего проекта перед задачами (схема модулей); каждый шаг — что пишем, почему так, как в
настоящем React; ограничения мини-версии таблицей. Связь с 07/02 (хуки).
Есть: `createElementEx`, `renderEx`, `patchEx`.
Новые: `keyedChildren` (react, S+, 🔧 — обновление списка с ключами), `functionComponents` (react, S+ — функциональные
компоненты в mini-React).
Собеседование: «как бы ты написал свой React» — структурный ответ на 2 минуты.

## 06-events [Opus] — система событий React (S) ⬜ новый урок

Делегирование на корень (с 17 — на root-контейнер, раньше на `document`) — схема; синтетическое событие и зачем;
фазы capture/bubble, `onClickCapture`; всплытие через портал по React-дереву (отсылка к 09/04); `stopPropagation` и
нативные слушатели — конфликт; приоритеты событий (дискретные / непрерывные) и связь с lanes; пассивные слушатели
(`onWheel`, `onTouchStart`).
Задачи: `delegate` (js, M, 🔧 — мини-делегирование: один слушатель на корне, обработчики по дереву, capture/bubble),
`stopBug` (react, M, 🐞 — `stopPropagation` в React не останавливает нативный слушатель на `document`),
`eventOrderPredict` (quiz, S), `portalBubble` (react, S).
Собеседование: «как работают события в React», «что такое синтетическое событие», «почему клик в портале всплывает
к родителю в React».

## Запросы визуализаций

- 02: сравнение двух деревьев с подсветкой create/update/delete и сохранённого state.
- 04: обход Fiber по шагам (begin/complete, курсор, `alternate`) — расширить `FiberTree`, если не умеет.
- 06: схема делегирования (дерево DOM, корень, путь capture/bubble).
