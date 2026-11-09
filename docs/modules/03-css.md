# Модуль 03 — HTML и CSS (`content/03-css/`)

Переделка этапа 5. **Общие требования** — [00-web.md](00-web.md), раздел «Что требуется от переделки». Программа —
[CURRICULUM.md](../CURRICULUM.md), раздел «03». В модуле почти нет `exercise` — их нужно добавить: задачи-модели на
JS (специфичность, каскад, раскладка flex на числах) и задачи в среде `react` с проверкой стилей через
`getComputedStyle` (что работает в тестовой среде — проверить запуском; не работает → `Playground` и квиз, запрос
Opus). Готовые визуализации: `Specificity`, `StackingViz`, `LayoutPlayground`, `Playground` (`env: 'react'`).

Статусы: ⬜ · 🟡 · ✅.

## 01-cascade — каскад, специфичность, слои (M) ⬜

Добавить: алгоритм каскада по шагам (происхождение и важность → слои → специфичность → порядок) таблицей на одном
примере с 5 правилами; специфичность как тройка (a, b, c), `:is`/`:where`/`:not`; `!important` и почему он
переворачивает слои; `@layer` для подключения библиотек; наследование и `inherit`/`initial`/`unset`/`revert`;
вычисленное значение против использованного.
Есть: `cascadeOrder`, `layersQuiz`, `inheritQuiz`, `specificity`.
Новые: `winningRule` (js, S, 🔧 — по списку правил и элементу выбрать победившее значение с учётом слоёв и
`!important`), `whereReset` (quiz, M), `overrideBug` (quiz, M, 🐞 — стиль библиотеки не перебивается).
Собеседование: «как считается специфичность», «что такое каскад», «зачем `@layer`», «почему `!important` — плохо».

## 02-layout [Opus] — box model, flexbox, grid (J→M) ⬜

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

- 02: распределение свободного места во flex (ползунки grow/shrink/basis → полосы с числами).
- 05: выбор картинки по `srcset`/`sizes` (ширина окна, DPR → какой файл).
