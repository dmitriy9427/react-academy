import { eventLoop, exercise, predict, quiz } from '../../src/data/types';

const BASIC = `
console.log('start');
setTimeout(() => console.log('timeout'), 0);
Promise.resolve().then(() => console.log('promise'));
queueMicrotask(() => console.log('microtask'));
console.log('end');
`;

export const viz = eventLoop({
  id: 'basic-viz',
  code: BASIC,
  steps: [
    { phase: 'task', stack: ['script'], micro: [], macro: [], out: [], note: 'Весь скрипт — это первая **задача** (макрозадача). Он попадает в call stack.' },
    { phase: 'task', line: 1, stack: ['script', "log('start')"], micro: [], macro: [], out: ['start'], note: 'Синхронный код выполняется сразу.' },
    { phase: 'task',
      line: 2,
      stack: ['script', 'setTimeout'],
      micro: [],
      macro: ['timeout cb'],
      out: ['start'],
      note: '`setTimeout` передаёт таймер браузеру (Web API). Через 0 мс колбэк попадёт в очередь **макрозадач** — но не выполнится, пока стек занят.',
    },
    { phase: 'task', line: 3, stack: ['script', '.then'], micro: ['promise cb'], macro: ['timeout cb'], out: ['start'], note: 'Промис уже выполнен, поэтому колбэк `.then` сразу встаёт в очередь **микрозадач**.' },
    { phase: 'task', line: 4, stack: ['script', 'queueMicrotask'], micro: ['promise cb', 'microtask cb'], macro: ['timeout cb'], out: ['start'], note: '`queueMicrotask` — прямой способ поставить микрозадачу.' },
    { phase: 'task', line: 5, stack: ['script', "log('end')"], micro: ['promise cb', 'microtask cb'], macro: ['timeout cb'], out: ['start', 'end'], note: 'Последняя синхронная строка.' },
    {
      phase: 'micro',
      stack: [],
      micro: ['promise cb', 'microtask cb'],
      macro: ['timeout cb'],
      out: ['start', 'end'],
      note: 'Скрипт закончился, стек пуст. Правило: после каждой макрозадачи event loop выполняет **все** микрозадачи.',
    },
    { phase: 'micro', stack: ['promise cb'], micro: ['microtask cb'], macro: ['timeout cb'], out: ['start', 'end', 'promise'], note: 'Первая микрозадача.' },
    { phase: 'micro', stack: ['microtask cb'], micro: [], macro: ['timeout cb'], out: ['start', 'end', 'promise', 'microtask'], note: 'Вторая микрозадача. Если бы она добавила ещё одну — та тоже выполнилась бы сейчас.' },
    {
      phase: 'render',
      stack: [],
      micro: [],
      macro: ['timeout cb'],
      out: ['start', 'end', 'promise', 'microtask'],
      note: 'Микрозадачи кончились. Здесь браузер **может** отрисовать кадр (rAF → style → layout → paint), если пришло его время; если нет — шаг рендера пропускается.',
    },
    { phase: 'task', stack: ['timeout cb'], micro: [], macro: [], out: ['start', 'end', 'promise', 'microtask', 'timeout'], note: 'Следующая задача — колбэк таймера. После неё снова все микрозадачи (их нет) и, возможно, рендер.' },
  ],
});

export const basic = predict({ id: 'basic-order', level: 'M', code: BASIC, expected: ['start', 'end', 'promise', 'microtask', 'timeout'] });

export const chains = predict({
  id: 'chains',
  level: 'M',
  code: `
Promise.resolve()
  .then(() => console.log(1))
  .then(() => console.log(2));

Promise.resolve()
  .then(() => console.log(3))
  .then(() => console.log(4));
`,
  expected: ['1', '3', '2', '4'],
});

export const asyncAwait = predict({
  id: 'async-await-order',
  level: 'S',
  code: `
async function a() {
  console.log('a1');
  await b();
  console.log('a2');
}
async function b() {
  console.log('b');
}

console.log('s');
a();
setTimeout(() => console.log('t'));
Promise.resolve().then(() => console.log('p'));
console.log('e');
`,
  expected: ['s', 'a1', 'b', 'e', 'a2', 'p', 't'],
});

export const nested = predict({
  id: 'nested',
  level: 'S',
  code: `
setTimeout(() => console.log('t1'), 0);
setTimeout(() => {
  console.log('t2');
  Promise.resolve().then(() => console.log('p в t2'));
}, 0);
setTimeout(() => console.log('t3'), 0);

Promise.resolve().then(() => {
  console.log('p1');
  setTimeout(() => console.log('t из p1'), 0);
  Promise.resolve().then(() => console.log('p2'));
});
`,
  expected: ['p1', 'p2', 't1', 't2', 'p в t2', 't3', 't из p1'],
});

export const starvation = quiz({
  id: 'starvation',
  question: 'Микрозадача в бесконечном цикле добавляет новую микрозадачу. Что произойдёт со страницей?',
  code: `
function loop() {
  Promise.resolve().then(loop);
}
loop();
`,
  options: [
    { text: 'Ничего страшного: микрозадачи асинхронные', explain: 'Асинхронные — не значит «не блокируют». Очередь микрозадач опустошается полностью перед рендером.' },
    { text: 'Страница зависнет: рендер и макрозадачи никогда не получат управление', correct: true, explain: 'Event loop не уйдёт дальше, пока очередь микрозадач не пуста. С `setTimeout(loop)` вместо промиса страница бы жила: между макрозадачами есть рендер.' },
    { text: 'Браузер выбросит RangeError: Maximum call stack', explain: 'Стек не растёт — каждая микрозадача выполняется на пустом стеке. Поэтому и нет защитной ошибки.' },
  ],
});

export const rafQuiz = quiz({
  id: 'raf',
  question: 'Когда выполняется колбэк `requestAnimationFrame`?',
  options: [
    { text: 'Перед следующей отрисовкой кадра, после микрозадач', correct: true, explain: 'rAF — часть шага рендеринга. Это правильное место для чтения и изменения DOM ради анимации: изменения попадут ровно в ближайший кадр.' },
    { text: 'Сразу, как микрозадача', explain: 'Нет, rAF ждёт кадра — примерно раз в 16 мс при 60 Гц.' },
    { text: 'Как `setTimeout(fn, 16)`', explain: 'setTimeout не синхронизирован с кадрами: колбэк может сработать посреди кадра, и анимация будет дёргаться. А в фоновой вкладке rAF вообще не вызывается.' },
  ],
});

export const chunks = exercise({
  id: 'process-in-chunks',
  title: 'Не блокируй главный поток',
  level: 'S',
  starter: `
// processInChunks(items, fn, chunkSize) обрабатывает массив кусками по chunkSize.
// Между кусками нужно отдать управление event loop (чтобы браузер успел
// обработать клики и отрисовать кадр). Первый кусок — сразу.
// Возвращает промис, который выполнится после обработки всех элементов.
async function processInChunks(items, fn, chunkSize) {
  for (const item of items) fn(item);
}
`,
  solution: `
const yieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));

async function processInChunks(items, fn, chunkSize) {
  for (let i = 0; i < items.length; i += chunkSize) {
    if (i > 0) await yieldToMain();
    for (const item of items.slice(i, i + chunkSize)) fn(item);
  }
}
`,
  tests: `
describe('processInChunks', () => {
  it('обрабатывает всё', async () => {
    const out = [];
    await processInChunks([1, 2, 3, 4, 5], (x) => out.push(x * 2), 2);
    expect(out).toEqual([2, 4, 6, 8, 10]);
  });
  it('отдаёт управление между кусками', async () => {
    const order = [];
    setTimeout(() => order.push('timer'), 0);
    await processInChunks([1, 2, 3, 4], (x) => order.push(x), 2);
    expect(order).toEqual([1, 2, 'timer', 3, 4]);
  });
  it('один кусок — без лишней отдачи управления в конце', async () => {
    const order = [];
    setTimeout(() => order.push('timer'), 0);
    await processInChunks([1, 2], (x) => order.push(x), 2);
    expect(order).toEqual([1, 2]);
  });
  it('микрозадачи не помогают: нужна макрозадача', async () => {
    const order = [];
    setTimeout(() => order.push('timer'), 0);
    await processInChunks([1, 2, 3, 4, 5, 6], (x) => order.push(x), 2);
    expect(order.indexOf('timer')).toBe(2);
  });
});
`,
  hints: [
    '`await Promise.resolve()` не поможет: это микрозадача, а браузеру нужна передышка между **макро**задачами.',
    'Сделай хелпер `yieldToMain = () => new Promise(r => setTimeout(r, 0))` и жди его между кусками. В современных браузерах для этого есть `scheduler.yield()`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему цикл целиком — плохо', text: 'Пока идёт `for`, стек не пуст, и event loop не может взять ни клик, ни таймер, ни кадр. 100 000 элементов по 0,01 мс — это 1 секунда «мёртвой» страницы: одна долгая задача.' },
      { title: 'Как отдать управление', text: 'Нужно **закончить текущую задачу** и продолжить в следующей. `await` промиса, который выполнится по таймеру, делает именно это: функция приостанавливается, стек пустеет, event loop берёт следующие задачи (в том числе таймер теста), а потом наш таймер продолжит функцию.', code: 'const yieldToMain = () => new Promise((resolve) => setTimeout(resolve, 0));' },
      { title: 'Куски', text: 'Идём по индексу шагом `chunkSize`. Перед каждым куском, кроме первого, отдаём управление — первый кусок по условию выполняется сразу.', code: 'for (let i = 0; i < items.length; i += chunkSize) {\n  if (i > 0) await yieldToMain();\n  for (const item of items.slice(i, i + chunkSize)) fn(item);\n}' },
      { title: 'Что проверяет тест', text: 'Таймер `timer` поставлен **до** вызова. После первого куска наш `setTimeout` встаёт в очередь таймеров **после** него, поэтому `timer` выполнится между первым и вторым куском. С `await Promise.resolve()` все куски прошли бы в микрозадачах одной задачи, и `timer` оказался бы в конце.' },
    ],
    mistakes: [
      '`await Promise.resolve()` или `queueMicrotask` между кусками: это микрозадачи, их event loop выполняет все подряд, не отдавая управление.',
      'Ставить `setTimeout` на каждый элемент: отдача управления стоит минимум одного оборота цикла (а при вложенности таймеров — от 4 мс), 10 000 элементов растянутся на десятки секунд.',
      'Забыть вернуть промис или `await` внутри: вызывающий код не узнает, когда обработка закончилась.',
    ],
  },
});

export const awaitTicks = predict({
  id: 'await-ticks',
  title: 'Сколько тиков стоит return промиса',
  level: 'S',
  code: `
async function value() {
  return 1;
}
async function promise() {
  return Promise.resolve(2);
}

promise().then(() => console.log('promise'));
value().then(() => console.log('value'));
Promise.resolve()
  .then(() => console.log('tick 1'))
  .then(() => console.log('tick 2'))
  .then(() => console.log('tick 3'));
`,
  expected: ['value', 'tick 1', 'tick 2', 'promise', 'tick 3'],
});

const RENDER = `
console.log('sync');
setTimeout(() => console.log('timeout'), 0);
requestAnimationFrame(() => {
  console.log('raf');
  Promise.resolve().then(() => console.log('micro в raf'));
});
Promise.resolve().then(() => console.log('promise'));
`;

export const renderViz = eventLoop({
  id: 'render-viz',
  code: RENDER,
  steps: [
    { phase: 'task', stack: ['script'], micro: [], macro: [], raf: [], out: [], note: 'Скрипт — первая задача. Колонка **rAF** — отдельная очередь шага рендера: не макро- и не микрозадачи.' },
    { phase: 'task', line: 1, stack: ['script', "log('sync')"], micro: [], macro: [], raf: [], out: ['sync'], note: 'Синхронный вывод.' },
    { phase: 'task', line: 2, stack: ['script', 'setTimeout'], micro: [], macro: ['timeout cb'], raf: [], out: ['sync'], note: 'Таймер на 0 мс: колбэк попадёт в очередь задач, когда таймер истечёт (почти сразу).' },
    { phase: 'task', line: 3, stack: ['script', 'requestAnimationFrame'], micro: [], macro: ['timeout cb'], raf: ['raf cb'], out: ['sync'], note: '`requestAnimationFrame` просит: «вызови перед **следующей отрисовкой**». Когда она будет, зависит от того, где мы внутри кадра (при 60 Гц кадр — каждые ~16,7 мс).' },
    { phase: 'task', line: 7, stack: ['script', '.then'], micro: ['promise cb'], macro: ['timeout cb'], raf: ['raf cb'], out: ['sync'], note: 'Промис уже выполнен — колбэк сразу в микрозадачи.' },
    { phase: 'micro', stack: ['promise cb'], micro: [], macro: ['timeout cb'], raf: ['raf cb'], out: ['sync', 'promise'], note: 'Скрипт закончился → все микрозадачи. `promise` всегда раньше и таймера, и rAF.' },
    { phase: 'task', stack: ['timeout cb'], micro: [], macro: [], raf: ['raf cb'], out: ['sync', 'promise', 'timeout'], note: 'Здесь развилка. Если время кадра ещё **не пришло** (частый случай) — цикл берёт следующую задачу, таймер. Если кадр как раз подошёл — сначала был бы рендер, и `raf` напечатался бы раньше `timeout`. Порядок `timeout`/`raf` **не гарантирован**.' },
    { phase: 'render', stack: ['raf cb'], micro: [], macro: [], raf: [], out: ['sync', 'promise', 'timeout', 'raf'], note: 'Пришло время кадра: шаг рендера. Сначала колбэки rAF, потом style → layout → paint.' },
    { phase: 'render', stack: [], micro: ['micro в raf'], macro: [], raf: [], out: ['sync', 'promise', 'timeout', 'raf'], note: 'Колбэк rAF поставил микрозадачу. Она выполнится **сразу после этого колбэка** — до следующего колбэка rAF и до отрисовки.' },
    { phase: 'render', stack: ['micro в raf'], micro: [], macro: [], raf: [], out: ['sync', 'promise', 'timeout', 'raf', 'micro в raf'], note: 'Микрозадача выполнена, дальше браузер считает стили, раскладку и рисует кадр.' },
    { phase: 'idle', stack: [], micro: [], macro: [], raf: [], out: ['sync', 'promise', 'timeout', 'raf', 'micro в raf'], note: 'Очереди пусты — поток ждёт новых задач (клик, сеть, таймер).' },
  ],
});

export const renderStepPredict = quiz({
  id: 'render-step-predict',
  level: 'S',
  question: 'Код выполнен в браузере в обычной вкладке. Какие порядки вывода **возможны**? Отметь все.',
  code: RENDER,
  options: [
    { text: '`sync, promise, timeout, raf, micro в raf`', correct: true, explain: 'Частый случай: время кадра ещё не пришло, цикл сначала берёт задачу таймера.' },
    { text: '`sync, promise, raf, micro в raf, timeout`', correct: true, explain: 'Тоже возможно: если скрипт закончился прямо перед кадром, шаг рендера будет раньше задачи таймера. Поэтому на собеседовании правильный ответ — «зависит от момента кадра».' },
    { text: '`sync, raf, promise, timeout, micro в raf`', explain: 'Микрозадачи выполняются **все** сразу после задачи скрипта — до любого рендера. `promise` не может оказаться после `raf`.' },
    { text: '`sync, promise, raf, timeout, micro в raf`', explain: 'Микрозадача из колбэка rAF выполняется сразу после этого колбэка, задача таймера не может вклиниться между ними.' },
  ],
});

export const freezeBug = exercise({
  id: 'freeze-bug',
  title: 'waitFor вешает страницу',
  level: 'M',
  kind: 'bug',
  starter: `
// waitFor(check, { timeout, interval }) — ждёт, пока check() вернёт true, проверяя его
// каждые interval мс. Возвращает промис: resolve, когда условие выполнилось; reject(Error('timeout')),
// если за timeout мс не выполнилось.
// Баг: условие выставляет таймер, но waitFor его «не видит» и падает по таймауту, а страница
// всё это время не отвечает на клики. Почини.
function waitFor(check, { timeout = 1000, interval = 10 } = {}) {
  const deadline = Date.now() + timeout;
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (check()) return resolve();
      if (Date.now() > deadline) return reject(new Error('timeout'));
      Promise.resolve().then(tick);
    };
    tick();
  });
}
`,
  solution: `
function waitFor(check, { timeout = 1000, interval = 10 } = {}) {
  const deadline = Date.now() + timeout;
  return new Promise((resolve, reject) => {
    const tick = () => {
      if (check()) return resolve();
      if (Date.now() > deadline) return reject(new Error('timeout'));
      setTimeout(tick, interval);
    };
    tick();
  });
}
`,
  tests: `
describe('waitFor', () => {
  it('дожидается условия, которое выставляет таймер', async () => {
    let ready = false;
    setTimeout(() => (ready = true), 20);
    await expect(waitFor(() => ready, { timeout: 150 })).resolves.toBeUndefined();
  });
  it('не держит поток: другие задачи успевают выполниться', async () => {
    const order = [];
    let ready = false;
    setTimeout(() => order.push('click'), 0);
    setTimeout(() => (ready = true), 30);
    await waitFor(() => ready, { timeout: 150 });
    order.push('done');
    expect(order).toEqual(['click', 'done']);
  });
  it('проверяет условие не чаще, чем раз в interval', async () => {
    let calls = 0;
    let ready = false;
    setTimeout(() => (ready = true), 50);
    await waitFor(() => (calls++, ready), { timeout: 150, interval: 10 });
    expect(calls).toBeLessThan(10);
  });
  it('условие уже выполнено — сразу resolve, один вызов', async () => {
    let calls = 0;
    await waitFor(() => (calls++, true));
    expect(calls).toBe(1);
  });
  it('условие так и не выполнилось — reject по таймауту', async () => {
    await expect(waitFor(() => false, { timeout: 30 })).rejects.toThrow('timeout');
  });
});
`,
  hints: [
    'Куда попадает `Promise.resolve().then(tick)`? В микрозадачи. Когда event loop вернётся к таймерам, если каждая микрозадача ставит новую?',
    'Следующую проверку нужно отложить **задачей**, а не микрозадачей — и заодно с паузой `interval`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему таймер «не срабатывает»', text: '`tick` ставит следующий `tick` микрозадачей. Event loop не возьмёт следующую задачу, пока очередь микрозадач не пуста, а она не пустеет никогда: каждая проверка добавляет новую. Таймер, который должен выставить `ready = true`, стоит в очереди задач и ждёт. Через `timeout` мс `Date.now()` превышает срок — reject, хотя условие выполнилось бы через 20 мс.' },
      { title: 'Почему страница висит', text: 'Все эти мс поток занят: клики, рендер, сеть — это задачи и шаг рендера, а до них очередь не доходит. Цикл микрозадач блокирует так же, как `while (true)`, только без ошибки переполнения стека: каждая микрозадача выполняется на пустом стеке.' },
      { title: 'Исправление', text: 'Следующую проверку ставим **задачей** с паузой `interval`. Между проверками event loop успевает выполнить таймеры, клики и отрисовать кадр.', code: 'setTimeout(tick, interval);' },
      { title: 'Что проверяют тесты', text: 'Условие из таймера дожидается; «клик» (таймер на 0) выполняется раньше конца ожидания; проверок мало (раз в `interval`, а не сотни тысяч); уже выполненное условие — один вызов; таймаут по-прежнему работает.' },
    ],
    mistakes: [
      'Заменить на `queueMicrotask(tick)` или `await null` в цикле — это те же микрозадачи.',
      '`setTimeout(tick, 0)` без паузы: страница не висит, но `check` вызывается сотни раз в секунду и зря грузит процессор.',
      'Переписать на `while (!check()) {}` — синхронный цикл, вешает ещё надёжнее: таймер, выставляющий флаг, не выполнится никогда.',
    ],
  },
});

export const orderSimulator = exercise({
  id: 'order-simulator',
  title: 'Свой event loop',
  level: 'S',
  starter: `
// createEventLoop(frameMs = 16) — модель event loop с виртуальным временем (настоящих таймеров нет).
// Возвращает объект:
//   now()                      — текущее виртуальное время, мс (в начале 0);
//   setTimeout(fn, delay = 0)  — задача на момент now() + delay;
//   queueMicrotask(fn)         — микрозадача;
//   requestAnimationFrame(fn)  — колбэк шага рендера;
//   run(main)                  — выполнить main как первую задачу и крутить цикл, пока есть таймеры или rAF.
// Правила:
// 1. После КАЖДОЙ задачи (main, колбэк таймера) и после КАЖДОГО колбэка rAF выполняются все микрозадачи,
//    включая добавленные по ходу.
// 2. Кадры бывают в моменты, кратные frameMs. Первый rAF (когда очередь rAF пуста) назначает кадр на
//    ближайший такой момент СТРОГО больше now(). В кадре выполняются колбэки, которые были в очереди
//    к его началу; rAF, запрошенный внутри кадра, — в следующем кадре.
// 3. Порядок: если есть rAF и время кадра пришло — сначала кадр; иначе — готовый таймер с самым ранним
//    сроком (при равенстве — кто раньше поставлен); иначе время перематывается к ближайшему событию.
function createEventLoop(frameMs = 16) {
  return {
    now: () => 0,
    setTimeout(fn, delay = 0) {},
    queueMicrotask(fn) {},
    requestAnimationFrame(fn) {},
    run(main) {
      main();
    },
  };
}
`,
  solution: `
function createEventLoop(frameMs = 16) {
  let now = 0;
  const timers = [];
  const micro = [];
  let rafs = [];
  let nextFrame = 0;

  const drain = () => {
    while (micro.length > 0) micro.shift()();
  };
  const runTask = (fn) => {
    fn();
    drain();
  };

  return {
    now: () => now,
    setTimeout(fn, delay = 0) {
      timers.push({ fn, at: now + Math.max(0, delay) });
    },
    queueMicrotask(fn) {
      micro.push(fn);
    },
    requestAnimationFrame(fn) {
      if (rafs.length === 0) nextFrame = (Math.floor(now / frameMs) + 1) * frameMs;
      rafs.push(fn);
    },
    run(main) {
      runTask(main);
      while (timers.length > 0 || rafs.length > 0) {
        if (rafs.length > 0 && now >= nextFrame) {
          const frame = rafs;
          rafs = [];
          for (const fn of frame) runTask(fn);
          continue;
        }
        timers.sort((a, b) => a.at - b.at);
        if (timers.length > 0 && timers[0].at <= now) {
          runTask(timers.shift().fn);
          continue;
        }
        const next = [];
        if (timers.length > 0) next.push(timers[0].at);
        if (rafs.length > 0) next.push(nextFrame);
        now = Math.min(...next);
      }
    },
  };
}
`,
  tests: `
const setup = () => {
  const loop = createEventLoop();
  const log = [];
  return { loop, log, L: (x) => () => log.push(x) };
};

describe('createEventLoop', () => {
  it('синхронный код, потом микрозадачи, потом таймер', () => {
    const { loop, log, L } = setup();
    loop.run(() => {
      log.push('start');
      loop.setTimeout(L('timeout'));
      loop.queueMicrotask(L('micro'));
      log.push('end');
    });
    expect(log).toEqual(['start', 'end', 'micro', 'timeout']);
  });
  it('микрозадача из микрозадачи — в том же опустошении очереди', () => {
    const { loop, log, L } = setup();
    loop.run(() => {
      loop.setTimeout(L('timeout'));
      loop.queueMicrotask(() => {
        log.push('m1');
        loop.queueMicrotask(L('m2'));
      });
    });
    expect(log).toEqual(['m1', 'm2', 'timeout']);
  });
  it('после каждого таймера — его микрозадачи', () => {
    const { loop, log, L } = setup();
    loop.run(() => {
      loop.setTimeout(() => {
        log.push('t1');
        loop.queueMicrotask(L('m в t1'));
      });
      loop.setTimeout(L('t2'));
    });
    expect(log).toEqual(['t1', 'm в t1', 't2']);
  });
  it('таймеры по сроку, при равенстве — по порядку постановки; время перематывается', () => {
    const { loop, log } = setup();
    const at = (x) => () => log.push(x + '@' + loop.now());
    loop.run(() => {
      loop.setTimeout(at('c'), 30);
      loop.setTimeout(at('a'), 10);
      loop.setTimeout(at('b'), 10);
    });
    expect(log).toEqual(['a@10', 'b@10', 'c@30']);
  });
  it('таймер из таймера считается от текущего времени', () => {
    const { loop, log } = setup();
    loop.run(() => {
      loop.setTimeout(() => loop.setTimeout(() => log.push(loop.now()), 5), 10);
    });
    expect(log).toEqual([15]);
  });
  it('rAF — в момент кадра, после таймера на 0', () => {
    const { loop, log } = setup();
    loop.run(() => {
      loop.requestAnimationFrame(() => log.push('raf@' + loop.now()));
      loop.setTimeout(() => log.push('t@' + loop.now()));
    });
    expect(log).toEqual(['t@0', 'raf@16']);
  });
  it('микрозадача из rAF — до следующего колбэка rAF', () => {
    const { loop, log, L } = setup();
    loop.run(() => {
      loop.requestAnimationFrame(() => {
        log.push('raf1');
        loop.queueMicrotask(L('m'));
      });
      loop.requestAnimationFrame(L('raf2'));
    });
    expect(log).toEqual(['raf1', 'm', 'raf2']);
  });
  it('rAF внутри rAF — в следующем кадре', () => {
    const { loop, log } = setup();
    loop.run(() => {
      loop.requestAnimationFrame(() => {
        log.push('f1@' + loop.now());
        loop.requestAnimationFrame(() => log.push('f2@' + loop.now()));
      });
    });
    expect(log).toEqual(['f1@16', 'f2@32']);
  });
  it('кадр и таймер в один момент — сначала кадр; кадр после долгого таймера — ближайший кратный', () => {
    const { loop, log } = setup();
    const at = (x) => () => log.push(x + '@' + loop.now());
    loop.run(() => {
      loop.setTimeout(at('t16'), 16);
      loop.requestAnimationFrame(at('raf'));
      loop.setTimeout(() => loop.requestAnimationFrame(at('late')), 40);
    });
    expect(log).toEqual(['raf@16', 't16@16', 'late@48']);
  });
  it('таймер раньше кадра — время сначала перематывается к таймеру', () => {
    const { loop, log } = setup();
    const at = (x) => () => log.push(x + '@' + loop.now());
    loop.run(() => {
      loop.requestAnimationFrame(at('raf'));
      loop.setTimeout(at('t5'), 5);
    });
    expect(log).toEqual(['t5@5', 'raf@16']);
  });
  it('свой frameMs', () => {
    const loop = createEventLoop(10);
    const log = [];
    loop.run(() => loop.requestAnimationFrame(() => log.push(loop.now())));
    expect(log).toEqual([10]);
  });
});
`,
  hints: [
    'Состояние: `now`, массив таймеров `{ fn, at }`, массив микрозадач, массив rAF и время следующего кадра.',
    'Опустошение микрозадач — `while (micro.length) micro.shift()()`: так микрозадачи, добавленные по ходу, тоже выполнятся. Оберни это в `runTask(fn)`: выполнить `fn`, потом опустошить.',
    'В кадре сначала забери очередь rAF в локальную переменную и замени пустым массивом: всё, что запросят внутри кадра, попадёт в новый массив — то есть в следующий кадр.',
    'Главный цикл: `while (timers.length || rafs.length)` — проверь кадр, потом готовый таймер, иначе `now = min(срок ближайшего таймера, время кадра)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Состояние модели', text: 'Виртуальное время `now`, очередь таймеров (каждый — функция и абсолютный срок `at`), очередь микрозадач, очередь rAF и `nextFrame` — когда будет кадр.', code: 'let now = 0;\\nconst timers = [];\\nconst micro = [];\\nlet rafs = [];\\nlet nextFrame = 0;' },
      { title: 'Задача = код + все микрозадачи', text: 'Правило 1 одной функцией. `while` с `shift` выполняет и те микрозадачи, что добавились во время опустошения, — так в браузере и голодает рендер.', code: 'const drain = () => {\\n  while (micro.length > 0) micro.shift()();\\n};\\nconst runTask = (fn) => {\\n  fn();\\n  drain();\\n};' },
      { title: 'Постановка в очереди', text: 'Таймер получает абсолютный срок `now + delay` — поэтому таймер из таймера считается от текущего времени. Кадр назначается только первым rAF: ближайшее кратное `frameMs`, строго больше `now` (в кадре 16 новый rAF даст 32).', code: 'requestAnimationFrame(fn) {\\n  if (rafs.length === 0) nextFrame = (Math.floor(now / frameMs) + 1) * frameMs;\\n  rafs.push(fn);\\n}' },
      { title: 'Кадр', text: 'Берём очередь целиком и подменяем пустой: rAF, запрошенные внутри кадра, лягут в новую очередь и `requestAnimationFrame` назначит им следующий кадр. Каждый колбэк — через `runTask`: микрозадачи из колбэка выполняются до следующего колбэка.', code: 'const frame = rafs;\\nrafs = [];\\nfor (const fn of frame) runTask(fn);' },
      { title: 'Главный цикл', text: 'Порядок проверок задаёт приоритет: кадр (если пришло время), готовый таймер (сортировка по `at`; `sort` стабилен с ES2019, а таймеры добавляются в конец по порядку, поэтому при равных сроках порядок постановки сохраняется сам), иначе перемотка времени к ближайшему событию. Цикл кончается, когда нет ни таймеров, ни rAF — микрозадачи к этому моменту всегда опустошены.' },
    ],
    mistakes: [
      'Опустошать микрозадачи `for (const m of micro)` по снимку — микрозадачи, добавленные по ходу, уйдут на следующий раз.',
      'Выполнять микрозадачи один раз после всего кадра, а не после каждого колбэка rAF.',
      'Перебирать очередь rAF, в которую тут же добавляются новые колбэки, — бесконечная анимация зациклит кадр.',
      'Считать `delay` от нуля, а не от `now`.',
    ],
  },
});
