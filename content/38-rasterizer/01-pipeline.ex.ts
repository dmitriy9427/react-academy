import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий кусок для demo: свой кадр { width, height, data } → настоящий холст (ImageData нужен настоящий).
const SHOW = `
function showFrame(frame) {
  ctx.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
}
`;

// ---------- Песочница: весь конвейер на 64 × 36 ----------

export const pipelineDemo = playground({
  id: 'rs-pipeline-demo',
  title: 'Конвейер целиком: треугольник на процессоре, 64 × 36 пикселей',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  code: `
// Весь конвейер урока в 60 строках — без WebGL, только массив байтов и putImageData.
// Попробуй: поменять цвета вершин, убрать деление на w (строка «деление на w»), убрать переворот y.
const W = width, H = height;
const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };

const tri = [
  { pos: [-1, -0.9, 0], color: [235, 80, 70] },
  { pos: [1, -0.9, 0], color: [70, 205, 100] },
  { pos: [0, 1, 0], color: [80, 130, 245] },
];

// Вершинный шейдер: поворот вокруг y (M), камера на расстоянии 3 (V), перспектива (P) — без матриц, формулами
function vertexShader(p, t) {
  const c = Math.cos(t), s = Math.sin(t);
  const x = c * p[0] + s * p[2], y = p[1], z = -s * p[0] + c * p[2] - 3; // мир → камера
  const f = 1 / Math.tan(Math.PI / 6); // угол обзора 60°
  return [f / (W / H) * x, f * y, z, -z]; // clip: w = расстояние до камеры (z здесь не нужен)
}

const edge = (a, b, p) => (p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]);

function frameLoop(now) {
  // очистка кадра
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);

  const v = tri.map((t) => {
    const clip = vertexShader(t.pos, now / 1000);
    const ndc = [clip[0] / clip[3], clip[1] / clip[3]]; // деление на w
    return [(ndc[0] + 1) / 2 * W, (1 - ndc[1]) / 2 * H, 1 / clip[3]]; // окно просмотра (y вниз) + 1/w для цвета
  });

  const area = edge(v[0], v[1], v[2]);
  if (Math.abs(area) > 1e-6) {
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const p = [x + 0.5, y + 0.5]; // центр пикселя
        const b0 = edge(v[1], v[2], p) / area, b1 = edge(v[2], v[0], p) / area, b2 = edge(v[0], v[1], p) / area;
        if (b0 < 0 || b1 < 0 || b2 < 0) continue; // растеризация: центр снаружи
        // фрагментный шейдер: цвет вершин по весам с поправкой на перспективу (урок 04)
        const q0 = b0 * v[0][2], q1 = b1 * v[1][2], q2 = b2 * v[2][2], s = q0 + q1 + q2;
        const i = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) frame.data[i + c] = (q0 * tri[0].color[c] + q1 * tri[1].color[c] + q2 * tri[2].color[c]) / s;
      }
    }
  }
  ctx.putImageData(new ImageData(frame.data, W, H), 0, 0); // буфер кадра → экран
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

// ---------- Задачи ----------

export const toViewport = exercise({
  id: 'rs-to-viewport',
  title: 'Окно просмотра: из NDC в пиксели',
  level: 'J',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// toViewport(ndc, width, height) → [x, y, depth]
//   ndc — [x, y, z] после деления на w: видимое — от −1 до 1 по каждой оси, ось y смотрит ВВЕРХ.
//   x — в пикселях от левого края: −1 → 0, 1 → width.
//   y — в пикселях от ВЕРХНЕГО края (ряды кадра идут сверху вниз): 1 → 0, −1 → height.
//   depth — глубина: z = −1 → 0, z = 1 → 1.
// Не округлять: дробная часть нужна растеризации (какой центр пикселя внутри треугольника).
function toViewport(ndc, width, height) {
  return [0, 0, 0];
}
`,
  solution: `
function toViewport(ndc, width, height) {
  const [x, y, z] = ndc;
  return [((x + 1) / 2) * width, ((1 - y) / 2) * height, (z + 1) / 2];
}
`,
  demo: SHOW + `
{
  // Звезда из точек в NDC: рисуем пиксель, в который попала каждая точка.
  const W = width, H = height;
  const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);
  const put = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) frame.data.set(c, (y * W + x) * 4); };
  for (let k = 0; k < 400; k++) {
    const a = (k / 400) * Math.PI * 2;
    const r = 0.55 + 0.35 * Math.cos(5 * a);
    const [x, y] = toViewport([r * Math.sin(a) * (H / W), r * Math.cos(a), 0], W, H);
    put(Math.floor(x), Math.floor(y), [250, 204, 21, 255]);
  }
  // стрелка «вверх» в верхней части NDC: если y не перевёрнут, она окажется внизу
  for (let t = 0; t <= 1; t += 0.02) {
    const [x, y] = toViewport([-0.85, 0.3 + 0.6 * t, 0], W, H);
    put(Math.floor(x), Math.floor(y), [96, 165, 250, 255]);
  }
  showFrame(frame);
}
`,
  tests: `
it('углы NDC — углы кадра, y вниз', () => {
  expect(toViewport([-1, 1, 0], 64, 36).slice(0, 2)).toEqual([0, 0]);
  expect(toViewport([1, -1, 0], 64, 36).slice(0, 2)).toEqual([64, 36]);
  expect(toViewport([-1, -1, 0], 64, 36).slice(0, 2)).toEqual([0, 36]);
});
it('центр NDC — центр кадра', () => {
  expect(toViewport([0, 0, 0], 64, 36)).toEqual([32, 18, 0.5]);
});
it('точка выше центра (y > 0) — ближе к ВЕРХУ кадра, то есть с меньшим y', () => {
  const [, y] = toViewport([0, 0.5, 0], 64, 36);
  expect(y).toBe(9);
});
it('дробные координаты не округляются', () => {
  expect(toViewport([0.1, -0.3, 0], 32, 18)[0]).toBeCloseTo(17.6, 9);
  expect(toViewport([0.1, -0.3, 0], 32, 18)[1]).toBeCloseTo(11.7, 9);
});
it('глубина: −1 → 0 (ближняя плоскость), 1 → 1 (дальняя)', () => {
  expect(toViewport([0, 0, -1], 10, 10)[2]).toBe(0);
  expect(toViewport([0, 0, 1], 10, 10)[2]).toBe(1);
  expect(toViewport([0, 0, 0.5], 10, 10)[2]).toBe(0.75);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что на входе', text: 'NDC — квадрат от −1 до 1 по x и y, где y смотрит вверх. Кадр — прямоугольник `width × height`, где y считается от верхнего ряда вниз. Нужно растянуть квадрат на прямоугольник и перевернуть ось y.' },
      { title: 'x: сдвинуть и растянуть', text: '`x + 1` переводит −1…1 в 0…2, деление на 2 — в 0…1, умножение на `width` — в пиксели.', code: `((x + 1) / 2) * width` },
      { title: 'y: то же, но перевёрнуто', text: 'Вместо `y + 1` берём `1 − y`: тогда верх NDC (y = 1) даёт 0 — верхний ряд, а низ (y = −1) даёт `height`.', code: `((1 - y) / 2) * height` },
      { title: 'Глубина', text: 'z тоже от −1 до 1; буфер глубины хранит 0…1, поэтому `(z + 1) / 2` — без умножения на размер.', code: `(z + 1) / 2` },
    ],
    mistakes: [
      '`(y + 1) / 2 * height` — картинка вверх ногами: в WebGL так и считают, но там ряд 0 — НИЖНИЙ, а в ImageData и на холсте — верхний.',
      '`Math.round` или `Math.floor` внутри функции: растеризатору нужны дробные координаты, чтобы честно решить, какие центры пикселей внутри треугольника.',
      'Умножать x на `width − 1`: тогда правый край NDC попадёт в центр последнего пикселя, а не на правую границу кадра, и вся картинка сожмётся на пиксель.',
    ],
  },
  hints: ['Сначала переведи −1…1 в 0…1: `(v + 1) / 2`.', 'Для y возьми `(1 − y) / 2` — это и есть переворот.'],
});

export const frameBuffer = exercise({
  id: 'rs-frame-buffer',
  title: 'Свой буфер кадра: createFrame, clearFrame, setPixel',
  level: 'J',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// Кадр — { width, height, data }, data — Uint8ClampedArray длиной width · height · 4: по 4 байта (R, G, B, A)
// на пиксель, ряды сверху вниз (как ImageData из 36/05). Пиксель (x, y) начинается с байта (y · width + x) · 4.
//
// createFrame(width, height) → новый кадр, все байты 0 (прозрачный чёрный).
// clearFrame(frame, color) → тот же кадр, КАЖДЫЙ пиксель = color ([r, g, b, a]).
// setPixel(frame, x, y, color) → закрасить один пиксель. Дробные x, y — Math.floor. Вне кадра — ничего не делать
//   (и не «перепрыгивать» на соседний ряд!).
function createFrame(width, height) {
  return { width, height, data: new Uint8ClampedArray(0) };
}

function clearFrame(frame, color) {
  return frame;
}

function setPixel(frame, x, y, color) {}
`,
  solution: `
function createFrame(width, height) {
  return { width, height, data: new Uint8ClampedArray(width * height * 4) };
}

function clearFrame(frame, color) {
  for (let i = 0; i < frame.data.length; i += 4) frame.data.set(color, i);
  return frame;
}

function setPixel(frame, x, y, color) {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= frame.width || py >= frame.height) return;
  frame.data.set(color, (py * frame.width + px) * 4);
}
`,
  demo: SHOW + `
{
  // Шахматка 4 × 4, рамка по краю и диагональ — всё через три твои функции.
  const f = clearFrame(createFrame(width, height), [16, 19, 26, 255]);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) if (((x >> 2) + (y >> 2)) % 2 === 0) setPixel(f, x, y, [40, 46, 60, 255]);
  for (let x = 0; x < width; x++) { setPixel(f, x, 0, [250, 204, 21, 255]); setPixel(f, x, height - 1, [250, 204, 21, 255]); }
  for (let y = 0; y < height; y++) { setPixel(f, 0, y, [250, 204, 21, 255]); setPixel(f, width - 1, y, [250, 204, 21, 255]); }
  for (let t = 0; t < 60; t++) setPixel(f, 2 + t * 1.0, 2 + t * 0.55, [96, 165, 250, 255]);
  // за краем — ничего не должно появиться в начале следующего ряда
  for (let y = 5; y < 30; y += 4) setPixel(f, width, y, [248, 113, 113, 255]);
  showFrame(f);
}
`,
  tests: `
// Эталон собираем вручную, сравниваем по пикселям: diffImage(a, b) → { count, first: [x, y] }
const ref = (w, h, pixels) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (const [x, y, c] of pixels) data.set(c, (y * w + x) * 4);
  return { width: w, height: h, data };
};
const R = [255, 0, 0, 255], BG = [10, 20, 30, 255];
const all = (w, h, c) => Array.from({ length: w * h }, (_, k) => [k % w, Math.floor(k / w), c]);

it('createFrame: нужная длина и все байты 0', () => {
  const f = createFrame(5, 3);
  expect(f.width).toBe(5);
  expect(f.height).toBe(3);
  expect(f.data).toBeInstanceOf(Uint8ClampedArray);
  expect(f.data.length).toBe(60);
  expect(diffImage(f, ref(5, 3, []))).toEqual({ count: 0, first: null });
});
it('clearFrame: каждый пиксель — цвет очистки, возвращает тот же кадр', () => {
  const f = createFrame(4, 3);
  expect(clearFrame(f, BG)).toBe(f);
  expect(diffImage(f, ref(4, 3, all(4, 3, BG)))).toEqual({ count: 0, first: null });
});
it('setPixel: пиксель (x, y) — байт (y · width + x) · 4', () => {
  const f = createFrame(4, 3);
  setPixel(f, 2, 1, R);
  expect(diffImage(f, ref(4, 3, [[2, 1, R]]))).toEqual({ count: 0, first: null });
});
it('setPixel: дробные координаты — Math.floor', () => {
  const f = createFrame(4, 3);
  setPixel(f, 2.9, 0.2, R);
  expect(diffImage(f, ref(4, 3, [[2, 0, R]]))).toEqual({ count: 0, first: null });
});
it('setPixel за краем ничего не меняет — даже x = width (иначе это пиксель (0, y + 1))', () => {
  const f = clearFrame(createFrame(4, 3), BG);
  for (const [x, y] of [[4, 0], [-1, 1], [0, 3], [1, -1], [-0.5, 0]]) setPixel(f, x, y, R);
  expect(diffImage(f, ref(4, 3, all(4, 3, BG)))).toEqual({ count: 0, first: null });
});
`,
  walkthrough: {
    steps: [
      { title: 'Сколько байтов', text: 'На пиксель 4 байта, пикселей `width · height` — массив `width · height · 4`. `Uint8ClampedArray` сам заполнен нулями и сам обрезает значения до 0…255.', code: `return { width, height, data: new Uint8ClampedArray(width * height * 4) };` },
      { title: 'Очистка', text: 'Идём по началам пикселей с шагом 4 и кладём четыре байта цвета разом — `set` копирует массив по смещению.', code: `for (let i = 0; i < frame.data.length; i += 4) frame.data.set(color, i);` },
      { title: 'Один пиксель', text: 'Сначала `Math.floor`, потом проверка границ по КАЖДОЙ оси, и только потом индекс. Проверять индекс в массиве мало: x = width даёт законный индекс — начало следующего ряда.', code: `if (px < 0 || py < 0 || px >= frame.width || py >= frame.height) return;\nframe.data.set(color, (py * frame.width + px) * 4);` },
    ],
    mistakes: [
      'Проверка `i >= 0 && i < data.length` вместо проверки x и y: точка правее края появляется слева в следующем ряду.',
      '`Math.round` вместо `Math.floor`: точка 2,9 попадёт в пиксель 3, хотя лежит внутри пикселя 2 (он занимает 2…3).',
      'Писать `data[i] = color` — в типизированный массив нельзя положить массив, получится 0 (NaN → 0) в одном байте.',
    ],
  },
  hints: ['Индекс пикселя: `(y * width + x) * 4`, дальше R, G, B, A подряд.', '`frame.data.set(color, i)` кладёт четыре байта за раз.'],
});

export const yFlipBug = exercise({
  id: 'rs-y-flip-bug',
  title: 'Стрелка смотрит вниз',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// drawPoints(frame, points, color): points — точки в NDC [x, y] (видимое от −1 до 1, y вверх).
// Каждую точку перевести в пиксель кадра (ряды сверху вниз) и закрасить. Точки за краем — пропустить.
// Сейчас всё нарисованное оказывается вверх ногами: стрелка «вверх» смотрит вниз. Найди и исправь.
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function drawPoints(frame, points, color) {
  for (const [x, y] of points) {
    const px = Math.floor(((x + 1) / 2) * frame.width);
    const py = Math.floor(((y + 1) / 2) * frame.height);
    setPixel(frame, px, py, color);
  }
  return frame;
}
`,
  solution: `
function setPixel(frame, x, y, color) {
  if (x < 0 || y < 0 || x >= frame.width || y >= frame.height) return;
  frame.data.set(color, (y * frame.width + x) * 4);
}

function drawPoints(frame, points, color) {
  for (const [x, y] of points) {
    const px = Math.floor(((x + 1) / 2) * frame.width);
    const py = Math.floor(((1 - y) / 2) * frame.height);
    setPixel(frame, px, py, color);
  }
  return frame;
}
`,
  demo: SHOW + `
{
  const W = width, H = height;
  const frame = { width: W, height: H, data: new Uint8ClampedArray(W * H * 4) };
  for (let i = 0; i < W * H; i++) frame.data.set([16, 19, 26, 255], i * 4);
  // стрелка вверх: древко и наконечник; домик справа — крышей вверх
  const arrow = [];
  for (let t = 0; t <= 1; t += 0.01) {
    arrow.push([-0.5, -0.8 + 1.5 * t]);
    arrow.push([-0.5 - 0.25 * t, 0.7 - 0.5 * t], [-0.5 + 0.25 * t, 0.7 - 0.5 * t]);
  }
  drawPoints(frame, arrow, [250, 204, 21, 255]);
  const house = [];
  for (let t = 0; t <= 1; t += 0.01) {
    house.push([0.2 + 0.5 * t, -0.8], [0.2, -0.8 + 0.8 * t], [0.7, -0.8 + 0.8 * t]);
    house.push([0.2 + 0.25 * t, 0.7 * t], [0.7 - 0.25 * t, 0.7 * t]);
  }
  drawPoints(frame, house, [96, 165, 250, 255]);
  showFrame(frame);
}
`,
  tests: `
const C = [255, 255, 255, 255];
const blank = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
const ref = (w, h, pixels) => {
  const f = blank(w, h);
  for (const [x, y] of pixels) f.data.set(C, (y * w + x) * 4);
  return f;
};

it('точка у верхнего края NDC (y = 0,9) — в верхнем ряду кадра', () => {
  const f = drawPoints(blank(8, 8), [[0, 0.9]], C);
  expect(diffImage(f, ref(8, 8, [[4, 0]]))).toEqual({ count: 0, first: null });
});
it('точка у нижнего края (y = −0,9) — в нижнем ряду', () => {
  const f = drawPoints(blank(8, 8), [[-0.9, -0.9]], C);
  expect(diffImage(f, ref(8, 8, [[0, 7]]))).toEqual({ count: 0, first: null });
});
it('вертикальная палочка 4 × 4: снизу вверх по NDC = снизу вверх по кадру', () => {
  const f = drawPoints(blank(4, 4), [[-0.6, -0.6], [-0.6, -0.1], [-0.6, 0.4]], C);
  expect(diffImage(f, ref(4, 4, [[0, 3], [0, 2], [0, 1]]))).toEqual({ count: 0, first: null });
});
it('y = 1 — верхний ряд, y = −1 — за нижним краем (пропустить)', () => {
  const f = drawPoints(blank(4, 4), [[0, 1], [0, -1]], C);
  expect(diffImage(f, ref(4, 4, [[2, 0]]))).toEqual({ count: 0, first: null });
});
`,
  walkthrough: {
    steps: [
      { title: 'Сравни направления осей', text: 'В NDC y растёт ВВЕРХ: y = 1 — верх экрана. В кадре (ImageData, холст) ряд 0 — верхний, y растёт ВНИЗ. Формула `(y + 1) / 2 · height` отправляет y = 1 в ряд `height` — в самый низ.' },
      { title: 'Переверни', text: '`1 − y` превращает 1 в 0 и −1 в 2 — после деления на 2 и умножения на высоту верх NDC попадает в ряд 0.', code: `const py = Math.floor(((1 - y) / 2) * frame.height);` },
      { title: 'Почему в WebGL «без переворота»', text: 'В WebGL окно просмотра считается как раз `(y + 1) / 2 · height`, но ряд 0 буфера кадра там — НИЖНИЙ. Переворачивает уже показ на экране (и `readPixels` отдаёт ряды снизу вверх). У нас ряд 0 — верхний, поэтому переворот — наша работа.' },
    ],
    mistakes: [
      'Переворачивать `height − py` после округления: y = 1 даст ряд `height` — за краем, а весь рисунок сдвинется на пиксель.',
      'Переворачивать и x тоже: x в NDC и в кадре смотрят в одну сторону — вправо.',
    ],
  },
  hints: ['Куда попадает точка с y = 1 по текущей формуле?', 'Нужно, чтобы y = 1 давал 0, а y = −1 — height.'],
});

// ---------- Квизы и предсказание ----------

export const programmableQuiz = quiz({
  id: 'rs-programmable-quiz',
  level: 'J',
  question: 'Какие стадии конвейера пишет разработчик (это программы на GLSL), а не делает видеокарта сама?',
  options: [
    { text: 'Вершинный шейдер', correct: true, explain: 'Он получает каждую вершину и обязан выдать gl_Position — координаты в пространстве отсечения.' },
    { text: 'Фрагментный шейдер', correct: true, explain: 'Он получает каждый покрытый пиксель (фрагмент) и выдаёт его цвет.' },
    { text: 'Деление на w и окно просмотра', explain: 'Это фиксированная функция: видеокарта делает их сама. Настраивается только размер окна — gl.viewport.' },
    { text: 'Растеризация', explain: 'Решение «какие пиксели покрыты» — железо. Правило (центр пикселя внутри рёбер) не программируется.' },
    { text: 'Тест глубины и смешивание', explain: 'Настраиваются (gl.depthFunc, gl.blendFunc), но не программируются: формулы выбираются из готового списка.' },
  ],
});

export const whyTrianglesQuiz = quiz({
  id: 'rs-why-triangles-quiz',
  level: 'M',
  question: 'Почему видеокарта рисует всё треугольниками, а не четырёхугольниками или многоугольниками?',
  options: [
    { text: 'Три точки всегда лежат в одной плоскости — у треугольника не бывает «изгиба», и его глубина по экрану линейна', correct: true, explain: 'Четыре вершины в 3D могут не лежать в одной плоскости — тогда непонятно, какую поверхность рисовать.' },
    { text: 'Треугольник всегда выпуклый: «внутри» = «внутри всех трёх рёбер», три проверки знака на пиксель', correct: true, explain: 'Для невыпуклых многоугольников нужно правило заливки (nonzero / evenodd из 36/01) — это дороже.' },
    { text: 'Любую точку внутри треугольника можно записать как смесь трёх вершин — так интерполируются цвет, UV, нормали', correct: true, explain: 'Это барицентрические координаты: три веса с суммой 1, они однозначны.' },
    { text: 'Четырёхугольники видеокарта тоже рисует напрямую, просто медленнее', explain: 'В WebGL2 и современном железе примитивов-четырёхугольников нет: квадрат — это два треугольника.' },
  ],
});

export const quadsQuiz = quiz({
  id: 'rs-quads-quiz',
  level: 'S',
  question: 'Треугольник накрыл ровно один пиксель. Сколько раз видеокарта, скорее всего, запустит фрагментный шейдер?',
  options: [
    { text: 'Около четырёх: шейдер считается квадратами 2 × 2, три лишних запуска — «помощники», их результат выбрасывается', correct: true, explain: 'Соседи по квадрату нужны, чтобы посчитать производные dFdx / dFdy (42) и выбрать уровень mipmap (урок 08). Отсюда цена мелких треугольников.' },
    { text: 'Ровно один — шейдер считается только для покрытых пикселей', explain: 'Так было бы в нашей модели на процессоре; настоящие GPU считают квадратами, иначе им не из чего взять производные.' },
    { text: 'Ноль — один пиксель слишком мал, видеокарта его пропускает', explain: 'Если центр пикселя внутри треугольника — пиксель покрыт, каким бы маленьким ни был треугольник.' },
  ],
});

export const viewportPredict = predict({
  id: 'rs-viewport-predict',
  level: 'J',
  code: `const W = 32, H = 18;
const toPx = ([x, y]) => [((x + 1) / 2) * W, ((1 - y) / 2) * H];
console.log(toPx([0, 0]));
console.log(toPx([-1, 1]));
console.log(toPx([1, -1]));
console.log(toPx([1, -1]).map(Math.floor));`,
  expected: ['[ 16, 9 ]', '[ 0, 0 ]', '[ 32, 18 ]', '[ 32, 18 ]'],
});
