# Очередь задач для Sonnet

Задачи по готовому шаблону: уроки на существующей инфраструктуре. Одна сессия — один урок. Брать **первую
невыполненную** задачу сверху, в конце сессии отметить её `[x]` и записать, что сделано.

## Правила

1. В начале сессии прочитать только: этот файл, [TEMPLATE.md](TEMPLATE.md) и `docs/modules/<модуль>.md` текущего
   модуля (если его нет — создать по образцу [modules/16-design-system.md](modules/16-design-system.md): план разделов
   и таблица задач для **каждого** урока модуля; программа модуля — в [CURRICULUM.md](CURRICULUM.md), читать только
   раздел своего модуля через `grep -n "^## NN\." docs/CURRICULUM.md`).
2. **Можно менять:** `content/<модуль>/`, `docs/`, регистрацию **уже существующих** визуализаций в
   `src/components/mdx-components.tsx` и импорт их CSS в `src/main.tsx`.
3. **Нельзя менять:** `src/engine/`, `src/preview/`, `src/data/types.ts`, харнесс тестов, существующие визуализации,
   `content/content.test.ts`, `vite.config.ts`. Не писать новые визуализации.
4. Нужна новая визуализация, новая среда выполнения (Node, WebGL, терминал) или правка движка → **не делать**:
   записать запрос в раздел «Запросы от Sonnet» в [OPUS-TASKS.md](OPUS-TASKS.md) (урок, что показать, зачем) и
   обойтись тем, что есть: `Flow`, `CodeSteps`, `Sequence`, `MemoryGraph`, `Playground` (в том числе `env: 'react'`, где доступны `three`, `@react-three/fiber`, `@react-three/drei`),
   таблицы и схемы в markdown.
5. Задачи — только те, что выполняются в среде `js`, `react` или `types`. Для тем без браузерного исполнения
   (Node, БД, Git, Docker) — задачи-модели: «напиши мини-версию на JS» (мини-роутер Express, мини-SQL по массивам,
   объектная модель Git, разбор Dockerfile) — так устроены 🔧-задачи всего курса. Практика в своём терминале
   (CLI, Docker, Git, CI) — 🧪 лаба `lab(...)`, образец в TEMPLATE.md; не больше одной-двух на урок, в дополнение
   к задачам-моделям.
6. Если что-то не получается после двух попыток (тест не проходит, непонятное поведение песочницы) — не
   обходить хаками: описать в «Запросах от Sonnet» и перейти к следующему уроку.

## Чек-лист урока (проверить перед отметкой `[x]`)

- [ ] Урок начинается с «О чём урок и зачем»: проблема из практики, связь с прошлыми уроками, «В этом уроке»,
      «Нужно знать».
- [ ] Каждый раздел теории: почему → как устроено (со схемой) → пример → частые ошибки. Термины объяснены.
- [ ] 4–6 задач: хотя бы одна J/M для плавного входа и одна 🔧 уровня S. У каждой `exercise` — `walkthrough` из 3–5
      шагов и `mistakes`, 2–3 `hints`.
- [ ] Заготовка падает на тестах и не виснет; решение проходит; тесты проверяют поведение, а не реализацию.
- [ ] Callout (`deep`, `mistake` или `interview`) и `Cheatsheet` в конце.
- [ ] Когда модуль готов — в «Запросах от Sonnet» (OPUS-TASKS.md) строка «модуль NN готов: проверить и добавить в
      WALKTHROUGH_REQUIRED» (`content/content.test.ts` правит только Opus).
- [ ] Проверки: `npx vitest run content -t "<NN-slug>" --reporter=dot 2>&1 | tail -5`, `npm run typecheck 2>&1 | tail -5`,
      компиляция MDX (команда в [NEXT.md](NEXT.md)).
- [ ] Статус урока записан в `docs/modules/<модуль>.md`.

Коммит — когда готов весь модуль: `npm test`, `npm run typecheck`, `npx vite build`, сообщение по-русски
«Модуль NN: <название> — <темы уроков>» с `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Очередь

### Этап 4 — завершение
- [x] **16/02 storybook-publish.** План — в [modules/16-design-system.md](modules/16-design-system.md). Визуализации
      ExportsResolver и ReleasePlan уже подключены; модель данных — начало файлов в `src/components/viz/ds/`. Затем
      коммит модуля 16 и статус этапа 4 в [PROGRESS.md](PROGRESS.md) (раздел «Этап 4», строка «Статус»).

### Часть VIII — Computer Science (чистый JS, инфраструктура не нужна)
- [x] **44 Алгоритмы и структуры данных — прикладные:** готов, закоммичен (8a66217).
- [x] **45 Проектирование кода:** готов (уроки 01–04), коммит модуля сделан.

### Часть V — Бэкенд для фронтендера (задачи-модели на JS)
- [x] **29 Node.js:** готов (уроки 01–05), закоммичен.
- [x] **30 API:** готов (уроки 01–05), закоммичен.
- [x] **31 Базы данных:** готов (уроки 01–05), закоммичен.
- [x] **32 Аутентификация и безопасность:** готов (уроки 01–05), закоммичен.

### Части IX–X — Архитектура и карьера (много теории, квизы, задачи-модели)
- [x] **46 Архитектура фронтенда:** готов (уроки 01–05), закоммичен.
- [x] **47 Frontend System Design:** готов (уроки 01–06), закоммичен.
- [x] **48 Браузерные API и платформа:** готов (уроки 01–05), закоммичен.
- [x] **49 За пределами веба:** готов (уроки 01–04), закоммичен.
- [x] **50–53 Карьера:** готов (уроки 01–06), закоммичен.

### Часть VI — Анимации (план — [modules/33-animation-basics.md](modules/33-animation-basics.md); 01, 04, 06 — Opus)
- [x] **33 Основы анимации:** готов (уроки 01–06), закоммичен.

### Часть VIII — Computer Science (чистый JS, инфраструктура не нужна)
- [x] **44 Алгоритмы и структуры данных — прикладные:** готов, закоммичен (8a66217).
- [x] **45 Проектирование кода:** готов (уроки 01–04), коммит модуля сделан.

### Часть V — Бэкенд для фронтендера (задачи-модели на JS)
- [x] **29 Node.js:** готов (уроки 01–05), закоммичен.
- [x] **30 API:** готов (уроки 01–05), закоммичен.
- [x] **31 Базы данных:** готов (уроки 01–05), закоммичен.
- [x] **32 Аутентификация и безопасность:** готов (уроки 01–05), закоммичен.

### Части IX–X — Архитектура и карьера (много теории, квизы, задачи-модели)
- [x] **46 Архитектура фронтенда:** готов (уроки 01–05), закоммичен.
- [x] **47 Frontend System Design:** готов (уроки 01–06), закоммичен.
- [x] **48 Браузерные API и платформа:** готов (уроки 01–05), закоммичен.
- [x] **49 За пределами веба:** готов (уроки 01–04), закоммичен.
- [x] **50–53 Карьера:** готов (уроки 01–06), закоммичен.

### Часть VI — Анимации (план — [modules/33-animation-basics.md](modules/33-animation-basics.md); 01, 04, 06 — Opus)
- [ ] **33/05 view-transitions-scroll** (33/02, 33/03 готовы) — по плану модуля. Визуализации:
      `EasingCurve` (уже подключена), `FlipViz` (готова, 04-flip — на него ссылаться из 05: View Transitions —
      «нативный FLIP»), `RenderPipeline`, `ThrashingViz`, `LongTaskViz`, `Flow`, `CodeSteps`, `Playground`
      (`env: 'react'` — настоящий браузер: WAAPI, View Transitions, scroll-driven доступны). Образец стиля — 33/01.
      Уроки Opus (01, 04, 06) готовы, `SpringViz` подключена (06 — на него ссылаться из 02 про rAF и delta-time). Когда
      готов 05 — модуль закрывает Sonnet: статус в плане, строка «Модуль 33 готов: проверить» в «Запросах от
      Sonnet», коммит модуля (`content/33-animation-basics/`, `docs/modules/33-animation-basics.md`).

### Часть VII — Математика для графики (план — [modules/37-math.md](modules/37-math.md); 01, 05, 07 — Opus)
- [ ] **37/02 trig-polar**, **37/03 interpolation**, **37/04 matrices**, **37/06 rotations**, **37/08 intersections-noise** —
      по плану модуля, образец стиля — 37/01. Визуализации: `VectorViz`, `UnitCircle`, `MatrixViz`, `SpacesViz`, `CurveViz`, `EasingCurve`, `Flow`,
      `CodeSteps`; `Playground` с `env: 'react'` — настоящий браузер (Canvas 2D, WebGL), в нём можно импортировать
      `three`, `@react-three/fiber`, `@react-three/drei`. Задачи — `js` (векторы и матрицы как массивы); React-задачи с
      `three` проверяются в happy-dom без WebGL — только математика и объекты сцены, не рендер. 05 и 07 уже готовы (Opus):
      после этих пяти уроков модуль готов — строка «модуль 37 готов…» в «Запросах от Sonnet» и коммит модуля.

### Часть IV — Инструменты (формат «лаба» 🧪 готов — образец в TEMPLATE.md; лабы плюс задачи-модели на JS)
- [ ] **22 Сборщики** (мини-бандлер: граф модулей, резолв, tree shaking — это JS, можно и до лабы)
- [ ] **23 Пакеты и монорепозитории**
- [ ] **24 Качество кода**
- [ ] **25 Git глубоко** (объектная модель Git на JS: blob/tree/commit, хеши, ветки как указатели)
- [ ] **26 Docker для фронтенд-разработчика**
- [ ] **27 CI/CD и деплой**
- [ ] **28 Наблюдаемость**

### Отложено пользователем — брать только по его команде
- Введение «О чём урок и зачем» для 82 готовых уроков (список: `grep -L "^## Зачем\|^## О чём урок" content/*/*.mdx`).
- Разборы (`walkthrough`) для задач модулей 00–08 и 17–21, больше J-задач в 01, 04, 06.

## Сделано

- 2026-11-02 · 33/05 view-transitions-scroll ✅ — модуль 33 готов и закоммичен. pairTransitions (J), viewProgress (M), 🔧 createViewTransitions (S) + 2 квиза + песочница. npm test (2511), typecheck, vite build, MDX зелёные. Песочницу в браузере не открывал. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.
- 2026-11-02 · 33/03 waapi ✅ — phaseAt (J), reverseFrom (M), 🔧 timingAt (S) + 2 квиза + песочница. Тесты (20), typecheck, MDX зелёные. Песочницу в браузере не открывал. Модуль 33 не закоммичен: осталось 05.
- 2026-11-02 · 33/02 performance ✅ — costOf (J), frameBudget (M), batchReadsWrites (M), 🔧 createRafLoop (S) + 2 квиза + песочница. Тесты, typecheck, MDX зелёные. Визуализации: RenderPipeline, LongTaskViz, ThrashingViz (в браузере не открывал). Модуль 33 не закоммичен: осталось 03, 05.
- 2026-11-02 · 50/06 53-learning/01-learn-further ✅ — модуль 50 готов. parseGithubUrl (J), pickIssues (M), 🔧 createCodeMap (S) + 2 квиза. Тесты (18), typecheck, MDX зелёные. Визуализации: Flow, CodeSteps (в браузере не открывал). Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.
- 2026-11-02 · 50/05 52-interviews/01-interviews ✅ — rubricScore (J), searchQuestions (M), 🔧 createPrepTracker (S) + 2 квиза. MDX компилируется; тесты (18), typecheck и MDX зелёные; заготовка раньше зависала — цикл в тесте ограничен. Визуализации в браузере не открывал. Модуль 50 не закоммичен: осталось 06.
- 2026-11-01 · 50/04 51-senior-skills/03-mentoring-incidents ✅ — incidentTimes (J), buildTimeline (M), 🔧 createActionTracker (S) + 2 квиза. Тесты (72), typecheck, MDX зелёные. Визуализации в браузере не открывал. Модуль 50 не закоммичен: осталось 05–06.
- 2026-11-01 · 50/03 51-senior-skills/02-debt-review ✅ — debtScore (J), classifyComment (M), 🔧 createDebtLedger (S) + 2 квиза. Тесты (36), typecheck, MDX зелёные. Визуализации в браузере не открывал. Модуль 50 не закоммичен: осталось 04–06.
- 2026-11-01 · 49/04 ai-frontend ✅ — модуль 49 готов и закоммичен (1b5aeaa); 50/01 levels-matrix ✅, 50/02 decisions-estimates ✅ (три урока за сессию; план модуля 50-career создан). parseSseEvents (J), parsePartialJson (M), 🔧 runAgent; assessLevel (J), gapPlan (M), 🔧 createSelfAssessment; pertEstimate (J), rollup (M), 🔧 decide + 6 квизов. npm test, typecheck, vite build, MDX зелёные. В OPUS-TASKS: WALKTHROUGH_REQUIRED для 49 и баг Sequence с самовызовом (from===to). Модуль 50 не закоммичен: осталось 03–06.

- 2026-11-01 · 49/01 i18n ✅, 49/02 react-native ✅, 49/03 desktop ✅ (три урока за сессию; план модуля 49 создан). ruPlural (J), negotiateLocale (M), 🔧 createFormatter; flattenStyle (J), resolveModule (M), 🔧 diffTree; shouldUpdate (J), parseDeepLink (M), 🔧 createIpc + 6 квизов. Тесты модуля (54), typecheck, MDX зелёные. Визуализации в браузере не открывал. Модуль 49 не закоммичен: остался 04-ai-frontend.
- 2026-11-01 · 48/03 collab-yjs ✅, 48/04 workers-wasm ✅, 48/05 platform-apis ✅ — модуль 48 готов и закоммичен (три урока за сессию). activePeers (J), missingRanges (M), 🔧 createReplica; splitIntoChunks (J), pickLeader (M), 🔧 createRpc + 🔧 createPool; matchesAccept (J), parseDataTransfer (M), 🔧 createPeer + 6 квизов. Перекрёстные ссылки в 01/02 добавлены. npm test (2079), typecheck, vite build, MDX зелёные. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. Визуализации в браузере не открывал.
- 2026-11-01 · 48/01 service-worker-pwa ✅, 48/02 indexeddb-offline ✅ (план модуля 48 создан; в той же сессии — 47/06). staleCacheNames (J), pickStrategy (M), 🔧 createFetchHandler (S); pendingMigrations (J), mergeServerChanges (M), 🔧 createSyncQueue (S) + 4 квиза. Тесты модуля (36), typecheck, MDX зелёные. Использованы Flow, CodeSteps, Sequence (в браузере не открывал). Модуль 48 не закоммичен: осталось 03–05.
- 2026-11-01 · 47/06 store-board-dashboard ✅ — модуль 47 готов и закоммичен. cartTotal (J), positionFor (M), 🔧 createNotifier + 🔧 hitTest (S) + 2 квиза. npm test (1985), typecheck, vite build, MDX зелёные. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. Визуализации не использовались.
- 2026-11-01 · 47/03 chat-realtime ✅, 47/04 collab-editing ✅, 47/05 media-uploads ✅ (три урока за сессию). activeTypers (J), mergeMessages (M), 🔧 createChat (S); applyOp (J), 🔧 transform + 🔧 LWW-карта (S); preloadIndexes (J), pickLevel (M), 🔧 createUploader (S) + 6 квизов. Тесты модуля (82), typecheck, MDX зелёные. Визуализации не использовались. Модуль 47 не закоммичен: остался 06.
- 2026-11-01 · 47/01 framework-feed ✅, 47/02 autocomplete ✅ (два урока за сессию; план модуля 47 создан). visibleRange (J), 🔧 createFeed (S), debounce (M), 🔧 createSearch (S) + 4 квиза. Тесты модуля (28), typecheck, MDX зелёные. Визуализации не использовались. Модуль 47 не закоммичен: осталось 03–05.
- 2026-11-01 · 46/05 adr-fitness ✅ — модуль 46 готов и закоммичен. Задачи: checkBudget (J), parseAdr/validateAdr (M), 🔧 findCycles (Тарьян) + checkBans (S) + 2 квиза. Тесты модуля (86), typecheck, MDX, vite build зелёные. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. Визуализации не использовались.
- 2026-11-01 · 46/02 api-layer ✅, 46/03 errors-states ✅, 46/04 micro-frontends-bff ✅ (три урока за сессию). Тесты модуля (68), typecheck, MDX зелёные. Визуализации не использовались. Модуль 46 не закоммичен: остался 05.
- 2026-11-01 · 46/01 project-structure ✅ (план модуля 46 создан; parsePath J, checkImport M, 🔧 lintImports S + 2 квиза). Тесты (18), typecheck, MDX зелёные. Модуль 46 не закоммичен: осталось 02–05.
- 2026-11-01 · 32/04 oauth-pkce ✅, 32/05 authz-supply-chain ✅ — модуль 32 готов и закоммичен. npm test (1795), typecheck, vite build, MDX — зелёные. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. Визуализации не использовались.
- 2026-11-01 · 32/01 sessions-jwt ✅, 32/02 xss ✅, 32/03 csrf-csp ✅ (три урока за сессию; план модуля 32 создан). Тесты модуля (58), typecheck, MDX зелёные. Web Crypto в песочнице доступен. Визуализации не использовались. Модуль 32 не закоммичен: осталось 04–05.
- 2026-11-01 · 31/03 indexes ✅, 31/04 transactions-orm ✅, 31/05 redis ✅ — модуль 31 готов. Тесты модуля (98), typecheck, MDX зелёные. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. Визуализации не использовались.
- 2026-11-01 · 31/01 sql-select ✅, 31/02 joins-group ✅ (в той же сессии, что и 30/05; план модуля 31 создан). Тесты (36), typecheck, MDX зелёные. Модуль 31 не закоммичен: осталось 03–05.

- 2026-11-01 · 30/05 realtime ✅ — модуль 30 готов и закоммичен. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.

- 2026-11-01 · 30/02 http-caching ✅, 30/03 graphql ✅, 30/04 trpc-openapi ✅ (три урока за сессию). Тесты модуля (80), typecheck, MDX зелёные. Визуализации не использовались. Модуль 30 не закоммичен: остался 05.
- 2026-11-01 · 30/01 rest-design ✅ (план модуля 30 создан; 3 задачи + 2 квиза). Тесты, typecheck, MDX зелёные. Модуль 30 не закоммичен.
- 2026-11-01 · 29/04 workers-profiling ✅, 29/05 http-server ✅ — модуль 29 готов и закоммичен. npm test (1492), typecheck, vite build, MDX — зелёные. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. Визуализации не использовались.
- 2026-11-01 · 29/01 event-loop ✅, 29/02 modules-process ✅, 29/03 streams-events ✅ (по просьбе пользователя три урока за сессию; план модуля 29 создан). Тесты (54), typecheck, компиляция MDX — зелёные. Визуализации не использовались. Модуль 29 не закоммичен: осталось 04 и 05.
- 2026-11-01 · 45/02 patterns ✅, 45/03 clean-architecture ✅, 45/04 refactoring ✅ — модуль 45 готов и закоммичен. npm test (1398), typecheck, vite build, MDX — зелёные. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. Визуализации в браузере не открывал.
- 2026-11-01 · 44/03 heap-lru ✅, 44/04 search-patterns ✅ — модуль 44 закоммичен (8a66217); строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS. 45/01 solid ✅ (план модуля 45 создан). Тесты, typecheck, MDX зелёные; визуализации не использовались. Модуль 45 не закоммичен.

- 2026-11-01 · 16/02 storybook-publish ✅ — 6 задач (resolveExports, bumpPlan, storyPlay, codemod + 2 квиза); модуль 16 закоммичен (344f9cb), этап 4 завершён. Визуализации ExportsResolver/ReleasePlan в браузере не открывал (только тесты, typecheck, компиляция MDX, vite build).
- 2026-11-01 · 44/01 big-o-structures ✅, 44/02 trees-graphs ✅ (по просьбе пользователя три урока за сессию). Тесты/typecheck/MDX зелёные. Не закоммичено: коммит — когда готов весь модуль 44.
- Запрос Opus не нужен; в модуле 44 WALKTHROUGH_REQUIRED пока не трогаем (в конце модуля — строка в «Запросах от Sonnet»).
