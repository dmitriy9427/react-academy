import { exercise, playground, quiz } from '../../src/data/types';

export const orderQuiz = quiz({
  id: 'math-matrices-order-quiz',
  level: 'M',
  question:
    'В CSS записаны два элемента: `transform: translate(100px, 0) rotate(90deg)` и `transform: rotate(90deg) translate(100px, 0)`. Где окажется точка элемента, лежавшая в начале координат (transform-origin), у каждого из них?',
  options: [
    {
      text: 'У первого — на 100px правее; у второго — на 100px ниже (ось y экрана смотрит вниз)',
      correct: true,
      explain:
        'Матрица `translate · rotate` читается справа налево: сначала поворот, потом сдвиг — по осям родителя, поэтому точка уезжает вправо. В `rotate · translate` сначала сдвиг вдоль оси x элемента, потом поворот всей системы на 90°: сдвиг «повернулся» вместе с осями и ушёл вниз. Порядок умножения — это порядок шагов, и менять его нельзя.',
    },
    { text: 'В обоих случаях на 100px правее: поворот на 90° вокруг начала координат ничего не сдвигает', explain: 'Начало точки не сдвигается поворотом, но во втором случае сначала идёт сдвиг, и поворачивается уже сдвинутая точка (100, 0) — она переходит в (0, 100).' },
    { text: 'Оба раза окажется внизу: CSS всегда применяет поворот последним', explain: 'CSS не меняет порядок: функции перемножаются в том порядке, в каком записаны, и действуют на точку справа налево.' },
    { text: 'Результаты одинаковы, потому что умножение матриц коммутативно', explain: 'Умножение матриц не коммутативно: `A·B ≠ B·A` почти всегда. Сдвиг и поворот — как раз типичный пример.' },
  ],
});

export const homogeneousQuiz = quiz({
  id: 'math-matrices-homogeneous-quiz',
  level: 'J',
  question: 'Зачем у точки координата `w = 1`, а у направления (скорости, нормали) — `w = 0`?',
  options: [
    {
      text: 'Третий столбец матрицы (сдвиг) умножается на `w`: при `w = 1` он добавляется — точку можно двигать, при `w = 0` исчезает — у направления нет положения, сдвиг для него бессмысленен',
      correct: true,
      explain:
        'Результат `x\' = a·x + c·y + e·w`. Для точки `w = 1` и `e` прибавляется. Для вектора «на восток со скоростью 5» перенос ничего не должен менять: он остаётся «на восток со скоростью 5» везде. Поворот и масштаб при этом работают одинаково.',
    },
    { text: 'Это нужно только для 3D, в 2D третья координата не используется', explain: 'Наоборот: уже в 2D перенос не выражается матрицей 2×2, поэтому и берут 3×3 с третьей координатой.' },
    { text: '`w` — это прозрачность, `0` делает направление невидимым', explain: '`w` — не прозрачность, а множитель при столбце сдвига. К альфа-каналу отношения не имеет.' },
    { text: 'Чтобы длина направления всегда была равна единице', explain: 'Длину направления определяют x и y, `w` на неё не влияет.' },
  ],
});

export const mat3Multiply = exercise({
  id: 'math-mat3-multiply',
  title: 'mat3Multiply: умножение матриц 3×3',
  level: 'J',
  starter: `
// Матрица 3×3 — плоский массив из 9 чисел ПО СТОЛБЦАМ: [a, b, 0,  c, d, 0,  e, f, 1].
// Так же устроен CSS matrix(a, b, c, d, e, f) и Matrix4.elements в three.js.
// mat3Multiply(A, B) -> новая матрица A·B: сначала действует B, затем A.
//   mat3Multiply(translate, scale) — «сначала масштаб, потом сдвиг».
// Подсказка: элемент в столбце j и строке i = сумма по k от A[столбец k, строка i] · B[столбец j, строка k],
// то есть A[k * 3 + i] * B[j * 3 + k]. Исходные массивы менять нельзя.
function mat3Multiply(A, B) {
  return B;
}
`,
  solution: `
function mat3Multiply(A, B) {
  const out = new Array(9).fill(0);
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 3; i++) {
      let sum = 0;
      for (let k = 0; k < 3; k++) sum += A[k * 3 + i] * B[j * 3 + k];
      out[j * 3 + i] = sum;
    }
  }
  return out;
}
`,
  tests: `
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];
const T = (x, y) => [1, 0, 0, 0, 1, 0, x, y, 1];
const S = (sx, sy) => [sx, 0, 0, 0, sy, 0, 0, 0, 1];
const R = (a) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const ap = (m, [x, y]) => [m[0] * x + m[3] * y + m[6], m[1] * x + m[4] * y + m[7]];
const near = (got, want) => {
  expect(got).toHaveLength(want.length);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
};

it('единичная матрица ничего не меняет', () => {
  const M = [2, 1, 0, -1, 3, 0, 5, 7, 1];
  near(mat3Multiply(I, M), M);
  near(mat3Multiply(M, I), M);
});

it('сначала действует правая матрица', () => {
  const m = mat3Multiply(T(10, 0), S(2, 2));
  near(ap(m, [1, 1]), [12, 2]); // масштаб, затем сдвиг
  const n = mat3Multiply(S(2, 2), T(10, 0));
  near(ap(n, [1, 1]), [22, 2]); // сдвиг, затем масштаб
});

it('результат — одна матрица, равная цепочке действий', () => {
  const A = R(0.7);
  const B = T(3, -2);
  const p = [1.5, 4];
  near(ap(mat3Multiply(A, B), p), ap(A, ap(B, p)));
});

it('не коммутативно, но ассоциативно', () => {
  const A = R(0.4);
  const B = T(2, 5);
  const C = S(3, 0.5);
  const ab = mat3Multiply(A, B);
  const ba = mat3Multiply(B, A);
  expect(Math.abs(ab[6] - ba[6])).toBeGreaterThan(0.1);
  near(mat3Multiply(mat3Multiply(A, B), C), mat3Multiply(A, mat3Multiply(B, C)));
});

it('последняя строка остаётся [0, 0, 1]', () => {
  const m = mat3Multiply(R(1), mat3Multiply(T(4, 4), S(2, 3)));
  near([m[2], m[5], m[8]], [0, 0, 1]);
});

it('исходные матрицы не меняются, возвращается новый массив', () => {
  const A = T(1, 2);
  const B = S(2, 2);
  const a = [...A];
  const b = [...B];
  const r = mat3Multiply(A, B);
  near(A, a);
  near(B, b);
  expect(r).not.toBe(A);
  expect(r).not.toBe(B);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Цепочку «масштаб → поворот → сдвиг» можно свернуть в одну матрицу и применять к тысячам вершин одним умножением. Для этого нужно уметь перемножать матрицы.' },
      { title: 'Раскладка в памяти', text: 'Девять чисел лежат по столбцам: индекс `j * 3 + i` — это столбец `j`, строка `i`. Столбец — это то, куда перешёл соответствующий базисный вектор, поэтому такая раскладка совпадает с CSS и three.js.' },
      { title: 'Правило «строка на столбец»', text: 'Элемент результата — скалярное произведение строки `i` матрицы A на столбец `j` матрицы B. Строка `i` матрицы A состоит из элементов `A[k * 3 + i]` для k = 0..2, столбец `j` матрицы B — из `B[j * 3 + k]`.', code: `for (let k = 0; k < 3; k++) sum += A[k * 3 + i] * B[j * 3 + k];` },
      { title: 'Порядок', text: 'В `A·B` сначала действует B: `ap(A·B, p) = ap(A, ap(B, p))`. Поэтому `A` стоит слева в формуле, но «применяется последней».' },
    ],
    mistakes: [
      'Перемножить «поэлементно» (`A[i] * B[i]`) — это не умножение матриц.',
      'Перепутать строки и столбцы: в плоском массиве по столбцам `A[i * 3 + j]` — это уже транспонированная матрица.',
      'Писать результат в тот же массив, из которого ещё читаешь: после первого присваивания остальные суммы считаются по испорченным данным.',
    ],
  },
  hints: [
    'Результат — 9 чисел, три вложенных цикла: столбец `j`, строка `i` и суммирование по `k`.',
    'Элемент результата: `sum += A[k * 3 + i] * B[j * 3 + k]`, записывается в `out[j * 3 + i]`.',
    'Проверьте себя: единичная матрица слева и справа не должна ничего менять.',
  ],
});

export const transformPoint = exercise({
  id: 'math-transform-point',
  title: 'transformPoint и transformDirection',
  level: 'M',
  starter: `
// Матрица 3×3 по столбцам: [a, b, 0,  c, d, 0,  e, f, 1].
// transformPoint(m, [x, y])     -> [x', y']  — ТОЧКА, w = 1: действуют поворот, масштаб И перенос.
// transformDirection(m, [x, y]) -> [x', y']  — НАПРАВЛЕНИЕ, w = 0: перенос (e, f) игнорируется.
//   x' = a·x + c·y + e·w
//   y' = b·x + d·y + f·w
// Исходные массивы менять нельзя.
function transformPoint(m, p) {
  return null;
}

function transformDirection(m, d) {
  return null;
}
`,
  solution: `
function transformPoint(m, p) {
  return [m[0] * p[0] + m[3] * p[1] + m[6], m[1] * p[0] + m[4] * p[1] + m[7]];
}

function transformDirection(m, d) {
  return [m[0] * d[0] + m[3] * d[1], m[1] * d[0] + m[4] * d[1]];
}
`,
  tests: `
const T = (x, y) => [1, 0, 0, 0, 1, 0, x, y, 1];
const S = (sx, sy) => [sx, 0, 0, 0, sy, 0, 0, 0, 1];
const R = (a) => [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
const near = (got, want) => {
  expect(got).toHaveLength(2);
  expect(got[0]).toBeCloseTo(want[0], 6);
  expect(got[1]).toBeCloseTo(want[1], 6);
};

it('точка: сдвиг применяется', () => {
  near(transformPoint(T(10, -3), [1, 2]), [11, -1]);
});

it('направление: сдвиг игнорируется', () => {
  near(transformDirection(T(10, -3), [1, 2]), [1, 2]);
});

it('масштаб действует на оба', () => {
  near(transformPoint(S(2, 3), [4, 5]), [8, 15]);
  near(transformDirection(S(2, 3), [4, 5]), [8, 15]);
});

it('поворот на 90°: (1, 0) -> (0, 1)', () => {
  near(transformPoint(R(Math.PI / 2), [1, 0]), [0, 1]);
  near(transformDirection(R(Math.PI / 2), [0, 1]), [-1, 0]);
});

it('общая матрица: поворот + сдвиг', () => {
  const m = [0, 1, 0, -1, 0, 0, 5, 7, 1]; // поворот на 90°, сдвиг (5, 7)
  near(transformPoint(m, [2, 0]), [5, 9]);
  near(transformDirection(m, [2, 0]), [0, 2]);
});

it('разность образов точек = образ разности (направление — это разность точек)', () => {
  const m = [1.5, 0.5, 0, -0.5, 2, 0, 9, -4, 1];
  const a = transformPoint(m, [3, 4]);
  const b = transformPoint(m, [1, 1]);
  near([a[0] - b[0], a[1] - b[1]], transformDirection(m, [2, 3]));
});

it('входные массивы не меняются', () => {
  const m = T(1, 1);
  const p = [2, 2];
  transformPoint(m, p);
  transformDirection(m, p);
  expect(p).toEqual([2, 2]);
  expect(m).toEqual(T(1, 1));
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Положение объекта и его «куда смотрит» преобразуются по-разному. Если сдвинуть вектор скорости, как точку, то «5 м/с на восток» превратится в «5 м/с на восток плюс 100 метров» — бессмыслица.' },
      { title: 'Однородные координаты', text: 'Приписываем точке третью координату `w = 1`, направлению — `w = 0`. Умножение матрицы на столбец `(x, y, w)` даёт `x\' = a·x + c·y + e·w`. Для точки `e` прибавляется, для направления — умножается на ноль.', code: `m[0] * p[0] + m[3] * p[1] + m[6]` },
      { title: 'Две функции', text: 'Для направления просто выбрасываем слагаемое со сдвигом (`m[6]`, `m[7]`).', code: `return [m[0] * d[0] + m[3] * d[1], m[1] * d[0] + m[4] * d[1]];` },
      { title: 'Проверка здравым смыслом', text: 'Направление — это разность двух точек. Разность образов точек должна совпасть с образом разности: сдвиг в ней сокращается. Этот тест в списке — удобный способ проверить обе функции сразу.' },
    ],
    mistakes: [
      'Использовать `transformPoint` для скорости или нормали: объект «уезжает» вместе со сдвигом камеры.',
      'Умножать на `m[6]`/`m[7]` и в `transformDirection`, оставив «просто w = 0 в уме», но не в коде.',
      'Перепутать индексы строк и столбцов: `m[1]` — это `b` (где оказывается ось x по вертикали), а не «вторая строка первого столбца» в обычной записи из учебника.',
    ],
  },
  hints: [
    'Столбцы матрицы: [0, 1] — образ оси x, [3, 4] — образ оси y, [6, 7] — сдвиг.',
    'Точка: `x\' = m[0]*x + m[3]*y + m[6]`, `y\' = m[1]*x + m[4]*y + m[7]`.',
    'Для направления не добавляйте `m[6]` и `m[7]`.',
  ],
});

export const composeTRS = exercise({
  id: 'math-compose-trs',
  title: 'composeTRS: перенос · поворот · масштаб',
  level: 'M',
  starter: `
// composeTRS({ x = 0, y = 0, rotation = 0, sx = 1, sy = 1 }) -> матрица 3×3 по столбцам.
//   Порядок действий над точкой: СНАЧАЛА масштаб (sx, sy) по осям объекта, затем поворот на rotation радиан
//   (против часовой в системе с осью y вверх), и в самом конце перенос в (x, y).
//   Формула: M = T · R · S.
//   Начало объекта (0, 0) после преобразования оказывается в (x, y).
function composeTRS(t = {}) {
  return [1, 0, 0, 0, 1, 0, 0, 0, 1];
}
`,
  solution: `
function composeTRS({ x = 0, y = 0, rotation = 0, sx = 1, sy = 1 } = {}) {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  return [c * sx, s * sx, 0, -s * sy, c * sy, 0, x, y, 1];
}
`,
  tests: `
const ap = (m, [x, y]) => [m[0] * x + m[3] * y + m[6], m[1] * x + m[4] * y + m[7]];
const near = (got, want) => {
  expect(got[0]).toBeCloseTo(want[0], 6);
  expect(got[1]).toBeCloseTo(want[1], 6);
};

it('без аргументов — единичная матрица', () => {
  const m = composeTRS();
  [1, 0, 0, 0, 1, 0, 0, 0, 1].forEach((v, i) => expect(m[i]).toBeCloseTo(v, 9));
  const n = composeTRS({});
  expect(n).toHaveLength(9);
});

it('только перенос', () => {
  near(ap(composeTRS({ x: 4, y: -2 }), [1, 1]), [5, -1]);
});

it('только масштаб', () => {
  near(ap(composeTRS({ sx: 2, sy: 3 }), [1, 1]), [2, 3]);
});

it('только поворот на 90°', () => {
  near(ap(composeTRS({ rotation: Math.PI / 2 }), [1, 0]), [0, 1]);
});

it('начало объекта оказывается в (x, y) при любом повороте и масштабе', () => {
  near(ap(composeTRS({ x: 7, y: 3, rotation: 1.1, sx: 4, sy: 0.5 }), [0, 0]), [7, 3]);
});

it('порядок: масштаб, потом поворот, потом перенос', () => {
  // (1, 0) -> масштаб x2 -> (2, 0) -> поворот 90° -> (0, 2) -> перенос (10, 0) -> (10, 2)
  near(ap(composeTRS({ x: 10, y: 0, rotation: Math.PI / 2, sx: 2, sy: 1 }), [1, 0]), [10, 2]);
  // масштаб по оси y применяется ДО поворота, то есть вдоль оси объекта: (0, 1) -> (0, 3) -> поворот -> (-3, 0)
  near(ap(composeTRS({ rotation: Math.PI / 2, sy: 3 }), [0, 1]), [-3, 0]);
});

it('нижняя строка [0, 0, 1], возвращается 9 чисел', () => {
  const m = composeTRS({ x: 1, y: 2, rotation: 0.3, sx: 2, sy: 2 });
  expect(m).toHaveLength(9);
  expect([m[2], m[5], m[8]]).toEqual([0, 0, 1]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'У каждого объекта сцены три понятные ручки: где он стоит, куда повёрнут, насколько растянут. Из них собирается одна матрица. Порядок T·R·S — общепринятый: объект сначала растягивается вдоль своих осей, потом поворачивается, потом ставится на место.' },
      { title: 'Что в столбцах', text: 'Первый столбец — куда перешёл вектор (1, 0): он повёрнут на угол и растянут в `sx` раз, то есть `(cos·sx, sin·sx)`. Второй — образ (0, 1): `(−sin·sy, cos·sy)`. Третий — просто сдвиг `(x, y)`.', code: `[c * sx, s * sx, 0,\n -s * sy, c * sy, 0,\n x, y, 1]` },
      { title: 'Сверка с умножением', text: 'Те же числа получатся, если перемножить три матрицы по правилу из прошлой задачи: `T · R · S`. Готовая формула — это просто сворачивание этих умножений в одну строку.' },
    ],
    mistakes: [
      'Собрать `S · R · T`: объект сдвинется, а затем всё пространство повернётся и растянется вокруг начала координат — объект «улетит» в сторону.',
      'Положить масштаб после поворота и растягивать «по осям мира» вместо осей объекта: для неравномерного масштаба получится перекос.',
      'Забыть значения по умолчанию: вызов `composeTRS()` без аргументов или с частичным набором полей должен работать.',
    ],
  },
  hints: [
    'Сначала вычислите `c = cos(rotation)` и `s = sin(rotation)`.',
    'Столбцы: `[c·sx, s·sx]`, `[−s·sy, c·sy]`, `[x, y]`.',
    'Проверка: объект с `rotation = 90°` и `sx = 2` переводит (1, 0) в (0, 2).',
  ],
});

export const invertAffine2D = exercise({
  id: 'math-invert-affine-2d',
  title: 'invertAffine2D: обратная матрица',
  level: 'M',
  starter: `
// invertAffine2D(m) -> обратная матрица 3×3 (по столбцам) или null, если матрица вырождена.
//   Матрица аффинная: нижняя строка [0, 0, 1]. m = [a, b, 0, c, d, 0, e, f, 1].
//   Обратная отменяет действие: ap(inv, ap(m, p)) = p.
//   Определитель линейной части det = a·d − b·c. Если |det| < 1e-12 — вернуть null (обратной нет).
//   Линейная часть обратной: (1/det)·[d, −c; −b, a]; сдвиг обратной: −(L⁻¹ · [e, f]).
function invertAffine2D(m) {
  return m;
}
`,
  solution: `
function invertAffine2D(m) {
  const [a, b, , c, d, , e, f] = m;
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) return null;
  const ia = d / det;
  const ib = -b / det;
  const ic = -c / det;
  const id = a / det;
  return [ia, ib, 0, ic, id, 0, -(ia * e + ic * f), -(ib * e + id * f), 1];
}
`,
  tests: `
const mul = (A, B) => {
  const out = new Array(9).fill(0);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 3; k++) out[j * 3 + i] += A[k * 3 + i] * B[j * 3 + k];
  return out;
};
const ap = (m, [x, y]) => [m[0] * x + m[3] * y + m[6], m[1] * x + m[4] * y + m[7]];
const near = (got, want) => {
  expect(got).toHaveLength(want.length);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
};
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1];

it('обратная к переносу', () => {
  near(invertAffine2D([1, 0, 0, 0, 1, 0, 5, -3, 1]), [1, 0, 0, 0, 1, 0, -5, 3, 1]);
});

it('обратная к масштабу', () => {
  near(invertAffine2D([2, 0, 0, 0, 4, 0, 0, 0, 1]), [0.5, 0, 0, 0, 0.25, 0, 0, 0, 1]);
});

it('обратная к повороту — поворот в другую сторону', () => {
  const a = 0.8;
  const r = [Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 1];
  const rInv = [Math.cos(-a), Math.sin(-a), 0, -Math.sin(-a), Math.cos(-a), 0, 0, 0, 1];
  near(invertAffine2D(r), rInv);
});

it('M · M⁻¹ = I для общей матрицы', () => {
  const m = [1.2, 0.7, 0, -0.4, 2.1, 0, 6, -9, 1];
  const inv = invertAffine2D(m);
  near(mul(m, inv), I);
  near(mul(inv, m), I);
});

it('обратная отменяет преобразование точки', () => {
  const m = [0, 2, 0, -3, 0, 0, 4, 5, 1];
  const p = [1.5, -2.5];
  near(ap(invertAffine2D(m), ap(m, p)), p);
});

it('вырожденная матрица -> null', () => {
  expect(invertAffine2D([1, 2, 0, 2, 4, 0, 0, 0, 1])).toBeNull();
  expect(invertAffine2D([0, 0, 0, 0, 0, 0, 3, 3, 1])).toBeNull();
});

it('не меняет вход', () => {
  const m = [2, 0, 0, 0, 2, 0, 1, 1, 1];
  invertAffine2D(m);
  expect(m).toEqual([2, 0, 0, 0, 2, 0, 1, 1, 1]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Камера — это обычный объект сцены со своей мировой матрицей. Чтобы нарисовать мир «глазами камеры», нужна обратная: она превращает мировые координаты в координаты относительно камеры. Другой пример — клик мышью: нужно узнать, куда он попал в локальных координатах элемента.' },
      { title: 'Линейная часть', text: 'Для 2×2 с элементами `a, c / b, d` обратная — это `1/det · [d, −c / −b, a]`, где `det = a·d − b·c`. Если `det` равен нулю, матрица «сплющивает» плоскость в линию и вернуть всё назад невозможно.', code: `const det = a * d - b * c;\nif (Math.abs(det) < 1e-12) return null;` },
      { title: 'Сдвиг', text: 'Исходное преобразование: `p\' = L·p + t`. Решаем относительно p: `p = L⁻¹·(p\' − t) = L⁻¹·p\' − L⁻¹·t`. Значит, сдвиг обратной — это `−L⁻¹·t`.', code: `-(ia * e + ic * f), -(ib * e + id * f)` },
      { title: 'Проверка', text: 'Тест `M · M⁻¹ = I` ловит любую ошибку в знаках: если где-то перепутан минус, произведение отличается от единичной.' },
    ],
    mistakes: [
      'Инвертировать матрицу как «поменять знак у всех чисел» — это работает только для переноса.',
      'Забыть пересчитать сдвиг: линейную часть обратили, а `e`, `f` оставили прежними.',
      'Не проверить вырожденность: деление на ноль превращает всю сцену в `NaN`.',
    ],
  },
  hints: [
    'Обратные к T, R, S по отдельности: −сдвиг, −угол, 1/масштаб. Общая формула собирает их в одну.',
    'Линейная часть: `ia = d/det`, `ib = −b/det`, `ic = −c/det`, `id = a/det`.',
    'Сдвиг: `−(ia·e + ic·f)` и `−(ib·e + id·f)`.',
  ],
});

export const createSceneGraph = exercise({
  id: 'math-scene-graph',
  title: '🔧 createSceneGraph: иерархия с грязными флагами',
  level: 'S',
  starter: `
// Граф сцены: у каждого узла есть родитель (или null) и ЛОКАЛЬНАЯ позиция относительно родителя.
// Мировая матрица узла = мировая матрица родителя · локальная матрица узла.
//
// createSceneGraph() -> {
//   add(id, parentId, local)      // добавить узел; parentId = null для корня; local = { x, y, rotation, sx, sy }
//   setLocal(id, patch)           // изменить часть локальных полей (остальные сохраняются)
//   setParent(id, parentId)       // переподвесить узел (parentId может быть null)
//   world(id) -> матрица 3×3      // мировая матрица (копия, 9 чисел по столбцам)
//   recomputed() -> число         // сколько раз ВСЕГО пересчитывалась мировая матрица какого-либо узла
// }
// Ошибки (throw): повтор id, неизвестный parentId или id, цикл при setParent (узел внутри собственного потомка).
// Главное требование: мировая матрица считается лениво и ТОЛЬКО если стала «грязной»:
//   изменение узла делает грязным его самого и всех потомков, но не соседей и не предков;
//   чистый узел при повторном запросе не пересчитывается (recomputed не растёт).
//
// Готовые помощники:
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function mul(A, B) {
  const out = new Array(9).fill(0);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 3; k++) out[j * 3 + i] += A[k * 3 + i] * B[j * 3 + k];
  return out;
}

function composeTRS({ x = 0, y = 0, rotation = 0, sx = 1, sy = 1 }) {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  return [c * sx, s * sx, 0, -s * sy, c * sy, 0, x, y, 1];
}

function createSceneGraph() {
  return {
    add() {},
    setLocal() {},
    setParent() {},
    world() {
      return null;
    },
    recomputed() {
      return 0;
    },
  };
}
`,
  solution: `
const IDENTITY = [1, 0, 0, 0, 1, 0, 0, 0, 1];

function mul(A, B) {
  const out = new Array(9).fill(0);
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++)
      for (let k = 0; k < 3; k++) out[j * 3 + i] += A[k * 3 + i] * B[j * 3 + k];
  return out;
}

function composeTRS({ x = 0, y = 0, rotation = 0, sx = 1, sy = 1 }) {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  return [c * sx, s * sx, 0, -s * sy, c * sy, 0, x, y, 1];
}

function createSceneGraph() {
  const nodes = new Map();
  let count = 0;

  const get = (id) => {
    const node = nodes.get(id);
    if (!node) throw new Error('unknown node ' + id);
    return node;
  };

  const markDirty = (node) => {
    if (node.dirty) return; // потомки грязного узла уже грязные
    node.dirty = true;
    for (const child of node.children) markDirty(child);
  };

  const worldOf = (node) => {
    if (node.dirty) {
      const parentWorld = node.parent ? worldOf(node.parent) : IDENTITY;
      node.world = mul(parentWorld, composeTRS(node.local));
      node.dirty = false;
      count++;
    }
    return node.world;
  };

  const isInside = (node, ancestor) => {
    for (let n = node; n; n = n.parent) if (n === ancestor) return true;
    return false;
  };

  return {
    add(id, parentId, local = {}) {
      if (nodes.has(id)) throw new Error('duplicate node ' + id);
      const parent = parentId == null ? null : get(parentId);
      const node = { id, parent, children: new Set(), local: { ...local }, world: IDENTITY, dirty: true };
      nodes.set(id, node);
      if (parent) parent.children.add(node);
    },
    setLocal(id, patch) {
      const node = get(id);
      node.local = { ...node.local, ...patch };
      node.dirty = false; // сбросим, чтобы markDirty прошёл по всем потомкам
      markDirty(node);
    },
    setParent(id, parentId) {
      const node = get(id);
      const parent = parentId == null ? null : get(parentId);
      if (parent && isInside(parent, node)) throw new Error('cycle');
      if (node.parent) node.parent.children.delete(node);
      node.parent = parent;
      if (parent) parent.children.add(node);
      node.dirty = false;
      markDirty(node);
    },
    world(id) {
      return [...worldOf(get(id))];
    },
    recomputed() {
      return count;
    },
  };
}
`,
  tests: `
const near = (got, want) => {
  expect(got).toHaveLength(want.length);
  want.forEach((v, i) => expect(got[i]).toBeCloseTo(v, 6));
};
const pos = (m) => [m[6], m[7]];

function tree() {
  const g = createSceneGraph();
  g.add('root', null, { x: 10, y: 0 });
  g.add('a', 'root', { x: 1, y: 0 });
  g.add('b', 'a', { x: 0, y: 2 });
  g.add('c', 'root', { x: -3, y: 0 });
  return g;
}

it('корень: мировая матрица равна локальной', () => {
  const g = createSceneGraph();
  g.add('r', null, { x: 3, y: 4, sx: 2, sy: 2 });
  near(g.world('r'), [2, 0, 0, 0, 2, 0, 3, 4, 1]);
});

it('дети складывают сдвиги родителей', () => {
  const g = tree();
  near(pos(g.world('a')), [11, 0]);
  near(pos(g.world('b')), [11, 2]);
  near(pos(g.world('c')), [7, 0]);
});

it('поворот родителя крутит детей вокруг него', () => {
  const g = createSceneGraph();
  g.add('p', null, { x: 10, y: 0, rotation: Math.PI / 2 });
  g.add('k', 'p', { x: 1, y: 0 });
  near(pos(g.world('k')), [10, 1]);
});

it('масштаб родителя растягивает расстояния до детей', () => {
  const g = createSceneGraph();
  g.add('p', null, { sx: 2, sy: 2 });
  g.add('k', 'p', { x: 3, y: 0 });
  near(pos(g.world('k')), [6, 0]);
});

it('setLocal меняет только указанные поля', () => {
  const g = createSceneGraph();
  g.add('p', null, { x: 1, y: 2, sx: 3, sy: 3 });
  g.setLocal('p', { x: 5 });
  near(g.world('p'), [3, 0, 0, 0, 3, 0, 5, 2, 1]);
});

it('изменение родителя двигает детей', () => {
  const g = tree();
  g.world('b');
  g.setLocal('root', { x: 0 });
  near(pos(g.world('b')), [1, 2]);
});

it('ленивый пересчёт: считается только то, что спросили, и по одному разу', () => {
  const g = tree();
  expect(g.recomputed()).toBe(0);
  g.world('b'); // root, a, b
  expect(g.recomputed()).toBe(3);
  g.world('b');
  g.world('a');
  g.world('root');
  expect(g.recomputed()).toBe(3);
  g.world('c');
  expect(g.recomputed()).toBe(4);
});

it('грязными становятся узел и его потомки, но не соседи и не предки', () => {
  const g = tree();
  ['root', 'a', 'b', 'c'].forEach((id) => g.world(id));
  expect(g.recomputed()).toBe(4);
  g.setLocal('a', { x: 5 });
  g.world('c');
  g.world('root');
  expect(g.recomputed()).toBe(4); // c и root не пересчитывались
  g.world('b');
  expect(g.recomputed()).toBe(6); // a и b
  near(pos(g.world('b')), [15, 2]);
});

it('изменение корня делает грязным всё поддерево', () => {
  const g = tree();
  ['root', 'a', 'b', 'c'].forEach((id) => g.world(id));
  g.setLocal('root', { rotation: 0.5 });
  ['root', 'a', 'b', 'c'].forEach((id) => g.world(id));
  expect(g.recomputed()).toBe(8);
});

it('несколько изменений подряд — один пересчёт', () => {
  const g = tree();
  ['root', 'a', 'b', 'c'].forEach((id) => g.world(id));
  g.setLocal('a', { x: 2 });
  g.setLocal('a', { x: 3 });
  g.setLocal('a', { y: 1 });
  g.world('b');
  expect(g.recomputed()).toBe(6);
});

it('setParent: узел переезжает вместе с потомками', () => {
  const g = tree();
  ['root', 'a', 'b', 'c'].forEach((id) => g.world(id));
  g.setParent('a', 'c');
  near(pos(g.world('a')), [8, 0]); // c в (7, 0), a локально (1, 0) -> (8, 0)
  near(pos(g.world('b')), [8, 2]);
  g.setParent('a', null);
  near(pos(g.world('a')), [1, 0]);
});

it('цикл запрещён', () => {
  const g = tree();
  expect(() => g.setParent('root', 'b')).toThrow();
  expect(() => g.setParent('a', 'a')).toThrow();
});

it('после пересчёта узел снова «чистый»: повторные запросы ничего не считают, а следующая правка снова делает его грязным', () => {
  const g = tree();
  g.world('b');
  const base = g.recomputed();
  for (let i = 0; i < 5; i++) g.world('b');
  expect(g.recomputed()).toBe(base);
  g.setLocal('b', { y: 7 });
  near(pos(g.world('b')), [11, 7]);
  expect(g.recomputed()).toBe(base + 1);   // только b: предки остались чистыми
  g.world('b');
  expect(g.recomputed()).toBe(base + 1);
  g.setLocal('b', { y: 8 });
  near(pos(g.world('b')), [11, 8]);
  expect(g.recomputed()).toBe(base + 2);
});

it('setParent делает грязным всё переехавшее поддерево (узел и потомков), но не нового родителя и не соседей', () => {
  const g = tree();
  ['root', 'a', 'b', 'c'].forEach((id) => g.world(id));
  expect(g.recomputed()).toBe(4);
  g.setParent('a', 'c');            // a и её ребёнок b переезжают под c
  g.world('root');
  g.world('c');
  expect(g.recomputed()).toBe(4);   // root и c не пересчитывались
  near(pos(g.world('b')), [8, 2]);  // c (7, 0) + a (1, 0) + b (0, 2)
  expect(g.recomputed()).toBe(6);   // только a и b
  g.setParent('b', null);
  g.world('a');
  expect(g.recomputed()).toBe(6);   // a не затронута
  near(pos(g.world('b')), [0, 2]);
  expect(g.recomputed()).toBe(7);
});

it('глубокая цепочка: правка корня доходит до самого глубокого узла, правка середины — не выше середины', () => {
  const g = createSceneGraph();
  g.add('n0', null, { x: 1 });
  for (let i = 1; i <= 5; i++) g.add('n' + i, 'n' + (i - 1), { x: 1 });
  near(pos(g.world('n5')), [6, 0]);
  expect(g.recomputed()).toBe(6);
  g.setLocal('n2', { x: 10 });
  near(pos(g.world('n5')), [15, 0]);   // 1 + 1 + 10 + 1 + 1 + 1
  expect(g.recomputed()).toBe(10);     // n2, n3, n4, n5; n0 и n1 остались чистыми
  g.setLocal('n0', { x: 100 });
  near(pos(g.world('n5')), [114, 0]);
  expect(g.recomputed()).toBe(16);
});

it('setLocal по ещё не вычисленному (грязному) узлу не ломает потомков, посчитанных позже', () => {
  const g = tree();
  g.setLocal('a', { x: 4 });
  g.setLocal('root', { x: 20 });
  near(pos(g.world('b')), [24, 2]);
  g.setLocal('a', { x: 0 });
  near(pos(g.world('b')), [20, 2]);
  near(pos(g.world('c')), [17, 0]);
});

it('add нового ребёнка к уже посчитанному родителю не пересчитывает родителя', () => {
  const g = tree();
  g.world('a');
  const base = g.recomputed();
  g.add('d', 'a', { x: 2, y: 2 });
  near(pos(g.world('d')), [13, 2]);
  expect(g.recomputed()).toBe(base + 1);
});

it('ошибки: повтор id, неизвестный родитель, неизвестный узел', () => {
  const g = tree();
  expect(() => g.add('a', null, {})).toThrow();
  expect(() => g.add('z', 'нет такого', {})).toThrow();
  expect(() => g.world('нет такого')).toThrow();
  expect(() => g.setLocal('нет такого', { x: 1 })).toThrow();
});

it('world возвращает копию', () => {
  const g = tree();
  const m = g.world('a');
  m[6] = 999;
  near(pos(g.world('a')), [11, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что строим', text: 'Сцена — дерево: колесо привязано к машине, машина к миру. Каждый узел хранит только **локальное** положение относительно родителя; мировая матрица получается перемножением локальных вдоль цепочки до корня. Пересчитывать всё дерево каждый кадр дорого, поэтому пересчитываем только то, что изменилось.' },
      { title: 'Узел', text: 'Нужны: родитель, множество детей, локальные поля, кэш мировой матрицы и флаг `dirty`. Новый узел создаётся грязным: кэша у него ещё нет.', code: `{ parent, children: new Set(), local: { ...local }, world: IDENTITY, dirty: true }` },
      { title: 'Ленивый пересчёт', text: 'Мировая матрица узла считается только по запросу и только если узел грязный. Для этого сначала берём мировую матрицу родителя (рекурсивно — она тоже может быть грязной), умножаем на локальную, снимаем флаг и увеличиваем счётчик.', code: `node.world = mul(parentWorld, composeTRS(node.local));\nnode.dirty = false;\ncount++;` },
      { title: 'Распространение грязи', text: 'Изменение узла делает грязным его и всё поддерево — вниз по детям. Предки и соседи не затрагиваются. Если узел уже грязный, его потомки грязные тоже (инвариант), и обход можно прервать — иначе многократные `setLocal` дадут лишнюю работу.', code: `if (node.dirty) return;\nnode.dirty = true;\nfor (const child of node.children) markDirty(child);` },
      { title: 'Переподвешивание и цикл', text: 'При `setParent` узел убирается из детей старого родителя и добавляется новому. Цикл — это когда новый родитель лежит внутри поддерева самого узла: проверяем, поднимаясь от нового родителя вверх. Затем узел и его поддерево грязные.' },
    ],
    mistakes: [
      'Пересчитывать всё дерево в каждом `setLocal`: `recomputed()` растёт на всю сцену вместо одной ветки.',
      'Помечать грязными только сам узел, но не потомков: дети продолжают отдавать старые мировые матрицы.',
      'Пометить грязным родителя, но забыть про ребёнка, уже посчитанного раньше: его мировая матрица осталась в кэше «чистой», хотя родитель сдвинулся.',
      'Хранить мировые матрицы вместо локальных: при перемещении родителя нечем пересчитать детей.',
    ],
  },
  hints: [
    'Узел: `{ parent, children, local, world, dirty }`. Кэш мировой матрицы — в самом узле.',
    '`worldOf(node)`: если `dirty` — возьмите `worldOf(parent)` (или единичную), умножьте на `composeTRS(local)`, снимите флаг, увеличьте счётчик.',
    '`markDirty(node)`: выйдите, если узел уже грязный; иначе пометьте и обойдите детей. В `setLocal` сначала снимите флаг, чтобы обход точно прошёл.',
    'Цикл при `setParent`: поднимайтесь от нового родителя к корню и проверяйте, не встретили ли сам узел.',
  ],
});

export const domMatrixDemo = playground({
  id: 'math-dommatrix-demo',
  title: 'Своя матрица против DOMMatrix и CSS transform',
  env: 'react',
  code: `
import { useState } from 'react';

// Своя композиция T · R · S (матрица по столбцам: a, b, 0, c, d, 0, e, f, 1).
function composeTRS({ x, y, rotation, sx, sy }) {
  const c = Math.cos(rotation);
  const s = Math.sin(rotation);
  return [c * sx, s * sx, 0, -s * sy, c * sy, 0, x, y, 1];
}

const fmt = (v) => (Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1000) / 1000);

export default function App() {
  const [x, setX] = useState(60);
  const [y, setY] = useState(20);
  const [deg, setDeg] = useState(30);
  const [sx, setSx] = useState(1.5);
  const [sy, setSy] = useState(1);

  const mine = composeTRS({ x, y, rotation: (deg * Math.PI) / 180, sx, sy });
  // DOMMatrix: translate().rotate().scale() — каждый вызов умножает справа, то есть T · R · S.
  const dom = new DOMMatrix().translate(x, y).rotate(deg).scale(sx, sy);
  const domArr = [dom.a, dom.b, 0, dom.c, dom.d, 0, dom.e, dom.f, 1];
  const same = mine.every((v, i) => Math.abs(v - domArr[i]) < 1e-9);
  const css = 'matrix(' + [mine[0], mine[1], mine[3], mine[4], mine[6], mine[7]].map(fmt).join(', ') + ')';

  const slider = (label, value, set, min, max, step) => (
    <label style={{ display: 'block' }}>
      {label} {value} <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <div>
      {slider('x', x, setX, -100, 100, 5)}
      {slider('y', y, setY, -100, 100, 5)}
      {slider('rotation°', deg, setDeg, -180, 180, 5)}
      {slider('sx', sx, setSx, 0.25, 3, 0.25)}
      {slider('sy', sy, setSy, 0.25, 3, 0.25)}
      <div style={{ position: 'relative', width: 280, height: 160, border: '1px dashed #8886', margin: '8px 0' }}>
        <div
          style={{
            position: 'absolute', left: 100, top: 60, width: 40, height: 30, background: '#4aa3ff',
            transformOrigin: '0 0', transform: css,
          }}
        />
      </div>
      <pre style={{ margin: 0 }}>{'моя:      ' + css}</pre>
      <pre style={{ margin: 0 }}>
        {'DOMMatrix: matrix(' + [dom.a, dom.b, dom.c, dom.d, dom.e, dom.f].map(fmt).join(', ') + ')'}
      </pre>
      <p>{same ? '✓ Совпадают: DOMMatrix умножает вызовы слева направо, как T · R · S.' : '✗ Различаются'}</p>
    </div>
  );
}
`,
});
