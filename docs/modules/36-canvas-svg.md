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
- **Чего самописцу не хватает — инфраструктура Opus перед 36/01:**
  1. текущая матрица преобразования в записи (`translate`, `rotate`, `scale`, `transform`, `setTransform`,
     `resetTransform`, `getTransform`) и в стеке `save/restore` — без неё не проверить 36/02;
  2. остальные поля состояния: `font`, `textAlign`, `lineCap`, `lineJoin`, `globalCompositeOperation`, `shadowBlur`,
     `lineDash`;
  3. `getImageData` / `createImageData` / `putImageData` — минимальные, на `{ width, height, data: Uint8ClampedArray }`
     (в Node нет `ImageData`; в воркере браузера есть — песочница рисует по-настоящему);
  4. геометрия для попадания: `isPointInPath` на записанном пути (многоугольник и дуга), если без неё урок 06 не
     обходится.
  Тест среды — `src/engine/game.test.ts`; правки не должны ломать модуль 43.
- **Пиксели, фильтры, физика, звук** — чистые функции над числами и типизированными массивами (`env: 'js'` или `game`
  ради поля `demo`).
- **SVG — среда `react`**: happy-dom строит SVG-дерево, но не считает геометрию (`getTotalLength`, `getBBox` —
  подставлять, как в 34/08). Разбор `d`, `viewBox`, дуги — чистые функции.

## Уроки

### 01 canvas-basics `[Opus]` — Холст: пути, заливка, обводка (J–M, ~60 мин) ⬜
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

### 02 transforms — Трансформации и состояние (M, ~50 мин) ⬜
`save/restore`, `translate/rotate/scale` и порядок (связь с 37/04 — матрица как базис), `setTransform` / `getTransform`
/ `DOMMatrix`, вращение вокруг центра, иерархия (солнце → планета → луна), обратная матрица для координат мыши.
Задачи: `drawAround` (J), 🐞 `restoreBug` (M: несбалансированные `save/restore`), `solarSystem` (M, сверка матриц по
записи), `toLocal` — точка экрана в координаты объекта (M).

### 03 hidpi-images — Резкий холст: размеры, DPR, картинки, градиенты (M, ~55 мин) ⬜
`canvas.width` (пиксели буфера) против CSS-размера, `devicePixelRatio`, `ResizeObserver` с
`devicePixelContentBoxSize`, почему холст мылится и как пересчитывать при ресайзе; `drawImage` (3, 5 и 9 аргументов,
спрайт-лист), `imageSmoothingEnabled` для пиксель-арта, `createLinearGradient` / `createRadialGradient` /
`createConicGradient`, `createPattern`, тени и их цена.
Задачи: `fitCanvas(cssW, cssH, dpr)` (J), 🐞 `blurryCanvas` (M), `spriteFrame` — прямоугольник кадра в листе (M).

### 04 particles — Цикл и частицы (M, ~55 мин) ⬜
Цикл и `dt` — коротко со ссылкой на 43/01; система частиц: рождение, жизнь, затухание, гравитация и сопротивление;
пул вместо `new` в кадре (связь с 43, GC), структура массивов (`Float32Array` на поле) против массива объектов — замер;
шлейф полупрозрачной заливкой, `globalCompositeOperation: 'lighter'`.
Задачи: `stepParticles` (M, чистая функция), 🐞 `spliceInLoop` (M: удаление из массива при обходе вперёд), 🔧
`createPool` (S), песочница «фейерверк» (`game`).

### 05 pixels-offscreen — Пиксели и OffscreenCanvas (S, ~60 мин) ⬜
`ImageData`: RGBA по 4 байта, индекс `(y * width + x) * 4` на числах, `Uint8ClampedArray` (зажим), цена
`getImageData` и `willReadFrequently`, фильтры (оттенки серого — веса яркости, инверсия, порог, свёртка 3×3 для
резкости и контуров — ссылкой на `BlurKernelViz`), края изображения, `OffscreenCanvas` в воркере
(`transferControlToOffscreen`, `createImageBitmap`), когда это даёт выигрыш.
Задачи: `pixelIndex` (J), `grayscale` (J), `convolve` (M, края — повтор крайнего пикселя), 🐞 `clampBug` (M: обычный
массив вместо `Uint8ClampedArray`), `histogram` (M).

### 06 interaction — Попадание и перерисовка (M–S, ~50 мин) ⬜
Координаты мыши: `getBoundingClientRect`, DPR, обратная трансформация (из 02); попадание: `isPointInPath`, своя
геометрия (точка в круге, в многоугольнике — луч), «скрытый холст цветов» (picking по уникальному цвету); перетаскивание
фигур; перерисовывать всё или только грязные прямоугольники; слои — несколько холстов друг над другом.
Задачи: `pointInPolygon` (M), `pickByColor` — цвет ↔ id (M), 🐞 `dprMouseBug` (M), `dirtyRect` — объединение
прямоугольников (M).

### 07 svg-geometry `[Opus]` — SVG: `viewBox` и пути (M, ~60 мин) ⬜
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

### 08 svg-effects — Анимация, фильтры, маски (S, ~55 мин) ⬜
Способы анимировать SVG (SMIL, CSS, JS/GSAP/Motion) и что из них живо; рисование линии — ссылкой на 34/08; `clipPath`
против `mask` (жёсткая граница против яркости), фильтры: `feGaussianBlur`, «липкий» эффект (`feColorMatrix` по альфе —
матрица на числах), `feTurbulence` + `feDisplacementMap` (волна, стекло), цена фильтров; таблица «Canvas, SVG или WebGL»
по числу объектов, событиям, доступности, печати, библиотекам (D3, Konva, Pixi, Rough.js).
Задачи: `gooMatrix` — значения матрицы для порога альфы (M), 🐞 `maskVsClip` (M), квиз выбора технологии на 6
сценариях.

### 09 🎯 generative — Генеративная графика и поля течения (S, ~60 мин) ⬜
Повторяемая случайность (своё зерно: mulberry32 / xorshift — формула и почему `Math.random` не годится), сетка и
шум (37), поле течения: угол из шума → частицы оставляют следы; композиция и палитры.
Задачи: 🔧 `createRandom(seed)` (M), `flowAngle` (M), песочница «поле течения» с ползунками масштаба шума.

### 10 🎯 verlet — Физика Верле: верёвка и ткань (S, ~60 мин) ⬜
Интегрирование Верле против Эйлера (на числах: энергия и устойчивость), точки и связи, несколько проходов
ограничений, закреплённые точки, разрыв ткани, перетаскивание мышью.
Задачи: `verletStep` (M), `satisfyConstraint` (M), 🐞 `eulerExplodes` (M), песочница «ткань».

### 11 🎯 audio-reactive — Картинка от звука (S, ~50 мин) ⬜
Web Audio: `AudioContext`, источник, `AnalyserNode`, `fftSize` и число полос, частота полосы
`i * sampleRate / fftSize` на числах, `getByteFrequencyData` против `getFloatTimeDomainData`, `smoothingTimeConstant`,
логарифмическая шкала частот, запуск только по жесту пользователя (политика автозапуска).
Задачи: `binFrequency` (J), `bandsLog` — группировка полос в октавы (M), `beatDetect` — порог по скользящему среднему
(M), песочница: спектр из подставного сигнала (`game`; в воркере нет Web Audio — данные сгенерированы).

## Статус

- План ✅ (Opus, 2026-11-26). Уроки не начаты. Порядок: Opus — расширение самописца, 01, 07 → Sonnet 02–06, 08–11.
