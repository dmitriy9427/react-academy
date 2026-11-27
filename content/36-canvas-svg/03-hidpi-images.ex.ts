import { exercise, playground, quiz } from '../../src/data/types';

// Лист кадров, который рисуется кодом: в песочнице нет картинок из сети. 8 кадров по 48 × 48, 4 в ряд.
const MAKE_SHEET = `
function makeSheet() {
  const sheet = new OffscreenCanvas(192, 96);
  const g = sheet.getContext('2d');
  for (let i = 0; i < 8; i++) {
    const cx = (i % 4) * 48 + 24;
    const cy = Math.floor(i / 4) * 48 + 24;
    const mouth = 0.08 + 0.7 * Math.abs(Math.sin((i / 8) * Math.PI)); // рот открывается и закрывается
    g.fillStyle = '#facc15';
    g.beginPath();
    g.moveTo(cx, cy);
    g.arc(cx, cy, 20, mouth, Math.PI * 2 - mouth);
    g.closePath();
    g.fill();
    g.fillStyle = '#10131a';
    g.fillRect(cx + 2, cy - 13, 5, 5); // глаз
  }
  return sheet;
}
`;

// ---------- Песочницы ----------

export const hidpiDemo = playground({
  id: 'cv-hidpi-blur',
  title: 'Маленький буфер, растянутый на большое место',
  env: 'game',
  code: `
// Слева и справа — один и тот же код рисования. Разница только в размере буфера.
// Оба занимают на «экране» 220 × 160. Пробел — выключить сглаживание при растяжении.
let smooth = true;
addEventListener('keydown', (e) => { if (e.code === 'Space') smooth = !smooth; });

function scene(g) {
  g.fillStyle = '#1e293b';
  g.fillRect(0, 0, 55, 40);
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 1;
  g.beginPath();
  g.arc(15, 20, 11, 0, Math.PI * 2);
  g.moveTo(30, 34);
  g.lineTo(52, 22);
  g.stroke();
  g.fillStyle = '#f8fafc';
  g.font = '11px sans-serif';
  g.fillText('Привет', 15, 13);
}

function make(ratio) {
  const c = new OffscreenCanvas(55 * ratio, 40 * ratio);
  const g = c.getContext('2d');
  g.setTransform(ratio, 0, 0, ratio, 0, 0); // рисуем в координатах 55 × 40
  scene(g);
  return c;
}

const low = make(1);  // буфер 55 × 40
const high = make(4); // буфер 220 × 160

function frame() {
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(low, 13, 40, 220, 160);   // растянут в 4 раза
  ctx.drawImage(high, 247, 40, 220, 160); // пиксель в пиксель
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px sans-serif';
  ctx.fillText('буфер 55 × 40, растянут ×4', 13, 28);
  ctx.fillText('буфер 220 × 160, ×1', 247, 28);
  ctx.fillText('сглаживание: ' + (smooth ? 'включено' : 'выключено') + ' (пробел)', 13, 230);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const spriteDemo = playground({
  id: 'cv-sprite-sheet',
  title: 'Девять аргументов drawImage: откуда и куда',
  env: 'game',
  code: MAKE_SHEET + `
// Сверху — весь лист кадров (увеличен), рамка показывает прямоугольник-ИСТОЧНИК.
// Снизу — прямоугольник-ПРИЁМНИК. Пробел — пауза, клавиша S — сглаживание.
const sheet = makeSheet();
let paused = false;
let smooth = true;
let time = 0;
let last = null;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') paused = !paused;
  if (e.code === 'KeyS') smooth = !smooth;
});

function frame(ms) {
  if (last !== null && !paused) time += ms - last;
  last = ms;
  const index = Math.floor(time / 120) % 8; // новый кадр каждые 120 мс
  const sx = (index % 4) * 48;
  const sy = Math.floor(index / 4) * 48;

  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = smooth;
  ctx.drawImage(sheet, 20, 20, 192, 96);             // 5 аргументов: весь лист 1:1
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2;
  ctx.strokeRect(20 + sx, 20 + sy, 48, 48);
  ctx.drawImage(sheet, sx, sy, 48, 48, 300, 40, 144, 144); // 9 аргументов: вырезка, увеличенная втрое
  ctx.strokeRect(300, 40, 144, 144);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px monospace';
  ctx.fillText('кадр ' + index, 20, 140);
  ctx.fillText('drawImage(sheet, ' + [sx, sy, 48, 48].join(', ') + ',', 20, 215);
  ctx.fillText('                 300, 40, 144, 144)', 20, 235);
  ctx.fillText('сглаживание: ' + (smooth ? 'вкл' : 'выкл') + ' (S)', 300, 205);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const stylesDemo = playground({
  id: 'cv-gradients-patterns',
  title: 'Градиенты, узор и тень',
  env: 'game',
  code: `
// Веди мышью: у радиального градиента «блик» идёт за курсором.
const tile = new OffscreenCanvas(16, 16); // плитка узора: две клетки по диагонали
const t = tile.getContext('2d');
t.fillStyle = '#334155';
t.fillRect(0, 0, 16, 16);
t.fillStyle = '#64748b';
t.fillRect(0, 0, 8, 8);
t.fillRect(8, 8, 8, 8);

function label(text, x, y) {
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px sans-serif';
  ctx.fillText(text, x, y);
}

function frame() {
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);

  // 1. Линейный: от точки (20, 0) до точки (140, 0)
  const linear = ctx.createLinearGradient(20, 0, 140, 0);
  linear.addColorStop(0, '#f43f5e');
  linear.addColorStop(0.5, '#facc15');
  linear.addColorStop(1, '#22c55e');
  ctx.fillStyle = linear;
  ctx.fillRect(20, 20, 120, 90);
  label('linear', 20, 128);

  // 2. Радиальный: два круга — маленький (блик) и большой
  const hx = Math.max(190, Math.min(270, mouse.x || 215));
  const hy = Math.max(35, Math.min(95, mouse.y || 45));
  const radial = ctx.createRadialGradient(hx, hy, 2, 230, 65, 55);
  radial.addColorStop(0, '#ffffff');
  radial.addColorStop(0.35, '#38bdf8');
  radial.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = radial;
  ctx.beginPath();
  ctx.arc(230, 65, 50, 0, Math.PI * 2);
  ctx.fill();
  label('radial', 180, 128);

  // 3. Конический: угол вокруг точки, начало — вверху
  const conic = ctx.createConicGradient(-Math.PI / 2, 390, 65);
  conic.addColorStop(0, '#a78bfa');
  conic.addColorStop(0.75, '#f97316');
  conic.addColorStop(1, '#a78bfa');
  ctx.strokeStyle = conic;
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.arc(390, 65, 40, 0, Math.PI * 2);
  ctx.stroke();
  label('conic', 340, 128);

  // 4. Узор: плитка 16 × 16 повторяется во все стороны
  ctx.fillStyle = ctx.createPattern(tile, 'repeat');
  ctx.fillRect(20, 150, 200, 80);
  label('pattern', 20, 250);

  // 5. Тень: цвет, размытие и смещение
  ctx.save();
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 6;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(280, 160, 130, 55);
  ctx.restore();
  label('shadow', 280, 250);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ---------- Квизы ----------

export const resetQuiz = quiz({
  id: 'cv-resize-reset-quiz',
  level: 'J',
  question: 'Что изменится после строки canvas.width = canvas.width? (выбери всё подходящее)',
  code: `ctx.fillStyle = 'red';
ctx.fillRect(0, 0, 10, 10);
ctx.scale(2, 2);
ctx.imageSmoothingEnabled = false;

canvas.width = canvas.width;`,
  options: [
    { text: 'Красный квадрат исчезнет', correct: true, explain: 'Любая запись в width или height очищает буфер, даже тем же числом.' },
    { text: 'Масштаб 2 пропадёт', correct: true, explain: 'Матрица возвращается к единичной.' },
    { text: 'imageSmoothingEnabled снова станет true', correct: true, explain: 'Все настройки контекста возвращаются к значениям по умолчанию.' },
    { text: 'Ничего: значение то же самое', explain: 'Браузер не сравнивает старое и новое значение — сброс происходит при самой записи.' },
  ],
});

export const sourceRectQuiz = quiz({
  id: 'cv-drawimage-args-quiz',
  level: 'J',
  question: 'Лист кадров 192 × 96, кадр 48 × 48. Что нарисует этот вызов?',
  code: `ctx.drawImage(sheet, 96, 48, 48, 48, 10, 20, 96, 96);`,
  options: [
    {
      text: 'Третий кадр второго ряда — в квадрате 96 × 96 с левым верхним углом (10, 20)',
      correct: true,
      explain: 'Первые четыре числа — источник в листе: x = 96 (два кадра пропущено), y = 48 (второй ряд). Последние четыре — куда и какого размера.',
    },
    {
      text: 'Кусок 96 × 96 из листа — в квадрате 48 × 48 в точке (96, 48)',
      explain: 'Порядок обратный: в 9-аргументной форме сначала идёт источник, потом приёмник.',
    },
    {
      text: 'Кадр с левым верхним углом (10, 20) — в точке (96, 48)',
      explain: 'Числа 10 и 20 стоят в части приёмника, это координаты на холсте.',
    },
    {
      text: 'Весь лист, растянутый до 96 × 96',
      explain: 'Весь лист — это форма с пятью аргументами: drawImage(sheet, x, y, w, h).',
    },
  ],
});

export const gradientQuiz = quiz({
  id: 'cv-gradient-coords-quiz',
  level: 'M',
  question: 'Какого цвета будет левый край прямоугольника (на холсте это x = 50)?',
  code: `const g = ctx.createLinearGradient(0, 0, 100, 0);
g.addColorStop(0, 'black');
g.addColorStop(1, 'white');
ctx.fillStyle = g;
ctx.translate(50, 0);
ctx.fillRect(0, 0, 100, 20);`,
  options: [
    {
      text: 'Чёрный: градиент переехал вместе с системой координат',
      correct: true,
      explain: 'Точки градиента читаются в системе координат, действующей в момент рисования. После переноса точка (0, 0) градиента — это x = 50 на холсте.',
    },
    {
      text: 'Серый: градиент остался привязан к холсту от 0 до 100',
      explain: 'Так было бы, если бы координаты градиента переводились в момент createLinearGradient. Они переводятся в момент fill.',
    },
    {
      text: 'Белый: перенос сдвигает градиент в обратную сторону',
      explain: 'Градиент едет туда же, куда и фигура.',
    },
    {
      text: 'Прозрачный: градиент надо создавать после translate',
      explain: 'Порядок создания не важен — важно, какая матрица действует при рисовании.',
    },
  ],
});

export const shadowQuiz = quiz({
  id: 'cv-shadow-dpr-quiz',
  level: 'M',
  question: 'Холст настроен под экран с devicePixelRatio = 2. На сколько CSS-пикселей тень отодвинута от фигуры?',
  code: `ctx.setTransform(2, 0, 0, 2, 0, 0);
ctx.shadowColor = 'black';
ctx.shadowOffsetX = 10;
ctx.fillRect(20, 20, 50, 50);`,
  options: [
    {
      text: 'На 5: смещение тени считается в пикселях буфера, матрица на него не действует',
      correct: true,
      explain: '10 пикселей буфера при dpr 2 — это 5 CSS-пикселей. Чтобы тень выглядела одинаково на всех экранах, пиши shadowOffsetX = 10 * dpr (и так же shadowBlur).',
    },
    {
      text: 'На 10: матрица масштабирует всё, включая тень',
      explain: 'Фигуру — да, тень — нет: shadowOffsetX, shadowOffsetY и shadowBlur не зависят от матрицы.',
    },
    {
      text: 'На 20',
      explain: 'Так было бы, если бы 10 умножилось на 2 и считалось в CSS-пикселях. Умножения нет вовсе.',
    },
    {
      text: 'Тени не будет без shadowBlur',
      explain: 'Достаточно непрозрачного цвета и ненулевого смещения ИЛИ размытия.',
    },
  ],
});

// ---------- Задачи ----------

export const fitCanvas = exercise({
  id: 'cv-fit-canvas',
  title: 'Размер буфера под экран',
  level: 'J',
  starter: `
// fitCanvas(cssWidth, cssHeight, dpr, maxDpr = 2) → { width, height, scaleX, scaleY }
//   cssWidth, cssHeight — размер холста на странице в CSS-пикселях (может быть дробным);
//   dpr — devicePixelRatio; больше maxDpr не берём (экономия памяти);
//   width, height — размер буфера в целых пикселях: размер · ratio, округлённый Math.round;
//   scaleX, scaleY — во сколько раз буфер больше CSS-размера по каждой оси (width / cssWidth) —
//                    эти числа пойдут в setTransform.
// Если холст скрыт (cssWidth или cssHeight не больше 0) — все четыре значения 0.
function fitCanvas(cssWidth, cssHeight, dpr, maxDpr = 2) {
  return { width: cssWidth, height: cssHeight, scaleX: 1, scaleY: 1 };
}
`,
  solution: `
function fitCanvas(cssWidth, cssHeight, dpr, maxDpr = 2) {
  if (cssWidth <= 0 || cssHeight <= 0) return { width: 0, height: 0, scaleX: 0, scaleY: 0 };
  const ratio = Math.min(dpr, maxDpr);
  const width = Math.round(cssWidth * ratio);
  const height = Math.round(cssHeight * ratio);
  return { width, height, scaleX: width / cssWidth, scaleY: height / cssHeight };
}
`,
  tests: `
it('обычный экран: буфер равен CSS-размеру', () => {
  expect(fitCanvas(300, 150, 1)).toEqual({ width: 300, height: 150, scaleX: 1, scaleY: 1 });
});
it('экран с dpr 2: буфер вдвое больше по каждой стороне', () => {
  expect(fitCanvas(300, 150, 2)).toEqual({ width: 600, height: 300, scaleX: 2, scaleY: 2 });
});
it('дробный результат округляется, а масштаб считается по настоящему буферу', () => {
  const r = fitCanvas(300.5, 100.2, 1.25);
  expect(r.width).toBe(376);  // 375.625
  expect(r.height).toBe(125); // 125.25
  expect(r.scaleX).toBeCloseTo(376 / 300.5, 10);
  expect(r.scaleY).toBeCloseTo(125 / 100.2, 10);
});
it('dpr 3 по умолчанию ограничен двойкой', () => {
  expect(fitCanvas(100, 50, 3)).toEqual({ width: 200, height: 100, scaleX: 2, scaleY: 2 });
});
it('ограничение можно поднять; меньший dpr оно не увеличивает', () => {
  expect(fitCanvas(100, 50, 3, 3).width).toBe(300);
  expect(fitCanvas(100, 50, 1.5, 3).width).toBe(150);
});
it('скрытый холст: нули, а не NaN', () => {
  const zero = { width: 0, height: 0, scaleX: 0, scaleY: 0 };
  expect(fitCanvas(0, 150, 2)).toEqual(zero);
  expect(fitCanvas(300, 0, 2)).toEqual(zero);
});
`,
  walkthrough: {
    steps: [
      { title: 'Скрытый холст', text: 'У элемента с `display: none` размеры равны нулю. Деление `0 / 0` дало бы `NaN`, и холст молча перестал бы рисовать: вызовы с `NaN` пропускаются. Отсекаем этот случай первым.', code: `if (cssWidth <= 0 || cssHeight <= 0) return { width: 0, height: 0, scaleX: 0, scaleY: 0 };` },
      { title: 'Плотность с потолком', text: 'Берём меньшее из `dpr` и `maxDpr`. При `dpr` 3 и потолке 2 пикселей в буфере в 2,25 раза меньше: `(3/2)²`.', code: `const ratio = Math.min(dpr, maxDpr);` },
      { title: 'Целый буфер', text: 'Буфер состоит из целых пикселей. Запись дробного числа в `canvas.width` отбросила бы дробную часть, поэтому округляем сами — до ближайшего.', code: `const width = Math.round(cssWidth * ratio);` },
      { title: 'Масштаб по факту', text: 'Делим получившийся буфер на CSS-размер. Тогда рисунок от 0 до `cssWidth` ровно заполнит буфер, даже после округления.', code: `return { width, height, scaleX: width / cssWidth, scaleY: height / cssHeight };` },
    ],
    mistakes: [
      'Вернуть `scaleX: ratio`: после округления буфер чуть больше или меньше, и у края остаётся полоска в долю пикселя.',
      '`Math.floor` вместо `Math.round` — буфер систематически меньше места на экране.',
      '`Math.max(dpr, maxDpr)` — потолок превращается в пол: на обычном экране рисуется вчетверо больше пикселей.',
    ],
  },
  hints: ['Сначала проверь нулевой размер.', '`ratio = Math.min(dpr, maxDpr)`, потом два `Math.round` и два деления.'],
});

export const blurryCanvasBug = exercise({
  id: 'cv-blurry-canvas',
  title: 'Мыльный график',
  level: 'M',
  env: 'game',
  kind: 'bug',
  starter: `
// setupCanvas(canvas, cssWidth, cssHeight, dpr) → ctx
// Должна настроить холст так, чтобы:
//   - на странице он занимал cssWidth × cssHeight CSS-пикселей (canvas.style.width / height — строки с 'px');
//   - буфер был в dpr раз больше (целые числа, Math.round);
//   - рисовать можно было в CSS-координатах: fillRect(0, 0, cssWidth, cssHeight) закрашивает весь холст;
//   - повторный вызов (изменился размер окна) давал тот же результат без накопления.
// Сейчас график на ретине мыльный. Найди и исправь ВСЕ ошибки.
function setupCanvas(canvas, cssWidth, cssHeight, dpr) {
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);
  canvas.width = cssWidth;
  canvas.height = cssHeight;
  return ctx;
}
`,
  solution: `
function setupCanvas(canvas, cssWidth, cssHeight, dpr) {
  canvas.style.width = cssWidth + 'px';
  canvas.style.height = cssHeight + 'px';
  canvas.width = Math.round(cssWidth * dpr);  // запись размера сбрасывает контекст…
  canvas.height = Math.round(cssHeight * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(canvas.width / cssWidth, 0, 0, canvas.height / cssHeight, 0, 0); // …поэтому матрица — после
  return ctx;
}
`,
  demo: `
{
  // «Экран» с dpr 3: график занимает 160 × 90 CSS-пикселей, то есть 480 × 270 пикселей экрана
  const chart = new OffscreenCanvas(160, 90);
  chart.style = {};
  const g = setupCanvas(chart, 160, 90, 3);
  g.fillStyle = '#10131a';
  g.fillRect(0, 0, 160, 90);
  g.strokeStyle = '#38bdf8';
  g.lineWidth = 1;
  g.beginPath();
  [70, 52, 60, 34, 44, 22, 30, 14].forEach((y, i) => g.lineTo(8 + i * 20.5, y));
  g.stroke();
  g.fillStyle = '#e2e8f0';
  g.font = '9px sans-serif';
  g.fillText('Продажи за неделю', 8, 11);
  ctx.drawImage(chart, 0, 0, 480, 270); // браузер растягивает буфер на место элемента
  ctx.fillStyle = '#facc15';
  ctx.font = '13px monospace';
  ctx.fillText('буфер ' + chart.width + ' × ' + chart.height + ' на 480 × 270 пикселей экрана', 10, 262);
}
`,
  tests: `
function tCanvas() {
  const c = new OffscreenCanvas(300, 150);
  c.style = {};
  return c;
}
const tMatrix = (g) => { const m = g.getTransform(); return [m.a, m.b, m.c, m.d, m.e, m.f]; };
const tAlpha = (g, x, y) => g.getImageData(x, y, 1, 1).data[3];

it('буфер в dpr раз больше CSS-размера', () => {
  const c = tCanvas();
  setupCanvas(c, 200, 100, 2);
  expect([c.width, c.height]).toEqual([400, 200]);
});
it('CSS-размер задан строками с px', () => {
  const c = tCanvas();
  setupCanvas(c, 200, 100, 2);
  expect(c.style.width).toBe('200px');
  expect(c.style.height).toBe('100px');
});
it('матрица действует после установки размера и вернулся тот же контекст', () => {
  const c = tCanvas();
  const g = setupCanvas(c, 200, 100, 2);
  expect(g).toBe(c.getContext('2d'));
  expect(tMatrix(g)).toEqual([2, 0, 0, 2, 0, 0]);
});
it('прямоугольник в CSS-размер закрашивает весь буфер', () => {
  const c = tCanvas();
  const g = setupCanvas(c, 200, 100, 2);
  g.fillStyle = '#ff0000';
  g.fillRect(0, 0, 200, 100);
  expect(tAlpha(g, 0, 0)).toBe(255);
  expect(tAlpha(g, 399, 199)).toBe(255);
});
it('дробный dpr: целый буфер и точное заполнение', () => {
  const c = tCanvas();
  const g = setupCanvas(c, 103, 51, 1.25);
  expect([c.width, c.height]).toEqual([129, 64]); // 128.75 и 63.75
  g.fillStyle = '#00ff00';
  g.fillRect(0, 0, 103, 51);
  expect(tAlpha(g, 128, 63)).toBe(255);
  const m = tMatrix(g);
  expect(m[0]).toBeCloseTo(129 / 103, 10);
  expect(m[3]).toBeCloseTo(64 / 51, 10);
});
it('повторные вызовы не накапливают масштаб, новый размер применяется', () => {
  const c = tCanvas();
  setupCanvas(c, 200, 100, 2);
  setupCanvas(c, 200, 100, 2);
  const g = setupCanvas(c, 120, 80, 2);
  expect([c.width, c.height]).toEqual([240, 160]);
  expect(c.style.width).toBe('120px');
  expect(tMatrix(g)).toEqual([2, 0, 0, 2, 0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему мыло', text: 'Буфер равен CSS-размеру, а на экране с `dpr` 2 это место состоит из вдвое большего числа пикселей по каждой стороне. Браузер растягивает картинку — края размываются.' },
      { title: 'Почему не помог scale', text: '`ctx.scale` вызван до записи `canvas.width`, а эта запись сбрасывает матрицу. Масштаб пропадает.' },
      { title: 'Два размера', text: 'CSS-размер говорит, сколько места занять, атрибуты — сколько пикселей нарисовать. Нужны оба: без `style` увеличенный буфер увеличит и сам элемент на странице.', code: `canvas.style.width = cssWidth + 'px';
canvas.width = Math.round(cssWidth * dpr);` },
      { title: 'Матрица — в конце', text: 'После записи размеров задаём матрицу через `setTransform`: он заменяет её целиком, поэтому накопления нет.', code: `ctx.setTransform(canvas.width / cssWidth, 0, 0, canvas.height / cssHeight, 0, 0);` },
    ],
    mistakes: [
      'Умножить буфер на `dpr`, но оставить `scale` до записи размера: рисунок занимает только левую верхнюю четверть.',
      'Не задать `canvas.style.width`: элемент без CSS-размера растянется до размера буфера, а при следующем замере вырастет ещё раз.',
      '`style.width = cssWidth` без `px`: для CSS это неверное значение, оно будет проигнорировано.',
    ],
  },
  hints: ['Проверь порядок: что происходит с матрицей при записи `canvas.width`?', 'Ошибок три: размер буфера, CSS-размер и место, где задаётся масштаб.'],
});

export const spriteFrame = exercise({
  id: 'cv-sprite-frame',
  title: 'Кадр из листа спрайтов',
  level: 'M',
  env: 'game',
  starter: `
// sheet = { image, frameWidth, frameHeight, count, margin, spacing }
//   image — картинка-лист (у неё есть width и height); кадры идут слева направо, потом следующий ряд;
//   count — сколько кадров; margin — поле от края листа до крайних кадров (нет поля — 0);
//   spacing — зазор МЕЖДУ соседними кадрами (нет зазора — 0). margin и spacing могут отсутствовать.
//
// spriteFrame(sheet, index) → { sx, sy, sw, sh } — прямоугольник кадра в листе.
//   index — любое целое: после последнего кадра идёт первый, −1 — это последний.
// drawSprite(ctx, sheet, index, x, y, options) — нарисовать кадр: левый верхний угол (x, y),
//   размер frameWidth · scale × frameHeight · scale. options = { scale = 1, flip = false }, может отсутствовать.
//   flip: true — зеркально по горизонтали, но на ТОМ ЖЕ месте. Ровно один drawImage с девятью аргументами.
//   Матрица и стек save после вызова — как до него.
function spriteFrame(sheet, index) {
  return { sx: 0, sy: 0, sw: sheet.frameWidth, sh: sheet.frameHeight };
}

function drawSprite(ctx, sheet, index, x, y, options) {
  ctx.drawImage(sheet.image, x, y);
}
`,
  solution: `
function spriteFrame(sheet, index) {
  const { image, frameWidth, frameHeight, count, margin = 0, spacing = 0 } = sheet;
  const columns = Math.floor((image.width - 2 * margin + spacing) / (frameWidth + spacing));
  const i = ((index % count) + count) % count;
  return {
    sx: margin + (i % columns) * (frameWidth + spacing),
    sy: margin + Math.floor(i / columns) * (frameHeight + spacing),
    sw: frameWidth,
    sh: frameHeight,
  };
}

function drawSprite(ctx, sheet, index, x, y, { scale = 1, flip = false } = {}) {
  const { sx, sy, sw, sh } = spriteFrame(sheet, index);
  const w = sw * scale;
  const h = sh * scale;
  ctx.save();
  if (flip) {
    ctx.translate(x + w, y); // начало — в правый верхний угол места
    ctx.scale(-1, 1);        // ось x смотрит влево
  } else {
    ctx.translate(x, y);
  }
  ctx.drawImage(sheet.image, sx, sy, sw, sh, 0, 0, w, h);
  ctx.restore();
}
`,
  demo: MAKE_SHEET + `
{
  const sheet = { image: makeSheet(), frameWidth: 48, frameHeight: 48, count: 8 };
  let x = 40;
  let dir = 1;
  function frame(ms) {
    x += 2 * dir;
    if (x > 340) dir = -1;
    if (x < 40) dir = 1;
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(sheet.image, 10, 10);
    const f = spriteFrame(sheet, Math.floor(ms / 100));
    ctx.strokeStyle = '#f43f5e';
    ctx.strokeRect(10 + f.sx, 10 + f.sy, f.sw, f.sh);
    drawSprite(ctx, sheet, Math.floor(ms / 100), x, 140, { scale: 2, flip: dir < 0 });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
`,
  tests: `
const tSheet = (over) => ({ image: { width: 192, height: 96 }, frameWidth: 48, frameHeight: 48, count: 8, ...over });
// куда на холсте попадает точка приёмника (px, py)
function tAt(call, px, py) {
  const [a, b, c, d, e, f] = call.transform;
  return [a * px + c * py + e, b * px + d * py + f];
}
// прямоугольник на холсте, занятый drawImage, и куда попал левый край кадра
function tPlace(call) {
  const [, , , , , dx, dy, dw, dh] = call.args;
  const p = tAt(call, dx, dy);
  const q = tAt(call, dx + dw, dy + dh);
  return { box: [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1])], leftEdgeX: p[0], rightEdgeX: q[0] };
}
const tNear = (got, want) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));

it('кадры первого ряда и переход на второй', () => {
  expect(spriteFrame(tSheet(), 0)).toEqual({ sx: 0, sy: 0, sw: 48, sh: 48 });
  expect(spriteFrame(tSheet(), 3)).toEqual({ sx: 144, sy: 0, sw: 48, sh: 48 });
  expect(spriteFrame(tSheet(), 4)).toEqual({ sx: 0, sy: 48, sw: 48, sh: 48 });
  expect(spriteFrame(tSheet(), 6)).toEqual({ sx: 96, sy: 48, sw: 48, sh: 48 });
});
it('номер заворачивается по кругу, в том числе отрицательный', () => {
  const s = tSheet({ count: 7 });
  expect(spriteFrame(s, 7)).toEqual(spriteFrame(s, 0));
  expect(spriteFrame(s, 16)).toEqual(spriteFrame(s, 2));
  expect(spriteFrame(s, -1)).toEqual(spriteFrame(s, 6));
  expect(spriteFrame(s, -15)).toEqual(spriteFrame(s, 6));
});
it('поле и зазор', () => {
  const s = tSheet({ image: { width: 100, height: 60 }, frameWidth: 23, frameHeight: 20, margin: 2, spacing: 1 });
  expect(spriteFrame(s, 1)).toEqual({ sx: 26, sy: 2, sw: 23, sh: 20 });
  expect(spriteFrame(s, 5)).toEqual({ sx: 26, sy: 23, sw: 23, sh: 20 });
});
it('поле отнимает место: у края не помещается лишний столбец', () => {
  const s = tSheet({ image: { width: 100, height: 60 }, frameWidth: 24, frameHeight: 20, margin: 4, count: 6 });
  expect(spriteFrame(s, 3)).toEqual({ sx: 4, sy: 24, sw: 24, sh: 20 });
});
it('в ряду без зазора после последнего кадра помещается ровно столько, сколько влезает', () => {
  const s = tSheet({ image: { width: 34, height: 40 }, frameWidth: 10, frameHeight: 10, spacing: 2, count: 6 });
  expect(spriteFrame(s, 2)).toEqual({ sx: 24, sy: 0, sw: 10, sh: 10 });
  expect(spriteFrame(s, 3)).toEqual({ sx: 0, sy: 12, sw: 10, sh: 10 });
});
it('drawSprite: девять аргументов, нужный кадр, место и размер', () => {
  const c = createRecorder(300, 200);
  const s = tSheet();
  drawSprite(c, s, 5, 30, 40);
  drawSprite(c, s, 1, 100, 10, { scale: 2 });
  const calls = c.callsOf('drawImage');
  expect(calls.length).toBe(2);
  expect(calls[0].args.length).toBe(9);
  expect(calls[0].args[0]).toBe(s.image);
  expect(calls[0].args.slice(1, 5)).toEqual([48, 48, 48, 48]);
  tNear(tPlace(calls[0]).box, [30, 40, 48, 48]);
  tNear(tPlace(calls[1]).box, [100, 10, 96, 96]);
  expect(tPlace(calls[1]).leftEdgeX).toBeLessThan(tPlace(calls[1]).rightEdgeX);
});
it('flip: то же место, но левый край кадра — справа', () => {
  const c = createRecorder(300, 200);
  drawSprite(c, tSheet(), 2, 60, 20, { scale: 2, flip: true });
  const calls = c.callsOf('drawImage');
  expect(calls.length).toBe(1);
  const place = tPlace(calls[0]);
  tNear(place.box, [60, 20, 96, 96]);
  expect(place.leftEdgeX).toBeCloseTo(156, 6);
  expect(place.rightEdgeX).toBeCloseTo(60, 6);
});
it('матрица вызывающего учитывается и не меняется', () => {
  const c = createRecorder(300, 200);
  c.translate(5, 7);
  drawSprite(c, tSheet(), 0, 10, 10, { flip: true });
  drawSprite(c, tSheet(), 0, 10, 10);
  c.callsOf('drawImage').forEach((call) => tNear(tPlace(call).box, [15, 17, 48, 48]));
  const m = c.getTransform();
  expect([m.a, m.d, m.e, m.f]).toEqual([1, 1, 5, 7]);
  expect(c.depth).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сколько кадров в ряду', text: 'Из ширины вычитаем два поля. Кадров `n`, зазоров между ними `n − 1`, поэтому добавляем один «лишний» зазор и делим на шаг (кадр плюс зазор).', code: `const columns = Math.floor((image.width - 2 * margin + spacing) / (frameWidth + spacing));` },
      { title: 'Номер по кругу', text: 'Остаток от деления в JS сохраняет знак: `-1 % 7` это `-1`. Поэтому прибавляем `count` и берём остаток ещё раз.', code: `const i = ((index % count) + count) % count;` },
      { title: 'Столбец и ряд', text: 'Столбец — остаток от деления на число столбцов, ряд — целая часть. Каждый шаг вправо или вниз — размер кадра плюс зазор, и всё сдвинуто на поле.' },
      { title: 'Зеркало', text: 'Переносим начало в **правый** верхний угол места и разворачиваем ось x. Тогда прямоугольник от 0 до `w` ложится влево от `x + w`, то есть ровно на своё место.', code: `ctx.translate(x + w, y);
ctx.scale(-1, 1);
ctx.drawImage(sheet.image, sx, sy, sw, sh, 0, 0, w, h);` },
    ],
    mistakes: [
      '`Math.floor(image.width / (frameWidth + spacing))` — при ширине без «лишнего» зазора теряется последний столбец.',
      'Отрицательная ширина `drawImage(…, -w, h)` картинку **не** отражает: браузер приводит прямоугольник к обычному виду.',
      '`scale(-1, 1)` без переноса на `x + w`: кадр рисуется левее своего места, а при `x = 0` — за краем холста.',
      'Забыть `save`/`restore` — отражается всё нарисованное после.',
    ],
  },
  hints: ['Сначала найди число столбцов, потом столбец `i % columns` и ряд `Math.floor(i / columns)`.', 'Для зеркала: `translate(x + w, y)`, `scale(-1, 1)`, рисуй в `(0, 0)`.'],
});

export const fitImage = exercise({
  id: 'cv-fit-image',
  title: 'Картинка в рамке: contain и cover',
  level: 'M',
  env: 'game',
  starter: `
// fitImage(image, box, mode) → { sx, sy, sw, sh, dx, dy, dw, dh } — восемь чисел для drawImage.
//   image = { width, height }; box = { x, y, width, height } — рамка на холсте.
//   mode 'contain': картинка целиком, пропорции сохранены, максимально крупная, по центру рамки
//                   (по одной из осей могут остаться поля).
//   mode 'cover':   рамка заполнена целиком, пропорции сохранены, лишнее у картинки обрезано
//                   поровну с двух сторон; за рамку не выходить.
function fitImage(image, box, mode) {
  return { sx: 0, sy: 0, sw: image.width, sh: image.height, dx: box.x, dy: box.y, dw: box.width, dh: box.height };
}
`,
  solution: `
function fitImage(image, box, mode) {
  const kx = box.width / image.width;
  const ky = box.height / image.height;
  if (mode === 'contain') {
    const k = Math.min(kx, ky);
    const dw = image.width * k;
    const dh = image.height * k;
    return {
      sx: 0, sy: 0, sw: image.width, sh: image.height,
      dx: box.x + (box.width - dw) / 2, dy: box.y + (box.height - dh) / 2, dw, dh,
    };
  }
  const k = Math.max(kx, ky);
  const sw = box.width / k;
  const sh = box.height / k;
  return {
    sx: (image.width - sw) / 2, sy: (image.height - sh) / 2, sw, sh,
    dx: box.x, dy: box.y, dw: box.width, dh: box.height,
  };
}
`,
  demo: `
{
  // «Фото» 160 × 90: небо, солнце, холмы — и круг, по которому видно искажения
  const photo = new OffscreenCanvas(160, 90);
  const g = photo.getContext('2d');
  g.fillStyle = '#38bdf8';
  g.fillRect(0, 0, 160, 90);
  g.fillStyle = '#facc15';
  g.beginPath();
  g.arc(80, 40, 22, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#16a34a';
  g.fillRect(0, 62, 160, 28);
  g.fillStyle = '#7c2d12';
  g.fillRect(4, 48, 18, 14);
  g.fillRect(138, 48, 18, 14);

  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  const boxes = [
    { x: 15, y: 40, width: 140, height: 180, mode: 'contain' },
    { x: 170, y: 40, width: 140, height: 180, mode: 'cover' },
    { x: 325, y: 40, width: 140, height: 50, mode: 'cover' },
  ];
  for (const box of boxes) {
    const r = fitImage(photo, box, box.mode);
    ctx.drawImage(photo, r.sx, r.sy, r.sw, r.sh, r.dx, r.dy, r.dw, r.dh);
    ctx.strokeStyle = '#f43f5e';
    ctx.strokeRect(box.x, box.y, box.width, box.height);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText(box.mode, box.x, 28);
  }
}
`,
  tests: `
const tNear = (got, want) => {
  for (const key of ['sx', 'sy', 'sw', 'sh', 'dx', 'dy', 'dw', 'dh']) expect(got[key]).toBeCloseTo(want[key], 6);
};
const tR = (sx, sy, sw, sh, dx, dy, dw, dh) => ({ sx, sy, sw, sh, dx, dy, dw, dh });

it('contain: широкая картинка в квадрате — поля сверху и снизу', () => {
  tNear(fitImage({ width: 400, height: 200 }, { x: 0, y: 0, width: 100, height: 100 }, 'contain'), tR(0, 0, 400, 200, 0, 25, 100, 50));
});
it('contain: высокая картинка в сдвинутой рамке — поля слева и справа', () => {
  tNear(fitImage({ width: 100, height: 200 }, { x: 10, y: 20, width: 300, height: 100 }, 'contain'), tR(0, 0, 100, 200, 135, 20, 50, 100));
});
it('contain увеличивает маленькую картинку', () => {
  tNear(fitImage({ width: 20, height: 10 }, { x: 0, y: 0, width: 200, height: 200 }, 'contain'), tR(0, 0, 20, 10, 0, 50, 200, 100));
});
it('cover: широкая картинка в квадрате — обрезаны бока', () => {
  tNear(fitImage({ width: 400, height: 200 }, { x: 5, y: 7, width: 100, height: 100 }, 'cover'), tR(100, 0, 200, 200, 5, 7, 100, 100));
});
it('cover: квадратная картинка в широкой рамке — обрезаны верх и низ', () => {
  tNear(fitImage({ width: 300, height: 300 }, { x: 0, y: 0, width: 150, height: 50 }, 'cover'), tR(0, 100, 300, 100, 0, 0, 150, 50));
});
it('совпадающие пропорции: оба режима рисуют всю картинку во всю рамку', () => {
  const img = { width: 160, height: 90 };
  const box = { x: 3, y: 4, width: 320, height: 180 };
  for (const mode of ['contain', 'cover']) tNear(fitImage(img, box, mode), tR(0, 0, 160, 90, 3, 4, 320, 180));
});
`,
  walkthrough: {
    steps: [
      { title: 'Два масштаба', text: 'Во сколько раз надо изменить картинку, чтобы сошлась ширина, и во сколько — чтобы высота.', code: `const kx = box.width / image.width;
const ky = box.height / image.height;` },
      { title: 'contain — меньший', text: 'Меньший масштаб гарантирует, что картинка влезет по обеим осям. Остаток рамки делим пополам — это поля.', code: `const k = Math.min(kx, ky);
const dw = image.width * k;
// dx = box.x + (box.width - dw) / 2` },
      { title: 'cover — больший, но вырезаем источник', text: 'Больший масштаб закрывает рамку, но картинка выходит за неё. Вместо этого берём из картинки только тот кусок, который после увеличения даст ровно рамку: `размер рамки / k`.', code: `const sw = box.width / k;
const sx = (image.width - sw) / 2;` },
    ],
    mistakes: [
      'Растянуть картинку до рамки по обеим осям — круг превращается в овал.',
      'В `cover` увеличить приёмник вместо вырезки источника: картинка залезает на соседей (без `clip`).',
      'Забыть прибавить `box.x` и `box.y` — всё рисуется у левого верхнего угла холста.',
    ],
  },
  hints: ['`contain` — это `Math.min(kx, ky)`, `cover` — `Math.max(kx, ky)`.', 'В `cover` приёмник равен рамке, а считать надо `sx, sy, sw, sh`.'],
});

export const nineSlice = exercise({
  id: 'cv-nine-slice',
  title: '🔧 Свой nine-slice: рамка любого размера',
  level: 'S',
  env: 'game',
  starter: `
// drawNineSlice(ctx, image, border, x, y, width, height)
// Картинка рамки режется двумя вертикальными и двумя горизонтальными линиями на расстоянии border от краёв:
//   ┌───┬────────┬───┐   4 угла  — рисуются без растяжения (border × border);
//   │ 1 │   2    │ 3 │   2, 8    — растягиваются только по ширине;
//   ├───┼────────┼───┤   4, 6    — только по высоте;
//   │ 4 │   5    │ 6 │   5       — центр, по обеим осям.
//   ├───┼────────┼───┤
//   │ 7 │   8    │ 9 │   Панель на холсте: левый верхний угол (x, y), размер width × height.
//   └───┴────────┴───┘
// Если панель уже, чем 2 · border, углы на холсте сжимаются до половины ширины (по высоте — так же);
// из картинки угол берётся целиком. Куски с нулевой шириной или высотой (в картинке или на холсте)
// не рисовать. Каждый кусок — drawImage с девятью аргументами. Матрицу не менять.
function drawNineSlice(ctx, image, border, x, y, width, height) {
  ctx.drawImage(image, x, y, width, height);
}
`,
  solution: `
function drawNineSlice(ctx, image, border, x, y, width, height) {
  // три отрезка по одной оси: [начало в картинке, длина в картинке, начало на холсте, длина на холсте]
  const split = (source, start, size) => {
    const b = Math.min(border, size / 2);
    return [
      [0, border, start, b],
      [border, source - 2 * border, start + b, size - 2 * b],
      [source - border, border, start + size - b, b],
    ];
  };
  for (const [sy, sh, dy, dh] of split(image.height, y, height)) {
    for (const [sx, sw, dx, dw] of split(image.width, x, width)) {
      if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) continue;
      ctx.drawImage(image, sx, sy, sw, sh, dx, dy, dw, dh);
    }
  }
}
`,
  demo: `
{
  // Рамка 48 × 48: скруглённые углы и кайма в 4 пикселя
  const frameImage = new OffscreenCanvas(48, 48);
  const g = frameImage.getContext('2d');
  g.fillStyle = '#38bdf8';
  g.beginPath();
  g.roundRect(0, 0, 48, 48, 16);
  g.fill();
  g.fillStyle = '#0f172a';
  g.beginPath();
  g.roundRect(4, 4, 40, 40, 12);
  g.fill();

  function frame(ms) {
    const w = 130 + 70 * Math.sin(ms / 700);
    const h = 90 + 50 * Math.cos(ms / 900);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('просто растянуть', 20, 25);
    ctx.fillText('nine-slice', 260, 25);
    ctx.drawImage(frameImage, 20, 40, w, h);
    drawNineSlice(ctx, frameImage, 16, 260, 40, w, h);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
`,
  tests: `
// все куски, нарисованные на холсте: строки «sx sy sw sh → dx dy dw dh», отсортированы (порядок не важен)
function tPieces(imageW, imageH, border, x, y, w, h) {
  const c = createRecorder(400, 300);
  const image = { width: imageW, height: imageH };
  drawNineSlice(c, image, border, x, y, w, h);
  const calls = c.callsOf('drawImage');
  calls.forEach((call) => {
    expect(call.args.length).toBe(9);
    expect(call.args[0]).toBe(image);
  });
  return calls.map((call) => call.args.slice(1).map((v) => +v.toFixed(4)).join(' ')).sort();
}
const tWant = (...rows) => rows.map((r) => r.join(' ')).sort();

it('девять кусков: углы 1:1, стороны тянутся по одной оси, центр — по обеим', () => {
  expect(tPieces(48, 48, 16, 10, 20, 200, 100)).toEqual(tWant(
    [0, 0, 16, 16, 10, 20, 16, 16], [16, 0, 16, 16, 26, 20, 168, 16], [32, 0, 16, 16, 194, 20, 16, 16],
    [0, 16, 16, 16, 10, 36, 16, 68], [16, 16, 16, 16, 26, 36, 168, 68], [32, 16, 16, 16, 194, 36, 16, 68],
    [0, 32, 16, 16, 10, 104, 16, 16], [16, 32, 16, 16, 26, 104, 168, 16], [32, 32, 16, 16, 194, 104, 16, 16],
  ));
});
it('неквадратная картинка: ширина и высота середины считаются по своим сторонам', () => {
  expect(tPieces(60, 30, 10, 0, 0, 100, 50)).toEqual(tWant(
    [0, 0, 10, 10, 0, 0, 10, 10], [10, 0, 40, 10, 10, 0, 80, 10], [50, 0, 10, 10, 90, 0, 10, 10],
    [0, 10, 10, 10, 0, 10, 10, 30], [10, 10, 40, 10, 10, 10, 80, 30], [50, 10, 10, 10, 90, 10, 10, 30],
    [0, 20, 10, 10, 0, 40, 10, 10], [10, 20, 40, 10, 10, 40, 80, 10], [50, 20, 10, 10, 90, 40, 10, 10],
  ));
});
it('узкая панель: углы сжаты по ширине, средний столбец пропущен', () => {
  expect(tPieces(48, 48, 16, 0, 0, 20, 100)).toEqual(tWant(
    [0, 0, 16, 16, 0, 0, 10, 16], [32, 0, 16, 16, 10, 0, 10, 16],
    [0, 16, 16, 16, 0, 16, 10, 68], [32, 16, 16, 16, 10, 16, 10, 68],
    [0, 32, 16, 16, 0, 84, 10, 16], [32, 32, 16, 16, 10, 84, 10, 16],
  ));
});
it('низкая панель: сжаты по высоте', () => {
  expect(tPieces(48, 48, 16, 0, 0, 100, 24)).toEqual(tWant(
    [0, 0, 16, 16, 0, 0, 16, 12], [16, 0, 16, 16, 16, 0, 68, 12], [32, 0, 16, 16, 84, 0, 16, 12],
    [0, 32, 16, 16, 0, 12, 16, 12], [16, 32, 16, 16, 16, 12, 68, 12], [32, 32, 16, 16, 84, 12, 16, 12],
  ));
});
it('картинка из одних углов: рисуются только четыре', () => {
  expect(tPieces(32, 32, 16, 0, 0, 100, 80)).toEqual(tWant(
    [0, 0, 16, 16, 0, 0, 16, 16], [16, 0, 16, 16, 84, 0, 16, 16],
    [0, 16, 16, 16, 0, 64, 16, 16], [16, 16, 16, 16, 84, 64, 16, 16],
  ));
});
it('матрица и стек не тронуты', () => {
  const c = createRecorder(400, 300);
  c.translate(3, 4);
  drawNineSlice(c, { width: 48, height: 48 }, 16, 0, 0, 100, 80);
  expect(c.callsOf('drawImage').length).toBe(9);
  c.callsOf('drawImage').forEach((call) => expect(call.transform).toEqual([1, 0, 0, 1, 3, 4]));
  expect(c.depth).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Разложи по осям', text: 'Девять кусков — это три столбца × три ряда. Столбцы и ряды считаются одинаково, поэтому нужна одна функция, делящая отрезок на три части.' },
      { title: 'Три отрезка', text: 'Для каждой части — пара «откуда в картинке» и «куда на холсте». Крайние: в картинке длиной `border`, на холсте `b`. Средний: всё, что осталось.', code: `const b = Math.min(border, size / 2);
return [
  [0, border, start, b],
  [border, source - 2 * border, start + b, size - 2 * b],
  [source - border, border, start + size - b, b],
];` },
      { title: 'Два цикла', text: 'Вложенные циклы по рядам и столбцам дают все девять сочетаний. Никакого перечисления вручную.' },
      { title: 'Пустые куски', text: 'Если середина картинки или панели нулевая, этот кусок пропускаем.', code: `if (sw <= 0 || sh <= 0 || dw <= 0 || dh <= 0) continue;` },
    ],
    mistakes: [
      'Растянуть углы вместе со всем — тогда nine-slice ничем не отличается от обычного `drawImage`.',
      'Взять `image.width` для рядов вместо `image.height` — ошибка видна только на неквадратной картинке.',
      'Уменьшить `border` и в источнике: в узкой панели от угла останется только его часть.',
    ],
  },
  hints: ['Функция `split(source, start, size)` возвращает три четвёрки; вызови её дважды.', 'На холсте угол — `Math.min(border, size / 2)`, в картинке — всегда `border`.'],
});
