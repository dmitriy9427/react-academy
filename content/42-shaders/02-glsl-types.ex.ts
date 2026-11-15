import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока: версия, точность, размер холста, выход.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// ───────────────────────── песочницы ─────────────────────────

export const swizzleDemo = playground({
  id: 'glsl-swizzle-demo',
  title: 'Swizzling на цветах: переставь буквы после точки и смотри на пиксели',
  env: 'glsl',
  pixels: [16, 8],
  code: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  // Исходный цвет: красный растёт вправо, зелёный — вверх, синий постоянный.
  vec3 c = vec3(uv.x, uv.y, 0.25);

  // Попробуй по очереди: c.rgb, c.bgr, c.grb, c.rrr, c.ggg, c.xxx (x = r, y = g, z = b)
  vec3 shown = c.bgr;

  // Запись через swizzle: левая часть тоже может быть перестановкой, но буквы не повторяются.
  // Раскомментируй — красный и зелёный поменяются местами внутри shown:
  // shown.rg = c.gr;

  fragColor = vec4(shown, 1.0);
}
`,
});

export const matrixDemo = playground({
  id: 'glsl-mat2-demo',
  title: 'mat2 на векторе: поворот и растяжение плоскости (тяни ползунки)',
  env: 'glsl',
  pixels: [24, 12],
  code: `
${HEAD}

uniform float uAngle; // @range -3.1416 3.1416 0.6 0.01
uniform float uStretch; // @range 0.3 2 1 0.01

void main() {
  // p — точка относительно центра холста, по высоте от -0.5 до 0.5
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolution) / uResolution.y;

  float c = cos(uAngle);
  float s = sin(uAngle);

  // mat2(a, b, c, d) заполняется ПО СТОЛБЦАМ: первый столбец (c, s), второй (-s, c).
  // Первый столбец — куда переходит ось x, второй — куда переходит ось y.
  mat2 rotate = mat2(c, s, -s, c);
  mat2 stretch = mat2(uStretch, 0.0, 0.0, 1.0);

  // Матрица слева, вектор справа: сначала растяжение, потом поворот.
  vec2 q = rotate * stretch * p;

  // Рисуем полосы по x у преобразованной точки: видно, как плоскость повернулась.
  float stripes = step(0.5, fract(q.x * 6.0));
  vec3 color = mix(vec3(0.1, 0.2, 0.5), vec3(1.0, 0.7, 0.2), stripes);
  fragColor = vec4(color, 1.0);
}
`,
});

export const halfFloat = playground({
  id: 'glsl-mediump-sim',
  title: 'Как выглядит mediump: число с 10 битами точности (модель на JS)',
  env: 'js',
  code: `
// mediump на телефонах — это обычно 16-битное дробное число (half float):
// у него 10 бит под «значащие цифры» (мантиссу). Модель: округляем до такой точности.
function half(x) {
  if (x === 0) return 0;
  const exp = Math.floor(Math.log2(Math.abs(x)));   // x лежит между 2^exp и 2^(exp+1)
  const step = Math.pow(2, exp - 10);                // шаг между соседними числами
  return Math.round(x / step) * step;
}

// Шаг между соседними числами растёт вместе с числом:
for (const x of [0.5, 1, 10, 100, 1000, 3000]) {
  const exp = Math.floor(Math.log2(x));
  console.log('около', x, '— шаг', Math.pow(2, exp - 10));
}

// Время uTime растёт на 1/60 секунды за кадр. Сколько «разных» значений увидит шейдер?
for (const t0 of [0, 100, 1000, 3000]) {
  const seen = new Set();
  for (let i = 0; i < 60; i++) seen.add(half(t0 + i / 60)); // одна секунда кадров
  console.log('uTime от', t0, '— за 60 кадров разных значений:', seen.size);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const swizzleSwap = exercise({
  id: 'glsl-swizzle-swap',
  title: 'Переставить каналы: красный ↔ синий',
  level: 'J',
  env: 'glsl',
  pixels: [8, 4],
  starter: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = vec3(uv.x, uv.y, 0.25);

  // Нужно вывести тот же цвет, но с поменянными местами красным и синим каналами:
  // r ← синий канал c, g остаётся, b ← красный канал c. Одна перестановка, без новых vec3(...).
  vec3 swapped = c;

  fragColor = vec4(swapped, 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 c = vec3(uv.x, uv.y, 0.25);
  vec3 swapped = c.bgr;
  fragColor = vec4(swapped, 1.0);
}
`,
  tests: `
it('правый верхний пиксель 8×4: красный 0.25, зелёный 0.875, синий 0.9375', async () => {
  const [r, g, b] = (await render({ size: [8, 4] })).px(7, 3);
  expect(r).toBeCloseTo(0.25, 4);
  expect(g).toBeCloseTo(0.875, 4);
  expect(b).toBeCloseTo(7.5 / 8, 4);
});
it('левый нижний пиксель: красный 0.25 (бывший синий), синий — почти 0', async () => {
  const [r, g, b] = (await render({ size: [8, 4] })).px(0, 0);
  expect(r).toBeCloseTo(0.25, 4);
  expect(g).toBeCloseTo(0.125, 4);
  expect(b).toBeCloseTo(0.5 / 8, 4);
});
it('зелёный канал не тронут при другом размере', async () => {
  const [, g] = (await render({ size: [4, 10] })).px(2, 5);
  expect(g).toBeCloseTo(5.5 / 10, 4);
});
`,
  hints: [
    'После точки можно писать любую комбинацию букв: `c.rgb` — как есть, `c.rrr` — красный трижды.',
    'Нужен порядок «синий, зелёный, красный» — это `c.bgr`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает swizzle',
        text: 'Буквы после точки — это номера компонентов: `r` (или `x`) — первый, `g` (`y`) — второй, `b` (`z`) — третий. `c.bgr` собирает новый вектор из третьего, второго и первого компонентов `c`.',
      },
      {
        title: 'Пример на числах',
        text: 'Правый верхний пиксель 8×4: `uv = (0.9375, 0.875)`, `c = (0.9375, 0.875, 0.25)`. `c.bgr = (c.b, c.g, c.r) = (0.25, 0.875, 0.9375)` — красный и синий поменялись местами.',
        code: `vec3 swapped = c.bgr;`,
      },
      {
        title: 'Почему так',
        text: 'Эта запись ничего не стоит: GPU просто читает те же регистры в другом порядке. Поэтому в шейдерах перестановками пользуются постоянно, а не пишут `vec3(c.z, c.y, c.x)`.',
      },
    ],
    mistakes: [
      'Писать `c.bgr` у `vec2`: буквы не могут выходить за размер вектора (у `vec2` есть только `x`/`y`, `r`/`g`) — ошибка компиляции.',
      'Смешивать наборы букв в одной перестановке — `c.rgz`: ошибка, набор выбирают один (`xyzw`, `rgba` или `stpq`).',
    ],
  },
});

export const vectorParts = exercise({
  id: 'glsl-vector-parts',
  title: 'Собрать вектор из частей и записать через swizzle',
  level: 'J',
  env: 'glsl',
  pixels: [8, 4],
  starter: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  // 1) Серый фон: все три канала равны 0.2 — одним конструктором, с ОДНИМ числом.
  vec3 color = vec3(0.0);

  // 2) Перезапиши красный и зелёный каналы одним присваиванием через swizzle:
  //    красный ← uv.y, зелёный ← uv.x (синий остаётся 0.2).

  // 3) Собери vec4 из color и альфы 1.0 — без перечисления компонентов.
  fragColor = vec4(0.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 color = vec3(0.2);
  color.rg = uv.yx;
  fragColor = vec4(color, 1.0);
}
`,
  tests: `
it('правый верхний пиксель 8×4: r = uv.y, g = uv.x, b = 0.2, a = 1', async () => {
  const [r, g, b, a] = (await render({ size: [8, 4] })).px(7, 3);
  expect(r).toBeCloseTo(0.875, 4);
  expect(g).toBeCloseTo(0.9375, 4);
  expect(b).toBeCloseTo(0.2, 4);
  expect(a).toBe(1);
});
it('левый нижний пиксель: r = 0.125, g = 0.0625', async () => {
  const [r, g, b] = (await render({ size: [8, 4] })).px(0, 0);
  expect(r).toBeCloseTo(0.125, 4);
  expect(g).toBeCloseTo(0.0625, 4);
  expect(b).toBeCloseTo(0.2, 4);
});
it('синий канал везде 0.2 (не стал нулём)', async () => {
  const img = await render({ size: [6, 6] });
  expect(img.px(1, 1)[2]).toBeCloseTo(0.2, 4);
  expect(img.px(4, 5)[2]).toBeCloseTo(0.2, 4);
});
`,
  hints: [
    '`vec3(0.2)` с одним числом заполняет все три компонента.',
    'Запись в два канала сразу: `color.rg = uv.yx;` — справа вектор из двух компонентов.',
    '`vec4(color, 1.0)` — конструктор берёт все компоненты `color` и добавляет `1.0`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Конструктор с одним числом',
        text: '`vec3(0.2)` — сокращение для `vec3(0.2, 0.2, 0.2)`. Работает для всех векторов: `vec2(1.0)`, `vec4(0.0)`.',
        code: `vec3 color = vec3(0.2);`,
      },
      {
        title: 'Запись через swizzle',
        text: 'Слева от `=` тоже можно писать перестановку, если буквы не повторяются. `color.rg = uv.yx` кладёт `uv.y` в красный и `uv.x` в зелёный; синий не меняется. Пиксель `uv = (0.9375, 0.875)` получает `color = (0.875, 0.9375, 0.2)`.',
        code: `color.rg = uv.yx;`,
      },
      {
        title: 'Конструктор из частей',
        text: 'Конструктор принимает любые куски, лишь бы вместе вышло нужное число компонентов: `vec4(vec3, float)`, `vec4(vec2, vec2)`, `vec4(float, vec3)`.',
        code: `fragColor = vec4(color, 1.0);`,
      },
    ],
    mistakes: [
      'Писать `color.rr = …`: повторять букву можно только справа (при чтении), слева — ошибка компиляции.',
      '`vec4(color)` без альфы: у `vec3` слишком мало компонентов — ошибка «not enough data».',
    ],
  },
});

export const intFloatBug = exercise({
  id: 'glsl-int-float-bug',
  title: '🐞 «Не компилируется: int и float»',
  level: 'J',
  kind: 'bug',
  env: 'glsl',
  pixels: [8, 1],
  starter: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  // Хотим «ступеньки»: цвет по x делится на 4 равные полосы 0, 0.25, 0.5, 0.75.
  int bands = 4;
  float level = floor(uv.x * bands) / bands;

  fragColor = vec4(vec3(level), 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float bands = 4.0;
  float level = floor(uv.x * bands) / bands;
  fragColor = vec4(vec3(level), 1.0);
}
`,
  tests: `
it('шейдер компилируется', async () => {
  const res = await compile();
  expect(res.ok, JSON.stringify(res.errors)).toBe(true);
});
it('восемь пикселей = четыре ступеньки по два пикселя', async () => {
  const img = await render({ size: [8, 1] });
  const row = [0, 1, 2, 3, 4, 5, 6, 7].map((x) => img.px(x, 0)[0]);
  expect(row).toEqual([0, 0, 0.25, 0.25, 0.5, 0.5, 0.75, 0.75]);
});
it('при ширине 12 — те же четыре ступеньки по три пикселя', async () => {
  const img = await render({ size: [12, 1] });
  expect(img.px(2, 0)[0]).toBe(0);
  expect(img.px(3, 0)[0]).toBe(0.25);
  expect(img.px(11, 0)[0]).toBe(0.75);
});
`,
  hints: [
    'Прочитай ошибку: компилятор показывает строку и пишет про несовпадение типов `float` и `int`.',
    'В GLSL нет автоматического превращения `int` в `float`: `uv.x * bands` — это `float * int`.',
    'Самое простое — сделать `bands` числом с точкой (`float bands = 4.0;`). Или оставить `int` и писать `float(bands)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что именно ломается',
        text: '`uv.x` — `float`, `bands` — `int`. Умножить их нельзя: в GLSL ES 3.00 нет неявных преобразований между числовыми типами. Это же касается деления `… / bands` и записи `float x = 1;` (нужно `1.0`).',
      },
      {
        title: 'Исправление',
        text: 'Сделать `bands` вещественным. Теперь `floor(uv.x · 4)` для `uv.x = 0.3125` (пиксель 2 из 8: центр 2.5/8) даёт `floor(1.25) = 1`, и `1 / 4 = 0.25`.',
        code: `float bands = 4.0;`,
      },
      {
        title: 'Почему так строго',
        text: 'На GPU `int` и `float` — разные регистры и разные команды; молчаливое превращение скрывало бы потерю точности. К тому же строгость делает однозначным выбор перегруженных функций (`max(float, float)` и `max(int, int)`).',
      },
    ],
    mistakes: [
      'Оставить `int bands` и дописать `.0` к `4` в другом месте: тип `bands` не изменится.',
      'Написать `float(uv.x * bands)`: приведение применяется к результату уже ошибочного умножения.',
    ],
  },
});

export const rotate2D = exercise({
  id: 'glsl-mat2-rotate',
  title: 'Поворот точки матрицей mat2',
  level: 'M',
  env: 'glsl',
  pixels: [8, 8],
  starter: `
${HEAD}

uniform float uAngle; // @range -3.1416 3.1416 0.6 0.01

void main() {
  // p — точка относительно центра холста: от -0.5 до 0.5 по обеим осям
  vec2 p = gl_FragCoord.xy / uResolution - 0.5;

  // Нужно повернуть p на угол uAngle ПРОТИВ часовой стрелки (угол в радианах)
  // и вывести повёрнутые координаты в r и g: fragColor = vec4(q, 0.0, 1.0).
  // Составь mat2 из cos и sin и умножь её на p (матрица СЛЕВА от вектора).
  vec2 q = p;

  fragColor = vec4(q, 0.0, 1.0);
}
`,
  solution: `
${HEAD}

uniform float uAngle; // @range -3.1416 3.1416 0.6 0.01

void main() {
  vec2 p = gl_FragCoord.xy / uResolution - 0.5;
  float c = cos(uAngle);
  float s = sin(uAngle);
  mat2 rot = mat2(c, s, -s, c);
  vec2 q = rot * p;
  fragColor = vec4(q, 0.0, 1.0);
}
`,
  tests: `
const rotated = (x, y, a) => [Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y];
it('угол 0 — точка не двигается', async () => {
  const [r, g] = (await render({ size: [4, 4], uniforms: { uAngle: 0 } })).px(3, 2);
  expect(r).toBeCloseTo(0.375, 3);
  expect(g).toBeCloseTo(0.125, 3);
});
it('угол 90°: (0.375, 0.125) → (-0.125, 0.375)', async () => {
  const [r, g] = (await render({ size: [4, 4], uniforms: { uAngle: Math.PI / 2 } })).px(3, 2);
  expect(r).toBeCloseTo(-0.125, 3);
  expect(g).toBeCloseTo(0.375, 3);
});
it('угол 0.6 в нескольких пикселях', async () => {
  const img = await render({ size: [4, 4], uniforms: { uAngle: 0.6 } });
  for (const [x, y] of [[3, 3], [0, 1], [2, 0]]) {
    const [er, eg] = rotated((x + 0.5) / 4 - 0.5, (y + 0.5) / 4 - 0.5, 0.6);
    const [r, g] = img.px(x, y);
    expect(r).toBeCloseTo(er, 3);
    expect(g).toBeCloseTo(eg, 3);
  }
});
it('угол -0.6 вращает в обратную сторону', async () => {
  const [r, g] = (await render({ size: [4, 4], uniforms: { uAngle: -0.6 } })).px(3, 3);
  const [er, eg] = rotated(0.375, 0.375, -0.6);
  expect(r).toBeCloseTo(er, 3);
  expect(g).toBeCloseTo(eg, 3);
});
`,
  hints: [
    'Поворот на угол a: новый x = x·cos a − y·sin a, новый y = x·sin a + y·cos a.',
    'Матрица заполняется по СТОЛБЦАМ: первый столбец — куда уходит ось x: (cos a, sin a), второй — куда уходит ось y: (−sin a, cos a).',
    '`mat2(c, s, -s, c)` — это ровно такая матрица. Умножай `rot * p`, не `p * rot`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Откуда берётся матрица',
        text: 'Куда при повороте на угол `a` попадёт точка (1, 0)? В `(cos a, sin a)`. А точка (0, 1)? В `(−sin a, cos a)`. Любая точка `(x, y)` — это `x·(1,0) + y·(0,1)`, значит результат — `x·(cos a, sin a) + y·(−sin a, cos a)`. Эти два вектора — столбцы матрицы.',
      },
      {
        title: 'Порядок записи в mat2',
        text: 'Конструктор берёт числа по столбцам: `mat2(a, b, c, d)` — первый столбец `(a, b)`, второй `(c, d)`. Получается `mat2(cos a, sin a, −sin a, cos a)`. Проверка: угол 90° (cos = 0, sin = 1), точка `(0.375, 0.125)` → `x·(0, 1) + y·(−1, 0) = (−0.125, 0.375)`.',
        code: `mat2 rot = mat2(c, s, -s, c);`,
      },
      {
        title: 'Матрица слева',
        text: '`rot * p` — матрица действует на вектор. `p * rot` в GLSL означает умножение вектора-строки на матрицу, то есть вращение в обратную сторону (умножение на транспонированную матрицу).',
        code: `vec2 q = rot * p;`,
      },
    ],
    mistakes: [
      'Записать `mat2(c, -s, s, c)` «по строкам, как в учебнике»: получится поворот по часовой стрелке.',
      'Забыть, что `cos` и `sin` принимают радианы: `uAngle = 90.0` — это 90 радиан, а не четверть оборота.',
    ],
  },
});

export const inoutFunction = exercise({
  id: 'glsl-inout-function',
  title: 'Функция с inout: подсветить цвет на месте',
  level: 'M',
  env: 'glsl',
  pixels: [8, 4],
  starter: `
${HEAD}

uniform float uK; // @range 1 4 2 0.1

// Должна УМНОЖИТЬ цвет c на k и обрезать каждый канал до 1.0 — прямо в переменной вызывающего кода.
// Функция ничего не возвращает (void): результат — изменённый параметр.
void brighten(in vec3 c, float k) {
  c = c;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 color = vec3(uv.x, uv.y, 0.2);
  brighten(color, uK);
  fragColor = vec4(color, 1.0);
}
`,
  solution: `
${HEAD}

uniform float uK; // @range 1 4 2 0.1

void brighten(inout vec3 c, float k) {
  c = min(c * k, vec3(1.0));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 color = vec3(uv.x, uv.y, 0.2);
  brighten(color, uK);
  fragColor = vec4(color, 1.0);
}
`,
  tests: `
it('uK = 2: каналы удвоены и обрезаны до 1', async () => {
  const img = await render({ size: [8, 4], uniforms: { uK: 2 } });
  const [r, g, b] = img.px(7, 3);
  expect(r).toBe(1);
  expect(g).toBe(1);
  expect(b).toBeCloseTo(0.4, 4);
  const [r2, g2, b2] = img.px(1, 0);
  expect(r2).toBeCloseTo(0.375, 4);
  expect(g2).toBeCloseTo(0.25, 4);
  expect(b2).toBeCloseTo(0.4, 4);
});
it('uK = 1: цвет не меняется', async () => {
  const [r, g, b] = (await render({ size: [8, 4], uniforms: { uK: 1 } })).px(2, 1);
  expect(r).toBeCloseTo(2.5 / 8, 4);
  expect(g).toBeCloseTo(1.5 / 4, 4);
  expect(b).toBeCloseTo(0.2, 4);
});
it('uK = 4: синий 0.8, не больше 1', async () => {
  const img = await render({ size: [8, 4], uniforms: { uK: 4 } });
  expect(img.px(0, 0)[2]).toBeCloseTo(0.8, 4);
  expect(img.px(7, 3)[0]).toBe(1);
});
`,
  hints: [
    'Параметр `in` — копия: изменение внутри функции не видно снаружи. Нужен квалификатор, который копирует и туда, и обратно.',
    'Квалификатор называется `inout`. Тело функции: `c = min(c * k, vec3(1.0));`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Три вида параметров',
        text: '`in` (по умолчанию) — функция получает копию. `out` — функция только пишет, значение «до» не читается. `inout` — копия приходит внутрь и после выхода значение копируется обратно. Указателей и ссылок в GLSL нет: так функция меняет переменные вызывающего.',
      },
      {
        title: 'Тело функции',
        text: '`min(c * k, vec3(1.0))` — покомпонентно: умножили все три канала и обрезали сверху. Пиксель `(7, 3)` при `k = 2`: `(0.9375, 0.875, 0.2) · 2 = (1.875, 1.75, 0.4)` → после `min` — `(1, 1, 0.4)`.',
        code: `void brighten(inout vec3 c, float k) {
  c = min(c * k, vec3(1.0));
}`,
      },
      {
        title: 'Почему не return',
        text: 'Можно было бы писать `vec3 brighten(vec3 c, float k)` и вызывать `color = brighten(color, uK)`; так обычно и делают. `inout` нужен, когда функция меняет несколько значений сразу (возвращать можно только одно).',
      },
    ],
    mistakes: [
      'Оставить `in` и ждать, что `color` изменится: внутри меняется копия.',
      'Вернуть цвет через `return` и забыть присвоить его: `brighten(color, uK);` без `color = …` ничего не изменит.',
    ],
  },
});

export const mediumpBug = exercise({
  id: 'glsl-mediump-bug',
  title: '🐞 Дрожание через час: mediump и большое uTime',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  pixels: [16, 4],
  starter: `
#version 300 es
precision mediump float;

uniform vec2 uResolution;
uniform float uTime;
out vec4 fragColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  // Полоса бежит вправо, один оборот в секунду. На телефоне через несколько минут она дёргается.
  float phase = uv.x + uTime;
  float v = 0.5 + 0.5 * sin(6.2831853 * phase);
  fragColor = vec4(vec3(v), 1.0);
}
`,
  solution: `
#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;
out vec4 fragColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float phase = uv.x + fract(uTime);
  float v = 0.5 + 0.5 * sin(6.2831853 * phase);
  fragColor = vec4(vec3(v), 1.0);
}
`,
  tests: `
it('шейдер не использует mediump для float (на ПК mediump = highp, поэтому проверяем исходник)', () => {
  expect(SHADER).not.toMatch(/precision\\s+(mediump|lowp)\\s+float/);
});
it('время не передаётся в sin «как есть»: аргумент ограничен долей секунды', () => {
  expect(SHADER).toMatch(/fract\\s*\\(\\s*uTime|mod\\s*\\(\\s*uTime/);
});
it('картинка при uTime = 0.25 верна', async () => {
  const img = await render({ size: [16, 1], uniforms: { uTime: 0.25 } });
  const x = 3;
  const expected = 0.5 + 0.5 * Math.sin(2 * Math.PI * ((x + 0.5) / 16 + 0.25));
  expect(img.px(x, 0)[0]).toBeCloseTo(expected, 2);
});
it('через 1000 секунд картинка та же, что в начале периода', async () => {
  const a = await render({ size: [16, 1], uniforms: { uTime: 0.25 } });
  const b = await render({ size: [16, 1], uniforms: { uTime: 1000.25 } });
  expect(diff(a, b)).toBeLessThan(0.01);
});
`,
  hints: [
    'Что случается с точностью, когда число большое: шаг между соседними значениями растёт вместе с ним. У 16-битного числа около 1000 шаг 0.5.',
    'Достаточно, чтобы в `sin` попадала не «секунда 3600», а доля секунды: период у нас 1 секунда, значит `fract(uTime)` ничего не меняет в картинке.',
    'Заодно верни `highp`: он нужен там, где мало ли что.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что такое mediump',
        text: 'Это подсказка компилятору: «хватит и половинной точности». На компьютерах `mediump` почти всегда работает как `highp`, на телефонах — часто как 16-битное число (10 бит мантиссы). Около `1000` шаг между соседними значениями `0.5`; около `100` — `0.0625`. Попробуй модель в песочнице выше.',
      },
      {
        title: 'Почему картинка дёргается',
        text: 'Время растёт на `1/60` за кадр, а шаг около 1000 — `0.5`: шейдер видит `uTime` как `1000.0, 1000.0, …, 1000.5` — раз в полсекунды. Полоса стоит на месте и скачет. Через 3000 секунд (50 минут) шаг уже 2.',
      },
      {
        title: 'Лечение',
        text: 'Не подавать большие числа в тригонометрию. Ключ: период нашей анимации — 1 секунда, поэтому `fract(uTime)` (дробная часть) сохраняет картинку. А лучше считать `fract` на CPU и передавать в шейдер уже маленькое число — тогда мало и точности `mediump`.',
        code: `float phase = uv.x + fract(uTime);`,
      },
      {
        title: 'Честно о тесте',
        text: 'Настоящий GPU у проверки — настольный, и он считает `mediump` как `highp`: баг на нём не воспроизвести. Поэтому часть проверок читает исходник (`SHADER`). Это редкое исключение: обычно тесты проверяют картинку.',
      },
    ],
    mistakes: [
      'Поставить `highp`, но оставить `sin(uTime * …)` с огромным аргументом: даже у `highp` на больших значениях точность падает, хоть и намного позже.',
      'Делить `uTime` на период в `sin` без `fract` и ждать, что «стало меньше»: большое число делить — мелкое не станет.',
    ],
  },
});

export const luma = exercise({
  id: 'glsl-luma',
  title: '🔧 Своя rgb2gray: яркость по Rec. 709',
  level: 'M',
  env: 'glsl',
  pixels: [8, 4],
  starter: `
${HEAD}

uniform vec3 uColor; // @color #ff8800

// Яркость цвета по Rec. 709: 0.2126·R + 0.7152·G + 0.0722·B.
// Сумма весов равна 1: белый (1, 1, 1) остаётся яркостью 1.
float luma(vec3 c) {
  return 0.0;
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  // Левая половина — исходный цвет, правая — его серый вариант (одно число во все три канала).
  vec3 color = uv.x < 0.5 ? uColor : vec3(0.0);
  fragColor = vec4(color, 1.0);
}
`,
  solution: `
${HEAD}

uniform vec3 uColor; // @color #ff8800

float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 color = uv.x < 0.5 ? uColor : vec3(luma(uColor));
  fragColor = vec4(color, 1.0);
}
`,
  tests: `
const L = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
it('левая половина — исходный цвет', async () => {
  const [r, g, b] = (await render({ size: [8, 4], uniforms: { uColor: [1, 0.5, 0] } })).px(1, 1);
  expect([r, g, b]).toEqual([1, 0.5, 0]);
});
it('красный (1, 0, 0) → серый 0.2126, зелёный → 0.7152, синий → 0.0722', async () => {
  for (const [c, e] of [[[1, 0, 0], 0.2126], [[0, 1, 0], 0.7152], [[0, 0, 1], 0.0722]]) {
    const img = await render({ size: [8, 4], uniforms: { uColor: c } });
    for (const v of img.px(6, 2).slice(0, 3)) expect(v).toBeCloseTo(e, 3);
  }
});
it('оранжевый (1, 0.5, 0) → 0.5702 во всех трёх каналах', async () => {
  const [r, g, b] = (await render({ size: [8, 4], uniforms: { uColor: [1, 0.5, 0] } })).px(7, 0);
  expect(r).toBeCloseTo(L(1, 0.5, 0), 3);
  expect(g).toBeCloseTo(r, 5);
  expect(b).toBeCloseTo(r, 5);
});
it('белый остаётся белым, чёрный — чёрным', async () => {
  const w = await render({ size: [8, 4], uniforms: { uColor: [1, 1, 1] } });
  expect(w.px(6, 1)[0]).toBeCloseTo(1, 3);
  const k = await render({ size: [8, 4], uniforms: { uColor: [0, 0, 0] } });
  expect(k.px(6, 1)[0]).toBe(0);
});
`,
  hints: [
    'Сумма трёх произведений с весами — это скалярное произведение двух векторов: `dot(a, b) = a.x·b.x + a.y·b.y + a.z·b.z`.',
    '`dot(c, vec3(0.2126, 0.7152, 0.0722))` возвращает `float`.',
    'Серый вариант — `vec3(luma(uColor))`: конструктор с одним числом.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Зачем веса разные',
        text: 'Глаз по-разному чувствителен к цветам: зелёный кажется намного ярче синего той же силы. Среднее `(r + g + b)/3` даёт для чистого синего 0.33 — слишком светло. Стандарт Rec. 709 (телевидение HD, sRGB) берёт веса `0.2126`, `0.7152`, `0.0722`.',
      },
      {
        title: 'Расчёт на числах',
        text: 'Оранжевый `(1.0, 0.5, 0.0)`: `0.2126·1 + 0.7152·0.5 + 0.0722·0 = 0.2126 + 0.3576 + 0 = 0.5702`. Серый — `(0.5702, 0.5702, 0.5702)`.',
      },
      {
        title: 'dot вместо трёх умножений',
        text: '`dot` — скалярное произведение: умножает компоненты попарно и складывает. Это одна быстрая команда GPU.',
        code: `float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}`,
      },
    ],
    mistakes: [
      'Среднее арифметическое трёх каналов: синий получится слишком светлым, зелёный — тёмным.',
      'Вернуть `vec3` из `float`-функции: типы строгие (см. 🐞 про `int`/`float`).',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const swizzleQuiz = quiz({
  id: 'glsl-swizzle-quiz',
  level: 'J',
  question: 'Что даёт `vec4(1.0, 2.0, 3.0, 4.0).zxy`? (с `v = vec4(1.0, 2.0, 3.0, 4.0)`)',
  options: [
    { text: '`vec3(3.0, 1.0, 2.0)`', correct: true, explain: '`z` — третий (3.0), `x` — первый (1.0), `y` — второй (2.0). Три буквы — `vec3`.' },
    { text: '`vec3(1.0, 2.0, 3.0)`', explain: 'Это `v.xyz`. Порядок букв задаёт порядок компонентов.' },
    { text: '`vec4(3.0, 1.0, 2.0, 4.0)`', explain: 'Три буквы после точки — три компонента; `w` сам не добавится.' },
    { text: 'Ошибка компиляции', explain: 'Всё корректно: буквы из одного набора и не выходят за размер `vec4`.' },
  ],
});

export const matrixOrderQuiz = quiz({
  id: 'glsl-matrix-order-quiz',
  level: 'M',
  question: 'Чему равна `mat2 m = mat2(1.0, 2.0, 3.0, 4.0)`: что такое `m[1]` и `m * vec2(1.0, 0.0)`?',
  options: [
    { text: '`m[1]` = `vec2(3.0, 4.0)`, `m * vec2(1, 0)` = `vec2(1.0, 2.0)`', correct: true, explain: 'Числа раскладываются по столбцам: первый `(1, 2)`, второй `(3, 4)`. `m[1]` — второй столбец. Умножение на `(1, 0)` берёт первый столбец.' },
    { text: '`m[1]` = `vec2(2.0, 4.0)`, `m * vec2(1, 0)` = `vec2(1.0, 3.0)`', explain: 'Так выглядело бы заполнение по строкам, как пишут в учебниках. В GLSL — по столбцам.' },
    { text: '`m[1]` = `vec2(1.0, 2.0)` — индексация с 1', explain: 'Индексы с нуля: `m[0]` — первый столбец.' },
    { text: 'Ошибка: `mat2` нельзя создать из четырёх чисел', explain: 'Можно: четыре числа — по столбцам.' },
  ],
});

export const precisionQuiz = quiz({
  id: 'glsl-precision-quiz',
  level: 'M',
  question: 'Почему на настольном ПК шейдер с `precision mediump float;` работает без глюков, а на телефоне через час дрожит?',
  options: [
    { text: 'У ПК `mediump` обычно считается как `highp` (32-битные числа), а у многих телефонов — 16-битные', correct: true, explain: 'Спецификация лишь гарантирует минимум точности; реальная — зависит от GPU. Поэтому шейдер надо проверять на телефоне.' },
    { text: 'На телефонах `uTime` приходит с ошибкой', explain: 'JS передаёт то же самое число; шейдер округляет его при чтении.' },
    { text: 'Телефонные GPU не умеют `sin`', explain: '`sin` есть везде; ломается точность аргумента.' },
    { text: '`mediump` — это ошибка на ПК, поэтому он молча игнорируется', explain: 'Он допустим везде; на ПК просто нет выигрыша от 16 бит.' },
  ],
});
