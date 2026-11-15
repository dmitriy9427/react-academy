import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
uniform float uTime;      // секунды
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// Центрированные координаты из урока 04: (0, 0) — середина, по высоте от −1 до 1, по ширине — с учётом пропорций.
const P_LINE = `vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;`;

// Поворот точки на угол a против часовой стрелки. Матрицу в GLSL записывают по СТОЛБЦАМ: mat2(c, s, -s, c) —
// первый столбец (c, s), второй (−s, c). Подробный разбор на числах — в уроке.
const ROT_FN = `
// Поворот на угол a (радианы) против часовой стрелки: rot(a) * v поворачивает точку v вокруг (0, 0).
mat2 rot(float a) {
  float c = cos(a);
  float s = sin(a);
  return mat2(c, s, -s, c);   // столбцы: (c, s) и (−s, c)
}`;

// Две фигуры (из урока 08): круг и прямоугольник, значение — расстояние со знаком до границы.
const SDF_FN = `
// Расстояние со знаком до круга: центр c, радиус r. Снаружи > 0, на границе 0, внутри < 0.
float sdCircle(vec2 p, vec2 c, float r) {
  return length(p - c) - r;
}

// Расстояние со знаком до прямоугольника с центром в нуле и половинками сторон b.
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Покрытие пикселя фигурой по расстоянию d: 1 внутри, 0 снаружи, на границе переход шириной в пиксель.
float fill(float d) {
  float w = fwidth(d);
  return 1.0 - smoothstep(-w, w, d);
}`;

// ───────────────────────── песочницы ─────────────────────────

export const spaceDemo = playground({
  id: 'glsl-transform-space-demo',
  title: 'Трансформации пространства: сдвиг, поворот и масштаб — и почему порядок меняет картинку',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uX;      // @range -1 1 0.4 0.01
uniform float uY;      // @range -0.6 0.6 0.1 0.01
uniform float uScale;  // @range 0.4 2.5 1 0.01
uniform float uAngle;  // @range -180 180 30 1
uniform int uOrder;    // @range 0 1 0 1
${SDF_FN}
${ROT_FN}

// Фигура-«стрелка»: прямоугольник с кружком на правом конце, чтобы поворот был виден. Центр — в (0, 0).
float shape(vec2 q) {
  return min(sdBox(q, vec2(0.3, 0.1)), sdCircle(q, vec2(0.3, 0.0), 0.16));
}

void main() {
  ${P_LINE}
  vec2 c = vec2(uX, uY);        // куда хотим поставить центр фигуры
  float a = radians(uAngle);    // угол в градусах переводим в радианы: 180° = π

  // Главная мысль: мы не двигаем фигуру, мы переставляем КООРДИНАТЫ, с которыми спрашиваем «внутри ли?».
  vec2 q;
  if (uOrder == 0) {
    q = rot(-a) * (p - c);      // 0: сначала сдвиг, потом поворот — стрелка вращается вокруг СВОЕГО центра
  } else {
    q = rot(-a) * p - c;        // 1: сначала поворот, потом сдвиг — стрелка летает вокруг центра холста
  }
  q /= uScale;                  // делим координаты — фигура становится БОЛЬШЕ в uScale раз
  float d = shape(q) * uScale;  // расстояние тоже растянулось: возвращаем его в единицы холста

  vec3 col = vec3(0.07, 0.08, 0.12);
  vec2 g = abs(fract(p * 2.0 + 0.5) - 0.5);                              // сетка координат p через 0.5
  col += 0.07 * (1.0 - smoothstep(0.0, 0.015, min(g.x, g.y)));
  col = mix(col, vec3(0.95, 0.55, 0.2), fill(sdCircle(p, vec2(0.0), 0.03)));   // оранжевая точка — начало координат
  col = mix(col, vec3(0.75, 0.88, 1.0), fill(d));
  fragColor = vec4(col, 1.0);
}
`,
});

export const tileDemo = playground({
  id: 'glsl-tile-demo',
  title: 'Тайлинг: fract даёт координаты внутри клетки, floor — номер клетки; шахматка, кирпичи, узор в клетках',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uN;     // @range 1 12 4 1
uniform int uMode;    // @range 0 3 0 1
${SDF_FN}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;               // 0..1 по обеим осям
  vec2 q = uv * uN * vec2(uResolution.x / uResolution.y, 1.0);   // uN клеток по высоте; квадратные клетки
  vec2 id = floor(q);                                    // номер клетки: целая часть
  vec2 f = fract(q);                                     // положение внутри клетки: дробная часть, 0..1

  vec3 col;
  if (uMode == 0) {
    col = vec3(f, 0.0);                                  // 0: красный растёт вправо, зелёный вверх — в каждой клетке заново
  } else if (uMode == 1) {
    col = vec3(0.2 + 0.7 * mod(id.x + id.y, 2.0));       // 1: шахматка — чётность суммы номеров
  } else if (uMode == 2) {
    q.x += 0.5 * mod(floor(q.y), 2.0);                   // 2: кирпичи — каждый второй ряд сдвигаем на пол-кирпича
    id = floor(q);
    f = fract(q);
    float mortar = 1.0 - smoothstep(0.0, 0.06, min(f.x * 0.5, f.y));   // раствор у левого и нижнего края кирпича
    float tone = 0.55 + 0.25 * mod(id.x * 3.0 + id.y * 5.0, 3.0) / 2.0;
    col = mix(vec3(tone, tone * 0.45, tone * 0.3), vec3(0.8), mortar);
  } else {
    float r = 0.3 + 0.12 * sin(uTime * 2.0 + id.x + id.y);   // 3: в каждой клетке свой круг, пульсируют не синхронно
    col = mix(vec3(0.08, 0.09, 0.14), vec3(0.4 + 0.5 * f.x, 0.7, 0.4 + 0.5 * f.y), fill(length(f - 0.5) - r));
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const mirrorDemo = playground({
  id: 'glsl-mirror-demo',
  title: 'Отражения: abs зеркалит, угловой mod и abs складывают плоскость в сектор — калейдоскоп',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uN;     // @range 2 12 6 1
uniform int uMode;    // @range 0 2 2 1
${SDF_FN}
${ROT_FN}

const float PI = 3.14159265;

void main() {
  ${P_LINE}
  vec2 q = p;
  if (uMode == 0) {
    q.x = abs(q.x);                                  // 0: зеркало по вертикальной оси (x → |x|)
  } else if (uMode == 1) {
    q = abs(q);                                      // 1: зеркала по обеим осям — картинка из четырёх копий
  } else {
    q = rot(uTime * 0.15) * q;                       // 2: калейдоскоп. Слегка вращаем плоскость,
    float s = 2.0 * PI / uN;                         //    угол сектора = полный круг / число секторов
    float a = mod(atan(q.y, q.x), s);                //    угол точки внутри «своего» сектора, 0..s
    a = abs(a - 0.5 * s);                            //    складываем сектор пополам: 0..s/2
    q = length(q) * vec2(cos(a), sin(a));            //    собираем точку обратно из радиуса и угла
  }

  // Единственный мотив — кружок и палочка. Он нарисован ОДИН раз, остальные копии даёт складывание пространства.
  vec2 m = vec2(0.55, 0.15 + 0.15 * sin(uTime));
  float d = min(sdCircle(q, m, 0.14), sdBox(q - vec2(0.3, 0.5), vec2(0.2, 0.04)));

  vec3 col = vec3(0.07, 0.08, 0.12) + 0.05 * step(0.0, p.x) ;
  col = mix(col, 0.5 + 0.5 * cos(vec3(0.0, 2.0, 4.0) + 6.0 * length(q)), fill(d));
  fragColor = vec4(col, 1.0);
}
`,
});

export const polarDemo = playground({
  id: 'glsl-polar-demo',
  title: 'Полярные координаты: расстояние и угол — лучи, кольца, спираль и «цветок» r = cos(k·θ)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uK;     // @range 1 16 6 1
uniform int uMode;    // @range 0 3 3 1
${SDF_FN}

const float PI = 3.14159265;

void main() {
  ${P_LINE}
  float r = length(p);                  // расстояние до центра
  float a = atan(p.y, p.x);             // угол от оси x против часовой стрелки: от −π до π (−180°…180°)

  vec3 col;
  if (uMode == 0) {
    float sector = a / (2.0 * PI) + 0.5;              // 0: лучи — угол как число от 0 до 1
    col = vec3(step(0.5, fract(sector * uK)));        //    uK секторов, светлый-тёмный через один
  } else if (uMode == 1) {
    col = vec3(step(0.5, fract(r * uK * 0.5)));       // 1: кольца — то же самое для расстояния
  } else if (uMode == 2) {
    float t = r * uK * 0.4 - a / (2.0 * PI) - uTime * 0.3;   // 2: спираль — расстояние и угол вместе
    col = vec3(step(0.5, fract(t)));
  } else {
    float petal = 0.45 + 0.2 * cos(uK * a);           // 3: цветок — радиус контура зависит от угла
    float d = r - petal;                              //    внутри контура (r меньше радиуса) — отрицательно
    col = mix(vec3(0.08, 0.09, 0.14), vec3(1.0, 0.55, 0.7), fill(d));
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const patternDemo = playground({
  id: 'glsl-pattern-demo',
  title: 'Всё вместе: сетка клеток, в каждой — квадрат, который вращается со своей фазой',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uN;      // @range 2 14 7 1
uniform float uPhase;  // @range 0 2 0.6 0.01
uniform float uSize;   // @range 0.1 0.5 0.3 0.01
${SDF_FN}
${ROT_FN}

void main() {
  ${P_LINE}
  vec2 q = p * uN * 0.5;                 // uN клеток вдоль высоты
  vec2 id = floor(q);
  vec2 f = fract(q) - 0.5;               // координаты внутри клетки: от −0.5 до 0.5, середина — в нуле

  float ang = uTime + uPhase * length(id);   // угол зависит от номера клетки: волна расходится от центра
  float d = sdBox(rot(-ang) * f, vec2(uSize));   // повернули пространство клетки и спросили про квадрат

  vec3 tint = 0.5 + 0.5 * cos(vec3(0.0, 2.0, 4.0) + length(id) * 0.8);
  vec3 col = mix(vec3(0.06, 0.07, 0.11), tint, fill(d));
  fragColor = vec4(col, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

// Общее начало JS-тестов: координаты центра пикселя и помощники.
const TESTS_PRELUDE = `
const N = 32;
const P = (x, y) => [(2 * x + 1) / N - 1, (2 * y + 1) / N - 1];   // центр пикселя (x, y) в координатах p
const mod = (x, y) => x - y * Math.floor(x / y);                    // mod как в GLSL (для отрицательных тоже от 0 до y)
const rotM = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
const worstOf = (img, ch, model) => {
  let worst = 0, where = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const err = Math.abs(img.px(x, y)[ch] - model(P(x, y)));
    if (err > worst) { worst = err; where = x + ', ' + y; }
  }
  return { worst, where };
};`;

export const rotatePoint = exercise({
  id: 'glsl-rotate-point',
  title: 'Поворот точки',
  level: 'J',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform float uAngle; // @range -3.14 3.14 0.5 0.01
${ROT_FN}

// Повернуть точку p на угол a (радианы) против часовой стрелки вокруг (0, 0).
// Пример: точку (1, 0) при a = π/2 (90°) надо превратить в (0, 1).
vec2 rotate(vec2 p, float a) {
  return p;
}

void main() {
  ${P_LINE}
  vec2 q = rotate(p, uAngle);
  // r и g — новые координаты точки; на экране отрицательные значения обрезаются, тест видит их точно.
  fragColor = vec4(q, 0.0, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uAngle; // @range -3.14 3.14 0.5 0.01
${ROT_FN}

vec2 rotate(vec2 p, float a) {
  return rot(a) * p;
}

void main() {
  ${P_LINE}
  vec2 q = rotate(p, uAngle);
  fragColor = vec4(q, 0.0, 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}

it('при угле 0.5 каждая точка повёрнута против часовой стрелки', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: 0.5 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => rotM(p, 0.5)[ch]);
    expect(worst, 'канал ' + 'rg'[ch] + ', хуже всего в пикселе ' + where).toBeLessThan(2e-3);
  }
});
it('при угле −1.2 — по часовой стрелке (знак угла важен)', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: -1.2 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => rotM(p, -1.2)[ch]);
    expect(worst, 'канал ' + 'rg'[ch] + ', пиксель ' + where).toBeLessThan(2e-3);
  }
});
it('точка (1, 0) при 90° попадает в (0, 1): правый край уходит наверх', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: Math.PI / 2 } });
  // пиксель (31, 15): p ≈ (0.97, −0.03) → после поворота примерно (0.03, 0.97)
  expect(img.px(31, 15)[0]).toBeCloseTo(0.03125, 2);
  expect(img.px(31, 15)[1]).toBeCloseTo(0.96875, 2);
});
it('расстояние до центра при повороте не меняется', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: 2.2 } });
  for (const [x, y] of [[3, 5], [20, 9], [31, 31], [0, 14]]) {
    const [qx, qy] = [img.px(x, y)[0], img.px(x, y)[1]];
    const p = P(x, y);
    expect(Math.hypot(qx, qy), 'пиксель ' + x + ', ' + y).toBeCloseTo(Math.hypot(p[0], p[1]), 3);
  }
});
`,
  hints: [
    'У нас уже есть готовая `rot(a)`: матрица 2×2, которая поворачивает вектор. Её нужно применить к точке.',
    'В GLSL матрицу на вектор умножают знаком `*`: `rot(a) * p`. Порядок важен: матрица слева, вектор справа.',
    'Если фигура поворачивается не в ту сторону — проверь знак угла: `rot(a)` поворачивает против часовой стрелки.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает матрица `rot(a)`',
        text: 'Посчитаем на числах: `a = 90°`, значит `cos a = 0`, `sin a = 1`, матрица `mat2(0, 1, −1, 0)` — столбцы `(0, 1)` и `(−1, 0)`. Умножение матрицы на вектор `(x, y)` — это `x · (первый столбец) + y · (второй столбец)`. Для `(1, 0)`: `1 · (0, 1) + 0 · (−1, 0) = (0, 1)`.',
      },
      {
        title: 'Применяем',
        text: 'Нам остаётся только умножить: матрица слева, вектор справа.',
        code: `vec2 rotate(vec2 p, float a) {\n  return rot(a) * p;\n}`,
      },
      {
        title: 'Проверка на втором числе',
        text: 'Точка `(0, 1)` при том же угле даёт `0 · (0, 1) + 1 · (−1, 0) = (−1, 0)`: верх уходит влево, то есть поворот идёт против часовой стрелки. Длина вектора при этом остаётся 1: поворот ничего не растягивает.',
      },
    ],
    mistakes: [
      'Записать `p * rot(a)` (вектор слева): в GLSL это умножение на **транспонированную** матрицу, то есть поворот в обратную сторону.',
      'Написать формулу `x·cos − y·sin`, `x·sin − y·cos` с перепутанным знаком у второй компоненты: получится не поворот, а отражение с поворотом.',
      'Передать угол в градусах: `cos` и `sin` в GLSL ждут радианы (180° = π ≈ 3.14159).',
    ],
  },
});

export const tileChecker = exercise({
  id: 'glsl-tile-checker',
  title: 'Тайлинг: координаты в клетке и шахматка',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform float uN; // @range 1 8 4 1

// Разбей плоскость на квадратные клетки со стороной 1/n и верни положение точки внутри её клетки:
// от −0.5 до 0.5 по каждой оси, (0, 0) — середина клетки. Пример: n = 4, p = (0.3, 0.1): клетка шириной 0.25,
// p * n = (1.2, 0.4), дробная часть (0.2, 0.4), минус 0.5 → (−0.3, −0.1).
vec2 tile(vec2 p, float n) {
  return p;
}

// Шахматка из тех же клеток: 0.0 или 1.0, у соседей по стороне — разные значения.
// У клетки с номером (0, 0) (там, где 0 ≤ p·n < 1 по обеим осям) значение 0.0.
float checker(vec2 p, float n) {
  return 0.0;
}

void main() {
  ${P_LINE}
  // r, g — положение в клетке; b — шахматка
  fragColor = vec4(tile(p, uN), checker(p, uN), 1.0);
}
`,
  solution: `
${HEAD}
uniform float uN; // @range 1 8 4 1

vec2 tile(vec2 p, float n) {
  return fract(p * n) - 0.5;
}

float checker(vec2 p, float n) {
  vec2 id = floor(p * n);
  return mod(id.x + id.y, 2.0);
}

void main() {
  ${P_LINE}
  fragColor = vec4(tile(p, uN), checker(p, uN), 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}
const local = (p, n) => [mod(p[0] * n, 1) - 0.5, mod(p[1] * n, 1) - 0.5];
const check = (p, n) => mod(Math.floor(p[0] * n) + Math.floor(p[1] * n), 2);

it('положение в клетке при n = 4: дробная часть p·n минус 0.5', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 4 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => local(p, 4)[ch]);
    expect(worst, 'канал ' + 'rg'[ch] + ', пиксель ' + where).toBeLessThan(2e-3);
  }
});
it('то же при n = 5 (нечётное число клеток: середина холста — не граница клеток)', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 5 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => local(p, 5)[ch]);
    expect(worst, 'канал ' + 'rg'[ch] + ', пиксель ' + where).toBeLessThan(2e-3);
  }
});
it('шахматка: чётность суммы номеров клеток, включая отрицательные', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 4 } });
  const { worst, where } = worstOf(img, 2, (p) => check(p, 4));
  expect(worst, 'пиксель ' + where).toBeLessThan(1e-3);
});
it('соседние клетки по горизонтали и вертикали окрашены по-разному', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 4 } });
  // сторона клетки 0.25 = 4 пикселя при N = 32: пиксели 12 и 16 по x (середина холста) — разные клетки
  expect(img.px(14, 14)[2]).not.toBe(img.px(18, 14)[2]);
  expect(img.px(14, 14)[2]).not.toBe(img.px(14, 18)[2]);
  expect(img.px(14, 14)[2]).toBe(img.px(18, 18)[2]);
});
`,
  hints: [
    'Умножив `p` на `n`, мы получаем координаты в «клеточных единицах»: теперь клетка — квадрат со стороной 1. `floor` даст номер клетки, `fract` — положение внутри неё.',
    'Положение внутри клетки: `fract(p * n)` лежит в 0..1. Чтобы середина была в нуле, вычти 0.5.',
    'Шахматка: у клеток (0,0), (1,1) сумма номеров чётна, у (1,0), (0,1) — нечётна. `mod(x, 2.0)` даёт остаток от деления на 2 (для отрицательных чисел — тоже от 0 до 2).',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Масштабируем плоскость',
        text: 'Хотим клетки со стороной `1/n`. Умножим координаты на `n`: точка `(0.3, 0.1)` при `n = 4` превращается в `(1.2, 0.4)`. Теперь клетка — квадрат со стороной ровно 1, и целая часть координаты — номер клетки.',
      },
      {
        title: 'Номер и положение в клетке',
        text: '`floor(1.2) = 1`, `floor(0.4) = 0` — клетка `(1, 0)`. `fract(1.2) = 0.2`, `fract(0.4) = 0.4` — положение внутри клетки. Сдвиг на `−0.5` ставит нулевую точку в середину.',
        code: `vec2 tile(vec2 p, float n) {\n  return fract(p * n) - 0.5;\n}`,
      },
      {
        title: 'Шахматка',
        text: 'Соседи по стороне отличаются в сумме номеров на 1, значит, чётность суммы у них разная. `mod(id.x + id.y, 2.0)` даёт 0 для одних и 1 для других. Для клетки `(1, 0)`: сумма 1 → 1; для `(1, 1)`: сумма 2 → 0.',
        code: `float checker(vec2 p, float n) {\n  vec2 id = floor(p * n);\n  return mod(id.x + id.y, 2.0);\n}`,
      },
    ],
    mistakes: [
      'Писать `fract(p) * n` вместо `fract(p * n)`: сначала надо растянуть, потом брать дробную часть. Иначе клетка одна, а внутри неё значения просто домножены.',
      'Брать `int(p * n)` вместо `floor`: `int` отбрасывает дробную часть **к нулю**, а `floor` — вниз. Для `−0.3` это 0 и −1: на границе осей получится клетка вдвое шире.',
      'Считать `%` как в JS: в GLSL ES 3.00 для `float` оператора `%` нет, нужна функция `mod`.',
    ],
  },
});

export const spinBug = exercise({
  id: 'glsl-spin-bug',
  title: '🐞 Поворот вокруг центра фигуры',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform float uAngle; // @range -3.14 3.14 0.7 0.01
${SDF_FN}
${ROT_FN}

// Прямоугольник с центром в точке c = (0.3, 0.1) и половинками сторон (0.35, 0.15), повёрнутый на угол a
// против часовой стрелки ВОКРУГ СВОЕГО ЦЕНТРА. Должно получиться: центр на месте, поворачивается только форма.
float scene(vec2 p, float a) {
  vec2 c = vec2(0.3, 0.1);
  vec2 q = rot(-a) * p - c;
  return sdBox(q, vec2(0.35, 0.15));
}

void main() {
  ${P_LINE}
  float d = scene(p, uAngle);
  fragColor = vec4(d, d < 0.0 ? 1.0 : 0.0, 0.0, 1.0);   // r — расстояние со знаком, g — «внутри»
}
`,
  solution: `
${HEAD}
uniform float uAngle; // @range -3.14 3.14 0.7 0.01
${SDF_FN}
${ROT_FN}

float scene(vec2 p, float a) {
  vec2 c = vec2(0.3, 0.1);
  vec2 q = rot(-a) * (p - c);
  return sdBox(q, vec2(0.35, 0.15));
}

void main() {
  ${P_LINE}
  float d = scene(p, uAngle);
  fragColor = vec4(d, d < 0.0 ? 1.0 : 0.0, 0.0, 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}
const box = (q, b) => {
  const d = [Math.abs(q[0]) - b[0], Math.abs(q[1]) - b[1]];
  return Math.hypot(Math.max(d[0], 0), Math.max(d[1], 0)) + Math.min(Math.max(d[0], d[1]), 0);
};
const model = (a) => (p) => box(rotM([p[0] - 0.3, p[1] - 0.1], -a), [0.35, 0.15]);

it('при угле 0 прямоугольник стоит в точке (0.3, 0.1)', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: 0 } });
  const { worst, where } = worstOf(img, 0, model(0));
  expect(worst, 'пиксель ' + where).toBeLessThan(1e-3);
});
it('при угле 0.7 поворот идёт вокруг центра фигуры, а не вокруг центра холста', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: 0.7 } });
  const { worst, where } = worstOf(img, 0, model(0.7));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
});
it('центр фигуры при любом угле остаётся внутри: пиксель у (0.3, 0.1)', async () => {
  for (const a of [1.2, -2.0, 3.0]) {
    const img = await render({ size: [N, N], uniforms: { uAngle: a } });
    expect(img.px(20, 17)[1], 'угол ' + a + ': пиксель (20, 17) около центра').toBe(1);
  }
});
it('форма при повороте на 90° меняет стороны: высокая вместо широкой', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: Math.PI / 2 } });
  const { worst, where } = worstOf(img, 0, model(Math.PI / 2));
  expect(worst, 'пиксель ' + where).toBeLessThan(1e-3);
});
`,
  hints: [
    'Запусти шейдер: при ненулевом угле фигура «уезжает» с места. Центр должен оставаться в `c`, а он двигается — значит, поворот делается вокруг чего-то другого.',
    '`rot(-a) * p - c` читается так: сначала поворачиваем **всё** пространство вокруг начала координат, потом сдвигаем. Вокруг какой точки при этом поворачивается фигура?',
    'Чтобы повернуть вокруг `c`, сначала перенеси `c` в начало координат (`p - c`), и только потом поворачивай: `rot(-a) * (p - c)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что мешает',
        text: 'Матрица `rot` всегда поворачивает вокруг точки `(0, 0)`. Нам же надо вокруг центра фигуры `c = (0.3, 0.1)`. Значит, перед поворотом центр надо перенести в начало координат.',
      },
      {
        title: 'Что делает заготовка',
        text: '`rot(-a) * p - c`: сначала поворот вокруг `(0, 0)`, потом сдвиг. Центр фигуры, которому соответствует `q = 0`, оказывается там, где `rot(-a) * p = c`, то есть в `p = rot(a) * c`: при `a = 0.7` центр уезжает с `(0.3, 0.1)` примерно в `(0.17, 0.27)`.',
      },
      {
        title: 'Исправление: сдвиг первым',
        text: 'Скобки меняют порядок: сначала вычитаем центр, потом поворачиваем. Центр теперь отображается в `q = 0` при любом угле.',
        code: `vec2 q = rot(-a) * (p - c);`,
      },
    ],
    mistakes: [
      'Менять знак угла: фигура начнёт вращаться в другую сторону, но по-прежнему вокруг центра холста.',
      'Прибавлять `c` вместо вычитания: фигура уедет в другую сторону — в точку `−c`.',
      'Подгонять число (например, подбирать `c` руками): баг в порядке операций, а не в константах.',
    ],
  },
});

export const brickTile = exercise({
  id: 'glsl-brick-tile',
  title: 'Кирпичная кладка',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform float uN; // @range 2 8 4 1

// Кирпичная кладка: ряды высотой 1/n, кирпич в 1/n высоты и 1/n ширины; каждый ВТОРОЙ ряд (номера 1, 3, …)
// сдвинут вправо на пол-кирпича. Верни vec4(положение в кирпиче от 0 до 1 по x и y, номер кирпича по x и y).
// Пример при n = 4: p = (0.30, 0.30): ряд 1 (0.3·4 = 1.2) — нечётный, сдвиг на 0.5 → x = 1.2 + 0.5 = 1.7;
// положение (0.7, 0.2), номер (1, 1).
vec4 brick(vec2 p, float n) {
  return vec4(0.0);
}

void main() {
  ${P_LINE}
  vec4 b = brick(p, uN);
  // r, g — положение в кирпиче; b — номер кирпича, склеенный в одно число: id.x + 10 · id.y
  fragColor = vec4(b.xy, b.z + 10.0 * b.w, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uN; // @range 2 8 4 1

vec4 brick(vec2 p, float n) {
  vec2 q = p * n;
  q.x += 0.5 * mod(floor(q.y), 2.0);
  return vec4(fract(q), floor(q));
}

void main() {
  ${P_LINE}
  vec4 b = brick(p, uN);
  fragColor = vec4(b.xy, b.z + 10.0 * b.w, 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}
const brick = (p, n) => {
  const qy = p[1] * n;
  const qx = p[0] * n + 0.5 * mod(Math.floor(qy), 2);
  return [mod(qx, 1), mod(qy, 1), Math.floor(qx), Math.floor(qy)];
};

it('положение в кирпиче при n = 4', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 4 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => brick(p, 4)[ch]);
    expect(worst, 'канал ' + 'rg'[ch] + ', пиксель ' + where).toBeLessThan(2e-3);
  }
});
it('номера кирпичей (id.x + 10 · id.y) при n = 4 и n = 6', async () => {
  for (const n of [4, 6]) {
    const img = await render({ size: [N, N], uniforms: { uN: n } });
    const { worst, where } = worstOf(img, 2, (p) => { const b = brick(p, n); return b[2] + 10 * b[3]; });
    expect(worst, 'n = ' + n + ', пиксель ' + where).toBeLessThan(1e-3);
  }
});
it('нечётные ряды сдвинуты на пол-кирпича: границы кирпичей в соседних рядах не совпадают', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 4 } });
  // в строке пикселей внутри ряда границы по x, в соседнем ряду — на пол-кирпича левее/правее
  const edges = (y) => { const r = []; for (let x = 1; x < N; x++) if (img.px(x, y)[0] < img.px(x - 1, y)[0] - 0.5) r.push(x); return r; };
  const a = edges(2), b = edges(6);   // пиксельные строки 2 и 6 лежат в соседних рядах (номера −4 и −3)
  expect(a.length).toBeGreaterThan(0);
  expect(a.join()).not.toBe(b.join());
});
`,
  hints: [
    'Сначала масштабируй: `q = p * n` — теперь кирпич это клетка 1×1. Номер ряда — `floor(q.y)`.',
    'Сдвиг нужен только нечётным рядам: `mod(floor(q.y), 2.0)` равен 1 у них и 0 у чётных. Прибавь `0.5` к `q.x`, умноженное на это.',
    'Сдвигать надо **до** `floor` и `fract` по x: иначе номер кирпича и положение в нём не будут согласованы со сдвигом. Верни `vec4(fract(q), floor(q))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Клетки 1×1',
        text: 'Как в тайлинге: `q = p * n` — теперь кирпич это клетка со стороной 1. Но кладка — не сетка: у каждого второго ряда границы по `x` на пол-кирпича левее.',
      },
      {
        title: 'Сдвиг нечётных рядов',
        text: 'Номер ряда — `floor(q.y)`. `mod(номер, 2.0)` = 1 у рядов 1, 3, … и 0 у 0, 2, … Прибавим к `q.x` половину этого: нечётные ряды сдвинутся на 0.5. Для `p = (0.30, 0.30), n = 4`: `q = (1.2, 1.2)`, ряд 1 → `q.x = 1.7`.',
        code: `vec2 q = p * n;\nq.x += 0.5 * mod(floor(q.y), 2.0);`,
      },
      {
        title: 'Положение и номер — после сдвига',
        text: 'Теперь берём `fract((1.7, 1.2)) = (0.7, 0.2)` и `floor((1.7, 1.2)) = (1, 1)`: кирпич `(1, 1)`, внутри в точке `(0.7, 0.2)`. Если считать до сдвига, мы бы получили положение `(0.2, 0.2)` — граница кирпича не совпала бы с видимой границей.',
        code: `return vec4(fract(q), floor(q));`,
      },
    ],
    mistakes: [
      'Считать `floor` и `fract` до сдвига, а потом сдвигать только `fract`: номер кирпича не совпадёт с положением, раствор нарисуется не там.',
      'Сдвинуть **все** ряды: получится просто смещённая сетка без шахматного чередования.',
      'Взять `mod(q.y, 2.0)` (без `floor`) вместо `mod(floor(q.y), 2.0)`: сдвиг станет плавным по высоте кирпича — стены превратятся в «косую лестницу».',
    ],
  },
});

export const foldSector = exercise({
  id: 'glsl-fold-sector',
  title: 'Складывание плоскости в сектор (калейдоскоп)',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform float uN; // @range 2 12 6 1

const float PI = 3.14159265;

// Сложить плоскость в сектор: плоскость делится на n равных секторов по лучам из (0, 0), и каждая точка
// переносится в первый сектор зеркальным отражением соседних. Результат — точка с тем же расстоянием до центра
// и углом от 0 до π/n.
// План: 1) угол a = atan(p.y, p.x); 2) s = 2π/n — ширина сектора; 3) a = mod(a, s) — угол внутри своего сектора;
// 4) a = abs(a − s/2) — складываем сектор пополам; 5) соберём точку: length(p) * vec2(cos(a), sin(a)).
vec2 fold(vec2 p, float n) {
  return p;
}

void main() {
  ${P_LINE}
  fragColor = vec4(fold(p, uN), 0.0, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uN; // @range 2 12 6 1

const float PI = 3.14159265;

vec2 fold(vec2 p, float n) {
  float s = 2.0 * PI / n;
  float a = mod(atan(p.y, p.x), s);
  a = abs(a - 0.5 * s);
  return length(p) * vec2(cos(a), sin(a));
}

void main() {
  ${P_LINE}
  fragColor = vec4(fold(p, uN), 0.0, 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}
const fold = (p, n) => {
  const s = 2 * Math.PI / n;
  let a = mod(Math.atan2(p[1], p[0]), s);
  a = Math.abs(a - 0.5 * s);
  const r = Math.hypot(p[0], p[1]);
  return [r * Math.cos(a), r * Math.sin(a)];
};

it('n = 6: каждая точка попадает в свою точку первого сектора', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 6 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => fold(p, 6)[ch]);
    expect(worst, 'канал ' + 'rg'[ch] + ', пиксель ' + where).toBeLessThan(3e-3);
  }
});
it('n = 5 (нечётное число секторов)', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 5 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => fold(p, 5)[ch]);
    expect(worst, 'канал ' + 'rg'[ch] + ', пиксель ' + where).toBeLessThan(3e-3);
  }
});
it('расстояние до центра не меняется, а угол результата — от 0 до π/n', async () => {
  const n = 6;
  const img = await render({ size: [N, N], uniforms: { uN: n } });
  for (const [x, y] of [[3, 5], [20, 9], [27, 30], [4, 22], [13, 2]]) {
    const q = [img.px(x, y)[0], img.px(x, y)[1]];
    const p = P(x, y);
    expect(Math.hypot(q[0], q[1]), 'расстояние, пиксель ' + x + ', ' + y).toBeCloseTo(Math.hypot(p[0], p[1]), 3);
    const ang = Math.atan2(q[1], q[0]);
    expect(ang, 'угол, пиксель ' + x + ', ' + y).toBeGreaterThan(-1e-3);
    expect(ang, 'угол, пиксель ' + x + ', ' + y).toBeLessThan(Math.PI / n + 1e-3);
  }
});
`,
  hints: [
    'Идея: любая точка лежит в одном из n секторов. Если взять угол точки внутри её сектора (`mod` по ширине сектора) и «сложить» сектор пополам (`abs`), все секторы станут копиями одного.',
    'Ширина сектора `s = 2π / n`. `atan(y, x)` даёт угол от −π до π, `mod(угол, s)` — остаток от деления на `s`, то есть угол внутри сектора (от 0 до `s`).',
    'Складывание пополам: `abs(a − s/2)`. Обратно в точку: радиус `length(p)`, угол `a` → `length(p) * vec2(cos(a), sin(a))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Идея: угол — главное',
        text: 'Полярные координаты: любую точку можно задать расстоянием до центра `r` и углом `a`. Калейдоскоп оставляет `r` как есть и меняет только угол: все точки, у которых угол «внутри сектора» одинаков (или зеркален), превращаются в одну.',
      },
      {
        title: 'Угол внутри сектора',
        text: 'Для `n = 6` ширина сектора `s = 2π/6 = 60°`. Точка под углом 130°: `mod(130°, 60°) = 10°` — она в третьем секторе (120°–180°), на 10° от его начала. Точка под углом 10° даёт тоже 10°.',
        code: `float s = 2.0 * PI / n;\nfloat a = mod(atan(p.y, p.x), s);`,
      },
      {
        title: 'Складываем пополам',
        text: '`abs(a − s/2)`: угол 10° → `|10° − 30°| = 20°`; угол 50° (зеркальная копия, 10° от конца сектора) → `|50° − 30°| = 20°`. Они совпали: сектор сложен по середине, и получилась зеркальная симметрия. Угол результата лежит в 0..30° = π/n.',
        code: `a = abs(a - 0.5 * s);`,
      },
      {
        title: 'Собираем точку',
        text: 'Радиус не менялся — это `length(p)`. Точка по радиусу и углу: `r · (cos a, sin a)`.',
        code: `return length(p) * vec2(cos(a), sin(a));`,
      },
    ],
    mistakes: [
      'Забыть `abs(a − s/2)`: получится «повторение» сектора (пилообразные копии, без зеркал) — швы между секторами будут видны.',
      'Брать `mod(a, PI / n)`: сектор вдвое уже, а складывания пополам нет — фигура повторится в 2n секторах без зеркальной симметрии.',
      'Подавать в `atan` одно число `atan(p.y / p.x)`: теряется половина плоскости и ломается деление на ноль; нужна двухаргументная `atan(y, x)`.',
    ],
  },
});

export const polarRays = exercise({
  id: 'glsl-polar-rays',
  title: 'Полярные координаты и лучи',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform float uN; // @range 2 12 6 2

const float PI = 3.14159265;

// Полярные координаты точки: x — расстояние до центра, y — угол от оси x против часовой стрелки (от −π до π).
vec2 polar(vec2 p) {
  return vec2(0.0);
}

// Лучи: плоскость делится на n равных секторов, сектора чередуются 0, 1, 0, 1, …
// Угол превратите в число от 0 до 1 по кругу: a / (2π) + 0.5; умножьте на n, возьмите целую часть
// и узнайте чётность. Сектор, начинающийся на угле −π (слева от центра), имеет номер 0.
float rays(vec2 p, float n) {
  return 0.0;
}

void main() {
  ${P_LINE}
  fragColor = vec4(polar(p), rays(p, uN), 1.0);   // r — расстояние, g — угол, b — лучи
}
`,
  solution: `
${HEAD}
uniform float uN; // @range 2 12 6 2

const float PI = 3.14159265;

vec2 polar(vec2 p) {
  return vec2(length(p), atan(p.y, p.x));
}

float rays(vec2 p, float n) {
  float sector = (atan(p.y, p.x) / (2.0 * PI) + 0.5) * n;
  return mod(floor(sector), 2.0);
}

void main() {
  ${P_LINE}
  fragColor = vec4(polar(p), rays(p, uN), 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}
const ang = (p) => Math.atan2(p[1], p[0]);
const rays = (p, n) => mod(Math.floor((ang(p) / (2 * Math.PI) + 0.5) * n), 2);

it('расстояние до центра', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 6 } });
  const { worst, where } = worstOf(img, 0, (p) => Math.hypot(p[0], p[1]));
  expect(worst, 'пиксель ' + where).toBeLessThan(2e-3);
});
it('угол: справа от центра около 0, сверху π/2, слева около ±π, снизу −π/2', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 6 } });
  expect(img.px(31, 16)[1]).toBeCloseTo(Math.atan2(P(31, 16)[1], P(31, 16)[0]), 3);
  expect(img.px(16, 31)[1]).toBeGreaterThan(1.4);
  expect(img.px(16, 0)[1]).toBeLessThan(-1.4);
});
it('лучи при n = 6 и n = 10: чередование секторов от угла −π', async () => {
  for (const n of [6, 10]) {
    const img = await render({ size: [N, N], uniforms: { uN: n } });
    const { worst, where } = worstOf(img, 2, (p) => rays(p, n));
    expect(worst, 'n = ' + n + ', пиксель ' + where).toBeLessThan(1e-3);
  }
});
it('лучи — только 0 или 1, и обе половины на месте', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 6 } });
  let ones = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const v = img.px(x, y)[2];
    expect([0, 1], 'пиксель ' + x + ', ' + y).toContain(v);
    ones += v;
  }
  expect(ones).toBeGreaterThan(N * N * 0.3);
  expect(ones).toBeLessThan(N * N * 0.7);
});
`,
  hints: [
    'Полярные координаты: расстояние — `length(p)`; угол — `atan(p.y, p.x)` (сначала `y`, потом `x`).',
    'Лучи: угол / (2π) даёт число от −0.5 до 0.5; прибавь 0.5, чтобы было от 0 до 1. Умножив на `n`, получишь «номер сектора с дробной частью».',
    'Чётность номера сектора: `mod(floor(sector), 2.0)`. Для сектора 0 результат 0, для 1 — 1.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Пара чисел вместо пары координат',
        text: 'Точку можно задать не «сколько вправо и вверх» `(x, y)`, а «как далеко и в какую сторону»: расстояние `r = length(p)` и угол `a = atan(p.y, p.x)`. Например, `p = (0, 1)`: `r = 1`, `a = π/2 ≈ 1.571` (90°).',
        code: `vec2 polar(vec2 p) {\n  return vec2(length(p), atan(p.y, p.x));\n}`,
      },
      {
        title: 'Угол как число от 0 до 1',
        text: '`atan` даёт от −π до π. Делим на `2π` — получаем от −0.5 до 0.5, прибавляем 0.5 — от 0 до 1. Теперь «весь круг» — отрезок длиной 1, как удобная координата для узоров.',
      },
      {
        title: 'Сектора и чётность',
        text: 'Умножим на `n`: при `n = 6` точка с углом 60° от начала (`1/6` круга) даёт `1.0`: ровно граница между секторами 0 и 1. `floor` — номер сектора, `mod(…, 2.0)` — чётность: сектора 0, 2, 4 дают 0, а 1, 3, 5 — 1.',
        code: `float sector = (atan(p.y, p.x) / (2.0 * PI) + 0.5) * n;\nreturn mod(floor(sector), 2.0);`,
      },
    ],
    mistakes: [
      'Перепутать порядок аргументов: `atan(p.x, p.y)` меряет угол от оси y — результат сдвинут на 90° и перевёрнут.',
      'Забыть `+ 0.5`: `floor` отрицательных чисел — отрицательные номера, а `mod` ведёт себя иначе, чем ожидаешь, и секторов станет `n + 1`.',
      'Использовать `atan(p.y / p.x)`: одно число теряет четверти и ломается при `x = 0`.',
    ],
  },
});

export const flowerGrid = exercise({
  id: 'glsl-flower-grid',
  title: '🔧 Сетка вращающихся «цветков»',
  level: 'S',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
uniform float uAngle; // @range -3.14 3.14 0.6 0.01
${ROT_FN}

const float PI = 3.14159265;

// Лепестковая фигура в локальных координатах f (середина клетки — (0, 0)), повёрнутая на угол a
// против часовой стрелки вокруг середины. Возвращает r − радиус контура: меньше 0 — внутри цветка.
// План: 1) q = rot(−a) * f — повернули пространство; 2) r = length(q), th = atan(q.y, q.x);
// 3) радиус контура в направлении th: 0.3 + 0.12 * cos(5.0 * th) — пять лепестков;  4) вернули r − радиус.
float petals(vec2 f, float a) {
  return length(f) - 0.3;     // пока просто круг
}

// Сетка 2×2 цветка: клетки — единичные квадраты, середина клетки — центр цветка (локальные координаты
// от −0.5 до 0.5). В клетках с чётной суммой номеров (id.x + id.y) цветок повёрнут на uAngle,
// с нечётной — на −uAngle: соседи вращаются в разные стороны.
float scene(vec2 p) {
  return petals(p, 0.0);
}

void main() {
  ${P_LINE}
  float d = scene(p);
  fragColor = vec4(d, d < 0.0 ? 1.0 : 0.0, 0.0, 1.0);   // r — значение со знаком, g — «внутри»
}
`,
  solution: `
${HEAD}
uniform float uAngle; // @range -3.14 3.14 0.6 0.01
${ROT_FN}

const float PI = 3.14159265;

float petals(vec2 f, float a) {
  vec2 q = rot(-a) * f;
  float r = length(q);
  float th = atan(q.y, q.x);
  return r - (0.3 + 0.12 * cos(5.0 * th));
}

float scene(vec2 p) {
  vec2 id = floor(p);
  vec2 f = fract(p) - 0.5;
  float a = mod(id.x + id.y, 2.0) < 0.5 ? uAngle : -uAngle;
  return petals(f, a);
}

void main() {
  ${P_LINE}
  float d = scene(p);
  fragColor = vec4(d, d < 0.0 ? 1.0 : 0.0, 0.0, 1.0);
}
`,
  tests: `
${TESTS_PRELUDE}
const petals = (f, a) => {
  const q = rotM(f, -a);
  return Math.hypot(q[0], q[1]) - (0.3 + 0.12 * Math.cos(5 * Math.atan2(q[1], q[0])));
};
const scene = (a) => (p) => {
  const id = [Math.floor(p[0]), Math.floor(p[1])];
  const f = [p[0] - id[0] - 0.5, p[1] - id[1] - 0.5];
  return petals(f, mod(id[0] + id[1], 2) < 0.5 ? a : -a);
};

it('при угле 0 в каждой клетке пятилепестковый цветок', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: 0 } });
  const { worst, where } = worstOf(img, 0, scene(0));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(3e-3);
});
it('при угле 0.6 соседние клетки вращаются в разные стороны', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: 0.6 } });
  const { worst, where } = worstOf(img, 0, scene(0.6));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(3e-3);
});
it('при угле −2.0 то же (знак угла и чётность клеток)', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: -2.0 } });
  const { worst, where } = worstOf(img, 0, scene(-2.0));
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('цветок не вылезает из клетки: на границах клеток (по осям x = 0, y = 0) всегда снаружи', async () => {
  const img = await render({ size: [N, N], uniforms: { uAngle: 1.0 } });
  for (let i = 0; i < N; i++) {
    expect(img.px(15, i)[1], 'пиксель 15, ' + i).toBe(0);
    expect(img.px(i, 15)[1], 'пиксель ' + i + ', 15').toBe(0);
  }
});
`,
  hints: [
    'Начни с `petals`: сначала повернуть пространство (`rot(-a) * f`), потом посчитать радиус и угол точки и сравнить с «радиусом контура» `0.3 + 0.12 · cos(5θ)`.',
    'Для `scene`: номер клетки `id = floor(p)`, положение в клетке `f = fract(p) − 0.5`. Угол выбирай по чётности `mod(id.x + id.y, 2.0)`.',
    'Если лепестки «поплыли», проверь, что `th` считается **после** поворота (из `q`, а не из `f`), и что аргумент `atan` — `(y, x)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Цветок в одной клетке',
        text: 'Контур в полярных координатах: радиус зависит от угла, `R(θ) = 0.3 + 0.12 · cos(5θ)`. При `θ = 0` радиус `0.42`, при `θ = 36°` (`5θ = 180°`, `cos = −1`) — `0.18`: пять «лепестков» и пять «впадин». Точка внутри, если её расстояние `r` меньше `R(θ)`, то есть `r − R(θ) < 0`.',
      },
      {
        title: 'Поворот цветка',
        text: 'Чтобы повернуть цветок на `a`, поворачиваем **пространство** на `−a` до подсчёта угла: `q = rot(−a) * f`. Затем всё считаем из `q`.',
        code: `float petals(vec2 f, float a) {\n  vec2 q = rot(-a) * f;\n  float r = length(q);\n  float th = atan(q.y, q.x);\n  return r - (0.3 + 0.12 * cos(5.0 * th));\n}`,
      },
      {
        title: 'Сетка клеток',
        text: '`id = floor(p)` — номер клетки, `f = fract(p) − 0.5` — положение в ней. Чётность суммы номеров выбирает знак поворота: у клеток `(0,0)` и `(1,1)` — `+uAngle`, у `(1,0)` и `(0,1)` — `−uAngle`.',
        code: `float scene(vec2 p) {\n  vec2 id = floor(p);\n  vec2 f = fract(p) - 0.5;\n  float a = mod(id.x + id.y, 2.0) < 0.5 ? uAngle : -uAngle;\n  return petals(f, a);\n}`,
      },
      {
        title: 'Проверка на пальцах',
        text: 'Точка `f = (0.3, 0)` при `a = 0`: `r = 0.3`, `θ = 0`, `R = 0.42` → `d = −0.12`, внутри. Теперь повернём цветок на `a = 36°` (`0.63` рад): та же точка в повёрнутых координатах лежит под углом `−36°`, там `R = 0.18` — она вышла за контур (`d = +0.12`), потому что на её место пришла «впадина». Так и видно вращение.',
      },
    ],
    mistakes: [
      'Поворачивать `p`, а не `f`: тогда вращение идёт вокруг начала координат всей сцены, а не вокруг середины каждой клетки.',
      'Считать `th = atan(f.y, f.x)` из неповёрнутой точки: форма цветка остаётся неподвижной, вращение никак не влияет на картинку.',
      'Сделать `fract(p)` без `− 0.5`: центр цветка окажется в углу клетки, и он будет обрезан границами.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const inverseQuiz = quiz({
  id: 'glsl-transform-inverse-quiz',
  level: 'M',
  question: 'Нужно нарисовать круг, **сдвинутый** вправо на 0.5. В шейдере вы спрашиваете `sdCircle(q, vec2(0.0), 0.2)`. Каким должно быть `q`?',
  options: [
    { text: '`q = p - vec2(0.5, 0.0)`', correct: true, explain: 'Точка `p = (0.5, 0)` превращается в `q = (0, 0)` — центр круга. Двигая пространство влево, мы «двигаем» фигуру вправо.' },
    { text: '`q = p + vec2(0.5, 0.0)`', explain: 'Тогда в центре круга окажется `p = (−0.5, 0)`: круг уедет влево.' },
    { text: '`q = p * 0.5`', explain: 'Это масштаб, а не сдвиг: круг станет вдвое больше (точки «сжимаются» к центру).' },
    { text: '`q = p`: нужно сдвинуть сам круг', explain: 'У функции `sdCircle` центр у нуля. Фигуру мы не двигаем, мы меняем координаты, с которыми к ней обращаемся.' },
  ],
});

export const scaleQuiz = quiz({
  id: 'glsl-transform-scale-quiz',
  level: 'M',
  question: 'Что произойдёт с кругом, если вызвать `sdCircle(p * 2.0, vec2(0.0), 0.3)`? Какой станет радиус на экране?',
  options: [
    { text: 'Радиус станет 0.15: пространство «сжали» вдвое, фигура сжалась вместе с ним', correct: true, explain: 'Точка `p = (0.15, 0)` превращается в `q = (0.3, 0)` — на границе круга. Умножая координаты, мы уменьшаем фигуру, а делением — увеличили бы.' },
    { text: 'Радиус станет 0.6', explain: 'Это было бы при `p / 2.0`. При умножении координат фигура уменьшается: ей «хватает» вдвое меньшего расстояния, чтобы дойти до границы.' },
    { text: 'Радиус останется 0.3, сдвинется центр', explain: 'Центр в нуле остаётся нулём при умножении. Меняется радиус.' },
    { text: 'Круг превратится в эллипс', explain: 'Эллипс получится, только если множители по x и y разные. Здесь `2.0` — один множитель на обе оси.' },
  ],
});

export const tileQuiz = quiz({
  id: 'glsl-tile-id-quiz',
  level: 'M',
  question: 'В каждой клетке сетки нужен свой цвет (например, шахматка), а внутри клетки — одинаковый узор. Какие две величины для этого нужны?',
  code: `vec2 q = p * n;`,
  options: [
    { text: '`floor(q)` — номер клетки, `fract(q)` — положение внутри', correct: true, explain: 'Номер даёт «свой» цвет или фазу, положение — одинаковый узор в каждой клетке.' },
    { text: '`fract(q)` в обеих ролях', explain: '`fract` одинаков у всех клеток: из него не узнать, в какой клетке мы находимся.' },
    { text: '`floor(q)` в обеих ролях', explain: '`floor` постоянен внутри клетки: узор внутри не нарисовать.' },
    { text: '`mod(q, 2.0)` для обеих', explain: '`mod(q, 2.0)` повторяется через две клетки и годится разве что для шахматки, но не даёт номера клетки.' },
  ],
});
