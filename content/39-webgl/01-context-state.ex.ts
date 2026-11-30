import { exercise, playground, quiz } from '../../src/data/types';

// ───────────────────────── песочницы ─────────────────────────


// ───────────────────────── демо для превью задач-функций ─────────────────────────

/** Демо превью: зелёная заливка — работает как надо, красная — нет; подробности — в консоли. */
const SIGNAL = `
  function showResult(ok, text) {
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(ok ? 0.2 : 0.85, ok ? 0.7 : 0.25, ok ? 0.35 : 0.2, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    console.log((ok ? '✓ ' : '✗ ') + text);
  }`;

const DEMO_GL_CHECK = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  gl.enable(0x1234);                       // нарочно: такой возможности нет → INVALID_ENUM
  let message = 'исключения нет';
  try { glCheck(gl, 'enable'); } catch (e) { message = e.message; }
  console.log('glCheck после gl.enable(0x1234) →', message);
  showResult(message === 'enable: INVALID_ENUM', 'ожидалось исключение «enable: INVALID_ENUM»');
}`;

const DEMO_READ_PIXEL = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  try {
    const bottom = readPixel(gl, 3, 0), top = readPixel(gl, 3, 7), fromTop = readPixelTop(gl, 3, 0);
    console.log('readPixel(gl, 3, 0) →', JSON.stringify(bottom), '(нижняя строка: ждём зелёный [0,255,0,255])');
    console.log('readPixel(gl, 3, 7) →', JSON.stringify(top), '(верхняя: ждём синий [0,0,255,255])');
    console.log('readPixelTop(gl, 3, 0) →', JSON.stringify(fromTop), '(y сверху, строка 0 — верхняя: синий)');
    showResult(same(bottom, [0, 255, 0, 255]) && same(top, [0, 0, 255, 255]) && same(fromTop, [0, 0, 255, 255]),
      'readPixel и readPixelTop прочитали правильные цвета');
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`;

const DEMO_RESIZE = `
{ // ── демо для превью (тесты его не видят) ──${SIGNAL}
  try {
    const a = resizeToDisplay(gl, 32, 32, 2);
    console.log('CSS 32×32, dpr 2 →', a, '· холст', gl.canvas.width + '×' + gl.canvas.height, '(уже совпадал — false)');
    const b = resizeToDisplay(gl, 40, 20, 1.5);
    const viewport = Array.from(gl.getParameter(gl.VIEWPORT)).join(', ');
    console.log('CSS 40×20, dpr 1.5 →', b, '· холст', gl.canvas.width + '×' + gl.canvas.height,
      '· VIEWPORT', viewport, '(ждём true, 60×30, viewport 0, 0, 60, 30)');
    showResult(a === false && b === true && gl.canvas.width === 60 && gl.canvas.height === 30 && viewport === '0, 0, 60, 30',
      'размер буфера и viewport подогнаны под CSS × dpr');
  } catch (e) { showResult(false, 'ошибка: ' + e.message); }
}`;

const DEMO_WITH_SCISSOR = `
{ // ── демо для превью (тесты его не видят) ──
  gl.clearColor(0.08, 0.1, 0.16, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  // «Чужое» состояние до вызовов: ножницы включены на нижнюю полосу. withScissor обязан его вернуть.
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(0, 0, 32, 4);
  try {
    withScissor(gl, [4, 8, 10, 10], () => { gl.clearColor(1, 0.4, 0.3, 1); gl.clear(gl.COLOR_BUFFER_BIT); });
    withScissor(gl, [18, 18, 10, 10], () => { gl.clearColor(0.3, 0.8, 0.4, 1); gl.clear(gl.COLOR_BUFFER_BIT); });
  } catch (e) {
    console.log('ошибка:', e.message);
  }
  console.log('после withScissor: SCISSOR_BOX =', Array.from(gl.getParameter(gl.SCISSOR_BOX)).join(', '), '(ждём 0, 0, 32, 4)');
  // Синяя очистка «в старые ножницы»: должна лечь полосой внизу. Если ножницы не вернули — закрасит зелёный квадрат.
  gl.clearColor(0.25, 0.5, 1, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  gl.disable(gl.SCISSOR_TEST);
}`;

export const firstContext = playground({
  id: 'webgl-first-context',
  title: 'Первый контекст: что за WebGL нам достался',
  env: 'webgl',
  size: [320, 160],
  code: `
// canvas — холст песочницы. Просим у него контекст WebGL2.
const gl = canvas.getContext('webgl2');

if (!gl) {
  console.log('WebGL2 недоступен');
} else {
  // Что реально выдал браузер (атрибуты — см. таблицу в уроке)
  console.log('атрибуты:', gl.getContextAttributes());
  console.log('версия:', gl.getParameter(gl.VERSION));
  console.log('GLSL:', gl.getParameter(gl.SHADING_LANGUAGE_VERSION));
  console.log('буфер кадра:', gl.drawingBufferWidth, '×', gl.drawingBufferHeight);
  console.log('макс. размер текстуры:', gl.getParameter(gl.MAX_TEXTURE_SIZE));

  // Первая картинка: залить весь буфер кадра одним цветом
  gl.clearColor(0.1, 0.2, 0.4, 1); // установщик: записать цвет очистки в состояние
  gl.clear(gl.COLOR_BUFFER_BIT);    // действие: залить буфер цвета текущим цветом очистки
}
`,
});

export const scissorPlay = playground({
  id: 'webgl-scissor-play',
  title: 'Ножницы: рисуем прямоугольники одним clear',
  env: 'webgl',
  size: [160, 100],
  pixelated: true,
  code: `
const gl = canvas.getContext('webgl2');

// фон — весь буфер
gl.clearColor(0.1, 0.12, 0.18, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

// дальше clear красит только внутри прямоугольника ножниц
gl.enable(gl.SCISSOR_TEST);

gl.scissor(20, 20, 60, 40);   // x, y ЛЕВОГО НИЖНЕГО угла, ширина, высота
gl.clearColor(0.95, 0.55, 0.15, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

gl.scissor(90, 50, 50, 30);
gl.clearColor(0.3, 0.75, 0.4, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

// Попробуй: закомментируй строку ниже и добавь в конец ещё один clear синим — что будет?
gl.disable(gl.SCISSOR_TEST);
`,
});

export const bouncePlay = playground({
  id: 'webgl-bounce-play',
  title: 'Анимация без единого треугольника: квадрат из ножниц летает по экрану',
  env: 'webgl',
  size: [240, 140],
  pixelated: true,
  code: `
const gl = canvas.getContext('webgl2');
const W = gl.drawingBufferWidth;
const H = gl.drawingBufferHeight;
const SIZE = 24;

let x = 10, y = 30;      // левый нижний угол квадрата, в пикселях
let vx = 90, vy = 60;    // скорость, пикселей в секунду
let last = null;

function frame(t) {      // t — время кадра в мс (от среды)
  const dt = last === null ? 0 : (t - last) / 1000;
  last = t;

  x += vx * dt;
  y += vy * dt;
  if (x < 0 || x > W - SIZE) { vx = -vx; x = Math.min(Math.max(x, 0), W - SIZE); }
  if (y < 0 || y > H - SIZE) { vy = -vy; y = Math.min(Math.max(y, 0), H - SIZE); }

  // 1) фон: ножницы выключены — clear заливает всё
  gl.disable(gl.SCISSOR_TEST);
  gl.clearColor(0.08, 0.1, 0.16, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);

  // 2) квадрат: ножницы включены — clear заливает только его
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(Math.round(x), Math.round(y), SIZE, SIZE);
  gl.clearColor(x / W, 0.6, 1 - y / H, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// Эксперимент: удали шаг 1 (фон) — квадрат начнёт оставлять след? Сравни с preserveDrawingBuffer: true в getContext.
`,
});

export const errorsPlay = playground({
  id: 'webgl-errors-play',
  title: 'Ошибки WebGL: исключений нет, есть журнал',
  env: 'webgl',
  size: [160, 80],
  errors: true,
  code: `
const gl = canvas.getContext('webgl2');
gl.clearColor(0.2, 0.2, 0.25, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

// 1) опечатка: gl.SCISOR_TEST — undefined, а undefined превращается в 0
gl.enable(gl.SCISOR_TEST);

// 2) отрицательный размер
gl.viewport(0, 0, -10, 10);

// 3) рисуем, ничего не подготовив: нет шейдерной программы
gl.drawArrays(gl.TRIANGLES, 0, 3);

// Код дошёл до конца — исключений не было! Ошибку надо спрашивать самому:
let e;
while ((e = gl.getError()) !== gl.NO_ERROR) console.log('getError →', e);

console.log('а это всё равно выполнилось');
`,
});

// ───────────────────────── задачи ─────────────────────────

export const clearScreen = exercise({
  id: 'webgl-clear-screen',
  title: 'Залить холст цветом',
  level: 'J',
  env: 'webgl',
  size: [32, 32],
  starter: `
const gl = canvas.getContext('webgl2');

// Залей весь холст цветом (0.2, 0.4, 0.8), непрозрачным.
`,
  solution: `
const gl = canvas.getContext('webgl2');

gl.clearColor(0.2, 0.4, 0.8, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
`,
  tests: `
it('весь холст — (0.2, 0.4, 0.8, 1), в байтах 51, 102, 204, 255', () => {
  expect(pixel(0, 0)).toEqual([51, 102, 204, 255]);
  expect(pixel(16, 16)).toEqual([51, 102, 204, 255]);
  expect(pixel(31, 31)).toEqual([51, 102, 204, 255]);
});
it('clearColor вызван раньше clear', () => {
  const calls = glCalls().map((c) => c.name);
  expect(calls.indexOf('clearColor')).toBeGreaterThanOrEqual(0);
  expect(calls.indexOf('clearColor')).toBeLessThan(calls.lastIndexOf('clear'));
});
it('без ошибок WebGL', () => {
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Установщик: запомнить цвет',
        text: '`clearColor(r, g, b, a)` ничего не рисует — он записывает четыре числа в состояние контекста (параметр `COLOR_CLEAR_VALUE`). Каналы — от 0 до 1, как в шейдерах: в байтах это `0.2 · 255 = 51`, `0.4 · 255 = 102`, `0.8 · 255 = 204`. Альфа 1 — непрозрачный.',
        code: `gl.clearColor(0.2, 0.4, 0.8, 1);`,
      },
      {
        title: 'Действие: залить буфер',
        text: '`clear(маска)` заливает выбранные буферы. `COLOR_BUFFER_BIT` — буфер цвета (сама картинка); есть ещё `DEPTH_BUFFER_BIT` и `STENCIL_BUFFER_BIT`, их объединяют через `|`. Цвет clear берёт из состояния — тот, что записан к моменту вызова.',
        code: `gl.clear(gl.COLOR_BUFFER_BIT);`,
      },
    ],
    mistakes: [
      '`gl.clear()` без маски: маска 0 — ничего не очищается, и ошибки тоже нет.',
      'Цвет в байтах: `gl.clearColor(51, 102, 204, 255)` — числа больше 1 обрезаются до 1, получится белый.',
      'Порядок: `clear`, потом `clearColor` — экран останется прозрачно-чёрным, новый цвет сработает только на следующем `clear`.',
    ],
  },
  hints: ['Сначала установить цвет очистки, потом очистить буфер цвета.', '`gl.clear` принимает маску: `gl.COLOR_BUFFER_BIT`.'],
});

export const flagStripes = exercise({
  id: 'webgl-flag-stripes',
  title: 'Флаг из трёх полос ножницами',
  level: 'J',
  env: 'webgl',
  size: [30, 20],
  starter: `
const gl = canvas.getContext('webgl2');

// Холст 30×20. Нарисуй три вертикальные полосы по 10 пикселей:
// слева красная (1, 0, 0), посередине белая (1, 1, 1), справа синяя (0, 0, 1) — все непрозрачные.
// Только clearColor, clear, enable/disable и scissor. В конце верни тест ножниц в исходное состояние (выключен).
`,
  solution: `
const gl = canvas.getContext('webgl2');

const stripes = [
  [0, [1, 0, 0]],
  [10, [1, 1, 1]],
  [20, [0, 0, 1]],
];

gl.enable(gl.SCISSOR_TEST);
for (const [x, [r, g, b]] of stripes) {
  gl.scissor(x, 0, 10, 20);
  gl.clearColor(r, g, b, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
}
gl.disable(gl.SCISSOR_TEST);
`,
  tests: `
it('левая полоса красная', () => {
  expect(pixel(0, 0)).toEqual([255, 0, 0, 255]);
  expect(pixel(9, 19)).toEqual([255, 0, 0, 255]);
});
it('средняя белая', () => {
  expect(pixel(10, 5)).toEqual([255, 255, 255, 255]);
  expect(pixel(19, 15)).toEqual([255, 255, 255, 255]);
});
it('правая синяя', () => {
  expect(pixel(20, 0)).toEqual([0, 0, 255, 255]);
  expect(pixel(29, 19)).toEqual([0, 0, 255, 255]);
});
it('в конце тест ножниц выключен', () => {
  expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(false);
});
it('ни одного draw call и без ошибок', () => {
  expect(drawCalls()).toBe(0);
  expect(glErrors()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Ножницы ограничивают clear',
        text: 'Пока `SCISSOR_TEST` выключен, `clear` заливает весь буфер. Включаем тест — и `clear` (как и рисование) меняет только пиксели внутри прямоугольника `scissor(x, y, w, h)`.',
        code: `gl.enable(gl.SCISSOR_TEST);`,
      },
      {
        title: 'Три прямоугольника',
        text: 'Полосы по 10 пикселей на всю высоту: `x` = 0, 10, 20, `y` = 0, ширина 10, высота 20. Для каждой — свой цвет очистки и `clear`. Порядок внутри: сначала оба установщика (`scissor`, `clearColor`), потом действие.',
        code: `gl.scissor(x, 0, 10, 20);
gl.clearColor(r, g, b, 1);
gl.clear(gl.COLOR_BUFFER_BIT);`,
      },
      {
        title: 'Убрать за собой',
        text: 'Состояние контекста общее для всего кода, который рисует на этом холсте. Оставишь ножницы включёнными — следующий `clear` (твой в следующем кадре или чужой из библиотеки) зальёт только последнюю полосу.',
        code: `gl.disable(gl.SCISSOR_TEST);`,
      },
    ],
    mistakes: [
      'Перепутать ось y: в `scissor` y — от НИЖНЕГО края. Для вертикальных полос это не важно, для горизонтальных — важно.',
      'Пытаться ограничить `clear` через `gl.viewport` — viewport на очистку не влияет.',
    ],
  },
  hints: ['`gl.enable(gl.SCISSOR_TEST)` — и `clear` красит только внутри `gl.scissor(x, y, w, h)`.', 'Три раза: scissor → clearColor → clear.'],
});

export const orderBug = exercise({
  id: 'webgl-order-bug',
  title: '🐞 Квадрат пропал',
  level: 'J',
  kind: 'bug',
  env: 'webgl',
  size: [64, 64],
  starter: `
const gl = canvas.getContext('webgl2');

// Тёмный фон и оранжевый квадрат 16×16 в центре. Квадрата не видно — почему?
gl.clearColor(0.1, 0.1, 0.1, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

gl.enable(gl.SCISSOR_TEST);
gl.scissor(24, 24, 16, 16);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.clearColor(1, 0.5, 0, 1);
gl.disable(gl.SCISSOR_TEST);
`,
  solution: `
const gl = canvas.getContext('webgl2');

gl.clearColor(0.1, 0.1, 0.1, 1);
gl.clear(gl.COLOR_BUFFER_BIT);

gl.enable(gl.SCISSOR_TEST);
gl.scissor(24, 24, 16, 16);
gl.clearColor(1, 0.5, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.disable(gl.SCISSOR_TEST);
`,
  tests: `
it('в центре оранжевый квадрат', () => {
  expect(pixel(32, 32)).toEqual([255, 128, 0, 255]);
  expect(pixel(24, 24)).toEqual([255, 128, 0, 255]);
  expect(pixel(39, 39)).toEqual([255, 128, 0, 255]);
});
it('вокруг тёмный фон', () => {
  expect(pixel(23, 32)).toEqual([26, 26, 26, 255]);
  expect(pixel(40, 40)).toEqual([26, 26, 26, 255]);
  expect(pixel(0, 0)).toEqual([26, 26, 26, 255]);
});
it('ножницы выключены в конце', () => {
  expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что видит clear',
        text: 'Второй `clear` выполняется, когда цвет очистки ещё тёмный: он честно заливает квадрат тем же `(0.1, 0.1, 0.1)`, что и фон. Квадрат на месте, просто того же цвета. Оранжевый записан в состояние уже после — и никем не использован.',
      },
      {
        title: 'Исправление — поменять две строки местами',
        text: 'Установщик должен стоять до действия, которое его использует. Удобно читать код блоками: «настроить всё для этого clear» → «clear».',
        code: `gl.clearColor(1, 0.5, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);`,
      },
    ],
    mistakes: ['Добавить ещё один `clear` в конце, не выключая ножницы раньше, — сработает, но лишний вызов маскирует непонимание порядка.'],
  },
  hints: ['Каким был clearColor в момент второго `clear`?'],
});

export const resizeToDisplay = exercise({
  id: 'webgl-resize-to-display',
  title: 'Размер буфера кадра под экран (devicePixelRatio)',
  level: 'M',
  env: 'webgl',
  size: [64, 64],
  demo: DEMO_RESIZE,
  starter: `
const gl = canvas.getContext('webgl2');

// cssWidth × cssHeight — размер холста на странице в CSS-пикселях, dpr — window.devicePixelRatio.
// Сделай буфер кадра размером cssWidth·dpr × cssHeight·dpr (округлить Math.round),
// поправь viewport под новый размер и верни true. Если размер уже такой — ничего не трогай и верни false.
function resizeToDisplay(gl, cssWidth, cssHeight, dpr) {
  return false;
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

function resizeToDisplay(gl, cssWidth, cssHeight, dpr) {
  const width = Math.round(cssWidth * dpr);
  const height = Math.round(cssHeight * dpr);
  const c = gl.canvas;
  if (c.width === width && c.height === height) return false;
  c.width = width;
  c.height = height;
  gl.viewport(0, 0, width, height);
  return true;
}
`,
  tests: `
it('меняет размер буфера кадра: 100×50 CSS при dpr 2 → 200×100', () => {
  expect(resizeToDisplay(gl, 100, 50, 2)).toBe(true);
  expect(gl.canvas.width).toBe(200);
  expect(gl.canvas.height).toBe(100);
  expect(gl.drawingBufferWidth).toBe(200);
  expect(gl.drawingBufferHeight).toBe(100);
});
it('viewport — на весь новый буфер', () => {
  resizeToDisplay(gl, 100, 50, 2);
  expect(Array.from(gl.getParameter(gl.VIEWPORT))).toEqual([0, 0, 200, 100]);
});
it('тот же размер — false и ни одного лишнего вызова', () => {
  resizeToDisplay(gl, 100, 50, 2);
  const before = glCalls().length;
  expect(resizeToDisplay(gl, 100, 50, 2)).toBe(false);
  expect(glCalls().length).toBe(before);
});
it('дробный dpr округляется: 100.5×50 при 1.5 → 151×75', () => {
  expect(resizeToDisplay(gl, 100.5, 50, 1.5)).toBe(true);
  expect([gl.canvas.width, gl.canvas.height]).toEqual([151, 75]);
});
it('после ресайза clear заливает новый буфер целиком', () => {
  resizeToDisplay(gl, 80, 40, 2);
  gl.clearColor(0, 1, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  expect(pixel(159, 79)).toEqual([0, 255, 0, 255]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два размера холста',
        text: '`canvas.width`/`height` — размер **буфера кадра** в настоящих пикселях: столько пикселей GPU посчитает. CSS-размер — сколько места холст занимает на странице. На экране с `devicePixelRatio = 2` холст 100×50 CSS занимает 200×100 физических пикселей; буфер 100×50 браузер растянет вдвое — картинка мыльная.',
        code: `const width = Math.round(cssWidth * dpr);
const height = Math.round(cssHeight * dpr);`,
      },
      {
        title: 'Не трогать, если не изменилось',
        text: 'Присваивание `canvas.width` **очищает буфер и пересоздаёт его**, даже если число то же. Функцию зовут каждый кадр, поэтому сначала сравнение — и ранний выход.',
        code: `if (c.width === width && c.height === height) return false;`,
      },
      {
        title: 'viewport сам не обновится',
        text: 'При создании контекста viewport равен размеру холста, но после смены `canvas.width` он **остаётся старым**: WebGL не знает, что ты хотела рисовать на весь холст. Без `gl.viewport` картинка займёт только старый угол буфера.',
        code: `gl.viewport(0, 0, width, height);`,
      },
    ],
    mistakes: [
      'Менять размер без сравнения каждый кадр — буфер пересоздаётся 60 раз в секунду.',
      'Забыть `viewport` — треугольники рисуются в левом нижнем углу, а `clear` (на него viewport не влияет) заливает всё, и ошибка выглядит загадочно.',
      'Не округлить: `canvas.width = 150.75` превратится в 150 (отбрасывание), а не в 151.',
    ],
  },
  hints: ['`gl.canvas` — тот же холст, у него можно менять `width` и `height`.', 'После смены размера — `gl.viewport(0, 0, w, h)`.'],
});

export const pulseLoop = exercise({
  id: 'webgl-pulse-loop',
  title: 'Цикл кадров: фон «пилой» раз в секунду',
  level: 'M',
  env: 'webgl',
  size: [16, 16],
  starter: `
const gl = canvas.getContext('webgl2');

// Каждый кадр заливай холст цветом (r, 0.2, 0.3, 1), где r — дробная часть времени в секундах:
// t = 250 мс → r = 0.25, t = 750 мс → 0.75, t = 1250 мс → снова 0.25.
// Время бери из аргумента колбэка requestAnimationFrame (миллисекунды).
gl.clearColor(0, 0.2, 0.3, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
`,
  solution: `
const gl = canvas.getContext('webgl2');

function frame(t) {
  const r = (t / 1000) % 1;
  gl.clearColor(r, 0.2, 0.3, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
  tests: `
// Время кадров накапливается от теста к тесту: 250 → 750 → 1250 мс
it('t = 250 мс → красный 0.25 (64 в байтах)', async () => {
  expect(await frames(1, 250)).toBe(250);
  expect(pixel(8, 8)).toEqual([64, 51, 77, 255]);
});
it('t = 750 мс → 0.75 (191)', async () => {
  expect(await frames(2, 250)).toBe(750);
  expect(pixel(8, 8)[0]).toBe(191);
});
it('t = 1250 мс → снова 0.25: цикл продолжается', async () => {
  expect(await frames(2, 250)).toBe(1250);
  expect(pixel(8, 8)[0]).toBe(64);
});
it('каждый кадр — свой clear', () => {
  expect(glCalls('clear').filter((c) => c.frame > 0).map((c) => c.frame)).toEqual([1, 2, 3, 4, 5]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Колбэк кадра',
        text: '`requestAnimationFrame(cb)` просит вызвать `cb` перед следующим кадром браузера и передаёт в него время кадра в миллисекундах. Один вызов — один кадр: чтобы анимация шла дальше, колбэк просит следующий кадр сам.',
        code: `function frame(t) {
  // …рисуем
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);`,
      },
      {
        title: 'Пила',
        text: '`t / 1000` — секунды, `% 1` — дробная часть: 0.25, 0.5, 0.75, 0, 0.25… Цвет — функция от времени, а не «прибавь к прошлому»: так анимация не зависит от частоты кадров.',
        code: `const r = (t / 1000) % 1;`,
      },
      {
        title: 'Почему в байтах 64 и 191',
        text: '`0.25 · 255 = 63.75` → 64, `0.75 · 255 = 191.25` → 191: GPU округляет к ближайшему. Зелёный `0.2 · 255 = 51`, синий `0.3 · 255 = 76.5` → 77.',
      },
    ],
    mistakes: [
      'Брать время из `Date.now()` или `performance.now()` — работает, но кадры одного «тика» получат разное время; время из колбэка одно на кадр (и в тестах оно виртуальное).',
      'Забыть `requestAnimationFrame(frame)` внутри — будет ровно один кадр.',
    ],
  },
  hints: ['Обернуть clear в функцию `frame(t)` и вызвать её через `requestAnimationFrame`.', '`(t / 1000) % 1` — дробная часть секунд.'],
});

export const readPixelEx = exercise({
  id: 'webgl-read-pixel',
  title: 'Прочитать пиксель: readPixels и перевёрнутая ось y',
  level: 'M',
  env: 'webgl',
  size: [8, 8],
  demo: DEMO_READ_PIXEL,
  starter: `
const gl = canvas.getContext('webgl2');

// Сцена: нижняя половина зелёная, верхняя синяя.
gl.enable(gl.SCISSOR_TEST);
gl.scissor(0, 0, 8, 4);
gl.clearColor(0, 1, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.scissor(0, 4, 8, 4);
gl.clearColor(0, 0, 1, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.disable(gl.SCISSOR_TEST);

// Верни цвет пикселя [r, g, b, a] (байты 0–255, обычный массив). y — от НИЖНЕГО края, как в WebGL.
function readPixel(gl, x, y) {
  return [0, 0, 0, 0];
}

// То же, но y — от ВЕРХНЕГО края, как у мыши и в canvas 2D.
function readPixelTop(gl, x, yTop) {
  return [0, 0, 0, 0];
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

gl.enable(gl.SCISSOR_TEST);
gl.scissor(0, 0, 8, 4);
gl.clearColor(0, 1, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.scissor(0, 4, 8, 4);
gl.clearColor(0, 0, 1, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.disable(gl.SCISSOR_TEST);

function readPixel(gl, x, y) {
  const out = new Uint8Array(4);
  gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
  return Array.from(out);
}

function readPixelTop(gl, x, yTop) {
  return readPixel(gl, x, gl.drawingBufferHeight - 1 - yTop);
}
`,
  tests: `
it('readPixel: y снизу — внизу зелёный, вверху синий', () => {
  expect(readPixel(gl, 3, 0)).toEqual([0, 255, 0, 255]);
  expect(readPixel(gl, 3, 3)).toEqual([0, 255, 0, 255]);
  expect(readPixel(gl, 3, 4)).toEqual([0, 0, 255, 255]);
  expect(readPixel(gl, 3, 7)).toEqual([0, 0, 255, 255]);
});
it('readPixel возвращает обычный массив', () => {
  expect(Array.isArray(readPixel(gl, 0, 0))).toBe(true);
});
it('readPixelTop: y сверху — строка 0 верхняя (синяя), строка 7 нижняя (зелёная)', () => {
  expect(readPixelTop(gl, 3, 0)).toEqual([0, 0, 255, 255]);
  expect(readPixelTop(gl, 3, 3)).toEqual([0, 0, 255, 255]);
  expect(readPixelTop(gl, 3, 4)).toEqual([0, 255, 0, 255]);
  expect(readPixelTop(gl, 3, 7)).toEqual([0, 255, 0, 255]);
});
it('readPixels вызывается с RGBA и UNSIGNED_BYTE', () => {
  readPixel(gl, 1, 1);
  const call = glCalls('readPixels').at(-1);
  expect(call.args).toMatch(/1, 1, 1, 1, RGBA, UNSIGNED_BYTE/);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'readPixels пишет в готовый массив',
        text: '`gl.readPixels(x, y, w, h, format, type, out)` копирует прямоугольник буфера кадра в типизированный массив. Для одного пикселя RGBA в байтах нужен `Uint8Array(4)`. Сочетание `RGBA` + `UNSIGNED_BYTE` поддерживается всегда.',
        code: `const out = new Uint8Array(4);
gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out);
return Array.from(out);`,
      },
      {
        title: 'Ось y снизу',
        text: 'В WebGL строка 0 — нижняя (так в OpenGL с 1990-х: математическая ось y вверх). У мыши, DOM и canvas 2D строка 0 — верхняя. Перевод: `y = высота − 1 − yTop`. При высоте 8 верхняя строка `yTop = 0` — это `y = 7`.',
        code: `return readPixel(gl, x, gl.drawingBufferHeight - 1 - yTop);`,
      },
    ],
    mistakes: [
      '`height - yTop` без `− 1` — промах на одну строку (и за пределы буфера для `yTop = 0`: readPixels вернёт нули).',
      'Брать высоту из CSS (`clientHeight`) вместо `drawingBufferHeight` — при dpr ≠ 1 они разные.',
      'Вызывать readPixels в каждом кадре: это синхронная точка — CPU ждёт, пока GPU дорисует всё, что ему поручили.',
    ],
  },
  hints: ['`new Uint8Array(4)` и `gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, out)`.', 'Строка сверху `yTop` — это строка снизу `drawingBufferHeight − 1 − yTop`.'],
});

export const glCheck = exercise({
  id: 'webgl-gl-check',
  title: 'glCheck: превратить флаги ошибок в исключение',
  level: 'M',
  env: 'webgl',
  size: [8, 8],
  demo: DEMO_GL_CHECK,
  starter: `
const gl = canvas.getContext('webgl2');

// Собери ВСЕ накопившиеся ошибки (getError — пока не NO_ERROR) и, если они были,
// брось new Error('<label>: ИМЯ, ИМЯ') — имена через запятую, например 'загрузка: INVALID_ENUM, INVALID_VALUE'.
// Имена: INVALID_ENUM, INVALID_VALUE, INVALID_OPERATION, INVALID_FRAMEBUFFER_OPERATION, OUT_OF_MEMORY, CONTEXT_LOST_WEBGL.
// Нет ошибок — ничего не делать. Не больше 10 вызовов getError (защита от вечного цикла).
function glCheck(gl, label) {}
`,
  solution: `
const gl = canvas.getContext('webgl2');

const ERROR_NAMES = [
  'INVALID_ENUM',
  'INVALID_VALUE',
  'INVALID_OPERATION',
  'INVALID_FRAMEBUFFER_OPERATION',
  'OUT_OF_MEMORY',
  'CONTEXT_LOST_WEBGL',
];

function glCheck(gl, label) {
  const found = [];
  for (let i = 0; i < 10; i++) {
    const e = gl.getError();
    if (e === gl.NO_ERROR) break;
    found.push(ERROR_NAMES.find((name) => gl[name] === e) ?? '0x' + e.toString(16));
  }
  if (found.length) throw new Error(label + ': ' + found.join(', '));
}
`,
  tests: `
it('нет ошибок — не бросает', () => {
  gl.clear(gl.COLOR_BUFFER_BIT);
  expect(() => glCheck(gl, 'чисто')).not.toThrow();
});
it('одна ошибка — имя в сообщении', () => {
  gl.enable(12345);
  expect(() => glCheck(gl, 'шаг 1')).toThrow('шаг 1: INVALID_ENUM');
});
it('после glCheck флаги сброшены', () => {
  gl.enable(12345);
  try { glCheck(gl, 'x'); } catch {}
  expect(gl.getError()).toBe(gl.NO_ERROR);
});
it('несколько разных ошибок — все имена', () => {
  gl.enable(12345);
  gl.viewport(0, 0, -1, -1);
  let message = '';
  try { glCheck(gl, 'много'); } catch (e) { message = e.message; }
  expect(message).toMatch(/^много: /);
  expect(message).toContain('INVALID_ENUM');
  expect(message).toContain('INVALID_VALUE');
});
it('не зацикливается, если getError всегда возвращает ошибку', () => {
  const fake = { NO_ERROR: 0, INVALID_ENUM: 1280, getError: () => 1280 };
  expect(() => glCheck(fake, 'вечно')).toThrow(/вечно: INVALID_ENUM/);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Флаги, а не исключения',
        text: 'WebGL не бросает исключений: неверный вызов просто ничего не делает и поднимает **флаг ошибки**. `getError()` возвращает один поднятый флаг и опускает его; когда флагов нет — `NO_ERROR` (0). Поэтому читать надо в цикле, пока не вернётся 0.',
        code: `for (let i = 0; i < 10; i++) {
  const e = gl.getError();
  if (e === gl.NO_ERROR) break;
  // …
}`,
      },
      {
        title: 'Число → имя',
        text: 'Коды — константы контекста: `gl.INVALID_ENUM === 0x500` (1280), `INVALID_VALUE` — 0x501, `INVALID_OPERATION` — 0x502. Ищем имя, у которого значение совпало; незнакомый код показываем в шестнадцатеричном виде.',
        code: `ERROR_NAMES.find((name) => gl[name] === e) ?? '0x' + e.toString(16)`,
      },
      {
        title: 'Предел в 10',
        text: 'При потерянном контексте или в заглушке `getError` может возвращать ошибку снова и снова — без предела функция повесит вкладку. Разных флагов всего шесть, 10 хватит с запасом.',
      },
    ],
    mistakes: [
      'Один вызов `getError` — остальные флаги останутся поднятыми и «всплывут» в следующей проверке у другого кода.',
      'Звать `glCheck` после каждого вызова в продакшене: `getError` — синхронный запрос к GPU-процессу, в цикле кадра это заметная цена. Только в отладке.',
    ],
  },
  hints: ['Цикл `getError()` до `gl.NO_ERROR`, не больше 10 раз.', 'Имя ищи перебором: `gl[name] === code`.'],
});

export const withScissor = exercise({
  id: 'webgl-with-scissor',
  title: '🔧 withScissor: включить состояние и вернуть как было',
  level: 'S',
  env: 'webgl',
  size: [32, 32],
  demo: DEMO_WITH_SCISSOR,
  starter: `
const gl = canvas.getContext('webgl2');

// Выполни fn() с включёнными ножницами в прямоугольнике rect = [x, y, w, h] и верни то, что вернула fn.
// После — состояние ножниц ровно как до вызова: включены ли (SCISSOR_TEST) и прямоугольник (SCISSOR_BOX),
// даже если fn бросила исключение. Вложенные вызовы должны работать.
function withScissor(gl, rect, fn) {
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(...rect);
  return fn();
}
`,
  solution: `
const gl = canvas.getContext('webgl2');

function withScissor(gl, rect, fn) {
  const wasEnabled = gl.isEnabled(gl.SCISSOR_TEST);
  const box = gl.getParameter(gl.SCISSOR_BOX); // Int32Array [x, y, w, h] — копия, а не ссылка на состояние
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(rect[0], rect[1], rect[2], rect[3]);
  try {
    return fn();
  } finally {
    gl.scissor(box[0], box[1], box[2], box[3]);
    if (!wasEnabled) gl.disable(gl.SCISSOR_TEST);
  }
}
`,
  tests: `
const box = () => Array.from(gl.getParameter(gl.SCISSOR_BOX));
it('рисует внутри прямоугольника', () => {
  gl.clearColor(0, 0, 0, 1);
  gl.clear(gl.COLOR_BUFFER_BIT);
  withScissor(gl, [4, 4, 8, 8], () => {
    gl.clearColor(1, 1, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
  });
  expect(pixel(5, 5)).toEqual([255, 255, 0, 255]);
  expect(pixel(20, 20)).toEqual([0, 0, 0, 255]);
});
it('выключенные ножницы остаются выключенными, прямоугольник — прежним', () => {
  const before = box();
  withScissor(gl, [1, 2, 3, 4], () => {});
  expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(false);
  expect(box()).toEqual(before);
});
it('включённые ножницы остаются включёнными со своим прямоугольником', () => {
  gl.enable(gl.SCISSOR_TEST);
  gl.scissor(10, 10, 5, 5);
  withScissor(gl, [0, 0, 2, 2], () => {});
  expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(true);
  expect(box()).toEqual([10, 10, 5, 5]);
  gl.disable(gl.SCISSOR_TEST);
});
it('возвращает результат fn', () => {
  expect(withScissor(gl, [0, 0, 1, 1], () => 42)).toBe(42);
});
it('восстанавливает состояние, даже если fn бросила', () => {
  const before = box();
  expect(() => withScissor(gl, [3, 3, 3, 3], () => { throw new Error('упало'); })).toThrow('упало');
  expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(false);
  expect(box()).toEqual(before);
});
it('вложенные вызовы возвращают внешний прямоугольник', () => {
  let inner = null;
  let afterInner = null;
  withScissor(gl, [0, 0, 16, 16], () => {
    withScissor(gl, [2, 2, 4, 4], () => { inner = box(); });
    afterInner = box();
    expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(true);
  });
  expect(inner).toEqual([2, 2, 4, 4]);
  expect(afterInner).toEqual([0, 0, 16, 16]);
  expect(gl.isEnabled(gl.SCISSOR_TEST)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Состояние контекста одно на весь код, который рисует на холсте: твой, библиотеки, Three.js. Кусок кода, который что-то включил и не выключил, ломает всех, кто идёт после. Надёжный приём — «запомнить → поменять → вернуть», как `ctx.save()/restore()` в canvas 2D (у WebGL такого стека нет).',
      },
      {
        title: 'Запомнить',
        text: '`isEnabled` — включена ли возможность. `getParameter(SCISSOR_BOX)` возвращает **новый** `Int32Array` с `[x, y, w, h]` — копию, его можно хранить. Оба вызова — синхронные запросы, в горячем цикле их избегают (кэшируют состояние у себя, как Three.js), но для обёртки это нормально.',
        code: `const wasEnabled = gl.isEnabled(gl.SCISSOR_TEST);
const box = gl.getParameter(gl.SCISSOR_BOX);`,
      },
      {
        title: 'Вернуть в finally',
        text: '`try/finally` выполняет восстановление и при обычном выходе, и при исключении, а `return fn()` внутри `try` всё равно вернёт значение. Вложенность работает сама: внутренний вызов запомнил прямоугольник внешнего и вернул именно его.',
        code: `try {
  return fn();
} finally {
  gl.scissor(box[0], box[1], box[2], box[3]);
  if (!wasEnabled) gl.disable(gl.SCISSOR_TEST);
}`,
      },
    ],
    mistakes: [
      'Всегда делать `disable` в конце — ломает вложенные вызовы и код, который включил ножницы до тебя.',
      'Не восстанавливать прямоугольник: следующий, кто включит ножницы, не задав `scissor`, получит твой.',
      'Восстановление после `return fn()` без `finally` — при исключении состояние утечёт.',
    ],
  },
  hints: ['`gl.isEnabled(gl.SCISSOR_TEST)` и `gl.getParameter(gl.SCISSOR_BOX)` — до изменений.', 'Восстановление — в `finally`.'],
});

// ───────────────────────── квизы ─────────────────────────

export const stateQuiz = quiz({
  id: 'webgl-state-quiz',
  level: 'J',
  question: 'Какого цвета будет холст после этого кода?',
  code: `gl.clearColor(1, 0, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);
gl.clearColor(0, 0, 1, 1);`,
  options: [
    { text: 'Красного', correct: true, explain: 'clear выполнился, когда цвет очистки был красным. Второй clearColor только записал синий в состояние — его никто не использовал.' },
    { text: 'Синего', explain: 'clearColor — установщик, он ничего не рисует. Синий сработает только при следующем clear.' },
    { text: 'Фиолетового — цвета смешаются', explain: 'clear не смешивает, он заменяет пиксели целиком. А второй clearColor вообще ничего не рисует.' },
  ],
});

export const viewportQuiz = quiz({
  id: 'webgl-viewport-quiz',
  level: 'M',
  question: 'Холст 200×100. Что зальёт этот код?',
  code: `gl.viewport(0, 0, 100, 50);
gl.clearColor(0, 1, 0, 1);
gl.clear(gl.COLOR_BUFFER_BIT);`,
  options: [
    { text: 'Весь холст', correct: true, explain: 'viewport задаёт, куда растягивать треугольники при рисовании, а на clear не влияет. Очистку ограничивают только ножницы (SCISSOR_TEST) и маска записи цвета (colorMask).' },
    { text: 'Левую нижнюю четверть', explain: 'Так сделали бы ножницы: enable(SCISSOR_TEST) + scissor(0, 0, 100, 50). viewport — про рисование.' },
    { text: 'Левую верхнюю четверть', explain: 'Начало координат WebGL — левый НИЖНИЙ угол, и в любом случае viewport не ограничивает clear.' },
  ],
});

export const preserveQuiz = quiz({
  id: 'webgl-preserve-quiz',
  level: 'M',
  question: 'Контекст создан с атрибутами по умолчанию. Картинку нарисовали один раз при загрузке. Через секунду по клику вызывают gl.readPixels на весь холст. Что получат?',
  options: [
    { text: 'Нули — прозрачно-чёрный буфер, хотя на экране картинка видна', correct: true, explain: 'По умолчанию preserveDrawingBuffer: false. После того как браузер показал кадр, буфер рисования очищается; на экране остаётся показанная копия. Читать пиксели нужно в том же кадре, где рисовали, или включить preserveDrawingBuffer: true (ценой лишнего копирования на каждом кадре).' },
    { text: 'Ту же картинку, что на экране', explain: 'Так будет только с preserveDrawingBuffer: true или если прочитать в том же кадре, где рисовали.' },
    { text: 'Исключение: буфер уже показан', explain: 'WebGL не бросает исключений на такие случаи — readPixels просто прочитает очищенный буфер.' },
  ],
});
