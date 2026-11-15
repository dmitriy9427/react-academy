import { exercise, playground, quiz } from '../../src/data/types';

// Урок 42/14 — текстуры. Песочница кладёт картинки в uTexture (фото), uTexture2 (шум) и uTexture3 (тестовая сетка);
// под холстом — выбор картинки, фильтрации и wrap. В задачах с маленькой «своей» картинкой она задана здесь же
// (поле textures) и передаётся в тесты явно: render() по умолчанию берёт фото/шум/сетку с mipmap и REPEAT.

const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution;     // размер холста в пикселях
uniform sampler2D uTexture;   // картинка: выбор, фильтрация и wrap — под холстом
out vec4 fragColor;`;

// ───────────────────────── песочницы ─────────────────────────

export const sampleDemo = playground({
  id: 'glsl-tex-sample-demo',
  title: 'Выборка: какой texel попал в пиксель (приблизь, сдвинь, смени фильтр и wrap под холстом)',
  env: 'glsl',
  aspect: 2,
  code: `${HEAD}
uniform float uZoom;    // @range 0.25 24 1 — во сколько раз приблизить
uniform vec2 uOffset;   // @range -1 1 0 — сдвиг по картинке
uniform bool uTexels;   // @toggle true — границы и центры texel (видны при сильном приближении)

void main() {
  // Точка экрана: центр холста — 0, высота — 1 (картинка не растягивается на широком холсте)
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  // Какую точку картинки показать: (0.5, 0.5) — её центр. Меньше 0 и больше 1 — решает wrap.
  vec2 st = p / uZoom + 0.5 + uOffset;
  vec3 color = texture(uTexture, st).rgb;

  if (uTexels) {
    vec2 size = vec2(textureSize(uTexture, 0));   // ширина и высота картинки в texel (256 × 256)
    vec2 t = st * size;                           // координата в texel: texel i занимает [i, i + 1)
    vec2 w = fwidth(t);                           // сколько texel приходится на один пиксель экрана
    vec2 f = fract(t);                            // где пиксель внутри своего texel: 0..1
    if (w.x < 0.2) {                              // рисуем, только когда texel крупные
      float edge = max(step(f.x, w.x), step(f.y, w.y));             // левый и нижний край texel
      float center = step(length((f - 0.5) / w), 2.5);              // точка радиусом 2.5 пикселя в центре
      color = mix(color, vec3(1.0), 0.6 * edge);
      color = mix(color, vec3(1.0, 0.15, 0.5), center);
    }
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const mipDemo = playground({
  id: 'glsl-tex-mip-demo',
  title: 'Пол уходит к горизонту: мерцание без mipmaps и какой уровень выбрал GPU',
  env: 'glsl',
  aspect: 2,
  textures: { uTexture: 'checker' },
  code: `${HEAD}
uniform float uTime;
uniform int uView;      // @range 0 2 0 — 0: картинка, 1: уровень mipmap цветом, 2: textureLod с уровнем uLod
uniform float uLod;     // @range 0 8 0 — уровень для режима 2
uniform float uSpeed;   // @range 0 2 0.3 — скорость движения пола

// Цвет уровня: 0 — красный, 1 — оранжевый, 2 — жёлтый, 3 — зелёный, 4 — голубой, 5 — синий, 6 и выше — фиолетовый
vec3 levelColor(float l) {
  vec3 c[7] = vec3[7](vec3(0.9, 0.2, 0.2), vec3(0.95, 0.55, 0.15), vec3(0.95, 0.9, 0.2), vec3(0.3, 0.8, 0.3),
                      vec3(0.2, 0.75, 0.9), vec3(0.25, 0.35, 0.95), vec3(0.6, 0.3, 0.9));
  return c[int(clamp(floor(l), 0.0, 6.0))];
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;   // центр 0, высота 1
  float horizon = 0.3;
  // Пол: чем ближе строка к горизонту, тем дальше точка пола. Считаем для всех пикселей, без раннего return:
  // texture() берёт производные у соседей по квадрату 2×2, и соседи должны дойти до той же строки.
  float z = 0.4 / max(horizon - p.y, 0.001);              // расстояние до точки пола
  vec2 st = vec2(p.x * z, z + uTime * uSpeed) * 0.5;      // координаты на полу: 1 — одна картинка
  vec2 size = vec2(textureSize(uTexture, 0));
  // λ — по log2, сколько texel приходится на пиксель экрана. Так GPU и выбирает уровень mipmap.
  vec2 dx = dFdx(st * size);
  vec2 dy = dFdy(st * size);
  float lambda = log2(max(length(dx), length(dy)));

  vec3 color = texture(uTexture, st).rgb;
  if (uView == 1) color = levelColor(lambda) * (0.55 + 0.45 * color);
  if (uView == 2) color = textureLod(uTexture, st, uLod).rgb;
  if (p.y > horizon - 0.01) color = vec3(0.55, 0.7, 0.9);   // небо
  fragColor = vec4(color, 1.0);
}
`,
});

export const distortDemo = playground({
  id: 'glsl-tex-distort-demo',
  title: 'Искажения: картинка та же, меняется только точка выборки',
  env: 'glsl',
  aspect: 1,
  textures: { uTexture: { image: 'photo', wrap: 'mirror' } },
  code: `${HEAD}
uniform sampler2D uTexture2;  // шум — для смещения
uniform float uTime;
uniform int uMode;            // @range 0 5 0 — 0 волна, 1 воронка, 2 линза, 3 мозаика, 4 смещение шумом, 5 аберрация
uniform float uAmount;        // @range 0 1 0.5 — сила эффекта

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 st = uv;                        // откуда взять цвет для этого пикселя
  vec2 d = uv - 0.5;                   // от центра к пикселю
  float r = length(d);

  if (uMode == 0) {
    // волна: каждая строка сдвинута по x на синус от своей высоты
    st.x += sin(uv.y * 25.0 + uTime * 3.0) * 0.03 * uAmount;
  } else if (uMode == 1) {
    // воронка: поворот вокруг центра, угол тем больше, чем ближе к центру
    float a = uAmount * 4.0 * pow(max(0.0, 1.0 - r / 0.5), 2.0);
    st = 0.5 + mat2(cos(a), sin(a), -sin(a), cos(a)) * d;
  } else if (uMode == 2) {
    // линза («бочка»): чем дальше от центра, тем сильнее растягиваем расстояние
    st = 0.5 + d * (1.0 - uAmount * 0.8 * (0.25 - dot(d, d)) * 4.0);
  } else if (uMode == 3) {
    // мозаика: все пиксели квадрата берут цвет из центра квадрата
    float n = mix(128.0, 8.0, uAmount);
    st = (floor(uv * n) + 0.5) / n;
  } else if (uMode == 4) {
    // смещение шумом (displacement): два независимых числа из шума — сдвиг по x и по y
    vec2 q = uv * 0.7 + uTime * 0.02;
    vec2 n = vec2(texture(uTexture2, q).r, texture(uTexture2, q + vec2(0.37, 0.61)).r) - 0.5;
    st = uv + n * 0.15 * uAmount;
  }
  vec3 color = texture(uTexture, st).rgb;
  if (uMode == 5) {
    // хроматическая аберрация: красный чуть дальше от центра, синий — ближе
    float k = 0.08 * uAmount;
    color = vec3(texture(uTexture, uv + d * k).r, texture(uTexture, uv).g, texture(uTexture, uv - d * k).b);
  }
  fragColor = vec4(color, 1.0);
}
`,
});

export const transitionDemo = playground({
  id: 'glsl-tex-transition-demo',
  title: 'Переходы между двумя картинками: uTexture → uTexture3, маска — шум uTexture2',
  env: 'glsl',
  aspect: 1,
  textures: { uTexture: { image: 'photo', wrap: 'mirror' }, uTexture3: { image: 'grid', wrap: 'mirror' } },
  code: `${HEAD}
uniform sampler2D uTexture2;  // шум — маска «кто когда»
uniform sampler2D uTexture3;  // вторая картинка
uniform float uTime;
uniform int uMode;            // @range 0 3 0 — 0 наплыв, 1 шторка, 2 растворение по шуму, 3 рябь
uniform float uProgress;      // @range 0 1 0.5 — 0: первая картинка, 1: вторая
uniform bool uAuto;           // @toggle true — гонять туда-обратно по времени

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float t = uAuto ? 0.5 - 0.5 * cos(uTime * 1.2) : uProgress;
  vec3 a = texture(uTexture, uv).rgb;
  vec3 b = texture(uTexture3, uv).rgb;
  vec3 color;

  if (uMode == 0) {
    color = mix(a, b, t);                                   // наплыв: смешать по всей картинке
  } else if (uMode == 1) {
    // шторка по диагонали с мягким краем шириной 0.1
    float edge = (uv.x + uv.y) * 0.5;                       // 0 в левом нижнем углу, 1 — в правом верхнем
    float m = smoothstep(t * 1.1 - 0.1, t * 1.1, edge);     // 1 — ещё первая картинка
    color = mix(b, a, m);
  } else if (uMode == 2) {
    // растворение (урок 10), только шум — из текстуры: один texture() вместо десятков операций хеша
    float n = texture(uTexture2, uv).r;
    float th = mix(-0.08, 1.0, t);                          // порог: при 0 никто не исчез, при 1 — все
    color = n < th ? b : a;
    if (n >= th && n < th + 0.08) color = vec3(1.0, 0.55, 0.15);   // горящая кромка
  } else {
    // рябь: от центра расходится кольцо; в кольце точка выборки сдвинута вдоль радиуса
    vec2 d = uv - 0.5;
    float r = length(d);
    float front = t * 0.8;                                  // радиус кольца
    float wave = sin((r - front) * 60.0) * exp(-abs(r - front) * 25.0);
    vec2 st = uv + d / max(r, 1e-4) * wave * 0.03 * (1.0 - t);
    float inside = smoothstep(front + 0.02, front - 0.02, r);   // 1 — внутри кольца: уже вторая картинка
    color = mix(texture(uTexture, st).rgb, texture(uTexture3, st).rgb, inside);
  }
  fragColor = vec4(color, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

// 1. Вписать квадратную картинку в холст любой формы
const FIT_SOL = `${HEAD}

void main() {
  // Делим на меньшую сторону: картинка целиком влезает и по ширине, и по высоте
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);   // центр 0, −0.5..0.5 по меньшей стороне
  vec2 st = p + 0.5;                                     // 0..1 внутри картинки
  if (st.x < 0.0 || st.x > 1.0 || st.y < 0.0 || st.y > 1.0) {
    fragColor = vec4(0.0, 0.0, 0.0, 1.0);                // поля по бокам (или сверху и снизу) — чёрные
    return;
  }
  fragColor = texture(uTexture, st);
}
`;

export const fitTask = exercise({
  id: 'glsl-tex-fit',
  title: 'Вписать картинку без растяжения',
  level: 'J',
  env: 'glsl',
  aspect: 2,
  starter: `${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  // Картинка квадратная, а холст — нет: так она растянута на весь холст.
  fragColor = texture(uTexture, uv);
}
`,
  solution: FIT_SOL,
  tests: `
const REF = ${JSON.stringify(FIT_SOL)};
// маленькая «своя» картинка 4×4: красный растёт вправо, зелёный — вверх; NEAREST — видно каждый texel
const T = { uTexture: { image: (x, y) => [x / 3, y / 3, 0.5, 1], size: [4, 4], filter: 'nearest', wrap: 'clamp' } };
const isBlack = (c) => c[0] === 0 && c[1] === 0 && c[2] === 0;

it('широкий холст 64×32: по бокам чёрные поля по 16 пикселей, в середине — картинка', async () => {
  const img = await render({ size: [64, 32], textures: T });
  expect(isBlack(img.px(3, 16)), 'пиксель (3, 16) — в левом поле, должен быть чёрным').toBe(true);
  expect(isBlack(img.px(60, 16)), 'пиксель (60, 16) — в правом поле').toBe(true);
  expect(isBlack(img.px(16, 16)), 'пиксель (16, 16) — уже левый край картинки').toBe(false);
});
it('texel квадратные: 4 texel по высоте 32 и по ширине 32 — по 8 пикселей', async () => {
  const img = await render({ size: [64, 32], textures: T });
  // texel (1, 2): красный 1/3, зелёный 2/3 — пиксели x 24..31, y 16..23
  expect(img.px(25, 17)[0]).toBeCloseTo(85 / 255, 3);
  expect(img.px(25, 17)[1]).toBeCloseTo(170 / 255, 3);
  expect(img.px(33, 17)[0], 'пиксель (33, 17) — уже texel 2 по x').toBeCloseTo(170 / 255, 3);
});
it('совпадает с решением на широком, высоком и квадратном холсте', async () => {
  for (const size of [[64, 32], [32, 64], [32, 32]]) {
    const o = { size, textures: T };
    expect(diff(await render(o), await renderSource(REF, o)), 'холст ' + size.join('×')).toBeLessThan(1e-3);
  }
});
`,
  hints: [
    'Нужна координата, где картинке соответствует квадрат: делить расстояние от центра на **меньшую** сторону холста — `min(uResolution.x, uResolution.y)`.',
    '`p = (gl_FragCoord.xy − 0.5·uResolution) / min(…)` даёт −0.5..0.5 по меньшей стороне и больше по большей. Тогда `st = p + 0.5`.',
    'Где `st` вышел за 0..1 — поле: `fragColor = vec4(0, 0, 0, 1); return;`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему растянуто',
        text: '`uv = gl_FragCoord.xy / uResolution` идёт от 0 до 1 и по ширине, и по высоте. На холсте 64×32 единица по x — 64 пикселя, по y — 32: квадратная картинка становится вдвое шире.',
      },
      {
        title: 'Одна единица на обе оси',
        text: 'Делим на одно число — меньшую сторону. На 64×32 это 32: `p.x` идёт от −1 до 1, `p.y` — от −0.5 до 0.5. Картинка занимает `p` от −0.5 до 0.5 по обеим осям: квадрат 32×32 в середине. Так же как в уроке 04, только там делили на высоту, а здесь — на меньшую сторону, чтобы работало и на высоком холсте.',
        code: `vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / min(uResolution.x, uResolution.y);
vec2 st = p + 0.5;`,
      },
      {
        title: 'Поля',
        text: 'Вне 0..1 текстура не кончается — там работает wrap (по умолчанию REPEAT, картинка повторится). Поэтому за пределами явно рисуем чёрный.',
        code: `if (st.x < 0.0 || st.x > 1.0 || st.y < 0.0 || st.y > 1.0) {
  fragColor = vec4(0.0, 0.0, 0.0, 1.0);
  return;
}
fragColor = texture(uTexture, st);`,
      },
    ],
    mistakes: [
      'Делить на `uResolution.y` — на широком холсте верно, на высоком картинка вылезет за края по ширине.',
      'Забыть про поля — по бокам появятся куски соседних копий картинки (REPEAT).',
      '«Cover» (заполнить холст, обрезав лишнее) — это деление на **большую** сторону; здесь нужен «contain».',
    ],
  },
});

// 2. 🐞 Палитра: выборка между texel
const PALETTE = [
  [0.9, 0.1, 0.1], [0.95, 0.55, 0.1], [0.95, 0.9, 0.15], [0.2, 0.75, 0.25],
  [0.1, 0.7, 0.8], [0.15, 0.3, 0.9], [0.55, 0.2, 0.85], [0.95, 0.95, 0.95],
];
const PALETTE_IMG = { width: 8, height: 1, pixels: PALETTE.flatMap((c) => [...c, 1]) };

const PALETTE_MAIN = `
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  int i = int(uv.x * 8.0);              // восемь вертикальных полос, i = 0..7
  fragColor = vec4(paletteColor(i), 1.0);
}
`;

export const paletteBug = exercise({
  id: 'glsl-tex-palette-bug',
  title: '🐞 Палитра «плывёт»: цвета полос смешаны с соседями',
  level: 'M',
  env: 'glsl',
  pixels: [64, 16],
  textures: { uTexture: { image: PALETTE_IMG, filter: 'linear', wrap: 'repeat' } },
  starter: `${HEAD}
// uTexture — палитра 8×1: восемь цветов в одну строку, фильтр LINEAR (как у большинства текстур)

// Цвет номер i палитры (0..7)
vec3 paletteColor(int i) {
  float u = float(i) / 8.0;
  return texture(uTexture, vec2(u, 0.5)).rgb;
}
${PALETTE_MAIN}`,
  solution: `${HEAD}
// uTexture — палитра 8×1: восемь цветов в одну строку, фильтр LINEAR (как у большинства текстур)

// Цвет номер i палитры (0..7)
vec3 paletteColor(int i) {
  float u = (float(i) + 0.5) / 8.0;     // центр texel i: середина отрезка [i/8, (i+1)/8]
  return texture(uTexture, vec2(u, 0.5)).rgb;
}
${PALETTE_MAIN}`,
  tests: `
const PAL = ${JSON.stringify(PALETTE)};
const T = { uTexture: { image: ${JSON.stringify(PALETTE_IMG)}, filter: 'linear', wrap: 'repeat' } };
const q = (c) => Math.round(c * 255) / 255;   // в текстуре 8 бит на канал

it('каждая полоса — ровно свой цвет палитры, без примеси соседей', async () => {
  const img = await render({ size: [64, 16], textures: T });
  for (let i = 0; i < 8; i++) {
    const got = img.px(i * 8 + 4, 8);
    for (let ch = 0; ch < 3; ch++)
      expect(got[ch], 'полоса ' + i + ', канал ' + 'rgb'[ch] + ': ждали цвет texel ' + i).toBeCloseTo(q(PAL[i][ch]), 3);
  }
});
it('полоса 0 не смешана с последним цветом (через край работает REPEAT)', async () => {
  const img = await render({ size: [64, 16], textures: T });
  expect(img.px(2, 8)[2], 'синий канал полосы 0: у красного он 0.1, у белого (texel 7) 0.95').toBeCloseTo(q(0.1), 3);
});
it('и с фильтром NEAREST, и с CLAMP_TO_EDGE — то же самое', async () => {
  const img = await render({ size: [64, 16], textures: { uTexture: { ...T.uTexture, filter: 'nearest', wrap: 'clamp' } } });
  for (let i = 0; i < 8; i++) expect(img.px(i * 8 + 4, 8)[0], 'полоса ' + i).toBeCloseTo(q(PAL[i][0]), 3);
});
`,
  hints: [
    'Где лежит texel `i` палитры шириной 8? Он занимает отрезок `u` от `i/8` до `(i+1)/8`. А куда указывает `float(i) / 8.0`?',
    '`i/8` — **граница** между texel `i − 1` и `i`. LINEAR на границе смешивает их пополам. Нужен центр отрезка.',
    '`float u = (float(i) + 0.5) / 8.0;` — или вообще без фильтрации: `texelFetch(uTexture, ivec2(i, 0), 0).rgb`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что видно',
        text: 'Полоса 1 должна быть оранжевой `(0.95, 0.55, 0.10)`, а получается смесь красного и оранжевого `(0.925, 0.33, 0.10)`. Полоса 0 — смесь красного с **белым** из конца палитры: левее нулевого texel фильтр через REPEAT берёт последний.',
      },
      {
        title: 'Где центр texel',
        text: 'Texel `i` текстуры шириной `w` занимает `u` от `i/w` до `(i+1)/w`, его центр — `(i + 0.5)/w`. LINEAR возвращает «чистый» цвет texel только в центре; на границе `i/w` — среднее двух соседей. Это тот же сдвиг на полпикселя, что у `gl_FragCoord` (урок 01): центр пикселя `x + 0.5`.',
        code: `float u = (float(i) + 0.5) / 8.0;`,
      },
      {
        title: 'Или без фильтра',
        text: '`texelFetch(uTexture, ivec2(i, 0), 0)` берёт texel по целому номеру (последний аргумент — уровень mipmap): ни фильтрации, ни wrap. Для палитр, таблиц и данных в текстуре это надёжнее: ошибиться в половинке нельзя.',
        code: `return texelFetch(uTexture, ivec2(i, 0), 0).rgb;`,
      },
    ],
    mistakes: [
      '`float(i) / 7.0` — центр первого и последнего texel не попадёт: при `i = 7` выйдет `u = 1`, ровно правый край (снова смесь с texel 0 через REPEAT).',
      'Включить NEAREST вместо исправления координаты: на границе `i/8` NEAREST берёт то один, то другой texel в зависимости от округления — повезёт не на каждой карте.',
    ],
  },
});

// 3. MIRRORED_REPEAT руками
const MIRROR_MAIN = `
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 st = (uv - 0.5) * 3.0 + 0.5;    // от −1 до 2: картинка в центре и по копии с каждой стороны
  fragColor = texture(uTexture, mirror(st));
}
`;
const MIRROR_SOL = `${HEAD}
// uTexture — с CLAMP_TO_EDGE: за краем повторяется крайний texel. Зеркальный повтор делаем сами.

// st — любое число; вернуть точку внутри 0..1, как MIRRORED_REPEAT:
// 0..1 — как есть, 1..2 — задом наперёд, 2..3 — снова прямо, −1..0 — задом наперёд…
vec2 mirror(vec2 st) {
  vec2 m = mod(st, 2.0);          // период — две копии: прямая и отражённая, m в 0..2
  return 1.0 - abs(m - 1.0);      // 0..1 — как есть, 1..2 — обратно от 1 к 0
}
${MIRROR_MAIN}`;

export const mirrorTask = exercise({
  id: 'glsl-tex-mirror',
  title: 'Зеркальный повтор без MIRRORED_REPEAT',
  level: 'M',
  env: 'glsl',
  aspect: 1,
  textures: { uTexture: { image: 'grid', wrap: 'clamp' } },
  starter: `${HEAD}
// uTexture — с CLAMP_TO_EDGE: за краем повторяется крайний texel. Зеркальный повтор делаем сами.

// st — любое число; вернуть точку внутри 0..1, как MIRRORED_REPEAT:
// 0..1 — как есть, 1..2 — задом наперёд, 2..3 — снова прямо, −1..0 — задом наперёд…
vec2 mirror(vec2 st) {
  return st;
}
${MIRROR_MAIN}`,
  solution: MIRROR_SOL,
  tests: `
// эталон — тот же шейдер без своего зеркала, но с аппаратным MIRRORED_REPEAT
const HW = ${JSON.stringify(MIRROR_SOL)}.replace(/vec2 mirror\\(vec2 st\\) \\{[\\s\\S]*?\\n\\}/, 'vec2 mirror(vec2 st) { return st; }');
const img4 = (x, y) => [x / 3, y / 3, (x + 2 * y) / 9, 1];   // 4×4, несимметричная: видно любое отражение
const mine = (filter) => ({ uTexture: { image: img4, size: [4, 4], filter, wrap: 'clamp' } });
const hw = (filter) => ({ uTexture: { image: img4, size: [4, 4], filter, wrap: 'mirror' } });

it('центральная копия (st от 0 до 1) не тронута', async () => {
  const a = await render({ size: [32, 32], textures: mine('nearest') });
  const b = await renderSource(HW, { size: [32, 32], textures: hw('nearest') });
  for (const [x, y] of [[16, 16], [12, 20], [20, 12]]) expect(a.px(x, y), 'пиксель ' + x + ', ' + y).toEqual(b.px(x, y));
});
it('справа и сверху (st от 1 до 2) — отражение, а не крайний texel и не повтор', async () => {
  const o = { size: [32, 32] };
  const a = await render({ ...o, textures: mine('nearest') });
  const b = await renderSource(HW, { ...o, textures: hw('nearest') });
  // st.x = 1.2 → отражённая точка 0.8 (texel 3), st.x = 1.9 → 0.1 (texel 0)
  expect(a.px(23, 16)[0], 'st.x ≈ 1.2: ждали texel 3 (r = 1)').toBeCloseTo(b.px(23, 16)[0], 5);
  expect(a.px(31, 16)[0], 'st.x ≈ 1.95: ждали texel 0 (r = 0) — у края отражённой копии').toBeCloseTo(b.px(31, 16)[0], 5);
  expect(a.px(16, 31)[1], 'сверху: st.y ≈ 1.95 → texel 0 по y').toBeCloseTo(b.px(16, 31)[1], 5);
});
it('слева и снизу (st < 0) — тоже отражение', async () => {
  const a = await render({ size: [32, 32], textures: mine('nearest') });
  const b = await renderSource(HW, { size: [32, 32], textures: hw('nearest') });
  expect(a.px(0, 16)[0], 'st.x ≈ −0.95 → 0.95 (texel 3)').toBeCloseTo(b.px(0, 16)[0], 5);
  expect(a.px(16, 2)[1], 'st.y ≈ −0.8 → 0.8').toBeCloseTo(b.px(16, 2)[1], 5);
});
it('совпадает с аппаратным MIRRORED_REPEAT целиком (NEAREST и LINEAR, два размера)', async () => {
  for (const size of [[32, 32], [64, 32]]) for (const f of ['nearest', 'linear']) {
    const a = await render({ size, textures: mine(f) });
    const b = await renderSource(HW, { size, textures: hw(f) });
    expect(diff(a, b), size.join('×') + ', ' + f).toBeLessThan(2e-3);
  }
});
`,
  hints: [
    'Узор повторяется с периодом **2**: прямая копия, отражённая, снова прямая. Сначала сведи `st` в один период: `mod(st, 2.0)` даёт 0..2 (и для отрицательных тоже).',
    'Теперь из 0..2 нужно «туда и обратно»: 0 → 0, 0.5 → 0.5, 1 → 1, 1.5 → 0.5, 2 → 0. Это «домик» — подумай про `abs(m − 1.0)`.',
    '`return 1.0 - abs(mod(st, 2.0) - 1.0);`',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Период — две копии',
        text: 'MIRRORED_REPEAT: на 0..1 картинка прямо, на 1..2 — в зеркале, на 2..3 снова прямо. Значит, узор повторяется через 2. `mod(st, 2.0)` в GLSL — это `st − 2·floor(st/2)`: для −0.2 даёт 1.8, а не −0.2 (в отличие от `%` в JavaScript).',
        code: `vec2 m = mod(st, 2.0);   // 0..2`,
      },
      {
        title: '«Домик»',
        text: '`abs(m − 1)` идёт 1 → 0 → 1 на отрезке 0..2, а `1 − abs(m − 1)` — 0 → 1 → 0. Проверка: `st = 1.2` → `m = 1.2` → `1 − 0.2 = 0.8`; `st = −0.2` → `m = 1.8` → `1 − 0.8 = 0.2`: левее нуля — отражение.',
        code: `return 1.0 - abs(m - 1.0);`,
      },
      {
        title: 'Почему здесь нет шва, а у fract будет',
        text: 'Функция «домик» непрерывна: в точках отражения соседние пиксели получают близкие `st`. Поэтому GPU оценивает размер пикселя на текстуре правильно, и mipmap выбирается верно. У `fract` на стыке скачок от 0.99 к 0.01 — это даст линию (задача про шов ниже).',
      },
    ],
    mistakes: [
      '`fract(st)` — это REPEAT, а не зеркало: справа будет та же картинка прямо.',
      '`abs(st)` — отражение только около нуля; после 1 картинка не отражается обратно.',
      '`mod(st, 1.0)` и попытка «перевернуть нечётные» через `floor` — можно, но длиннее, и легко ошибиться со знаком у отрицательных.',
    ],
  },
});

// 4. LINEAR руками
const IMG4 = { width: 4, height: 4, pixels: [] as number[] };
for (let y = 0; y < 4; y++)
  for (let x = 0; x < 4; x++) IMG4.pixels.push(x / 3, y / 3, ((x * 3 + y * 5) % 4) / 3, 1);

const BILINEAR_HEAD = `${HEAD}
// uTexture — картинка 4×4 с фильтром NEAREST. Сгладим её сами — так же, как это делает LINEAR.

// texel по номеру; номер заворачивается по краям, как REPEAT
vec4 fetch(ivec2 i) {
  ivec2 size = textureSize(uTexture, 0);
  ivec2 w = ivec2(mod(vec2(i), vec2(size)));   // % у отрицательных int не определён — берём mod у float
  return texelFetch(uTexture, w, 0);
}
`;
const BILINEAR_MAIN = `
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  fragColor = bilinear(uv * 1.5 - 0.25);   // чуть больше одной копии: видно, как сглаживается шов на краю
}
`;
const BILINEAR_SOL = `${BILINEAR_HEAD}
vec4 bilinear(vec2 st) {
  vec2 size = vec2(textureSize(uTexture, 0));
  vec2 t = st * size - 0.5;        // в texel, центры texel — в целых числах
  ivec2 i = ivec2(floor(t));       // левый нижний из четырёх соседей
  vec2 f = fract(t);               // доля пути до правого и верхнего
  vec4 a = fetch(i);
  vec4 b = fetch(i + ivec2(1, 0));
  vec4 c = fetch(i + ivec2(0, 1));
  vec4 d = fetch(i + ivec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
${BILINEAR_MAIN}`;

export const bilinearTask = exercise({
  id: 'glsl-tex-bilinear',
  title: 'Билинейная фильтрация своими руками',
  level: 'M',
  env: 'glsl',
  pixels: [32, 32],
  textures: { uTexture: { image: IMG4, filter: 'nearest', wrap: 'repeat' } },
  starter: `${BILINEAR_HEAD}
vec4 bilinear(vec2 st) {
  vec2 size = vec2(textureSize(uTexture, 0));
  vec2 t = st * size;              // в единицах texel: texel i занимает [i, i + 1)
  ivec2 i = ivec2(floor(t));
  return fetch(i);                 // пока — один ближайший texel, как NEAREST
}
${BILINEAR_MAIN}`,
  solution: BILINEAR_SOL,
  tests: `
const IMG = ${JSON.stringify(IMG4)};
const T = { uTexture: { image: IMG, filter: 'nearest', wrap: 'repeat' } };
const q = (c) => Math.round(c * 255) / 255;
const tex = (x, y, ch) => { x = ((x % 4) + 4) % 4; y = ((y % 4) + 4) % 4; return q(IMG.pixels[(y * 4 + x) * 4 + ch]); };
// модель LINEAR на JS: те же формулы, что в спецификации OpenGL ES
const model = (s, t, ch) => {
  const u = s * 4 - 0.5, v = t * 4 - 0.5;
  const i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j;
  const lerp = (a, b, k) => a + (b - a) * k;
  return lerp(lerp(tex(i, j, ch), tex(i + 1, j, ch), fx), lerp(tex(i, j + 1, ch), tex(i + 1, j + 1, ch), fx), fy);
};
const worst = (img) => {
  let w = 0, where = '';
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const s = ((x + 0.5) / 32) * 1.5 - 0.25, t = ((y + 0.5) / 32) * 1.5 - 0.25;
    for (let ch = 0; ch < 3; ch++) {
      const e = Math.abs(img.px(x, y)[ch] - model(s, t, ch));
      if (e > w) { w = e; where = 'пиксель (' + x + ', ' + y + '), канал ' + 'rgb'[ch] + ': ' + img.px(x, y)[ch].toFixed(4) + ', ждали ' + model(s, t, ch).toFixed(4); }
    }
  }
  return [w, where];
};

it('каждый пиксель — как LINEAR по формуле спецификации (четыре соседа, доли от центров texel)', async () => {
  const img = await render({ size: [32, 32], textures: T });
  const [w, where] = worst(img);
  expect(w, 'худшее отличие от LINEAR: ' + where).toBeLessThan(1e-4);
});
it('на краях (st < 0 и > 1) соседи берутся с другой стороны картинки — шва нет', async () => {
  const img = await render({ size: [32, 32], textures: T });
  // пиксель 0: st ≈ −0.23 — между texel 3 (слева, через край) и texel 0
  const s = (0.5 / 32) * 1.5 - 0.25;
  expect(img.px(0, 16)[0]).toBeCloseTo(model(s, (16.5 / 32) * 1.5 - 0.25, 0), 4);
});
it('итог близок к аппаратному LINEAR (у него доли округлены, поэтому допуск 0.01)', async () => {
  const HW = '#version 300 es\\nprecision highp float;\\nuniform vec2 uResolution;\\nuniform sampler2D uTexture;\\nout vec4 fragColor;\\nvoid main() { fragColor = texture(uTexture, gl_FragCoord.xy / uResolution * 1.5 - 0.25); }';
  const a = await render({ size: [32, 32], textures: T });
  const b = await renderSource(HW, { size: [32, 32], textures: { uTexture: { image: IMG, filter: 'linear', wrap: 'repeat' } } });
  expect(diff(a, b)).toBeLessThan(0.01);
});
`,
  hints: [
    'LINEAR смешивает **четыре** texel, центры которых окружают точку. Центр texel `i` — в `i + 0.5` (в единицах texel). Сдвинь координату на полtexel: `t = st·size − 0.5` — теперь центры в целых числах.',
    'Левый нижний сосед — `floor(t)`, доли — `fract(t)`. Остальные три — `+ (1, 0)`, `+ (0, 1)`, `+ (1, 1)`.',
    '`return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);` — как в value noise урока 10, только вместо хеша в углах — texel.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Центры texel — в целых',
        text: 'Texel `i` занимает отрезок `[i, i+1)` в единицах texel, его центр — `i + 0.5`. Вычтем 0.5: центры станут целыми, и точка `t` окажется между центрами `floor(t)` и `floor(t) + 1`. Без этого сдвига картинка уедет на полtexel вправо-вверх.',
        code: `vec2 t = st * size - 0.5;
ivec2 i = ivec2(floor(t));
vec2 f = fract(t);`,
      },
      {
        title: 'Четыре соседа и веса',
        text: 'Смешиваем по x внизу и вверху, затем по y — билинейная интерполяция. Веса углов: `(1−fx)(1−fy)`, `fx(1−fy)`, `(1−fx)fy`, `fx·fy` — в сумме 1. Пример: `st = (0.25, 0.5)` на 4×4 → `t = (0.5, 1.5)`, `i = (0, 1)`, `f = (0.5, 0.5)`: поровну четыре texel.',
        code: `vec4 a = fetch(i);
vec4 b = fetch(i + ivec2(1, 0));
vec4 c = fetch(i + ivec2(0, 1));
vec4 d = fetch(i + ivec2(1, 1));
return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);`,
      },
      {
        title: 'Зачем делать руками, если есть LINEAR',
        text: 'Аппаратный фильтр считает доли с ограниченной точностью (замер в Chrome на машине автора: между двумя texel ровно 257 разных значений — доли округлены до 1/256, отличие от точной формулы до 0.0011) и умеет только билинейно. Руками делают бикубическую фильтрацию (16 texel, мягче при сильном приближении), фильтруют float-текстуры там, где нет `OES_texture_float_linear`, и данные, которые смешивать нельзя (например, номера клеток).',
      },
    ],
    mistakes: [
      'Без `− 0.5`: картинка сдвинута на полtexel, а точно в центре texel цвет уже смешан с соседом.',
      '`i % size` для отрицательных `i`: в GLSL ES `%` с отрицательным операндом даёт неопределённый результат, а `texelFetch` за пределами текстуры — тоже. Поэтому в заготовке `mod` у float.',
      'Смешивать по `f` в обратном порядке (`mix(a, c, f.x)`) — оси перепутаны, узор повернётся.',
    ],
  },
});

// 5. 🐞 Шов при fract
const SEAM_START = `${HEAD}
uniform float uTiles;   // @range 1 6 3 — сколько копий по каждой оси

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = uv * uTiles;
  // Повторить картинку uTiles раз: дробная часть — место внутри своей копии.
  fragColor = texture(uTexture, fract(p));
}
`;
const SEAM_SOL = `${HEAD}
uniform float uTiles;   // @range 1 6 3 — сколько копий по каждой оси

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = uv * uTiles;
  // Повтор делает сам wrap REPEAT: координата непрерывна — производные верные, шва нет.
  fragColor = texture(uTexture, p);
}
`;

export const seamBug = exercise({
  id: 'glsl-tex-seam-bug',
  title: '🐞 Линии на стыках повторённой картинки',
  level: 'M',
  env: 'glsl',
  aspect: 1,
  starter: SEAM_START,
  solution: SEAM_SOL,
  tests: `
const REF = ${JSON.stringify(SEAM_SOL)};
const worst = (a, b) => {
  let w = 0, where = '';
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) for (let ch = 0; ch < 3; ch++) {
    const e = Math.abs(a.px(x, y)[ch] - b.px(x, y)[ch]);
    if (e > w) { w = e; where = 'пиксель (' + x + ', ' + y + ')'; }
  }
  return [w, where];
};

it('на стыках копий нет линий (3 копии на холсте 100×100: стыки у столбцов 33 и 66)', async () => {
  const o = { size: [100, 100], uniforms: { uTiles: 3 } };
  const [w, where] = worst(await render(o), await renderSource(REF, o));
  expect(w, 'худшее отличие от картинки без шва — ' + where + '. На стыке соседние пиксели получают координаты 0.99 и 0.01: GPU решает, что пиксель покрывает всю картинку, и берёт самый мелкий уровень mipmap').toBeLessThan(0.02);
});
it('и при дробном числе копий (2.5)', async () => {
  const o = { size: [100, 100], uniforms: { uTiles: 2.5 } };
  const [w, where] = worst(await render(o), await renderSource(REF, o));
  expect(w, where).toBeLessThan(0.02);
});
it('картинка повторяется: точки с разницей в одну копию одинаковые', async () => {
  const img = await render({ size: [96, 96], uniforms: { uTiles: 3 } });
  expect(diff(img, await renderSource(REF, { size: [96, 96], uniforms: { uTiles: 3 } }))).toBeLessThan(1e-3);
  for (let ch = 0; ch < 3; ch++) expect(img.px(10, 50)[ch]).toBeCloseTo(img.px(42, 50)[ch], 2);
});
`,
  hints: [
    'Включи под холстом фильтр `NEAREST` или `LINEAR` (без mipmaps) — линии пропадут. Значит, дело в выборе уровня mipmap. Как GPU узнаёт, какой уровень нужен?',
    'Уровень считается по разнице координат у соседних пикселей (производные `dFdx`, `dFdy`). На стыке `fract` прыгает с 0.99 на 0.01 — разница почти 1, «пиксель накрывает всю картинку».',
    'Повтор умеет сам wrap REPEAT: `texture(uTexture, p)` — координата непрерывная. Если wrap менять нельзя (кусок атласа), — `textureGrad(uTexture, fract(p), dFdx(p), dFdy(p))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Откуда линия',
        text: '`texture()` во фрагментном шейдере выбирает уровень mipmap по тому, насколько меняется координата между соседними пикселями: GPU считает пиксели квадратами 2×2 и берёт разности внутри квадрата. Если квадрат попал на стык, у левого пикселя `fract(p) = 0.99`, у правого `0.01`: разность −0.98, то есть «пиксель накрывает всю текстуру». λ = log₂(0.98 · 256) ≈ 8 — самый мелкий уровень 1×1, средний цвет всей картинки. Это и есть линия шириной в 1–2 пикселя.',
      },
      {
        title: 'Починка 1: пусть повторяет wrap',
        text: 'При wrap REPEAT текстура сама повторяется за 1. Координата `p` непрерывна, разности по соседям верные, линии нет.',
        code: `fragColor = texture(uTexture, p);`,
      },
      {
        title: 'Починка 2: дать производные явно',
        text: 'Когда `fract` нужен (картинка — кусок атласа, и REPEAT повторил бы весь атлас), уровень считают по непрерывной координате: `textureGrad` берёт производные из аргументов вместо вычисленных по соседям.',
        code: `fragColor = textureGrad(uTexture, fract(p), dFdx(p), dFdy(p));`,
      },
    ],
    mistakes: [
      '`textureLod(uTexture, fract(p), 0.0)` — линии пропадут, но уйдут mipmaps: вдали и при уменьшении появится рябь.',
      'Выключить mipmaps у текстуры — то же самое: шва нет, но при уменьшении мерцание.',
      'Чинить, «размывая» стык (`clamp(fract(p), 0.01, 0.99)`) — разность на стыке всё равно огромная.',
    ],
  },
});

// 6. Хроматическая аберрация
const CHROMA_SOL = `${HEAD}
uniform float uAmount;   // @range 0 0.2 0.06 — насколько разъезжаются каналы

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 d = uv - 0.5;       // от центра к пикселю: у края длиннее, в центре 0
  float r = texture(uTexture, uv + d * uAmount).r;   // красный — чуть дальше от центра
  float g = texture(uTexture, uv).g;                 // зелёный — на месте
  float b = texture(uTexture, uv - d * uAmount).b;   // синий — чуть ближе к центру
  fragColor = vec4(r, g, b, 1.0);
}
`;

export const chromaTask = exercise({
  id: 'glsl-tex-chroma',
  title: 'Хроматическая аберрация',
  level: 'M',
  env: 'glsl',
  aspect: 1,
  textures: { uTexture: { image: 'grid', wrap: 'clamp' } },
  starter: `${HEAD}
uniform float uAmount;   // @range 0 0.2 0.06 — насколько разъезжаются каналы

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 d = uv - 0.5;       // от центра к пикселю: у края длиннее, в центре 0
  // Красный канал взять из точки uv + d·uAmount, зелёный — из uv, синий — из uv − d·uAmount.
  fragColor = texture(uTexture, uv);
}
`,
  solution: CHROMA_SOL,
  tests: `
const REF = ${JSON.stringify(CHROMA_SOL)};
// своя картинка 8×8: у каждого канала свой узор — перепутанные каналы или направление сразу видны
const img8 = (x, y) => [x / 7, y / 7, ((x * 5 + y * 3) % 8) / 7, 1];
const T = { uTexture: { image: img8, size: [8, 8], filter: 'linear', wrap: 'clamp' } };
const channelWorst = (a, b, ch) => {
  let w = 0;
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) w = Math.max(w, Math.abs(a.px(x, y)[ch] - b.px(x, y)[ch]));
  return w;
};

it('uAmount = 0 — картинка без изменений', async () => {
  const o = { size: [32, 32], uniforms: { uAmount: 0 }, textures: T };
  expect(diff(await render(o), await renderSource(REF, o))).toBeLessThan(1e-4);
});
it('каждый канал — из своей точки (красный дальше от центра, синий ближе)', async () => {
  for (const amount of [0.06, 0.2]) {
    const o = { size: [32, 32], uniforms: { uAmount: amount }, textures: T };
    const a = await render(o), b = await renderSource(REF, o);
    expect(channelWorst(a, b, 0), 'красный при uAmount = ' + amount + ': texture(uTexture, uv + d * uAmount).r').toBeLessThan(2e-3);
    expect(channelWorst(a, b, 1), 'зелёный при uAmount = ' + amount + ': на месте, из uv').toBeLessThan(2e-3);
    expect(channelWorst(a, b, 2), 'синий при uAmount = ' + amount + ': texture(uTexture, uv - d * uAmount).b').toBeLessThan(2e-3);
  }
});
it('с фото и mipmaps совпадает с решением', async () => {
  const o = { size: [48, 48], uniforms: { uAmount: 0.1 } };
  expect(diff(await render(o), await renderSource(REF, o))).toBeLessThan(1e-3);
});
`,
  hints: [
    'Три выборки вместо одной: `texture(uTexture, uv + d * uAmount)`, `texture(uTexture, uv)`, `texture(uTexture, uv - d * uAmount)`.',
    'Из каждой — свой канал: `.r`, `.g`, `.b`. Собери `vec4(r, g, b, 1.0)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что за эффект',
        text: 'Настоящая линза преломляет красный свет слабее синего: изображения в разных цветах получаются чуть разного размера, и у края кадра появляются цветные каёмки. В шейдере это три выборки картинки с разным «масштабом» вокруг центра.',
      },
      {
        title: 'Сдвиг вдоль радиуса',
        text: '`d = uv − 0.5` — вектор от центра, у края длиной до 0.71, в центре 0. Точка `uv + d·k` — то же направление, но дальше от центра: красная картинка как бы уменьшена, синяя (`uv − d·k`) увеличена. В центре сдвига нет, к краям он растёт — как у линзы.',
        code: `float r = texture(uTexture, uv + d * uAmount).r;
float g = texture(uTexture, uv).g;
float b = texture(uTexture, uv - d * uAmount).b;
fragColor = vec4(r, g, b, 1.0);`,
      },
    ],
    mistakes: [
      'Сдвигать на постоянный вектор (`uv + vec2(uAmount, 0)`) — это «RGB split» для глитча, а не аберрация: каёмки одинаковые по всему кадру.',
      'Брать `.rgb` из одной выборки и сдвигать всё — картинка просто сдвинется целиком.',
      'Забыть, что выборок стало три: в постпроцессинге на весь экран это втрое больше чтений текстуры (обычно всё равно дёшево).',
    ],
  },
});

// 7. 🔧 Глитч
const PCG = `
// PCG-хеш из урока 10: перемешивает биты 32-битного числа (совпадает на любой видеокарте)
uint pcg(uint v) {
  uint state = v * 747796405u + 2891336453u;
  uint word = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (word >> 22u) ^ word;
}
// случайное число 0..1 для клетки, в которой лежит p
float hash21(vec2 p) {
  uvec2 q = uvec2(ivec2(floor(p)));
  return float(pcg(q.x + pcg(q.y))) / 4294967295.0;
}`;
const GLITCH_HEAD = `#version 300 es
precision highp float;
precision highp int;

uniform vec2 uResolution;
uniform sampler2D uTexture;
uniform float uTime;
uniform float uBands;    // @range 3 40 12 1 — сколько полос по высоте
uniform float uAmount;   // @range 0 0.3 0.12 — наибольший сдвиг полосы
uniform float uChance;   // @range 0 1 0.35 — доля сдвинутых полос
uniform float uRate;     // @range 1 30 8 — смен узора в секунду
out vec4 fragColor;
${PCG}`;
const GLITCH_SOL = `${GLITCH_HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float band = floor(uv.y * uBands);                 // номер полосы
  float tick = floor(uTime * uRate);                 // номер «смены»: узор меняется uRate раз в секунду
  float shift = 0.0;
  if (hash21(vec2(band, tick)) < uChance)            // сдвинута ли эта полоса сейчас
    shift = (hash21(vec2(band, tick + 100.0)) - 0.5) * 2.0 * uAmount;   // от −uAmount до uAmount
  vec2 st = uv + vec2(shift, 0.0);
  vec2 split = vec2(shift * 0.5, 0.0);               // каналы разъезжаются на половину сдвига
  // производные — от непрерывной uv: иначе на границах полос GPU выберет не тот уровень mipmap
  vec2 dx = dFdx(uv), dy = dFdy(uv);
  float r = textureGrad(uTexture, st + split, dx, dy).r;
  float g = textureGrad(uTexture, st, dx, dy).g;
  float b = textureGrad(uTexture, st - split, dx, dy).b;
  fragColor = vec4(r, g, b, 1.0);
}
`;

export const glitchTask = exercise({
  id: 'glsl-tex-glitch',
  title: '🔧 Глитч: сдвинутые полосы и разъезд каналов',
  level: 'S',
  env: 'glsl',
  aspect: 1,
  starter: `${GLITCH_HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  // Твой код: полосы, сдвиг, разъезд каналов, выборка без линий на границах (условие — в тексте задачи)
  fragColor = texture(uTexture, uv);
}
`,
  solution: GLITCH_SOL,
  tests: `
const REF = ${JSON.stringify(GLITCH_SOL)};
const P = { uBands: 7, uAmount: 0.15, uChance: 0.5, uRate: 8 };
const worst = (a, b) => {
  let w = 0, where = '';
  for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) for (let ch = 0; ch < 3; ch++) {
    const e = Math.abs(a.px(x, y)[ch] - b.px(x, y)[ch]);
    if (e > w) { w = e; where = 'пиксель (' + x + ', ' + y + '), канал ' + 'rgb'[ch]; }
  }
  return [w, where];
};
const at = (uniforms) => ({ size: [64, 64], uniforms: { ...P, ...uniforms } });

it('uChance = 0 — ни одна полоса не сдвинута, картинка как есть', async () => {
  const o = at({ uTime: 1.3, uChance: 0 });
  expect(diff(await render(o), await renderSource(REF, o))).toBeLessThan(1e-3);
});
it('сдвинутые полосы и их сдвиг — как в условии (hash21 от (полоса, смена))', async () => {
  for (const uTime of [0.3, 1.3, 2.71]) {
    const o = at({ uTime });
    expect(diff(await render(o), await renderSource(REF, o)), 'uTime = ' + uTime).toBeLessThan(2e-3);
  }
});
it('узор держится 1/uRate секунды: при uRate = 8 моменты 0.13 и 0.24 — одна смена, 0.26 — другая', async () => {
  const a = await render(at({ uTime: 0.13 })), b = await render(at({ uTime: 0.24 })), c = await render(at({ uTime: 0.26 }));
  expect(diff(a, b), '0.13 и 0.24 — tick = 1 у обоих').toBeLessThan(1e-4);
  expect(diff(a, c), '0.26 — уже tick = 2, узор должен смениться').toBeGreaterThan(1e-3);
});
it('каналы разъезжаются на половину сдвига: красный — вперёд, синий — назад', async () => {
  const o = at({ uTime: 1.3, uChance: 1 });
  const a = await render(o), b = await renderSource(REF, o);
  const [w, where] = worst(a, b);
  expect(w, 'худшее отличие: ' + where).toBeLessThan(0.02);
});
it('на границах полос нет линий (выборка с производными от uv)', async () => {
  for (const uTime of [0.3, 2.71]) {
    const o = at({ uTime, uChance: 0.8 });
    const [w, where] = worst(await render(o), await renderSource(REF, o));
    expect(w, 'uTime = ' + uTime + ', ' + where + '. Если отличие на границе полосы — texture() берёт производные у соседей из другой полосы; нужна textureGrad с dFdx(uv), dFdy(uv)').toBeLessThan(0.02);
  }
});
`,
  hints: [
    'Номер полосы — `floor(uv.y * uBands)`, номер смены — `floor(uTime * uRate)`. Сдвинута ли полоса: `hash21(vec2(band, tick)) < uChance`.',
    'Величина: второе случайное число из **другой** клетки — `hash21(vec2(band, tick + 100.0))`, перевести из 0..1 в −uAmount..uAmount: `(h − 0.5) · 2 · uAmount`.',
    'Три выборки: красный из `st + (shift/2, 0)`, зелёный из `st`, синий из `st − (shift/2, 0)`, где `st = uv + (shift, 0)`.',
    'Линии на границах полос — та же история, что в задаче про шов: соседние пиксели квадрата 2×2 из разных полос дают огромную разность координат. `textureGrad(uTexture, точка, dFdx(uv), dFdy(uv))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Полосы и смены',
        text: 'Глитч — это «случайно», но детерминированно: у каждой пары (полоса, смена) своё число из хеша урока 10. `band = floor(uv.y·uBands)` — все пиксели полосы получают одно число; `tick = floor(uTime·uRate)` — узор держится `1/uRate` секунды, потом скачком меняется.',
        code: `float band = floor(uv.y * uBands);
float tick = floor(uTime * uRate);`,
      },
      {
        title: 'Сдвинуть или нет, и насколько',
        text: 'Первое число решает «да/нет» (`< uChance` — доля сдвинутых полос). Второе — из другой клетки решётки (`tick + 100`), иначе сдвиг был бы связан с «да/нет»: у сдвинутых полос `h < uChance`, и сдвиг всегда был бы в одну сторону.',
        code: `float shift = 0.0;
if (hash21(vec2(band, tick)) < uChance)
  shift = (hash21(vec2(band, tick + 100.0)) - 0.5) * 2.0 * uAmount;`,
      },
      {
        title: 'Разъезд каналов и выборка без линий',
        text: 'В сдвинутой полосе каналы берутся из трёх точек (RGB split). `texture()` выбрал бы уровень mipmap по разности координат внутри квадрата 2×2 — на границе полос там скачок на `shift`, и уровень стал бы грубым: тонкая линия вдоль границы. `textureGrad` берёт производные непрерывной `uv`.',
        code: `vec2 st = uv + vec2(shift, 0.0);
vec2 split = vec2(shift * 0.5, 0.0);
vec2 dx = dFdx(uv), dy = dFdy(uv);
float r = textureGrad(uTexture, st + split, dx, dy).r;
float g = textureGrad(uTexture, st, dx, dy).g;
float b = textureGrad(uTexture, st - split, dx, dy).b;`,
      },
    ],
    mistakes: [
      'Один хеш на «да/нет» и на величину — все сдвиги в одну сторону и малые.',
      '`hash21(vec2(band, uTime))` без `floor` по времени — внутри `hash21` всё равно `floor`, но узор меняется раз в секунду, а не `uRate` раз.',
      'Обычный `texture()` — на границах полос тонкие линии другого цвета (на большом экране при сильном уменьшении картинки заметнее).',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const centerQuiz = quiz({
  id: 'glsl-tex-center-quiz',
  level: 'M',
  question: 'Текстура 4×1: texel `0, 0.2, 0.6, 1` (красный канал), фильтр LINEAR. Что вернёт `texture(t, vec2(0.25, 0.5)).r`?',
  options: [
    { text: '0.4 — среднее texel 1 и 2', explain: 'Это было бы при `u = 0.5`: центры texel 1 и 2 — в `0.375` и `0.625`, ровно посередине между ними `0.5`.' },
    { text: '0.1 — среднее texel 0 и 1', correct: true, explain: 'Центры texel — в `(i + 0.5)/4`: 0.125, 0.375, 0.625, 0.875. Точка `0.25` ровно посередине между центрами texel 0 и 1: `(0 + 0.2)/2 = 0.1`. В единицах texel: `0.25·4 − 0.5 = 0.5` — `i = 0`, доля 0.5.' },
    { text: '0.2 — texel 1, потому что 0.25 = 1/4', explain: '`1/4` — левая **граница** texel 1, а не его центр. Чистый цвет texel LINEAR отдаёт только в центре.' },
    { text: '0 — texel 0', explain: 'Так ответит NEAREST при `u` чуть меньше 0.25; у LINEAR на этой границе — смесь.' },
  ],
});

export const memoryQuiz = quiz({
  id: 'glsl-tex-memory-quiz',
  level: 'M',
  question: 'Сколько видеопамяти займёт текстура 2048×2048 RGBA (8 бит на канал) с полным набором mipmaps?',
  options: [
    { text: '≈ 21.3 МиБ', correct: true, explain: 'Уровень 0: 2048·2048·4 байта = 16 МиБ. Каждый следующий в 4 раза меньше: 16 + 4 + 1 + 0.25 + … = 16·(1 + 1/4 + 1/16 + …) = 16·4/3 ≈ 21.3 МиБ. Файл PNG или JPEG на диске может весить 300 КБ — на GPU картинка распакована.' },
    { text: '16 МиБ', explain: 'Это только уровень 0. Mipmaps добавляют ещё треть.' },
    { text: '32 МиБ — mipmaps удваивают память', explain: 'Сумма уровней — геометрическая прогрессия со знаменателем 1/4: добавка 1/3, а не 1.' },
    { text: 'Столько же, сколько файл картинки', explain: 'PNG и JPEG сжаты для хранения; GPU их так читать не умеет и хранит texel несжатыми. Экономят память сжатые форматы GPU (ASTC, ETC2, BC — через KTX2/Basis).' },
  ],
});

export const vertexQuiz = quiz({
  id: 'glsl-tex-vertex-quiz',
  level: 'S',
  question: 'Вершинный шейдер поднимает вершины по карте высот: `pos.y += texture(uHeight, uv).r`. У `uHeight` есть mipmaps. Какой уровень прочитается?',
  options: [
    { text: 'Уровень 0 — самый подробный', correct: true, explain: 'Спецификация GLSL ES: уровень mipmap вычисляется неявно только во фрагментном шейдере, остальные стадии работают так, будто λ = 0. Нужен грубее (сгладить рельеф) — `textureLod(uHeight, uv, 2.0)`.' },
    { text: 'Уровень по расстоянию до камеры', explain: 'Сам по себе GPU расстояние не учитывает: во фрагментном уровень берётся из разницы координат у соседних пикселей, а в вершинном соседей нет.' },
    { text: 'Самый мелкий (1×1)', explain: 'Нет, наоборот — базовый уровень.' },
    { text: 'Ошибка компиляции: в вершинном шейдере texture() нельзя', explain: 'Можно: «Texture lookup functions are available in all shading stages» — так в спецификации. Это и есть vertex displacement.' },
  ],
});
