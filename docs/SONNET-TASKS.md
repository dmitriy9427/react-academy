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
- [ ] **Самодостаточность:** читателю не нужно гуглить. Каждый термин, символ, функция (`e^x`, производная, OKLCH, τ…) объяснены при первом появлении простыми словами; вывод формулы показан на числах, а не фразой «очевидно/единственное решение»; продвинутое помечено как «для любопытных». Перед отметкой перечитать урок глазами джуна и найти непонятные слова.
- [ ] **ОБЯЗАТЕЛЬНЫЙ шаг: перечитать готовый урок целиком глазами джуна — до отметки `[x]` и до ответа пользователю.**
      Пройти текст сверху вниз и выписать каждое слово/символ/формулу, которых нет в предыдущих уроках или не объяснены
      рядом (дискриминант, определитель, BVH, GLSL, «правило Крамера», «хорда», `>>>`…). Каждому — объяснение в одной
      фразе, «для любопытных» или удаление. Каждую формулу из кода — показать на числах в тексте. Проверить, что формулы
      из плана решения (`cross` и т. п.) даны с примером. Только после этого отмечать урок. Не ждать, пока спросит пользователь.
- [ ] **Проверка «новичок с нуля»** (обязательно, образец — `content/37-math/04-matrices.mdx`, `03-interpolation.mdx`):
      (а) любая запись (`[a b; c d]`, индексы `m[j*3+i]`, символы) расшифрована там, где впервые встречается; (б) пример с
      числами посчитан **целиком** (все элементы, а не «остальные так же»), лучше таблицей; (в) формулу из кода в задаче
      объяснили в тексте урока, а не только в комментарии заготовки; (г) сложные слова («аффинное», «транспонированная»,
      «ортонормирование») — либо простыми словами, либо в «для любопытных» с пометкой, что в задачах не нужно; (д) места,
      где реальность отличается от учебника (ось y вниз в CSS), названы явно.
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
- [x] **33/05 view-transitions-scroll** (готов, модуль 33 закоммичен) (33/02, 33/03 готовы) — по плану модуля. Визуализации:
      `EasingCurve` (уже подключена), `FlipViz` (готова, 04-flip — на него ссылаться из 05: View Transitions —
      «нативный FLIP»), `RenderPipeline`, `ThrashingViz`, `LongTaskViz`, `Flow`, `CodeSteps`, `Playground`
      (`env: 'react'` — настоящий браузер: WAAPI, View Transitions, scroll-driven доступны). Образец стиля — 33/01.
      Уроки Opus (01, 04, 06) готовы, `SpringViz` подключена (06 — на него ссылаться из 02 про rAF и delta-time). Когда
      готов 05 — модуль закрывает Sonnet: статус в плане, строка «Модуль 33 готов: проверить» в «Запросах от
      Sonnet», коммит модуля (`content/33-animation-basics/`, `docs/modules/33-animation-basics.md`).

### Часть VII — Математика для графики (план — [modules/37-math.md](modules/37-math.md); 01, 05, 07 — Opus)
- [x] **37 Математика для графики:** готов (уроки 01–08), закоммичен.

### Часть IV — Инструменты (формат «лаба» 🧪 готов — образец в TEMPLATE.md; лабы плюс задачи-модели на JS)
- [x] **22 Сборщики:** готов (уроки 01–06), закоммичен.
- [x] **23 Пакеты и монорепозитории:** готов (уроки 01–04), закоммичен.
- [x] **24 Качество кода:** готов (уроки 01–04), закоммичен. План — [modules/24-quality.md](modules/24-quality.md).
- [x] **25 Git глубоко:** готов (уроки 01–04), закоммичен. План — [modules/25-git.md](modules/25-git.md).
- [ ] **26 Docker для фронтенд-разработчика** (программа — `grep -n "^## 26\." docs/CURRICULUM.md`; плана модуля ещё нет — создать по образцу [modules/25-git.md](modules/25-git.md); формат 🧪 лаба + задачи-модели на JS: разбор Dockerfile, кэш слоёв, nginx-конфиг)
- [ ] **27 CI/CD и деплой**
- [ ] **28 Наблюдаемость**

### Отложено пользователем — брать только по его команде
- **Переделка уроков, написанных до правила «Проверка новичок с нуля» (чек-лист выше).** Уроки, сделанные раньше
  37/04, нужно перечитать по этому пункту и доработать: расшифровать записи, досчитать примеры целиком, вынести
  сложные термины в «для любопытных». Идти по модулям, один модуль за сессию, начиная с последних (37/01–03, 33, 46–50).
  Уже переделан: 37/04 (по новому правилу с самого начала). Только по команде пользователя.
- **Самодостаточность всех готовых уроков (все модули).** Пройти уроки и доработать теорию: объяснять термины и символы при первом появлении, выводить формулы на числах, добавлять примеры, «для любопытных» для продвинутого, пошаговый план перед сложными 🔧-задачами. Критерий — чек-лист пункт «Самодостаточность». Эталон — `content/37-math/03-interpolation.mdx`. Идти по модулям, один модуль за сессию; начинать с недавних (37/01–02, 33, 46–50), затем остальные.
- Введение «О чём урок и зачем» для 82 готовых уроков (список: `grep -L "^## Зачем\|^## О чём урок" content/*/*.mdx`).
- Разборы (`walkthrough`) для задач модулей 00–08 и 17–21, больше J-задач в 01, 04, 06.

## Сделано

- 2026-11-03 · 25/04 bisect-branching ✅ — модуль 25 готов и закоммичен. exitVerdict (J), bisectMiddle (M), 🔧 createBisect (S, сверен с настоящим `git bisect` на 1000 случайных историй с ветками и слияниями: первый плохой 1000/1000, сообщения `N revisions left` / `roughly K steps` — 1948/1948 состояний), nextVersion (M), branchType (J, всё принятое одобряет `git check-ref-format`), parseDescribe (J, сверен с `git describe` на 236 запросах) + 3 квиза + 🧪 лаба (9 шагов + вопрос, прогнана целиком на git 2.50.1 и Node 24.12; хеши детерминированы через `c.sh`). Тесты (176 по модулю), npm test, typecheck, vite build, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.
- 2026-11-03 · 25/03 rebase-recover ✅ — replayList (J, сверен с `git rev-list --reverse --topo-order` на 292 парах), cherryPick + mergeFiles (M), 🔧 createRebase (S, сверен с настоящим `git rebase` на 1 034 случайных запусках, 362 с конфликтами: хеши, `HEAD`/ветка/`ORIG_HEAD` на остановке, `--continue`/`--skip`/`--abort`/`--onto`), applyTodo (M, сверен с `rebase -i` на 120 списках), parseReflog (J), findLost (M, сверен с `git reflog` на 412 запросах) + 4 квиза + 🧪 лаба (13 шагов + вопрос, прогнана целиком на git 2.50.1 и Node 24.12; хеши детерминированы через `c.sh` и `bob.sh`). Общий код 02 вынесен в `content/25-git/git-helpers.ts` (экспорты `.ex.ts` тест считает задачами). Тесты (132), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 25 не закоммичен: осталось 04.
- 2026-11-03 · 25/02 object-model ✅ — hashBlob (J, сверена с `git hash-object` на 600 текстах), commitId (M, с `git commit-tree` на 700), buildTree (M, с `git write-tree` на 400 наборах файлов), parseTree (M, с `git ls-tree`), 🔧 createMiniGit (S, 120 сценариев по 30 команд против настоящего git, хеши коммитов совпали) + 3 квиза + 🧪 лаба (11 шагов + вопрос, прогнана целиком на git 2.50.1 и Node 24.12). `sha1` дан готовым (сверен с `node:crypto` на 5000 входах). Тесты (82), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Ссылки в 25/01 на 02 обновлены. Модуль 25 не закоммичен: осталось 03–04.
- 2026-11-03 · 25/01 basics-branches-merge ✅ — план модуля 25 создан (4 урока). fileStatus (J, сверен с `git status --short` на 27 сочетаниях), mergePlan (M, сверен с `git merge-base` на 1000 парах), 🔧 merge3 (S, сверен с `git merge-file --diff3` на 4000 тройках), resolveConflicts (M, сверен с `--ours/--theirs/--union` на 3000) + 3 квиза + 🧪 лаба (13 шагов + вопрос, прогнана целиком на git 2.50.1). Тесты (40), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 25 не закоммичен: осталось 02–04.
- 2026-11-03 · 24/04 code-review ✅ — модуль 24 готов и закоммичен. fileKind (J), reviewChecklist (M), splitPr (M), ownersFor (M, сверена с пакетом ignore 7.0.14 на 54 000 парах), 🔧 createReviewQueue (S) + 3 квиза + 🧪 лаба (12 шагов, прогнана целиком на git 2.50.1 и Node 24; `.git-blame-ignore-revs` проверен, пометка в 24/03 заменена). Тесты (177), npm test, typecheck, vite build, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.
- 2026-11-03 · 24/03 codemods ✅ — listImports (J), 🔧 createCodemodRunner (S, мини-jscodeshift: коллекции, журнал правок, проходы до неизменности), renameImport (M), replaceCalls (M) + 3 квиза + 🧪 лаба (11 шагов, прогнана целиком на jscodeshift 17.4.0, recast 0.23.21, Prettier 3.9.10). renameImport и replaceCalls сверены с настоящими трансформациями jscodeshift на 800 случайных программах (деревья совпали). Тесты (135), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 24 не закоммичен: осталось 04.
- 2026-11-03 · 24/02 ast-eslint-rule ✅ — walk (J), findCalls (M), 🔧 createLinter (S, мини-ESLint), noConsole (M), applyFixes (M), preferDot (M) + 3 квиза + 🧪 лаба (16 шагов, прогнана целиком на ESLint 10.14 и espree 11.2). Модели сверены с настоящим ESLint на 1474 случайных программах (все совпало). Тесты (98), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 24 не закоммичен: осталось 03–04.
- 2026-11-02 · 24/01 linters-formatters-hooks ✅ — план модуля 24 создан (4 урока). normalizeRule (J), resolveConfig (M, сверена с настоящим ESLint 10 на 12 600 парах), 🔧 formatJson (S, мини-Prettier, сверен с Prettier 3.9 на 3 000 значений), lintStagedPlan (M, сверена с picomatch), parseCommit (J), lintCommit (M, сверена с commitlint 21 на 3 000 сообщений) + 3 квиза + 🧪 лаба (15 шагов, прогнана целиком: Prettier, ESLint 10, husky, lint-staged, commitlint, Biome). Тесты (49), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 24 не закоммичен: осталось 02–04.
- 2026-11-02 · 23/04 publishing ✅ — модуль 23 готов и закоммичен. parseChangeset (J), planRelease (M, сверена с настоящим `changeset status` на 74 случайных графах), 🔧 createRegistry (S, мини-реестр: теги, запрет перезаписи, unpublish, токены, install) + 3 квиза + 🧪 лаба (12 шагов, прогнана на Verdaccio 6.11 и changesets 3.0.3). Тесты (148), npm test, typecheck, vite build, MDX зелёные. Использован Flow (в браузере не открывал). Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.
- 2026-11-02 · 23/03 monorepo ✅ — resolveWorkspaceSpec (J), topoOrder (M), affected (M), 🔧 createTaskRunner (S, мини-Turborepo) + 3 квиза + 🧪 лаба (13 шагов, прогнана на pnpm 10.34 и Turborepo 2.11). topoOrder и affected сверены с настоящим pnpm. Тесты (115), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 23 не закоммичен: осталось 04.
- 2026-11-02 · 23/02 library-build ✅ — moduleFormat (J), loadedCopies (M), buildExportsMap (M), checkPackage (M), 🔧 packFiles (S, сверена с реальным npm pack на 12 случаях) + 3 квиза + 🧪 лаба (9 шагов, проверена на tsup 9/publint/attw). Тесты (77), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 23 не закоммичен: осталось 03–04.
- 2026-11-02 · 23/01 package-managers ✅ — план модуля 23 создан (4 урока). compareVersions (J), satisfies (M, сверен с настоящим semver), lockDiff (M), 🔧 install (S, мини-npm), checkPeers (M) + 3 квиза + 🧪 лаба (9 шагов, проверена на npm 11 и pnpm 10). Тесты (38), typecheck, MDX зелёные. Использован Flow (в браузере не открывал). Модуль 23 не закоммичен: осталось 02–04.
- 2026-11-02 · 22/06 vite-plugin ✅ — модуль 22 готов и закоммичен. orderPlugins (J), virtualModules (M), markdownPlugin (M), runHandleHotUpdate (M), 🔧 createPluginContainer (S) + 2 квиза + 🧪 лаба (проверена на реальном Vite 8.3.5). Тесты (155), npm test, typecheck, vite build, MDX зелёные. Использован Flow (в браузере не открывал). Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.
- 2026-11-02 · 22/05 transpilers ✅ — featuresToTranspile (J), tokenize (M), 🔧 transformArrow (S) + 2 квиза + 🧪 лаба (проверена на реальном esbuild/tsc). Тесты (123), typecheck, MDX зелёные. Использован Flow (в браузере не открывал). Модуль 22 не закоммичен: осталось 06.
- 2026-11-02 · 22/04 webpack ✅ — loadersFor (J), runLoaders (M), 🔧 createHooks (S), resolveShared (S) + 2 квиза + 🧪 лаба (проверена на реальном webpack). Тесты (99), typecheck, MDX зелёные. Использован Flow (в браузере не открывал). Модуль 22 не закоммичен: осталось 05–06.
- 2026-11-02 · 22/03 vite ✅ — rewriteImports (M), hmrBoundary (M), 🔧 createModuleGraph (S) + 2 квиза + 🧪 лаба. Тесты (72), typecheck, MDX зелёные. Использован Flow (в браузере не открывал). Модуль 22 не закоммичен: осталось 04–06.
- 2026-11-02 · 22/02 how-bundler-works ✅ — resolveModule (M), buildGraph (M), 🔧 bundle (S), treeShake (S), splitChunks (S) + 2 квиза. Тесты (48), typecheck, MDX зелёные. Использованы CodeSteps (в браузере не открывал). Модуль 22 не закоммичен: осталось 03–06.
- 2026-11-02 · 22/01 why-bundling ✅ — план модуля 22 создан (6 уроков). parseImports (J), hashedName + buildManifest (M), esmToCjs (M), 🔧 createRuntime (S) + 2 квиза. Тесты (22), typecheck, MDX зелёные. Использованы Flow, CodeSteps (в браузере не открывал). Модуль 22 не закоммичен: осталось 02–06.
- 2026-11-02 · 37/08 intersections-noise ✅ — модуль 37 готов и закоммичен. rayPlane (J), raySphere (M), barycentric (M), 🔧 rayTriangle (S), valueNoise2D + fbm (M) + 3 квиза + 2 песочницы (барицентрический цвет, карта шума). Тесты (220), typecheck, MDX зелёные. В браузере не открывал. Строка про WALKTHROUGH_REQUIRED добавлена в OPUS-TASKS.
- 2026-11-02 · 37/06 rotations ✅ — fromAxisAngle (M), quatMultiply (M), rotateVector (M), 🔧 slerp (S), fromEuler против THREE (M, react) + 2 квиза + песочница gimbal/slerp. Тесты модуля (188), typecheck, MDX зелёные. Песочницу в браузере не открывал. Модуль 37 не закоммичен: осталось 08.
- 2026-11-02 · 37/04 matrices ✅ — mat3Multiply (J), transformPoint/transformDirection (M), composeTRS (M), invertAffine2D (M), 🔧 createSceneGraph (S) + 2 квиза + песочница с DOMMatrix. Тесты модуля (160), typecheck, MDX зелёные. Визуализации и песочницу в браузере не открывал. Модуль 37 не закоммичен: осталось 06, 08.
- 2026-11-02 · 37/03 interpolation ✅ — remap (J), smoothstep (J), lerpAngle (M), damp (M), 🔧 createSmoother (S) + 2 квиза + песочница lerp/damp при разном FPS. Тесты модуля (132), typecheck, MDX зелёные. Песочницу в браузере не открывал. Модуль 37 не закоммичен: осталось 04, 06, 08.
- 2026-11-02 · 37/02 trig-polar ✅ — wrapAngle (J), orbit (J), angleDelta (M), rotateTowards (M), 🔧 radialLayout (S) + 2 квиза + песочница Лиссажу. Тесты модуля (104), typecheck, MDX зелёные. UnitCircle/Flow/песочницу в браузере не открывал. Модуль 37 не закоммичен: осталось 03, 04, 06, 08.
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
