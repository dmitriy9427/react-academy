import { exercise, playground, quiz } from '../../src/data/types';

export const dotSignQuiz = quiz({
  id: 'math-dot-sign-quiz',
  level: 'J',
  question: 'Игрок стоит в точке `P` и смотрит в направлении `f`. Враг — в точке `E`. Что значит `dot(f, E − P) < 0`?',
  options: [
    {
      text: 'Враг позади игрока: угол между взглядом и направлением на врага больше 90°',
      correct: true,
      explain:
        'Скалярное произведение = |f|·|E − P|·cos θ. Длины положительны, поэтому знак — это знак cos θ: плюс — впереди (θ < 90°), ноль — ровно сбоку, минус — позади. Для такого вопроса не нужны ни `acos`, ни нормализация.',
    },
    { text: 'Враг дальше, чем длина вектора f', explain: 'Расстояние — это длина `E − P`, а знак скалярного произведения от длин не зависит.' },
    { text: 'Враг слева от игрока', explain: '«Слева/справа» отвечает знак векторного произведения (его z-компоненты на плоскости), а не скалярного.' },
    { text: 'Векторы перпендикулярны', explain: 'Перпендикулярность — когда произведение равно нулю.' },
  ],
});

export const crossOrderQuiz = quiz({
  id: 'math-cross-order-quiz',
  level: 'M',
  question:
    'Треугольник `a, b, c` виден, нормаль `cross(b − a, c − a)` смотрит на камеру. В экспорте модели вершины записали как `a, c, b`. Что произойдёт при рендере с отсечением изнанки (back-face culling)?',
  options: [
    {
      text: 'Нормаль развернётся, треугольник посчитается изнанкой и пропадёт (или освещение станет «вывернутым»)',
      correct: true,
      explain:
        'Векторное произведение антикоммутативно: `cross(c − a, b − a) = −cross(b − a, c − a)`. GPU определяет лицевую сторону по порядку обхода вершин на экране (против часовой — лицо в WebGL и Three.js), поэтому смена порядка переворачивает грань. Чинят порядок вершин в модели или временно ставят `side: DoubleSide`, чтобы найти виновника.',
    },
    { text: 'Ничего: порядок вершин на нормаль не влияет', explain: 'Влияет: `a × b = −(b × a)`, а лицевая сторона задаётся именно порядком обхода.' },
    { text: 'Треугольник станет в два раза меньше', explain: 'Площадь — модуль векторного произведения, при смене порядка он не меняется; меняется только знак.' },
    { text: 'Нормаль станет нулевой', explain: 'Нулевой она бывает только у вырожденного треугольника, когда вершины лежат на одной прямой.' },
  ],
});

export const vec3 = exercise({
  id: 'math-vec3-basics',
  title: 'Векторы как массивы: базовые операции',
  level: 'J',
  starter: `
// Векторы — массивы [x, y, z]. Функции НЕ меняют аргументы, а возвращают новые массивы.
//   add(a, b)      -> a + b
//   sub(a, b)      -> a − b («от b к a»)
//   scale(a, k)    -> a · k
//   dot(a, b)      -> ax·bx + ay·by + az·bz
//   length(a)      -> √(x² + y² + z²)
//   normalize(a)   -> вектор длины 1 того же направления; для нулевого — [0, 0, 0]
//   distance(a, b) -> расстояние между точками a и b
function add(a, b) { return null; }
function sub(a, b) { return null; }
function scale(a, k) { return null; }
function dot(a, b) { return null; }
function length(a) { return null; }
function normalize(a) { return null; }
function distance(a, b) { return null; }
`,
  solution: `
function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function scale(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function length(a) { return Math.sqrt(dot(a, a)); }
function normalize(a) {
  const l = length(a);
  return l === 0 ? [0, 0, 0] : scale(a, 1 / l);
}
function distance(a, b) { return length(sub(a, b)); }
`,
  tests: `
it('сложение, вычитание, масштаб', () => {
  expect(add([1, 2, 3], [4, 5, 6])).toEqual([5, 7, 9]);
  expect(sub([4, 5, 6], [1, 2, 3])).toEqual([3, 3, 3]);
  expect(scale([1, -2, 3], 2)).toEqual([2, -4, 6]);
});

it('не меняет аргументы', () => {
  const a = [1, 2, 3];
  add(a, [1, 1, 1]);
  scale(a, 10);
  normalize(a);
  expect(a).toEqual([1, 2, 3]);
});

it('скалярное произведение и длина', () => {
  expect(dot([1, 2, 3], [4, -5, 6])).toBe(12);
  expect(length([2, 3, 6])).toBe(7);
});

it('нормализация: длина 1, направление то же', () => {
  const n = normalize([0, 3, 4]);
  expect(n[0]).toBe(0);
  expect(n[1]).toBeCloseTo(0.6);
  expect(n[2]).toBeCloseTo(0.8);
  expect(length(normalize([5, -1, 2]))).toBeCloseTo(1);
});

it('нулевой вектор нормализуется в нулевой, без NaN', () => {
  expect(normalize([0, 0, 0])).toEqual([0, 0, 0]);
});

it('расстояние между точками', () => {
  expect(distance([1, 1, 1], [3, 4, 7])).toBe(7);
  expect(distance([5, 5, 5], [5, 5, 5])).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Эти семь функций — основа любого 3D-кода: позиции, скорости, направления, нормали. В Three.js это методы `Vector3`, в шейдерах — встроенные `dot`, `length`, `normalize`.' },
      { title: 'Покомпонентно', text: 'Сложение, вычитание и масштаб действуют на каждую координату отдельно. Возвращаем новый массив — так функции безопасно комбинировать.', code: `function add(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }` },
      { title: 'Длина через dot', text: 'Скалярное произведение вектора на себя — это x² + y² + z², то есть квадрат длины. Удобно: `dot(a, a)` часто сравнивают без корня.', code: `function length(a) { return Math.sqrt(dot(a, a)); }` },
      { title: 'Нормализация без NaN', text: 'Делим на длину; у нулевого вектора направления нет, а `0 / 0 = NaN` «заразит» все дальнейшие расчёты. Возвращаем нули, как `Vector3.normalize()` в Three.js.', code: `return l === 0 ? [0, 0, 0] : scale(a, 1 / l);` },
      { title: 'Расстояние', text: 'Расстояние между точками — длина вектора «от одной к другой».', code: `function distance(a, b) { return length(sub(a, b)); }` },
    ],
    mistakes: [
      'Менять аргумент на месте (`a[0] += b[0]`): один и тот же вектор часто используется в нескольких местах кадра — значения «поплывут».',
      'Забыть нулевой вектор в `normalize`: NaN в позиции объекта делает его невидимым, а ошибку потом долго ищут.',
    ],
  },
  hints: ['Длина — `Math.sqrt(dot(a, a))`.', 'Расстояние выражается через `sub` и `length`.'],
});

export const inFieldOfView = exercise({
  id: 'math-in-field-of-view',
  title: 'Видит ли охранник игрока',
  level: 'M',
  starter: `
// inFieldOfView(guard, facing, target, fovDeg, range) -> boolean   (всё на плоскости: [x, y])
//   guard  — позиция охранника, facing — куда он смотрит (НЕ обязательно длины 1),
//   target — позиция игрока, fovDeg — полный угол обзора в градусах (например, 90 → по 45° в каждую сторону),
//   range  — дальность зрения.
//   Видит, если расстояние ≤ range И угол между facing и направлением на цель ≤ fovDeg / 2.
//   Цель в той же точке, что охранник, — видна.
//   Подсказка: сравнивайте косинусы, а не углы — Math.acos не нужен.
function inFieldOfView(guard, facing, target, fovDeg, range) {
  return false;
}
`,
  solution: `
function inFieldOfView(guard, facing, target, fovDeg, range) {
  const dx = target[0] - guard[0];
  const dy = target[1] - guard[1];
  const dist = Math.hypot(dx, dy);
  if (dist > range) return false;
  if (dist === 0) return true;
  const fl = Math.hypot(facing[0], facing[1]);
  const cos = (facing[0] * dx + facing[1] * dy) / (fl * dist);
  return cos >= Math.cos((fovDeg / 2) * Math.PI / 180) - 1e-9;
}
`,
  tests: `
it('видит цель прямо перед собой', () => {
  expect(inFieldOfView([0, 0], [1, 0], [5, 0], 90, 10)).toBe(true);
});

it('не видит цель позади и сбоку за пределами конуса', () => {
  expect(inFieldOfView([0, 0], [1, 0], [-5, 0], 90, 10)).toBe(false);
  expect(inFieldOfView([0, 0], [1, 0], [1, 3], 90, 10)).toBe(false);
});

it('граница конуса включается', () => {
  expect(inFieldOfView([0, 0], [1, 0], [3, 3], 90, 10)).toBe(true);
});

it('дальность ограничивает', () => {
  expect(inFieldOfView([0, 0], [0, 1], [0, 11], 60, 10)).toBe(false);
  expect(inFieldOfView([0, 0], [0, 1], [0, 10], 60, 10)).toBe(true);
});

it('facing не обязан быть единичным', () => {
  expect(inFieldOfView([2, 2], [0, 50], [2.5, 6], 30, 10)).toBe(true);
  expect(inFieldOfView([2, 2], [0, 50], [5, 4], 30, 10)).toBe(false);
});

it('широкий обзор больше 180°', () => {
  expect(inFieldOfView([0, 0], [1, 0], [-1, 1.5], 270, 10)).toBe(true);
  expect(inFieldOfView([0, 0], [1, 0], [-3, 0.5], 270, 10)).toBe(false);
});

it('цель в той же точке видна', () => {
  expect(inFieldOfView([1, 1], [1, 0], [1, 1], 10, 5)).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Конус зрения — классика игр (стелс, турели) и «интерфейсной» графики: подсветить объект, если камера смотрит на него. Ответ даёт одно скалярное произведение.' },
      { title: 'Сначала дальность', text: 'Направление на цель — разность позиций. Её длина и есть расстояние; далёкую цель отсекаем без лишних расчётов.', code: `const dx = target[0] - guard[0];\nconst dy = target[1] - guard[1];\nconst dist = Math.hypot(dx, dy);\nif (dist > range) return false;` },
      { title: 'Косинус угла', text: '`a · b = |a||b| cos θ`, значит `cos θ = a · b / (|a||b|)`. Делим на обе длины — так `facing` может быть любой длины.', code: `const cos = (facing[0] * dx + facing[1] * dy) / (fl * dist);` },
      { title: 'Сравнение без acos', text: 'Косинус убывает на [0°, 180°]: угол меньше порога ⇔ косинус больше косинуса порога. `cos(fov / 2)` можно посчитать один раз для охранника. Небольшой допуск спасает от погрешности на самой границе.', code: `return cos >= Math.cos((fovDeg / 2) * Math.PI / 180) - 1e-9;` },
    ],
    mistakes: [
      'Сравнить `dot` с `fov / 2` напрямую: скалярное произведение — не угол, а `|a||b| cos θ`.',
      'Не нормализовать `facing`: косинус получается умноженным на его длину и конус «раздувается».',
      'Считать угол через `atan2` по каждой оси и вычитать: ломается на переходе через ±180°.',
    ],
  },
  hints: ['cos θ = dot / (|facing| · |dist|).', 'Угол ≤ fov/2 ⇔ cos θ ≥ cos(fov/2).'],
});

export const reflect = exercise({
  id: 'math-reflect',
  title: 'Отражение: отскок мяча',
  level: 'M',
  starter: `
// reflect(v, n) -> отражённый вектор (любая размерность: [x, y] или [x, y, z]).
//   v — скорость, n — нормаль поверхности (НЕ обязательно длины 1).
//   r = v − 2·(v · n̂)·n̂, где n̂ — нормализованная n.
function reflect(v, n) {
  return v;
}
`,
  solution: `
function reflect(v, n) {
  const len = Math.sqrt(n.reduce((s, x) => s + x * x, 0));
  const nn = n.map((x) => x / len);
  const d = v.reduce((s, x, i) => s + x * nn[i], 0);
  return v.map((x, i) => x - 2 * d * nn[i]);
}
`,
  tests: `
const near = (got, want) => {
  expect(got).toHaveLength(want.length);
  want.forEach((w, i) => expect(got[i]).toBeCloseTo(w));
};

it('мяч отскакивает от пола', () => {
  near(reflect([3, -4], [0, 1]), [3, 4]);
});

it('нормаль не обязана быть единичной', () => {
  near(reflect([3, -4], [-2, 0]), [-3, -4]);
});

it('наклонная поверхность', () => {
  near(reflect([1, 0], [-1, 1]), [0, 1]);
});

it('сохраняет длину скорости', () => {
  const r = reflect([2, -5, 1], [0.3, 1, -0.2]);
  expect(Math.hypot(...r)).toBeCloseTo(Math.hypot(2, -5, 1));
});

it('скорость вдоль поверхности не меняется', () => {
  near(reflect([5, 0, 0], [0, 1, 0]), [5, 0, 0]);
});

it('не меняет аргументы', () => {
  const v = [3, -4];
  const n = [0, 2];
  reflect(v, n);
  expect(v).toEqual([3, -4]);
  expect(n).toEqual([0, 2]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Отскок мяча, рикошет, отражение луча в зеркале, блик в освещении по Фонгу — везде одна формула (в GLSL она встроена: `reflect(I, N)`).' },
      { title: 'Разложить скорость', text: 'Скорость = часть вдоль нормали + часть вдоль поверхности. Часть вдоль нормали — проекция `(v · n̂) n̂`. Отскок меняет знак только у неё.' },
      { title: 'Нормализовать', text: 'Проекция через `v · n̂` верна, только если `n̂` единичный, иначе длина нормали «умножится» дважды.', code: `const len = Math.sqrt(n.reduce((s, x) => s + x * x, 0));\nconst nn = n.map((x) => x / len);` },
      { title: 'Вычесть дважды', text: 'Один раз вычесть проекцию — получим скольжение вдоль стены; дважды — отражение.', code: `return v.map((x, i) => x - 2 * d * nn[i]);` },
    ],
    mistakes: [
      'Не нормализовать нормаль: мяч отскакивает с другой скоростью и под неверным углом.',
      'Перевернуть знак всей скорости (`-v`): мяч летит обратно туда, откуда прилетел, а не отражается.',
    ],
  },
  hints: ['Сначала нормализуйте n.', 'Проекция v на n̂ — это (v · n̂)·n̂; её нужно вычесть два раза.'],
});

export const pointInTriangle = exercise({
  id: 'math-point-in-triangle',
  title: 'Точка внутри треугольника',
  level: 'M',
  starter: `
// pointInTriangle(p, a, b, c) -> boolean   (все точки — [x, y])
//   Точка на стороне или в вершине — внутри.
//   Порядок вершин может быть любым (по часовой или против).
//   Вырожденный треугольник (вершины на одной прямой) не содержит ни одной точки.
//   Подсказка: z-компонента векторного произведения cross(b − a, p − a) говорит, слева p от ребра ab или справа.
function pointInTriangle(p, a, b, c) {
  return true;
}
`,
  solution: `
function pointInTriangle(p, a, b, c) {
  const edge = (u, v, q) => (v[0] - u[0]) * (q[1] - u[1]) - (v[1] - u[1]) * (q[0] - u[0]);
  const area = edge(a, b, c);
  if (area === 0) return false;
  const w0 = edge(a, b, p);
  const w1 = edge(b, c, p);
  const w2 = edge(c, a, p);
  return area > 0 ? w0 >= 0 && w1 >= 0 && w2 >= 0 : w0 <= 0 && w1 <= 0 && w2 <= 0;
}
`,
  tests: `
const A = [0, 0], B = [4, 0], C = [0, 4];

it('внутри и снаружи', () => {
  expect(pointInTriangle([1, 1], A, B, C)).toBe(true);
  expect(pointInTriangle([3, 3], A, B, C)).toBe(false);
  expect(pointInTriangle([-1, 1], A, B, C)).toBe(false);
});

it('сторона и вершина — внутри', () => {
  expect(pointInTriangle([2, 0], A, B, C)).toBe(true);
  expect(pointInTriangle([2, 2], A, B, C)).toBe(true);
  expect(pointInTriangle([4, 0], A, B, C)).toBe(true);
});

it('обход по часовой стрелке тоже работает', () => {
  expect(pointInTriangle([1, 1], A, C, B)).toBe(true);
  expect(pointInTriangle([3, 3], A, C, B)).toBe(false);
});

it('вырожденный треугольник пуст', () => {
  expect(pointInTriangle([1, 1], [0, 0], [2, 2], [4, 4])).toBe(false);
});

it('произвольный треугольник', () => {
  const t = [[-2, -1], [3, 1], [-1, 4]];
  expect(pointInTriangle([0, 1], ...t)).toBe(true);
  expect(pointInTriangle([2, 3], ...t)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Так растеризатор решает, какие пиксели закрасить (урок «как картинка попадает на экран» в модуле 38), так работает hit-test в canvas-редакторах и навигация по треугольной сетке в играх.' },
      { title: 'Функция ребра', text: 'z-компонента `cross(v − u, q − u)`: плюс — q слева от направленного ребра u→v, минус — справа, ноль — на прямой.', code: `const edge = (u, v, q) => (v[0] - u[0]) * (q[1] - u[1]) - (v[1] - u[1]) * (q[0] - u[0]);` },
      { title: 'Порядок обхода', text: '`edge(a, b, c)` — удвоенная площадь со знаком: плюс у треугольника против часовой, минус — по часовой, ноль — вырожденный.', code: `const area = edge(a, b, c);\nif (area === 0) return false;` },
      { title: 'Один знак у всех трёх', text: 'Точка внутри, если она по одну сторону со всеми рёбрами — с той же, что и третья вершина. Ноль (на ребре) допускаем.', code: `return area > 0 ? w0 >= 0 && w1 >= 0 && w2 >= 0 : w0 <= 0 && w1 <= 0 && w2 <= 0;` },
    ],
    mistakes: [
      'Проверять только `> 0`: треугольник с обходом по часовой не содержит ни одной точки.',
      'Строгое сравнение: точки на общем ребре двух треугольников не попадают ни в один — на сетке появляются «дырки».',
    ],
  },
  hints: ['Посчитайте edge(a, b, p), edge(b, c, p), edge(c, a, p).', 'Знак edge(a, b, c) говорит, какой знак считать «внутри».'],
});

export const shadeTriangle = exercise({
  id: 'math-shade-triangle',
  title: '🔧 Затенение треугольника: нормаль, изнанка, Ламберт',
  level: 'S',
  starter: `
// shadeTriangle(tri, camera, lightDir, ambient = 0.1) -> { normal, brightness } | null
//   tri      — [a, b, c], вершины [x, y, z]. Лицевая сторона — та, откуда обход a → b → c виден ПРОТИВ часовой.
//   camera   — позиция камеры [x, y, z].
//   lightDir — направление, КУДА светит свет (от источника к сцене), не обязательно длины 1.
//
//   1. normal = нормализованное cross(b − a, c − a). Вырожденный треугольник (нулевая площадь) -> null.
//   2. Изнанка: если камера не перед гранью (dot(normal, camera − a) <= 0) -> null.
//   3. diffuse = max(0, dot(normal, −lightDir нормализованное)).
//   4. brightness = ambient + (1 − ambient) · diffuse.
function shadeTriangle(tri, camera, lightDir, ambient = 0.1) {
  return { normal: [0, 0, 1], brightness: 1 };
}
`,
  solution: `
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => {
  const l = Math.sqrt(dot(a, a));
  return l === 0 ? null : [a[0] / l, a[1] / l, a[2] / l];
};

function shadeTriangle([a, b, c], camera, lightDir, ambient = 0.1) {
  const normal = normalize(cross(sub(b, a), sub(c, a)));
  if (!normal) return null;
  if (dot(normal, sub(camera, a)) <= 0) return null;
  const toLight = normalize(lightDir.map((x) => -x));
  const diffuse = toLight ? Math.max(0, dot(normal, toLight)) : 0;
  return { normal, brightness: ambient + (1 - ambient) * diffuse };
}
`,
  tests: `
// треугольник в плоскости z = 0, обход против часовой, если смотреть с +z
const TRI = [[0, 0, 0], [1, 0, 0], [0, 1, 0]];
const CAM = [0, 0, 5];

it('нормаль — по правилу правой руки, единичная', () => {
  const r = shadeTriangle(TRI, CAM, [0, 0, -1]);
  expect(r.normal[0]).toBeCloseTo(0);
  expect(r.normal[1]).toBeCloseTo(0);
  expect(r.normal[2]).toBeCloseTo(1);
});

it('свет прямо в грань — полная яркость', () => {
  expect(shadeTriangle(TRI, CAM, [0, 0, -1]).brightness).toBeCloseTo(1);
});

it('свет под углом 60° к нормали — cos 60° = 0.5 плюс ambient', () => {
  const lightDir = [-Math.sin(Math.PI / 3), 0, -Math.cos(Math.PI / 3)];
  expect(shadeTriangle(TRI, CAM, lightDir, 0.2).brightness).toBeCloseTo(0.2 + 0.8 * 0.5);
});

it('свет сзади грани — только ambient', () => {
  expect(shadeTriangle(TRI, CAM, [0, 0, 1], 0.15).brightness).toBeCloseTo(0.15);
});

it('lightDir не обязан быть единичным', () => {
  expect(shadeTriangle(TRI, CAM, [0, 0, -10]).brightness).toBeCloseTo(1);
});

it('изнанка отсекается: обход по часовой или камера сзади', () => {
  expect(shadeTriangle([TRI[0], TRI[2], TRI[1]], CAM, [0, 0, -1])).toBeNull();
  expect(shadeTriangle(TRI, [0, 0, -5], [0, 0, -1])).toBeNull();
});

it('вырожденный треугольник -> null', () => {
  expect(shadeTriangle([[0, 0, 0], [1, 1, 1], [2, 2, 2]], CAM, [0, 0, -1])).toBeNull();
});

it('общее положение: ни одной нулевой координаты, ничего не совпадает с осями', () => {
  // независимый расчёт: b − a = [3, −3, −1], c − a = [−1, 3, −5], их векторное произведение = [18, 16, 6], длина √616
  const tri = [[1, 2, 3], [4, -1, 2], [0, 5, -2]];
  const len = Math.sqrt(616);
  const n = [18 / len, 16 / len, 6 / len];
  const cam = [3, 3, 3];
  const r = shadeTriangle(tri, cam, [-2, -3, -1], 0.2);
  expect(r.normal[0]).toBeCloseTo(n[0], 9);
  expect(r.normal[1]).toBeCloseTo(n[1], 9);
  expect(r.normal[2]).toBeCloseTo(n[2], 9);
  // свет идёт по [−2, −3, −1], значит НА свет смотрит [2, 3, 1] (длина √14)
  const diffuse = (2 * n[0] + 3 * n[1] + 1 * n[2]) / Math.sqrt(14);
  expect(r.brightness).toBeCloseTo(0.2 + 0.8 * diffuse, 9);
  // длина lightDir роли не играет
  expect(shadeTriangle(tri, cam, [-20, -30, -10], 0.2).brightness).toBeCloseTo(r.brightness, 9);
  // свет сзади грани (идёт вдоль нормали, от камеры «внутрь» грани): остаётся только ambient
  expect(shadeTriangle(tri, cam, [18, 16, 6], 0.2).brightness).toBeCloseTo(0.2, 9);
});

it('изнанка считается от вершины a, а не от начала координат', () => {
  const tri = [[1, 2, 3], [4, -1, 2], [0, 5, -2]];
  // эта камера — по ту же сторону от начала координат, что и нормаль, но ЗА плоскостью грани: n·cam = 2.50, а n·a = 2.74
  expect(shadeTriangle(tri, [1, 2, 2], [-2, -3, -1])).toBeNull();
  // а эта — перед гранью (n·cam = 5.22 > 2.74)
  expect(shadeTriangle(tri, [3, 3, 3], [-2, -3, -1])).not.toBeNull();
  // камера точно в плоскости грани (a + (b − a)) тоже не видит её: dot = 0
  expect(shadeTriangle(tri, [4, -1, 2], [-2, -3, -1])).toBeNull();
});

it('камера точно в плоскости грани её не видит (граница dot = 0)', () => {
  expect(shadeTriangle(TRI, [3, 4, 0], [0, 0, -1])).toBeNull();
  expect(shadeTriangle(TRI, [3, 4, 0.001], [0, 0, -1])).not.toBeNull();
});

it('нулевой lightDir не ломает расчёт: остаётся ambient', () => {
  expect(shadeTriangle(TRI, CAM, [0, 0, 0], 0.3).brightness).toBeCloseTo(0.3, 9);
});

it('наклонная грань в пространстве', () => {
  const tri = [[0, 0, 0], [0, 0, -2], [0, 3, 0]];
  const r = shadeTriangle(tri, [10, 0, 0], [-1, 0, 0], 0);
  expect(r.normal[0]).toBeCloseTo(1);
  expect(r.brightness).toBeCloseTo(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Это ядро «плоского» затенения (flat shading): то же делает `MeshLambertMaterial` с `flatShading`, только на GPU и для каждого пикселя. Три шага — нормаль, отсечение изнанки, освещение — встречаются в любом рендерере.' },
      { title: 'Нормаль', text: 'Векторное произведение двух рёбер перпендикулярно грани; по правилу правой руки при обходе против часовой оно смотрит на зрителя. Нулевая длина — вершины на одной прямой.', code: `const normal = normalize(cross(sub(b, a), sub(c, a)));\nif (!normal) return null;` },
      { title: 'Изнанка', text: 'Вектор от грани к камере: если он с нормалью «в разные стороны» (`dot <= 0`), видна изнанка. В замкнутой модели изнанки всегда закрыты лицами — их не рисуют, экономя половину работы.', code: `if (dot(normal, sub(camera, a)) <= 0) return null;` },
      { title: 'Ламберт', text: 'Освещённость пропорциональна косинусу угла между нормалью и направлением **на свет**, поэтому `lightDir` разворачиваем. Отрицательный косинус — свет сзади, зажимаем в 0.', code: `const toLight = normalize(lightDir.map((x) => -x));\nconst diffuse = toLight ? Math.max(0, dot(normal, toLight)) : 0;` },
      { title: 'Ambient', text: 'Без рассеянного света теневая сторона абсолютно чёрная. `ambient + (1 − ambient) · diffuse` держит яркость в [ambient, 1].', code: `return { normal, brightness: ambient + (1 - ambient) * diffuse };` },
    ],
    mistakes: [
      'Не развернуть `lightDir`: освещены грани, отвёрнутые от источника, — «вывернутый» свет.',
      'Отсекать изнанку по `normal.z` вместо направления на камеру: работает только для камеры на оси z.',
      'Не зажать косинус в 0: грань сзади становится «темнее ambient», а с несколькими источниками один вычитает свет другого.',
    ],
  },
  hints: [
    'cross(a, b) = [ay·bz − az·by, az·bx − ax·bz, ax·by − ay·bx].',
    'Направление на свет — это −lightDir.',
    'Проверку изнанки делайте с вектором camera − a.',
  ],
});

export const lambertSphere = playground({
  id: 'math-lambert-sphere',
  title: 'Освещение сферы скалярным произведением',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

const SIZE = 220;

// Каждый пиксель круга — точка сферы радиуса 1; нормаль в ней — сама точка (x, y, z).
// Яркость = ambient + (1 − ambient) · max(0, n · l). Водите мышью — это направление на свет.
export default function App() {
  const canvas = useRef(null);
  const [light, setLight] = useState([0.6, 0.6, 1]);
  const [ambient, setAmbient] = useState(0.1);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    const img = ctx.createImageData(SIZE, SIZE);
    const len = Math.hypot(...light);
    const l = light.map((v) => v / len);
    const r = SIZE / 2 - 8;
    for (let py = 0; py < SIZE; py++) {
      for (let px = 0; px < SIZE; px++) {
        const x = (px - SIZE / 2) / r;
        const y = (SIZE / 2 - py) / r;
        const zz = 1 - x * x - y * y;
        if (zz < 0) continue;
        const n = [x, y, Math.sqrt(zz)];
        const diffuse = Math.max(0, n[0] * l[0] + n[1] * l[1] + n[2] * l[2]);
        const b = ambient + (1 - ambient) * diffuse;
        const i = (py * SIZE + px) * 4;
        img.data[i] = 255 * b;
        img.data[i + 1] = 165 * b;
        img.data[i + 2] = 70 * b;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [light, ambient]);

  const onMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const y = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    setLight([x * 2, y * 2, 1]);
  };

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <canvas ref={canvas} width={SIZE} height={SIZE} onPointerMove={onMove} style={{ cursor: 'crosshair' }} />
      <div>
        <p>свет: ({light.map((v) => v.toFixed(2)).join(', ')})</p>
        <label>
          ambient {ambient.toFixed(2)}{' '}
          <input type="range" min={0} max={0.5} step={0.01} value={ambient} onChange={(e) => setAmbient(Number(e.target.value))} />
        </label>
        <p style={{ maxWidth: 260, opacity: 0.7 }}>
          Попробуйте убрать Math.max — и уберите ambient до 0: где теневая сторона?
        </p>
      </div>
    </div>
  );
}
`,
});
