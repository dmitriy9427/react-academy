import { exercise, playground, quiz } from '../../src/data/types';

// Картинка, нарисованная кодом из прямоугольников: небо, солнце «ступеньками», горы и дом.
const SCENE = `
function paintScene(g, w, h) {
  for (let y = 0; y < h; y += 2) {
    g.fillStyle = 'rgb(' + (40 + Math.round(y * 0.9)) + ', ' + (90 + Math.round(y * 0.7)) + ', 200)';
    g.fillRect(0, y, w, 2);
  }
  g.fillStyle = '#facc15';
  g.fillRect(w * 0.7, 18, 30, 30);
  g.fillRect(w * 0.7 - 6, 24, 42, 18);
  for (let x = 0; x < w; x += 3) {
    const top = h * 0.62 - Math.abs(Math.sin(x / 31)) * 38;
    g.fillStyle = '#14532d';
    g.fillRect(x, top, 3, h - top);
  }
  g.fillStyle = '#b91c1c';
  g.fillRect(30, h * 0.55, 54, 12);
  g.fillStyle = '#f8fafc';
  g.fillRect(36, h * 0.55 + 12, 42, 34);
  g.fillStyle = '#1e293b';
  g.fillRect(50, h * 0.55 + 24, 12, 22);
}
`;

// ---------- Песочницы ----------

export const loupeDemo = playground({
  id: 'cv-pixels-loupe',
  title: 'Лупа: пиксель под курсором и его номер в массиве',
  env: 'game',
  code: SCENE + `
// Веди мышью по картинке слева. Справа — 9 × 9 пикселей вокруг курсора и расчёт индекса.
const W = 240, H = 180;
const picture = new OffscreenCanvas(W, H);
const g = picture.getContext('2d', { willReadFrequently: true });
paintScene(g, W, H);
const image = g.getImageData(0, 0, W, H); // читаем один раз, а не в каждом кадре

function frame() {
  const x = Math.max(0, Math.min(W - 1, Math.floor(mouse.x || 60)));
  const y = Math.max(0, Math.min(H - 1, Math.floor((mouse.y || 130) - 10)));
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(picture, 0, 10);

  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const px = x + dx, py = y + dy;
      let color = '#000000';
      if (px >= 0 && py >= 0 && px < W && py < H) {
        const i = (py * W + px) * 4;
        color = 'rgb(' + image.data[i] + ',' + image.data[i + 1] + ',' + image.data[i + 2] + ')';
      }
      ctx.fillStyle = color;
      ctx.fillRect(300 + (dx + 4) * 16, 10 + (dy + 4) * 16, 15, 15);
    }
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(300 + 64, 10 + 64, 15, 15);
  ctx.strokeRect(x - 4, y + 6, 9, 9);

  const i = (y * W + x) * 4;
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px monospace';
  ctx.fillText('x = ' + x + ', y = ' + y, 260, 176);
  ctx.fillText('i = (' + y + ' * ' + W + ' + ' + x + ') * 4 = ' + i, 20, 214);
  ctx.fillText('data[i … i+3] = ' + Array.from(image.data.slice(i, i + 4)).join(', '), 20, 236);
  ctx.fillText('data.length = ' + W + ' * ' + H + ' * 4 = ' + image.data.length, 20, 258);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const filtersDemo = playground({
  id: 'cv-pixels-filters',
  title: 'Фильтры: поточечные и по соседям',
  env: 'game',
  code: SCENE + `
// Клавиши 1–6 переключают фильтр. Без клавиш фильтры сменяются сами каждые 1,5 секунды.
const W = 220, H = 180;
const source = new OffscreenCanvas(W, H);
const g = source.getContext('2d', { willReadFrequently: true });
paintScene(g, W, H);
const src = g.getImageData(0, 0, W, H);
const result = new OffscreenCanvas(W, H);
const out = result.getContext('2d', { willReadFrequently: true });

const gray = (d, i) => 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];

function byPoint(fn) {
  const image = new ImageData(new Uint8ClampedArray(src.data), W, H);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) fn(d, i);
  return image;
}

function byNeighbors(kernel) {
  const image = new ImageData(new Uint8ClampedArray(src.data), W, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      for (let c = 0; c < 3; c++) {
        let sum = 0;
        for (let k = 0; k < 9; k++) {
          const px = Math.min(W - 1, Math.max(0, x + (k % 3) - 1));
          const py = Math.min(H - 1, Math.max(0, y + Math.floor(k / 3) - 1));
          sum += src.data[(py * W + px) * 4 + c] * kernel[k];
        }
        image.data[(y * W + x) * 4 + c] = sum;
      }
    }
  }
  return image;
}

const filters = [
  ['оригинал', () => src],
  ['оттенки серого', () => byPoint((d, i) => { d[i] = d[i + 1] = d[i + 2] = gray(d, i); })],
  ['инверсия', () => byPoint((d, i) => { for (let c = 0; c < 3; c++) d[i + c] = 255 - d[i + c]; })],
  ['порог 128', () => byPoint((d, i) => { d[i] = d[i + 1] = d[i + 2] = gray(d, i) >= 128 ? 255 : 0; })],
  ['резкость', () => byNeighbors([0, -1, 0, -1, 5, -1, 0, -1, 0])],
  ['контуры', () => byNeighbors([-1, -1, -1, -1, 8, -1, -1, -1, -1])],
];

let current = -1;
let manual = false;
let time = 0;
function show(n) {
  if (n === current) return; // считаем только при смене фильтра
  current = n;
  out.putImageData(filters[n][1](), 0, 0);
}
addEventListener('keydown', (e) => {
  const n = Number(e.key) - 1;
  if (n >= 0 && n < filters.length) { manual = true; show(n); }
});
show(0);

runGame({
  update(dt) {
    time += dt;
    if (!manual) show(Math.floor(time / 1.5) % filters.length);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(source, 13, 40);
    ctx.drawImage(result, 247, 40);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('было', 13, 28);
    ctx.fillText((current + 1) + '. ' + filters[current][0], 247, 28);
    ctx.fillText('клавиши 1–6', 13, 245);
  },
});
`,
});

// ---------- Квизы ----------

export const clampQuiz = quiz({
  id: 'cv-pixels-clamp-quiz',
  level: 'J',
  question: 'Что окажется в массиве?',
  code: `const a = new Uint8ClampedArray([300, -20, 1.6]);`,
  options: [
    { text: '255, 0, 2', correct: true, explain: 'Выше 255 прижимается к 255, ниже 0 — к 0, дробь округляется.' },
    { text: '44, 236, 1', explain: 'Так ведёт себя Uint8Array: переполнение «по кругу» и отбрасывание дроби.' },
    { text: '300, -20, 1.6', explain: 'Так хранил бы обычный массив. Типизированный массив из байтов держит только целые 0–255.' },
    { text: 'RangeError', explain: 'Ошибки нет: значения молча приводятся.' },
  ],
});

export const putQuiz = quiz({
  id: 'cv-pixels-put-quiz',
  level: 'M',
  question: 'image — это ImageData 10 × 10. Где и как появятся её пиксели?',
  code: `ctx.setTransform(2, 0, 0, 2, 0, 0);
ctx.globalAlpha = 0.5;
ctx.putImageData(image, 30, 40);`,
  options: [
    {
      text: 'В квадрате 10 × 10 пикселей буфера с углом (30, 40), с прежней прозрачностью пикселей',
      correct: true,
      explain: '`putImageData` пишет байты прямо в буфер: матрица, `globalAlpha`, режим наложения и обрезка `clip` на него не действуют.',
    },
    { text: 'В квадрате 20 × 20 с углом (60, 80), полупрозрачными', explain: 'Так сработал бы drawImage: на него матрица и альфа действуют.' },
    { text: 'В квадрате 10 × 10 с углом (30, 40), полупрозрачными', explain: 'globalAlpha не учитывается.' },
    { text: 'Поверх старых пикселей: прозрачные места image покажут то, что было под ними', explain: 'Нет смешивания: прозрачный пиксель image делает пиксель холста прозрачным.' },
  ],
});

export const offscreenQuiz = quiz({
  id: 'cv-pixels-offscreen-quiz',
  level: 'M',
  question: 'Что можно делать с элементом canvas на главном потоке после этих строк? (выбери всё подходящее)',
  code: `const off = canvas.transferControlToOffscreen();
worker.postMessage({ canvas: off }, [off]);`,
  options: [
    { text: 'Менять CSS-размер через canvas.style', correct: true, explain: 'Элемент остаётся на странице, вёрстка по-прежнему принадлежит главному потоку.' },
    { text: 'Слушать на нём события мыши', correct: true, explain: 'События приходят элементу; координаты нужно переслать воркеру сообщением.' },
    { text: 'Вызвать canvas.getContext("2d")', explain: 'InvalidStateError: управление рисованием отдано.' },
    { text: 'Записать canvas.width = 600', explain: 'InvalidStateError: размер буфера теперь меняет воркер у своего OffscreenCanvas.' },
  ],
});

// ---------- Задачи ----------

export const pixelIndex = exercise({
  id: 'cv-pixel-index',
  title: 'Где в массиве лежит пиксель',
  level: 'J',
  starter: `
// image — { data, width, height }, как ImageData: по 4 байта (R, G, B, A) на пиксель, ряды сверху вниз.
//
// pixelIndex(image, x, y) → индекс байта R пикселя, в который попадает точка (x, y).
//   Координаты могут быть дробными (мышь): пиксель — Math.floor по каждой оси.
//   Точка вне картинки → -1.
// getPixel(image, x, y) → обычный массив [r, g, b, a] или null вне картинки.
function pixelIndex(image, x, y) {
  return 0;
}

function getPixel(image, x, y) {
  return null;
}
`,
  solution: `
function pixelIndex(image, x, y) {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= image.width || py >= image.height) return -1;
  return (py * image.width + px) * 4;
}

function getPixel(image, x, y) {
  const i = pixelIndex(image, x, y);
  return i === -1 ? null : Array.from(image.data.slice(i, i + 4));
}
`,
  tests: `
const tImage = (width, height) => ({ width, height, data: new Uint8ClampedArray(Array.from({ length: width * height * 4 }, (_, i) => i % 251)) });

it('первый пиксель и сосед справа', () => {
  const im = tImage(5, 3);
  expect(pixelIndex(im, 0, 0)).toBe(0);
  expect(pixelIndex(im, 1, 0)).toBe(4);
});
it('следующий ряд — через width пикселей', () => {
  const im = tImage(5, 3);
  expect(pixelIndex(im, 0, 1)).toBe(20);
  expect(pixelIndex(im, 3, 2)).toBe(52);
  expect(pixelIndex(im, 4, 2)).toBe(56);
});
it('дробные координаты — пиксель, в который попала точка', () => {
  const im = tImage(5, 3);
  expect(pixelIndex(im, 3.9, 1.2)).toBe(32);
  expect(pixelIndex(im, 4.999, 0)).toBe(16);
});
it('вне картинки — -1, в том числе «чуть левее нуля» и ровно на краю', () => {
  const im = tImage(5, 3);
  for (const [x, y] of [[-1, 0], [-0.5, 0], [0, -0.5], [5, 0], [0, 3], [7, 1]]) expect(pixelIndex(im, x, y)).toBe(-1);
});
it('getPixel возвращает четыре байта обычным массивом', () => {
  const im = tImage(5, 3);
  const p = getPixel(im, 2, 1);
  expect(Array.isArray(p)).toBe(true);
  expect(p).toEqual([28, 29, 30, 31]);
});
it('getPixel вне картинки — null', () => {
  expect(getPixel(tImage(5, 3), 5, 0)).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Номер пикселя', text: 'Ряды лежат друг за другом. Перед рядом `py` — `py` полных рядов по `width` пикселей, в самом ряду ещё `px`. Для `width` 5 пиксель (3, 2) имеет номер `2 · 5 + 3 = 13`.' },
      { title: 'Номер байта', text: 'На пиксель 4 байта, поэтому номер пикселя умножается на 4: `13 · 4 = 52`.', code: `return (py * image.width + px) * 4;` },
      { title: 'Проверка границ', text: 'Без неё `x = 5` при ширине 5 даст индекс начала следующего ряда — чужой пиксель без всякой ошибки. Проверяем уже округлённые вниз числа: `Math.floor(-0.5)` — это −1, то есть вне картинки.', code: `if (px < 0 || py < 0 || px >= image.width || py >= image.height) return -1;` },
      { title: 'Копия четырёх байтов', text: '`slice` берёт кусок типизированного массива, а `Array.from` делает из него обычный.', code: `Array.from(image.data.slice(i, i + 4))` },
    ],
    mistakes: [
      '`(x * height + y) * 4` — перепутаны оси: ряды идут по ширине.',
      '`Math.round` вместо `Math.floor`: точка 3,9 принадлежит пикселю 3, а не 4.',
      '`px > image.width` вместо `>=`: пиксели нумеруются с нуля, последний — `width − 1`.',
    ],
  },
  hints: ['Сколько пикселей лежит в массиве раньше ряда номер y?', 'Сначала округли координаты вниз, потом проверь границы.'],
});

export const grayscale = exercise({
  id: 'cv-grayscale',
  title: 'Оттенки серого',
  level: 'J',
  env: 'game',
  starter: `
// grayscale(image) → тот же объект image, изменённый НА МЕСТЕ.
// Для каждого пикселя яркость v = 0.2126·R + 0.7152·G + 0.0722·B записать в R, G и B.
// Прозрачность (A) не менять. Округлять руками не нужно: Uint8ClampedArray сделает это сам.
function grayscale(image) {
  return image;
}
`,
  solution: `
function grayscale(image) {
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    const v = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
  }
  return image;
}
`,
  demo: SCENE + `
{
  const c = new OffscreenCanvas(220, 180);
  const g = c.getContext('2d', { willReadFrequently: true });
  paintScene(g, 220, 180);
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(c, 13, 40);
  ctx.putImageData(grayscale(g.getImageData(0, 0, 220, 180)), 247, 40);
}
`,
  tests: `
const tImage = (...pixels) => ({ width: pixels.length, height: 1, data: new Uint8ClampedArray(pixels.flat()) });
const tGet = (im) => Array.from(im.data);

it('чистые красный, зелёный и синий дают разную яркость', () => {
  const im = tImage([255, 0, 0, 255], [0, 255, 0, 255], [0, 0, 255, 255]);
  grayscale(im);
  expect(tGet(im)).toEqual([54, 54, 54, 255, 182, 182, 182, 255, 18, 18, 18, 255]);
});
it('смешанный цвет считается по формуле от СТАРЫХ значений', () => {
  const im = tImage([10, 20, 30, 255], [200, 100, 50, 255]);
  grayscale(im);
  expect(tGet(im)).toEqual([19, 19, 19, 255, 118, 118, 118, 255]);
});
it('белый и чёрный не меняются', () => {
  const im = tImage([255, 255, 255, 255], [0, 0, 0, 255]);
  grayscale(im);
  expect(tGet(im)).toEqual([255, 255, 255, 255, 0, 0, 0, 255]);
});
it('прозрачность сохраняется', () => {
  const im = tImage([255, 0, 0, 7], [0, 255, 0, 0]);
  grayscale(im);
  expect([im.data[3], im.data[7]]).toEqual([7, 0]);
});
it('меняет тот же объект и тот же массив и возвращает его', () => {
  const im = tImage([255, 0, 0, 255]);
  const data = im.data;
  expect(grayscale(im)).toBe(im);
  expect(im.data).toBe(data);
});
`,
  walkthrough: {
    steps: [
      { title: 'Шаг по пикселям', text: 'Индекс растёт на 4: `i` всегда указывает на красный байт очередного пикселя.', code: `for (let i = 0; i < d.length; i += 4) {` },
      { title: 'Яркость — до записи', text: 'Считаем `v` из трёх исходных байтов и только потом пишем. Для (10, 20, 30): `2,126 + 14,304 + 2,166 = 18,596`, в массиве окажется 19.', code: `const v = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];` },
      { title: 'Три одинаковых канала', text: 'Серый — это цвет, у которого R, G и B равны. Четвёртый байт не трогаем.', code: `d[i] = v;
d[i + 1] = v;
d[i + 2] = v;` },
    ],
    mistakes: [
      'Среднее `(R + G + B) / 3`: синий выходит таким же ярким, как зелёный, хотя глаз видит его гораздо темнее.',
      'Записать `d[i] = …`, а в `d[i + 1]` считать уже по изменённому `d[i]` — яркость «поплывёт».',
      'Шаг `i++`: в расчёт попадает прозрачность соседнего пикселя.',
    ],
  },
  hints: ['Пиксель занимает 4 элемента массива.', 'Сначала посчитай яркость в переменную, потом присвой три канала.'],
});

export const brightenBug = exercise({
  id: 'cv-brighten-bug',
  title: 'Яркость сделала небо чёрным',
  level: 'M',
  env: 'game',
  kind: 'bug',
  starter: `
// brighten(image, delta) → НОВАЯ ImageData того же размера: к R, G и B каждого пикселя прибавлено delta
// (может быть отрицательным). Значения не выходят за 0…255, прозрачность не меняется, исходная картинка
// тоже не меняется.
// Сейчас светлые места после осветления становятся тёмными, а полупрозрачность «плывёт». Найди и исправь.
function brighten(image, delta) {
  const data = new Uint8Array(image.data);
  for (let i = 0; i < data.length; i++) data[i] += delta;
  return new ImageData(new Uint8ClampedArray(data.buffer), image.width, image.height);
}
`,
  solution: `
function brighten(image, delta) {
  const data = new Uint8ClampedArray(image.data);
  for (let i = 0; i < data.length; i += 4) {
    data[i] += delta;
    data[i + 1] += delta;
    data[i + 2] += delta;
  }
  return new ImageData(data, image.width, image.height);
}
`,
  demo: SCENE + `
{
  const c = new OffscreenCanvas(220, 180);
  const g = c.getContext('2d', { willReadFrequently: true });
  paintScene(g, 220, 180);
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(c, 13, 40);
  ctx.putImageData(brighten(g.getImageData(0, 0, 220, 180), 70), 247, 40);
}
`,
  tests: `
const tImage = (...pixels) => new ImageData(new Uint8ClampedArray(pixels.flat()), pixels.length, 1);
const tGet = (im) => Array.from(im.data);

it('обычное осветление', () => {
  expect(tGet(brighten(tImage([10, 20, 30, 255]), 5))).toEqual([15, 25, 35, 255]);
});
it('выше 255 — прижато к 255, а не «по кругу»', () => {
  expect(tGet(brighten(tImage([250, 200, 100, 255]), 70))).toEqual([255, 255, 170, 255]);
});
it('ниже 0 — прижато к 0', () => {
  expect(tGet(brighten(tImage([5, 50, 200, 255]), -20))).toEqual([0, 30, 180, 255]);
});
it('прозрачность каждого пикселя прежняя', () => {
  const out = brighten(tImage([1, 1, 1, 100], [2, 2, 2, 250], [3, 3, 3, 0]), 40);
  expect([out.data[3], out.data[7], out.data[11]]).toEqual([100, 250, 0]);
});
it('результат — новая ImageData того же размера, исходная цела', () => {
  const src = tImage([10, 20, 30, 255], [40, 50, 60, 255]);
  const out = brighten(src, 10);
  expect(out === src).toBe(false);
  expect(out.data === src.data).toBe(false);
  expect([out.width, out.height]).toEqual([2, 1]);
  expect(out instanceof ImageData).toBe(true);
  expect(tGet(src)).toEqual([10, 20, 30, 255, 40, 50, 60, 255]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда чёрное небо', text: '`Uint8Array` хранит остаток от деления на 256. `250 + 70 = 320`, `320 − 256 = 64`: светлое стало тёмным. Обёртка в `Uint8ClampedArray` в конце уже не помогает — испорченные числа лишь читаются тем же буфером.' },
      { title: 'Правильный тип сразу', text: 'Копируем пиксели в `Uint8ClampedArray`: он прижимает значения к границам в момент записи. `new Uint8ClampedArray(массив)` создаёт копию, а не вид на тот же буфер.', code: `const data = new Uint8ClampedArray(image.data);` },
      { title: 'Только цвет', text: 'Идём по пикселям и меняем три байта из четырёх.', code: `for (let i = 0; i < data.length; i += 4) {
  data[i] += delta;
  data[i + 1] += delta;
  data[i + 2] += delta;
}` },
    ],
    mistakes: [
      'Исправить только цикл и оставить `Uint8Array`: прозрачность цела, а переполнение осталось.',
      '`new Uint8ClampedArray(image.data.buffer)` — это не копия, а тот же буфер: изменится и исходная картинка.',
      'Зажимать `Math.min(255, …)` и забыть про нижнюю границу.',
    ],
  },
  hints: ['Что получится в Uint8Array из 250 + 70?', 'Ошибок две: тип массива и то, какие байты меняются.'],
});

export const convolve = exercise({
  id: 'cv-convolve',
  title: 'Свёртка 3 × 3',
  level: 'M',
  env: 'game',
  starter: `
// convolve(image, kernel, divisor = 1) → НОВАЯ ImageData того же размера.
//   kernel — 9 чисел, строки сверху вниз: [верхняя тройка, средняя, нижняя].
//   Каждый из каналов R, G, B нового пикселя = сумма (канал соседа · его вес) по окну 3 × 3, делённая на divisor.
//   Сосед за краем картинки заменяется ближайшим крайним пикселем (координата зажимается в границы).
//   Прозрачность копируется из того же пикселя. Исходная картинка не меняется.
//   Округление и границы 0…255 обеспечит сам массив ImageData.
function convolve(image, kernel, divisor = 1) {
  return new ImageData(image.width, image.height);
}
`,
  solution: `
function convolve(image, kernel, divisor = 1) {
  const { width, height, data } = image;
  const result = new ImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < 9; k++) {
        const px = Math.min(width - 1, Math.max(0, x + (k % 3) - 1));
        const py = Math.min(height - 1, Math.max(0, y + Math.floor(k / 3) - 1));
        const i = (py * width + px) * 4;
        r += data[i] * kernel[k];
        g += data[i + 1] * kernel[k];
        b += data[i + 2] * kernel[k];
      }
      result.data[at] = r / divisor;
      result.data[at + 1] = g / divisor;
      result.data[at + 2] = b / divisor;
      result.data[at + 3] = data[at + 3];
    }
  }
  return result;
}
`,
  demo: SCENE + `
{
  const c = new OffscreenCanvas(220, 180);
  const g = c.getContext('2d', { willReadFrequently: true });
  paintScene(g, 220, 180);
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(c, 13, 40);
  ctx.putImageData(convolve(g.getImageData(0, 0, 220, 180), [-1, -1, -1, -1, 8, -1, -1, -1, -1]), 247, 40);
}
`,
  tests: `
// картинка из яркостей: ряды чисел, R = v, G = v + 1, B = v + 2
const tImage = (rows, alpha = 255) => {
  const height = rows.length, width = rows[0].length;
  const im = new ImageData(width, height);
  rows.flat().forEach((v, i) => im.data.set([v, v + 1, v + 2, alpha], i * 4));
  return im;
};
const tReds = (im) => Array.from({ length: im.height }, (_, y) => Array.from({ length: im.width }, (_, x) => im.data[(y * im.width + x) * 4]));
const tOne = (n) => Array.from({ length: 9 }, (_, i) => (i === n ? 1 : 0));

it('ядро «только центр» повторяет картинку (все каналы)', () => {
  const src = tImage([[10, 20], [30, 40]]);
  const out = convolve(src, tOne(4));
  expect(Array.from(out.data)).toEqual(Array.from(src.data));
});
it('вес слева берёт левого соседа; у левого края — сам крайний пиксель', () => {
  expect(tReds(convolve(tImage([[10, 20, 30]]), tOne(3)))).toEqual([[10, 10, 20]]);
});
it('вес справа и снизу: направление осей', () => {
  expect(tReds(convolve(tImage([[10, 20, 30]]), tOne(5)))).toEqual([[20, 30, 30]]);
  expect(tReds(convolve(tImage([[10], [20], [30]]), tOne(7)))).toEqual([[20], [30], [30]]);
  expect(tReds(convolve(tImage([[10], [20], [30]]), tOne(1)))).toEqual([[10], [10], [20]]);
});
it('угол: за краем повторяется крайний пиксель по обеим осям', () => {
  const src = tImage([[90, 9], [18, 27]]);
  const out = convolve(src, [1, 1, 1, 1, 1, 1, 1, 1, 1], 9);
  // для левого верхнего: 90 четыре раза, 9 и 18 по два, 27 один → (360 + 18 + 36 + 27) / 9 = 49
  expect(out.data[0]).toBe(49);
});
it('резкость на числах из урока', () => {
  const src = tImage([[50, 80, 60], [90, 100, 120], [70, 100, 40]]);
  const out = convolve(src, [0, -1, 0, -1, 5, -1, 0, -1, 0]);
  expect(tReds(out)[1][1]).toBe(110);
});
it('результат вне 0…255 прижат; считается по каждому каналу отдельно', () => {
  const src = tImage([[0, 200, 0]]);
  const out = convolve(src, [0, 0, 0, -1, 3, -1, 0, 0, 0]);
  expect(tReds(out)).toEqual([[0, 255, 0]]);
  const flat = convolve(tImage([[100, 100]]), [0, 0, 0, 0, 2, 0, 0, 0, 0]);
  expect(Array.from(flat.data.slice(0, 3))).toEqual([200, 202, 204]);
});
it('соседи берутся из исходной картинки, а не из уже посчитанных', () => {
  const src = tImage([[10, 20, 30, 40]]);
  expect(tReds(convolve(src, [0, 0, 0, 1, 1, 0, 0, 0, 0]))).toEqual([[20, 30, 50, 70]]);
  expect(tReds(src)).toEqual([[10, 20, 30, 40]]);
});
it('прозрачность копируется, ядро на неё не действует; размер тот же', () => {
  const src = tImage([[5, 5, 5], [5, 5, 5]], 77);
  const out = convolve(src, [-1, -1, -1, -1, 8, -1, -1, -1, -1]);
  expect([out.width, out.height]).toEqual([3, 2]);
  for (let i = 3; i < out.data.length; i += 4) expect(out.data[i]).toBe(77);
  expect(tReds(out)).toEqual([[0, 0, 0], [0, 0, 0]]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Новая картинка', text: 'Результат пишем отдельно. Если писать поверх исходной, сосед слева окажется уже изменённым, и ошибка будет накапливаться вдоль ряда.', code: `const result = new ImageData(width, height);` },
      { title: 'Окно из девяти', text: 'Номер веса `k` от 0 до 8 переводится в смещение: столбец `k % 3 − 1`, ряд `Math.floor(k / 3) − 1`. Для `k = 5` это (+1, 0) — сосед справа.' },
      { title: 'Края', text: 'Координату соседа зажимаем в границы картинки: за левым краем читается нулевой столбец.', code: `const px = Math.min(width - 1, Math.max(0, x + (k % 3) - 1));
const py = Math.min(height - 1, Math.max(0, y + Math.floor(k / 3) - 1));` },
      { title: 'Накопить и записать', text: 'Суммы держим в обычных переменных: там могут быть отрицательные и большие числа. В байт они попадают один раз, в конце, — и тогда прижимаются.', code: `result.data[at] = r / divisor;` },
      { title: 'Прозрачность', text: 'Её копируем: ядро «контуры» с суммой весов 0 сделало бы всю картинку невидимой.', code: `result.data[at + 3] = data[at + 3];` },
    ],
    mistakes: [
      'Писать результат в тот же массив, из которого читаешь.',
      'Копить сумму прямо в `result.data[at]`: после каждого слагаемого значение прижимается к 0…255, и отрицательные веса дают неверный итог.',
      'Не зажимать координаты: индекс за правым краем указывает на начало следующего ряда.',
      'Применить ядро и к прозрачности.',
    ],
  },
  hints: ['Два цикла по пикселям и внутри — цикл по девяти весам.', 'Сумму копи в отдельных переменных r, g, b и записывай один раз.'],
});

export const histogram = exercise({
  id: 'cv-histogram',
  title: 'Гистограмма яркости',
  level: 'M',
  starter: `
// histogram(image) → массив из 256 чисел: bins[v] — сколько пикселей с яркостью v.
//   Яркость — Math.round(0.2126·R + 0.7152·G + 0.0722·B).
//   Полностью прозрачные пиксели (A = 0) не считаются.
// levelRange(bins) → { min, max } — самая малая и самая большая яркость, встретившаяся хотя бы раз;
//   если все счётчики нулевые → null.
function histogram(image) {
  return [];
}

function levelRange(bins) {
  return null;
}
`,
  solution: `
function histogram(image) {
  const bins = new Array(256).fill(0);
  const d = image.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    bins[Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])]++;
  }
  return bins;
}

function levelRange(bins) {
  const min = bins.findIndex((n) => n > 0);
  if (min === -1) return null;
  let max = bins.length - 1;
  while (bins[max] === 0) max--;
  return { min, max };
}
`,
  tests: `
const tImage = (...pixels) => ({ width: pixels.length, height: 1, data: new Uint8ClampedArray(pixels.flat()) });

it('256 счётчиков, все нули у пустой картинки', () => {
  const bins = histogram({ width: 0, height: 0, data: new Uint8ClampedArray(0) });
  expect(bins.length).toBe(256);
  expect(bins.every((n) => n === 0)).toBe(true);
});
it('чёрный и белый — в крайние ячейки', () => {
  const bins = histogram(tImage([0, 0, 0, 255], [255, 255, 255, 255], [255, 255, 255, 255]));
  expect(bins[0]).toBe(1);
  expect(bins[255]).toBe(2);
});
it('яркость по формуле с округлением', () => {
  const bins = histogram(tImage([255, 0, 0, 255], [10, 20, 30, 255], [0, 255, 0, 255]));
  expect([bins[54], bins[19], bins[182]]).toEqual([1, 1, 1]);
});
it('сумма счётчиков равна числу видимых пикселей', () => {
  const bins = histogram(tImage([1, 2, 3, 255], [9, 9, 9, 0], [200, 200, 200, 1]));
  expect(bins.reduce((a, b) => a + b, 0)).toBe(2);
  expect(bins[200]).toBe(1);
  expect(bins[9]).toBe(0);
});
it('диапазон яркостей', () => {
  const bins = histogram(tImage([40, 40, 40, 255], [90, 90, 90, 255], [200, 200, 200, 255]));
  expect(levelRange(bins)).toEqual({ min: 40, max: 200 });
});
it('диапазон: один уровень, крайние уровни', () => {
  expect(levelRange(histogram(tImage([7, 7, 7, 255])))).toEqual({ min: 7, max: 7 });
  expect(levelRange(histogram(tImage([0, 0, 0, 255], [255, 255, 255, 255])))).toEqual({ min: 0, max: 255 });
});
it('диапазон пустой гистограммы — null', () => {
  expect(levelRange(new Array(256).fill(0))).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: '256 счётчиков', text: 'Яркость — целое от 0 до 255, поэтому она сама служит индексом. `fill(0)` обязателен: иначе `undefined++` даст `NaN`.', code: `const bins = new Array(256).fill(0);` },
      { title: 'Прозрачные пропускаем', text: 'У невидимого пикселя цвет не значит ничего (обычно это нули), и без проверки он раздул бы ячейку «чёрный».', code: `if (d[i + 3] === 0) continue;` },
      { title: 'Округлить самим', text: 'Здесь результат идёт не в байтовый массив, а в индекс обычного. `bins[18.596]` создал бы постороннее свойство.', code: `bins[Math.round(0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2])]++;` },
      { title: 'Края диапазона', text: 'Первую непустую ячейку находит `findIndex`, последнюю — цикл с конца.', code: `const min = bins.findIndex((n) => n > 0);
if (min === -1) return null;
let max = bins.length - 1;
while (bins[max] === 0) max--;` },
    ],
    mistakes: [
      'Забыть `Math.round`: дробный индекс молча заводит новое свойство, а сумма счётчиков не сходится.',
      '`Math.min(...bins)` вместо поиска первой непустой ячейки — это минимальное количество, а не минимальная яркость.',
      'Не проверить пустую гистограмму: цикл с конца уйдёт в отрицательные индексы и не остановится.',
    ],
  },
  hints: ['Яркость и есть номер ячейки.', 'min — индекс первого ненулевого счётчика, max — последнего.'],
});

export const floodFill = exercise({
  id: 'cv-flood-fill',
  title: '🔧 Заливка области («ведро»)',
  level: 'S',
  env: 'game',
  starter: `
// floodFill(image, x, y, color, tolerance = 0) → сколько пикселей перекрашено; картинка меняется НА МЕСТЕ.
//   (x, y) — целые координаты стартового пикселя; вне картинки → 0, ничего не меняется.
//   color — [r, g, b, a].
//   Перекрашивается связная область: от стартового пикселя по соседям слева, справа, сверху и снизу
//   (по диагонали — нет). Пиксель входит в область, если КАЖДЫЙ из четырёх его байтов отличается от цвета
//   СТАРТОВОГО пикселя (каким он был до заливки) не больше чем на tolerance.
//   Должно работать на картинке 600 × 600 одного цвета и тогда, когда color совпадает с цветом области.
function floodFill(image, x, y, color, tolerance = 0) {
  return 0;
}
`,
  solution: `
function floodFill(image, x, y, color, tolerance = 0) {
  const { width, height, data } = image;
  if (x < 0 || y < 0 || x >= width || y >= height) return 0;
  const first = (y * width + x) * 4;
  const target = [data[first], data[first + 1], data[first + 2], data[first + 3]];
  const seen = new Uint8Array(width * height);
  const stack = [y * width + x];
  seen[y * width + x] = 1;
  let filled = 0;

  const visit = (p) => {
    if (seen[p]) return;
    seen[p] = 1;
    for (let c = 0; c < 4; c++) if (Math.abs(data[p * 4 + c] - target[c]) > tolerance) return;
    stack.push(p);
  };

  while (stack.length > 0) {
    const p = stack.pop();
    data.set(color, p * 4);
    filled++;
    const px = p % width;
    if (px > 0) visit(p - 1);
    if (px < width - 1) visit(p + 1);
    if (p >= width) visit(p - width);
    if (p < width * (height - 1)) visit(p + width);
  }
  return filled;
}
`,
  demo: `
{
  const W = 120, H = 66;
  const c = new OffscreenCanvas(W, H);
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#e2e8f0';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#0f172a';
  for (const [x, y, w, h] of [[10, 8, 50, 3], [10, 8, 3, 46], [10, 51, 80, 3], [57, 8, 3, 30], [57, 35, 33, 3], [87, 35, 3, 19]]) g.fillRect(x, y, w, h);
  const image = g.getImageData(0, 0, W, H);
  const seeds = [[30, 30, [56, 189, 248, 255]], [100, 20, [250, 204, 21, 255]], [11, 30, [244, 63, 94, 255]]];
  let step = 0;
  let wait = 0;
  runGame({
    update(dt) {
      wait -= dt;
      if (wait > 0 || step >= seeds.length) return;
      wait = 0.8;
      const [x, y, color] = seeds[step++];
      floodFill(image, x, y, color);
      g.putImageData(image, 0, 0);
    },
    draw() {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(c, 0, 0, W * 4, H * 4);
      ctx.fillStyle = '#0f172a';
      ctx.font = '13px sans-serif';
      ctx.fillText('заливок: ' + step + ' из ' + seeds.length, 380, 258);
    },
  });
}
`,
  tests: `
// картинка из букв: каждая буква — свой цвет
const T_COLORS = { '.': [200, 200, 200, 255], '#': [0, 0, 0, 255], '~': [204, 200, 196, 255], '_': [200, 200, 200, 0] };
const tImage = (rows) => {
  const im = new ImageData(rows[0].length, rows.length);
  rows.join('').split('').forEach((ch, i) => im.data.set(T_COLORS[ch], i * 4));
  return im;
};
const tRed = [255, 0, 0, 255];
// где оказался красный
const tShow = (im) => Array.from({ length: im.height }, (_, y) =>
  Array.from({ length: im.width }, (_, x) => {
    const i = (y * im.width + x) * 4;
    return im.data[i] === 255 && im.data[i + 1] === 0 ? 'R' : '.';
  }).join(''));

it('область ограничена стеной; возвращается число пикселей', () => {
  const im = tImage(['..#..', '..#..', '..#..']);
  expect(floodFill(im, 0, 0, tRed)).toBe(6);
  expect(tShow(im)).toEqual(['RR...', 'RR...', 'RR...']);
});
it('во все четыре стороны и вокруг преград', () => {
  const im = tImage(['.....', '.###.', '...#.', '###..']);
  expect(floodFill(im, 2, 2, tRed)).toBe(13);
  expect(tShow(im)).toEqual(['RRRRR', 'R...R', 'RRR.R', '...RR']);
});
it('по диагонали не протекает', () => {
  const im = tImage(['.#', '#.']);
  expect(floodFill(im, 0, 0, tRed)).toBe(1);
  expect(tShow(im)).toEqual(['R.', '..']);
});
it('не перескакивает с конца ряда в начало следующего', () => {
  const im = tImage(['##.', '.##']);
  expect(floodFill(im, 2, 0, tRed)).toBe(1);
  expect(floodFill(tImage(['##.', '.##']), 0, 1, tRed)).toBe(1);
});
it('без допуска близкий оттенок — граница, с допуском 4 — часть области', () => {
  expect(floodFill(tImage(['.~.']), 0, 0, tRed)).toBe(1);
  expect(floodFill(tImage(['.~.']), 0, 0, tRed, 3)).toBe(1);
  expect(floodFill(tImage(['.~.']), 0, 0, tRed, 4)).toBe(3);
});
it('прозрачность тоже сравнивается', () => {
  expect(floodFill(tImage(['._.']), 0, 0, tRed, 10)).toBe(1);
});
it('допуск отсчитывается от стартового цвета, а не от соседа', () => {
  const im = new ImageData(new Uint8ClampedArray([0, 0, 0, 255, 8, 8, 8, 255, 16, 16, 16, 255]), 3, 1);
  expect(floodFill(im, 0, 0, tRed, 10)).toBe(2);
});
it('новый цвет совпадает с цветом области — не зацикливается', () => {
  const im = tImage(['...', '...']);
  expect(floodFill(im, 1, 1, [200, 200, 200, 255])).toBe(6);
});
it('новый цвет в пределах допуска — каждый пиксель один раз', () => {
  const im = tImage(['..~', '#.~']);
  expect(floodFill(im, 0, 0, [202, 200, 198, 255], 10)).toBe(5);
});
it('старт вне картинки — 0, картинка цела', () => {
  const im = tImage(['..', '..']);
  const before = Array.from(im.data);
  for (const [x, y] of [[-1, 0], [2, 0], [0, -1], [0, 2]]) expect(floodFill(im, x, y, tRed)).toBe(0);
  expect(Array.from(im.data)).toEqual(before);
});
it('большая область: 600 × 600 без переполнения стека вызовов', () => {
  const im = new ImageData(600, 600);
  expect(floodFill(im, 300, 300, tRed)).toBe(360000);
  expect(Array.from(im.data.slice(-4))).toEqual(tRed);
});
`,
  walkthrough: {
    steps: [
      { title: 'Запомнить образец', text: 'Цвет стартового пикселя копируем в отдельный массив до первой перекраски. Читать его из картинки позже нельзя — там уже новый цвет.', code: `const target = [data[first], data[first + 1], data[first + 2], data[first + 3]];` },
      { title: 'Свой стек вместо рекурсии', text: 'Рекурсивный вызов на каждый пиксель переполняет стек вызовов уже на нескольких тысячах пикселей. Массив номеров в памяти такого предела не имеет.', code: `const stack = [y * width + x];` },
      { title: 'Отметки посещения', text: '`seen` не даёт поставить пиксель в стек дважды. Благодаря ему заливка тем же цветом не зациклится: признак «уже был» не зависит от цвета.', code: `const seen = new Uint8Array(width * height);` },
      { title: 'Соседи с проверкой краёв', text: 'Номер `p − 1` у левого края — это конец предыдущего ряда. Поэтому слева и справа проверяем столбец `p % width`, сверху и снизу — номер ряда.', code: `if (px > 0) visit(p - 1);
if (px < width - 1) visit(p + 1);
if (p >= width) visit(p - width);
if (p < width * (height - 1)) visit(p + width);` },
      { title: 'Сравнение с образцом', text: 'Все четыре байта должны укладываться в допуск. Сравнение с соседом вместо образца позволило бы заливке «уползти» по плавному переходу через всю картинку.', code: `for (let c = 0; c < 4; c++) if (Math.abs(data[p * 4 + c] - target[c]) > tolerance) return;` },
    ],
    mistakes: [
      'Рекурсия: `RangeError: Maximum call stack size exceeded` на большой области.',
      'Признак посещения — «цвет уже новый»: если новый цвет равен старому или входит в допуск, цикл не кончается.',
      'Не проверять столбец: заливка перетекает через правый край на следующий ряд.',
      '`stack.shift()` вместо `pop()` — каждое извлечение сдвигает весь массив, на больших областях заметно медленнее.',
    ],
  },
  hints: [
    'Нужны три вещи: цвет-образец, стек номеров пикселей и отметки «уже смотрели».',
    'Соседи пикселя p: p − 1, p + 1, p − width, p + width — но только в пределах картинки.',
  ],
});
