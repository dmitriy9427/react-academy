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
    { stack: ['script'], micro: [], macro: [], out: [], note: 'Весь скрипт — это первая **макрозадача**. Он попадает в call stack.' },
    { line: 1, stack: ['script', "log('start')"], micro: [], macro: [], out: ['start'], note: 'Синхронный код выполняется сразу.' },
    {
      line: 2,
      stack: ['script', 'setTimeout'],
      micro: [],
      macro: ['timeout cb'],
      out: ['start'],
      note: '`setTimeout` передаёт таймер браузеру (Web API). Через 0 мс колбэк попадёт в очередь **макрозадач** — но не выполнится, пока стек занят.',
    },
    { line: 3, stack: ['script', '.then'], micro: ['promise cb'], macro: ['timeout cb'], out: ['start'], note: 'Промис уже выполнен, поэтому колбэк `.then` сразу встаёт в очередь **микрозадач**.' },
    { line: 4, stack: ['script', 'queueMicrotask'], micro: ['promise cb', 'microtask cb'], macro: ['timeout cb'], out: ['start'], note: '`queueMicrotask` — прямой способ поставить микрозадачу.' },
    { line: 5, stack: ['script', "log('end')"], micro: ['promise cb', 'microtask cb'], macro: ['timeout cb'], out: ['start', 'end'], note: 'Последняя синхронная строка.' },
    {
      stack: [],
      micro: ['promise cb', 'microtask cb'],
      macro: ['timeout cb'],
      out: ['start', 'end'],
      note: 'Скрипт закончился, стек пуст. Правило: после каждой макрозадачи event loop выполняет **все** микрозадачи.',
    },
    { stack: ['promise cb'], micro: ['microtask cb'], macro: ['timeout cb'], out: ['start', 'end', 'promise'], note: 'Первая микрозадача.' },
    { stack: ['microtask cb'], micro: [], macro: ['timeout cb'], out: ['start', 'end', 'promise', 'microtask'], note: 'Вторая микрозадача. Если бы она добавила ещё одну — та тоже выполнилась бы сейчас.' },
    {
      stack: [],
      micro: [],
      macro: ['timeout cb'],
      out: ['start', 'end', 'promise', 'microtask'],
      note: 'Микрозадачи кончились. Здесь браузер может **отрисовать кадр** (rAF → style → layout → paint).',
    },
    { stack: ['timeout cb'], micro: [], macro: [], out: ['start', 'end', 'promise', 'microtask', 'timeout'], note: 'Следующая макрозадача — колбэк таймера.' },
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
});
