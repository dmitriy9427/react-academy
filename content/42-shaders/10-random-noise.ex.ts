import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока. `precision highp int` — целые 32-битные: во фрагментном шейдере по умолчанию
// int и uint — mediump (спецификация GLSL ES: «precision mediump int» объявлено заранее), а хешу нужны все 32 бита.
const HEAD = `#version 300 es
precision highp float;
precision highp int;      // int и uint — 32 бита (по умолчанию во фрагментном шейдере они mediump)

uniform vec2 uResolution; // размер холста в пикселях
out vec4 fragColor;`;

// Хеш PCG — тот же, что в уроке 11 (числа совпадают бит в бит на любой видеокарте).
const PCG_FN = `
// PCG-хеш: перемешивает биты 32-битного числа. Сложение и умножение uint идут по модулю 2³².
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}`;

const HASH_BODY = `
// Случайное число 0..1 для клетки решётки, в которой лежит p (все точки клетки дают одно число).
float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));   // сначала в int (номер может быть отрицательным), потом в uint
  return float(pcg(q.x + pcg(q.y))) / 4294967295.0;   // 4294967295 = 2³² − 1
}`;

const HASH_FN = `${PCG_FN}
${HASH_BODY}`;

const FADES_FN = `
float fadeSmooth(float t) { return t * t * (3.0 - 2.0 * t); }                     // 3t² − 2t³
float fadeQuintic(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }  // 6t⁵ − 15t⁴ + 10t³

// Кривая по номеру: 0 — без смешивания (ступеньки), 1 — линейная, 2 — 3t² − 2t³, 3 — 6t⁵ − 15t⁴ + 10t³.
float fadeBy(int mode, float t) {
  if (mode == 0) return 0.0;
  if (mode == 1) return t;
  if (mode == 2) return fadeSmooth(t);
  return fadeQuintic(t);
}`;

// Общий main 1D-шума: снизу — полоса яркости, сверху — график; noise(x) и show(n) объявлены выше.
const MAIN_1D = `
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float n = show(noise(uv.x * uScale));
  if (uv.y < 0.5) {                                   // нижняя половина — полоса яркости
    fragColor = vec4(vec3(n), 1.0);
    return;
  }
  float y = (uv.y - 0.5) * 2.0;                       // верхняя — график: y от 0 до 1
  float px = 2.0 / uResolution.y;                     // высота пикселя в единицах y
  float k = dFdx(n) / px;                             // наклон графика в пикселях
  float d = abs(y - n) / px / sqrt(1.0 + k * k);      // расстояние до кривой в пикселях
  float line = 1.0 - smoothstep(1.0, 2.0, d);
  vec3 bg = mod(floor(uv.x * uScale), 2.0) < 1.0 ? vec3(0.09) : vec3(0.14);   // клетки решётки
  fragColor = vec4(mix(bg, vec3(1.0, 0.75, 0.3), line), 1.0);
}`;

// ───────────── песочницы ─────────────

export const whiteDemo = playground({
  id: 'glsl-rnd-white-demo',
  title: 'Хеш по клеткам: одно число на клетку, одинаковое в каждом кадре',
  env: 'glsl',
  aspect: 2,
  code: `${HEAD}
uniform float uCell;    // @range 1 64 8 1
uniform bool uAnimate;  // @toggle false
uniform int uFrame;     // номер кадра (встроенный)
${HASH_FN}

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uCell);   // номер клетки: uCell пикселей в клетке
  float h = hash21(cell);
  if (uAnimate) {
    // «Новое случайное число в каждом кадре» = хеш от другого входа: подмешиваем номер кадра третьим числом.
    uvec2 q = uvec2(ivec2(cell));
    h = float(pcg(pcg(q.x + pcg(q.y)) + uint(uFrame))) / 4294967295.0;
  }
  fragColor = vec4(vec3(h), 1.0);
}
`,
});

export const hashCompareDemo = playground({
  id: 'glsl-rnd-hash-compare-demo',
  title: 'fract(sin(…)) против PCG: сдвинь координаты на тысячи',
  env: 'glsl',
  aspect: 2,
  pixels: [96, 48],
  code: `${HEAD}
uniform float uOffset;  // @range 0 100000 0 100
uniform float uStep;    // @range 0.001 1 0.01 0.001
uniform bool uPcg;      // @toggle false
${PCG_FN}

// Классический хеш из Shadertoy: зависит от последних цифр sin, а точность sin в GLSL не определена.
float hashSin(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 pix = floor(gl_FragCoord.xy);            // номер пикселя: 0, 1, 2, …
  float h;
  if (uPcg) {
    // целочисленный хеш номера пикселя, сдвинутого на uOffset: результат не зависит от величины чисел
    uvec2 q = uvec2(ivec2(pix)) + uint(uOffset);
    h = float(pcg(q.x + pcg(q.y))) / 4294967295.0;
  } else {
    vec2 p = pix * uStep + uOffset;             // соседние пиксели отличаются на uStep
    h = hashSin(p);
  }
  fragColor = vec4(vec3(h), 1.0);
}
`,
});

export const noise1Demo = playground({
  id: 'glsl-rnd-noise1-demo',
  title: '1D value noise: ступеньки → линейно → 3t² − 2t³ → 6t⁵ − 15t⁴ + 10t³',
  env: 'glsl',
  aspect: 2,
  code: `${HEAD}
uniform float uScale;  // @range 2 16 6 1
uniform int uMode;     // @range 0 3 2
${HASH_FN}
${FADES_FN}

float noise(float x) {
  float i = floor(x);                       // левый узел
  float f = fract(x);                       // положение между узлами, 0..1
  float a = hash21(vec2(i, 0.0));           // число в левом узле
  float b = hash21(vec2(i + 1.0, 0.0));     // число в правом узле
  return mix(a, b, fadeBy(uMode, f));
}

float show(float n) { return n; }
${MAIN_1D}
`,
});

export const noise2Demo = playground({
  id: 'glsl-rnd-noise2-demo',
  title: '2D value noise: четыре угла клетки и кривая сглаживания',
  env: 'glsl',
  aspect: 2,
  code: `${HEAD}
uniform float uScale;  // @range 2 16 5 1
uniform int uMode;     // @range 0 3 2
uniform bool uGrid;    // @toggle true
${HASH_FN}
${FADES_FN}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = vec2(fadeBy(uMode, f.x), fadeBy(uMode, f.y));
  float a = hash21(i);                      // левый нижний угол
  float b = hash21(i + vec2(1.0, 0.0));     // правый нижний
  float c = hash21(i + vec2(0.0, 1.0));     // левый верхний
  float d = hash21(i + vec2(1.0, 1.0));     // правый верхний
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;   // uScale клеток по высоте
  vec3 color = vec3(vnoise(p));
  if (uGrid) {
    vec2 g = abs(fract(p + 0.5) - 0.5) / fwidth(p);    // расстояние до линии решётки в пикселях
    color = mix(color, vec3(1.0, 0.55, 0.15), 1.0 - smoothstep(0.5, 1.5, min(g.x, g.y)));
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const bumpDemo = playground({
  id: 'glsl-rnd-bump-demo',
  title: 'Шум как рельеф под косым светом: где видны швы решётки',
  env: 'glsl',
  aspect: 2,
  code: `${HEAD}
uniform float uScale;   // @range 2 10 4 1
uniform int uMode;      // @range 1 3 2
uniform float uHeight;  // @range 0.05 1 0.4 0.05
${HASH_FN}
${FADES_FN}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = vec2(fadeBy(uMode, f.x), fadeBy(uMode, f.y));
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float height(vec2 p) { return vnoise(p) * uHeight; }

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  // Наклон рельефа — разность высот чуть левее и чуть правее (центральная разность).
  float e = 0.002;
  float dx = (height(p + vec2(e, 0.0)) - height(p - vec2(e, 0.0))) / (2.0 * e);
  float dy = (height(p + vec2(0.0, e)) - height(p - vec2(0.0, e))) / (2.0 * e);
  vec3 normal = normalize(vec3(-dx, -dy, 1.0));        // нормаль поверхности z = height(x, y)
  vec3 light = normalize(vec3(-0.7, 0.5, 0.5));        // свет слева сверху, низко над поверхностью
  float diffuse = max(dot(normal, light), 0.0);        // Ламберт (урок 13)
  fragColor = vec4(vec3(diffuse), 1.0);
}
`,
});

const GRAD_FN = `
// Случайное направление в узле: угол 2π·hash, вектор длины 1.
vec2 grad(vec2 cell) {
  float a = 6.2831853 * hash21(cell);
  return vec2(cos(a), sin(a));
}

// Gradient (Perlin) noise: в каждом углу — скалярное произведение направления угла и вектора «угол → точка».
float gnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = vec2(fadeQuintic(f.x), fadeQuintic(f.y));
  float a = dot(grad(i), f);                                 // угол (0, 0): вектор до точки — f
  float b = dot(grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(grad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(grad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);           // примерно −0.7..0.7, в узлах — 0
}`;

const VNOISE_Q = `
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = vec2(fadeQuintic(f.x), fadeQuintic(f.y));
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`;

export const gradientDemo = playground({
  id: 'glsl-rnd-gradient-demo',
  title: 'Слева value noise, справа gradient noise (Перлин) — одна и та же решётка',
  env: 'glsl',
  aspect: 2,
  code: `${HEAD}
uniform float uScale;  // @range 2 16 5 1
uniform bool uGrid;    // @toggle false
${HASH_FN}
${FADES_FN}
${VNOISE_Q}
${GRAD_FN}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  float v = uv.x < 0.5 ? vnoise(p) : 0.5 + gnoise(p);   // gradient noise около 0 — сдвигаем к серому
  vec3 color = vec3(v);
  if (uGrid) {
    vec2 g = abs(fract(p + 0.5) - 0.5) / fwidth(p);
    color = mix(color, vec3(1.0, 0.55, 0.15), 1.0 - smoothstep(0.5, 1.5, min(g.x, g.y)));
  }
  if (abs(uv.x - 0.5) * uResolution.x < 1.0) color = vec3(1.0, 0.3, 0.3);   // граница половин
  fragColor = vec4(color, 1.0);
}
`,
});

export const simplexDemo = playground({
  id: 'glsl-rnd-simplex-demo',
  title: 'Simplex noise: треугольная сетка, три вершины вместо четырёх углов',
  env: 'glsl',
  aspect: 2,
  code: `${HEAD}
uniform float uScale;     // @range 2 16 5 1
uniform bool uSimplex;    // @toggle true
uniform bool uTriangles;  // @toggle true
${HASH_FN}
${FADES_FN}
${GRAD_FN}

const float F2 = 0.36602540;   // (√3 − 1) / 2 — перекос: квадрат решётки → ромб из двух равносторонних треугольников
const float G2 = 0.21132487;   // (3 − √3) / 6 — обратный перекос

float snoise(vec2 p) {
  vec2 i = floor(p + (p.x + p.y) * F2);           // номер клетки в перекошенной сетке
  vec2 x0 = p - (i - (i.x + i.y) * G2);           // вектор от первой вершины треугольника к точке
  vec2 o = x0.x > x0.y ? vec2(1.0, 0.0) : vec2(0.0, 1.0);   // нижний или верхний треугольник ромба
  vec2 x1 = x0 - o + G2;                          // от второй вершины
  vec2 x2 = x0 - 1.0 + 2.0 * G2;                  // от третьей
  vec3 r2 = vec3(dot(x0, x0), dot(x1, x1), dot(x2, x2));
  vec3 k = max(0.5 - r2, 0.0);                    // «колокол» вокруг вершины: 0 дальше √0.5
  k = k * k;
  k = k * k;                                      // (0.5 − r²)⁴
  vec3 d = vec3(dot(grad(i), x0), dot(grad(i + o), x1), dot(grad(i + 1.0), x2));
  return 99.0 * dot(k, d);                        // сумма трёх вкладов; 99 — чтобы попасть в −1..1
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  float n = uSimplex ? 0.5 + 0.5 * snoise(p) : 0.5 + gnoise(p);
  vec3 color = vec3(n);
  if (uTriangles) {
    vec2 q = p + (p.x + p.y) * F2;                // в перекошенных координатах рёбра — прямые линии
    vec2 f = fract(q);
    vec2 w = fwidth(q);
    float e = min(min(min(f.x, 1.0 - f.x) / w.x, min(f.y, 1.0 - f.y) / w.y), abs(f.x - f.y) / (w.x + w.y));
    color = mix(color, vec3(0.3, 0.7, 1.0), 1.0 - smoothstep(0.5, 1.5, e));
  }
  fragColor = vec4(color, 1.0);
}
`,
});

// ───────────── тесты: модель на JS ─────────────

const TESTS_PRELUDE = `
const N = 32;
const pcg = (v) => { const s = (Math.imul(v >>> 0, 747796405) + 2891336453) >>> 0; const sh = (s >>> 28) + 4; const w = Math.imul(((s >>> sh) ^ s) >>> 0, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
const hash = (x, y) => pcg(((x >>> 0) + pcg(y >>> 0)) >>> 0) / 4294967295;
const smooth = (t) => t * t * (3 - 2 * t);
const quintic = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const lerp = (a, b, t) => a + (b - a) * t;
const v1 = (x, fd = quintic) => { const i = Math.floor(x); return lerp(hash(i, 0), hash(i + 1, 0), fd(x - i)); };
const g1 = (x) => { const i = Math.floor(x), f = x - i; const ga = 2 * hash(i, 0) - 1, gb = 2 * hash(i + 1, 0) - 1; return lerp(ga * f, gb * (f - 1), quintic(f)); };
const v2 = (p, fd = quintic) => {
  const ix = Math.floor(p[0]), iy = Math.floor(p[1]);
  const ux = fd(p[0] - ix), uy = fd(p[1] - iy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), ux), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy);
};
const grad = (x, y) => { const a = 6.2831853 * hash(x, y); return [Math.cos(a), Math.sin(a)]; };
const g2 = (p) => {
  const ix = Math.floor(p[0]), iy = Math.floor(p[1]), fx = p[0] - ix, fy = p[1] - iy;
  const c = (ox, oy) => { const g = grad(ix + ox, iy + oy); return g[0] * (fx - ox) + g[1] * (fy - oy); };
  const ux = quintic(fx), uy = quintic(fy);
  return lerp(lerp(c(0, 0), c(1, 0), ux), lerp(c(0, 1), c(1, 1), ux), uy);
};
// худшее расхождение канала ch с моделью по пикселям (w×h, строки rows), model(x, y) — по номеру пикселя
const worstOf = (img, ch, model, w, rows) => {
  let worst = 0, where = '';
  for (const y of rows) for (let x = 0; x < w; x++) {
    const err = Math.abs(img.px(x, y)[ch] - model(x, y));
    if (err > worst) { worst = err; where = x + ', ' + y; }
  }
  return { worst, where };
};
const range = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);`;

// ── 1. хеш клетки ──

const CELL_MAIN = `
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float h = hash21((uv - 0.5) * 8.0);   // сетка 8×8 клеток с номерами от −4 до 3: в каждой своё число
  fragColor = vec4(vec3(h), 1.0);
}`;

export const cellHash = exercise({
  id: 'glsl-rnd-cell-hash',
  title: 'Случайное число для клетки',
  level: 'J',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${PCG_FN}

// Верни случайное число 0..1 для клетки, в которой лежит p:
// номер клетки — floor(p); в uint — через ivec2; две координаты — pcg(x + pcg(y)); в 0..1 — делением на 2³² − 1.
float hash21(vec2 p) {
  return 0.5;
}
${CELL_MAIN}
`,
  solution: `${HEAD}
${PCG_FN}

float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(pcg(q.x + pcg(q.y))) / 4294967295.0;
}
${CELL_MAIN}
`,
  tests: `${TESTS_PRELUDE}
const model = (x, y, w = N, h = N) => hash(Math.floor(((x + 0.5) / w - 0.5) * 8), Math.floor(((y + 0.5) / h - 0.5) * 8));

it('в каждой клетке 8×8 — число hash(клетка), как в таблице урока', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = worstOf(img, 0, model, N, range(0, N));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-5);
});
it('клетка (0, 0) — 0.190, клетка (1, 0) — 0.369, клетка (−1, −1) — своё число', async () => {
  const img = await render({ size: [N, N] });
  expect(img.px(17, 17)[0], 'пиксель (17, 17) лежит в клетке (0, 0)').toBeCloseTo(0.1904, 3);
  expect(img.px(21, 17)[0], 'пиксель (21, 17) лежит в клетке (1, 0)').toBeCloseTo(0.3687, 3);
  expect(img.px(13, 13)[0], 'пиксель (13, 13) лежит в клетке (−1, −1): номер −1 как uint — 4294967295').toBeCloseTo(hash(-1, -1), 3);
});
it('все пиксели одной клетки одинаковые, на другом размере холста тоже верно', async () => {
  const img = await render({ size: [16, 24] });
  const { worst, where } = worstOf(img, 0, (x, y) => model(x, y, 16, 24), 16, range(0, 24));
  expect(worst, 'холст 16×24, хуже всего в пикселе ' + where).toBeLessThan(1e-5);
});
`,
  hints: [
    'Номер клетки — `floor(p)`. Перевести в целые без знака: `uvec2(ivec2(floor(p)))` — сначала в `int`, потом в `uint`.',
    'Две координаты в одно число: `pcg(q.x + pcg(q.y))` — сначала перемешать `y`, прибавить `x` и перемешать ещё раз.',
    '`return float(pcg(q.x + pcg(q.y))) / 4294967295.0;`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Номер клетки в целых числах',
        text: 'Все точки клетки должны дать одно число — значит, хешируем не `p`, а номер клетки `floor(p)`. PCG работает с `uint`, а перевод отрицательного `float` прямо в `uint` в GLSL не определён, поэтому идём через `ivec2`: `uvec2(ivec2(floor(p)))` (перевод `int → uint` сохраняет биты, −1 становится 4294967295).',
        code: `uvec2 q = uvec2(ivec2(floor(p)));`,
      },
      {
        title: 'Две координаты — одно число',
        text: '`pcg(q.y)` перемешивает `y`, к результату прибавляем `x` и перемешиваем снова. Клетка `(0, 0)`: `pcg(0) = 129708002`, `pcg(0 + 129708002) = 817759070`, делим на `4294967295` — `0.190`.',
        code: `return float(pcg(q.x + pcg(q.y))) / 4294967295.0;`,
      },
    ],
    mistakes: [
      '`uvec2(floor(p))` — для положительных координат работает, для отрицательных результат не определён спецификацией. `uvec2(p)` без `floor` хуже: перевод отбрасывает дробную часть «к нулю», и клетки −1 и 0 сливаются в одну (на картинке — двойная клетка в центре).',
      '`float(pcg(q.x + q.y))` — клетки `(1, 2)` и `(2, 1)` (и вся диагональ `x + y = const`) получат одно число: видны диагональные полосы.',
      'Деление на `4294967296.0` вместо `4294967295.0` — почти то же (максимум чуть меньше 1); в тесте допуск 1e-5, такая разница не мешает, но лучше делить на самое большое `uint`.',
    ],
  },
});

// ── 2. 🐞 симметричный хеш ──

export const xorBug = exercise({
  id: 'glsl-rnd-xor-bug',
  title: '🐞 Чёрная диагональ',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${PCG_FN}

// Хеш клетки: каждую координату перемешиваем отдельно и склеиваем исключающим ИЛИ.
// На картинке — чёрная диагональ, а узор зеркален относительно неё. Найди и исправь.
float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(pcg(q.x) ^ pcg(q.y)) / 4294967295.0;
}
${CELL_MAIN}
`,
  solution: `${HEAD}
${PCG_FN}

float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(pcg(q.x + pcg(q.y))) / 4294967295.0;
}
${CELL_MAIN}
`,
  tests: `${TESTS_PRELUDE}
const cell = (img, cx, cy) => img.px((cx + 4) * 4 + 1, (cy + 4) * 4 + 1)[0];   // клетки от −4 до 3

it('клетки на диагонали (x = y) не чёрные', async () => {
  const img = await render({ size: [N, N] });
  const dark = [-4, -3, -2, -1, 0, 1, 2, 3].filter((k) => cell(img, k, k) < 0.001);
  expect(dark, 'чёрные клетки на диагонали: ' + dark.join(', ')).toEqual([]);
});
it('клетки (1, 2) и (2, 1) получают разные числа', async () => {
  const img = await render({ size: [N, N] });
  expect(Math.abs(cell(img, 1, 2) - cell(img, 2, 1)), 'узор зеркален относительно диагонали').toBeGreaterThan(0.01);
});
it('числа совпадают с хешем урока: pcg(x + pcg(y))', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = worstOf(img, 0, (x, y) => hash(Math.floor(((x + 0.5) / N - 0.5) * 8), Math.floor(((y + 0.5) / N - 0.5) * 8)), N, range(0, N));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-5);
});
`,
  hints: [
    'Что даёт `a ^ a` для любого числа `a`? А `a ^ b` против `b ^ a`?',
    'Нужна несимметричная склейка: одна координата должна попасть внутрь хеша другой.',
    '`return float(pcg(q.x + pcg(q.y))) / 4294967295.0;`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему чёрная диагональ',
        text: 'На диагонали `q.x = q.y`, значит, `pcg(q.x) ^ pcg(q.y)` — это `a ^ a`, а исключающее ИЛИ числа с самим собой даёт 0. Клетка `(3, 3)` — ровно 0, чёрная.',
      },
      {
        title: 'Почему зеркало',
        text: '`^` перестановочна: `pcg(1) ^ pcg(2) = pcg(2) ^ pcg(1)`, поэтому клетки `(1, 2)` и `(2, 1)` получают одно число (0.823). Склейка `pcg(x + pcg(y))` несимметрична: `y` перемешивается до сложения, `x` — после.',
        code: `return float(pcg(q.x + pcg(q.y))) / 4294967295.0;`,
      },
    ],
    mistakes: [
      '`pcg(q.x) + pcg(q.y)` — сложение тоже перестановочно: диагональ уже не чёрная, но зеркало осталось.',
      '`pcg(q.x * q.y)` — вся строка `y = 0` и весь столбец `x = 0` получают одно число `pcg(0)`.',
    ],
  },
});

// ── 3. 1D value noise с quintic ──

const NOISE1_SOL = `${HEAD}
uniform float uScale;  // @range 2 16 8 1
${HASH_FN}

float fade(float t) {
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);   // 6t⁵ − 15t⁴ + 10t³
}

float noise(float x) {
  float i = floor(x);
  float f = fract(x);
  float a = hash21(vec2(i, 0.0));
  float b = hash21(vec2(i + 1.0, 0.0));
  return mix(a, b, fade(f));
}

float show(float n) { return n; }
${MAIN_1D}
`;

export const fade1Task = exercise({
  id: 'glsl-rnd-fade1',
  title: '1D value noise с кривой 6t⁵ − 15t⁴ + 10t³',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uScale;  // @range 2 16 8 1
${HASH_FN}

// Кривая сглаживания: u(0) = 0, u(1) = 1, на концах нулевые первая и вторая производные.
float fade(float t) {
  return t;
}

// 1D value noise: случайные числа в целых x (hash21(vec2(i, 0.0))), между ними — плавный переход.
// Сейчас — ступеньки: число левого узла на всю клетку.
float noise(float x) {
  return hash21(vec2(floor(x), 0.0));
}

float show(float n) { return n; }
${MAIN_1D}
`,
  solution: NOISE1_SOL,
  tests: `${TESTS_PRELUDE}
const BOTTOM = range(0, N / 2);   // нижняя половина — полоса яркости

it('нижняя полоса — 1D value noise со сглаживанием 6t⁵ − 15t⁴ + 10t³', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 8 } });
  const { worst, where } = worstOf(img, 0, (x) => v1((x + 0.5) / N * 8), N, BOTTOM);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-4);
});
it('в узлах — число узла, между узлами — не ступенька', async () => {
  // холст 16 пикселей, 32 клетки: центр пикселя x попадает ровно в узел 2x + 1
  const img = await render({ size: [16, 2], uniforms: { uScale: 32 } });
  for (const x of [0, 3, 7]) expect(img.px(x, 0)[0], 'пиксель ' + x + ' лежит в узле ' + (2 * x + 1)).toBeCloseTo(hash(2 * x + 1, 0), 4);
  const mid = await render({ size: [N, N], uniforms: { uScale: 4 } });
  expect(Math.abs(mid.px(10, 0)[0] - mid.px(13, 0)[0]), 'пиксели 10 и 13 в одной клетке — значения должны отличаться').toBeGreaterThan(0.01);
});
it('кривая именно 6t⁵ − 15t⁴ + 10t³, а не 3t² − 2t³', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 8 } });
  const { worst } = worstOf(img, 0, (x) => v1((x + 0.5) / N * 8, smooth), N, BOTTOM);
  expect(worst, 'совпадает с 3t² − 2t³ — это сглаживание из урока 05, нужна кривая пятой степени').toBeGreaterThan(0.005);
});
`,
  hints: [
    'Шум: `i = floor(x)`, `f = fract(x)`, числа в узлах `hash21(vec2(i, 0.0))` и `hash21(vec2(i + 1.0, 0.0))`, затем `mix(a, b, fade(f))`.',
    'Кривая `6t⁵ − 15t⁴ + 10t³` по схеме Горнера: `t·t·t·(t·(6t − 15) + 10)` — меньше умножений.',
    '`return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Шум между двумя узлами',
        text: 'Узлы — целые `x`, в каждом своё число `hash21(vec2(i, 0.0))` (вторая координата 0: берём одну строку двумерного хеша). Между узлами смешиваем: `mix(a, b, u)`, где `u` — сглаженная доля `fade(fract(x))`.',
        code: `float i = floor(x);
float f = fract(x);
return mix(hash21(vec2(i, 0.0)), hash21(vec2(i + 1.0, 0.0)), fade(f));`,
      },
      {
        title: 'Кривая пятой степени',
        text: 'Шесть условий: `u(0) = 0`, `u(1) = 1`, `u′(0) = u′(1) = 0`, `u″(0) = u″(1) = 0` — их выполняет `6t⁵ − 15t⁴ + 10t³` (вывод в уроке). При `t = 0.25`: `0.0059 − 0.0586 + 0.1563 = 0.1035` (у `3t² − 2t³` было бы 0.156).',
        code: `return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);`,
      },
    ],
    mistakes: [
      '`smoothstep(0.0, 1.0, f)` — это `3t² − 2t³`, вторая производная в узлах скачет (тест это ловит).',
      'Оба узла `hash21(vec2(i, 0.0))` (забыт `+ 1.0` у правого) — смешивается число само с собой, снова ступеньки.',
      '`mix(a, b, f)` и `fade` нигде не вызвана — линейный шум с изломами в узлах.',
    ],
  },
});

// ── 4. 2D value noise через веса углов ──

const VNOISE_W_SOL = `${HEAD}
uniform float uScale;  // @range 2 16 5 1
${HASH_FN}

float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = vec2(fade(f.x), fade(f.y));
  float a = hash21(i);                      // (0, 0)
  float b = hash21(i + vec2(1.0, 0.0));     // (1, 0)
  float c = hash21(i + vec2(0.0, 1.0));     // (0, 1)
  float d = hash21(i + vec2(1.0, 1.0));     // (1, 1)
  float wa = (1.0 - u.x) * (1.0 - u.y);
  float wb = u.x * (1.0 - u.y);
  float wc = (1.0 - u.x) * u.y;
  float wd = u.x * u.y;
  return wa * a + wb * b + wc * c + wd * d;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  fragColor = vec4(vec3(vnoise(p)), 1.0);
}
`;

export const weightsTask = exercise({
  id: 'glsl-rnd-weights',
  title: 'Value noise как сумма вкладов четырёх углов',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uScale;  // @range 2 16 5 1
${HASH_FN}

float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = vec2(fade(f.x), fade(f.y));
  float a = hash21(i);                      // (0, 0)
  float b = hash21(i + vec2(1.0, 0.0));     // (1, 0)
  float c = hash21(i + vec2(0.0, 1.0));     // (0, 1)
  float d = hash21(i + vec2(1.0, 1.0));     // (1, 1)
  // Посчитай вес каждого угла (сумма весов — 1) и верни сумму «вес × число».
  // Сейчас вся клетка берёт число левого нижнего угла — ступеньки.
  return a;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  fragColor = vec4(vec3(vnoise(p)), 1.0);
}
`,
  solution: VNOISE_W_SOL,
  tests: `${TESTS_PRELUDE}
it('картинка — value noise со сглаживанием 6t⁵ − 15t⁴ + 10t³', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 5 } });
  const { worst, where } = worstOf(img, 0, (x, y) => v2([(x + 0.5) / N * 5, (y + 0.5) / N * 5]), N, range(0, N));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-4);
});
it('в узле — ровно число узла (вес этого угла 1, остальных 0)', async () => {
  const img = await render({ size: [16, 16], uniforms: { uScale: 32 } });   // центры пикселей — узлы (2x + 1, 2y + 1)
  for (const [x, y] of [[0, 0], [3, 5], [7, 2]]) expect(img.px(x, y)[0], 'узел (' + (2 * x + 1) + ', ' + (2 * y + 1) + ')').toBeCloseTo(hash(2 * x + 1, 2 * y + 1), 4);
});
it('посередине клетки — среднее четырёх углов (все веса по 1/4)', async () => {
  // холст 8×8, 8 клеток: центр пикселя k попадает в середину клетки k
  const img = await render({ size: [8, 8], uniforms: { uScale: 8 } });
  const want = (hash(1, 2) + hash(2, 2) + hash(1, 3) + hash(2, 3)) / 4;
  expect(img.px(1, 2)[0], 'середина клетки (1, 2)').toBeCloseTo(want, 4);
});
`,
  hints: [
    'По x вес правого угла — `u.x`, левого — `1 − u.x`; по y вес верхнего — `u.y`, нижнего — `1 − u.y`. Вес угла — произведение его весов по x и по y.',
    'Левый нижний `a`: `(1 − u.x)·(1 − u.y)`; правый нижний `b`: `u.x·(1 − u.y)`; левый верхний `c`: `(1 − u.x)·u.y`; правый верхний `d`: `u.x·u.y`.',
    '`return (1.0 - u.x) * (1.0 - u.y) * a + u.x * (1.0 - u.y) * b + (1.0 - u.x) * u.y * c + u.x * u.y * d;`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Вес угла — произведение весов по осям',
        text: '`mix(mix(a, b, u.x), mix(c, d, u.x), u.y)` раскрывается в сумму: `a` входит с множителем `(1 − u.x)` в нижний `mix` и ещё `(1 − u.y)` в общий. Так у каждого угла: «насколько близко по x» × «насколько близко по y».',
      },
      {
        title: 'Сумма вкладов',
        text: 'Веса в сумме дают 1 (`((1 − u.x) + u.x)·((1 − u.y) + u.y)`), поэтому результат остаётся в 0..1. В середине клетки `u = (0.5, 0.5)` — все веса 1/4, значение — среднее четырёх чисел.',
        code: `float wa = (1.0 - u.x) * (1.0 - u.y);
float wb = u.x * (1.0 - u.y);
float wc = (1.0 - u.x) * u.y;
float wd = u.x * u.y;
return wa * a + wb * b + wc * c + wd * d;`,
      },
    ],
    mistakes: [
      'Перепутать `b` и `c`: веса `u.x·(1 − u.y)` у верхнего левого — картинка «отражается» внутри клетки, в узлах значения неверные.',
      'Веса через `f` вместо `u` — получится линейная интерполяция с изломами (тест сравнивает с моделью и это ловит).',
      '`(a + b + c + d) / 4.0` — правильно только в середине клетки; в узле должно быть число узла.',
    ],
  },
});

// ── 5. 1D gradient noise ──

const GNOISE1_SOL = `${HEAD}
uniform float uScale;  // @range 2 16 8 1
${HASH_FN}

float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

float noise(float x) {
  float i = floor(x);
  float f = fract(x);
  float g0 = 2.0 * hash21(vec2(i, 0.0)) - 1.0;          // наклон в левом узле, −1..1
  float g1 = 2.0 * hash21(vec2(i + 1.0, 0.0)) - 1.0;    // наклон в правом узле
  return mix(g0 * f, g1 * (f - 1.0), fade(f));
}

float show(float n) { return 0.5 + n; }
${MAIN_1D}
`;

export const grad1Task = exercise({
  id: 'glsl-rnd-grad1',
  title: '1D gradient noise: наклоны вместо значений',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uScale;  // @range 2 16 8 1
${HASH_FN}

float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

// 1D gradient noise: в узле i — случайный наклон g = 2·hash21(vec2(i, 0.0)) − 1.
// Каждый узел даёт прямую через себя с этим наклоном; между узлами — плавная смесь двух прямых.
float noise(float x) {
  return 0.0;
}

float show(float n) { return 0.5 + n; }   // шум около нуля — сдвигаем к серому
${MAIN_1D}
`,
  solution: GNOISE1_SOL,
  tests: `${TESTS_PRELUDE}
const BOTTOM = range(0, N / 2);

it('нижняя полоса — 0.5 + gradient noise', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 8 } });
  const { worst, where } = worstOf(img, 0, (x) => 0.5 + g1((x + 0.5) / N * 8), N, BOTTOM);
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(1e-4);
});
it('в каждом узле шум равен 0 (яркость 0.5)', async () => {
  const img = await render({ size: [16, 2], uniforms: { uScale: 32 } });   // центры пикселей — узлы 2x + 1
  for (const x of [0, 2, 5, 9, 14]) expect(img.px(x, 0)[0], 'узел ' + (2 * x + 1)).toBeCloseTo(0.5, 4);
});
it('у узла график идёт с наклоном g узла', async () => {
  // точки чуть правее узла 3: x = 3 + δ, шум ≈ g·δ
  const img = await render({ size: [N, 2], uniforms: { uScale: 0.25 } });   // x = (k + 0.5)/32·0.25 — все точки в клетке 0
  const g = 2 * hash(0, 0) - 1;
  const x = 0.5 / N * 0.25;
  expect((img.px(0, 0)[0] - 0.5) / x, 'наклон у узла 0').toBeCloseTo(g, 1);
});
`,
  hints: [
    'Наклоны узлов: `g0 = 2.0 * hash21(vec2(i, 0.0)) - 1.0`, `g1` — то же для `i + 1.0`.',
    'Прямая через левый узел: `g0 · f`; через правый узел (он на расстоянии `f − 1` от точки): `g1 · (f − 1)`.',
    '`return mix(g0 * f, g1 * (f - 1.0), fade(f));`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Прямая от каждого узла',
        text: 'В узле лежит не значение, а наклон `g`. Узел «тянет» прямую через ноль в себе: от левого узла точка на расстоянии `f`, значение `g0·f`; от правого — на расстоянии `f − 1` (отрицательное), значение `g1·(f − 1)`.',
        code: `float g0 = 2.0 * hash21(vec2(i, 0.0)) - 1.0;
float g1 = 2.0 * hash21(vec2(i + 1.0, 0.0)) - 1.0;`,
      },
      {
        title: 'Смешать прямые',
        text: 'У левого узла (`f = 0`) `u = 0` — берётся левая прямая, она там равна 0; у правого (`f = 1`) — правая, тоже 0. Значит, в каждом узле шум 0, а наклон — наклон узла (кривая сглаживания там «стоит»).',
        code: `return mix(g0 * f, g1 * (f - 1.0), fade(f));`,
      },
    ],
    mistakes: [
      '`g1 * (1.0 - f)` — знак: точка левее правого узла, расстояние до него отрицательное. С плюсом наклон в правом узле получится обратным.',
      '`hash21(...)` без `2.0 * … − 1.0` — все наклоны положительные, шум «ползёт» вверх в каждой клетке.',
    ],
  },
});

// ── 6. 2D gradient noise ──

const GNOISE2_SOL = `${HEAD}
uniform float uScale;  // @range 2 16 5 1
${HASH_FN}

float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

vec2 grad(vec2 cell) {
  float a = 6.2831853 * hash21(cell);
  return vec2(cos(a), sin(a));
}

float gnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = vec2(fade(f.x), fade(f.y));
  float a = dot(grad(i), f);
  float b = dot(grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
  float c = dot(grad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
  float d = dot(grad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  fragColor = vec4(vec3(0.5 + gnoise(p)), 1.0);
}
`;

export const perlinTask = exercise({
  id: 'glsl-rnd-perlin2',
  title: '2D gradient noise (Перлин)',
  level: 'S',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uScale;  // @range 2 16 5 1
${HASH_FN}

float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }

// Направление в узле: единичный вектор под углом 2π·hash21(cell). Число 2π — 6.2831853.
vec2 grad(vec2 cell) {
  return vec2(1.0, 0.0);
}

// Gradient noise: для каждого угла клетки — dot(направление угла, вектор от угла к точке),
// затем те же mix, что у value noise, со сглаженными долями.
float gnoise(vec2 p) {
  return 0.0;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  fragColor = vec4(vec3(0.5 + gnoise(p)), 1.0);
}
`,
  solution: GNOISE2_SOL,
  tests: `${TESTS_PRELUDE}
it('картинка — 0.5 + gradient noise со случайными направлениями', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 5 } });
  const { worst, where } = worstOf(img, 0, (x, y) => 0.5 + g2([(x + 0.5) / N * 5, (y + 0.5) / N * 5]), N, range(0, N));
  expect(worst, 'хуже всего в пикселе ' + where).toBeLessThan(2e-3);
});
it('во всех узлах решётки шум равен 0 (яркость 0.5)', async () => {
  const img = await render({ size: [16, 16], uniforms: { uScale: 32 } });   // центры пикселей — узлы
  let worst = 0;
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) worst = Math.max(worst, Math.abs(img.px(x, y)[0] - 0.5));
  expect(worst, 'в узлах gradient noise всегда 0: dot(g, 0) = 0').toBeLessThan(1e-4);
});
it('направления случайные: у узлов разные наклоны', async () => {
  // холст 8×8, 8 клеток: центр пикселя k — середина клетки k
  const img = await render({ size: [8, 8], uniforms: { uScale: 8 } });
  expect(img.px(1, 2)[0], 'середина клетки (1, 2)').toBeCloseTo(0.5 + g2([1.5, 2.5]), 3);
  expect(img.px(0, 0)[0], 'середина клетки (0, 0)').toBeCloseTo(0.5 + g2([0.5, 0.5]), 3);
});
`,
  hints: [
    '`grad`: угол `a = 6.2831853 * hash21(cell)`, вектор `vec2(cos(a), sin(a))`.',
    'Углы клетки — `i`, `i + (1, 0)`, `i + (0, 1)`, `i + (1, 1)`; вектор от угла к точке — `f − (смещение угла)`. Потом `mix(mix(a, b, u.x), mix(c, d, u.x), u.y)`.',
    '`float b = dot(grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));` — и так для четырёх углов.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Направление в узле',
        text: 'Одно случайное число превращаем в угол `2π·hash`, угол — в единичный вектор. Все направления равновероятны, длина у всех 1.',
        code: `vec2 grad(vec2 cell) {
  float a = 6.2831853 * hash21(cell);
  return vec2(cos(a), sin(a));
}`,
      },
      {
        title: 'Вклад угла — скалярное произведение',
        text: 'Угол «видит» точку по вектору `f − c` (от угла к точке) и даёт `dot(g, f − c)`: положительно, если точка лежит в сторону стрелки, отрицательно — против. В самом углу вектор нулевой — вклад 0.',
        code: `float a = dot(grad(i), f);
float b = dot(grad(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0));
float c = dot(grad(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0));
float d = dot(grad(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0));`,
      },
      {
        title: 'Смешивание — как у value noise',
        text: 'Четыре вклада смешиваются теми же весами, сглаженными кривой пятой степени. Результат примерно от −0.7 до 0.7, поэтому на экран — `0.5 + n`.',
        code: `return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);`,
      },
    ],
    mistakes: [
      '`dot(grad(i + o), f)` для всех углов — вектор должен идти от **своего** угла, `f − o`; иначе в узлах не 0.',
      '`grad` из `hash21` двух разных клеток (`vec2(hash21(i), hash21(i + 1.0))`) — длины разные, и соседние узлы получают связанные числа.',
      'Смешивать долями `f`, а не `u = fade(f)` — изломы по линиям решётки.',
    ],
  },
});

// ── 7. 🔧 эффект растворения ──

const DISSOLVE_COMMON = `${HEAD}
uniform float uProgress;  // @range 0 1 0.45 0.01
uniform float uEdge;      // @range 0.01 0.2 0.06 0.01
${HASH_FN}

float fade(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
${VNOISE_Q.replace(/fadeQuintic/g, 'fade')}

// Картинка, которая растворяется (у вас тут будет текстура).
vec3 picture(vec2 uv) {
  return mix(vec3(0.15, 0.35, 0.9), vec3(0.9, 0.3, 0.6), uv.x);
}

const vec3 EDGE = vec3(1.0, 0.45, 0.1);   // цвет горящей кромки`;

export const dissolveTask = exercise({
  id: 'glsl-rnd-dissolve',
  title: '🔧 Растворение с горящей кромкой',
  level: 'S',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${DISSOLVE_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float n = vnoise(gl_FragCoord.xy / uResolution.y * 6.0);   // 0..1, пятна размером в шестую часть высоты
  // Пиксель исчезает, когда порог дошёл до его n; перед исчезновением — полоска кромки шириной uEdge.
  float t = uProgress;
  vec3 color;
  if (n < t) color = vec3(0.0);
  else if (n < t + uEdge) color = EDGE;
  else color = picture(uv);
  fragColor = vec4(color, 1.0);
}
`,
  solution: `${DISSOLVE_COMMON}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float n = vnoise(gl_FragCoord.xy / uResolution.y * 6.0);
  float t = mix(-uEdge, 1.0, uProgress);   // при 0 кромка целиком ниже любого n, при 1 порог выше любого n
  vec3 color;
  if (n < t) color = vec3(0.0);
  else if (n < t + uEdge) color = EDGE;
  else color = picture(uv);
  fragColor = vec4(color, 1.0);
}
`,
  tests: `${TESTS_PRELUDE}
// класс пикселя: 0 — исчез (чёрный), 1 — кромка, 2 — картинка
const kind = (c) => (c[0] === 0 && c[1] === 0 && c[2] === 0 ? 0 : Math.abs(c[0] - 1) < 1e-3 && Math.abs(c[1] - 0.45) < 1e-3 ? 1 : 2);
const count = (img) => { const k = [0, 0, 0]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) k[kind(img.px(x, y))]++; return k; };
const nAt = (x, y) => v2([(x + 0.5) / N * 6, (y + 0.5) / N * 6]);

it('uProgress = 0: картинка целиком — ни одного чёрного пикселя и ни одного пикселя кромки', async () => {
  const k = count(await render({ size: [N, N], uniforms: { uProgress: 0, uEdge: 0.08 } }));
  expect(k[0], 'чёрных пикселей').toBe(0);
  expect(k[1], 'пикселей кромки: при uProgress = 0 ничего ещё не горит').toBe(0);
});
it('uProgress = 1: исчезло всё — ни картинки, ни кромки', async () => {
  const k = count(await render({ size: [N, N], uniforms: { uProgress: 1, uEdge: 0.08 } }));
  expect(k[2], 'пикселей картинки').toBe(0);
  expect(k[1], 'пикселей кромки: при uProgress = 1 гореть уже нечему').toBe(0);
});
it('по ходу растворения кромка шириной uEdge идёт перед исчезнувшей частью', async () => {
  for (const prog of [0.3, 0.6]) {
    const e = 0.08;
    const t = -e + (1 + e) * prog;
    const img = await render({ size: [N, N], uniforms: { uProgress: prog, uEdge: e } });
    let bad = '';
    for (let y = 0; y < N && !bad; y++) for (let x = 0; x < N; x++) {
      const n = nAt(x, y);
      if (Math.abs(n - t) < 1e-4 || Math.abs(n - t - e) < 1e-4) continue;   // на самой границе — не проверяем
      const want = n < t ? 0 : n < t + e ? 1 : 2;
      if (kind(img.px(x, y)) !== want) { bad = 'пиксель ' + x + ', ' + y + ' при uProgress = ' + prog + ': n = ' + n.toFixed(3) + ', порог ' + t.toFixed(3); break; }
    }
    expect(bad, 'порог t = mix(−uEdge, 1, uProgress)').toBe('');
  }
});
`,
  hints: [
    'Сейчас при `uProgress = 0` горят пиксели с `n < uEdge`, а должно быть пусто. Порог надо начинать **ниже** нуля.',
    'Если порог `t` пройдёт от `−uEdge` до `1`, то при 0 кромка `[t, t + uEdge)` лежит ниже 0 (там нет ни одного `n`), а при 1 все `n < 1` исчезли.',
    '`float t = mix(-uEdge, 1.0, uProgress);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что не так с прямым порогом',
        text: 'Шум даёт каждому пикселю «время исчезновения» `n` от 0 до 1. С порогом `t = uProgress` кромка — пиксели с `t ≤ n < t + uEdge`. При `uProgress = 0` это `n < uEdge`: картинка ещё не начала растворяться, а пятна уже горят.',
      },
      {
        title: 'Сдвинуть диапазон порога',
        text: 'Порог должен пройти путь длиннее на ширину кромки: от `−uEdge` (кромка `[−uEdge, 0)` — пусто) до `1` (все пиксели исчезли). `mix(−uEdge, 1.0, uProgress)` делает это линейно. Пример: `uEdge = 0.08`, `uProgress = 0.3` — `t = −0.08 + 1.08·0.3 = 0.244`, чёрное — `n < 0.244`, кромка — `0.244 ≤ n < 0.324`.',
        code: `float t = mix(-uEdge, 1.0, uProgress);`,
      },
    ],
    mistakes: [
      '`t = uProgress - uEdge` — начало верное, но при `uProgress = 1` порог `1 − uEdge`: часть картинки (с `n ≥ 1 − uEdge`) так и останется гореть.',
      'Проверять кромку раньше исчезновения (`if (n < t + uEdge) EDGE; else if (n < t) black`) — второе условие никогда не сработает: исчезнувшее тоже горит.',
      '`step`/`smoothstep` вместо `if` — можно, но мягкая кромка смешивает цвета; в задаче цвета точные, чтобы тест понимал, где кромка.',
    ],
  },
});

// ───────────── квизы ─────────────

export const randomQuiz = quiz({
  id: 'glsl-rnd-random-quiz',
  level: 'J',
  question: 'Почему во фрагментном шейдере нет функции вроде `Math.random()`?',
  options: [
    { text: 'У генератора случайных чисел есть состояние, которое меняется с каждым вызовом, а пиксели считаются параллельно и не делят память', correct: true, explain: '`Math.random()` хранит число-состояние и обновляет его при каждом вызове: результат зависит от порядка вызовов. У тысяч пикселей, которые GPU считает одновременно, общего изменяемого состояния нет, а порядок не определён. Поэтому «случайность» в шейдере — функция от входа (координаты, номер кадра): хеш.' },
    { text: 'Случайные числа на GPU запрещены ради безопасности', explain: 'Ничего не запрещено: хеш — обычная арифметика. Дело в устройстве параллельного расчёта, а не в запретах.' },
    { text: 'Она есть, но называется `rand()` и доступна только в WebGL2', explain: 'В GLSL ES 3.00 такой встроенной функции нет — ни в WebGL1, ни в WebGL2.' },
    { text: 'Потому что float на GPU не умеет хранить дробные числа', explain: 'Умеет: highp float — обычный 32-битный IEEE 754.' },
  ],
});

export const sinQuiz = quiz({
  id: 'glsl-rnd-sin-quiz',
  level: 'M',
  question: 'Хеш `fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453)` работал, пока `p` было от 0 до 10. После сдвига `p += 100000.0` экран стал однотонным. Что случилось?',
  options: [
    { text: 'Аргумент `sin` стал порядка 9 миллионов: у float там шаг около 1, а точность `sin` по спецификации не определена — видеокарта вернула мусор (на машине автора — ровно 0)', correct: true, explain: '`dot(p, k)` ≈ 9 122 280. Float хранит 24 двоичных разряда, у чисел больше 2²³ шаг уже 1: дробной части аргумента нет. Спецификация GLSL ES не задаёт точность тригонометрии, и при таких аргументах каждая карта считает по-своему; на Chrome у автора `sin` вернул 0 для всех пикселей, хеш — 0, экран чёрный.' },
    { text: 'Переполнение: float не хранит числа больше 65 535', explain: 'Это предел mediump (минимум, который обязана дать видеокарта), а highp float доходит до 3.4·10³⁸. Число 9·10⁶ хранится, но грубо — с шагом 1.' },
    { text: 'Ничего не случилось: хеш периодичен, просто попали на ровный кусок', explain: 'Однотонным стал весь экран, а не кусок. Причина — точность float и `sin`, а не период.' },
    { text: '`fract` не работает с отрицательными числами', explain: '`fract(x) = x − floor(x)` для отрицательных даёт число 0..1; дело не в нём.' },
  ],
});

export const gradientQuiz = quiz({
  id: 'glsl-rnd-gradient-quiz',
  level: 'M',
  question: 'Чему равен 2D gradient noise (Перлина) ровно в узле решётки, например в точке `(3, 5)`?',
  options: [
    { text: '0 — в любом узле, какие бы направления там ни лежали', correct: true, explain: 'В узле `f = (0, 0)`: вклад «своего» угла — `dot(g, 0) = 0`, а веса остальных углов равны 0 (сглаженная доля в узле 0 или 1). Значит, шум проходит через 0 на всей решётке, а пятна (максимумы и минимумы) лежат **между** узлами — поэтому сетка у Перлина заметна меньше, чем у value noise, где максимумы сидят в узлах.' },
    { text: 'Случайное число узла `hash21(3, 5)`', explain: 'Это value noise: там в узлах лежат значения. В gradient noise в узлах лежат направления.' },
    { text: '0.5', explain: '0.5 — яркость на экране после сдвига `0.5 + n`. Сам шум в узле — 0.' },
    { text: 'Длина направления узла, то есть 1', explain: 'Вклад — скалярное произведение направления на вектор от узла к точке; в узле этот вектор нулевой.' },
  ],
});
