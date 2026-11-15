import { exercise, predict, quiz } from '../../src/data/types';

// 🔮 Сборник «что выведет код». Каждый expected сверен запуском в Node 24 и автотестом в песочнице.

export const pSyncOrder = predict({
  id: 'puzzle-sync-order',
  title: "Синхронный код и функции",
  level: 'J',
  code: `
function a() { console.log('a'); b(); console.log('a-конец'); }
function b() { console.log('b'); }
console.log('старт');
a();
console.log('финиш');
`,
  expected: ['старт', 'a', 'b', 'a-конец', 'финиш'],
});

export const pTimeoutZero = predict({
  id: 'puzzle-timeout-zero',
  title: "setTimeout с нулём",
  level: 'J',
  code: `
console.log('A');
setTimeout(() => console.log('B'), 0);
console.log('C');
`,
  expected: ['A', 'C', 'B'],
});

export const pMicroVsMacro = predict({
  id: 'puzzle-micro-vs-macro',
  title: "Микрозадача против макрозадачи",
  level: 'J',
  code: `
setTimeout(() => console.log('таймер'), 0);
Promise.resolve().then(() => console.log('промис'));
console.log('синхронно');
`,
  expected: ['синхронно', 'промис', 'таймер'],
});

export const pThenChain = predict({
  id: 'puzzle-then-chain',
  title: "Цепочка then",
  level: 'M',
  code: `
Promise.resolve()
  .then(() => console.log(1))
  .then(() => console.log(2))
  .then(() => console.log(3));
Promise.resolve()
  .then(() => console.log('a'))
  .then(() => console.log('b'));
`,
  expected: ['1', 'a', '2', 'b', '3'],
});

export const pExecutorSync = predict({
  id: 'puzzle-executor-sync',
  title: "Исполнитель промиса — синхронный",
  level: 'M',
  code: `
console.log(1);
const p = new Promise((resolve) => {
  console.log(2);
  resolve(3);
  console.log(4);
});
p.then((v) => console.log(v));
console.log(5);
`,
  expected: ['1', '2', '4', '5', '3'],
});

export const pAsyncBasic = predict({
  id: 'puzzle-async-basic',
  title: "async-функция до первого await",
  level: 'M',
  code: `
async function f() {
  console.log('f1');
  await null;
  console.log('f2');
}
console.log('s1');
f();
console.log('s2');
`,
  expected: ['s1', 'f1', 's2', 'f2'],
});

export const pTwoAsyncs = predict({
  id: 'puzzle-two-asyncs',
  title: "Две async-функции",
  level: 'M',
  code: `
async function a() {
  console.log('a1');
  await b();
  console.log('a2');
}
async function b() {
  console.log('b1');
}
a();
Promise.resolve().then(() => console.log('p1')).then(() => console.log('p2'));
console.log('sync');
`,
  expected: ['a1', 'b1', 'sync', 'a2', 'p1', 'p2'],
});

export const pTimersOrder = predict({
  id: 'puzzle-timers-order',
  title: "Порядок таймеров",
  level: 'M',
  code: `
setTimeout(() => console.log('t100'), 100);
setTimeout(() => console.log('t0'), 0);
setTimeout(() => console.log('t50'), 50);
setTimeout(() => console.log('t0-second'), 0);
console.log('sync');
`,
  expected: ['sync', 't0', 't0-second', 't50', 't100'],
});

export const pMicroInMacro = predict({
  id: 'puzzle-micro-in-macro',
  title: "Микрозадачи между макрозадачами",
  level: 'M',
  code: `
setTimeout(() => {
  console.log('T1');
  Promise.resolve().then(() => console.log('T1-микро'));
}, 0);
setTimeout(() => console.log('T2'), 0);
Promise.resolve().then(() => console.log('M1'));
`,
  expected: ['M1', 'T1', 'T1-микро', 'T2'],
});

export const pMicroSpawnsMicro = predict({
  id: 'puzzle-micro-spawns-micro',
  title: "Микрозадача рождает микрозадачу",
  level: 'M',
  code: `
setTimeout(() => console.log('таймер'), 0);
Promise.resolve().then(() => {
  console.log('M1');
  Promise.resolve().then(() => console.log('M2'));
});
Promise.resolve().then(() => console.log('M3'));
`,
  expected: ['M1', 'M3', 'M2', 'таймер'],
});

export const pFinallyOrder = predict({
  id: 'puzzle-finally-order',
  title: "finally пропускает значение",
  level: 'M',
  code: `
Promise.resolve('x')
  .finally(() => console.log('finally'))
  .then((v) => console.log('then', v));
console.log('sync');
`,
  expected: ['sync', 'finally', 'then x'],
});

export const pCatchRecover = predict({
  id: 'puzzle-catch-recover',
  title: "Ошибка и восстановление",
  level: 'M',
  code: `
Promise.reject(new Error('boom'))
  .then(() => console.log('не выполнится'))
  .catch((e) => { console.log('catch', e.message); return 'ок'; })
  .then((v) => console.log('then', v));
`,
  expected: ['catch boom', 'then ок'],
});

export const pReturnPromiseThen = predict({
  id: 'puzzle-return-promise-then',
  title: "then возвращает промис — лишние тики",
  level: 'S',
  code: `
Promise.resolve().then(() => {
  console.log('A1');
  return Promise.resolve('A');
}).then(() => console.log('A2'));

Promise.resolve()
  .then(() => console.log('B1'))
  .then(() => console.log('B2'))
  .then(() => console.log('B3'));
`,
  expected: ['A1', 'B1', 'B2', 'B3', 'A2'],
});

export const pAwaitLoop = predict({
  id: 'puzzle-await-loop',
  title: "await в цикле и параллельная цепочка",
  level: 'S',
  code: `
async function run() {
  for (let i = 0; i < 3; i++) {
    await null;
    console.log('loop', i);
  }
}
run();
Promise.resolve().then(() => console.log('x0')).then(() => console.log('x1')).then(() => console.log('x2'));
`,
  expected: ['loop 0', 'x0', 'loop 1', 'x1', 'loop 2', 'x2'],
});

export const pVarTimeout = predict({
  id: 'puzzle-var-timeout',
  title: "var и let в таймерах",
  level: 'M',
  code: `
for (var i = 0; i < 3; i++) setTimeout(() => console.log('var', i), 0);
for (let j = 0; j < 3; j++) setTimeout(() => console.log('let', j), 0);
`,
  expected: ['var 3', 'var 3', 'var 3', 'let 0', 'let 1', 'let 2'],
});

export const pThisTimeout = predict({
  id: 'puzzle-this-timeout',
  title: "this в таймерах",
  level: 'S',
  code: `
const obj = {
  name: 'obj',
  regular() { setTimeout(function () { console.log('function', this === obj); }, 0); },
  arrow() { setTimeout(() => console.log('arrow', this === obj), 0); },
};
obj.regular();
obj.arrow();
`,
  expected: ['function false', 'arrow true'],
});

export const pRejectionAsync = predict({
  id: 'puzzle-rejection-async',
  title: "Ошибка внутри async и try/catch",
  level: 'S',
  code: `
async function f() { throw new Error('f'); }
try {
  const p = f();
  console.log('после f()');
  p.catch((e) => console.log('catch', e.message));
} catch (e) {
  console.log('поймали синхронно');
}
console.log('конец');
`,
  expected: ['после f()', 'конец', 'catch f'],
});

export const pAllMix = predict({
  id: 'puzzle-all-mix',
  title: "Всё вместе",
  level: 'S',
  code: `
console.log('1');
setTimeout(() => console.log('2'), 0);
(async () => {
  console.log('3');
  await Promise.resolve();
  console.log('4');
  setTimeout(() => console.log('5'), 0);
})();
new Promise((res) => { console.log('6'); res(); }).then(() => console.log('7'));
console.log('8');
`,
  expected: ['1', '3', '6', '8', '4', '7', '2', '5'],
});

export const reasoningQuiz = quiz({
  id: 'puzzle-reasoning-quiz',
  level: 'M',
  question: 'Вы решаете задачу «что выведет код» вслух и не уверены в порядке двух промисов. Что делать?',
  options: [
    { text: 'Выбрать то, что «кажется логичным», и не объяснять ход мысли', explain: 'Интервьюеру важен не ответ, а метод. Молчаливая догадка выглядит как «не понимаю».' },
    {
      text: 'Выписать стек, очередь микрозадач и очередь макрозадач, прогнать код по шагам и назвать место, в котором сомневаетесь',
      correct: true,
      explain: 'Метод виден, а честно названное сомнение («тут зависит от того, сколько тиков уходит на возврат промиса») ценится выше уверенной ошибки.',
    },
    { text: 'Сказать, что в реальном коде так никто не пишет, и отказаться отвечать', explain: 'Это может быть правдой, но задача проверяет модель «стек + две очереди». Откажетесь — модели не покажете.' },
  ],
});

export const createLoop = exercise({
  id: 'puzzle-create-loop',
  title: '🔧 Свой мини event loop',
  level: 'S',
  starter: `
// Сделай мини-модель цикла событий на виртуальном времени.
// createLoop() возвращает объект с тремя методами:
//   queueMicrotask(fn)  — поставить fn в очередь микрозадач;
//   setTimeout(fn, ms)  — поставить fn в макрозадачи; ms по умолчанию 0; ms считается от «текущего виртуального времени»;
//   run()               — запустить цикл: 1) выполнить ВСЕ микрозадачи (в том числе рождённые по ходу);
//                          2) пока есть таймеры: взять тот, у кого срок раньше всех (при равенстве — кто поставлен раньше),
//                          сдвинуть виртуальное время на его срок, выполнить, затем снова выполнить все микрозадачи.
function createLoop() {
  return {
    queueMicrotask(fn) {},
    setTimeout(fn, ms = 0) {},
    run() {},
  };
}
`,
  solution: `
function createLoop() {
  const micro = [];
  const timers = [];
  let now = 0;
  let seq = 0;

  function drain() {
    while (micro.length > 0) micro.shift()();
  }

  return {
    queueMicrotask(fn) {
      micro.push(fn);
    },
    setTimeout(fn, ms = 0) {
      timers.push({ fn, at: now + ms, seq: seq++ });
    },
    run() {
      drain();
      while (timers.length > 0) {
        timers.sort((a, b) => a.at - b.at || a.seq - b.seq);
        const t = timers.shift();
        now = t.at;
        t.fn();
        drain();
      }
    },
  };
}
`,
  tests: `
it('микрозадачи раньше таймеров, хотя поставлены позже', () => {
  const log = [];
  const loop = createLoop();
  loop.setTimeout(() => log.push('таймер'), 0);
  loop.queueMicrotask(() => log.push('микро'));
  log.push('синхронно');
  loop.run();
  expect(log).toEqual(['синхронно', 'микро', 'таймер']);
});

it('таймеры идут по сроку, при равенстве — по порядку постановки', () => {
  const log = [];
  const loop = createLoop();
  loop.setTimeout(() => log.push('t100'), 100);
  loop.setTimeout(() => log.push('t0'), 0);
  loop.setTimeout(() => log.push('t50'), 50);
  loop.setTimeout(() => log.push('t0-второй'));
  loop.run();
  expect(log).toEqual(['t0', 't0-второй', 't50', 't100']);
});

it('много таймеров с одним сроком идут строго по порядку постановки', () => {
  const log = [];
  const loop = createLoop();
  for (const name of ['a', 'b', 'c', 'd', 'e']) loop.setTimeout(() => log.push(name), 10);
  loop.run();
  expect(log).toEqual(['a', 'b', 'c', 'd', 'e']);
});

it('очередь микрозадач выполняется до конца, включая рождённые по ходу', () => {
  const log = [];
  const loop = createLoop();
  loop.setTimeout(() => log.push('таймер'), 0);
  loop.queueMicrotask(() => {
    log.push('M1');
    loop.queueMicrotask(() => log.push('M2'));
  });
  loop.queueMicrotask(() => log.push('M3'));
  loop.run();
  expect(log).toEqual(['M1', 'M3', 'M2', 'таймер']);
});

it('микрозадача внутри макрозадачи выполняется до следующей макрозадачи', () => {
  const log = [];
  const loop = createLoop();
  loop.setTimeout(() => {
    log.push('T1');
    loop.queueMicrotask(() => log.push('T1-микро'));
  }, 0);
  loop.setTimeout(() => log.push('T2'), 0);
  loop.run();
  expect(log).toEqual(['T1', 'T1-микро', 'T2']);
});

it('срок нового таймера считается от виртуального «сейчас»', () => {
  const log = [];
  const loop = createLoop();
  loop.setTimeout(() => {
    log.push('A');
    loop.setTimeout(() => log.push('A-внутри'), 10); // сработает в момент 30
  }, 20);
  loop.setTimeout(() => log.push('B'), 25);
  loop.run();
  expect(log).toEqual(['A', 'B', 'A-внутри']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две очереди', text: 'Нам нужны два массива: `micro` для микрозадач и `timers` для таймеров. Каждому таймеру запоминаем срок `at` (виртуальное время, когда он должен сработать) и порядковый номер `seq` — чтобы при равных сроках побеждал тот, кого поставили раньше.' },
      { title: 'Вычерпать микрозадачи', text: 'Функция `drain` выполняет микрозадачи, пока очередь не пуста. Условие проверяется **заново после каждой** — микрозадача может поставить новую, и та выполнится в этом же проходе, до любого таймера.', code: `while (micro.length > 0) micro.shift()();` },
      { title: 'Выбрать ближайший таймер', text: 'Сортируем таймеры по `at`, потом по `seq` и берём первый. Это и есть «макрозадача, которая сработает следующей».', code: `timers.sort((a, b) => a.at - b.at || a.seq - b.seq);` },
      { title: 'Сдвинуть время и выполнить', text: 'Перед запуском таймера ставим `now = t.at`: тогда `setTimeout(fn, 10)`, вызванный внутри таймера, получит срок `now + 10`. После таймера снова `drain()` — микрозадачи, рождённые в нём, идут до следующего таймера.' },
    ],
    mistakes: [
      'Выполнить в `run` одну микрозадачу и перейти к таймеру: очередь микрозадач должна опустеть полностью.',
      'Считать срок нового таймера от нуля, а не от `now`: таймер, поставленный внутри другого, сработает слишком рано.',
      'Забыть `seq`: при равных сроках порядок должен определяться тем, кто поставлен раньше, и это правило лучше записать явно, а не надеяться на порядок в массиве.',
    ],
  },
  hints: [
    'Сначала сделай только микрозадачи: `run` вызывает `drain`. Потом добавляй таймеры.',
    'Таймер хранит `{ fn, at, seq }`. Сортировка — по `at`, затем по `seq`.',
    'Не забудь `drain()` и после каждого таймера, а не только в начале `run`.',
  ],
});

export const afterSync = exercise({
  id: 'puzzle-after-sync',
  title: '🐞 «После синхронного, но до таймеров»',
  level: 'M',
  kind: 'bug',
  starter: `
// afterSync(fn) должна выполнить fn ПОСЛЕ текущего синхронного кода,
// но РАНЬШЕ любого таймера — даже того, что поставлен до вызова afterSync.
// Сейчас порядок неверный: найди почему и исправь одной строкой.
function afterSync(fn) {
  setTimeout(fn, 0);
}
`,
  solution: `
function afterSync(fn) {
  queueMicrotask(fn);
}
`,
  tests: `
it('fn выполняется после синхронного кода', async () => {
  const log = [];
  afterSync(() => log.push('fn'));
  log.push('синхронно');
  await Promise.resolve();
  await Promise.resolve();
  expect(log).toEqual(['синхронно', 'fn']);
});

it('fn выполняется раньше таймера, поставленного до неё', async () => {
  const log = [];
  setTimeout(() => log.push('таймер'), 0);
  afterSync(() => log.push('fn'));
  log.push('синхронно');
  await new Promise((r) => setTimeout(r, 20));
  expect(log).toEqual(['синхронно', 'fn', 'таймер']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что требуется', text: '«После синхронного кода, до любых таймеров» — это в точности определение **микрозадачи**: она выполняется, как только стек опустел, и раньше любой макрозадачи.' },
      { title: 'Почему setTimeout не подходит', text: '`setTimeout(fn, 0)` — макрозадача. Если таймер уже стоял в очереди раньше, он сработает первым, ведь макрозадачи идут в порядке постановки при равной задержке.' },
      { title: 'Исправление', text: '`queueMicrotask` ставит функцию в очередь микрозадач — ровно то, что нужно.', code: `queueMicrotask(fn);` },
    ],
    mistakes: [
      'Заменить на `Promise.resolve().then(fn)`: порядок тот же, но при ошибке в `fn` получится необработанный отказ промиса, а не обычное исключение. Для «просто отложить» `queueMicrotask` честнее.',
      'Брать `setTimeout(fn, 0)` «чтобы выполнилось позже»: «позже» по таймерам — не то же самое, что «сразу после синхронного».',
    ],
  },
  hints: [
    'Какая очередь выполняется раньше таймеров?',
    'Есть функция, которая ставит колбэк прямо в эту очередь, без промисов.',
  ],
});

export const processInChunks = exercise({
  id: 'puzzle-process-in-chunks',
  title: 'Не вешай поток: обработка кусками',
  level: 'M',
  starter: `
// processInChunks(items, size, handle) обрабатывает массив кусками по size элементов
// и возвращает промис, который выполнится, когда обработан весь массив.
// Между кусками надо ОТДАТЬ ПОТОК: пусть успеют сработать таймеры (в браузере — перерисовка и клики).
// Сейчас всё обрабатывается за один синхронный проход.
async function processInChunks(items, size, handle) {
  for (const item of items) handle(item);
}
`,
  solution: `
async function processInChunks(items, size, handle) {
  for (let i = 0; i < items.length; i += size) {
    for (const item of items.slice(i, i + size)) handle(item);
    if (i + size < items.length) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }
}
`,
  tests: `
it('обрабатывает все элементы по порядку', async () => {
  const seen = [];
  await processInChunks([1, 2, 3, 4, 5], 2, (x) => seen.push(x));
  expect(seen).toEqual([1, 2, 3, 4, 5]);
});

it('между кусками успевает сработать таймер', async () => {
  const log = [];
  setTimeout(() => log.push('таймер'), 0);
  await processInChunks([1, 2, 3, 4], 2, (x) => log.push(x));
  expect(log).toEqual([1, 2, 'таймер', 3, 4]);
});

it('пустой массив и размер больше массива', async () => {
  const seen = [];
  await processInChunks([], 3, (x) => seen.push(x));
  await processInChunks([7, 8], 10, (x) => seen.push(x));
  expect(seen).toEqual([7, 8]);
});

it('не отдаёт поток после последнего куска', async () => {
  const log = [];
  setTimeout(() => log.push('таймер'), 0);
  await processInChunks([1, 2], 2, (x) => log.push(x));
  expect(log).toEqual([1, 2]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема', text: 'Пока цикл крутится, стек занят, и ни таймеры, ни события не выполняются: страница «замерзает». Одной `await null` не хватит — это микрозадача, она не пускает макрозадачи.' },
      { title: 'Куски', text: 'Идём по массиву шагом `size` и обрабатываем `items.slice(i, i + size)`.', code: `for (let i = 0; i < items.length; i += size) {\n  for (const item of items.slice(i, i + size)) handle(item);\n}` },
      { title: 'Отдать поток', text: 'Между кусками ждём `setTimeout(…, 0)`: это макрозадача, за ней успеют выполниться другие таймеры и события.', code: `await new Promise((resolve) => setTimeout(resolve, 0));` },
      { title: 'Не ждать лишний раз', text: 'После последнего куска ждать нечего — условие `i + size < items.length`.' },
    ],
    mistakes: [
      '`await Promise.resolve()` между кусками: это микрозадача, таймеры и события всё равно ждут.',
      'Размер куска 0: цикл `i += 0` не закончится. В реальном коде проверяйте `size > 0`.',
    ],
  },
  hints: [
    'Нужен внешний цикл по `i` с шагом `size`.',
    'Какая очередь пускает таймеры и события — микрозадач или макрозадач?',
    'Ждать между кусками нужно только если куски ещё остались.',
  ],
});
