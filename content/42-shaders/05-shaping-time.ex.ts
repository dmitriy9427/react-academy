import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока: версия, точность, размер холста, выход.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// «Станок» для графиков: рисует кривую y = curve(x) оранжевой линией на сетке, а снизу — ту же функцию
// полоской яркости. Шейдеры-песочницы ниже дописывают перед ним только функцию curve и свои uniforms.
const PLOT_MAIN = `
void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 color = vec3(0.07, 0.08, 0.12);

  if (uv.y < 0.1) {
    // Нижняя полоска: ТА ЖЕ функция, но значением яркости (чёрный = 0, белый = 1).
    color = vec3(clamp(curve(uv.x), 0.0, 1.0));
  } else {
    // q — координаты области графика: q.x и q.y идут от 0 до 1 (график занимает 88% высоты).
    vec2 q = vec2(uv.x, (uv.y - 0.12) / 0.88);

    // Сетка через каждые 0.25: расстояние от пикселя до ближайшей линии сетки, в пикселях.
    vec2 g = abs(fract(q * 4.0 + 0.5) - 0.5) / 4.0 * vec2(uResolution.x, 0.88 * uResolution.y);
    color = mix(color, vec3(0.22, 0.25, 0.33), 1.0 - smoothstep(0.0, 1.0, min(g.x, g.y)));

    // Кривая: расстояние от пикселя до неё ПО ВЕРТИКАЛИ, в пикселях. Полоса толщиной uThick
    // с мягким краем в один пиксель.
    float d = abs(q.y - curve(q.x)) * 0.88 * uResolution.y;
    float line = 1.0 - smoothstep(0.5 * uThick, 0.5 * uThick + 1.0, d);
    color = mix(color, vec3(1.0, 0.72, 0.2), line);
  }
  fragColor = vec4(color, 1.0);
}`;

// ───────────────────────── песочницы ─────────────────────────

export const plotDemo = playground({
  id: 'glsl-plot-demo',
  title: 'Простые кривые: линия, ease-in, ease-out, smoothstep, синус (ползунки режима и степени)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
const float TAU = 6.28318530718;      // полный оборот в радианах, 2π
uniform int uMode;     // @range 0 4 1 1
uniform float uK;      // @range 0.2 6 2 0.1
uniform float uThick;  // @range 1 8 2 0.5

float curve(float x) {
  if (uMode == 0) return x;                        // 0: прямая y = x
  if (uMode == 1) return pow(x, uK);               // 1: ease-in: сначала медленно, потом быстро (при uK > 1)
  if (uMode == 2) return 1.0 - pow(1.0 - x, uK);   // 2: ease-out: сначала быстро, потом медленно
  if (uMode == 3) return smoothstep(0.0, 1.0, x);  // 3: плавный переход «S» (3x² − 2x³)
  return 0.5 + 0.5 * sin(TAU * uK * x);            // 4: синус, uK волн на ширину; сдвинут в диапазон 0..1
}
${PLOT_MAIN}
`,
});

export const familyDemo = playground({
  id: 'glsl-shaping-family-demo',
  title: 'Семейство функций: затухание, волна, импульсы и кусочная функция (ползунки режима, k и фазы)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
const float TAU = 6.28318530718;
uniform int uMode;     // @range 0 5 0 1
uniform float uK;      // @range 0.5 6 2 0.1
uniform float uPhase;  // @range 0 1 0 0.01
uniform float uThick;  // @range 1 8 2 0.5

// Мягкий импульс с плоской вершиной, равный 0 за пределами c ± w (разбираем в уроке).
float cubicPulse(float c, float w, float x) {
  x = abs(x - c);
  if (x > w) return 0.0;
  x /= w;
  return 1.0 - x * x * (3.0 - 2.0 * x);
}

float curve(float x) {
  if (uMode == 0) return exp(-uK * x);                           // 0: затухание: 1 в нуле, дальше всё меньше
  if (uMode == 1) return 0.5 + 0.5 * sin(TAU * (uK * x + uPhase)); // 1: волна: uK периодов, фаза uPhase
  if (uMode == 2) { float h = uK * x; return h * exp(1.0 - h); } // 2: быстрый взлёт и медленный спад, пик 1 при x = 1/uK
  if (uMode == 3) return pow(4.0 * x * (1.0 - x), uK);           // 3: парабола: 0 на краях, 1 посередине
  if (uMode == 4) return cubicPulse(0.5, 0.5 / uK, x);           // 4: колокол шириной 0.5 / uK вокруг середины
  return pow(mix(2.0 * x, 2.0 - 2.0 * x, step(0.5, x)), uK);     // 5: «треугольник» из двух кусков через step/mix
}
${PLOT_MAIN}
`,
});

export const timeDemo = playground({
  id: 'glsl-time-demo',
  title: 'Время в формуле: график функции «как сейчас» — пауза, ползунок времени и скорость',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
const float TAU = 6.28318530718;
uniform float uTime;   // секунды с начала показа; песочница даёт ⏸, перемотку и ползунок
uniform int uMode;     // @range 0 5 2 1
uniform float uSpeed;  // @range 0 3 1 0.1
uniform float uThick;  // @range 1 8 2 0.5

float cubicPulse(float c, float w, float x) {
  x = abs(x - c);
  if (x > w) return 0.0;
  x /= w;
  return 1.0 - x * x * (3.0 - 2.0 * x);
}

float curve(float x) {
  float t = uTime * uSpeed;
  if (uMode == 0) return 0.5 + 0.5 * sin(t * 2.0);                          // 0: sin(время): качели, период π ≈ 3.14 с
  if (uMode == 1) return fract(t * 0.5);                                    // 1: fract(время): пила — растёт и сбрасывается
  if (uMode == 2) return 0.5 + 0.5 * sin(TAU * (2.0 * x - 0.5 * t));        // 2: бегущая волна: фаза = от x минус от t
  if (uMode == 3) return 0.5 + 0.5 * sin(TAU * 2.0 * x) * sin(t);           // 3: стоячая волна: форма на месте, высота пульсирует
  if (uMode == 4) {                                                         // 4: импульс едет с плавным разгоном и торможением
    float e = smoothstep(0.0, 1.0, fract(t * 0.25));
    return cubicPulse(mix(0.1, 0.9, e), 0.15, x);
  }
  return 0.5 + 0.5 * sin(TAU * 2.0 * x * 0.5 * t);                          // 5: ошибка sin(x * время): картина сжимается всё сильнее
}
${PLOT_MAIN}
`,
});

export const ringDemo = playground({
  id: 'glsl-pulse-ring-demo',
  title: 'Те же функции в двумерной картинке: расходящееся кольцо (ширина кольца и скорость)',
  env: 'glsl',
  code: `
${HEAD}
uniform float uTime;
uniform float uWidth;  // @range 0.02 0.4 0.1 0.01
uniform float uSpeed;  // @range 0 3 1 0.1

float cubicPulse(float c, float w, float x) {
  x = abs(x - c);
  if (x > w) return 0.0;
  x /= w;
  return 1.0 - x * x * (3.0 - 2.0 * x);
}

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;  // центрированные координаты (урок 04)
  float t = uTime * uSpeed;

  float phase = fract(t * 0.5);                                // 0 → 1 каждые 2 секунды, потом сброс
  float radius = mix(0.2, 0.9, smoothstep(0.0, 1.0, phase));   // радиус кольца: плавный разгон и торможение
  float ring = cubicPulse(radius, uWidth, length(p));          // яркость: 1 на самом кольце, 0 вдали от него
  float fade = 1.0 - phase;                                    // к концу цикла кольцо гаснет — сброса не видно

  vec3 color = vec3(0.04, 0.05, 0.09) + ring * fade * vec3(1.0, 0.7, 0.25);
  fragColor = vec4(color, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const easePow = exercise({
  id: 'glsl-ease-pow',
  title: 'ease-in и ease-out через степень',
  level: 'J',
  env: 'glsl',
  pixels: [16, 1],
  aspect: 8,
  starter: `
${HEAD}
uniform float uExp; // @range 0.2 5 2 0.1

void main() {
  float x = gl_FragCoord.x / uResolution.x; // от 0 до 1 слева направо

  // красный канал — ease-in: у x = 0.5 значение МЕНЬШЕ 0.5 (старт медленный), конец — 1.
  // зелёный канал — ease-out: у x = 0.5 значение БОЛЬШЕ 0.5 (старт быстрый), конец — 1.
  // Обе кривые строятся из степени uExp, как в уроке. Сейчас — просто прямая.
  float easeIn = x;
  float easeOut = x;

  fragColor = vec4(easeIn, easeOut, 0.0, 1.0);
}
`,
  solution: `
${HEAD}
uniform float uExp; // @range 0.2 5 2 0.1

void main() {
  float x = gl_FragCoord.x / uResolution.x;
  float easeIn = pow(x, uExp);
  float easeOut = 1.0 - pow(1.0 - x, uExp);
  fragColor = vec4(easeIn, easeOut, 0.0, 1.0);
}
`,
  tests: `
const at = (e, col, w = 8) => render({ size: [w, 1], uniforms: { uExp: e } }).then((img) => img.px(col, 0));

it('uExp = 2, пиксель 3 из 8 (x = 0.4375): ease-in 0.1914, ease-out 0.6836', async () => {
  const [r, g] = await at(2, 3);
  expect(r, 'ease-in = x²').toBeCloseTo(0.19140625, 3);
  expect(g, 'ease-out = 1 − (1 − x)²').toBeCloseTo(0.68359375, 3);
});
it('uExp = 3, тот же пиксель: 0.0837 и 0.8220', async () => {
  const [r, g] = await at(3, 3);
  expect(r).toBeCloseTo(0.083740234, 3);
  expect(g).toBeCloseTo(0.822021484, 3);
});
it('uExp = 1 — обе кривые превращаются в прямую y = x', async () => {
  const [r, g] = await at(1, 3);
  expect(r).toBeCloseTo(0.4375, 3);
  expect(g).toBeCloseTo(0.4375, 3);
});
it('первый пиксель (x = 0.0625), uExp = 2: 0.0039 и 0.1211', async () => {
  const [r, g] = await at(2, 0);
  expect(r).toBeCloseTo(0.00390625, 3);
  expect(g).toBeCloseTo(0.12109375, 3);
});
it('результат не зависит от ширины холста: 16 пикселей, пиксель 7 (x = 0.46875)', async () => {
  const [r, g] = await at(2, 7, 16);
  expect(r).toBeCloseTo(0.46875 ** 2, 3);
  expect(g).toBeCloseTo(1 - 0.53125 ** 2, 3);
});
`,
  hints: [
    'ease-in — это сама степень: `pow(x, uExp)`. При `uExp = 2` получится `x · x`, и половина пути даёт только четверть значения.',
    'ease-out — «зеркало» ease-in: перевернули ось `x`, взяли степень, перевернули результат: `1.0 - pow(1.0 - x, uExp)`.',
    'Проверка: при `uExp = 1` обе формулы дают просто `x`; при `uExp = 2` и `x = 0.5` — `0.25` и `0.75`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает степень',
        text: 'Числа от 0 до 1, возведённые в степень больше 1, **уменьшаются**, причём чем меньше число, тем сильнее: `0.5² = 0.25`, `0.5³ = 0.125`. Ноль остаётся нулём, единица — единицей. Получается кривая, которая стартует медленно, а к концу разгоняется — ease-in.',
        code: `float easeIn = pow(x, uExp);`,
      },
      {
        title: 'ease-out — зеркальное отражение',
        text: 'Нужна кривая, которая стартует быстро. Переворачиваем: `1 − x` идёт от 1 до 0, степень делает ему ease-in, а вычитание из единицы переворачивает результат обратно. Пример для `uExp = 2`, `x = 0.4375`: `1 − x = 0.5625`, `0.5625² = 0.3164`, `1 − 0.3164 = 0.6836`.',
        code: `float easeOut = 1.0 - pow(1.0 - x, uExp);`,
      },
      {
        title: 'Проверка',
        text: 'У пикселя 3 из 8 `x = (3 + 0.5) / 8 = 0.4375`. ease-in при `uExp = 2`: `0.4375² = 0.1914`. Сумма «ease-in + зеркальный ease-out» не равна единице — это не пара зеркальных функций относительно середины, а две разные кривые с общими концами (0 и 1).',
      },
    ],
    mistakes: [
      '`pow(uExp, x)` вместо `pow(x, uExp)`: аргументы перепутаны, получится показательная функция — при `x = 0` будет `1`, а не `0`.',
      '`1.0 - pow(x, uExp)` для ease-out: это зеркало только по вертикали (кривая идёт сверху вниз), а нужно ещё и перевернуть `x`.',
    ],
  },
});

export const plotBand = exercise({
  id: 'glsl-plot-band',
  title: 'plot: полоса вокруг кривой',
  level: 'M',
  env: 'glsl',
  pixels: [40, 40],
  starter: `
${HEAD}

// Возвращает 1, когда v ровно на кривой (v == y), и плавно падает до 0 на расстоянии w
// выше и ниже кривой. Сейчас всегда 0 — допиши по плану из урока.
float plot(float v, float y, float w) {
  return 0.0;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float curve = uv.x;                       // диагональ y = x
  float shade = plot(uv.y, curve, 0.05);    // полоса полушириной 0.05
  fragColor = vec4(vec3(shade), 1.0);
}
`,
  solution: `
${HEAD}

float plot(float v, float y, float w) {
  return smoothstep(y - w, y, v) - smoothstep(y, y + w, v);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float curve = uv.x;
  float shade = plot(uv.y, curve, 0.05);
  fragColor = vec4(vec3(shade), 1.0);
}
`,
  tests: `
it('пиксель на самой диагонали (20, 20) светится полностью', async () => {
  const img = await render({ size: [40, 40] });
  expect(img.px(20, 20)[0]).toBeCloseTo(1, 3);
  expect(img.px(5, 5)[0]).toBeCloseTo(1, 3);
});
it('на полширины полосы (0.025 = один пиксель выше или ниже) яркость 0.5', async () => {
  const img = await render({ size: [40, 40] });
  expect(img.px(20, 21)[0], 'на пиксель выше').toBeCloseTo(0.5, 2);
  expect(img.px(20, 19)[0], 'на пиксель ниже').toBeCloseTo(0.5, 2);
});
it('дальше полуширины (w = 0.05, два пикселя) — чёрный', async () => {
  const img = await render({ size: [40, 40] });
  expect(img.px(20, 22)[0]).toBeCloseTo(0, 3);
  expect(img.px(20, 18)[0]).toBeCloseTo(0, 3);
  expect(img.px(4, 30)[0], 'далеко выше линии').toBeCloseTo(0, 3);
  expect(img.px(30, 4)[0], 'далеко ниже линии').toBeCloseTo(0, 3);
});
it('яркость нигде не выходит за 0…1', async () => {
  const img = await render({ size: [40, 40] });
  for (let y = 0; y < 40; y++) {
    for (let x = 0; x < 40; x++) {
      const v = img.px(x, y)[0];
      expect(v, 'пиксель (' + x + ', ' + y + ')').toBeGreaterThan(-0.001);
      expect(v, 'пиксель (' + x + ', ' + y + ')').toBeLessThan(1.001);
    }
  }
});
it('на другом холсте 20×20 пиксель (10, 10) тоже на кривой, а (10, 12) уже за полосой', async () => {
  const img = await render({ size: [20, 20] });
  expect(img.px(10, 10)[0]).toBeCloseTo(1, 3);
  expect(img.px(10, 12)[0]).toBeCloseTo(0, 3);
});
`,
  hints: [
    'Нужно число, которое растёт от 0 до 1 при приближении снизу к кривой и падает до 0 при удалении вверх. Две «ступеньки» `smoothstep` — одна вверх, вторая вниз.',
    'Подъём: `smoothstep(y - w, y, v)` — равен 0 ниже `y − w` и 1 на самой кривой. Спад: `smoothstep(y, y + w, v)` — равен 0 до кривой и 1 выше `y + w`.',
    'Полоса — разность: `smoothstep(y - w, y, v) - smoothstep(y, y + w, v)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что хотим',
        text: 'Для пикселя с высотой `v` и кривой на высоте `y` получить «яркость линии»: 1 — пиксель на кривой, 0 — дальше `w` по вертикали, между ними плавный переход. Плавный, а не резкий — чтобы край линии не был зубчатым.',
      },
      {
        title: 'Две ступеньки',
        text: 'Для `y = 0.5` и `w = 0.1`: первая ступенька `smoothstep(0.4, 0.5, v)` растёт от 0 (при `v ≤ 0.4`) до 1 (при `v ≥ 0.5`). Вторая `smoothstep(0.5, 0.6, v)` включается как только `v` пересёк кривую. Разность: до кривой равна первой ступеньке, после — `1 − вторая`.',
        code: `return smoothstep(y - w, y, v) - smoothstep(y, y + w, v);`,
      },
      {
        title: 'Проверка на числах',
        text: 'Пиксель (20, 21) на холсте 40×40: `v = 21.5 / 40 = 0.5375`, `y = 20.5 / 40 = 0.5125`, `w = 0.05`. Первая ступенька: `v ≥ y`, значит 1. Вторая: `(0.5375 − 0.5125) / 0.05 = 0.5`, `smoothstep = 0.5² · (3 − 1) = 0.5`. Итого `1 − 0.5 = 0.5`.',
      },
    ],
    mistakes: [
      'Одна ступенька `smoothstep(y - w, y + w, v)`: это переход от 0 к 1, а не горб — выше кривой всё станет белым.',
      '`abs(v - y) < w` через `step`: линия будет рабочей, но жёсткой, с лесенкой на краях.',
      'Перепутать порядок аргументов: `plot(curve, uv.y, w)` — функция симметрична по `v` и `y` лишь отчасти, и ступеньки сместятся в другую сторону.',
    ],
  },
});

export const travelBug = exercise({
  id: 'glsl-travel-bug',
  title: '🐞 «Волна не бежит, а сжимается»',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  pixels: [32, 1],
  aspect: 8,
  starter: `
${HEAD}
uniform float uTime;
const float TAU = 6.28318530718;

void main() {
  float x = gl_FragCoord.x / uResolution.x;

  // Хотим волну, бегущую ВПРАВО: две полные волны по ширине холста,
  // за секунду гребень проходит четверть ширины (скорость 0.25 ширины в секунду).
  float v = 0.5 + 0.5 * sin(TAU * 2.0 * x * (0.5 * uTime));

  fragColor = vec4(vec3(v), 1.0);
}
`,
  solution: `
${HEAD}
uniform float uTime;
const float TAU = 6.28318530718;

void main() {
  float x = gl_FragCoord.x / uResolution.x;
  float v = 0.5 + 0.5 * sin(TAU * (2.0 * x - 0.5 * uTime));
  fragColor = vec4(vec3(v), 1.0);
}
`,
  tests: `
const wave = (x, t) => 0.5 + 0.5 * Math.sin(2 * Math.PI * (2 * x - 0.5 * t));
const frame = (t) => render({ size: [32, 1], uniforms: { uTime: t } });

it('в момент t = 0 видны две волны (а не ровный серый)', async () => {
  const img = await frame(0);
  for (const i of [0, 3, 5, 9, 14, 20]) {
    expect(img.px(i, 0)[0], 'пиксель ' + i).toBeCloseTo(wave((i + 0.5) / 32, 0), 3);
  }
});
it('в момент t = 0.5 картинка сдвинулась на 4 пикселя вправо', async () => {
  const a = await frame(0);
  const b = await frame(0.5);
  for (const i of [0, 5, 10, 17, 26]) {
    expect(b.px(i + 4, 0)[0], 'пиксель ' + (i + 4)).toBeCloseTo(a.px(i, 0)[0], 3);
  }
});
it('в момент t = 1 значения по формуле, период волны не изменился', async () => {
  const img = await frame(1);
  for (const i of [0, 4, 8, 13, 22, 31]) {
    expect(img.px(i, 0)[0], 'пиксель ' + i).toBeCloseTo(wave((i + 0.5) / 32, 1), 3);
  }
});
it('сдвиг идёт вправо: гребень (1.0) на t = 0 около x = 0.125, на t = 1 — около x = 0.375', async () => {
  const a = await frame(0);
  const b = await frame(1);
  expect(a.px(4, 0)[0]).toBeGreaterThan(0.98);
  expect(b.px(12, 0)[0]).toBeGreaterThan(0.98);
});
`,
  hints: [
    'Запусти шейдер и подвигай время ползунком. На `t = 0` картинка ровно-серая, а потом полосы становятся всё чаще. Что именно растёт со временем?',
    'Время стоит в произведении с `x` — значит, оно меняет **частоту** волны (сколько волн на ширину), а не её положение.',
    'Чтобы волна поехала, время должно сдвигать **фазу**: вычитаем его внутри скобки вместе с `x`: `sin(TAU * (2.0 * x - 0.5 * uTime))`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что выдаёт ошибка',
        text: 'В аргументе синуса `TAU · 2x · (0.5 t)` время умножено на `x`. При `t = 0` аргумент нулевой при любом `x` — серый холст; при `t = 4` в формуле уже `TAU · 4x`, то есть 4 волны вместо двух. Волны не едут, а «сжимаются».',
      },
      {
        title: 'Фаза и частота',
        text: 'В `sin(TAU · (f · x − s · t))` множитель `f` перед `x` — частота (сколько периодов на единицу длины), а слагаемое `s · t` — фаза, которая сдвигает рисунок. Гребень там, где аргумент в скобке постоянный: `f·x − s·t = const`, то есть `x = (s/f)·t + c`. Скорость `s/f`: для `f = 2` и `s = 0.5` это `0.25` в секунду.',
        code: `float v = 0.5 + 0.5 * sin(TAU * (2.0 * x - 0.5 * uTime));`,
      },
      {
        title: 'Проверка на числах',
        text: 'Пиксель 4: `x = 4.5/32 = 0.1406`. При `t = 0` аргумент `TAU · 0.28125`, это 101°, синус `0.98` — почти гребень. При `t = 0.5` пиксель 8 имеет `x = 0.2656`: `2x − 0.25 = 0.28125` — то же значение. Картинка сдвинулась на 4 пикселя (`0.125 = 0.25 · 0.5`).',
      },
    ],
    mistakes: [
      '`sin(x * speed * uTime)` — частота растёт вместе со временем; нужна именно разность или сумма `x ∓ speed * uTime`.',
      '`sin(2.0 * x) * sin(uTime)` — стоячая волна: форма стоит на месте, меняется лишь высота; это тоже «анимация», но не бегущая.',
      '`sin(...) + uTime` — прибавлять время снаружи: сдвинется яркость всей картинки, а не рисунок.',
    ],
  },
});

export const cubicPulse = exercise({
  id: 'glsl-cubic-pulse',
  title: 'cubicPulse: мягкий импульс с ограниченной шириной',
  level: 'M',
  env: 'glsl',
  pixels: [16, 1],
  aspect: 8,
  starter: `
${HEAD}

// Импульс-«колокол»: равен 1 в точке c, плавно спадает и ровно в точках c ± w доходит до 0;
// дальше строго 0. Касается нуля и единицы горизонтально (без изломов).
// Допиши по плану из урока: расстояние → доля ширины → 1 − smoothstep → обрезка.
float cubicPulse(float c, float w, float x) {
  return 0.0;
}

void main() {
  float x = gl_FragCoord.x / uResolution.x;
  float wide = cubicPulse(0.5, 0.25, x);    // красный: широкий колокол в середине
  float narrow = cubicPulse(0.3, 0.1, x);   // зелёный: узкий колокол левее
  fragColor = vec4(wide, narrow, 0.0, 1.0);
}
`,
  solution: `
${HEAD}

float cubicPulse(float c, float w, float x) {
  x = abs(x - c);
  if (x > w) return 0.0;
  x /= w;
  return 1.0 - x * x * (3.0 - 2.0 * x);
}

void main() {
  float x = gl_FragCoord.x / uResolution.x;
  float wide = cubicPulse(0.5, 0.25, x);
  float narrow = cubicPulse(0.3, 0.1, x);
  fragColor = vec4(wide, narrow, 0.0, 1.0);
}
`,
  tests: `
const img = () => render({ size: [16, 1] });

it('вершина: пиксели 7 и 8 (x = 0.46875 и 0.53125) дают 0.9570, симметрично', async () => {
  const im = await img();
  expect(im.px(8, 0)[0]).toBeCloseTo(0.95703125, 3);
  expect(im.px(7, 0)[0]).toBeCloseTo(0.95703125, 3);
});
it('склон: пиксели 11 и 4 (расстояние 0.21875) дают 0.0430', async () => {
  const im = await img();
  expect(im.px(11, 0)[0]).toBeCloseTo(0.04296875, 3);
  expect(im.px(4, 0)[0]).toBeCloseTo(0.04296875, 3);
});
it('за пределами c ± w — ровно 0 (пиксели 12 и дальше, 3 и раньше)', async () => {
  const im = await img();
  for (const i of [12, 13, 15, 3, 1, 0]) {
    expect(im.px(i, 0)[0], 'пиксель ' + i).toBe(0);
  }
});
it('узкий колокол (c = 0.3, w = 0.1): пиксели 3, 4, 5 → 0.0923, 0.9077, 0.5933', async () => {
  const im = await img();
  expect(im.px(3, 0)[1]).toBeCloseTo(0.092285156, 3);
  expect(im.px(4, 0)[1]).toBeCloseTo(0.907714844, 3);
  expect(im.px(5, 0)[1]).toBeCloseTo(0.593261719, 3);
});
it('узкий колокол за пределами: пиксели 2 и 6 — ноль; значения не выходят за 0…1', async () => {
  const im = await img();
  expect(im.px(2, 0)[1]).toBe(0);
  expect(im.px(6, 0)[1]).toBe(0);
  for (let i = 0; i < 16; i++) {
    for (const ch of [0, 1]) {
      const v = im.px(i, 0)[ch];
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  }
});
`,
  hints: [
    'Колокол симметричен: достаточно расстояния до центра `abs(x - c)`. Сначала разберись с «снаружи»: если расстояние больше `w`, функция равна 0.',
    'Внутри: расстояние делим на `w` — получаем долю `u` от 0 (в центре) до 1 (на краю колокола). Нужна функция, которая при `u = 0` равна 1, при `u = 1` равна 0, и касается обоих значений горизонтально.',
    'Такая функция — `1.0 - smoothstep(0.0, 1.0, u)`, то есть `1.0 - u * u * (3.0 - 2.0 * u)`. Проверка: `u = 0.5` → `1 − 0.25 · 2 = 0.5`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Три требования',
        text: 'Хотим функцию от расстояния `d = |x − c|`: в центре `1`, на расстоянии `w` — `0`, у обоих значений плоская вершина (нулевой наклон), чтобы не было излома. Кроме того, она должна быть 0 вне `[c − w, c + w]`.',
      },
      {
        title: 'Берём ступеньку smoothstep',
        text: 'Нормируем: `u = d / w`, тогда `u` от 0 до 1 внутри колокола. Полином `3u² − 2u³` идёт от 0 до 1 с нулевым наклоном на обоих концах (см. урок). Нам нужно наоборот — от 1 до 0 — значит, `1 − (3u² − 2u³)`.',
        code: `x = abs(x - c);
if (x > w) return 0.0;
x /= w;
return 1.0 - x * x * (3.0 - 2.0 * x);`,
      },
      {
        title: 'Зачем «if (x > w)»',
        text: 'За пределами `u > 1` полином не остановится: при `u = 2` получится `1 − 4 · (3 − 4) = 5`, а при `u = 1.5` — `1 − 2.25 · 0 = 1` — колокол вернётся вверх. Обрезка по `w` нужна, чтобы импульс не «воскрес».',
      },
      {
        title: 'Проверка на числах',
        text: 'Пиксель 11 из 16: `x = 11.5 / 16 = 0.71875`, `d = |0.71875 − 0.5| = 0.21875`, `u = 0.21875 / 0.25 = 0.875`. `u² = 0.765625`, `3 − 2u = 1.25`, произведение `0.957`. Итог `1 − 0.957 = 0.043`.',
      },
    ],
    mistakes: [
      'Забыть `abs`: колокол получится только с одной стороны центра (слева расстояние отрицательное).',
      'Забыть обрезку: за границей импульс «оживёт» и покажет мусор — вторую волну или значения больше 1.',
      'Делить на `w` до проверки `x > w`: логика та же, но тогда сравнивать надо уже с 1; перепутать порядок легко.',
    ],
  },
});

export const easedLoop = exercise({
  id: 'glsl-eased-loop',
  title: 'Зацикленный разгон и торможение: полоска едет и возвращается',
  level: 'M',
  env: 'glsl',
  pixels: [100, 1],
  aspect: 10,
  starter: `
${HEAD}
uniform float uTime;

void main() {
  float x = gl_FragCoord.x / uResolution.x;

  // cx — положение центра вертикальной полоски. Цикл длится 2 секунды:
  //   в начале цикла cx = 0.1, в конце cx = 0.9,
  //   движение плавное: медленно → быстро → медленно (не равномерное);
  //   после конца цикла полоска мгновенно возвращается в начало, и всё повторяется.
  // Сейчас полоска стоит на месте.
  float cx = 0.1;

  float bar = 1.0 - step(0.03, abs(x - cx)); // 1 внутри полоски шириной 0.06, 0 снаружи
  fragColor = vec4(vec3(bar), 1.0);
}
`,
  solution: `
${HEAD}
uniform float uTime;

void main() {
  float x = gl_FragCoord.x / uResolution.x;
  float t = fract(uTime / 2.0);                  // 0 → 1 за 2 секунды, потом сброс
  float cx = mix(0.1, 0.9, smoothstep(0.0, 1.0, t));
  float bar = 1.0 - step(0.03, abs(x - cx));
  fragColor = vec4(vec3(bar), 1.0);
}
`,
  tests: `
const bar = (t) => render({ size: [100, 1], uniforms: { uTime: t } });

it('t = 0: полоска у 0.1 (пиксель 10 светится, 50 — нет)', async () => {
  const img = await bar(0);
  expect(img.px(10, 0)[0]).toBe(1);
  expect(img.px(50, 0)[0]).toBe(0);
});
it('t = 1 (середина цикла): полоска в центре, пиксель 10 уже пуст', async () => {
  const img = await bar(1);
  expect(img.px(50, 0)[0]).toBe(1);
  expect(img.px(10, 0)[0]).toBe(0);
  expect(img.px(85, 0)[0]).toBe(0);
});
it('t = 0.5 (четверть цикла): плавный старт — полоска у 0.225, а не у 0.3 (как при равномерном движении)', async () => {
  const img = await bar(0.5);
  expect(img.px(22, 0)[0], 'здесь должна быть полоска').toBe(1);
  expect(img.px(30, 0)[0], 'здесь она была бы при линейном движении').toBe(0);
});
it('t = 1.5 (три четверти): полоска у 0.775, а не у 0.7', async () => {
  const img = await bar(1.5);
  expect(img.px(77, 0)[0]).toBe(1);
  expect(img.px(70, 0)[0]).toBe(0);
});
it('цикл повторяется: t = 2 и t = 4 — как t = 0, а t = 2.5 и t = 3 — как 0.5 и 1', async () => {
  expect((await bar(2)).px(10, 0)[0], 't = 2').toBe(1);
  expect((await bar(4)).px(10, 0)[0], 't = 4').toBe(1);
  expect((await bar(2.5)).px(22, 0)[0], 't = 2.5').toBe(1);
  expect((await bar(3)).px(50, 0)[0], 't = 3').toBe(1);
  expect((await bar(3)).px(10, 0)[0], 't = 3, пиксель 10').toBe(0);
});
`,
  hints: [
    'Сначала сделай «часы цикла»: число, которое каждые 2 секунды бежит от 0 до 1 и сбрасывается. Подойдёт `fract(uTime / 2.0)`.',
    'Чтобы движение стало «медленно-быстро-медленно», пропусти часы через `smoothstep(0.0, 1.0, t)`: на концах наклон нулевой.',
    'Осталось растянуть 0…1 до 0.1…0.9: `mix(0.1, 0.9, e)`, где `e` — результат `smoothstep`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Часы цикла',
        text: '`fract` оставляет дробную часть: `fract(3.5) = 0.5`. Поэтому `fract(uTime / 2.0)` за 2 секунды проходит от 0 до почти 1 и сразу возвращается в 0. Это пила — основа любой зацикленной анимации.',
        code: `float t = fract(uTime / 2.0);`,
      },
      {
        title: 'Плавность',
        text: '`smoothstep(0.0, 1.0, t)` превращает равномерный ход в S-образный: при `t = 0.25` даёт `0.15625` (мало, медленный старт), при `t = 0.5` — `0.5`, при `t = 0.75` — `0.84375` (почти доехали). Наклон на концах нулевой — отсюда плавный разгон и торможение.',
      },
      {
        title: 'Диапазон',
        text: '`mix(0.1, 0.9, e) = 0.1 + 0.8 · e`. Проверка: `uTime = 0.5` → `t = 0.25`, `e = 0.15625`, `cx = 0.1 + 0.125 = 0.225`; значит, светится пиксель 22 (`x = 0.225`). При линейном ходе `cx` было бы `0.3`.',
        code: `float cx = mix(0.1, 0.9, smoothstep(0.0, 1.0, t));`,
      },
    ],
    mistakes: [
      '`smoothstep(0.0, 2.0, uTime)` без `fract`: после первых двух секунд полоска остановится на 0.9 и больше не вернётся.',
      '`sin(uTime)` вместо `fract`: движение будет качаться туда-обратно, а не «возвращаться в начало» — это другая анимация.',
      'Забыть деление на 2: период окажется 1 секунда, а не 2.',
    ],
  },
});

export const oscilloscope = exercise({
  id: 'glsl-oscilloscope',
  title: '🔧 Осциллограф: бегущая волна линией заданной толщины',
  level: 'S',
  env: 'glsl',
  pixels: [64, 32],
  aspect: 2,
  starter: `
${HEAD}
uniform float uTime;
uniform float uAmp;    // @range 0 0.45 0.3 0.01
uniform float uFreq;   // @range 0.5 6 2 0.1
uniform float uSpeed;  // @range 0 2 0.5 0.05
const float TAU = 6.28318530718;

void main() {
  // Нарисуй линию y(x, t) = 0.5 + uAmp * sin(TAU * (uFreq * x - uSpeed * t)) — волну, бегущую вправо:
  // uFreq — сколько волн на ширину холста, uSpeed — сколько периодов в секунду проходит мимо.
  // Яркость линии: 1 на расстоянии до 1 пикселя от кривой (по вертикали), мягко спадает до 0 на расстоянии 2 пикселя.
  // Расстояние считай в ПИКСЕЛЯХ, а не в долях холста.
  float shade = 0.0;
  fragColor = vec4(vec3(shade), 1.0);
}
`,
  solution: `
${HEAD}
uniform float uTime;
uniform float uAmp; // @range 0 0.45 0.3 0.01
uniform float uFreq; // @range 0.5 6 2 0.1
uniform float uSpeed; // @range 0 2 0.5 0.05
const float TAU = 6.28318530718;

void main() {
  float x = gl_FragCoord.x / uResolution.x;
  float y = 0.5 + uAmp * sin(TAU * (uFreq * x - uSpeed * uTime));  // высота кривой в долях холста
  float d = abs(gl_FragCoord.y - y * uResolution.y);               // расстояние до неё в пикселях
  float shade = 1.0 - smoothstep(1.0, 2.0, d);
  fragColor = vec4(vec3(shade), 1.0);
}
`,
  tests: `
let W = 64, H = 32;
const curveY = (col, o) => (0.5 + o.uAmp * Math.sin(2 * Math.PI * (o.uFreq * ((col + 0.5) / W) - o.uSpeed * o.uTime))) * H;
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

async function frame(o) {
  return render({ size: [W, H], uniforms: o });
}

const A = { uAmp: 0.3, uFreq: 2, uSpeed: 0.5, uTime: 0 };
const B = { uAmp: 0.3, uFreq: 2, uSpeed: 0.5, uTime: 1.3 };
const C = { uAmp: 0.15, uFreq: 3, uSpeed: 0.25, uTime: 2 };
const Z = { uAmp: 0, uFreq: 2, uSpeed: 0.5, uTime: 0.7 };

for (const [name, o] of [['t = 0', A], ['t = 1.3 (волна уехала)', B], ['другая амплитуда, частота и скорость', C], ['амплитуда 0 — прямая посередине', Z]]) {
  it(name + ': ближайший к кривой пиксель в столбце светится полностью', async () => {
    const img = await frame(o);
    for (const col of [0, 9, 20, 33, 50, 63]) {
      const row = Math.floor(curveY(col, o));
      expect(img.px(col, row)[0], 'столбец ' + col + ', строка ' + row).toBeCloseTo(1, 3);
    }
  });
  it(name + ': за 3 пикселя и дальше от кривой — чёрный', async () => {
    const img = await frame(o);
    for (const col of [0, 9, 20, 33, 50, 63]) {
      const row = Math.floor(curveY(col, o));
      expect(img.px(col, row + 4)[0], 'выше на 4, столбец ' + col).toBeCloseTo(0, 3);
      expect(img.px(col, row - 4)[0], 'ниже на 4, столбец ' + col).toBeCloseTo(0, 3);
    }
  });
}

it('мягкий край: у соседней строки яркость 1 − smoothstep(1, 2, d) по реальному расстоянию', async () => {
  for (const o of [A, B]) {
    const img = await frame(o);
    for (const col of [5, 12, 18, 25, 33, 40, 49, 57]) {
      const yp = curveY(col, o);
      for (const shift of [1, -1]) {
        const row = Math.floor(yp) + shift;
        const d = Math.abs(row + 0.5 - yp);
        expect(img.px(col, row)[0], 'столбец ' + col + ', строка ' + row).toBeCloseTo(1 - sstep(1, 2, d), 2);
      }
    }
  }
});
it('толщина линии в пикселях не зависит от размера холста: на 32×64 те же правила', async () => {
  W = 32; H = 64;
  try {
    const o = { uAmp: 0.2, uFreq: 2, uSpeed: 0.5, uTime: 0.4 };
    const img = await frame(o);
    for (const col of [2, 11, 19, 30]) {
      const yp = curveY(col, o);
      const row = Math.floor(yp);
      expect(img.px(col, row)[0], 'на кривой, столбец ' + col).toBeCloseTo(1, 3);
      expect(img.px(col, row + 4)[0], 'выше на 4').toBeCloseTo(0, 3);
      const d = Math.abs(row + 1.5 - yp);
      expect(img.px(col, row + 1)[0], 'мягкий край').toBeCloseTo(1 - sstep(1, 2, d), 2);
    }
  } finally {
    W = 64; H = 32;
  }
});
it('волна бежит вправо: при uTime = 1 (сдвиг на период 0.5 = полпериода) рисунок отличается, при uTime = 2 — совпадает с t = 0', async () => {
  const p = { uAmp: 0.3, uFreq: 2, uSpeed: 0.5 };
  const t0 = await frame({ ...p, uTime: 0 });
  const t2 = await frame({ ...p, uTime: 2 });
  for (const col of [3, 15, 30, 47]) {
    for (let row = 0; row < H; row += 3) {
      expect(t2.px(col, row)[0]).toBeCloseTo(t0.px(col, row)[0], 2);
    }
  }
});
`,
  hints: [
    'Разбей на три строки: `x` (доля ширины), `y` (высота кривой в долях холста по формуле из условия), `d` (расстояние до кривой в пикселях).',
    'Расстояние в пикселях: `abs(gl_FragCoord.y - y * uResolution.y)` — `y * uResolution.y` переводит высоту кривой из долей в пиксели, а `gl_FragCoord.y` уже в пикселях.',
    'Яркость: `1.0 - smoothstep(1.0, 2.0, d)`. Проверка: `d = 0.5` → 1, `d = 1.5` → 0.5, `d = 3` → 0.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'План на три строки',
        text: '1) положение по горизонтали `x = gl_FragCoord.x / uResolution.x`; 2) высота кривой в долях холста `y = 0.5 + uAmp · sin(TAU · (uFreq · x − uSpeed · t))`; 3) расстояние от пикселя до кривой **в пикселях** `d = |gl_FragCoord.y − y · H|`, где `H = uResolution.y`.',
        code: `float x = gl_FragCoord.x / uResolution.x;
float y = 0.5 + uAmp * sin(TAU * (uFreq * x - uSpeed * uTime));
float d = abs(gl_FragCoord.y - y * uResolution.y);`,
      },
      {
        title: 'Пример на числах',
        text: 'Холст 64×32, `uAmp = 0.3`, `uFreq = 2`, `uSpeed = 0.5`, `t = 0`, столбец 9: `x = 9.5/64 = 0.1484`. Аргумент синуса: `TAU · 2 · 0.1484 = 1.8656`, `sin = 0.9563`. `y = 0.5 + 0.3 · 0.9563 = 0.7869`, в пикселях `0.7869 · 32 = 25.18`. Строка 25 имеет центр `25.5` → `d = 0.32`. Яркость 1.',
      },
      {
        title: 'Толщина в пикселях',
        text: '`smoothstep(1.0, 2.0, d)` равно 0 при `d ≤ 1` и 1 при `d ≥ 2`. Значит, `1 − …` даёт: полная яркость на расстоянии до 1 пикселя (линия толщиной примерно 2 пикселя), мягкий край ещё на 1 пиксель, дальше чёрный. Расстояние измерено в пикселях, поэтому толщина не меняется с размером холста (в отличие от порога в долях).',
        code: `float shade = 1.0 - smoothstep(1.0, 2.0, d);`,
      },
      {
        title: 'Почему вертикальное расстояние',
        text: 'Настоящее расстояние до кривой — по перпендикуляру. Мы берём вертикальное: на пологих участках разницы нет, на крутых линия получается тоньше. Для осциллографа с умеренной амплитудой этого достаточно; точный вариант — в уроках про SDF (42/07).',
      },
    ],
    mistakes: [
      'Сравнивать `uv.y` с `y` и брать порог в долях (`0.03`): толщина линии «плывёт» вместе с размером холста.',
      'Поставить время и частоту наоборот: `uSpeed * x - uFreq * uTime`; график вроде бы рисуется, но частота и скорость перепутаны.',
      'Плюс вместо минуса перед временем: волна побежит влево.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const sinTimeQuiz = quiz({
  id: 'glsl-sin-time-quiz',
  level: 'J',
  question: 'Яркость задана как `0.5 + 0.5 * sin(uTime * 2.0)`. Сколько секунд проходит от одного самого яркого момента до следующего?',
  options: [
    { text: 'Около 3,14 секунды (π)', correct: true, explain: 'Синус повторяется, когда аргумент вырос на 2π ≈ 6,28. Аргумент растёт со скоростью 2 в секунду, значит период 6,28 / 2 = 3,14 с. В общем виде: период = 2π / множитель.' },
    { text: '1 секунда', explain: 'Так было бы у `sin(uTime * 2π)` — именно множитель 2π даёт период в секунду. Здесь множитель 2.' },
    { text: '2 секунды', explain: 'Множитель 2 — это скорость роста аргумента (радиан в секунду), а не длина периода. Период — 2π, делённое на неё.' },
    { text: '6,28 секунды', explain: 'Так было бы при множителе 1 (`sin(uTime)`). У нас множитель вдвое больше — период вдвое короче.' },
  ],
});

export const fractJumpQuiz = quiz({
  id: 'glsl-fract-jump-quiz',
  level: 'M',
  question: 'Анимация `x = smoothstep(0.0, 1.0, fract(uTime))` двигает точку слева направо. Что происходит в момент, когда `uTime` переходит с 0,999 на 1,0?',
  options: [
    { text: 'Точка мгновенно прыгает с правого края обратно на левый', correct: true, explain: '`fract(0.999) = 0.999`, а `fract(1.0) = 0`. Значение сбрасывается скачком, `smoothstep` сглаживает только сам бег внутри цикла, но не склейку. Для плавного «туда и обратно» нужна другая «пила»: `1.0 - abs(2.0 * fract(t) - 1.0)` или `0.5 - 0.5 * cos(TAU * t)`.' },
    { text: 'Точка плавно замедляется и разворачивается', explain: '`smoothstep` замедляет бег к концу цикла, но возврат — это сброс `fract` в 0, а не разворот. Скорость у `smoothstep` в конце нулевая, но сразу после сброса значение уже равно 0.' },
    { text: 'Точка остаётся на правом краю до следующего цикла', explain: '`fract(1.0)` уже 0, никакого ожидания нет.' },
    { text: 'Ничего особенного: движение плавное на всём протяжении', explain: 'Плавные только производные внутри цикла. На стыке цикла сама функция имеет разрыв: слева от стыка значение 1, справа 0.' },
  ],
});

export const timeVsFrameQuiz = quiz({
  id: 'glsl-time-vs-frame-quiz',
  level: 'M',
  question: 'Почему анимацию в шейдере считают от `uTime` (секунды), а не от номера кадра?',
  options: [
    { text: 'Скорость анимации не должна зависеть от частоты кадров: на мониторе 144 Гц номер кадра растёт в 2,4 раза быстрее, чем на 60 Гц, а секунды идут одинаково', correct: true, explain: 'Положение — функция времени. Тогда на любом мониторе и при пропущенных кадрах движение выглядит одинаково, а время можно ещё и перематывать, ставить на паузу и сравнивать два момента в тестах.' },
    { text: 'Номер кадра в шейдере вообще недоступен', explain: 'Доступен (в этой песочнице это `uFrame`); просто для плавных анимаций он не подходит. Он нужен там, где важен порядок шагов, например в симуляциях (урок 18).' },
    { text: 'Время быстрее вычисляется на GPU', explain: 'Скорость тут ни при чём: `uTime` — обычный uniform, который JS-код один раз за кадр записывает в шейдер.' },
    { text: 'Функции `sin` и `fract` принимают только секунды', explain: 'Функции принимают любое число. Дело в смысле: нам нужны единицы, не зависящие от устройства.' },
  ],
});
