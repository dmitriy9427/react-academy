import { exercise, playground, quiz } from '../../src/data/types';

export const gimbalQuiz = quiz({
  id: 'math-rotations-gimbal-quiz',
  level: 'M',
  question:
    'Камера задана углами Эйлера в порядке XYZ. Игрок наклонил её ровно на 90° по оси Y (смотрит вертикально вверх). Что произойдёт при вращении вокруг X и вокруг Z?',
  options: [
    {
      text: 'Обе оси начнут вращать камеру вокруг одной и той же прямой: одна степень свободы потеряна — это и есть gimbal lock',
      correct: true,
      explain:
        'Поворот Y на 90° переводит ось Z в положение оси X. Поэтому `Rx(α)·Ry(90°)·Rz(γ) = Rx(α+γ)·Ry(90°)`: результат зависит только от суммы `α + γ`, а не от каждого угла отдельно. Из трёх «ручек» остались две. Квартернион этой проблемы не имеет: у него нет «вложенных колец».',
    },
    { text: 'Ничего особенного: оси X и Z по-прежнему независимы', explain: 'Независимы они только пока Y не равен ±90°. На самом градусе оси совпадают.' },
    { text: 'Камера перестанет поворачиваться вообще', explain: 'Повороты продолжают работать, просто два разных угла дают одно и то же вращение. Потеряна не сама возможность вращать, а одна из независимых осей.' },
    { text: 'Это баг three.js, он исправлен в новых версиях', explain: 'Это свойство самого представления «три угла по порядку». Любая библиотека, которая хранит Эйлера, ведёт себя так же.' },
  ],
});

export const quatQuiz = quiz({
  id: 'math-rotations-quat-quiz',
  level: 'M',
  question: 'Кватернионы `q = (x, y, z, w)` и `−q = (−x, −y, −z, −w)` — это…',
  options: [
    {
      text: 'Один и тот же поворот: ось `−n` на угол `2π − θ` приводит к тому же положению. Поэтому при slerp знак нужно выбирать так, чтобы идти кратчайшим путём',
      correct: true,
      explain:
        'Кватернионы «обёртывают» повороты дважды: каждому повороту соответствуют два кватерниона, `q` и `−q`. Если скалярное произведение `a·b < 0`, они лежат «на разных сторонах» сферы, и slerp пошёл бы длинным путём — достаточно заменить `b` на `−b`.',
    },
    { text: 'Противоположные повороты: `−q` отменяет `q`', explain: 'Отменяет поворот сопряжённый кватернион `q* = (−x, −y, −z, w)`, у которого меняется знак только у вектора.' },
    { text: 'Разные повороты на один и тот же угол в противоположные стороны', explain: 'Поворот в обратную сторону — это сопряжение `q*`, а не смена знака всех четырёх чисел.' },
    { text: 'Один из них — не единичный, его надо нормализовать', explain: 'Длина у обоих одинаковая и равна 1: смена знака длину не меняет.' },
  ],
});

export const fromAxisAngle = exercise({
  id: 'math-quat-from-axis-angle',
  title: 'fromAxisAngle: кватернион из оси и угла',
  level: 'M',
  starter: `
// Кватернион — массив [x, y, z, w] (порядок как в three.js: сначала «векторная часть», потом w).
// fromAxisAngle(axis, angle) -> кватернион поворота на angle радиан вокруг оси axis (вектор [x, y, z]).
//   [x, y, z] = ось_единичная · sin(angle / 2),  w = cos(angle / 2)
// Ось может быть любой длины — её нужно нормализовать. Нулевая ось -> тождественный поворот [0, 0, 0, 1].
function fromAxisAngle(axis, angle) {
  return [0, 0, 0, 0];
}
`,
  solution: `
function fromAxisAngle(axis, angle) {
  const len = Math.hypot(axis[0], axis[1], axis[2]);
  if (len < 1e-12) return [0, 0, 0, 1];
  const s = Math.sin(angle / 2) / len;
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
}
`,
  tests: `
const near = (got, want) => {
  expect(got).toHaveLength(want.length);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
};

it('поворот на 90° вокруг z', () => {
  const s = Math.SQRT1_2;
  near(fromAxisAngle([0, 0, 1], Math.PI / 2), [0, 0, s, s]);
});

it('нулевой угол — тождественный поворот', () => {
  near(fromAxisAngle([1, 0, 0], 0), [0, 0, 0, 1]);
});

it('поворот на 180° вокруг x: w = 0', () => {
  near(fromAxisAngle([1, 0, 0], Math.PI), [1, 0, 0, 0]);
});

it('ось нормализуется', () => {
  near(fromAxisAngle([0, 0, 5], Math.PI / 2), fromAxisAngle([0, 0, 1], Math.PI / 2));
  const q = fromAxisAngle([1, 2, 3], 1.1);
  expect(Math.hypot(...q)).toBeCloseTo(1, 9);
});

it('нулевая ось — тождественный поворот, а не NaN', () => {
  near(fromAxisAngle([0, 0, 0], 1), [0, 0, 0, 1]);
});

it('отрицательный угол — сопряжённый кватернион', () => {
  const a = fromAxisAngle([0, 1, 0], 0.8);
  const b = fromAxisAngle([0, 1, 0], -0.8);
  near(b, [-a[0], -a[1], -a[2], a[3]]);
});

it('не меняет входную ось', () => {
  const axis = [0, 0, 5];
  fromAxisAngle(axis, 1);
  expect(axis).toEqual([0, 0, 5]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Людям удобно думать «повернуть на 30° вокруг оси Y», а движку — хранить 4 числа. `fromAxisAngle` — переходник между этими мирами.' },
      { title: 'Нормализуем ось', text: 'Формула работает только для оси длины 1. Делим координаты на длину; если длина почти ноль, оси нет — возвращаем «никуда не поворачивать».', code: `const len = Math.hypot(axis[0], axis[1], axis[2]);\nif (len < 1e-12) return [0, 0, 0, 1];` },
      { title: 'Половинный угол', text: 'В записи кватерниона стоит **половина** угла: `sin(θ/2)` умножается на ось, `cos(θ/2)` идёт в `w`. Почему половина — объясняется в теории: поворот вектора применяет кватернион «с двух сторон».', code: `const s = Math.sin(angle / 2) / len;\nreturn [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];` },
    ],
    mistakes: [
      'Забыть про половину угла: `sin(angle)` вместо `sin(angle / 2)` даёт поворот вдвое больше.',
      'Не нормализовать ось: результат не будет единичным и поворот «поплывёт» масштабом.',
      'Поменять порядок: в three.js `w` — последний элемент, а не первый.',
    ],
  },
  hints: [
    'Сначала найдите длину оси: `Math.hypot(x, y, z)`.',
    'Три первых числа результата — единичная ось, умноженная на `sin(angle / 2)`. Последнее — `cos(angle / 2)`.',
    'Проверка: при `angle = 0` должно получиться `[0, 0, 0, 1]`.',
  ],
});

export const quatMultiply = exercise({
  id: 'math-quat-multiply',
  title: 'quatMultiply: композиция поворотов',
  level: 'M',
  starter: `
// Кватернион — [x, y, z, w]. quatMultiply(a, b) -> кватернион a·b.
// Порядок как у матриц: сначала применяется b, потом a.
// Произведение Гамильтона (векторная часть v = (x, y, z)):
//   w = aw·bw − a.v · b.v
//   v = aw·b.v + bw·a.v + a.v × b.v        (× — векторное произведение)
// Вход не менять, вернуть новый массив.
function quatMultiply(a, b) {
  return b;
}
`,
  solution: `
function quatMultiply(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}
`,
  tests: `
const s = Math.SQRT1_2;
const I = [0, 0, 0, 1];
const qx90 = [s, 0, 0, s];
const qz90 = [0, 0, s, s];
const near = (got, want) => {
  expect(got).toHaveLength(want.length);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
};

it('тождественный кватернион ничего не меняет', () => {
  near(quatMultiply(I, qx90), qx90);
  near(quatMultiply(qx90, I), qx90);
});

it('z90 · x90 = (0.5, 0.5, 0.5, 0.5): 120° вокруг (1, 1, 1)', () => {
  near(quatMultiply(qz90, qx90), [0.5, 0.5, 0.5, 0.5]);
});

it('порядок важен: x90 · z90 = (0.5, −0.5, 0.5, 0.5)', () => {
  near(quatMultiply(qx90, qz90), [0.5, -0.5, 0.5, 0.5]);
});

it('два поворота по 90° вокруг z дают поворот на 180°', () => {
  near(quatMultiply(qz90, qz90), [0, 0, 1, 0]);
});

it('q · q* = тождественный', () => {
  const q = [0.1, 0.2, 0.3, Math.sqrt(1 - 0.14)];
  near(quatMultiply(q, [-q[0], -q[1], -q[2], q[3]]), I);
});

it('ассоциативность', () => {
  const a = qx90;
  const b = qz90;
  const c = [0, s, 0, s];
  near(quatMultiply(quatMultiply(a, b), c), quatMultiply(a, quatMultiply(b, c)));
});

it('входные массивы не меняются', () => {
  const a = [...qx90];
  const b = [...qz90];
  quatMultiply(a, b);
  expect(a).toEqual(qx90);
  expect(b).toEqual(qz90);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Два поворота подряд — это один поворот. Умножение кватернионов и есть «сложение поворотов», аналог умножения матриц, но в 4 числах вместо 9 или 16.' },
      { title: 'Разбор на части', text: 'Кватернион — это пара «скаляр `w` + вектор `v`». Произведение: новый `w` = `aw·bw − a.v·b.v` (скалярное произведение векторных частей), новый вектор = `aw·b.v + bw·a.v + a.v × b.v` (с векторным произведением). Формулу достаточно разложить покомпонентно.' },
      { title: 'Покомпонентно', text: 'Раскройте векторное произведение `a.v × b.v = (ay·bz − az·by, az·bx − ax·bz, ax·by − ay·bx)` и добавьте остальные слагаемые.', code: `x = aw*bx + ax*bw + ay*bz - az*by` },
      { title: 'Проверка порядка', text: 'Самый надёжный тест — пример из теории: `z90 · x90 = (0.5, 0.5, 0.5, 0.5)`, а в обратном порядке получается другой кватернион. Если ваш результат совпал для обоих порядков — перепутаны знаки при векторном произведении.' },
    ],
    mistakes: [
      'Умножать поэлементно (`a[i] * b[i]`) — это не произведение кватернионов.',
      'Ошибиться в знаках векторного произведения: тогда `a·b` и `b·a` совпадут или тест на `q·q*` не даст единицы.',
      'Мутировать входной массив, пока ещё читаешь из него.',
    ],
  },
  hints: [
    'Сначала распакуйте `[ax, ay, az, aw]` и `[bx, by, bz, bw]`.',
    '`w` результата: `aw*bw - ax*bx - ay*by - az*bz`.',
    'Остальные три компоненты строятся по шаблону `aw*b? + a?*bw ± (векторное произведение)`; сверяйтесь с примером `z90 · x90`.',
  ],
});

export const rotateVector = exercise({
  id: 'math-quat-rotate-vector',
  title: 'rotateVector: повернуть вектор кватернионом',
  level: 'M',
  starter: `
// rotateVector(q, v) -> вектор v, повёрнутый единичным кватернионом q = [x, y, z, w].
// Вход v = [x, y, z]. Математически это q · (0, v) · q*, но считать произведения целиком
// не нужно: есть короткий вариант
//   t  = 2 · (q.xyz × v)
//   v' = v + w · t + (q.xyz × t)
// где × — векторное произведение.
function rotateVector(q, v) {
  return v;
}
`,
  solution: `
function rotateVector(q, v) {
  const [qx, qy, qz, qw] = q;
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const t = cross([qx, qy, qz], v).map((c) => 2 * c);
  const u = cross([qx, qy, qz], t);
  return [v[0] + qw * t[0] + u[0], v[1] + qw * t[1] + u[1], v[2] + qw * t[2] + u[2]];
}
`,
  tests: `
const s = Math.SQRT1_2;
const near = (got, want) => {
  expect(got).toHaveLength(3);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
};

it('тождественный кватернион не меняет вектор', () => {
  near(rotateVector([0, 0, 0, 1], [1, 2, 3]), [1, 2, 3]);
});

it('90° вокруг z: (1, 0, 0) -> (0, 1, 0)', () => {
  near(rotateVector([0, 0, s, s], [1, 0, 0]), [0, 1, 0]);
});

it('90° вокруг z: (0, 1, 0) -> (−1, 0, 0)', () => {
  near(rotateVector([0, 0, s, s], [0, 1, 0]), [-1, 0, 0]);
});

it('вектор вдоль оси не меняется', () => {
  near(rotateVector([0, 0, s, s], [0, 0, 5]), [0, 0, 5]);
});

it('180° вокруг x: (0, 1, 2) -> (0, −1, −2)', () => {
  near(rotateVector([1, 0, 0, 0], [0, 1, 2]), [0, -1, -2]);
});

it('120° вокруг (1, 1, 1): x -> y -> z -> x', () => {
  const q = [0.5, 0.5, 0.5, 0.5];
  near(rotateVector(q, [1, 0, 0]), [0, 1, 0]);
  near(rotateVector(q, [0, 1, 0]), [0, 0, 1]);
  near(rotateVector(q, [0, 0, 1]), [1, 0, 0]);
});

it('длина вектора сохраняется', () => {
  const q = [0.1, 0.5, -0.3, 0];
  const n = Math.hypot(...q);
  const u = q.map((c) => c / n);
  const r = rotateVector(u, [3, -4, 12]);
  expect(Math.hypot(...r)).toBeCloseTo(13, 6);
});

it('q и −q поворачивают одинаково', () => {
  const q = [0.2, 0.4, 0.4, 0.8];
  const n = Math.hypot(...q);
  const u = q.map((c) => c / n);
  near(rotateVector(u.map((c) => -c), [1, 2, 3]), rotateVector(u, [1, 2, 3]));
});

it('входные массивы не меняются', () => {
  const q = [0, 0, s, s];
  const v = [1, 0, 0];
  rotateVector(q, v);
  expect(v).toEqual([1, 0, 0]);
  expect(q).toEqual([0, 0, s, s]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Вектор `v` превращают в кватернион `(v, 0)`, затем считают `q · (v, 0) · q*`: у результата `w = 0`, а векторная часть — повёрнутый вектор. Кватернион действует «с двух сторон», поэтому в нём половинный угол.' },
      { title: 'Короткая формула', text: 'Два полных произведения — 32 умножения. Тот же результат даёт формула с двумя векторными произведениями: сначала `t = 2·(q.xyz × v)`, потом `v′ = v + w·t + q.xyz × t`.', code: `const t = cross(qv, v).map((c) => 2 * c);` },
      { title: 'Проверка на числах', text: '`q = (0, 0, 0.7071, 0.7071)`, `v = (1, 0, 0)`: `t = (0, 1.4142, 0)`, `q.xyz × t = (−1, 0, 0)`, итого `v′ = (1,0,0) + 0.7071·(0,1.4142,0) + (−1,0,0) = (0, 1, 0)`.' },
    ],
    mistakes: [
      'Применять кватернион как матрицу «по компонентам»: `q * v` покомпонентно ничего не значит.',
      'Забыть множитель 2 в `t` — получится поворот не на тот угол.',
      'Подавать неединичный кватернион: длина вектора перестанет сохраняться. Единичность — на вызывающем.',
    ],
  },
  hints: [
    'Нужна вспомогательная функция векторного произведения `cross(a, b)`.',
    '`t = 2 · cross(q.xyz, v)`, затем `v + w · t + cross(q.xyz, t)`.',
    'Проверка: 90° вокруг z должны переводить `(1, 0, 0)` в `(0, 1, 0)`.',
  ],
});

export const slerp = exercise({
  id: 'math-quat-slerp',
  title: '🔧 slerp: сферическая интерполяция',
  level: 'S',
  starter: `
// slerp(a, b, t) -> кватернион между a (t = 0) и b (t = 1). Кватернионы — [x, y, z, w], единичные.
//
// План:
//  1. dot = a·b (скалярное произведение четырёх чисел).
//  2. Если dot < 0 — возьмите −b и dot = −dot: так идём кратчайшим путём.
//  3. Если dot > 0.9995 (кватернионы почти совпадают, sin θ ≈ 0) — делите на ноль нельзя:
//     lerp покомпонентно и нормализуйте.
//  4. Иначе θ = acos(dot), s = sin θ,
//     результат = a · sin((1 − t)θ) / s + b · sin(tθ) / s.
//  5. Результат всегда единичной длины. Входные массивы не менять.
function slerp(a, b, t) {
  return a;
}
`,
  solution: `
function slerp(a, b, t) {
  let dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const sign = dot < 0 ? -1 : 1;
  dot = Math.min(1, Math.abs(dot));
  let wa;
  let wb;
  if (dot > 0.9995) {
    wa = 1 - t;
    wb = t;
  } else {
    const theta = Math.acos(dot);
    const s = Math.sin(theta);
    wa = Math.sin((1 - t) * theta) / s;
    wb = Math.sin(t * theta) / s;
  }
  const out = [0, 1, 2, 3].map((i) => wa * a[i] + wb * sign * b[i]);
  const len = Math.hypot(...out);
  return out.map((c) => c / len);
}
`,
  tests: `
const s = Math.SQRT1_2;
const I = [0, 0, 0, 1];
const qz = (deg) => [0, 0, Math.sin((deg * Math.PI) / 360), Math.cos((deg * Math.PI) / 360)];
const near = (got, want) => {
  expect(got).toHaveLength(4);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
};
const angleOf = (q) => (2 * Math.acos(Math.min(1, Math.abs(q[3]))) * 180) / Math.PI;

it('t = 0 и t = 1 дают концы', () => {
  near(slerp(I, qz(90), 0), I);
  near(slerp(I, qz(90), 1), qz(90));
});

it('середина между 0° и 90° — это 45°', () => {
  near(slerp(I, qz(90), 0.5), qz(45));
});

it('равномерная угловая скорость: t = 0.25 для 180° — это 45° (lerp дал бы 36.9°)', () => {
  const q = slerp(I, [0, 0, 1, 0], 0.25);
  expect(angleOf(q)).toBeCloseTo(45, 4);
});

it('результат всегда единичный', () => {
  for (const t of [0, 0.1, 0.33, 0.5, 0.9, 1]) {
    expect(Math.hypot(...slerp(qz(10), qz(170), t))).toBeCloseTo(1, 9);
  }
});

it('кратчайший путь: −b даёт тот же результат, что и b', () => {
  const b = qz(90);
  const nb = b.map((c) => -c);
  const r1 = slerp(I, b, 0.3);
  const r2 = slerp(I, nb, 0.3);
  near(r2, r1);
});

it('кратчайший путь: между 10° и 350° идём через 0°, а не через 180°', () => {
  const r = slerp(qz(10), qz(350), 0.5);
  expect(angleOf(r)).toBeLessThan(1e-3);
});

it('почти совпадающие кватернионы: нет NaN', () => {
  const a = qz(30);
  const b = qz(30.0000001);
  const r = slerp(a, b, 0.5);
  r.forEach((c) => expect(Number.isFinite(c)).toBe(true));
  expect(Math.hypot(...r)).toBeCloseTo(1, 9);
  near(r, a);
});

it('произвольные кватернионы: угол от a растёт пропорционально t', () => {
  const unit = (v) => { const l = Math.hypot(...v); return v.map((c) => c / l); };
  const dot4 = (p, q) => p.reduce((s, c, i) => s + c * q[i], 0);
  const a = unit([0.2, -0.4, 0.5, 0.7]);
  const b = unit([-0.3, 0.6, 0.1, 0.7]);
  const theta = Math.acos(dot4(a, b));
  const r = slerp(a, b, 0.3);
  expect(Math.acos(dot4(a, r))).toBeCloseTo(0.3 * theta, 6);
  expect(Math.acos(dot4(r, b))).toBeCloseTo(0.7 * theta, 6);
});

it('близкие кватернионы: веса 1 − t и t, в том числе при −b', () => {
  const b = qz(33);
  const expected = qz(30.75);
  for (const other of [b, b.map((c) => -c)]) {
    slerp(qz(30), other, 0.25).forEach((c, i) => expect(c).toBeCloseTo(expected[i], 4));
  }
});

it('одинаковые кватернионы: нет NaN', () => {
  near(slerp(qz(40), qz(40), 0.7), qz(40));
});

it('входные массивы не меняются', () => {
  const a = [...I];
  const b = qz(90).map((c) => -c);
  const bCopy = [...b];
  slerp(a, b, 0.5);
  expect(a).toEqual(I);
  expect(b).toEqual(bCopy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Если просто смешать два кватерниона покомпонентно, середина получится правильной, а скорость поворота — неравномерной (медленно в начале и конце, быстро посередине). `slerp` двигает по дуге большого круга с постоянной угловой скоростью.' },
      { title: 'Кратчайший путь', text: '`q` и `−q` — один поворот. Если `a·b < 0`, второй кватернион лежит на «обратной стороне» сферы, и интерполяция пойдёт на длинную сторону. Меняем знак `b` — и результат тот же поворот, но путь короче.', code: `const sign = dot < 0 ? -1 : 1;\ndot = Math.abs(dot);` },
      { title: 'Почти совпадающие', text: 'При `dot ≈ 1` угол `θ ≈ 0`, `sin θ ≈ 0`, и деление на `s` даёт мусор. В этом случае разница между slerp и lerp меньше погрешности, так что берём lerp и нормализуем.', code: `if (dot > 0.9995) { wa = 1 - t; wb = t; }` },
      { title: 'Формула', text: '`θ = acos(dot)`, веса `sin((1−t)θ)/sin θ` и `sin(tθ)/sin θ`. Результат — взвешенная сумма. На всякий случай нормализуем: накопленная погрешность делает длину чуть отличной от 1.' },
    ],
    mistakes: [
      'Не проверять знак `dot`: камера при повороте на 350° «крутнётся» почти на полный оборот.',
      'Делить на `sin θ` при `θ ≈ 0` — получаем NaN.',
      '`Math.acos` от числа чуть больше 1 из-за погрешности даёт NaN: зажимайте `dot` в [−1, 1].',
    ],
  },
  hints: [
    'Скалярное произведение кватернионов — сумма четырёх попарных произведений.',
    'Сохраните знак `dot`, а дальше работайте с `Math.abs(dot)`; знак применяйте к `b` при сложении.',
    'Ветка для почти совпадающих: веса `1 − t` и `t`, и обязательная нормализация.',
    'Не забудьте `Math.min(1, dot)` перед `Math.acos`.',
  ],
});

export const eulerThree = exercise({
  id: 'math-euler-vs-three',
  title: 'fromEuler: свой кватернион против THREE.Quaternion',
  level: 'M',
  env: 'react',
  starter: `
import * as THREE from 'three';

// Готовые помощники (из задач выше). Кватернион — [x, y, z, w], как в three.js.
const quatMultiply = (a, b) => {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
};
const axisAngle = (axis, angle) => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};

// fromEuler(x, y, z, order) -> кватернион поворота углами Эйлера (радианы), order — 'XYZ' или 'ZYX'.
// В three.js порядок 'XYZ' означает матрицу Rx · Ry · Rz (то есть первым применяется Rz),
// 'ZYX' — матрицу Rz · Ry · Rx. Соберите кватернион из трёх осевых поворотов и quatMultiply.
export function fromEuler(x, y, z, order) {
  return [0, 0, 0, 1];
}
`,
  solution: `
import * as THREE from 'three';

const quatMultiply = (a, b) => {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
};
const axisAngle = (axis, angle) => {
  const s = Math.sin(angle / 2);
  return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
};

export function fromEuler(x, y, z, order) {
  const qx = axisAngle([1, 0, 0], x);
  const qy = axisAngle([0, 1, 0], y);
  const qz = axisAngle([0, 0, 1], z);
  if (order === 'ZYX') return quatMultiply(quatMultiply(qz, qy), qx);
  return quatMultiply(quatMultiply(qx, qy), qz);
}
`,
  tests: `
const threeQ = (x, y, z, order) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, order));
  return [q.x, q.y, q.z, q.w];
};
// q и −q — один поворот, поэтому сравниваем по модулю скалярного произведения
const sameRotation = (a, b) => {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  expect(Math.abs(dot)).toBeCloseTo(1, 6);
};

it('XYZ совпадает с THREE.Quaternion.setFromEuler', () => {
  sameRotation(fromEuler(0.3, 0.5, -0.7, 'XYZ'), threeQ(0.3, 0.5, -0.7, 'XYZ'));
  sameRotation(fromEuler(1.2, -0.4, 2.0, 'XYZ'), threeQ(1.2, -0.4, 2.0, 'XYZ'));
});

it('ZYX совпадает с three.js', () => {
  sameRotation(fromEuler(0.3, 0.5, -0.7, 'ZYX'), threeQ(0.3, 0.5, -0.7, 'ZYX'));
  sameRotation(fromEuler(-1, 0.9, 0.2, 'ZYX'), threeQ(-1, 0.9, 0.2, 'ZYX'));
});

it('порядок осей меняет результат', () => {
  const a = fromEuler(0.5, 0.6, 0.7, 'XYZ');
  const b = fromEuler(0.5, 0.6, 0.7, 'ZYX');
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  expect(Math.abs(dot)).toBeLessThan(0.9999);
});

it('нулевые углы — тождественный поворот', () => {
  sameRotation(fromEuler(0, 0, 0, 'XYZ'), [0, 0, 0, 1]);
});

it('результат единичный', () => {
  expect(Math.hypot(...fromEuler(1, 2, 3, 'XYZ'))).toBeCloseTo(1, 9);
});

it('gimbal lock: при y = 90° важна только сумма x + z', () => {
  const h = Math.PI / 2;
  sameRotation(fromEuler(0.5, h, 0.2, 'XYZ'), fromEuler(0.1, h, 0.6, 'XYZ'));
  sameRotation(fromEuler(0.5, h, 0.2, 'XYZ'), fromEuler(0.7, h, 0, 'XYZ'));
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Эйлеровы углы — то, что видит человек (панель `rotation` в редакторе). Внутри движок переходит к кватернионам. Эта функция — такой мост, а three.js — эталон, с которым сверяемся.' },
      { title: 'Три осевых поворота', text: 'Каждый угол — это поворот вокруг одной из осей: `axisAngle([1,0,0], x)`, `[0,1,0]`, `[0,0,1]`.' },
      { title: 'Порядок умножения', text: '`XYZ` в three.js — матрица `Rx · Ry · Rz`: справа налево, первым применяется `Rz`. Кватернион перемножается так же: `qx · qy · qz`. Для `ZYX` — `qz · qy · qx`.', code: `quatMultiply(quatMultiply(qx, qy), qz)` },
      { title: 'Сравнение с three', text: '`q` и `−q` — один поворот, поэтому тесты сравнивают `|a·b| ≈ 1`, а не поэлементно.' },
    ],
    mistakes: [
      'Перепутать порядок: `qz · qy · qx` для `XYZ` — это уже другой поворот.',
      'Сравнивать кватернионы поэлементно: `q` и `−q` описывают одно и то же.',
      'Подавать градусы вместо радиан.',
    ],
  },
  hints: [
    'Получите три кватерниона через `axisAngle` и перемножьте их через `quatMultiply`.',
    'Для `XYZ`: `qx · qy · qz`, для `ZYX`: `qz · qy · qx`. Умножение двух за раз: `quatMultiply(quatMultiply(a, b), c)`.',
  ],
});

export const gimbalDemo = playground({
  id: 'math-gimbal-demo',
  title: 'Gimbal lock и slerp: числа',
  env: 'react',
  code: `
import { useState } from 'react';
import * as THREE from 'three';

const fmt = (v) => (Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1000) / 1000);
const deg = (d) => (d * Math.PI) / 180;

export default function App() {
  const [x, setX] = useState(30);
  const [y, setY] = useState(90);
  const [z, setZ] = useState(20);
  const [t, setT] = useState(0.25);

  // Эйлер в порядке XYZ -> кватернион (three.js считает за нас).
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(x), deg(y), deg(z), 'XYZ'));
  // Тот же поворот, но с углами (x + z, y, 0): при y = 90° они совпадают.
  const q2 = new THREE.Quaternion().setFromEuler(new THREE.Euler(deg(x + z), deg(y), 0, 'XYZ'));
  const sameRot = Math.abs(q.dot(q2)) > 0.99999;

  // slerp против lerp+нормализации для поворота на 180° вокруг z.
  const a = new THREE.Quaternion(0, 0, 0, 1);
  const b = new THREE.Quaternion(0, 0, 1, 0);
  const s = a.clone().slerp(b, t);
  const l = new THREE.Quaternion(a.x * (1 - t) + b.x * t, a.y * (1 - t) + b.y * t, a.z * (1 - t) + b.z * t, a.w * (1 - t) + b.w * t).normalize();
  const angle = (q) => (2 * Math.acos(Math.min(1, Math.abs(q.w))) * 180) / Math.PI;

  const slider = (label, value, set, min, max, step) => (
    <label style={{ display: 'block' }}>
      {label} {value} <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <div>
      <h4>Эйлер XYZ</h4>
      {slider('x°', x, setX, -180, 180, 5)}
      {slider('y°', y, setY, -180, 180, 5)}
      {slider('z°', z, setZ, -180, 180, 5)}
      <pre style={{ margin: 0 }}>{'кватернион: (' + [q.x, q.y, q.z, q.w].map(fmt).join(', ') + ')'}</pre>
      <pre style={{ margin: 0 }}>{'с углами (x+z, y, 0): (' + [q2.x, q2.y, q2.z, q2.w].map(fmt).join(', ') + ')'}</pre>
      <p>{sameRot ? '✓ Тот же поворот: x и z больше не независимы (gimbal lock при y = ±90°).' : '✗ Разные повороты: пока y ≠ ±90°, x и z независимы.'}</p>
      <h4>slerp и lerp, поворот 0° → 180°</h4>
      {slider('t', t, setT, 0, 1, 0.05)}
      <pre style={{ margin: 0 }}>{'slerp: ' + fmt(angle(s)) + '° (ожидаем ' + fmt(180 * t) + '°)'}</pre>
      <pre style={{ margin: 0 }}>{'lerp + нормализация: ' + fmt(angle(l)) + '°'}</pre>
    </div>
  );
}
`,
});
