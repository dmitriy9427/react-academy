# Модуль 34 — GSAP глубоко (`content/34-gsap/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «34». Уроки начинаются с
«О чём урок и зачем». Опора — модуль 33: модель «время → прогресс → easing → значение», 🔧 `createTweener` (33/01),
FLIP (33/04), пружины (33/06).

Статусы: ⬜ не начато · 🚧 в работе · ✅ готово и проверено (`npx vitest run content -t "34-gsap"`).

## Как проверять задачи на настоящем GSAP

`gsap`, плагины, `@gsap/react`, `motion` и `motion/react` доступны через `import` в среде `env: 'react'` (лениво, список —
`LAZY_MODULES` в `src/engine/react-env.ts`; тесты — `react-env.test.ts`). В среде `js` (воркер) их нет.

- **Кадры в тестах не нужны.** Тест управляет временем сам: `tween.progress(0.5)`, `tween.seek(1)`, `tl.seek(1.5)` —
  значения пересчитываются синхронно, и у объекта, и у элемента (`el.style.transform`, `el.style.opacity`,
  `gsap.getProperty(el, 'x')`). Детерминированно, ждать время нельзя.
- **Первой строкой тестов, которые читают значения сразу после создания твина, — `gsap.defaults({ lazy: false });`.** Иначе GSAP
  откладывает первую запись до конца такта, и тест становится плавающим: то проходит, то нет, в зависимости от момента запуска.
  После `progress()` и `seek()` отложенная запись уже выполнена.
- **Сравнивать с настоящим GSAP с точностью `toBeCloseTo(x, 4)`:** GSAP округляет записанные значения до 5 знаков.
- **Поведение GSAP проверять запуском, а не по памяти.** Найдено сверкой в 01: замах `back` по умолчанию 1.70158, а не 1.7;
  `steps(n)` — это `n + 1` отрезков времени, в отличие от CSS; кривая вызывается и на концах, поэтому `ease: () => 0.5` не доходит до конечного значения. Утверждения про поведение проверять сверкой с GSAP, а не тестом только на решении.
- **Observer в тестах (находка 34/06):** работает с колесом (`new WheelEvent`) и касаниями (`Event` с полями `changedTouches`/`touches`), если подменить `requestAnimationFrame` на время теста и крутить кадры вручную (`FRAMES` в `06-scroll-advanced.ex.ts`). `type` должен включать `pointer`: `touch` добавляет слушатели только при `Observer.isTouch` (в happy-dom 0). Догоняющий `resetTo` сверяется в таймлайне на паузе с `smoothChildTiming: true` и длинным `tl.set({}, {}, 1000)` (без `smoothChildTiming` `resetTo` не переставляет начало). ScrollSmoother в тестах и в песочнице (iframe растёт по содержимому) не запускается: модели и мини-версия на `quickTo`.
- **Работает в happy-dom:** твины, таймлайны, `set`, `useGSAP` со `scope`, рендер `motion.*`, регистрация всех плагинов.
- **Не работает в happy-dom:** всё, что мерит раскладку сама (там нули): `Flip` (проверено в 34/08: даже с подставными `getBoundingClientRect` движения нет — он считает матрицы по своей раскладке), `Draggable`, `SplitText` по строкам.
  Для них задачи — модели на JS (чистая функция от чисел), а живое поведение — в `Playground`.
- **Работает с подставной раскладкой (находка 34/05):** настоящий `ScrollTrigger` в тестах гоняется, если подставить размеры:
  прокручиваемому блоку — `clientHeight`, `scrollHeight`, `getBoundingClientRect`, а `scrollTop` как геттер/сеттер над переменной;
  триггеру — `getBoundingClientRect`, зависящий от этой переменной; прокрутка — `scrollTop = y; ScrollTrigger.update()`. Образец — константа `LAB`
  в `content/34-gsap/05-scrolltrigger.ex.ts`; такие же тесты проходят и в настоящем Chrome (проверено запуском `runReactTests` на странице).
  `ScrollTrigger.refresh()` синхронный, `ScrollTrigger.snapDirectional` — чистая функция. Начало и конец ScrollTrigger округляет до целого пикселя.
- **Плагины SVG:** `DrawSVGPlugin` работает в happy-dom, если подставить `path.getTotalLength = () => длина` (формат стилей:
  `"60px,40.1px"` и смещение `"-20"`; «ничего» — `"0px, 999999px"`, «всё» — пусто); сверять **закрашенные участки**, а не строки (образец — `PAINT` в 34/08).
  `MotionPathPlugin.getPositionOnPath(rawPath, progress, true)` — чистая функция, работает; сам `motionPath` в твине работает (x, y, rotation). Собственные длины GSAP
  считает приближённо (до ~0.5% длины пути): допуск в тестах 1%. `MorphSVGPlugin` в happy-dom считает `d`, но совпасть с ним нельзя: задача — собственная модель.
- **Сверка с настоящим GSAP прямо в тесте:** тест гоняет решение ученика и настоящий GSAP на одной сетке значений —
  так тест не зависит от реализации.
- Лицензия GSAP — бесплатная Standard «no charge», все плагины в npm-пакете `gsap` с 3.13; сказать об этом в уроке 01.

## Песочницы на настоящем GSAP: каждая кнопка должна давать движение при любом числе нажатий

- Анимацию, которая играет сама, создавать с `paused: true`: иначе она отыграет при загрузке, пока песочница за пределами экрана.
- `play()` на конце и `reverse()` в начале ничего не делают: кнопкам нужна проверка (`progress() > 0.98 ? restart() : play()`; `if (progress() < 0.02) progress(1); reverse()`). Запас нужен потому, что ползунок может остановиться у самого края: тогда `play` доиграет сотую долю секунды, и это выглядит как проскок. Сумму дробных длительностей перед использованием в ползунке округлять.
- `play()` во время движения вперёд тоже ничего не меняет, и повторное нажатие выглядит как поломка: кнопка должна начинать заново (`isActive() && !reversed()` → `restart()`).
- `gsap.to` к уже достигнутому значению идёт без движения: брать дальний край или `fromTo`.
- `seek` не останавливает таймлайн и по умолчанию не вызывает `onUpdate`: `pause().seek(x, false)`.
- Свой цикл на rAF: отметка времени кадра бывает раньше `performance.now()` при клике, поэтому первый `dt` может быть 0. Останавливаться только на том краю, к которому едем (`advanceTime` в `timeline.ts`). В автотесте этот порядок не воспроизводится сам: подменять `requestAnimationFrame` и `performance.now` через `addInitScript`.
- Проверять в браузере: нажать каждую кнопку 2–3 раза подряд и снимать значение по времени, а не только итог; отдельно — протянуть ползунок мышью до края и нажать `play`. Sonnet браузер не открывает — такие песочницы просить проверить в «Запросах от Sonnet».

## Уроки

Кто пишет: Opus — где нужна новая визуализация (01 — образец задач, 02 — `TimelineViz`, 05 — `ScrollTriggerViz`);
остальное — Sonnet, после того как Opus сделает 01 и 02.

### 01-tweens-ease — Твины и easing (J–M, ~55 мин) ✅ Opus
Зачем GSAP рядом с CSS и WAAPI, анатомия твина и служебные свойства, тикер и глобальный таймлайн, `to/from/fromTo/set`,
ловушка `from` при повторном запуске, когда читаются начальные значения, трансформы (`x`, `xPercent`, `rotation`, кэш),
`autoAlpha`, относительные значения и функции, easing (имена, формулы, `CustomEase`, как читать график), управление
твином, `repeat/yoyo`, `overwrite`.
Задачи: `slideIn` (J), 🐞 `replayBug` (M), `createToggle` (M), `parseEase` со сверкой с GSAP (M), `repeatTime` со сверкой
(M), 🔧 `createTween` — мини-твин со сверкой с GSAP (S) + 2 квиза, песочница.

### 02-timeline — Timeline (M, ~60 мин) ✅ Opus (визуализация `TimelineViz`)
Позиционный параметр (`"<"`, `">"`, `"+=1"`, `"-=0.5"`, `"<50%"`, абсолютное время, метки), `defaults`, вложенные
таймлайны, управление (`play/reverse/seek/timeScale/tweenTo`), `totalDuration`.
Задачи: `resolvePosition` со сверкой (M), сборка заставки на настоящем таймлайне (M), 🔧 `createTimeline` (S).

### 03-stagger — Stagger (M, ~40 мин) ✅ Sonnet
`each/amount`, `from` (индекс, `center`, `edges`, `random`), `grid`, `axis`, `ease`. Задача: `distribute` со сверкой с
`gsap.utils.distribute` на сетке (M), стаггер карточек на настоящем GSAP (J), песочница с сеткой.

### 04-gsap-react — GSAP в React (M, ~50 мин) ✅ Sonnet
`useGSAP`, `scope`, `gsap.context`, cleanup и `revert`, StrictMode (двойной эффект), `contextSafe` для обработчиков,
`dependencies/revertOnUpdate`, рефы вместо селекторов. Задачи — настоящий `useGSAP` в RTL: утечка анимации при размонтировании
(🐞), обработчик без `contextSafe` (🐞), 🔧 `useTween`.

### 05-scrolltrigger — ScrollTrigger (M–S, ~60 мин) ✅ Opus (визуализация `ScrollTriggerViz`)
`trigger/start/end`, маркеры, `toggleActions`, `scrub`, `pin` и pin-spacer, `snap`, `batch`, горизонтальный скролл,
`refresh`/ресайз. Задачи — модели: `parseStart` («top 80%» → пиксели), `scrubProgress`, `snapTo`, 🔧 мини-ScrollTrigger.

### 06-scroll-advanced — ScrollSmoother и Observer (S, ~40 мин) ✅ Sonnet
Плавный скролл (цена и доступность), эффекты `speed/lag`, Observer: колесо, касания, модель `onUp/onDown` с порогом.

### 07-text — SplitText, ScrambleText, TextPlugin (S, ~45 мин) ⬜ Sonnet
Разбиение на символы, слова и строки, маски, `aria`, `revert`, шрифты и ресайз. Задачи: `splitWords` (модель), reveal
по символам на настоящем GSAP, модель scramble с подставным генератором случайных чисел.

### 08-flip-svg — Flip и SVG (S, ~55 мин) ✅ Opus (визуализация `SvgPathViz`)
`Flip.getState/from` (связь с 33/04), DrawSVG (`stroke-dasharray`), MorphSVG, MotionPath. Задачи — модели: доля `dash`,
точка на пути.

### 09-draggable-inertia — Draggable и Inertia (S, ~40 мин) ⬜ Sonnet
Типы перетаскивания, `bounds`, `snap`, проекция инерции (связь с 33/06). Задачи: модель границ и проекции.

### 10-three — GSAP и Three.js / R3F (S, ~40 мин) ⬜ Sonnet
Твин по любому объекту: `camera.position`, uniforms, `useFrame` против твина, камера по скроллу. Задачи — настоящие
`THREE.Vector3` и твин на паузе.

### 11-performance-engine — Производительность и свой движок (S, ~50 мин) ⬜ Sonnet
`quickTo`, `quickSetter`, `gsap.matchMedia`, `ticker`, `lagSmoothing`. 🔧 Свой движок: твин + easing + таймлайн (собрать
из задач 01 и 02).

### 12–14 — 🎯 Разборы уровня Awwwards (S) ⬜ Sonnet
По 5 разборов на урок (в программе 15+), каждый — `Playground` и разбор решений:
12 текст и hero (заставка, reveal по строкам, scramble, маска, счётчик загрузки), 13 скролл (параллакс, горизонтальная
галерея, pin-сторителлинг, зум по скроллу, прогресс-линия), 14 взаимодействие (магнитная кнопка, курсор-эффект, page
transition, hover-галерея, карусель с инерцией).

## Статус

- Инфраструктура ✅ (Opus, 2026-11-07): зависимости, `LAZY_MODULES`, `optimizeDeps`, тесты `react-env.test.ts`.
  В браузере (headless Chrome, настоящий iframe-превью) `gsap` работает. Остальные пакеты и плагины проверены только тестами в
  happy-dom: проверить в браузере в уроке, где они появятся. В сборке — отдельные чанки.
- 01 ✅ (Opus, 2026-11-07). fromReadsQuiz, slideIn (J), replayBug (M, bug), createToggle (M), parseEase (M, сверка с
  `gsap.parseEase`), repeatTime (M, сверка с твином), 🔧 createTweenEx (S, сверка с настоящими `to/from/fromTo`), overwriteQuiz,
  песочница `tweensDemo`. Использованы `Flow`, `CodeSteps`, `EasingCurve`. Отличия от плана: задача `parseEase` экспортирует функцию
  `parseEaseName`, `repeatTime` — `repeatProgress`, чтобы не пересекаться с именами GSAP.
  Мутации (вручную: `docs/snippets/mutate.mts` не проверяет среду `react`): 45 мутантов, 43 убиты сразу; `play → restart` закрыт новым
  тестом; оставшийся `repeatDelay * (repeat + 1)` эквивалентен, потому что время всё равно зажато концом прохода.

- 02 ✅ (Opus, 2026-11-07). Модель `src/components/viz/anim/timeline.ts` (`resolvePosition`, `layoutTimeline`; `timeline.test.ts` сверяет с GSAP все 625 пар позиций),
  визуализация `TimelineViz.tsx` (CSS `tl-*` в `viz-anim.css`): готовые расстановки, позиция у каждой анимации, метка, шкала времени, play, reverse, timeScale, живой код. В браузере:
  числа совпали с ручным расчётом, клавиатура работает, `NaN` нет, на 375 px без переполнения. После замечания пользователя переделана: шкала постоянная (6 с, тест проверяет, что её хватает на все 1331 сочетание позиций), ползунок под дорожками и длиной с таймлайн, указатель совпадает с линией времени (проверено настоящей мышью), время зажимается при смене позиции. 02: recentQuiz, buildIntro (J), resolvePositionEx (M, 300 случайных наборов против GSAP),
  fromInTimeline (M, bug), buildPage (M), 🔧 createTimelineEx (S, 150 случайных таймлайнов против GSAP), песочница `timelineDemo`. Мутации вручную: 47, живы 5, разобраны (мёртвый код убран,
  эквивалентные оставлены; числа вместо позиций в `buildIntro` тестом поведения не отличить). Найдено сверкой: при отрицательном старте GSAP сдвигает детей, но не метки; позиция считается один раз, при вставке.

- 03 ✅ (Sonnet, 2026-11-08). amountQuiz, centerQuiz, fractionQuiz, revealCards (J), staggerForEachBug (M, bug), distribute (M, сверка с `gsap.utils.distribute` на ~5000 сочетаний: размер 1–13, `from`, сетки, оси, кривые, `base`), 🔧 staggerTo (S, сверка с настоящим `gsap.to(..., { stagger })`, 120 случайных наборов), песочница `staggerDemo` (сетка 4 × 6, настоящие задержки в клетках). Использованы `Flow`. Найдено по исходнику и сверкой: `each` — размах, а не пауза соседей (у `center`/`edges` соседи отличаются на `размах / шагов`); с сеткой размах `each · max(столбцов, строк)`; число строк в `grid` не используется; дробь строго между 0 и 1 в `from` — доля, а не номер; `'start'`/`'end'`/дробь ставят точку на полклетки за краем (отличается от номера); у `'edges'` кривая зеркалится. Не вошло в задачу: `from: 'random'`, `grid: 'auto'` (нужна раскладка), массив `from: [x, y]`, единицы измерения. Мутации вручную: 27 из 28 убиты, выживший (`seek` без зажима времени) эквивалентен (доля уже зажата). Песочницу в браузере не открывал: нужна проверка Opus (нажать каждую кнопку 2–3 раза подряд, `random`, `axis` при выключенной сетке).

- 04 ✅ (Sonnet, 2026-11-08). layoutQuiz, killQuiz, depsQuiz, heroScope (J, `scope`), toastBug (M, bug: `from` в `useEffect` залипает в StrictMode + утечка; `kill` не проходит, `revert` проходит), shakeBug (M, bug: обработчик без `contextSafe`), progressBar (M, `dependencies` без `revertOnUpdate`), 🔧 useTweenEx (S: один твин на паузе, стабильные методы, откат при смене deps, StrictMode, безопасность после размонтирования), песочница `reactDemo` (счётчик живых твинов useEffect/useGSAP и `from` под StrictMode). Flow, CodeSteps, Sequence. Исходник `@gsap/react` 2.1.2 разобран в уроке по строкам. Всё поведение проверено запуском (StrictMode-залипание: x остаётся −120; без `revertOnUpdate` старые твины копятся в контексте; `play()` у откатанного твина возвращает его в таймлайн). Мутации вручную: 20/20 (альтернативные верные решения проходят). Песочницу в браузере не открывал.
- 06 ✅ (Sonnet, 2026-11-08). costQuiz (несколько ответов), speedQuiz, directionQuiz, parallaxEx (J, js), smootherEx (M, сверка с настоящим `resetTo` на 60 случайных сценариях), pagerBug (M, bug: нет `wheelSpeed: -1`, настоящий Observer), 🔧 observerModelEx (S, сверка с настоящим Observer на 80 случайных сценариях колесо/касание/кадры), песочницы `smoothDemo` (мини-ScrollSmoother на `quickTo` с `data-speed`/lag и счётчиком отставания) и `pagerDemo` (настоящий Observer). Flow, CodeSteps. Найдено по исходнику и запуском: `expo` в GSAP — смешанная формула `2^(10(p−1))·p + p⁶(1−p)` (ровно 1 на конце); скролл ScrollSmoother = числовой scrub = `resetTo` с expo; `smooth` по умолчанию 0.8, на устройствах только с касанием 0 без `smoothTouch`; `prefers-reduced-motion` не учитывается; палец вверх → `onUp`, колесо вниз → `onDown`; Observer копит 3 суммы, раз в кадр берёт наибольшую по модулю (равенство → плюс), ниже порога не обнуляет, при отпускании досчитывает. Формула `data-speed` сверена по исходнику, не запуском (ScrollSmoother в happy-dom не работает). Мутации вручную: 20/21, выживший эквивалентен (зажим доли дублирует `p >= 1`). Песочницы в браузере не открывал.
- 05 ✅ (Opus, 2026-11-08). Модель `src/components/viz/anim/scrolltrigger.ts` (`parsePosition`, `resolveRange`, `step`, `snapProgress`, `pinAt`, `progressAt`; тест `scrolltrigger.test.ts` сверяет с настоящим ScrollTrigger 3.15 в happy-dom с подставной раскладкой: 3 раскладки × 25 start × 12 end, 480 случайных прокруток с колбэками и действиями, сетка snap),
  визуализация `ScrollTriggerViz.tsx` (CSS `st-*`): карта страницы (тянется мышью), экран с линиями start/end, шкала прокрутки, режимы toggleActions и scrub, pin с pin-spacer, snap, журнал колбэков, «прыжок через всё». В браузере: числа совпали с ручным расчётом (start 680, end 980, прогресс 0.50 при 831), pin-spacer 500 px, snap доезжает до 0.25, песочница на настоящем ScrollTrigger с markers в iframe работает.
  Урок `05-scrolltrigger`: startQuiz, pinQuiz, scrubQuiz, scrubBox (J), scrollRangeEx (M, сверка с настоящим на 660 сочетаниях), refreshBug (M, bug: end из прочитанной высоты), snapEx (M, сверка с `snapDirectional`), 🔧 createScrollTriggerEx (S, 40 случайных прокруток против настоящего, порядок onAction → onUpdate → колбэки), песочница `scrollDemo`. Мутации вручную: 36, живы 2 (граничные, эквивалентны: `>=` против `>` у значения ровно на точке ± 0.001).
  Найдено сверкой: округление start/end; `"+="` прибавляется к ещё не округлённому start; числовая строка `"350"` с `"+=300"` даёт нулевой диапазон (число 350 — нормальный); `direction` и `isActive` до первого движения у настоящего — `undefined`; snap по направлению — не `ceil`/`floor`, а «ближайшая по ходу, иначе ближайшая к value ± шаг»; при рывке через диапазон слово `toggleActions` берётся «выхода», если оно не `none`.
- 08 ✅ (Opus, 2026-11-08). Модель `src/components/viz/anim/svgpath.ts` (`dashesFor`, `paintedRanges`, `pointAtProgress`; тест сверяет с настоящими DrawSVG и MotionPath), визуализация `SvgPathViz.tsx` (CSS `sp-*`): рисование (от/до → штрих, пробел, смещение, полоска закрашенного) и движение по пути (равные шаги t против равных шагов длины, стрелка по касательной). Длина в модели 529.2 = `getTotalLength()` браузера.
  Урок `08-flip-svg`: flipOrderQuiz, morphQuiz, drawIn (J, настоящий DrawSVG), dashesEx (M, сверка закрашенных участков), pointOnPathEx (M, сверка с `getPositionOnPath`, допуск 1% длины), rocketBug (M, bug: `autoRotate: 90`), 🔧 morphEx (S, собственный морфинг многоугольников), песочницы `flipDemo` (настоящий Flip: перемешивание, список ↔ сетка, фильтр) и `svgDemo` (DrawSVG + MotionPath + MorphSVG в одном таймлайне; проверено в Chrome). Все решения проходят и в Chrome. Мутации вручную: 39, живы 2 (эквивалентны). Отличия от плана: задач на Flip нет (в тестовой среде Flip не считает), Flip — квиз и песочница; вместо «доли dash» — расчёт штрихов для куска пути; MorphSVG — квиз и собственный мини-морфинг.

- 05 и 08, доработка по замечаниям пользователя (2026-11-08): в `SvgPathViz` обрезался низ пути (viewBox 210 → 250, нижняя точка пути 229) — исправлено. В 05 добавлен раздел с вертикальными и горизонтальными примерами и две песочницы на настоящем ScrollTrigger (`verticalDemo`, `horizontalDemo`; проверено в Chrome). В 08 — раздел «Как рисовать SVG: язык path и генератор», визуализация-генератор `PathEditor` (`pointsToPath` в `svgpath.ts`, формула Катмулла — Рома) и задача `pointsToPathEx`.

## Что дальше

1. Sonnet: уроки 04, 06, 07, 09–14 ([SONNET-TASKS.md](../SONNET-TASKS.md)); 01, 02, 05 — образцы задач на настоящем GSAP (05 — подставная раскладка для ScrollTrigger, 08 — SVG-плагины).
2. Opus: по модулю 34 всё, что требовало новой визуализации, сделано (01, 02, 05, 08). Дальше — 35 Motion и 36 Canvas/SVG.
3. Коммит — когда готов весь модуль. Модуль 34 уже в `WALKTHROUGH_REQUIRED`.
