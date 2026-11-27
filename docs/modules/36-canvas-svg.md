# Модуль 36 — Canvas 2D и SVG (`content/36-canvas-svg/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «36». Папка —
`content/36-canvas-svg/` (slug `36-canvas-svg` в `src/data/curriculum.ts` — завести при первом уроке). Уроки начинаются
с «О чём урок и зачем» ([TEMPLATE.md](../TEMPLATE.md)).

План написан по прямой команде пользователя (2026-11-26), вопреки правилу «34–43 до оффера не писать». Уроки писать,
только когда пользователь скажет начинать модуль.

Связи, которые не повторять, а ссылаться: цикл кадра, `dt`, фиксированный шаг — 43/01; векторы, матрицы, шум — 37;
`stroke-dasharray` и точка на пути — 34/08 (`SvgPathViz`); кривые Безье — 37/07 (`CurveViz`) и 33/01 (`EasingCurve`);
свёртка (размытие) — 42 (`BlurKernelViz`). Здесь — сам API холста и SVG и то, как на них собирают живую графику.

Статусы: ⬜ не начато · 🚧 в работе · ✅ готово и проверено (`npx vitest run content -t "36-canvas-svg"`).

## Среды задач

- **Canvas — среда `game`** (готова, модуль 43; описание — [43-gamedev.md](43-gamedev.md), «Среда»). Песочница
  `playground({ env: 'game', ... })` рисует на настоящем `OffscreenCanvas` в воркере. В тестах `ctx` — самописец:
  любой метод записывается в `ctx.calls` с текущими `fillStyle`, `strokeStyle`, `lineWidth`, `globalAlpha`; `save` /
  `restore` ведут стек этих четырёх полей.
- **Самописец расширен (Opus, 2026-11-27) — `src/engine/recorder.ts`**, `game.ts` его реэкспортирует. Что умеет
  (тест — `src/engine/recorder.test.ts`, сверка с настоящим Chrome — `npx tsx scripts/recorder-vs-chrome.mts`, 20 опытов):
  1. в каждой записи `ctx.calls[i]` — **все** поля состояния (`font`, `textAlign`, `textBaseline`, `lineCap`, `lineJoin`,
     `globalCompositeOperation`, `shadowBlur`, …), `lineDash`, `transform: [a, b, c, d, e, f]` и `depth` (глубина `save`);
     у `fill`/`stroke`/`clip` ещё `path` — подпути `{ points: [[x, y]…], closed }` в координатах холста (матрица применена,
     дуги и кривые — ломаной, подпути из одной точки отброшены);
  2. матрица: `translate`, `rotate`, `scale`, `transform`, `setTransform` (числа и объект), `resetTransform`,
     `getTransform()` → 2D-`DOMMatrix`; `save`/`restore` — стек полей, матрицы и `lineDash` (путь — не в стеке);
     `ctx.depth` — глубина стека;
  3. недопустимые значения молча пропускаются, как в браузере (`lineWidth ≤ 0`, `globalAlpha` вне 0…1, чужой `lineCap`,
     `setLineDash` с отрицательными; нечётный список штрихов удваивается);
  4. путь: все команды (`arc` по правилам углов спецификации, `arcTo`, `ellipse`, `roundRect`, Безье), `isPointInPath`
     (`nonzero`/`evenodd`, `Path2D` с текущей матрицей, граница — внутри), `isPointInStroke`; `ctx.currentPath()`;
  5. пиксели `width·height·4` (`ctx.pixels`): рисуют `fillRect` (сплошной цвет, без поворота, **частичное покрытие** на
     дробных краях, `globalAlpha`, `source-over`/`copy`), `clearRect`, `putImageData` (без матрицы и альфы, с прямоугольником
     «грязи», **потеря цвета при малой альфе — как premultiplied в Chrome**: `(9,9,9,9)` → `(0,0,0,9)`); `getImageData`
     (за краем — прозрачный), `createImageData`. `stroke`, `arc`, текст и картинки в пиксели **не** рисуют;
  6. в тестах глобалы `Path2D`, `DOMMatrix`, `ImageData` — 2D-версии из `recorder.ts` (в Node настоящих нет);
     `measureText` — ширина `0,6 · размер шрифта` на символ, плюс `actualBoundingBox*`.
  Модуль 43 не сломан (903 теста). Помощник тестов для «точка внутри записанного пути» — `replayHelper` в
  `01-canvas-basics.ex.ts` (`insideOf(path, x, y, rule)`).
- **Пиксели, фильтры, физика, звук** — чистые функции над числами и типизированными массивами (`env: 'js'` или `game`
  ради поля `demo`).
- **SVG — среда `react`**: happy-dom строит SVG-дерево, но не считает геометрию (`getTotalLength`, `getBBox` —
  подставлять, как в 34/08). Разбор `d`, `viewBox`, дуги — чистые функции.

## Уроки

### 01 canvas-basics `[Opus]` — Холст: пути, заливка, обводка (J–M, ~60 мин) ✅
Холст «рисует и забывает» (immediate mode) против DOM/SVG (retained): что из этого следует для событий, доступности,
перерисовки. Контекст как машина состояний (связь с 39/01), путь: `beginPath` (ловушка — без него старые фигуры
перерисовываются и жирнеют), `moveTo/lineTo/arc/arcTo/quadraticCurveTo/bezierCurveTo/rect/roundRect`, `closePath`,
`fill` / `stroke`, правила заливки `nonzero` и `evenodd` (дырка в звезде на числах: число обходов), `Path2D`, текст
(`fillText`, `measureText`, базовая линия), почему линия толщиной 1 на целой координате размыта (полпикселя).
Визуализация `PixelLineViz` (`src/components/viz/canvas/`): сетка пикселей, линия тянется мышью, видно покрытие каждого
пикселя и сглаживание при x = 10 и 10,5; режим «правило заливки» со счётом обходов в точке.
Задачи (самописец): `drawStar` (J), 🐞 `beginPathBug` (M), `crispLine` (M: координаты для чёткой линии при любой
толщине), `windingNumber` — счёт обходов, сверка с `evenodd`/`nonzero` на сетке точек (M), 🔧 `createPath` — свой
`Path2D`: команды → список отрезков (S).

### 02 transforms — Трансформации и состояние (M, ~50 мин) 🟢
`save/restore`, `translate/rotate/scale` и порядок (связь с 37/04 — матрица как базис), `setTransform` / `getTransform`
/ `DOMMatrix`, вращение вокруг центра, иерархия (солнце → планета → луна), обратная матрица для координат мыши.
Задачи: `drawAround` (J), 🐞 `restoreBug` (M: несбалансированные `save/restore`), `solarSystem` (M, сверка матриц по
записи), `toLocal` — точка экрана в координаты объекта (M).

### 03 hidpi-images — Резкий холст: размеры, DPR, картинки, градиенты (M, ~55 мин) 🟢
`canvas.width` (пиксели буфера) против CSS-размера, `devicePixelRatio`, `ResizeObserver` с
`devicePixelContentBoxSize`, почему холст мылится и как пересчитывать при ресайзе; `drawImage` (3, 5 и 9 аргументов,
спрайт-лист), `imageSmoothingEnabled` для пиксель-арта, `createLinearGradient` / `createRadialGradient` /
`createConicGradient`, `createPattern`, тени и их цена.
Задачи: `fitCanvas(cssW, cssH, dpr)` (J), 🐞 `blurryCanvas` (M), `spriteFrame` — прямоугольник кадра в листе (M).

### 04 particles — Цикл и частицы (M, ~55 мин) 🟢
Цикл и `dt` — коротко со ссылкой на 43/01; система частиц: рождение, жизнь, затухание, гравитация и сопротивление;
пул вместо `new` в кадре (связь с 43, GC), структура массивов (`Float32Array` на поле) против массива объектов — замер;
шлейф полупрозрачной заливкой, `globalCompositeOperation: 'lighter'`.
Задачи: `stepParticles` (M, чистая функция), 🐞 `spliceInLoop` (M: удаление из массива при обходе вперёд), 🔧
`createPool` (S), песочница «фейерверк» (`game`).

### 05 pixels-offscreen — Пиксели и OffscreenCanvas (S, ~60 мин) 🟢
`ImageData`: RGBA по 4 байта, индекс `(y * width + x) * 4` на числах, `Uint8ClampedArray` (зажим), цена
`getImageData` и `willReadFrequently`, фильтры (оттенки серого — веса яркости, инверсия, порог, свёртка 3×3 для
резкости и контуров — ссылкой на `BlurKernelViz`), края изображения, `OffscreenCanvas` в воркере
(`transferControlToOffscreen`, `createImageBitmap`), когда это даёт выигрыш.
Задачи: `pixelIndex` (J), `grayscale` (J), `convolve` (M, края — повтор крайнего пикселя), 🐞 `clampBug` (M: обычный
массив вместо `Uint8ClampedArray`), `histogram` (M).

### 06 interaction — Попадание и перерисовка (M–S, ~50 мин) 🟢
Координаты мыши: `getBoundingClientRect`, DPR, обратная трансформация (из 02); попадание: `isPointInPath`, своя
геометрия (точка в круге, в многоугольнике — луч), «скрытый холст цветов» (picking по уникальному цвету); перетаскивание
фигур; перерисовывать всё или только грязные прямоугольники; слои — несколько холстов друг над другом.
Задачи: `pointInPolygon` (M), `pickByColor` — цвет ↔ id (M), 🐞 `dprMouseBug` (M), `dirtyRect` — объединение
прямоугольников (M).

### 07 svg-geometry `[Opus]` — SVG: `viewBox` и пути (M, ~60 мин) ✅
Система координат SVG, `viewBox` и `preserveAspectRatio` (`meet`/`slice`, выравнивание) на числах, `width/height`
против `viewBox`, команды `d`: `M L H V C S Q T A Z`, строчные — относительные, `S`/`T` — отражение контрольной точки,
дуга `A` (два флага: четыре возможных дуги — показать все), группы и `transform`, `use`/`symbol`, SVG в React
(`viewBox`, `strokeWidth`, `useId` для `id` градиентов и масок), `currentColor`, доступность (`title`, `role="img"`).
Визуализация `SvgViewBoxViz`: рамка `viewBox` тянется мышью поверх холста, переключатели `preserveAspectRatio`, точка
показывает пересчёт «пользовательские → экранные» координаты; режим «дуга» — флаги `large-arc` и `sweep` с четырьмя
кандидатами.
Задачи: `viewBoxToScreen` (M, сверка с `getScreenCTM` в браузере — в тесте модель), `parsePath` → список команд (M),
`toAbsolute` (M), `arcCenter` — центр дуги по конечным точкам и флагам (S, по формулам из спецификации SVG), 🐞
`sharedIdBug` (M: два компонента с одним `id` градиента).

### 08 svg-effects — Анимация, фильтры, маски (S, ~55 мин) 🟢
Способы анимировать SVG (SMIL, CSS, JS/GSAP/Motion) и что из них живо; рисование линии — ссылкой на 34/08; `clipPath`
против `mask` (жёсткая граница против яркости), фильтры: `feGaussianBlur`, «липкий» эффект (`feColorMatrix` по альфе —
матрица на числах), `feTurbulence` + `feDisplacementMap` (волна, стекло), цена фильтров; таблица «Canvas, SVG или WebGL»
по числу объектов, событиям, доступности, печати, библиотекам (D3, Konva, Pixi, Rough.js).
Задачи: `gooMatrix` — значения матрицы для порога альфы (M), 🐞 `maskVsClip` (M), квиз выбора технологии на 6
сценариях.

### 09 🎯 generative — Генеративная графика и поля течения (S, ~60 мин) 🟢
Повторяемая случайность (своё зерно: mulberry32 / xorshift — формула и почему `Math.random` не годится), сетка и
шум (37), поле течения: угол из шума → частицы оставляют следы; композиция и палитры.
Задачи: 🔧 `createRandom(seed)` (M), `flowAngle` (M), песочница «поле течения» с ползунками масштаба шума.

### 10 🎯 verlet — Физика Верле: верёвка и ткань (S, ~60 мин) 🟢
Интегрирование Верле против Эйлера (на числах: энергия и устойчивость), точки и связи, несколько проходов
ограничений, закреплённые точки, разрыв ткани, перетаскивание мышью.
Задачи: `verletStep` (M), `satisfyConstraint` (M), 🐞 `eulerExplodes` (M), песочница «ткань».

### 11 🎯 audio-reactive — Картинка от звука (S, ~50 мин) 🟢
Web Audio: `AudioContext`, источник, `AnalyserNode`, `fftSize` и число полос, частота полосы
`i * sampleRate / fftSize` на числах, `getByteFrequencyData` против `getFloatTimeDomainData`, `smoothingTimeConstant`,
логарифмическая шкала частот, запуск только по жесту пользователя (политика автозапуска).
Задачи: `binFrequency` (J), `bandsLog` — группировка полос в октавы (M), `beatDetect` — порог по скользящему среднему
(M), песочница: спектр из подставного сигнала (`game`; в воркере нет Web Audio — данные сгенерированы).

## Статус

- План ✅ (Opus, 2026-11-26). Порядок: Opus — расширение самописца, 01, 07 → Sonnet 02–06, 08–11.
- **Самописец ✅, 36/01 ✅ (Opus, 2026-11-27).** 01: песочницы `pathsTour`, `beginPathDemo`; квизы `immediateQuiz`,
  `arcQuiz`, `strokeOrderQuiz`, `halfPixelQuiz`; задачи `drawStar` (J), 🐞 `beginPathBug` (M), `windingNumber` (M, сверка
  с `isPointInPath` самописца на сетке), `crispLine` (M: `crisp` + `drawGrid` одним `stroke`), 🔧 `createPath` (S: свой
  Path2D → `segments()`, `replay(ctx)`). Отличия от плана: `windingNumber` стоит перед `createPath` (обходы — в разделе
  о правилах заливки); у `createPath` дуга только по часовой (ломаная по π/8). Визуализация `PixelLineViz`
  (`src/components/viz/canvas/`, модель `pixels.ts` + тест): режим «линия» — сетка 16×10, концы тянутся мышью, процент
  покрытия в каждом пикселе (сверено со `stroke` в Chrome: прямые — точно, наклонные — до 12 %, у Skia приближение);
  режим «правило заливки» — звезда и два квадрата, точка тянется, луч и пересечения ±1, nonzero и evenodd рядом.
  Проверено мышью в браузере (обе картинки, 375 px без прокрутки). Модуль не закоммичен.
- **36/02 ✅ (Sonnet, 2026-11-27).** Песочницы `gridDemo` (шаги по пробелу, R меняет порядок), `pathTimeDemo`; квизы
  `orderQuiz`, `saveQuiz`, `pathTimeQuiz`, `hitQuiz` (+ вставлен `MatrixViz` в режиме композиции); задачи `drawAround`
  (J), 🐞 `restoreBug`, `solarSystem` (M), `toLocal` (M: `boxMatrix`, `toLocal`, `pickBox`), 🔧 `createTransformStack`
  (S, сверка с самописцем) — пятая задача сверх плана ради уровня S. Поведение проверено в Chrome 158 (save/restore и
  `clip`, сброс при `canvas.width` и `reset()`, путь и `Path2D` под матрицей, точка `isPointInPath`, толщина линии при
  масштабе, `DOMMatrix`, вырожденная матрица, `NaN`); все сцены запущены в настоящем Chrome; страница открыта в
  панели (ошибок нет, 375 px без прокрутки); мутации 42/42. Версии `reset()` (Chrome 99, Firefox 113, Safari 17.2) —
  по таблице caniuse (MDN data) из поиска. Не сверено запуском: то, что тени и `filter` входят в `save` (по
  спецификации). Отличия от плана: у `toLocal` нет `demo`, а в песочнице нет `Path2D` — запрос в OPUS-TASKS.
- **36/03 ✅ (Sonnet, 2026-11-27).** Песочницы `hidpiDemo` (буфер ×1 и ×4), `spriteDemo` (9 аргументов), `stylesDemo`
  (три градиента, узор, тень); квизы `resetQuiz`, `sourceRectQuiz`, `gradientQuiz`, `shadowQuiz`; задачи `fitCanvas`
  (J), 🐞 `blurryCanvasBug` (`setupCanvas`), `spriteFrame` (+ `drawSprite` с зеркалом), `fitImage` (contain / cover),
  🔧 `nineSlice` (S) — две последние сверх плана ради уровня S и пяти задач. Проверено в Chrome 158: размеры и дроби в
  `canvas.width`, сброс при записи размера (и `imageSmoothingEnabled`), рост холста без CSS-размера,
  `devicePixelContentBoxSize` против `round` (dpr 2, ширина 100,4: 200 против 201), когда будит `ResizeObserver`,
  `drawImage` (не загружено, сломано, отрицательные размеры, выход за край, «протекание» соседа), CORS на двух
  локальных серверах, значения пикселей градиентов (в том числе затухание в `transparent`), узоры, тени без матрицы,
  замер цены теней, предел размера. Заодно закрыто «не сверено» из 36/02: тени и `filter` входят в `save`. Поддержка
  `devicePixelContentBoxSize` и `createConicGradient` — по данным MDN; `devicePixelRatio` и зум — по странице MDN. Все
  сцены и `autoResize` из текста запущены в настоящем Chrome; страница открыта в панели (ошибок нет, 375 px без
  прокрутки); мутации 40/40 (2 пробела тестов закрыты). Не сверено запуском: `toBlob` на «испорченном» холсте,
  поведение `observe` с неизвестным `box` в Safari (отсюда `try`), `watchDpr` при настоящей смене монитора, вызов
  `ResizeObserver` до отрисовки (по спецификации), `image-rendering: pixelated`. Визуализаций не запрошено.
- **36/04 ✅ (Sonnet, 2026-11-27).** Песочницы `dragDemo` (торможение «в кадре» и по времени), `trailDemo` (F — альфа
  заливки, L — `lighter`), `fireworksDemo`; квизы `dragQuiz`, `residueQuiz`, `lighterQuiz`; задачи `particleStyle` (J),
  `createEmitter` (M: копилка дробного остатка), `stepParticles` (M: уплотнение на месте), 🐞 `trailBug` (не
  восстановлены `globalCompositeOperation` и `globalAlpha`), 🔧 `particleBuffer` (S: шесть `Float32Array`, подмена
  последней). **Отличия от плана:** 🐞 `spliceInLoop` и 🔧 `createPool` не повторялись — `createPool` и `createSlots`
  уже в 43/18, баг удаления при обходе (`removeLoopBug`) в 43/04; `splice` разобран в тексте и во вопросе
  собеседования. Проверено: Chrome 158 (остаток шлейфа на обычном холсте 2 / 4 / 9 / 25 при альфе 0,2…0,02,
  значения `lighter`, отрицательный радиус `arc`, замер отрисовки 5 000 кружков — без окна, на одной машине), Node 24
  (замер обновления и памяти 100 000 частиц, числа торможения и эмиттера); все сцены запущены в настоящем Chrome;
  страница открыта в панели (ошибок нет, 375 px без прокрутки); мутации 38/38 (1 пробел теста закрыт). Не сверено
  запуском: поведение библиотеки `canvas-confetti` (только названа). Визуализаций не запрошено.
- **36/05 ✅ (Sonnet, 2026-11-27).** Песочницы `loupeDemo` (пиксель под курсором и индекс), `filtersDemo` (шесть
  фильтров); квизы `clampQuiz`, `putQuiz`, `offscreenQuiz`; задачи `pixelIndex` (J, + `getPixel`), `grayscale` (J),
  🐞 `brightenBug` (в плане `clampBug`), `convolve` (M), `histogram` (M, + `levelRange`), 🔧 `floodFill` (S) — сверх
  плана ради уровня S. Проверено в Chrome 158: округление `Uint8ClampedArray`, `putImageData` (матрица и альфа не
  действуют), потеря цвета при малой альфе, повторный `getContext`, все ошибки после `transferControlToOffscreen`,
  кадры воркера при занятом главном потоке (60 против 0 за секунду), переезд буфера, замеры на 1920 × 1080 (чтение,
  1000 чтений по пикселю, запись, серый, свёртка); предел рекурсии — Node 24. Все сцены запущены в настоящем Chrome;
  страница открыта в панели (ошибок нет, 375 px без прокрутки); мутации 41/41. Не сверено запуском: поддержка
  `ctx.filter` по браузерам, замедление рисования с `willReadFrequently`, поведение `transferControlToOffscreen` в
  строгом режиме React (выведено из ошибки повторного вызова). `BlurKernelViz` не вставлен (он про шейдер) — ссылка на
  42/17. Визуализаций не запрошено.
- **36/06 ✅ (Sonnet, 2026-11-27).** Песочницы `rayDemo`, `pickingDemo`, `dirtyDemo`; квизы `pathDprQuiz`, `pickingQuiz`,
  `touchQuiz`; задачи `pointInShape` (J, + `topShape`), `polygonHit` (M: многоугольник, расстояние до отрезка,
  ломаная), `colorPick` (M), 🐞 `pointerBug` (в плане `dprMouseBug`), `dirtyRect` (M), 🔧 `dragger` (S) — сверх плана
  ради уровня S. Проверено в Chrome 158: `offsetX` при рамке, отступе и CSS-масштабе, захват указателя (без него
  элемент не получает `pointerup`), `touch-action` (эмуляция касания: `pointercancel` и прокрутка), события мыши при
  касании, сглаженные края скрытого холста, `clearRect` и `clip` на дробных краях, `isPointInStroke`, замеры полной и
  частичной перерисовки и 5 000 `isPointInPath`. Все сцены запущены в настоящем Chrome; страница открыта в панели
  (ошибок нет, 375 px без прокрутки); мутации: выжил один эквивалентный (пустой список в `dirtyRect`), 1 пробел теста
  закрыт. Не сверено запуском: `offsetX` при CSS-повороте, `pan-y`. Замечено, не исправлялось: самописец `clearRect` на
  краю ровно в центре пикселя (0,5…2,5) чистит пиксели 0 и 1, Chrome — 1 и 2. Визуализаций не запрошено.
- **36/07 ✅ (Opus, 2026-11-27).** Визуализация `SvgViewBoxViz` (`src/components/viz/canvas/`, модель `svggeom.ts` +
  тест): режим «viewBox» — рамка тянется мышью по рисунку, справа настоящий `<svg>` с выбранным `preserveAspectRatio`
  (9 выравниваний, `none`, `slice`), под ним формула; мышь над картинкой — пересчёт по формуле и по `getScreenCTM` (✓);
  режим «дуга» — концы тянутся, четыре кандидата, два эллипса и центры, предупреждение о росте радиусов. Модель сверена
  с Chrome: `scripts/svggeom-vs-chrome.mts` — 77/77 (60 сочетаний viewBox и 16 дуг: точка Chrome на эллипсе модели и
  с нужной стороны хорды). Песочница `iconDemo` (`react`: `symbol`/`use`, `currentColor`, `title`, градиенты на
  `useId`); квизы `viewBoxQuiz`, `arcFlagsQuiz`; задачи `viewBoxToScreen` (M), `parsePathTask` (M), `toAbsoluteTask`
  (M), 🔧 `arcCenterTask` (S), 🐞 `sharedIdBug` (M, `react`). Проверено мышью в панели (оба режима), 375 px без
  прокрутки. Мутации задач не делались. Не сверено запуском: размер встроенного `<svg>` без `width`/`height`
  (100 % ширины, высота по `viewBox`) — по спецификации и памяти; `overflow: hidden` встроенного `<svg>` — по
  стилям браузера по умолчанию. Отличия от плана: `S`/`T` разобраны на числах без задачи.
- **36/09 ✅ (Sonnet, 2026-11-27).** Песочницы `gridDemo`, `angleDemo`, `flowDemo` (клавиши вместо ползунков); квизы
  `seedQuiz`, `scaleQuiz`, `weightQuiz`; задачи `jitterGrid` (J), `createRandomTask` (M: xorshift32 от хеша FNV-1a —
  чтобы не повторять `mulberry32` из 43/12), `flowAngleTask` (M, + `traceStreamline`), 🐞 `wrapBug` (заворот края до
  рисования), 🔧 `traceLinesTask` (S: линии тока с сеткой занятости). Числа текста посчитаны в Node; мутации 36/36.
- **36/10 ✅ (Sonnet, 2026-11-27).** Песочницы `pointDemo`, `ropeDemo`, `clothDemo`; квизы `teleportQuiz`,
  `iterationsQuiz`, `dtQuiz`; задачи `createRope` (J), `verletStepTask`, `satisfyConstraintTask` (M), 🐞 `eulerBug`
  (в плане `eulerExplodes`: отдельная скорость не знает о связях — явный Эйлер без связей уже разобран в 43/07), 🔧
  `clothTask` (S). Замеры в Node 24; мутации: выжил один эквивалентный (`if (p.pinned) return` при нулевой скорости).
- **36/11 ✅ (Sonnet, 2026-11-27).** Песочницы `spectrumDemo` (`game`, подставной сигнал), `liveDemo` (`react`:
  настоящие генератор тона и `AnalyserNode`); квизы `binQuiz`, `saturateQuiz`, `reactAudioQuiz`; задачи
  `binFrequencyTask` (J), `bandsTask` (M), `beatTask` (M), 🐞 `meterBug`, 🔧 `barsTask` (S). Проверено в Chrome 158 на
  `OfflineAudioContext`: значения по умолчанию, байты и децибелы тона 440 Гц, сглаживание по чтениям, длины массивов,
  ошибки `fftSize`, повторный `createMediaElementSource`; мутации все убиты. Не сверено запуском: тишина чужого файла
  без CORS (по спецификации), микрофон, политика автозапуска (взята из 43/14).
- Проверка 09–11: все 22 сцены в настоящем Chrome (смотрено глазами одной картинкой; поправлены демо `wrapBug` и
  подпись `jitterGrid`), страницы на 375 px без прокрутки и ошибок консоли, `liveDemo` запущен щелчком (440 Гц →
  полоса 19). Визуализаций не запрошено. Заодно в 36/04 исправлена битая ссылка на 37/02.
- **36/08 ✅ (Sonnet, 2026-11-27).** Песочницы `animDemo` (SMIL, JS, CSS, `transform-box`, `pathLength`),
  `clipMaskDemo`, `gooDemo` (конвейер по шагам), `waveDemo`; квизы `originQuiz`, `clipEventsQuiz`, `regionQuiz`,
  `greyShiftQuiz`, `techQuiz` (6 сценариев); задачи `maskValue` (J), `gooMatrix` (M: матрица по двум порогам +
  `applyColorMatrix`), 🐞 `maskVsClipBug`, 🔧 `displaceTask` (S: свой `feDisplacementMap`) — две сверх плана ради J и S.
  Проверено в Chrome (скрипты на `playwright-core`): яркостная маска и альфа-режим, содержимое `clipPath` (`<g>`, линия,
  пустой), щелчки под `clip-path` / `mask` / `opacity: 0` (и мышью в панели), область фильтра и край размытия σ = 10,
  `linearRGB` против `sRGB`, матрица на неумноженном цвете, слипание капель, формула и значения по умолчанию
  `feDisplacementMap`, средние `feTurbulence`, `transform-origin`, SMIL (`baseVal` / `animVal`), анимации внутри `<img>`,
  режим `mask-image`; замеры (Apple M4 Pro): SVG против canvas с замедлением ×6, растеризация фильтров на CPU. Поддержка
  CSS `d`, `mask-image` — из данных совместимости MDN. Задачи 🐞 — прогон в настоящем Chrome; мутации: выжили два
  эквивалентных (проверки `sy` — выход за массив и так даёт нули); песочницы и 375 px проверены в панели, консоль чистая.
  **Не сверено запуском:** `prefers-reduced-motion` и SMIL (следует из того, что это не CSS-анимация), `Motion` на
  `motion.circle` / `motion.path`, резкость при печати, описания D3, Konva, PixiJS, Rough.js, морфинг GSAP. При точном
  сдвиге в полпикселя Chrome берёт меньший пиксель, модель задачи — больший (тесты половинок не используют).
  Заодно в 36/07 добавлен 4-й вопрос «На собеседовании» (было 3 — падал `src/data/interview.test.ts`).
  Визуализаций не запрошено.

**Проверка модуля Opus (2026-11-27):** тесты решений и заготовок, разборы у всех задач (36 добавлен в
`WALKTHROUGH_REQUIRED`), React-задачи 07/11 (10 тестов), полный `npm test` 10859, typecheck и сборка проходят. Выборочно
пересчитаны числа текста: падение Верле (1, 3, 6, 10 и точное 0,5; 2; 4,5; 8 при `py = y + a·dt²/2`), таблица подвисания
кадра (900·0,064² = 3,69; ≈ 8,9 и ≈ 3), xorshift от 1 (8193 → 270369), константы FNV-1a, полосы анализатора (23,4375 Гц,
440 → 18,77 → 19). Ошибок не найдено; уроки Sonnet 02–06, 08–11 — ✅. Запрос Sonnet про `MatrixViz` закрыт: колонки
`minmax(0, 1fr)`, при узкой колонке (container query ≤ 420 px) ползунок шага уходит на вторую строку; измерено в панели
на 375, 1024, 1400 px (36/02 и 37/04) — без прокрутки, ползунок 290–366 px вместо 35.
