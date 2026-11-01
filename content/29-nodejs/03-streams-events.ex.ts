import { exercise, quiz } from '../../src/data/types';

export const backpressureQuiz = quiz({
  id: 'node-backpressure-quiz',
  level: 'M',
  question: 'Что означает `false`, который вернул `writable.write(chunk)`, и как правильно реагировать?',
  code: `for (const chunk of chunks) {
  out.write(chunk);
}`,
  options: [
    { text: 'Данные приняты, но внутренний буфер заполнен выше `highWaterMark`: нужно приостановить запись и продолжить после события `drain`', correct: true, explain: '`write` не теряет данные при `false`: чанк уже в буфере. Это сигнал «притормози». Продолжать писать без остановки — значит копить данные в памяти, пока процесс не упадёт. Правильно: прекратить запись и дождаться `drain`.' },
    { text: 'Запись не удалась, чанк нужно отправить ещё раз', explain: 'Чанк принят и будет записан. Повторная отправка продублирует данные. Об ошибке записи сообщает событие `error`, а не возвращаемое значение.' },
    { text: 'Поток закрыт, дальше писать нельзя', explain: 'Закрытие обозначается событиями `finish`/`close`, а запись после `end()` бросает ошибку. `false` — лишь сигнал давления на буфер.' },
    { text: 'Ничего особенного: значение можно игнорировать, Node сам разберётся', explain: 'Node не может остановить ваш синхронный цикл. Если игнорировать `false` при быстром источнике и медленном приёмнике, память растёт без ограничений.' },
  ],
});

export const streamsQuiz = quiz({
  id: 'node-streams-quiz',
  level: 'M',
  question: 'Какие утверждения о потоках и `Buffer` верны? (несколько ответов)',
  options: [
    { text: '`Buffer` — массив байтов фиксированной длины; длина строки в байтах UTF-8 может отличаться от `string.length`', correct: true, explain: 'Кириллическая буква занимает 2 байта в UTF-8, эмодзи — до 4. Поэтому `Buffer.byteLength("привет")` равно 12, хотя `"привет".length` — 6.' },
    { text: '`readable.pipe(writable)` сам учитывает backpressure: приостанавливает источник, пока приёмник не освободится', correct: true, explain: 'Это главное, за что ценят `pipe`: логику «`write` вернул `false` → `pause` → `drain` → `resume`» не нужно писать руками.' },
    { text: 'Transform — это Duplex, у которого выход вычисляется из входа (например, gzip или шифрование)', correct: true, explain: 'У Duplex две независимые стороны (как у сокета), а Transform связывает их: то, что записано, преобразуется и становится читаемым.' },
    { text: 'Для обработки файла в несколько гигабайт удобнее всего `fs.readFile`: он читает по частям и не занимает память', explain: '`readFile` загружает файл целиком в память. Для больших данных используют `createReadStream` и потоки: память расходуется порциями размером с `highWaterMark`.' },
  ],
});

export const createNodeEmitter = exercise({
  id: 'node-emitter',
  title: 'EventEmitter по правилам Node',
  level: 'M',
  starter: `
// createNodeEmitter() -> emitter с методами (все, кроме emit и listenerCount, возвращают emitter):
//   on(event, fn)               добавить слушателя в конец
//   prependListener(event, fn)  добавить в начало
//   once(event, fn)             сработает один раз
//   off(event, fn)              удалить одного слушателя (самого позднего из одинаковых);
//                               для once-слушателя fn — исходная функция
//   emit(event, ...args)        вызвать слушателей по порядку с this === emitter;
//                               вернуть true, если слушатели были, иначе false
//   listenerCount(event)        число слушателей
// Особые правила:
//   - рассылка идёт по копии списка: off/on внутри слушателя не влияют на текущий emit;
//   - emit('error', err) без слушателей ошибки БРОСАЕТ err (если err не Error — бросить new Error с текстом);
//   - once-слушатель удаляется ДО вызова.
function createNodeEmitter() {
  return null;
}
`,
  solution: `
function createNodeEmitter() {
  const listeners = new Map();
  const emitter = {};

  function add(event, entry, prepend) {
    if (!listeners.has(event)) listeners.set(event, []);
    const list = listeners.get(event);
    if (prepend) list.unshift(entry);
    else list.push(entry);
    return emitter;
  }
  function removeEntry(event, entry) {
    const list = listeners.get(event);
    if (!list) return;
    const i = list.indexOf(entry);
    if (i !== -1) list.splice(i, 1);
    if (list.length === 0) listeners.delete(event);
  }

  emitter.on = (event, fn) => add(event, { fn, once: false }, false);
  emitter.prependListener = (event, fn) => add(event, { fn, once: false }, true);
  emitter.once = (event, fn) => add(event, { fn, once: true }, false);
  emitter.off = (event, fn) => {
    const list = listeners.get(event);
    if (!list) return emitter;
    for (let i = list.length - 1; i >= 0; i--) {
      if (list[i].fn === fn) {
        removeEntry(event, list[i]);
        break;
      }
    }
    return emitter;
  };
  emitter.listenerCount = (event) => (listeners.get(event) || []).length;
  emitter.emit = (event, ...args) => {
    const list = listeners.get(event);
    if (!list || list.length === 0) {
      if (event === 'error') {
        throw args[0] instanceof Error ? args[0] : new Error('Unhandled error. (' + String(args[0]) + ')');
      }
      return false;
    }
    for (const entry of [...list]) {
      if (entry.once) removeEntry(event, entry);
      entry.fn.apply(emitter, args);
    }
    return true;
  };
  return emitter;
}
`,
  tests: `
it('on + emit: аргументы, порядок, возвращаемое значение', () => {
  const e = createNodeEmitter();
  const calls = [];
  e.on('x', (a, b) => calls.push(['1', a, b]));
  e.on('x', (a) => calls.push(['2', a]));
  expect(e.emit('x', 10, 20)).toBe(true);
  expect(calls).toEqual([['1', 10, 20], ['2', 10]]);
  expect(e.emit('нет слушателей')).toBe(false);
});

it('prependListener ставит слушателя первым', () => {
  const e = createNodeEmitter();
  const calls = [];
  e.on('x', () => calls.push('b'));
  e.prependListener('x', () => calls.push('a'));
  e.emit('x');
  expect(calls).toEqual(['a', 'b']);
});

it('once срабатывает один раз; off работает по исходной функции', () => {
  const e = createNodeEmitter();
  let n = 0;
  const f = () => n++;
  e.once('x', f);
  e.emit('x');
  e.emit('x');
  expect(n).toBe(1);

  e.once('y', f);
  e.off('y', f);
  e.emit('y');
  expect(n).toBe(1);
  expect(e.listenerCount('y')).toBe(0);
});

it('this внутри слушателя — эмиттер; методы on/once/off поддерживают цепочки', () => {
  const e = createNodeEmitter();
  let self = null;
  const result = e.on('x', function () { self = this; });
  expect(result).toBe(e);
  expect(e.once('x', () => {})).toBe(e);
  expect(e.off('x', () => {})).toBe(e);
  e.emit('x');
  expect(self).toBe(e);
});

it('рассылка идёт по копии списка', () => {
  const e = createNodeEmitter();
  const calls = [];
  const second = () => calls.push('second');
  e.on('x', () => {
    calls.push('first');
    e.off('x', second);
    e.on('x', () => calls.push('late'));
  });
  e.on('x', second);
  e.emit('x');
  expect(calls).toEqual(['first', 'second']);
  calls.length = 0;
  e.emit('x');
  expect(calls).toEqual(['first', 'late']);
});

it('off удаляет одного, самого позднего из одинаковых слушателей', () => {
  const e = createNodeEmitter();
  let n = 0;
  const f = () => n++;
  e.on('x', f);
  e.on('x', f);
  e.off('x', f);
  expect(e.listenerCount('x')).toBe(1);
  e.emit('x');
  expect(n).toBe(1);
});

it('emit("error") без слушателей бросает ошибку, со слушателем — нет', () => {
  const e = createNodeEmitter();
  const err = new Error('boom');
  expect(() => e.emit('error', err)).toThrow(err);
  expect(() => e.emit('error', 'текст')).toThrow('текст');
  const got = [];
  e.on('error', (x) => got.push(x));
  expect(() => e.emit('error', err)).not.toThrow();
  expect(got).toEqual([err]);
});

it('once удаляется до вызова: повторный emit внутри слушателя не вызывает его снова', () => {
  const e = createNodeEmitter();
  let n = 0;
  e.once('x', () => {
    n++;
    e.emit('x');
  });
  e.emit('x');
  expect(n).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем EventEmitter', text: 'Это Observer из урока 45/02 в стандартной библиотеке Node. На нём построено почти всё: потоки, HTTP-серверы, сокеты, процессы. Поэтому нюансы поведения важно знать.' },
      { title: 'Записи вместо функций', text: 'В списке храним `{ fn, once }`. Так `once`-слушателя можно удалить по исходной функции (`off(event, fn)`) и при этом точно знать, какую именно запись убрать при рассылке.', code: `add(event, { fn, once: true }, false)` },
      { title: 'Снимок при рассылке', text: 'Слушатель может подписать или отписать другого прямо во время `emit`. Если итерировать по живому массиву, часть вызовов пропадёт или удвоится. Копия `[...list]` делает рассылку предсказуемой.', code: `for (const entry of [...list]) { ... }` },
      { title: 'Особое событие error', text: 'Если у `error` нет слушателей, `emit` бросает ошибку: «проглотить» её молча было бы хуже, процесс получил бы битое состояние. Именно поэтому необработанная ошибка потока роняет программу.', code: `throw args[0] instanceof Error ? args[0] : new Error(...)` },
      { title: 'once удаляется заранее', text: 'Снимаем запись **до** вызова: тогда рекурсивный `emit` внутри слушателя не вызовет его повторно.' },
    ],
    mistakes: [
      'Итерировать по живому массиву слушателей во время `emit`.',
      'Забыть, что `emit("error")` без слушателей бросает: ошибка потока или запроса превращается в падение процесса.',
      'Подписываться в обработчике запроса и не отписываться: список слушателей растёт, Node предупреждает об утечке после 10.',
      'Использовать стрелочную функцию там, где нужен `this` эмиттера.',
    ],
  },
  hints: [
    'Храни в `Map` для каждого события массив записей `{ fn, once }`.',
    'В `emit`: если слушателей нет — `error` бросает, остальные события возвращают `false`.',
    'Вызывай слушателя через `entry.fn.apply(emitter, args)`, а `once`-запись удаляй до вызова.',
  ],
});

export const createWritable = exercise({
  id: 'node-create-writable',
  title: '🔧 Мини-Writable: highWaterMark и drain',
  level: 'S',
  starter: `
// createWritable({ highWaterMark, write }) -> поток для записи.
//   write(chunk, cb) — приёмник («диск»): принимает строку и вызывает cb, когда запись закончена
//   (cb может быть вызван позже — асинхронно).
// Возвращаемый объект:
//   write(chunk)   поставить строку в очередь; вернуть true, если в буфере меньше highWaterMark
//                  символов, иначе false (данные при этом принимаются)
//   end(chunk?)    (опционально записать последний chunk) и завершить: после того как все записи
//                  закончатся, событие 'finish'; write после end бросает Error('write after end')
//   on(event, fn), once(event, fn)   события 'drain' и 'finish'
//   writableLength сколько символов в буфере (в очереди + в процессе записи)
// Правила:
//   - приёмник обрабатывает записи строго по одной, по порядку: следующий write(chunk, cb)
//     вызывается только после cb предыдущего;
//   - 'drain' испускается, когда write() вернул false, а потом буфер полностью опустел;
//   - 'finish' испускается один раз.
function createWritable(options) {
  return null;
}
`,
  solution: `
function createWritable({ highWaterMark = 4, write }) {
  const handlers = {};
  const queue = [];
  let buffered = 0;
  let writing = false;
  let needDrain = false;
  let ending = false;
  let finished = false;

  function emit(event) {
    const list = handlers[event] || [];
    handlers[event] = list.filter((h) => !h.once);
    list.forEach((h) => h.fn());
  }
  function subscribe(event, fn, once) {
    if (!handlers[event]) handlers[event] = [];
    handlers[event].push({ fn, once });
    return api;
  }

  function pump() {
    if (writing) return;
    if (queue.length === 0) {
      if (needDrain) {
        needDrain = false;
        emit('drain');
      }
      if (ending && !finished) {
        finished = true;
        emit('finish');
      }
      return;
    }
    writing = true;
    const chunk = queue.shift();
    write(chunk, () => {
      writing = false;
      buffered -= chunk.length;
      pump();
    });
  }

  const api = {
    write(chunk) {
      if (ending) throw new Error('write after end');
      queue.push(chunk);
      buffered += chunk.length;
      pump();
      const ok = buffered < highWaterMark;
      if (!ok) needDrain = true;
      return ok;
    },
    end(chunk) {
      if (chunk !== undefined) api.write(chunk);
      ending = true;
      pump();
    },
    on: (event, fn) => subscribe(event, fn, false),
    once: (event, fn) => subscribe(event, fn, true),
    get writableLength() {
      return buffered;
    },
  };
  return api;
}
`,
  tests: `
function makeSink() {
  const written = [];
  const pending = [];
  return {
    written,
    pending,
    write: (chunk, cb) => {
      written.push(chunk);
      pending.push(cb);
    },
    flush: () => pending.shift()(),
  };
}

it('write возвращает true, пока буфер меньше highWaterMark, и false после', () => {
  const sink = makeSink();
  const w = createWritable({ highWaterMark: 5, write: sink.write });
  expect(w.write('abc')).toBe(true);
  expect(w.write('de')).toBe(false);
  expect(w.writableLength).toBe(5);
});

it('приёмник получает записи строго по одной и по порядку', () => {
  const sink = makeSink();
  const w = createWritable({ highWaterMark: 5, write: sink.write });
  w.write('abc');
  w.write('de');
  expect(sink.written).toEqual(['abc']);
  sink.flush();
  expect(sink.written).toEqual(['abc', 'de']);
  expect(w.writableLength).toBe(2);
});

it('drain приходит после того, как write вернул false и буфер опустел', () => {
  const sink = makeSink();
  const w = createWritable({ highWaterMark: 5, write: sink.write });
  let drains = 0;
  w.on('drain', () => drains++);
  w.write('abc');
  w.write('de');
  sink.flush();
  expect(drains).toBe(0);
  sink.flush();
  expect(drains).toBe(1);
  expect(w.writableLength).toBe(0);
});

it('drain не приходит, если write ни разу не вернул false', () => {
  const sink = makeSink();
  const w = createWritable({ highWaterMark: 10, write: sink.write });
  let drains = 0;
  w.on('drain', () => drains++);
  w.write('abc');
  sink.flush();
  expect(drains).toBe(0);
});

it('после drain можно снова переполнить буфер и получить новый drain; once срабатывает один раз', () => {
  const sink = makeSink();
  const w = createWritable({ highWaterMark: 3, write: sink.write });
  let onDrains = 0;
  let onceDrains = 0;
  w.on('drain', () => onDrains++);
  w.once('drain', () => onceDrains++);
  expect(w.write('abcd')).toBe(false);
  sink.flush();
  expect(w.write('xyzw')).toBe(false);
  sink.flush();
  expect([onDrains, onceDrains]).toEqual([2, 1]);
});

it('end: finish после завершения всех записей, один раз', () => {
  const sink = makeSink();
  const w = createWritable({ highWaterMark: 5, write: sink.write });
  let finishes = 0;
  w.on('finish', () => finishes++);
  w.write('ab');
  w.end('cd');
  expect(finishes).toBe(0);
  sink.flush();
  expect(finishes).toBe(0);
  sink.flush();
  expect(finishes).toBe(1);
  expect(sink.written).toEqual(['ab', 'cd']);
});

it('end без ожидающих записей сразу даёт finish; write после end бросает ошибку', () => {
  const sink = makeSink();
  const w = createWritable({ highWaterMark: 5, write: sink.write });
  let finishes = 0;
  w.on('finish', () => finishes++);
  w.end();
  expect(finishes).toBe(1);
  expect(() => w.write('x')).toThrow('write after end');
});

it('синхронный приёмник работает без drain', () => {
  const out = [];
  const w = createWritable({ highWaterMark: 2, write: (chunk, cb) => { out.push(chunk); cb(); } });
  expect(w.write('abc')).toBe(true);
  expect(out).toEqual(['abc']);
  expect(w.writableLength).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое буфер потока', text: 'Источник данных (сеть, диск) и приёмник работают с разной скоростью. Буфер между ними сглаживает разницу, но он конечный. `highWaterMark` — порог, после которого поток сообщает «хватит присылать».' },
      { title: 'Очередь и одна запись за раз', text: 'Приёмник (диск, сокет) принимает по одному фрагменту. Поэтому держим очередь `queue`, флаг `writing` и функцию `pump`, которая запускает следующую запись, когда предыдущая вызвала `cb`.', code: `write(chunk, () => {\n  writing = false;\n  buffered -= chunk.length;\n  pump();\n});` },
      { title: 'Сигнал для источника', text: '`write` всегда принимает данные, но возвращает `buffered < highWaterMark`. При `false` запоминаем `needDrain = true`: рано или поздно буфер опустеет, и источнику надо об этом сообщить.' },
      { title: 'drain', text: 'Когда очередь пуста и ничего не пишется, а флаг `needDrain` взведён, испускаем `drain` и сбрасываем флаг. Источник на `drain` возобновляет запись.', code: `if (needDrain) { needDrain = false; emit('drain'); }` },
      { title: 'end и finish', text: '`end()` — сигнал «новых данных не будет». Когда очередь пуста и запись не идёт, испускаем `finish` ровно один раз (флаг `finished`).' },
    ],
    mistakes: [
      'Отбрасывать данные, когда `write` вернул `false`: чанк принят, `false` — только сигнал.',
      'Испускать `drain` на каждый `cb`: он нужен только после переполнения и только когда буфер опустел совсем.',
      'Считать `ok` до `pump()` при синхронном приёмнике: буфер к этому моменту уже пуст, и лишний `drain` не должен срабатывать.',
      'Не защищаться от повторного `finish`.',
    ],
  },
  hints: [
    'Состояние: очередь, `buffered`, флаги `writing`, `needDrain`, `ending`, `finished`. Одна функция `pump` управляет всем.',
    '`write(chunk)`: положи в очередь, увеличь `buffered`, вызови `pump`, затем вычисли `buffered < highWaterMark`.',
    'В `pump`: если очередь пуста — проверь `needDrain` и `ending`; иначе возьми следующий чанк и вызови приёмник с колбэком.',
  ],
});

export const pipeBackpressure = exercise({
  id: 'node-pipe-backpressure',
  title: 'pipe с учётом backpressure',
  level: 'M',
  starter: `
// pipe(src, dst) соединяет читаемый поток с записываемым и возвращает dst.
//   src: on('data', fn), on('end', fn), pause(), resume()
//   dst: write(chunk) -> boolean, once('drain', fn), end()
// Логика:
//   - каждый chunk из 'data' передаётся в dst.write;
//   - если write вернул false — приостановить src и возобновить его на ближайшем 'drain'
//     (на одну паузу — один слушатель);
//   - когда источник закончился ('end'), вызвать dst.end();
//   - в конце подписок запустить поток вызовом src.resume().
function pipe(src, dst) {
  return null;
}
`,
  solution: `
function pipe(src, dst) {
  src.on('data', (chunk) => {
    if (dst.write(chunk) === false) {
      src.pause();
      dst.once('drain', () => src.resume());
    }
  });
  src.on('end', () => dst.end());
  src.resume();
  return dst;
}
`,
  tests: `
function makeReadable(chunks) {
  const handlers = {};
  let i = 0;
  let flowing = false;
  let ended = false;
  const api = {
    on(event, fn) {
      handlers[event] = fn;
      return api;
    },
    pause() {
      flowing = false;
    },
    resume() {
      if (flowing) return;
      flowing = true;
      while (flowing && i < chunks.length) handlers.data(chunks[i++]);
      if (flowing && i >= chunks.length && !ended) {
        ended = true;
        if (handlers.end) handlers.end();
      }
    },
  };
  return api;
}

function makeWritable(highWaterMark) {
  const written = [];
  const sizes = [];
  const drainHandlers = [];
  let buffered = 0;
  let needDrain = false;
  let ended = false;
  return {
    written,
    get ended() { return ended; },
    drainListeners: () => drainHandlers.length,
    write(chunk) {
      written.push(chunk);
      sizes.push(chunk.length);
      buffered += chunk.length;
      const ok = buffered < highWaterMark;
      if (!ok) needDrain = true;
      return ok;
    },
    once(event, fn) {
      if (event === 'drain') drainHandlers.push(fn);
    },
    end() { ended = true; },
    flushOne() {
      buffered -= sizes.shift();
      if (buffered === 0 && needDrain) {
        needDrain = false;
        drainHandlers.splice(0).forEach((h) => h());
      }
    },
  };
}

it('быстрый приёмник: все чанки записаны сразу, затем end', () => {
  const dst = makeWritable(100);
  const result = pipe(makeReadable(['aa', 'bb', 'cc']), dst);
  expect(result).toBe(dst);
  expect(dst.written).toEqual(['aa', 'bb', 'cc']);
  expect(dst.ended).toBe(true);
});

it('при write() === false источник приостанавливается и не пишет в приёмник', () => {
  const dst = makeWritable(3);
  pipe(makeReadable(['aa', 'bb', 'cc', 'dd']), dst);
  expect(dst.written).toEqual(['aa', 'bb']);
  expect(dst.ended).toBe(false);
});

it('после drain источник возобновляется, в конце вызывается end', () => {
  const dst = makeWritable(3);
  pipe(makeReadable(['aa', 'bb', 'cc', 'dd']), dst);
  dst.flushOne();
  expect(dst.written).toEqual(['aa', 'bb']);
  dst.flushOne();
  expect(dst.written).toEqual(['aa', 'bb', 'cc', 'dd']);
  expect(dst.ended).toBe(false);
  dst.flushOne();
  dst.flushOne();
  expect(dst.written).toEqual(['aa', 'bb', 'cc', 'dd']);
  expect(dst.ended).toBe(true);
});

it('на одну паузу — один слушатель drain (нет накопления)', () => {
  const dst = makeWritable(3);
  pipe(makeReadable(['aa', 'bb', 'cc', 'dd', 'ee', 'ff']), dst);
  expect(dst.drainListeners()).toBe(1);
  dst.flushOne();
  dst.flushOne();
  expect(dst.drainListeners()).toBe(1);
});

it('порядок чанков сохраняется, ничего не теряется', () => {
  const chunks = ['a', 'bb', 'ccc', 'dddd', 'e', 'ff'];
  const dst = makeWritable(4);
  pipe(makeReadable(chunks), dst);
  let guard = 0;
  while (!dst.ended && guard++ < 50) dst.flushOne();
  expect(dst.written).toEqual(chunks);
  expect(dst.ended).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема быстрого источника', text: 'Файл читается быстрее, чем уходит по сети. Если слепо вызывать `dst.write` на каждый `data`, неотправленные данные копятся в памяти приёмника. На больших файлах и медленных клиентах это приводит к падению процесса.' },
      { title: 'Пауза', text: 'Возвращаемое значение `write` — единственный сигнал давления. Получив `false`, останавливаем источник, и он перестаёт слать `data`.', code: `if (dst.write(chunk) === false) {\n  src.pause();` },
      { title: 'Возобновление по drain', text: 'Подписываемся на `drain` через `once`: каждая пауза порождает ровно один слушатель, который сам исчезнет после срабатывания. Если подписываться через `on`, слушатели начнут копиться.', code: `dst.once('drain', () => src.resume());` },
      { title: 'Завершение', text: 'Когда источник сообщил `end`, закрываем приёмник через `dst.end()`. Это даст `finish` и освободит ресурсы. И наконец `src.resume()` запускает поток — подписки уже готовы.' },
    ],
    mistakes: [
      'Подписаться на `drain` через `on` при каждой паузе: слушатели копятся, источник возобновляется несколько раз.',
      'Вызвать `src.resume()` до подписки на `data` — первые чанки потеряются.',
      'Забыть `dst.end()`: приёмник (например, HTTP-ответ) никогда не закроется.',
      'Игнорировать ошибки: `pipe` не пробрасывает ошибки между потоками и не закрывает их — для этого есть `pipeline`.',
    ],
  },
  hints: [
    'Подпишись на `data`: каждый чанк отправляй в `dst.write` и проверяй результат.',
    'Если результат `false` — `src.pause()` и `dst.once("drain", ...)`.',
    'Не забудь `end` и вызов `src.resume()` в конце; верни `dst`.',
  ],
});
