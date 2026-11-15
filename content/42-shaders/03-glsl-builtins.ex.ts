import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока: версия, точность, размер холста, выход.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// «Станок» для графиков урока: x от −2 до 2 слева направо, y от −1.25 до 1.75 снизу вверх; сетка через 0.5, оси —
// светлее, кривая y = f(x) — оранжевая. Нижняя полоска — та же f(x), записанная в яркость (обрезана до 0..1).
// Песочницы дописывают перед ним только функцию f и свои uniforms (в том числе uThick — толщину линии).
const PLOT = `
const vec2 XR = vec2(-2.0, 2.0);    // x на левом и правом краю
const vec2 YR = vec2(-1.25, 1.75);  // y на нижнем и верхнем краю графика

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float x = mix(XR.x, XR.y, uv.x);           // x этого столбца пикселей
  vec3 color = vec3(0.07, 0.08, 0.12);

  if (uv.y < 0.1) {
    // Нижняя полоска: та же функция значением яркости (чёрный = 0 и меньше, белый = 1 и больше).
    color = vec3(clamp(f(x), 0.0, 1.0));
  } else {
    float y = mix(YR.x, YR.y, (uv.y - 0.12) / 0.88);   // y этой строки пикселей
    // Сколько единиц графика приходится на один пиксель по x и по y.
    vec2 px = vec2((XR.y - XR.x) / uResolution.x, (YR.y - YR.x) / (0.88 * uResolution.y));

    // Сетка через 0.5: расстояние до ближайшей линии, переведённое в пиксели.
    vec2 g = abs(fract(vec2(x, y) * 2.0 + 0.5) - 0.5) / 2.0 / px;
    color = mix(color, vec3(0.2, 0.23, 0.3), 1.0 - smoothstep(0.0, 1.0, min(g.x, g.y)));
    // Оси x = 0 и y = 0 и пунктир-уровень y = 1.
    vec2 a = abs(vec2(x, y)) / px;
    color = mix(color, vec3(0.5, 0.55, 0.65), 1.0 - smoothstep(0.5, 1.5, min(a.x, a.y)));
    float one = abs(y - 1.0) / px.y;
    color = mix(color, vec3(0.4, 0.45, 0.55), (1.0 - smoothstep(0.0, 1.0, one)) * step(0.5, fract(x * 8.0)));

    // Кривая: расстояние от пикселя до f(x) по вертикали, в пикселях.
    float d = abs(y - f(x)) / px.y;
    color = mix(color, vec3(1.0, 0.72, 0.2), 1.0 - smoothstep(0.5 * uThick, 0.5 * uThick + 1.0, d));
  }
  fragColor = vec4(color, 1.0);
}`;

// ───────────────────────── песочницы ─────────────────────────

export const thresholdDemo = playground({
  id: 'glsl-builtins-threshold-demo',
  title: 'Пороги: step, smoothstep, обратная ступенька, полоса (режим и края a, b)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uMode;     // @range 0 5 1 1
uniform float uA;      // @range -1 1.5 0.2 0.05
uniform float uB;      // @range -1 1.5 0.8 0.05
uniform float uThick;  // @range 1 8 2.5 0.5

float f(float x) {
  if (uMode == 0) return step(uA, x);                       // 0: ступенька в точке a
  if (uMode == 1) return smoothstep(uA, uB, x);             // 1: плавная ступенька от a до b
  if (uMode == 2) return 1.0 - step(uA, x);                 // 2: обратная: 1 до a, 0 после
  if (uMode == 3) return step(uA, x) - step(uB, x);         // 3: полоса от a до b из двух ступенек
  if (uMode == 4) return clamp((x - uA) / (uB - uA), 0.0, 1.0); // 4: линейный переход — сравни излом на концах с режимом 1
  return smoothstep(uB, uA, x);                             // 5: края наоборот — по спецификации НЕ определено
}
${PLOT}
`,
});

export const repeatDemo = playground({
  id: 'glsl-builtins-repeat-demo',
  title: 'Округление и повтор: floor, ceil, fract, mod, «остаток как в JS», round, int (режим и период y)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uMode;     // @range 0 6 3 1
uniform float uY;      // @range 0.25 2 1 0.25
uniform float uThick;  // @range 1 8 2.5 0.5

float f(float x) {
  if (uMode == 0) return floor(x);                          // 0: вниз до целого
  if (uMode == 1) return ceil(x);                           // 1: вверх до целого
  if (uMode == 2) return fract(x);                          // 2: дробная часть x − floor(x)
  if (uMode == 3) return mod(x, uY);                        // 3: остаток GLSL: x − y·floor(x / y)
  if (uMode == 4) return x - uY * trunc(x / uY);            // 4: остаток «как % в JS»: частное обрезается к нулю
  if (uMode == 5) return round(x);                          // 5: к ближайшему целому
  return float(int(x));                                     // 6: int(x) — отбросить дробь (как trunc)
}
${PLOT}
`,
});

export const stripesDemo = playground({
  id: 'glsl-builtins-stripes-demo',
  title: 'Полосы через остаток: сверху mod, снизу «остаток как в JS» — что происходит слева от нуля',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uPeriod; // @range 0.2 1 0.5 0.05

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float x = mix(-2.0, 2.0, uv.x);   // ноль — посередине холста

  float k = uv.y > 0.5
    ? mod(x, uPeriod)                              // верх: всегда от 0 до uPeriod
    : x - uPeriod * trunc(x / uPeriod);            // низ: слева от нуля — от −uPeriod до 0
  // Светлая полоса — первая половина периода.
  float v = k < 0.5 * uPeriod ? 1.0 : 0.25;

  vec3 color = vec3(v) * (uv.y > 0.5 ? vec3(1.0, 0.8, 0.5) : vec3(0.6, 0.8, 1.0));
  color *= smoothstep(0.0, 0.004, abs(uv.y - 0.5));        // тёмная линия между половинами
  color = mix(color, vec3(1.0, 0.2, 0.2), 1.0 - smoothstep(0.0, 1.5, abs(x) / (4.0 / uResolution.x))); // x = 0
  fragColor = vec4(color, 1.0);
}
`,
});

export const limitsDemo = playground({
  id: 'glsl-builtins-limits-demo',
  title: 'Ограничение и смешивание: clamp, mix, min, max, abs, sign (режим и параметры a, b)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uMode;     // @range 0 6 1 1
uniform float uA;      // @range -1 1.5 0.2 0.05
uniform float uB;      // @range -1 1.5 0.9 0.05
uniform float uThick;  // @range 1 8 2.5 0.5

float f(float x) {
  if (uMode == 0) return clamp(x, uA, uB);                  // 0: зажать между a и b
  if (uMode == 1) return mix(uA, uB, x);                    // 1: смесь: a при x = 0, b при x = 1, дальше — прямая
  if (uMode == 2) return mix(uA, uB, clamp(x, 0.0, 1.0));   // 2: смесь без выхода за a и b
  if (uMode == 3) return min(x, uA);                        // 3: потолок на высоте a
  if (uMode == 4) return max(x, uA);                        // 4: пол на высоте a
  if (uMode == 5) return abs(x - uA);                       // 5: расстояние от x до a
  return sign(x - uA);                                      // 6: знак: −1, 0 или 1
}
${PLOT}
`,
});

export const powDemo = playground({
  id: 'glsl-builtins-pow-demo',
  title: 'Степени и логарифмы: pow слева от нуля, pow(abs), «степень со знаком», exp, log, sqrt, inversesqrt',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uMode;     // @range 0 6 0 1
uniform float uK;      // @range 0.2 5 2 0.1
uniform float uThick;  // @range 1 8 2.5 0.5

float f(float x) {
  if (uMode == 0) return pow(x, uK);                        // 0: при x < 0 не определено — смотри, что нарисует твой GPU
  if (uMode == 1) return pow(abs(x), uK);                   // 1: степень модуля — зеркально относительно x = 0
  if (uMode == 2) return sign(x) * pow(abs(x), uK);         // 2: «степень со знаком» — нечётная функция
  if (uMode == 3) return exp(-uK * x);                      // 3: затухание exp(−k·x): 1 в нуле
  if (uMode == 4) return log(x);                            // 4: логарифм: при x ≤ 0 не определён
  if (uMode == 5) return sqrt(x);                           // 5: корень: при x < 0 не определён
  return inversesqrt(x);                                    // 6: 1 / sqrt(x): при x ≤ 0 не определён
}
${PLOT}
`,
});

export const angleDemo = playground({
  id: 'glsl-builtins-angle-demo',
  title: 'Угол пикселя: atan(y, x) против atan(y / x), лучи из угла (режим и число лучей)',
  env: 'glsl',
  code: `
${HEAD}
const float PI = 3.14159265359;
uniform int uMode;     // @range 0 2 0 1
uniform float uRays;   // @range 1 12 6 1

void main() {
  // Центр холста — (0, 0), по вертикали от −1 до 1 (подробно — в уроке 04).
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;

  float a;
  if (uMode == 1) a = atan(p.y / p.x);   // 1: одна дробь — знаки x и y потеряны, угол только от −π/2 до π/2
  else a = atan(p.y, p.x);               // 0 и 2: два аргумента — угол от −π до π, все четыре четверти
  float t = a / (2.0 * PI) + 0.5;        // угол в долях оборота: 0..1

  vec3 color;
  if (uMode == 2) color = vec3(step(0.5, fract(t * uRays)));          // 2: лучи — fract от угла
  else color = 0.5 + 0.5 * cos(2.0 * PI * (t + vec3(0.0, 0.33, 0.67))); // цветовой круг по углу

  color *= smoothstep(0.02, 0.03, length(p));    // чёрная точка в центре: там угол не определён
  fragColor = vec4(color, 1.0);
}
`,
});

export const geometryDemo = playground({
  id: 'glsl-builtins-geometry-demo',
  title: 'Геометрические функции на плоскости: length, distance до мыши, dot с направлением (режим и угол)',
  env: 'glsl',
  code: `
${HEAD}
uniform vec2 uMouse;   // курсор в пикселях
uniform int uMode;     // @range 0 2 0 1
uniform float uAngle;  // @range 0 6.28 0.8 0.01

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;   // центр — (0, 0)
  vec2 m = (2.0 * uMouse - uResolution) / uResolution.y;            // мышь в тех же координатах

  vec3 color;
  if (uMode == 0) {
    float d = length(p);                                   // 0: расстояние до центра — кольца каждые 0.2
    color = vec3(0.2 + 0.8 * step(0.5, fract(d * 5.0)));
  } else if (uMode == 1) {
    float d = distance(p, m);                              // 1: расстояние до курсора = length(p − m)
    color = vec3(1.0, 0.7, 0.3) * (1.0 - smoothstep(0.0, 0.6, d));
  } else {
    vec2 dir = vec2(cos(uAngle), sin(uAngle));             // 2: единичное направление «на свет»
    float k = dot(normalize(p), dir);                      //    косинус угла между пикселем и направлением
    color = k > 0.0 ? vec3(k, k, 0.3 * k) : vec3(0.0, 0.0, -k * 0.6); // жёлтое — по направлению, синее — против
  }
  fragColor = vec4(color, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const mySmoothstep = exercise({
  id: 'glsl-builtins-my-smoothstep',
  title: 'Своя smoothstep через clamp',
  level: 'J',
  env: 'glsl',
  pixels: [16, 1],
  aspect: 8,
  starter: `
${HEAD}

// То же, что встроенная smoothstep(e0, e1, x), но без неё: привести x к t от 0 до 1 и применить 3t² − 2t³.
float mySmoothstep(float e0, float e1, float x) {
  return 0.0;
}

void main() {
  float x = gl_FragCoord.x / uResolution.x * 2.0 - 0.5;   // от −0.5 до 1.5 слева направо
  fragColor = vec4(mySmoothstep(0.25, 0.75, x), mySmoothstep(-0.5, 1.5, x), 0.0, 1.0);
}
`,
  solution: `
${HEAD}

float mySmoothstep(float e0, float e1, float x) {
  float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);
  return t * t * (3.0 - 2.0 * t);
}

void main() {
  float x = gl_FragCoord.x / uResolution.x * 2.0 - 0.5;
  fragColor = vec4(mySmoothstep(0.25, 0.75, x), mySmoothstep(-0.5, 1.5, x), 0.0, 1.0);
}
`,
  tests: `
const ss = (e0, e1, x) => { const t = Math.min(Math.max((x - e0) / (e1 - e0), 0), 1); return t * t * (3 - 2 * t); };
const xs = (w) => Array.from({ length: w }, (_, i) => ((i + 0.5) / w) * 2 - 0.5);

it('встроенную smoothstep не вызываем', () => {
  expect(SHADER.replace(/\\/\\/.*$/gm, ''), 'посчитай сам через clamp').not.toMatch(/[^A-Za-z_]smoothstep\\s*\\(/);
});
it('красный: края 0.25 и 0.75 — совпадает со встроенной во всех 16 пикселях', async () => {
  const img = await render({ size: [16, 1] });
  xs(16).forEach((x, i) => expect(img.px(i, 0)[0], 'x = ' + x).toBeCloseTo(ss(0.25, 0.75, x), 4));
});
it('левее края ровно 0, правее ровно 1 — без clamp кривая уходит вверх и вниз', async () => {
  const img = await render({ size: [16, 1] });
  expect(img.px(0, 0)[0], 'x = −0.4375: t < 0 должно стать 0').toBe(0);
  expect(img.px(15, 0)[0], 'x = 1.4375: t > 1 должно стать 1').toBe(1);
});
it('ровно на краях: x = 0.25 → 0, x = 0.75 → 1', async () => {
  const img = await render({ size: [4, 1] });
  // 4 пикселя: x = −0.25, 0.25, 0.75, 1.25
  expect(img.px(1, 0)[0]).toBe(0);
  expect(img.px(2, 0)[0]).toBe(1);
});
it('зелёный: края −0.5 и 1.5 — S-кривая через весь холст', async () => {
  const img = await render({ size: [16, 1] });
  xs(16).forEach((x, i) => expect(img.px(i, 0)[1], 'x = ' + x).toBeCloseTo(ss(-0.5, 1.5, x), 4));
  expect(img.px(4, 0)[1], 'x = 0.0625: t = 0.28125').toBeCloseTo(0.1928, 3);
});
`,
  hints: [
    'Сначала положение x между краями в долях: `(x - e0) / (e1 - e0)` — 0 на e0, 1 на e1, меньше 0 левее, больше 1 правее.',
    'Обрежь его до 0..1: `clamp(…, 0.0, 1.0)`. Без этого 3t² − 2t³ за краями уходит вверх и вниз.',
    'Многочлен удобнее записать как `t * t * (3.0 - 2.0 * t)` — это то же 3t² − 2t³, но на одно умножение меньше.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Привести x к t',
        text: 'Формула `(x - e0) / (e1 - e0)` переводит отрезок [e0, e1] в [0, 1]: это та же «доля пути», что и в линейном переходе. Для красного канала у пикселя 6 из 16 `x = 6.5 / 16 · 2 − 0.5 = 0.3125`, `t = (0.3125 − 0.25) / 0.5 = 0.125`.',
        code: `float t = clamp((x - e0) / (e1 - e0), 0.0, 1.0);`,
      },
      {
        title: 'Многочлен 3t² − 2t³',
        text: 'При `t = 0.125`: `3 · 0.015625 − 2 · 0.001953 = 0.046875 − 0.003906 = 0.0430`. Запись `t * t * (3.0 - 2.0 * t)` — вынесли `t²` за скобку: так считают в спецификации GLSL.',
        code: `return t * t * (3.0 - 2.0 * t);`,
      },
      {
        title: 'Зачем clamp',
        text: 'У пикселя 0 `x = −0.4375`, `t = −1.375`. Без `clamp`: `t² (3 − 2t) = 1.89 · 5.75 = 10.9` — кривая улетает вверх. С `clamp` `t = 0` и результат 0, как у встроенной.',
      },
    ],
    mistakes: [
      'Забыть `clamp`: внутри [e0, e1] всё совпадает, а за краями значения уходят далеко за 0..1.',
      'Делить на `(e1 - x)` или `(x - e1)` вместо `(e1 - e0)`: знаменатель — ширина перехода, он не зависит от x.',
      'Обрезать результат многочлена, а не t: `clamp(3t² − 2t³, 0, 1)` при t = −1.375 даёт 1 вместо 0.',
    ],
  },
});

export const bandSteps = exercise({
  id: 'glsl-builtins-band-steps',
  title: 'Полоса из двух step, без if',
  level: 'J',
  env: 'glsl',
  pixels: [20, 1],
  aspect: 10,
  starter: `
${HEAD}
uniform float uA; // @range 0 1 0.3 0.05
uniform float uB; // @range 0 1 0.6 0.05

void main() {
  float x = gl_FragCoord.x / uResolution.x;   // от 0 до 1

  // 1.0 при uA <= x < uB, иначе 0.0. Только step и арифметика: без if и без ?:
  float band = step(uA, x);

  fragColor = vec4(vec3(band), 1.0);
}
`,
  solution: `
${HEAD}
uniform float uA; // @range 0 1 0.3 0.05
uniform float uB; // @range 0 1 0.6 0.05

void main() {
  float x = gl_FragCoord.x / uResolution.x;
  float band = step(uA, x) - step(uB, x);
  fragColor = vec4(vec3(band), 1.0);
}
`,
  tests: `
const row = async (a, b) => {
  const img = await render({ size: [20, 1], uniforms: { uA: a, uB: b } });
  return Array.from({ length: 20 }, (_, i) => img.px(i, 0)[0]);
};
const expected = (a, b) => Array.from({ length: 20 }, (_, i) => { const x = (i + 0.5) / 20; return x >= a && x < b ? 1 : 0; });

it('без if и без ?: — только step', () => {
  const code = SHADER.replace(/\\/\\/.*$/gm, '');
  expect(code, 'ветвление не нужно').not.toMatch(/\\bif\\b|\\?/);
  expect(code).toMatch(/step\\s*\\(/);
});
it('a = 0.3, b = 0.6: светятся пиксели 6–11 (x = 0.325 … 0.575)', async () => {
  expect(await row(0.3, 0.6)).toEqual(expected(0.3, 0.6));
});
it('a = 0.05, b = 0.95: всё, кроме крайних пикселей', async () => {
  expect(await row(0.05, 0.95)).toEqual(expected(0.05, 0.95));
});
it('a = b: полосы нет (а не «везде −1» или «везде 1»)', async () => {
  expect(await row(0.5, 0.5)).toEqual(new Array(20).fill(0));
});
it('a = 0, b = 1: весь ряд белый', async () => {
  expect(await row(0, 1)).toEqual(new Array(20).fill(1));
});
`,
  hints: [
    '`step(uA, x)` уже даёт 1 справа от uA. Нужно погасить всё, что правее uB.',
    'То, что правее uB, — это `step(uB, x)`. Вычти его: там, где обе ступеньки равны 1, получится 0.',
    'Вариант через умножение: `step(uA, x) * step(x, uB)` — «x не меньше uA» И «uB не меньше x». Логическое И для чисел 0/1 — это умножение.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Две ступеньки',
        text: '`step(uA, x)` = 1 при x ≥ uA, `step(uB, x)` = 1 при x ≥ uB. При uA < uB вторая «включается» позже первой.',
      },
      {
        title: 'Разность',
        text: 'Левее uA: 0 − 0 = 0. Между: 1 − 0 = 1. Правее uB: 1 − 1 = 0. Пиксель 6 (x = 0.325) — `1 − 0 = 1`, пиксель 12 (x = 0.625) — `1 − 1 = 0`.',
        code: `float band = step(uA, x) - step(uB, x);`,
      },
      {
        title: 'Почему без if',
        text: 'Встроенная `step` — это сравнение, которое возвращает число; видеокарта выполняет его без ветвления, и все пиксели варпа идут одним путём (урок 01). `if` тоже часто компилируется в «посчитать обе ветки и выбрать», но с `step` код короче и сразу даёт число, которое можно умножать и складывать.',
      },
    ],
    mistakes: [
      'Порядок аргументов `step(x, uA)` — это ступенька наоборот: 1 при x ≤ uA.',
      'При uA > uB разность даёт −1 между ними. В этой задаче так не бывает, но для общего случая подойдёт вариант с умножением (он даёт 0).',
    ],
  },
});

const MOD_REF = `
${HEAD}

float wrap(float x, float y) {
  return mod(x, y);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float x = mix(-2.0, 2.0, uv.x);
  float k = wrap(x, 0.5);
  float v = k < 0.25 ? 1.0 : 0.2;
  fragColor = vec4(vec3(v), 1.0);
}
`;

export const modBug = exercise({
  id: 'glsl-builtins-mod-bug',
  title: '🐞 Полосы ломаются слева от нуля',
  level: 'M',
  env: 'glsl',
  kind: 'bug',
  pixels: [32, 4],
  aspect: 4,
  starter: `
${HEAD}

// Перенесено из JS-макета: const k = x % 0.5; v = k < 0.25 ? 1 : 0.2;
// «Остаток как в JS» — частное без дробной части.
float wrap(float x, float y) {
  return x - y * float(int(x / y));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float x = mix(-2.0, 2.0, uv.x);        // ноль — посередине
  float k = wrap(x, 0.5);                // положение внутри периода 0.5
  float v = k < 0.25 ? 1.0 : 0.2;        // первая половина периода — светлая
  fragColor = vec4(vec3(v), 1.0);
}
`,
  solution: MOD_REF,
  tests: `
const REF = ${JSON.stringify(MOD_REF.trim())};
const glslMod = (x, y) => x - y * Math.floor(x / y);

it('справа от нуля полосы были верными и остались', async () => {
  const img = await render({ size: [32, 1] });
  for (let i = 16; i < 32; i++) {
    const x = -2 + 4 * (i + 0.5) / 32;
    expect(img.px(i, 0)[0], 'x = ' + x).toBeCloseTo(glslMod(x, 0.5) < 0.25 ? 1 : 0.2, 4);
  }
});
it('слева от нуля — те же полосы: x = −0.1875 должен быть тёмным, как x = 0.3125', async () => {
  const img = await render({ size: [32, 1] });
  expect(img.px(14, 0)[0], 'x = −0.1875 — это 0.3125 в своём периоде').toBeCloseTo(0.2, 4);
  expect(img.px(18, 0)[0], 'x = 0.3125').toBeCloseTo(0.2, 4);
});
it('узор периодичен по всему холсту: пиксель i и i + 4 (сдвиг на 0.5) одного цвета', async () => {
  const img = await render({ size: [32, 1] });
  for (let i = 0; i < 28; i++) expect(img.px(i, 0)[0], 'пиксели ' + i + ' и ' + (i + 4)).toBeCloseTo(img.px(i + 4, 0)[0], 4);
});
it('картинка совпадает с решением', async () => {
  expect(diff(await render({ size: [64, 4] }), await renderSource(REF, { size: [64, 4] }))).toBeLessThan(0.001);
});
`,
  hints: [
    'Посчитай руками для x = −0.1875: x / 0.5 = −0.375, `int` даёт 0, k = −0.1875. Это меньше 0.25 — значит, светлая. А в своём периоде [−0.5, 0) точка −0.1875 стоит на 0.3125 от начала.',
    '`int(…)` отбрасывает дробь к нулю, как `%` в JS: для отрицательных частное округляется вверх, и остаток выходит отрицательным.',
    'В GLSL для этого есть `mod(x, y)` = x − y·floor(x / y): `floor` округляет вниз, и остаток всегда от 0 до y.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Где ломается',
        text: 'Справа от нуля всё верно: для положительных `int` и `floor` совпадают. Слева — каждая точка получает отрицательный k, а отрицательное число всегда меньше 0.25: вся левая половина светлая, полос нет.',
      },
      {
        title: 'Расчёт для x = −0.1875',
        text: '`int(−0.375) = 0` → k = −0.1875 (светлая). `floor(−0.375) = −1` → k = −0.1875 + 0.5 = 0.3125 (тёмная) — так же, как у x = 0.3125 справа.',
      },
      {
        title: 'Исправление',
        text: 'Встроенная `mod` делает ровно это. Если по какой-то причине нужна формула — `x - y * floor(x / y)`.',
        code: `float wrap(float x, float y) {
  return mod(x, y);
}`,
      },
    ],
    mistakes: [
      'Чинить через `abs(x)`: полосы появятся, но слева они будут зеркальным отражением правых, а не продолжением — на стыке у нуля получится двойная полоса.',
      'Писать `x % y` для float: в GLSL `%` только для целых, это ошибка компиляции. А для отрицательных целых результат `%` по спецификации не определён.',
    ],
  },
});

export const waves = exercise({
  id: 'glsl-builtins-waves',
  title: 'Пила, треугольник и меандр из fract',
  level: 'M',
  env: 'glsl',
  pixels: [32, 1],
  aspect: 8,
  starter: `
${HEAD}
uniform float uFreq; // @range 1 4 2 0.5

void main() {
  float x = mix(-1.0, 1.0, gl_FragCoord.x / uResolution.x) * uFreq;  // uFreq периодов на единицу, есть и x < 0

  // r — пила: 0 в начале периода, растёт до почти 1 и падает обратно в 0.
  // g — треугольник: 0 в начале периода, 1 в середине, снова 0 в конце; без скачков.
  // b — меандр: 0 в первой половине периода, 1 во второй.
  float saw = 0.0;
  float tri = 0.0;
  float square = 0.0;

  fragColor = vec4(saw, tri, square, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uFreq; // @range 1 4 2 0.5

void main() {
  float x = mix(-1.0, 1.0, gl_FragCoord.x / uResolution.x) * uFreq;
  float saw = fract(x);
  float tri = 1.0 - abs(2.0 * fract(x) - 1.0);
  float square = step(0.5, fract(x));
  fragColor = vec4(saw, tri, square, 1.0);
}
`,
  tests: `
const fr = (x) => x - Math.floor(x);
const check = async (freq, w) => {
  const img = await render({ size: [w, 1], uniforms: { uFreq: freq } });
  for (let i = 0; i < w; i++) {
    const x = (-1 + 2 * (i + 0.5) / w) * freq;
    const [r, g, b] = img.px(i, 0);
    expect(r, 'пила, x = ' + x).toBeCloseTo(fr(x), 4);
    expect(g, 'треугольник, x = ' + x).toBeCloseTo(1 - Math.abs(2 * fr(x) - 1), 4);
    expect(b, 'меандр, x = ' + x).toBe(fr(x) < 0.5 ? 0 : 1);
  }
};

it('частота 2, 32 пикселя — все три волны во всех пикселях', async () => { await check(2, 32); });
it('частота 3 и другой холст (48 пикселей)', async () => { await check(3, 48); });
it('слева от нуля волны те же: пила при x = −1.9375 равна 0.0625, а не −0.9375', async () => {
  const img = await render({ size: [32, 1], uniforms: { uFreq: 2 } });
  expect(img.px(0, 0)[0]).toBeCloseTo(0.0625, 4);
  expect(img.px(0, 0)[1], 'треугольник при fract = 0.0625').toBeCloseTo(0.125, 4);
});
`,
  hints: [
    'Пила — это сама дробная часть: `fract(x)`. Она растёт от 0 до почти 1 и сбрасывается на каждом целом — и для отрицательных x тоже.',
    'Треугольник: `2.0 * fract(x) - 1.0` идёт от −1 до 1, `abs` превращает это в «галочку» 1 → 0 → 1. Осталось перевернуть: `1.0 - abs(…)`.',
    'Меандр — ступенька на середине периода: `step(0.5, fract(x))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Пила',
        text: '`fract(x) = x − floor(x)`: всегда в [0, 1), повторяется с периодом 1. Для x = −1.9375 (первый пиксель при частоте 2): floor = −2, fract = 0.0625.',
        code: `float saw = fract(x);`,
      },
      {
        title: 'Треугольник из пилы',
        text: 'Растянем пилу на [−1, 1): `2·fract − 1`. `abs` складывает её пополам: 1 в начале, 0 в середине, 1 в конце периода — без скачка на стыке (в конце 1 и в начале 1). Нужен 0 в начале — переворачиваем: `1 − abs(…)`. Для fract = 0.125: `2 · 0.125 − 1 = −0.75`, `abs = 0.75`, `1 − 0.75 = 0.25`.',
        code: `float tri = 1.0 - abs(2.0 * fract(x) - 1.0);`,
      },
      {
        title: 'Меандр',
        text: 'Порог на половине периода. Скважность (доля «включено») меняется порогом: `step(0.8, fract(x))` — включено 20% времени.',
        code: `float square = step(0.5, fract(x));`,
      },
    ],
    mistakes: [
      'Треугольник как `abs(fract(x) - 0.5)` без множителя 2: высота только 0.5, а начало периода — 0.5, а не 0.',
      'Меандр через `sin(x) > 0.0`: период тогда 2π, а не 1, и половины не совпадут с пилой.',
      'Использовать `mod(x, 1.0)` — работает так же, как `fract(x)`, но длиннее; а `x - float(int(x))` ломается слева от нуля.',
    ],
  },
});

export const remap = exercise({
  id: 'glsl-builtins-remap',
  title: 'remap: перевести число из одного диапазона в другой',
  level: 'M',
  env: 'glsl',
  pixels: [24, 1],
  aspect: 8,
  starter: `
${HEAD}
uniform float uA; // @range -1 2 0 0.05
uniform float uB; // @range -1 2 1 0.05
uniform float uC; // @range -1 2 0.2 0.05
uniform float uD; // @range -1 2 0.8 0.05

// x в диапазоне [a, b] переводится в [c, d]: a → c, b → d, между — по прямой, за краями — прямая продолжается.
float remap(float x, float a, float b, float c, float d) {
  return x;
}

// То же, но результат никогда не выходит за пределы между c и d (в том числе когда c > d).
float remapClamped(float x, float a, float b, float c, float d) {
  return x;
}

void main() {
  float x = mix(-1.0, 2.0, gl_FragCoord.x / uResolution.x);   // от −1 до 2
  fragColor = vec4(remap(x, uA, uB, uC, uD), remapClamped(x, uA, uB, uC, uD), 0.0, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uA; // @range -1 2 0 0.05
uniform float uB; // @range -1 2 1 0.05
uniform float uC; // @range -1 2 0.2 0.05
uniform float uD; // @range -1 2 0.8 0.05

float remap(float x, float a, float b, float c, float d) {
  return mix(c, d, (x - a) / (b - a));
}

float remapClamped(float x, float a, float b, float c, float d) {
  return mix(c, d, clamp((x - a) / (b - a), 0.0, 1.0));
}

void main() {
  float x = mix(-1.0, 2.0, gl_FragCoord.x / uResolution.x);
  fragColor = vec4(remap(x, uA, uB, uC, uD), remapClamped(x, uA, uB, uC, uD), 0.0, 1.0);
}
`,
  tests: `
const lerp = (c, d, t) => c * (1 - t) + d * t;
const check = async (a, b, c, d) => {
  const img = await render({ size: [24, 1], uniforms: { uA: a, uB: b, uC: c, uD: d } });
  for (let i = 0; i < 24; i++) {
    const x = -1 + 3 * (i + 0.5) / 24;
    const t = (x - a) / (b - a);
    expect(img.px(i, 0)[0], 'remap, x = ' + x).toBeCloseTo(lerp(c, d, t), 4);
    expect(img.px(i, 0)[1], 'remapClamped, x = ' + x).toBeCloseTo(lerp(c, d, Math.min(Math.max(t, 0), 1)), 4);
  }
};

it('[0, 1] → [0.2, 0.8]: внутри по прямой, за краями remap продолжает прямую', async () => { await check(0, 1, 0.2, 0.8); });
it('[−0.5, 1.5] → [1, −1]: убывающий диапазон', async () => { await check(-0.5, 1.5, 1, -1); });
it('[1, 0] → [0, 1]: «перевёрнутый» исходный диапазон', async () => { await check(1, 0, 0, 1); });
it('x = 0.8125 из [0.5, 1] в [10, 20] — это 16.25; за краем зажато до 20', async () => {
  const img = await render({ size: [24, 1], uniforms: { uA: 0.5, uB: 1, uC: 10, uD: 20 } });
  // пиксель 14: x = −1 + 3 · 14.5 / 24 = 0.8125 → t = 0.625 → 16.25
  expect(img.px(14, 0)[0]).toBeCloseTo(16.25, 3);
  expect(img.px(23, 0)[1], 'x = 1.9375 за краем → зажато до 20').toBeCloseTo(20, 3);
});
`,
  hints: [
    'Два шага: сначала «какая доля пути от a до b» — `t = (x - a) / (b - a)`, потом «столько же пути от c до d» — `mix(c, d, t)`.',
    'Для зажатой версии обрезай **t**, а не результат: `mix(c, d, clamp(t, 0.0, 1.0))`. Тогда и при c > d результат остаётся между ними.',
    '`clamp(результат, c, d)` при c > d не определён по спецификации — именно этот случай проверяет второй тест.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Из [a, b] в [0, 1]',
        text: '`t = (x − a) / (b − a)` — обратная к `mix` операция («inverse lerp»): 0 при x = a, 1 при x = b. Для x = 0.8125, a = 0.5, b = 1: `t = 0.3125 / 0.5 = 0.625`.',
      },
      {
        title: 'Из [0, 1] в [c, d]',
        text: '`mix(c, d, t) = c + (d − c)·t`. Для c = 10, d = 20: `10 + 10 · 0.625 = 16.25`.',
        code: `float remap(float x, float a, float b, float c, float d) {
  return mix(c, d, (x - a) / (b - a));
}`,
      },
      {
        title: 'Зажатая версия',
        text: 'Ограничиваем долю пути, а не ответ: так результат всегда лежит между c и d, в каком бы порядке они ни шли.',
        code: `return mix(c, d, clamp((x - a) / (b - a), 0.0, 1.0));`,
      },
    ],
    mistakes: [
      '`clamp(remap(…), c, d)`: при c > d (убывающий диапазон) нарушено условие minVal ≤ maxVal — результат не определён.',
      '`(x - a) / b` вместо `/ (b - a)`: работает, только когда a = 0.',
      'Забыть, что `mix` не ограничивает t: без clamp значения за краями выходят за c и d — иногда это и нужно (поэтому две функции).',
    ],
  },
});

const REFLECT_SOL = `
${HEAD}
uniform vec2 uN; // @range -1 1 0.3 0.05

// Отражение направления I от поверхности с нормалью N (N может прийти не единичной длины).
vec2 myReflect(vec2 I, vec2 N) {
  vec2 n = normalize(N);
  return I - 2.0 * dot(n, I) * n;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 I = normalize(vec2(uv.x * 2.0 - 1.0, -1.0));   // лучи падают сверху, веером
  vec2 R = myReflect(I, uN + vec2(0.0, 1.0));
  fragColor = vec4(0.5 + 0.5 * R, 0.0, 1.0);          // −1..1 → 0..1, чтобы увидеть на экране
}
`;

export const reflectTask = exercise({
  id: 'glsl-builtins-reflect',
  title: 'reflect своими руками',
  level: 'M',
  env: 'glsl',
  pixels: [16, 4],
  aspect: 4,
  starter: `
${HEAD}
uniform vec2 uN; // @range -1 1 0.3 0.05

// Отражение направления I от поверхности с нормалью N (N может прийти не единичной длины).
// Без встроенной reflect: через dot и normalize.
vec2 myReflect(vec2 I, vec2 N) {
  return I;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 I = normalize(vec2(uv.x * 2.0 - 1.0, -1.0));   // лучи падают сверху, веером
  vec2 R = myReflect(I, uN + vec2(0.0, 1.0));
  fragColor = vec4(0.5 + 0.5 * R, 0.0, 1.0);          // −1..1 → 0..1, чтобы увидеть на экране
}
`,
  solution: REFLECT_SOL,
  tests: `
const norm = ([x, y]) => { const l = Math.hypot(x, y); return [x / l, y / l]; };
const refl = (I, N) => { const n = norm(N); const k = 2 * (n[0] * I[0] + n[1] * I[1]); return [I[0] - k * n[0], I[1] - k * n[1]]; };
const check = async (uN) => {
  const img = await render({ size: [16, 1], uniforms: { uN } });
  for (let i = 0; i < 16; i++) {
    const I = norm([(i + 0.5) / 16 * 2 - 1, -1]);
    const R = refl(I, [uN[0], uN[1] + 1]);
    const [r, g] = img.px(i, 0);
    expect(2 * r - 1, 'R.x, пиксель ' + i).toBeCloseTo(R[0], 3);
    expect(2 * g - 1, 'R.y, пиксель ' + i).toBeCloseTo(R[1], 3);
  }
};

it('встроенную reflect не вызываем', () => {
  expect(SHADER.replace(/\\/\\/.*$/gm, '')).not.toMatch(/[^A-Za-z_]reflect\\s*\\(/);
});
it('горизонтальный пол (N = (0, 1)): y меняет знак, x остаётся', async () => {
  const img = await render({ size: [16, 1], uniforms: { uN: [0, 0] } });
  const I = norm([0.5 / 16 * 2 - 1, -1]);
  expect(2 * img.px(0, 0)[0] - 1).toBeCloseTo(I[0], 3);
  expect(2 * img.px(0, 0)[1] - 1).toBeCloseTo(-I[1], 3);
});
it('нормаль длины 2 (uN = (0, 1) → N = (0, 2)) даёт то же отражение — N надо нормализовать', async () => {
  await check([0, 1]);
});
it('наклонная поверхность uN = (0.3, 0) и (−0.8, −0.5)', async () => {
  await check([0.3, 0]);
  await check([-0.8, -0.5]);
});
`,
  hints: [
    'Разложи I на две части: вдоль нормали `dot(n, I) * n` и вдоль поверхности (всё остальное). Отражение переворачивает только первую.',
    'Перевернуть составляющую вдоль n = вычесть её дважды: `I - 2.0 * dot(n, I) * n`.',
    'Формула верна только для единичной n: сначала `vec2 n = normalize(N);`. Тест с нормалью длины 2 это проверяет.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Разложение',
        text: '`dot(n, I)` — длина проекции I на единичную нормаль (со знаком; у падающего луча она отрицательная). `dot(n, I) * n` — сама составляющая вдоль нормали. Остаток `I − dot(n, I)·n` лежит вдоль поверхности.',
      },
      {
        title: 'Переворот',
        text: 'Отражённый луч = составляющая вдоль поверхности + та же составляющая вдоль нормали, но с обратным знаком: `(I − p) − p = I − 2p`. Пол: n = (0, 1), I = (0.6, −0.8), `dot = −0.8`, `R = (0.6, −0.8) − 2 · (−0.8) · (0, 1) = (0.6, 0.8)`.',
        code: `vec2 myReflect(vec2 I, vec2 N) {
  vec2 n = normalize(N);
  return I - 2.0 * dot(n, I) * n;
}`,
      },
      {
        title: 'Зачем normalize',
        text: 'Встроенная `reflect` требует уже нормализованную N (так в спецификации) и сама её не нормализует. С N = (0, 2): `dot = −1.6`, `R = I − 2 · (−1.6) · (0, 2) = (0.6, 5.6)` — луч стал длинным и ушёл почти вертикально.',
      },
    ],
    mistakes: [
      'Нормализовать I вместо N: длина I сохраняется отражением, а вот N обязана быть единичной.',
      '`I + 2.0 * dot(n, I) * n` — знак перепутан: луч продолжает лететь вниз сквозь пол, а составляющая вдоль поверхности та же.',
      'В 3D то же самое — формула не зависит от размерности; а `cross` есть только у vec3.',
    ],
  },
});

const LIB_SOL = `
${HEAD}
uniform int uFn;      // @range 0 6 0 1
uniform float uShift; // @range 0 1 0 0.01

float myFloor(float x) { float t = float(int(x)); return x < t ? t - 1.0 : t; }
float myFract(float x) { return x - myFloor(x); }
float myMod(float x, float y) { return x - y * myFloor(x / y); }
float myClamp(float x, float lo, float hi) { return x < lo ? lo : (x > hi ? hi : x); }
float myMix(float a, float b, float t) { return a * (1.0 - t) + b * t; }
float mySign(float x) { return x > 0.0 ? 1.0 : (x < 0.0 ? -1.0 : 0.0); }
float myAbs(float x) { return x < 0.0 ? -x : x; }

void main() {
  float x = -3.0 + 6.0 * gl_FragCoord.x / uResolution.x + uShift;   // от −3 до 3 (+ сдвиг)
  float v = 0.0;
  if (uFn == 0) v = myFloor(x);
  if (uFn == 1) v = myFract(x);
  if (uFn == 2) v = myMod(x, 1.5);
  if (uFn == 3) v = myClamp(x, -1.0, 0.5);
  if (uFn == 4) v = myMix(-1.0, 2.0, x);
  if (uFn == 5) v = mySign(x);
  if (uFn == 6) v = myAbs(x);
  fragColor = vec4(v, 0.5 + 0.25 * v, 0.0, 1.0);
}
`;

export const miniLib = exercise({
  id: 'glsl-builtins-mini-lib',
  title: '🔧 Своя мини-библиотека встроенных функций',
  level: 'S',
  env: 'glsl',
  pixels: [48, 1],
  aspect: 8,
  starter: `
${HEAD}
uniform int uFn;      // @range 0 6 0 1
uniform float uShift; // @range 0 1 0 0.01

// Повтори семь встроенных функций. Разрешены: арифметика, сравнения, ?: и приведение int(x).
// Нельзя: floor, ceil, trunc, round, fract, mod, clamp, mix, sign, abs, min, max, step.
float myFloor(float x) { return 0.0; }                 // как floor: ближайшее целое НЕ БОЛЬШЕ x
float myFract(float x) { return 0.0; }                 // как fract
float myMod(float x, float y) { return 0.0; }          // как mod (y > 0)
float myClamp(float x, float lo, float hi) { return 0.0; } // как clamp (lo <= hi)
float myMix(float a, float b, float t) { return 0.0; } // как mix (t не ограничен)
float mySign(float x) { return 0.0; }                  // как sign: −1, 0 или 1
float myAbs(float x) { return 0.0; }                   // как abs

void main() {
  float x = -3.0 + 6.0 * gl_FragCoord.x / uResolution.x + uShift;   // от −3 до 3 (+ сдвиг)
  float v = 0.0;
  if (uFn == 0) v = myFloor(x);
  if (uFn == 1) v = myFract(x);
  if (uFn == 2) v = myMod(x, 1.5);
  if (uFn == 3) v = myClamp(x, -1.0, 0.5);
  if (uFn == 4) v = myMix(-1.0, 2.0, x);
  if (uFn == 5) v = mySign(x);
  if (uFn == 6) v = myAbs(x);
  fragColor = vec4(v, 0.5 + 0.25 * v, 0.0, 1.0);
}
`,
  solution: LIB_SOL,
  tests: `
const FNS = [
  ['myFloor', (x) => Math.floor(x)],
  ['myFract', (x) => x - Math.floor(x)],
  ['myMod (y = 1.5)', (x) => x - 1.5 * Math.floor(x / 1.5)],
  ['myClamp (−1, 0.5)', (x) => Math.min(Math.max(x, -1), 0.5)],
  ['myMix (−1, 2)', (x) => -1 * (1 - x) + 2 * x],
  ['mySign', (x) => (x > 0 ? 1 : x < 0 ? -1 : 0)],
  ['myAbs', (x) => Math.abs(x)],
];
const check = async (fn, shift) => {
  const [name, ref] = FNS[fn];
  const img = await render({ size: [48, 1], uniforms: { uFn: fn, uShift: shift } });
  for (let i = 0; i < 48; i++) {
    const x = -3 + 6 * (i + 0.5) / 48 + shift;
    expect(img.px(i, 0)[0], name + '(' + x + ')').toBeCloseTo(ref(x), 4);
  }
};

it('встроенные функции из списка не используются', () => {
  const code = SHADER.replace(/\\/\\/.*$/gm, '');
  const used = code.match(/\\b(floor|ceil|trunc|round|roundEven|fract|mod|clamp|mix|sign|abs|min|max|step|smoothstep)\\s*\\(/g);
  expect(used, 'посчитай без них').toBeNull();
});
for (let fn = 0; fn < 7; fn++) {
  it(FNS[fn][0] + ': совпадает со встроенной на 48 точках от −3 до 3', async () => { await check(fn, 0); });
}
it('целые и ноль: сдвиг 1/16 ставит центры пикселей ровно на −2, −1, 0, 1, 2', async () => {
  // myFloor(−2.0) = −2 (а не −3), myFract(−1.0) = 0, myMod(−1.5, 1.5) = 0, mySign(0.0) = 0
  for (const fn of [0, 1, 2, 5]) await check(fn, 1 / 16);
});
`,
  hints: [
    '`int(x)` отбрасывает дробь к нулю: для положительных это floor, для отрицательных — на 1 больше. Признак: результат оказался больше x.',
    'myFloor: `float t = float(int(x)); return x < t ? t - 1.0 : t;` — для целых отрицательных x (−2.0) t = x и вычитать не нужно.',
    'Остальные — по определениям из спецификации: fract = x − floor(x), mod = x − y·floor(x / y), mix = a·(1 − t) + b·t.',
    'Знак нуля — ноль: два сравнения, `x > 0.0 ? 1.0 : (x < 0.0 ? -1.0 : 0.0)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'floor из int',
        text: 'Для x = −2.3: `int` даёт −2, а −2 > −2.3 — значит, нужно на единицу меньше: −3. Для x = −2.0: `int` даёт −2, оно не больше x — оставляем. Проверка «больше x», а не «x отрицательный» — иначе ошибёмся на отрицательных целых.',
        code: `float myFloor(float x) { float t = float(int(x)); return x < t ? t - 1.0 : t; }`,
      },
      {
        title: 'fract и mod — через floor',
        text: 'Ровно определения спецификации: `fract(x) = x − floor(x)`, `mod(x, y) = x − y·floor(x/y)`. myMod(−1.5, 1.5): `floor(−1) = −1`, `−1.5 + 1.5 = 0`.',
        code: `float myFract(float x) { return x - myFloor(x); }
float myMod(float x, float y) { return x - y * myFloor(x / y); }`,
      },
      {
        title: 'clamp, mix, sign, abs',
        text: 'clamp — два сравнения (как min(max(x, lo), hi)); mix — `a·(1 − t) + b·t` (не `a + (b − a)·t`: на float они могут различаться в последнем знаке, но обе формулы верны); sign — три исхода; abs — смена знака отрицательного.',
        code: `float myClamp(float x, float lo, float hi) { return x < lo ? lo : (x > hi ? hi : x); }
float myMix(float a, float b, float t) { return a * (1.0 - t) + b * t; }
float mySign(float x) { return x > 0.0 ? 1.0 : (x < 0.0 ? -1.0 : 0.0); }
float myAbs(float x) { return x < 0.0 ? -x : x; }`,
      },
      {
        title: 'Зачем это было',
        text: 'Встроенные функции — не магия: это короткие формулы, которые видеокарта выполняет одной-двумя инструкциями. Зная формулу, вы знаете поведение на краях: что будет с отрицательными, с целыми, с нулём. В HLSL/WGSL и JS имена и края другие — эта таблица в голове спасает при переносе кода.',
      },
    ],
    mistakes: [
      'myFloor как `x < 0.0 ? t - 1.0 : t`: на −2.0 выходит −3.',
      'mySign через `x >= 0.0 ? 1.0 : -1.0`: sign(0.0) должен быть 0.',
      'myMod через `int`: снова «остаток как в JS» — отрицательный для x < 0.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const modQuiz = quiz({
  id: 'glsl-builtins-mod-quiz',
  level: 'J',
  question: 'Чему равны `mod(-0.5, 1.0)` и `fract(-0.25)` в GLSL?',
  options: [
    { text: '0.5 и 0.75', correct: true, explain: 'mod = x − y·floor(x/y) = −0.5 − 1·(−1) = 0.5; fract = x − floor(x) = −0.25 − (−1) = 0.75. Оба всегда от 0 до y (до 1).' },
    { text: '−0.5 и −0.25', explain: 'Так считает `%` в JavaScript (остаток со знаком делимого). GLSL округляет частное вниз, через floor.' },
    { text: '0.5 и 0.25', explain: 'fract не модуль дробной части: −0.25 лежит между −1 и 0, от −1 до неё 0.75.' },
    { text: 'Не определено: отрицательные аргументы', explain: 'Не определено у оператора `%` для отрицательных целых. Функции mod и fract определены для любых чисел (у mod — при y ≠ 0).' },
  ],
});

export const powQuiz = quiz({
  id: 'glsl-builtins-pow-quiz',
  level: 'M',
  question: 'Что вернёт `pow(x, 2.0)` при `x = -2.0`?',
  code: `float x = -2.0;
float y = pow(x, 2.0);`,
  options: [
    { text: 'Результат не определён спецификацией; на практике часто NaN', correct: true, explain: 'pow не определён при x < 0 (даже для целой степени): GPU обычно считает его как exp2(y·log2(x)), а log2 отрицательного нет. На нашем Chrome получился NaN. Квадрат пишут как x * x, «степень со знаком» — sign(x) * pow(abs(x), y).' },
    { text: '4.0 — степень целая', explain: 'Так в JS (`Math.pow(-2, 2) = 4`) и в C. В GLSL у pow нет особого случая для целых степеней.' },
    { text: '−4.0', explain: 'Даже в математике (−2)² = 4. Но GLSL вообще не обещает результат при x < 0.' },
    { text: 'Ошибка компиляции', explain: 'Компилятор не знает знак переменной заранее, шейдер компилируется. Ошибки не будет — будет мусор в пикселях.' },
  ],
});

export const atanQuiz = quiz({
  id: 'glsl-builtins-atan-quiz',
  level: 'M',
  question: 'Цветовой круг рисуют по углу `atan(p.y / p.x)` вместо `atan(p.y, p.x)` (p — от центра холста). Что будет?',
  options: [
    { text: 'Левая половина повторит правую: углы только от −π/2 до π/2, а на вертикали x = 0 — деление на ноль', correct: true, explain: 'Дробь y/x одинакова у точек (1, 1) и (−1, −1) — знаки потеряны. Версия с двумя аргументами смотрит на знаки x и y и возвращает угол от −π до π.' },
    { text: 'Ничего: это одна и та же функция', explain: 'Это две перегрузки atan с разными диапазонами: с одним аргументом [−π/2, π/2], с двумя [−π, π].' },
    { text: 'Круг повернётся на 90°', explain: 'Поворот получился бы от atan(x, y) (аргументы наоборот). Здесь теряется половина углов.' },
    { text: 'Ошибка компиляции: atan принимает два аргумента', explain: 'Обе перегрузки существуют: atan(y_over_x) и atan(y, x).' },
  ],
});
