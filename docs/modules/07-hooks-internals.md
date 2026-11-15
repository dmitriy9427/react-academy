# Модуль 07 — Как устроены хуки (`content/07-hooks-internals/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «07». Опора — `ReactFiberHooks` из исходников React версии
`package.json` (цитировать короткими упрощёнными фрагментами, отмечать упрощения). Готовые визуализации:
`HookList`, `MemoryGraph`, `CodeSteps`.

Статусы: ⬜ · 🟡 · ✅.

## 01-linked-list [Opus] — хуки как связный список на Fiber (S) ✅

**Статус (2026-11-11, Opus):** урок переписан (~3 500 слов текста). Разделы: компонент без памяти (поля объекта хука
React 19, таблица `memoizedState` по видам хуков), курсор mount/update (HookList на `Counter` из 3 хуков в двух
рендерах, упрощённые `mountWorkInProgressHook`/`updateWorkInProgressHook`, current/WIP), правила хуков (HookList сдвига
с настоящим исходом, таблица «что изменилось → что произойдёт»), `use()` в условии, диспетчеры
(`ReactSharedInternals.H`, ContextOnly, две копии React), кольцевая очередь (CodeSteps 1, x+10, x*2 → 22), eager state и
bailout (таблица P/Child), эффекты на Fiber ⚒, «На собеседовании» (5 вопросов). Задачи: `rulesQuiz`, `hookShiftPredict`
(новая, S), `conditionalFix`, `earlyReturn` (новая, 🐞 react, J), `customHookQuiz`, `hookCursor` (новая, 🔧 M),
`updateQueue` (новая, S). Мутации 39/40 (выживший эквивалентен). Отличия от плана: добавлен 🐞 `earlyReturn`;
`hookShiftPredict` — quiz, т. к. настоящий исход — падение рендера.
Сверено запуском React 19.3.1 (happy-dom + act): поля хука и очереди, кольцо `pending` (последнее → первое), итог 22
за один рендер, четыре случая нарушения порядка (тексты ошибок), eager/bailout (1/1, 1/0, 0/0), «Invalid hook call»,
`use` без `mountWorkInProgressHook`, `useMemo` → `[value, deps]`. Не сверено запуском: «Too many re-renders» при
setState в рендере (текст есть в исходнике), правило линтера в шаблонах Vite/Next.

Добавить: компонент без памяти — где тогда state (`memoizedState` у Fiber); объект хука (`memoizedState`, `queue`,
`next`) и курсор — HookList по шагам на компоненте из 3 хуков в двух рендерах; правила хуков как следствие (что
случится при условном хуке — таблица сдвига); диспетчеры mount/update, ошибка «Rendered more hooks»; очередь
обновлений (кольцевой список), eager state и bailout; как хранятся эффекты (флаги, список на Fiber).
Есть: `rulesQuiz`, `conditionalFix`, `customHookQuiz` (только квизы).
Новые: `hookCursor` (js, M, 🔧 — модель списка хуков и курсора, ошибка при другом числе хуков), `updateQueue`
(js, S — очередь обновлений с функциональными и обычными апдейтами), `hookShiftPredict` (quiz, S — что покажет
компонент после условного хука).
Собеседование: «почему нельзя вызывать хуки в условиях», «где React хранит state функционального компонента».

## 02-mini-hooks [Opus] — пишем хуки сами (S+) ⬜

Добавить: пошаговый план перед задачей (рендер-цикл, массив хуков, индекс, планирование повторного рендера);
`useState`, `useReducer` (useState как частный случай), `useEffect` (сравнение зависимостей, очередь эффектов
после рендера, cleanup), `useMemo`, `useRef` — каждый с CodeSteps; что упрощено против настоящего React.
Есть: `miniHooks`.
Новые: `miniEffect` (js, S+, 🔧 — эффекты с зависимостями и cleanup в порядке), `miniMemoRef` (js, S — `useMemo` и
`useRef`), `depsCompare` (js, J — `areHookInputsEqual`).
Собеседование: «как бы ты реализовал `useState`», «как React сравнивает зависимости».

## 03-stale-closures — устаревшие замыкания (S) ✅

Добавить: каждый рендер — свои значения (таблица рендеров и замыканий); интервал со старым `count` по шагам; четыре
лечения с плюсами и минусами (функциональный апдейт, зависимости, ref с последним значением, `useEffectEvent`);
диагностика: признаки и проверка линтером; устаревшие замыкания в обработчиках, `setTimeout`, подписках.
Есть: `staleQuiz`, `intervalFix`, `latestValue`.
Новые: `staleHandlerBug` (react, M, 🐞 — подписка в эффекте с `[]` видит старый проп), `useLatest` (react, M),
`stalePredict` (quiz, S — что выведет `alert` через 3 секунды после кликов).
Собеседование: «что такое stale closure в React», «как от него избавиться», «почему линтер требует зависимость».

**Статус 🟢 (Sonnet, 2026-11-10).** Урок переписан (~3100 слов): рендер как вызов функции и таблица рендеров, интервал
по шагам (MemoryGraph) и `staleQuiz`, где ещё живёт баг (таблица), `setTimeout` в CodeSteps и `stalePredict` (квиз),
«снимок — это фича», четыре лечения с плюсами и минусами и таблица выбора, диагностика, почему линтер требует
зависимости, ⚒-врезка про `useEffectEvent`, 5 вопросов «На собеседовании». Задачи: `intervalFix`, `latestValue` (запись
в ref перенесена в `useLayoutEffect`), новые `staleHandlerBug` (🐞), `useLatest` (🔧 M); у всех walkthrough, mistakes,
hints. Проверено запуском (React 19.3.1): `useEffectEvent` в интервале с `[]` даёт `a`, затем `b`; вызов при рендере
бросает «A function wrapped in useEffectEvent can't be called during rendering». Не сверено с документацией: что
`useEffectEvent` стабилен именно с React 19.2; рекомендация писать `ref.current` не в рендере. Новых визуализаций нет.
 **Проверка волны 2 (Opus, 2026-11-11) ✅:** `useEffectEvent` стабилен с React 19.2 (октябрь 2025); «не читать и не писать `ref.current` в рендере, кроме инициализации» — правило react.dev. Задача `staleHandlerBug` просмотрена: заготовка, тесты и разбор согласованы.

## Запросы визуализаций

- 01: проверить, что `HookList` показывает сдвиг при условном хуке и очередь обновлений; если нет — добавить режим.
