# Модуль 19 — Моки (`content/19-mocks/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «19» (в том числе «почему мок не работает — 15 кейсов»). Готовые
визуализации: `MockAnatomy`, `HoistViz`, `FakeClockViz`, `MswFlow`, `MockDebugger`, `Sequence`.

Статусы: ⬜ · 🟡 · ✅.

## 01-vi-fn ⬜
Добавить: устройство `mock.calls`/`results`/`instances` (MockAnatomy), цепочки `Once`, `mockImplementation`.
Новые: `mockResultsQuiz` (quiz, M), `onceChainBug` (js, M, 🐞). Вопросы: «как проверить, что функция вызвана с
аргументами», «`mockReturnValue` против `mockImplementation`».

## 02-spy-on ⬜
Добавить: clear / reset / restore таблицей (что сбрасывается), `restoreMocks` в конфиге, шпион на геттер.
Новые: `restoreBug` (js, M, 🐞 — шпион протекает в следующий тест). Вопросы: «разница clear, reset, restore».

## 03-vi-mock ⬜
Добавить: hoisting по шагам (HoistViz), `vi.hoisted`, частичный мок `importOriginal`, default против named, ESM
live bindings и почему нельзя переопределить импорт. Новые: `partialMock` (quiz, S), `hoistVarBug` (quiz, M, 🐞 —
переменная в фабрике `vi.mock` не определена). Вопросы: «почему `vi.mock` работает до импортов», «как замокать
часть модуля».

## 04-timers ⬜
Добавить: фейковые часы (FakeClockViz), `advanceTimersByTimeAsync`, связка с промисами и user-event
(`advanceTimers`), `setSystemTime`. Новые: `pollingTests` (js, M). Вопросы: «как тестировать debounce», «почему
тест с таймерами и промисами зависает».

## 05-browser-apis ⬜
Добавить: что отсутствует в jsdom/happy-dom таблицей, `vi.stubGlobal`, моки `fetch`, `localStorage`,
`ResizeObserver`, `clipboard`. Новые: `resizeObserverMock` (js, M). Вопросы: «как тестировать код с
`IntersectionObserver`».

## 06-msw ⬜
Добавить: перехват на уровне сети (MswFlow), handlers, `server.use` в тесте, `onUnhandledRequest`, сценарии ошибок и
задержек, общий слой моков для тестов, Storybook и dev. Новые: `mswScenarios` (js, M — набор сценариев для одного
эндпоинта). Вопросы: «MSW против мока `fetch`», «как организовать моки API в проекте».

## 07-strategy ⬜
Добавить: мокать на границах; провайдеры, роутер, сторы, свежий `QueryClient` на тест; полный список «почему мок не
работает» (15 случаев таблицей: причина → признак → исправление) с MockDebugger. Новые: `whyMockFails` (quiz, S —
3–4 случая), `freshClientBug` (react, M, 🐞 — кэш QueryClient между тестами). Вопросы: «что не стоит мокать», «как
тестировать компонент с TanStack Query».
