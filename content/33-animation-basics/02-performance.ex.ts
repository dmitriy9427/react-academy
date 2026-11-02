import { exercise, playground, quiz } from '../../src/data/types';

export const willChangeQuiz = quiz({
  id: 'anim-perf-will-change-quiz',
  level: 'M',
  question:
    'В списке из 200 карточек разработчик добавил всем `will-change: transform, opacity`, «чтобы анимации стали плавнее». Что произойдёт?',
  options: [
    {
      text: 'Каждая карточка получит свой слой на GPU: вырастет расход видеопамяти, а выигрыша почти не будет',
      correct: true,
      explain:
        'Слой — это текстура размером с элемент. 200 постоянных слоёв стоят память и работу на композицию каждый кадр, а анимируется в любой момент 1–2 карточки.',
    },
    {
      text: 'Анимации станут плавнее: чем больше слоёв, тем меньше работы у главного потока',
      explain:
        'Слои не бесплатны. Выигрыш бывает только у тех элементов, которые реально анимируются прямо сейчас.',
    },
    {
      text: 'Ничего: браузер игнорирует `will-change`, пока нет самой анимации',
      explain:
        'Нет, это подсказка «скоро изменится», и браузер заранее выделяет слой — именно поэтому её нельзя ставить на всё подряд.',
    },
    {
      text: '`will-change` отключит layout для этих элементов',
      explain:
        'Свойство ничего не отключает: оно лишь просит заранее подготовить оптимизацию (чаще всего — отдельный слой).',
    },
  ],
});

export const compositorQuiz = quiz({
  id: 'anim-perf-compositor-quiz',
  level: 'M',
  question:
    'Главный поток занят скриптом на 800 мс. Две анимации запущены до этого: `transform: translateX` в CSS и `left` через `requestAnimationFrame`. Что увидит пользователь?',
  options: [
    {
      text: 'CSS-анимация `transform` продолжит идти, анимация `left` через rAF замрёт на 800 мс',
      correct: true,
      explain:
        'Анимацию `transform`/`opacity` ведёт compositor-поток: ему не нужен главный. А колбэк rAF и пересчёт layout для `left` выполняются в главном потоке, поэтому стоят вместе с ним.',
    },
    {
      text: 'Замрут обе: любой кадр рисуется главным потоком',
      explain:
        'Это верно только для свойств, которым нужны style/layout/paint. Композицию слоёв делает отдельный поток.',
    },
    {
      text: 'Продолжат идти обе: rAF исполняется в отдельном потоке',
      explain: 'rAF-колбэки исполняются в главном потоке, между задачами; пока идёт скрипт, они ждут.',
    },
    {
      text: 'CSS-анимация замрёт, а rAF-анимация продолжит — у rAF выше приоритет',
      explain: 'Приоритет rAF не позволяет прерывать уже идущую задачу: JS не вытесняется.',
    },
  ],
});

export const costOf = exercise({
  id: 'anim-perf-cost-of',
  title: 'costOf: какие фазы запускает свойство',
  level: 'J',
  starter: `
// costOf(property) -> массив фаз пайплайна, которые браузер должен выполнить,
// когда свойство меняется (фазу style считаем всегда и в результат не включаем).
//   - composite-only: transform, opacity, filter, backdrop-filter, translate, rotate, scale -> ['composite']
//   - только paint: color, background-color, background, background-image, border-color,
//     border-radius, box-shadow, outline, outline-color, visibility, text-decoration
//     -> ['paint', 'composite']
//   - всё остальное (width, height, top, left, margin-*, padding-*, font-size, display...)
//     -> ['layout', 'paint', 'composite']
// Имя может быть в camelCase ('backgroundColor') или kebab-case ('background-color').
function costOf(property) {
  return [];
}
`,
  solution: `
const COMPOSITE = new Set([
  'transform', 'opacity', 'filter', 'backdrop-filter', 'translate', 'rotate', 'scale',
]);
const PAINT = new Set([
  'color', 'background-color', 'background', 'background-image', 'border-color',
  'border-radius', 'box-shadow', 'outline', 'outline-color', 'visibility', 'text-decoration',
]);

function costOf(property) {
  const p = property.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());
  if (COMPOSITE.has(p)) return ['composite'];
  if (PAINT.has(p)) return ['paint', 'composite'];
  return ['layout', 'paint', 'composite'];
}
`,
  tests: `
it('transform и opacity — только composite', () => {
  expect(costOf('transform')).toEqual(['composite']);
  expect(costOf('opacity')).toEqual(['composite']);
  expect(costOf('filter')).toEqual(['composite']);
});

it('цвета и тени — paint + composite', () => {
  expect(costOf('background-color')).toEqual(['paint', 'composite']);
  expect(costOf('box-shadow')).toEqual(['paint', 'composite']);
  expect(costOf('color')).toEqual(['paint', 'composite']);
});

it('геометрия — все три фазы', () => {
  expect(costOf('width')).toEqual(['layout', 'paint', 'composite']);
  expect(costOf('left')).toEqual(['layout', 'paint', 'composite']);
  expect(costOf('margin-top')).toEqual(['layout', 'paint', 'composite']);
  expect(costOf('font-size')).toEqual(['layout', 'paint', 'composite']);
});

it('понимает camelCase', () => {
  expect(costOf('backgroundColor')).toEqual(['paint', 'composite']);
  expect(costOf('marginTop')).toEqual(['layout', 'paint', 'composite']);
  expect(costOf('backdropFilter')).toEqual(['composite']);
});

it('неизвестное свойство оцениваем по худшему сценарию', () => {
  expect(costOf('some-new-property')).toEqual(['layout', 'paint', 'composite']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем эта таблица',
        text: 'Цена анимации — это число фаз пайплайна, которые браузер повторяет **каждый кадр**. Чем левее фаза (layout), тем она дороже: layout трогает соседей и потомков, paint перерисовывает пиксели, composite лишь двигает готовые слои.',
      },
      {
        title: 'Три множества',
        text: 'Вместо длинной цепочки `if` держим два множества — `COMPOSITE` и `PAINT`. Всё, чего в них нет, считаем дорогим: ошибиться в сторону «дороже» безопаснее, чем недооценить.',
        code: `const COMPOSITE = new Set(['transform', 'opacity', ...]);
const PAINT = new Set(['color', 'box-shadow', ...]);`,
      },
      {
        title: 'Нормализуем имя',
        text: 'В JS-стилях свойства пишут в camelCase (`element.style.backgroundColor`), в CSS — в kebab-case. Одна замена регуляркой приводит оба вида к одному.',
        code: `const p = property.replace(/[A-Z]/g, (m) => '-' + m.toLowerCase());`,
      },
      {
        title: 'Порядок проверок',
        text: 'Сначала самые дешёвые: `composite` → `paint` → иначе полный набор. Результат всегда заканчивается на `composite`: любое изменение в итоге собирается в кадр.',
      },
    ],
    mistakes: [
      'Считать `top`/`left` «почти как transform»: они запускают layout, а `transform` — нет.',
      'Забыть, что `filter` и `box-shadow` — разные вещи: тень требует перерисовки, фильтр на слое — нет.',
      'Выбросить ошибку на неизвестном свойстве: новые свойства появляются постоянно, безопаснее считать их дорогими.',
    ],
  },
  hints: [
    'Нормализуйте имя: заглавную букву замените на дефис и строчную.',
    'Проверяйте по очереди: composite-набор, затем paint-набор, иначе — все три фазы.',
  ],
});

export const frameBudget = exercise({
  id: 'anim-perf-frame-budget',
  title: 'frameBudget: сколько кадров пропущено',
  level: 'M',
  starter: `
// frameBudget(hz, works) — модель отрисовки при частоте экрана hz.
// works — массив времён (мс), сколько главный поток тратит на каждый кадр.
// Бюджет кадра: budget = 1000 / hz. Кадр, уложившийся в бюджет, занимает один
// такт экрана. Кадр дольше бюджета занимает ceil(work / budget) тактов, а
// лишние такты — пропущенные (dropped). Кадр с нулевой работой всё равно занимает 1 такт.
// Вернуть { budget, dropped, fps }:
//   dropped — всего пропущенных тактов
//   fps = round(hz * показанных_кадров / (показанных_кадров + dropped)), для пустого списка 0.
function frameBudget(hz, works) {
  return null;
}
`,
  solution: `
function frameBudget(hz, works) {
  const budget = 1000 / hz;
  let dropped = 0;
  for (const w of works) {
    const slots = Math.max(1, Math.ceil(w / budget - 1e-9));
    dropped += slots - 1;
  }
  const shown = works.length;
  const fps = shown ? Math.round((hz * shown) / (shown + dropped)) : 0;
  return { budget, dropped, fps };
}
`,
  tests: `
it('все кадры в бюджете — ничего не пропущено', () => {
  const r = frameBudget(60, [10, 12, 8]);
  expect(r.dropped).toBe(0);
  expect(r.fps).toBe(60);
  expect(r.budget).toBeCloseTo(16.667, 2);
});

it('один тяжёлый кадр съедает лишний такт', () => {
  const r = frameBudget(60, [10, 20, 10]);
  expect(r.dropped).toBe(1);
  expect(r.fps).toBe(45);
});

it('очень тяжёлый кадр пропускает несколько тактов', () => {
  const r = frameBudget(60, [40]);
  expect(r.dropped).toBe(2);
  expect(r.fps).toBe(20);
});

it('на 120 Гц бюджет вдвое меньше: 10 мс уже не влезают', () => {
  const r = frameBudget(120, [10, 10]);
  expect(r.budget).toBeCloseTo(8.333, 2);
  expect(r.dropped).toBe(2);
  expect(r.fps).toBe(60);
});

it('ровно бюджет — не пропуск', () => {
  expect(frameBudget(60, [1000 / 60]).dropped).toBe(0);
});

it('пустой список', () => {
  expect(frameBudget(60, [])).toEqual({ budget: 1000 / 60, dropped: 0, fps: 0 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Экран тикает, как метроном',
        text: 'Экран обновляется каждые `1000 / hz` мс. Кадр, не готовый к такту, показан не будет — пользователь увидит предыдущий ещё на один такт. Поэтому работа считается в **тактах**, а не в миллисекундах.',
      },
      {
        title: 'Сколько тактов занял кадр',
        text: 'Кадр на 20 мс при бюджете 16,7 занимает 2 такта: `ceil(20 / 16.7) = 2`. Один такт — «его кадр», второй — пропущенный. Кадр короче бюджета всё равно занимает минимум один такт.',
        code: `const slots = Math.max(1, Math.ceil(w / budget - 1e-9));
dropped += slots - 1;`,
      },
      {
        title: 'Погрешность дробей',
        text: '`1000 / 60` — бесконечная дробь, и кадр «ровно в бюджет» может выйти на `1e-15` больше. Крошечная поправка не даёт посчитать его пропущенным.',
      },
      {
        title: 'Эффективная частота',
        text: 'За `shown + dropped` тактов показано `shown` кадров, значит `fps = hz · shown / (shown + dropped)`. Три кадра и один пропуск на 60 Гц — это 45 fps.',
      },
    ],
    mistakes: [
      'Считать пропущенным любой кадр дольше бюджета: кадр на 20 мс занимает 2 такта, пропущен один, а не два.',
      'Сравнивать `work > budget` без допуска: `1000 / 60` в float не равно «ровно бюджету».',
      'Делить на `works.length` вместо `shown + dropped`: пропущенные такты тоже тянут среднюю частоту вниз.',
    ],
  },
  hints: [
    'Бюджет — `1000 / hz`. Сколько тактов занимает кадр, если работа — `w` мс?',
    '`Math.ceil(w / budget)`, но минимум 1. Лишние такты — это `slots - 1`.',
    'fps — доля показанных кадров от всех тактов, умноженная на `hz`.',
  ],
});

export const batchReadsWrites = exercise({
  id: 'anim-perf-batch-reads-writes',
  title: 'batchReadsWrites: убрать layout thrashing',
  level: 'M',
  kind: 'bug',
  starter: `
// doubleWidths(dom, n) удваивает ширину n элементов. dom — модель DOM:
//   dom.read(i)     -> текущая ширина i-го элемента
//   dom.write(i, v) -> записать новую ширину
// Чтение ширины сразу после записи заставляет браузер заново посчитать layout
// (forced reflow). Сейчас на каждой итерации чтение идёт после записи прошлой.
// Перепишите так, чтобы ВСЕ чтения были до ВСЕХ записей (результат тот же).
function doubleWidths(dom, n) {
  for (let i = 0; i < n; i++) {
    const w = dom.read(i);
    dom.write(i, w * 2);
  }
}
`,
  solution: `
function doubleWidths(dom, n) {
  const widths = [];
  for (let i = 0; i < n; i++) widths.push(dom.read(i));
  for (let i = 0; i < n; i++) dom.write(i, widths[i] * 2);
}
`,
  tests: `
function makeDom(initial) {
  const widths = [...initial];
  let dirty = false;
  let layouts = 0;
  return {
    widths,
    layouts: () => layouts,
    read(i) {
      if (dirty) { layouts++; dirty = false; }
      return widths[i];
    },
    write(i, v) { widths[i] = v; dirty = true; },
  };
}

it('результат тот же: каждая ширина удвоена', () => {
  const dom = makeDom([10, 20, 30]);
  doubleWidths(dom, 3);
  expect(dom.widths).toEqual([20, 40, 60]);
});

it('не вызывает принудительный layout на каждой итерации', () => {
  const dom = makeDom([1, 2, 3, 4, 5, 6]);
  doubleWidths(dom, 6);
  expect(dom.layouts()).toBeLessThanOrEqual(1);
});

it('работает при n = 0 и n = 1', () => {
  const a = makeDom([]);
  doubleWidths(a, 0);
  expect(a.widths).toEqual([]);
  const b = makeDom([7]);
  doubleWidths(b, 1);
  expect(b.widths).toEqual([14]);
});

it('ширина читается до первой записи', () => {
  const log = [];
  const widths = [5, 6];
  const dom = {
    read(i) { log.push('r' + i); return widths[i]; },
    write(i, v) { log.push('w' + i); widths[i] = v; },
  };
  doubleWidths(dom, 2);
  expect(log).toEqual(['r0', 'r1', 'w0', 'w1']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему чтение дорого',
        text: 'Записали стиль — браузер пометил layout «грязным». Прочитали `offsetWidth` — он обязан честно пересчитать layout прямо сейчас, иначе вернёт устаревшее число. Это принудительный reflow. В цикле он повторяется на каждой итерации.',
      },
      {
        title: 'Что именно сломано',
        text: 'Порядок `read → write → read → write`. Каждое чтение (кроме первого) идёт после записи и платит за пересчёт. На 6 элементах — 5 лишних layout, на 1000 — 999.',
      },
      {
        title: 'Два прохода',
        text: 'Сначала собираем все значения, потом применяем. Браузер считает layout один раз, при первом чтении (или вообще ни разу), а записи копятся и применяются в следующем кадре.',
        code: `const widths = [];
for (let i = 0; i < n; i++) widths.push(dom.read(i));
for (let i = 0; i < n; i++) dom.write(i, widths[i] * 2);`,
      },
      {
        title: 'Когда это не помогает',
        text: 'Если значение записи зависит от результата чтения **того же** элемента после его же изменения (например, подгонка размера), два прохода не получится. Тогда используют FLIP (урок 04) или измеряют заранее.',
      },
    ],
    mistakes: [
      'Читать значения внутри второго цикла «на всякий случай»: чтение после первой записи снова запускает layout.',
      'Прятать запись в `requestAnimationFrame`, а чтение оставлять рядом: порядок внутри колбэка всё равно перемешан.',
      'Обернуть цикл в `setTimeout`: порядок чтений и записей остаётся тем же, thrashing никуда не делся.',
    ],
  },
  hints: [
    'Что должно оказаться в массиве между двумя циклами?',
    'Первый цикл только читает и складывает значения, второй только пишет.',
  ],
});

export const createRafLoop = exercise({
  id: 'anim-perf-raf-loop',
  title: '🔧 createRafLoop: цикл анимации с delta-time',
  level: 'S',
  starter: `
// createRafLoop(onFrame, { raf, caf, maxDt = 100 }) — мини-цикл анимации.
// raf(cb) -> id планирует cb(timestamp) на следующий кадр, caf(id) отменяет.
// Возвращает { start(), stop(), setHidden(hidden), get running }.
//
//  - start(): запускает цикл; повторный start при работающем цикле ничего не делает.
//    Первый кадр после запуска вызывает onFrame(0, t): предыдущего кадра нет, dt = 0.
//  - каждый следующий кадр: onFrame(dt, t), где dt = min(t - предыдущий t, maxDt)
//    (после паузы вкладки или долгой задачи время не должно «прыгать»).
//  - stop(): отменяет запланированный кадр через caf, running = false.
//    Следующий start() снова начинает с dt = 0. stop можно вызвать внутри onFrame.
//  - setHidden(true): вкладка скрыта — отменить запланированный кадр, onFrame не вызывается,
//    но running остаётся true. setHidden(false): возобновить, первый кадр снова с dt = 0.
function createRafLoop(onFrame, opts) {
  return {
    start() {},
    stop() {},
    setHidden(hidden) {},
    get running() { return false; },
  };
}
`,
  solution: `
function createRafLoop(onFrame, { raf, caf, maxDt = 100 }) {
  let running = false;
  let hidden = false;
  let id = null;
  let last = null;

  function schedule() {
    id = raf(tick);
  }

  function cancel() {
    if (id !== null) caf(id);
    id = null;
  }

  function tick(t) {
    id = null;
    const dt = last === null ? 0 : Math.min(t - last, maxDt);
    last = t;
    onFrame(dt, t);
    if (running && !hidden && id === null) schedule();
  }

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      if (!hidden) schedule();
    },
    stop() {
      running = false;
      cancel();
      last = null;
    },
    setHidden(h) {
      if (h === hidden) return;
      hidden = h;
      if (h) {
        cancel();
      } else {
        last = null;
        if (running) schedule();
      }
    },
    get running() {
      return running;
    },
  };
}
`,
  tests: `
function fakeRaf() {
  let next = 1;
  const queue = new Map();
  return {
    raf(cb) { const id = next++; queue.set(id, cb); return id; },
    caf(id) { queue.delete(id); },
    pending: () => queue.size,
    flush(t) {
      const cbs = [...queue.values()];
      queue.clear();
      cbs.forEach((cb) => cb(t));
    },
  };
}

it('первый кадр с dt = 0, затем настоящая разница времён', () => {
  const f = fakeRaf();
  const log = [];
  const loop = createRafLoop((dt, t) => log.push([dt, t]), f);
  loop.start();
  f.flush(1000);
  f.flush(1016);
  f.flush(1033);
  expect(log).toEqual([[0, 1000], [16, 1016], [17, 1033]]);
});

it('dt ограничен maxDt: после долгой паузы нет скачка', () => {
  const f = fakeRaf();
  const dts = [];
  const loop = createRafLoop((dt) => dts.push(dt), { ...f, maxDt: 50 });
  loop.start();
  f.flush(0);
  f.flush(10_000);
  expect(dts).toEqual([0, 50]);
});

it('maxDt по умолчанию 100', () => {
  const f = fakeRaf();
  const dts = [];
  const loop = createRafLoop((dt) => dts.push(dt), f);
  loop.start();
  f.flush(0);
  f.flush(5000);
  expect(dts[1]).toBe(100);
});

it('повторный start не планирует второй кадр', () => {
  const f = fakeRaf();
  const loop = createRafLoop(() => {}, f);
  loop.start();
  loop.start();
  expect(f.pending()).toBe(1);
});

it('stop отменяет запланированный кадр, колбэки больше не зовутся', () => {
  const f = fakeRaf();
  let calls = 0;
  const loop = createRafLoop(() => { calls++; }, f);
  loop.start();
  f.flush(0);
  expect(loop.running).toBe(true);
  loop.stop();
  expect(loop.running).toBe(false);
  expect(f.pending()).toBe(0);
  f.flush(16);
  expect(calls).toBe(1);
});

it('после stop и start dt снова 0', () => {
  const f = fakeRaf();
  const dts = [];
  const loop = createRafLoop((dt) => dts.push(dt), f);
  loop.start();
  f.flush(100);
  f.flush(116);
  loop.stop();
  loop.start();
  f.flush(5000);
  expect(dts).toEqual([0, 16, 0]);
});

it('stop внутри onFrame завершает цикл', () => {
  const f = fakeRaf();
  let calls = 0;
  let loop;
  loop = createRafLoop(() => {
    calls++;
    if (calls === 2) loop.stop();
  }, f);
  loop.start();
  f.flush(0);
  f.flush(16);
  expect(f.pending()).toBe(0);
  f.flush(32);
  expect(calls).toBe(2);
});

it('скрытая вкладка: кадров нет, running остаётся true, после показа dt = 0', () => {
  const f = fakeRaf();
  const dts = [];
  const loop = createRafLoop((dt) => dts.push(dt), f);
  loop.start();
  f.flush(0);
  f.flush(16);
  loop.setHidden(true);
  expect(f.pending()).toBe(0);
  expect(loop.running).toBe(true);
  loop.setHidden(false);
  expect(f.pending()).toBe(1);
  f.flush(60_000);
  expect(dts).toEqual([0, 16, 0]);
});

it('start при скрытой вкладке ждёт показа', () => {
  const f = fakeRaf();
  const loop = createRafLoop(() => {}, f);
  loop.setHidden(true);
  loop.start();
  expect(f.pending()).toBe(0);
  loop.setHidden(false);
  expect(f.pending()).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем delta-time',
        text: 'Если двигать объект на 5 px за кадр, на 120 Гц он поедет вдвое быстрее, чем на 60. Правильно двигать на `speed · dt`: тогда скорость в px/с не зависит от частоты кадров и пропусков (вспомните «время → прогресс» из урока 01).',
      },
      {
        title: 'Состояние цикла',
        text: 'Нужны четыре переменные: `running` (хотим ли мы цикл), `hidden` (видна ли вкладка), `id` запланированного кадра и `last` — время прошлого кадра. `last = null` означает «разницы ещё нет».',
        code: `let running = false, hidden = false;
let id = null, last = null;`,
      },
      {
        title: 'Кадр',
        text: 'Считаем `dt`, ограничиваем сверху, обновляем `last`, вызываем колбэк и только потом **перепланируем**, если цикл ещё нужен. Проверка `id === null` защищает от случая, когда колбэк сам вызвал `stop()` и `start()`.',
        code: `const dt = last === null ? 0 : Math.min(t - last, maxDt);
last = t;
onFrame(dt, t);
if (running && !hidden && id === null) schedule();`,
      },
      {
        title: 'Пауза в фоне',
        text: 'Браузер сам не вызывает rAF для скрытой вкладки, но на возврате `t - last` равен минутам. Мы отменяем кадр при скрытии и обнуляем `last` при показе: первый кадр снова с `dt = 0`, а `maxDt` страхует от долгих задач на странице.',
      },
      {
        title: 'Отписка',
        text: '`stop()` обязательно вызывает `caf(id)`: иначе после размонтирования React-компонента колбэк выстрелит ещё раз и тронет уже удалённый DOM. В `useEffect` это `return () => loop.stop()`.',
      },
    ],
    mistakes: [
      'Не обнулять `last` при возобновлении: первый кадр получает огромный `dt`, и объект «телепортируется».',
      'Перепланировать кадр до вызова `onFrame`: если колбэк вызовет `stop()`, отменить уже будет нечего, а старый кадр сработает.',
      'Брать время из `Date.now()` вместо timestamp rAF: у кадров одного такта оно разное, и анимация дрожит.',
      'Забыть отписку в `useEffect`: цикл живёт после размонтирования и утекает.',
    ],
  },
  hints: [
    'Храните `last` отдельно от `id`; `null` в `last` значит «первый кадр, dt = 0».',
    'В `tick` сначала посчитайте `dt`, вызовите `onFrame`, и только потом перепланируйте, если `running && !hidden`.',
    '`setHidden(false)` должен сбросить `last` и, если цикл запущен, запланировать кадр.',
  ],
});

export const perfDemo = playground({
  id: 'anim-perf-demo',
  env: 'react',
  title: 'Заморозка главного потока: transform против left',
  code: `
import { useEffect, useRef } from 'react';

const css = \`
.track { position: relative; height: 40px; border-radius: 20px; background: #ececf3; margin-bottom: 12px; overflow: hidden; }
.ball { position: absolute; top: 4px; left: 4px; width: 32px; height: 32px; border-radius: 50%; }
@keyframes slide { from { transform: translateX(0); } to { transform: translateX(260px); } }
.css { background: #1f9d55; animation: slide 2s ease-in-out infinite alternate; }
.js { background: #e0503a; }
.row { font: 14px system-ui; margin-bottom: 8px; }
button { font: 14px system-ui; padding: 6px 12px; }
\`;

export default function App() {
  const jsBall = useRef(null);

  useEffect(() => {
    let id;
    const start = performance.now();
    const loop = (t) => {
      const p = ((t - start) % 4000) / 2000;
      const x = 4 + 260 * (p <= 1 ? p : 2 - p);
      jsBall.current.style.left = x + 'px';
      id = requestAnimationFrame(loop);
    };
    id = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(id);
  }, []);

  const block = () => {
    const end = performance.now() + 1500;
    while (performance.now() < end) {}
  };

  return (
    <>
      <style>{css}</style>
      <div className="row">Зелёный: CSS-анимация <code>transform</code>. Красный: rAF меняет <code>left</code>.</div>
      <div className="track"><div className="ball css" /></div>
      <div className="track"><div ref={jsBall} className="ball js" /></div>
      <button onClick={block}>Заблокировать главный поток на 1,5 с</button>
      <div className="row" style={{ marginTop: 8 }}>
        Красный шарик замирает вместе со страницей, зелёный (на compositor-потоке) обычно продолжает движение.
      </div>
    </>
  );
}
`,
});
