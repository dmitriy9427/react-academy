# Модуль 03 — HTML и CSS (`content/03-css/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «03». В модуле почти нет `exercise` — их нужно добавить: задачи-модели на
JS (специфичность, каскад, раскладка flex на числах) и задачи в среде `react` с проверкой стилей через
`getComputedStyle` (что работает в тестовой среде — проверить запуском; не работает → `Playground` и квиз, запрос
Opus). Готовые визуализации: `Specificity`, `StackingViz`, `LayoutPlayground`, `Playground` (`env: 'react'`).

Статусы: ⬜ · 🟡 · ✅.

## 01-cascade — каскад, специфичность, слои (M) ✅

Добавить: алгоритм каскада по шагам (происхождение и важность → слои → специфичность → порядок) таблицей на одном
примере с 5 правилами; специфичность как тройка (a, b, c), `:is`/`:where`/`:not`; `!important` и почему он
переворачивает слои; `@layer` для подключения библиотек; наследование и `inherit`/`initial`/`unset`/`revert`;
вычисленное значение против использованного.
Есть: `cascadeOrder`, `layersQuiz`, `inheritQuiz`, `specificity`.
Новые: `winningRule` (js, S, 🔧 — по списку правил и элементу выбрать победившее значение с учётом слоёв и
`!important`), `whereReset` (quiz, M), `overrideBug` (quiz, M, 🐞 — стиль библиотеки не перебивается).
Собеседование: «как считается специфичность», «что такое каскад», «зачем `@layer`», «почему `!important` — плохо».

**Статус (2026-11-11, Sonnet): 🟢.** Переписан целиком: «О чём урок и зачем», алгоритм каскада + разбор пяти правил таблицами, специфичность на числах, `:is/:not/:has/:where`, `!important`, `@layer` (в т. ч. `@import ... layer()`), наследование и четыре ключевых слова, 5 вопросов «На собеседовании», Cheatsheet. ⚒: детали специфичности, вложенные слои и `revert-layer`, declared/computed/used (`getComputedStyle`). Задачи: `cascadeOrder` (J), `specificity` (M, добавлены walkthrough/mistakes), 🔧 `winningRule` (S, мини-каскад), `whereReset` (M), 🐞 `overrideBug` (M), `layersQuiz`, `inheritQuiz`, playground `cascadeLive` (react). Все выводы про слои, `!important`, inline, `:is/:not/:has/:where`, `unset/revert/revert-layer` проверены 35 тестами в настоящем Chrome. Мутации 16/19 (3 выживших эквивалентны). React-задач с `getComputedStyle` нет: тесты идут в happy-dom, где `@layer` не работает.
**Сверено (Opus 2026-11-11, волна 4: → ✅):** `:nth-child(1 of .a.b.c)` (0,4,0) побеждает более поздний `.a.b.c` (0,3,0) в Chromium — вес `of S` учитывается; поддержка `@layer` (Chrome 99, Firefox 97, Safari 15.4 — 2022) дописана в урок. Запросов визуализаций нет.

## 02-layout [Opus] — box model, flexbox, grid (J→M) ✅

Добавить: box model и `box-sizing`, схлопывание отступов; flex: главная и поперечная оси, алгоритм распределения
свободного места (`flex-grow`/`shrink`/`basis`) на числах — таблица «контейнер 600px, три элемента»; почему
`min-width: auto` мешает сжатию; grid: треки, `fr` на числах, `minmax`, `auto-fit` против `auto-fill`, именованные
области, subgrid; когда flex, когда grid.
Есть: `flexOne`, `minWidth`, `flexOrGrid`, `holyGrail`.
Новые: `flexDistribute` (js, S, 🔧 — размеры flex-элементов по grow/shrink/basis), `frTracks` (js, M — размеры
треков `1fr 2fr 100px`), `centerQuiz` (quiz, J — способы центрирования), `overflowBug` (quiz, M, 🐞 — текст
распирает flex-элемент).
Собеседование: «как отцентрировать элемент» (4 способа), «flex против grid», «что значит `flex: 1`», «`auto-fit`
против `auto-fill`».

**Статус (2026-11-11, Opus): ✅.** Переписан целиком (~3 800 слов текста, 60 мин): «О чём урок и зачем», box model
таблицей (200/20/5/10 в обеих моделях), схлопывание margin (соседи, родитель–ребёнок, чем остановить), оси flex и
выравнивание, `margin: auto`, распределение места таблицами (рост 600px, сжатие 300px с весом shrink × basis,
заморозка на min-width), сокращения `flex` таблицей из `getComputedStyle`, `min-width: auto` (чат, 614px),
grid: линии, `fr` таблицей (710px), `minmax` с повтором, ловушка `1fr = minmax(auto, 1fr)`, auto-fill/auto-fit на
числах с gap, именованные области (`holyGrail`), центрирование таблицей, flex или grid, 6 вопросов «На
собеседовании», Cheatsheet. ⚒: отрицательные margin, `order` и доступность, сумма grow < 1, subgrid и
min/max/fit-content. Задачи: `boxWidths` (J, id `box-widths`), `frTracksEx` (M, id `fr-tracks`), 🔧 `flexDistribute`
(S, id `flex-distribute`, последний тест — наборы, измеренные в Chrome), квизы `flexOne` (+вариант `flex: auto`),
`minWidth`, `flexOrGrid`, новые `centerQuiz` (J), `autoFitQuiz` (M, id `auto-fit-fill`), 🐞 `overflowBug` (M, id
`grid-overflow-bug` — `pre` в колонке `1fr`; вместо flex-варианта, который уже покрыт `minWidth`); playground
`holyGrail`. Мутации: `boxWidths` 9/9, `frTracksEx` 19/20, `flexDistribute` 27/30 (выжившие эквивалентны: `<` → `<=`
на равенстве, условие суммы множителей < 1 при сумме ≥ 1).
Визуализация `FlexDistributeViz` (`src/components/viz/css/`, модель `flex.ts` с тестами `flex.test.ts`, CSS
`viz-css.css`): пресеты из таблиц урока, ползунки basis/min-width, grow/shrink, таблица расчёта, раунды заморозки,
полосы «по формуле» и настоящий `display: flex` с измеренными ширинами (✓ при совпадении). Модель `distributeFlex`
и `frTracks` сверена с Chromium 156 (playwright) на 700 случайных наборах — расхождение ≤ 1/64 px; все числа и
утверждения урока о поведении (box-sizing, схлопывание, `flex`-сокращения, min-width, `1fr`, auto-fill/auto-fit,
4 способа центрирования, `span` без width) проверены запуском в Chromium. Проверено мышью в браузере, 375 px без
переполнения.
**Не сверено:** «subgrid во всех основных браузерах с 2023 года» и «flexbox — 2012–2015 годы» — по памяти; поведение в
Firefox/Safari не запускалось (только Chromium).

## 03-stacking — позиционирование и stacking context (M) ⬜

Добавить: `position` таблицей (относительно чего, остаётся ли в потоке); `sticky` и почему он не работает
(`overflow` у предка, нет высоты); порядок наложения внутри контекста (7 слоёв); что создаёт stacking context —
полный список; почему `z-index: 9999` не помогает (StackingViz); BFC — что создаёт и что решает (обтекание,
схлопывание отступов); порталы для модалок (отсылка к 09/04).
Есть: `createsContext`, `stickyQuiz`, `portalQuiz` (только квизы).
Новые: `stackOrder` (js, S, 🔧 — по дереву элементов с `position`/`z-index`/`opacity` вернуть порядок отрисовки),
`createsContextFn` (js, M — создаёт ли элемент контекст по его стилям), `modalBehindBug` (quiz, M, 🐞).
Собеседование: «почему не работает `z-index`», «что такое stacking context», «почему не работает `sticky`», «что
такое BFC».

## 04-modern — современный CSS (S) ⬜

Добавить: `:has()` с 3 практическими примерами; container queries против media; `clamp()` для fluid-типографики
— вывод формулы на числах (от 16px при 320 до 24px при 1280); nesting, `@scope`; anchor positioning; scroll-driven
анимации и View Transitions (коротко, отсылка к 33); поддержка браузерами и `@supports`.
Есть: `hasDemo`, `containerDemo`, `containerQuiz`, `viewTransitionQuiz`.
Новые: `fluidClamp` (js, M — вычислить `clamp(...)` по двум точкам), `hasQuiz` (quiz, M), `containerBug` (quiz, M,
🐞 — нет `container-type`).
Собеседование: «что такое container queries», «как сделать fluid-типографику», «что нового в CSS за последние
годы».

## 05-responsive-theming [Opus] — адаптивность и темы (M) ⬜ новый урок

Mobile-first, точки перелома, `media` по возможностям (`hover`, `prefers-reduced-motion`,
`prefers-color-scheme`); единицы (`rem`, `em`, `vw`, `dvh` и проблема `100vh` на мобильных), логические свойства
(`margin-inline`) и RTL; адаптивные картинки (`srcset`, `sizes` на числах, `picture`); CSS-переменные как API
компонента, темизация и dark mode без мигания (отсылка к 16/01).
Задачи: `pickSrcset` (js, S, 🔧 — какую картинку выберет браузер по `srcset`/`sizes`/DPR), `remToPx` (js, J),
`themeVars` (react, M — переключение темы через переменные), `vhBug` (quiz, M, 🐞).
Собеседование: «как сделать адаптивную вёрстку», «`rem` против `em`», «как сделать тёмную тему», «`srcset` и
`sizes`».

## 06-styles-architecture — архитектура стилей и производительность CSS (S) ⬜ новый урок

BEM, CSS Modules (как генерируются имена), utility-first (Tailwind: как работает JIT, `@apply`), CSS-in-JS runtime
(styled-components, emotion — цена в рантайме, проблема с RSC) против zero-runtime (vanilla-extract, Linaria,
Panda) — таблица компромиссов; производительность CSS: селекторы, `contain`, `content-visibility`, `will-change`
(отсылка к 00/05); критический CSS.
Задачи: `cssModulesHash` (js, M — модель генерации имён и `composes`), `bemValidate` (js, J), `stylesChoice`
(quiz, S), `runtimeCssCost` (quiz, M, 🐞 — стили создаются при каждом рендере).
Собеседование: «какой подход к стилям выбрал бы и почему», «CSS Modules против Tailwind против CSS-in-JS», «что
такое `content-visibility`».

## Запросы визуализаций

- ~~02: распределение свободного места во flex~~ ✅ `FlexDistributeViz` (2026-11-11).
- 05: выбор картинки по `srcset`/`sizes` (ширина окна, DPR → какой файл).
