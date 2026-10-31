import { exercise, predict, quiz } from '../../src/data/types';

export const yieldPredict = predict({
  id: 'perf-yield-predict',
  level: 'M',
  code: `setTimeout(() => console.log('timer'), 0);

async function viaMicrotask() {
  for (let i = 1; i <= 2; i++) {
    console.log('micro', i);
    await Promise.resolve(); // «уступаем»?
  }
}

async function viaTimeout() {
  for (let i = 1; i <= 2; i++) {
    console.log('macro', i);
    await new Promise((r) => setTimeout(r, 0));
  }
}

viaMicrotask();
viaTimeout();
console.log('sync');`,
  expected: ['micro 1', 'macro 1', 'sync', 'micro 2', 'timer', 'macro 2'],
});

export const chunked = exercise({
  id: 'perf-chunked',
  title: '🔧 Обработка кусками с бюджетом времени',
  level: 'S',
  starter: `
// processInChunks(items, fn, { budget = 50, now, yieldToMain, signal }) → Promise<массив fn(item, i)>
// - элементы обрабатываются по порядку, результаты — в том же порядке;
// - после каждого элемента: если now() - начало_чанка >= budget И элементы ещё остались —
//   await yieldToMain(), затем начало_чанка = now();
// - в каждом чанке хотя бы один элемент (даже при budget = 0), после последнего не уступаем;
// - после каждой уступки: если signal?.aborted — отклонить промис с signal.reason.
// Первый чанк выполняется синхронно — до первой уступки.
async function processInChunks(items, fn, { budget = 50, now, yieldToMain, signal } = {}) {
  return items.map(fn);
}
`,
  solution: `
async function processInChunks(items, fn, { budget = 50, now, yieldToMain, signal } = {}) {
  const results = [];
  let start = now();
  for (let i = 0; i < items.length; i++) {
    results.push(fn(items[i], i));
    const more = i < items.length - 1;
    if (more && now() - start >= budget) {
      await yieldToMain();
      if (signal?.aborted) throw signal.reason;
      start = now();
    }
  }
  return results;
}
`,
  tests: `
function setup() {
  const s = { t: 0, log: [] };
  s.now = () => s.t;
  s.yieldToMain = () => { s.log.push('yield'); return Promise.resolve(); };
  s.fn = (x, i) => { s.t += 10; s.log.push(i); return x * 2; };
  return s;
}

it('возвращает результаты по порядку', async () => {
  const s = setup();
  const r = await processInChunks([1, 2, 3, 4, 5, 6, 7], s.fn, { budget: 25, now: s.now, yieldToMain: s.yieldToMain });
  expect(r).toEqual([2, 4, 6, 8, 10, 12, 14]);
});

it('уступает, когда бюджет исчерпан, но не после последнего элемента', async () => {
  const s = setup();
  await processInChunks([1, 2, 3, 4, 5, 6, 7], s.fn, { budget: 25, now: s.now, yieldToMain: s.yieldToMain });
  expect(s.log).toEqual([0, 1, 2, 'yield', 3, 4, 5, 'yield', 6]);
});

it('budget = 0 — по одному элементу на чанк', async () => {
  const s = setup();
  await processInChunks([1, 2, 3], s.fn, { budget: 0, now: s.now, yieldToMain: s.yieldToMain });
  expect(s.log).toEqual([0, 'yield', 1, 'yield', 2]);
});

it('первый чанк синхронный, дальше — только после уступки', async () => {
  const s = setup();
  let release;
  s.yieldToMain = () => (release ? Promise.resolve() : new Promise((r) => { release = r; }));
  const p = processInChunks([1, 2, 3, 4, 5], s.fn, { budget: 20, now: s.now, yieldToMain: s.yieldToMain });
  expect(s.log).toEqual([0, 1]);
  release();
  await p;
  expect(s.log).toEqual([0, 1, 2, 3, 4]);
});

it('после уступки проверяет signal', async () => {
  const s = setup();
  const ac = new AbortController();
  s.yieldToMain = () => { ac.abort(new Error('stop')); return Promise.resolve(); };
  await expect(
    processInChunks([1, 2, 3, 4], s.fn, { budget: 10, now: s.now, yieldToMain: s.yieldToMain, signal: ac.signal }),
  ).rejects.toThrow('stop');
  expect(s.log).toEqual([0]);
});

it('пустой массив — без уступок', async () => {
  const s = setup();
  expect(await processInChunks([], s.fn, { now: s.now, yieldToMain: s.yieldToMain })).toEqual([]);
  expect(s.log).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем бюджет',
        text: 'Уступать после каждого элемента дорого (каждый `setTimeout` — минимум несколько мс), не уступать вовсе — long task. Компромисс: работать, пока не истёк бюджет (~50 мс — граница long task), потом отдать поток.',
      },
      {
        title: 'Цикл с замером',
        text: 'Начало чанка запоминаем до цикла, после каждого элемента сравниваем `now() - start` с бюджетом. Проверка после элемента гарантирует прогресс: хотя бы один элемент на чанк.',
        code: `let start = now();
for (let i = 0; i < items.length; i++) {
  results.push(fn(items[i], i));
  if (i < items.length - 1 && now() - start >= budget) {
    await yieldToMain();
    start = now();
  }
}`,
      },
      {
        title: 'Отмена',
        text: 'Пока мы стояли в очереди, пользователь мог уйти со страницы или запустить новый поиск. Поэтому `signal` проверяем именно после `await` — это единственное место, где мир мог измениться.',
        code: `await yieldToMain();
if (signal?.aborted) throw signal.reason;`,
      },
    ],
    mistakes: [
      'Уступать через `await Promise.resolve()` — микрозадача не отпускает поток: клик и отрисовка всё равно ждут.',
      'Не сбрасывать `start` после уступки — после первого чанка будет уступка на каждом элементе.',
      'Уступать после последнего элемента — лишняя задержка результата на целый оборот цикла событий.',
    ],
  },
  hints: [
    'Async-функция выполняется синхронно до первого `await` — это и есть «первый чанк синхронно».',
    'Условие уступки: `i < items.length - 1 && now() - start >= budget`.',
  ],
});

export const rpc = exercise({
  id: 'perf-rpc',
  title: '🔧 Мини-Comlink: RPC поверх postMessage',
  level: 'S',
  starter: `
// Порт: { postMessage(data), onmessage } — как MessagePort / Worker.
//
// expose(obj, port): на сообщение { id, method, args } вызвать obj[method](...args) (может вернуть промис)
//   и ответить port.postMessage({ id, ok: true, value }) или { id, ok: false, error: сообщение_ошибки }.
//   Нет такого метода → ошибка 'Unknown method: <method>'.
//
// wrap(port) → Proxy: api.anyName(...args) отправляет { id, method: 'anyName', args } и возвращает промис.
//   id уникальны и растут; ответы могут прийти не по порядку — сопоставлять по id;
//   ok: false → reject(new Error(error)).
//   api.then должен быть undefined — иначе await api зависнет (прокси притворится промисом).
function expose(obj, port) {}

function wrap(port) {
  return {};
}
`,
  solution: `
function expose(obj, port) {
  port.onmessage = async ({ data }) => {
    const { id, method, args } = data;
    try {
      if (typeof obj[method] !== 'function') throw new Error('Unknown method: ' + method);
      const value = await obj[method](...args);
      port.postMessage({ id, ok: true, value });
    } catch (e) {
      port.postMessage({ id, ok: false, error: e.message });
    }
  };
}

function wrap(port) {
  let nextId = 1;
  const pending = new Map();
  port.onmessage = ({ data }) => {
    const p = pending.get(data.id);
    if (!p) return;
    pending.delete(data.id);
    if (data.ok) p.resolve(data.value);
    else p.reject(new Error(data.error));
  };
  return new Proxy({}, {
    get(_, method) {
      if (method === 'then') return undefined;
      return (...args) => new Promise((resolve, reject) => {
        const id = nextId++;
        pending.set(id, { resolve, reject });
        port.postMessage({ id, method, args });
      });
    },
  });
}
`,
  tests: `
function channel() {
  const sent = [];
  const a = { onmessage: null, postMessage(d) { sent.push(d); queueMicrotask(() => b.onmessage?.({ data: structuredClone(d) })); } };
  const b = { onmessage: null, postMessage(d) { queueMicrotask(() => a.onmessage?.({ data: structuredClone(d) })); } };
  return { a, b, sent };
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

it('вызывает метод на другой стороне и возвращает результат', async () => {
  const { a, b } = channel();
  expose({ add: (x, y) => x + y }, b);
  const api = wrap(a);
  expect(await api.add(2, 3)).toBe(5);
});

it('поддерживает асинхронные методы', async () => {
  const { a, b } = channel();
  expose({ async hash(s) { await sleep(5); return s.length; } }, b);
  expect(await wrap(a).hash('hello')).toBe(5);
});

it('шлёт { id, method, args } с растущими id', async () => {
  const { a, b, sent } = channel();
  expose({ f: (x) => x }, b);
  const api = wrap(a);
  await Promise.all([api.f(1), api.f(2)]);
  expect(sent).toEqual([{ id: sent[0].id, method: 'f', args: [1] }, { id: sent[0].id + 1, method: 'f', args: [2] }]);
});

it('сопоставляет ответы по id, даже если они пришли не по порядку', async () => {
  const { a, b } = channel();
  expose({ slow: async () => { await sleep(20); return 'slow'; }, fast: () => 'fast' }, b);
  const api = wrap(a);
  const order = [];
  const r = await Promise.all([api.slow().then((v) => (order.push(v), v)), api.fast().then((v) => (order.push(v), v))]);
  expect(r).toEqual(['slow', 'fast']);
  expect(order).toEqual(['fast', 'slow']);
});

it('ошибка метода → reject с тем же сообщением', async () => {
  const { a, b } = channel();
  expose({ boom() { throw new Error('бум'); } }, b);
  await expect(wrap(a).boom()).rejects.toThrow('бум');
});

it('неизвестный метод → Unknown method', async () => {
  const { a, b } = channel();
  expose({}, b);
  await expect(wrap(a).nope()).rejects.toThrow('Unknown method: nope');
});

it('прокси не thenable: await api возвращает сам прокси', async () => {
  const { a, b } = channel();
  expose({ ping: () => 'pong' }, b);
  const api = wrap(a);
  expect(api.then).toBeUndefined();
  const same = await api;
  expect(await same.ping()).toBe('pong');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея',
        text: '`postMessage` — это «выстрелил и забыл». Чтобы получить вызов функции с результатом, нужен протокол: запрос с `id`, ответ с тем же `id`, таблица ожидающих промисов.',
      },
      {
        title: 'Сторона воркера',
        text: 'Обработчик ищет метод, ждёт результат (через `await` — так одинаково работают синхронные и асинхронные методы) и всегда отвечает — в том числе ошибкой. Ошибку передаём строкой: объект с методами через structured clone не пройдёт.',
        code: `port.onmessage = async ({ data }) => {
  const { id, method, args } = data;
  try {
    if (typeof obj[method] !== 'function') throw new Error('Unknown method: ' + method);
    port.postMessage({ id, ok: true, value: await obj[method](...args) });
  } catch (e) {
    port.postMessage({ id, ok: false, error: e.message });
  }
};`,
      },
      {
        title: 'Таблица ожидающих',
        text: 'На стороне вызова `Map<id, {resolve, reject}>`. Ответ находит свою запись по `id`, поэтому порядок ответов не важен.',
        code: `const pending = new Map();
port.onmessage = ({ data }) => {
  const p = pending.get(data.id);
  pending.delete(data.id);
  data.ok ? p.resolve(data.value) : p.reject(new Error(data.error));
};`,
      },
      {
        title: 'Proxy и then',
        text: 'Любое имя свойства превращаем в функцию-вызов. Но `await x` проверяет `x.then` — если прокси вернёт функцию, `await` вызовет её как промис и зависнет навсегда. Поэтому `then` — исключение.',
        code: `new Proxy({}, {
  get(_, method) {
    if (method === 'then') return undefined;
    return (...args) => new Promise((resolve, reject) => {
      const id = nextId++;
      pending.set(id, { resolve, reject });
      port.postMessage({ id, method, args });
    });
  },
});`,
      },
    ],
    mistakes: [
      'Резолвить «первый ожидающий» вместо поиска по `id` — медленный и быстрый вызов перепутают результаты.',
      'Отправлять сам объект ошибки или функцию — structured clone не умеет функции (DataCloneError).',
      'Забыть про `then` в Proxy — `await wrap(port)` или возврат прокси из async-функции зависает.',
    ],
  },
  hints: [
    'Нужны счётчик id и `Map` ожидающих промисов в замыкании `wrap`.',
    'В `get` прокси сначала проверь `method === \'then\'`.',
  ],
});

export const transferQuiz = quiz({
  id: 'perf-transfer-quiz',
  level: 'M',
  question: 'Что верно после этого кода?',
  code: `const buf = new ArrayBuffer(64 * 1024 * 1024);
const bytes = new Uint8Array(buf);
worker.postMessage(buf, [buf]);`,
  options: [
    {
      text: 'buf.byteLength и bytes.length стали 0',
      correct: true,
      explain: 'Буфер «отсоединён» (detached): владение перешло воркеру, все представления над ним в главном потоке теперь пустые.',
    },
    {
      text: '64 МБ не копируются — передаётся владение памятью',
      correct: true,
      explain: 'В этом смысл transfer: O(1) вместо structured clone, который копирует байты.',
    },
    {
      text: 'В главном потоке остаётся копия, воркер получает оригинал',
      explain: 'Так было бы без второго аргумента: postMessage(buf) клонирует, и оба потока имеют по своей копии.',
    },
    {
      text: 'Этот же buf можно сразу передать другому воркеру',
      explain: 'Отсоединённый буфер передать нельзя — postMessage бросит DataCloneError.',
    },
    {
      text: 'Главный поток и воркер теперь видят одну и ту же память',
      explain: 'Общая память — это SharedArrayBuffer (и нужна изоляция COOP/COEP). Transfer не делится, а отдаёт.',
    },
  ],
});
