# Состояние проекта и правила работы

Файл для продолжения работы с любого места (в том числе после сжатия контекста). Программа курса — в
[CURRICULUM.md](CURRICULUM.md).

## Что сделано

| Этап | Модули | Коммит |
|---|---|---|
| 1 | движок песочницы, 12 визуализаций, 00 «Как работает веб» (5 уроков), 01 «JavaScript глубоко» (15) | `336f5f1` |
| 2 | TS/React/types в песочнице (`3d4e8a9`); 02 TS (5), 03 CSS (4), 04 React (5), 05 рендеринг (5) (`2f2a5ef`); 06 хуки (7), 07 устройство хуков (3), 08 свои хуки (3) | `116776a` |

Итого 52 урока, ~620 автотестов (`npm test`).

## Порядок этапов (из CURRICULUM.md)

1. ✅ Движок + 00–01
2. ✅ 02–08
3. **Следующий:** 17–21 — теория тестирования, Vitest, моки (полный разбор), React Testing Library, E2E/Playwright
4. 09–16 — паттерны, состояние (mini-Redux/Zustand/TanStack Query), формы, роутинг, perf, SSR/RSC, a11y, дизайн-система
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

## Среды задач (`env`)

- `js` (по умолчанию): Web Worker, harness = свой мини-Vitest (`describe/it/expect/vi.fn/vi.spyOn`, фейковые таймеры,
  `vi.getTimerCount`). `lang: 'ts'` — типы вырезаются sucrase (без import/export).
- `react`: iframe `preview.html` → `src/preview/runtime.tsx`; глобалы теста: `render, screen, fireEvent, waitFor, within,
  act, renderHook, cleanup, userEvent`; доступные модули — `react`, `react-dom(/client)`, `@testing-library/*`.
  Playground c `env: 'react'` — живое превью `export default`.
- `types`: компилятор TS 5.9 (`typescript-api` — npm-алиас, у TS 7 нет JS API) в воркере; тесты — type-challenges стиль,
  хелперы `TYPE_HELPERS` из `content/02-ts/helpers.ts` ставятся **в конец** тестов; без import/export.

## Подводные камни (уже наступали)

- Код ученика и тесты выполняются **в одной области видимости**: не называть функции решений `describe/it/test/expect/vi`;
  тесты могут читать переменные решения (например, счётчик рендеров `let renders = 0` в заготовке).
- Заготовка обязана **падать** на тестах, решение — проходить; заготовка не должна виснуть (иначе таймаут): например,
  `then()` бросает «не реализовано».
- Predict: ожидаемый вывод сверяется с реальным (формат как `util.inspect`, одной строкой). Не выводить тексты ошибок движка
  (в Safari другие) — логировать `e.name`; не логировать Proxy.
- В MDX внутри JSX-выражений нельзя TS-синтаксис (`as never`). В `.ex.ts` бэктики и `${}` внутри шаблонных строк экранировать.
- React-тесты и фейковые таймеры: таймеры компонента идут через `vi.useFakeTimers()` харнесса; изменения state — в `act`.
- Vitest: `fsModuleCache: false` (иначе glob не видит новые уроки); `onUnhandledError` игнорирует отклонения из кода
  песочницы (баги заготовок).
- Метаданные уроков — виртуальный модуль `virtual:lesson-meta` (плагин в `vite.config.ts`), чтобы уроки грузились чанками.
- Превью: высота iframe — по `body.getBoundingClientRect()`, дублируется таймером (rAF/ResizeObserver не работают в скрытой
  панели браузера — при проверках в браузере это норма).
- Бесконечный синхронный цикл в React-задаче вешает вкладку (iframe в том же потоке) — известное ограничение.

## Проверка и запуск

- Dev-сервер: конфиг `react-academy` в `/Users/dima/projects/.claude/launch.json`, порт **5195** (`preview_start`).
- Перед коммитом: `npm test`, `npm run typecheck`, `npx vite build`; ключевые сценарии — в браузере.
- Коммиты: по-русски, по модулю/этапу, с `Co-Authored-By`. Git-идентичность задана локально в репозитории.
