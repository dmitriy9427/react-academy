import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий кусок для demo: свой кадр { width, height, data } → настоящий холст (ImageData нужен настоящий).
const SHOW = `
function showFrame(frame) {
  ctx.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
}
`;

// Веер отрезков из центра кадра во все стороны + крест — одна сцена для demo всех функций рисования линий.
const FAN = (name: string, color: string) => `
{
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  for (let i = 0; i < width * height; i++) frame.data.set([16, 19, 26, 255], i * 4);
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    ${name}(frame, 18, 18, 18 + Math.round(16 * Math.cos(a)), 18 + Math.round(16 * Math.sin(a)), ${color});
  }
  ${name}(frame, 40, 4, 46, 32, ${color});
  ${name}(frame, 60, 4, 50, 32, ${color});
  showFrame(frame);
}
`;

// Эталон для тестов: «на шаге i по длинной оси смещение по каждой оси = round(i · |Δ| / N) в сторону конца».
const REF = `
const BG = [0, 0, 0, 255], C = [255, 255, 255, 255];
const blank = (w = 64, h = 36) => {
  const f = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  for (let i = 0; i < w * h; i++) f.data.set(BG, i * 4);
  return f;
};
const put = (f, x, y, c) => {
  if (x >= 0 && y >= 0 && x < f.width && y < f.height) f.data.set(c, (y * f.width + x) * 4);
};
const refLine = (f, x0, y0, x1, y1, c) => {
  const ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0);
  const sx = x1 >= x0 ? 1 : -1, sy = y1 >= y0 ? 1 : -1;
  const n = Math.max(ax, ay);
  for (let i = 0; i <= n; i++) {
    const ox = n ? Math.round((i * ax) / n) : 0, oy = n ? Math.round((i * ay) / n) : 0;
    put(f, x0 + sx * ox, y0 + sy * oy, c);
  }
  return f;
};
const SAME = { count: 0, first: null };
`;

// ---------- Песочницы ----------

export const holesDemo = playground({
  id: 'rs-line-holes-demo',
  title: 'Наивная линия (слева) против DDA (справа)',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  code: `
// Слева — «в лоб»: y = k·x + b, идём по x. Справа — DDA: шагов столько, сколько по ДЛИННОЙ оси.
// Отрезки вращаются сами. Зажми мышь на холсте — конец отрезка пойдёт за ней.
const W = width, H = height;
const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };

function setPixel(x, y, color) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  frame.data.set(color, (y * W + x) * 4);
}

function naive(x0, y0, x1, y1, color) {
  const k = (y1 - y0) / (x1 - x0);
  const b = y0 - k * x0;
  for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++) setPixel(x, Math.round(k * x + b), color);
}

function dda(x0, y0, x1, y1, color) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const t = steps === 0 ? 0 : i / steps;
    setPixel(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t), color);
  }
}

function frameLoop(now) {
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);
  for (let y = 0; y < H; y++) setPixel(32, y, [70, 78, 96, 255]); // разделитель

  let angle = now / 2500;
  if (mouse.down) angle = Math.atan2(mouse.y - 18, (mouse.x % 32) - 16);
  const dx = Math.round(14 * Math.cos(angle)), dy = Math.round(14 * Math.sin(angle));

  naive(16 - dx, 18 - dy, 16 + dx, 18 + dy, [248, 113, 113, 255]);
  dda(48 - dx, 18 - dy, 48 + dx, 18 + dy, [74, 222, 128, 255]);

  ctx.putImageData(new ImageData(frame.data, W, H), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const wuDemo = playground({
  id: 'rs-line-wu-demo',
  title: 'Брезенхэм (слева) и Ву (справа): лесенка против сглаживания',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  code: `
// Слева пиксель либо закрашен, либо нет. Справа яркость делится между двумя соседями по доле покрытия.
// Поменяй SPEED на 0, а angle — на нужный, чтобы разглядеть один отрезок.
const SPEED = 1 / 6000;
const W = width, H = height;
const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
const BG = [16, 19, 26];

function mix(x, y, color, a) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  for (let c = 0; c < 3; c++) frame.data[i + c] = Math.round(frame.data[i + c] + (color[c] - frame.data[i + c]) * a);
}

// Один обход для обоих: i — шаг по длинной оси, t — точное смещение по короткой.
function line(x0, y0, x1, y1, color, smooth) {
  const ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0);
  const sx = x1 >= x0 ? 1 : -1, sy = y1 >= y0 ? 1 : -1;
  const steep = ay > ax;
  const M = Math.max(ax, ay), m = Math.min(ax, ay);
  for (let i = 0; i <= M; i++) {
    const t = M === 0 ? 0 : (i * m) / M;
    const q = Math.floor(t), f = t - q;
    const at = (off, a) => mix(x0 + sx * (steep ? off : i), y0 + sy * (steep ? i : off), color, a);
    if (smooth) { at(q, 1 - f); at(q + 1, f); }
    else at(Math.round(t), 1);
  }
}

function frameLoop(now) {
  for (let i = 0; i < W * H; i++) frame.data.set([BG[0], BG[1], BG[2], 255], i * 4);
  for (let y = 0; y < H; y++) mix(32, y, [70, 78, 96], 1);
  const angle = 0.3 + now * SPEED;
  const dx = Math.round(14 * Math.cos(angle)), dy = Math.round(14 * Math.sin(angle));
  line(16 - dx, 18 - dy, 16 + dx, 18 + dy, [240, 240, 240], false);
  line(48 - dx, 18 - dy, 48 + dx, 18 + dy, [240, 240, 240], true);
  ctx.putImageData(new ImageData(frame.data, W, H), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

// ---------- Задачи ----------

export const ddaSetup = exercise({
  id: 'rs-dda-setup',
  title: 'Сколько шагов и на сколько шагать',
  level: 'J',
  starter: `
// ddaSetup(x0, y0, x1, y1) — подготовка линии DDA от пикселя (x0, y0) к пикселю (x1, y1). Координаты целые.
// Вернуть { steps, dx, dy }:
//   steps — сколько шагов сделать: расстояние по ДЛИННОЙ оси (по той, где модуль разности больше);
//   dx, dy — на сколько меняются x и y за один шаг (дробные; со знаком — в сторону конца).
// Отрезок из одной точки (начало = конец): { steps: 0, dx: 0, dy: 0 }.
function ddaSetup(x0, y0, x1, y1) {
  const steps = x1 - x0;
  return { steps, dx: 1, dy: (y1 - y0) / steps };
}
`,
  solution: `
function ddaSetup(x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  if (steps === 0) return { steps: 0, dx: 0, dy: 0 };
  return { steps, dx: (x1 - x0) / steps, dy: (y1 - y0) / steps };
}
`,
  tests: `
it('пологий отрезок: шагаем по x', () => {
  expect(ddaSetup(1, 1, 9, 4)).toEqual({ steps: 8, dx: 1, dy: 0.375 });
});
it('крутой отрезок: шагаем по y', () => {
  expect(ddaSetup(1, 1, 4, 9)).toEqual({ steps: 8, dx: 0.375, dy: 1 });
});
it('справа налево и снизу вверх: приращения отрицательные', () => {
  expect(ddaSetup(9, 4, 1, 1)).toEqual({ steps: 8, dx: -1, dy: -0.375 });
});
it('вертикаль: x не меняется', () => {
  expect(ddaSetup(5, 10, 5, 2)).toEqual({ steps: 8, dx: 0, dy: -1 });
});
it('диагональ 45°: оба приращения по 1', () => {
  expect(ddaSetup(0, 0, 6, 6)).toEqual({ steps: 6, dx: 1, dy: 1 });
});
it('начало = конец: без деления на ноль', () => {
  expect(ddaSetup(3, 3, 3, 3)).toEqual({ steps: 0, dx: 0, dy: 0 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Какая ось длиннее', text: 'Берём модули разностей по x и по y и выбираем больший: тогда за один шаг ни одна координата не изменится больше чем на 1 — дырок не будет.', code: `const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));` },
      { title: 'Особый случай', text: 'Если начало совпало с концом, `steps = 0`, а `0 / 0` в JavaScript — это `NaN`. Отдаём нули явно.', code: `if (steps === 0) return { steps: 0, dx: 0, dy: 0 };` },
      { title: 'Приращения', text: 'Разность СО ЗНАКОМ делим на число шагов: на длинной оси получится ровно 1 или −1, на короткой — дробь по модулю меньше или равная 1.', code: `return { steps, dx: (x1 - x0) / steps, dy: (y1 - y0) / steps };` },
    ],
    mistakes: [
      '`steps = x1 - x0`: для вертикали 0 (деление на ноль), для линии справа налево — отрицательное число шагов.',
      'Брать `Math.abs` и у приращений: направление теряется, линия уходит в противоположную сторону.',
    ],
  },
  hints: ['`Math.max(Math.abs(...), Math.abs(...))`.', 'Модуль нужен только для выбора числа шагов; приращения делятся со знаком.'],
});

export const lineDDA = exercise({
  id: 'rs-line-dda',
  title: 'Линия DDA',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// lineDDA(frame, x0, y0, x1, y1, color) — отрезок от пикселя (x0, y0) к пикселю (x1, y1), оба конца включительно.
// Координаты целые, color — [r, g, b, a]. Вернуть frame.
// steps = больший из |x1 − x0| и |y1 − y0|; для i от 0 до steps пиксель i:
//   x = Math.round(x0 + (x1 − x0) · i / steps), y — так же.
// Считай каждую точку ОТ НАЧАЛА, а не прибавлением дроби к прошлой: ошибка float копится.
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function lineDDA(frame, x0, y0, x1, y1, color) {
  return frame;
}
`,
  solution: `
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function lineDDA(frame, x0, y0, x1, y1, color) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= steps; i++) {
    const x = steps === 0 ? x0 : Math.round(x0 + ((x1 - x0) * i) / steps);
    const y = steps === 0 ? y0 : Math.round(y0 + ((y1 - y0) * i) / steps);
    setPixel(frame, x, y, color);
  }
  return frame;
}
`,
  demo: SHOW + FAN('lineDDA', '[250, 204, 21, 255]'),
  tests: REF + `
// Эталон DDA: Math.round от точки, посчитанной от начала
const refDDA = (f, x0, y0, x1, y1) => {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let i = 0; i <= n; i++)
    put(f, n ? Math.round(x0 + ((x1 - x0) * i) / n) : x0, n ? Math.round(y0 + ((y1 - y0) * i) / n) : y0, C);
  return f;
};
const check = (...seg) => expect(diffImage(lineDDA(blank(), ...seg, C), refDDA(blank(), ...seg))).toEqual(SAME);

it('возвращает тот же кадр', () => {
  const f = blank();
  expect(lineDDA(f, 1, 1, 5, 3, C)).toBe(f);
});
it('пологий отрезок: оба конца закрашены', () => check(1, 1, 9, 4));
it('крутой отрезок — без дырок', () => check(1, 1, 4, 9));
it('справа налево и снизу вверх', () => { check(9, 4, 1, 1); check(20, 30, 14, 2); });
it('горизонталь, вертикаль, диагональ', () => { check(2, 5, 60, 5); check(7, 33, 7, 2); check(3, 3, 30, 30); });
it('(0, 0) → (12, 1): на шаге 6 y ровно 0,5 — накопление дроби дало бы 0,49999999999999994', () => check(0, 0, 12, 1));
it('одна точка', () => check(8, 8, 8, 8));
it('конец за краем кадра — лишнее просто не рисуется', () => check(50, 20, 80, 31));
`,
  walkthrough: {
    steps: [
      { title: 'Число шагов', text: 'Как в прошлой задаче: расстояние по длинной оси. Пикселей будет на один больше, чем шагов, — поэтому цикл `i <= steps`.', code: `const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));` },
      { title: 'Точка номер i', text: '`(x1 − x0) · i / steps` — какую часть пути по x прошли к шагу i. Сначала умножаем, потом делим: когда ответ ровно «с половинкой», он получается точным.', code: `const x = Math.round(x0 + ((x1 - x0) * i) / steps);` },
      { title: 'Точка из ничего', text: 'При `steps = 0` деление даст `NaN`. Проверка границ в `setPixel` его пропустит (сравнения с `NaN` ложны), а `data.set` сочтёт смещение нулём — закрасится пиксель (0, 0). Отдельная ветка берёт начало отрезка.' },
      { title: 'Края', text: 'Проверку границ уже делает `setPixel` — по x и по y отдельно, как в 38/01.' },
    ],
    mistakes: [
      'Цикл `i < steps`: последний пиксель пропадает, и соседние отрезки ломаной не соединяются.',
      'Накапливать `y += dy`: после шести прибавлений 1/12 получается 0,49999999999999994, и `Math.round` даёт 0 вместо 1.',
      '`Math.floor` вместо `Math.round`: линия смещается вверх и влево, а конец может не попасть в (x1, y1).',
    ],
  },
  hints: ['Цикл по i от 0 до steps включительно.', 'Координата: начало + разность · i / steps, потом `Math.round`.'],
});

export const lineBresenham = exercise({
  id: 'rs-line-bresenham',
  title: '🔧 Брезенхэм: линия на одних целых, все восемь направлений',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// lineBresenham(frame, x0, y0, x1, y1, color) — отрезок между пикселями, оба конца включительно. Вернуть frame.
// Только целые числа: без деления, без Math.round и дробей.
// План (разобран в уроке):
//   ax, ay — модули разностей; sx, sy — направление (+1 или −1);
//   steep = ay > ax (длинная ось — y); M — больший модуль, m — меньший;
//   d = 2·m − M; на каждом шаге i от 0 до M: нарисовать пиксель; если d >= 0 — шаг по КОРОТКОЙ оси и d -= 2·M;
//   затем d += 2·m и шаг по ДЛИННОЙ оси.
// Когда идеальная линия проходит ровно посередине между двумя пикселями, берётся тот, что ближе к концу
// отрезка по короткой оси (это и даёт условие d >= 0).
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function lineBresenham(frame, x0, y0, x1, y1, color) {
  return frame;
}
`,
  solution: `
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function lineBresenham(frame, x0, y0, x1, y1, color) {
  const ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0);
  const sx = x1 >= x0 ? 1 : -1, sy = y1 >= y0 ? 1 : -1;
  const steep = ay > ax;
  const M = steep ? ay : ax;
  const m = steep ? ax : ay;
  let d = 2 * m - M;
  let x = x0, y = y0;
  for (let i = 0; i <= M; i++) {
    setPixel(frame, x, y, color);
    if (d >= 0) {
      if (steep) x += sx;
      else y += sy;
      d -= 2 * M;
    }
    d += 2 * m;
    if (steep) y += sy;
    else x += sx;
  }
  return frame;
}
`,
  demo: SHOW + FAN('lineBresenham', '[96, 165, 250, 255]'),
  tests: REF + `
const check = (...seg) => expect(diffImage(lineBresenham(blank(), ...seg, C), refLine(blank(), ...seg, C))).toEqual(SAME);

it('возвращает тот же кадр', () => {
  const f = blank();
  expect(lineBresenham(f, 1, 1, 5, 3, C)).toBe(f);
});
it('пример из урока (1, 1) → (9, 4)', () => check(1, 1, 9, 4));
it('октанты 1–2: вправо-вниз, пологий и крутой', () => { check(32, 18, 39, 21); check(32, 18, 35, 25); });
it('октанты 3–4: влево-вниз', () => { check(32, 18, 29, 25); check(32, 18, 25, 21); });
it('октанты 5–6: влево-вверх', () => { check(32, 18, 25, 15); check(32, 18, 29, 11); });
it('октанты 7–8: вправо-вверх', () => { check(32, 18, 35, 11); check(32, 18, 39, 15); });
it('горизонтали и вертикали в обе стороны', () => { check(2, 5, 60, 5); check(60, 7, 2, 7); check(7, 2, 7, 33); check(9, 33, 9, 2); });
it('диагонали 45° во все четыре стороны', () => { check(20, 18, 30, 28); check(20, 18, 10, 28); check(20, 18, 10, 8); check(20, 18, 30, 8); });
it('ровно посередине (0, 0) → (2, 1): берём пиксель ближе к концу', () => { check(0, 0, 2, 1); check(0, 0, 1, 2); });
it('обратные отрезки с «половинкой»', () => { check(2, 1, 0, 0); check(10, 10, 2, 6); check(5, 20, 4, 4); });
it('длинные отрезки', () => { check(0, 0, 63, 35); check(63, 2, 1, 34); check(0, 0, 12, 1); });
it('одна точка и выход за край', () => { check(8, 8, 8, 8); check(50, 20, 80, 31); check(-5, -3, 10, 6); });
`,
  walkthrough: {
    steps: [
      { title: 'Свести восемь случаев к одному', text: 'Знаки разностей прячем в `sx` и `sy`, а выбор длинной оси — во флаг `steep`. Дальше считаем только с модулями `M ≥ m ≥ 0`.', code: `const steep = ay > ax;\nconst M = steep ? ay : ax;\nconst m = steep ? ax : ay;` },
      { title: 'Начальное решение', text: '`d` отвечает на вопрос «следующий пиксель сдвигать по короткой оси?». Идеальное смещение на шаге 1 равно m / M; оно не меньше половины, когда `2m − M ≥ 0`.', code: `let d = 2 * m - M;` },
      { title: 'Шаг', text: 'Рисуем, при `d ≥ 0` двигаемся по короткой оси и вычитаем `2M` (порог поднялся на целый пиксель), всегда прибавляем `2m` и двигаемся по длинной.', code: `if (d >= 0) {\n  if (steep) x += sx; else y += sy;\n  d -= 2 * M;\n}\nd += 2 * m;\nif (steep) y += sy; else x += sx;` },
      { title: 'Конец цикла', text: 'Цикл по счётчику `i <= M` заканчивается всегда — даже при ошибке в `d`. Варианты `while (x !== x1 || y !== y1)` при ошибке зависают.' },
    ],
    mistakes: [
      'Забыть `steep`: крутая линия получает дырки, как наивная.',
      '`d > 0` вместо `d >= 0`: на «половинках» выбирается другой пиксель, картинка расходится с эталоном.',
      'Обновлять `d` до проверки — решение для следующего пикселя применяется на шаг раньше.',
    ],
  },
  hints: [
    'Сначала сделай только пологие линии вправо-вниз, проверь пример из урока, потом добавляй `sx`, `sy` и `steep`.',
    'При `steep` «длинный» шаг меняет y, «короткий» — x.',
    'Порядок внутри цикла: нарисовать → проверить d → прибавить 2m → длинный шаг.',
  ],
});

export const steepBug = exercise({
  id: 'rs-steep-bug',
  title: 'Крутые линии улетают не туда',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// line(frame, x0, y0, x1, y1, color) — отрезок между пикселями. Автор свёл все случаи к «пологий, слева направо»:
// у крутого отрезка меняет x и y местами, а идущий справа налево разворачивает.
// Пологие линии слева направо рисуются верно, а крутые и «обратные» — не там. Найди и исправь (ошибок две).
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function line(frame, x0, y0, x1, y1, color) {
  const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  if (steep) {
    [x0, y0] = [y0, x0];
    [x1, y1] = [y1, x1];
  }
  if (x0 > x1) {
    [x0, x1] = [x1, x0];
  }
  const k = x1 === x0 ? 0 : (y1 - y0) / (x1 - x0);
  for (let x = x0; x <= x1; x++) {
    const y = Math.round(y0 + k * (x - x0));
    setPixel(frame, x, y, color);
  }
  return frame;
}
`,
  solution: `
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function line(frame, x0, y0, x1, y1, color) {
  const steep = Math.abs(y1 - y0) > Math.abs(x1 - x0);
  if (steep) {
    [x0, y0] = [y0, x0];
    [x1, y1] = [y1, x1];
  }
  if (x0 > x1) {
    [x0, x1] = [x1, x0];
    [y0, y1] = [y1, y0];
  }
  const k = x1 === x0 ? 0 : (y1 - y0) / (x1 - x0);
  for (let x = x0; x <= x1; x++) {
    const y = Math.round(y0 + k * (x - x0));
    if (steep) setPixel(frame, y, x, color);
    else setPixel(frame, x, y, color);
  }
  return frame;
}
`,
  demo: SHOW + FAN('line', '[248, 113, 113, 255]'),
  tests: REF + `
const check = (...seg) => expect(diffImage(line(blank(), ...seg, C), refLine(blank(), ...seg, C))).toEqual(SAME);

it('пологий слева направо', () => check(2, 1, 9, 4));
it('крутой сверху вниз', () => check(1, 1, 4, 8));
it('крутой, уходящий влево', () => check(8, 1, 5, 8));
it('крутой снизу вверх', () => check(20, 30, 23, 9));
it('пологий справа налево', () => check(9, 4, 2, 1));
it('пологий вправо-вверх', () => check(30, 20, 37, 17));
it('вертикаль и горизонталь', () => { check(3, 1, 3, 8); check(3, 10, 40, 10); });
`,
  walkthrough: {
    steps: [
      { title: 'Что делает перестановка', text: 'Если отрезок крутой, поменяв x и y местами, мы отражаем его относительно диагонали — он становится пологим. Считать так удобно, но рисовать надо ОТРАЖЁННОЕ ОБРАТНО.' },
      { title: 'Первая ошибка: нет обратной перестановки', text: 'В цикле «x» крутого отрезка — это на самом деле y экрана. Пиксель надо ставить в `(y, x)`.', code: `if (steep) setPixel(frame, y, x, color);\nelse setPixel(frame, x, y, color);` },
      { title: 'Вторая: у концов поменяли только x', text: 'Разворот отрезка — это обмен КОНЦОВ целиком. Поменяв только x, получаем другой отрезок: от (x1, y0) к (x0, y1), зеркальный.', code: `[x0, x1] = [x1, x0];\n[y0, y1] = [y1, y0];` },
      { title: 'Порядок', text: 'Сначала проверка крутизны и обмен x ↔ y, потом разворот: «слева направо» имеет смысл уже в новых координатах.' },
    ],
    mistakes: [
      'Переставлять местами аргументы внутри `setPixel` всегда: тогда ломаются пологие линии.',
      'Сначала разворачивать по x, потом менять x ↔ y: у крутого отрезка направление проверяется не по той оси, и цикл может не выполниться ни разу.',
    ],
  },
  hints: ['Что означают переменные `x` и `y` внутри цикла, если отрезок крутой?', 'Когда меняешь концы отрезка, меняй обе координаты.'],
});

export const lineWu = exercise({
  id: 'rs-line-wu',
  title: '🔧 Сглаженная линия Ву',
  level: 'S',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// lineWu(frame, x0, y0, x1, y1, color) — сглаженный отрезок между пикселями (концы целые). color — [r, g, b].
// Вернуть frame.
// ax, ay — модули разностей; длинная ось — та, где модуль больше (при равенстве — x); M — больший, m — меньший.
// Для каждого шага i от 0 до M по длинной оси:
//   t = i · m / M — точное смещение по короткой оси (при M = 0 считать t = 0);
//   q = Math.floor(t), f = t − q;
//   пиксель со смещением q смешать с цветом с долей 1 − f, пиксель со смещением q + 1 — с долей f.
// Смешивание по каждому из трёх каналов: new = Math.round(old + (color − old) · a). Байт альфы не трогать.
// Смещения откладываются в сторону конца отрезка. Пиксели за краем кадра пропускать.
function blendPixel(frame, x, y, color, a) {
  // допиши: проверка границ и смешивание трёх каналов
}

function lineWu(frame, x0, y0, x1, y1, color) {
  return frame;
}
`,
  solution: `
function blendPixel(frame, x, y, color, a) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  const i = (y * frame.width + x) * 4;
  for (let c = 0; c < 3; c++) {
    const old = frame.data[i + c];
    frame.data[i + c] = Math.round(old + (color[c] - old) * a);
  }
}

function lineWu(frame, x0, y0, x1, y1, color) {
  const ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0);
  const sx = x1 >= x0 ? 1 : -1, sy = y1 >= y0 ? 1 : -1;
  const steep = ay > ax;
  const M = steep ? ay : ax;
  const m = steep ? ax : ay;
  for (let i = 0; i <= M; i++) {
    const t = M === 0 ? 0 : (i * m) / M;
    const q = Math.floor(t);
    const f = t - q;
    for (const [off, a] of [[q, 1 - f], [q + 1, f]]) {
      const x = x0 + sx * (steep ? off : i);
      const y = y0 + sy * (steep ? i : off);
      blendPixel(frame, x, y, color, a);
    }
  }
  return frame;
}
`,
  demo: SHOW + FAN('lineWu', '[240, 240, 240]'),
  tests: `
const blank = (bg = [0, 0, 0, 255], w = 32, h = 18) => {
  const f = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  for (let i = 0; i < w * h; i++) f.data.set(bg, i * 4);
  return f;
};
const refWu = (f, x0, y0, x1, y1, color) => {
  const ax = Math.abs(x1 - x0), ay = Math.abs(y1 - y0);
  const sx = x1 >= x0 ? 1 : -1, sy = y1 >= y0 ? 1 : -1;
  const steep = ay > ax, M = Math.max(ax, ay), m = Math.min(ax, ay);
  for (let i = 0; i <= M; i++) {
    const t = M ? (i * m) / M : 0, q = Math.floor(t);
    for (const [off, a] of [[q, 1 - (t - q)], [q + 1, t - q]]) {
      const x = x0 + sx * (steep ? off : i), y = y0 + sy * (steep ? i : off);
      if (x < 0 || y < 0 || x >= f.width || y >= f.height) continue;
      const p = (y * f.width + x) * 4;
      for (let c = 0; c < 3; c++) f.data[p + c] = Math.round(f.data[p + c] + (color[c] - f.data[p + c]) * a);
    }
  }
  return f;
};
const SAME = { count: 0, first: null };
const C = [200, 160, 80];
const check = (...seg) => expect(diffImage(lineWu(blank(), ...seg, C), refWu(blank(), ...seg, C))).toEqual(SAME);

it('возвращает тот же кадр', () => {
  const f = blank();
  expect(lineWu(f, 1, 1, 5, 3, C)).toBe(f);
});
it('два соседа делят яркость: (1, 1) → (9, 4), столбец x = 2', () => {
  const f = lineWu(blank(), 1, 1, 9, 4, C);
  const at = (x, y) => Array.from(f.data.slice((y * 32 + x) * 4, (y * 32 + x) * 4 + 4));
  expect(at(2, 1)).toEqual([125, 100, 50, 255]);
  expect(at(2, 2)).toEqual([75, 60, 30, 255]);
});
it('пологий отрезок целиком', () => check(1, 1, 9, 4));
it('крутой отрезок: соседи — слева и справа', () => check(1, 1, 4, 9));
it('влево и вверх', () => { check(20, 14, 12, 11); check(20, 14, 17, 6); check(9, 4, 1, 9); });
it('горизонталь, вертикаль и 45° — без полутонов', () => { check(2, 3, 20, 3); check(5, 2, 5, 15); check(3, 3, 12, 12); });
it('смешивает с тем, что уже в кадре', () => {
  const bg = [40, 40, 40, 255];
  expect(diffImage(lineWu(blank(bg), 2, 2, 10, 7, [240, 200, 120]), refWu(blank(bg), 2, 2, 10, 7, [240, 200, 120]))).toEqual(SAME);
});
it('одна точка и выход за край (без «перепрыгивания» на соседний ряд)', () => { check(8, 8, 8, 8); check(25, 10, 40, 15); check(-3, -1, 5, 2); });
`,
  walkthrough: {
    steps: [
      { title: 'Смешивание отдельно', text: 'Границы проверяем по x и y, потом тянем каждый канал от старого значения к цвету линии на долю `a`. При `a = 0` пиксель не меняется, при `a = 1` становится цветом линии.', code: `frame.data[i + c] = Math.round(old + (color[c] - old) * a);` },
      { title: 'Тот же каркас, что у Брезенхэма', text: 'Длинная ось, направления `sx`, `sy`, шаг i от 0 до M. Меняется только то, что мы делаем со смещением по короткой оси: не округляем, а берём целую часть и остаток.', code: `const t = M === 0 ? 0 : (i * m) / M;\nconst q = Math.floor(t);\nconst f = t - q;` },
      { title: 'Два пикселя', text: 'Чем ближе идеальная линия к пикселю q + 1 (f ближе к 1), тем больше достаётся ему и меньше — пикселю q. Доли в сумме всегда 1.', code: `for (const [off, a] of [[q, 1 - f], [q + 1, f]]) {\n  const x = x0 + sx * (steep ? off : i);\n  const y = y0 + sy * (steep ? i : off);\n  blendPixel(frame, x, y, color, a);\n}` },
      { title: 'Почему без накопления', text: '`i * m / M` на каждом шаге считается заново из целых чисел — ошибка дробей не копится.' },
    ],
    mistakes: [
      'Перепутать доли: пиксель q получает f. Линия выглядит «волнистой» — яркость прыгает в обратную сторону.',
      'Записывать `color[c] * a` без старого значения: на цветном фоне вокруг линии появляется тёмная кайма.',
      '`Math.round(t)` вместо `Math.floor(t)`: остаток становится отрицательным.',
    ],
  },
  hints: [
    'Сначала допиши `blendPixel` и проверь его на одном пикселе.',
    '`q` и `q + 1` — смещения по КОРОТКОЙ оси; по длинной смещение равно i.',
  ],
});

// ---------- Квизы и предсказание ----------

export const holesQuiz = quiz({
  id: 'rs-line-holes-quiz',
  level: 'J',
  question: 'Линию рисуют циклом по x: y = Math.round(k * x + b). Для отрезка (1, 1) → (4, 9) получились четыре отдельные точки. Почему?',
  options: [
    { text: 'x принимает всего 4 значения, а рядов 9: за один шаг по x линия поднимается почти на 3 пикселя', correct: true, explain: 'k = 8/3. Один пиксель на значение x — на крутой линии этого мало. Нужно шагать по длинной оси (здесь по y).' },
    { text: 'Math.round округляет неточно, нужен Math.floor', explain: 'Любое округление даст те же 4 пикселя: их число задаёт цикл, а не округление.' },
    { text: 'k вышел дробным, а пиксели целые', explain: 'У пологой линии k тоже дробный, но дырок там нет.' },
    { text: 'Не хватает сглаживания', explain: 'Сглаживание смягчает ступеньки, но не должно заменять пропущенные ряды: сначала нужен связный отрезок.' },
  ],
});

export const bresenhamQuiz = quiz({
  id: 'rs-line-bresenham-quiz',
  level: 'M',
  question: 'Что даёт алгоритму Брезенхэма отказ от дробей и деления?',
  options: [
    { text: 'Ответ точный: нет накопления ошибки float и расхождений на «половинках»', correct: true, explain: 'd — целое число, сравнение с нулём всегда однозначно.' },
    { text: 'На каждый пиксель — только сложение, вычитание и сравнение, что дёшево в железе', correct: true, explain: 'В 1960-х это было решающим для плоттеров; сегодня та же идея приращений работает в растеризации треугольников (урок 03).' },
    { text: 'Линия получается сглаженной', explain: 'Брезенхэм закрашивает пиксель целиком — лесенка остаётся. Сглаживает алгоритм Ву.' },
    { text: 'Пикселей рисуется меньше, чем в DDA', explain: 'Оба рисуют max(|dx|, |dy|) + 1 пикселей.' },
  ],
});

export const decisionPredict = predict({
  id: 'rs-line-decision-predict',
  level: 'M',
  code: `// Брезенхэм для отрезка (0, 0) → (4, 1): длинная ось x
const M = 4, m = 1;
let d = 2 * m - M, y = 0;
const ys = [], ds = [];
for (let x = 0; x <= M; x++) {
  ys.push(y);
  ds.push(d);
  if (d >= 0) { y++; d -= 2 * M; }
  d += 2 * m;
}
console.log(ys.join(' '));
console.log(ds.join(' '));`,
  expected: ['0 0 1 1 1', '-2 0 -6 -4 -2'],
});
