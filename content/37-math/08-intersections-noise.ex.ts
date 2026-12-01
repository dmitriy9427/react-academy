import { exercise, playground, quiz } from '../../src/data/types';

export const sphereQuiz = quiz({
  id: 'math-intersections-sphere-quiz',
  level: 'M',
  question:
    'Луч начинается **внутри** сферы. Квадратное уравнение даёт два корня: `t₁ = −2` и `t₂ = 3`. Что должна вернуть функция `raySphere`, если нужна ближайшая точка на луче (`t ≥ 0`)?',
  options: [
    {
      text: '`3` — первый корень лежит «за спиной» луча, поэтому подходит только второй: это точка, где луч выходит из сферы',
      correct: true,
      explain:
        'Прямая пересекает сферу в двух точках. Луч — это только часть прямой при `t ≥ 0`. Если начало внутри, одна точка пересечения позади (`t₁ < 0`), другая впереди (`t₂ > 0`). Берём наименьший **неотрицательный** корень. Камера внутри сферы-неба видит именно эту, внутреннюю, стенку.',
    },
    { text: '`−2` — это меньший корень, а ближайшая точка всегда соответствует меньшему корню', explain: 'Меньший корень годится, только пока он `≥ 0`. Отрицательное `t` — точка позади начала луча, её «не видно».' },
    { text: '`null` — луч начинается внутри, значит, сферу он не пересекает', explain: 'Пересекает: пока `t ≥ 0`, у луча есть точка на поверхности — выход. Для выбора объекта мышью внутри сферы это важно.' },
    { text: '`0.5` — среднее двух корней, это точка посередине между входом и выходом', explain: 'Середина отрезка между входом и выходом лежит внутри сферы, а не на её поверхности. Корни — это именно те `t`, где луч касается поверхности.' },
  ],
});

export const baryQuiz = quiz({
  id: 'math-intersections-bary-quiz',
  level: 'J',
  question:
    'Для точки P получились барицентрические координаты `(u, v, w) = (0.7, 0.5, −0.2)`. Сумма равна 1. Где находится P?',
  options: [
    {
      text: 'Вне треугольника, за стороной, лежащей напротив вершины C: отрицательный вес «вытягивает» точку наружу',
      correct: true,
      explain:
        'Сумма всегда равна 1, это ещё не признак «внутри». Внутри треугольника **все три** веса `≥ 0`. Вес `w < 0` означает: чтобы собрать P, нужно «вычесть» немного вершины C, то есть выйти за сторону AB. Это и есть проверка «точка в треугольнике» без углов и циклов.',
    },
    { text: 'Внутри треугольника: сумма равна 1, значит всё верно', explain: 'Сумма равна 1 для любой точки плоскости. Внутри — только если все веса неотрицательны.' },
    { text: 'Ровно на стороне AB', explain: 'На стороне AB был бы `w = 0`. У нас `w = −0.2`, то есть точка дальше за стороной.' },
    { text: 'Расчёт ошибочен: веса не могут быть отрицательными', explain: 'Могут — это нормально для точек вне треугольника. Ошибкой было бы, если бы сумма не равнялась 1.' },
  ],
});

export const noiseQuiz = quiz({
  id: 'math-intersections-noise-quiz',
  level: 'M',
  question:
    'Value noise между узлами решётки интерполируют не линейно (`lerp(a, b, t)`), а с кривой сглаживания `t·t·(3 − 2t)`. Зачем?',
  options: [
    {
      text: 'Линейная интерполяция даёт излом на границе клетки (наклон слева и справа разный) — на картинке проступает квадратная сетка; у сглаживающей кривой наклон на концах нулевой, и стыки незаметны',
      correct: true,
      explain:
        'Значения на границе клетки у обеих соседних клеток совпадают, но **скорость изменения** при линейной интерполяции — нет: слева она равна `b − a`, справа — `c − b`. Глаз замечает такие изломы как линии. Кривая `3t² − 2t³` стартует и финиширует с нулевой скоростью (это та же `smoothstep` из урока про интерполяцию), поэтому склейка получается гладкой.',
    },
    { text: 'Чтобы шум получился быстрее: полином считается быстрее, чем `lerp`', explain: 'Наоборот: сглаживание — лишние умножения. Цель — внешний вид, а не скорость.' },
    { text: 'Чтобы значения укладывались в диапазон [0, 1]', explain: 'Диапазон гарантирует выбор значений в узлах: `lerp` двух чисел из [0, 1] с `t` из [0, 1] и так остаётся внутри.' },
    { text: 'Чтобы шум не повторялся', explain: 'За неповторяемость отвечает функция хеширования и seed, а не вид интерполяции.' },
  ],
});

export const rayPlane = exercise({
  id: 'math-ray-plane',
  title: 'rayPlane: луч и плоскость',
  level: 'J',
  starter: `
// Луч: точка origin и направление dir (не обязательно единичное), P(t) = origin + t·dir, t >= 0.
// Плоскость: точка planePoint на ней и нормаль planeNormal (тоже не обязательно единичная).
// Верните t — «во сколько направлений dir» от начала до плоскости, либо null, если пересечения нет:
//   • луч параллелен плоскости (dir · normal ≈ 0),
//   • плоскость позади (t < 0).
// Формула: t = normal · (planePoint − origin) / (normal · dir). Векторы — массивы [x, y, z].
function rayPlane(origin, dir, planePoint, planeNormal) {
  return null;
}
`,
  solution: `
function rayPlane(origin, dir, planePoint, planeNormal) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const denom = dot(planeNormal, dir);
  if (Math.abs(denom) < 1e-9) return null;
  const toPlane = [planePoint[0] - origin[0], planePoint[1] - origin[1], planePoint[2] - origin[2]];
  const t = dot(planeNormal, toPlane) / denom;
  return t < 0 ? null : t;
}
`,
  tests: `
it('луч вниз попадает в пол y = 1', () => {
  const t = rayPlane([1, 4, 2], [0, -1, 0], [0, 1, 0], [0, 1, 0]);
  expect(t).toBeCloseTo(3, 9);
});

it('t измеряется в длинах dir: вдвое длиннее dir — вдвое меньше t', () => {
  const t = rayPlane([1, 4, 2], [0, -2, 0], [0, 1, 0], [0, 1, 0]);
  expect(t).toBeCloseTo(1.5, 9);
});

it('нормаль не обязана быть единичной', () => {
  expect(rayPlane([1, 4, 2], [0, -1, 0], [0, 1, 0], [0, 5, 0])).toBeCloseTo(3, 9);
});

it('наклонная плоскость x + y = 2', () => {
  const t = rayPlane([0, 0, 0], [1, 1, 0], [2, 0, 0], [1, 1, 0]);
  expect(t).toBeCloseTo(1, 9);
});

it('общее положение: участвуют все координаты', () => {
  // P = origin + dir = (2, 0, 3.5); (P − planePoint) · normal = −4 + 1 + 3 = 0
  expect(rayPlane([1, 2, 3], [1, -2, 0.5], [4, -1, 2], [2, 1, 2])).toBeCloseTo(1, 9);
});

it('параллельный луч — null', () => {
  expect(rayPlane([0, 4, 0], [1, 0, 0], [0, 1, 0], [0, 1, 0])).toBeNull();
});

it('плоскость позади луча — null', () => {
  expect(rayPlane([1, 4, 2], [0, 1, 0], [0, 1, 0], [0, 1, 0])).toBeNull();
});

it('начало луча на плоскости — t = 0, а не null', () => {
  expect(rayPlane([5, 1, 5], [0, -1, 0], [0, 1, 0], [0, 1, 0])).toBeCloseTo(0, 9);
});

it('попадание с обратной стороны (нормаль смотрит от луча) тоже считается', () => {
  const t = rayPlane([0, -3, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]);
  expect(t).toBeCloseTo(4, 9);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Клик мышью по полу, лазерная указка, тень на плоскости — всё это «где луч встретит плоскость». Этой же формулой в 37/05 мы считали `rayToGround`.' },
      { title: 'Уравнение плоскости', text: 'Точка X лежит на плоскости, если вектор от `planePoint` до X перпендикулярен нормали: `normal · (X − planePoint) = 0`.' },
      { title: 'Подставляем луч', text: 'Вместо X ставим `origin + t·dir` и решаем линейное уравнение относительно t: `t = normal · (planePoint − origin) / (normal · dir)`.', code: 'const t = dot(planeNormal, toPlane) / denom;' },
      { title: 'Особые случаи', text: 'Если `normal · dir ≈ 0`, луч идёт вдоль плоскости: делить нельзя, пересечения нет (или их бесконечно много) — возвращаем `null`. Если `t < 0`, плоскость позади начала луча — тоже `null`.' },
    ],
    mistakes: [
      'Не проверить знаменатель: деление на ноль даёт `Infinity` или `NaN`, и они просочатся дальше по коду.',
      'Вернуть отрицательное `t` как «попадание»: луч — это полупрямая, точки позади него не считаются.',
      'Нормализовать `dir` внутри функции: тогда `t` перестанет совпадать с ожидаемым для невыровненного `dir` (по контракту `t` измеряется в длинах `dir`).',
    ],
  },
  hints: [
    'Нужны скалярное произведение `dot(a, b)` и вектор `planePoint − origin`.',
    'Сначала посчитайте знаменатель `normal · dir`; если он по модулю меньше `1e-9` — вернуть `null`.',
    'Проверьте себя на примере из урока: origin (1, 4, 2), dir (0, −1, 0), пол y = 1 → t = 3.',
  ],
});

export const raySphere = exercise({
  id: 'math-ray-sphere',
  title: 'raySphere: луч и сфера',
  level: 'M',
  starter: `
// Луч: origin + t·dir (dir не обязательно единичный), t >= 0. Сфера: center и radius.
// Верните наименьшее t >= 0, в котором луч касается поверхности, либо null.
// Уравнение |origin + t·dir − center|² = radius² превращается в квадратное:
//   a·t² + 2h·t + c = 0, где  L = origin − center,  a = dir·dir,  h = L·dir,  c = L·L − radius².
//   дискриминант D = h² − a·c;  D < 0 → луч промахнулся;  корни t = (−h ± √D) / a.
// Если меньший корень отрицателен (начало внутри сферы), берите больший.
function raySphere(origin, dir, center, radius) {
  return null;
}
`,
  solution: `
function raySphere(origin, dir, center, radius) {
  const L = [origin[0] - center[0], origin[1] - center[1], origin[2] - center[2]];
  const a = dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2];
  const h = L[0] * dir[0] + L[1] * dir[1] + L[2] * dir[2];
  const c = L[0] * L[0] + L[1] * L[1] + L[2] * L[2] - radius * radius;
  if (a === 0) return null;
  const disc = h * h - a * c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = (-h - root) / a;
  const t2 = (-h + root) / a;
  if (t1 >= 0) return t1;
  if (t2 >= 0) return t2;
  return null;
}
`,
  tests: `
const C = [0, 0, 0];

it('луч прямо в центр: входим в точку z = −2, t = 3', () => {
  expect(raySphere([0, 0, -5], [0, 0, 1], C, 2)).toBeCloseTo(3, 9);
});

it('dir не единичный: t масштабируется', () => {
  expect(raySphere([0, 0, -5], [0, 0, 2], C, 2)).toBeCloseTo(1.5, 9);
});

it('начало внутри сферы — возвращается выход (больший корень)', () => {
  expect(raySphere([0, 0, 0], [0, 0, 1], C, 2)).toBeCloseTo(2, 9);
});

it('сфера позади луча — null', () => {
  expect(raySphere([0, 0, -5], [0, 0, -1], C, 2)).toBeNull();
});

it('промах (дискриминант < 0) — null', () => {
  expect(raySphere([0, 3, -5], [0, 0, 1], C, 2)).toBeNull();
});

it('касание (дискриминант = 0) считается попаданием', () => {
  expect(raySphere([0, 2, -5], [0, 0, 1], C, 2)).toBeCloseTo(5, 9);
});

it('сфера со смещённым центром', () => {
  const t = raySphere([10, 0, 0], [-1, 0, 0], [4, 0, 0], 1);
  expect(t).toBeCloseTo(5, 9);
});

it('начало на поверхности и луч внутрь: наименьшее t >= 0 — это 0', () => {
  expect(raySphere([0, 0, -2], [0, 0, 1], C, 2)).toBeCloseTo(0, 9);
});

it('центр смещён по всем осям', () => {
  expect(raySphere([1, 2, 3], [0, 0, -1], [1, 2, -4], 2)).toBeCloseTo(5, 9);
});

it('начало внутри и dir не единичный: больший корень тоже делится на a', () => {
  expect(raySphere([1, 2, -4], [0, 0, 2], [1, 2, -4], 2)).toBeCloseTo(1, 9);
});

it('точка попадания лежит на поверхности', () => {
  const o = [1, 2, -6];
  const d = [-0.1, -0.35, 1.2];
  const t = raySphere(o, d, [0.5, 0, 0], 1.5);
  expect(t).not.toBeNull();
  const p = [o[0] + t * d[0], o[1] + t * d[1], o[2] + t * d[2]];
  const dist = Math.hypot(p[0] - 0.5, p[1], p[2]);
  expect(dist).toBeCloseTo(1.5, 6);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Точка на поверхности сферы — та, что в `radius` от центра: `|X − center|² = radius²`. Подставляем `X = origin + t·dir` и раскрываем скобки: получается квадратное уравнение относительно `t`.' },
      { title: 'Коэффициенты', text: 'Пусть `L = origin − center`. Тогда `a = dir·dir`, `h = L·dir` (это половина «b» из школьной формулы), `c = L·L − radius²`. Уравнение: `a·t² + 2h·t + c = 0`.', code: 'const disc = h * h - a * c;' },
      { title: 'Дискриминант', text: '`disc < 0` — корней нет, луч мимо. `disc = 0` — касание, один корень. `disc > 0` — два корня: вход и выход.' },
      { title: 'Какой корень брать', text: 'Нужен наименьший неотрицательный. `t1 = (−h − √disc)/a` — вход; если он отрицателен (начало внутри или сфера позади), смотрим `t2`. Оба отрицательны — сфера позади, `null`.', code: 'if (t1 >= 0) return t1;\nif (t2 >= 0) return t2;\nreturn null;' },
    ],
    mistakes: [
      'Считать, что `a = 1`: это верно только для единичного `dir`. Если пользователь передал неединичное — все t поплывут.',
      'Вернуть меньший корень, не проверив знак: получится попадание «за спиной».',
      'Забыть про `disc === 0`: касание — тоже пересечение, `disc < 0` нужно проверять строго.',
    ],
  },
  hints: [
    'Сначала `L = origin − center`, затем `a`, `h`, `c` как в комментарии.',
    'Дискриминант `h*h − a*c`; при отрицательном — сразу `null`.',
    'Корни `(−h − √D)/a` и `(−h + √D)/a`; верните первый, если он ≥ 0, иначе второй, если ≥ 0.',
  ],
});

export const barycentric = exercise({
  id: 'math-barycentric',
  title: 'barycentric: веса точки в треугольнике',
  level: 'M',
  starter: `
// Треугольник на плоскости: вершины a, b, c — [x, y]. Точка p — [x, y].
// Верните [u, v, w] — веса вершин a, b, c, такие что  p = u·a + v·b + w·c  и  u + v + w = 1.
// Внутри треугольника все три веса >= 0; вне — хотя бы один отрицательный.
// Через «удвоенную площадь со знаком»:
//   area2(p, q, r) = (q.x − p.x)·(r.y − p.y) − (q.y − p.y)·(r.x − p.x)
//   u = area2(p, b, c) / area2(a, b, c),  v = area2(a, p, c) / area2(a, b, c),  w = area2(a, b, p) / area2(a, b, c)
// Вырожденный треугольник (площадь ≈ 0) — верните null.
function barycentric(p, a, b, c) {
  return null;
}
`,
  solution: `
function barycentric(p, a, b, c) {
  const area2 = (p0, q, r) => (q[0] - p0[0]) * (r[1] - p0[1]) - (q[1] - p0[1]) * (r[0] - p0[0]);
  const total = area2(a, b, c);
  if (Math.abs(total) < 1e-12) return null;
  const u = area2(p, b, c) / total;
  const v = area2(a, p, c) / total;
  const w = area2(a, b, p) / total;
  return [u, v, w];
}
`,
  tests: `
const near = (got, want) => {
  expect(got).not.toBeNull();
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 9));
};

it('пример из урока: A(0,0), B(4,0), C(0,4), P(1,1) → (0.5, 0.25, 0.25)', () => {
  near(barycentric([1, 1], [0, 0], [4, 0], [0, 4]), [0.5, 0.25, 0.25]);
});

it('в вершинах веса (1,0,0), (0,1,0), (0,0,1)', () => {
  const A = [0, 0], B = [4, 0], C = [0, 4];
  near(barycentric(A, A, B, C), [1, 0, 0]);
  near(barycentric(B, A, B, C), [0, 1, 0]);
  near(barycentric(C, A, B, C), [0, 0, 1]);
});

it('центроид — по одной трети', () => {
  const A = [1, 1], B = [5, 2], C = [2, 6];
  const g = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
  near(barycentric(g, A, B, C), [1 / 3, 1 / 3, 1 / 3]);
});

it('точка вне треугольника — есть отрицательный вес, сумма всё равно 1', () => {
  const r = barycentric([5, 5], [0, 0], [4, 0], [0, 4]);
  expect(r.some((x) => x < 0)).toBe(true);
  expect(r[0] + r[1] + r[2]).toBeCloseTo(1, 9);
  near(r, [-1.5, 1.25, 1.25]);
});

it('точка вне: конкретные числа', () => {
  // P = (−1, 1): u = 1 − (−1/4) − 1/4 = 1, v = −0.25, w = 0.25
  near(barycentric([-1, 1], [0, 0], [4, 0], [0, 4]), [1, -0.25, 0.25]);
});

it('восстановление: веса, собранные в точку, дают исходный P (произвольный треугольник)', () => {
  const A = [1, 1], B = [5, 2], C = [2, 6];
  const w = [0.2, 0.3, 0.5];
  const P = [
    w[0] * A[0] + w[1] * B[0] + w[2] * C[0],
    w[0] * A[1] + w[1] * B[1] + w[2] * C[1],
  ];
  near(barycentric(P, A, B, C), w);
});

it('порядок обхода не важен: по часовой и против дают те же веса', () => {
  const A = [0, 0], B = [4, 0], C = [0, 4];
  near(barycentric([1, 1], A, C, B), [0.5, 0.25, 0.25]);
});

it('вырожденный треугольник (три точки на прямой) — null', () => {
  expect(barycentric([1, 1], [0, 0], [1, 1], [2, 2])).toBeNull();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Веса `(u, v, w)` отвечают сразу на два вопроса: «внутри ли точка» (все ≥ 0) и «чему равно значение в этой точке» (`u·цвет_a + v·цвет_b + w·цвет_c`). На этом построена вся растеризация.' },
      { title: 'Идея с площадями', text: 'Вес вершины — доля площади треугольника, лежащей против неё: вес A = площадь(P, B, C) / площадь(A, B, C). Чем ближе P к A, тем больше треугольник PBC и тем ближе вес к 1.' },
      { title: 'Площадь со знаком', text: 'Берём «удвоенную площадь» через перекрёстное произведение; её знак зависит от порядка вершин. Знак сохраняется и в числителе, и в знаменателе — поэтому делить можно и для обхода по часовой, и против.', code: 'const area2 = (p, q, r) => (q[0]-p[0])*(r[1]-p[1]) - (q[1]-p[1])*(r[0]-p[0]);' },
      { title: 'Вырождение', text: 'Если три вершины на одной прямой, площадь равна нулю и делить нельзя — возвращаем `null`.' },
    ],
    mistakes: [
      'Брать площадь по модулю: веса потеряют знак, и точки вне треугольника станут «внутри».',
      'Перепутать, какой вес к какой вершине: вес A считается по треугольнику, где A **заменена** на P (то есть PBC).',
      'Не проверить вырожденность и получить `NaN` из деления на ноль.',
    ],
  },
  hints: [
    'Сначала `total = area2(a, b, c)`. Если он по модулю меньше `1e-12` — `null`.',
    '`u = area2(p, b, c) / total` — вершина `a` заменена на `p`; аналогично для `v` и `w`.',
    'Проверка: сумма весов должна быть 1, а `u·a + v·b + w·c` — равна `p`.',
  ],
});

export const rayTriangle = exercise({
  id: 'math-ray-triangle',
  title: '🔧 rayTriangle: алгоритм Мёллера–Трумбора',
  level: 'S',
  starter: `
// Луч origin + t·dir (dir не обязательно единичный) и треугольник a, b, c — все [x, y, z].
// rayTriangle(origin, dir, a, b, c, options?) → null или { t, bary: [wa, wb, wc] }:
//   t    — параметр пересечения (t >= 0), bary — барицентрические веса вершин a, b, c в точке попадания.
// options.cullBack === true — «изнанка» (луч идёт вдоль нормали, т. е. смотрит на треугольник сзади) не считается.
// Нормаль (a→b→c) = (b − a) × (c − a); лицевая сторона — та, откуда вершины видны против часовой.
//
// Алгоритм Мёллера–Трумбора:
//   e1 = b − a,  e2 = c − a
//   p = dir × e2,  det = e1 · p        // det ≈ 0 → луч параллелен плоскости → null
//   tv = origin − a
//   u = (tv · p) / det                 // вес вершины b;  u < 0 или u > 1 → null
//   q = tv × e1
//   v = (dir · q) / det                // вес вершины c;  v < 0 или u + v > 1 → null
//   t = (e2 · q) / det                 // t < 0 → треугольник позади → null
//   вес вершины a = 1 − u − v
// С cullBack: если det <= eps (луч смотрит «в спину» треугольнику), сразу null.
function rayTriangle(origin, dir, a, b, c, options) {
  return null;
}
`,
  solution: `
function rayTriangle(origin, dir, a, b, c, options) {
  const sub = (x, y) => [x[0] - y[0], x[1] - y[1], x[2] - y[2]];
  const dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2];
  const cross = (x, y) => [
    x[1] * y[2] - x[2] * y[1],
    x[2] * y[0] - x[0] * y[2],
    x[0] * y[1] - x[1] * y[0],
  ];
  const eps = 1e-9;
  const cullBack = !!(options && options.cullBack);
  const e1 = sub(b, a);
  const e2 = sub(c, a);
  const p = cross(dir, e2);
  const det = dot(e1, p);
  if (cullBack ? det < eps : Math.abs(det) < eps) return null;
  const tv = sub(origin, a);
  const u = dot(tv, p) / det;
  if (u < 0 || u > 1) return null;
  const q = cross(tv, e1);
  const v = dot(dir, q) / det;
  if (v < 0 || u + v > 1) return null;
  const t = dot(e2, q) / det;
  if (t < 0) return null;
  return { t, bary: [1 - u - v, u, v] };
}
`,
  tests: `
const A = [0, 0, 0], B = [4, 0, 0], C = [0, 4, 0];

it('пример из урока: луч сверху в точку (1, 1, 0) → t = 5, веса (0.5, 0.25, 0.25)', () => {
  const r = rayTriangle([1, 1, 5], [0, 0, -1], A, B, C);
  expect(r).not.toBeNull();
  expect(r.t).toBeCloseTo(5, 9);
  expect(r.bary[0]).toBeCloseTo(0.5, 9);
  expect(r.bary[1]).toBeCloseTo(0.25, 9);
  expect(r.bary[2]).toBeCloseTo(0.25, 9);
});

it('попадание ровно в вершину A', () => {
  const r = rayTriangle([0, 0, 5], [0, 0, -1], A, B, C);
  expect(r).not.toBeNull();
  expect(r.bary[0]).toBeCloseTo(1, 9);
});

it('промах: точка (3, 3) вне треугольника (u + v > 1)', () => {
  expect(rayTriangle([3, 3, 5], [0, 0, -1], A, B, C)).toBeNull();
});

it('промах: точка (−1, 1) вне (u < 0)', () => {
  expect(rayTriangle([-1, 1, 5], [0, 0, -1], A, B, C)).toBeNull();
});

it('треугольник позади луча — null', () => {
  expect(rayTriangle([1, 1, 5], [0, 0, 1], A, B, C)).toBeNull();
});

it('луч параллелен плоскости — null', () => {
  expect(rayTriangle([1, 1, 5], [1, 0, 0], A, B, C)).toBeNull();
});

it('изнанка: по умолчанию считается, с cullBack — нет', () => {
  const o = [1, 1, -5];
  const d = [0, 0, 1];
  const both = rayTriangle(o, d, A, B, C);
  expect(both).not.toBeNull();
  expect(both.t).toBeCloseTo(5, 9);
  expect(rayTriangle(o, d, A, B, C, { cullBack: true })).toBeNull();
});

it('с cullBack лицевая сторона по-прежнему попадает', () => {
  const r = rayTriangle([1, 1, 5], [0, 0, -1], A, B, C, { cullBack: true });
  expect(r).not.toBeNull();
  expect(r.t).toBeCloseTo(5, 9);
});

it('dir не единичный: t делится на длину', () => {
  const r = rayTriangle([1, 1, 5], [0, 0, -2], A, B, C);
  expect(r.t).toBeCloseTo(2.5, 9);
});

it('наклонный луч: точка origin + t·dir = сумма вершин с весами', () => {
  const o = [-2, -1, 6];
  const d = [1.2, 0.8, -3];
  const r = rayTriangle(o, d, A, B, C);
  expect(r).not.toBeNull();
  const hit = [o[0] + r.t * d[0], o[1] + r.t * d[1], o[2] + r.t * d[2]];
  const [wa, wb, wc] = r.bary;
  expect(wa + wb + wc).toBeCloseTo(1, 9);
  [0, 1, 2].forEach((i) => expect(wa * A[i] + wb * B[i] + wc * C[i]).toBeCloseTo(hit[i], 9));
  expect(hit[2]).toBeCloseTo(0, 9);
});

it('треугольник смещён от начала координат по всем осям', () => {
  const r = rayTriangle([2, 3, 10], [0, 0, -1], [1, 2, 3], [5, 2, 3], [1, 6, 3]);
  expect(r).not.toBeNull();
  expect(r.t).toBeCloseTo(7, 9);
  expect(r.bary[0]).toBeCloseTo(0.5, 9);
  expect(r.bary[1]).toBeCloseTo(0.25, 9);
  expect(r.bary[2]).toBeCloseTo(0.25, 9);
});

it('треугольник не в плоскости z = 0 (повёрнутый)', () => {
  const a = [0, 0, 0], b = [0, 4, 0], c = [0, 0, 4];
  const r = rayTriangle([5, 1, 1], [-1, 0, 0], a, b, c);
  expect(r).not.toBeNull();
  expect(r.t).toBeCloseTo(5, 9);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что решаем', text: 'Точка в треугольнике: `A + u·(B − A) + v·(C − A)`. Приравниваем её к `origin + t·dir` и получаем систему из трёх уравнений (по x, y, z) с тремя неизвестными `u`, `v`, `t`.' },
      { title: 'Готовые формулы', text: 'Решение системы (его вывод — «для любопытных» в уроке) сводится к двум векторным и нескольким скалярным произведениям: `p = dir × e2`, `det = e1 · p`, дальше `u`, `q`, `v`, `t` — по таблице в уроке.', code: 'const p = cross(dir, e2);\nconst det = dot(e1, p);' },
      { title: 'Ранние выходы', text: 'После каждого найденного числа проверяем и сразу выходим: `det ≈ 0` — параллельно, `u` вне [0, 1] — промах, `v < 0` или `u + v > 1` — промах, `t < 0` — позади. Так большинство лучей отсекается после пары умножений.' },
      { title: 'Лицевая сторона', text: '`det > 0` значит, что луч идёт против нормали `e1 × e2`, то есть смотрит на лицо. С `cullBack` отбрасываем `det <= eps` и лучи с обратной стороны; без него берём любой `det`, кроме нулевого — знак всё равно сократится при делении.' },
      { title: 'Результат', text: 'Возвращаем `t` и веса вершин `[1 − u − v, u, v]`: вес `a`, вес `b`, вес `c`. По ним можно интерполировать цвет, нормаль или текстурные координаты.' },
    ],
    mistakes: [
      'Путать, какой вес чей: `u` — вес вершины **b**, `v` — вес **c**, а вес **a** равен `1 − u − v`.',
      'Забыть `t < 0`: тогда треугольники позади камеры «видны».',
      'С `cullBack` проверять `Math.abs(det) < eps` вместо `det < eps`: изнанка пройдёт.',
      'Считать всё до конца и проверять условия в самом конце: тысячи лучей на тысячи треугольников — отсекайте промахи как можно раньше.',
    ],
  },
  hints: [
    'Нужны три помощника: `sub`, `dot`, `cross`. Сначала `e1 = b − a`, `e2 = c − a`.',
    'Идите строго по комментарию: `p = dir × e2`, `det = e1·p`, `tv = origin − a`, `u`, `q = tv × e1`, `v`, `t`.',
    '`cullBack`: `if (det < eps) return null`; иначе `if (Math.abs(det) < eps) return null`.',
  ],
});

export const valueNoise = exercise({
  id: 'math-value-noise-fbm',
  title: 'valueNoise2D и fbm: шум по решётке',
  level: 'M',
  starter: `
// hash2 уже написана: по целым (ix, iy) и seed возвращает псевдослучайное число в [0, 1).
// Одни и те же аргументы дают одно и то же число — шум воспроизводим.
function hash2(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

// valueNoise2D(x, y, seed = 0): шум в точке (x, y).
//   1. Найдите клетку: x0 = floor(x), y0 = floor(y); дробные части tx = x − x0, ty = y − y0.
//   2. Сгладьте: fx = tx·tx·(3 − 2·tx), fy — так же.
//   3. Возьмите hash2 в четырёх углах клетки, по x интерполируйте lerp(a, b, f), затем по y.
// В узлах решётки (целые x, y) результат равен hash2(x, y, seed).
function valueNoise2D(x, y, seed = 0) {
  return 0;
}

// fbm(x, y, { octaves = 4, lacunarity = 2, gain = 0.5, seed = 0 } = {}): сумма октав.
//   октава i: частота lacunarity^i, амплитуда gain^i, значение valueNoise2D(x·частота, y·частота, seed + i).
//   Результат = (Σ амплитуда·значение) / (Σ амплитуда) — остаётся в [0, 1).
function fbm(x, y, options = {}) {
  return 0;
}
`,
  solution: `
function hash2(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed = 0) {
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const tx = x - x0;
  const ty = y - y0;
  const fx = tx * tx * (3 - 2 * tx);
  const fy = ty * ty * (3 - 2 * ty);
  const a = hash2(x0, y0, seed);
  const b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed);
  const d = hash2(x0 + 1, y0 + 1, seed);
  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function fbm(x, y, options = {}) {
  const { octaves = 4, lacunarity = 2, gain = 0.5, seed = 0 } = options;
  let sum = 0;
  let norm = 0;
  let freq = 1;
  let amp = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + i);
    norm += amp;
    freq *= lacunarity;
    amp *= gain;
  }
  return sum / norm;
}
`,
  tests: `
it('в узлах решётки шум равен hash2', () => {
  expect(valueNoise2D(3, -2, 7)).toBeCloseTo(hash2(3, -2, 7), 12);
  expect(valueNoise2D(0, 0)).toBeCloseTo(hash2(0, 0, 0), 12);
});

it('воспроизводим: те же аргументы — тот же результат', () => {
  expect(valueNoise2D(1.37, 4.82, 5)).toBe(valueNoise2D(1.37, 4.82, 5));
});

it('seed меняет картинку', () => {
  let diff = 0;
  for (let i = 0; i < 20; i++) {
    if (Math.abs(valueNoise2D(i * 0.37, i * 0.21, 1) - valueNoise2D(i * 0.37, i * 0.21, 2)) > 1e-6) diff++;
  }
  expect(diff).toBeGreaterThan(15);
});

it('значения в [0, 1), в том числе при отрицательных координатах', () => {
  for (let i = -30; i < 30; i++) {
    for (let j = -30; j < 30; j++) {
      const v = valueNoise2D(i * 0.37, j * 0.53, 3);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  }
});

it('середина клетки (0.5, 0.5) — среднее четырёх углов', () => {
  const avg = (hash2(2, 3, 9) + hash2(3, 3, 9) + hash2(2, 4, 9) + hash2(3, 4, 9)) / 4;
  expect(valueNoise2D(2.5, 3.5, 9)).toBeCloseTo(avg, 9);
});

it('сглаживание: на четверти клетки используется 3t² − 2t³, а не t', () => {
  // y — целое, поэтому вес нижнего ряда 0; остаётся интерполяция по x с fade(0.25) = 0.15625
  const a = hash2(0, 0, 0);
  const b = hash2(1, 0, 0);
  expect(valueNoise2D(0.25, 0, 0)).toBeCloseTo(a + (b - a) * 0.15625, 9);
});

it('отрицательные координаты: floor, а не округление к нулю', () => {
  // x = −0.25 лежит в клетке [−1, 0], tx = 0.75, fade(0.75) = 0.84375
  const a = hash2(-1, 0, 4);
  const b = hash2(0, 0, 4);
  expect(valueNoise2D(-0.25, 0, 4)).toBeCloseTo(a + (b - a) * 0.84375, 9);
});

it('непрерывность: рядом лежащие точки дают близкие значения, и на стыке клеток тоже', () => {
  [0.3, 0.9999, 1.5, -0.5].forEach((x) => {
    const d = Math.abs(valueNoise2D(x + 1e-5, 0.4, 2) - valueNoise2D(x, 0.4, 2));
    expect(d).toBeLessThan(1e-3);
  });
  const left = valueNoise2D(0.9999999, 0.4, 2);
  const right = valueNoise2D(1.0000001, 0.4, 2);
  expect(Math.abs(left - right)).toBeLessThan(1e-5);
});

it('fbm с одной октавой равен valueNoise2D', () => {
  expect(fbm(1.3, 2.7, { octaves: 1, seed: 4 })).toBeCloseTo(valueNoise2D(1.3, 2.7, 4), 12);
});

it('fbm: сумма трёх октав по формуле с нормировкой', () => {
  const x = 1.3, y = 2.7;
  const want =
    (1 * valueNoise2D(x, y, 0) + 0.5 * valueNoise2D(x * 2, y * 2, 1) + 0.25 * valueNoise2D(x * 4, y * 4, 2)) / 1.75;
  expect(fbm(x, y, { octaves: 3 })).toBeCloseTo(want, 12);
});

it('fbm: значения в [0, 1] и параметры по умолчанию работают', () => {
  for (let i = 0; i < 40; i++) {
    const v = fbm(i * 0.31, i * 0.17);
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  }
});

it('fbm: lacunarity и gain влияют на результат', () => {
  const base = fbm(1.3, 2.7, { octaves: 4 });
  expect(fbm(1.3, 2.7, { octaves: 4, gain: 0.8 })).not.toBeCloseTo(base, 6);
  expect(fbm(1.3, 2.7, { octaves: 4, lacunarity: 3 })).not.toBeCloseTo(base, 6);
});

it('больше октав — больше мелкой «ряби» между соседними точками', () => {
  const roughness = (oct) => {
    let s = 0;
    for (let i = 0; i < 200; i++) s += Math.abs(fbm(i * 0.02 + 0.1, 0.3, { octaves: oct, gain: 0.7 }) - fbm((i + 1) * 0.02 + 0.1, 0.3, { octaves: oct, gain: 0.7 }));
    return s;
  };
  expect(roughness(6)).toBeGreaterThan(roughness(1) * 1.3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Случайные числа расставляем только в узлах целочисленной решётки (`hash2`), а между узлами плавно интерполируем. Получается гладкая «холмистая» поверхность, которая выглядит случайной, но воспроизводится по seed.' },
      { title: 'Клетка и позиция в ней', text: 'Целая часть `floor(x)` выбирает клетку (для отрицательных чисел именно `floor`, а не `Math.trunc`), дробная часть `tx = x − floor(x)` — положение внутри клетки.', code: 'const x0 = Math.floor(x);\nconst tx = x - x0;' },
      { title: 'Сглаживание и билинейная интерполяция', text: 'Вес `tx` пропускаем через `3t² − 2t³`, затем дважды `lerp`: сначала по x вдоль верхнего и нижнего рядов клетки, потом по y между результатами.', code: 'const top = a + (b - a) * fx;\nconst bottom = c + (d - c) * fx;\nreturn top + (bottom - top) * fy;' },
      { title: 'fBm', text: 'Складываем несколько слоёв шума: у каждого следующего частота выше (`lacunarity`), а вклад меньше (`gain`). Делим на сумму амплитуд, чтобы результат остался в [0, 1). Для каждой октавы берём `seed + i`, чтобы слои не повторяли друг друга.' },
    ],
    mistakes: [
      'Брать `Math.trunc` или `parseInt` вместо `Math.floor`: для отрицательных координат выбирается не та клетка (−0.25 попадает в [0, 1] вместо [−1, 0]), и около нуля картинка отражается зеркально.',
      'Забыть сглаживание: шум получится «квадратным», с видимыми линиями решётки.',
      'Не нормировать fBm: сумма выйдет за 1, и цвет «пережжёт».',
      'Брать один и тот же seed для всех октав: слои усиливают друг друга в одних и тех же местах.',
    ],
  },
  hints: [
    'Сначала сделайте `valueNoise2D` и проверьте целые координаты: там должен быть ровно `hash2`.',
    'Сглаженный вес: `f = t * t * (3 - 2 * t)`; затем `lerp(a, b, f) = a + (b - a) * f` по x и по y.',
    'В `fbm` в цикле по октавам умножайте `freq *= lacunarity`, `amp *= gain`, а в конце делите сумму на накопленную `norm`.',
  ],
});

export const baryDemo = playground({
  id: 'math-barycentric-demo',
  title: 'Барицентрические координаты: цвет в каждой точке треугольника',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

const A = [20, 180];  // красная вершина
const B = [220, 180]; // зелёная
const C = [120, 20];  // синяя

const area2 = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
function bary(p, a, b, c) {
  const t = area2(a, b, c);
  return [area2(p, b, c) / t, area2(a, p, c) / t, area2(a, b, p) / t];
}

export default function App() {
  const ref = useRef(null);
  const [p, setP] = useState([120, 120]);

  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    const img = ctx.createImageData(240, 200);
    for (let y = 0; y < 200; y++) {
      for (let x = 0; x < 240; x++) {
        const [u, v, w] = bary([x + 0.5, y + 0.5], A, B, C);
        const i = (y * 240 + x) * 4;
        if (u >= 0 && v >= 0 && w >= 0) {
          // цвет вершины a — красный, b — зелёный, c — синий: смешиваем по весам
          img.data[i] = 255 * u;
          img.data[i + 1] = 255 * v;
          img.data[i + 2] = 255 * w;
          img.data[i + 3] = 255;
        } else {
          img.data[i + 3] = 0;
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }, []);

  const [u, v, w] = bary(p, A, B, C);
  const inside = u >= 0 && v >= 0 && w >= 0;
  const f = (n) => n.toFixed(2);

  return (
    <div>
      <canvas
        ref={ref}
        width={240}
        height={200}
        style={{ border: '1px dashed #8886', cursor: 'crosshair' }}
        onMouseMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setP([e.clientX - r.left, e.clientY - r.top]);
        }}
      />
      <pre style={{ margin: 0 }}>{'P = (' + Math.round(p[0]) + ', ' + Math.round(p[1]) + ')'}</pre>
      <pre style={{ margin: 0 }}>{'u (красный) = ' + f(u) + '   v (зелёный) = ' + f(v) + '   w (синий) = ' + f(w)}</pre>
      <p>{inside ? 'Внутри: все веса ≥ 0, цвет — их смесь.' : 'Снаружи: хотя бы один вес отрицательный.'}</p>
    </div>
  );
}
`,
});

export const noiseDemo = playground({
  id: 'math-noise-demo',
  title: 'Карта шума: value noise и fBm',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

function hash2(ix, iy, seed) {
  let h = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed) {
  const x0 = Math.floor(x), y0 = Math.floor(y);
  const tx = x - x0, ty = y - y0;
  const fx = tx * tx * (3 - 2 * tx), fy = ty * ty * (3 - 2 * ty);
  const a = hash2(x0, y0, seed), b = hash2(x0 + 1, y0, seed);
  const c = hash2(x0, y0 + 1, seed), d = hash2(x0 + 1, y0 + 1, seed);
  const top = a + (b - a) * fx, bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function fbm(x, y, octaves, gain, seed) {
  let sum = 0, norm = 0, freq = 1, amp = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * valueNoise2D(x * freq, y * freq, seed + i);
    norm += amp;
    freq *= 2;
    amp *= gain;
  }
  return sum / norm;
}

export default function App() {
  const ref = useRef(null);
  const [octaves, setOctaves] = useState(1);
  const [gain, setGain] = useState(0.5);
  const [scale, setScale] = useState(6);
  const [seed, setSeed] = useState(1);

  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    const size = 200;
    const img = ctx.createImageData(size, size);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = fbm((x / size) * scale, (y / size) * scale, octaves, gain, seed);
        const g = Math.round(v * 255);
        const i = (y * size + x) * 4;
        img.data[i] = g;
        img.data[i + 1] = g;
        img.data[i + 2] = g;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }, [octaves, gain, scale, seed]);

  const slider = (label, value, set, min, max, step) => (
    <label style={{ display: 'block' }}>
      {label} {value} <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <div>
      {slider('октавы', octaves, setOctaves, 1, 6, 1)}
      {slider('gain', gain, setGain, 0.2, 0.8, 0.05)}
      {slider('масштаб (клеток на картинку)', scale, setScale, 2, 16, 1)}
      {slider('seed', seed, setSeed, 1, 20, 1)}
      <canvas ref={ref} width={200} height={200} style={{ border: '1px dashed #8886', marginTop: 8 }} />
      <p>Одна октава — гладкие «пятна» с видимой решёткой; с каждой следующей добавляются более мелкие детали.</p>
    </div>
  );
}
`,
});
