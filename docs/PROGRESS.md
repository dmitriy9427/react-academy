# Состояние проекта и правила работы

Файл для продолжения работы с любого места (в том числе после сжатия контекста). Программа курса — в
[CURRICULUM.md](CURRICULUM.md).

## Что сделано

| Этап | Модули | Коммит |
|---|---|---|
| 1 | движок песочницы, 12 визуализаций, 00 «Как работает веб» (5 уроков), 01 «JavaScript глубоко» (15) | `336f5f1` |
| 2 | TS/React/types в песочнице (`3d4e8a9`); 02 TS (5), 03 CSS (4), 04 React (5), 05 рендеринг (5) (`2f2a5ef`); 06 хуки (7), 07 устройство хуков (3), 08 свои хуки (3) | `116776a` |
| 3 | харнесс ≈ Vitest (beforeAll/afterAll, each, todo, assertions, stubGlobal, *AllMocks, jest-dom-матчеры, inline-снапшоты); 19 визуализаций тестирования; 17 теория (5), 18 Vitest (4), 19 моки (7), 20 RTL (3), 21 E2E (4) | `b04b2da` |

Итого 84 урока, 950 автотестов, ~850 автотестов (`npm test`).

## Порядок этапов (из CURRICULUM.md)

1. ✅ Движок + 00–01
2. ✅ 02–08
3. ✅ 17–21 — теория тестирования, Vitest, моки, React Testing Library, E2E/Playwright
4. **Следующий:** 09–16 — паттерны, состояние (mini-Redux/Zustand/TanStack Query), формы, роутинг, perf, SSR/RSC, a11y, дизайн-система
5. 22–28 — сборщики, пакеты, качество кода, Git, Docker, CI/CD, наблюдаемость + формат «лаба» (🧪) для того, что не запускается в браузере
6. 33–36 — анимации, GSAP, Motion, Canvas/SVG
7. 37–41 — математика, теория графики, WebGL, Three.js, R3F
8. 42 — шейдерная песочница (своя, WebGL2 + GLSL) и курс шейдеров
9. 43 — геймдев
10. 29–32, 44–53 — бэкенд, CS, архитектура, карьера

Пожелания пользователя: максимально глубоко, до уровня senior/«под капотом»; **в каждом уроке визуализации** (схемы,
живые демо, пошаговые анимации) — это явное требование; практика с автопроверкой.

## Как устроен контент

- Урок: `content/<NN-slug>/<NN-lesson>.mdx` + задачи в `<NN-lesson>.ex.ts`. Папка модуля = `slug` из `src/data/curriculum.ts`.
- Frontmatter: `title`, `summary` **в двойных кавычках** (двоеточие ломает YAML), `level` (J/M/S/S+), `minutes`.
- В уроке: `import * as ex from './NN-lesson.ex'` и `<Exercise data={ex.name}>…</Exercise>`, `<Predict>`, `<Quiz data=…/>`,
  `<Playground data=…/>`, `<EventLoopViz data=…/>`. Тест требует, чтобы каждая задача из `.ex.ts` встречалась как `ex.имя}`.
- Структура урока: зачем → теория с визуализацией → задачи → `<Callout type="deep|tip|mistake|interview|warn|note">` →
  `<Cheatsheet>` в конце.
- Визуализации (`src/components/viz/`, регистрируются в `src/components/mdx-components.tsx`, стили в `src/styles/viz.css`):
  Flow (тоны net/cpu/gpu/js/muted/fail), Sequence (from=to — петля), MemoryGraph (steps, `gc`), ScopeChain, PrototypeChain,
  EventLoopViz, RenderPipeline, CacheTimeline, DebounceViz, PromiseStates, ThrashingViz, UrlAnatomy, TypeSets, Specificity,
  LayoutPlayground (flex/grid), StackingViz, JsxCompiler, RerenderTree, FiberTree, HookList. Новые — по тому же образцу.
- Визуализации тестирования — `src/components/viz/testing/`, стили `src/styles/viz-testing.css`. **CodeSteps** — универсальная
  пошаговая схема «код слева, накопленный вывод справа» (`steps: [{ lines, out, phase, note, tone }]`), подходит для любой
  темы. Остальные: TestShapes, TestDoubles, RefactorSafety, PortsAdapters, TddCycle, CoverageViz, EnvMatrix, HoistViz,
  MockAnatomy, FakeClockViz, MswFlow, MockDebugger, QueryPriority, QueryMatrix, EventSequence (живые fireEvent/userEvent),
  AutoWaitViz, PixelDiff (canvas), ShrinkViz. StepNav — общие кнопки «назад/дальше».
- **Задачи «напиши тест»** (мутационная проверка): `mutationTests({ fn, setup, correct, mutants, react? })` из
  `content/mutants.ts`. Ученик пишет функцию-тест `testX(impl)`, проверка гоняет её на правильных реализациях (должна
  пройти; давай 2 реализации с разными внутренностями — так ловятся тесты деталей реализации) и на мутантах (должна упасть).
  Имена вариантов — без апострофов. Общие окружения-строки: `content/19-mocks/msw-lite.ts` (мини-MSW),
  `content/21-e2e/fc-lite.ts` (мини-fast-check).
- **🧪 Лаба** `lab({ goal, requires, steps, cleanup })` — практика в своём терминале (CLI, Docker, Git, CI). Шаг: `file`,
  `commands`, `expected`, `check` (`output` — регулярки `rules`/`reject` по вставленному выводу, `sample` проверяется
  автотестом; `question` — один правильный ответ), `hints`. Компонент `src/components/Lab.tsx`, проверка
  `src/engine/lab.ts`; пройденные шаги — в черновиках прогресса. Образец — TEMPLATE.md и `serverLab` в 29/05.
- Тест контента проверяет, что каждая папка `content/` совпадает со slug модуля в curriculum (модуль 29 был невидим
  из-за `29-node` vs `29-nodejs`).

## Среды задач (`env`)

- `js` (по умолчанию): Web Worker, harness = свой мини-Vitest: `describe/it/test` (+ `.each`, `.skip`, `.only`, `it.todo`),
  `beforeEach/afterEach/beforeAll/afterAll`, `expect` (+ асимметричные, `closeTo`, `assertions/hasAssertions`,
  `toMatchInlineSnapshot` в формате pretty-format, jest-dom-матчеры `toBeInTheDocument/toHaveTextContent/toHaveFocus/…`),
  `vi.fn/spyOn` (семантика Vitest 3+: reset → исходная реализация; spyOn с `'get'|'set'`), `vi.clear/reset/restoreAllMocks`,
  `vi.stubGlobal` (снимается после запуска), фейковые таймеры (+ Async-версии, `setSystemTime`), `vi.waitFor`.
  `lang: 'ts'` — типы вырезаются sucrase (без import/export).
- `react`: iframe `preview.html` → `src/preview/runtime.tsx`; глобалы теста: `render, screen, fireEvent, waitFor, within,
  act, renderHook, cleanup, userEvent`; доступные модули — `react`, `react-dom(/client)`, `@testing-library/*`.
  Playground c `env: 'react'` — живое превью `export default`.
- `types`: компилятор TS 5.9 (`typescript-api` — npm-алиас, у TS 7 нет JS API) в воркере; тесты — type-challenges стиль,
  хелперы `TYPE_HELPERS` из `content/02-ts/helpers.ts` ставятся **в конец** тестов; без import/export.
- `webgl` (модуль 39): JS ученика сам берёт `canvas.getContext('webgl2')` (OffscreenCanvas в воркере), контекст с
  журналом вызовов и проверкой `getError` после каждого вызова; тесты — `pixel(x, y)` (байты, y снизу), `image()`,
  `frames(n, dt)`, `glCalls`, `drawCalls`, `glErrors`. Тесты Node — в настоящем Chrome (`content/webgl.test.ts`).
  Подробно — [modules/39-webgl.md](modules/39-webgl.md), раздел «Среда».

## Подводные камни (уже наступали)

- Код ученика и тесты выполняются **в одной области видимости**: не называть функции решений `describe/it/test/expect/vi`;
  тесты могут читать переменные решения (например, счётчик рендеров `let renders = 0` в заготовке).
- Заготовка обязана **падать** на тестах, решение — проходить; заготовка не должна виснуть (иначе таймаут): например,
  `then()` бросает «не реализовано».
- Predict: ожидаемый вывод сверяется с реальным (формат как `util.inspect`, одной строкой). Не выводить тексты ошибок движка
  (в Safari другие) — логировать `e.name`; не логировать Proxy.
- В MDX внутри JSX-выражений нельзя TS-синтаксис (`as never`). В `.ex.ts` бэктики и `${}` внутри шаблонных строк экранировать.
- React-тесты и фейковые таймеры: таймеры компонента идут через `vi.useFakeTimers()` харнесса; изменения state — в `act`.
- Vitest: `fsModuleCache: false` (иначе glob не видит новые уроки); `onUnhandledError` игнорирует ошибки со стеком в
  `src/engine/` (отклонения из кода песочницы — баги заготовок и мутантов).
- Фейковые таймеры харнесса действуют только на код песочницы (setTimeout передаётся параметром). React и user-event
  работают на настоящих таймерах — поэтому в песочнице user-event не зависает с `vi.useFakeTimers()` (в настоящем Vitest
  нужен `advanceTimers`, это сказано в уроках).
- Проверка задачи в браузере: вставить решение в редактор можно так —
  `EditorView.findFromDOM(el)` из `/node_modules/.vite/deps/@codemirror_view.js`, решение — `await import('/content/…ex.ts')`.
  После проверки удалить свои отметки из `localStorage['ra:progress:v1']`.
- Длинный инлайн-код в тексте переносится (`overflow-wrap: anywhere`); колонкам сеток в визуализациях нужен `min-width: 0`,
  иначе `<pre>` раздвигает страницу на телефоне.
- Метаданные уроков — виртуальный модуль `virtual:lesson-meta` (плагин в `vite.config.ts`), чтобы уроки грузились чанками.
- Превью: высота iframe — по `body.getBoundingClientRect()`, дублируется таймером (rAF/ResizeObserver не работают в скрытой
  панели браузера — при проверках в браузере это норма).
- Suspense в React-тестах (React 19): `await act(async () => { render(…) })`, ожидание — `await act(() => new Promise(r =>
  setTimeout(r, ms)))`. С `findBy*` повторный рендер после промиса не происходил (проверено в happy-dom); вариант с act работает и в iframe.
- Бесконечный синхронный цикл в React-задаче вешает вкладку (iframe в том же потоке) — известное ограничение.

## Проверка и запуск

- Dev-сервер: конфиг `react-academy` в `/Users/dima/projects/.claude/launch.json`, порт **5195** (`preview_start`).
- Перед коммитом: `npm test`, `npm run typecheck`, `npx vite build`; ключевые сценарии — в браузере.
- Коммиты: по-русски, по модулю/этапу, с `Co-Authored-By`. Git-идентичность задана локально в репозитории.

## Этап 4 (модули 09–16) — план и статус

**Статус:** ✅ 09-patterns (4), ✅ 10-state (5), ✅ 11-forms (3), ✅ 12-routing (2), ✅ 13-performance (4 — подробности в
[modules/13-performance.md](modules/13-performance.md)), ✅ 14-ssr (3 — [modules/14-ssr.md](modules/14-ssr.md)), ✅ 15-a11y (2 — [modules/15-a11y.md](modules/15-a11y.md)), ✅ 16-design-system (2 — [modules/16-design-system.md](modules/16-design-system.md)). Этап 4 завершён. Визуализации этапа — в `src/components/viz/app/`, стили — `src/styles/viz-app.css`
(подключён в `main.tsx`): ControlModes, CompoundTree, SlotMerge, PortalBubbling, LoadWaterfall, StatePlacement, SelectorRerenders, TimeTravel,
QueryCacheViz, StateMachineViz, FormRenders, SchemaPlayground, ActionTimeline. Роутинг: `viz/routing/` (RouteMatcher,
NavTimeline), стили `src/styles/viz-routing.css`. Новый модуль — своя папка `viz/<тема>/` и свой CSS, подключить в
`main.tsx` и `mdx-components.tsx`.

**Уроки (≈25):**
- 09-patterns: 01-composition-controlled (слоты, controlled/uncontrolled, useControllableState), 02-compound-headless
  (compound через контекст, headless-хуки, prop getters, state reducer), 03-polymorphic (as / asChild + Slot, render props,
  HOC), 04-errors-suspense (порталы и всплытие — PortalBubbling, Error Boundaries и повторы, Suspense — LoadWaterfall).
- 10-state: 01-where-state (классификация, Context: разделение, селекторы), 02-redux (🔧 mini-Redux + middleware, RTK,
  нормализация), 03-zustand-atoms (🔧 mini-Zustand на useSyncExternalStore, атомы, сигналы), 04-server-state
  (🔧 mini-TanStack Query: кэш, staleTime/gcTime, дедупликация, инвалидация, оптимистичные апдейты), 05-machines-url
  (конечные автоматы, XState, состояние в URL).
- 11-forms: 01-native-rhf (FormData, constraint validation, 🔧 mini register), 02-schemas (🔧 mini-zod с выводом типов),
  03-actions-a11y (useActionState, многошаговые, фокус на первой ошибке).
- 12-routing: 01-router (🔧 mini-router на History API, вложенные маршруты), 02-data-routers (loaders/actions, TanStack
  Router, code splitting, prefetch).
- 13-performance: 01-measure-memo, 02-compiler-virtual, 03-web-vitals-assets, 04-workers-long-tasks.
- 14-ssr: 01-modes-hydration, 02-rsc-flight (разбор payload по строкам), 03-next-caching-actions (слои кэша, безопасность
  Server Actions).
- 15-a11y: 01-semantics-aria (дерево доступности), 02-focus-live (roving tabindex, focus trap, live regions).
- 16-design-system: 01-tokens-variants (токены, темы, 🔧 cva), 02-storybook-publish (Storybook, changesets, codemods).

**Новые визуализации (в `viz/app/`):** PortalBubbling ✅, LoadWaterfall ✅, далее — StatePlacement (опросник «где хранить
состояние»), QueryCacheViz (fresh → stale → inactive → gc со слайдерами staleTime/gcTime), StateMachineViz
(кликабельный автомат загрузки), FormRenders (живой счётчик рендеров controlled vs uncontrolled), RouteMatcher (URL →
дерево совпавших маршрутов и Outlet), VirtualListViz (живое окно виртуального списка), WebVitalsViz (LCP/CLS/INP на ленте
загрузки, демо сдвига), LongTaskViz (главный поток: один блок против разбиения с yield), RenderModes (CSR/SSR/SSG/streaming
на ленте), FlightPayload (строки RSC payload с пояснениями), NextCacheLayers (слои кэша Next.js), A11yTree (DOM против
дерева доступности), RovingTabindex (живой виджет), TokenPlayground (токены, темы, варианты cva). Плюс CodeSteps, Flow,
Sequence и React-песочницы (`playground` с `env: 'react'`) для живых демо.

## Запрос пользователя (2026-10-31): понятный разбор от джуна до сеньора

J-уровня мало (7 уроков, 14 задач). План:
1. ✅ Поле `walkthrough: { steps: [{ title, text, code? }], mistakes? }` у задач и кнопка «Разбор» в `Exercise`
   (компонент `WalkthroughPanel`, по шагам или целиком; до первой попытки — то же предупреждение, что у решения).
   Тест контента требует разбор у каждой задачи в модулях из `WALKTHROUGH_REQUIRED` (`content/content.test.ts`),
   сейчас 09 и 10. **Все новые модули — сразу с разборами**, добавлять их в регэксп.
   Вставка разборов в готовые .ex.ts: скрипт-вставщик перед `hints:` (JSON id → walkthrough).
2. **Отложено по решению пользователя** (сначала закончить программу): разборы для старых модулей 00–08, 17–21
   (≈160 задач) и больше J-задач в модулях 01, 04, 06: простые шаги с подсказками, «заполни пропуск», плавный вход.
3. **Отложено до конца курса (решение пользователя 2026-11-01):** введение «О чём урок и зачем» по
   [TEMPLATE.md](TEMPLATE.md) для готовых уроков — его нет у 82 из 96 (список: `grep -L "^## Зачем\|^## О чём урок"
   content/*/*.mdx`). Делать по модулю за сессию; заодно углублять теорию до «почему → как устроено». Новые уроки
   (с модуля 15) — сразу с введением.

## Как продолжать (для новой сессии) — 2026-10-31

Пользователь просит экономить токены: **одна сессия — один урок или модуль**; для каждого модуля вести
`docs/modules/<NN-slug>.md` (план задач каждого урока и статус), чтобы новая сессия продолжала с него. Когда урок
готов и записан — сказать пользователю, что пора открыть новую сессию. Без лишнего текста, без субагентов, браузер — только для новых
визуализаций (без скриншотов каждого урока). В начале сессии прочитать этот файл, затем делать следующий модуль,
прогнать проверки, закоммитить, обновить статус здесь.

**Черновики от остановленных агентов (не закоммичены, не проверены мной — проверить и доработать, не писать заново):**
- `content/14-ssr/01-modes-hydration.ex.ts` (только задачи урока 01; MDX и визуализаций нет).
- `src/components/viz/ds/` — TokenPlayground, ExportsResolver, ReleasePlan + `src/styles/viz-ds.css`. Уроков 16 нет.
- Планы уроков 13–16 — выше, в разделе «Уроки (≈25)».

**Порядок:** 13-performance → 14-ssr → 15-a11y → 16-design-system → коммит этапа 4 → этап 5 (модули 22–28).
Для каждого: проверить черновики (`npx vitest run content -t "<slug>"`, typecheck), дописать задачи с `walkthrough`
(обязателен для 09–16, тест в `content/content.test.ts`), уроки MDX, подключить визуализации и CSS, `npm test`,
`npm run typecheck`, `npx vite build`, коммит.
