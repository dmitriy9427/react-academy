import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока.
const HEAD = `#version 300 es
precision highp float;
precision highp int;      // int и uint — 32 бита (хешу PCG нужны все; по умолчанию во фрагментном шейдере они mediump)

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
uniform float uTime;      // секунды
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// Хеш: из номера клетки решётки получаем «случайное» число. Целочисленный PCG — на любой видеокарте даёт одинаковый результат
// (классическая строка с fract(sin(...)) на разных видеокартах даёт разное — об этом в уроке).
const HASH_FN = `
// Перемешивание битов 32-битного числа (хеш PCG): одно и то же число на входе — одно и то же на выходе,
// соседние числа на входе дают совсем разные числа на выходе. Умножения на uint «заворачиваются» по модулю 2^32.
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}

// Случайное число от 0 до 1 для КЛЕТКИ решётки, в которой лежит точка p (все точки одной клетки дают одно число).
float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(pcg(q.x + pcg(q.y))) / 4294967295.0;
}

// Два независимых случайных числа для клетки: второе — хеш от первого.
vec2 hash22(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  uint h = pcg(q.x + pcg(q.y));
  return vec2(float(h), float(pcg(h))) / 4294967295.0;
}`;

// Value noise: случайные числа в узлах решётки, между узлами — плавная интерполяция.
const VNOISE_FN = `
// Value noise: в каждом узле решётки лежит случайное число, между узлами значения плавно перетекают.
float vnoise(vec2 p) {
  vec2 i = floor(p);                       // номер клетки
  vec2 f = fract(p);                       // положение внутри клетки, 0..1
  vec2 u = f * f * (3.0 - 2.0 * f);        // сглаживание 3t² − 2t³: у краёв клетки «шагает» медленно
  float a = hash21(i);                     // четыре угла клетки
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}`;

// ───────────────────────── песочницы ─────────────────────────

export const noiseDemo = playground({
  id: 'glsl-noise-demo',
  title: 'Шум по шагам: случайные клетки → плавные переходы по прямой → сглаженный value noise',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uScale;  // @range 2 16 6 0.5
uniform int uMode;     // @range 0 2 0 1
uniform bool uGrid;    // @toggle true
${HASH_FN}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;   // клетки квадратные: uScale клеток по высоте
  vec2 i = floor(p);                                   // номер клетки
  vec2 f = fract(p);                                   // положение внутри клетки, 0..1

  float a = hash21(i);                                 // случайные числа в четырёх углах клетки
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));

  float v;
  if (uMode == 0) {
    v = a;                                             // 0: «шум» без интерполяции — клетка целиком одного серого
  } else if (uMode == 1) {
    v = mix(mix(a, b, f.x), mix(c, d, f.x), f.y);      // 1: линейная интерполяция: видны «изломы» вдоль линий решётки
  } else {
    vec2 u = f * f * (3.0 - 2.0 * f);                  // 2: тот же расчёт, но t заменён на 3t² − 2t³ — излома нет
    v = mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
  }

  vec3 col = vec3(v);
  if (uGrid) {
    vec2 g = min(f, 1.0 - f) * uResolution.y / uScale;  // расстояние до ближайшей линии решётки, в пикселях
    float line = 1.0 - smoothstep(0.0, 1.5, min(g.x, g.y));
    col = mix(col, vec3(0.95, 0.5, 0.2), 0.6 * line);   // оранжевые линии — границы клеток
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const fbmDemo = playground({
  id: 'glsl-fbm-demo',
  title: 'FBM: сумма шумов разного масштаба — октавы, lacunarity, gain; турбулентность и «хребты»',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uOct;      // @range 1 8 5 1
uniform float uGain;   // @range 0.2 0.9 0.5 0.01
uniform float uLac;    // @range 1.5 3.5 2 0.01
uniform float uScale;  // @range 1 8 3 0.1
uniform int uMode;     // @range 0 2 0 1
${HASH_FN}
${VNOISE_FN}

// Сумма октав. Каждая следующая: координаты умножаем на uLac (мельче узор), вклад умножаем на uGain (слабее).
float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;      // вес текущей октавы
  float norm = 0.0;     // сумма всех весов: ею поделим в конце, чтобы результат остался в 0..1
  for (int i = 0; i < 8; i++) {
    if (i >= uOct) break;
    float n = vnoise(p);
    if (uMode == 1) {
      n = abs(2.0 * n - 1.0);        // 1: турбулентность — «зеркалим» относительно 0.5, на 0.5 получается складка
    } else if (uMode == 2) {
      n = 1.0 - abs(2.0 * n - 1.0);  // 2: хребты — наоборот, складки становятся гребнями
      n *= n;                        //    и возводим в квадрат: гребни острее
    }
    sum += amp * n;
    norm += amp;
    p *= uLac;
    amp *= uGain;
  }
  return sum / norm;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  float f = fbm(p + vec2(0.0, 0.1 * uTime));
  vec3 col = mix(vec3(0.05, 0.08, 0.2), vec3(0.95, 0.9, 0.8), f);   // от тёмно-синего к кремовому
  fragColor = vec4(col, 1.0);
}
`,
});

export const warpDemo = playground({
  id: 'glsl-warp-demo',
  title: 'Domain warping: шум от шума — слой за слоем (по мотивам статьи Иниго Килеса)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uAmt;    // @range 0 8 4 0.1
uniform int uLayer;    // @range 0 3 2 1
const int OCT = 5;
${HASH_FN}
${VNOISE_FN}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < OCT; i++) {
    sum += amp * vnoise(p);
    norm += amp;
    p *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  float t = 0.1 * uTime;

  // Слой 1: сдвиг q — свой для каждой точки (два шума: по x и по y; сдвиги константами, чтобы шумы были разными)
  vec2 q = vec2(fbm(p + t), fbm(p + vec2(5.2, 1.3) - t));
  // Слой 2: сдвиг r — шум, взятый уже в сдвинутых координатах
  vec2 r = vec2(fbm(p + uAmt * q + vec2(1.7, 9.2)), fbm(p + uAmt * q + vec2(8.3, 2.8)));

  vec3 col;
  if (uLayer == 3) {
    col = vec3(q, 0.5);                                  // 3: сам сдвиг q: красный — «влево-вправо», зелёный — «вниз-вверх»
  } else {
    float f;
    if (uLayer == 0) f = fbm(p);                         // 0: обычный FBM
    else if (uLayer == 1) f = fbm(p + uAmt * q);         // 1: FBM в точке, сдвинутой на uAmt·q
    else f = fbm(p + uAmt * r);                          // 2: сдвиг сдвига — «дым» и «мрамор»
    col = mix(vec3(0.08, 0.1, 0.25), vec3(0.95, 0.85, 0.65), f);
    col = mix(col, vec3(0.85, 0.3, 0.25), 0.6 * smoothstep(0.55, 0.9, f));
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const voronoiDemo = playground({
  id: 'glsl-voronoi-demo',
  title: 'Voronoi (клеточный шум): ближайшая точка в клетках 3×3 — F1, F2, их разность и цвет клетки',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform float uN;      // @range 2 12 6 1
uniform float uJitter; // @range 0 1 1 0.01
uniform float uSpeed;  // @range 0 3 1 0.1
uniform int uMode;     // @range 0 3 3 1
${HASH_FN}

// Точка клетки: середина клетки плюс случайный сдвиг; во времени — медленно «плывёт» (sin даёт 0..1 с разной фазой).
vec2 featurePoint(vec2 cell) {
  vec2 h = hash22(cell);
  h = 0.5 + 0.5 * sin(uSpeed * uTime + 6.2831853 * h);
  return 0.5 + uJitter * (h - 0.5);
}

// Возвращает (F1, F2, номер клетки ближайшей точки): F1 — расстояние до ближайшей точки, F2 — до второй по близости.
vec4 voronoi(vec2 p) {
  vec2 id = floor(p);
  vec2 f = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;
  vec2 nearestCell = id;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));      // сдвиг на соседнюю клетку: от (−1, −1) до (1, 1), всего 9
      vec2 r = g + featurePoint(id + g) - f;  // вектор от пикселя до точки той клетки, в клеточных единицах
      float d = length(r);
      if (d < f1) {
        f2 = f1;                              // прежний ближайший становится вторым
        f1 = d;
        nearestCell = id + g;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  return vec4(f1, f2, nearestCell);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uN;
  vec4 v = voronoi(p);

  vec3 col;
  if (uMode == 0) {
    col = vec3(v.x);                              // 0: F1 — «чаши» вокруг точек: в точке 0, дальше светлее
  } else if (uMode == 1) {
    col = vec3(v.y);                              // 1: F2 — то же для второй по близости точки
  } else if (uMode == 2) {
    col = vec3(smoothstep(0.0, 0.1, v.y - v.x));  // 2: F2 − F1 — на границе клеток разность 0: тёмные линии
  } else {
    float h = hash21(v.zw);                       // 3: у клетки свой цвет — хеш её номера
    col = 0.5 + 0.5 * cos(6.2831853 * (h + vec3(0.0, 0.33, 0.67)));
    col *= smoothstep(0.0, 0.08, v.y - v.x);      //    границы затемняем
    col *= 0.6 + 0.4 * smoothstep(0.02, 0.12, v.x);   //    ядро (самая ближняя к точке область) темнее — видны сами точки
  }
  fragColor = vec4(col, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

// Модель хеша на JS (точная: целые числа) и общие помощники тестов. Пиксель (x, y) картинки N×N при `p = uv * s`
// имеет центр в ((x+0.5)/N·s, (y+0.5)/N·s).
const TESTS_PRELUDE = `
const N = 32;
const pcg = (v) => { const s = (Math.imul(v >>> 0, 747796405) + 2891336453) >>> 0; const sh = (s >>> 28) + 4; const w = Math.imul(((s >>> sh) ^ s) >>> 0, 277803737) >>> 0; return ((w >>> 22) ^ w) >>> 0; };
const h1 = (x, y) => pcg(((x >>> 0) + pcg(y >>> 0)) >>> 0);
const hash = (x, y) => h1(x, y) / 4294967295;
const hash2 = (x, y) => { const h = h1(x, y); return [h / 4294967295, pcg(h) / 4294967295]; };
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const Q = (x, y, s, n = N) => [(x + 0.5) / n * s, (y + 0.5) / n * s];
const vn = (p) => {
  const ix = Math.floor(p[0]), iy = Math.floor(p[1]);
  const ux = smooth(p[0] - ix), uy = smooth(p[1] - iy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), ux), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), ux), uy);
};
const worstOf = (img, ch, model, s, n = N) => {
  let worst = 0, where = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const err = Math.abs(img.px(x, y)[ch] - model(Q(x, y, s, n)));
    if (err > worst) { worst = err; where = x + ', ' + y; }
  }
  return { worst, where };
};
const worstImg = (a, b, n = N) => {
  let worst = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) for (let ch = 0; ch < 3; ch++) worst = Math.max(worst, Math.abs(a.px(x, y)[ch] - b.px(x, y)[ch]));
  return worst;
};`;

// ── 1. value noise ──

const VALUE_NOISE_SOL = `${HEAD}
uniform float uScale; // @range 1 12 4 0.5
${HASH_FN}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  fragColor = vec4(vec3(vnoise(p)), 1.0);
}
`;

export const valueNoise = exercise({
  id: 'glsl-value-noise',
  title: 'Value noise: случайные узлы и сглаженная интерполяция',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uScale; // @range 1 12 4 0.5
${HASH_FN}

// Value noise в точке p: в каждом узле целочисленной решётки лежит число hash21(узел);
// внутри клетки значение — плавная смесь четырёх угловых чисел.
// План: 1) i = floor(p) — клетка, f = fract(p) — положение внутри; 2) u = f·f·(3 − 2f) — сглаженный «прогресс» по каждой оси;
// 3) a, b, c, d — hash21 углов (i, i+(1,0), i+(0,1), i+(1,1)); 4) mix(a, b, u.x) — нижний край, mix(c, d, u.x) — верхний,
// 5) mix между ними по u.y.
float vnoise(vec2 p) {
  return 0.0;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uScale;
  fragColor = vec4(vec3(vnoise(p)), 1.0);
}
`,
  solution: VALUE_NOISE_SOL,
  tests: `
${TESTS_PRELUDE}
it('значение в каждом пикселе совпадает с моделью (s = 4)', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 4 } });
  const { worst, where } = worstOf(img, 0, vn, 4);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('и при другом масштабе (s = 6.5): решётка не привязана к размеру картинки', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 6.5 } });
  const { worst, where } = worstOf(img, 0, vn, 6.5);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('значения лежат в диапазоне 0..1 и не вырождены в константу', async () => {
  const img = await render({ size: [N, N], uniforms: { uScale: 5 } });
  let lo = 9, hi = -9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = img.px(x, y)[0]; lo = Math.min(lo, v); hi = Math.max(hi, v); }
  expect(lo).toBeGreaterThanOrEqual(-1e-3);
  expect(hi).toBeLessThanOrEqual(1 + 1e-3);
  expect(hi - lo, 'разброс значений').toBeGreaterThan(0.2);
});
it('нет разрывов: соседние пиксели отличаются мало (на 64×64 при s = 4)', async () => {
  const n = 64;
  const img = await render({ size: [n, n], uniforms: { uScale: 4 } });
  let worst = 0;
  for (let y = 0; y < n; y++) for (let x = 0; x < n - 1; x++) worst = Math.max(worst, Math.abs(img.px(x, y)[0] - img.px(x + 1, y)[0]));
  expect(worst, 'наибольший скачок между соседними пикселями').toBeLessThan(0.12);
});
`,
  hints: [
    'Шум по значениям — это «случайные числа в узлах решётки и плавный переход между ними». Номер клетки — `floor(p)`, положение внутри — `fract(p)`.',
    'Нужны четыре числа — в углах клетки: `hash21(i)`, `hash21(i + vec2(1.0, 0.0))`, `hash21(i + vec2(0.0, 1.0))`, `hash21(i + vec2(1.0, 1.0))`. Сначала смешайте пару по `x`, потом результаты по `y` (`mix(x, y, t)` = `x + (y − x)·t`).',
    'Если вместо `f` подставить в `mix` сглаженное `u = f·f·(3.0 − 2.0·f)`, на линиях решётки не будет изломов — тесты сверяют именно сглаженный вариант.',
  ],
  walkthrough: {
    steps: [
      { title: 'Клетка и положение внутри неё', text: 'Точка `p = (2.25, 1.5)`: клетка `i = floor(p) = (2, 1)`, положение `f = fract(p) = (0.25, 0.5)`. Все точки внутри одной клетки делят одни и те же четыре угловых числа.', code: `vec2 i = floor(p);\nvec2 f = fract(p);` },
      { title: 'Сглаживаем прогресс', text: 'Если смешивать по `f` напрямую, скорость изменения значения у края клетки не равна нулю, и на линиях решётки видны изломы. Кривая `3t² − 2t³` на краях (`t = 0` и `t = 1`) идёт горизонтально: для `t = 0.25` получаем `3·0.0625 − 2·0.015625 = 0.15625`.', code: `vec2 u = f * f * (3.0 - 2.0 * f);` },
      { title: 'Числа в четырёх углах', text: 'Каждый угол — это узел решётки, его случайное число даёт `hash21`. Соседние клетки делят углы, поэтому значения на их границе совпадают, и шов незаметен.', code: `float a = hash21(i);\nfloat b = hash21(i + vec2(1.0, 0.0));\nfloat c = hash21(i + vec2(0.0, 1.0));\nfloat d = hash21(i + vec2(1.0, 1.0));` },
      { title: 'Смешиваем сначала по x, потом по y', text: 'Нижний край клетки: `mix(a, b, u.x)`, верхний: `mix(c, d, u.x)`. Между ними идём по `u.y`. Это «билинейная» интерполяция — линейная по каждой оси по очереди.', code: `return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);` },
    ],
    mistakes: [
      'Смешивать по `f` вместо `u`: картинка похожа на правильную, но на линиях решётки видны «изломы». Тест с моделью ловит разницу.',
      'Передать в `hash21` дробную часть `f` вместо номера клетки `i`: `floor(f)` всегда 0, все клетки получат одно и то же число, и вместо шума выйдет ровный серый.',
      'Перепутать углы: смешать `a` с `d` (по диагонали) или поставить `c` и `b` не туда. Нижний край — `a` и `b`, верхний — `c` и `d`; тест по модели ловит перекос.',
    ],
  },
});

// ── 2. fbm ──

const FBM_SOL = `${HEAD}
uniform int uOct;     // @range 1 6 4 1
uniform float uGain;  // @range 0 0.9 0.5 0.01
${HASH_FN}
${VNOISE_FN}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= uOct) break;
    sum += amp * vnoise(p);
    norm += amp;
    p *= 2.0;
    amp *= uGain;
  }
  return sum / norm;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  fragColor = vec4(vec3(fbm(p)), 1.0);
}
`;

export const fbmSum = exercise({
  id: 'glsl-fbm-sum',
  title: 'FBM: сумма октав шума',
  level: 'J',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform int uOct;     // @range 1 6 4 1
uniform float uGain;  // @range 0 0.9 0.5 0.01
${HASH_FN}
${VNOISE_FN}

// FBM (fractional Brownian motion, «дробное броуновское движение» — так называется сумма шумов разного масштаба):
// uOct октав; у каждой следующей координаты вдвое больше (узор вдвое мельче), а вклад в uGain раз меньше.
// Результат поделить на сумму весов, чтобы он остался в 0..1.
// План: sum = 0, amp = 1, norm = 0; в цикле: sum += amp·vnoise(p); norm += amp; p *= 2; amp *= uGain. Вернуть sum / norm.
float fbm(vec2 p) {
  return 0.0;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  fragColor = vec4(vec3(fbm(p)), 1.0);
}
`,
  solution: FBM_SOL,
  tests: `
${TESTS_PRELUDE}
const fbm = (p, oct, gain) => {
  let sum = 0, amp = 1, norm = 0, q = p;
  for (let i = 0; i < oct; i++) { sum += amp * vn(q); norm += amp; q = [q[0] * 2, q[1] * 2]; amp *= gain; }
  return sum / norm;
};
it('4 октавы, gain 0.5: совпадает с моделью', async () => {
  const img = await render({ size: [N, N], uniforms: { uOct: 4, uGain: 0.5 } });
  const { worst, where } = worstOf(img, 0, (p) => fbm(p, 4, 0.5), 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(4e-3);
});
it('6 октав, gain 0.8: тяжёлые мелкие октавы тоже учтены, результат остаётся в 0..1', async () => {
  const img = await render({ size: [N, N], uniforms: { uOct: 6, uGain: 0.8 } });
  const { worst, where } = worstOf(img, 0, (p) => fbm(p, 6, 0.8), 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(4e-3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = img.px(x, y)[0]; expect(v).toBeGreaterThanOrEqual(-1e-3); expect(v).toBeLessThanOrEqual(1 + 1e-3); }
});
it('одна октава — это просто шум, а при gain = 0 мелкие октавы ничего не добавляют', async () => {
  const one = await render({ size: [N, N], uniforms: { uOct: 1, uGain: 0.5 } });
  const zero = await render({ size: [N, N], uniforms: { uOct: 5, uGain: 0 } });
  expect(worstOf(one, 0, vn, 3).worst).toBeLessThan(3e-3);
  expect(worstImg(one, zero)).toBeLessThan(1e-3);
});
`,
  hints: [
    'Шум в цикле: каждый проход добавляет `amp * vnoise(p)`. После прохода обновляем `p` (в 2 раза больше) и `amp` (умножаем на `uGain`).',
    'Сумма весов `norm` растёт на `amp` в каждом проходе; итог `sum / norm` — среднее значение шума с весами, поэтому остаётся в 0..1.',
    'Цикл с `break`: `for (int i = 0; i < 6; i++) { if (i >= uOct) break; … }` — число октав берём из uniform, а граница цикла — константа.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем несколько шумов', text: 'Один шум — «пятна» одного размера. В природе есть и большие облака, и мелкие клочья. Сложим шумы разных масштабов: крупный даёт форму, каждый следующий — детали вдвое мельче и вдвое слабее.' },
      { title: 'Октавы на числах', text: 'При `uGain = 0.5` веса 1, 0.5, 0.25, 0.125. В какой-то точке шумы дали `0.6`, `0.3`, `0.9`, `0.1`: `sum = 0.6 + 0.15 + 0.225 + 0.0125 = 0.9875`, `norm = 1.875`, результат `0.9875 / 1.875 = 0.527`.' },
      { title: 'Цикл', text: 'Каждый проход: добавить вклад, запомнить вес, обновить координаты и вес. Обновляйте `p` и `amp` **после** использования, иначе первая октава получится мелкой.', code: `for (int i = 0; i < 6; i++) {\n  if (i >= uOct) break;\n  sum += amp * vnoise(p);\n  norm += amp;\n  p *= 2.0;\n  amp *= uGain;\n}\nreturn sum / norm;` },
    ],
    mistakes: [
      'Не делить на `norm`: при `gain = 0.8` и шести октавах сумма весов 4.69 — картинка станет белой (значения > 1).',
      'Умножить `p` на 2 **до** первого вызова шума: основная октава уйдёт на двойной масштаб, и картинка не совпадёт с моделью.',
      'Забыть `amp *= uGain`: все октавы весят одинаково, получается белый шум с лёгкой зернистостью, а не облака.',
    ],
  },
});

// ── 3. баг fbm ──

const FBM_BUG_SOL = `${HEAD}
uniform int uOct;     // @range 1 6 4 1
uniform float uGain;  // @range 0 0.9 0.5 0.01
${HASH_FN}
${VNOISE_FN}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  float freq = 1.0;
  for (int i = 0; i < 6; i++) {
    if (i >= uOct) break;
    sum += amp * vnoise(p * freq);
    norm += amp;
    freq *= 2.0;
    amp *= uGain;
  }
  return sum / norm;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  fragColor = vec4(vec3(fbm(p)), 1.0);
}
`;

export const fbmBug = exercise({
  id: 'glsl-fbm-bug',
  title: '🐞 FBM без мелких деталей',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: FBM_BUG_SOL.replace('    freq *= 2.0;\n', ''),
  solution: FBM_BUG_SOL,
  tests: `
${TESTS_PRELUDE}
const fbm = (p, oct, gain) => {
  let sum = 0, amp = 1, norm = 0, q = p;
  for (let i = 0; i < oct; i++) { sum += amp * vn(q); norm += amp; q = [q[0] * 2, q[1] * 2]; amp *= gain; }
  return sum / norm;
};
it('4 октавы: совпадает с моделью (каждая следующая октава мельче)', async () => {
  const img = await render({ size: [N, N], uniforms: { uOct: 4, uGain: 0.5 } });
  const { worst, where } = worstOf(img, 0, (p) => fbm(p, 4, 0.5), 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(4e-3);
});
it('добавление октав меняет картинку', async () => {
  const one = await render({ size: [N, N], uniforms: { uOct: 1, uGain: 0.5 } });
  const four = await render({ size: [N, N], uniforms: { uOct: 4, uGain: 0.5 } });
  expect(worstImg(one, four), 'разница между 1 и 4 октавами').toBeGreaterThan(0.05);
});
it('при gain = 0.8 и 6 октавах — тоже по модели', async () => {
  const img = await render({ size: [N, N], uniforms: { uOct: 6, uGain: 0.8 } });
  const { worst, where } = worstOf(img, 0, (p) => fbm(p, 6, 0.8), 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(4e-3);
});
`,
  hints: [
    'Сравните картинки при `uOct = 1` и `uOct = 4`. Если они одинаковы, дополнительные октавы ничего не прибавляют.',
    'Что отличает вторую октаву от первой? Её узор должен быть мельче — а в цикле где-то должен расти масштаб.',
    'У переменной `freq` есть стартовое значение и использование, но нигде она не меняется.',
  ],
  walkthrough: {
    steps: [
      { title: 'Симптом', text: 'При любом числе октав картинка выглядит как один крупный шум. Значит, все октавы смотрят в одно и то же место шума: складываются одинаковые значения с разными весами, а после деления на сумму весов получается просто `vnoise(p)`.' },
      { title: 'Почему так', text: 'Для октав `n₁ = n₂ = n₃ = 0.6` результат `(0.6 + 0.3 + 0.15) / 1.75 = 0.6`. Деталей нет — они появляются только когда октавы **разные**, то есть масштаб растёт.' },
      { title: 'Исправление', text: 'Масштаб `freq` должен удваиваться в конце каждого прохода (и ровно в этом проходе мы используем уже текущий).', code: `freq *= 2.0;` },
    ],
    mistakes: [
      'Умножать `freq` до использования: первая октава уйдёт на двойной масштаб, тест с моделью упадёт.',
      'Менять `amp` вместо `freq`: вес и так уменьшается, а детали не появятся.',
      'Прибавлять к `freq` вместо умножения (`freq += 2.0`): масштабы 1, 3, 5, 7 вместо 1, 2, 4, 8 — узор не «октавный» и в нём видны регулярные биения.',
    ],
  },
});

// ── 4. турбулентность и хребты ──

const TURB_SOL = `${HEAD}
${HASH_FN}
${VNOISE_FN}

// 4 октавы, масштаб ×2, вес ×0.5
float turbulence(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 4; i++) {
    float n = abs(2.0 * vnoise(p) - 1.0);
    sum += amp * n;
    norm += amp;
    p *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}

float ridged(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 4; i++) {
    float n = 1.0 - abs(2.0 * vnoise(p) - 1.0);
    sum += amp * n * n;
    norm += amp;
    p *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  fragColor = vec4(turbulence(p), ridged(p), 0.0, 1.0);
}
`;

export const turbRidge = exercise({
  id: 'glsl-turb-ridge',
  title: 'Турбулентность и хребты',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
${HASH_FN}
${VNOISE_FN}

// Обе функции — как FBM из прошлой задачи (4 октавы, масштаб ×2, вес ×0.5, результат делим на сумму весов), но каждую октаву
// сначала преобразуем. Шум n лежит в 0..1, «середина» — 0.5:
//   turbulence: n' = |2n − 1|            — складка на n = 0.5 (дым, огонь, облака с острыми краями);
//   ridged:     n' = 1 − |2n − 1|, затем n'·n' — складка наверху, острые гребни (горы, трещины, молнии).
float turbulence(vec2 p) {
  return 0.0;
}

float ridged(vec2 p) {
  return 0.0;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  fragColor = vec4(turbulence(p), ridged(p), 0.0, 1.0);   // r — турбулентность, g — хребты
}
`,
  solution: TURB_SOL,
  tests: `
${TESTS_PRELUDE}
const octs = (p, tr) => {
  let sum = 0, amp = 1, norm = 0, q = p;
  for (let i = 0; i < 4; i++) { sum += amp * tr(vn(q)); norm += amp; q = [q[0] * 2, q[1] * 2]; amp *= 0.5; }
  return sum / norm;
};
const turb = (p) => octs(p, (n) => Math.abs(2 * n - 1));
const ridge = (p) => octs(p, (n) => { const r = 1 - Math.abs(2 * n - 1); return r * r; });
it('турбулентность (канал r) совпадает с моделью', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = worstOf(img, 0, turb, 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(4e-3);
});
it('хребты (канал g) совпадают с моделью — с возведением в квадрат', async () => {
  const img = await render({ size: [N, N] });
  const { worst, where } = worstOf(img, 1, ridge, 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(4e-3);
});
it('обе функции остаются в 0..1', async () => {
  const img = await render({ size: [N, N] });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (const ch of [0, 1]) {
    const v = img.px(x, y)[ch];
    expect(v).toBeGreaterThanOrEqual(-1e-3);
    expect(v).toBeLessThanOrEqual(1 + 1e-3);
  }
});
`,
  hints: [
    'Скелет — тот же цикл, что в FBM. Отличается одна строка: что именно мы прибавляем к сумме. Сначала `float n = vnoise(p);`, потом преобразуем `n`.',
    'Турбулентность: `abs(2.0 * n - 1.0)`. Для `n = 0.5` получим 0 (складка), для `n = 0` и `n = 1` — 1.',
    'Хребты — наоборот: `r = 1.0 - abs(2.0 * n - 1.0)` (0 на краях диапазона, 1 в середине), и прибавляем `r * r`: возведение в квадрат делает гребни острее.',
  ],
  walkthrough: {
    steps: [
      { title: 'Складка', text: 'Обычный шум плавный: он проходит значение 0.5 без излома. Функция `abs(2n − 1)` отражает нижнюю половину диапазона вверх: на `n = 0.5` получается ноль, а по обе стороны значение растёт. Возникает **складка** — острая линия, где график «отскакивает». Так выглядят дым и огонь.' },
      { title: 'Числа', text: '`n = 0.9 → |1.8 − 1| = 0.8`; `n = 0.5 → 0`; `n = 0.1 → |0.2 − 1| = 0.8`. Значения 0.1 и 0.9 дают одно и то же: симметрия вокруг 0.5.' },
      { title: 'Хребты', text: '`1 − abs(2n − 1)`: складка перевернулась, теперь на `n = 0.5` пик 1, а при `n = 0` и `n = 1` — 0. Возводим в квадрат: `0.8² = 0.64`, `0.5² = 0.25`; середина остаётся 1, а склоны проседают — гребень становится острее.', code: `float r = 1.0 - abs(2.0 * vnoise(p) - 1.0);\nsum += amp * r * r;` },
      { title: 'Остальное как в FBM', text: 'Масштаб ×2, вес ×0.5, деление на сумму весов. Результат остаётся в 0..1, потому что каждая октава уже лежит в 0..1.' },
    ],
    mistakes: [
      'Взять `abs(n − 0.5)` без умножения на 2: диапазон сжимается до 0..0.5, тесты по модели падают.',
      'Возвести в квадрат уже сумму, а не каждую октаву: гребни у мелких октав не станут острее.',
      'Забыть поделить на `norm`: значения выходят за 1.',
    ],
  },
});

// ── 5. domain warping ──

const WARP_SOL = `${HEAD}
uniform float uAmt;   // @range 0 8 4 0.1
${HASH_FN}
${VNOISE_FN}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 4; i++) {
    sum += amp * vnoise(p);
    norm += amp;
    p *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}

float warped(vec2 p) {
  vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));
  return fbm(p + uAmt * q);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  fragColor = vec4(vec3(warped(p)), 1.0);
}
`;

export const warp = exercise({
  id: 'glsl-warp',
  title: 'Domain warping: шум от шума',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uAmt;   // @range 0 8 4 0.1
${HASH_FN}
${VNOISE_FN}

float fbm(vec2 p) {
  float sum = 0.0;
  float amp = 1.0;
  float norm = 0.0;
  for (int i = 0; i < 4; i++) {
    sum += amp * vnoise(p);
    norm += amp;
    p *= 2.0;
    amp *= 0.5;
  }
  return sum / norm;
}

// Domain warping («искажение области определения»): вместо fbm(p) берём fbm в точке, сдвинутой другим шумом.
// План: 1) сдвиг q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3))) — два разных шума (вторая точка смещена, чтобы шумы не совпали);
// 2) вернуть fbm(p + uAmt * q): точка сдвигается на вектор от 0 до uAmt в каждом измерении.
float warped(vec2 p) {
  return 0.0;
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * 3.0;
  fragColor = vec4(vec3(warped(p)), 1.0);
}
`,
  solution: WARP_SOL,
  tests: `
${TESTS_PRELUDE}
const fbm = (p) => {
  let sum = 0, amp = 1, norm = 0, q = p;
  for (let i = 0; i < 4; i++) { sum += amp * vn(q); norm += amp; q = [q[0] * 2, q[1] * 2]; amp *= 0.5; }
  return sum / norm;
};
const warped = (amt) => (p) => {
  const q = [fbm(p), fbm([p[0] + 5.2, p[1] + 1.3])];
  return fbm([p[0] + amt * q[0], p[1] + amt * q[1]]);
};
it('uAmt = 4: совпадает с моделью', async () => {
  const img = await render({ size: [N, N], uniforms: { uAmt: 4 } });
  const { worst, where } = worstOf(img, 0, warped(4), 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(5e-3);
});
it('uAmt = 7.5: сильнее искажение, снова по модели', async () => {
  const img = await render({ size: [N, N], uniforms: { uAmt: 7.5 } });
  const { worst, where } = worstOf(img, 0, warped(7.5), 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(5e-3);
});
it('при uAmt = 0 искажения нет: получается обычный fbm', async () => {
  const img = await render({ size: [N, N], uniforms: { uAmt: 0 } });
  const { worst, where } = worstOf(img, 0, fbm, 3);
  expect(worst, 'пиксель ' + where).toBeLessThan(4e-3);
});
it('искажение действительно меняет картинку', async () => {
  const a = await render({ size: [N, N], uniforms: { uAmt: 0 } });
  const b = await render({ size: [N, N], uniforms: { uAmt: 4 } });
  expect(worstImg(a, b)).toBeGreaterThan(0.1);
});
`,
  hints: [
    'Идея: пиксель «спрашивает» значение FBM не в своей точке `p`, а в точке, которую сдвинул другой шум. Чем больше `uAmt`, тем дальше сдвиг.',
    'Сдвиг — вектор `q`: две независимые компоненты, каждая — `fbm`. Чтобы они были разными, второй раз вызовите `fbm` в точке `p + vec2(5.2, 1.3)`.',
    'Итог: `fbm(p + uAmt * q)`. При `uAmt = 0` получится обычный `fbm(p)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что значит «искажение области»', text: 'Область определения функции — набор точек, где мы её считаем. Искажаем область: вместо точки `p` подставляем `p + сдвиг`. Если сдвиг везде один и тот же — картинка просто смещается. Если сдвиг сам зависит от `p` — картинка складывается и закручивается, как краска в воде.' },
      { title: 'Сдвиг из шума', text: 'Нужен вектор из двух чисел. Возьмём два шума. Один и тот же шум на двух осях дал бы сдвиг только по диагонали (оба числа равны), поэтому второй берём в другой точке: `p + (5.2, 1.3)`. Числа 5.2 и 1.3 — произвольные, главное — «не ноль».', code: `vec2 q = vec2(fbm(p), fbm(p + vec2(5.2, 1.3)));` },
      { title: 'Числа', text: 'Пусть `p = (1.0, 2.0)`, `q = (0.4, 0.7)`, `uAmt = 4`. Тогда `p + uAmt·q = (1 + 1.6, 2 + 2.8) = (2.6, 4.8)` — пиксель берёт значение, лежащее на 1.6 правее и 2.8 выше. Мелкие детали обычного FBM остаются, но их положение «плывёт».', code: `return fbm(p + uAmt * q);` },
    ],
    mistakes: [
      'Использовать для `q.x` и `q.y` один и тот же вызов: сдвиг всегда идёт по диагонали, картинка растягивается, но не закручивается.',
      'Забыть множитель `uAmt` (или вернуть `fbm(q)`): без множителя сдвиг от 0 до 1 слишком мал — искажение почти не видно.',
      'Складывать `fbm(p) + fbm(q)`: это не искажение, а сумма двух FBM.',
    ],
  },
});

// ── 6. Voronoi F1, F2 ──

const VORONOI_SOL = `${HEAD}
uniform float uN;  // @range 2 10 5 1
${HASH_FN}

// (F1, F2): расстояния до ближайшей и до второй по близости точки. Точка клетки — hash22 (случайное положение внутри клетки).
vec2 voronoi(vec2 p) {
  vec2 id = floor(p);
  vec2 f = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + hash22(id + g) - f;
      float d = length(r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  return vec2(f1, f2);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uN;
  fragColor = vec4(voronoi(p), 0.0, 1.0);
}
`;

export const voronoi = exercise({
  id: 'glsl-voronoi',
  title: 'Voronoi: ближайшая и вторая по близости точка',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uN;  // @range 2 10 5 1
${HASH_FN}

// В каждой клетке решётки живёт одна «точка»: положение клетки + hash22(клетка) — случайное место внутри неё.
// Верни (F1, F2): расстояние от p до ближайшей точки и до второй по близости. Ищем среди 3×3 клеток вокруг p.
// План: 1) id = floor(p), f = fract(p); f1 = f2 = 8.0 (заведомо больше любого расстояния);
// 2) два цикла j, i от −1 до 1: g = vec2(i, j); r = g + hash22(id + g) − f — вектор от пикселя до точки той клетки,
//    в координатах клетки пикселя; d = length(r);
// 3) если d < f1: f2 = f1, f1 = d; иначе если d < f2: f2 = d.
vec2 voronoi(vec2 p) {
  return vec2(0.0);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uN;
  fragColor = vec4(voronoi(p), 0.0, 1.0);
}
`,
  solution: VORONOI_SOL,
  tests: `
${TESTS_PRELUDE}
const vor = (p) => {
  const ix = Math.floor(p[0]), iy = Math.floor(p[1]);
  const fx = p[0] - ix, fy = p[1] - iy;
  let f1 = 8, f2 = 8;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const o = hash2(ix + i, iy + j);
    const d = Math.hypot(i + o[0] - fx, j + o[1] - fy);
    if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
  }
  return [f1, f2];
};
it('F1 (канал r) совпадает с моделью при n = 5', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 5 } });
  const { worst, where } = worstOf(img, 0, (p) => vor(p)[0], 5);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('F2 (канал g) совпадает с моделью: вторая по близости точка, а не просто «другая»', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 5 } });
  const { worst, where } = worstOf(img, 1, (p) => vor(p)[1], 5);
  expect(worst, 'пиксель ' + where).toBeLessThan(3e-3);
});
it('и при n = 8.5 (другое число клеток)', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 8.5 } });
  for (const ch of [0, 1]) {
    const { worst, where } = worstOf(img, ch, (p) => vor(p)[ch], 8.5);
    expect(worst, 'канал ' + 'rg'[ch] + ', пиксель ' + where).toBeLessThan(3e-3);
  }
});
it('всегда F1 ≤ F2', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 6 } });
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = img.px(x, y);
    expect(px[0], 'пиксель ' + x + ', ' + y).toBeLessThanOrEqual(px[1] + 1e-4);
  }
});
`,
  hints: [
    'Для клетки `id` её точка — `id + hash22(id)`. Нам удобнее считать в координатах клетки пикселя: вектор от пикселя до точки соседа `g` — это `g + hash22(id + g) − f`.',
    'Два вложенных цикла `for (int j = -1; j <= 1; j++)` и `for (int i = -1; i <= 1; i++)` — девять клеток. `float(i)` нужен, потому что `vec2` собирают из `float`.',
    'Две переменные: `f1` (лучшая) и `f2` (вторая). Нашли расстояние `d` меньше `f1` — старая лучшая становится второй. Иначе, если `d < f2`, обновляем только вторую.',
  ],
  walkthrough: {
    steps: [
      { title: 'Точки на решётке', text: 'В каждой клетке одна точка в случайном месте. `hash22(клетка)` даёт два числа 0..1 — это положение точки внутри клетки. «Случайность» одна и та же при каждом кадре — это детерминированный хеш.' },
      { title: 'Почему клетки 3×3', text: 'Ближайшая точка почти всегда лежит в своей клетке или в одной из восьми соседних: точка из клетки на две дальше лежит от пикселя дальше, чем одна клетка, а в своей клетке ближайшая обычно ближе. Это не доказанная гарантия, а практическое правило (в «для любопытных» урока — сколько ошибок на самом деле).' },
      { title: 'Вектор до точки соседа', text: 'Пиксель в клетке `id` в положении `f` (0..1). Точка соседа `g` лежит в `g + hash22(id + g)` от угла клетки пикселя. Вектор от пикселя: `g + hash22(id + g) − f`.', code: `vec2 g = vec2(float(i), float(j));\nvec2 r = g + hash22(id + g) - f;\nfloat d = length(r);` },
      { title: 'Две лучшие', text: 'Начальные значения — заведомо большие (8.0). Нашли меньше `f1` — «сдвигаем» прежнего лидера на второе место. Нашли между `f1` и `f2` — обновляем только `f2`.', code: `if (d < f1) { f2 = f1; f1 = d; }\nelse if (d < f2) { f2 = d; }` },
    ],
    mistakes: [
      'Обновлять `f2` только в ветке `else if`, а в первой ветке `f2 = f1` забыть: второе место потеряет прежнего лидера, F2 окажется больше, чем должен.',
      'Считать расстояние до `hash22(id + g)` без прибавки `g` и вычитания `f`: сравниваются положения внутри клеток, а не реальные расстояния.',
      'Искать только в 2×2 клетках (`i, j` от 0 до 1): рядом с краем клетки ближайшая точка окажется «за краем», и на картинке появятся разрывы.',
    ],
  },
});

// ── 7. 🔧 цветные клетки ──

const CELLS_SOL = `${HEAD}
uniform float uN;  // @range 2 10 5 1
${HASH_FN}

vec3 cells(vec2 p) {
  vec2 id = floor(p);
  vec2 f = fract(p);
  float f1 = 8.0;
  float f2 = 8.0;
  vec2 nearest = id;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 r = g + hash22(id + g) - f;
      float d = length(r);
      if (d < f1) {
        f2 = f1;
        f1 = d;
        nearest = id + g;
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  float h = hash21(nearest);
  vec3 col = 0.5 + 0.5 * cos(6.2831853 * (h + vec3(0.0, 0.33, 0.67)));
  return col * smoothstep(0.0, 0.08, f2 - f1);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uN;
  fragColor = vec4(cells(p), 1.0);
}
`;

export const cells = exercise({
  id: 'glsl-voronoi-cells',
  title: '🔧 Цветные клетки с границами',
  level: 'S',
  env: 'glsl',
  pixels: [32, 32],
  aspect: 1,
  starter: `${HEAD}
uniform float uN;  // @range 2 10 5 1
${HASH_FN}

// Собери картинку «витраж»: каждая клетка Voronoi — своего цвета, на границах между клетками — тёмные линии.
// Числа: цвет клетки — палитра от h = hash21(номер клетки, чья точка ближайшая): 0.5 + 0.5·cos(2π·(h + vec3(0, 0.33, 0.67))).
// Граница: на ней F2 − F1 → 0, поэтому умножаем цвет на smoothstep(0.0, 0.08, F2 − F1).
// План: 1) цикл по 3×3, как в «Voronoi»; 2) рядом с f1, f2 храни номер клетки лучшей точки (id + g); 3) после цикла — цвет и граница.
vec3 cells(vec2 p) {
  return vec3(0.0);
}

void main() {
  vec2 p = gl_FragCoord.xy / uResolution.y * uN;
  fragColor = vec4(cells(p), 1.0);
}
`,
  solution: CELLS_SOL,
  tests: `
${TESTS_PRELUDE}
const model = (p) => {
  const ix = Math.floor(p[0]), iy = Math.floor(p[1]);
  const fx = p[0] - ix, fy = p[1] - iy;
  let f1 = 8, f2 = 8, near = [ix, iy];
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const o = hash2(ix + i, iy + j);
    const d = Math.hypot(i + o[0] - fx, j + o[1] - fy);
    if (d < f1) { f2 = f1; f1 = d; near = [ix + i, iy + j]; } else if (d < f2) { f2 = d; }
  }
  const h = hash(near[0], near[1]);
  const k = Math.min(1, Math.max(0, (f2 - f1) / 0.08));
  const edge = k * k * (3 - 2 * k);
  return [0, 1, 2].map((c) => (0.5 + 0.5 * Math.cos(2 * Math.PI * (h + [0, 0.33, 0.67][c]))) * edge);
};
it('цвет каждого пикселя совпадает с моделью (n = 5)', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 5 } });
  for (const ch of [0, 1, 2]) {
    const { worst, where } = worstOf(img, ch, (p) => model(p)[ch], 5);
    expect(worst, 'канал ' + 'rgb'[ch] + ', пиксель ' + where).toBeLessThan(4e-3);
  }
});
it('и при n = 7: клетки меньше, границ больше', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 7 } });
  for (const ch of [0, 1, 2]) {
    const { worst, where } = worstOf(img, ch, (p) => model(p)[ch], 7);
    expect(worst, 'канал ' + 'rgb'[ch] + ', пиксель ' + where).toBeLessThan(4e-3);
  }
});
it('есть и тёмные границы, и яркие внутренности клеток', async () => {
  const img = await render({ size: [N, N], uniforms: { uN: 5 } });
  let dark = 0, bright = 0;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const px = img.px(x, y);
    const m = Math.max(px[0], px[1], px[2]);
    if (m < 0.1) dark++;
    if (m > 0.6) bright++;
  }
  expect(dark, 'пикселей-границ').toBeGreaterThan(0);
  expect(bright, 'ярких пикселей клеток').toBeGreaterThan(N * N * 0.4);
});
`,
  hints: [
    'Задача — «Voronoi» плюс одно новое: в цикле запоминать не только расстояния, но и **номер клетки** лучшей точки (`id + g`) — по нему и берём цвет.',
    'Заведите `vec2 nearest = id;` и в ветке `if (d < f1)` обновляйте `nearest = id + g`. Во второй ветке (`else if (d < f2)`) номер не нужен.',
    'После цикла: `h = hash21(nearest)`, цвет `0.5 + 0.5 * cos(6.2831853 * (h + vec3(0.0, 0.33, 0.67)))`, граница `smoothstep(0.0, 0.08, f2 - f1)` — умножить цвет на неё.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что нужно от цикла', text: 'Те же `f1`, `f2` и девять проверок. Новая переменная `nearest` — номер клетки, чья точка оказалась ближайшей. Он «привязан» к `f1`: обновляем его ровно тогда, когда обновляется `f1`.', code: `if (d < f1) {\n  f2 = f1;\n  f1 = d;\n  nearest = id + g;\n} else if (d < f2) {\n  f2 = d;\n}` },
      { title: 'Цвет клетки', text: 'Номер клетки превращаем в число 0..1 тем же хешем: все пиксели одной клетки получают один и тот же `h`, а соседние клетки — совсем разные. Дальше — косинусная палитра из урока 06: `h` задаёт «оттенок».', code: `float h = hash21(nearest);\nvec3 col = 0.5 + 0.5 * cos(6.2831853 * (h + vec3(0.0, 0.33, 0.67)));` },
      { title: 'Границы', text: 'На границе двух клеток пиксель одинаково далёк от обеих точек: `F1 = F2`, разность 0. Чем дальше от границы, тем разность больше. `smoothstep(0.0, 0.08, F2 − F1)` даёт 0 на самой границе и 1 вдали, а переход мягкий. Умножаем на него цвет — на границе чёрная линия.', code: `return col * smoothstep(0.0, 0.08, f2 - f1);` },
    ],
    mistakes: [
      'Брать `hash21(id)` — номер клетки **пикселя**, а не клетки ближайшей точки: цвет будет меняться по линиям решётки, а не вдоль границ Voronoi.',
      'Обновлять `nearest` в обеих ветках: после «второго места» номер перезапишется и цвет окажется у соседа.',
      'Взять границу как `f2 − f1 > 0.08` через `step`: линия получится жёсткой и «лесенкой».',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const hashQuiz = quiz({
  id: 'glsl-hash-quiz',
  level: 'M',
  question: 'Шейдер вызывает `hash21(vec2(3.2, 5.7))` в каждом кадре. Что произойдёт с результатом от кадра к кадру?',
  options: [
    { text: 'Будет одним и тем же числом: хеш — чистая функция от входа', correct: true, explain: 'У шейдера нет памяти и нет настоящих случайных чисел. «Случайность» — это хаотичный, но детерминированный расчёт: тот же вход даёт тот же выход. Чтобы шум менялся во времени, время подмешивают во вход.' },
    { text: 'Число будет меняться каждый кадр, как `Math.random()`', explain: '`Math.random()` в шейдерах нет: у GPU нет скрытого счётчика. Если нужен меняющийся шум, подмешивайте `uTime` во вход хеша.' },
    { text: 'Одинаково для всех точек одной клетки решётки, но разное для разных клеток', explain: 'Это про другое — наш `hash21` берёт `floor(p)`, поэтому точки `(3.2, 5.7)` и `(3.9, 5.1)` дадут одно число. Но вопрос — про кадры: от кадра к кадру результат тот же.' },
    { text: 'Зависит от соседних пикселей', explain: 'Пиксели друг друга не видят: каждый считается независимо.' },
  ],
});

export const octaveQuiz = quiz({
  id: 'glsl-fbm-octave-quiz',
  level: 'M',
  question: 'FBM с `gain = 0.5`, `lacunarity = 2` и шестью октавами. Чему примерно равна сумма весов октав (нужна для нормировки)?',
  options: [
    { text: 'Около 1.97: 1 + 0.5 + 0.25 + 0.125 + 0.0625 + 0.03125', correct: true, explain: 'Геометрический ряд: каждый вес вдвое меньше предыдущего. Даже при бесконечном числе октав сумма не превысит 2 (`1 / (1 − 0.5)`). Поэтому амплитуда ограничена, а мелкие октавы почти ничего не добавляют.' },
    { text: '6, ведь шесть октав по 1', explain: 'Веса убывают в `gain` раз: у второй октавы 0.5, у третьей 0.25 и так далее.' },
    { text: '3, как 6 октав по 0.5', explain: 'Вес первой октавы 1, а не 0.5; дальше веса убывают, а не равны.' },
    { text: 'Зависит от числа октав и растёт без ограничений', explain: 'При `gain < 1` ряд сходится: сумма всегда меньше `1 / (1 − gain)`. Без ограничений растёт только при `gain ≥ 1`.' },
  ],
});

export const voronoiQuiz = quiz({
  id: 'glsl-voronoi-quiz',
  level: 'M',
  question: 'Как получить тонкие линии на границах клеток Voronoi?',
  options: [
    { text: 'Использовать `F2 − F1`: на границе двух клеток оно близко к 0', correct: true, explain: 'На границе пиксель одинаково далёк от двух ближайших точек, то есть `F1 = F2`. Вдали от границы разность растёт, и `smoothstep` по ней превращает её в линию.' },
    { text: 'Брать только `F1`: на границе он максимальный', explain: '`F1` — расстояние до ближайшей точки. На границе оно не особенное: максимум `F1` лежит в вершинах клеток, а вдоль самой границы он плавно меняется.' },
    { text: 'Брать `F1 + F2`', explain: 'Сумма растёт с удалением от точек и никак не выделяет границы.' },
    { text: 'Рисовать линии `fract(p)`: границы клеток Voronoi совпадают с решёткой', explain: 'Это границы **клеток решётки**, а клетки Voronoi — многоугольники вокруг случайных точек, их границы не лежат на линиях решётки.' },
  ],
});
