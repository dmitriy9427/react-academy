import { exercise, playground, quiz } from '../../src/data/types';

// Урок 42/18 — GPGPU и FBO. Шейдеры с памятью: объявили `uniform sampler2D uState;` — песочница включает ping-pong
// (две float-текстуры, шаг читает одну и пишет в другую). Тесты — simulate({ size, steps, init, uniforms }).

const HEAD = `#version 300 es
precision highp float;

uniform sampler2D uState; // прошлое состояние: то, что этот же шейдер записал шагом раньше
uniform vec2 uResolution; // размер состояния в клетках
uniform int uFrame;       // номер шага: 0 — самый первый
out vec4 fragColor;       // новое состояние этой клетки`;

const HASH = String.raw`// псевдослучайное число 0..1 по координате клетки (подробно — урок 10): у одной клетки всегда одно и то же
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}`;

const MOUSE = `uniform vec2 uMouse;      // курсор — в клетках состояния, как gl_FragCoord
uniform float uMouseDown; // 1, пока кнопка мыши нажата, иначе 0`;

// клетка со сдвигом от текущей; за краем — с другой стороны (текстура повторяется, REPEAT)
const CELL_AT = String.raw`// значение r клетки, сдвинутой на offset от текущей; за краем поля — клетка с другой стороны
float cellAt(vec2 offset) {
  return texture(uState, (gl_FragCoord.xy + offset) / uResolution).r;
}`;

const LIFE_INIT = `  if (uFrame == 0) {
    // начальное поколение: примерно каждая четвёртая клетка живая
    fragColor = vec4(vec3(step(hash(gl_FragCoord.xy), 0.25)), 1.0);
    return;
  }`;

const COUNT = `  float n = 0.0;
  for (int dy = -1; dy <= 1; dy++) {
    for (int dx = -1; dx <= 1; dx++) {
      if (dx == 0 && dy == 0) continue; // сама клетка — не сосед
      n += cellAt(vec2(dx, dy));
    }
  }`;

// ───────────────────────── песочницы ─────────────────────────

export const trailDemo = playground({
  id: 'shader18-trail',
  title: 'Шейдер с памятью: след, который тает (и как он «застревает» в 8 битах)',
  env: 'glsl',
  state: [96, 48],
  code: `
${HEAD}

uniform float uTime;
uniform float uDecay; // @range 0.8 0.995 0.96 — какая доля яркости остаётся за шаг
uniform bool uBytes;  // @toggle false — хранить как в 8-битной текстуре (шаг 1/255)

void main() {
  vec2 cell = gl_FragCoord.xy;

  // 1. что эта клетка хранила шагом раньше
  float prev = texture(uState, cell / uResolution).r;

  // 2. тает: от прошлого остаётся доля uDecay
  float v = prev * uDecay;

  // 3. «голова» бежит по фигуре Лиссажу; где она сейчас — яркость 1
  vec2 head = uResolution * (0.5 + vec2(0.42 * sin(uTime * 1.3), 0.4 * sin(uTime * 2.1)));
  if (distance(cell, head) < 2.5) v = 1.0;

  // 4. эмуляция текстуры RGBA8: значение округляется до ближайшего k/255
  if (uBytes) v = floor(v * 255.0 + 0.5) / 255.0;

  // в r — само значение (его прочитает следующий шаг), g и b — только для красоты
  fragColor = vec4(v, v * v, 0.2 * v, 1.0);
}
`,
});

export const lifeAgeDemo = playground({
  id: 'shader18-life-age',
  title: '«Жизнь» с возрастом клеток: рисуй мышью, смотри, где узор старый',
  env: 'glsl',
  state: [128, 64],
  steps: 0.25,
  display: `
#version 300 es
precision highp float;

uniform sampler2D uState;
in vec2 vUv;
out vec4 fragColor;

void main() {
  vec4 s = texture(uState, vUv);
  // r — живая ли клетка, g — сколько шагов подряд она живёт
  float age = clamp(s.g / 30.0, 0.0, 1.0);
  vec3 young = vec3(1.0, 0.85, 0.3);
  vec3 old = vec3(0.25, 0.45, 1.0);
  vec3 dead = vec3(0.03, 0.04, 0.08);
  fragColor = vec4(s.r > 0.5 ? mix(young, old, age) : dead, 1.0);
}
`,
  code: `
${HEAD}
${MOUSE}

${HASH}

${CELL_AT}

void main() {
${LIFE_INIT}
  float alive = cellAt(vec2(0.0));
  float age = texture(uState, gl_FragCoord.xy / uResolution).g;

${COUNT}

  // правило Конвея: рождение при 3 соседях, выживание при 2 или 3
  float next = (n == 3.0 || (alive == 1.0 && n == 2.0)) ? 1.0 : 0.0;
  // кисть: зажми кнопку и рисуй живые клетки
  if (uMouseDown > 0.5 && distance(gl_FragCoord.xy, uMouse) < 2.0) next = 1.0;

  // возраст: выжила — +1, родилась — 1, умерла — 0
  float nextAge = next == 1.0 ? (alive == 1.0 ? age + 1.0 : 1.0) : 0.0;
  fragColor = vec4(next, nextAge, 0.0, 1.0);
}
`,
});

const RD_DISPLAY = `
#version 300 es
precision highp float;

uniform sampler2D uState;
in vec2 vUv;
out vec4 fragColor;

void main() {
  float b = texture(uState, vUv).g; // концентрация вещества B
  float v = smoothstep(0.05, 0.35, b);
  vec3 c = mix(vec3(0.04, 0.05, 0.12), vec3(0.1, 0.6, 0.7), v);
  c = mix(c, vec3(0.95, 0.97, 0.9), smoothstep(0.6, 1.0, v));
  fragColor = vec4(c, 1.0);
}
`;

const RD_TOP = `
${HEAD}
${MOUSE}
uniform float uFeed; // @range 0.01 0.1 0.0367 0.0001 — f: как быстро подаётся A
uniform float uKill; // @range 0.03 0.075 0.0649 0.0001 — k: как быстро убывает B

const float DA = 1.0; // скорость диффузии A
const float DB = 0.5; // B расплывается вдвое медленнее
const float DT = 1.0; // шаг времени

${HASH}

// (A, B) клетки, сдвинутой на offset: A — в r, B — в g; за краем — с другой стороны
vec2 at(vec2 offset) {
  return texture(uState, (gl_FragCoord.xy + offset) / uResolution).rg;
}

void main() {
  if (uFrame == 0) {
    // везде A = 1, B = 0; кое-где квадратные капли B = 1 (8×8 клеток)
    float drop = step(0.93, hash(floor(gl_FragCoord.xy / 8.0)));
    fragColor = vec4(1.0, drop, 0.0, 1.0);
    return;
  }
  vec2 s = at(vec2(0.0));`;

const RD_SOLUTION = `${RD_TOP}

  // 1. лапласиан: соседи по сторонам с весом 0.2, по диагоналям 0.05, сама клетка −1 (сумма весов 0)
  vec2 lap = -s
    + 0.2 * (at(vec2(1.0, 0.0)) + at(vec2(-1.0, 0.0)) + at(vec2(0.0, 1.0)) + at(vec2(0.0, -1.0)))
    + 0.05 * (at(vec2(1.0, 1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, -1.0)));

  // 2. реакция A + 2B → 3B, подача A и убыль B
  float a = s.x;
  float b = s.y;
  float abb = a * b * b;
  float na = a + (DA * lap.x - abb + uFeed * (1.0 - a)) * DT;
  float nb = b + (DB * lap.y + abb - (uKill + uFeed) * b) * DT;

  // кисть: капнуть B мышью
  if (uMouseDown > 0.5 && distance(gl_FragCoord.xy, uMouse) < 3.0) nb = 1.0;

  fragColor = vec4(clamp(na, 0.0, 1.0), clamp(nb, 0.0, 1.0), 0.0, 1.0);
}
`;

export const reactionDemo = playground({
  id: 'shader18-reaction',
  title: 'Реакция-диффузия Грея — Скотта: двигай f и k, капай B мышью',
  env: 'glsl',
  state: [256, 128],
  steps: 12,
  display: RD_DISPLAY,
  code: RD_SOLUTION,
});

export const flowDemo = playground({
  id: 'shader18-flow',
  title: '16 384 частицы в вихревом потоке: позиции живут в текстуре 128×128',
  env: 'glsl',
  state: [128, 128],
  display: 'points',
  aspect: 1.6,
  code: `
${HEAD}
uniform float uTime;
uniform float uSpeed; // @range 0.05 0.6 0.25 — скорость потока
uniform int uSwirl;   // @range 1 6 3 — сколько вихрей по каждой оси
uniform bool uMidpoint; // @toggle true — метод середины (RK2); выключи — простой Эйлер

${HASH}

const float TAU = 6.2831853;
const float DT = 1.0 / 60.0;

// функция тока ψ(x, y): поток течёт ВДОЛЬ её линий уровня (как вода вдоль изобат)
// целые частоты — чтобы поле повторялось с периодом 1 и стыковалось на краях экрана
float psi(vec2 p) {
  float n = float(uSwirl);
  return sin(TAU * n * p.x + 0.4 * uTime) * cos(TAU * n * p.y)
       + 0.5 * sin(TAU * (n + 1.0) * (p.x + p.y) - 0.3 * uTime);
}

// ротор (curl): v = (∂ψ/∂y, −∂ψ/∂x) — поле без источников и стоков, частицы не слипаются в точки
vec2 curl(vec2 p) {
  const float e = 0.0005;
  float dx = (psi(p + vec2(e, 0.0)) - psi(p - vec2(e, 0.0))) / (2.0 * e);
  float dy = (psi(p + vec2(0.0, e)) - psi(p - vec2(0.0, e))) / (2.0 * e);
  return vec2(dy, -dx);
}

void main() {
  if (uFrame == 0) {
    // частица = клетка: случайная позиция по всему экрану, скорость 0
    vec2 id = gl_FragCoord.xy;
    fragColor = vec4(hash(id), hash(id + 31.7), 0.0, 0.0);
    return;
  }
  vec2 pos = texture(uState, gl_FragCoord.xy / uResolution).xy;
  // делим на 2π·n — чтобы uSpeed не зависел от числа вихрей
  float scale = uSpeed / (TAU * float(uSwirl));
  // метод середины (RK2): скорость берём не в начале шага, а в его середине.
  // Простой Эйлер на вихре каждый шаг чуть «срезает» по касательной наружу — частицы
  // уходили бы из центров вихрей и копились на их границах.
  vec2 mid = pos + curl(pos) * scale * DT * 0.5;
  vec2 vel = uMidpoint ? curl(mid) * scale : curl(pos) * scale;
  pos = fract(pos + vel * DT); // fract: вышла за край — появилась с другой стороны
  // (b, a) — скорость: шейдер показа красит быстрые частицы в оранжевый
  fragColor = vec4(pos, vel);
}
`,
});

// ───────────────────────── задачи ─────────────────────────

export const fadeTrail = exercise({
  id: 'shader18-fade-trail',
  title: 'Рисующий след, который тает',
  level: 'J',
  env: 'glsl',
  state: [48, 24],
  target: false,
  starter: `
${HEAD}
${MOUSE}
uniform float uDecay; // @range 0.8 0.99 0.93 — какая доля яркости остаётся за шаг

void main() {
  vec2 cell = gl_FragCoord.xy;

  // TODO: прочитай, что эта клетка хранила шагом раньше (канал r из uState),
  //       и оставь от этого долю uDecay
  float v = 0.0;

  // кисть: пока кнопка нажата, клетки ближе 2 клеток к курсору — яркость 1
  if (uMouseDown > 0.5 && distance(cell, uMouse) < 2.0) v = 1.0;

  fragColor = vec4(vec3(v), 1.0);
}
`,
  solution: `
${HEAD}
${MOUSE}
uniform float uDecay; // @range 0.8 0.99 0.93 — какая доля яркости остаётся за шаг

void main() {
  vec2 cell = gl_FragCoord.xy;

  float prev = texture(uState, cell / uResolution).r;
  float v = prev * uDecay;

  // кисть: пока кнопка нажата, клетки ближе 2 клеток к курсору — яркость 1
  if (uMouseDown > 0.5 && distance(cell, uMouse) < 2.0) v = 1.0;

  fragColor = vec4(vec3(v), 1.0);
}
`,
  tests: `
it('за шаг остаётся доля uDecay: 0.8 → 0.4 → 0.2 при uDecay = 0.5', async () => {
  const opts = { size: [12, 12], init: () => [0.8, 0, 0, 1], uniforms: { uDecay: 0.5 } };
  const one = await simulate(opts);
  expect(one.px(3, 4)[0]).toBeCloseTo(0.4, 5);
  const two = await simulate({ ...opts, steps: 2 });
  expect(two.px(10, 1)[0]).toBeCloseTo(0.2, 5);
  const slow = await simulate({ ...opts, uniforms: { uDecay: 0.9 } });
  expect(slow.px(6, 6)[0]).toBeCloseTo(0.72, 5);
});
it('каждая клетка читает СВОЁ прошлое значение', async () => {
  const start = (x, y) => x / 10 + y / 100;
  const img = await simulate({ size: [12, 12], init: (x, y) => [start(x, y), 0, 0, 1], uniforms: { uDecay: 0.5 } });
  const wrong = [];
  for (const [x, y] of [[0, 0], [7, 3], [11, 11], [5, 9], [2, 10]]) {
    const got = img.px(x, y)[0];
    if (Math.abs(got - start(x, y) / 2) > 1e-5) wrong.push('клетка (' + x + ', ' + y + '): ждали ' + start(x, y) / 2 + ', получили ' + got);
  }
  expect(wrong).toEqual([]);
});
it('кисть: при нажатой кнопке рядом с курсором — 1, без нажатия — ничего не рисуется', async () => {
  const pressed = await simulate({ size: [12, 12], init: () => [0, 0, 0, 1], uniforms: { uDecay: 0.9, uMouse: [5.5, 5.5], uMouseDown: 1 } });
  expect(pressed.px(5, 5)[0]).toBe(1);
  expect(pressed.px(6, 6)[0]).toBe(1);
  expect(pressed.px(9, 5)[0]).toBe(0);
  const released = await simulate({ size: [12, 12], init: () => [0, 0, 0, 1], uniforms: { uDecay: 0.9, uMouse: [5.5, 5.5], uMouseDown: 0 } });
  expect(released.px(5, 5)[0]).toBe(0);
});
`,
  hints: [
    'Прошлое значение этой клетки: `texture(uState, cell / uResolution).r` — координата клетки, делённая на размер, попадает ровно в центр её texel.',
    'Таяние — умножение: `v = prev * uDecay`. Через n шагов останется `uDecay` в степени n.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Откуда «прошлое»',
        text: 'Шейдер сам по себе ничего не помнит. Помнит текстура: песочница кладёт в `uState` то, что этот же шейдер записал шагом раньше. Клетка с центром `gl_FragCoord = (5.5, 5.5)` в поле 12×12 читает uv `(5.5/12, 5.5/12) = (0.458, 0.458)` — это центр texel (5, 5), то есть её собственное прошлое значение.',
        code: `float prev = texture(uState, cell / uResolution).r;`,
      },
      {
        title: 'Таяние на числах',
        text: 'При `uDecay = 0.93` яркость 1 через шаг станет 0.93, через два — 0.8649, через 10 — 0.93¹⁰ ≈ 0.484. Половина остаётся через `ln 0.5 / ln 0.93 ≈ 9.6` шага, то есть след живёт около шестой доли секунды на 60 кадрах в секунду.',
        code: `float v = prev * uDecay;`,
      },
      {
        title: 'Почему кисть после таяния',
        text: 'Сначала гасим прошлое, потом рисуем новое: клетки под курсором получают ровно 1. Если поменять порядок, свежий мазок сразу потеряет долю яркости — 0.93 вместо 1.',
      },
    ],
    mistakes: [
      'Читать `texture(uState, cell)` без деления на `uResolution`: координаты текстуры — 0..1, а не номера клеток; при REPEAT все клетки прочитают один и тот же texel.',
      'Объявить ещё один `uniform float uPrev` и надеяться, что JS его обновит: значение одного пикселя хранится только в текстуре.',
    ],
  },
});

export const wrapShift = exercise({
  id: 'shader18-wrap-shift',
  title: 'Бегущая строка исчезает на краю',
  level: 'M',
  kind: 'bug',
  env: 'glsl',
  state: [32, 8],
  steps: 0.2,
  starter: `
${HEAD}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); // номер клетки: (0, 0), (1, 0), …

  if (uFrame == 0) {
    // начальный узор: наклонные полоски в левой половине
    float on = float((p.x + p.y) % 8 < 2 && p.x < 16);
    fragColor = vec4(on, on * 0.6, 0.2, 1.0);
    return;
  }

  // каждый шаг узор сдвигается на клетку вправо: клетка берёт значение соседа слева.
  // Ушедшее за правый край должно появляться слева — но почему-то пропадает.
  fragColor = texelFetch(uState, p - ivec2(1, 0), 0);
}
`,
  solution: `
${HEAD}

void main() {
  ivec2 p = ivec2(gl_FragCoord.xy); // номер клетки: (0, 0), (1, 0), …

  if (uFrame == 0) {
    // начальный узор: наклонные полоски в левой половине
    float on = float((p.x + p.y) % 8 < 2 && p.x < 16);
    fragColor = vec4(on, on * 0.6, 0.2, 1.0);
    return;
  }

  // texelFetch не повторяет текстуру: номер соседа заворачиваем сами.
  // + size.x — чтобы не брать % от отрицательного числа (для −1 результат в GLSL не определён)
  ivec2 size = ivec2(uResolution);
  ivec2 from = ivec2((p.x - 1 + size.x) % size.x, p.y);
  fragColor = texelFetch(uState, from, 0);
}
`,
  tests: `
const W = 6;
const H = 2;
const start = (x, y) => [x + 10 * y + 1, 0.5, 0.25, 1];
it('середина: клетка берёт значение соседа слева', async () => {
  const img = await simulate({ size: [W, H], init: start });
  expect(img.px(3, 0)[0]).toBe(start(2, 0)[0]);
  expect(img.px(5, 1)[0]).toBe(start(4, 1)[0]);
});
it('левый столбец берёт значение из ПРАВОГО (ушедшее вправо возвращается слева)', async () => {
  const img = await simulate({ size: [W, H], init: start });
  expect(img.px(0, 0)).toEqual(start(W - 1, 0));
  expect(img.px(0, 1)).toEqual(start(W - 1, 1));
});
it('за W шагов узор делает полный круг и возвращается целиком', async () => {
  const img = await simulate({ size: [W, H], init: start, steps: W });
  const wrong = [];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++)
      if (img.px(x, y)[0] !== start(x, y)[0]) wrong.push('(' + x + ', ' + y + '): ' + img.px(x, y)[0] + ' вместо ' + start(x, y)[0]);
  expect(wrong).toEqual([]);
});
`,
  hints: [
    'Что вернёт `texelFetch` для клетки x = −1? У него нет режима повторения: за пределами текстуры значение не определено (Chrome даёт нули — чёрный и прозрачный).',
    'Заверни номер сам: `(p.x - 1 + size.x) % size.x`, где `size = ivec2(uResolution)`. Прибавка `size.x` — чтобы делимое не было отрицательным.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Где теряется',
        text: 'Клетка x = 0 просит соседа `p − (1, 0) = (−1, y)`. `texelFetch` читает texel по целому номеру и **не** смотрит на режим повторения (REPEAT действует только на `texture` с координатами 0..1). Вне текстуры результат в WebGL не определён; Chrome возвращает `(0, 0, 0, 0)`, и левый столбец каждый шаг становится чёрным — всё, что доезжает до правого края, исчезает.',
      },
      {
        title: 'Заворачиваем номер',
        text: 'Поле шириной 6: для x = 0 нужен сосед 5. `(0 − 1 + 6) % 6 = 5`, для x = 3: `(3 − 1 + 6) % 6 = 2`. Без `+ size.x` получилось бы `(−1) % 6` — для отрицательных операндов `%` в GLSL ES 3.00 не определён (на разных GPU −1 или 5).',
        code: `ivec2 size = ivec2(uResolution);
ivec2 from = ivec2((p.x - 1 + size.x) % size.x, p.y);
fragColor = texelFetch(uState, from, 0);`,
      },
      {
        title: 'Как ещё',
        text: 'То же через `texture` с координатами: `texture(uState, (gl_FragCoord.xy - vec2(1.0, 0.0)) / uResolution)` — uv = (−0.5/6, …) отрицательная, и REPEAT сам приведёт её к последнему столбцу. Плюс: короче и работает с фильтрацией. Минус: зависит от настройки текстуры (CLAMP_TO_EDGE даст «прилипание» к краю), а `texelFetch` читает ровно указанный texel — его выбирают, когда важна точная адресация (данные, а не картинка).',
      },
    ],
    mistakes: [
      'Писать `(p.x - 1) % size.x`: для x = 0 делимое −1, результат не определён.',
      'Использовать `mod` для `int`: в GLSL `mod` — для float; для целых — оператор `%` (только неотрицательные).',
    ],
  },
});

export const neighbourCount = exercise({
  id: 'shader18-neighbours',
  title: 'Сколько живых соседей у клетки',
  level: 'M',
  env: 'glsl',
  state: [48, 24],
  steps: 0.25,
  display: `
#version 300 es
precision highp float;

uniform sampler2D uState;
in vec2 vUv;
out vec4 fragColor;

void main() {
  vec4 s = texture(uState, vUv);
  // живая — белая; мёртвая — тем теплее, чем больше у неё живых соседей (4 и больше — самый тёплый)
  vec3 heat = mix(vec3(0.05, 0.07, 0.15), vec3(1.0, 0.45, 0.1), s.g / 4.0);
  fragColor = vec4(s.r > 0.5 ? vec3(1.0) : heat, 1.0);
}
`,
  starter: `
${HEAD}

${HASH}

${CELL_AT}

void main() {
${LIFE_INIT}
  float alive = cellAt(vec2(0.0)); // клетка не меняется: только считаем соседей

  // TODO: n — сколько из восьми соседей живые (у живой клетки r = 1, у мёртвой 0)
  float n = 0.0;

  fragColor = vec4(alive, n, 0.0, 1.0);
}
`,
  solution: `
${HEAD}

${HASH}

${CELL_AT}

void main() {
${LIFE_INIT}
  float alive = cellAt(vec2(0.0)); // клетка не меняется: только считаем соседей

${COUNT}

  fragColor = vec4(alive, n, 0.0, 1.0);
}
`,
  tests: `
const live = (cells) => (x, y) => [cells.some(([cx, cy]) => cx === x && cy === y) ? 1 : 0, 0, 0, 1];
const count = (img, x, y) => img.px(x, y)[1];
it('палочка из трёх клеток: соседи в центре, над и под ней, сбоку', async () => {
  const img = await simulate({ size: [7, 5], init: live([[2, 2], [3, 2], [4, 2]]) });
  const got = { centre: count(img, 3, 2), above: count(img, 3, 3), below: count(img, 3, 1), left: count(img, 1, 2), far: count(img, 0, 2) };
  expect(got).toEqual({ centre: 2, above: 3, below: 3, left: 1, far: 0 });
});
it('сама клетка себя не считает, канал r остаётся как был', async () => {
  const img = await simulate({ size: [5, 5], init: live([[2, 2]]) });
  expect(count(img, 2, 2)).toBe(0);
  expect(img.px(2, 2)[0]).toBe(1);
  expect(img.px(1, 1)[0]).toBe(0);
  expect(count(img, 1, 1)).toBe(1);
});
it('все восемь соседей живы — 8; поле склеено по краям', async () => {
  const ring = [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]];
  const img = await simulate({ size: [6, 6], init: live(ring) });
  expect(count(img, 1, 1)).toBe(8);
  // клетка (5, 5) — сосед (0, 0) через угол поля
  const corner = await simulate({ size: [6, 6], init: live([[0, 0]]) });
  expect(count(corner, 5, 5)).toBe(1);
  expect(count(corner, 5, 0)).toBe(1);
});
`,
  hints: [
    'Два вложенных цикла `for (int dy = -1; dy <= 1; dy++)` и такой же по dx — девять клеток; центральную (0, 0) пропусти через `continue`.',
    'В цикле складывай `cellAt(vec2(dx, dy))`: у живой клетки r = 1, у мёртвой 0 — сумма и есть число живых.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Сосед — это сдвиг координаты',
        text: 'Клетка (3, 2) имеет центр `gl_FragCoord = (3.5, 2.5)`. Сосед справа сверху — `(4.5, 3.5)`, его uv в поле 7×5 — `(0.643, 0.7)`, ровно центр texel (4, 3). Поэтому `cellAt(vec2(1.0, 1.0))` — просто чтение со сдвигом на целую клетку.',
      },
      {
        title: 'Цикл 3×3 без центра',
        text: 'Перебираем dx и dy от −1 до 1 — девять пар, пару (0, 0) пропускаем. Для палочки (2,2), (3,2), (4,2) центр (3, 2) видит живыми (2,2) и (4,2) — n = 2; клетка (3, 3) над ней видит все три — n = 3.',
        code: `${COUNT}`,
      },
      {
        title: 'Края поля',
        text: 'Для клетки (5, 5) в поле 6×6 сосед (6, 6) — это uv `(6.5/6, 6.5/6) = (1.083, 1.083)`. Текстура состояния повторяется (REPEAT), и 1.083 превращается в 0.083 — texel (0, 0). Поле склеено в тор: края не ограничивают узор.',
      },
    ],
    mistakes: [
      'Цикл до `dy < 1` вместо `dy <= 1`: пропадает верхний ряд соседей.',
      'Считать и саму клетку: у живой клетки n станет на 1 больше, и правило «Жизни» в следующей задаче сломается.',
    ],
  },
});

const LIFE_SOLUTION = `
${HEAD}
${MOUSE}

${HASH}

${CELL_AT}

void main() {
${LIFE_INIT}
  float alive = cellAt(vec2(0.0));

${COUNT}

  // правило Конвея B3/S23: рождается при 3 соседях, выживает при 2 или 3
  float next = (n == 3.0 || (alive == 1.0 && n == 2.0)) ? 1.0 : 0.0;

  // кисть: зажми кнопку и рисуй живые клетки
  if (uMouseDown > 0.5 && distance(gl_FragCoord.xy, uMouse) < 1.5) next = 1.0;

  fragColor = vec4(vec3(next), 1.0);
}
`;

export const gameOfLife = exercise({
  id: 'shader18-life',
  title: '🔧 Своя игра «Жизнь» на GPU',
  level: 'M',
  env: 'glsl',
  state: [48, 24],
  steps: 0.25,
  starter: `
${HEAD}
${MOUSE}

${HASH}

${CELL_AT}

void main() {
${LIFE_INIT}
  float alive = cellAt(vec2(0.0));

  // TODO 1: n — число живых соседей (как в прошлой задаче)
  // TODO 2: правило: мёртвая с 3 соседями рождается, живая с 2 или 3 выживает, остальные — мёртвые
  float next = alive;

  // кисть: зажми кнопку и рисуй живые клетки
  if (uMouseDown > 0.5 && distance(gl_FragCoord.xy, uMouse) < 1.5) next = 1.0;

  fragColor = vec4(vec3(next), 1.0);
}
`,
  solution: LIFE_SOLUTION,
  tests: `
const W = 12;
const H = 10;
const fromCells = (cells) => (x, y) => [cells.some(([cx, cy]) => cx === x && cy === y) ? 1 : 0, 0, 0, 1];
// эталон на JS: то же правило на склеенном поле
function lifeJS(grid) {
  const at = (x, y) => grid[((y + H) % H) * W + ((x + W) % W)];
  return grid.map((alive, i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    let n = 0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (dx || dy) n += at(x + dx, y + dy);
    return n === 3 || (alive && n === 2) ? 1 : 0;
  });
}
const read = (img) => Array.from({ length: W * H }, (_, i) => img.px(i % W, Math.floor(i / W))[0]);
const differ = (got, want) => got.flatMap((v, i) => (v === want[i] ? [] : ['(' + (i % W) + ', ' + Math.floor(i / W) + '): ' + v + ' вместо ' + want[i]]));

it('мигалка: горизонтальная палочка становится вертикальной и обратно', async () => {
  const init = fromCells([[4, 4], [5, 4], [6, 4]]);
  const one = await simulate({ size: [W, H], init });
  expect([one.px(5, 3)[0], one.px(5, 4)[0], one.px(5, 5)[0], one.px(4, 4)[0], one.px(6, 4)[0]]).toEqual([1, 1, 1, 0, 0]);
  const two = await simulate({ size: [W, H], init, steps: 2 });
  expect([two.px(4, 4)[0], two.px(5, 4)[0], two.px(6, 4)[0], two.px(5, 5)[0]]).toEqual([1, 1, 1, 0]);
});
it('одиночество и теснота: одинокая клетка умирает, центр «плюса» (4 соседа) умирает', async () => {
  const lone = await simulate({ size: [W, H], init: fromCells([[2, 2]]) });
  expect(lone.px(2, 2)[0]).toBe(0);
  const plus = await simulate({ size: [W, H], init: fromCells([[5, 5], [4, 5], [6, 5], [5, 4], [5, 6]]) });
  expect(plus.px(5, 5)[0]).toBe(0);
});
it('квадрат 2×2 стоит на месте', async () => {
  const img = await simulate({ size: [W, H], init: fromCells([[3, 3], [4, 3], [3, 4], [4, 4]]), steps: 3 });
  expect([img.px(3, 3)[0], img.px(4, 4)[0], img.px(2, 3)[0], img.px(5, 4)[0]]).toEqual([1, 1, 0, 0]);
});
it('случайное поле: 6 поколений совпадают с эталоном, в том числе через края', async () => {
  let seed = 3;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  let want = Array.from({ length: W * H }, () => (rand() < 0.35 ? 1 : 0));
  const start = want.slice();
  for (let i = 0; i < 6; i++) want = lifeJS(want);
  const img = await simulate({ size: [W, H], init: (x, y) => [start[y * W + x], 0, 0, 1], steps: 6 });
  expect(differ(read(img), want)).toEqual([]);
});
`,
  hints: [
    'Подсчёт соседей — тот же двойной цикл, что в прошлой задаче: девять клеток без центральной.',
    'Правило одной строкой: `next = (n == 3.0 || (alive == 1.0 && n == 2.0)) ? 1.0 : 0.0`. Сравнивать float на равенство здесь можно: n — сумма точных 0 и 1.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Правило на числах',
        text: 'Палочка (4,4), (5,4), (6,4). Клетка (5, 5) над центром: мёртвая, соседи — все три клетки палочки, n = 3 → рождается. Центр (5, 4): живая, соседи (4,4) и (6,4), n = 2 → выживает. Край (4, 4): живая, сосед только (5, 4), n = 1 → умирает. Получилась вертикальная палочка — следующий шаг вернёт горизонтальную.',
      },
      {
        title: 'Весь шейдер',
        text: 'Каждая клетка независимо: прочитала себя и восьмерых соседей из СТАРОЙ текстуры, записала себя в НОВУЮ. Порядок, в котором GPU считает клетки, не важен — все читают одно и то же прошлое поколение. Ровно поэтому нужны две текстуры.',
        code: `${COUNT}

float next = (n == 3.0 || (alive == 1.0 && n == 2.0)) ? 1.0 : 0.0;`,
      },
      {
        title: 'Как ещё',
        text: 'Без if и сравнений: `next = step(abs(n - 3.0), 0.5) + alive * step(abs(n - 2.0), 0.5)` — 1, если n ≈ 3, плюс 1 для живой при n ≈ 2 (обе части не бывают 1 одновременно). Другие правила «жизнеподобных» автоматов (B36/S23 «HighLife», B2/S «Seeds») — та же схема с другими числами. На CPU поле 1920×1080 за шаг — 2 млн клеток × 9 чтений; GPU делает это за доли миллисекунды.',
      },
    ],
    mistakes: [
      'Писать результат только в r и оставлять g, b от init: на экране цвета поплывут (показ копирует rgb), а `cellAt` читает только r — правило не пострадает, но картинка станет странной.',
      'Считать «выживает при 2 или 3» и для мёртвых клеток: мёртвая с 2 соседями тогда оживёт, и поле быстро зальётся.',
    ],
  },
});

export const grayScott = exercise({
  id: 'shader18-gray-scott',
  title: '🔧 Реакция-диффузия: шаг Грея — Скотта',
  level: 'S',
  env: 'glsl',
  state: [256, 128],
  steps: 12,
  display: RD_DISPLAY,
  starter: `${RD_TOP}

  // TODO 1: лапласиан lap (для A и B сразу — это vec2): соседи по сторонам с весом 0.2,
  //         по диагоналям 0.05, сама клетка с весом −1
  // TODO 2: новые A и B по формулам Грея — Скотта (см. урок), шаг DT, результат в 0..1
  float na = s.x;
  float nb = s.y;

  // кисть: капнуть B мышью
  if (uMouseDown > 0.5 && distance(gl_FragCoord.xy, uMouse) < 3.0) nb = 1.0;

  fragColor = vec4(clamp(na, 0.0, 1.0), clamp(nb, 0.0, 1.0), 0.0, 1.0);
}
`,
  solution: RD_SOLUTION,
  tests: `
const W = 10;
const H = 8;
const F = 0.0367;
const K = 0.0649;
const u = { uFeed: F, uKill: K };
// эталон на JS: тот же шаг на склеенном поле; cells — массив [A, B]
function stepJS(cells) {
  const at = (x, y) => cells[((y + H) % H) * W + ((x + W) % W)];
  return cells.map(([a, b], i) => {
    const x = i % W;
    const y = Math.floor(i / W);
    const lap = [0, 1].map((c) =>
      -cells[i][c] +
      0.2 * (at(x + 1, y)[c] + at(x - 1, y)[c] + at(x, y + 1)[c] + at(x, y - 1)[c]) +
      0.05 * (at(x + 1, y + 1)[c] + at(x - 1, y + 1)[c] + at(x + 1, y - 1)[c] + at(x - 1, y - 1)[c]));
    const abb = a * b * b;
    const clamp = (v) => Math.min(1, Math.max(0, v));
    return [clamp(a + (1.0 * lap[0] - abb + F * (1 - a))), clamp(b + (0.5 * lap[1] + abb - (K + F) * b))];
  });
}
it('пустое поле (A = 1, B = 0) не меняется', async () => {
  const img = await simulate({ size: [W, H], init: () => [1, 0, 0, 1], steps: 5, uniforms: u });
  expect([img.px(3, 3)[0], img.px(3, 3)[1], img.px(9, 7)[0]]).toEqual([1, 0, 1]);
});
it('ровное поле: работают только подача A и убыль B', async () => {
  const feed = await simulate({ size: [W, H], init: () => [0.5, 0, 0, 1], uniforms: u });
  expect(feed.px(4, 4)[0]).toBeCloseTo(0.5 + F * 0.5, 5);
  const kill = await simulate({ size: [W, H], init: () => [0, 0.5, 0, 1], uniforms: u });
  expect(kill.px(4, 4)[1]).toBeCloseTo(0.5 - (K + F) * 0.5, 5);
  const react = await simulate({ size: [W, H], init: () => [0.5, 0.25, 0, 1], uniforms: u });
  expect(react.px(1, 1)[0]).toBeCloseTo(0.5 - 0.5 * 0.0625 + F * 0.5, 5);
  expect(react.px(1, 1)[1]).toBeCloseTo(0.25 + 0.5 * 0.0625 - (K + F) * 0.25, 5);
});
it('капля B: 1 и 4 шага совпадают с эталоном во всех клетках (лапласиан, края)', async () => {
  const drop = (x, y) => (x >= 3 && x <= 5 && y >= 2 && y <= 4) || (x === 9 && y === 0);
  let want = Array.from({ length: W * H }, (_, i) => (drop(i % W, Math.floor(i / W)) ? [0.5, 1] : [1, 0]));
  const init = (x, y) => [...want[y * W + x], 0, 1];
  const check = (img, ref) => {
    const wrong = [];
    for (let i = 0; i < W * H; i++) {
      const [x, y] = [i % W, Math.floor(i / W)];
      const [a, b] = img.px(x, y);
      if (Math.abs(a - ref[i][0]) > 1e-4 || Math.abs(b - ref[i][1]) > 1e-4)
        wrong.push('(' + x + ', ' + y + '): A, B = ' + a.toFixed(4) + ', ' + b.toFixed(4) + ' вместо ' + ref[i][0].toFixed(4) + ', ' + ref[i][1].toFixed(4));
    }
    return wrong.slice(0, 5);
  };
  const one = await simulate({ size: [W, H], init, uniforms: u });
  let ref = stepJS(want);
  expect(check(one, ref)).toEqual([]);
  const four = await simulate({ size: [W, H], init, uniforms: u, steps: 4 });
  for (let i = 0; i < 3; i++) ref = stepJS(ref);
  expect(check(four, ref)).toEqual([]);
});
`,
  hints: [
    'Лапласиан сразу для двух веществ: `vec2 lap = -s + 0.2 * (at(vec2(1.0, 0.0)) + …4 стороны) + 0.05 * (…4 диагонали)`. `at` возвращает vec2 — (A, B) соседа.',
    'Формулы: `na = a + (DA * lap.x - a*b*b + uFeed * (1.0 - a)) * DT`, `nb = b + (DB * lap.y + a*b*b - (uKill + uFeed) * b) * DT`.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Лапласиан: «насколько я не похож на соседей»',
        text: 'Клетка A = 1, у соседа справа A = 0.5, у остальных 1: `−1 + 0.2·(0.5 + 1 + 1 + 1) + 0.05·4 = −1 + 0.7 + 0.2 = −0.1`. Отрицательный — клетка «выше» среднего соседей, и диффузия её понизит. Сумма весов `−1 + 4·0.2 + 4·0.05 = 0`: ровное поле даёт 0 — ничего не течёт.',
        code: `vec2 lap = -s
  + 0.2 * (at(vec2(1.0, 0.0)) + at(vec2(-1.0, 0.0)) + at(vec2(0.0, 1.0)) + at(vec2(0.0, -1.0)))
  + 0.05 * (at(vec2(1.0, 1.0)) + at(vec2(-1.0, 1.0)) + at(vec2(1.0, -1.0)) + at(vec2(-1.0, -1.0)));`,
      },
      {
        title: 'Реакция на числах',
        text: 'Ровное поле A = 0.5, B = 0.25 (лапласиан 0), f = 0.0367, k = 0.0649. `a·b² = 0.5 · 0.0625 = 0.03125`. A: `0.5 − 0.03125 + 0.0367 · 0.5 = 0.4871`. B: `0.25 + 0.03125 − (0.0649 + 0.0367) · 0.25 = 0.2559`. A расходуется на реакцию и подпитывается; B растёт за счёт реакции и убывает.',
        code: `float abb = a * b * b;
float na = a + (DA * lap.x - abb + uFeed * (1.0 - a)) * DT;
float nb = b + (DB * lap.y + abb - (uKill + uFeed) * b) * DT;`,
      },
      {
        title: 'Почему clamp и почему DT = 1',
        text: 'Явная схема (новое значение по старому) устойчива, пока шаг не слишком велик: для этого ядра худший узор — шахматка, на ней лапласиан равен −1.6 от значения, и `1 − 1.6 · DA · DT` должно быть не меньше −1, то есть `DA · DT ≤ 1.25`. При DT = 1 запас есть. `clamp` — страховка: концентрация физически в 0..1, и редкий выброс не разрастётся.',
      },
    ],
    mistakes: [
      'Перепутать знаки: в A реакция ВЫЧИТАЕТСЯ (A расходуется), в B — прибавляется (B рождается).',
      'Взять убыль B как `uKill * b`: в модели Грея — Скотта B уходит со скоростью (k + f) — подача «разбавляет» оба вещества.',
      'Поднять DT до 1.5 ради скорости: шахматная рябь растёт в 1.4 раза за шаг и за пару сотен шагов заливает поле. Быстрее — значит больше шагов за кадр (steps), а не больше DT.',
    ],
  },
});

export const particles = exercise({
  id: 'shader18-particles',
  title: 'Частицы в текстуре: гравитация, отскок, края',
  level: 'S',
  env: 'glsl',
  state: [64, 64],
  display: 'points',
  aspect: 1.6,
  starter: `
${HEAD}
uniform float uGravity; // @range -2 0 -0.8 — ускорение по y, доли экрана в секунду²
uniform float uBounce;  // @range 0 1 0.8 — какая доля скорости остаётся после отскока

${HASH}

const float DT = 1.0 / 60.0; // шаг: 1/60 секунды

void main() {
  if (uFrame == 0) {
    // клетка = частица: позиция (r, g) в долях экрана, скорость (b, a) — доли экрана в секунду
    vec2 id = gl_FragCoord.xy;
    vec2 pos = vec2(hash(id), 0.5 + 0.5 * hash(id + 17.0));
    vec2 vel = vec2(hash(id + 3.0) - 0.5, hash(id + 9.0)) * 0.8;
    fragColor = vec4(pos, vel);
    return;
  }
  vec4 s = texture(uState, gl_FragCoord.xy / uResolution);
  vec2 pos = s.xy;
  vec2 vel = s.zw;

  // TODO 1: скорость меняет ускорение: по y прибавляется uGravity · DT
  // TODO 2: позиция меняется на НОВУЮ скорость · DT
  // TODO 3: пол: если pos.y < 0 — отрази позицию (pos.y = −pos.y) и скорость (vel.y = −vel.y · uBounce)
  // TODO 4: по x экран замкнут: вышла справа — появилась слева (и наоборот)

  fragColor = vec4(pos, vel);
}
`,
  solution: `
${HEAD}
uniform float uGravity; // @range -2 0 -0.8 — ускорение по y, доли экрана в секунду²
uniform float uBounce;  // @range 0 1 0.8 — какая доля скорости остаётся после отскока

${HASH}

const float DT = 1.0 / 60.0; // шаг: 1/60 секунды

void main() {
  if (uFrame == 0) {
    // клетка = частица: позиция (r, g) в долях экрана, скорость (b, a) — доли экрана в секунду
    vec2 id = gl_FragCoord.xy;
    vec2 pos = vec2(hash(id), 0.5 + 0.5 * hash(id + 17.0));
    vec2 vel = vec2(hash(id + 3.0) - 0.5, hash(id + 9.0)) * 0.8;
    fragColor = vec4(pos, vel);
    return;
  }
  vec4 s = texture(uState, gl_FragCoord.xy / uResolution);
  vec2 pos = s.xy;
  vec2 vel = s.zw;

  vel.y += uGravity * DT;
  pos += vel * DT;
  if (pos.y < 0.0) {
    pos.y = -pos.y;
    vel.y = -vel.y * uBounce;
  }
  pos.x = fract(pos.x);

  fragColor = vec4(pos, vel);
}
`,
  tests: `
const one = (p) => () => p;
const sim = (p, uniforms) => simulate({ size: [1, 1], init: one(p), uniforms: { uGravity: 0, uBounce: 0.5, ...uniforms } });
it('без гравитации частица летит по прямой: x + vx · 1/60', async () => {
  const s = (await sim([0.5, 0.5, 0.6, -0.3])).px(0, 0);
  expect(s[0]).toBeCloseTo(0.51, 5);
  expect(s[1]).toBeCloseTo(0.495, 5);
  expect([s[2], s[3]].map((v) => +v.toFixed(5))).toEqual([0.6, -0.3]);
});
it('гравитация: сначала скорость, потом позиция по НОВОЙ скорости', async () => {
  const s = (await sim([0.5, 0.5, 0, 0], { uGravity: -1.2 })).px(0, 0);
  expect(s[3]).toBeCloseTo(-0.02, 5);
  expect(s[1]).toBeCloseTo(0.5 - 0.02 / 60, 6);
});
it('отскок от пола: позиция и скорость отражаются, скорость теряет долю', async () => {
  const s = (await sim([0.3, 0.001, 0, -0.6])).px(0, 0);
  expect(s[1]).toBeCloseTo(0.009, 5);
  expect(s[3]).toBeCloseTo(0.3, 5);
});
it('края по x склеены: справа → слева и слева → справа', async () => {
  const right = (await sim([0.995, 0.5, 0.6, 0])).px(0, 0);
  expect(right[0]).toBeCloseTo(0.005, 4);
  const left = (await sim([0.002, 0.5, -0.6, 0])).px(0, 0);
  expect(left[0]).toBeCloseTo(0.992, 4);
});
it('много частиц — каждая своя: клетка (x, y) двигает свою частицу', async () => {
  const img = await simulate({ size: [4, 2], init: (x, y) => [0.1 + 0.2 * x, 0.2 + 0.4 * y, 0.6, 0], uniforms: { uGravity: 0, uBounce: 0.5 } });
  expect([img.px(0, 0)[0], img.px(3, 1)[0], img.px(3, 1)[1]].map((v) => +v.toFixed(4))).toEqual([0.11, 0.71, 0.6]);
});
`,
  hints: [
    'Порядок «скорость, потом позиция»: `vel.y += uGravity * DT; pos += vel * DT;` — это полунеявный метод Эйлера.',
    'Отскок — `if (pos.y < 0.0) { pos.y = -pos.y; vel.y = -vel.y * uBounce; }`; края по x — `pos.x = fract(pos.x)`: дробная часть 1.005 — 0.005, а у −0.008 — 0.992.',
  ],
  walkthrough: {
    steps: [
      {
        title: 'Частица — это клетка',
        text: 'Текстура 64×64 — 4096 частиц: клетка (x, y) хранит частицу номер `y · 64 + x`, а четыре канала — её позицию и скорость. Шейдер шага выполняется по разу на клетку, то есть по разу на частицу, — и все 4096 считаются параллельно.',
      },
      {
        title: 'Шаг на числах',
        text: 'Частица в (0.5, 0.5) стоит, uGravity = −1.2. Скорость: `0 + (−1.2) · 1/60 = −0.02`. Позиция по новой скорости: `0.5 + (−0.02) · 1/60 = 0.49967`. Если сначала сдвинуть, а потом ускорить, частица на первом шаге не сдвинется вовсе — это явный Эйлер; он копит энергию, и отскоки растут. Полунеявный (сначала скорость) энергию почти сохраняет.',
        code: `vel.y += uGravity * DT;
pos += vel * DT;`,
      },
      {
        title: 'Отскок и края',
        text: 'Частица у пола: y = 0.001, vy = −0.6. После шага `y = 0.001 − 0.01 = −0.009` — под полом. Отражаем: y = 0.009, vy = 0.6 · 0.5 = 0.3. По x — `fract`: 0.995 + 0.01 = 1.005 → 0.005.',
        code: `if (pos.y < 0.0) {
  pos.y = -pos.y;
  vel.y = -vel.y * uBounce;
}
pos.x = fract(pos.x);`,
      },
    ],
    mistakes: [
      'Только `vel.y = -vel.y` без отражения позиции: частица остаётся под полом, на следующем шаге снова «отскакивает» и дрожит у пола.',
      'Записать позицию в r, g, а скорость — в отдельную текстуру без ping-pong: у каждой величины, которая меняется по самой себе, должна быть своя пара текстур.',
    ],
  },
});

// ───────────────────────── квизы ─────────────────────────

export const pingPongQuiz = quiz({
  id: 'shader18-pingpong-quiz',
  level: 'M',
  question: 'Почему для симуляции на GPU нужны ДВЕ текстуры, а не одна, в которую шейдер и пишет, и из которой читает?',
  options: [
    {
      text: 'Клетки считаются параллельно в неизвестном порядке: сосед мог бы прочитать уже новое значение вместо старого',
      correct: true,
      explain: 'Новое поколение должно зависеть только от старого. С одной текстурой результат зависит от порядка, а WebGL такую петлю обратной связи (feedback loop) вообще запрещает: draw call выдаст ошибку.',
    },
    { text: 'Одна float-текстура не помещается в память видеокарты', explain: 'Помещается: 1024×1024 RGBA32F — 16 МБ. Дело не в памяти.' },
    { text: 'Вторая текстура — резервная копия на случай потери контекста', explain: 'При потере контекста пропадают обе. Вторая нужна для чтения старого поколения.' },
    { text: 'Чтобы шейдер показа читал одну, а шейдер шага — другую', explain: 'Показ тоже читает текущее состояние — то, что записал последний шаг. Пару требует сам шаг.' },
  ],
});

export const bytesQuiz = quiz({
  id: 'shader18-bytes-quiz',
  level: 'S',
  question:
    'След тает: `v = prev * 0.96`, состояние хранится в 8-битной текстуре (RGBA8, значения k/255 с округлением до ближайшего). Сейчас в клетке 10/255. Что будет через 100 шагов?',
  options: [
    {
      text: 'Останется 10/255 навсегда',
      correct: true,
      explain: '10 · 0.96 = 9.6 → округление до ближайшего даёт снова 10. Для любого k ≤ 12 потеря k · 0.04 меньше половины ступеньки 0.5/255, и значение «застревает». Поэтому для симуляций берут float-текстуры (RGBA16F/RGBA32F).',
    },
    { text: '10 · 0.96¹⁰⁰ ≈ 0.17/255, то есть почти 0', explain: 'Так было бы в float. В 8 битах каждый шаг значение округляется обратно к 10.' },
    { text: 'Ровно 0: значение уменьшается на 1/255 за шаг', explain: 'Уменьшается не на ступеньку, а на 4% — меньше половины ступеньки, и округление его возвращает.' },
    { text: 'Будет колебаться между 9/255 и 10/255', explain: 'Каждый шаг даёт одно и то же 9.6 → 10, колебаться нечему.' },
  ],
});

export const stabilityQuiz = quiz({
  id: 'shader18-stability-quiz',
  level: 'S',
  question:
    'Диффузия явной схемой: `a += D · DT · lap`, лапласиан с весами 0.2 (стороны), 0.05 (диагонали), −1 (центр). На шахматке ±1 он равен −1.6 · a. При D = 1 с какого DT шахматная рябь начинает расти?',
  options: [
    {
      text: 'Больше 1.25',
      correct: true,
      explain: 'За шаг шахматка умножается на 1 − 1.6 · D · DT. Модуль больше 1 при DT > 2 / 1.6 = 1.25: при DT = 1.5 множитель −1.4 — знак меняется каждый шаг, амплитуда растёт в 1.4 раза.',
    },
    { text: 'Больше 1', explain: 'При DT = 1.1 множитель 1 − 1.76 = −0.76: рябь ещё затухает.' },
    { text: 'Больше 0.625', explain: 'При 0.625 множитель 0 — рябь гасится за один шаг. Это самый «быстрый» DT, а не граница.' },
    { text: 'Никогда: диффузия всегда сглаживает', explain: 'Настоящая — да. Явная схема с большим шагом «перелетает» через среднее, и ошибка растёт.' },
  ],
});
