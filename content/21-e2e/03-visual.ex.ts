import { exercise, quiz } from '../../src/data/types';

export const pixelmatch = exercise({
  id: 'pixelmatch-lite',
  title: '🔧 Сравнение скриншотов попиксельно',
  level: 'S',
  starter: `
// diffImages(a, b, width, height, { threshold = 0.1 } = {}) → { diff, ratio, mask }
//   a, b — массивы RGBA (по 4 числа на пиксель, 0..255), одинакового размера
//   разница пикселя — как в pixelmatch: переводим оба цвета в YIQ и считаем взвешенное расстояние
//     y = 0.29889531 r + 0.58662247 g + 0.11448223 b
//     i = 0.59597799 r - 0.27417610 g - 0.32180189 b
//     q = 0.21147017 r - 0.52261711 g + 0.31114694 b
//     delta = 0.5053 dy² + 0.299 di² + 0.1957 dq²
//   пиксель отличается, если delta > 35215 * threshold²   (35215 — максимум delta)
//   прозрачность: перед сравнением цвет смешивается с белым фоном: c' = 255 + (c - 255) * alpha / 255
//   diff — число отличающихся пикселей, ratio = diff / (width * height),
//   mask — массив длины width*height: 1 — отличается, 0 — нет
function diffImages(a, b, width, height, options = {}) {
  let diff = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
  return { diff, ratio: diff / (width * height), mask: [] };
}
`,
  solution: `
const MAX_DELTA = 35215;

function blend(c, alpha) {
  return 255 + ((c - 255) * alpha) / 255;
}

function yiq(data, i) {
  const a = data[i + 3];
  const r = blend(data[i], a);
  const g = blend(data[i + 1], a);
  const b = blend(data[i + 2], a);
  return [
    0.29889531 * r + 0.58662247 * g + 0.11448223 * b,
    0.59597799 * r - 0.2741761 * g - 0.32180189 * b,
    0.21147017 * r - 0.52261711 * g + 0.31114694 * b,
  ];
}

function diffImages(a, b, width, height, { threshold = 0.1 } = {}) {
  const limit = MAX_DELTA * threshold * threshold;
  const mask = new Array(width * height).fill(0);
  let diff = 0;
  for (let p = 0; p < width * height; p++) {
    const [y1, i1, q1] = yiq(a, p * 4);
    const [y2, i2, q2] = yiq(b, p * 4);
    const delta = 0.5053 * (y1 - y2) ** 2 + 0.299 * (i1 - i2) ** 2 + 0.1957 * (q1 - q2) ** 2;
    if (delta > limit) {
      mask[p] = 1;
      diff++;
    }
  }
  return { diff, ratio: diff / (width * height), mask };
}
`,
  tests: `
const image = (pixels) => pixels.flat();
const W = [255, 255, 255, 255];
const K = [0, 0, 0, 255];
const red = [255, 0, 0, 255];
const almostWhite = [250, 250, 250, 255];

it('одинаковые картинки', () => {
  const img = image([W, K, red, W]);
  expect(diffImages(img, img, 2, 2)).toEqual({ diff: 0, ratio: 0, mask: [0, 0, 0, 0] });
});
it('явное отличие и маска', () => {
  expect(diffImages(image([W, K, W, W]), image([W, W, W, red]), 2, 2)).toEqual({ diff: 2, ratio: 0.5, mask: [0, 1, 0, 1] });
});
it('порог: почти белый ≈ белый, а при нулевом пороге — нет', () => {
  expect(diffImages(image([W]), image([almostWhite]), 1, 1).diff).toBe(0);
  expect(diffImages(image([W]), image([almostWhite]), 1, 1, { threshold: 0 }).diff).toBe(1);
});
it('YIQ: яркость важнее оттенка', () => {
  // одинаковое расстояние в RGB, но изменение по зелёному сильнее меняет яркость
  const base = [128, 128, 128, 255];
  const moreGreen = [128, 168, 128, 255];
  const moreBlue = [128, 128, 168, 255];
  const opts = { threshold: 0.075 };
  expect(diffImages(image([base]), image([moreGreen]), 1, 1, opts).diff).toBe(1);
  expect(diffImages(image([base]), image([moreBlue]), 1, 1, opts).diff).toBe(0);
});
it('прозрачный пиксель смешивается с белым', () => {
  expect(diffImages(image([[0, 0, 0, 0]]), image([W]), 1, 1).diff).toBe(0);
  expect(diffImages(image([[0, 0, 0, 0]]), image([K]), 1, 1).diff).toBe(1);
});
`,
  hints: [
    'Иди по пикселям (p от 0 до width*height), индекс в массиве — p * 4.',
    'Сначала смешай с белым по альфе, потом переведи в YIQ, потом delta по формуле.',
    'Сравнивай delta с `35215 * threshold * threshold`.',
  ],
});

export const deterministicAnimation = exercise({
  id: 'deterministic-animation',
  title: 'Анимация, которую можно протестировать',
  level: 'S',
  starter: `
// createAnimation({ from, to, duration, easing = (t) => t, onUpdate, onDone }, clock)
//   clock = { now, requestFrame, cancelFrame } — в проде performance.now и requestAnimationFrame,
//   в тесте — управляемая подделка. Анимация НЕ должна обращаться к глобальным часам.
//   start() — запомнить время старта, запросить кадр
//   в каждом кадре: t = min(1, (now - start) / duration); onUpdate(from + (to - from) * easing(t));
//     t < 1 → запросить следующий кадр; t = 1 → onDone() (ровно один раз), значение ровно to
//   cancel() — отменить запрошенный кадр, onDone не вызывать
function createAnimation(options, clock) {
  return {
    start() {
      const begin = performance.now();
      const frame = () => {
        const t = (performance.now() - begin) / options.duration;
        options.onUpdate(options.from + (options.to - options.from) * t);
        if (t < 1) requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    },
    cancel() {},
  };
}
`,
  solution: `
function createAnimation({ from, to, duration, easing = (t) => t, onUpdate, onDone }, clock) {
  let begin = 0;
  let handle = null;

  const frame = () => {
    const t = Math.min(1, (clock.now() - begin) / duration);
    onUpdate(t === 1 ? to : from + (to - from) * easing(t));
    if (t < 1) handle = clock.requestFrame(frame);
    else {
      handle = null;
      onDone?.();
    }
  };

  return {
    start() {
      begin = clock.now();
      handle = clock.requestFrame(frame);
    },
    cancel() {
      if (handle !== null) clock.cancelFrame(handle);
      handle = null;
    },
  };
}
`,
  tests: `
// Управляемые часы: кадры выполняются только по команде теста
function fakeClock() {
  let time = 1000;
  let nextId = 1;
  let queue = new Map();
  return {
    now: () => time,
    requestFrame: (fn) => (queue.set(nextId, fn), nextId++),
    cancelFrame: (id) => queue.delete(id),
    frame(ms = 16) {
      time += ms;
      const current = queue;
      queue = new Map();
      current.forEach((fn) => fn(time));
    },
    pending: () => queue.size,
  };
}

it('значения по кадрам и финал', () => {
  const clock = fakeClock();
  const values = [];
  const onDone = vi.fn();
  createAnimation({ from: 0, to: 100, duration: 100, onUpdate: (v) => values.push(v), onDone }, clock).start();
  clock.frame(25);
  clock.frame(25);
  expect(values).toEqual([25, 50]);
  expect(onDone).not.toHaveBeenCalled();
  clock.frame(60); // перескочили конец
  expect(values.at(-1)).toBe(100);
  expect(onDone).toHaveBeenCalledTimes(1);
  expect(clock.pending()).toBe(0);
});
it('easing и отсутствие глобальных часов', () => {
  const clock = fakeClock();
  const raf = vi.spyOn(globalThis, 'requestAnimationFrame' in globalThis ? 'requestAnimationFrame' : 'setTimeout');
  const values = [];
  const easeIn = (t) => t * t;
  createAnimation({ from: 10, to: 20, duration: 200, easing: easeIn, onUpdate: (v) => values.push(v) }, clock).start();
  clock.frame(100);
  expect(values).toEqual([12.5]);
  expect(raf).not.toHaveBeenCalled();
  raf.mockRestore();
});
it('cancel останавливает', () => {
  const clock = fakeClock();
  const onUpdate = vi.fn();
  const onDone = vi.fn();
  const anim = createAnimation({ from: 0, to: 1, duration: 100, onUpdate, onDone }, clock);
  anim.start();
  clock.frame(10);
  anim.cancel();
  clock.frame(200);
  expect(onUpdate).toHaveBeenCalledTimes(1);
  expect(onDone).not.toHaveBeenCalled();
  expect(clock.pending()).toBe(0);
});
`,
  hints: [
    'Все обращения ко времени и кадрам — только через clock: `clock.now()`, `clock.requestFrame(frame)`.',
    'Ограничь t сверху единицей; на последнем кадре отдай ровно `to` — без погрешностей easing.',
    'Храни id запрошенного кадра — его отменяет cancel.',
  ],
});

export const visualQuiz = quiz({
  id: 'visual-docker',
  question: 'Скриншот-тесты проходят на Mac разработчика и падают в CI на Linux на 0.3% пикселей. Почему и что делать?',
  options: [
    { text: 'Разное сглаживание шрифтов и рендеринг на разных ОС. Снимать и сравнивать эталоны в одном Docker-образе Playwright — и локально, и в CI', correct: true, explain: 'Эталоны в Playwright по умолчанию даже имеют суффикс платформы (-darwin, -linux). Единый образ mcr.microsoft.com/playwright убирает разницу. Подробнее — в модуле про Docker.' },
    { text: 'Увеличить maxDiffPixelRatio до 5%', explain: 'Тогда тест пропустит и настоящие изменения — например, пропавшую иконку.' },
    { text: 'Отключить визуальные тесты в CI', explain: 'Тогда они не нужны вовсе.' },
  ],
});
