import { exercise, quiz } from '../../src/data/types';

export const loopOrderQuiz = quiz({
  id: 'node-loop-order-quiz',
  level: 'M',
  question: 'Какие утверждения о порядке вывода этой программы в Node верны? (несколько ответов)',
  code: `const fs = require('fs');

setTimeout(() => console.log('timeout'), 0);
setImmediate(() => console.log('immediate'));
process.nextTick(() => console.log('tick'));
Promise.resolve().then(() => console.log('promise'));
console.log('sync');

fs.readFile(__filename, () => {
  setTimeout(() => console.log('io-timeout'), 0);
  setImmediate(() => console.log('io-immediate'));
});`,
  options: [
    { text: '`sync` выводится первым', correct: true, explain: 'Сначала выполняется весь синхронный код скрипта до конца; ни одна очередь не стартует, пока стек не пуст.' },
    { text: '`tick` выводится раньше `promise`', correct: true, explain: 'После синхронного кода Node сначала опустошает очередь `process.nextTick`, затем очередь микрозадач (промисы). Поэтому `tick` всегда раньше `promise`, даже если `then` зарегистрирован раньше.' },
    { text: '`timeout` всегда выводится раньше `immediate`', explain: 'Из главного модуля порядок не гарантирован. Таймер на 0 мс — это на самом деле 1 мс; если цикл дошёл до фазы timers раньше, таймер ещё «не созрел» и первым выполнится `immediate`. Зависит от загрузки процесса.' },
    { text: '`io-immediate` всегда выводится раньше `io-timeout`', correct: true, explain: 'Колбэк чтения файла выполняется в фазе poll. Следующая за ней фаза — check, где живёт `setImmediate`; таймеры будут только на следующем витке. Внутри I/O-колбэка порядок гарантирован.' },
  ],
});

export const nodeVsBrowserQuiz = quiz({
  id: 'node-vs-browser-quiz',
  level: 'M',
  question: 'Что из перечисленного верно при сравнении event loop Node.js и браузера? (несколько ответов)',
  options: [
    { text: 'В Node есть `process.nextTick` и `setImmediate`, в браузере их нет', correct: true, explain: 'Это API платформы Node. В браузере аналоги — `queueMicrotask` и (условно) `MessageChannel`/`scheduler.postTask`.' },
    { text: 'В браузере между макрозадачами есть шаг отрисовки (rendering), в Node — нет', correct: true, explain: 'Цикл браузера связан с кадрами: стили, layout, paint, `requestAnimationFrame`. В Node нет страницы, значит нет и рендеринга.' },
    { text: 'Node однопоточен, поэтому любые операции с файлами и сетью блокируют цикл', explain: 'Сеть обслуживается неблокирующе через ядро ОС (epoll/kqueue), а часть операций (файлы, DNS, crypto) libuv отдаёт пулу потоков. Блокирует только синхронный JS и `*Sync`-вызовы.' },
    { text: 'Очередь `nextTick` обрабатывается раньше очереди промисов', correct: true, explain: 'У `nextTick` отдельная очередь с более высоким приоритетом, чем микрозадачи V8. Рекурсивный `nextTick` может «заморить» цикл ввода-вывода.' },
  ],
});

export const timerOrder = exercise({
  id: 'node-timer-order',
  title: 'В каком порядке сработают таймеры',
  level: 'J',
  starter: `
// timerOrder(timers) -> массив name в порядке срабатывания.
// timers — массив { name, delay } в порядке вызова setTimeout.
// Правила Node:
//   - срабатывают по возрастанию delay;
//   - при равных delay — в порядке регистрации;
//   - delay меньше 1, NaN, undefined или больше 2147483647 заменяется на 1.
function timerOrder(timers) {
  return [];
}
`,
  solution: `
function timerOrder(timers) {
  const MAX = 2147483647;
  const normalize = (d) => (typeof d === 'number' && d >= 1 && d <= MAX ? d : 1);
  return timers
    .map((t, index) => ({ name: t.name, delay: normalize(t.delay), index }))
    .sort((a, b) => a.delay - b.delay || a.index - b.index)
    .map((t) => t.name);
}
`,
  tests: `
it('сортирует по задержке', () => {
  expect(timerOrder([
    { name: 'a', delay: 100 },
    { name: 'b', delay: 10 },
    { name: 'c', delay: 50 },
  ])).toEqual(['b', 'c', 'a']);
});

it('при равных задержках сохраняет порядок регистрации', () => {
  expect(timerOrder([
    { name: 'a', delay: 5 },
    { name: 'b', delay: 5 },
    { name: 'c', delay: 5 },
  ])).toEqual(['a', 'b', 'c']);
});

it('0 и 1 — одно и то же: решает порядок регистрации', () => {
  expect(timerOrder([{ name: 'a', delay: 1 }, { name: 'b', delay: 0 }])).toEqual(['a', 'b']);
  expect(timerOrder([{ name: 'a', delay: 0 }, { name: 'b', delay: 1 }])).toEqual(['a', 'b']);
});

it('некорректные задержки превращаются в 1', () => {
  expect(timerOrder([
    { name: 'long', delay: 2 },
    { name: 'none' },
    { name: 'nan', delay: NaN },
    { name: 'neg', delay: -5 },
    { name: 'huge', delay: 2147483648 },
  ])).toEqual(['none', 'nan', 'neg', 'huge', 'long']);
});

it('пустой список', () => {
  expect(timerOrder([])).toEqual([]);
});

it('не меняет исходный массив', () => {
  const input = [{ name: 'a', delay: 9 }, { name: 'b', delay: 1 }];
  timerOrder(input);
  expect(input.map((t) => t.name)).toEqual(['a', 'b']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что мы моделируем', text: 'Фаза timers берёт из кучи таймеров те, чьё время подошло. Раньше срабатывает тот, чей срок (время вызова + задержка) меньше, поэтому при одинаковом моменте регистрации порядок определяется задержкой.' },
      { title: 'Нормализация задержки', text: 'Node приводит всё, что не лежит в диапазоне `1…2147483647` (в том числе `NaN` и `undefined`), к `1`. Именно поэтому `setTimeout(f, 0)` — на самом деле 1 мс.', code: `const normalize = (d) => (typeof d === 'number' && d >= 1 && d <= MAX ? d : 1);` },
      { title: 'Устойчивая сортировка', text: 'Запоминаем индекс регистрации и сравниваем сначала по задержке, потом по индексу. Так равные задержки идут в порядке вызова — именно это гарантирует Node.', code: `.sort((a, b) => a.delay - b.delay || a.index - b.index)` },
    ],
    mistakes: [
      'Сортировать «как есть»: `0` окажется раньше `1`, хотя для Node они равны.',
      'Не учитывать `undefined` и `NaN`: в сравнении они дают `NaN` и ломают порядок.',
      'Мутировать входной массив через `sort` без копии.',
    ],
  },
  hints: [
    'Сначала приведи каждую задержку к допустимому значению, потом сортируй.',
    'Чтобы порядок равных задержек сохранялся, запомни исходный индекс и используй его вторым ключом.',
    '`a.delay - b.delay || a.index - b.index`: если первая разность равна нулю, сработает вторая.',
  ],
});

export const processChunked = exercise({
  id: 'node-process-chunked',
  title: 'Не блокировать цикл: обработка порциями',
  level: 'M',
  starter: `
// processChunked(items, size, handle, schedule, done)
//   Обрабатывает items порциями по size элементов, вызывая handle(item).
//   Первая порция выполняется сразу, следующие — через schedule(fn): так между порциями
//   цикл успевает обслужить другие события (в Node schedule — это setImmediate).
//   Когда все элементы обработаны, вызывается done() (один раз).
//   Для пустого списка done() вызывается сразу.
function processChunked(items, size, handle, schedule, done) {
  items.forEach(handle);
  done();
}
`,
  solution: `
function processChunked(items, size, handle, schedule, done) {
  let i = 0;
  function runChunk() {
    const end = Math.min(i + size, items.length);
    for (; i < end; i++) handle(items[i]);
    if (i < items.length) schedule(runChunk);
    else done();
  }
  runChunk();
}
`,
  tests: `
function fakeScheduler() {
  const queue = [];
  return {
    schedule: (fn) => queue.push(fn),
    step: () => queue.shift()(),
    pending: () => queue.length,
  };
}

it('первая порция выполняется сразу, остальные — через schedule', () => {
  const s = fakeScheduler();
  const handled = [];
  let doneCalls = 0;
  processChunked([1, 2, 3, 4, 5], 2, (x) => handled.push(x), s.schedule, () => doneCalls++);
  expect(handled).toEqual([1, 2]);
  expect(s.pending()).toBe(1);
  expect(doneCalls).toBe(0);
  s.step();
  expect(handled).toEqual([1, 2, 3, 4]);
  expect(doneCalls).toBe(0);
  s.step();
  expect(handled).toEqual([1, 2, 3, 4, 5]);
  expect(doneCalls).toBe(1);
  expect(s.pending()).toBe(0);
});

it('если элементов кратно размеру порции — лишнего шага нет', () => {
  const s = fakeScheduler();
  const handled = [];
  let doneCalls = 0;
  processChunked([1, 2, 3, 4], 2, (x) => handled.push(x), s.schedule, () => doneCalls++);
  s.step();
  expect(handled).toEqual([1, 2, 3, 4]);
  expect(doneCalls).toBe(1);
  expect(s.pending()).toBe(0);
});

it('порция больше списка: одна порция и done', () => {
  const s = fakeScheduler();
  const handled = [];
  let doneCalls = 0;
  processChunked([1, 2], 10, (x) => handled.push(x), s.schedule, () => doneCalls++);
  expect(handled).toEqual([1, 2]);
  expect(doneCalls).toBe(1);
  expect(s.pending()).toBe(0);
});

it('пустой список: done сразу, schedule не вызывается', () => {
  const s = fakeScheduler();
  let doneCalls = 0;
  processChunked([], 3, () => {}, s.schedule, () => doneCalls++);
  expect(doneCalls).toBe(1);
  expect(s.pending()).toBe(0);
});

it('порядок обработки сохраняется', () => {
  const s = fakeScheduler();
  const handled = [];
  processChunked(['a', 'b', 'c', 'd', 'e', 'f', 'g'], 3, (x) => handled.push(x), s.schedule, () => {});
  while (s.pending()) s.step();
  expect(handled).toEqual(['a', 'b', 'c', 'd', 'e', 'f', 'g']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема', text: 'Цикл `for` по миллиону элементов выполняется синхронно: пока он идёт, Node не обрабатывает ни входящие запросы, ни таймеры. Для сервера это «подвисание» для всех клиентов сразу.' },
      { title: 'Порция и отдача управления', text: 'Обрабатываем фиксированное число элементов и отдаём управление циклу через `setImmediate` (в тесте — фейковый `schedule`). Пока наш колбэк ждёт следующего витка, цикл успевает выполнить остальные события.', code: `if (i < items.length) schedule(runChunk);` },
      { title: 'Общий счётчик', text: 'Индекс `i` живёт в замыкании снаружи `runChunk`: каждая следующая порция продолжает с того места, где остановилась предыдущая.', code: `for (; i < end; i++) handle(items[i]);` },
      { title: 'Завершение', text: 'Если после порции элементы кончились, вызываем `done()`. Так граничные случаи (пустой список, кратный размер) не требуют отдельных веток.' },
    ],
    mistakes: [
      'Планировать следующий шаг через `process.nextTick` или промис: эти очереди опустошаются до возврата в цикл, значит, ввод-вывод так и не получит управления.',
      'Вызывать `schedule` даже после последней порции и получить лишний пустой шаг.',
      'Заводить индекс внутри `runChunk`: каждая порция начинала бы с нуля.',
    ],
  },
  hints: [
    'Вынеси обработку одной порции в функцию `runChunk` и вызови её первый раз сама.',
    'Индекс текущего элемента хранится вне `runChunk`, чтобы порции продолжали друг друга.',
    'После порции: остались элементы — `schedule(runChunk)`, иначе `done()`.',
  ],
});

export const createLoop = exercise({
  id: 'node-create-loop',
  title: '🔧 Мини-event loop Node с фазами',
  level: 'S',
  starter: `
// createLoop() -> { setTimeout, setImmediate, nextTick, microtask, io, run }
// Модель цикла Node с виртуальным временем (никаких реальных таймеров).
//
//   setTimeout(fn, delay)  таймер; delay < 1 или не число считается равным 1
//   setImmediate(fn)       колбэк фазы check
//   nextTick(fn)           очередь process.nextTick
//   microtask(fn)          очередь микрозадач (промисы)
//   io(fn)                 завершённая операция ввода-вывода: колбэк выполнится в фазе poll
//   run(main)              выполняет main как первую задачу и крутит цикл, пока есть работа
//
// Правила:
//   1. После КАЖДОГО колбэка (скрипт, таймер, io, immediate): пока есть что выполнять,
//      сначала опустошается очередь nextTick (включая добавленные по ходу), затем очередь
//      microtask (включая добавленные по ходу). Новый nextTick из микрозадачи ждёт, пока
//      микрозадачи кончатся.
//   2. Виток цикла: фаза timers (все таймеры, срок которых <= now, по возрастанию срока, при
//      равном сроке — по порядку создания) -> фаза poll (io-колбэки, добавленные ДО начала
//      фазы) -> фаза check (immediate, добавленные ДО начала фазы).
//   3. Время: скрипт выполняется в момент 0. Срок таймера = now + max(1, delay).
//      В начале витка now увеличивается минимум на 1; если нет ни io, ни immediate, а таймеры
//      есть — now перепрыгивает к ближайшему сроку.
//   4. run завершается, когда не осталось ни таймеров, ни io, ни immediate.
function createLoop() {
  return null;
}
`,
  solution: `
function createLoop() {
  let now = 0;
  let seq = 0;
  let ticks = [];
  let micros = [];
  let timers = [];
  let ios = [];
  let immediates = [];

  function drain() {
    while (ticks.length || micros.length) {
      while (ticks.length) ticks.shift()();
      while (micros.length) micros.shift()();
    }
  }
  function runMacro(fn) {
    fn();
    drain();
  }

  function run(main) {
    runMacro(main);
    while (timers.length || ios.length || immediates.length) {
      const idle = !ios.length && !immediates.length;
      const earliest = timers.length ? Math.min(...timers.map((t) => t.due)) : 0;
      now = Math.max(now + 1, idle ? earliest : 0);

      const due = timers
        .filter((t) => t.due <= now)
        .sort((a, b) => a.due - b.due || a.seq - b.seq);
      timers = timers.filter((t) => t.due > now);
      due.forEach((t) => runMacro(t.fn));

      const batchIo = ios;
      ios = [];
      batchIo.forEach((fn) => runMacro(fn));

      const batchImmediate = immediates;
      immediates = [];
      batchImmediate.forEach((fn) => runMacro(fn));
    }
  }

  return {
    setTimeout(fn, delay) {
      const d = typeof delay === 'number' && delay >= 1 ? delay : 1;
      timers.push({ fn, due: now + d, seq: seq++ });
    },
    setImmediate: (fn) => immediates.push(fn),
    nextTick: (fn) => ticks.push(fn),
    microtask: (fn) => micros.push(fn),
    io: (fn) => ios.push(fn),
    run,
  };
}
`,
  tests: `
function setup() {
  const log = [];
  const loop = createLoop();
  return { log, loop, say: (s) => () => log.push(s) };
}

it('сначала синхронный код, затем nextTick, микрозадачи, таймер, immediate', () => {
  const { log, loop, say } = setup();
  loop.run(() => {
    loop.setTimeout(say('timeout'), 0);
    loop.setImmediate(say('immediate'));
    loop.microtask(say('micro'));
    loop.nextTick(say('tick'));
    log.push('sync');
  });
  expect(log).toEqual(['sync', 'tick', 'micro', 'timeout', 'immediate']);
});

it('nextTick раньше микрозадач, даже если микрозадача зарегистрирована первой', () => {
  const { log, loop, say } = setup();
  loop.run(() => {
    loop.microtask(say('micro'));
    loop.nextTick(say('tick'));
  });
  expect(log).toEqual(['tick', 'micro']);
});

it('nextTick из микрозадачи ждёт конца микрозадач; микрозадача из nextTick — конца тиков', () => {
  const a = setup();
  a.loop.run(() => {
    a.loop.microtask(() => {
      a.log.push('m1');
      a.loop.nextTick(a.say('tick-in-micro'));
    });
    a.loop.microtask(a.say('m2'));
  });
  expect(a.log).toEqual(['m1', 'm2', 'tick-in-micro']);

  const b = setup();
  b.loop.run(() => {
    b.loop.nextTick(() => {
      b.log.push('t1');
      b.loop.microtask(b.say('micro-in-tick'));
    });
    b.loop.nextTick(b.say('t2'));
  });
  expect(b.log).toEqual(['t1', 't2', 'micro-in-tick']);
});

it('таймеры: по сроку, при равных — по порядку создания', () => {
  const { log, loop, say } = setup();
  loop.run(() => {
    loop.setTimeout(say('a10'), 10);
    loop.setTimeout(say('b5'), 5);
    loop.setTimeout(say('c5'), 5);
  });
  expect(log).toEqual(['b5', 'c5', 'a10']);
});

it('после каждого колбэка таймера очереди опустошаются', () => {
  const { log, loop, say } = setup();
  loop.run(() => {
    loop.setTimeout(() => {
      log.push('t1');
      loop.nextTick(say('tick'));
      loop.microtask(say('micro'));
    }, 1);
    loop.setTimeout(say('t2'), 1);
  });
  expect(log).toEqual(['t1', 'tick', 'micro', 't2']);
});

it('внутри io-колбэка immediate всегда раньше таймера', () => {
  const { log, loop, say } = setup();
  loop.run(() => {
    loop.io(() => {
      loop.setTimeout(say('timeout'), 0);
      loop.setImmediate(say('immediate'));
    });
  });
  expect(log).toEqual(['immediate', 'timeout']);
});

it('immediate, созданный в immediate, выполняется на следующем витке — после таймеров', () => {
  const { log, loop, say } = setup();
  loop.run(() => {
    loop.setImmediate(() => {
      log.push('i1');
      loop.setImmediate(say('i2'));
      loop.setTimeout(say('tt'), 0);
    });
  });
  expect(log).toEqual(['i1', 'tt', 'i2']);
});

it('run завершается, когда работы не осталось', () => {
  const { log, loop, say } = setup();
  loop.run(() => loop.setTimeout(say('late'), 1000));
  expect(log).toEqual(['late']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две очереди между задачами', text: 'После любого колбэка Node прогоняет `nextTick`, затем микрозадачи, и повторяет, пока обе не опустеют. Выносим это в `drain()` и вызываем после каждого колбэка — это единственная связка между «макро» и «микро» уровнями.', code: `while (ticks.length || micros.length) {\n  while (ticks.length) ticks.shift()();\n  while (micros.length) micros.shift()();\n}` },
      { title: 'Вложенные циклы', text: 'Внутренние `while` дают правило приоритета: тик из микрозадачи ждёт, пока микрозадачи закончатся, а микрозадача из тика — пока закончатся тики. Внешний `while` вернёт управление, если очереди снова пополнились.' },
      { title: 'Виток цикла: три фазы', text: 'Каждый виток — это timers → poll → check. Перед фазой берём **снимок** очереди (`const batch = ios; ios = []`): всё, что колбэки добавят по ходу, попадёт в следующий виток. Поэтому immediate из immediate выполняется позже.' },
      { title: 'Виртуальное время', text: 'Таймер получает срок `now + max(1, delay)`. В начале витка часы идут минимум на 1; если делать нечего, кроме ожидания таймера, перепрыгиваем к ближайшему сроку — без реального ожидания.', code: `now = Math.max(now + 1, idle ? earliest : 0);` },
      { title: 'Почему immediate раньше timeout в io', text: 'Колбэк io выполняется в poll, таймер получает срок `now + 1`, то есть на следующий виток; а check идёт сразу за poll в том же витке. Это не случайность, а прямое следствие порядка фаз.' },
    ],
    mistakes: [
      'Выполнять таймеры, добавленные в той же фазе: они должны ждать следующего витка.',
      'Не опустошать очереди после каждого таймера (это поведение Node ≥ 11): порядок вывода ломается.',
      'Итерировать по живому массиву `immediates`: добавленные по ходу колбэки выполнятся слишком рано.',
      'Использовать `Math.min()` по пустому массиву таймеров: получится `Infinity`.',
    ],
  },
  hints: [
    'Начни с `drain()` и `runMacro(fn)`: колбэк, затем drain. Первый тест проверяет только их и порядок фаз.',
    'Для фаз возьми снимок очереди перед запуском: `const batch = immediates; immediates = [];`.',
    'Время: `now = Math.max(now + 1, idle ? earliest : 0)`, где `idle` — нет ни io, ни immediate.',
  ],
});
