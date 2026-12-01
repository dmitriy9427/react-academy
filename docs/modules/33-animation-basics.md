# Модуль 33 — Основы анимации в вебе (`content/33-animation-basics/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «33». Среда задач — `js`:
анимация моделируется чистыми функциями от времени (прогресс → easing → интерполяция) и движками с подставными часами
(`tick(now)` вместо `requestAnimationFrame`) — так тесты детерминированы. Живое поведение показывают визуализации
и `Playground` (`env: 'react'`, настоящий браузер в iframe). Уроки начинаются с «О чём урок и зачем».

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "33-animation"`).

Кто пишет: 01 — Opus (новая визуализация `EasingCurve`); 02, 03, 05 — Sonnet на готовой инфраструктуре
(`RenderPipeline`, `ThrashingViz`, `LongTaskViz`, `Flow`, `CodeSteps`, `EasingCurve`, `Playground`); 04 и 06 — Opus
(нужны визуализации FLIP и пружины), либо Sonnet после того, как Opus их сделает.

## 01-transitions-easing — Переходы, keyframes и easing (M, ~55 мин) ✅ Opus

Модель анимации: время → прогресс `p` → easing → значение (`lerp`). CSS transitions (свойства, что анимируется и что нет —
`height: auto`, `display`; `transitionend`; прерывание), `@keyframes` и `animation-*` (iteration-count, direction, fill-mode,
play-state), timing functions: ключевые слова, `cubic-bezier` (4 точки, x в [0, 1], y может выходить — «перелёт»), `steps()`,
`linear()`. Визуализация `EasingCurve` (тянуть ручки, пресеты, шкала времени, шарик против линейного).
Задачи: `tweenValue` (J), `stepsEasing` (J), `cubicBezier` (M, Ньютон + бисекция), `keyframeAt` (M), 🔧 `createTweener`
(S, мини-GSAP: `to`, задержка, easing, перезапись свойств, `kill`, `onComplete`) + 2 квиза.

## 02-performance — Производительность анимаций (M, ~55 мин) ✅ Sonnet

Пайплайн кадра (style → layout → paint → composite, ссылки на [00/05](/learn/00-web/05-rendering) и `RenderPipeline`),
composite-only свойства (`transform`, `opacity`, `filter`), слои и `will-change` (цена памяти, когда снимать), бюджет кадра
60/120 Гц (16,7/8,3 мс), `requestAnimationFrame` против `setTimeout`, layout thrashing в цикле анимации (`ThrashingViz`),
главный поток против compositor-потока (CSS/WAAPI на transform живут при занятом JS).
Задачи: `costOf(property)` — какие фазы запускает свойство (J), `frameBudget(hz, work)` — пропуски кадров (M),
`batchReadsWrites` — переписать цикл чтение/запись в два прохода (M), 🔧 `createRafLoop` (S: delta-time, пауза в фоне,
ограничение `dt`, отписка) + 2 квиза.

## 03-waapi — Web Animations API (M, ~50 мин) ✅ Sonnet

`element.animate(keyframes, options)`, объект `Animation` (play/pause/reverse/finish/cancel, `currentTime`, `playbackRate`,
`finished`), модель тайминга (delay, endDelay, iterations, direction, fill, iterationStart), `getAnimations()`, композиция
(`composite: 'add'`), связь с CSS-анимациями (это те же объекты). Демо в `Playground` (`env: 'react'`).
Задачи: `phaseAt` — before/active/after (J), 🔧 `timingAt(time, timing)` — номер итерации и прогресс с direction и fill
по спецификации (S), `reverseFrom` — `currentTime` при `reverse()` посреди анимации (M) + 2 квиза.

## 04-flip — FLIP-техника (M, ~55 мин) ✅ Opus (визуализация `FlipViz`)

First → Last → Invert → Play: почему анимировать layout дорого, как превратить смену раскладки в `transform`, измерение
`getBoundingClientRect`, масштаб и искажение детей (контр-масштаб), списки с перестановкой, общий элемент между экранами.
Задачи: `invertDelta(first, last)` (J), `flipPlan(firstRects, lastRects)` для списка с добавлением/удалением (M),
🔧 `createFlip` (S: снимок → изменение DOM-модели → кадры transform) + 2 квиза.

## 05-view-transitions-scroll — View Transitions и scroll-driven (M, ~55 мин) ✅ Sonnet

`document.startViewTransition` (снимки, псевдоэлементы `::view-transition-*`, `view-transition-name`, промисы `ready/finished`),
переходы между страницами (`@view-transition { navigation: auto }`), интеграция с роутером React, scroll-driven animations
(`animation-timeline: scroll()/view()`, `animation-range`), откат для старых браузеров.
Задачи: `pairTransitions(oldNames, newNames)` — какие элементы морфятся/входят/уходят (J), `viewProgress(rect, viewport,
range)` — прогресс `view()`-таймлайна (M), 🔧 `createViewTransition` — модель жизненного цикла с отменой (S) + 2 квиза.

## 06-springs-a11y — Пружины, физика и доступность (S, ~60 мин) ✅ Opus (визуализация `SpringViz`)

Пружина как ОДУ (жёсткость, затухание, масса; недо-/критическое/пере-затухание), интегрирование (явный Эйлер против
полунеявного), сохранение скорости при прерывании (почему пружины лучше длительностей), инерция и затухание для жестов,
`linear()` из пружины, 12 принципов Disney для UI, motion-токены дизайн-системы, `prefers-reduced-motion` (что убирать,
а что оставлять), вестибулярные расстройства, WCAG 2.3.3.
Задачи: `springStep` (M), `settleTime` (M), 🔧 `springToLinear` — сэмплировать пружину в строку `linear(...)` (S),
`motionPreference` — выбор варианта анимации (J) + 2 квиза.

## Статус
- 01 ✅ (Opus). Визуализация `EasingCurve` (`src/components/viz/anim/`, CSS `src/styles/viz-anim.css`) доступна для всех уроков.
  01: tweenValue (J), stepsEasing (J), cubicBezier (M), keyframeAt (M), 🔧 createTweener (S), autoHeightQuiz, fillModeQuiz,
  песочница `transitionDemo`. Отличия от плана: добавлены `@starting-style` и `transition-behavior: allow-discrete`.
- 04 ✅ (Opus). Визуализация `FlipViz` (`src/components/viz/anim/FlipViz.tsx`): режим «Список» — перестановка, добавление,
  удаление, «по шагам» с настоящими числами F/L/I/P, пунктир First и стрелки, прерывание без рывка (WAAPI); режим «Масштаб»
  (`<FlipViz mode="scale" />`) — карточка через scale и галочка «контр-масштаб детей». Доступна для 05 (View Transitions).
  04: flipLayoutQuiz, invertDelta (J), flipPlan (M), counterScaleQuiz, counterScale (M, кадры WAAPI), 🔧 createFlip (S,
  прерывание), песочница `flipListDemo` (useFlip на useLayoutEffect, список/сетка). Отличия от плана: добавлена задача
  `counterScale`; общий элемент между экранами — раздел теории без задачи (задача на пары — в 05 `pairTransitions`).
- 06 ✅ (Opus). Визуализация `SpringViz` (`src/components/viz/anim/SpringViz.tsx`, модель `spring.ts` + тест): режим
  «Параметры» — ползунки k/c/m, пресеты, ζ и режим, перелёт, время покоя, точное решение против явного/полунеявного
  Эйлера на шаге 1/120…1/15, шарик в rAF рядом с той же пружиной в CSS `linear()`; режим «Прерывание»
  (`<SpringViz mode="interrupt" />`) — пружина против 600 мс tween, график положения за 3 с (угол против плавного изгиба).
  06: massQuiz, eulerQuiz, springStepEx (M, + подшаги `advance`), settleTimeEx (M), springToLinearEx (M), 🔧 createSpring
  (S, смена цели без потери скорости, `jump`), reducedMotionQuiz, motionPreference (J), песочница `springDemo` (useSpring
  на рефе + useReducedMotion). Отличия от плана: `springToLinear` — M, а 🔧 S — `createSpring` (ядро useSpring);
  добавлены параметры duration/bounce, инерция и проекция жестов (теория без задачи), третий квиз.
- 02 ✅ (Sonnet). Визуализации: RenderPipeline, LongTaskViz, ThrashingViz. 02: willChangeQuiz, compositorQuiz, costOf (J), frameBudget (M),
  batchReadsWrites (M, kind bug), 🔧 createRafLoop (S, инъекция raf/caf, dt, maxDt, пауза в фоне), песочница `perfDemo`
  (transform против left при блокировке потока). Отличия от плана: нет; на rAF/delta-time ссылка на 06. Визуализации в браузере не открывал.
- 03 ✅ (Sonnet). 03: fillForwardsQuiz, finishedRejectQuiz, phaseAt (J), reverseFrom (M), 🔧 timingAt (S, фазы, fill, direction, iterationStart), песочница `waapiDemo` (play/pause/reverse/playbackRate, getAnimations). Отличия от плана: добавлена `reverseFrom.remaining`; endDelay и easing — только в теории. Песочница в браузере не открывалась.
- 05 ✅ (Sonnet). 05: namesQuiz, pairTransitions (J), viewProgress (M, именованные диапазоны + `entry 25% cover 50%`), 🔧 createViewTransitions (S, инъекция capture/play, ready/finished/updateCallbackDone, skipTransition, пропуск предыдущего, откат без поддержки), scrollTimelineQuiz, песочница `viewTransitionDemo` (плитки с startViewTransition + view()). Отличия от плана: задача `createViewTransition` названа `createViewTransitions` (менеджер); FlipViz в теории не вставлялась — ссылка на 04 текстом. Песочница и визуализации в браузере не открывались. **Модуль 33 готов** (01–06).

**Проверка модуля Opus (2026-12-01, «Проверка модулей Sonnet»):** тесты модуля проходят, 33 уже в `WALKTHROUGH_REQUIRED`.
Выборочно задачи 🔧 `timingAt` (03) и `viewProgress` (05). `timingAt` сверен по шагам со спецификацией Web Animations
(фазы, active time, исключение «прогресс 1 на целой границе», current iteration, direction) — совпадает. **`viewProgress`
— ошибка модели:** по спецификации Scroll-driven Animations `entry` кончается на `contain 0%`, `exit` начинается на
`contain 100%`; у элемента выше области просмотра это `min(h, vp)` и `max(h, vp)`, а в задаче было `h` и `viewport`.
Исправлены заготовка, решение, разбор, добавлены типичная ошибка и тест на высокий элемент (на старом решении падает);
в уроке под таблицей диапазонов — абзац про высокий элемент. В 03 переписана «типичная ошибка» про `fill: forwards`
(удержание бесконечное; беда в том, что значение держит анимация — `commitStyles()` + `cancel()`). Урок 02 прочитан
целиком глазами новичка; исправлено: «три кадра по 20 мс — 30 fps на секунду» → на отрезке 100 мс; `caf(id)` →
`cancelAnimationFrame(id)`; фоновый `setInterval` притормаживается, а не «жжёт батарею»; врезка про compositor —
убрано неверное «`getComputedStyle` форсирует синхронизацию», список свойств на compositor-е сформулирован осторожно.
Песочницы в браузере не открывались (CLAUDE.md). Уроки Sonnet 02, 03, 05 — ✅ проверены.
