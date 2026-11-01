import { exercise, quiz } from '../../src/data/types';

export const workerQuiz = quiz({
  id: 'pl-worker-quiz',
  level: 'M',
  question: 'Что верно про Web Workers и передачу данных? (несколько ответов)',
  options: [
    { text: 'У воркера нет доступа к DOM и `window`: он работает в отдельном потоке и общается с основным только сообщениями (`postMessage`)', correct: true, explain: 'Поэтому воркеры годятся для вычислений (парсинг, сжатие, поиск, криптография), а не для работы с интерфейсом. Для рисования есть `OffscreenCanvas`.' },
    { text: '`postMessage` копирует данные алгоритмом структурного клонирования; большие `ArrayBuffer` можно **передать** (transfer) без копирования — после этого у отправителя буфер становится пустым', correct: true, explain: '`worker.postMessage(buf, [buf])`: передача мгновенна, но использовать `buf` в отправителе больше нельзя (`byteLength === 0`).' },
    { text: 'Если в воркер отправить функцию или экземпляр класса с методами, он придёт целиком вместе с методами', explain: 'Функции клонировать нельзя (`DataCloneError`); экземпляры класса теряют прототип и приходят простыми объектами.' },
    { text: '`SharedArrayBuffer` доступен на любой странице без дополнительных условий', explain: 'Нужна кросс-доменная изоляция (`Cross-Origin-Opener-Policy: same-origin` и `Cross-Origin-Embedder-Policy: require-corp`), иначе его нет — из-за атак класса Spectre.' },
  ],
});

export const wasmQuiz = quiz({
  id: 'pl-wasm-quiz',
  level: 'M',
  question: 'В каком случае WebAssembly действительно оправдан?',
  options: [
    { text: 'Тяжёлые вычисления над массивами чисел или байтов (кодеки, обработка изображений, физика, парсеры, шифрование) либо готовая библиотека на C/C++/Rust (SQLite, ffmpeg, Photoshop-фильтры)', correct: true, explain: 'Вычислений много, границу JS ↔ WASM пересекают редко и большими порциями — выигрыш ощутим. Готовый код не нужно переписывать.' },
    { text: 'Чтобы ускорить работу с DOM: WASM быстрее JS при обновлении элементов', explain: 'У WASM нет прямого доступа к DOM — вызовы идут через JS-прослойку, так что быстрее не будет.' },
    { text: 'Чтобы ускорить загрузку страницы с небольшими запросами к API', explain: 'Узкое место — сеть и рендеринг, а не вычисления. WASM-модуль ещё и нужно скачать и скомпилировать.' },
    { text: 'Всегда, потому что WASM быстрее JS в любых сценариях', explain: 'Современный JIT очень быстр; на небольших объёмах данных накладные расходы на копирование через границу сводят выигрыш на нет.' },
  ],
});

export const chunkExercise = exercise({
  id: 'pl-split-chunks',
  title: 'Раздать работу воркерам поровну',
  level: 'J',
  starter: `
// Тяжёлую задачу делят между воркерами: каждому — свой кусок массива.
// splitIntoChunks(items, n) -> массив из РОВНО n кусков (массивов) подряд, сохраняя порядок элементов.
//   Размеры отличаются не больше чем на 1: первые (items.length % n) кусков получают на один элемент больше.
//   Если элементов меньше, чем n, лишние куски — пустые массивы. Исходный массив не менять.
function splitIntoChunks(items, n) {
  return [];
}
`,
  solution: `
function splitIntoChunks(items, n) {
  const base = Math.floor(items.length / n);
  const extra = items.length % n;
  const chunks = [];
  let start = 0;
  for (let i = 0; i < n; i++) {
    const size = base + (i < extra ? 1 : 0);
    chunks.push(items.slice(start, start + size));
    start += size;
  }
  return chunks;
}
`,
  tests: `
it('делит поровну', () => {
  expect(splitIntoChunks([1, 2, 3, 4, 5, 6], 3)).toEqual([[1, 2], [3, 4], [5, 6]]);
});

it('остаток раздаётся первым кускам', () => {
  expect(splitIntoChunks([1, 2, 3, 4, 5, 6, 7], 3)).toEqual([[1, 2, 3], [4, 5], [6, 7]]);
});

it('элементов меньше, чем кусков — лишние пустые', () => {
  expect(splitIntoChunks([1, 2], 4)).toEqual([[1], [2], [], []]);
  expect(splitIntoChunks([], 2)).toEqual([[], []]);
});

it('один кусок — копия всего массива; исходный массив не меняется', () => {
  const src = [1, 2, 3];
  const [only] = splitIntoChunks(src, 1);
  expect(only).toEqual([1, 2, 3]);
  expect(only).not.toBe(src);
  expect(src).toEqual([1, 2, 3]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем делить', text: 'Один воркер выполняет код последовательно, как и основной поток. Ускорение даёт только параллелизм: разрезать данные на части, отдать частям отдельные воркеры (по числу ядер, `navigator.hardwareConcurrency`) и собрать результаты.' },
      { title: 'Честное деление', text: 'Если делить «по `ceil(len / n)`», последний воркер получит мало работы, а то и ничего. Лучше базовый размер `floor(len / n)` и по одному лишнему элементу первым `len % n` кускам: нагрузка выравнивается.', code: `const size = base + (i < extra ? 1 : 0);` },
      { title: 'Порядок', text: 'Куски идут подряд и сохраняют порядок, поэтому результаты можно склеить обратно, не сортируя. Если куски независимы (карта-свёртка, как у map-reduce), порядок важен только при сборке.' },
    ],
    mistakes: [
      'Делить на куски по `ceil`: последние воркеры простаивают или получают пустой кусок неожиданно для остального кода.',
      'Возвращать меньше `n` кусков, когда элементов мало: вызывающий код ждёт ответ от каждого воркера.',
      'Отправлять каждому воркеру весь массив и фильтровать внутри: копирование данных съедает выигрыш.',
    ],
  },
  hints: [
    'Базовый размер — `Math.floor(items.length / n)`, остаток — `items.length % n`.',
    'Размер i-го куска: `base + (i < extra ? 1 : 0)`; сдвигайте начало на размер куска.',
  ],
});

export const leaderExercise = exercise({
  id: 'pl-pick-leader',
  title: 'Лидер среди вкладок',
  level: 'M',
  starter: `
// Несколько вкладок одного сайта через BroadcastChannel должны выбрать одну «главную»: она одна держит WebSocket
// и рассылает данные остальным. Вкладки периодически шлют heartbeat.
// pickLeader(tabs, now, ttl, current) -> id лидера или null
//   tabs — [{ id, createdAt, lastBeat }]; вкладка жива, если now - lastBeat < ttl.
//   • если текущий лидер current всё ещё жив — он остаётся (лидера не меняют без нужды);
//   • иначе лидер — живая вкладка с наименьшим createdAt (самая старая), при равенстве — с наименьшим id (строки);
//   • живых нет — null. Входные данные не менять.
function pickLeader(tabs, now, ttl, current) {
  return null;
}
`,
  solution: `
function pickLeader(tabs, now, ttl, current) {
  const alive = tabs.filter((t) => now - t.lastBeat < ttl);
  if (alive.length === 0) return null;
  if (current != null && alive.some((t) => t.id === current)) return current;
  const sorted = [...alive].sort((a, b) => a.createdAt - b.createdAt || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return sorted[0].id;
}
`,
  tests: `
const tabs = [
  { id: 'c', createdAt: 300, lastBeat: 990 },
  { id: 'a', createdAt: 100, lastBeat: 990 },
  { id: 'b', createdAt: 200, lastBeat: 990 },
];

it('выбирается самая старая живая вкладка', () => {
  expect(pickLeader(tabs, 1000, 100, undefined)).toBe('a');
});

it('мёртвые вкладки пропускаются', () => {
  const t = [{ id: 'a', createdAt: 100, lastBeat: 100 }, tabs[0], tabs[2]];
  expect(pickLeader(t, 1000, 100, undefined)).toBe('b');
});

it('текущий живой лидер сохраняется, даже если он не самый старый', () => {
  expect(pickLeader(tabs, 1000, 100, 'c')).toBe('c');
});

it('текущий лидер умер — выбирается новый', () => {
  const t = tabs.map((x) => (x.id === 'c' ? { ...x, lastBeat: 100 } : x));
  expect(pickLeader(t, 1000, 100, 'c')).toBe('a');
});

it('равные createdAt разрешаются по id', () => {
  const t = [
    { id: 'y', createdAt: 5, lastBeat: 999 },
    { id: 'x', createdAt: 5, lastBeat: 999 },
  ];
  expect(pickLeader(t, 1000, 100, null)).toBe('x');
});

it('живых нет — null; вход не меняется', () => {
  expect(pickLeader(tabs, 5000, 100, 'a')).toBeNull();
  expect(pickLeader([], 1, 1, null)).toBeNull();
  expect(tabs.map((t) => t.id)).toEqual(['c', 'a', 'b']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем лидер', text: 'Десять вкладок приложения — это десять WebSocket-соединений, десять опросов и десять одинаковых синхронизаций с сервером. Лучше одна вкладка-лидер работает с сетью, а остальные получают данные через `BroadcastChannel` или `SharedWorker`.' },
      { title: 'Жив ли лидер', text: 'Закрытая вкладка редко успевает попрощаться (крах, замороженная вкладка в фоне), поэтому вкладки шлют heartbeat, а «живость» определяется по таймауту — как presence в [48/03](/learn/48-platform/03-collab-yjs).', code: `now - t.lastBeat < ttl` },
      { title: 'Стабильность', text: 'Менять лидера при каждом новом участнике нельзя: связь рвалась бы без повода. Пока текущий лидер жив — он остаётся; выбор происходит, лишь когда он пропал, и детерминирован (старейшая, затем по id), чтобы все вкладки получили один и тот же ответ.' },
      { title: 'Готовое решение', text: 'В браузерах есть `navigator.locks.request(name, callback)` (Web Locks API): замок держит ровно одна вкладка, а при её закрытии замок освобождается автоматически — лидерство без heartbeat. Модель выше показывает суть алгоритма и пригодится там, где замков нет.' },
    ],
    mistakes: [
      'Выбирать лидера по случайному числу: вкладки с разными случайностями выберут разных лидеров.',
      'Не обработать смерть лидера: данные перестают приходить во всех вкладках.',
      'Хранить «лидерство» в `localStorage` без таймаута: после краша флаг остаётся навсегда.',
    ],
  },
  hints: [
    'Сначала оставьте живые вкладки: `now - lastBeat < ttl`.',
    'Если `current` среди живых — вернуть его.',
    'Иначе отсортируйте копию по `createdAt`, затем по `id`.',
  ],
});

export const rpcExercise = exercise({
  id: 'pl-create-rpc',
  title: '🔧 createRpc: запрос/ответ поверх postMessage',
  level: 'S',
  starter: `
// postMessage — «выстрелил и забыл», ответ приходит отдельным сообщением. Чтобы получить обычный вызов функции, запросы нумеруют.
// createRpc(port) — port = { postMessage(msg), onmessage: null | (msg) => void } (подставной воркер; msg — само сообщение, не событие)
//   rpc.call(method, params) -> Promise:
//     • отправляет port.postMessage({ id, method, params }) с id = 1, 2, 3…;
//     • ответ { id, result } — resolve(result); ответ { id, error } (error — строка) — reject(new Error(error));
//     • ответы могут приходить в любом порядке; ответ с неизвестным id игнорируется;
//   rpc.on(event, handler) -> функция отписки: сообщение { event, data } (без id) вызывает обработчики события с data;
//   rpc.pending() -> число вызовов, ожидающих ответа;
//   rpc.close() -> все ожидающие вызовы отклоняются Error('closed'), port.onmessage = null, а новые call сразу отклоняются Error('closed').
//   Подписка port.onmessage выполняется при создании rpc.
function createRpc(port) {
  return {
    call: async () => undefined,
    on: () => () => {},
    pending: () => 0,
    close: () => {},
  };
}
`,
  solution: `
function createRpc(port) {
  let nextId = 1;
  let closed = false;
  const waiting = new Map();
  const handlers = new Map();

  port.onmessage = (msg) => {
    if (msg && msg.id !== undefined) {
      const w = waiting.get(msg.id);
      if (!w) return;
      waiting.delete(msg.id);
      if (msg.error !== undefined) w.reject(new Error(msg.error));
      else w.resolve(msg.result);
    } else if (msg && msg.event !== undefined) {
      for (const h of [...(handlers.get(msg.event) ?? [])]) h(msg.data);
    }
  };

  return {
    call(method, params) {
      if (closed) return Promise.reject(new Error('closed'));
      const id = nextId++;
      return new Promise((resolve, reject) => {
        waiting.set(id, { resolve, reject });
        port.postMessage({ id, method, params });
      });
    },
    on(event, handler) {
      if (!handlers.has(event)) handlers.set(event, new Set());
      handlers.get(event).add(handler);
      return () => handlers.get(event)?.delete(handler);
    },
    pending: () => waiting.size,
    close() {
      closed = true;
      port.onmessage = null;
      for (const w of waiting.values()) w.reject(new Error('closed'));
      waiting.clear();
    },
  };
}
`,
  tests: `
function makePort() {
  const sent = [];
  const port = {
    sent,
    onmessage: null,
    postMessage: (msg) => { sent.push(msg); },
    reply: (msg) => port.onmessage && port.onmessage(msg),
  };
  return port;
}

it('отправляет запросы с возрастающим id', () => {
  const port = makePort();
  const rpc = createRpc(port);
  rpc.call('sum', [1, 2]);
  rpc.call('parse', 'x');
  expect(port.sent).toEqual([
    { id: 1, method: 'sum', params: [1, 2] },
    { id: 2, method: 'parse', params: 'x' },
  ]);
  expect(rpc.pending()).toBe(2);
});

it('ответы сопоставляются по id, порядок не важен', async () => {
  const port = makePort();
  const rpc = createRpc(port);
  const a = rpc.call('a');
  const b = rpc.call('b');
  port.reply({ id: 2, result: 'B' });
  port.reply({ id: 1, result: 'A' });
  expect(await a).toBe('A');
  expect(await b).toBe('B');
  expect(rpc.pending()).toBe(0);
});

it('ошибка воркера отклоняет только свой вызов', async () => {
  const port = makePort();
  const rpc = createRpc(port);
  const bad = rpc.call('bad');
  const good = rpc.call('good');
  port.reply({ id: 1, error: 'boom' });
  port.reply({ id: 2, result: 42 });
  await expect(bad).rejects.toThrow('boom');
  expect(await good).toBe(42);
});

it('ответ с неизвестным или повторным id игнорируется', async () => {
  const port = makePort();
  const rpc = createRpc(port);
  const p = rpc.call('x');
  port.reply({ id: 99, result: 'чужой' });
  port.reply({ id: 1, result: 'ok' });
  port.reply({ id: 1, result: 'повтор' });
  expect(await p).toBe('ok');
});

it('события без id доставляются подписчикам; отписка работает', () => {
  const port = makePort();
  const rpc = createRpc(port);
  const got = [];
  const off = rpc.on('progress', (d) => got.push(d));
  rpc.on('progress', (d) => got.push('второй:' + d));
  port.reply({ event: 'progress', data: 10 });
  off();
  port.reply({ event: 'progress', data: 20 });
  port.reply({ event: 'другое', data: 1 });
  expect(got).toEqual([10, 'второй:10', 'второй:20']);
});

it('close отклоняет ожидающие вызовы и новые', async () => {
  const port = makePort();
  const rpc = createRpc(port);
  const p = rpc.call('x');
  rpc.close();
  await expect(p).rejects.toThrow('closed');
  await expect(rpc.call('y')).rejects.toThrow('closed');
  expect(port.onmessage).toBeNull();
  expect(rpc.pending()).toBe(0);
  expect(port.sent.length).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Проблема postMessage', text: '`postMessage` ничего не возвращает; ответ придёт позже отдельным событием `message`. Когда запросов несколько и они выполняются разное время, нужно знать, на какой из них ответ. Поэтому каждому запросу присваивают `id` и хранят таблицу «id → resolve/reject».' },
      { title: 'Таблица ожидающих', text: '`call` создаёт обещание, кладёт в `Map` пару `resolve/reject` и отправляет сообщение. Пришёл ответ — достаём запись по `id`, удаляем и завершаем обещание. Удаление защищает от повторного ответа и утечки памяти.', code: `const w = waiting.get(msg.id);\nif (!w) return;\nwaiting.delete(msg.id);` },
      { title: 'Ошибки и события', text: 'Ошибку воркера нельзя пробросить исключением (оно происходит в другом потоке): её передают в ответе (`{ id, error }`), а на этой стороне превращают в `reject`. Сообщения без `id` — события от воркера (прогресс, логи): им нужны подписки. Так устроены Comlink и аналоги.' },
      { title: 'Закрытие', text: 'Когда воркер завершён (`terminate()`) или упал, ожидающие вызовы никогда не получат ответ — их нужно отклонить, иначе `await` зависнет навсегда. В реальном коде к этому добавляют таймаут вызова и обработку `worker.onerror`.' },
    ],
    mistakes: [
      'Один общий обработчик `onmessage` без `id`: ответы путаются между вызовами.',
      'Не удалять запись из таблицы: утечка памяти и возможность «двойного ответа».',
      'Пробрасывать объект `Error` через `postMessage` как есть и терять сообщение/стек: передавайте строку или простой объект.',
      'Забыть `close`: после падения воркера промисы висят навсегда, интерфейс «крутится» бесконечно.',
    ],
  },
  hints: [
    'Храните `waiting = new Map()` из `id` в `{ resolve, reject }` и счётчик `nextId`.',
    'В `port.onmessage` различайте сообщения: есть `id` — ответ, есть `event` — событие.',
    'При `close` пройдите по `waiting`, отклоните всё и очистите таблицу.',
  ],
});

export const poolExercise = exercise({
  id: 'pl-create-worker-pool',
  title: '🔧 createPool: пул воркеров с очередью задач',
  level: 'S',
  starter: `
// Создавать воркер на каждую задачу дорого (загрузка скрипта, память), запускать сотню одновременно — вредно.
// createPool({ spawn, size }) -> { run, stats }
//   spawn() -> worker = { run(task) -> Promise } — создаёт нового воркера;
//   run(task) -> Promise результата:
//     • задача сразу уходит свободному воркеру; если свободных нет, но создано меньше size — вызывается spawn() (лениво);
//     • иначе задача ждёт в очереди (FIFO) и стартует, когда какой-нибудь воркер освободится;
//     • одновременно выполняется не больше size задач; воркеры переиспользуются;
//     • ошибка задачи отклоняет только её промис, воркер освобождается и продолжает работать;
//   stats() -> { workers: сколько создано, busy: сколько занято, queued: сколько ждёт }.
//   Освобождение воркера и обновление stats происходит ДО того, как промис задачи станет выполненным.
function createPool({ spawn, size }) {
  return {
    run: async () => undefined,
    stats: () => ({ workers: 0, busy: 0, queued: 0 }),
  };
}
`,
  solution: `
function createPool({ spawn, size }) {
  const idle = [];
  const queue = [];
  let total = 0;
  let busy = 0;

  function pump() {
    while (queue.length > 0) {
      let worker;
      if (idle.length > 0) worker = idle.shift();
      else if (total < size) {
        worker = spawn();
        total++;
      } else break;
      const job = queue.shift();
      busy++;
      const finish = (settle, value) => {
        busy--;
        idle.push(worker);
        settle(value);
        pump();
      };
      let p;
      try {
        p = Promise.resolve(worker.run(job.task));
      } catch (error) {
        p = Promise.reject(error);
      }
      p.then((v) => finish(job.resolve, v), (e) => finish(job.reject, e));
    }
  }

  return {
    run(task) {
      return new Promise((resolve, reject) => {
        queue.push({ task, resolve, reject });
        pump();
      });
    },
    stats: () => ({ workers: total, busy, queued: queue.length }),
  };
}
`,
  tests: `
function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
function makeSpawn() {
  const workers = [];
  const spawn = () => {
    const w = { runs: [], gates: [] };
    w.run = (task) => {
      const d = deferred();
      w.runs.push(task);
      w.gates.push(d);
      return d.promise;
    };
    workers.push(w);
    return w;
  };
  spawn.workers = workers;
  return spawn;
}

it('воркеры создаются лениво и не больше size', () => {
  const spawn = makeSpawn();
  const pool = createPool({ spawn, size: 2 });
  expect(spawn.workers.length).toBe(0);
  pool.run('t1');
  expect(spawn.workers.length).toBe(1);
  pool.run('t2');
  pool.run('t3');
  pool.run('t4');
  expect(spawn.workers.length).toBe(2);
  expect(pool.stats()).toEqual({ workers: 2, busy: 2, queued: 2 });
});

it('очередь FIFO: освободившийся воркер берёт следующую задачу', async () => {
  const spawn = makeSpawn();
  const pool = createPool({ spawn, size: 1 });
  const p1 = pool.run('t1');
  const p2 = pool.run('t2');
  const p3 = pool.run('t3');
  const [w] = spawn.workers;
  expect(w.runs).toEqual(['t1']);
  w.gates[0].resolve('r1');
  expect(await p1).toBe('r1');
  expect(w.runs).toEqual(['t1', 't2']);
  w.gates[1].resolve('r2');
  expect(await p2).toBe('r2');
  w.gates[2].resolve('r3');
  expect(await p3).toBe('r3');
  expect(pool.stats()).toEqual({ workers: 1, busy: 0, queued: 0 });
});

it('свободный воркер переиспользуется, новый не создаётся', async () => {
  const spawn = makeSpawn();
  const pool = createPool({ spawn, size: 3 });
  const p1 = pool.run('a');
  spawn.workers[0].gates[0].resolve(1);
  await p1;
  const p2 = pool.run('b');
  expect(spawn.workers.length).toBe(1);
  spawn.workers[0].gates[1].resolve(2);
  await p2;
});

it('ошибка задачи отклоняет только её, воркер остаётся рабочим', async () => {
  const spawn = makeSpawn();
  const pool = createPool({ spawn, size: 1 });
  const bad = pool.run('bad');
  const good = pool.run('good');
  spawn.workers[0].gates[0].reject(new Error('fail'));
  await expect(bad).rejects.toThrow('fail');
  expect(spawn.workers[0].runs).toEqual(['bad', 'good']);
  spawn.workers[0].gates[1].resolve('ok');
  expect(await good).toBe('ok');
});

it('синхронная ошибка worker.run тоже отклоняет задачу', async () => {
  const pool = createPool({
    size: 1,
    spawn: () => ({ run: () => { throw new Error('sync'); } }),
  });
  await expect(pool.run('x')).rejects.toThrow('sync');
  expect(pool.stats()).toEqual({ workers: 1, busy: 0, queued: 0 });
});

it('stats обновлён к моменту завершения промиса', async () => {
  const spawn = makeSpawn();
  const pool = createPool({ spawn, size: 2 });
  const p = pool.run('t');
  spawn.workers[0].gates[0].resolve(1);
  await p;
  expect(pool.stats().busy).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем пул', text: 'Воркер — это отдельный поток со своим скриптом и памятью. Создание стоит десятки миллисекунд и мегабайты; бесконтрольный запуск сотен воркеров замедляет всё. Пул держит ограниченное число воркеров (обычно `hardwareConcurrency − 1`) и раздаёт им задачи.' },
      { title: 'Очередь и насос', text: 'Задача сначала попадает в очередь, потом функция-«насос» (`pump`) пытается её пристроить: свободному воркеру, новому (если лимит не исчерпан) или оставляет ждать. Насос запускают при добавлении задачи и при каждом освобождении воркера.', code: `if (idle.length > 0) worker = idle.shift();\nelse if (total < size) { worker = spawn(); total++; }\nelse break;` },
      { title: 'Освобождение до результата', text: 'Воркер возвращается в пул и счётчики обновляются **до** `resolve`: иначе код, получивший результат, увидит устаревшую статистику, а следующая задача зря подождёт. Ошибки обрабатываются так же: воркер не должен «терять» слот после сбоя.' },
      { title: 'Что дальше в реальности', text: 'Добавляют: приоритеты и отмену задач, таймаут (зависший воркер завершают `terminate()` и создают нового), передачу больших буферов через transfer, прогрев пула. Готовые библиотеки: Comlink + Workerpool, Piscina (Node).' },
    ],
    mistakes: [
      'Создавать воркер на каждую задачу: накладные расходы больше пользы.',
      'Не ограничить число воркеров: перегрузка процессора и памяти на слабых устройствах.',
      'Потерять воркер после ошибки (не вернуть в пул): через несколько сбоев пул «пуст», задачи не выполняются.',
      'Запускать задачи до того, как обновлено состояние пула: гонки счётчиков.',
    ],
  },
  hints: [
    'Храните `idle` (свободные воркеры), `queue` задач, счётчики `total` и `busy`.',
    'Сделайте `pump()`: пока очередь не пуста — найти воркера (свободный или новый) и запустить задачу.',
    'В обработчике завершения: `busy--`, вернуть воркера в `idle`, затем `resolve/reject` и снова `pump()`.',
    'Синхронное исключение из `worker.run` оберните в `try/catch` и превратите в отклонённый промис.',
  ],
});
