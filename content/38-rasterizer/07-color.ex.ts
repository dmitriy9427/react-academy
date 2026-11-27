import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий кусок для demo: свой кадр { width, height, data } → настоящий холст.
const SHOW = `
function showFrame(frame) {
  ctx.putImageData(new ImageData(frame.data, frame.width, frame.height), 0, 0);
}
`;

// Перевод между байтом sRGB (то, что лежит в картинке) и количеством света 0…1 — готовым в задачах после первой.
const SRGB = `
// srgbToLinear(byte) → свет от 0 до 1
function srgbToLinear(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
// linearToSrgb(light) → байт 0…255, дробный: округли сам
function linearToSrgb(light) {
  const c = light <= 0.0031308 ? light * 12.92 : 1.055 * Math.pow(light, 1 / 2.4) - 0.055;
  return c * 255;
}
`;

// Тональные кривые и матрица Байера — готовыми в 🔧-задаче.
const CURVES = `
const clamp01 = (x) => Math.min(1, Math.max(0, x));
// три кривые: свет сцены (0 и больше) → свет экрана 0…1
const CURVES = {
  clamp: (x) => clamp01(x),
  reinhard: (x) => x / (1 + x),
  aces: (x) => clamp01((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)),
};
// матрица Байера 4 × 4: BAYER[строка][столбец]
const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];
`;

// Помощники тестов: кадр из списка цветов и чтение пикселя.
const T_FRAME = `
const tTex = (width, height, colors) => ({ width, height, data: new Uint8ClampedArray(colors.flat()) });
const tPx = (f, x, y) => Array.from(f.data.slice((y * f.width + x) * 4, (y * f.width + x) * 4 + 4));
const K = [0, 0, 0, 255], W = [255, 255, 255, 255];
`;

// ---------- Песочницы ----------

export const fringeDemo = playground({
  id: 'rs-color-fringe-demo',
  title: 'Тёмная кайма: обычная альфа (слева) и предумноженная (справа)',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  code: `
// Спрайт 8 × 8: красный круг, вокруг — прозрачный ЧЁРНЫЙ (0, 0, 0, 0). Растянут в 4 раза билинейной фильтрацией.
// Слева смешиваем цвет и альфу по отдельности, справа — цвет, уже умноженный на альфу.
// Зажми мышь — фон станет чёрным, и кайма «пропадёт»: чёрное на чёрном не видно.
const S = 8, SCALE = 4;
const sprite = [];
for (let y = 0; y < S; y++)
  for (let x = 0; x < S; x++)
    sprite.push((x - 3.5) ** 2 + (y - 3.5) ** 2 <= 9 ? [240, 60, 50, 1] : [0, 0, 0, 0]); // альфа 0 или 1
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
const at = (i, j) => sprite[Math.min(S - 1, Math.max(0, j)) * S + Math.min(S - 1, Math.max(0, i))];

// Билинейная выборка (урок 08). premultiplied: перед смесью умножаем цвет каждого текселя на его альфу.
function sample(x, y, premultiplied) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const out = [0, 0, 0, 0];
  for (const [di, dj, w] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) {
    const t = at(i + di, j + dj);
    for (let c = 0; c < 3; c++) out[c] += w * t[c] * (premultiplied ? t[3] : 1);
    out[3] += w * t[3];
  }
  return out;
}

function frameLoop(now) {
  const bg = mouse.down ? [0, 0, 0] : [235, 235, 235];
  const shift = Math.sin(now / 1500); // спрайт медленно ездит
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const premultiplied = x >= 32;
      const sx = ((x % 32) + 0.5) / SCALE - 0.5 - shift;
      const sy = (y - 2 + 0.5) / SCALE - 0.5;
      const [r, g, b, a] = sample(sx, sy, premultiplied);
      // наложение на фон: у предумноженного цвет уже умножен на альфу
      const k = premultiplied ? 1 : a;
      const color = [r, g, b].map((v, c) => v * k + bg[c] * (1 - a));
      frame.data.set([...color, 255], (y * width + x) * 4);
    }
  for (let y = 0; y < height; y++) frame.data.set([90, 100, 120, 255], (y * width + 32) * 4);
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

export const bandingDemo = playground({
  id: 'rs-color-banding-demo',
  title: 'Полосы (сверху) и тот же градиент с дизерингом (снизу)',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  code: `
// Градиент ночного неба. Чтобы полосы было видно крупно, уровней всего несколько — не 256.
// Сверху обычное округление, снизу порог из матрицы Байера. Уровней — столько же.
// Зажми мышь и веди по горизонтали: ступеней от 1 до 16.
const A = [8, 10, 24], B = [90, 120, 190];
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
let steps = 4;

function frameLoop() {
  if (mouse.down) steps = 1 + Math.min(15, Math.max(0, Math.floor((mouse.x / width) * 16)));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = x / (width - 1); // точное место на градиенте, 0…1
      const threshold = y < 18 ? 0.5 : (BAYER[y % 4][x % 4] + 0.5) / 16;
      const q = Math.floor(v * steps + threshold) / steps; // порог 0.5 — это обычное округление
      frame.data.set([...A.map((a, c) => a + (B[c] - a) * q), 255], (y * width + x) * 4);
    }
  for (let x = 0; x < width; x++) frame.data.set([230, 230, 230, 255], (18 * width + x) * 4);
  ctx.putImageData(new ImageData(frame.data, width, height), 0, 0);
  requestAnimationFrame(frameLoop);
}
requestAnimationFrame(frameLoop);
`,
});

// ---------- Задачи ----------

export const srgbTask = exercise({
  id: 'rs-srgb-convert',
  title: 'Байт ↔ свет по формуле sRGB',
  level: 'J',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: `
// Три функции перевода.
// srgbToLinear(byte)  — байт 0…255 → свет 0…1:
//     c = byte / 255;   c <= 0.04045 → c / 12.92;   иначе ((c + 0.055) / 1.055) ^ 2.4
// linearToSrgb(light) — свет 0…1 → байт 0…255, ДРОБНЫЙ (без округления):
//     light <= 0.0031308 → c = light * 12.92;   иначе c = 1.055 * light ^ (1 / 2.4) - 0.055;   байт = c * 255
// lightToByte(light)  — то, что пишут в пиксель: свет прижать к 0…1, перевести и округлить.
function srgbToLinear(byte) {
  return byte / 255;
}

function linearToSrgb(light) {
  return light * 255;
}

function lightToByte(light) {
  return Math.round(linearToSrgb(light));
}
`,
  solution: `
function srgbToLinear(byte) {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function linearToSrgb(light) {
  const c = light <= 0.0031308 ? light * 12.92 : 1.055 * Math.pow(light, 1 / 2.4) - 0.055;
  return c * 255;
}

function lightToByte(light) {
  const clamped = Math.min(1, Math.max(0, light));
  return Math.round(linearToSrgb(clamped));
}
`,
  demo: SHOW + `
{
  // сверху байты растут равномерно, снизу равномерно растёт СВЕТ
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const t = x / (width - 1);
      const v = y < height / 2 ? Math.round(t * 255) : lightToByte(t);
      frame.data.set([v, v, v, 255], (y * width + x) * 4);
    }
  showFrame(frame);
}
`,
  tests: `
it('концы шкалы: 0 → 0, 255 → 1', () => {
  expect(srgbToLinear(0)).toBe(0);
  expect(srgbToLinear(255)).toBeCloseTo(1, 10);
});
it('байт 128 — около 22 % света, а не половина', () => {
  expect(srgbToLinear(128)).toBeCloseTo(0.21586, 4);
  expect(srgbToLinear(188)).toBeCloseTo(0.50289, 4);
});
it('тёмный участок — прямая: байт 10 делится на 12.92', () => {
  expect(srgbToLinear(10)).toBeCloseTo(10 / 255 / 12.92, 10);
});
it('сразу после стыка — уже степень', () => {
  expect(srgbToLinear(11)).toBeCloseTo(Math.pow((11 / 255 + 0.055) / 1.055, 2.4), 10);
});
it('половина света — 187.5, дробный байт не округлён', () => {
  expect(linearToSrgb(0.5)).toBeCloseTo(187.516, 2);
  expect(linearToSrgb(1)).toBeCloseTo(255, 8);
});
it('обратный перевод у нуля — тоже прямая', () => {
  expect(linearToSrgb(0.001)).toBeCloseTo(0.001 * 12.92 * 255, 8);
});
it('все 256 байтов переживают дорогу туда и обратно', () => {
  for (let b = 0; b < 256; b++) expect(lightToByte(srgbToLinear(b))).toBe(b);
});
it('lightToByte прижимает свет к 0…1 и округляет', () => {
  expect(lightToByte(0.5)).toBe(188);
  expect(lightToByte(6)).toBe(255);
  expect(lightToByte(-0.2)).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сначала доля', text: 'Формула sRGB записана для числа от 0 до 1, а не для байта. Делим на 255.', code: `const c = byte / 255;` },
      { title: 'Две ветки туда', text: 'У самого нуля — прямая (деление на 12,92), дальше степень 2,4. Порог 0,04045 — это байт около 10,3.', code: `return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);` },
      { title: 'Обратно', text: 'Те же действия в обратном порядке и с другим порогом: он измерен уже в единицах **света** (0,0031308). Степень `1 / 2.4` отменяет степень 2,4.', code: `const c = light <= 0.0031308 ? light * 12.92 : 1.055 * Math.pow(light, 1 / 2.4) - 0.055;` },
      { title: 'Запись в пиксель', text: 'Прижать, перевести, округлить — округление одно и в самом конце.', code: `return Math.round(linearToSrgb(Math.min(1, Math.max(0, light))));` },
    ],
    mistakes: [
      'Забыть делить байт на 255: `Math.pow(128.05…, 2.4)` даст сотни тысяч вместо 0,216.',
      'Взять в обратной функции порог 0,04045: он относится к коду, а там на входе свет.',
      'Заменить всё на степень 2,2: на байте 10 ошибка почти в четыре раза, а тесты тёмного участка не пройдут.',
    ],
  },
  hints: ['`Math.pow(x, 2.4)` или `x ** 2.4` — «x в степени 2,4».', '`linearToSrgb` не округляет: округление живёт в `lightToByte`.'],
});

export const mixTask = exercise({
  id: 'rs-mix-linear',
  title: 'Смешивание и размытие в линейном свете',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: SRGB + `
// mixLinear(a, b, t) → [r, g, b] — смесь двух цветов (байты sRGB): t = 0 даёт a, t = 1 даёт b.
//   Смешивать СВЕТ: каждый канал перевести, смешать по формуле x + (y - x) * t, перевести обратно и округлить.
// blurLinear(frame, r) → НОВЫЙ кадр того же размера: цвет пикселя — средний СВЕТ квадрата (2r + 1) × (2r + 1)
//   вокруг него. За краем кадра берётся ближайший пиксель кадра. Альфа — как у исходного пикселя.
//   Исходный кадр не менять. Сейчас обе функции усредняют байты.
function mixLinear(a, b, t) {
  return [0, 1, 2].map((k) => Math.round(a[k] + (b[k] - a[k]) * t));
}

function blurLinear(frame, r) {
  const { width, height } = frame;
  const data = new Uint8ClampedArray(frame.data);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0];
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const sx = Math.min(width - 1, Math.max(0, x + dx));
          const sy = Math.min(height - 1, Math.max(0, y + dy));
          for (let k = 0; k < 3; k++) sum[k] += frame.data[(sy * width + sx) * 4 + k];
        }
      const count = (2 * r + 1) ** 2;
      for (let k = 0; k < 3; k++) data[(y * width + x) * 4 + k] = Math.round(sum[k] / count);
    }
  return { width, height, data };
}
`,
  solution: SRGB + `
function mixLinear(a, b, t) {
  return [0, 1, 2].map((k) => {
    const from = srgbToLinear(a[k]), to = srgbToLinear(b[k]);
    return Math.round(linearToSrgb(from + (to - from) * t));
  });
}

function blurLinear(frame, r) {
  const { width, height } = frame;
  const data = new Uint8ClampedArray(frame.data);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0];
      for (let dy = -r; dy <= r; dy++)
        for (let dx = -r; dx <= r; dx++) {
          const sx = Math.min(width - 1, Math.max(0, x + dx));
          const sy = Math.min(height - 1, Math.max(0, y + dy));
          for (let k = 0; k < 3; k++) sum[k] += srgbToLinear(frame.data[(sy * width + sx) * 4 + k]);
        }
      const count = (2 * r + 1) ** 2;
      for (let k = 0; k < 3; k++) data[(y * width + x) * 4 + k] = Math.round(linearToSrgb(sum[k] / count));
    }
  return { width, height, data };
}
`,
  demo: SHOW + `
{
  // сверху красно-зелёный градиент, снизу размытые полосы через пиксель
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) frame.data.set(x % 2 ? [255, 255, 255, 255] : [0, 0, 0, 255], (y * width + x) * 4);
  const blurred = blurLinear(frame, 1);
  for (let y = 0; y < 18; y++)
    for (let x = 0; x < width; x++)
      blurred.data.set([...mixLinear([255, 0, 0], [0, 255, 0], x / (width - 1)), 255], (y * width + x) * 4);
  showFrame(blurred);
}
`,
  tests: T_FRAME + `
it('середина чёрный → белый — 188', () => {
  expect(mixLinear([0, 0, 0], [255, 255, 255], 0.5)).toEqual([188, 188, 188]);
});
it('красный → зелёный: в середине светлый жёлтый', () => {
  expect(mixLinear([255, 0, 0], [0, 255, 0], 0.5)).toEqual([188, 188, 0]);
});
it('концы возвращают исходные цвета, четверть пути — по свету', () => {
  expect(mixLinear([10, 128, 200], [250, 3, 77], 0)).toEqual([10, 128, 200]);
  expect(mixLinear([10, 128, 200], [250, 3, 77], 1)).toEqual([250, 3, 77]);
  expect(mixLinear([0, 0, 0], [255, 255, 255], 0.25)).toEqual([137, 137, 137]);
});
it('r = 0 ничего не меняет', () => {
  const f = tTex(2, 1, [[10, 128, 200, 255], [250, 3, 77, 255]]);
  expect(Array.from(blurLinear(f, 0).data)).toEqual(Array.from(f.data));
});
it('полосы через пиксель, окно 3 × 3: 213 и 156', () => {
  const f = tTex(5, 1, [K, W, K, W, K]);
  const out = blurLinear(f, 1);
  expect(tPx(out, 2, 0)).toEqual([213, 213, 213, 255]);
  expect(tPx(out, 1, 0)).toEqual([156, 156, 156, 255]);
});
it('за краем берётся крайний пиксель', () => {
  const out = blurLinear(tTex(4, 1, [W, K, K, K]), 1);
  expect([0, 1, 2, 3].map((x) => tPx(out, x, 0)[0])).toEqual([213, 156, 0, 0]);
});
it('по вертикали тоже', () => {
  const out = blurLinear(tTex(1, 4, [K, K, K, W]), 1);
  expect([0, 1, 2, 3].map((y) => tPx(out, 0, y)[0])).toEqual([0, 0, 156, 213]);
});
it('белая точка в центре 3 × 3: каждый пиксель получает девятую долю света', () => {
  const out = blurLinear(tTex(3, 3, [K, K, K, K, W, K, K, K, K]), 1);
  expect(out.width).toBe(3);
  expect(out.height).toBe(3);
  for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) expect(tPx(out, x, y)).toEqual([94, 94, 94, 255]);
});
it('каналы независимы, альфа остаётся своей, исходный кадр цел', () => {
  const f = tTex(2, 1, [[255, 0, 0, 40], [0, 255, 0, 200]]);
  const out = blurLinear(f, 1);
  expect(tPx(out, 0, 0)).toEqual([213, 156, 0, 40]);
  expect(tPx(out, 1, 0)).toEqual([156, 213, 0, 200]);
  expect(Array.from(f.data)).toEqual([255, 0, 0, 40, 0, 255, 0, 200]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Один и тот же порядок', text: 'Обе функции делают одно: байты → свет → арифметика → байты. Меняется только арифметика в середине.' },
      { title: 'Смесь', text: 'Переводим оба конца, смешиваем, переводим обратно и округляем один раз.', code: `return Math.round(linearToSrgb(from + (to - from) * t));` },
      { title: 'Копить свет', text: 'В размытии складываем не байты, а свет: перевод стоит прямо внутри суммы.', code: `sum[k] += srgbToLinear(frame.data[(sy * width + sx) * 4 + k]);` },
      { title: 'Назад после деления', text: 'Сначала среднее, потом обратный перевод.', code: `data[(y * width + x) * 4 + k] = Math.round(linearToSrgb(sum[k] / count));` },
    ],
    mistakes: [
      'Перевести в свет уже посчитанное среднее байтов и сразу обратно: переводы уничтожат друг друга, и снова 170 вместо 213.',
      'Писать результат в тот же кадр, из которого читаешь: следующие пиксели усредняют уже размытые.',
      'Перевести и альфу: она не цвет, кривой в ней нет.',
    ],
  },
  hints: ['`srgbToLinear` и `linearToSrgb` уже даны сверху.', 'Менять нужно две строки: ту, что копит сумму, и ту, что пишет результат.'],
});

export const darkFringeBug = exercise({
  id: 'rs-dark-fringe-bug',
  title: '🐞 Тёмная кайма вокруг уменьшенного спрайта',
  level: 'M',
  kind: 'bug',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: SRGB + `
// downsample(level) → кадр вдвое меньше: каждый пиксель — среднее блока 2 × 2. Стороны — чётные.
// Цвет хранится в ОБЫЧНОМ виде (не умноженный на альфу) — и на входе, и на выходе.
// Свет усреднён правильно, но вокруг уменьшенных спрайтов появляется тёмная кайма. Почему?
// Правило: у полностью прозрачного блока цвет [0, 0, 0].
function downsample(level) {
  const width = level.width / 2, height = level.height / 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const four = [0, 1, 2, 3].map((n) => {
        const o = ((2 * y + (n >> 1)) * level.width + 2 * x + (n & 1)) * 4;
        return level.data.subarray(o, o + 4);
      });
      const o = (y * width + x) * 4;
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const p of four) sum += srgbToLinear(p[k]);
        data[o + k] = Math.round(linearToSrgb(sum / 4));
      }
      data[o + 3] = Math.round((four[0][3] + four[1][3] + four[2][3] + four[3][3]) / 4);
    }
  return { width, height, data };
}
`,
  solution: SRGB + `
function downsample(level) {
  const width = level.width / 2, height = level.height / 2;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const four = [0, 1, 2, 3].map((n) => {
        const o = ((2 * y + (n >> 1)) * level.width + 2 * x + (n & 1)) * 4;
        return level.data.subarray(o, o + 4);
      });
      const o = (y * width + x) * 4;
      const alpha = four[0][3] + four[1][3] + four[2][3] + four[3][3];
      for (let k = 0; k < 3; k++) {
        let sum = 0;
        for (const p of four) sum += srgbToLinear(p[k]) * p[3];
        data[o + k] = alpha === 0 ? 0 : Math.round(linearToSrgb(sum / alpha));
      }
      data[o + 3] = Math.round(alpha / 4);
    }
  return { width, height, data };
}
`,
  demo: SHOW + `
{
  // слева спрайт 32 × 32 (красный круг на прозрачном чёрном), справа он же, уменьшенный и растянутый обратно
  const tex = { width: 32, height: 32, data: new Uint8ClampedArray(32 * 32 * 4) };
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++)
      if ((x - 15.5) ** 2 + (y - 15.5) ** 2 <= 169) tex.data.set([240, 60, 50, 255], (y * 32 + x) * 4);
  const small = downsample(downsample(tex)); // 8 × 8
  const screen = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const over = (src, i, x, y) => {
    const a = src.data[i + 3] / 255;
    screen.data.set([0, 1, 2].map((k) => src.data[i + k] * a + 235 * (1 - a)).concat(255), (y * width + x) * 4);
  };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) screen.data.set([235, 235, 235, 255], (y * width + x) * 4);
  for (let y = 0; y < 32; y++)
    for (let x = 0; x < 32; x++) {
      over(tex, (y * 32 + x) * 4, x, y + 2);
      over(small, ((y >> 2) * 8 + (x >> 2)) * 4, x + 32, y + 2);
    }
  showFrame(screen);
}
`,
  tests: T_FRAME + `
const R = [255, 0, 0, 255], CLEAR = [0, 0, 0, 0];
const one = (colors) => tPx(downsample(tTex(2, 2, colors)), 0, 0);
it('один красный и три прозрачных: цвет остаётся красным, альфа — четверть', () => {
  expect(one([R, CLEAR, CLEAR, CLEAR])).toEqual([255, 0, 0, 64]);
});
it('половина красных: чистый красный с половинной альфой', () => {
  expect(one([R, CLEAR, R, CLEAR])).toEqual([255, 0, 0, 128]);
});
it('цвет невидимого пикселя ни на что не влияет', () => {
  expect(one([R, [0, 255, 0, 0], [255, 255, 255, 0], CLEAR])).toEqual([255, 0, 0, 64]);
});
it('весь блок прозрачный — все четыре канала нулевые', () => {
  expect(one([[9, 9, 9, 0], CLEAR, CLEAR, CLEAR])).toEqual([0, 0, 0, 0]);
});
it('разные альфы дают разный вес: красный втрое заметнее синего', () => {
  expect(one([R, [0, 0, 255, 85], CLEAR, CLEAR])).toEqual([225, 0, 137, 85]);
});
it('непрозрачные чёрный и белый по-прежнему дают 188', () => {
  expect(one([K, W, W, K])).toEqual([188, 188, 188, 255]);
});
it('одинаковые полупрозрачные пиксели не меняются', () => {
  const c = [100, 150, 200, 90];
  expect(one([c, c, c, c])).toEqual(c);
});
it('блоки берутся по своим местам', () => {
  const small = downsample(tTex(4, 2, [R, R, W, W, R, R, W, W]));
  expect(small.width).toBe(2);
  expect(small.height).toBe(1);
  expect(tPx(small, 0, 0)).toEqual(R);
  expect(tPx(small, 1, 0)).toEqual(W);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда чернота', text: 'У прозрачного пикселя в файле лежит чёрный `(0, 0, 0, 0)`. Глазу он не виден, но в простом среднем участвует наравне с красным: цвет темнеет, хотя «добавили» только прозрачность.' },
      { title: 'Вес — альфа', text: 'Сколько пиксель виден, столько он и голосует за цвет. Каждое слагаемое умножаем на его альфу.', code: `for (const p of four) sum += srgbToLinear(p[k]) * p[3];` },
      { title: 'Делить на сумму весов', text: 'Не на 4, а на сумму альф: результат снова в обычном виде. Это то же, что сложить предумноженные цвета и разделить на новую альфу.', code: `data[o + k] = alpha === 0 ? 0 : Math.round(linearToSrgb(sum / alpha));` },
      { title: 'Альфа — простое среднее', text: 'Доля непрозрачности блока — среднее долей, без кривой.', code: `data[o + 3] = Math.round(alpha / 4);` },
    ],
    mistakes: [
      'Умножить на альфу, но по-прежнему делить на 4: цвет так и остался темнее — получился предумноженный цвет там, где ждут обычный.',
      'Умножить на альфу **байт** до перевода в свет: кривая применится и к альфе, веса исказятся.',
      'Выбрасывать пиксели с альфой 0, а остальные усреднять поровну: полупрозрачные получат тот же вес, что непрозрачные.',
    ],
  },
  hints: ['Нарисуй на бумаге блок «один красный + три прозрачных чёрных» и посчитай среднее красного канала по старому коду.', 'Взвешенное среднее: сумма «значение × вес», делённая на сумму весов.'],
});

export const toneTask = exercise({
  id: 'rs-tone-map',
  title: 'Рейнхард, ACES и экспозиция',
  level: 'M',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: SRGB + `
// reinhard(x)   → x / (1 + x)
// acesApprox(x) → x (2.51 x + 0.03) / (x (2.43 x + 0.59) + 0.14), прижать к 0…1
// toneMapPixel(color, ev, curve) → [r, g, b] байты для экрана.
//   color — свет сцены [r, g, b], каждое число 0 и БОЛЬШЕ; ev — экспозиция: свет умножается на 2 в степени ev;
//   curve — функция одного канала (reinhard, acesApprox или любая другая).
//   Порядок: экспозиция → кривая → прижать к 0…1 → sRGB → округлить. Массив color не менять.
function reinhard(x) {
  return Math.min(1, x);
}

function acesApprox(x) {
  return Math.min(1, x);
}

function toneMapPixel(color, ev, curve) {
  return color.map((x) => Math.round(curve(x) * 255));
}
`,
  solution: SRGB + `
function reinhard(x) {
  return x / (1 + x);
}

function acesApprox(x) {
  const y = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  return Math.min(1, Math.max(0, y));
}

function toneMapPixel(color, ev, curve) {
  return color.map((x) => {
    const mapped = curve(x * 2 ** ev);
    return Math.round(linearToSrgb(Math.min(1, Math.max(0, mapped))));
  });
}
`,
  demo: SHOW + `
{
  // свет от 0 до 8: сверху обрезка, посередине Рейнхард, снизу ACES
  const frame = { width, height, data: new Uint8ClampedArray(width * height * 4) };
  const rows = [(x) => x, reinhard, acesApprox];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const light = (x / (width - 1)) * 8;
      frame.data.set([...toneMapPixel([light, light * 0.83, light * 0.42], 0, rows[Math.floor(y / 12)]), 255], (y * width + x) * 4);
    }
  showFrame(frame);
}
`,
  tests: `
it('Рейнхард: 1 → 0.5, 4 → 0.8, до единицы не доходит', () => {
  expect(reinhard(0)).toBe(0);
  expect(reinhard(1)).toBeCloseTo(0.5, 10);
  expect(reinhard(4)).toBeCloseTo(0.8, 10);
  expect(reinhard(1000)).toBeLessThan(1);
});
it('ACES: единица превращается примерно в 0.8', () => {
  expect(acesApprox(0)).toBe(0);
  expect(acesApprox(1)).toBeCloseTo(2.54 / 3.16, 10);
  expect(acesApprox(0.01)).toBeCloseTo(0.00377, 5);
});
it('ACES прижимает очень яркое к 1', () => {
  expect(acesApprox(100)).toBe(1);
});
it('фонарь из сцены, Рейнхард: цвет сохраняет оттенок', () => {
  expect(toneMapPixel([6, 5, 2.5], 0, reinhard)).toEqual([238, 235, 220]);
});
it('экспозиция −1 вдвое ослабляет свет до кривой', () => {
  expect(toneMapPixel([6, 5, 2.5], -1, acesApprox)).toEqual([250, 248, 237]);
  expect(toneMapPixel([0.2, 0.3, 0.5], -1, reinhard)).toEqual([85, 101, 124]);
});
it('экспозиция +1 удваивает', () => {
  expect(toneMapPixel([1, 1, 1], 1, reinhard)).toEqual([213, 213, 213]);
});
it('кривая без прижатия тоже не выходит за 0…255', () => {
  expect(toneMapPixel([2, -1, 0.5], 0, (x) => x)).toEqual([255, 0, 188]);
});
it('исходный цвет не меняется', () => {
  const color = [6, 5, 2.5];
  toneMapPixel(color, 2, reinhard);
  expect(color).toEqual([6, 5, 2.5]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две кривые', text: 'Обе берут свет одного канала и возвращают свет экрана. У Рейнхарда результат всегда меньше 1, а приближение ACES на очень ярком чуть перелетает за 1 — прижимаем.', code: `return Math.min(1, Math.max(0, y));` },
      { title: 'Экспозиция — до кривой', text: '`2 ** ev`: +1 удваивает свет, −1 делит пополам. Умножать надо свет сцены: после кривой яркое уже сжато, и множитель дал бы другое.', code: `const mapped = curve(x * 2 ** ev);` },
      { title: 'В байты', text: 'Выход кривой всё ещё **свет**, поэтому в байт он переводится через sRGB, а не умножением на 255.', code: `return Math.round(linearToSrgb(Math.min(1, Math.max(0, mapped))));` },
    ],
    mistakes: [
      '`Math.round(mapped * 255)`: забыт перевод в sRGB — картинка заметно темнее.',
      'Умножить на `2 ** ev` результат кривой: яркое снова вылезет за 1 и обрежется.',
      'Умножить на `ev` вместо `2 ** ev`: при `ev = 0` кадр станет чёрным.',
    ],
  },
  hints: ['Знаменатель ACES: `x * (2.43 * x + 0.59) + 0.14` — скобки как в формуле.', 'Внутри `toneMapPixel` три шага: умножить, пропустить через `curve`, перевести в байт.'],
});

export const presentTask = exercise({
  id: 'rs-output-pass',
  title: '🔧 Выходной проход: HDR-кадр → байты экрана',
  level: 'S',
  env: 'game',
  size: [64, 36],
  pixelated: true,
  starter: SRGB + CURVES + `
// present(hdr, options) → новый кадр { width, height, data: Uint8ClampedArray }.
//   hdr — { width, height, data: Float32Array } по 4 числа на пиксель: линейный свет r, g, b (0 и больше) и альфа 0…1.
//   options — { exposure = 0, curve = 'aces', dither = false }; curve — ключ из CURVES.
// Каналы r, g, b, по порядку:
//   1) отрицательное считать нулём;  2) умножить на 2 в степени exposure;  3) кривая CURVES[curve];
//   4) linearToSrgb → дробный байт;  5) в целое: без дизеринга — округлить;
//      с дизерингом — отбросить дробную часть от (байт + порог), порог = (BAYER[y % 4][x % 4] + 0.5) / 16.
// Альфа: ни экспозиции, ни кривой, ни sRGB, ни дизеринга — просто альфа * 255 с округлением.
// Кадр hdr не менять.
function present(hdr, options = {}) {
  const { width, height } = hdr;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < data.length; i++) data[i] = hdr.data[i] * 255;
  return { width, height, data };
}
`,
  solution: SRGB + CURVES + `
function present(hdr, options = {}) {
  const { exposure = 0, curve = 'aces', dither = false } = options;
  const { width, height } = hdr;
  const data = new Uint8ClampedArray(width * height * 4);
  const gain = 2 ** exposure;
  const tone = CURVES[curve];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      const threshold = (BAYER[y % 4][x % 4] + 0.5) / 16;
      for (let k = 0; k < 3; k++) {
        const light = Math.max(0, hdr.data[o + k]) * gain;
        const byte = linearToSrgb(tone(light));
        data[o + k] = dither ? Math.floor(byte + threshold) : Math.round(byte);
      }
      data[o + 3] = Math.round(hdr.data[o + 3] * 255);
    }
  return { width, height, data };
}
`,
  demo: SHOW + `
{
  // закат: тёмное небо и солнце в 8 раз ярче белого. Слева — обрезка без дизеринга, справа — ACES с дизерингом
  const hdr = { width, height, data: new Float32Array(width * height * 4) };
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const d = Math.hypot((x % 32) - 16, y - 20);
      const glow = 8 * Math.exp(-(d * d) / 30);
      const sky = y / height;
      hdr.data.set([0.01 + 0.25 * sky * sky + glow, 0.012 + 0.08 * sky + glow * 0.5, 0.05 + 0.05 * sky + glow * 0.15, 1], (y * width + x) * 4);
    }
  const left = present(hdr, { curve: 'clamp' });
  const right = present(hdr, { curve: 'aces', dither: true });
  for (let y = 0; y < height; y++) {
    left.data.set(right.data.subarray((y * width + 32) * 4, (y + 1) * width * 4), (y * width + 32) * 4);
    left.data.set([230, 230, 230, 255], (y * width + 32) * 4);
  }
  showFrame(left);
}
`,
  tests: `
const hdrOf = (width, height, pixel) => {
  const data = new Float32Array(width * height * 4);
  for (let i = 0; i < width * height; i++) data.set(pixel, i * 4);
  return { width, height, data };
};
const tPx = (f, x, y) => Array.from(f.data.slice((y * f.width + x) * 4, (y * f.width + x) * 4 + 4));
const light = (byte) => {
  const c = byte / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};
it('кадр того же размера в байтах', () => {
  const out = present(hdrOf(3, 2, [0.5, 0.5, 0.5, 1]), { curve: 'clamp' });
  expect(out.width).toBe(3);
  expect(out.height).toBe(2);
  expect(out.data).toBeInstanceOf(Uint8ClampedArray);
  expect(tPx(out, 2, 1)).toEqual([188, 188, 188, 255]);
});
it('без настроек — кривая ACES, экспозиция 0, дизеринга нет', () => {
  const out = present(hdrOf(4, 4, [1, 1, 1, 1]));
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) expect(tPx(out, x, y)).toEqual([232, 232, 232, 255]);
});
it('кривая выбирается по имени', () => {
  expect(tPx(present(hdrOf(1, 1, [6, 5, 2.5, 1]), { curve: 'reinhard' }), 0, 0)).toEqual([238, 235, 220, 255]);
  expect(tPx(present(hdrOf(1, 1, [6, 5, 2.5, 1]), { curve: 'clamp' }), 0, 0)).toEqual([255, 255, 255, 255]);
});
it('экспозиция в ступенях: каждая единица — вдвое, и она действует до кривой', () => {
  expect(tPx(present(hdrOf(1, 1, [1, 0.5, 2, 1]), { curve: 'clamp', exposure: -1 }), 0, 0)).toEqual([188, 137, 255, 255]);
  expect(tPx(present(hdrOf(1, 1, [0.25, 0.25, 0.25, 1]), { curve: 'clamp', exposure: 1 }), 0, 0)[0]).toBe(188);
  expect(tPx(present(hdrOf(1, 1, [6, 5, 2.5, 1]), { exposure: -1 }), 0, 0)).toEqual([250, 248, 237, 255]);
});
it('отрицательный свет — ноль', () => {
  expect(tPx(present(hdrOf(1, 1, [-3, -0.2, 0, 1]), { curve: 'reinhard' }), 0, 0)).toEqual([0, 0, 0, 255]);
});
it('альфа переводится напрямую', () => {
  const out = present(hdrOf(4, 4, [0.5, 0.5, 0.5, 0.5]), { exposure: 2, dither: true });
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) expect(tPx(out, x, y)[3]).toBe(128);
});
it('дизеринг: свет на 0.3 выше байта 20 — пять пикселей из шестнадцати получают 21', () => {
  const v = light(20.3);
  const out = present(hdrOf(4, 4, [v, v, v, 1]), { curve: 'clamp', dither: true });
  const up = [];
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 4; x++) {
      const [r, g, b] = tPx(out, x, y);
      expect([20, 21]).toContain(r);
      expect([g, b]).toEqual([r, r]);
      if (r === 21) up.push(x + ',' + y);
    }
  expect(up).toEqual(['0,1', '2,1', '1,2', '0,3', '2,3']);
});
it('узор повторяется плиткой 4 × 4', () => {
  const v = light(20.3);
  const out = present(hdrOf(9, 6, [v, v, v, 1]), { curve: 'clamp', dither: true });
  for (let y = 0; y < 6; y++)
    for (let x = 0; x < 9; x++) expect(tPx(out, x, y)[0]).toBe(tPx(out, x % 4, y % 4)[0]);
  expect(tPx(out, 4, 5)[0]).toBe(21);
});
it('без дизеринга тот же кадр ровный', () => {
  const v = light(20.3);
  const out = present(hdrOf(4, 4, [v, v, v, 1]), { curve: 'clamp' });
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) expect(tPx(out, x, y)[0]).toBe(20);
});
it('точное значение байта дизеринг не шевелит', () => {
  for (const byte of [0, 100, 255]) {
    const v = light(byte);
    const out = present(hdrOf(4, 4, [v, v, v, 1]), { curve: 'clamp', dither: true });
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) expect(tPx(out, x, y)[0]).toBe(byte);
  }
});
it('пиксели читаются со своих мест, hdr не меняется', () => {
  const hdr = { width: 2, height: 2, data: new Float32Array([1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 4, 4, 4, 0]) };
  const before = Array.from(hdr.data);
  const out = present(hdr, { curve: 'clamp', exposure: -1 });
  expect(tPx(out, 0, 0)).toEqual([188, 0, 0, 255]);
  expect(tPx(out, 1, 0)).toEqual([0, 188, 0, 255]);
  expect(tPx(out, 0, 1)).toEqual([0, 0, 188, 255]);
  expect(tPx(out, 1, 1)).toEqual([255, 255, 255, 0]);
  expect(Array.from(hdr.data)).toEqual(before);
});
`,
  walkthrough: {
    steps: [
      { title: 'Настройки со значениями по умолчанию', text: 'Разбор объекта даёт все три значения сразу. Множитель экспозиции и функцию кривой берём один раз, до цикла.', code: `const { exposure = 0, curve = 'aces', dither = false } = options;
const gain = 2 ** exposure;
const tone = CURVES[curve];` },
      { title: 'Свет → байт', text: 'Три действия подряд над одним каналом. Все кривые из `CURVES` при неотрицательном входе возвращают 0…1, поэтому отдельного прижатия после них не нужно.', code: `const light = Math.max(0, hdr.data[o + k]) * gain;
const byte = linearToSrgb(tone(light));` },
      { title: 'Порог вместо 0,5', text: 'Округление — это `floor(byte + 0.5)`. Дизеринг подставляет вместо 0,5 свой порог для каждого места плитки: дробная часть 0,3 превращается в «5 пикселей из 16 вверх».', code: `data[o + k] = dither ? Math.floor(byte + threshold) : Math.round(byte);` },
      { title: 'Альфа отдельно', text: 'Она не свет: только перевод 0…1 в 0…255.', code: `data[o + 3] = Math.round(hdr.data[o + 3] * 255);` },
    ],
    mistakes: [
      'Дизерить свет до перевода в sRGB: порог рассчитан на шаг в один **байт**, а в линейном свете это другой шаг.',
      '`BAYER[x % 4][y % 4]` вместо `[y % 4][x % 4]`: узор окажется отражён.',
      'Прогнать альфу через общий цикл по четырём каналам: полупрозрачность изменится от экспозиции.',
      'Забыть `Math.max(0, …)`: у отрицательного входа Рейнхард даёт странные значения (при −0,2 — минус 0,25, при −3 — 1,5).',
    ],
  },
  hints: ['Порог зависит только от места пикселя — посчитай его один раз на пиксель.', '`dither ? Math.floor(byte + threshold) : Math.round(byte)`.', 'Если все пиксели при дизеринге одинаковы, проверь, что порог берётся из `x` и `y`, а не из номера канала.'],
});

// ---------- Вопросы ----------

export const premultPredict = predict({
  id: 'rs-premult-predict',
  level: 'M',
  code: `// цвет храним умноженным на альфу, байтом, а потом возвращаем обратно
function roundTrip(color, alpha) {
  const stored = Math.round((color * alpha) / 255);
  return Math.round((stored * 255) / alpha);
}

console.log(roundTrip(200, 255), roundTrip(200, 10), roundTrip(200, 1));`,
  expected: ['200 204 255'],
});

export const linearQuiz = quiz({
  id: 'rs-linear-quiz',
  level: 'M',
  question: 'Картинки лежат в sRGB. Где перед вычислением байт нужно перевести в линейный свет?',
  options: [
    { text: 'Складываем вклад двух ламп в цвет пикселя', correct: true, explain: 'Складывается энергия, а она пропорциональна свету, не байту.' },
    { text: 'Строим mip-уровень цветной картинки', correct: true, explain: 'Уровень изображает то, что глаз увидел бы издалека, — смесь света.' },
    { text: 'Усредняем альфу четырёх пикселей', explain: 'Альфа — доля непрозрачности, кривой в ней нет.' },
    { text: 'Усредняем векторы из карты нормалей', explain: 'Это данные, а не цвет: в них лежат координаты вектора без кривой sRGB. Перевод их исказит.' },
  ],
});

export const orderQuiz = quiz({
  id: 'rs-output-order-quiz',
  level: 'S',
  question: 'В каком порядке идут шаги от HDR-кадра к байтам экрана?',
  options: [
    { text: 'экспозиция → тональная кривая → sRGB → дизеринг и округление', correct: true, explain: 'Экспозиция и кривая работают со светом, дизеринг — с той шкалой, которую сейчас округлим.' },
    { text: 'тональная кривая → экспозиция → sRGB → дизеринг и округление', explain: 'После кривой всё яркое уже сжато к 1: множитель вытолкнет его за предел или равномерно приглушит.' },
    { text: 'экспозиция → sRGB → тональная кривая → дизеринг и округление', explain: 'Кривые подобраны под линейный свет; на sRGB-кодах результат другой.' },
    { text: 'экспозиция → дизеринг → тональная кривая → sRGB и округление', explain: 'Кривая и sRGB растянут и сожмут добавленный порог: он перестанет равняться шагу округления.' },
  ],
});
