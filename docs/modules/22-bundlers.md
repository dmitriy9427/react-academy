# Модуль 22 — сборщики (`content/22-bundlers/`)

Документ для передачи между сессиями. Общие правила — в [../PROGRESS.md](../PROGRESS.md), формат —
[../TEMPLATE.md](../TEMPLATE.md). Среда задач — `js` (мини-бандлер, мини-транспайлер, мини-плагин — это обычный JS на
строках и объектах). Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Лаба 🧪 — по одной на урок максимум, в
дополнение к задачам-моделям (esbuild/Vite в своём терминале). Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "22-bundlers"`).

Сквозная нить: из уроков 01–02 вырастает **mini-bundler** (🔧 из программы): 01 даёт кирпичи (разбор импортов,
перевод ESM → CJS, рантайм модулей, хеш имён), 02 собирает из них граф, резолв, tree shaking и чанки.

## 01-why-bundling — Зачем сборка (M, ~55 мин) ✅
Проблема: браузер не понимает TS/JSX, голые импорты (`react`), каскад запросов на сотни модулей, нет минификации и
кеш-инвалидации. Что делает сборка: модули → (транспиляция) → бандл → минификация (удаление пробелов, сокращение имён) →
хеширование имён → ассеты. Модульные системы: ESM против CommonJS, живые привязки. Что даёт HTTP/2 и нативный ESM и чего не
даёт. Кеширование: хеш в имени + `immutable`, HTML не кешируем.

| Задача | Тип | Что проверяет |
|---|---|---|
| `parseImports` | js, J | статические и динамические импорты из исходника, без комментариев и дублей |
| `hashedName` + `buildManifest` | js, M | имя с хешем содержимого `app.3fa9c1d2.js`, манифест «исходное → с хешем» |
| `esmToCjs` | js, M | построчный перевод `import`/`export` в `require`/`exports`, проверка запуском |
| `createRuntime` | js, S, 🔧 | рантайм модулей бандла: кеш, `module.exports`, циклы, ошибка «не найден», сбойный модуль не кешируется |
| 2 квиза | quiz | зачем бандл при HTTP/2; что кешировать и как инвалидировать |

## 02-how-bundler-works — Как работает бандлер (S, ~70 мин) ✅
Граф модулей от точки входа, резолв (`./a`, расширения, `index`, `node_modules`, `exports`), tree shaking (почему нужен
ESM, `sideEffects`, пометка «чистых» вызовов), code splitting (динамический `import()`, общие чанки), chunk hashing.
Задачи: `resolveModule` (M), `buildGraph` (M), 🔧 `bundle` — мини-бандлер (граф → порядок → один файл с рантаймом из 01),
`treeShake` (S), `splitChunks` (S).

## 03-vite — Vite: dev против build (S, ~60 мин) ✅
Нативные ESM в dev (по запросу, esbuild/Oxc-преобразование, pre-bundling зависимостей), build через Rollup/Rolldown,
HMR изнутри (граф модулей, границы `import.meta.hot.accept`, инвалидация вверх по импортёрам). Задачи: `hmrBoundary` (M),
`invalidate` (S), `rewriteBareImports` (M).

## 04-webpack — Webpack: loaders, plugins, Module Federation (S, ~60 мин) ✅
Loaders как цепочка преобразований справа налево, plugins и хуки (tapable), runtime webpack, Module Federation
(host/remote, shared singleton). Задачи: `runLoaders` (M), `createHooks` (S), `resolveShared` (S).

## 05-transpilers — Babel / SWC / esbuild / Oxc (S, ~55 мин) ✅
AST, парсер → трансформации → генератор, различия по скорости и возможностям (проверка типов, плагины, полифилы,
browserslist). Задачи: `tokenize` (M), `transformArrow` (S) — мини-трансформ на токенах, квиз «кто что умеет».

## 06-vite-plugin — Свой Vite-плагин (S, ~55 мин) ✅
Хуки (`resolveId`, `load`, `transform`, `configureServer`, `handleHotUpdate`), виртуальные модули, порядок
(`enforce`), совместимость с Rollup. Задачи: `orderPlugins` (J), `virtualModules` (M), `markdownPlugin` (M),
`runHandleHotUpdate` (M), 🔧 `createPluginContainer` (S).

## Статус

- 01-why-bundling ✅ (4 задачи + 2 квиза; тесты, typecheck, MDX зелёные).
- 02-how-bundler-works ✅ (5 задач + 2 квиза: resolveModule M, buildGraph M, 🔧 bundle S, treeShake S, splitChunks S). Отличия от плана:
  граф — словарь `путь → { code, deps: {spec→путь}, lazy }`; `bundle` принимает уже переведённый в CJS код и вставляет
  `createRuntime.toString()`; tree shaking — модель на данных (`imports/exports/top/sideEffects`); `exports` в package.json — «для любопытных».
  Chunk hashing — только в теории + квиз. Тесты (48), typecheck, MDX зелёные; в браузере не открывал.
- 03-vite ✅ (3 задачи + 2 квиза + 🧪 лаба: rewriteImports M, hmrBoundary M, 🔧 createModuleGraph S). Отличия от плана:
  `rewriteBareImports` → `rewriteImports` (заодно относительные пути → `/src/...`, регэкспы вместо парсера); `invalidate`
  стал частью 🔧 `createModuleGraph` (update/importersOf/getCode/invalidate); граница HMR — только self-accept,
  `accept(dep)`/`dispose` в «для любопытных». Лаба: dev, `curl` главного модуля, build. Использован Flow; тесты (72),
  typecheck, MDX зелёные; в браузере не открывал.
- 04-webpack ✅ (4 задачи + 2 квиза + 🧪 лаба: loadersFor J, runLoaders M, 🔧 createHooks S, resolveShared S). Отличия от плана: добавлена J-задача
  `loadersFor` (выбор правил); `createHooks` — три вида (sync/waterfall/bail), async только в теории; `resolveShared` — свой мини-semver
  (`^`, `~`, `>=`, точная, `*`), `own`/`shared`, singleton + strictVersion. Лаба проверена вживую на webpack 5.112 (loader + plugin на `done`;
  `"type": "commonjs"` из `npm init -y` ломает `import` — package.json пишется вручную). Использован Flow; тесты (99), typecheck, MDX зелёные;
  в браузере не открывал.
  Углублён по замечанию пользователя («слишком сухо для джуна»): минимальный проект с реальным выводом, таблица типичных загрузчиков, свой loader,
  свой plugin (проверен; ловушка со стадией processAssets), DefinePlugin до/после, полный пример Module Federation, таблица частых ошибок.
- 05-transpilers ✅ (4 задачи + 2 квиза + 🧪 лаба: featuresToTranspile J, tokenize M, 🔧 transformArrow S). Отличия от плана: добавлена J-задача
  про `target`/`browserslist`; `transformArrow` работает по токенам (правая стрелка первой, `this` → `.bind(this)`, async → ошибка),
  в заготовке уже лежит `tokenize`. Квизы: типы (esbuild не проверяет) и полифил против транспиляции. Лаба проверена вживую на esbuild 0.28 +
  tsc (`--target=es2019` / `es2022`, ошибка типа). Использован Flow; тесты (123), typecheck, MDX зелёные; в браузере не открывал.
- Углубление 01–03 (по замечанию пользователя): 01 — живой разбор `Button.tsx` через esbuild (до/после, минификация); 02 — тот же проект в
  настоящем esbuild (3 файла, tree shaking, общий чанк, `__esm`-обёртки) и эксперимент с хешами чанков; 03 — настоящие ответы Vite 8
  (`index.html`, `main.jsx`, CSS как JS). Все выводы получены реальным запуском. Тесты (123), typecheck, MDX зелёные.
- 06-vite-plugin ✅ (5 задач + 2 квиза + 🧪 лаба: orderPlugins J, virtualModules M, markdownPlugin M, runHandleHotUpdate M, 🔧 createPluginContainer S).
  Отличия от плана: добавлены J-задача на порядок `pre/обычные/post` и `markdownPlugin` (запрос в id, ловушка `?raw`); `handleHotUpdate` вынесен
  в отдельную задачу, контейнер — только `resolveId`/`load`/`transform` + `this.error/warn` + `apply` + хук-объект `{ handler }`. Все выводы в тексте
  получены реальным запуском Vite 8.3.5: порядок `pre/normal/post` (pre видит `: number`, обычный — уже без типов), обычный плагин не видит
  `./greet.js` (разрешён встроенным резолвером раньше), `/@id/__x00__virtual:…`, `curl /ping` → `pong`, `handleHotUpdate` → `modules: 0`.
  Лаба проверена вживую (сборка, dev + curl, эксперимент с enforce). Использован Flow; тесты (155), typecheck, MDX зелёные; в браузере не открывал.
  **Модуль 22 готов.**

**Иллюстрации (2026-12-01):** в теории уроков 03–06 стоит запись прогона лабы `TerminalReplay`. `ModuleGraphViz`
(Opus, `src/components/viz/modgraph/`): 01 — режим `hash` (перед `hashAssetsExercise`); 02 — `graph` (обход по шагам после
`CodeSteps`), `shake` (перед `treeShakeExercise`), `chunks` (перед `splitChunksExercise`, стрелки переключаются
`import`/`import()`), `hash` (после таблицы с esbuild; флажок «runtime отдельно»); 03 — `hmr` (перед
`hmrBoundaryExercise`). 06 — не вставлялся: журнал хуков уже показывает `TerminalReplay` (приоритет B).
`AstViz` (Opus, 2026-12-01): 05 — режим `transpile` после `arrowToFunction` в «Дерево (AST)»: настоящее дерево, замены
стрелок обходом «снизу вверх» по шагам (новые узлы подсвечены), генератор печатает текущее дерево, `.bind(this)` для
`this`. Узлы по ESTree (`Literal`), в подписи — что у Babel это `NumericLiteral`. Задача урока работает на токенах —
визуализация показывает «настоящий» путь через дерево, логику задачи не меняла.
