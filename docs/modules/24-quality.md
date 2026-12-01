# Модуль 24 — качество кода (`content/24-quality/`)

Документ для передачи между сессиями. Общие правила — в [../PROGRESS.md](../PROGRESS.md), формат —
[../TEMPLATE.md](../TEMPLATE.md). Среда задач — `js` (мини-форматтер, разрешение конфигов, мини-линтер на дереве, мини-codemod —
обычный JS на строках, объектах и вложенных деревьях). Новых визуализаций нет: `Flow`, `CodeSteps`, таблицы. Лаба 🧪 — по одной
на урок, в дополнение к задачам-моделям (ESLint, Prettier, Biome, husky, lint-staged, commitlint, jscodeshift в своём
терминале). Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "24-quality"`).

Сквозная нить: **автоматика берёт на себя всё механическое, чтобы люди спорили о смысле.** 01 — три слоя защиты (редактор → хук
перед коммитом → CI) и их конфигурация; 02 открывает, как линтер *видит* код (дерево, AST), и пишет своё правило; 03 использует то же
дерево, чтобы *менять* код массово (codemod); 04 — единственная часть, которую нельзя автоматизировать: человеческое ревью.
Ссылаться на модули 22–23: сборка и Vite — [22](/learn/22-bundlers/01-why-bundling), `affected` и кеш задач (lint в CI только по
затронутым пакетам) — [23/03](/learn/23-packages/03-monorepo), changesets — [23/04](/learn/23-packages/04-publishing). Разбор и
классификацию комментариев ревью **не дублировать**: `classifyComment` уже есть в [51/02](/learn/51-senior-skills/02-debt-review).

## 01-linters-formatters-hooks — Линтеры, форматтеры и хуки (M, ~85 мин) ✅
Проблема: спор о запятых в ревью, `console.log` в проде, «у меня форматируется иначе», коммит `fixed stuff`. Линтер против форматтера
(ловит ошибки vs. печатает по единым правилам); ESLint flat config (массив объектов, `files`/`ignores`, порядок, `--fix`, severity);
Prettier (печатает из дерева, а не правит текст; `printWidth`, группа «влезло/не влезло»); их конфликт и `eslint-config-prettier`; Biome
как «всё в одном»; три слоя защиты: редактор, хук `pre-commit` (husky + lint-staged), CI; commitlint и Conventional Commits.

| Задача | Тип | Что проверяет |
|---|---|---|
| `normalizeRule` | js, J | запись правила ESLint (`'warn'`, `1`, `['error', {…}]`) → `[уровень, …настройки]` |
| `resolveConfig` | js, M | flat config: глобальные/локальные ignores (папки!), порядок, severity без опций сохраняет опции, вердикт `no-config` |
| 🔧 `formatJson` | js, S | мини-Prettier: «влезает — одной строкой, иначе по строке на элемент», запятая и ключ в ширине, числа заливкой, матрица столбиком |
| `lintStagedPlan` | js, M | какие команды и с какими файлами запустит lint-staged (`*.js` без `/` — по имени в любой папке, функция — без дописывания файлов) |
| `parseCommit` | js, J | разбор `type(scope)!: subject`, `BREAKING CHANGE:` |
| `lintCommit` | js, M | правила `config-conventional` (type-enum/case, subject-case/full-stop, длина, trim, `body-leading-blank` — предупреждение) |
| 3 квиза | quiz | линтер или форматтер; порядок объектов и `eslint-config-prettier`; `--no-verify` и CI |
| 🧪 лаба | lab | 15 шагов: Prettier → ESLint → конфликт → eslint-config-prettier → скрипты → husky + lint-staged → commitlint → `--no-verify` → Biome |

## 02-ast-eslint-rule — AST и своё правило ESLint (S, ~80 мин) ✅
Что такое AST (дерево разбора), токены и дерево, виды узлов ESTree (`Identifier`, `CallExpression`, `MemberExpression`), обход «в глубину»,
вход и выход (`:exit`). Правило ESLint = объект `{ meta, create(context) }`; `context.report`, `messageId`/`data`, `fix` (fixer), как ESLint применяет
правки (диапазоны, пересечения, повторные проходы). Тестирование правил (`RuleTester`), плагин и flat config, выбор «селектор или плагин или codemod».

| Задача | Тип | Что проверяет |
|---|---|---|
| `walk` | js, J | обход в глубину: узел → дети по порядку полей, `parent`, пропуск `loc`/`range`/`null`/`parent` |
| `findCalls` (+ `calleeName`) | js, M | имя вызова из `callee`: `a.b.c`, `console['log']`, `console?.log`; `null`, если имя неизвестно |
| 🔧 `createLinter` | js, S | мини-ESLint: `create`, подписки и `:exit`, `parent` до вызова правил, `report` (messageId, data, позиции), `fix`, сортировка |
| `noConsole` | js, M | своё правило с настройкой `allow`, через мини-линтер |
| `applyFixes` | js, M | один проход `--fix`: сортировка, пропуск пересекающихся и касающихся правок, остаток |
| `preferDot` | js, M | правило с автоисправлением `obj['name']` → `obj.name` |
| 3 квиза | quiz | комментарий/строка не вызов; порядок входа/выхода; итог `--fix` для `g['h']['i']` |
| 🧪 лаба | lab | 16 шагов: `tree.mjs` (espree) → плагин с правилом → flat config → `fix` в сообщениях → `--fix` → вложенный случай → `RuleTester` (и намеренный сбой) → `no-restricted-syntax` и его предел |

## 03-codemods — Codemods: массовые миграции (S, ~70 мин) ✅
Зачем codemod вместо поиска-замены и `eslint --fix`; четыре шага (разобрать → найти → изменить → напечатать) и три способа напечатать результат
(правки по диапазонам, перепечатка дерева, recast); jscodeshift (`transform(file, api, options)`, коллекции, пути, флаги, итог `ok/unmodified/skipped/errors`,
парсеры двух семейств); мини-jscodeshift; миграция импорта и вызовов; идемпотентность; безопасная выкатка (dry-run, diff, по пакетам, форматтер отдельно);
codemod против правила с `fix`.

| Задача | Тип | Что проверяет |
|---|---|---|
| `listImports` | js, J | `ImportDeclaration` → `{ source, imported, local }`: default/named/alias/namespace/без имён |
| 🔧 `createCodemodRunner` | js, S | мини-jscodeshift: коллекции (`find`/`filter`/`replaceWith`/`remove`/`toSource`), `j(текст)`/`j(узел)`, журнал правок, проходы до неизменности, лимит 10 |
| `renameImport` | js, M | codemod-фабрика: алиас, чужой пакет, `obj.Btn`, ключи, `computed`, сокращённое `{ Btn }` → `{ Btn: Button }` |
| `replaceCalls` | js, M | `oldApi(a, b)` → `newApi({ a, b })`: короткие ключи, `calleeName`, пропуск лишних аргументов и spread, вложенные вызовы |
| 3 квиза | quiz | идемпотентность (`api.api.fetchUser`); codemod + запрет правилом; выкатка по пакетам |
| 🧪 лаба | lab | 11 шагов: jscodeshift 17.4, проект из шести файлов, наивная замена, TS и парсер, dry-run и `--ignore-pattern`, diff, второй запуск, вложенные вызовы, Prettier, неидемпотентный codemod |

## 04-code-review — Код-ревью (S, ~60 мин) ✅
Что ревью ловит, а что нет (таблица слоёв защиты); чек-лист в порядке «дорогое раньше дешёвого» (0 готов ли PR к чтению, 1 зачем, 2 дизайн, 3 корректность, 4 тесты, 5 читаемость, 6 мелочи — автоматике) с
разбором реального diff; размер PR (механическое отдельно, подготовительный рефакторинг, пакеты, стопка веток, флаг); алгоритм разбиения; фидбэк (ссылка на 51/02 — метки и тон не дублируются);
шаблон PR; CODEOWNERS (последнее правило побеждает, правило без владельцев сбрасывает, дыры); правила защиты ветки (не проверялись); очередь ревью со сроком ответа (SLA).

| Задача | Тип | Что проверяет |
|---|---|---|
| `fileKind` | js, J | вид файла по пути: generated → test → docs → config → source → other, первое совпадение побеждает |
| `reviewChecklist` | js, M | коды проблем бота (`ci-failing`, `no-description`, `no-link`, `too-big`, `no-tests`), вердикт `return`/`comment`/`read`; тип коммита из заголовка; generated не считается |
| `splitPr` | js, M | генерируемое вне плана, механическое — первая группа, единицы (`apps/x`, `packages/x`, папка, `.`), порядок по зависимостям, жадная упаковка под лимит, `oversized`, цикл |
| `ownersFor` | js, M | CODEOWNERS: комментарии, последнее правило побеждает, пустое правило сбрасывает, `*`, `*.md` на любой глубине, `/` в начале и конце, `**`, `?` |
| 🔧 `createReviewQueue` | js, S | `open` (обязательные = владельцы без автора), `approve`/`requestChanges`, `push` (сброс одобрений, часы заново), `status`, `merge`, `overdue` (строго > SLA), `next` |
| 3 квиза | quiz | что делать с красным PR на 1100 строк; порядок в CODEOWNERS; форматирование + багфикс |
| 🧪 лаба | lab | 12 шагов: репозиторий → большой коммит → `--stat/--shortstat/--numstat` → вопрос → `plan.mjs` (ваш splitPr) → стопка из трёх веток → проверка → CODEOWNERS и `owners.mjs` → `*` первой строкой → `blame` до и после `.git-blame-ignore-revs` → вопрос «что не проверили» |

## Статус

- 01-linters-formatters-hooks ✅ (6 задач + 3 квиза + 🧪 лаба: normalizeRule J, resolveConfig M, 🔧 formatJson S, lintStagedPlan M, parseCommit J, lintCommit M).
  Отличия от плана: `parseCommit` и `lintCommit` разделены (J + M); добавлены `normalizeRule` (J, ступенька к `resolveConfig`) и `lintStagedPlan` (M). Все четыре модели
  сверены с настоящими инструментами скриптом на случайных данных (все совпали): `resolveConfig` — с ESLint 10.14 `calculateConfigForFile` (12 600 пар «конфиг–файл»),
  `formatJson` — с Prettier 3.9 `--parser json` (3 000 значений), `lintStagedPlan` — с picomatch (теми же опциями, что у lint-staged 17.6; 959 пар), `lintCommit` —
  с `@commitlint/lint` + `config-conventional` 21 (3 000 сообщений). Находки при сверке: универсальные шаблоны `files` — `*` и всё, что оканчивается на `/*` или `/**`
  (не только `**/*`); глобальный `ignores` смотрит и на папки (`src/*` скрывает `src/x/y.js`), локальный — только на путь файла, `dir/` в локальном ничего не значит;
  ESLint дописывает умолчания правил (`eqeqeq: 'warn'` → `[1, 'always']`, `no-console: 'error'` → `[2, {}]`) — модель их не знает, тесты такие правила не используют;
  `config-conventional` НЕ содержит `scope-case`; `subject-full-stop` смотрит на заголовок и прощает `...`; служебные коммиты проверяются по `trimEnd()` и регулярке
  из `@commitlint/is-ignored`. Находка лабы: `lint-staged` передаёт ESLint файлы из `ignores` → предупреждение «File ignored…» → `--max-warnings 0` роняет коммит;
  нужен `--no-warn-ignored`. Выводы в тексте и лабе — из реальных запусков (Node 24, npm 11, ESLint 10.14, Prettier 3.9.10, husky 9.1.7, lint-staged 17.6.0,
  commitlint 21, typescript-eslint 8.72, Biome 2.6.4). Не проверялось (помечено в тексте): `@eslint/config-inspector`, `eslint-plugin-prettier`, `@stylistic`,
  GitHub Actions-файл, semantic-release/release-please, скорость Biome на больших репозиториях, плагины Biome (GritQL). Использованы Flow, CodeSteps (в браузере не
  открывал). Тесты (49 по модулю), typecheck, MDX зелёные. Модуль 24 не закоммичен: осталось 02–04.

- 02-ast-eslint-rule ✅ (6 задач + 3 квиза + 🧪 лаба: walk J, findCalls M, 🔧 createLinter S, noConsole M, applyFixes M, preferDot M).
  Отличия от плана: `findNodes`/`countNodes` заменены на `findCalls` (+ `calleeName`) — ближе к задаче правил; добавлены `noConsole`, `applyFixes`, `preferDot`. Парсера в песочнице нет,
  поэтому деревья в тестах — готовые вызовы `N(тип, [от, до], [строка, колонка, строка_конца, колонка_конца], {поля})`, снятые настоящим espree 11.2 скриптом
  [snippets/ast-fixtures-gen.mjs](../snippets/ast-fixtures-gen.mjs). Решения `createLinter`, `noConsole`, `preferDot`, `applyFixes` сверены с настоящим ESLint 10.14
  (`Linter` + внутренний `SourceCodeFixer`) на 1474 случайных программах: 3673 сообщения, из них 2343 с правкой (290 отложены как пересекающиеся) — всё совпало,
  включая сортировку, `endLine`/`endColumn`, `messageId`, `fix`. Находки: правки, которые только **касаются** (конец == начало), ESLint считает пересекающимися и откладывает
  до следующего прохода (`g['h']['i']` → за проход `g.h['i']`, итог `g.h.i`; максимум 10 проходов); `node.parent` проставлен ДО вызова первого правила (двухфазный обход:
  очередь событий, потом диспетчер); в ESLint 10 нет `context.getSourceCode()`/`getSource()`, есть `context.sourceCode`; в сообщениях ESLint 10 нет `nodeType`;
  `Program` в настоящем ESLint несёт ещё `comments`/`tokens`; порядок детей берётся из `visitorKeys`, а не из порядка полей (`@typescript-eslint/parser` 8.72 отдаёт `arguments`
  раньше `callee`); `RuleTester`: `output` обязателен для чинящего правила, для нечинящего можно опустить или `null`; без глобальных `describe`/`it` он работает «сам по себе»;
  селектор `[callee.property.name='log']` не ловит `console['log']()` (в скобках свойство — `Literal`, имя в `value`); форматтер stylish убирает точку в конце сообщения.
  Выводы в тексте и лабе — из реальных запусков (Node 24, npm 11, ESLint 10.14, espree 11.2, typescript-eslint parser 8.72). Не проверялось (помечено в тексте): astexplorer.net,
  запуск `RuleTester` под Jest/Vitest/Mocha, механика `suggest`, анализ областей видимости, правила с информацией о типах. Использованы Flow, CodeSteps (в браузере не открывал).
  Тесты (98 по модулю), typecheck, MDX зелёные. Модуль 24 не закоммичен: осталось 03–04.

- 03-codemods ✅ (4 задачи + 3 квиза + 🧪 лаба: listImports J, 🔧 createCodemodRunner S, renameImport M, replaceCalls M).
  Отличия от плана: добавлена `listImports` (J, ступенька); порядок — раннер раньше миграций (эталонный раннер подставляется в тесты `renameImport`/`replaceCalls`,
  поэтому задачи независимы); миграции — фабрики `transform(file, api)` в стиле jscodeshift, запускаются мини-раннером. Раннер принимает `parse(текст) → дерево`; тесты находят
  дерево по тексту файла (`reg(текст, () => дерево)`), деревья всех промежуточных текстов проходов снял скрипт [snippets/codemod-fixtures-gen.cjs](../snippets/codemod-fixtures-gen.cjs).
  `replaceWith` в модели получает ТЕКСТ (у настоящего — узел); пересекающиеся и касающиеся правки откладываются (`applyEdits` = `applyFixes` из 24/02), вложенное доделывается следующим проходом.
  Сверка: `renameImport` и `replaceCalls` переписаны как настоящие трансформации jscodeshift 17.4 (парсер `tsx`) и сравнены с моделью на 800 случайных программах (по 400; 564 изменились)
  по деревьям (не по тексту): расхождений нет. Находки: `jscodeshift` итог — `ok` (текст изменился), `unmodified` (вернули тот же текст), `skipped` (`undefined` и `null`), `errors`;
  `file = { path, source }`, `api = { j, jscodeshift, stats, report }`, `options` = все флаги CLI (свои и встроенные); расширения по умолчанию `cjs,es,es6,js,jsx,mjs,ts,tsx`;
  `--ignore-pattern` убирает файлы из счётчика «Processing N files»; парсеры `babel`/`flow` дают ESTree (`Literal`, `Property`, `ChainExpression`), `babylon`/`ts`/`tsx` — Babel AST
  (`StringLiteral`, `ObjectProperty`, `OptionalCallExpression`); наивное `Identifier.name = 'Button'` ломает `theme.Btn` и меняет ключ в `{ Btn }`; recast перепечатал
  `return   Btn  }` как `return Button;  }` (изменённый оператор — по своим правилам, остальное — как было); новый объект `{ id, opts }` recast печатает в несколько строк;
  настоящий jscodeshift на `fetchUser(fetchUser(id), opts)` за запуск заменил только внешний вызов (внутренний — вторым запуском, третий — `0 ok`); Prettier оставляет объект
  раскрытым, если после `{` был перевод строки, и без `--single-quote` переписывает кавычки во всех строках; неидемпотентный codemod `Identifier fetchUser → api.fetchUser` даёт
  `api.api.api.fetchUser`. Выводы в тексте и лабе — из реальных запусков (Node 24, npm 11, jscodeshift 17.4.0, recast 0.23.21, Prettier 3.9.10, espree 11.2).
  Не проверялось (помечено в тексте): ts-morph, `@next/codemod`, `@mui/codemod`, `.git-blame-ignore-revs`, код выхода `--fail-on-error`, печать всего дерева без привязки к исходнику.
  Использованы Flow, CodeSteps (в браузере не открывал). Тесты (135 по модулю), typecheck, MDX зелёные. Модуль 24 не закоммичен: осталось 04.

- 04-code-review ✅ (5 задач + 3 квиза + 🧪 лаба: fileKind J, reviewChecklist M, splitPr M, ownersFor M, 🔧 createReviewQueue S). Модуль 24 готов.
  Отличия от плана: добавлены `fileKind` (J, ступенька) и `ownersFor` (CODEOWNERS вынесен из очереди в отдельную задачу, в очереди он выдан готовым). Задачи на «данных», деревьев нет.
  Сверка: `ownersFor` (подмножество синтаксиса — как у `.gitignore`) сравнена с пакетом `ignore` 7.0.14 на 54 000 парах «шаблон–путь» (24 813 совпадений): расхождений нет.
  Реального аналога у `reviewChecklist`, `splitPr`, `createReviewQueue` нет (это логика бота и сервера), поэтому они сверены только с лабой: `splitPr` запущен в `plan.mjs` на настоящем `git diff --numstat`
  и разрезал большой коммит на три ветки; части вместе дают то же дерево файлов, что и исходная ветка, кроме генерируемого lock-файла. Находки: `git diff --shortstat` печатает строку с пробелом в начале
  (регулярки лабы — `\s+`); `git ls-files` не показывает неотслеживаемые файлы (CODEOWNERS и скрипты лабы в списке «без владельца» не появляются); `git blame --porcelain` печатает заголовок коммита
  один раз на группу строк (одна строка `summary` на две строки файла); `.git-blame-ignore-revs` + `git config blame.ignoreRevsFile` работает (до: `summary style(web)…`, после: `summary init`, git 2.50.1 Apple Git-155) —
  в `03-codemods.mdx` пометка «не проверяли» заменена на «проверено». Лаба прогнана целиком (12 шагов, Node 24.12). Не проверялось (помечено в тексте): запрос ревью по CODEOWNERS на GitHub, разбор
  шаблонов вида `docs/*` самим GitHub (в документации написано иначе, чем у `.gitignore`), правила защиты ветки (сброс одобрений, одобрение владельцев, запрет самоодобрения), шаблон PR, Actions, Danger,
  показ blame в вебе. Использованы Flow, CodeSteps (в браузере не открывал). Тесты (177 по модулю), typecheck, MDX зелёные.

**Иллюстрации (2026-12-01):** в теории уроков 01–04 стоит запись прогона лабы `TerminalReplay`.
`AstViz` (Opus, 2026-12-01, `src/components/viz/ast/`; дерево строит настоящий acorn 8.19 — основа espree, добавлен в
`dependencies`): 02 — `tree` после таблицы `const total = price * 2;` (номера символов, токены с типами espree, дерево
`поле: Тип [от,до]`, щелчок по узлу ↔ по символу, комментарии отдельным списком, `Parsing error` на `return` вне функции),
`walk` перед `walkExercise` (`a(b(1));`, вход/выход, счётчик вложенных вызовов), `selector` после таблицы селекторов (все
четыре строки таблицы; мини-esquery: тип, `[поле=…]`, регулярка, путь через точку, `.поле`, `>` и пробел), `fix` перед
`applyFixesExercise` (проходы `--fix` с `preferDot`, `lastPos`, `g['h']['i']` за три прохода); 03 — `codemod` после
«Правки на примере целиком» (роли каждого `Btn` с причиной, правки `[9,12]`/`[46,49]`/`[57,60]`, дерево до/после) и
`codemod migration="calls"` после таблицы правил `replaceCalls`. Модель повторяет эталоны задач (`preferDot`, `applyFixes`,
`renameImport`, `replaceCalls`). 04 (`PrReviewViz`) — не делался.
