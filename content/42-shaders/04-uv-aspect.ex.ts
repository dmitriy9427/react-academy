import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока: версия, точность, размер холста, выход.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях (ширина, высота)
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// ───────────────────────── песочницы ─────────────────────────

export const fragCoordDemo = playground({
  id: 'glsl-fragcoord-demo',
  title: 'gl_FragCoord и uv: наведи мышь на пиксель и сравни числа',
  env: 'glsl',
  pixels: [16, 8],
  code: `
${HEAD}
uniform bool uDomStyle; // @toggle false

void main() {
  // Центр текущего пикселя в пикселях холста. Начало (0, 0) — НИЗ слева.
  vec2 fc = gl_FragCoord.xy;

  // Доли холста: x слева направо от 0 до 1, y СНИЗУ ВВЕРХ от 0 до 1.
  vec2 uv = fc / uResolution;

  // Включи флажок: так выглядел бы uv, если бы ось y шла вниз, как в DOM и CSS.
  if (uDomStyle) uv.y = 1.0 - uv.y;

  // красный = uv.x, зелёный = uv.y. Наведи мышь на левый нижний пиксель:
  // gl_FragCoord = (0.5, 0.5), uv = (0.03125, 0.0625).
  fragColor = vec4(uv.x, uv.y, 0.0, 1.0);
}
`,
});

export const aspectDemo = playground({
  id: 'glsl-aspect-demo',
  title: 'Круг на широком холсте: четыре способа взять координаты (ползунок режима)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform int uMode; // @range 0 3 1 1

void main() {
  vec2 fc = gl_FragCoord.xy;
  vec2 p;

  if (uMode == 0) {
    // 0: «голый» uv, сдвинутый в -1..1 по обеим осям. Ширина и высота растянуты каждая в свои ±1.
    p = fc / uResolution * 2.0 - 1.0;
  } else if (uMode == 1) {
    // 1: делим на высоту. Один пиксель — одинаково и по x, и по y. y ∈ [-1, 1], x ∈ [-2, 2] на холсте 2:1.
    p = (2.0 * fc - uResolution) / uResolution.y;
  } else if (uMode == 2) {
    // 2: делим на МЕНЬШУЮ сторону (вписать): квадрат -1..1 целиком виден на любом холсте.
    p = (2.0 * fc - uResolution) / min(uResolution.x, uResolution.y);
  } else {
    // 3: делим на БОЛЬШУЮ сторону (заполнить): -1..1 по длинной стороне, по короткой — меньше.
    p = (2.0 * fc - uResolution) / max(uResolution.x, uResolution.y);
  }

  float r = length(p);
  float disc = 1.0 - step(0.6, r);                    // круг радиуса 0.6 вокруг центра
  float outside = step(1.0, max(abs(p.x), abs(p.y))); // 1 за пределами квадрата -1..1

  vec3 color = mix(vec3(0.16, 0.2, 0.32), vec3(0.05, 0.06, 0.1), outside); // тёмный фон вне квадрата
  color = mix(color, vec3(1.0, 0.7, 0.2), disc);
  fragColor = vec4(color, 1.0);
}
`,
});

export const mouseDemo = playground({
  id: 'glsl-mouse-coords-demo',
  title: 'Курсор в центрированных координатах: оранжевая точка идёт за мышью',
  env: 'glsl',
  code: `
${HEAD}
uniform vec2 uMouse;   // курсор в пикселях холста, (0, 0) — низ слева
uniform bool uBroken;  // @toggle false

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;

  // Курсор нужно перевести ТЕМ ЖЕ преобразованием, что и пиксель.
  vec2 m = (2.0 * uMouse - uResolution) / uResolution.y;
  if (uBroken) m = uMouse; // забыли перевести: пиксели смешали с единицами p — точка уезжает за экран

  float px = 2.0 / uResolution.y;                        // один пиксель в единицах p
  float axes = max(step(abs(p.x), px), step(abs(p.y), px)); // оси x и y толщиной в два пикселя
  float d = distance(p, m);
  float dotMask = 1.0 - step(0.12, d);                   // точка радиуса 0.12

  vec3 color = vec3(0.07, 0.08, 0.12);
  color = mix(color, vec3(0.5), axes);
  color = mix(color, vec3(1.0, 0.65, 0.15), dotMask);
  fragColor = vec4(color, 1.0);
}
`,
});

export const zoomDemo = playground({
  id: 'glsl-zoom-pan-demo',
  title: 'Zoom и pan: шахматка в «мировых» координатах (подведи мышь и меняй масштаб)',
  env: 'glsl',
  aspect: 2,
  code: `
${HEAD}
uniform vec2 uMouse;      // курсор в пикселях холста
uniform float uScale;     // @range 0.1 3 1 0.01
uniform vec2 uPan;        // @range -2 2 0 0.01
uniform bool uToCursor;   // @toggle true

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec2 m = (2.0 * uMouse - uResolution) / uResolution.y;

  // w — «мировая» точка, которую видит этот пиксель. uScale < 1 — приблизить, > 1 — отдалить.
  vec2 w = uToCursor
    ? m + (p - m) * uScale   // точка под курсором (p = m) остаётся на месте: w = m
    : p * uScale;            // масштаб вокруг центра холста
  w += uPan;                 // сдвиг — в мировых единицах, после масштаба

  vec2 cell = floor(w * 4.0);                      // клетки 0.25 × 0.25 мировых единиц
  float chess = mod(cell.x + cell.y, 2.0);         // 0 или 1
  vec3 color = mix(vec3(0.12, 0.16, 0.28), vec3(0.8, 0.85, 0.95), chess);

  float px = 2.0 / uResolution.y;
  color = mix(color, vec3(1.0, 0.3, 0.2), 1.0 - step(0.08 * uScale, distance(w, vec2(0.0)))); // красный мировой ноль
  float ring = 1.0 - step(px, abs(distance(p, m) - 0.06));                                  // кольцо у курсора
  color = mix(color, vec3(1.0, 0.8, 0.2), ring);
  fragColor = vec4(color, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const centeredCoords = exercise({
  id: 'glsl-centered-coords',
  title: 'Центрированные координаты: (0, 0) в середине холста',
  level: 'J',
  env: 'glsl',
  pixels: [16, 8],
  starter: `
${HEAD}

void main() {
  // Нужно получить p — «центрированные» координаты пикселя:
  //   (0, 0) — центр холста, по высоте p.y идёт от -1 (низ) до +1 (верх),
  //   по ширине тот же масштаб (1 единица = половина высоты холста).
  // Формула по шагам разобрана в уроке: (2 * gl_FragCoord.xy - uResolution) / uResolution.y.
  vec2 p = vec2(0.0);

  // Показываем p цветом: красный = p.x, зелёный = p.y. Отрицательные числа на экране
  // обрезаются до чёрного, но тест видит точные значения.
  fragColor = vec4(p, 0.0, 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  fragColor = vec4(p, 0.0, 1.0);
}
`,
  tests: `
it('16×8: левый нижний пиксель (-1.875, -0.875)', async () => {
  const [r, g] = (await render({ size: [16, 8] })).px(0, 0);
  expect(r).toBeCloseTo(-1.875, 4);
  expect(g).toBeCloseTo(-0.875, 4);
});
it('16×8: правый верхний пиксель (1.875, 0.875)', async () => {
  const [r, g] = (await render({ size: [16, 8] })).px(15, 7);
  expect(r).toBeCloseTo(1.875, 4);
  expect(g).toBeCloseTo(0.875, 4);
});
it('16×8: пиксель возле центра (0.125, 0.125)', async () => {
  const [r, g] = (await render({ size: [16, 8] })).px(8, 4);
  expect(r).toBeCloseTo(0.125, 4);
  expect(g).toBeCloseTo(0.125, 4);
});
it('8×8: углы по ±0.875, а на широком 32×8 ось x растёт до -3.875', async () => {
  const sq = await render({ size: [8, 8] });
  expect(sq.px(0, 0)[0]).toBeCloseTo(-0.875, 4);
  expect(sq.px(7, 7)[1]).toBeCloseTo(0.875, 4);
  const wide = await render({ size: [32, 8] });
  expect(wide.px(0, 3)[0]).toBeCloseTo(-3.875, 4);
  expect(wide.px(0, 3)[1]).toBeCloseTo(-0.125, 4);
});
`,
  hints: [
    'Сначала сдвиг: `gl_FragCoord.xy - 0.5 * uResolution` — это пиксели относительно центра, но ещё не доли.',
    'Делить нужно на одно число для обеих осей — на высоту `uResolution.y`, чтобы единица была одинаковой по x и по y.',
    'Удвоить, чтобы низ стал -1, а верх +1: `(2.0 * gl_FragCoord.xy - uResolution) / uResolution.y`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что хотим',
        text: 'Начало координат — в центре холста, а не в левом нижнем углу, и одна единица длины — одинаковая по горизонтали и по вертикали. Тогда формула круга `length(p) < r` рисует круг, а не эллипс.',
      },
      {
        title: 'Пример на пикселе (0, 0) холста 16×8',
        text: 'Центр пикселя — `gl_FragCoord = (0.5, 0.5)`. `2 · (0.5, 0.5) = (1, 1)`. Вычитаем размер холста: `(1, 1) − (16, 8) = (−15, −7)`. Делим на высоту 8: `(−15/8, −7/8) = (−1.875, −0.875)`.',
        code: `vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;`,
      },
      {
        title: 'Проверка крайних значений',
        text: 'Правый верхний пиксель `(15, 7)`: `fc = (15.5, 7.5)`, `2fc − res = (31 − 16, 15 − 8) = (15, 7)`, делим на 8: `(1.875, 0.875)`. Значения симметричны относительно нуля — центр холста действительно в нуле.',
      },
    ],
    mistakes: [
      'Делить на `uResolution` целиком (вектор): получится `(−1…1, −1…1)`, но пиксели станут разной формы — круг превратится в эллипс.',
      'Забыть двойку: `(gl_FragCoord.xy - uResolution) / uResolution.y` даёт диапазон «от −2 до 0» вместо «от −1 до +1».',
      'Вычесть `0.5` вместо `0.5 * uResolution`: сдвиг на пол-пикселя, а не на пол-холста.',
    ],
  },
});

export const ellipseBug = exercise({
  id: 'glsl-ellipse-bug',
  title: '🐞 «Круг стал эллипсом на широком холсте»',
  level: 'J',
  kind: 'bug',
  env: 'glsl',
  pixels: [40, 20],
  starter: `
${HEAD}

void main() {
  // Хотим белый круг радиуса 0.4 (в долях высоты холста) в центре; снаружи чёрный.
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 p = uv - 0.5;                         // центр холста — в нуле
  float inside = 1.0 - step(0.4, length(p));  // 1 внутри круга, 0 снаружи
  fragColor = vec4(vec3(inside), 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;
  float inside = 1.0 - step(0.4, length(p));
  fragColor = vec4(vec3(inside), 1.0);
}
`,
  tests: `
it('шейдер компилируется', async () => {
  const res = await compile();
  expect(res.ok, JSON.stringify(res.errors)).toBe(true);
});
it('40×20: радиус 8 пикселей — по горизонтали и по вертикали одинаково', async () => {
  const img = await render({ size: [40, 20] });
  expect(img.px(26, 10)[0], 'справа на 6 пикселей от центра — внутри').toBe(1);
  expect(img.px(29, 10)[0], 'справа на 9 пикселей — снаружи').toBe(0);
  expect(img.px(20, 17)[0], 'сверху на 7 пикселей — внутри').toBe(1);
  expect(img.px(20, 19)[0], 'сверху на 9 пикселей — снаружи').toBe(0);
});
it('60×20: круг не растянулся, радиус всё те же 8 пикселей', async () => {
  const img = await render({ size: [60, 20] });
  expect(img.px(37, 10)[0]).toBe(1);
  expect(img.px(39, 10)[0], 'на 9 пикселей правее центра — снаружи').toBe(0);
  expect(img.px(2, 10)[0]).toBe(0);
});
it('квадратный 20×20: круг касается почти краёв (радиус 8 из 10)', async () => {
  const img = await render({ size: [20, 20] });
  expect(img.px(10, 10)[0]).toBe(1);
  expect(img.px(17, 10)[0], 'на 7 пикселей — внутри').toBe(1);
  expect(img.px(19, 10)[0], 'на 9 — снаружи').toBe(0);
});
`,
  hints: [
    'Запусти шейдер на широком холсте и посмотри на форму. Почему на квадратном холсте всё правильно, а на широком — нет?',
    '`uv` меняется от 0 до 1 и по x, и по y, но ширина холста в пикселях больше высоты: шаг по x в `uv` короче шага по y.',
    'Нужны координаты, где один пиксель одинаков по обеим осям: центр вычитаем в пикселях, а делим на одно число — на высоту.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что видно',
        text: 'На холсте 40×20 `uv.x` проходит 40 пикселей, `uv.y` — 20. Радиус `0.4` в `uv` — это `0.4 · 40 = 16` пикселей по горизонтали и `0.4 · 20 = 8` по вертикали: эллипс 2:1.',
      },
      {
        title: 'Исправление',
        text: 'Одна и та же единица длины в пикселях по обеим осям — делим на одну величину, на высоту. Радиус `0.4` теперь `0.4 · 20 = 8` пикселей и вправо, и вверх.',
        code: `vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;`,
      },
      {
        title: 'Проверка на числах',
        text: 'Пиксель `(26, 10)`: `fc = (26.5, 10.5)`, до центра `(6.5, 0.5)` пикселей, `length ≈ 6.52`, то есть `6.52 / 20 = 0.326 < 0.4` — внутри. Пиксель `(29, 10)`: до центра `9.5`, `9.5 / 20 = 0.475 > 0.4` — снаружи.',
      },
    ],
    mistakes: [
      'Умножить `p.x` на `uResolution.x / uResolution.y` вручную в одном месте и забыть в другом — формулу лучше держать одну, в первой строке шейдера.',
      'Проверять только на квадратном холсте: там баг не виден (`uResolution.x = uResolution.y`).',
    ],
  },
});

export const fitSquare = exercise({
  id: 'glsl-fit-square',
  title: 'Вписать: квадрат, который целиком виден на любом холсте',
  level: 'M',
  env: 'glsl',
  pixels: [40, 20],
  starter: `
${HEAD}

void main() {
  // Задача: белый квадрат со стороной «половина короткой стороны холста» в центре; фон чёрный.
  // Координаты p должны идти от -1 до +1 вдоль КОРОТКОЙ стороны холста — на любом холсте,
  // и широком, и высоком (квадрат -1..1 целиком влезает). Квадрат: |p.x| < 0.5 и |p.y| < 0.5.
  float s = uResolution.y; // TODO: на что делить, чтобы это работало и на высоком холсте?
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / s;

  float inside = 0.0;      // TODO: 1 внутри квадрата, 0 снаружи
  fragColor = vec4(vec3(inside), 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  float s = min(uResolution.x, uResolution.y);
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / s;
  float inside = 1.0 - step(0.5, max(abs(p.x), abs(p.y)));
  fragColor = vec4(vec3(inside), 1.0);
}
`,
  tests: `
it('широкий 40×20: квадрат ±5 пикселей вокруг центра (20, 10)', async () => {
  const img = await render({ size: [40, 20] });
  expect(img.px(24, 10)[0], 'справа на 4 пикселя — внутри').toBe(1);
  expect(img.px(25, 10)[0], 'справа на 5 — граница, снаружи').toBe(0);
  expect(img.px(20, 14)[0], 'сверху на 4 — внутри').toBe(1);
  expect(img.px(20, 15)[0], 'сверху на 5 — снаружи').toBe(0);
  expect(img.px(24, 14)[0], 'угол квадрата (диагональ на 4 и 4) — внутри, это квадрат, а не круг').toBe(1);
});
it('высокий 20×40: квадрат всё те же ±5 пикселей вокруг (10, 20)', async () => {
  const img = await render({ size: [20, 40] });
  expect(img.px(10, 24)[0]).toBe(1);
  expect(img.px(10, 25)[0], 'сверху на 5 — снаружи').toBe(0);
  expect(img.px(14, 20)[0], 'справа на 4 — внутри').toBe(1);
  expect(img.px(15, 20)[0], 'справа на 5 — снаружи (деление на высоту дало бы ±10)').toBe(0);
});
it('квадратный 20×20 и пиксель далеко от центра', async () => {
  const img = await render({ size: [20, 20] });
  expect(img.px(10, 10)[0]).toBe(1);
  expect(img.px(1, 1)[0]).toBe(0);
});
`,
  hints: [
    'Нужно число, которое на широком холсте равно высоте, а на высоком — ширине: меньшая из двух сторон.',
    '`min(uResolution.x, uResolution.y)` — меньшая сторона.',
    'Квадрат со стороной 1: оба модуля меньше 0.5 — то же, что `max(abs(p.x), abs(p.y)) < 0.5`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Почему не просто «делить на высоту»',
        text: 'На широком холсте `y` ∈ [−1, 1] — это короткая сторона, и квадрат ±1 виден целиком. На высоком (20×40) короткая сторона — ширина, а деление на высоту даёт `x ∈ [−0.5, 0.5]`: левый и правый края срезают квадрат.',
      },
      {
        title: 'Выбираем делитель: min',
        text: 'Делитель — меньшая сторона: `s = min(uResolution.x, uResolution.y)`. Холст 40×20: `s = 20`, холст 20×40: `s = 20`. В обоих случаях короткая сторона занимает диапазон −1…+1.',
        code: `float s = min(uResolution.x, uResolution.y);
vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / s;`,
      },
      {
        title: 'Квадрат без ветвлений',
        text: 'Внутри квадрата оба `|p.x|` и `|p.y|` меньше 0.5 — то есть меньше 0.5 и большее из них. `step(0.5, m)` — 0 при `m < 0.5` и 1 иначе, поэтому внутри `1 − step(...)` равно 1. Пиксель (24, 10) на холсте 40×20: `p = ((49 − 40)/20, (21 − 20)/20) = (0.45, 0.05)`, `max = 0.45 < 0.5` — внутри.',
        code: `float inside = 1.0 - step(0.5, max(abs(p.x), abs(p.y)));`,
      },
    ],
    mistakes: [
      '`max` вместо `min` — «заполнить» (cover): на широком холсте квадрат ±1 не влезает по вертикали. Подходит для фона, но не для «вписать».',
      '`length(p) < 0.5` вместо `max(abs…)` — получится круг, а не квадрат (расстояние по диагонали больше).',
    ],
  },
});

export const gridRuler = exercise({
  id: 'glsl-grid-ruler',
  title: 'Сетка-линейка 10×10 для отладки',
  level: 'M',
  env: 'glsl',
  pixels: [50, 50],
  starter: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  // Нужно нарисовать сетку 10×10 клеток по всему холсту:
  // 1) cell — положение внутри клетки: fract(uv * 10.0), числа от 0 до 1;
  // 2) пиксель — линия, если ХОТЯ БЫ одна из двух координат cell меньше 0.2;
  // 3) линия — белая (1.0), остальное — тёмно-серое (0.1).
  float shade = 0.0;
  fragColor = vec4(vec3(shade), 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec2 cell = fract(uv * 10.0);
  float shade = any(lessThan(cell, vec2(0.2))) ? 1.0 : 0.1;
  fragColor = vec4(vec3(shade), 1.0);
}
`,
  tests: `
it('100×100: клетка 10 пикселей, линия — первые два пикселя клетки', async () => {
  const img = await render({ size: [100, 100] });
  expect(img.px(0, 5)[0], 'x = 0 — линия').toBeCloseTo(1, 4);
  expect(img.px(1, 5)[0], 'x = 1 — линия').toBeCloseTo(1, 4);
  expect(img.px(2, 5)[0], 'x = 2 — фон').toBeCloseTo(0.1, 4);
  expect(img.px(9, 5)[0], 'x = 9 — фон').toBeCloseTo(0.1, 4);
  expect(img.px(10, 5)[0], 'x = 10 — следующая линия').toBeCloseTo(1, 4);
});
it('100×100: горизонтальные линии на y = 0, 1, 10 и фон на y = 5', async () => {
  const img = await render({ size: [100, 100] });
  expect(img.px(5, 0)[0]).toBeCloseTo(1, 4);
  expect(img.px(5, 1)[0]).toBeCloseTo(1, 4);
  expect(img.px(5, 5)[0]).toBeCloseTo(0.1, 4);
  expect(img.px(5, 10)[0]).toBeCloseTo(1, 4);
});
it('50×50: клетка 5 пикселей, линия — один пиксель', async () => {
  const img = await render({ size: [50, 50] });
  expect(img.px(0, 2)[0]).toBeCloseTo(1, 4);
  expect(img.px(1, 2)[0]).toBeCloseTo(0.1, 4);
  expect(img.px(5, 2)[0]).toBeCloseTo(1, 4);
});
it('100×50: клетки прямоугольные 10×5 — сетка привязана к uv, а не к пикселям', async () => {
  const img = await render({ size: [100, 50] });
  expect(img.px(10, 2)[0], 'вертикальная линия через 10 пикселей').toBeCloseTo(1, 4);
  expect(img.px(5, 2)[0], 'x = 5, y = 2 — внутри клетки').toBeCloseTo(0.1, 4);
  expect(img.px(5, 5)[0], 'горизонтальная линия через 5 пикселей').toBeCloseTo(1, 4);
  expect(img.px(5, 6)[0]).toBeCloseTo(0.1, 4);
});
`,
  hints: [
    '`fract(x)` — дробная часть: `fract(2.35) = 0.35`. Умножив `uv` на 10, получаем «номер клетки целой частью, положение внутри клетки — дробной».',
    'Условие «хотя бы одна из двух координат меньше 0.2» — `any(lessThan(cell, vec2(0.2)))`: `lessThan` сравнивает покомпонентно, `any` берёт «или».',
    'Значение можно выбрать тернарным оператором: `условие ? 1.0 : 0.1`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает fract(uv * 10)',
        text: 'Холст по `uv` — от 0 до 1. Умножив на 10, получаем 0…10: целая часть — номер клетки, дробная — положение внутри неё. Пиксель с `uv.x = 0.37`: `uv.x · 10 = 3.7`, клетка №3, положение `0.7`.',
        code: `vec2 cell = fract(uv * 10.0);`,
      },
      {
        title: 'Линия — начало клетки',
        text: 'Линия там, где `cell` близко к 0: меньше `0.2`. На 100×100 клетка — 10 пикселей, значит линия — пиксели с `(x mod 10 + 0.5) / 10 < 0.2` → два первых пикселя (0 и 1). На 50×50 клетка — 5 пикселей, линия — `(x mod 5 + 0.5) / 5 < 0.2` → только первый.',
        code: `float shade = any(lessThan(cell, vec2(0.2))) ? 1.0 : 0.1;`,
      },
      {
        title: 'Почему толщина зависит от размера',
        text: 'Порог `0.2` — доля клетки, а не пикселей. На большом холсте линии толще. Постоянную толщину в пикселях даст `fwidth` — приём из урока про сглаживание (42/08).',
      },
    ],
    mistakes: [
      '`cell.x < 0.2 && cell.y < 0.2` — линии станут точками на пересечениях: нужно «или» (хотя бы одна), а не «и».',
      '`fract(uv) * 10.0` вместо `fract(uv * 10.0)`: сначала дробная часть (0…1), потом ×10 — клеток не будет, просто один градиент.',
    ],
  },
});

export const mouseCoords = exercise({
  id: 'glsl-mouse-coords',
  title: 'Курсор в тех же координатах: точка идёт за мышью',
  level: 'M',
  env: 'glsl',
  pixels: [40, 20],
  starter: `
${HEAD}
uniform vec2 uMouse; // курсор в пикселях холста, (0, 0) — низ слева

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;

  // m — курсор в тех же центрированных координатах, что и p. Перевести нужно тем же
  // преобразованием, которым получен p (а не брать uMouse как есть).
  vec2 m = vec2(0.0);

  // Белый круг радиуса 0.5 вокруг m, чёрный фон.
  float dotMask = 0.0;
  fragColor = vec4(vec3(dotMask), 1.0);
}
`,
  solution: `
${HEAD}
uniform vec2 uMouse;

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec2 m = (2.0 * uMouse - uResolution) / uResolution.y;
  float dotMask = 1.0 - step(0.5, distance(p, m));
  fragColor = vec4(vec3(dotMask), 1.0);
}
`,
  tests: `
const at = (m, size = [40, 20]) => render({ size, uniforms: { uMouse: m } });

it('курсор (30, 5) на 40×20: круг вокруг пикселя (30, 5), радиус 5 пикселей', async () => {
  const img = await at([30, 5]);
  expect(img.px(30, 5)[0], 'сам пиксель под курсором').toBe(1);
  expect(img.px(33, 5)[0], '3 пикселя правее — внутри').toBe(1);
  expect(img.px(30, 8)[0], '3 пикселя выше — внутри').toBe(1);
  expect(img.px(35, 5)[0], '5 пикселей правее — граница, снаружи').toBe(0);
  expect(img.px(30, 10)[0], '5 пикселей выше — снаружи').toBe(0);
});
it('курсор (10, 15): круг переехал в левую верхнюю часть', async () => {
  const img = await at([10, 15]);
  expect(img.px(10, 15)[0]).toBe(1);
  expect(img.px(10, 5)[0], '10 пикселей ниже — снаружи').toBe(0);
  expect(img.px(30, 5)[0], 'старое место точки пусто').toBe(0);
});
it('квадратный 20×20, курсор (5, 5): точка в левом нижнем углу, правый верхний пуст', async () => {
  const img = await at([5, 5], [20, 20]);
  expect(img.px(5, 5)[0]).toBe(1);
  expect(img.px(15, 15)[0]).toBe(0);
});
`,
  hints: [
    'Вспомни центрирование: пиксель превращается в `p` формулой `(2.0 * fc - uResolution) / uResolution.y`. Курсор — такая же точка холста в пикселях.',
    'Подставь вместо `gl_FragCoord.xy` значение `uMouse`: `m = (2.0 * uMouse - uResolution) / uResolution.y`.',
    'Круг вокруг `m`: расстояние `distance(p, m)` меньше `0.5` — внутри.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что за числа в uMouse',
        text: '`uMouse` — позиция курсора в **пикселях** холста, начало внизу слева — в тех же единицах, что и `gl_FragCoord.xy`. Но `p` — уже не пиксели, а центрированные единицы. Сравнивать `p` с `uMouse` напрямую — всё равно что вычитать метры из футов.',
      },
      {
        title: 'Тот же перевод',
        text: 'Курсор (30, 5) на холсте 40×20: `2 · (30, 5) = (60, 10)`, минус `(40, 20)` даёт `(20, −10)`, делим на 20: `m = (1, −0.5)`. Пиксель (30, 5) под курсором: `fc = (30.5, 5.5)`, `p = ((61 − 40)/20, (11 − 20)/20) = (1.05, −0.45)` — всего `0.07` от `m`.',
        code: `vec2 m = (2.0 * uMouse - uResolution) / uResolution.y;`,
      },
      {
        title: 'Круг',
        text: '`distance(p, m)` — расстояние между точками. Пиксель (35, 5): `p.x = (71 − 40)/20 = 1.55`, до `m.x = 1` — `0.55 > 0.5`, снаружи; пиксель (33, 5): `p.x = (67 − 40)/20 = 1.35`, до `m.x` — `0.35`, а по вертикали ещё `0.05`: расстояние около `0.35 < 0.5` — внутри.',
        code: `float dotMask = 1.0 - step(0.5, distance(p, m));`,
      },
    ],
    mistakes: [
      'Использовать `uMouse` как есть: тогда `m = (30, 5)` — далеко за пределами `p ∈ [−2, 2]`, точка не видна.',
      'Забыть, что `y` у `uMouse` тоже снизу: в JS `event.offsetY` идёт сверху, её переворачивают в JS до передачи в шейдер (песочница делает это сама).',
    ],
  },
});

export const zoomToCursor = exercise({
  id: 'glsl-zoom-to-cursor',
  title: '🔧 Zoom к точке под курсором',
  level: 'S',
  env: 'glsl',
  pixels: [16, 8],
  starter: `
${HEAD}
uniform vec2 uMouse;   // курсор в пикселях холста, (0, 0) — низ слева
uniform float uScale;  // @range 0.25 2 0.5 — 1 — как есть, 0.5 — приблизить в 2 раза, 2 — отдалить в 2 раза

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec2 m = (2.0 * uMouse - uResolution) / uResolution.y;

  // w — «мировая» точка, которую показывает этот пиксель. Сейчас масштаб никак не учтён.
  // Нужно: пиксель под курсором (p == m) видит ту же точку m при любом uScale,
  // а остальные точки отдаляются от m или приближаются к ней пропорционально uScale.
  vec2 w = p;

  // Показываем w цветом (красный = w.x, зелёный = w.y): так тест видит точные значения.
  fragColor = vec4(w, 0.0, 1.0);
}
`,
  solution: `
${HEAD}
uniform vec2 uMouse;
uniform float uScale; // @range 0.25 2 0.5

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uResolution) / uResolution.y;
  vec2 m = (2.0 * uMouse - uResolution) / uResolution.y;
  vec2 w = m + (p - m) * uScale;
  fragColor = vec4(w, 0.0, 1.0);
}
`,
  tests: `
const o = (scale) => ({ size: [16, 8], uniforms: { uMouse: [12.5, 6.5], uScale: scale } });

it('uScale = 1: ничего не меняется, w = p', async () => {
  const [r, g] = (await render(o(1))).px(8, 4);
  expect(r).toBeCloseTo(0.125, 4);
  expect(g).toBeCloseTo(0.125, 4);
});
it('uScale = 0.5: пиксель (8, 4) показывает (0.625, 0.375)', async () => {
  const [r, g] = (await render(o(0.5))).px(8, 4);
  expect(r).toBeCloseTo(0.625, 4);
  expect(g).toBeCloseTo(0.375, 4);
});
it('uScale = 2: тот же пиксель показывает (−0.875, −0.375)', async () => {
  const [r, g] = (await render(o(2))).px(8, 4);
  expect(r).toBeCloseTo(-0.875, 4);
  expect(g).toBeCloseTo(-0.375, 4);
});
it('пиксель под курсором (12, 6) видит m = (1.125, 0.625) при любом масштабе', async () => {
  for (const s of [0.25, 0.5, 1, 3]) {
    const [r, g] = (await render(o(s))).px(12, 6);
    expect(r, 'масштаб ' + s).toBeCloseTo(1.125, 4);
    expect(g, 'масштаб ' + s).toBeCloseTo(0.625, 4);
  }
});
it('угол (0, 0) при uScale = 0.5 показывает (−0.375, −0.125)', async () => {
  const [r, g] = (await render(o(0.5))).px(0, 0);
  expect(r).toBeCloseTo(-0.375, 4);
  expect(g).toBeCloseTo(-0.125, 4);
});
`,
  hints: [
    'Подумай, какая точка должна остаться на месте: та, что под курсором. Значит, масштабировать надо не вокруг нуля, а вокруг `m`.',
    'Три шага: сдвинуть так, чтобы `m` стала началом (`p - m`), умножить на масштаб, вернуть сдвиг назад (`+ m`).',
    'Итог: `w = m + (p - m) * uScale`. Проверка: при `p = m` получается `w = m` — независимо от `uScale`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Zoom — всегда вокруг какой-то точки',
        text: '`w = p * uScale` растягивает или сжимает плоскость относительно **нуля** (центра холста). Если хотим сохранить на месте другую точку `m`, надо временно сделать её нулём: вычесть `m`, масштабировать, добавить `m` обратно.',
      },
      {
        title: 'Формула и проверка',
        text: 'Курсор `m = (1.125, 0.625)`, пиксель `p = (0.125, 0.125)`, `uScale = 0.5`. `p − m = (−1, −0.5)`. Умножаем на 0.5: `(−0.5, −0.25)`. Добавляем `m`: `(0.625, 0.375)`. Для `uScale = 2`: `(−2, −1) + m = (−0.875, −0.375)`.',
        code: `vec2 w = m + (p - m) * uScale;`,
      },
      {
        title: 'Закрепляем: неподвижная точка',
        text: 'При `p = m` получаем `w = m + 0 · uScale = m` — для любого масштаба. Это и есть «zoom к курсору»: точка под курсором не уезжает, остальные «разъезжаются» от неё (при `uScale < 1`).',
      },
    ],
    mistakes: [
      'Написать `w = (p - m) * uScale` без `+ m`: точка под курсором «улетит» в ноль — получится масштаб вокруг курсора, но ещё и сдвиг картинки.',
      'Умножать `m * uScale`: масштабируется не расстояние до курсора, а сам курсор.',
      'Путать направление: `uScale < 1` — приближение (мировая область, видимая на экране, уменьшается).',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const fragCoordQuiz = quiz({
  id: 'glsl-fragcoord-quiz',
  level: 'J',
  question: 'Холст 8×4 пикселей. Чему равен `gl_FragCoord.xy` и `uv` у самого верхнего правого пикселя?',
  options: [
    { text: '`gl_FragCoord.xy = (7.5, 3.5)`, `uv = (0.9375, 0.875)`', correct: true, explain: 'Центры пикселей — на половинке: последний столбец 7 → 7.5, последняя строка 3 → 3.5. `7.5/8 = 0.9375`, `3.5/4 = 0.875`. Верхняя строка — это самый большой `y`, ось идёт снизу вверх.' },
    { text: '`gl_FragCoord.xy = (8, 4)`, `uv = (1, 1)`', explain: 'Целая сетка — это границы между пикселями; `gl_FragCoord` — центр пикселя, на полпикселя внутрь.' },
    { text: '`gl_FragCoord.xy = (7.5, 0.5)`, `uv = (0.9375, 0.125)`', explain: 'Так было бы, если бы `y` шёл сверху вниз, как в DOM. В GLSL начало внизу слева, верхняя строка — наибольший `y`.' },
    { text: '`gl_FragCoord.xy = (7, 3)`, `uv = (0.875, 0.75)`', explain: 'Это номера столбца и строки; `gl_FragCoord` добавляет по 0.5, чтобы попасть в центр пикселя.' },
  ],
});

export const aspectQuiz = quiz({
  id: 'glsl-aspect-quiz',
  level: 'M',
  question: 'Холст 16×8. `p = (2.0 * fc - uResolution) / uResolution.y`. Между какими значениями меняется `p.x`?',
  options: [
    { text: 'От −2 до 2 (чуть меньше по центрам пикселей: −1.875 … 1.875)', correct: true, explain: 'Делим на высоту 8, ширина 16 — вдвое больше, поэтому `x` проходит диапазон шириной 4, а `y` — шириной 2. Единица длины одинакова по обеим осям.' },
    { text: 'От −1 до 1, как и `p.y`', explain: 'Это было бы при делении на `uResolution` покомпонентно — тогда пиксели становятся неквадратными.' },
    { text: 'От 0 до 2', explain: 'Начало перенесено в центр: сдвиг `− uResolution` делает значения отрицательными слева.' },
    { text: 'От −0.5 до 0.5', explain: 'Так было бы без множителя 2 и при делении на ширину.' },
  ],
});

export const zoomOrderQuiz = quiz({
  id: 'glsl-zoom-order-quiz',
  level: 'M',
  question: '`p = (0.4, 0)`, масштаб `s = 0.5`, сдвиг `c = (1, 0)`. Чему равен `w` при записи `w = p * s + c` и при `w = (p + c) * s`?',
  options: [
    { text: '`(1.2, 0)` и `(0.7, 0)`', correct: true, explain: 'Первая: `0.4 · 0.5 + 1 = 1.2` — сдвиг `c` в мировых единицах, не зависит от масштаба. Вторая: `(0.4 + 1) · 0.5 = 0.7` — сдвиг измерен в экранных единицах и тоже масштабируется (мировой сдвиг `c · s = 0.5`). При приближении курсор «ползёт медленнее» — иногда это нужно, но обычно путает.' },
    { text: '`(1.2, 0)` и `(1.2, 0)`', explain: 'Порядок операций меняет результат: умножение не распределяется «по-другому», а внутри скобок сдвиг масштабируется.' },
    { text: '`(0.2, 0)` и `(0.7, 0)`', explain: 'Первый ответ потерял сдвиг `c`.' },
    { text: '`(1.4, 0)` и `(0.7, 0)`', explain: 'Первая запись не умножает `p` на `1.0`: `0.4 · 0.5 = 0.2`, плюс сдвиг 1 — это `1.2`, а не `1.4`.' },
  ],
});
