# Модуль 09 — Паттерны компонентов (`content/09-patterns/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «09». У модуля уже есть `walkthrough` (обязательны для 09–16), нет
введений и раздела «На собеседовании». Готовые визуализации: `CompoundTree`, `ControlModes`, `SlotMerge`,
`PortalBubbling`, `LoadWaterfall`, `CodeSteps`.

Статусы: ⬜ · 🟡 · ✅.

## 01-composition-controlled — композиция и контролируемые компоненты (M) ⬜

Добавить: компонент как API — что делает API хорошим; слоты (`children`, именованные пропсы-элементы); композиция
против наследования; controlled / uncontrolled / гибрид (как в Radix: `value` + `defaultValue` + `onChange`) —
ControlModes; переход между режимами и предупреждение React; производный state и сброс через `key`.
Есть: `slots`, `switchQuiz`, `controllable`, `resetWithKey`.
Новые: `useControllable` (react, S, 🔧 — хук гибридного режима), `controlledSwitchBug` (react, M, 🐞 — `value`
становится `undefined`), `slotsLayout` (react, J).
Собеседование: «controlled против uncontrolled компонента», «как сделать компонент, работающий в обоих режимах».

## 02-compound-headless — compound и headless (S) ⬜

Добавить: проблема «апокалипсиса пропсов»; compound через контекст (CompoundTree), порядок и регистрация детей;
headless-хуки и компоненты (Downshift, TanStack Table, Radix) — разделение логики и разметки; prop getters
(`getToggleProps`) и слияние обработчиков; state reducer pattern — инверсия управления.
Есть: `tabs`, `disclosure`, `headlessQuiz`.
Новые: `propGetters` (react, S, 🔧 — `getButtonProps` со слиянием `onClick` пользователя), `stateReducer` (react, S —
переопределить переход «не закрывать при выборе»), `compoundOutsideBug` (react, M, 🐞 — ребёнок вне провайдера).
Собеседование: «что такое compound components», «headless-компоненты — зачем», «как дать пользователю
переопределить поведение компонента».

## 03-polymorphic — полиморфные компоненты, render props, HOC (S) ⬜

Добавить: `as` против `asChild` (Slot) — SlotMerge; слияние пропсов, классов, рефов; типизация (отсылка 02/06);
render props и почему их вытеснили хуки; HOC: что делает, проблемы (обёртки, коллизии пропсов, рефы), где ещё
уместен; таблица «паттерн → когда сегодня».
Есть: `slot`, `hocQuiz`, `reuseQuiz`.
Новые: `withLogger` (react, M — HOC с проброской рефа и `displayName`), `renderPropList` (react, J), `slotRefBug`
(react, S, 🐞 — `asChild` теряет ref ребёнка).
Собеседование: «HOC против render props против хуков», «что такое `asChild`».

## 04-errors-suspense — порталы, Error Boundaries, Suspense (S) ⬜

Добавить: порталы — DOM в одном месте, события по React-дереву (PortalBubbling); Error Boundaries: что ловят и что
нет (обработчики, async, SSR) таблицей, стратегия границ (приложение / маршрут / виджет), повтор и сброс;
Suspense: выброс промиса (упрощённо), границы загрузки, водопад против параллельной загрузки (LoadWaterfall),
`startTransition` и сохранение старого UI.
Есть: `clickOutside`, `boundary`, `suspenseCache`, `boundaryQuiz`.
Новые: `asyncErrorBug` (react, M, 🐞 — ошибка в `onClick` не ловится границей; передать через state),
`resetBoundary` (react, S — сброс по `resetKeys`), `waterfallFix` (react, S, 🔧 — параллельная загрузка вместо
вложенных Suspense).
Собеседование: «что ловит Error Boundary», «как работает Suspense», «что такое водопад запросов и как его
убрать».
