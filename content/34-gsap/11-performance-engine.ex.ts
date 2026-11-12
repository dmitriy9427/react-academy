import { exercise, playground, quiz } from '../../src/data/types';

// Общее для тестов с media-запросами: подменяем window.matchMedia управляемой копией.
// Настоящий gsap.matchMedia() при каждом add() спрашивает window.matchMedia(запрос) и подписывается на change.
// Мы меняем «ширину окна» и «просьбу уменьшить движение» сами и вызываем подписчиков, как это делает браузер.
const MEDIA = String.raw`
const withMedia = async (initial, fn) => {
  const original = window.matchMedia;
  const state = { width: initial.width, reduce: !!initial.reduce };
  const listeners = [];
  const evaluate = (query) => {
    let ok = true;
    const min = /min-width:\s*(\d+)px/.exec(query);
    if (min) ok = ok && state.width >= Number(min[1]);
    const max = /max-width:\s*(\d+)px/.exec(query);
    if (max) ok = ok && state.width <= Number(max[1]);
    if (/prefers-reduced-motion:\s*reduce/.test(query)) ok = ok && state.reduce;
    if (/prefers-reduced-motion:\s*no-preference/.test(query)) ok = ok && !state.reduce;
    return ok;
  };
  window.matchMedia = (query) => ({
    media: query,
    get matches() { return evaluate(query); },
    addListener: (f) => listeners.push(f),
    removeListener() {},
    addEventListener: (_, f) => listeners.push(f),
    removeEventListener() {},
  });
  // gsap склеивает события чаще, чем раз в 2 мс, поэтому после каждого изменения ждём 10 мс
  const change = async (next) => {
    Object.assign(state, next);
    listeners.slice().forEach((f) => f());
    await new Promise((r) => setTimeout(r, 10));
  };
  try { await fn(change); } finally { window.matchMedia = original; }
};
const makeEl = () => { const el = document.createElement('div'); document.body.append(el); return el; };
`;

export const tickerQuiz = quiz({
  id: 'gsap-perf-ticker-quiz',
  level: 'M',
  question:
    'Разработчик двигает квадрат своим кодом: `gsap.ticker.add(() => { box.x += 2; })`. Экран ноутбука показывает 60 кадров в секунду, игровой монитор — 144. Что будет?',
  options: [
    {
      text: 'На обычном экране квадрат пройдёт 120 px в секунду, на игровом — 288 px: на мониторе 144 Гц он поедет в 2.4 раза быстрее',
      correct: true,
      explain:
        'Колбэк вызывается один раз за кадр, а шаг в нём фиксированный: 2 px × 60 = 120 px/с, 2 px × 144 = 288 px/с. Отношение 288 / 120 = 2.4. Движение привязано к кадрам, а не ко времени.',
    },
    {
      text: 'Одинаково: тикер GSAP сам выравнивает скорость под монитор',
      explain:
        'Выравнивает он только свои твины, потому что они считаются по времени. Ваш `+= 2` тикер не трогает: он просто вызывает колбэк на каждом такте.',
    },
    {
      text: 'Одинаково, потому что тикер GSAP работает со скоростью 60 кадров в секунду на любом экране',
      explain:
        'У тикера нет собственных 60 кадров: он опирается на `requestAnimationFrame`, то есть на частоту экрана, а верхний предел по умолчанию — 240 вызовов в секунду.',
    },
    {
      text: 'На игровом мониторе квадрат пройдёт 2 px за кадр, на ноутбуке 4 px: GSAP подберёт шаг сам',
      explain: 'GSAP ничего не подбирает: шаг написан вами, и он один и тот же на каждом кадре.',
    },
  ],
});

export const lagQuiz = quiz({
  id: 'gsap-perf-lag-quiz',
  level: 'M',
  question:
    'Твин идёт 5 секунд. Через секунду пользователь переключает вкладку; браузер ставит `requestAnimationFrame` на паузу. Через 10 секунд он возвращается. Настройки GSAP по умолчанию. Сколько секунд твина пройдёт при возвращении?',
  options: [
    {
      text: 'Примерно 33 миллисекунды: твин продолжится с того места, где остановился',
      correct: true,
      explain:
        'Пауза между кадрами 10 000 мс больше порога 500 мс, и тикер засчитывает вместо неё 33 мс. Поэтому твин был в 1.0 с, станет примерно 1.033 с. Без сглаживания (`lagSmoothing(0)`) он был бы сразу в конце, ведь 1 + 10 > 5.',
    },
    {
      text: 'Все 10 секунд: твин сразу окажется в конце',
      explain:
        'Так было бы при `gsap.ticker.lagSmoothing(0)`. По умолчанию порог 500 мс: всё, что дольше, считается «зависанием», а не временем анимации.',
    },
    {
      text: 'Ни одной: пока вкладки не было видно, время не шло, а при возвращении твин идёт заново с нуля',
      explain: 'С нуля твин не начнётся: время накопленное до паузы сохранилось, начало анимации не сбрасывается.',
    },
    {
      text: '500 миллисекунд, ровно порог',
      explain: 'Порог — граница, после которой кадр считается сбоем. Заменяется он не на порог, а на второе число: `adjustedLag`, 33 мс.',
    },
  ],
});

export const settersQuiz = quiz({
  id: 'gsap-perf-setters-quiz',
  level: 'M',
  question:
    'Нужно двигать маленькую точку точно по курсору (без отставания) и тянуть за ней кольцо, которое догоняет плавно. Что взять для точки и что для кольца?',
  options: [
    {
      text: 'Точка — `gsap.quickSetter`, кольцо — `gsap.quickTo`',
      correct: true,
      explain:
        '`quickSetter` ничего не анимирует: он просто быстро пишет значение (твинов ноль), поэтому точка стоит ровно под курсором. `quickTo` держит один твин, который каждый раз стартует от текущего положения: кольцо догоняет плавно.',
    },
    {
      text: 'И точка, и кольцо — `quickTo`, у точки `duration: 0`',
      explain: 'Работает, но это лишний твин на каждую ось, когда достаточно простой записи значения: `quickSetter` дешевле.',
    },
    {
      text: 'Точка — `gsap.to` с `duration: 0.01`, кольцо — `gsap.quickSetter`',
      explain: 'Наоборот: `gsap.to` на каждое событие создаёт новый твин, а `quickSetter` не сглаживает вообще, так что кольцо прыгало бы вместе с курсором.',
    },
    {
      text: 'Обоих — через `useState` и `style={{ left, top }}`',
      explain: 'Каждое движение мыши запускает перерисовку React, а `left` и `top` пересчитывают раскладку страницы. Это худший вариант из всех.',
    },
  ],
});

export const cursorEx = exercise({
  id: 'gsap-perf-cursor',
  title: 'Курсор-эффект: точка и кольцо без лавины твинов',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';

// createCursor(dot, ring) -> { move(x, y) }.
// move(x, y) вызывают на каждое движение мыши: 60–144 раза в секунду.
//   dot  — маленькая точка: стоит ровно в (x, y), без отставания и БЕЗ единого твина.
//   ring — кольцо: плавно догоняет (x, y) за 0.4 с с кривой 'power3'. Твинов на кольце — не больше двух (по одному на ось),
//          сколько бы раз ни вызвали move.
// Элементы позиционируются через transform: свойства x и y.
export function createCursor(dot, ring) {
  return {
    move(x, y) {
      gsap.to(dot, { x, y, duration: 0 });
      gsap.to(ring, { x, y, duration: 0.4, ease: 'power3' });
    },
  };
}
`,
  solution: `
import gsap from 'gsap';

export function createCursor(dot, ring) {
  // создаём один раз, не внутри move: иначе на каждое движение появились бы новые твины
  const setDotX = gsap.quickSetter(dot, 'x', 'px');
  const setDotY = gsap.quickSetter(dot, 'y', 'px');
  const ringX = gsap.quickTo(ring, 'x', { duration: 0.4, ease: 'power3' });
  const ringY = gsap.quickTo(ring, 'y', { duration: 0.4, ease: 'power3' });
  return {
    move(x, y) {
      setDotX(x);
      setDotY(y);
      ringX(x);
      ringY(y);
    },
  };
}
`,
  tests: `
const makeEl = () => { const el = document.createElement('div'); document.body.append(el); return el; };
const setup = () => {
  gsap.defaults({ lazy: false });
  const dot = makeEl();
  const ring = makeEl();
  gsap.killTweensOf([dot, ring]);
  return { dot, ring, cursor: createCursor(dot, ring) };
};

it('точка стоит ровно под курсором сразу и без твинов', () => {
  const { dot, cursor } = setup();
  cursor.move(10, 20);
  cursor.move(100, 50);
  expect(gsap.getProperty(dot, 'x')).toBe(100);
  expect(gsap.getProperty(dot, 'y')).toBe(50);
  expect(gsap.getTweensOf(dot).length).toBe(0);
});

it('сорок движений мыши — не больше двух твинов на кольце', () => {
  const { ring, cursor } = setup();
  for (let i = 0; i < 40; i++) cursor.move(i * 3, i * 2);
  expect(gsap.getTweensOf(ring).length).toBeGreaterThan(0);
  expect(gsap.getTweensOf(ring).length).toBeLessThanOrEqual(2);
});

it('кольцо едет 0.4 с', () => {
  const { ring, cursor } = setup();
  cursor.move(100, 50);
  for (const t of gsap.getTweensOf(ring)) expect(t.duration()).toBeCloseTo(0.4, 6);
});

it('кольцо доезжает до последней точки', () => {
  const { ring, cursor } = setup();
  for (let i = 0; i < 10; i++) cursor.move(i * 10, i * 5);
  gsap.getTweensOf(ring).forEach((t) => t.progress(1));
  expect(gsap.getProperty(ring, 'x')).toBeCloseTo(90, 3);
  expect(gsap.getProperty(ring, 'y')).toBeCloseTo(45, 3);
});

it('кольцо едет плавно, а не прыгает', () => {
  const { ring, cursor } = setup();
  cursor.move(100, 0);
  gsap.getTweensOf(ring).forEach((t) => t.progress(0.5));
  const x = gsap.getProperty(ring, 'x');
  expect(x).toBeGreaterThan(0);
  expect(x).toBeLessThan(100);
});

it('новая точка перенацеливает кольцо с текущего места', () => {
  const { ring, cursor } = setup();
  cursor.move(100, 0);
  gsap.getTweensOf(ring).forEach((t) => t.progress(0.3));
  const mid = gsap.getProperty(ring, 'x');
  cursor.move(-50, 10);
  expect(gsap.getProperty(ring, 'x')).toBeCloseTo(mid, 3); // от текущего места, без скачка
  gsap.getTweensOf(ring).forEach((t) => t.progress(1));
  expect(gsap.getProperty(ring, 'x')).toBeCloseTo(-50, 3);
  expect(gsap.getProperty(ring, 'y')).toBeCloseTo(10, 3);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что не так с заготовкой',
        text: '`move` вызывается на каждое движение мыши. Заготовка на каждый вызов создаёт по новому твину на точку и на кольцо, а сорок вызовов дают восемьдесят твинов. Каждый запускается со своего места и тянет в свою сторону, поэтому кольцо дёргается, а GSAP на каждом кадре считает их все.',
      },
      {
        title: 'Точка: записать, а не анимировать',
        text: 'Точке сглаживание не нужно: она обязана стоять точно под курсором. Для этого есть `gsap.quickSetter(элемент, свойство, единица)`: он возвращает функцию-запись. Твин не создаётся, поэтому нечему накапливаться.',
        code: `const setDotX = gsap.quickSetter(dot, 'x', 'px');
setDotX(100); // x стал 100 сразу`,
      },
      {
        title: 'Кольцо: один переиспользуемый твин',
        text: '`gsap.quickTo(элемент, свойство, настройки)` создаёт один твин и возвращает функцию. Каждый вызов функции запускает этот твин заново: от текущего положения к новой цели за полную длительность. Поэтому на кольце ровно по одному твину на ось, а отставание получается само.',
        code: `const ringX = gsap.quickTo(ring, 'x', { duration: 0.4, ease: 'power3' });
ringX(100); ringX(120); // один и тот же твин, цель сменилась`,
      },
      {
        title: 'Создавать вне move',
        text: 'Обе пары функций создаются **один раз**, в `createCursor`. Если вызвать `quickTo` внутри `move`, каждое движение породит новый твин, и вы вернётесь к лавине, только теперь с красивым названием.',
      },
    ],
    mistakes: [
      'Вызвать `gsap.quickTo` или `gsap.quickSetter` внутри `move`: функции нужно создать один раз.',
      'Оставить `gsap.to(dot, { duration: 0 })`: твин нулевой длины всё равно твин, на каждое движение появляется новый.',
      'Взять `quickTo` для точки: оно сглаживает, и точка начнёт отставать от курсора.',
    ],
  },
  hints: [
    'Функции `quickSetter` и `quickTo` создайте в `createCursor`, а в `move` только вызывайте их.',
    'Точка — `quickSetter(dot, "x", "px")` для каждой оси. Кольцо — `quickTo(ring, "x", { duration: 0.4, ease: "power3" })`.',
    'Для каждой из осей нужна своя функция: одна на `x`, одна на `y`.',
  ],
});

export const heroBug = exercise({
  id: 'gsap-perf-media-bug',
  title: '🐞 Анимация на телефоне и при «уменьшить движение»',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';

// setupHero(hero) -> matchMedia.
// Заголовок выезжает слева: from { x: -200 }, duration 1 — но только на широком экране (min-width: 800px)
// и только если пользователь НЕ просил уменьшить движение (prefers-reduced-motion: reduce).
// На узком экране и при reduce заголовок просто стоит на месте (x = 0), анимации нет.
// Когда условия меняются (повернули телефон, включили настройку) — анимация снимается и собирается заново.
// Заготовка анимирует всегда.
export function setupHero(hero) {
  gsap.from(hero, { x: -200, duration: 1 });
  const mm = gsap.matchMedia();
  mm.add('(min-width: 800px)', () => {
    // здесь могло бы быть что-то ещё для десктопа
  });
  return mm;
}
`,
  solution: `
import gsap from 'gsap';

export function setupHero(hero) {
  const mm = gsap.matchMedia();
  mm.add({ wide: '(min-width: 800px)', reduce: '(prefers-reduced-motion: reduce)' }, (context) => {
    const { wide, reduce } = context.conditions;
    // функция вызывается, когда совпало хотя бы одно условие, поэтому проверяем оба
    if (wide && !reduce) gsap.from(hero, { x: -200, duration: 1 });
  });
  return mm;
}
`,
  tests: `
${MEDIA}
const run = async (initial, fn) => withMedia(initial, async (change) => {
  gsap.defaults({ lazy: false });
  const hero = makeEl();
  const mm = setupHero(hero);
  try { await fn(hero, change); } finally { mm.revert(); gsap.killTweensOf(hero); }
});
const x = (el) => gsap.getProperty(el, 'x');

it('широкий экран без reduce: заголовок выезжает', async () => {
  await run({ width: 1000 }, (hero) => {
    expect(gsap.getTweensOf(hero).length).toBe(1);
    expect(x(hero)).toBeCloseTo(-200, 3);
    gsap.getTweensOf(hero)[0].progress(1);
    expect(x(hero)).toBeCloseTo(0, 3);
  });
});

it('узкий экран: анимации нет, заголовок на месте', async () => {
  await run({ width: 500 }, (hero) => {
    expect(gsap.getTweensOf(hero).length).toBe(0);
    expect(x(hero)).toBe(0);
  });
});

it('широкий экран, но просили меньше движения: анимации нет', async () => {
  await run({ width: 1000, reduce: true }, (hero) => {
    expect(gsap.getTweensOf(hero).length).toBe(0);
    expect(x(hero)).toBe(0);
  });
});

it('сузили окно: анимация снята, заголовок вернулся на место', async () => {
  await run({ width: 1000 }, async (hero, change) => {
    gsap.getTweensOf(hero)[0].progress(0.5);
    expect(x(hero)).toBeGreaterThan(-200); // на полпути: уже не на старте и ещё не на месте
    expect(x(hero)).toBeLessThan(0);
    await change({ width: 500 });
    expect(gsap.getTweensOf(hero).length).toBe(0);
    expect(x(hero)).toBe(0);
  });
});

it('расширили окно: анимация собрана заново', async () => {
  await run({ width: 500 }, async (hero, change) => {
    await change({ width: 1200 });
    expect(gsap.getTweensOf(hero).length).toBe(1);
    expect(x(hero)).toBeLessThan(-150); // твин не на паузе и за 10 мс ожидания успел чуть сдвинуться
  });
});

it('включили «уменьшить движение» на ходу: анимация снимается', async () => {
  await run({ width: 1000 }, async (hero, change) => {
    await change({ reduce: true });
    expect(gsap.getTweensOf(hero).length).toBe(0);
    expect(x(hero)).toBe(0);
    await change({ reduce: false });
    expect(gsap.getTweensOf(hero).length).toBe(1);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что делает заготовка',
        text: 'Твин создан в самой функции, снаружи любого `matchMedia`. Какое бы условие ни совпало, он уже запущен и ни при какой смене экрана не откатывается. Внутри `mm.add` живёт пустая функция, а настоящая анимация осталась за её пределами.',
      },
      {
        title: 'Всё, что зависит от условия, — внутри mm.add',
        text: '`gsap.matchMedia()` запускает функцию, когда условие совпало, и **откатывает всё, что в ней создано** (твины, таймлайны, ScrollTrigger), когда совпадать перестало. Откат работает только для того, что создано внутри функции.',
        code: `mm.add('(min-width: 800px)', () => {
  gsap.from(hero, { x: -200, duration: 1 }); // откатится сам
});`,
      },
      {
        title: 'Два условия сразу',
        text: 'Нужны и ширина, и «не просили уменьшить движение». Передайте объект с именованными условиями; функция получает `context.conditions` с булевыми значениями по именам. Важная деталь: функция вызывается, когда совпало хотя бы одно условие. При включённом `reduce` на узком экране она тоже запустится, поэтому одного `wide` мало: нужно убедиться, что `reduce` выключен.',
        code: `mm.add({ wide: '(min-width: 800px)', reduce: '(prefers-reduced-motion: reduce)' }, (ctx) => {
  const { wide, reduce } = ctx.conditions;
  if (wide && !reduce) gsap.from(hero, { x: -200, duration: 1 });
});`,
      },
      {
        title: 'Что происходит при смене условия',
        text: 'Браузер сообщает об изменении media-запроса. GSAP снимает всё созданное прежним запуском (`from` возвращает элемент в `x = 0`) и вызывает функцию заново с новыми `conditions`. Отдельного кода для «вернуть как было» писать не нужно.',
      },
    ],
    mistakes: [
      'Создать анимацию вне `mm.add`: она никогда не откатится и не учтёт условия.',
      'Проверить только `wide` и забыть про `reduce`: у человека со включённой настройкой тоже всё поедет.',
      'Вручную слушать `window.matchMedia(...).addEventListener("change")` и делать откат руками: `gsap.matchMedia` делает это за вас, включая очистку.',
    ],
  },
  hints: [
    'Всё, что должно жить только на широком экране, переместите внутрь функции у `mm.add`.',
    'Передайте в `mm.add` объект `{ wide: "(min-width: 800px)", reduce: "(prefers-reduced-motion: reduce)" }`.',
    'Функция получает `context`; булевы значения лежат в `context.conditions`. Она вызывается, когда совпало хотя бы одно условие (например, только `reduce`), поэтому в `if` нужны оба значения.',
  ],
});

export const lagEx = exercise({
  id: 'gsap-perf-lag-model',
  title: 'Сглаживание зависаний: что тикер считает прошедшим временем',
  level: 'M',
  starter: `
// tickDeltas(elapsed, { threshold = 500, adjusted = 33 }) -> массив дельт (мс).
//   elapsed — настоящие интервалы между кадрами в миллисекундах: [16, 17, 2000, 16].
//   Для каждого кадра тикер GSAP отдаёт анимациям не настоящий интервал, а такой:
//     интервал больше threshold (строго) или отрицательный — это «зависание»: засчитывается adjusted мс;
//     иначе — интервал как есть.
//   Как в gsap.ticker.lagSmoothing(threshold, adjusted):
//     threshold = 0 (или любое «ложное» значение) — сглаживание выключено, большие интервалы проходят как есть,
//       но отрицательный интервал всё равно заменяется на adjusted;
//     adjusted = 0 — берётся 33;
//     adjusted не может быть больше threshold: засчитывается меньшее из двух.
function tickDeltas(elapsed, options = {}) {
  return elapsed;
}

// frameRatio(deltaMs, fps = 60) -> во сколько раз кадр длиннее «нормального» для fps кадров в секунду.
// Как gsap.ticker.deltaRatio(fps): дельта, делённая на 1000 / fps.
// На 60 кадрах нормальный кадр — 16.67 мс.
function frameRatio(deltaMs, fps = 60) {
  return deltaMs;
}
`,
  solution: `
function tickDeltas(elapsed, { threshold = 500, adjusted = 33 } = {}) {
  const limit = threshold || Infinity;
  const replacement = Math.min(adjusted || 33, limit);
  return elapsed.map((ms) => (ms > limit || ms < 0 ? replacement : ms));
}

function frameRatio(deltaMs, fps = 60) {
  return deltaMs / (1000 / fps);
}
`,
  tests: `
it('обычные кадры проходят как есть', () => {
  expect(tickDeltas([16, 17, 16])).toEqual([16, 17, 16]);
});

it('зависание заменяется на 33 мс', () => {
  expect(tickDeltas([16, 17, 16, 2000, 16])).toEqual([16, 17, 16, 33, 16]);
});

it('граница строгая: ровно 500 проходит, 501 уже сбой', () => {
  expect(tickDeltas([500, 501])).toEqual([500, 33]);
});

it('свои пороги', () => {
  expect(tickDeltas([900, 1200, 1000, 1001], { threshold: 1000, adjusted: 50 })).toEqual([900, 50, 1000, 50]);
});

it('threshold: 0 выключает сглаживание', () => {
  expect(tickDeltas([5000, 20000], { threshold: 0 })).toEqual([5000, 20000]);
});

it('отрицательный интервал — тоже сбой, даже при выключенном сглаживании', () => {
  expect(tickDeltas([-100, 16])).toEqual([33, 16]);
  expect(tickDeltas([-5, 20000], { threshold: 0 })).toEqual([33, 20000]);
});

it('adjusted не больше threshold', () => {
  expect(tickDeltas([200, 50], { threshold: 100, adjusted: 500 })).toEqual([100, 50]);
});

it('adjusted: 0 означает 33', () => {
  expect(tickDeltas([2000], { threshold: 500, adjusted: 0 })).toEqual([33]);
});

it('вход не меняется', () => {
  const input = [16, 2000];
  tickDeltas(input);
  expect(input).toEqual([16, 2000]);
});

it('frameRatio: на 60 кадрах нормальный кадр — 16.67 мс', () => {
  expect(frameRatio(16.6667)).toBeCloseTo(1, 3);
  expect(frameRatio(33.3333)).toBeCloseTo(2, 3);
  expect(frameRatio(8.3333)).toBeCloseTo(0.5, 3);
});

it('frameRatio: свой fps', () => {
  expect(frameRatio(33.3333, 30)).toBeCloseTo(1, 3);
  expect(frameRatio(16.6667, 120)).toBeCloseTo(2, 3);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Задача в двух словах',
        text: 'Кадр не пришёл вовремя (вкладка в фоне, тяжёлый скрипт). Когда он наконец приходит, интервал огромный. Если засчитать его как есть, все анимации прыгнут вперёд на это время. Тикер считает слишком длинный интервал сбоем и подменяет его маленьким числом.',
      },
      {
        title: 'Правило в одну строку',
        text: 'Для каждого интервала: если он больше порога (строго) или меньше нуля, берём `adjusted`; иначе берём сам интервал. Числа для проверки: порог 500, на входе `[16, 2000, 500, 501]`, на выходе `[16, 33, 500, 33]`.',
        code: `ms > limit || ms < 0 ? replacement : ms`,
      },
      {
        title: 'Особые значения',
        text: '`lagSmoothing(0)` отключает сглаживание: порог становится бесконечным (`threshold || Infinity`). `adjusted` ноль или не задан — 33, и он не может превышать порог: `Math.min(adjusted || 33, limit)`.',
        code: `const limit = threshold || Infinity;
const replacement = Math.min(adjusted || 33, limit);`,
      },
      {
        title: 'frameRatio',
        text: 'Нормальный кадр для `fps` кадров в секунду — `1000 / fps` миллисекунд (60 кадров: 16.67 мс). Отношение показывает, во сколько раз текущий кадр длиннее. Если кадр в два раза длиннее обычного, шаг на нём нужно сделать вдвое больше.',
      },
    ],
    mistakes: [
      'Сравнивать нестрого (`>=`): интервал ровно в пороге должен проходить как есть.',
      'Забыть про отрицательный интервал (часы переведены назад): GSAP заменяет его на `adjusted`, даже когда сглаживание выключено.',
      'Подставлять в замену сам порог вместо `adjusted`.',
    ],
  },
  hints: [
    'Сначала вычислите `limit` и `replacement`, потом пройдите по массиву через `map`.',
    'Выключенное сглаживание — это порог «бесконечность»: `threshold || Infinity`.',
    'У замены два ограничения: если `adjusted` ложное, то 33, и не больше порога.',
  ],
});

export const engineEx = exercise({
  id: 'gsap-perf-engine',
  title: '🔧 Свой движок: тикер, твины и quickTo',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет ответ с настоящей библиотекой.
// createEngine() -> движок с ручным временем: часов у него нет, кадры подаёт тот, кто вызывает tick.
//
//   tick(now)  — «пришёл кадр». now — метка времени в миллисекундах, как у requestAnimationFrame.
//       Первый вызов только запоминает метку: время не идёт.
//       Дальше: elapsed = now - прошлая метка; сглаживание зависаний как в прошлой задаче (порог 500 мс, замена 33 мс):
//       интервал больше 500 или отрицательный считается за 33.
//       Время движка растёт на эту дельту. Затем обновляются все живые твины в порядке создания.
//   time()     — время движка в секундах (сумма дельт).
//   count()    — сколько твинов сейчас живых (идущих).
//
//   to(target, vars) -> { kill() }
//       vars: числовые свойства + служебные duration (0.5), ease (p => 1 - (1 - p) ** 2), onComplete.
//       Твин стартует в текущее время движка; начальные значения читаются из target сразу, при создании.
//       Записывать в target можно только на tick. Значение = начало + (конец - начало) * ease(доля), доля зажата в 0..1.
//       Когда доля дошла до 1: записать конец, вызвать onComplete (один раз), убрать твин из живых.
//       kill() — убрать твин, ничего больше не записывая и не вызывая onComplete.
//
//   quickTo(target, key, { duration = 0.5, ease = p => 1 - (1 - p) ** 2 }) -> функция go(value)
//       Один многоразовый твин на свойство. go(value): конец = value, начало = ТЕКУЩЕЕ значение target[key],
//       время твина — с нуля. Сколько бы раз ни вызвали go, живых твинов от этого quickTo не больше одного.
//       Когда твин дошёл до конца, он снимается; следующий go запускает его снова.
export function createEngine() {
  return {
    tick() {},
    time: () => 0,
    count: () => 0,
    to() { return { kill() {} }; },
    quickTo() { return () => {}; },
  };
}
`,
  solution: `
import gsap from 'gsap';

const EASE = (p) => 1 - (1 - p) ** 2;
const SERVICE = new Set(['duration', 'ease', 'onComplete']);

export function createEngine() {
  let last = null;
  let timeMs = 0;
  let active = [];

  const progress = (tween) => {
    const length = tween.duration * 1000;
    return length > 0 ? Math.min(Math.max((timeMs - tween.start) / length, 0), 1) : 1;
  };

  const write = (tween, p) => {
    const e = tween.ease(p);
    for (const prop of tween.props) tween.target[prop.key] = prop.from + (prop.to - prop.from) * e;
  };

  const add = (tween) => {
    if (!active.includes(tween)) active.push(tween);
  };
  const remove = (tween) => {
    active = active.filter((t) => t !== tween);
  };

  return {
    tick(now) {
      if (last === null) { last = now; return; }
      const elapsed = now - last;
      last = now;
      timeMs += elapsed > 500 || elapsed < 0 ? 33 : elapsed;
      for (const tween of [...active]) {
        if (!active.includes(tween)) continue; // убит из onComplete соседа
        const p = progress(tween);
        write(tween, p);
        if (p >= 1) {
          remove(tween);
          tween.onComplete?.();
        }
      }
    },
    time: () => timeMs / 1000,
    count: () => active.length,
    to(target, vars) {
      const { duration = 0.5, ease = EASE, onComplete } = vars;
      const props = Object.keys(vars)
        .filter((key) => !SERVICE.has(key))
        .map((key) => ({ key, from: target[key], to: vars[key] }));
      const tween = { target, props, duration, ease, onComplete, start: timeMs };
      add(tween);
      return { kill: () => remove(tween) };
    },
    quickTo(target, key, { duration = 0.5, ease = EASE } = {}) {
      const prop = { key, from: 0, to: 0 };
      const tween = { target, props: [prop], duration, ease, start: 0 };
      return (value) => {
        prop.from = target[key];
        prop.to = value;
        tween.start = timeMs;
        add(tween);
      };
    },
  };
}
`,
  tests: `
const ease = (p) => p * p;

// Сухая подача кадров: ticks — интервалы между кадрами в миллисекундах (первый кадр — метка 1000)
const feed = (engine, intervals) => {
  let now = 1000;
  engine.tick(now);
  for (const ms of intervals) { now += ms; engine.tick(now); }
};

it('время: первый кадр только запоминает метку', () => {
  const engine = createEngine();
  engine.tick(5000);
  expect(engine.time()).toBe(0);
  engine.tick(5016);
  expect(engine.time()).toBeCloseTo(0.016, 9);
});

it('время: зависание засчитывается как 33 мс, отрицательный интервал тоже', () => {
  const engine = createEngine();
  feed(engine, [16, 17, 2000, 16, 500, 501]);
  // 16 + 17 + 33 + 16 + 500 + 33 = 615 мс
  expect(engine.time()).toBeCloseTo(0.615, 9);
  engine.tick(0); // метка ушла назад: отрицательный интервал тоже считается за 33 мс
  expect(engine.time()).toBeCloseTo(0.648, 9);
});

it('to: при создании ничего не пишет, начало читает сразу', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 10 };
  engine.to(target, { x: 110, duration: 1, ease: (p) => p });
  expect(target.x).toBe(10);
  target.x = 50; // изменили после создания: начало уже прочитано, 10
  engine.tick(500);
  expect(target.x).toBeCloseTo(60, 6);
});

it('to: значения совпадают с настоящим GSAP на случайных кадрах', () => {
  gsap.defaults({ lazy: false });
  let seed = 4242;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; };
  const EASES = [(p) => p, (p) => 1 - (1 - p) ** 2, (p) => p * p * p];
  for (let run = 0; run < 100; run++) {
    const engine = createEngine();
    engine.tick(0);
    const mine = { x: 10, y: -30 };
    const real = { x: 10, y: -30 };
    const vars = { x: [200, -40, 75][rnd(3)], y: 15, duration: (1 + rnd(8)) / 4, ease: EASES[rnd(3)] };
    const warm = rnd(4) * 100;
    if (warm) engine.tick(warm); // твин стартует не в нуле
    const t0 = engine.time();
    engine.to(mine, vars);
    const tween = gsap.to(real, { ...vars, paused: true });
    let now = warm;
    for (let i = 0; i < 12; i++) {
      now += [16, 50, 100, 250, 700, 33, 400][rnd(7)];
      engine.tick(now);
      tween.time(engine.time() - t0);
      for (const key of ['x', 'y']) {
        expect(mine[key], 'прогон ' + run + ', ' + key + ', кадр ' + i).toBeCloseTo(real[key], 4);
      }
    }
  }
});

it('to: конец записывается точно, onComplete один раз, твин снимается', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 0 };
  let done = 0;
  engine.to(target, { x: 100, duration: 0.5, ease: (p) => p, onComplete: () => { done++; } });
  expect(engine.count()).toBe(1);
  engine.tick(250);
  expect(target.x).toBeCloseTo(50, 6);
  expect(done).toBe(0);
  engine.tick(500);
  expect(target.x).toBe(100);
  expect(done).toBe(1);
  expect(engine.count()).toBe(0);
  target.x = -1;
  engine.tick(750);
  expect(target.x).toBe(-1); // снятый твин ничего не пишет
  expect(done).toBe(1);
});

it('to: длинный кадр не перепрыгивает конец, а зависание не съедает анимацию', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 0 };
  engine.to(target, { x: 100, duration: 2, ease: (p) => p });
  engine.tick(100);
  engine.tick(100 + 10000); // вкладка спала: засчитано 33 мс
  expect(engine.time()).toBeCloseTo(0.133, 9);
  expect(target.x).toBeCloseTo(6.65, 6);
  expect(engine.count()).toBe(1);
});

it('to: kill снимает твин без записи и без onComplete', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 0 };
  let done = 0;
  const tween = engine.to(target, { x: 100, duration: 1, ease: (p) => p, onComplete: () => { done++; } });
  engine.tick(300);
  tween.kill();
  expect(engine.count()).toBe(0);
  engine.tick(2000);
  expect(target.x).toBeCloseTo(30, 6);
  expect(done).toBe(0);
});

it('to: служебные свойства в target не попадают, твины работают независимо', () => {
  const engine = createEngine();
  engine.tick(0);
  const a = { x: 0 };
  const b = { y: 0 };
  engine.to(a, { x: 10, duration: 0.5, onComplete() {} });
  engine.to(b, { y: 20, duration: 1, ease: (p) => p });
  engine.tick(500);
  expect(Object.keys(a)).toEqual(['x']);
  expect(a.x).toBe(10);
  expect(b.y).toBeCloseTo(10, 6);
  expect(engine.count()).toBe(1);
});

it('to: значения по умолчанию — 0.5 с и кривая 1 − (1 − p)²', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 0 };
  engine.to(target, { x: 100 });
  engine.tick(250);
  expect(target.x).toBeCloseTo(75, 6); // доля 0.5, кривая 1 − (1 − 0.5)² = 0.75
  engine.tick(500);
  expect(target.x).toBe(100);
  expect(engine.count()).toBe(0);
});

it('to: нулевая длительность заканчивается на ближайшем кадре', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 0 };
  let done = 0;
  engine.to(target, { x: 7, duration: 0, onComplete: () => { done++; } });
  engine.tick(16);
  expect(target.x).toBe(7);
  expect(done).toBe(1);
  expect(engine.count()).toBe(0);
});

it('to: onComplete может убить соседа — тот уже ничего не пишет', () => {
  const engine = createEngine();
  engine.tick(0);
  const a = { x: 0 };
  const b = { x: 0 };
  let doneB = 0;
  let killB;
  engine.to(a, { x: 10, duration: 0.25, ease: (p) => p, onComplete: () => killB.kill() });
  killB = engine.to(b, { x: 10, duration: 0.25, ease: (p) => p, onComplete: () => { doneB++; } });
  engine.tick(250);
  expect(a.x).toBe(10);
  expect(b.x).toBe(0);
  expect(doneB).toBe(0);
  expect(engine.count()).toBe(0);
});

it('quickTo: сто вызовов — один живой твин', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 0 };
  const go = engine.quickTo(target, 'x', { duration: 1, ease: (p) => p });
  expect(engine.count()).toBe(0);
  for (let i = 0; i < 100; i++) go(i);
  expect(engine.count()).toBe(1);
  engine.tick(500);
  engine.tick(1000);
  expect(target.x).toBe(99);
  expect(engine.count()).toBe(0);
  go(5);
  expect(engine.count()).toBe(1);
});

it('quickTo: значения по умолчанию совпадают с настоящим quickTo (0.5 с, та же кривая)', () => {
  gsap.defaults({ lazy: false });
  const engine = createEngine();
  engine.tick(0);
  const mine = { x: 0 };
  const real = { x: 0 };
  engine.quickTo(mine, 'x')(100);
  const qt = gsap.quickTo(real, 'x');
  qt(100);
  for (const t of [0.1, 0.25, 0.4, 0.5]) {
    engine.tick(t * 1000);
    qt.tween.time(t);
    expect(mine.x, 't = ' + t).toBeCloseTo(real.x, 4);
  }
});

it('quickTo: новая цель стартует от текущего значения', () => {
  const engine = createEngine();
  engine.tick(0);
  const target = { x: 0 };
  const go = engine.quickTo(target, 'x', { duration: 1, ease: (p) => p });
  go(100);
  engine.tick(500);
  expect(target.x).toBeCloseTo(50, 6);
  go(0);
  expect(target.x).toBeCloseTo(50, 6); // без скачка
  engine.tick(1000);
  expect(target.x).toBeCloseTo(25, 6);
});

it('quickTo: значения совпадают с настоящим gsap.quickTo на случайных сценариях', () => {
  gsap.defaults({ lazy: false });
  let seed = 99;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; };
  for (let run = 0; run < 100; run++) {
    const engine = createEngine();
    engine.tick(0);
    const mine = { x: 5 };
    const real = { x: 5 };
    const duration = (1 + rnd(6)) / 4;
    const e = [(p) => p, ease][rnd(2)];
    const go = engine.quickTo(mine, 'x', { duration, ease: e });
    const qt = gsap.quickTo(real, 'x', { duration, ease: e });
    go(40); // до первого вызова настоящий твин quickTo ведёт себя как заготовка, поэтому начинаем с вызова
    qt(40);
    let now = 0;
    let since = 0; // сколько секунд прошло с последнего go (локальное время настоящего твина)
    let last = engine.time();
    for (let i = 0; i < 14; i++) {
      if (rnd(3) === 0) {
        const v = [100, -20, 40, 0][rnd(4)];
        go(v);
        qt(v);
        since = 0;
        last = engine.time();
      } else {
        now += [16, 50, 100, 250, 400][rnd(5)];
        engine.tick(now);
        since += engine.time() - last;
        last = engine.time();
        qt.tween.time(since);
      }
      expect(mine.x, 'прогон ' + run + ', шаг ' + i).toBeCloseTo(real.x, 4);
    }
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое движок',
        text: 'Внутри любой анимационной библиотеки три части: **часы** (кто и когда зовёт нас каждый кадр), **список живых анимаций** и правило «время → доля → кривая → значение». В GSAP часы — тикер на `requestAnimationFrame`. У нас часов нет: кадры подаёт `tick(now)`, поэтому движок проверяется без ожидания.',
      },
      {
        title: 'Часы: tick и сглаживание',
        text: 'Первый вызов запоминает метку. Дальше `elapsed = now - last`; если он больше 500 или меньше нуля, засчитывается 33 (прошлая задача). Время движка копится в миллисекундах целым числом, чтобы не накапливать дробные ошибки секунд.',
        code: `timeMs += elapsed > 500 || elapsed < 0 ? 33 : elapsed;`,
      },
      {
        title: 'Твин как запись',
        text: 'Твин — это объект: цель, список свойств `{ key, from, to }`, длительность, кривая, время старта. Доля = `(время - старт) / длительность`, зажатая в 0..1; значение = `from + (to - from) * ease(доля)`. Начало читается при создании, как у `gsap.to` без отложенной записи.',
        code: `const p = clamp((timeMs - start) / (duration * 1000));
target[key] = from + (to - from) * ease(p);`,
      },
      {
        title: 'Конец и снятие',
        text: 'Когда доля дошла до 1: записать конец, убрать твин из живых, вызвать `onComplete`. Обход идёт по копии списка: колбэк может создать или убить другой твин, и список нельзя менять прямо под циклом.',
      },
      {
        title: 'quickTo: один твин вместо многих',
        text: 'Это тот же твин, но **один многоразовый**. Вызов `go(value)` перезаписывает у него `from` (текущее значение) и `to` (новая цель), обнуляет время и, если твин успел закончиться, возвращает его в список живых. Так число живых твинов не растёт, а движение не рвётся: старт всегда с того места, где значение сейчас.',
        code: `prop.from = target[key]; prop.to = value;
tween.start = timeMs; add(tween);`,
      },
    ],
    mistakes: [
      'Считать время секундами с дробной прибавкой на каждом кадре: ошибки копятся, и твин заканчивается на кадр позже. Копите миллисекунды.',
      'Создавать новый объект твина на каждый вызов `go` в `quickTo`: это та же лавина, только в вашем движке.',
      'Менять массив живых твинов прямо под циклом `for…of`: `onComplete` убьёт соседа, и цикл пропустит или повторит элемент.',
      'Писать начало твина при первом `tick`, а не при создании: значения, изменённые между созданием и кадром, дадут другое начало.',
    ],
  },
  hints: [
    'Начните с `tick` и `time`: напишите накопление `timeMs` и проверьте тест на время, потом добавляйте твины.',
    'Хранить живые твины удобно в массиве объектов `{ target, props, duration, ease, onComplete, start }`; для `quickTo` это один и тот же объект.',
    'В `quickTo` каждый вызов обновляет у единственного твина `from`, `to`, `start` и добавляет его в живые, если там его нет.',
  ],
});

export const perfDemo = playground({
  id: 'gsap-perf-demo',
  env: 'react',
  title: 'Курсор: gsap.to на каждое движение против quickTo, и зависание страницы',
  code: `
import { useRef, useState } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(useGSAP);

export default function App() {
  const root = useRef(null);
  const [mode, setMode] = useState('quickTo');
  const [smoothing, setSmoothing] = useState(true);
  const [report, setReport] = useState('—');

  // Часть 1: шарик за курсором. Число твинов на шарике показывается рядом.
  useGSAP(() => {
    const area = root.current.querySelector('.area');
    const ball = root.current.querySelector('.ball');
    const count = root.current.querySelector('.count');
    const qx = mode === 'quickTo' ? gsap.quickTo(ball, 'x', { duration: 0.4, ease: 'power3' }) : null;
    const qy = mode === 'quickTo' ? gsap.quickTo(ball, 'y', { duration: 0.4, ease: 'power3' }) : null;

    const onMove = (e) => {
      const r = area.getBoundingClientRect();
      const x = e.clientX - r.left - 10;
      const y = e.clientY - r.top - 10;
      if (qx) { qx(x); qy(y); }
      else gsap.to(ball, { x, y, duration: 0.4, ease: 'power3' });
    };
    area.addEventListener('pointermove', onMove);

    let frame = 0;
    const show = () => {
      if (++frame % 6 === 0) count.textContent = String(gsap.getTweensOf(ball).length);
    };
    gsap.ticker.add(show);

    return () => {
      area.removeEventListener('pointermove', onMove);
      gsap.ticker.remove(show);
      gsap.killTweensOf(ball);
    };
  }, { scope: root, dependencies: [mode], revertOnUpdate: true });

  // Часть 2: страница «зависает» на 1.2 с, пока идёт твин на 3 с. Сколько секунд твина пройдёт за зависание?
  const hang = () => {
    const runner = root.current.querySelector('.runner');
    gsap.killTweensOf(runner);
    gsap.ticker.lagSmoothing(smoothing ? 500 : 0, 33); // 0 — выключить
    gsap.set(runner, { x: 0 });
    const tween = gsap.to(runner, { x: 260, duration: 3, ease: 'none' });
    setReport('идёт…');
    setTimeout(() => {
      const before = tween.time();
      const start = performance.now();
      while (performance.now() - start < 1200) { /* страница висит */ }
      // следующий кадр тикера: сначала глобальный таймлайн, потом этот колбэк
      gsap.ticker.add(() => {
        const after = tween.time();
        setReport('до зависания ' + before.toFixed(2) + ' с, после ' + after.toFixed(2) + ' с: твин продвинулся на ' + (after - before).toFixed(2) + ' с');
        gsap.ticker.lagSmoothing(500, 33);
      }, true);
    }, 500);
  };

  useGSAP(() => () => { gsap.ticker.lagSmoothing(500, 33); }, { scope: root });

  const btn = (m, label) => (
    <button onClick={() => setMode(m)} style={{ fontWeight: mode === m ? 700 : 400, marginRight: 6 }}>{label}</button>
  );

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', fontSize: 14 }}>
      <p style={{ margin: '0 0 6px' }}>Водите мышью по рамке. Способ: {btn('to', 'gsap.to на каждое движение')}{btn('quickTo', 'quickTo')}</p>
      <div className="area" style={{ position: 'relative', height: 140, border: '1px solid #999', borderRadius: 6, overflow: 'hidden', touchAction: 'none' }}>
        <div className="ball" style={{ position: 'absolute', left: 0, top: 0, width: 20, height: 20, borderRadius: 10, background: '#e0603a' }} />
      </div>
      <p style={{ margin: '6px 0 14px', fontVariantNumeric: 'tabular-nums' }}>Твинов на шарике сейчас: <b className="count">0</b></p>

      <p style={{ margin: '0 0 6px' }}>
        <button onClick={hang}>Запустить твин (3 с) и подвесить страницу на 1.2 с</button>{' '}
        <label><input type="checkbox" checked={smoothing} onChange={(e) => setSmoothing(e.target.checked)} /> lagSmoothing включён</label>
      </p>
      <div style={{ position: 'relative', height: 24, border: '1px solid #999', borderRadius: 6 }}>
        <div className="runner" style={{ position: 'absolute', left: 2, top: 2, width: 18, height: 18, borderRadius: 4, background: '#3a7be0' }} />
      </div>
      <p style={{ margin: '6px 0 0', fontVariantNumeric: 'tabular-nums' }}>{report}</p>
    </div>
  );
}
`,
});
