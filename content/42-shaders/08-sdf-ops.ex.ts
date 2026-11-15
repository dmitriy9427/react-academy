import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
uniform float uTime;      // секунды
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// Две фигуры из урока (круг и прямоугольник) и «картинка расстояния» для отладки.
const SDF_LIB = `
// Расстояние со знаком до круга: центр c, радиус r. Снаружи > 0, на границе 0, внутри < 0.
float sdCircle(vec2 p, vec2 c, float r) {
  return length(p - c) - r;
}

// Расстояние со знаком до прямоугольника с центром в нуле и половинками сторон b.
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}

// Отладочная картинка расстояния: оранжевый — снаружи, голубой — внутри, волны — линии равного расстояния,
// белая линия — граница. Так видно, каким получилось поле, а не только где фигура.
vec3 debugColor(float d) {
  vec3 col = (d > 0.0) ? vec3(0.9, 0.6, 0.3) : vec3(0.65, 0.85, 1.0);
  col *= 1.0 - exp(-6.0 * abs(d));
  col *= 0.8 + 0.2 * cos(80.0 * d);
  return mix(col, vec3(1.0), 1.0 - smoothstep(0.0, 0.015, abs(d)));
}`;

// Центрированные координаты из урока 04: (0, 0) — середина, по высоте от −1 до 1, по ширине — с учётом пропорций.
const P_LINE = `vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;`;

// Полиномиальный smin (Inigo Quilez), вывод — в уроке.
const SMIN_FN = `
// Гладкий минимум: как min(a, b), но в зоне шириной k вокруг «ничьей» плавно сглаживает стык.
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}`;

// ───────────────────────── песочницы ─────────────────────────

export const sdfBasics = playground({
  id: 'glsl-sdf-basics',
  title: 'Поле расстояний: круг и прямоугольник — как выглядит расстояние со знаком, заливка и обводка',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uR;     // @range 0.1 0.9 0.45 0.01
uniform int uMode;    // @range 0 2 0 1
${SDF_LIB}

void main() {
  ${P_LINE}
  // Круг слева, прямоугольник справа — это две SDF; пока просто берём ближайшую (min, разбор — в уроке).
  float circle = sdCircle(p, vec2(-0.7, 0.0), uR);
  float box = sdBox(p - vec2(0.8, 0.0), vec2(uR, uR * 0.6));
  float d = min(circle, box);

  vec3 color;
  if (uMode == 0) {
    color = debugColor(d);                                   // 0: само поле расстояния
  } else if (uMode == 1) {
    color = vec3(1.0 - step(0.0, d));                        // 1: заливка — внутри (d < 0) белый
  } else {
    color = vec3(1.0 - step(0.02, abs(d)));                  // 2: обводка — тонкое кольцо, где |d| < 0.02
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const opsDemo = playground({
  id: 'glsl-sdf-ops-demo',
  title: 'Объединение, пересечение, вычитание: два круга и поле расстояния — смотрите на волны внутри и снаружи',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uBx;    // @range -1 1 0.35 0.01
uniform float uBy;    // @range -1 1 0.0 0.01
uniform int uOp;      // @range 0 3 0 1
${SDF_LIB}

void main() {
  ${P_LINE}
  float a = sdCircle(p, vec2(-0.3, 0.0), 0.55);   // круг A стоит на месте
  float b = sdCircle(p, vec2(uBx, uBy), 0.45);    // круг B двигаем ползунками uBx, uBy

  float d;
  if (uOp == 0) {
    d = min(a, b);        // 0: объединение — «ближе к любой из фигур»
  } else if (uOp == 1) {
    d = max(a, b);        // 1: пересечение — «внутри обеих»
  } else if (uOp == 2) {
    d = max(a, -b);       // 2: A без B — «внутри A и снаружи B»
  } else {
    d = max(b, -a);       // 3: B без A — наоборот
  }
  fragColor = vec4(debugColor(d), 1.0);
}
`,
});

export const sminDemo = playground({
  id: 'glsl-smin-demo',
  title: 'Гладкий минимум: три движущихся круга — резкий стык min против плавного слияния smin',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uK;     // @range 0.02 1 0.4 0.01
uniform int uMode;    // @range 0 1 1 1
${SDF_LIB}
${SMIN_FN}

void main() {
  ${P_LINE}
  // Три круга, которые ходят по кругу и «ныряют» друг в друга.
  float d1 = sdCircle(p, vec2(cos(uTime * 0.7) * 0.9, sin(uTime * 0.9) * 0.4), 0.3);
  float d2 = sdCircle(p, vec2(cos(uTime * 0.5 + 2.0) * 0.8, sin(uTime * 0.6 + 1.0) * 0.45), 0.35);
  float d3 = sdCircle(p, vec2(0.0, sin(uTime * 0.8 + 4.0) * 0.5), 0.25);

  float d;
  if (uMode == 0) {
    d = min(d1, min(d2, d3));                  // 0: резкое объединение
  } else {
    d = smin(d1, smin(d2, d3, uK), uK);        // 1: гладкое объединение, uK — ширина «перемычки»
  }
  fragColor = vec4(debugColor(d), 1.0);
}
`,
});

export const glowDemo = playground({
  id: 'glsl-sdf-glow-demo',
  title: 'Обводка, тень и свечение из одного расстояния: слайдеры толщины, сдвига тени и «резкости» света',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uOutline;  // @range 0 0.1 0.025 0.002
uniform float uGlow;     // @range 1 14 5 0.1
uniform float uShadow;   // @range 0 0.3 0.08 0.005
uniform float uBlur;     // @range 0.005 0.3 0.1 0.005
${SDF_LIB}

// Фигура: прямоугольник и круг, объединённые через min.
float shape(vec2 p) {
  return min(sdBox(p - vec2(-0.55, 0.0), vec2(0.4, 0.28)), sdCircle(p, vec2(0.5, 0.0), 0.38));
}

void main() {
  ${P_LINE}
  float d = shape(p);
  vec3 color = vec3(0.07, 0.08, 0.12);                            // фон

  // 1) Свечение снаружи: exp(−k · d) — у границы 1, и быстро спадает. max(d, 0.0), чтобы внутри не росло.
  color += vec3(1.0, 0.5, 0.15) * 0.55 * exp(-uGlow * max(d, 0.0));

  // 2) Тень — та же фигура, взятая со сдвигом (смотрим на точку p − offset), с широким мягким краем.
  float shadowD = shape(p - vec2(uShadow, -uShadow));
  color *= 1.0 - 0.6 * (1.0 - smoothstep(-uBlur, uBlur, shadowD));

  // 3) Заливка и обводка: обводка — кольцо вокруг границы, где |d| меньше толщины.
  color = mix(color, vec3(0.93, 0.95, 1.0), 1.0 - smoothstep(-0.006, 0.006, d));
  float ring = abs(d) - uOutline;
  color = mix(color, vec3(1.0, 0.4, 0.1), 1.0 - smoothstep(-0.006, 0.006, ring));

  fragColor = vec4(color, 1.0);
}
`,
});

export const aaDemo = playground({
  id: 'glsl-sdf-aa-demo',
  title: 'Сглаживание края: ступеньки, фиксированная ширина и fwidth — при разном масштабе поля',
  env: 'glsl',
  pixels: [96, 48],
  aspect: 2,
  code: `
${HEAD}
uniform float uZoom;  // @range 0.1 6 1 0.05
uniform int uMode;    // @range 0 2 2 1

void main() {
  ${P_LINE}
  // Круг радиуса 0.7, но поле «растянуто» в uZoom раз: d уже НЕ равно расстоянию в единицах p,
  // как бывает, если сцену масштабировали или деформировали. Ширина перехода обязана это пережить.
  float d = (length(p) - 0.7) * uZoom;

  float a;
  if (uMode == 0) {
    a = 1.0 - step(0.0, d);                        // 0: ступеньки — пиксель либо полностью внутри, либо снаружи
  } else if (uMode == 1) {
    a = 1.0 - smoothstep(-0.02, 0.02, d);          // 1: фиксированная ширина перехода 0.02 в единицах d
  } else {
    float w = fwidth(d);                           // 2: на сколько d меняется между соседними пикселями
    a = 1.0 - smoothstep(-w, w, d);                //    переход шириной в ~2 пикселя при любом масштабе
  }
  fragColor = vec4(vec3(a), 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

// Общий «станок» задач 1 и 2: сцена из функции scene(p); в r — расстояние, в g — «внутри» (1/0).
const SCENE_MAIN = `
void main() {
  ${P_LINE}
  float d = scene(p);
  // r — расстояние со знаком (на экране отрицательное обрежется в 0, но тест видит число точно);
  // g — 1 внутри фигуры, 0 снаружи: так на холсте видна форма.
  fragColor = vec4(d, d < 0.0 ? 1.0 : 0.0, 0.0, 1.0);
}`;

// Общее начало JS-тестов задач 1 и 2: координаты центра пикселя и модель круга.
const SCENE_TESTS_PRELUDE = `
const N = 32;
const P = (x, y) => [(2 * x + 1) / N - 1, (2 * y + 1) / N - 1];   // центр пикселя (x, y) в координатах p
const circ = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1]) - r;
const compare = (img, model, label) => {
  let worst = 0, where = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const err = Math.abs(img.px(x, y)[0] - model(P(x, y)));
    if (err > worst) { worst = err; where = x + ', ' + y; }
  }
  return { worst, where };
};`;

export const opUnion = exercise({
  id: 'glsl-sdf-union',
  title: 'Объединение двух кругов: min',
  level: 'J',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
${SDF_LIB}

// Верни расстояние со знаком до ОБЪЕДИНЕНИЯ двух кругов: точка внутри объединения,
// если она внутри любого из них. Сейчас возвращается только круг a.
float scene(vec2 p) {
  float a = sdCircle(p, vec2(-0.3, 0.0), 0.4);
  float b = sdCircle(p, vec2(0.3, 0.0), 0.3);
  return a;
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}
${SDF_LIB}

float scene(vec2 p) {
  float a = sdCircle(p, vec2(-0.3, 0.0), 0.4);
  float b = sdCircle(p, vec2(0.3, 0.0), 0.3);
  return min(a, b);
}
${SCENE_MAIN}
`,
  tests: `
${SCENE_TESTS_PRELUDE}
const model = (p) => Math.min(circ(p, [-0.3, 0], 0.4), circ(p, [0.3, 0], 0.3));

it('в каждом пикселе расстояние равно min(a, b)', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = compare(img, model);
  expect(worst, 'хуже всего совпало в пикселе ' + where).toBeLessThan(1e-3);
});
it('точка только внутри B (правый круг) — внутри объединения (g = 1)', async () => {
  const img = await render({ size: [N, N] });
  // пиксель (25, 16): p ≈ (0.59, 0.03) — далеко от A, но внутри B (расстояние до центра B ≈ 0.29 < 0.3)
  expect(img.px(25, 16)[1], 'внутри B').toBe(1);
  expect(img.px(25, 16)[0]).toBeLessThan(0);
});
it('точка внутри обоих кругов (перекрытие) — внутри; точка вне обоих — снаружи', async () => {
  const img = await render({ size: [N, N] });
  expect(img.px(16, 16)[1], 'перекрытие, p ≈ (0.03, 0.03)').toBe(1);
  expect(img.px(0, 0)[1], 'угол холста').toBe(0);
  expect(img.px(0, 0)[0]).toBeGreaterThan(0);
});
`,
  hints: [
    'Точка принадлежит объединению, если она внутри хотя бы одной фигуры, то есть если хотя бы одно из расстояний `a`, `b` отрицательно.',
    'Хочется взять «меньшее из двух расстояний»: это ближайшая из фигур. Для отрицательных чисел «меньше» означает «глубже внутри».',
    '`return min(a, b);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что вернуть для объединения',
        text: 'Расстояние со знаком до фигуры отрицательно внутри. Точка принадлежит объединению, если она внутри хотя бы одной из фигур, то есть если хотя бы одно из чисел `a`, `b` меньше нуля.',
      },
      {
        title: 'Меньшее из двух',
        text: 'Нужна операция, которая отрицательна, если отрицательно хотя бы одно число, и при этом даёт «расстояние до ближайшей фигуры» снаружи. Это `min`. Пример: точка `(0.59, 0.03)`: до A расстояние `+0.49`, до B — `−0.005` (чуть-чуть внутри). `min(0.49, −0.005) = −0.005`: внутри (B).',
        code: `return min(a, b);`,
      },
      {
        title: 'Снаружи и внутри',
        text: 'Снаружи `min` даёт расстояние до **ближайшей** фигуры, что и есть расстояние до объединения. Внутри обоих кругов (перекрытие) `min` берёт более отрицательное число — та фигура, чья граница дальше.',
      },
    ],
    mistakes: [
      '`max(a, b)` вместо `min` — это пересечение: останется только перекрытие кругов.',
      '`a + b` или `a * b`: сумма и произведение расстояний не дают ни границы, ни знака внутри/снаружи.',
      'Вернуть `a` без `b` (как в заготовке): правый круг исчезнет.',
    ],
  },
});

export const subtract = exercise({
  id: 'glsl-sdf-subtract',
  title: 'Вычитание: серп луны (A без B)',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
${SDF_LIB}

// «A без B»: оставить то, что внутри A и одновременно снаружи B.
// Сейчас возвращается только A. Подсказка: «снаружи B» — это расстояние с обратным знаком (−b).
float opSubtract(float a, float b) {
  return a;
}

float scene(vec2 p) {
  float moon = sdCircle(p, vec2(0.0, 0.0), 0.7);
  float bite = sdCircle(p, vec2(0.3, 0.1), 0.6);
  return opSubtract(moon, bite);
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}
${SDF_LIB}

float opSubtract(float a, float b) {
  return max(a, -b);
}

float scene(vec2 p) {
  float moon = sdCircle(p, vec2(0.0, 0.0), 0.7);
  float bite = sdCircle(p, vec2(0.3, 0.1), 0.6);
  return opSubtract(moon, bite);
}
${SCENE_MAIN}
`,
  tests: `
${SCENE_TESTS_PRELUDE}
const model = (p) => Math.max(circ(p, [0, 0], 0.7), -circ(p, [0.3, 0.1], 0.6));

it('в каждом пикселе расстояние равно max(a, −b)', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = compare(img, model);
  expect(worst, 'хуже всего совпало в пикселе ' + where).toBeLessThan(1e-3);
});
it('вырез: точка внутри «укуса» B — снаружи фигуры, хотя внутри большого круга A', async () => {
  const img = await render({ size: [N, N] });
  // пиксель (20, 18): p ≈ (0.28, 0.16): внутри A и внутри B
  expect(img.px(20, 18)[1], 'внутри укуса — нет заливки').toBe(0);
  expect(img.px(20, 18)[0], 'расстояние положительное').toBeGreaterThan(0);
});
it('серп остался слева: пиксель (5, 15) внутри, и разность не симметрична', async () => {
  const img = await render({ size: [N, N] });
  expect(img.px(5, 15)[1], 'левая часть серпа').toBe(1);
  expect(img.px(5, 15)[0]).toBeLessThan(0);
});
`,
  hints: [
    'Для точки внутри A число `a` отрицательно. Для «снаружи B» нужно, чтобы эта часть тоже была отрицательной, но `b` снаружи положительно.',
    'Поменяй у `b` знак: `-b` отрицательно снаружи B и положительно внутри B. Теперь нужны «обе отрицательны» — то есть пересечение.',
    '`return max(a, -b);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Из слов в знаки',
        text: '«Внутри A» — `a < 0`. «Снаружи B» — `b > 0`. Мы хотим одно число, отрицательное ровно тогда, когда выполнены обе вещи. Раз у условий разные знаки, одно из них надо перевернуть.',
      },
      {
        title: 'Переворот и пересечение',
        text: 'Число `−b` отрицательно ровно снаружи B. Теперь обе величины, `a` и `−b`, отрицательны в нужной зоне. «Обе отрицательны» — это пересечение: `max(a, −b)` (максимум отрицателен, только если отрицательны оба числа).',
        code: `float opSubtract(float a, float b) {\n  return max(a, -b);\n}`,
      },
      {
        title: 'Числа',
        text: 'Точка `(0.28, 0.16)`: до A расстояние `0.32 − 0.7 = −0.38` (внутри), до B `0.06 − 0.6 = −0.54` (внутри; центр B — `(0.3, 0.1)`, до него `0.06`). `max(−0.38, +0.54) = +0.54`: положительно, значит, **снаружи** — вырез сработал.',
      },
    ],
    mistakes: [
      '`min(a, -b)` — это объединение A с «внешностью B»: закрасится почти всё полотно.',
      '`max(-a, b)` — это «B без A», аргументы перепутаны: получится другой серп (вырез делается из второго аргумента).',
      'Забыть минус: `max(a, b)` — пересечение, а не вычитание.',
    ],
  },
});

export const smin = exercise({
  id: 'glsl-smin',
  title: 'Гладкий минимум smin',
  level: 'M',
  env: 'glsl',
  pixels: [1, 1],
  aspect: 1,
  starter: `
${HEAD}
uniform float uA;     // @range -1 1 0.1 0.01
uniform float uB;     // @range -1 1 0.2 0.01
uniform float uK;     // @range 0.05 1 0.4 0.01

// Гладкий минимум: как min(a, b), но в полосе |a − b| < k переход плавный.
// План — в уроке: h = доля «веса» фигуры a, зажатая в 0..1; потом mix и вычитание бугорка k·h·(1 − h).
float smin(float a, float b, float k) {
  return min(a, b);
}

void main() {
  fragColor = vec4(smin(uA, uB, uK), 0.0, 0.0, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uA; // @range -1 1 0.1 0.01
uniform float uB; // @range -1 1 0.2 0.01
uniform float uK; // @range 0.05 1 0.4 0.01
${SMIN_FN}

void main() {
  fragColor = vec4(smin(uA, uB, uK), 0.0, 0.0, 1.0);
}
`,
  tests: `
const run = (a, b, k) => render({ size: [1, 1], uniforms: { uA: a, uB: b, uK: k } }).then((img) => img.px(0, 0)[0]);

it('a = 0.1, b = 0.2, k = 0.4: h = 0.625, итог 0.1375 − 0.09375 = 0.04375', async () => {
  expect(await run(0.1, 0.2, 0.4)).toBeCloseTo(0.04375, 4);
});
it('при a = b итог на k/4 меньше обоих: (0.3, 0.3, 0.4) → 0.2', async () => {
  expect(await run(0.3, 0.3, 0.4)).toBeCloseTo(0.2, 4);
});
it('когда числа далеко (|a − b| ≥ k), ответ точно равен min', async () => {
  expect(await run(0.5, 0.1, 0.2)).toBeCloseTo(0.1, 5);
  expect(await run(-0.3, 0.4, 0.5)).toBeCloseTo(-0.3, 5);
});
it('симметрия: smin(a, b) = smin(b, a), включая отрицательные', async () => {
  expect(await run(-0.2, 0.05, 0.6)).toBeCloseTo(await run(0.05, -0.2, 0.6), 5);
});
it('никогда не больше min(a, b)', async () => {
  for (const [a, b, k] of [[0.1, 0.15, 0.3], [-0.4, -0.35, 0.2], [0, 0, 0.1]]) {
    expect(await run(a, b, k)).toBeLessThanOrEqual(Math.min(a, b) + 1e-6);
  }
});
`,
  hints: [
    'Сначала посчитай `h` — число от 0 до 1: 1, если `a` заметно меньше `b`, 0, если наоборот, и 0.5, если они равны. `h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)`.',
    'Потом смешай: при `h = 1` ответ должен быть `a`, при `h = 0` — `b`. Какой порядок аргументов у `mix(x, y, h)`? При `h = 0` он даёт `x`.',
    '`return mix(b, a, h) - k * h * (1.0 - h);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Идея: плавная «весовая» смесь вместо резкого выбора',
        text: '`min(a, b)` — резкий выбор: либо `a`, либо `b`, на стыке излом. Заменим выбор на смесь `mix(b, a, h)`, где вес `h` плавно меняется от 0 до 1 при переходе от «`b` явно меньше» к «`a` явно меньше».',
      },
      {
        title: 'Вес h',
        text: 'Разность `b − a` положительна, когда меньше `a`. Нормируем её на `k` и сдвигаем: `h = clamp(0.5 + 0.5 · (b − a) / k, 0, 1)`. При `b − a ≥ k` вес 1 (берём `a`), при `a − b ≥ k` вес 0 (берём `b`), при равенстве 0.5. Для `a = 0.1`, `b = 0.2`, `k = 0.4`: `h = 0.5 + 0.5 · 0.1 / 0.4 = 0.625`.',
        code: `float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);`,
      },
      {
        title: 'Бугорок k·h·(1 − h)',
        text: 'Смесь `mix(b, a, h)` даёт `0.2 · 0.375 + 0.1 · 0.625 = 0.1375` — это уже больше `min = 0.1`, а мы хотим «залить» впадину между фигурами. Вычитаем бугорок `k · h · (1 − h)`: он равен нулю при `h = 0` и `h = 1` (там формула совпадает с `min`) и максимален (`k/4`) при `h = 0.5`. Здесь `0.4 · 0.625 · 0.375 = 0.09375`, итог `0.1375 − 0.09375 = 0.04375`.',
        code: `return mix(b, a, h) - k * h * (1.0 - h);`,
      },
    ],
    mistakes: [
      '`mix(a, b, h)` вместо `mix(b, a, h)`: вес `h` относится к `a`, и в зоне «далеко» вернётся большее число — получится `max`, а не `min`.',
      'Забыть вычесть бугорок: границы не сольются, перемычка будет «ниже» min, и слияния не видно.',
      'Не ограничить `h` через `clamp`: вне полосы `k` формула уйдёт в абсурдные значения.',
    ],
  },
});

export const sminBug = exercise({
  id: 'glsl-smin-bug',
  title: '🐞 Метаболы «слипаются» не туда: найди ошибку в smin',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
${SDF_LIB}

// Хотели гладкое объединение трёх кругов, но вместо слияния получилась странная картинка.
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}

float scene(vec2 p) {
  float d1 = sdCircle(p, vec2(-0.5, 0.0), 0.3);
  float d2 = sdCircle(p, vec2(0.0, 0.2), 0.3);
  float d3 = sdCircle(p, vec2(0.5, -0.1), 0.3);
  return smin(d1, smin(d2, d3, 0.3), 0.3);
}
${SCENE_MAIN}
`,
  solution: `
${HEAD}
${SDF_LIB}

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float scene(vec2 p) {
  float d1 = sdCircle(p, vec2(-0.5, 0.0), 0.3);
  float d2 = sdCircle(p, vec2(0.0, 0.2), 0.3);
  float d3 = sdCircle(p, vec2(0.5, -0.1), 0.3);
  return smin(d1, smin(d2, d3, 0.3), 0.3);
}
${SCENE_MAIN}
`,
  tests: `
${SCENE_TESTS_PRELUDE}
const smin = (a, b, k) => {
  const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k));
  return b * (1 - h) + a * h - k * h * (1 - h);
};
const model = (p) => {
  const d1 = circ(p, [-0.5, 0], 0.3), d2 = circ(p, [0, 0.2], 0.3), d3 = circ(p, [0.5, -0.1], 0.3);
  return smin(d1, smin(d2, d3, 0.3), 0.3);
};

it('в каждом пикселе расстояние совпадает с эталонным smin', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = compare(img, model);
  expect(worst, 'хуже всего совпало в пикселе ' + where).toBeLessThan(1e-3);
});
it('в центре каждого круга расстояние не больше «жёсткого» min (гладкое объединение только «раздувает»)', async () => {
  const img = await render({ size: [N, N] });
  const hard = (p) => Math.min(circ(p, [-0.5, 0], 0.3), circ(p, [0, 0.2], 0.3), circ(p, [0.5, -0.1], 0.3));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    expect(img.px(x, y)[0], 'пиксель ' + x + ', ' + y).toBeLessThanOrEqual(hard(P(x, y)) + 1e-4);
  }
});
it('далеко от фигур (угол холста) — просто расстояние до ближайшего круга, без искажений', async () => {
  const img = await render({ size: [N, N] });
  expect(img.px(0, 31)[0]).toBeCloseTo(model(P(0, 31)), 3);
  expect(img.px(0, 31)[0]).toBeGreaterThan(0.3);
});
`,
  hints: [
    'Проверь крайние случаи на бумаге: пусть `a = 0.1`, `b = 5.0` (b далеко). Что должен вернуть `smin`? А что вернёт эта формула?',
    'Вес `h` стоит так, что `h = 1` означает «берём a» (когда `b − a` большое положительное). Какой аргумент `mix` соответствует `h = 1`?',
    'В `mix(x, y, h)` при `h = 1` получается `y`. Нужно, чтобы при `h = 1` получалось `a`: `mix(b, a, h)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Проверяем крайние случаи',
        text: 'У `smin` два очевидных предела: когда одно число сильно меньше другого, ответ — просто меньшее число (как у `min`). Возьмём `a = 0.1`, `b = 5.0`, `k = 0.3`: `h = clamp(0.5 + 0.5 · 4.9 / 0.3, 0, 1) = 1`.',
      },
      {
        title: 'Что даёт заготовка',
        text: 'При `h = 1` заготовка считает `mix(a, b, 1) = b = 5.0` — большее число. Получился `max`, а не `min`: рядом с одним кругом поле расстояния «подменяется» чужим.',
      },
      {
        title: 'Исправление',
        text: 'Вес `h` по определению относится к `a` (он равен 1, когда `a` меньше). Значит, при `h = 1` в `mix` должно быть `a`: `mix(b, a, h)`.',
        code: `return mix(b, a, h) - k * h * (1.0 - h);`,
      },
    ],
    mistakes: [
      'Решить, что «смесь симметрична, порядок не важен»: `mix(a, b, h)` и `mix(b, a, h)` при `h`, не равном 0.5, дают разное.',
      'Подгонять `k` или радиусы кругов вместо проверки формулы на краях: баг в самой формуле, а не в параметрах.',
      'Убрать бугорок `k · h · (1 − h)`: картинка перестанет быть «странной», но слияния не будет — это не исправление.',
    ],
  },
});

export const outlineGlow = exercise({
  id: 'glsl-sdf-outline-glow',
  title: 'Обводка и свечение из одного расстояния',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `
${HEAD}
${SDF_LIB}

// Расстояние со знаком до кольца-обводки: кольцо идёт вдоль границы d = 0 и по обе стороны от неё
// имеет толщину t (всего 2t). Внутри кольца результат должен быть отрицательным.
float outline(float d, float t) {
  return d;
}

// Яркость свечения от 0 до 1: внутри фигуры (d ≤ 0) — 1, снаружи — быстро спадает как e^(−k · d).
float halo(float d, float k) {
  return 1.0;
}

void main() {
  ${P_LINE}
  float d = sdCircle(p, vec2(0.0), 0.4);
  // r — расстояние до кольца обводки (толщина 0.05), g — свечение (резкость 6), b — не используется
  fragColor = vec4(outline(d, 0.05), halo(d, 6.0), 0.0, 1.0);
}
`,
  solution: `
${HEAD}
${SDF_LIB}

float outline(float d, float t) {
  return abs(d) - t;
}

float halo(float d, float k) {
  return exp(-k * max(d, 0.0));
}

void main() {
  ${P_LINE}
  float d = sdCircle(p, vec2(0.0), 0.4);
  fragColor = vec4(outline(d, 0.05), halo(d, 6.0), 0.0, 1.0);
}
`,
  tests: `
const N = 32;
const P = (x, y) => [(2 * x + 1) / N - 1, (2 * y + 1) / N - 1];
const circ = (p) => Math.hypot(p[0], p[1]) - 0.4;

it('outline: |d| − 0.05 в каждом пикселе (кольцо по обе стороны границы)', async () => {
  const img = await render({ size: [N, N] });
  let worst = 0, where = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const err = Math.abs(img.px(x, y)[0] - (Math.abs(circ(P(x, y))) - 0.05));
    if (err > worst) { worst = err; where = x + ', ' + y; }
  }
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-3);
});
it('outline: внутри кольца отрицательно, а в самом центре круга — положительно (центр далеко от границы)', async () => {
  const img = await render({ size: [N, N] });
  expect(img.px(16, 22)[0], 'пиксель на границе (p.y ≈ 0.41)').toBeLessThan(0);
  expect(img.px(16, 16)[0], 'центр, d = −0.4: расстояние до кольца 0.35').toBeGreaterThan(0.3);
});
it('halo: внутри фигуры ровно 1, на расстоянии d снаружи — e^(−6d)', async () => {
  const img = await render({ size: [N, N] });
  expect(img.px(16, 16)[1], 'центр').toBe(1);
  let worst = 0, where = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = circ(P(x, y));
    const err = Math.abs(img.px(x, y)[1] - Math.exp(-6 * Math.max(d, 0)));
    if (err > worst) { worst = err; where = x + ', ' + y; }
  }
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(2e-3);
});
it('halo не превышает 1 и убывает от границы наружу', async () => {
  const img = await render({ size: [N, N] });
  const g = (x, y) => img.px(x, y)[1];
  expect(g(0, 16)).toBeLessThan(g(5, 16));
  expect(g(5, 16)).toBeLessThanOrEqual(1);
});
`,
  hints: [
    'Кольцо вокруг границы: нас интересует, как далеко точка от самой границы, а не с какой она стороны. Какая операция убирает знак у `d`?',
    'Расстояние до границы — `abs(d)`; точки, у которых оно меньше `t`, образуют кольцо. Расстояние со знаком до кольца: `abs(d) − t`.',
    'Свечение: внутри (d ≤ 0) нужна 1, а `exp(−k · d)` при отрицательном `d` вырастет выше 1. Обрежь расстояние снизу нулём: `max(d, 0.0)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Обводка = «близко к границе»',
        text: 'Граница фигуры — там, где `d = 0`. Обводка — все точки, которые не дальше `t` от границы **с любой стороны**. Знак нам не нужен, поэтому берём `abs(d)`. Точка принадлежит кольцу, если `abs(d) < t`, то есть `abs(d) − t < 0`.',
        code: `float outline(float d, float t) {\n  return abs(d) - t;\n}`,
      },
      {
        title: 'Числа для обводки',
        text: 'Круг радиуса 0.4, `t = 0.05`. Точка на границе (`d = 0`): `0 − 0.05 = −0.05` — внутри кольца. Центр круга (`d = −0.4`): `0.4 − 0.05 = +0.35` — далеко от кольца, снаружи.',
      },
      {
        title: 'Свечение',
        text: 'Снаружи яркость падает по экспоненте `exp(−k · d)`: у границы 1, на расстоянии `d = 0.115` при `k = 6` уже `e^(−0.69) = 0.5`. Внутри (`d < 0`) формула дала бы больше 1, поэтому подставляем `max(d, 0.0)`.',
        code: `float halo(float d, float k) {\n  return exp(-k * max(d, 0.0));\n}`,
      },
    ],
    mistakes: [
      '`d − t` вместо `abs(d) − t`: вы получите просто чуть уменьшенную фигуру (расстояние до границы со сдвигом), а не кольцо.',
      '`exp(-k * d)` без `max`: внутри фигуры значение растёт выше 1, фигура «вспыхивает» (при `d = −0.4`, `k = 6` получается `e^2.4 = 11`).',
      '`exp(k * d)` (без минуса): свечение растёт при удалении от фигуры.',
    ],
  },
});

export const edgeAA = exercise({
  id: 'glsl-sdf-fwidth-aa',
  title: 'Сглаживание края через fwidth',
  level: 'M',
  env: 'glsl',
  pixels: [48, 48],
  aspect: 1,
  starter: `
${HEAD}
uniform float uZoom;  // @range 0.1 8 1 0.05

// Покрытие пикселя фигурой по расстоянию d: 1 внутри (d < 0), 0 снаружи, на границе — плавный переход
// шириной в пиксель-два. Сейчас — ступеньки. Ширину перехода бери из fwidth(d), не из константы.
float coverage(float d) {
  return 1.0 - step(0.0, d);
}

void main() {
  ${P_LINE}
  // Поле намеренно «растянуто» в uZoom раз: d не равно расстоянию в единицах p.
  float d = (length(p) - 0.4) * uZoom;
  fragColor = vec4(vec3(coverage(d)), 1.0);
}
`,
  solution: `
${HEAD}
uniform float uZoom; // @range 0.1 8 1 0.05

float coverage(float d) {
  float w = fwidth(d);
  return 1.0 - smoothstep(-w, w, d);
}

void main() {
  ${P_LINE}
  float d = (length(p) - 0.4) * uZoom;
  fragColor = vec4(vec3(coverage(d)), 1.0);
}
`,
  tests: `
const rowStats = async (zoom, n = 256) => {
  const img = await render({ size: [n, n], uniforms: { uZoom: zoom } });
  const y = n / 2;
  let soft = 0, inside = 0, outside = 0;
  for (let x = 0; x < n; x++) {
    const v = img.px(x, y)[0];
    if (v > 0.02 && v < 0.98) soft++;
    else if (v >= 0.98) inside++;
    else outside++;
  }
  return { soft, inside, outside };
};

it('площадь залитого совпадает с площадью круга (переход симметричен вокруг границы, без сдвига)', async () => {
  const n = 256;
  const img = await render({ size: [n, n], uniforms: { uZoom: 1 } });
  let sum = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) sum += img.px(x, y)[0];
  const want = (Math.PI * 0.4 * 0.4) / 4;   // доля квадрата [−1, 1]²
  expect(sum / (n * n), 'доля залитой площади').toBeCloseTo(want, 3);
});
it('в центре круга 1, далеко снаружи 0 (при любом масштабе поля)', async () => {
  for (const zoom of [0.3, 1, 5]) {
    const img = await render({ size: [64, 64], uniforms: { uZoom: zoom } });
    expect(img.px(32, 32)[0], 'центр, zoom ' + zoom).toBeCloseTo(1, 3);
    expect(img.px(0, 0)[0], 'угол, zoom ' + zoom).toBeCloseTo(0, 3);
  }
});
it('край размыт: на строке есть полутона (не ступеньки) при обычном масштабе', async () => {
  const s = await rowStats(1);
  expect(s.soft, 'число полутонов в строке').toBeGreaterThanOrEqual(2);
});
it('переход не шире нескольких пикселей, когда поле сильно «растянуто» вширь (zoom 0.1): не фиксированная ширина', async () => {
  const s = await rowStats(0.1);
  expect(s.soft, 'полутонов в строке при zoom 0.1').toBeLessThanOrEqual(8);
});
it('и не превращается в ступеньки, когда поле сильно «сжато» (zoom 8): остаётся хоть пара полутонов', async () => {
  const s = await rowStats(8);
  expect(s.soft, 'полутонов в строке при zoom 8').toBeGreaterThanOrEqual(2);
  expect(s.soft).toBeLessThanOrEqual(8);
});
`,
  hints: [
    '`fwidth(d)` — на сколько `d` меняется между соседними пикселями. Это и есть «один пиксель в единицах d».',
    'Переход шириной ±один пиксель: `smoothstep(-w, w, d)`, где `w = fwidth(d)`. Покрытие — `1.0 − smoothstep(…)`.',
    '`float w = fwidth(d); return 1.0 - smoothstep(-w, w, d);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему не step',
        text: '`step(0.0, d)` решает за пиксель «внутри или снаружи» по его центру: край получается лесенкой. Нужен плавный переход, но шириной ровно в пиксель-два: шире — размыто, уже — снова ступеньки.',
      },
      {
        title: 'Откуда взять размер пикселя',
        text: 'Фиксированная константа (например, `0.01`) верна лишь при одном масштабе. Масштаб «пиксель в единицах d» можно измерить: `fwidth(d) = |dFdx(d)| + |dFdy(d)|` — насколько `d` отличается у соседних пикселей 2×2-блока. У нас круг с `|∇d| = uZoom`, и соседние пиксели отличаются на `uZoom · (2 / высота)`.',
      },
      {
        title: 'Формула',
        text: 'Берём `w = fwidth(d)` и строим переход `smoothstep(-w, w, d)`: он проходит от −1 пикселя до +1 пикселя от границы. Покрытие — `1.0 − smoothstep(−w, w, d)`. При `uZoom = 5` и `uZoom = 0.1` ширина перехода в пикселях одна и та же.',
        code: `float w = fwidth(d);\nreturn 1.0 - smoothstep(-w, w, d);`,
      },
    ],
    mistakes: [
      'Константа вместо `fwidth`: при сильном масштабе край то размыт на десяток пикселей, то снова лесенка.',
      '`smoothstep(0.0, w, d)` вместо `(-w, w, d)`: переход целиком лежит снаружи, фигура «раздувается» на полпикселя.',
      'Вызывать `fwidth` внутри `if` с условием, разным у соседних пикселей: производные там не определены.',
    ],
  },
});

export const metaballs = exercise({
  id: 'glsl-metaballs',
  title: '🔧 Метаболы: слияние четырёх шаров, обводка, свечение',
  level: 'S',
  env: 'glsl',
  pixels: [48, 48],
  aspect: 1,
  starter: `
${HEAD}
${SDF_LIB}
${SMIN_FN}

const float RADIUS = 0.22;   // радиус каждого шара
const float K = 0.35;        // ширина «перемычки» smin

// Центр шара с номером i в момент t (готов, не трогай): все четыре ходят по разным эллипсам.
vec2 ballPos(int i, float t) {
  float fi = float(i);
  return 0.55 * vec2(cos(t * (0.6 + 0.3 * fi) + 1.7 * fi), sin(t * (0.8 + 0.25 * fi) + 2.3 * fi));
}

// Расстояние со знаком до слитого облака из четырёх шаров (i = 0, 1, 2, 3):
// начни с первого шара и по порядку подмешивай остальные через smin(d, следующий, K).
float scene(vec2 p, float t) {
  return 1.0;
}

void main() {
  ${P_LINE}
  float d = scene(p, uTime);
  // Дальше готово: заливка с гладким краем, обводка и свечение (все приёмы урока).
  float w = fwidth(d);
  float fill = 1.0 - smoothstep(-w, w, d);
  float ring = 1.0 - smoothstep(-w, w, abs(d) - 0.03);
  vec3 color = vec3(0.07, 0.08, 0.12) + vec3(0.4, 0.2, 1.0) * 0.5 * exp(-5.0 * max(d, 0.0));
  color = mix(color, vec3(0.9, 0.95, 1.0), fill);
  color = mix(color, vec3(1.0, 0.5, 0.2), ring);
  // r дублируем расстоянием для тестов (на экране оно чуть подкрасит картинку: это нормально)
  fragColor = vec4(color.r, color.g, color.b, 1.0);
}
`,
  solution: `
${HEAD}
${SDF_LIB}
${SMIN_FN}

const float RADIUS = 0.22;
const float K = 0.35;

vec2 ballPos(int i, float t) {
  float fi = float(i);
  return 0.55 * vec2(cos(t * (0.6 + 0.3 * fi) + 1.7 * fi), sin(t * (0.8 + 0.25 * fi) + 2.3 * fi));
}

float scene(vec2 p, float t) {
  float d = sdCircle(p, ballPos(0, t), RADIUS);
  for (int i = 1; i < 4; i++) {
    d = smin(d, sdCircle(p, ballPos(i, t), RADIUS), K);
  }
  return d;
}

void main() {
  ${P_LINE}
  float d = scene(p, uTime);
  float w = fwidth(d);
  float fill = 1.0 - smoothstep(-w, w, d);
  float ring = 1.0 - smoothstep(-w, w, abs(d) - 0.03);
  vec3 color = vec3(0.07, 0.08, 0.12) + vec3(0.4, 0.2, 1.0) * 0.5 * exp(-5.0 * max(d, 0.0));
  color = mix(color, vec3(0.9, 0.95, 1.0), fill);
  color = mix(color, vec3(1.0, 0.5, 0.2), ring);
  fragColor = vec4(color.r, color.g, color.b, 1.0);
}
`,
  tests: `
// Модель сцены в JS: те же формулы, порядок свёртки 0, 1, 2, 3.
const ballPos = (i, t) => [0.55 * Math.cos(t * (0.6 + 0.3 * i) + 1.7 * i), 0.55 * Math.sin(t * (0.8 + 0.25 * i) + 2.3 * i)];
const circ = (p, c, r) => Math.hypot(p[0] - c[0], p[1] - c[1]) - r;
const smin = (a, b, k) => {
  const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k));
  return b * (1 - h) + a * h - k * h * (1 - h);
};
const scene = (p, t) => {
  let d = circ(p, ballPos(0, t), 0.22);
  for (let i = 1; i < 4; i++) d = smin(d, circ(p, ballPos(i, t), 0.22), 0.35);
  return d;
};
const N = 48;
const P = (x, y) => [(2 * x + 1) / N - 1, (2 * y + 1) / N - 1];

// Чтобы проверить d, а не картинку, рисуем сцену с другим main: берём исходник ученика и подменяем main.
const asDistance = (src) => src.replace(/void main\\(\\) \\{[\\s\\S]*$/, 'void main() {\\n  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;\\n  fragColor = vec4(scene(p, uTime), 0.0, 0.0, 1.0);\\n}\\n');

const dist = async (t) => {
  const img = await renderSource(asDistance(SHADER), { size: [N, N], uniforms: { uTime: t } });
  let worst = 0, where = '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const err = Math.abs(img.px(x, y)[0] - scene(P(x, y), t));
    if (err > worst) { worst = err; where = x + ', ' + y; }
  }
  return { worst, where };
};

it('в момент t = 0 расстояние совпадает с моделью (порядок свёртки 0, 1, 2, 3)', async () => {
  const { worst, where } = await dist(0);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(2e-3);
});
it('в момент t = 2.5 тоже совпадает (шары сдвинулись и по-другому слиплись)', async () => {
  const { worst, where } = await dist(2.5);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(2e-3);
});
it('облако не больше, чем «жёсткое» объединение, и не меньше, чем оно минус K/4', async () => {
  const img = await renderSource(asDistance(SHADER), { size: [N, N], uniforms: { uTime: 1 } });
  for (let y = 0; y < N; y += 3) for (let x = 0; x < N; x += 3) {
    const p = P(x, y);
    let hard = Infinity;
    for (let i = 0; i < 4; i++) hard = Math.min(hard, circ(p, ballPos(i, 1), 0.22));
    const v = img.px(x, y)[0];
    expect(v, 'пиксель ' + x + ', ' + y).toBeLessThanOrEqual(hard + 2e-3);
    expect(v, 'пиксель ' + x + ', ' + y).toBeGreaterThanOrEqual(hard - 3 * 0.35 / 4 - 2e-3);
  }
});
it('картинка: в центре шара залито, далеко от всего — фон', async () => {
  const img = await render({ size: [N, N], uniforms: { uTime: 0 } });
  const c = ballPos(0, 0);
  const x = Math.floor(((c[0] + 1) * N) / 2), y = Math.floor(((c[1] + 1) * N) / 2);
  expect(img.px(x, y)[0], 'центр шара 0: светлая заливка (R ≈ 0.9)').toBeGreaterThan(0.8);
});
`,
  hints: [
    'Начальное значение — расстояние до нулевого шара: `sdCircle(p, ballPos(0, t), RADIUS)`. Потом в цикле `for (int i = 1; i < 4; i++)` добавляем остальные.',
    'Каждый шаг — `d = smin(d, sdCircle(p, ballPos(i, t), RADIUS), K);`. Порядок важен: `smin` не ассоциативен, тест ждёт именно 0, 1, 2, 3.',
    'Не забудь вернуть `d` в конце функции.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Идея',
        text: 'Метаболы — это гладкое объединение нескольких кругов. Объединение двух фигур — `smin` от их расстояний; объединить четыре можно свёрткой: `smin(smin(smin(d0, d1), d2), d3)`.',
      },
      {
        title: 'Начало и цикл',
        text: 'Первый шар задаёт стартовое значение, остальные подмешиваются по очереди. Центр шара `i` в момент `t` даёт готовая функция `ballPos(i, t)`.',
        code: `float d = sdCircle(p, ballPos(0, t), RADIUS);\nfor (int i = 1; i < 4; i++) {\n  d = smin(d, sdCircle(p, ballPos(i, t), RADIUS), K);\n}\nreturn d;`,
      },
      {
        title: 'Почему порядок важен',
        text: '`smin` не ассоциативен: `smin(smin(a, b), c)` и `smin(a, smin(b, c))` дают слегка разные числа (бугорок добавляется на каждом шаге). Картинка выглядит почти так же, но тест сравнивает числа, поэтому порядок записан в контракте.',
      },
      {
        title: 'Что дальше в main',
        text: 'Остальной код — приёмы урока: `fwidth` для гладкого края заливки, обводка `abs(d) − 0.03`, свечение `exp(−5 · max(d, 0))`. Одно расстояние `d` кормит все три слоя.',
      },
    ],
    mistakes: [
      '`min` вместо `smin`: шары не сливаются, на стыках острые «уголки».',
      'Начинать с `d = 0.0` или с большого числа и подмешивать все четыре шара: ноль — это «есть фигура на границе», `smin` с ним даст лишнее слияние с несуществующей фигурой.',
      'Забыть `K` в вызове: у `smin` три аргумента, без `k` шейдер не соберётся.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const opsQuiz = quiz({
  id: 'glsl-sdf-ops-quiz',
  level: 'M',
  question: 'Какая запись даёт область «внутри A и внутри B» (пересечение двух фигур с расстояниями `a` и `b`)?',
  options: [
    { text: '`max(a, b)`', correct: true, explain: 'Максимум отрицателен только когда отрицательны оба числа, то есть точка внутри обеих фигур.' },
    { text: '`min(a, b)`', explain: 'Минимум отрицателен, если отрицательно хотя бы одно число: это объединение.' },
    { text: '`a + b`', explain: 'Сумма может быть отрицательной, когда одно число сильно отрицательное, а второе небольшое положительное: точка снаружи B, но сумма отрицательна. Знак не соответствует «внутри обеих».' },
    { text: '`max(a, -b)`', explain: 'Это вычитание «A без B»: внутри A и снаружи B.' },
  ],
});

export const exactQuiz = quiz({
  id: 'glsl-sdf-exact-quiz',
  level: 'M',
  question: 'Две полуплоскости: `a = x`, `b = y` (фигура — `x ≤ 0` и `y ≤ 0`, то есть третья четверть). Точка `(1, 1)` лежит снаружи. Чему равно `max(a, b)` и каково настоящее расстояние до четверти?',
  options: [
    { text: '`max = 1`, настоящее расстояние `√2 ≈ 1.414`: `max` занижает', correct: true, explain: 'До четверти ближайшая точка — угол `(0, 0)`, расстояние `√2`. А `max(1, 1) = 1`: граница на нуле верна, но значение вне фигуры у угла — лишь оценка снизу.' },
    { text: '`max = 1.414`: `max` даёт точное расстояние', explain: 'Точное было бы так только рядом с прямой частью границы. В углу `max(a, b)` не считает расстояние до угловой точки.' },
    { text: '`max = 2`: сумма расстояний до границ', explain: '`max` — не сумма: он выбирает большее из двух чисел.' },
    { text: '`max = 0`: точка на границе', explain: '`(1, 1)` далеко от границы. `a = 1` и `b = 1`, оба положительны, так что результат положителен.' },
  ],
});

export const aaQuiz = quiz({
  id: 'glsl-sdf-aa-quiz',
  level: 'M',
  question: 'Круг нарисован с краем `1.0 - smoothstep(-0.01, 0.01, d)`. Что произойдёт, если картинку сильно увеличить (камера приблизилась) так, что один пиксель теперь соответствует `0.0005` единиц расстояния?',
  options: [
    { text: 'Край станет размытым: переход шириной 0.02 растянется на десятки пикселей', correct: true, explain: '0.02 / 0.0005 = 40 пикселей мягкой полосы. Фиксированная ширина привязана к единицам сцены, а не к пикселям, поэтому её надо брать из `fwidth(d)`.' },
    { text: 'Ничего: ширина всегда два пикселя', explain: 'Ширина 0.01 — константа в единицах расстояния. Число пикселей в ней зависит от масштаба.' },
    { text: 'Край станет резче: пиксели станут мельче', explain: 'Наоборот: пиксель мельче, а переход в единицах сцены прежний, значит, на него приходится больше пикселей и край размывается.' },
    { text: 'Появятся ступеньки', explain: 'Ступеньки были бы при слишком узком переходе (уменьшение картинки). Здесь переход слишком широк.' },
  ],
});
