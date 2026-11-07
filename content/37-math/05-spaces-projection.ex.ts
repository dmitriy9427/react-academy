import { exercise, playground, quiz } from '../../src/data/types';

// Общие для тестов помощники: матрицы 4×4 — плоские массивы по столбцам, как Matrix4.elements в Three.js и uniform в WebGL.
const MAT_HELPERS = `
const mulV = (m, v) => [0, 1, 2, 3].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]);
const mulM = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const persp = (fovDeg, aspect, n, f) => {
  const k = 1 / Math.tan((fovDeg * Math.PI) / 360);
  return [k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
};
const orthoM = (l, r, b, t, n, f) => [2 / (r - l), 0, 0, 0, 0, 2 / (t - b), 0, 0, 0, 0, -2 / (f - n), 0, -(r + l) / (r - l), -(t + b) / (t - b), -(f + n) / (f - n), 1];
const viewOf = (eye, target) => {
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const f = norm(target.map((x, i) => x - eye[i]));
  const s = norm([-f[2], 0, f[0]]);
  const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
  const d = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -d(s, eye), -d(u, eye), d(f, eye), 1];
};
const invert = (m) => {
  const a = [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => m[c * 4 + r]).concat([0, 1, 2, 3].map((c) => (c === r ? 1 : 0))));
  for (let i = 0; i < 4; i++) {
    let p = i;
    for (let r = i + 1; r < 4; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r;
    [a[i], a[p]] = [a[p], a[i]];
    const d = a[i][i];
    for (let c = 0; c < 8; c++) a[i][c] /= d;
    for (let r = 0; r < 4; r++) if (r !== i) { const k = a[r][i]; for (let c = 0; c < 8; c++) a[r][c] -= k * a[i][c]; }
  }
  const out = new Array(16);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) out[c * 4 + r] = a[r][4 + c];
  return out;
};
const close = (a, b, digits = 5) => { expect(a.length).toBe(b.length); a.forEach((x, i) => expect(x).toBeCloseTo(b[i], digits)); };
`;

export const depthPrecisionQuiz = quiz({
  id: 'math-depth-precision-quiz',
  level: 'M',
  question:
    'Сцена с камерой `near = 0.01`, `far = 10000`. Вблизи всё хорошо, а у дальних гор и зданий мерцают пересекающиеся грани (z-fighting). Какое изменение поможет сильнее всего?',
  options: [
    {
      text: 'Увеличить near до 0.5–1',
      correct: true,
      explain:
        'В перспективе значение в буфере глубины ∝ 1/d, и шаг глубины на расстоянии d ≈ d² / (near · 2^bits) (при far ≫ near). Точность почти целиком определяется near: увеличить его в 50 раз — в 50 раз точнее вдали. Если near нельзя увеличить (камера у самых объектов), включают reversed-Z или логарифмический буфер (`logarithmicDepthBuffer` в Three.js).',
    },
    {
      text: 'Уменьшить far до 1000',
      explain: 'При far ≫ near множитель (f − n)/f почти равен 1, поэтому far влияет слабо: шаг глубины на тех же 1000 метрах уменьшится лишь на доли процента. Главный параметр — near.',
    },
    { text: 'Увеличить разрешение canvas', explain: 'Разрешение добавляет пикселей по x и y, а точность глубины задаётся разрядностью буфера и соотношением near/far.' },
    { text: 'Перейти на ортографическую камеру', explain: 'Ортографическая глубина линейна, но и картинка станет без перспективы — это другая камера, а не исправление.' },
  ],
});

export const clipBeforeDivideQuiz = quiz({
  id: 'math-clip-before-divide-quiz',
  level: 'S',
  question:
    'Треугольник пересекает плоскость камеры: две вершины перед ней, одна — позади (`w < 0`). Почему GPU отсекает его в clip space, до деления на `w`, а не после?',
  options: [
    {
      text: 'Деление на отрицательный w переворачивает знаки x и y: вершина «прыгает» на другую сторону экрана, и треугольник растянулся бы через весь экран',
      correct: true,
      explain:
        'Отсечение идёт по неравенствам −w ≤ x, y, z ≤ w — они линейны, поэтому треугольник честно режется плоскостью near на один или два новых треугольника, у всех вершин которых w > 0. После деления эта информация потеряна: точка за камерой и точка перед ней могут дать одинаковые NDC. Вершина ровно на плоскости камеры (w = 0) дала бы бесконечность.',
    },
    { text: 'Так быстрее: после деления пришлось бы делить ещё раз', explain: 'Дело не в скорости: после деления результат для вершин за камерой просто неверен.' },
    { text: 'После деления координаты уже в пикселях, и сравнивать с ±1 нельзя', explain: 'После деления координаты ещё в NDC, пиксели появляются только после viewport-преобразования.' },
    { text: 'Это нужно только для ортографической проекции', explain: 'Наоборот: у ортографической w = 1 всегда, проблема возникает именно в перспективе, где w = −z.' },
  ],
});

export const lookAt = exercise({
  id: 'math-look-at',
  title: 'lookAt: view-матрица камеры',
  level: 'M',
  starter: `
// lookAt(eye, target, up) -> view-матрица 4×4: плоский массив из 16 чисел ПО СТОЛБЦАМ
//   (m[0..3] — первый столбец, m[12..14] — перенос), как Matrix4.elements в Three.js.
// Камера в точке eye смотрит на target; up — примерное «вверх» (не обязательно единичное и перпендикулярное).
// В view-пространстве камера в начале координат, x — вправо, y — вверх, смотрит вдоль −z.
//   f = normalize(target − eye)       — вперёд
//   s = normalize(cross(f, up))       — вправо
//   u = cross(s, f)                   — настоящий «вверх»
// Если eye === target или f параллелен up — вернуть null.
function lookAt(eye, target, up) {
  return null;
}
`,
  solution: `
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normalize = (a) => {
  const l = Math.sqrt(dot(a, a));
  return l < 1e-9 ? null : [a[0] / l, a[1] / l, a[2] / l];
};

function lookAt(eye, target, up) {
  const f = normalize(sub(target, eye));
  if (!f) return null;
  const s = normalize(cross(f, up));
  if (!s) return null;
  const u = cross(s, f);
  return [
    s[0], u[0], -f[0], 0,
    s[1], u[1], -f[1], 0,
    s[2], u[2], -f[2], 0,
    -dot(s, eye), -dot(u, eye), dot(f, eye), 1,
  ];
}
`,
  tests: `${MAT_HELPERS}
it('камера в начале координат, смотрит вдоль −z: единичная матрица', () => {
  close(lookAt([0, 0, 0], [0, 0, -1], [0, 1, 0]), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
});

it('камера отодвинута на z = 5: мир сдвигается на −5', () => {
  const v = lookAt([0, 0, 5], [0, 0, 0], [0, 1, 0]);
  close(mulV(v, [0, 0, 0, 1]), [0, 0, -5, 1]);
  close(mulV(v, [1, 2, 0, 1]), [1, 2, -5, 1]);
});

it('камера переходит в начало, target — на ось −z', () => {
  const eye = [3, 2, 1];
  const target = [-1, 4, 5];
  const v = lookAt(eye, target, [0, 1, 0]);
  close(mulV(v, [...eye, 1]), [0, 0, 0, 1]);
  close(mulV(v, [...target, 1]), [0, 0, -6, 1]);
});

it('смотрит вдоль +x: справа от неё +z, вверху +y', () => {
  const v = lookAt([0, 0, 0], [10, 0, 0], [0, 1, 0]);
  close(mulV(v, [0, 0, 5, 1]), [5, 0, 0, 1]);
  close(mulV(v, [0, 3, 0, 1]), [0, 3, 0, 1]);
});

it('up не обязан быть единичным и перпендикулярным', () => {
  close(lookAt([0, 0, 0], [0, 0, -1], [0, 5, 1]), [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
});

it('направления переносом не сдвигаются (w = 0), длины сохраняются', () => {
  const v = lookAt([4, -2, 7], [0, 1, 0], [0, 1, 0]);
  const d = mulV(v, [1, 2, 2, 0]);
  expect(d[3]).toBe(0);
  expect(Math.hypot(d[0], d[1], d[2])).toBeCloseTo(3);
});

it('вырожденные случаи -> null', () => {
  expect(lookAt([1, 1, 1], [1, 1, 1], [0, 1, 0])).toBeNull();
  expect(lookAt([0, 0, 0], [0, 10, 0], [0, 1, 0])).toBeNull();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'View-матрица переносит весь мир в систему камеры: камера в начале, смотрит вдоль −z. Это `camera.matrixWorldInverse` в Three.js и `u_view` в любом шейдере. Строят её из трёх понятных величин: где камера, куда смотрит и где «верх».' },
      { title: 'Базис камеры', text: 'Вперёд — от глаза к цели. Вправо — перпендикуляр к «вперёд» и примерному «вверх»: векторное произведение. Настоящий «вверх» пересчитываем как `s × f`, тогда три вектора взаимно перпендикулярны, даже если `up` был наклонён.', code: `const f = normalize(sub(target, eye));\nconst s = normalize(cross(f, up));\nconst u = cross(s, f);` },
      { title: 'Поворот — строки, а не столбцы', text: 'Мировая матрица камеры — это столбцы s, u, −f плюс позиция eye. View — её обратная. Для поворота обратная равна транспонированной, поэтому s, u, −f становятся строками: координата точки по оси камеры — скалярное произведение с этой осью.' },
      { title: 'Перенос', text: 'Сначала сдвиг на −eye, потом поворот: перенос в итоговой матрице — это повёрнутый −eye, то есть `−dot(s, eye)`, `−dot(u, eye)`, `dot(f, eye)`.', code: `-dot(s, eye), -dot(u, eye), dot(f, eye), 1,` },
      { title: 'Вырожденный случай', text: 'Если камера смотрит ровно вверх или вниз, `cross(f, up)` нулевой, и «вправо» не определено. Это частая ошибка орбитальных камер: у полюса камера дёргается. Решение в реальном коде — ограничить угол наклона или менять `up`.', code: `const s = normalize(cross(f, up));\nif (!s) return null;` },
    ],
    mistakes: [
      'Записать оси столбцами — получится мировая матрица камеры, а не view: сцена будет крутиться в обратную сторону.',
      'Взять `up` как есть вместо пересчитанного `u = s × f`: при наклонённой камере базис перестаёт быть ортогональным и картинка скашивается.',
      'Забыть минус у `f`: камера в OpenGL/WebGL/Three.js смотрит вдоль −z, иначе всё окажется «за спиной».',
      'Перепутать порядок хранения: Three.js `elements` и WebGL `uniformMatrix4fv` ждут столбцы подряд.',
    ],
  },
  hints: [
    'cross(a, b) = [ay·bz − az·by, az·bx − ax·bz, ax·by − ay·bx].',
    'Первая строка матрицы (m[0], m[4], m[8], m[12]) — это s и −dot(s, eye).',
    'Нормализация вектора почти нулевой длины должна вернуть null.',
  ],
});

export const perspective = exercise({
  id: 'math-perspective',
  title: 'Матрица перспективной проекции',
  level: 'M',
  starter: `
// perspective(fovYDeg, aspect, near, far) -> матрица 4×4 по столбцам (как в WebGL и Three.js).
//   fovYDeg — вертикальный угол обзора в градусах, aspect = ширина / высота,
//   near, far — расстояния до плоскостей отсечения (положительные).
// После умножения точки (x, y, z, 1) из view-пространства и деления на w:
//   x, y на границе угла обзора -> ±1;  z = −near -> −1;  z = −far -> +1;  w = −z.
// far может быть Infinity (бесконечная дальняя плоскость): тогда z на бесконечности -> +1.
function perspective(fovYDeg, aspect, near, far) {
  return null;
}
`,
  solution: `
function perspective(fovYDeg, aspect, near, far) {
  const f = 1 / Math.tan((fovYDeg * Math.PI) / 360);
  const m = new Array(16).fill(0);
  m[0] = f / aspect;
  m[5] = f;
  m[11] = -1;
  if (far === Infinity) {
    m[10] = -1;
    m[14] = -2 * near;
  } else {
    m[10] = (far + near) / (near - far);
    m[14] = (2 * far * near) / (near - far);
  }
  return m;
}
`,
  tests: `${MAT_HELPERS}
const ndc = (m, p) => { const c = mulV(m, [...p, 1]); return [c[0] / c[3], c[1] / c[3], c[2] / c[3]]; };

it('w = −z: деление на w и есть перспектива', () => {
  const c = mulV(perspective(60, 1.5, 0.1, 100), [1, 2, -10, 1]);
  expect(c[3]).toBeCloseTo(10);
});

it('ближняя плоскость -> −1, дальняя -> +1', () => {
  const m = perspective(60, 1.5, 0.1, 100);
  expect(ndc(m, [0, 0, -0.1])[2]).toBeCloseTo(-1);
  expect(ndc(m, [0, 0, -100])[2]).toBeCloseTo(1);
});

it('верхний край угла обзора -> y = 1', () => {
  const m = perspective(60, 1.5, 0.1, 100);
  const y = 10 * Math.tan(Math.PI / 6);
  expect(ndc(m, [0, y, -10])[1]).toBeCloseTo(1);
  expect(ndc(m, [0, -y / 2, -10])[1]).toBeCloseTo(-0.5);
});

it('aspect растягивает по x: правый край шире в aspect раз', () => {
  const m = perspective(60, 1.5, 0.1, 100);
  const x = 10 * Math.tan(Math.PI / 6) * 1.5;
  expect(ndc(m, [x, 0, -10])[0]).toBeCloseTo(1);
});

it('fov 90° и aspect 1: x и y просто делятся на расстояние', () => {
  const p = ndc(perspective(90, 1, 1, 50), [3, -2, -4]);
  expect(p[0]).toBeCloseTo(0.75);
  expect(p[1]).toBeCloseTo(-0.5);
});

it('глубина нелинейна: середина диапазона NDC — около 2·near', () => {
  const m = perspective(60, 1, 1, 1000);
  expect(ndc(m, [0, 0, -2000 / 1001])[2]).toBeCloseTo(0);
});

it('близкие near и far: границы точные, а не «почти»', () => {
  const m = perspective(60, 1, 1, 3);
  expect(ndc(m, [0, 0, -1])[2]).toBeCloseTo(-1, 9);
  expect(ndc(m, [0, 0, -3])[2]).toBeCloseTo(1, 9);
  expect(ndc(m, [0, 0, -1.5])[2]).toBeCloseTo(0, 9);
});

it('бесконечная дальняя плоскость', () => {
  const m = perspective(60, 1, 0.5, Infinity);
  expect(m.every(Number.isFinite)).toBe(true);
  expect(ndc(m, [0, 0, -0.5])[2]).toBeCloseTo(-1);
  const far = ndc(m, [0, 0, -1e7])[2];
  expect(far).toBeLessThan(1);
  expect(far).toBeCloseTo(1, 5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Это `camera.projectionMatrix` у `PerspectiveCamera` и `mat4.perspective` в gl-matrix. Понимать её строки нужно, когда точка не там на экране, объекты мерцают вдали или нужна бесконечная дальняя плоскость для неба.' },
      { title: 'Подобные треугольники', text: 'Экран на расстоянии 1 от камеры: точка (x, y, z) проецируется в (x / −z, y / −z). Чтобы край угла обзора стал ±1, умножаем на `f = 1 / tan(fov / 2)`, а x дополнительно делим на aspect — иначе картинка растянется по ширине.', code: `const f = 1 / Math.tan((fovYDeg * Math.PI) / 360);\nm[0] = f / aspect;\nm[5] = f;` },
      { title: 'Деление — через w', text: 'Матрица умеет только умножать и складывать, делить на z она не может. Поэтому кладём −z в w (`m[11] = −1` — третий столбец, четвёртая строка), а делит GPU сам после вершинного шейдера.', code: `m[11] = -1;` },
      { title: 'Глубина', text: 'Для z нужна формула вида `(A·z + B) / (−z)`, которая даёт −1 на near и +1 на far. Два уравнения — два неизвестных: `A = (f + n)/(n − f)`, `B = 2fn/(n − f)`. Результат ∝ 1/z, поэтому глубина нелинейна.', code: `m[10] = (far + near) / (near - far);\nm[14] = (2 * far * near) / (near - far);` },
      { title: 'Бесконечный far', text: 'Предел при far → ∞: A → −1, B → −2n. Матрица остаётся конечной, а объекты на любом расстоянии не отсекаются — так рисуют небо и звёзды.', code: `m[10] = -1;\nm[14] = -2 * near;` },
    ],
    mistakes: [
      'Передать fov в градусах в `Math.tan` без перевода в радианы (и забыть, что нужен половинный угол).',
      'Поделить на aspect y вместо x: у Three.js и WebGL fov вертикальный, aspect растягивает горизонталь.',
      'Поставить −1 в `m[14]` вместо `m[11]`: при хранении по столбцам «третий столбец, четвёртая строка» — это индекс 2·4 + 3 = 11.',
      'Подставить Infinity в общую формулу: Infinity / −Infinity = NaN.',
    ],
  },
  hints: [
    'Индекс элемента (строка r, столбец c) при хранении по столбцам — c·4 + r.',
    'Для z: подставьте z = −n и z = −f в (A·z + B) / (−z) и решите систему.',
    'Предел (f + n)/(n − f) при f → ∞ равен −1.',
  ],
});

export const projectToScreen = exercise({
  id: 'math-project-to-screen',
  title: 'Точка из мира на экран',
  level: 'M',
  starter: `
// projectToScreen(point, viewProj, width, height) -> { x, y, depth } | null
//   point — [x, y, z] в мире; viewProj = projection · view (4×4 по столбцам);
//   width, height — размер canvas в CSS-пикселях.
//   1) clip = viewProj · (x, y, z, 1)
//   2) если w ≤ 0 — точка на плоскости камеры или за ней: null
//   3) NDC = clip / w; если |x|, |y| или |z| больше 1 — вне пирамиды видимости: null
//   4) экран: x от 0 (слева) до width, y от 0 (СВЕРХУ) до height; depth = (ndcZ + 1) / 2
function projectToScreen(point, viewProj, width, height) {
  return null;
}
`,
  solution: `
function projectToScreen(point, viewProj, width, height) {
  const m = viewProj;
  const [x, y, z] = point;
  const cx = m[0] * x + m[4] * y + m[8] * z + m[12];
  const cy = m[1] * x + m[5] * y + m[9] * z + m[13];
  const cz = m[2] * x + m[6] * y + m[10] * z + m[14];
  const w = m[3] * x + m[7] * y + m[11] * z + m[15];
  if (!(w > 0)) return null;
  const nx = cx / w;
  const ny = cy / w;
  const nz = cz / w;
  if (Math.abs(nx) > 1 || Math.abs(ny) > 1 || Math.abs(nz) > 1) return null;
  return {
    x: ((nx + 1) / 2) * width,
    y: ((1 - ny) / 2) * height,
    depth: (nz + 1) / 2,
  };
}
`,
  tests: `${MAT_HELPERS}
const P = persp(90, 2, 1, 100);

it('точка на оси взгляда — в центре экрана', () => {
  const r = projectToScreen([0, 0, -10], P, 800, 400);
  expect(r.x).toBeCloseTo(400);
  expect(r.y).toBeCloseTo(200);
  expect(r.depth).toBeGreaterThan(0);
  expect(r.depth).toBeLessThan(1);
});

it('ось y экрана направлена вниз', () => {
  const r = projectToScreen([0, 5, -10], P, 800, 400);
  expect(r.y).toBeCloseTo(100);
});

it('у правого края угла обзора — x почти width', () => {
  expect(projectToScreen([19.99, 0, -10], P, 800, 400).x).toBeCloseTo(799.8);
  expect(projectToScreen([-10, 0, -10], P, 800, 400).x).toBeCloseTo(200);
});

it('глубина: near -> 0, far -> 1', () => {
  expect(projectToScreen([0, 0, -1.0001], P, 800, 400).depth).toBeCloseTo(0, 3);
  expect(projectToScreen([0, 0, -99.99], P, 800, 400).depth).toBeCloseTo(1, 3);
});

it('за пределами пирамиды -> null', () => {
  expect(projectToScreen([25, 0, -10], P, 800, 400)).toBeNull();
  expect(projectToScreen([0, 0, -150], P, 800, 400)).toBeNull();
  expect(projectToScreen([0, 0, -0.5], P, 800, 400)).toBeNull();
});

it('на плоскости камеры и позади неё -> null, без NaN', () => {
  expect(projectToScreen([1, 0, 0], P, 800, 400)).toBeNull();
  expect(projectToScreen([0, 0, 0], P, 800, 400)).toBeNull();
  expect(projectToScreen([1, 1, 5], P, 800, 400)).toBeNull();
});

it('камера в произвольном месте: viewProj = P · V', () => {
  const vp = mulM(persp(60, 1, 0.1, 100), viewOf([10, 5, 10], [0, 0, 0]));
  const r = projectToScreen([0, 0, 0], vp, 600, 600);
  expect(r.x).toBeCloseTo(300);
  expect(r.y).toBeCloseTo(300);
  const up = projectToScreen([0, 1, 0], vp, 600, 600);
  expect(up.y).toBeLessThan(300);
});

it('матрица общего вида: участвуют все её элементы', () => {
  const vp = mulM(persp(60, 1.5, 0.1, 100), viewOf([3, 4, 8], [1, 0, -2]));
  const p = [2, 1, -1];
  const c = mulV(vp, [p[0], p[1], p[2], 1]);
  const r = projectToScreen(p, vp, 600, 400);
  expect(r.x).toBeCloseTo(((c[0] / c[3] + 1) / 2) * 600, 6);
  expect(r.y).toBeCloseTo(((1 - c[1] / c[3]) / 2) * 400, 6);
  expect(r.depth).toBeCloseTo((c[2] / c[3] + 1) / 2, 6);
});

it('ортографическая проекция тоже работает (w = 1)', () => {
  const r = projectToScreen([2, 0, -50], orthoM(-4, 4, -2, 2, 1, 100), 800, 400);
  expect(r.x).toBeCloseTo(600);
  expect(r.y).toBeCloseTo(200);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Подпись над 3D-объектом, HTML-метка на карте, тултип у детали модели — всё это «где на экране эта точка мира». Так устроены `vector.project(camera)` в Three.js и `<Html>` из drei. Заодно это весь путь вершины через GPU, только на CPU.' },
      { title: 'Clip-пространство', text: 'Умножаем точку с w = 1 на матрицу. По столбцам: элемент (строка r, столбец c) лежит в `m[c·4 + r]`, поэтому строка x — это m[0], m[4], m[8], m[12].', code: `const cx = m[0] * x + m[4] * y + m[8] * z + m[12];\nconst w = m[3] * x + m[7] * y + m[11] * z + m[15];` },
      { title: 'Сначала w', text: 'w ≤ 0 значит, что точка на плоскости камеры или за ней. Делить нельзя: на нуле получится бесконечность, на минусе точка «перепрыгнет» на противоположную сторону экрана. `!(w > 0)` заодно отсекает NaN.', code: `if (!(w > 0)) return null;` },
      { title: 'NDC и отсечение', text: 'После деления видимая область — куб [−1, 1]³. Всё, что вне, не видно: сбоку, ближе near или дальше far.', code: `if (Math.abs(nx) > 1 || Math.abs(ny) > 1 || Math.abs(nz) > 1) return null;` },
      { title: 'Viewport', text: 'Из [−1, 1] в [0, width]: сдвиг на 1 и половина ширины. У y знак меняется: в NDC он смотрит вверх, а в CSS и canvas — вниз. Глубину переводим в [0, 1], как в буфере глубины.', code: `x: ((nx + 1) / 2) * width,\ny: ((1 - ny) / 2) * height,` },
    ],
    mistakes: [
      'Делить на w, не проверив знак: объект за спиной камеры появляется на экране зеркально — классический баг «метка видна, хотя объект сзади».',
      'Забыть перевернуть y: метки съезжают вниз, когда объект поднимается.',
      'Умножать на canvas.width вместо CSS-размера: на экранах с devicePixelRatio = 2 метка улетает в два раза дальше.',
      'Перемножить матрицы как view · projection: порядок — projection · view · model.',
    ],
  },
  hints: [
    'Строка i результата: m[i]·x + m[4 + i]·y + m[8 + i]·z + m[12 + i].',
    'Проверку w делайте до деления.',
    'y экрана = (1 − ndcY) / 2 · height.',
  ],
});

export const screenToRay = exercise({
  id: 'math-screen-to-ray',
  title: '🔧 Picking: клик → луч → точка на полу',
  level: 'S',
  starter: `
// Клик мышью по canvas -> луч в мир -> где он встречает пол (y = 0).
//
// screenToRay(clientX, clientY, rect, invViewProj) -> { origin: [x, y, z], direction: [x, y, z] }
//   clientX, clientY — координаты события мыши; rect — { left, top, width, height } из getBoundingClientRect();
//   invViewProj — обратная к projection · view (4×4 по столбцам).
//   origin — точка на ближней плоскости под курсором, direction — единичный вектор от неё вглубь сцены.
//   Должно работать и для перспективной, и для ортографической камеры.
//
// rayToGround(ray) -> [x, 0, z] | null
//   Пересечение луча с плоскостью y = 0. null, если луч параллелен полу или пол позади начала луча.
function screenToRay(clientX, clientY, rect, invViewProj) {
  return null;
}

function rayToGround(ray) {
  return null;
}
`,
  solution: `
function unproject(m, x, y, z) {
  const out = [0, 1, 2, 3].map((r) => m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r]);
  return [out[0] / out[3], out[1] / out[3], out[2] / out[3]];
}

function screenToRay(clientX, clientY, rect, invViewProj) {
  const x = ((clientX - rect.left) / rect.width) * 2 - 1;
  const y = 1 - ((clientY - rect.top) / rect.height) * 2;
  const near = unproject(invViewProj, x, y, -1);
  const far = unproject(invViewProj, x, y, 1);
  const d = [far[0] - near[0], far[1] - near[1], far[2] - near[2]];
  const len = Math.hypot(d[0], d[1], d[2]);
  return { origin: near, direction: d.map((v) => v / len) };
}

function rayToGround(ray) {
  const { origin, direction } = ray;
  if (Math.abs(direction[1]) < 1e-9) return null;
  const t = -origin[1] / direction[1];
  if (t < 0) return null;
  return [origin[0] + direction[0] * t, 0, origin[2] + direction[2] * t];
}
`,
  tests: `${MAT_HELPERS}
const RECT = { left: 0, top: 0, width: 400, height: 400 };
const distToRay = (p, ray) => {
  const v = p.map((x, i) => x - ray.origin[i]);
  const t = v[0] * ray.direction[0] + v[1] * ray.direction[1] + v[2] * ray.direction[2];
  return Math.hypot(...v.map((x, i) => x - ray.direction[i] * t));
};

it('центр экрана: луч вдоль взгляда, начало — на ближней плоскости', () => {
  const ray = screenToRay(200, 200, RECT, invert(persp(90, 1, 1, 100)));
  close(ray.origin, [0, 0, -1]);
  close(ray.direction, [0, 0, -1]);
});

it('учитывает положение canvas на странице', () => {
  const ray = screenToRay(300, 250, { left: 100, top: 50, width: 400, height: 400 }, invert(persp(90, 1, 1, 100)));
  close(ray.direction, [0, 0, -1]);
});

it('левый верхний угол при fov 90°: направление (−1, 1, −1) / √3', () => {
  const ray = screenToRay(0, 0, RECT, invert(persp(90, 1, 1, 100)));
  const k = 1 / Math.sqrt(3);
  close(ray.direction, [-k, k, -k]);
});

it('direction единичный', () => {
  const ray = screenToRay(37, 311, RECT, invert(persp(70, 1, 0.1, 500)));
  expect(Math.hypot(...ray.direction)).toBeCloseTo(1);
});

it('туда и обратно: луч из пикселя проходит через спроецированную точку', () => {
  const vp = mulM(persp(50, 1.6, 0.1, 200), viewOf([6, 4, 9], [0, 1, 0]));
  const p = [1.5, 0.7, -2];
  const c = mulV(vp, [...p, 1]);
  const sx = ((c[0] / c[3] + 1) / 2) * 640;
  const sy = ((1 - c[1] / c[3]) / 2) * 400;
  const ray = screenToRay(sx, sy, { left: 0, top: 0, width: 640, height: 400 }, invert(vp));
  expect(distToRay(p, ray)).toBeCloseTo(0, 4);
});

it('ортографическая камера: лучи параллельны, начала разные', () => {
  const inv = invert(orthoM(-5, 5, -5, 5, 1, 50));
  const a = screenToRay(100, 200, RECT, inv);
  const b = screenToRay(300, 200, RECT, inv);
  close(a.direction, [0, 0, -1]);
  close(b.direction, [0, 0, -1]);
  close(a.origin, [-2.5, 0, -1]);
  close(b.origin, [2.5, 0, -1]);
});

it('общие значения: смещённый и неквадратный canvas, камера не на осях — начало и направление сходятся с проекцией', () => {
  const vp = mulM(persp(50, 1.6, 0.1, 200), viewOf([6, 4, 9], [0, 1, 0]));
  const inv = invert(vp);
  const rect = { left: 37, top: 91, width: 640, height: 400 };
  for (const [fx, fy] of [[0.1, 0.8], [0.73, 0.21], [0.5, 0.5], [0.95, 0.05]]) {
    const ray = screenToRay(rect.left + fx * rect.width, rect.top + fy * rect.height, rect, inv);
    // 1) начало луча лежит на ближней плоскости ровно под курсором: в NDC это (2·fx − 1, 1 − 2·fy, −1)
    const c = mulV(vp, [...ray.origin, 1]);
    expect(c[0] / c[3]).toBeCloseTo(2 * fx - 1, 4);
    expect(c[1] / c[3]).toBeCloseTo(1 - 2 * fy, 4);
    expect(c[2] / c[3]).toBeCloseTo(-1, 4);
    // 2) луч направлен вглубь: точка дальше по лучу проецируется в тот же пиксель, но глубже
    const far = ray.origin.map((x, i) => x + ray.direction[i] * 20);
    const f = mulV(vp, [...far, 1]);
    expect(f[0] / f[3]).toBeCloseTo(2 * fx - 1, 4);
    expect(f[1] / f[3]).toBeCloseTo(1 - 2 * fy, 4);
    expect(f[2] / f[3]).toBeGreaterThan(-1);
    expect(Math.hypot(...ray.direction)).toBeCloseTo(1, 9);
  }
});

it('пол: клик по пикселю даёт ту точку пола, которая в этот пиксель проецируется', () => {
  const vp = mulM(persp(55, 1.5, 0.1, 100), viewOf([7, 6, 8], [1, 0, -2]));
  const rect = { left: 12, top: 40, width: 600, height: 400 };
  const ground = [2.5, 0, -3.5];
  const c = mulV(vp, [...ground, 1]);
  const px = rect.left + ((c[0] / c[3] + 1) / 2) * rect.width;
  const py = rect.top + ((1 - c[1] / c[3]) / 2) * rect.height;
  close(rayToGround(screenToRay(px, py, rect, invert(vp))), ground, 3);
});

it('луч из центра камеры, смотрящей на начало координат, падает в начало', () => {
  const vp = mulM(persp(60, 1, 0.1, 100), viewOf([0, 5, 10], [0, 0, 0]));
  const hit = rayToGround(screenToRay(200, 200, RECT, invert(vp)));
  close(hit, [0, 0, 0], 4);
});

it('клик над горизонтом и луч вдоль пола — пола нет', () => {
  const vp = mulM(persp(60, 1, 0.1, 100), viewOf([0, 5, 10], [0, 0, 0]));
  expect(rayToGround(screenToRay(200, 0, RECT, invert(vp)))).toBeNull();
  expect(rayToGround({ origin: [0, 1, 0], direction: [1, 0, 0] })).toBeNull();
});

it('луч начинается ровно на полу: пол не позади, точка — само начало луча', () => {
  close(rayToGround({ origin: [1, 0, 2], direction: [0, -1, 0] }), [1, 0, 2]);
  close(rayToGround({ origin: [-4, 0, 7], direction: [0.6, 0.8, 0] }), [-4, 0, 7]);
});

it('камера под полом смотрит вниз — пол позади', () => {
  expect(rayToGround({ origin: [0, -1, 0], direction: [0, -1, 0] })).toBeNull();
  close(rayToGround({ origin: [1, 2, 3], direction: [0, -1, 0] }), [1, 0, 3]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Выбрать объект кликом, поставить постройку на карту, перетащить модель по полу — всё начинается с луча из пикселя. `Raycaster.setFromCamera` в Three.js делает ровно это, а R3F вызывает его на каждый `onClick` по мешу.' },
      { title: 'Пиксель → NDC', text: 'Обратный viewport: координаты относительно canvas, деление на размер, растяжение в [−1, 1]. Знак y снова переворачивается: в CSS y растёт вниз.', code: `const x = ((clientX - rect.left) / rect.width) * 2 - 1;\nconst y = 1 - ((clientY - rect.top) / rect.height) * 2;` },
      { title: 'Две точки вместо одной', text: 'Пиксель — не точка мира, а целая прямая: всё, что на ней, попадает в этот пиксель. Глубину мы не знаем, поэтому берём две: на ближней плоскости (z = −1) и на дальней (z = +1), и переводим обе обратной матрицей.', code: `const near = unproject(invViewProj, x, y, -1);\nconst far = unproject(invViewProj, x, y, 1);` },
      { title: 'Деление на w — и здесь', text: 'Обратная к перспективной матрица даёт однородные координаты с w ≠ 1. Без деления точки неверны. Для ортографической w = 1, и тот же код работает без изменений: лучи просто выходят параллельными.', code: `return [out[0] / out[3], out[1] / out[3], out[2] / out[3]];` },
      { title: 'Пересечение с полом', text: 'Точка луча — `origin + t·direction`. На полу её y = 0: `t = −origin.y / direction.y`. Нулевой знаменатель — луч параллелен полу; отрицательное t — пол позади начала луча.', code: `const t = -origin[1] / direction[1];\nif (t < 0) return null;` },
    ],
    mistakes: [
      'Брать координаты события без вычета `rect.left/top`: клик «промахивается» на величину отступа canvas.',
      'Использовать только одну точку и позицию камеры как начало: для ортографической камеры это неверно — у неё лучи параллельны и начинаются в разных точках.',
      'Забыть деление на w после обратной матрицы: луч уходит в сторону, ошибка растёт к краям экрана.',
      'Не нормализовать direction: t перестаёт быть расстоянием, и сортировка попаданий по дальности ломается.',
    ],
  },
  hints: [
    'unproject: умножить (x, y, z, 1) на обратную матрицу и разделить на w.',
    'Ближняя плоскость в NDC — z = −1, дальняя — z = +1.',
    'Для пола: t = −origin.y / direction.y.',
  ],
});

export const wireCube = playground({
  id: 'math-wire-cube',
  title: '3D без WebGL: каркас куба своими матрицами',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

// Весь конвейер вершины руками: model -> view (lookAt) -> projection -> ÷ w -> viewport.
// Матрицы — по столбцам, как в WebGL и Three.js.
const W = 360, H = 260;
const VERTS = [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => [x, y, z])));
const EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

const mul = (a, b) => {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
};
const rotY = (a) => [Math.cos(a), 0, -Math.sin(a), 0, 0, 1, 0, 0, Math.sin(a), 0, Math.cos(a), 0, 0, 0, 0, 1];
const rotX = (a) => [1, 0, 0, 0, 0, Math.cos(a), Math.sin(a), 0, 0, -Math.sin(a), Math.cos(a), 0, 0, 0, 0, 1];

function lookAt(eye, target) {
  const norm = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const f = norm(target.map((x, i) => x - eye[i]));
  const s = norm([-f[2], 0, f[0]]);
  const u = [s[1] * f[2] - s[2] * f[1], s[2] * f[0] - s[0] * f[2], s[0] * f[1] - s[1] * f[0]];
  return [s[0], u[0], -f[0], 0, s[1], u[1], -f[1], 0, s[2], u[2], -f[2], 0, -dot(s, eye), -dot(u, eye), dot(f, eye), 1];
}

function perspective(fov, aspect, n, f) {
  const k = 1 / Math.tan((fov * Math.PI) / 360);
  return [k / aspect, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
}

function ortho(halfH, aspect, n, f) {
  const halfW = halfH * aspect;
  return [1 / halfW, 0, 0, 0, 0, 1 / halfH, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1];
}

export default function App() {
  const canvas = useRef(null);
  const [fov, setFov] = useState(60);
  const [dist, setDist] = useState(5);
  const [isOrtho, setOrtho] = useState(false);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    let raf;
    const draw = (t) => {
      const model = mul(rotY(t / 1500), rotX(t / 2300));
      const view = lookAt([0, 1.5, dist], [0, 0, 0]);
      const proj = isOrtho ? ortho(2, W / H, 0.1, 100) : perspective(fov, W / H, 0.1, 100);
      const mvp = mul(proj, mul(view, model));
      const screen = VERTS.map(([x, y, z]) => {
        const c = [0, 1, 2, 3].map((r) => mvp[r] * x + mvp[4 + r] * y + mvp[8 + r] * z + mvp[12 + r]);
        if (c[3] <= 0) return null; // за камерой: настоящий GPU здесь отсёк бы ребро
        return [((c[0] / c[3] + 1) / 2) * W, ((1 - c[1] / c[3]) / 2) * H];
      });
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      for (const [a, b] of EDGES) {
        if (!screen[a] || !screen[b]) continue;
        ctx.beginPath();
        ctx.moveTo(...screen[a]);
        ctx.lineTo(...screen[b]);
        ctx.stroke();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [fov, dist, isOrtho]);

  return (
    <div style={{ display: 'grid', gap: 8, maxWidth: W }}>
      <canvas ref={canvas} width={W} height={H} style={{ background: '#111827', borderRadius: 6, maxWidth: '100%' }} />
      <label>
        <input type="checkbox" checked={isOrtho} onChange={(e) => setOrtho(e.target.checked)} /> ортографическая
      </label>
      <label>
        fov {fov}° <input type="range" min={10} max={150} value={fov} disabled={isOrtho} onChange={(e) => setFov(Number(e.target.value))} />
      </label>
      <label>
        расстояние {dist} <input type="range" min={1} max={12} step={0.5} value={dist} onChange={(e) => setDist(Number(e.target.value))} />
      </label>
      <p style={{ opacity: 0.7, margin: 0 }}>
        Подвиньте камеру к кубу (расстояние 1–1.5): часть вершин уйдёт за камеру. Уберите проверку w ≤ 0 — что станет с рёбрами?
      </p>
    </div>
  );
}
`,
});
