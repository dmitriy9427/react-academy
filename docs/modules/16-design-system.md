# Модуль 16 — дизайн-система (`content/16-design-system/`)

Документ для передачи между сессиями: что задумано в каждом уроке, какие задачи, статус. Общие правила — в
[../PROGRESS.md](../PROGRESS.md). Каждая задача — с `walkthrough` (обязателен для 09–16). Уроки начинаются с раздела
«О чём урок и зачем» ([../TEMPLATE.md](../TEMPLATE.md)).

Визуализации: `src/components/viz/ds/` — TokenPlayground (урок 01: три слоя токенов, темы, cva-кнопка и слияние
классов), ExportsResolver и ReleasePlan (урок 02), стили `src/styles/viz-ds.css`. Плюс общие CodeSteps, Flow.

Статусы: ⬜ не начато · 🟡 в работе · ✅ готово и проверено (`npx vitest run content -t "16-design-system"`).

Связь с прошлыми уроками: `as`/`asChild` и Slot уже были в [09/03](../../content/09-patterns/03-polymorphic.mdx) —
здесь только ссылка; контраст — в [15/02](../../content/15-a11y/02-focus-live.mdx); каскад и специфичность — модуль 03.

## 01-tokens-variants — токены, темы, варианты (S, ~60 мин)

Зачем: почему «просто CSS» расползается (50 оттенков синего, тёмная тема переписывает всё). Три слоя токенов:
примитивы → семантика → компонентные (Flow, TokenPlayground). Ссылки между токенами (формат W3C Design Tokens,
`{gray.900}`), сборка в CSS-переменные (Style Dictionary). Темы: переопределение семантического слоя на
`[data-theme]`, `prefers-color-scheme`, `color-scheme`, `light-dark()`, без мигания (скрипт до гидрации). Варианты
компонента: cva — base, variants, compoundVariants, defaultVariants; типы вариантов из конфига; конфликт классов
Tailwind и `cn = twMerge(clsx(...))`.

| Задача | Тип | Что проверяет |
|---|---|---|
| `resolveTokens` | js, S, 🔧 | ссылки `{a.b}` по цепочке, ссылки внутри строки (`1px solid {color.border}`), неизвестная ссылка и цикл — ошибка с путём |
| `toCssVars` | js, M | токены → CSS: имя `--color-fg`, ссылка → `var(--gray-900)`, темы — блоки `:root` и `[data-theme="dark"]` только с отличиями |
| `themeQuiz` | quiz, M | почему тёмная тема переопределяет семантику, а не примитивы и не компоненты |
| `cva` | js, S, 🔧 | base, variants, boolean-варианты `'true'/'false'`, defaultVariants, `null` выключает, compoundVariants (в т.ч. массив значений), `class`/`className` |
| `mergeClasses` | js, M | мини-twMerge: последний класс группы побеждает, модификаторы (`hover:`) — отдельные группы, неизвестные классы сохраняются |
| `variantProps` | types, S | `VariantProps<typeof config>`: ключи вариантов опциональны, `'true'|'false'` → boolean, плюс `null` |

## 02-storybook-publish — Storybook и публикация (S, ~55 мин)

Storybook: CSF3 (meta, stories, args, argTypes), play-функции как тесты, a11y-аддон, визуальная регрессия.
Публикация пакета: `exports` и условия (ExportsResolver), ESM/CJS, `types`, `sideEffects`, peerDependencies, сборка
(tsup/Vite library mode). Версии: semver, changesets (ReleasePlan), breaking changes и codemods (jscodeshift).

| Задача | Тип | Что проверяет |
|---|---|---|
| `resolveExports` | js, S, 🔧 | разрешение `exports`: подпути, `*`-шаблоны, условия по порядку объекта (import/require/types/default), null — запрет |
| `bumpPlan` | js, S, 🔧 | план релиза changesets: максимальный bump, зависимые пакеты (patch при обновлении зависимости), peer → major |
| `storyPlay` | react, M | play-функция истории как тест: userEvent + expect по роли |
| `codemod` | js, S | мини-codemod на строках/regexp: переименование пропа `variant` → `intent` только у импорта из пакета |
| `semverQuiz` | quiz, M | что ломает потребителей: новый required-проп, смена peer-диапазона, новый экспорт |

## Статус

- 01-tokens-variants ✅ (6 задач по плану, 24 проверки зелёные; TokenPlayground проверен в браузере: кнопки работают,
  ошибок нет, на 375px нет горизонтальной прокрутки). Отличия от плана: в задаче `mergeClasses` функция называется `cn`,
  `GROUPS` и `groupOf` даны в заготовке; CodeSteps «как браузер вычисляет color кнопки»; Callout про мигание темы.
- 02-storybook-publish ✅ (5 задач + 2 квиза: resolveExports, bumpPlan, storyPlay, codemod, exportsQuiz, semverQuiz; тесты, typecheck, MDX зелёные). Отличие от плана: в storyPlay play получает `{args, canvas, userEvent, expect}` (canvas = screen).
- Подключение viz/ds (`main.tsx`, `mdx-components.tsx`) ✅ (все три визуализации и `viz-ds.css`)
- Коммит модуля ✅

## Этап 5 — доработка под собеседования (план Opus, 2026-11-08)

Уроки по шаблону (1 500–1 600 слов). Довести до глубины 42 (примеры токенов на числах, темы, сравнение cva /
Tailwind Variants / CSS Modules) и добавить «На собеседовании»:
- **01-tokens-variants** ⬜: вопросы «как устроить токены дизайн-системы», «как сделать темы», «как не сломать
  стили при обновлении библиотеки».
- **02-storybook-publish** ⬜: вопросы «как версионировать библиотеку компонентов», «как выкатить ломающее
  изменение», «зачем Storybook».
