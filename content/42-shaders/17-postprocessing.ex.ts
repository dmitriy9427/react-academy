import { exercise, playground, quiz } from '../../src/data/types';

// Урок 42/17 — постпроцессинг. Шейдер объявил `uniform sampler2D uScene;` (или uPrevious) — песочница включает режим
// «сцена → текстура → проходы»: сцена (по умолчанию DEFAULT_SCENE из src/engine/glsl.ts — небо, пол, шары, яркие
// фонари, глубина в альфе) рисуется в float-текстуру, затем шейдер ученика проходит по ней `passes` раз.
// Тесты — render({ size, scene, passes, uniforms }): scene — функция (x, y) → [r, g, b, a] с точными числами.

const HEAD = `#version 300 es
precision highp float;

uniform sampler2D uScene; // кадр сцены — то, что нарисовали до нас
uniform vec2 uResolution; // размер кадра в пикселях
out vec4 fragColor;`;

const HEAD_PASSES = `#version 300 es
precision highp float;

uniform sampler2D uScene;    // кадр сцены — исходник, одинаковый на всех проходах
uniform sampler2D uPrevious; // выход прошлого прохода (на проходе 0 — та же сцена)
uniform int uPass;           // номер прохода: 0, 1, 2…
uniform vec2 uResolution;    // размер кадра в пикселях
out vec4 fragColor;`;

/** Веса Гаусса σ = 2 для смещений 0..4: exp(−x²/8), делённые на сумму всех девяти (4.89803). */
const GAUSS = [0.20416, 0.18017, 0.12383, 0.06628, 0.02763];
const GAUSS_GLSL = `// веса Гаусса σ = 2 для смещений 0, 1, 2, 3, 4 (сумма всех девяти: W[0] + 2·(W[1] + … + W[4]) = 1)
const float W[5] = float[5](${GAUSS.join(', ')});`;

const LUMA = `const vec3 LUMA = vec3(0.2126, 0.7152, 0.0722); // вклад R, G, B в яркость (Rec. 709)`;

const BAYER = `// матрица Байера 4×4: порядок, в котором «загораются» 16 клеток плитки (строка y = 0 — нижняя)
const float BAYER[16] = float[16](
   0.0,  8.0,  2.0, 10.0,
  12.0,  4.0, 14.0,  6.0,
   3.0, 11.0,  1.0,  9.0,
  15.0,  7.0, 13.0,  5.0);`;

// ───────────────────────── песочницы ─────────────────────────

export const firstPostDemo = playground({
  id: 'shader17-first-post',
  title: 'Первый проход: шейдер читает готовый кадр',
  env: 'glsl',
  code: `
${HEAD}
uniform int uMode; // @range 0 4 2 — 0 как есть, 1 негатив, 2 ч/б, 3 сепия, 4 сдвиг каналов

${LUMA}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = texture(uScene, uv).rgb; // цвет сцены в ЭТОМ ЖЕ пикселе
  vec3 col = c;

  if (uMode == 1) col = 1.0 - c;            // негатив
  if (uMode == 2) col = vec3(dot(c, LUMA)); // оттенки серого по яркости
  if (uMode == 3) col = vec3(               // сепия: каждый выходной канал — своя смесь входных
    dot(c, vec3(0.393, 0.769, 0.189)),
    dot(c, vec3(0.349, 0.686, 0.168)),
    dot(c, vec3(0.272, 0.534, 0.131)));
  if (uMode == 4) {                         // красный и синий читаются из соседей в 4 пикселях
    vec2 shift = vec2(4.0, 0.0) / uResolution;
    col = vec3(texture(uScene, uv - shift).r, c.g, texture(uScene, uv + shift).b);
  }

  fragColor = vec4(col, 1.0);
}
`,
});

export const colorDemo = playground({
  id: 'shader17-color',
  title: 'Цветокоррекция, виньетка и зерно за один проход',
  env: 'glsl',
  code: `
${HEAD}
uniform float uTime;
uniform float uExposure;   // @range -2 2 0 — ступени экспозиции: +1 — вдвое ярче
uniform bool uTonemap;     // @toggle true — сжать яркость в 0..1: c / (1 + c)
uniform float uSaturation; // @range 0 2 1 — 0 серый, 1 как есть, 2 вдвое насыщеннее
uniform float uContrast;   // @range 0 2 1 — наклон вокруг середины 0.5
uniform float uVignette;   // @range 0 1 0.5 — насколько темнеют углы
uniform float uGrain;      // @range 0 0.3 0.06 — размах зерна

${LUMA}

float hash(vec2 p) { // псевдослучайное 0..1 по координате (подробно — урок 10)
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = texture(uScene, uv).rgb;

  c *= exp2(uExposure);                         // экспозиция: умножение на 2^ступени
  if (uTonemap) c = c / (1.0 + c);              // тонмаппинг Рейнхарда
  c = mix(vec3(dot(c, LUMA)), c, uSaturation);  // насыщенность: от серого к цвету и дальше
  c = (c - 0.5) * uContrast + 0.5;              // контраст: растянуть вокруг 0.5

  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y; // от центра, круг без растяжения
  c *= 1.0 - uVignette * smoothstep(0.3, 0.9, length(p));

  float frame = floor(uTime * 24.0);            // новое зерно 24 раза в секунду, как у плёнки
  c += (hash(gl_FragCoord.xy + frame * 17.0) - 0.5) * uGrain;

  fragColor = vec4(c, 1.0);
}
`,
});

export const boxBlurDemo = playground({
  id: 'shader17-box-blur',
  title: 'Размытие за один проход: (2r + 1)² выборок',
  env: 'glsl',
  code: `
${HEAD}
uniform int uRadius; // @range 0 12 4 — радиус r: ядро (2r + 1) × (2r + 1)
uniform bool uGauss; // @toggle false — веса по Гауссу (σ = r / 2) вместо равных

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 texel = 1.0 / uResolution;          // размер одного пикселя в координатах текстуры
  float sigma = max(0.5, float(uRadius) / 2.0);

  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  for (int y = -uRadius; y <= uRadius; y++) {
    for (int x = -uRadius; x <= uRadius; x++) {
      vec2 o = vec2(x, y);
      float w = uGauss ? exp(-dot(o, o) / (2.0 * sigma * sigma)) : 1.0;
      sum += w * texture(uScene, uv + o * texel).rgb;
      wsum += w;
    }
  }
  fragColor = vec4(sum / wsum, 1.0);       // деление на сумму весов: яркость не меняется
}
`,
});

export const gaussDemo = playground({
  id: 'shader17-gauss',
  title: 'Разделимый Гаусс: строка, потом столбец',
  env: 'glsl',
  passes: 2,
  code: `
${HEAD_PASSES}
uniform float uSigma; // @range 0.5 12 3 — σ в пикселях; радиус ядра — 3σ

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  // проход 0 — вдоль строки, проход 1 — вдоль столбца по результату прохода 0
  vec2 dir = uPass == 0 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  int r = int(ceil(3.0 * uSigma));

  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  for (int i = -r; i <= r; i++) {
    float x = float(i);
    float w = exp(-x * x / (2.0 * uSigma * uSigma));
    sum += w * texture(uPrevious, uv + dir * x / uResolution).rgb;
    wsum += w;
  }
  fragColor = vec4(sum / wsum, 1.0);
}
`,
});

export const bloomDemo = playground({
  id: 'shader17-bloom-demo',
  title: 'Bloom за четыре прохода',
  env: 'glsl',
  passes: 4,
  code: `
${HEAD_PASSES}
uniform float uThreshold; // @range 0 4 1 — что ярче порога, то светится
uniform float uIntensity; // @range 0 3 1 — сила свечения
uniform float uSigma;     // @range 1 16 6 — ширина ореола, пикселей
uniform bool uClip;       // @toggle false — сцена в 8 битах: всё ярче 1 обрезано до 1
uniform bool uTonemap;    // @toggle true — c / (1 + c) в конце

vec3 scene(vec2 uv) {
  vec3 c = texture(uScene, uv).rgb;
  return uClip ? min(c, vec3(1.0)) : c;
}

vec3 blur(vec2 uv, vec2 dir) { // Гаусс вдоль dir по выходу прошлого прохода
  int r = int(ceil(3.0 * uSigma));
  vec3 sum = vec3(0.0);
  float wsum = 0.0;
  for (int i = -r; i <= r; i++) {
    float x = float(i);
    float w = exp(-x * x / (2.0 * uSigma * uSigma));
    sum += w * texture(uPrevious, uv + dir * x / uResolution).rgb;
    wsum += w;
  }
  return sum / wsum;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 col;
  if (uPass == 0) col = max(scene(uv) - uThreshold, 0.0);   // 0: только то, что ярче порога
  else if (uPass == 1) col = blur(uv, vec2(1.0, 0.0));     // 1: размыть по строкам
  else if (uPass == 2) col = blur(uv, vec2(0.0, 1.0));     // 2: и по столбцам
  else {                                                   // 3: сцена + свечение
    col = scene(uv) + uIntensity * texture(uPrevious, uv).rgb;
    if (uTonemap) col = col / (1.0 + col);
  }
  fragColor = vec4(col, 1.0);
}
`,
});

export const pixelDemo = playground({
  id: 'shader17-pixel',
  title: 'Пикселизация и дизеринг Байера',
  env: 'glsl',
  code: `
${HEAD}
uniform float uBlock; // @range 1 16 4 — размер «большого пикселя» в пикселях экрана
uniform int uLevels;  // @range 2 8 2 — сколько уровней яркости на канал
uniform bool uDither; // @toggle true — порог по матрице Байера вместо 0.5

${BAYER}

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uBlock);                   // номер большого пикселя
  vec2 center = (cell + 0.5) * uBlock;                           // его центр в пикселях экрана
  vec3 c = clamp(texture(uScene, center / uResolution).rgb, 0.0, 1.0);

  ivec2 b = ivec2(mod(cell, 4.0));                               // место в плитке Байера 4×4
  float t = uDither ? (BAYER[b.y * 4 + b.x] + 0.5) / 16.0 : 0.5; // порог 1/32 … 31/32
  float n = float(uLevels - 1);                                  // ступеней между 0 и 1
  c = floor(c * n + t) / n;                                      // округление со сдвигом t

  fragColor = vec4(c, 1.0);
}
`,
});

export const edgeDemo = playground({
  id: 'shader17-edges',
  title: 'Обводка: Собель по яркости и по глубине',
  env: 'glsl',
  code: `
${HEAD}
uniform bool uDepth;      // @toggle true — по глубине (альфа сцены), иначе по яркости
uniform float uThreshold; // @range 0 2 0.3 — какой перепад считать краем
uniform bool uOverlay;    // @toggle true — контур поверх сцены, иначе только контур

${LUMA}

float value(vec2 uv, vec2 offset) {
  vec4 s = texture(uScene, uv + offset / uResolution);
  return uDepth ? s.a * 10.0 : dot(min(s.rgb, vec3(1.0)), LUMA); // глубина ×10: перепады сравнимы с яркостью
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float tl = value(uv, vec2(-1, 1)), t = value(uv, vec2(0, 1)), tr = value(uv, vec2(1, 1));
  float l  = value(uv, vec2(-1, 0)),                             r  = value(uv, vec2(1, 0));
  float bl = value(uv, vec2(-1, -1)), b = value(uv, vec2(0, -1)), br = value(uv, vec2(1, -1));

  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl); // перепад слева направо
  float gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br); // перепад снизу вверх
  float edge = step(uThreshold, length(vec2(gx, gy)));

  vec3 base = uOverlay ? texture(uScene, uv).rgb : vec3(1.0);
  fragColor = vec4(mix(base, uOverlay ? vec3(0.0) : vec3(0.05), edge), 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const grayscale = exercise({
  id: 'shader17-grayscale',
  title: 'Чёрно-белый фильтр по яркости',
  level: 'J',
  env: 'glsl',
  starter: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = texture(uScene, uv).rgb;

  // TODO: яркость цвета с весами Rec. 709: 0.2126 · R + 0.7152 · G + 0.0722 · B
  float l = 0.0;

  // TODO: выведи серый цвет — яркость во всех трёх каналах
  fragColor = vec4(c, 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = texture(uScene, uv).rgb;

  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));

  fragColor = vec4(vec3(l), 1.0);
}
`,
  tests: `
const COLORS = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.25, 1]];
const scene = (x) => [...COLORS[x], 1];

it('чистые красный, зелёный и синий дают свои веса: 0.2126, 0.7152, 0.0722', async () => {
  const img = await render({ size: [4, 1], scene });
  expect(img.px(0, 0)[0]).toBeCloseTo(0.2126, 3);
  expect(img.px(1, 0)[0]).toBeCloseTo(0.7152, 3);
  expect(img.px(2, 0)[0]).toBeCloseTo(0.0722, 3);
});
it('смесь (0.5, 0.25, 1): 0.5·0.2126 + 0.25·0.7152 + 1·0.0722 = 0.3573', async () => {
  const img = await render({ size: [4, 1], scene });
  expect(img.px(3, 0)[0]).toBeCloseTo(0.3573, 3);
});
it('серый: все три канала одинаковые, альфа 1', async () => {
  const img = await render({ size: [4, 1], scene });
  for (let x = 0; x < 4; x++) {
    const [r, g, b, a] = img.px(x, 0);
    expect(g).toBeCloseTo(r, 4);
    expect(b).toBeCloseTo(r, 4);
    expect(a).toBe(1);
  }
});
`,
  hints: [
    'Яркость — скалярное произведение: `dot(c, vec3(0.2126, 0.7152, 0.0722))`.',
    'Серый цвет — одно число во всех каналах: `vec3(l)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Цвет из кадра',
        text: 'Шейдер постпроцессинга ничего не рисует сам: он берёт готовый пиксель сцены. `uv` пикселя (x, y) — `((x + 0.5)/w, (y + 0.5)/h)`, это центр того же texel в текстуре `uScene`, поэтому `texture` возвращает ровно его цвет.',
        code: `vec3 c = texture(uScene, uv).rgb;`,
      },
      {
        title: 'Яркость с весами',
        text: 'Глаз чувствительнее всего к зелёному и слабее всего к синему, поэтому веса неравные. Для (0.5, 0.25, 1): 0.1063 + 0.1788 + 0.0722 = 0.3573. Простое среднее дало бы 0.583 — синий цвет вышел бы светлее, чем мы его видим.',
        code: `float l = dot(c, vec3(0.2126, 0.7152, 0.0722));`,
      },
      {
        title: 'Серый',
        text: '`vec3(l)` — то же число во всех каналах. Сумма весов равна 1, поэтому белый остаётся белым (1), а чёрный — чёрным.',
        code: `fragColor = vec4(vec3(l), 1.0);`,
      },
    ],
    mistakes: [
      'Среднее `(c.r + c.g + c.b) / 3.0`: чистый синий станет таким же светлым, как чистый зелёный, хотя на экране он заметно темнее.',
      'Вывести `vec4(l)`: альфа станет яркостью, и на странице с прозрачным холстом тёмные места просветят фон.',
    ],
  },
});

export const vignette = exercise({
  id: 'shader17-vignette',
  title: 'Виньетка: круг, а не овал',
  level: 'M',
  env: 'glsl',
  starter: `
${HEAD}
uniform float uStrength; // @range 0 1 0.6 — насколько темнеют края
uniform float uInner;    // @range 0 1 0.25 — до этого расстояния от центра темноты нет
uniform float uOuter;    // @range 0 1.2 0.75 — дальше — затемнение в полную силу

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = texture(uScene, uv).rgb;

  // TODO: p — точка относительно центра кадра, в долях ВЫСОТЫ (чтобы круг не растянулся в овал)
  // TODO: d = length(p); k = smoothstep(uInner, uOuter, d); умножь цвет на 1 − uStrength · k

  fragColor = vec4(c, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uStrength; // @range 0 1 0.6 — насколько темнеют края
uniform float uInner;    // @range 0 1 0.25 — до этого расстояния от центра темноты нет
uniform float uOuter;    // @range 0 1.2 0.75 — дальше — затемнение в полную силу

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = texture(uScene, uv).rgb;

  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  float k = smoothstep(uInner, uOuter, length(p));
  c *= 1.0 - uStrength * k;

  fragColor = vec4(c, 1.0);
}
`,
  tests: `
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const factor = (x, y, w, h, s, i, o) => 1 - s * smooth(i, o, Math.hypot((x + 0.5 - w / 2) / h, (y + 0.5 - h / 2) / h));
const white = () => [1, 1, 1, 1];
const u = { uStrength: 0.6, uInner: 0.25, uOuter: 0.75 };

it('в центре цвет не меняется, в углу — множитель 1 − uStrength = 0.4', async () => {
  const img = await render({ size: [64, 32], scene: white, uniforms: u });
  expect(img.px(32, 16)[0]).toBeCloseTo(1, 4);
  expect(img.px(0, 0)[0]).toBeCloseTo(0.4, 4);
  expect(img.px(63, 31)[1]).toBeCloseTo(0.4, 4);
});
it('круг, а не овал: на 12 пикселей вправо и на 12 вверх темнеет одинаково (кадр 64×32)', async () => {
  const img = await render({ size: [64, 32], scene: white, uniforms: u });
  const right = img.px(44, 16)[0];
  const up = img.px(32, 28)[0];
  expect(right).toBeLessThan(0.999);
  expect(up).toBeCloseTo(right, 3);
  expect(right).toBeCloseTo(factor(44, 16, 64, 32, 0.6, 0.25, 0.75), 3);
});
it('плавный переход по smoothstep(uInner, uOuter, d) — сверка по точкам при других uniforms', async () => {
  const v = { uStrength: 1, uInner: 0.1, uOuter: 0.5 };
  const img = await render({ size: [40, 30], scene: white, uniforms: v });
  for (const [x, y] of [[20, 15], [26, 15], [30, 20], [5, 25], [12, 9], [39, 0]]) {
    expect(img.px(x, y)[0]).toBeCloseTo(factor(x, y, 40, 30, 1, 0.1, 0.5), 3);
  }
});
it('цвет умножается, а не заменяется: (0.5, 0.2, 1) в углу → (0.2, 0.08, 0.4)', async () => {
  const img = await render({ size: [64, 32], scene: () => [0.5, 0.2, 1, 1], uniforms: u });
  const [r, g, b, a] = img.px(0, 0);
  expect(r).toBeCloseTo(0.2, 4);
  expect(g).toBeCloseTo(0.08, 4);
  expect(b).toBeCloseTo(0.4, 4);
  expect(a).toBe(1);
});
`,
  hints: [
    'Центр кадра в пикселях — `0.5 * uResolution`. Вычти его из `gl_FragCoord.xy` и раздели на `uResolution.y` — получишь расстояние в долях высоты по обеим осям.',
    'Множитель: `1.0 - uStrength * smoothstep(uInner, uOuter, length(p))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Координата от центра',
        text: 'В кадре 64×32 центр — (32, 16). Пиксель (44, 16) получает `gl_FragCoord = (44.5, 16.5)`, `p = (12.5, 0.5) / 32 = (0.391, 0.016)`. Делим обе оси на ВЫСОТУ: одна единица p — одна высота кадра и по горизонтали, и по вертикали.',
        code: `vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;`,
      },
      {
        title: 'Плавная граница',
        text: '`d = 0.391`. `smoothstep(0.25, 0.75, 0.391)`: t = (0.391 − 0.25) / 0.5 = 0.282, k = t²·(3 − 2t) = 0.0795·2.436 = 0.194. Множитель 1 − 0.6·0.194 = 0.884: пиксель потемнел на 12 %.',
        code: `float k = smoothstep(uInner, uOuter, length(p));`,
      },
      {
        title: 'Умножение',
        text: 'Виньетка — затемнение, то есть умножение цвета на число от 1 − uStrength до 1. В углу (d ≈ 1.1 > 0.75) k = 1 и остаётся 40 % яркости.',
        code: `c *= 1.0 - uStrength * k;`,
      },
    ],
    mistakes: [
      'Расстояние в uv `length(uv - 0.5)`: на широком кадре по горизонтали 0.5 — это 32 пикселя, а по вертикали 16, и вместо круга получится овал, вытянутый вдоль кадра.',
      'Поменять местами uInner и uOuter: затемнится центр, а края станут светлыми.',
      '`mix(c, vec3(0.0), k)` без uStrength: углы станут полностью чёрными, ползунок силы ничего не изменит.',
    ],
  },
});

export const texelBug = exercise({
  id: 'shader17-texel-bug',
  title: 'Размытие заливает картинку цветом краёв',
  kind: 'bug',
  level: 'M',
  env: 'glsl',
  starter: `
${HEAD}

// Размытие 3×3: каждый пиксель — среднее себя и восьми соседей.
// На холсте вместо мягкой картинки — полосы цвета краёв кадра. Найди ошибку.
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 sum = vec3(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      sum += texture(uScene, uv + vec2(x, y)).rgb;
    }
  }
  fragColor = vec4(sum / 9.0, 1.0);
}
`,
  solution: `
${HEAD}

// Размытие 3×3: каждый пиксель — среднее себя и восьми соседей.
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 sum = vec3(0.0);
  for (int y = -1; y <= 1; y++) {
    for (int x = -1; x <= 1; x++) {
      sum += texture(uScene, uv + vec2(x, y) / uResolution).rgb;
    }
  }
  fragColor = vec4(sum / 9.0, 1.0);
}
`,
  tests: `
const dot = (x, y) => (x === 3 && y === 3 ? [9, 0, 0, 1] : [0, 0, 0, 1]);

it('одна яркая точка 9 растекается на свои 3×3 пикселя по 1', async () => {
  const img = await render({ size: [8, 8], scene: dot });
  const wrong = [];
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const want = Math.abs(x - 3) <= 1 && Math.abs(y - 3) <= 1 ? 1 : 0;
      const got = img.px(x, y)[0];
      if (Math.abs(got - want) > 1e-3) wrong.push('(' + x + ', ' + y + '): ' + got.toFixed(3) + ' вместо ' + want);
    }
  expect(wrong).toEqual([]);
});
it('плавный наклон (значение = номер столбца) внутри кадра не меняется', async () => {
  const img = await render({ size: [8, 8], scene: (x) => [x, 0, 0, 1] });
  expect(img.px(4, 4)[0]).toBeCloseTo(4, 3);
  expect(img.px(2, 6)[0]).toBeCloseTo(2, 3);
});
`,
  hints: [
    'Координаты текстуры — от 0 до 1 на весь кадр. Сколько это — «один пиксель»?',
    'Смещение на соседа: `vec2(x, y) / uResolution`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает vec2(1, 0)',
        text: 'В координатах текстуры весь кадр — от 0 до 1. Прибавить 1 — значит уйти на целый кадр вправо, за край. При CLAMP_TO_EDGE такая выборка вернёт крайний столбец. Восемь соседей из девяти читаются с краёв — отсюда полосы.',
      },
      {
        title: 'Размер texel',
        text: 'Один пиксель кадра 8×8 — это 1/8 = 0.125 в uv. Пиксель (3, 3) с `uv = (0.4375, 0.4375)` и смещением (1, 0) попадает в `uv.x = 0.5625` — центр texel 4. Ровно сосед.',
        code: `sum += texture(uScene, uv + vec2(x, y) / uResolution).rgb;`,
      },
      {
        title: 'Проверка на числах',
        text: 'Точка 9 в (3, 3): каждый из девяти пикселей вокруг неё видит её ровно один раз среди своих девяти выборок → 9 / 9 = 1. Сумма по всем пикселям — 9, как и было: деление на 9 сохраняет общую яркость.',
      },
    ],
    mistakes: [
      'Умножить на `uResolution` вместо деления: смещение станет ещё больше.',
      'Перейти на `texelFetch(uScene, ivec2(gl_FragCoord.xy) + ivec2(x, y), 0)` — тоже верно (целые номера texel), но за краем кадра texelFetch не повторяет крайний пиксель: результат не определён спецификацией GLSL (WebGL обычно отдаёт 0), нужен свой clamp.',
    ],
  },
});

export const separableGauss = exercise({
  id: 'shader17-separable',
  title: '🔧 Разделимый Гаусс: 81 выборка → 18',
  level: 'M',
  env: 'glsl',
  passes: 2,
  starter: `
${HEAD_PASSES}

${GAUSS_GLSL}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  // Сейчас — размытие 9×9 за один проход: 81 выборка на пиксель, и так на КАЖДОМ из двух проходов.
  // TODO: раздели: uPass == 0 — по строке (смещения вправо-влево), uPass == 1 — по столбцу, читая uPrevious
  //       (результат прохода 0). По 9 выборок на проход.
  vec3 sum = vec3(0.0);
  for (int y = -4; y <= 4; y++) {
    for (int x = -4; x <= 4; x++) {
      sum += W[abs(x)] * W[abs(y)] * texture(uScene, uv + vec2(x, y) / uResolution).rgb;
    }
  }
  fragColor = vec4(sum, 1.0);
}
`,
  solution: `
${HEAD_PASSES}

${GAUSS_GLSL}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 dir = uPass == 0 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);

  vec3 sum = W[0] * texture(uPrevious, uv).rgb;
  for (int i = 1; i <= 4; i++) {
    vec2 o = dir * float(i) / uResolution;
    sum += W[i] * (texture(uPrevious, uv + o).rgb + texture(uPrevious, uv - o).rgb);
  }
  fragColor = vec4(sum, 1.0);
}
`,
  tests: `
const W = [${GAUSS.join(', ')}];
const w = (d) => W[Math.abs(d)] ?? 0;
const N = 13;
const C = 6;
const impulse = (x, y) => (x === C && y === C ? [1, 0.5, 2, 1] : [0, 0, 0, 1]);

it('проход 0 размывает только вдоль строки: точка → полоска весов W', async () => {
  const img = await render({ size: [N, N], scene: impulse, passes: 1 });
  for (let dx = -4; dx <= 4; dx++) expect(img.px(C + dx, C)[0]).toBeCloseTo(w(dx), 4);
  expect(img.px(C, C + 1)[0]).toBeCloseTo(0, 5);
  expect(img.px(C + 2, C - 2)[0]).toBeCloseTo(0, 5);
});
it('после двух проходов вес соседа (dx, dy) — W[|dx|] · W[|dy|], во всех каналах', async () => {
  const img = await render({ size: [N, N], scene: impulse, passes: 2 });
  for (const [dx, dy] of [[0, 0], [1, 0], [0, -1], [2, 3], [-4, 4], [3, -1], [5, 0]]) {
    const [r, g, b] = img.px(C + dx, C + dy);
    expect(r).toBeCloseTo(w(dx) * w(dy), 4);
    expect(g).toBeCloseTo(0.5 * w(dx) * w(dy), 4);
    expect(b).toBeCloseTo(2 * w(dx) * w(dy), 4);
  }
});
it('ровная заливка остаётся ровной (сумма весов 1), в том числе у краёв', async () => {
  const img = await render({ size: [N, N], scene: () => [0.7, 0.7, 0.7, 1], passes: 2 });
  for (const [x, y] of [[0, 0], [6, 6], [12, 3], [1, 12]]) expect(img.px(x, y)[0]).toBeCloseTo(0.7, 3);
});
`,
  hints: [
    'Направление прохода: `vec2 dir = uPass == 0 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);`.',
    'Оба прохода читают `uPrevious`: на проходе 0 это сама сцена, на проходе 1 — строки, размытые проходом 0.',
    'Девять выборок: центр с весом `W[0]` и по паре `uv ± dir · i / uResolution` с весом `W[i]` для i = 1..4.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему можно разделить',
        text: 'Вес клетки (dx, dy) в 2D-ядре — `W[|dx|]·W[|dy|]`. Значит, сумму по 81 клетке можно посчитать в два этапа: сначала для каждой строки свернуть её с W (проход 0), потом свернуть получившийся столбец с W (проход 1). Скобки переставились, результат тот же.',
      },
      {
        title: 'Один шейдер на два прохода',
        text: 'Песочница прогоняет шейдер дважды: с `uPass = 0` и `uPass = 1`. Направление выбираем по номеру прохода, а читаем всегда `uPrevious` — на проходе 1 там уже размытые строки.',
        code: `vec2 dir = uPass == 0 ? vec2(1.0, 0.0) : vec2(0.0, 1.0);`,
      },
      {
        title: 'Девять выборок вместо 81',
        text: 'Ядро симметрично, поэтому соседей ±i удобно брать парой с одним весом. Точка 1 в центре кадра после прохода 0 — полоска 0.204, 0.180, 0.124…, после прохода 1 — колокол: в (2, 3) получится 0.124 · 0.066 = 0.0082.',
        code: `sum += W[i] * (texture(uPrevious, uv + o).rgb + texture(uPrevious, uv - o).rgb);`,
      },
    ],
    mistakes: [
      'На проходе 1 читать `uScene`: столбец размоется по исходной сцене, и горизонтальное размытие потеряется — получится вертикальный «смаз».',
      'Делить смещение не на `uResolution`, а забыть деление: выборки уйдут за край кадра.',
      'Взять W[i] для одной стороны и забыть вторую: картинка сдвинется и потемнеет — сумма весов станет меньше 1.',
    ],
  },
});

const BLOOM_TOP = `
${HEAD_PASSES}
uniform float uThreshold; // @range 0 4 1 — что ярче порога, то светится
uniform float uIntensity; // @range 0 3 0.8 — сила свечения

${GAUSS_GLSL}

vec3 blur(vec2 uv, vec2 dir) { // Гаусс 9 выборок вдоль dir по выходу прошлого прохода
  vec3 sum = W[0] * texture(uPrevious, uv).rgb;
  for (int i = 1; i <= 4; i++) {
    vec2 o = dir * float(i) / uResolution;
    sum += W[i] * (texture(uPrevious, uv + o).rgb + texture(uPrevious, uv - o).rgb);
  }
  return sum;
}
`;

export const bloom = exercise({
  id: 'shader17-bloom',
  title: 'Bloom: порог, размытие, сложение и тонмаппинг',
  level: 'S',
  env: 'glsl',
  passes: 4,
  starter: `${BLOOM_TOP}
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 scene = texture(uScene, uv).rgb;

  if (uPass == 0) {
    // TODO: оставь только то, что ярче порога: из каждого канала вычти uThreshold, отрицательное — в 0
    fragColor = vec4(scene, 1.0);
  } else if (uPass == 1) {
    fragColor = vec4(blur(uv, vec2(1.0, 0.0)), 1.0);
  } else if (uPass == 2) {
    fragColor = vec4(blur(uv, vec2(0.0, 1.0)), 1.0);
  } else {
    // TODO: сцена + uIntensity · размытое свечение (uPrevious), затем тонмаппинг Рейнхарда c / (1 + c)
    fragColor = vec4(scene, 1.0);
  }
}
`,
  solution: `${BLOOM_TOP}
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 scene = texture(uScene, uv).rgb;

  if (uPass == 0) {
    fragColor = vec4(max(scene - uThreshold, 0.0), 1.0);
  } else if (uPass == 1) {
    fragColor = vec4(blur(uv, vec2(1.0, 0.0)), 1.0);
  } else if (uPass == 2) {
    fragColor = vec4(blur(uv, vec2(0.0, 1.0)), 1.0);
  } else {
    vec3 c = scene + uIntensity * texture(uPrevious, uv).rgb;
    fragColor = vec4(c / (1.0 + c), 1.0);
  }
}
`,
  tests: `
const W = [${GAUSS.join(', ')}];
const w = (d) => W[Math.abs(d)] ?? 0;
const tm = (c) => c / (1 + c);
const N = 15;
const C = 7;
const BG = 0.2;
const LAMP = [5, 5, 2.5];
const scene = (x, y) => (x === C && y === C ? [...LAMP, 1] : [BG, BG, BG, 1]);
const u = { uThreshold: 1, uIntensity: 0.8 };
// ожидаемое: фон + 0.8 · (лампа − порог) · W[|dx|] · W[|dy|], затем c / (1 + c)
const want = (x, y, ch, t = 1, k = 0.8) => {
  const s = x === C && y === C ? LAMP[ch] : BG;
  return tm(s + k * Math.max(LAMP[ch] - t, 0) * w(x - C) * w(y - C));
};

it('тёмный фон без свечения — только тонмаппинг: 0.2 → 0.2 / 1.2 = 0.1667', async () => {
  const img = await render({ size: [N, N], scene, passes: 4, uniforms: u });
  expect(img.px(0, 0)[0]).toBeCloseTo(tm(BG), 3);
  expect(img.px(14, 2)[2]).toBeCloseTo(tm(BG), 3);
});
it('ниже порога ничего не светится: ровные 0.9 → 0.9 / 1.9 везде', async () => {
  const img = await render({ size: [N, N], scene: () => [0.9, 0.9, 0.9, 1], passes: 4, uniforms: u });
  for (const [x, y] of [[0, 0], [7, 7], [12, 4]]) expect(img.px(x, y)[1]).toBeCloseTo(0.9 / 1.9, 3);
});
it('вокруг яркой точки — ореол: фон + uIntensity · (яркость − порог) · W·W', async () => {
  const img = await render({ size: [N, N], scene, passes: 4, uniforms: u });
  for (const [x, y] of [[7, 7], [8, 7], [9, 8], [7, 4], [10, 10], [3, 7]]) {
    for (const ch of [0, 2]) expect(img.px(x, y)[ch]).toBeCloseTo(want(x, y, ch), 3);
  }
});
it('порог и сила — из uniforms: uThreshold 3 и uIntensity 2', async () => {
  const img = await render({ size: [N, N], scene, passes: 4, uniforms: { uThreshold: 3, uIntensity: 2 } });
  expect(img.px(8, 8)[0]).toBeCloseTo(want(8, 8, 0, 3, 2), 3);
  expect(img.px(8, 8)[2]).toBeCloseTo(tm(BG), 3); // синий канал лампы 2.5 < 3 — не светится
});
it('итог в 0..1: тонмаппинг сжимает и лампу 5', async () => {
  const img = await render({ size: [N, N], scene, passes: 4, uniforms: u });
  const [r] = img.px(C, C);
  expect(r).toBeLessThan(1);
  expect(r).toBeGreaterThan(0.8);
});
`,
  hints: [
    'Проход 0: `max(scene - uThreshold, 0.0)` — вычитание и max работают покомпонентно.',
    'Проход 3: `uPrevious` — уже размытое по строкам и столбцам свечение. `vec3 c = scene + uIntensity * texture(uPrevious, uv).rgb;`',
    'Тонмаппинг Рейнхарда: `c / (1.0 + c)` — тоже покомпонентно.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Проход 0: что светится',
        text: 'Фонарь (5, 5, 2.5) при пороге 1 даёт (4, 4, 1.5), фон 0.2 — (0, 0, 0). Вычитание порога, а не `step`, важно: свечение растёт с яркостью — фонарь 10 светит сильнее фонаря 2.',
        code: `fragColor = vec4(max(scene - uThreshold, 0.0), 1.0);`,
      },
      {
        title: 'Проходы 1–2: ореол',
        text: 'Разделимый Гаусс из прошлой задачи размазывает (4, 4, 1.5) по соседям. В соседе (8, 7) красный канал свечения — 4 · W[1] · W[0] = 4 · 0.180 · 0.204 = 0.147.',
      },
      {
        title: 'Проход 3: сложение и тонмаппинг',
        text: 'В (8, 7): 0.2 + 0.8 · 0.147 = 0.318 → 0.318 / 1.318 = 0.241 вместо 0.167 у далёкого фона. Сам фонарь: 5 + 0.8 · 4 · 0.0417 = 5.13 → 0.837 — ярко, но не обрезано: тонмаппинг сохраняет разницу между 5 и 50.',
        code: `vec3 c = scene + uIntensity * texture(uPrevious, uv).rgb;
fragColor = vec4(c / (1.0 + c), 1.0);`,
      },
    ],
    mistakes: [
      'В проходе 3 сложить с `uScene`, а не с `uPrevious`: свечения не будет — uScene это исходная сцена без ореола.',
      'Порог через `step(uThreshold, scene)`: светится всё ярче порога одинаково, яркость лампы теряется.',
      'Тонмаппинг в проходе 0: значения станут меньше 1, и порог 1 не пропустит ничего.',
    ],
  },
});

export const pixelate = exercise({
  id: 'shader17-pixelate',
  title: 'Пикселизация: цвет из центра блока',
  level: 'M',
  env: 'glsl',
  starter: `
${HEAD}
uniform float uBlock; // @range 1 16 6 — размер блока в пикселях

void main() {
  // TODO: номер блока cell = floor(gl_FragCoord.xy / uBlock), его центр (cell + 0.5) · uBlock (в пикселях);
  //       возьми цвет сцены в центре блока — все пиксели блока станут одного цвета
  vec2 uv = gl_FragCoord.xy / uResolution;
  fragColor = vec4(texture(uScene, uv).rgb, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uBlock; // @range 1 16 6 — размер блока в пикселях

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uBlock);
  vec2 center = (cell + 0.5) * uBlock;
  fragColor = vec4(texture(uScene, center / uResolution).rgb, 1.0);
}
`,
  tests: `
// сцена — наклонная плоскость: r = x + 10·y. При линейной фильтрации выборка в любой точке (px, py) пикселей
// даёт (px − 0.5) + 10·(py − 0.5): центр texel i лежит в i + 0.5.
const ramp = (x, y) => [x + 10 * y, y, 0, 1];
const at = (px, py) => px - 0.5 + 10 * (py - 0.5);

it('блок 4 в кадре 8×8: все пиксели блока одного цвета — из центра блока', async () => {
  const img = await render({ size: [8, 8], scene: ramp, uniforms: { uBlock: 4 } });
  const blocks = [[0, 0, at(2, 2)], [1, 0, at(6, 2)], [0, 1, at(2, 6)], [1, 1, at(6, 6)]];
  for (const [bx, by, want] of blocks)
    for (let y = 0; y < 4; y++)
      for (let x = 0; x < 4; x++) expect(img.px(bx * 4 + x, by * 4 + y)[0]).toBeCloseTo(want, 3);
});
it('блок 3 в кадре 9×6: центр блока попадает ровно в центр texel', async () => {
  const img = await render({ size: [9, 6], scene: ramp, uniforms: { uBlock: 3 } });
  expect(img.px(0, 0)[0]).toBeCloseTo(11, 3); // texel (1, 1)
  expect(img.px(5, 2)[0]).toBeCloseTo(14, 3); // texel (4, 1)
  expect(img.px(8, 5)[0]).toBeCloseTo(47, 3); // texel (7, 4)
});
it('блок 1 — картинка без изменений', async () => {
  const img = await render({ size: [6, 4], scene: ramp, uniforms: { uBlock: 1 } });
  for (const [x, y] of [[0, 0], [3, 2], [5, 3]]) expect(img.px(x, y)[0]).toBeCloseTo(x + 10 * y, 3);
});
`,
  hints: [
    '`floor(gl_FragCoord.xy / uBlock)` — номер блока; у всех пикселей блока он одинаковый.',
    'Центр блока в пикселях — `(cell + 0.5) * uBlock`; в координаты текстуры — делением на `uResolution`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Номер блока',
        text: 'Пиксели 0..3 при блоке 4 дают `floor((x + 0.5)/4) = 0`, пиксели 4..7 — 1. Номер блока — «уменьшенная копия» координаты.',
        code: `vec2 cell = floor(gl_FragCoord.xy / uBlock);`,
      },
      {
        title: 'Почему центр, а не угол',
        text: 'Угол блока `cell · uBlock` — граница между пикселями. Выборка там при LINEAR смешает соседей (и соседние блоки), а у нулевого блока уйдёт к краю кадра. С `+ 0.5` блок берёт цвет из своей середины: картинка не сдвигается на полблока влево-вниз.',
        code: `vec2 center = (cell + 0.5) * uBlock;`,
      },
      {
        title: 'Чётный блок',
        text: 'При блоке 4 центр (2, 2) — снова граница texel 1 и 2: LINEAR усреднит четыре пикселя. Это даже полезно (меньше «дрожи» при движении). При нечётном блоке 3 центр 1.5 — ровно центр texel 1.',
        code: `fragColor = vec4(texture(uScene, center / uResolution).rgb, 1.0);`,
      },
    ],
    mistakes: [
      '`floor(uv * N) / N` без `+ 0.5`: каждый блок берёт цвет нижнего левого угла, картинка сдвигается на полблока.',
      'Делить `gl_FragCoord.xy` на uBlock без floor: ничего не изменится — номер блока должен быть целым.',
    ],
  },
});

export const bayerDither = exercise({
  id: 'shader17-bayer',
  title: 'Дизеринг Байера: оттенки из чёрных и белых точек',
  level: 'M',
  env: 'glsl',
  starter: `
${HEAD}

${LUMA}

${BAYER}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float l = dot(clamp(texture(uScene, uv).rgb, 0.0, 1.0), LUMA);

  // TODO: место пикселя в плитке: b = ivec2(gl_FragCoord.xy) % 4; порог t = (BAYER[b.y * 4 + b.x] + 0.5) / 16;
  //       белый, если l > t
  float v = l > 0.5 ? 1.0 : 0.0;

  fragColor = vec4(vec3(v), 1.0);
}
`,
  solution: `
${HEAD}

${LUMA}

${BAYER}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float l = dot(clamp(texture(uScene, uv).rgb, 0.0, 1.0), LUMA);

  ivec2 b = ivec2(gl_FragCoord.xy) % 4;
  float t = (BAYER[b.y * 4 + b.x] + 0.5) / 16.0;
  float v = l > t ? 1.0 : 0.0;

  fragColor = vec4(vec3(v), 1.0);
}
`,
  tests: `
const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const whites = (img) => {
  let n = 0;
  for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) n += img.px(x, y)[0];
  return n;
};
const gray = (v) => () => [v, v, v, 1];

it('серый 0.5 → ровно половина точек белые (8 из 16 в каждой плитке)', async () => {
  expect(whites(await render({ size: [8, 8], scene: gray(0.5) }))).toBe(32);
});
it('серый 0.25 → четверть точек белые', async () => {
  expect(whites(await render({ size: [8, 8], scene: gray(0.25) }))).toBe(16);
});
it('узор совпадает с матрицей: пиксель белый, если яркость > (B + 0.5) / 16', async () => {
  // серый 0.45 зажигает клетки с номерами 0..6 — несимметричный узор, перепутанные x и y видно
  const img = await render({ size: [8, 4], scene: gray(0.45) });
  const wrong = [];
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 8; x++) {
      const want = 0.45 > (B[(y % 4) * 4 + (x % 4)] + 0.5) / 16 ? 1 : 0;
      if (img.px(x, y)[0] !== want) wrong.push('(' + x + ', ' + y + ') должен быть ' + (want ? 'белым' : 'чёрным'));
    }
  expect(wrong).toEqual([]);
});
it('порог — по яркости, а не по каналу: чистый зелёный (яркость 0.7152) → 11 из 16', async () => {
  expect(whites(await render({ size: [4, 4], scene: () => [0, 1, 0, 1] }))).toBe(11);
});
`,
  hints: [
    'Место в плитке: `ivec2 b = ivec2(gl_FragCoord.xy) % 4;` — остаток от деления целых.',
    'Порог: `(BAYER[b.y * 4 + b.x] + 0.5) / 16.0` — от 1/32 до 31/32.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Плитка 4×4',
        text: 'Пиксель (5, 2) → `ivec2(5.5, 2.5) % 4 = (1, 2)` → BAYER[2·4 + 1] = 11. Каждые 4 пикселя по обеим осям узор повторяется.',
        code: `ivec2 b = ivec2(gl_FragCoord.xy) % 4;`,
      },
      {
        title: 'Порог на клетку',
        text: 'Шестнадцать порогов (0.5/16, 1.5/16, …, 15.5/16) равномерно покрывают 0..1. Серый l «зажигает» те клетки, чей порог ниже l: при 0.3 это клетки с B ≤ 4 (4.5/16 = 0.281 < 0.3), пять из шестнадцати, 31 % белого — средняя яркость почти сохранилась.',
        code: `float t = (BAYER[b.y * 4 + b.x] + 0.5) / 16.0;`,
      },
      {
        title: 'Почему такой порядок',
        text: 'Матрица Байера построена так, что при любом числе зажжённых клеток они разбросаны максимально равномерно: 0 и 8 — в разных половинах, 0, 8, 2, 10 — по углам квадрата и так далее. Глаз видит не точки, а ровный серый.',
      },
    ],
    mistakes: [
      'Порог `B / 16` без + 0.5: при l = 0 клетка с B = 0 всё равно белая, если сравнение ≥ — чёрный перестанет быть чёрным.',
      'Индекс `b.x * 4 + b.y`: матрица транспонируется — узор другой, тест сверки с матрицей это заметит.',
    ],
  },
});

const SOBEL_TOP = `
${HEAD}

// Глубина соседа: сцена хранит её в альфа-канале (0 — близко, 1 — далеко)
float depthAt(vec2 uv, vec2 offset) {
  return texture(uScene, uv + offset / uResolution).a;
}
`;

const SOBEL_BODY = `  vec2 uv = gl_FragCoord.xy / uResolution;
  float tl = depthAt(uv, vec2(-1, 1)), t = depthAt(uv, vec2(0, 1)), tr = depthAt(uv, vec2(1, 1));
  float l  = depthAt(uv, vec2(-1, 0)),                               r  = depthAt(uv, vec2(1, 0));
  float bl = depthAt(uv, vec2(-1, -1)), b = depthAt(uv, vec2(0, -1)), br = depthAt(uv, vec2(1, -1));

  float gx = (tr + 2.0 * r + br) - (tl + 2.0 * l + bl); // перепад слева направо
  float gy = (tl + 2.0 * t + tr) - (bl + 2.0 * b + br); // перепад снизу вверх`;

export const sobelBug = exercise({
  id: 'shader17-sobel-bug',
  title: 'Обводка теряет диагональные края',
  kind: 'bug',
  level: 'S',
  env: 'glsl',
  starter: `${SOBEL_TOP}
// Сила края по Собелю. Вертикальные и горизонтальные края видны, а у части наклонных контура нет. Почему?
void main() {
${SOBEL_BODY}

  float edge = abs(gx + gy);
  fragColor = vec4(vec3(edge), 1.0);
}
`,
  solution: `${SOBEL_TOP}
// Сила края по Собелю: длина вектора градиента (gx, gy).
void main() {
${SOBEL_BODY}

  float edge = length(vec2(gx, gy));
  fragColor = vec4(vec3(edge), 1.0);
}
`,
  tests: `
// эталон на JS: тот же Собель, за краем кадра — крайний пиксель (CLAMP_TO_EDGE)
const sobel = (depth, w, h, x, y) => {
  const d = (i, j) => depth(Math.min(w - 1, Math.max(0, x + i)), Math.min(h - 1, Math.max(0, y + j)));
  const gx = d(1, 1) + 2 * d(1, 0) + d(1, -1) - (d(-1, 1) + 2 * d(-1, 0) + d(-1, -1));
  const gy = d(-1, 1) + 2 * d(0, 1) + d(1, 1) - (d(-1, -1) + 2 * d(0, -1) + d(1, -1));
  return Math.hypot(gx, gy);
};
const check = async (depth, w, h) => {
  const img = await render({ size: [w, h], scene: (x, y) => [0.3, 0.3, 0.3, depth(x, y)] });
  const wrong = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const want = sobel(depth, w, h, x, y);
      const got = img.px(x, y)[0];
      if (Math.abs(got - want) > 1e-3) wrong.push('(' + x + ', ' + y + '): ' + got.toFixed(3) + ' вместо ' + want.toFixed(3));
    }
  return wrong;
};

it('вертикальный край: перепад 4 у границы', async () => {
  expect(await check((x) => (x >= 4 ? 1 : 0), 8, 6)).toEqual([]);
});
it('диагональный край x > y (градиент вправо-вниз)', async () => {
  expect(await check((x, y) => (x > y ? 1 : 0), 8, 8)).toEqual([]);
});
it('диагональ x + y > 7 и горизонтальный край', async () => {
  expect(await check((x, y) => (x + y > 7 ? 1 : 0), 8, 8)).toEqual([]);
  expect(await check((x, y) => (y >= 3 ? 0.5 : 0), 6, 6)).toEqual([]);
});
`,
  hints: [
    'gx и gy — две составляющие одного вектора: насколько глубина растёт вправо и вверх. Что будет с суммой, если вправо глубина растёт, а вверх — так же сильно падает?',
    'Сила перепада — длина вектора: `length(vec2(gx, gy))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Градиент — вектор',
        text: 'Собель оценивает, насколько быстро меняется глубина вправо (gx) и вверх (gy). Вместе это вектор градиента: он смотрит туда, где глубина растёт быстрее всего, а его длина — сила края.',
      },
      {
        title: 'Где сумма обнуляется',
        text: 'Край x > y: справа глубина 1, сверху 0. У пикселя (4, 4) gx = 3, gy = −3. `abs(gx + gy) = 0` — край пропал, хотя перепад сильный. `length` даёт √18 ≈ 4.24. У края x + y > 7 знаки совпадают, и ошибка там незаметна — поэтому баг виден только у части наклонных линий.',
        code: `float edge = length(vec2(gx, gy));`,
      },
      {
        title: 'Как ещё',
        text: 'Задача сверяет именно длину вектора. На практике иногда берут дешевле — `abs(gx) + abs(gy)` (сумма модулей, «манхэттенская» длина): без корня, диагональные края выходят в √2 раза ярче, но не пропадают; после порога разница почти не видна.',
      },
    ],
    mistakes: [
      '`max(gx, gy)`: отрицательные перепады (глубина падает вправо) пропадут.',
      'Сравнивать глубину с порогом без нормировки: глубина в 0..1 у дальних объектов меняется медленно — порог надо подбирать или брать линейную глубину.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const separableQuiz = quiz({
  id: 'shader17-separable-quiz',
  level: 'M',
  question: 'Размытие Гауссом с ядром 17 × 17 переписали на два прохода: строка, потом столбец. Во сколько раз меньше выборок texture() на пиксель?',
  options: [
    {
      text: 'Примерно в 8.5 раза: 289 против 34',
      correct: true,
      explain: 'За один проход — 17 · 17 = 289 выборок, за два разделимых — 17 + 17 = 34. С линейной выборкой будет ещё вдвое меньше — 18.',
    },
    { text: 'В 2 раза: проходов стало два вместо одного', explain: 'Число проходов выросло, а выборок на проход стало в 17 раз меньше: 17 вместо 289.' },
    { text: 'Ни во сколько: результат тот же, значит, и работа та же', explain: 'Результат тот же, потому что вес клетки — произведение весов строки и столбца. Но сумма считается в два этапа и намного дешевле.' },
    { text: 'В 17 раз', explain: '17 раз — экономия одного прохода. Проходов два: 289 / (2 · 17) = 8.5.' },
  ],
});

export const hdrQuiz = quiz({
  id: 'shader17-hdr-quiz',
  level: 'S',
  question: 'Почему bloom считают по сцене во float-текстуре, а не по обычной 8-битной?',
  options: [
    {
      text: 'В 8 битах фонарь яркостью 6 и белая стена 1 одинаково станут 1 — порог не отличит их, и ореол не будет зависеть от настоящей яркости',
      correct: true,
      explain: 'RGBA8 хранит 0..1 с шагом 1/255. Всё ярче 1 обрезается. Bloom — это «то, что ярче экрана, перетекает на соседей», и ему нужна именно эта лишняя яркость. В песочнице bloom включи uClip — и ореол появится вокруг всего белого.',
    },
    { text: 'Float-текстуры размываются быстрее', explain: 'Наоборот: 16 или 32 бита на канал вместо 8 — больше памяти и трафика. Платим за диапазон.' },
    { text: 'В 8-битную текстуру нельзя рисовать шейдером', explain: 'Можно — это обычный формат и для экрана, и для FBO.' },
    { text: 'Без float-текстуры не работает линейная фильтрация', explain: 'RGBA8 фильтруется всегда. Это у RGBA32F линейная фильтрация требует расширения OES_texture_float_linear.' },
  ],
});

export const mergeQuiz = quiz({
  id: 'shader17-merge-quiz',
  level: 'M',
  question: 'Нужны цветокоррекция, виньетка, зерно и размытие. Сколько полноэкранных проходов минимум (без сцены)?',
  options: [
    {
      text: 'Два для размытия; цветокоррекцию, виньетку и зерно можно дописать в любой из них',
      correct: true,
      explain: 'Цветокоррекции, виньетке и зерну нужен только свой пиксель — их можно склеить в один шейдер с чем угодно (так делает EffectPass в pmndrs/postprocessing). Размытию нужны соседи: они должны быть уже записаны в текстуру, поэтому Гаусс — два прохода, и эффекты по пикселю удобно приклеить ко второму.',
    },
    { text: 'Четыре: по проходу на эффект', explain: 'Так проще писать, но каждый проход — чтение и запись всего кадра. Эффекты «по пикселю» склеиваются.' },
    { text: 'Один: всё можно посчитать в одном шейдере', explain: 'Разделимое размытие — нет: столбцу нужны уже размытые строки соседей. В один проход — только 2D-ядро, (2r + 1)² выборок.' },
    { text: 'Три: размытие, потом цвет, потом виньетка с зерном', explain: 'Цвет и виньетке, и зерну нужен только свой пиксель — лишний проход не нужен.' },
  ],
});
