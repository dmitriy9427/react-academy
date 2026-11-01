import { exercise, quiz } from '../../src/data/types';

export const blockingQuiz = quiz({
  id: 'node-blocking-quiz',
  level: 'M',
  question: 'HTTP-эндпойнт считает `crypto.pbkdf2Sync(...)` на 300 мс, и под нагрузкой остальные запросы тормозят. Что реально поможет? (несколько ответов)',
  options: [
    { text: 'Заменить на асинхронный `crypto.pbkdf2`: вычисление уйдёт в пул потоков libuv, а цикл событий останется свободным', correct: true, explain: 'Асинхронные `crypto`, `zlib`, `fs` и `dns.lookup` выполняются в пуле потоков libuv (по умолчанию 4 потока). Основной поток только принимает результат.' },
    { text: 'Вынести расчёт в `worker_threads`: он выполнится в отдельном потоке со своим циклом событий', correct: true, explain: 'Для собственного CPU-кода (парсинг, сжатие, обработка изображений) это штатное решение: основной поток остаётся отзывчивым.' },
    { text: 'Объявить обработчик `async function` и вызвать `await` перед `pbkdf2Sync`', explain: '`async` не создаёт потоков. Синхронный вызов выполнится в основном потоке до первого реального ожидания, цикл событий по-прежнему заблокирован.' },
    { text: 'Обернуть вызов в `new Promise((resolve) => resolve(pbkdf2Sync(...)))`', explain: 'Функция-исполнитель промиса выполняется синхронно. Промис лишь упаковывает уже вычисленный результат.' },
  ],
});

export const scaleQuiz = quiz({
  id: 'node-scale-quiz',
  level: 'M',
  question: 'Stateless HTTP-API на сервере с 8 ядрами загружает только одно ядро. Какой подход самый простой и подходящий?',
  options: [
    { text: 'Запустить несколько процессов (`cluster` или менеджер процессов вроде PM2, либо несколько контейнеров за балансировщиком)', correct: true, explain: 'У процессов своя память и свой цикл событий, поэтому каждый обслуживает запросы независимо. Для stateless-сервера это самый простой способ загрузить все ядра.' },
    { text: 'Создать `worker_threads` на каждый HTTP-запрос и считать всё в нём', explain: 'Поток на запрос дорог (старт воркера — десятки миллисекунд и мегабайты памяти). Воркеры нужны для редких тяжёлых вычислений, а не для обычной обработки запросов, где узкое место — I/O.' },
    { text: 'Увеличить `UV_THREADPOOL_SIZE` до 8: JavaScript начнёт выполняться на всех ядрах', explain: 'Пул libuv обслуживает только отдельные операции (файлы, DNS, `crypto`). JavaScript-код приложения по-прежнему выполняется одним потоком.' },
    { text: 'Использовать `async/await` везде: тогда Node распараллелит обработчики', explain: '`async/await` управляет порядком, а не параллелизмом. Все обработчики всё равно работают на одном потоке по очереди.' },
  ],
});

export const splitRanges = exercise({
  id: 'node-split-ranges',
  title: 'Разбить работу между воркерами',
  level: 'J',
  starter: `
// splitRanges(total, parts) -> массив диапазонов [start, end) (end не включается),
// которые покрывают числа 0..total-1 без пропусков и пересечений.
//   - размеры диапазонов отличаются не больше чем на 1, бо́льшие — в начале;
//   - пустые диапазоны не возвращаются (если parts > total, их total штук по 1);
//   - parts < 1 → бросить ошибку.
// splitRanges(10, 3) -> [[0, 4], [4, 7], [7, 10]]
function splitRanges(total, parts) {
  return null;
}
`,
  solution: `
function splitRanges(total, parts) {
  if (parts < 1) throw new Error('parts must be >= 1');
  const base = Math.floor(total / parts);
  const extra = total % parts;
  const ranges = [];
  let start = 0;
  for (let i = 0; i < parts; i++) {
    const size = base + (i < extra ? 1 : 0);
    if (size === 0) break;
    ranges.push([start, start + size]);
    start += size;
  }
  return ranges;
}
`,
  tests: `
it('делит поровну', () => {
  expect(splitRanges(9, 3)).toEqual([[0, 3], [3, 6], [6, 9]]);
});

it('остаток раздаётся первым диапазонам', () => {
  expect(splitRanges(10, 3)).toEqual([[0, 4], [4, 7], [7, 10]]);
  expect(splitRanges(11, 4)).toEqual([[0, 3], [3, 6], [6, 9], [9, 11]]);
});

it('не возвращает пустых диапазонов', () => {
  expect(splitRanges(2, 5)).toEqual([[0, 1], [1, 2]]);
  expect(splitRanges(0, 3)).toEqual([]);
});

it('покрывает всё без пропусков и пересечений', () => {
  for (const [total, parts] of [[100, 7], [1, 1], [13, 13], [1000, 8]]) {
    const r = splitRanges(total, parts);
    expect(r[0][0]).toBe(0);
    expect(r[r.length - 1][1]).toBe(total);
    for (let i = 1; i < r.length; i++) expect(r[i][0]).toBe(r[i - 1][1]);
  }
});

it('parts < 1 — ошибка', () => {
  expect(() => splitRanges(10, 0)).toThrow();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это воркерам', text: 'Чтобы посчитать сумму на 4 воркерах, нужно раздать каждому свой кусок данных. Если один получит всё, а остальные ничего, выигрыша не будет.' },
      { title: 'Базовый размер и остаток', text: 'Каждому достаётся `floor(total / parts)`, а `total % parts` оставшихся единиц раздаём по одной первым диапазонам.', code: `const base = Math.floor(total / parts);\nconst extra = total % parts;` },
      { title: 'Размер каждого диапазона', text: 'Для диапазона номер `i`: `base + 1`, если `i < extra`, иначе `base`. Так размеры отличаются не больше чем на 1.', code: `const size = base + (i < extra ? 1 : 0);` },
      { title: 'Накопление границы', text: 'Начало следующего диапазона — конец предыдущего: пропусков и пересечений не будет. Если размер равен 0, дальше будут только нули, можно остановиться.', code: `ranges.push([start, start + size]);\nstart += size;` },
    ],
    mistakes: [
      'Дать последнему воркеру весь остаток: при total = 19 и parts = 10 один воркер получит 10 элементов, остальные по 1.',
      'Использовать `Math.round` вместо `floor` и остатка: суммарно получится больше или меньше `total`.',
      'Вернуть пустые диапазоны: воркер запустится зря.',
    ],
  },
  hints: [
    'Размер каждого куска: `floor(total / parts)`, плюс 1 для первых `total % parts` кусков.',
    'Держи переменную `start` и сдвигай её на размер куска.',
  ],
});

export const hotFunctions = exercise({
  id: 'node-hot-functions',
  title: 'Найти «горячую» функцию в профиле',
  level: 'M',
  starter: `
// CPU-профайлер периодически делает «снимок» стека вызовов. Один снимок — массив имён
// функций от корня к листу (последняя — выполнялась в момент снимка).
// hotFunctions(samples) -> массив { name, self, total }, отсортированный:
//   по self по убыванию, затем по total по убыванию, затем по имени (по алфавиту).
//   self  — в скольких снимках функция была ЛИСТОМ (время в собственном коде);
//   total — в скольких снимках функция есть в стеке ХОТЬ ГДЕ (с учётом вызываемых из неё);
//           рекурсия считается один раз на снимок.
// hotFunctions([['main','a'],['main','a','b'],['main','c']]) ->
//   [{name:'a',self:1,total:2},{name:'b',self:1,total:1},{name:'c',self:1,total:1},{name:'main',self:0,total:3}]
function hotFunctions(samples) {
  return null;
}
`,
  solution: `
function hotFunctions(samples) {
  const stats = new Map();
  const entry = (name) => {
    if (!stats.has(name)) stats.set(name, { name, self: 0, total: 0 });
    return stats.get(name);
  };
  for (const stack of samples) {
    if (stack.length === 0) continue;
    entry(stack[stack.length - 1]).self++;
    for (const name of new Set(stack)) entry(name).total++;
  }
  return [...stats.values()].sort(
    (a, b) => b.self - a.self || b.total - a.total || a.name.localeCompare(b.name),
  );
}
`,
  tests: `
it('считает self и total', () => {
  const samples = [['main', 'a'], ['main', 'a', 'b'], ['main', 'c']];
  expect(hotFunctions(samples)).toEqual([
    { name: 'a', self: 1, total: 2 },
    { name: 'b', self: 1, total: 1 },
    { name: 'c', self: 1, total: 1 },
    { name: 'main', self: 0, total: 3 },
  ]);
});

it('горячая функция по self идёт первой', () => {
  const samples = [
    ['main', 'handler', 'parse'],
    ['main', 'handler', 'parse'],
    ['main', 'handler', 'parse'],
    ['main', 'handler', 'render'],
    ['main', 'log'],
  ];
  const r = hotFunctions(samples);
  expect(r[0]).toEqual({ name: 'parse', self: 3, total: 3 });
  expect(r.find((x) => x.name === 'handler')).toEqual({ name: 'handler', self: 0, total: 4 });
});

it('рекурсия считается один раз на снимок', () => {
  const r = hotFunctions([['main', 'fib', 'fib', 'fib'], ['main', 'fib']]);
  expect(r.find((x) => x.name === 'fib')).toEqual({ name: 'fib', self: 2, total: 2 });
});

it('пустой профиль и пустые снимки', () => {
  expect(hotFunctions([])).toEqual([]);
  expect(hotFunctions([[], ['main']])).toEqual([{ name: 'main', self: 1, total: 1 }]);
});

it('не меняет входные данные', () => {
  const samples = [['a', 'b']];
  hotFunctions(samples);
  expect(samples).toEqual([['a', 'b']]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое снимок', text: 'Профайлер раз в ~1 мс запоминает стек вызовов. Если функция встречается в 30 % снимков, она отвечает примерно за 30 % времени. Это статистика, а не точный замер.' },
      { title: 'Self — только лист', text: '`self` увеличиваем у **последней** функции стека: именно в ней процессор был в момент снимка. Это «время в собственном коде», по нему ищут узкое место.', code: `entry(stack[stack.length - 1]).self++;` },
      { title: 'Total — вся ветка', text: '`total` увеличиваем у каждой функции стека, но через `Set`: рекурсивная функция встречается в стеке много раз, а в процентах от снимков её нужно учесть один раз.', code: `for (const name of new Set(stack)) entry(name).total++;` },
      { title: 'Сортировка', text: 'Главный ключ — `self`: функция с большим `total` и нулевым `self` (например, `main`) лишь обёртка, а не причина. Остальные ключи нужны для стабильного результата.' },
    ],
    mistakes: [
      'Считать `total` без `Set`: у рекурсивных функций получится больше 100 % снимков.',
      'Сортировать по `total`: наверху окажутся `main` и обработчик верхнего уровня, а они ничего не объясняют.',
      'Мутировать входной массив (`stack.pop()`), чтобы взять последний элемент.',
    ],
  },
  hints: [
    'Для каждого снимка: последняя функция получает `self + 1`.',
    '`new Set(stack)` убирает повторы — удобно для `total`.',
    'Сортировка: `b.self - a.self || b.total - a.total || a.name.localeCompare(b.name)`.',
  ],
});

export const createWorkerPool = exercise({
  id: 'node-worker-pool',
  title: '🔧 Пул воркеров с очередью',
  level: 'S',
  starter: `
// createWorkerPool({ size, worker }) -> пул, который одновременно выполняет не больше size задач.
//   worker(task) — «воркер»: принимает задачу и возвращает промис с результатом (настоящий поток не нужен).
//   pool.run(task)  -> промис с результатом worker(task). Лишние задачи ждут в очереди (FIFO).
//   pool.stats()    -> { active, queued }: сколько задач выполняется и сколько ждёт.
//   pool.close()    -> промис, который завершится, когда выполнены ВСЕ принятые задачи (в т.ч. из очереди).
//                      После close() вызов run() возвращает отклонённый промис с ошибкой 'pool closed'.
// Если worker отклонил промис (или бросил ошибку синхронно), run() отклоняется тем же значением,
// а слот освобождается — следующая задача из очереди стартует.
function createWorkerPool({ size, worker }) {
  return null;
}
`,
  solution: `
function createWorkerPool({ size, worker }) {
  const queue = [];
  let active = 0;
  let closed = false;
  let idleWaiters = [];

  function notifyIdle() {
    if (active === 0 && queue.length === 0) {
      idleWaiters.forEach((resolve) => resolve());
      idleWaiters = [];
    }
  }

  function pump() {
    while (active < size && queue.length > 0) {
      const { task, resolve, reject } = queue.shift();
      active++;
      let promise;
      try {
        promise = Promise.resolve(worker(task));
      } catch (error) {
        promise = Promise.reject(error);
      }
      promise.then(resolve, reject).finally(() => {
        active--;
        pump();
        notifyIdle();
      });
    }
  }

  return {
    run(task) {
      if (closed) return Promise.reject(new Error('pool closed'));
      return new Promise((resolve, reject) => {
        queue.push({ task, resolve, reject });
        pump();
      });
    },
    stats() {
      return { active, queued: queue.length };
    },
    close() {
      closed = true;
      return new Promise((resolve) => {
        idleWaiters.push(resolve);
        notifyIdle();
      });
    },
  };
}
`,
  tests: `
const tick = () => new Promise((r) => setTimeout(r, 0));

function makeWorker() {
  const started = [];
  const pending = new Map();
  const worker = (task) => {
    started.push(task);
    return new Promise((resolve, reject) => pending.set(task, { resolve, reject }));
  };
  return { worker, started, pending };
}

it('выполняет не больше size задач одновременно', async () => {
  const w = makeWorker();
  const pool = createWorkerPool({ size: 2, worker: w.worker });
  [1, 2, 3, 4].forEach((t) => pool.run(t));
  expect(w.started).toEqual([1, 2]);
  expect(pool.stats()).toEqual({ active: 2, queued: 2 });
  w.pending.get(1).resolve('r1');
  await tick();
  expect(w.started).toEqual([1, 2, 3]);
  expect(pool.stats()).toEqual({ active: 2, queued: 1 });
});

it('каждый run получает результат своей задачи, очередь FIFO', async () => {
  const w = makeWorker();
  const pool = createWorkerPool({ size: 1, worker: w.worker });
  const results = [];
  const p1 = pool.run('a').then((r) => results.push(r));
  const p2 = pool.run('b').then((r) => results.push(r));
  const p3 = pool.run('c').then((r) => results.push(r));
  w.pending.get('a').resolve('A');
  await tick();
  w.pending.get('b').resolve('B');
  await tick();
  w.pending.get('c').resolve('C');
  await Promise.all([p1, p2, p3]);
  expect(results).toEqual(['A', 'B', 'C']);
  expect(w.started).toEqual(['a', 'b', 'c']);
});

it('ошибка воркера отклоняет run и освобождает слот', async () => {
  const w = makeWorker();
  const pool = createWorkerPool({ size: 1, worker: w.worker });
  const bad = pool.run('bad');
  const good = pool.run('good');
  w.pending.get('bad').reject(new Error('crash'));
  await expect(bad).rejects.toThrow('crash');
  await tick();
  expect(w.started).toEqual(['bad', 'good']);
  w.pending.get('good').resolve('ok');
  await expect(good).resolves.toBe('ok');
  expect(pool.stats()).toEqual({ active: 0, queued: 0 });
});

it('синхронное исключение воркера не ломает пул', async () => {
  let n = 0;
  const pool = createWorkerPool({
    size: 1,
    worker: (t) => {
      if (t === 'boom') throw new Error('sync');
      n++;
      return Promise.resolve(t);
    },
  });
  await expect(pool.run('boom')).rejects.toThrow('sync');
  await expect(pool.run('x')).resolves.toBe('x');
  expect(n).toBe(1);
});

it('close ждёт все принятые задачи и закрывает приём новых', async () => {
  const w = makeWorker();
  const pool = createWorkerPool({ size: 1, worker: w.worker });
  pool.run('a');
  pool.run('b');
  let closed = false;
  const closing = pool.close().then(() => { closed = true; });
  await expect(pool.run('late')).rejects.toThrow('pool closed');
  w.pending.get('a').resolve(1);
  await tick();
  expect(closed).toBe(false);
  w.pending.get('b').resolve(2);
  await closing;
  expect(closed).toBe(true);
  expect(w.started).toEqual(['a', 'b']);
});

it('close пустого пула завершается сразу', async () => {
  const pool = createWorkerPool({ size: 2, worker: async (t) => t });
  await pool.close();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем пул', text: 'Запускать воркер на каждую задачу дорого, а запустить их слишком много — значит упереться в число ядер и память. Пул держит ограниченное число рабочих и очередь ожидающих задач.' },
      { title: 'Очередь и счётчик', text: 'В `queue` лежат `{ task, resolve, reject }` — «квитанция» для вызвавшего `run`. Счётчик `active` не даёт запустить больше `size` задач.', code: `queue.push({ task, resolve, reject });\npump();` },
      { title: 'pump запускает, пока есть место', text: 'Цикл берёт задачи из очереди, пока `active < size`. Синхронное исключение воркера превращаем в отклонённый промис, чтобы обработка была единой.', code: `try { promise = Promise.resolve(worker(task)); }\ncatch (e) { promise = Promise.reject(e); }` },
      { title: 'Освобождение слота', text: 'В `finally` уменьшаем `active` и снова зовём `pump()`: ждущая задача стартует сразу. Делаем это и при успехе, и при ошибке — иначе после сбоя пул «теряет» слот и в итоге встаёт.' },
      { title: 'close', text: 'Закрытие — флаг плюс ожидание момента, когда `active === 0` и очередь пуста. Уже принятые задачи доводим до конца, новые отклоняем.' },
    ],
    mistakes: [
      'Уменьшать `active` только в `then`: после первой ошибки воркера пул теряет слот, а через `size` ошибок перестаёт работать совсем.',
      'Запускать `worker(task)` сразу в `run`, не проверяя `active`: лимит не работает.',
      'В `close` отбрасывать очередь: часть промисов никогда не завершится.',
    ],
  },
  hints: [
    'Храни очередь элементов `{ task, resolve, reject }` и счётчик `active`.',
    'Вынеси запуск в функцию `pump`, которую зовёшь из `run` и после завершения любой задачи.',
    'Слот освобождай в `.finally(...)`, там же проверяй, не пора ли разбудить `close()`.',
  ],
});

export const createPrimary = exercise({
  id: 'node-cluster-primary',
  title: 'Мини-cluster: round-robin и перезапуск воркеров',
  level: 'M',
  starter: `
// createPrimary({ size, fork }) — «главный процесс» кластера.
//   fork() создаёт воркер: { id, handle(req) -> строка }. При создании кластера вызывается size раз.
//   primary.workers()      -> id живых воркеров в порядке создания
//   primary.dispatch(req)  -> { worker: id, result: handle(req) } — запрос получает следующий живой воркер по кругу (round-robin).
//                             Нет живых воркеров → бросить ошибку 'no workers'.
//   primary.exit(id)       -> воркер упал: убрать его и сразу создать замену через fork() (в конец списка).
//                             Неизвестный id игнорируется.
//   primary.shutdown()     -> воркеры больше не перезапускаются, список очищается.
function createPrimary({ size, fork }) {
  return null;
}
`,
  solution: `
function createPrimary({ size, fork }) {
  let alive = [];
  let cursor = 0;
  let stopped = false;

  for (let i = 0; i < size; i++) alive.push(fork());

  return {
    workers: () => alive.map((w) => w.id),
    dispatch(req) {
      if (alive.length === 0) throw new Error('no workers');
      const worker = alive[cursor % alive.length];
      cursor++;
      return { worker: worker.id, result: worker.handle(req) };
    },
    exit(id) {
      const index = alive.findIndex((w) => w.id === id);
      if (index === -1) return;
      alive.splice(index, 1);
      if (!stopped) alive.push(fork());
    },
    shutdown() {
      stopped = true;
      alive = [];
    },
  };
}
`,
  tests: `
function makeFork() {
  let n = 0;
  const forked = [];
  const fork = () => {
    const id = ++n;
    forked.push(id);
    return { id, handle: (req) => 'w' + id + ':' + req };
  };
  return { fork, forked };
}

it('создаёт size воркеров', () => {
  const f = makeFork();
  const p = createPrimary({ size: 3, fork: f.fork });
  expect(p.workers()).toEqual([1, 2, 3]);
  expect(f.forked).toEqual([1, 2, 3]);
});

it('раздаёт запросы по кругу', () => {
  const p = createPrimary({ size: 3, fork: makeFork().fork });
  const ids = [1, 2, 3, 4, 5, 6, 7].map((i) => p.dispatch('r' + i).worker);
  expect(ids).toEqual([1, 2, 3, 1, 2, 3, 1]);
  expect(p.dispatch('x')).toEqual({ worker: 2, result: 'w2:x' });
});

it('упавший воркер заменяется новым и больше не получает запросы', () => {
  const f = makeFork();
  const p = createPrimary({ size: 3, fork: f.fork });
  p.exit(2);
  expect(p.workers()).toEqual([1, 3, 4]);
  expect(f.forked).toEqual([1, 2, 3, 4]);
  const ids = [1, 2, 3, 4, 5, 6].map(() => p.dispatch('r').worker);
  expect(ids).not.toContain(2);
  expect(new Set(ids)).toEqual(new Set([1, 3, 4]));
});

it('неизвестный id игнорируется', () => {
  const f = makeFork();
  const p = createPrimary({ size: 2, fork: f.fork });
  p.exit(99);
  expect(p.workers()).toEqual([1, 2]);
  expect(f.forked).toEqual([1, 2]);
});

it('после shutdown воркеры не перезапускаются, dispatch бросает ошибку', () => {
  const f = makeFork();
  const p = createPrimary({ size: 2, fork: f.fork });
  p.shutdown();
  p.exit(1);
  expect(p.workers()).toEqual([]);
  expect(f.forked).toEqual([1, 2]);
  expect(() => p.dispatch('x')).toThrow('no workers');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает cluster', text: 'Главный процесс (primary) запускает копии приложения и распределяет входящие соединения между ними. Каждая копия — отдельный процесс со своей памятью и циклом событий, поэтому загружаются все ядра.' },
      { title: 'Round-robin', text: 'Счётчик `cursor` растёт с каждым запросом, а индекс — `cursor % alive.length`. Остаток от деления сам подстраивается под изменившееся число воркеров.', code: `const worker = alive[cursor % alive.length];\ncursor++;` },
      { title: 'Перезапуск', text: 'Падение воркера — штатная ситуация: утечка, необработанное исключение, OOM. Primary слушает событие `exit` и поднимает замену, чтобы число воркеров не уменьшалось.', code: `alive.splice(index, 1);\nif (!stopped) alive.push(fork());` },
      { title: 'Завершение', text: 'При остановке перезапуск надо выключить, иначе primary будет бесконечно воскрешать воркеров, которых сам же и закрыл.' },
    ],
    mistakes: [
      'Хранить общее состояние (сессии, кэш) в памяти воркера: соседний воркер его не увидит. Состояние выносят в Redis или БД.',
      'Перезапускать воркер без ограничения частоты: при ошибке в коде запуска получится бесконечный цикл падений. В продакшене добавляют задержку и лимит.',
      'Не отключить перезапуск при остановке.',
    ],
  },
  hints: [
    'Храни массив живых воркеров и общий счётчик запросов.',
    'Индекс воркера — `cursor % alive.length`; не забудь про пустой список.',
    'В `exit` найди воркера по `id`, удали и, если не `stopped`, добавь результат `fork()`.',
  ],
});
