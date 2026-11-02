# Модуль 37 — Математика для графики (`content/37-math/`)

Документ для передачи между сессиями. Программа — [CURRICULUM.md](../CURRICULUM.md), раздел «37». Папка — `content/37-math/`
(slug `37-math` в `src/data/curriculum.ts`). Уроки начинаются с «О чём урок и зачем».

**Среда задач.** Математика — чистые функции в среде `js`: векторы и матрицы как массивы (`[x, y, z]`, матрица 3×3/4×4 —
плоский массив по строкам или по столбцам; в условии каждой задачи явно сказано, как). Сравнение дробных — `toBeCloseTo`.
Живое — визуализации и `Playground` с `env: 'react'` (настоящий браузер: Canvas 2D, WebGL; в превью доступны `three`,
`@react-three/fiber`, `@react-three/drei` — грузятся, только если код их импортирует). React-задачи с `three` проверяются
в happy-dom: без WebGL, но математика three (`Vector3`, `Matrix4`, `Quaternion`, `Object3D`, `Raycaster` по геометрии)
работает.

**Визуализации модуля** (`src/components/viz/math/`, CSS `src/styles/viz-math.css`, общая математика — `math2d.ts`):
- `<VectorViz initial="add|normalize|dot|cross" />` — два вектора тянутся мышью и стрелками: сумма/разность, длина и
  нормализация, скалярное (угол, проекция, освещение по Ламберту), векторное (площадь со знаком, ориентация).
- `<UnitCircle initial="wave|polar" />` — точка на окружности, тени cos/sin, волны во времени; режим `polar` — `atan2`
  против `atan(y/x)`, (r, θ) ↔ (x, y).
- `<MatrixViz initial="basis|compose" />` — матрица как новый базис (тянуть i′, j′, начало; det, зеркало, вырождение,
  пресеты) и композиция S/R/T с перестановкой шагов и промежуточными фигурами.
- `<SpacesViz initial="chain|depth" />` — срез «вид сверху» (x–z): камера, target и объект тянутся мышью и стрелками;
  world → view → NDC → экран с числами для вершины P, луч из пикселя (picking), перспектива/орто; режим `depth` —
  равноотстоящие плоскости после проекции, половина буфера, шаг глубины 24 бита (модель — `spaces.ts` + тест).
- `<CurveViz initial="casteljau|spline|arclength" />` — де Кастельжо по уровням с касательной и разбиением в t
  (квадратичная/кубическая, «▶»), сплайн через точки (Catmull-Rom α = 0 / 0.5 / 1, B-сплайн, пунктир — centripetal,
  точки равных шагов параметра), равномерное движение (равные шаги t против равных шагов длины, два бегуна). Модель —
  `curves.ts` + тест.

Статусы: ⬜ не начато · ✅ готово и проверено (`npx vitest run content -t "37-math"`).

Кто пишет: 01 — Opus (образец); 02, 03, 04, 06, 08 — Sonnet; 05, 07 — Opus (нужны визуализации `SpacesViz` и
`CurveViz`), либо Sonnet после них.

## 01-vectors — Векторы (M, ~55 мин) ✅ Opus

Точка против вектора, сложение/вычитание («от A к B»), длина и нормализация, скалярное произведение (угол, проекция,
«впереди/сзади», освещение по Ламберту), векторное (нормаль треугольника, порядок обхода, back-face culling, «слева/справа»).
Визуализация `VectorViz` во всех режимах.
Задачи: `vec3` — базовые операции (J), `inFieldOfView` — поле зрения охранника (M), `reflect` — отскок (M),
`pointInTriangle` — знаки векторных произведений (M), 🔧 `shadeTriangle` — нормаль, отсечение изнанки, Ламберт + ambient
(S) + 2 квиза.

## 02-trig-polar — Тригонометрия и полярные координаты (M, ~50 мин) ✅ Sonnet

Радианы и градусы, `sin/cos` как круг и волна (`UnitCircle`, режим `wave`), амплитуда/частота/фаза, `atan2` и почему не
`atan(y/x)` (режим `polar`), полярные ↔ декартовы, кратчайшая разница углов (переход через ±π), поворот к цели с
ограничением скорости, движение по орбите и по спирали.
Задачи: `wrapAngle` в (−π, π] (J), `orbit(center, r, omega, t)` (J), `angleDelta(from, to)` — кратчайшая (M),
`rotateTowards(current, target, maxStep)` (M), 🔧 `radialLayout` — раскладка радиального меню с дугой, отступами и
направлением обхода (S) + 2 квиза. Песочница: `env: 'react'` с canvas — фигура Лиссажу или «часы».

## 03-interpolation — Интерполяция (M, ~50 мин) ✅ Sonnet

`lerp`, `inverseLerp`, `remap`, `clamp`, `smoothstep` (формула 3t² − 2t³ и зачем нулевые производные), easing-функции
как полиномы (`EasingCurve` из 33/01), интерполяция цвета и углов (через кратчайший путь), билинейная интерполяция,
**независимое от FPS сглаживание**: почему `x = lerp(x, target, 0.1)` в каждом кадре ведёт себя по-разному на 60 и 120 Гц,
и `damp(x, target, λ, dt) = lerp(x, target, 1 − e^(−λ·dt))`.
Задачи: `remap` с `clamp` (J), `smoothstep` (J), `lerpAngle` (M), `damp` + доказательство тестом «два кадра по dt =
один кадр 2·dt» (M), 🔧 `createSmoother` — камера, догоняющая цель: damp по осям, мёртвая зона, ограничение скорости,
`snap` (S) + 2 квиза.

## 04-matrices — Матрицы и иерархии (S, ~60 мин) ✅ Sonnet

Матрица как новый базис (`MatrixViz`, режим `basis`), однородные координаты (почему 3×3 для 2D и 4×4 для 3D, w = 1 для
точки и 0 для направления), перенос/поворот/масштаб, порядок умножения (`compose`, TRS), обратная матрица (камера —
обратная к её мировой), граф сцены: local → world через родителей, связь с CSS `matrix(a, b, c, d, e, f)` и `DOMMatrix`.
Задачи: `mat3Multiply` (J), `transformPoint` и `transformDirection` (w = 1/0) (M), `composeTRS` (M), `invertAffine2D` (M),
🔧 `computeWorldMatrices(nodes)` — граф сцены с родителями, «грязными» флагами и пересчётом только изменённых веток (S)
+ 2 квиза. Сравнение с `DOMMatrix` — в песочнице `env: 'react'`.

## 05-spaces-projection — Пространства и проекции (S, ~60 мин) ✅ Opus

Цепочка local → world → view → clip → NDC → screen, матрицы model/view/projection, `lookAt`, перспективная (frustum, fov,
aspect, near/far, деление на w, неравномерная точность глубины) и ортографическая проекции, viewport. Обратный путь:
клик → луч в мир (picking).
Задачи: `lookAt` (M), `perspective` (M), `projectToScreen` (M), 🔧 `screenToRay` (S) + 2 квиза.
Сделано: как в плане; `perspective` дополнительно с `far = Infinity`, 🔧 `screenToRay` — вместе с `rayToGround`
(клик → точка на полу), учёт `getBoundingClientRect` и ортографической камеры. Квизы: точность глубины (near против
far), отсечение до деления на w. Песочница: каркас куба на Canvas 2D своими lookAt/perspective/ortho.

## 06-rotations — Повороты: Эйлер, gimbal lock, кватернионы (S, ~60 мин) ✅ Sonnet

Углы Эйлера и порядок осей, gimbal lock (песочница на `@react-three/fiber`: три вложенных кольца), ось–угол, кватернион
(что значат 4 числа, единичность, `q` и `−q`), умножение и поворот вектора `q·v·q*`, `slerp` против `lerp`+нормализация,
кратчайший путь (знак скалярного произведения). Сверка с `THREE.Quaternion` в React-задаче.
Задачи: `fromAxisAngle` (M), `quatMultiply` (M), `rotateVector` (M), 🔧 `slerp` с кратчайшим путём и почти совпадающими
кватернионами (S), React-задача: свой `slerp` против `THREE.Quaternion.slerp` (M) + 2 квиза.

## 07-curves — Кривые: Безье, Catmull-Rom, B-сплайны (S, ~55 мин) ✅ Opus (визуализация `CurveViz`)

Де Кастельжо, Безье 2-й и 3-й степени, касательная, разбиение кривой, Catmull-Rom (проходит через точки) и
centripetal-параметризация, B-сплайны, равномерное движение по кривой (таблица длин дуг), связь с `cubic-bezier` из 33/01
и `d` в SVG.
Задачи: `deCasteljau` (M), `catmullRom` (M), `splitBezier` (M), 🔧 `createPath` — путь из точек, `pointAt(s)` по длине
дуги (S) + 2 квиза.

## 08-intersections-noise — Пересечения, барицентрические координаты, шум (S, ~60 мин) ✅ Sonnet

Луч–плоскость, луч–сфера (квадратное уравнение), луч–треугольник (Möller–Trumbore), барицентрические координаты
(интерполяция цвета — мост к растеризатору в 38), AABB и отсечение. Случайность: seeded PRNG (`mulberry32`), value noise,
интерполяция решётки, fBm (октавы) — вводная к шейдерам 42. Песочница `env: 'react'` с canvas: карта шума.
Задачи: `rayPlane` (J/M), `raySphere` (M), `barycentric` (M), 🔧 `rayTriangle` (S), `valueNoise2D` + `fbm` (M) + 2 квиза.

## Статус
- 08 ✅ (Sonnet): как в плане. rayPlane (J), raySphere (M), barycentric (M, 2D, площади со знаком), 🔧 rayTriangle (S: Мёллер–Трумбор, `{t, bary}`, `cullBack`), valueNoise2D + fbm (M, `hash2` дана в заготовке, октава i → seed + i) + 3 квиза (корень внутри сферы, отрицательный вес, зачем сглаживание); 2 песочницы: baryDemo (цвет по весам, canvas) и noiseDemo (карта fBm). AABB и `mulberry32` — только в теории. В браузере не открывал. Модуль 37 готов.
- 06 ✅ (Sonnet): fromAxisAngle (M), quatMultiply (M), rotateVector (M, короткая формула), 🔧 slerp (S: кратчайший путь, dot > 0.9995 → lerp, нормализация), React-задача fromEuler против THREE.Quaternion.setFromEuler (M, XYZ/ZYX, gimbal lock) + 2 квиза; песочница — числа gimbal lock и slerp против lerp на THREE-математике (без WebGL; кольца R3F не делали — не проверить без браузера). Кватернион `[x, y, z, w]`. В браузере не открывал.
- 04 ✅ (Sonnet): как в плане. mat3Multiply (J), transformPoint+transformDirection (M), composeTRS (M), invertAffine2D (M, null при det≈0), 🔧 createSceneGraph (S: ленивый пересчёт, dirty-флаги по поддереву, setParent с защитой от цикла, счётчик recomputed); 2 квиза (порядок в CSS, w=1/0); песочница — своя composeTRS против DOMMatrix и CSS matrix(). Матрицы 3×3 по столбцам, как в 05. В браузере не открывал.
- 03 ✅ (Sonnet): как в плане. remap (J, с clamp по выходному диапазону), smoothstep (J), lerpAngle (M), damp (M); 🔧 createSmoother (S: damp по длине вектора, мёртвая зона, maxSpeed, snap, копии); 2 квиза (FPS-зависимость lerp, lerpAngle); песочница — lerp за кадр против damp при выбранном FPS. Билинейная интерполяция — в теории без задачи. В браузере не открывал.
- 02 ✅ (Sonnet): как в плане. wrapAngle, orbit (J); angleDelta, rotateTowards (M); 🔧 radialLayout (S: полный круг/дуга, padding, direction); 2 квиза (радианы, atan2); песочница — Лиссажу с точкой от абсолютного времени. В браузере не открывал.
- 01 ✅, 05 ✅, 07 ✅ (Opus). Визуализации `VectorViz`, `UnitCircle`, `MatrixViz`, `SpacesViz`, `CurveViz` доступны для всех уроков модуля.
- 07: как в плане (deCasteljau, splitBezier, catmullRom M; 🔧 createPath S; 2 квиза). Отличия: `deCasteljau` возвращает
  и касательную; к `splitBezier` добавлен `flatten` (адаптивное разбиение по допуску); `catmullRom` — с alpha и
  `catmullRomSpline` (края — отражения); песочница `pathRunner` — бегуны по параметру и по длине на canvas.
  Ссылки из 07: 37/01, 33/01; на 37/03 (интерполяция) ссылки нет — «урок про интерполяцию этого модуля».
