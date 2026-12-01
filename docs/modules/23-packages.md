# Модуль 23 — пакеты и монорепозитории (`content/23-packages/`)

Документ для передачи между сессиями. Общие правила — в [../PROGRESS.md](../PROGRESS.md), формат —
[../TEMPLATE.md](../TEMPLATE.md). Среда задач — `js` (мини-semver, разбор lock-файла, граф пакетов, кеш задач по хешу —
обычный JS на строках и объектах). Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Лаба 🧪 — по одной на урок,
в дополнение к задачам-моделям (npm/pnpm/tsup/changesets в своём терминале). Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "23-packages"`).

Сквозная нить: из 01 вырастает **мини-менеджер пакетов** (semver → установка дерева → проверка peer), 03 строит над
ним **граф рабочего пространства** (порядок сборки, кеш задач), 04 завершает **планом релиза** (changesets → версии).
Ссылаться на модуль 22: `exports` и `sideEffects` — [22/02](/learn/22-bundlers/02-how-bundler-works), Vite build —
[22/03](/learn/22-bundlers/03-vite); `resolveExports` уже есть в [16/02](/learn/16-design-system/02-storybook-publish) —
не дублировать задачу, а ссылаться.

## 01-package-managers — Менеджеры пакетов: npm, pnpm, yarn (M, ~75 мин) ✅
Проблема: «у меня работает, а в CI нет», «после `npm install` всё упало», ERESOLVE, лишний мегабайт на диске. Что такое
пакет и реестр; что делает `npm install` по шагам; `node_modules` и как Node ищет модули вверх по дереву; hoisting и
phantom-зависимости; pnpm (хранилище + симлинки), yarn (PnP); semver и диапазоны (`^0.x`!); lock-файл (`integrity`,
`npm ci`); виды зависимостей и `peerDependencies`; `exports` в двух абзацах (подробно — 16/02).

| Задача | Тип | Что проверяет |
|---|---|---|
| `compareVersions` | js, J | сравнение `1.10.0` и `1.9.0` числами, а не строками |
| `satisfies` | js, M | диапазоны `^`, `~`, `x`, `>= <`, `\|\|`, особые случаи `^0.x` |
| `lockDiff` | js, M | что изменилось между двумя `package-lock.json` (добавлено/удалено/версия) |
| 🔧 `install` | js, S | мини-npm: выбрать версии, разложить по `node_modules`, поднять наверх, вложить при конфликте |
| `checkPeers` | js, M | проверка `peerDependencies` по готовому дереву |
| 3 квиза | quiz | `^0.2.3`; поведение `npm ci` при расхождении; где объявить `react` в библиотеке |
| 🧪 лаба | lab | npm: lock, вложенная копия, `npm ci`, phantom-зависимость, `exports` |

## 02-library-build — Сборка библиотеки (S, ~65 мин) ✅
ESM/CJS и dual package hazard, `exports` с условиями `types`/`import`/`require`, `.d.ts`, `sideEffects`, `files`,
tsup/tsdown, проверка пакета (`npm pack --dry-run`, publint, arethetypeswrong). Задачи: `buildExportsMap` (M) —
сгенерировать `exports` по набору файлов, `checkPackage` (M) — проверка package.json на типичные ошибки,
🔧 `packFiles` (S) — что попадёт в tarball по `files`/`.npmignore`.

## 03-monorepo — Монорепозиторий (S, ~70 мин) ✅
pnpm workspaces, протокол `workspace:*`, граф зависимостей пакетов, порядок сборки, Turborepo/Nx, кеш задач по хешу
входов, `affected`, границы пакетов. Задачи: `topoOrder` (M) — порядок с параллельными «волнами», `affected` (M),
🔧 `createTaskRunner` (S) — кеш по хешу входов и зависимостей.

## 04-publishing — Публикация и changesets (S, ~60 мин) ✅
Реестр, `npm publish`, теги `latest`/`next`, provenance, scoped-пакеты, приватные реестры, changesets (файл-намерение →
версии → CHANGELOG), prerelease, дистрибуция внутри компании. Задачи: `parseChangeset` (J), `planRelease` (M) —
bump пакетов и их зависимых, 🔧 `createRegistry` (S) — мини-реестр с `publish`/`install` и запретом перезаписи версии.

## Статус

- 01-package-managers ✅ (5 задач + 3 квиза + 🧪 лаба: compareVersions J, satisfies M, lockDiff M, 🔧 install S, checkPeers M).
  Отличия от плана: `exports`-резолвер не дублируется (уже `resolveExports` в 16/02) — в уроке раздел-обзор и ссылка; `install` — модель
  npm (очередь вширь, поиск ближайшей копии вверх, подъём/вложение), `satisfies` сверен с настоящим `semver` на 580 парах, поддержаны `^ ~ x >= < ||`,
  prerelease — «для любопытных». Все выводы в тексте получены реальным запуском (npm 11.17, pnpm 10.34, Node 24): конфликт `ms`, `npm ci`
  с расхождением, ERESOLVE и `--legacy-peer-deps`, phantom-зависимость в npm и её отсутствие в pnpm, структура `.pnpm`, `ERR_PACKAGE_PATH_NOT_EXPORTED`.
  Лаба (9 шагов) проверена вживую. Использован Flow (в браузере не открывал). Тесты (38), typecheck, MDX зелёные. Модуль 23 не закоммичен: осталось 02–04.
- 02-library-build ✅ (5 задач + 3 квиза + 🧪 лаба: moduleFormat J, loadedCopies M, buildExportsMap M, checkPackage M, 🔧 packFiles S).
  Отличия от плана: добавлены `moduleFormat` (J) и `loadedCopies` (M, dual package hazard); `checkPackage` — 6 правил (types первым, default последним,
  формат типов, расширение под условием, module без exports, missing-file). `packFiles` сверена с настоящим `npm pack --dry-run` (npm 11.17) на 12 сочетаниях
  `files`/`.npmignore`/`.gitignore`. Выводы в тексте — из реальных запусков (Node 24, tsup 9, publint 0.3.25, attw): dual hazard (`false`/`false`),
  `ms` как dev/dependency (4,33 КБ против 93 байт), Masquerading as CJS, node10 не находит подпуть. Находки: TypeScript 7 не даёт compiler API для `tsup --dts`
  (лаба ставит `typescript@5`); `npx attw` скачивает пакет-заглушку — нужно `@arethetypeswrong/cli`; `main` с `./` npm не включает сам. Использованы Flow, CodeSteps
  (в браузере не открывал). Тесты (77 по модулю), typecheck, MDX зелёные. Модуль 23 не закоммичен: осталось 03–04.
- 03-monorepo ✅ (4 задачи + 3 квиза + 🧪 лаба: resolveWorkspaceSpec J, topoOrder M, affected M, 🔧 createTaskRunner S).
  Отличия от плана: добавлена `resolveWorkspaceSpec` (J, подмена `workspace:*` при упаковке — сверена с реальным `pnpm pack`); `topoOrder` считает четыре поля
  зависимостей (проверено: pnpm учитывает и `peerDependencies`) и при цикле бросает `Cycle: a -> b -> a`; `affected` и `topoOrder` сверены с настоящим pnpm
  (`--filter "...[HEAD]"`, порядок `exec` на графе из 8 пакетов, 7 сценариев — совпало). Выводы в тексте — из реальных запусков (pnpm 10.34, Turborepo 2.11, Node 24):
  глобы `packages/*`/`**`/`!`, симлинки в `node_modules`, фильтры `web...`/`...pkg`/`pkg^...`/`...[HEAD]`, `^5.0.0` → поход в реестр, цикл (pnpm — WARN и
  продолжает, Turborepo — ошибка), cache miss/hit/FULL TURBO, правка `utils` → 0 из 3 из кеша, правка `web` → 2 из 3, забытые `outputs` (hit, но `dist` не возвращается).
  Лаба (13 шагов) прогнана целиком. Nx и удалённый кеш — только описание (не запускались, в тексте помечено). Использованы Flow, CodeSteps (в браузере не
  открывал). Тесты (115 по модулю), typecheck, MDX зелёные. Модуль 23 не закоммичен: осталось 04.
- 04-publishing ✅ (3 задачи + 3 квиза + 🧪 лаба: parseChangeset J, planRelease M, 🔧 createRegistry S).
  Отличия от плана: `planRelease` считает каскад по правилам настоящих changesets 3.0.3 (patch потребителю, если новая версия не подходит под запись;
  `workspace:*` всегда, `workspace:^`/`~` как `^`/`~` от текущей версии; `devDependencies` и приватные пакеты не поднимаются) — сверена с `changeset status`
  на 74 случайных графах, все совпали; fixed/linked/pre — только в тексте (таблицы из реальных запусков). `createRegistry` включает теги, запрет перезаписи,
  защиту `latest` от отката, непринимаемые имена тегов (`v1`), unpublish с «сгоревшим» номером, токены и install. Выводы в тексте и лабе — из реальных запусков
  (Node 24, npm 11.17, Verdaccio 6.11.1, @changesets/cli 3.0.3, pnpm 10.34): ошибки публикации, dist-tags, `^1.1.0-beta.1` при `@next`, `@scope:registry=`,
  `file:`-зависимость, `publish` без `pnpm install` падает, pre-режим. Находки: `changeset init` в v3 интерактивный (лаба создаёт `config.json` сама);
  приватные пакеты по умолчанию версий не получают. Не проверялось (помечено в тексте): публичный npmjs.com (`--access public`, 72 часа на unpublish),
  provenance и trusted publishing, GitHub Action, semantic-release. Тесты (148 по модулю), typecheck, MDX зелёные. Модуль 23 закоммичен.

**Иллюстрации (2026-12-01):** в теории уроков 01–04 стоит запись прогона лабы `TerminalReplay`. 02 — `ModuleGraphViz`
в режиме `sideeffects` перед `sideEffectsQuiz` (библиотека `ui-kit`: поля нет / `false` / `["*.css"]`, «кнопка без стилей»).
`DepTreeViz` (Opus, 2026-12-01, `src/components/viz/deptree/`): 01 — `semver` перед `satisfiesExercise` (поле для своего
диапазона, границы каждой части, ★ наивысшая), `install` перед `installExercise` (три набора из тестов задачи, очередь,
поиск вверх по папкам, решение «поднять / переиспользовать / вложить», диск), `pnpm` перед абзацем про Yarn (npm против
pnpm на `debug`/`ms`, phantom), `peers` перед абзацем «pnpm ведёт себя похоже» (ERESOLVE как в уроке); 03 — `waves`
перед `topoOrderExercise` (ромб, цикл `core → app`), `affected` перед `affectedExercise` (файлы из таблицы урока),
`cache` перед «Turborepo в двух словах» (хеши `2b6b81ab`…`a6367d7b` как в таблице, падение `ui`). 04 (теги) — не делался.
