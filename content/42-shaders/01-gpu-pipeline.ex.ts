import { exercise, playground, quiz } from '../../src/data/types';

// Общее начало шейдеров урока: версия, точность, встроенные uniforms, выход.
const HEAD = `#version 300 es
precision highp float;

uniform vec2 uResolution; // размер холста в пикселях
out vec4 fragColor;       // цвет пикселя: r, g, b, a от 0 до 1`;

// ───────────────────────── песочницы ─────────────────────────

export const firstPixels = playground({
  id: 'shader-first-pixels',
  title: 'Первый шейдер крупными пикселями: наведи курсор на любой',
  env: 'glsl',
  pixels: [16, 9],
  code: `
${HEAD}

void main() {
  // gl_FragCoord.xy — центр ЭТОГО пикселя: (0.5, 0.5), (1.5, 0.5), … снизу слева
  vec2 uv = gl_FragCoord.xy / uResolution; // 0..1 по обеим осям

  // красный растёт слева направо, зелёный — снизу вверх, синий — постоянный
  fragColor = vec4(uv.x, uv.y, 0.25, 1.0);
}
`,
});

export const cpuLoop = playground({
  id: 'shader-cpu-loop',
  title: 'Та же картинка на CPU: цикл по пикселям в JavaScript',
  env: 'react',
  code: `
import { useEffect, useRef } from 'react';

const W = 16;
const H = 9;

// «Шейдер» на JS: функция от координаты пикселя → цвет. Ничего не знает о соседях.
function shade(x, y) {
  const u = (x + 0.5) / W;
  const v = (y + 0.5) / H;
  return [u, v, 0.25];
}

export default function App() {
  const ref = useRef(null);
  useEffect(() => {
    const ctx = ref.current.getContext('2d');
    const img = ctx.createImageData(W, H);
    let calls = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const [r, g, b] = shade(x, y);
        calls++;
        // в canvas строка 0 — ВЕРХНЯЯ, а у GPU — нижняя: переворачиваем
        const i = ((H - 1 - y) * W + x) * 4;
        img.data[i] = r * 255;
        img.data[i + 1] = g * 255;
        img.data[i + 2] = b * 255;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    console.log('shade вызвана', calls, 'раз — по одному на пиксель, один за другим');
  }, []);
  return (
    <canvas
      ref={ref}
      width={W}
      height={H}
      style={{ width: '100%', maxWidth: 480, imageRendering: 'pixelated', border: '1px solid #888' }}
    />
  );
}
`,
});

export const uniformsDemo = playground({
  id: 'shader-uniforms-demo',
  title: 'Uniforms: время, курсор и свои слайдеры',
  env: 'glsl',
  code: `
#version 300 es
precision highp float;

uniform vec2 uResolution;
uniform float uTime;   // секунды с начала — растёт само
uniform vec2 uMouse;   // курсор в пикселях холста, (0,0) — низ слева

// свои uniforms: комментарий @color / @range даёт элемент управления
uniform vec3 uColorA;  // @color #1e3a8a
uniform vec3 uColorB;  // @color #f97316
uniform float uSpeed;  // @range 0 6 2

out vec4 fragColor;

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;

  // одинаково для всех пикселей кадра: пульс от времени
  float pulse = 0.5 + 0.5 * sin(uTime * uSpeed);

  // своё для каждого пикселя: смесь двух цветов по x
  vec3 color = mix(uColorA, uColorB, uv.x);
  color *= 0.6 + 0.4 * pulse;

  // пятно света у курсора: чем ближе пиксель к uMouse, тем светлее
  float d = distance(gl_FragCoord.xy, uMouse);
  float spot = 1.0 - clamp(d / (0.25 * uResolution.y), 0.0, 1.0);
  color += 0.6 * spot;

  fragColor = vec4(color, 1.0);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const solidColor = exercise({
  id: 'shader-solid-orange',
  title: 'Залить холст оранжевым',
  level: 'J',
  env: 'glsl',
  pixels: [8, 4],
  starter: `
${HEAD}

void main() {
  // Каждый пиксель должен стать оранжевым: красный 1, зелёный 0.5, синий 0, непрозрачный.
  fragColor = vec4(0.0, 0.0, 0.0, 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  fragColor = vec4(1.0, 0.5, 0.0, 1.0);
}
`,
  tests: `
it('каждый пиксель — (1, 0.5, 0, 1)', async () => {
  const img = await render({ size: [4, 4] });
  for (const [x, y] of [[0, 0], [3, 0], [0, 3], [3, 3], [2, 1]]) {
    expect(img.px(x, y)).toEqual([1, 0.5, 0, 1]);
  }
});
it('не зависит от размера холста', async () => {
  const img = await render({ size: [9, 3] });
  expect(img.mean()).toEqual([1, 0.5, 0, 1]);
});
`,
  hints: [
    '`vec4(r, g, b, a)` — четыре числа от 0.0 до 1.0.',
    'Оранжевый = много красного, половина зелёного, без синего: `vec4(1.0, 0.5, 0.0, 1.0)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Что делает main',
        text: '`main` выполняется для **каждого** пикселя отдельно и должна записать его цвет в `fragColor`. Если результат не зависит ни от чего, все пиксели получат одно и то же — это и есть заливка.',
      },
      {
        title: 'Цвет — четыре числа',
        text: 'Каналы `r, g, b, a` от 0.0 до 1.0 (на экране это 0…255). Оранжевый: красный полный, зелёный наполовину, синего нет, альфа 1 — непрозрачный.',
        code: `fragColor = vec4(1.0, 0.5, 0.0, 1.0);`,
      },
      {
        title: 'Почему тест видит ровно 0.5',
        text: 'Тесты рисуют в float-текстуру: число не округляется до 1/255, поэтому `0.5` приходит как `0.5`. На экране оно станет 0.5 · 255 = 127.5 → 128.',
      },
    ],
    mistakes: [
      'Писать `vec4(1, 0.5, 0, 1)`: в конструкторе это допустимо (числа приводятся), но в выражениях `1` и `1.0` — разные типы, лучше сразу привыкать к `1.0`.',
      'Забыть альфу: `vec4(1.0, 0.5, 0.0)` — ошибка «not enough data provided for construction».',
    ],
  },
});

export const uvGradient = exercise({
  id: 'shader-uv-gradient',
  title: 'Градиент из координаты пикселя',
  level: 'J',
  env: 'glsl',
  pixels: [16, 9],
  starter: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  // красный = uv.x (0 слева → 1 справа)
  // зелёный = uv.y (0 снизу → 1 сверху)
  // синий   = 1 − uv.x (наоборот красному)
  fragColor = vec4(0.0, 0.0, 0.0, 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  fragColor = vec4(uv.x, uv.y, 1.0 - uv.x, 1.0);
}
`,
  tests: `
it('холст 4×2: левый нижний пиксель — uv (0.125, 0.25)', async () => {
  const img = await render({ size: [4, 2] });
  expect(img.px(0, 0)).toEqual([0.125, 0.25, 0.875, 1]);
});
it('холст 4×2: правый верхний пиксель — uv (0.875, 0.75)', async () => {
  const img = await render({ size: [4, 2] });
  expect(img.px(3, 1)).toEqual([0.875, 0.75, 0.125, 1]);
});
it('холст 10×5: пиксель (9, 0) — uv (0.95, 0.1)', async () => {
  const [r, g, b] = (await render({ size: [10, 5] })).px(9, 0);
  expect(r).toBeCloseTo(0.95, 4);
  expect(g).toBeCloseTo(0.1, 4);
  expect(b).toBeCloseTo(0.05, 4);
});
`,
  hints: [
    '`uv.x` и `uv.y` — уже готовые числа от 0 до 1. Подставь их в `vec4`.',
    'Синий — `1.0 - uv.x`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Откуда uv',
        text: '`gl_FragCoord.xy` — центр пикселя в пикселях: у левого нижнего `(0.5, 0.5)`. Делим на размер холста — получаем долю ширины и высоты: от `0.5/w` до `(w − 0.5)/w`. На холсте 4×2 у пикселя (0, 0): `(0.5/4, 0.5/2) = (0.125, 0.25)`.',
        code: `vec2 uv = gl_FragCoord.xy / uResolution;`,
      },
      {
        title: 'Координата становится цветом',
        text: 'Цвет — тоже числа от 0 до 1, поэтому координату можно записать прямо в канал. Так шейдеры отлаживают: «покрась пиксель его uv» и посмотри, правильно ли идут оси.',
        code: `fragColor = vec4(uv.x, uv.y, 1.0 - uv.x, 1.0);`,
      },
      {
        title: 'Проверка на числах',
        text: 'Правый верхний пиксель холста 4×2: центр `(3.5, 1.5)`, uv `(0.875, 0.75)`, синий `1 − 0.875 = 0.125`. Именно это ждёт второй тест.',
      },
    ],
    mistakes: [
      'Ждать, что угловой пиксель даст ровно 0 или 1: центр пикселя отстоит от края на полпикселя, поэтому крайние значения — `0.5/w` и `1 − 0.5/w`.',
      'Считать, что y растёт вниз, как в DOM и canvas 2D: у `gl_FragCoord` начало внизу слева.',
    ],
  },
});

export const halves = exercise({
  id: 'shader-halves',
  title: 'Две половины: условие для каждого пикселя',
  level: 'J',
  env: 'glsl',
  pixels: [16, 9],
  starter: `
${HEAD}

const vec3 BLUE = vec3(0.1, 0.4, 0.9);
const vec3 YELLOW = vec3(1.0, 0.8, 0.1);

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  // левая половина (uv.x < 0.5) — BLUE, правая — YELLOW
  fragColor = vec4(BLUE, 1.0);
}
`,
  solution: `
${HEAD}

const vec3 BLUE = vec3(0.1, 0.4, 0.9);
const vec3 YELLOW = vec3(1.0, 0.8, 0.1);

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  vec3 color = uv.x < 0.5 ? BLUE : YELLOW;
  fragColor = vec4(color, 1.0);
}
`,
  tests: `
const BLUE = [0.1, 0.4, 0.9];
const YELLOW = [1, 0.8, 0.1];
const rgb = (p) => p.slice(0, 3).map((c) => Math.round(c * 1000) / 1000);
it('холст 10×2: столбцы 0–4 синие', async () => {
  const img = await render({ size: [10, 2] });
  for (const x of [0, 2, 4]) expect(rgb(img.px(x, 0))).toEqual(BLUE);
});
it('холст 10×2: столбцы 5–9 жёлтые', async () => {
  const img = await render({ size: [10, 2] });
  for (const x of [5, 7, 9]) expect(rgb(img.px(x, 1))).toEqual(YELLOW);
});
it('граница — по середине при любой ширине (холст 40×1)', async () => {
  const img = await render({ size: [40, 1] });
  expect(rgb(img.px(19, 0))).toEqual(BLUE);
  expect(rgb(img.px(20, 0))).toEqual(YELLOW);
});
`,
  hints: [
    'Нужен выбор: `условие ? если_да : если_нет` — как в JS.',
    '`vec3 color = uv.x < 0.5 ? BLUE : YELLOW;` и затем `vec4(color, 1.0)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Условие считается для каждого пикселя',
        text: 'У каждого пикселя своё `uv.x`, поэтому одно и то же сравнение `uv.x < 0.5` даёт разные ответы: слева true, справа false.',
      },
      {
        title: 'Выбор цвета',
        text: 'Тернарный оператор выбирает между двумя `vec3`; результат дополняем альфой до `vec4`.',
        code: `vec3 color = uv.x < 0.5 ? BLUE : YELLOW;
fragColor = vec4(color, 1.0);`,
      },
      {
        title: 'Как ещё можно',
        text: 'Без ветвления: `mix(BLUE, YELLOW, step(0.5, uv.x))`. `step(0.5, x)` — 0, пока x < 0.5, и 1 дальше; `mix(a, b, t)` = `a·(1 − t) + b·t`. Так пишут часто — функции `step`/`mix` подробно в уроке 03. Простой тернарный оператор компилятор и сам превращает в выбор без перехода, так что по скорости разницы обычно нет.',
        code: `fragColor = vec4(mix(BLUE, YELLOW, step(0.5, uv.x)), 1.0);`,
      },
    ],
    mistakes: [
      'Сравнивать `gl_FragCoord.x < 0.5`: это пиксели, а не доли — синим станет только… никто (центр самого левого столбца — 0.5).',
      'Ставить границу `uv.x < 0.5` и ждать, что пиксель ровно на середине будет синим: при нечётной ширине у среднего столбца uv.x = 0.5 и он уйдёт вправо — это нормально.',
    ],
  },
});

export const resolutionBug = exercise({
  id: 'shader-fixed-resolution-bug',
  title: 'Работает только на одном размере',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  starter: `
${HEAD}

void main() {
  // Автор проверял на холсте 800×400 — там градиент от 0 до 1.
  // На других размерах картинка «съезжает». Исправь, чтобы uv был 0..1 при ЛЮБОМ размере.
  vec2 uv = gl_FragCoord.xy / vec2(800.0, 400.0);
  fragColor = vec4(uv, 0.0, 1.0);
}
`,
  solution: `
${HEAD}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  fragColor = vec4(uv, 0.0, 1.0);
}
`,
  tests: `
it('холст 8×4: правый верхний пиксель почти 1', async () => {
  const [r, g] = (await render({ size: [8, 4] })).px(7, 3);
  expect(r).toBeCloseTo(7.5 / 8, 4);
  expect(g).toBeCloseTo(3.5 / 4, 4);
});
it('холст 20×10: середина — 0.5', async () => {
  const [r, g] = (await render({ size: [20, 10] })).at(0.5, 0.5);
  expect(r).toBeCloseTo(10.5 / 20, 4);
  expect(g).toBeCloseTo(5.5 / 10, 4);
});
it('холст 1600×2 (шире 800): uv не больше 1', async () => {
  const [r] = (await render({ size: [1600, 2] })).px(1599, 0);
  expect(r).toBeLessThan(1);
  expect(r).toBeCloseTo(1599.5 / 1600, 4);
});
`,
  hints: [
    'Размер холста шейдер получает от JS — какой uniform объявлен в начале?',
    'Замени `vec2(800.0, 400.0)` на `uResolution`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Найти баг на числах',
        text: 'На холсте 8×4 правый верхний пиксель: `(7.5, 3.5) / (800, 400) = (0.009, 0.009)` — почти чёрный, а должен быть почти жёлтый `(0.94, 0.88)`. На холсте 1600 пикселей шириной uv дойдёт до 2 — половина картинки «пересвечена» (на экране всё больше 1 обрезается до 1).',
      },
      {
        title: 'Размер — это вход, а не константа',
        text: 'Холст меняет размер (окно, телефон, плотность пикселей), а шейдер не знает о нём ничего, кроме uniforms. Поэтому размер передают в `uResolution` при каждом изменении, а шейдер делит на него.',
        code: `vec2 uv = gl_FragCoord.xy / uResolution;`,
      },
    ],
    mistakes: [
      'Подставить другие «правильные» числа: баг останется, просто на другом размере.',
      'Делить на `uResolution.x` обе координаты: это другой приём (сохранить пропорции, урок 04), а здесь нужен uv 0..1 по обеим осям.',
    ],
  },
});

export const pixelChecker = exercise({
  id: 'shader-pixel-checker',
  title: 'Шахматка из клеток по uCell пикселей',
  level: 'M',
  env: 'glsl',
  pixels: [16, 8],
  starter: `
${HEAD}

uniform float uCell; // @range 1 8 2 1

void main() {
  // Клетка — квадрат uCell × uCell пикселей. Номер клетки по x и по y — целые числа.
  // Если (номер по x + номер по y) чётный — чёрный (0), нечётный — белый (1).
  // Пиксель (0, 0) всегда в клетке (0, 0) — она чёрная.
  float v = 1.0;
  fragColor = vec4(vec3(v), 1.0);
}
`,
  solution: `
${HEAD}

uniform float uCell; // @range 1 8 2 1

void main() {
  vec2 cell = floor(gl_FragCoord.xy / uCell);
  float v = mod(cell.x + cell.y, 2.0);
  fragColor = vec4(vec3(v), 1.0);
}
`,
  tests: `
const v = (img, x, y) => img.px(x, y)[0];
it('uCell = 1: соседние пиксели чередуются', async () => {
  const img = await render({ size: [6, 4], uniforms: { uCell: 1 } });
  expect([v(img, 0, 0), v(img, 1, 0), v(img, 0, 1), v(img, 1, 1)]).toEqual([0, 1, 1, 0]);
  expect(v(img, 5, 3)).toBe(0);
  expect(v(img, 5, 2)).toBe(1);
});
it('uCell = 2: клетки 2×2', async () => {
  const img = await render({ size: [8, 4], uniforms: { uCell: 2 } });
  expect([v(img, 0, 0), v(img, 1, 0), v(img, 1, 1)]).toEqual([0, 0, 0]);
  expect([v(img, 2, 0), v(img, 3, 1), v(img, 0, 2)]).toEqual([1, 1, 1]);
  expect(v(img, 2, 2)).toBe(0);
});
it('uCell = 3: клетка заканчивается на 3-м пикселе', async () => {
  const img = await render({ size: [9, 1], uniforms: { uCell: 3 } });
  expect([0, 1, 2, 3, 4, 5, 6].map((x) => v(img, x, 0))).toEqual([0, 0, 0, 1, 1, 1, 0]);
});
`,
  hints: [
    'Номер клетки: сколько целых клеток помещается до пикселя — `floor(gl_FragCoord.xy / uCell)`.',
    'Чётность суммы: `mod(a, 2.0)` — остаток от деления на 2, он 0 или 1.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Номер клетки',
        text: 'Пиксель с центром `x = 4.5` при `uCell = 2`: `4.5 / 2 = 2.25`, `floor` → **2** (третья клетка). Центр `3.5`: `1.75` → 1. То, что центр на полпикселя правее левого края, не мешает: `floor` откидывает дробную часть.',
        code: `vec2 cell = floor(gl_FragCoord.xy / uCell);`,
      },
      {
        title: 'Чётность без if',
        text: '`mod(x, 2.0) = x − 2·floor(x/2)` для целых x даёт 0 или 1 — ровно цвет. Клетка (2, 1): `mod(3, 2) = 1` — белая; (1, 1): `mod(2, 2) = 0` — чёрная.',
        code: `float v = mod(cell.x + cell.y, 2.0);`,
      },
      {
        title: 'Почему это «думать как шейдер»',
        text: 'В JS шахматку рисуют двумя циклами по клеткам. Шейдер так не может: он не выбирает, какие пиксели красить, — он **уже** в пикселе и должен по его координате ответить, какого он цвета. Вопрос всегда «я где?», а не «что нарисовать?».',
      },
    ],
    mistakes: [
      'Использовать `%`: для float в GLSL его нет (для int есть) — ошибка компиляции.',
      'Делить `uv` на `uCell`: клетки станут размером в долю экрана, а не в пиксели.',
    ],
  },
});

export const mouseSpot = exercise({
  id: 'shader-mouse-spot',
  title: 'Пятно света у курсора',
  level: 'M',
  env: 'glsl',
  starter: `
${HEAD}

uniform vec2 uMouse;    // курсор в пикселях
uniform float uRadius;  // @range 10 300 80

const vec3 LIGHT = vec3(1.0, 0.6, 0.2);

void main() {
  // Яркость: 1 под самым курсором, линейно падает до 0 на расстоянии uRadius пикселей и дальше остаётся 0.
  // Цвет пикселя — LIGHT * яркость.
  float b = 0.0;
  fragColor = vec4(LIGHT * b, 1.0);
}
`,
  solution: `
${HEAD}

uniform vec2 uMouse;    // курсор в пикселях
uniform float uRadius;  // @range 10 300 80

const vec3 LIGHT = vec3(1.0, 0.6, 0.2);

void main() {
  float d = distance(gl_FragCoord.xy, uMouse);
  float b = clamp(1.0 - d / uRadius, 0.0, 1.0);
  fragColor = vec4(LIGHT * b, 1.0);
}
`,
  tests: `
const opts = (mouse, r = 8) => ({ size: [32, 32], uniforms: { uMouse: mouse, uRadius: r } });
it('пиксель рядом с курсором — почти полная яркость', async () => {
  const img = await render(opts([16, 16]));
  // центр (15.5, 15.5): d = √0.5 ≈ 0.7071 → b = 1 − 0.7071/8 ≈ 0.9116
  const [r, g, b] = img.px(15, 15);
  expect(r).toBeCloseTo(0.9116, 3);
  expect(g).toBeCloseTo(0.9116 * 0.6, 3);
  expect(b).toBeCloseTo(0.9116 * 0.2, 3);
});
it('на расстоянии 3.54 пикселя — 0.558', async () => {
  const img = await render(opts([16, 16]));
  // центр (19.5, 15.5): d = √(3.5² + 0.5²) ≈ 3.5355 → 1 − 3.5355/8 ≈ 0.5581
  expect(img.px(19, 15)[0]).toBeCloseTo(0.5581, 3);
});
it('дальше радиуса — ровно 0, а не отрицательное', async () => {
  const img = await render(opts([16, 16]));
  expect(img.px(0, 0)[0]).toBe(0);
  expect(img.px(31, 31)[0]).toBe(0);
});
it('пятно следует за курсором и радиусом', async () => {
  const img = await render(opts([4, 4], 16));
  expect(img.px(3, 3)[0]).toBeGreaterThan(0.9);
  // центр (10.5, 10.5): d = √(6.5² + 6.5²) ≈ 9.19 → 1 − 9.19/16 ≈ 0.4255
  expect(img.px(10, 10)[0]).toBeCloseTo(1 - Math.hypot(6.5, 6.5) / 16, 3);
  expect(img.px(16, 16)[0]).toBe(0); // d ≈ 17.7 > 16
});
`,
  hints: [
    'Расстояние от пикселя до курсора в пикселях — `distance(gl_FragCoord.xy, uMouse)`.',
    '`1.0 - d / uRadius` даёт 1 под курсором и 0 на радиусе, но дальше уходит в минус — обрежь `clamp(…, 0.0, 1.0)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Расстояние в пикселях',
        text: '`uMouse` и `gl_FragCoord` в одних единицах — пикселях холста, начало внизу слева. `distance(a, b) = length(a − b) = √((ax − bx)² + (ay − by)²)`.',
        code: `float d = distance(gl_FragCoord.xy, uMouse);`,
      },
      {
        title: 'Из расстояния — яркость',
        text: 'Нужна функция: d = 0 → 1, d = R → 0. Прямая через эти точки: `1 − d/R`. При d = 2R она даёт −1 — отрицательный свет. Умножить цвет на отрицательное — получить «минус-цвет»; на экране он обрежется до 0, но при сложении с другими источниками отнимет свет. Поэтому `clamp`.',
        code: `float b = clamp(1.0 - d / uRadius, 0.0, 1.0);`,
      },
      {
        title: 'Досчитать тест вручную',
        text: 'Курсор (16, 16), пиксель (19, 15) → центр (19.5, 15.5). Разность (3.5, −0.5), длина √(12.25 + 0.25) = √12.5 ≈ 3.5355. Яркость 1 − 3.5355/8 ≈ 0.5581; красный = 1 · 0.5581.',
      },
      {
        title: 'Как ещё можно',
        text: 'Линейный спад даёт заметный «конус». Мягче: `smoothstep(uRadius, 0.0, d)` (плавные края, урок 03) или физичнее `1.0 / (1.0 + k·d²)` (свет убывает с квадратом расстояния, урок 13).',
      },
    ],
    mistakes: [
      'Считать расстояние в uv, а радиус в пикселях: единицы должны совпадать.',
      'Забыть `clamp` — тест «дальше радиуса ровно 0» увидит отрицательное число (float-рендер не обрезает).',
    ],
  },
});

export const pulse = exercise({
  id: 'shader-pulse',
  title: 'Пульс: время и частота',
  level: 'M',
  env: 'glsl',
  target: true,
  starter: `
${HEAD}

uniform float uTime;  // секунды
uniform float uFreq;  // @range 0.1 4 1 — сколько вспышек в секунду

const float PI = 3.14159265;
const vec3 BASE = vec3(0.2, 0.6, 1.0);

void main() {
  // Яркость колеблется от 0 до 1 с частотой uFreq раз в секунду:
  //   в момент 0 — 0.5 (середина), через четверть периода — 1, через три четверти — 0.
  // Цвет — BASE * яркость. Одинаковый для всех пикселей.
  float b = 0.5;
  fragColor = vec4(BASE * b, 1.0);
}
`,
  solution: `
${HEAD}

uniform float uTime;  // секунды
uniform float uFreq;  // @range 0.1 4 1 — сколько вспышек в секунду

const float PI = 3.14159265;
const vec3 BASE = vec3(0.2, 0.6, 1.0);

void main() {
  float b = 0.5 + 0.5 * sin(2.0 * PI * uFreq * uTime);
  fragColor = vec4(BASE * b, 1.0);
}
`,
  tests: `
const at = async (t, f) => (await render({ size: [2, 2], uniforms: { uTime: t, uFreq: f } })).px(0, 0)[2];
it('t = 0 — середина, 0.5', async () => {
  expect(await at(0, 1)).toBeCloseTo(0.5, 4);
});
it('частота 1: через 0.25 с максимум, через 0.75 с минимум', async () => {
  expect(await at(0.25, 1)).toBeCloseTo(1, 3);
  expect(await at(0.75, 1)).toBeCloseTo(0, 3);
});
it('частота 2: максимум уже через 0.125 с, через 1 с снова середина', async () => {
  expect(await at(0.125, 2)).toBeCloseTo(1, 3);
  expect(await at(1, 2)).toBeCloseTo(0.5, 3);
});
it('цвет — BASE × яркость', async () => {
  const img = await render({ size: [2, 2], uniforms: { uTime: 0.25, uFreq: 1 } });
  const [r, g, b] = img.px(1, 1);
  expect(r).toBeCloseTo(0.2, 3);
  expect(g).toBeCloseTo(0.6, 3);
  expect(b).toBeCloseTo(1, 3);
});
`,
  hints: [
    '`sin` делает полный круг за 2π. Чтобы за секунду было uFreq кругов, аргумент — `2π · uFreq · uTime`.',
    '`sin` от −1 до 1, а нужна яркость 0..1: `0.5 + 0.5 * sin(…)`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Период и частота',
        text: '`sin(x)` повторяется каждые 2π. Если x = 2π·f·t, то за время t = 1/f аргумент вырастет ровно на 2π — один период. f = 2 → период 0.5 с, две вспышки в секунду.',
      },
      {
        title: 'Из −1..1 в 0..1',
        text: 'Умножаем на 0.5 (размах становится −0.5..0.5) и прибавляем 0.5 (0..1). Проверка: t = 0 → sin 0 = 0 → 0.5; t = 0.25, f = 1 → sin(π/2) = 1 → 1.',
        code: `float b = 0.5 + 0.5 * sin(2.0 * PI * uFreq * uTime);`,
      },
      {
        title: 'Почему время — uniform',
        text: 'Время одинаково для всех пикселей кадра, его знает только JS (`performance.now()`). Шейдер не хранит ничего между кадрами: каждый кадр — новый вызов `main` для каждого пикселя с новым `uTime`. Поэтому анимация в шейдере — это **функция от времени**, а не «прибавь немного к прошлому значению».',
      },
    ],
    mistakes: [
      'Забыть 2π: `sin(uFreq * uTime)` при uFreq = 1 даёт период 6.28 с, а не 1 с.',
      'Считать, что шейдер может сам «запомнить», в какой он фазе: состояние между кадрами есть только у JS (или в текстурах — урок 18).',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const fragCoordQuiz = quiz({
  id: 'shader-fragcoord-quiz',
  level: 'J',
  question: 'Холст 4×2 пикселя. Чему равно `gl_FragCoord.xy` у правого ВЕРХНЕГО пикселя?',
  options: [
    { text: '(3.5, 1.5)', correct: true, explain: 'Столбец 3, строка 1 (строки считаются снизу), и координата — центр пикселя: +0.5.' },
    { text: '(4.0, 2.0)', explain: 'Это правый верхний угол холста, а не центр пикселя.' },
    { text: '(3.0, 1.0)', explain: 'Это номер пикселя (левый нижний угол клетки), а gl_FragCoord — её центр.' },
    { text: '(3.5, 0.5)', explain: 'Это правый НИЖНИЙ: у gl_FragCoord строка 0 — внизу.' },
    { text: '(0.875, 0.75)', explain: 'Это uv того же пикселя — gl_FragCoord, делённый на размер.' },
  ],
});

export const parallelQuiz = quiz({
  id: 'shader-parallel-quiz',
  level: 'M',
  question: 'Что позволяет GPU считать миллионы пикселей одновременно? (несколько ответов)',
  options: [
    { text: 'Цвет пикселя не зависит от результата других пикселей того же прохода', correct: true, explain: 'Поэтому их можно считать в любом порядке и сколько угодно сразу.' },
    { text: 'Для всех пикселей выполняется одна и та же программа', correct: true, explain: 'Одна команда сразу для 32–64 пикселей — так устроены варпы (SIMT).' },
    { text: 'Пиксель может прочитать цвет, который сосед записал в этом же кадре', explain: 'Нет: в одном проходе пиксели не видят результатов друг друга. Чтобы использовать соседей, рисуют в текстуру и читают её следующим проходом (уроки 17–18).' },
    { text: 'У шейдера есть общий счётчик, который каждый пиксель увеличивает', explain: 'Во фрагментном шейдере WebGL нет общих изменяемых переменных: uniforms только для чтения.' },
  ],
});

export const uniformQuiz = quiz({
  id: 'shader-uniform-quiz',
  level: 'J',
  question: 'Что передают во фрагментный шейдер через `uniform`? (несколько ответов)',
  options: [
    { text: 'Время с начала анимации', correct: true, explain: 'Одно число на весь кадр — классический uniform.' },
    { text: 'Размер холста', correct: true, explain: 'Одинаков для всех пикселей; меняется при ресайзе.' },
    { text: 'Положение курсора', correct: true, explain: 'Одно на кадр, известно только JS.' },
    { text: 'Координату текущего пикселя', explain: 'Она у каждого пикселя своя — её даёт сам GPU в `gl_FragCoord` (или вершинный шейдер через `vUv`).' },
  ],
});

export const branchQuiz = quiz({
  id: 'shader-branch-quiz',
  level: 'S',
  question:
    'В шейдере `if (uv.x < 0.5) { дешёвый расчёт } else { дорогой расчёт }`. Где ветвление стоит дороже всего?',
  options: [
    {
      text: 'В группах пикселей (варпах), через которые проходит граница uv.x = 0.5',
      correct: true,
      explain: 'Внутри варпа все потоки выполняют одну команду. Если часть пикселей идёт в if, а часть в else, варп выполнит обе ветки, отключая ненужные потоки, — платит дешёвую + дорогую.',
    },
    { text: 'Одинаково везде: каждый пиксель всегда выполняет обе ветки', explain: 'Нет: варп, где все потоки пошли в одну сторону, другую ветку пропускает.' },
    { text: 'Нигде: условие внутри шейдера ничего не стоит', explain: 'Стоит, если потоки варпа расходятся — смотри режим «Ветвление в варпе».' },
    { text: 'Только в левой половине, где выполняется if', explain: 'Левая половина целиком делает только дешёвую ветку — это как раз быстро.' },
  ],
});
