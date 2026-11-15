import { exercise, predict, quiz } from '../../src/data/types';

export const forEachAsync = predict({
  id: 'foreach-async',
  level: 'M',
  code: `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  [30, 10, 20].forEach(async (ms) => {
    await sleep(ms);
    console.log('forEach', ms);
  });
  console.log('после forEach');

  for (const ms of [50, 10]) {
    await sleep(ms);
    console.log('for-of', ms);
  }
}
await run();
`,
  expected: ['после forEach', 'forEach 10', 'forEach 20', 'forEach 30', 'for-of 50', 'for-of 10'],
});

export const parallelQuiz = quiz({
  id: 'parallel',
  question: 'Как загрузить пользователя и его заказы **параллельно** (они не зависят друг от друга)?',
  options: [
    { text: '`const u = await getUser(); const o = await getOrders();`', explain: 'Это последовательно: второй запрос стартует только после первого. Время = сумма.' },
    {
      text: '`const [u, o] = await Promise.all([getUser(), getOrders()]);`',
      correct: true,
      explain: 'Оба запроса стартуют сразу, ждём оба. Время = максимум из двух. Это самая частая оптимизация «водопадов» запросов.',
    },
    { text: '`await Promise.race([getUser(), getOrders()])`', explain: 'race вернёт только первый завершившийся результат.' },
  ],
});

export const returnAwaitPredict = predict({
  id: 'return-await',
  title: 'return или return await внутри try',
  level: 'M',
  code: `
async function a() {
  try {
    return Promise.reject(new Error('A'));
  } catch {
    return 'поймали A';
  }
}
async function b() {
  try {
    return await Promise.reject(new Error('B'));
  } catch {
    return 'поймали B';
  }
}
a().then(console.log, (e) => console.log('ошибка', e.message));
b().then(console.log, (e) => console.log('ошибка', e.message));
`,
  expected: ['поймали B', 'ошибка A'],
});

export const sleep = exercise({
  id: 'sleep-abort',
  title: 'sleep с отменой',
  level: 'M',
  starter: `
// sleep(ms, signal?) — промис, который выполнится через ms.
// Если передан AbortSignal и его отменили (или он уже отменён) —
// промис отклоняется с signal.reason, а таймер очищается.
function sleep(ms, signal) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
`,
  solution: `
function sleep(ms, signal) {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);

    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}
`,
  tests: `
describe('sleep', () => {
  it('ждёт', async () => {
    const start = Date.now();
    await sleep(20);
    expect(Date.now() - start).toBeGreaterThanOrEqual(15);
  });
  it('отменяется', async () => {
    const controller = new AbortController();
    const p = sleep(300, controller.signal);
    controller.abort();
    await expect(p).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('уже отменённый сигнал', async () => {
    await expect(sleep(300, AbortSignal.abort())).rejects.toMatchObject({ name: 'AbortError' });
  });
  it('своя причина отмены', async () => {
    const controller = new AbortController();
    const p = sleep(300, controller.signal);
    controller.abort(new Error('ушли со страницы'));
    await expect(p).rejects.toThrow('ушли со страницы');
  });
  it('отмена очищает таймер', async () => {
    vi.useFakeTimers();
    const controller = new AbortController();
    const p = sleep(1000, controller.signal).catch(() => {});
    controller.abort();
    await p;
    expect(vi.getTimerCount()).toBe(0);
    vi.useRealTimers();
  });
  it('после срабатывания таймера обработчик снимается с сигнала', async () => {
    const controller = new AbortController();
    const spy = vi.spyOn(controller.signal, 'removeEventListener');
    await sleep(5, controller.signal);
    expect(spy).toHaveBeenCalledWith('abort', expect.any(Function));
  });
});
`,
  hints: [
    'Сначала проверь `signal?.aborted` — тогда отклоняй сразу.',
    'Подпишись на событие `abort`: `signal.addEventListener("abort", onAbort, { once: true })`. В обработчике очисти таймер и отклони с `signal.reason`.',
    'Не забудь отписаться, если таймер сработал раньше — иначе обработчик будет висеть на сигнале.',
  ],
  walkthrough: {
    steps: [
      { title: 'Уже отменён?', text: 'Сигнал мог быть отменён до вызова. Событие `abort` во второй раз не придёт, поэтому проверяем флаг `signal.aborted` сразу и отклоняем.', code: 'if (signal?.aborted) return reject(signal.reason);' },
      { title: 'Таймер', text: 'Обычный `setTimeout(resolve, ms)`. Запоминаем его в `timer`, чтобы потом можно было очистить.', code: 'const timer = setTimeout(() => { /* ... */ resolve(); }, ms);' },
      { title: 'Подписка на отмену', text: 'Обработчик события `abort` очищает таймер (иначе он сработает впустую) и отклоняет промис причиной `signal.reason`. `{ once: true }` — обработчик сам снимется после первого вызова.', code: "signal?.addEventListener('abort', onAbort, { once: true });" },
      { title: 'Убрать за собой', text: 'Если таймер сработал первым, обработчик остаётся висеть на сигнале (а сигнал может жить долго и служить сотне операций). Снимаем его в колбэке таймера.', code: "signal?.removeEventListener('abort', onAbort);" },
    ],
    mistakes: [
      'Не проверить `signal.aborted` заранее: на уже отменённом сигнале событие не придёт, и промис просто провисит `ms`.',
      'Отклонить, но не сделать `clearTimeout`: таймер живёт дальше, держит процесс и память.',
      'Отклонить своим `new Error(...)` вместо `signal.reason`: потеряется причина, которую передали в `abort(reason)`.',
    ],
  },
});

export const withTimeout = exercise({
  id: 'with-timeout',
  title: 'Таймаут для любого промиса',
  level: 'M',
  starter: `
// withTimeout(promise, ms) — возвращает промис, который:
// - повторяет результат promise, если тот завершился быстрее ms
// - иначе отклоняется с new Error('Timeout')
// Таймер должен очищаться, когда он больше не нужен.
function withTimeout(promise, ms) {
  return promise;
}
`,
  solution: `
function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('Timeout')), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}
`,
  tests: `
const later = (v, ms) => new Promise((r) => setTimeout(() => r(v), ms));
describe('withTimeout', () => {
  it('успевает', async () => {
    await expect(withTimeout(later('ok', 5), 100)).resolves.toBe('ok');
  });
  it('не успевает', async () => {
    await expect(withTimeout(later('ok', 200), 20)).rejects.toThrow('Timeout');
  });
  it('пробрасывает ошибку исходного промиса', async () => {
    await expect(withTimeout(Promise.reject(new Error('сеть')), 100)).rejects.toThrow('сеть');
  });
  it('очищает таймер после завершения', async () => {
    vi.useFakeTimers();
    await withTimeout(Promise.resolve(1), 1000);
    expect(vi.getTimerCount()).toBe(0);
  });
});
`,
  hints: [
    'Создай промис-таймер, который отклоняется через `ms`, и устрой гонку: `Promise.race([promise, timeout])`.',
    'Очисти таймер в `.finally`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Промис-будильник', text: 'Создаём второй промис, который отклоняется через `ms`. Таймер сохраняем во внешней переменной — она понадобится для очистки.', code: "const timeout = new Promise((_, reject) => {\n  timer = setTimeout(() => reject(new Error('Timeout')), ms);\n});" },
      { title: 'Гонка', text: '`Promise.race` завершится так же, как первый из двух: либо результат `promise`, либо отказ по таймауту.', code: 'Promise.race([promise, timeout])' },
      { title: 'Очистка', text: 'Если `promise` успел, таймер всё равно отсчитывает. Через `ms` он вызовет `reject` у уже завершённой гонки — вреда нет, но таймер держит процесс и мешает тестам. `.finally` срабатывает при любом исходе.', code: '.finally(() => clearTimeout(timer))' },
      { title: 'Что это НЕ делает', text: 'Исходная операция (запрос) продолжается! Мы просто перестали ждать. Чтобы реально прервать запрос, нужен `AbortSignal` (см. раздел про отмену).' },
    ],
    mistakes: [
      'Не очистить таймер: в тестах с фейковыми таймерами остаётся «висящий» таймер, в браузере — лишний.',
      'Принять, что таймаут отменил запрос: он только перестал ждать, сервер всё равно обработает запрос.',
      '`setTimeout(() => reject(...))` внутри `race` без сохранения id: очищать нечего.',
    ],
  },
});

export const retry = exercise({
  id: 'retry',
  title: 'Повтор с экспоненциальной задержкой',
  level: 'S',
  starter: `
// retry(fn, { retries, delay }) — вызывает асинхронную fn.
// При ошибке ждёт delay, потом delay*2, delay*4... и пробует снова.
// Всего попыток: 1 + retries. Если все упали — отклоняется последней ошибкой.
async function retry(fn, { retries = 3, delay = 100 } = {}) {
  return fn();
}
`,
  solution: `
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function retry(fn, { retries = 3, delay = 100 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
    } catch (error) {
      if (attempt >= retries) throw error;
      await wait(delay * 2 ** attempt);
    }
  }
}
`,
  tests: `
describe('retry', () => {
  it('успех с первой попытки', async () => {
    const fn = vi.fn().mockResolvedValue('ok');
    await expect(retry(fn, { retries: 2, delay: 5 })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('успех после двух ошибок', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('1'))
      .mockRejectedValueOnce(new Error('2'))
      .mockResolvedValue('ok');
    await expect(retry(fn, { retries: 3, delay: 5 })).resolves.toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
  });
  it('сдаётся и пробрасывает последнюю ошибку', async () => {
    let n = 0;
    const fn = vi.fn(async () => {
      throw new Error('попытка ' + ++n);
    });
    await expect(retry(fn, { retries: 2, delay: 5 })).rejects.toThrow('попытка 3');
    expect(fn).toHaveBeenCalledTimes(3);
  });
  it('задержка растёт экспоненциально', async () => {
    const fn = vi.fn().mockRejectedValueOnce(new Error()).mockRejectedValueOnce(new Error()).mockResolvedValue(1);
    const start = Date.now();
    await retry(fn, { retries: 2, delay: 20 });
    expect(Date.now() - start).toBeGreaterThanOrEqual(55);
  });
});
`,
  hints: [
    'Цикл по попыткам с `try { return await fn() } catch {}` внутри.',
    'Важно именно `return await fn()`: без `await` ошибка не попадёт в этот `catch`.',
    'Задержка перед попыткой `n` — `delay * 2 ** n`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Цикл по попыткам', text: 'Попытки нумеруем с 0. Бесконечный `for (;;)` — выходим либо `return`, либо `throw`.', code: 'for (let attempt = 0; ; attempt++) {' },
      { title: 'try с return await', text: 'Именно `return await`: без `await` промис вернётся из функции мимо `catch`, и повтор не сработает (см. задачу про `return await` выше).', code: 'try { return await fn(attempt); }' },
      { title: 'Последняя попытка', text: 'Если попыток больше нет — пробрасываем текущую ошибку. Так в итоге виден именно **последний** отказ.', code: 'if (attempt >= retries) throw error;' },
      { title: 'Задержка растёт', text: 'Перед попыткой n ждём `delay * 2 ** n`: 100, 200, 400… Так нагрузка на упавший сервер падает, а не растёт.', code: 'await wait(delay * 2 ** attempt);' },
    ],
    mistakes: [
      '`return fn()` без `await`: ошибка пролетает мимо `catch`, повторов не будет.',
      'Поставить `retries` как общее число попыток: у нас `1 + retries` (первая попытка — не повтор).',
      'Ждать перед первой попыткой или после последней: лишняя задержка без смысла.',
    ],
  },
});

export const mapLimit = exercise({
  id: 'map-limit',
  title: 'Параллельно, но не больше N',
  level: 'S',
  starter: `
// mapLimit(items, limit, fn) — вызывает асинхронную fn(item) для каждого элемента,
// но одновременно выполняется не больше limit вызовов.
// Возвращает массив результатов в исходном порядке.
async function mapLimit(items, limit, fn) {
  return Promise.all(items.map(fn));
}
`,
  solution: `
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;

  async function worker() {
    while (next < items.length) {
      const index = next++;
      results[index] = await fn(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return results;
}
`,
  tests: `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
describe('mapLimit', () => {
  it('сохраняет порядок', async () => {
    const res = await mapLimit([30, 10, 20], 2, async (ms) => {
      await sleep(ms);
      return ms * 2;
    });
    expect(res).toEqual([60, 20, 40]);
  });
  it('не превышает лимит', async () => {
    let active = 0;
    let maxActive = 0;
    await mapLimit([1, 2, 3, 4, 5, 6, 7], 3, async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await sleep(10);
      active--;
    });
    expect(maxActive).toBe(3);
  });
  it('пустой массив', async () => {
    expect(await mapLimit([], 2, async (x) => x)).toEqual([]);
  });
});
`,
  hints: [
    'Запусти `limit` «воркеров». Каждый в цикле берёт следующий индекс из общего счётчика и ждёт `fn`.',
    'JS однопоточный, поэтому `const index = next++` безопасен: между чтением и увеличением никто не вклинится.',
  ],
  walkthrough: {
    steps: [
      { title: 'Общая «очередь»', text: 'Один счётчик `next` на всех воркеров и массив `results` нужной длины. Результат пишем **по индексу**, чтобы порядок остался исходным.', code: 'const results = new Array(items.length);\nlet next = 0;' },
      { title: 'Воркер', text: 'Воркер — async-функция с циклом: взял следующий индекс, дождался `fn`, записал результат, взял следующий. Пока в массиве есть необработанные элементы — работает.', code: 'while (next < items.length) {\n  const index = next++;\n  results[index] = await fn(items[index], index);\n}' },
      { title: 'Запустить limit штук', text: 'Создаём ровно `limit` воркеров (но не больше, чем элементов). Каждый освобождается, когда его `fn` завершился, и сразу берёт новую работу. Так одновременно активны ≤ `limit` вызовов.', code: 'Array.from({ length: Math.min(limit, items.length) }, worker)' },
      { title: 'Дождаться всех', text: '`await Promise.all(workers)` — все воркеры закончили, массив заполнен.' },
    ],
    mistakes: [
      'Разбить массив на пачки по `limit` и ждать каждую пачку: один медленный элемент задерживает всю пачку, остальные слоты простаивают.',
      '`results.push(...)` вместо записи по индексу: порядок станет порядком завершения.',
      'Забыть про `limit: 0` или `limit` больше длины массива: ни одного воркера не запустится (результат останется пустым), а лишние воркеры бесполезны — отсюда `Math.min(limit, items.length)`.',
    ],
  },
});

export const awaitInLoopBug = exercise({
  id: 'await-in-loop-bug',
  title: 'Баг: запросы идут по очереди',
  kind: 'bug',
  level: 'M',
  starter: `
// loadAll(ids, loadOne) должна загрузить все элементы ПАРАЛЛЕЛЬНО
// и вернуть результаты в порядке ids. Сейчас они грузятся по очереди,
// и 20 элементов по 300 мс занимают 6 секунд вместо 300 мс. Исправь.
async function loadAll(ids, loadOne) {
  const result = [];
  for (const id of ids) {
    result.push(await loadOne(id));
  }
  return result;
}
`,
  solution: `
async function loadAll(ids, loadOne) {
  return Promise.all(ids.map((id) => loadOne(id)));
}
`,
  tests: `
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
describe('loadAll', () => {
  it('порядок результатов — порядок ids', async () => {
    const res = await loadAll([30, 10, 20], async (ms) => {
      await sleep(ms);
      return ms;
    });
    expect(res).toEqual([30, 10, 20]);
  });
  it('все запросы стартуют до того, как завершится первый', async () => {
    let active = 0;
    let maxActive = 0;
    await loadAll([1, 2, 3, 4, 5], async () => {
      active++;
      maxActive = Math.max(maxActive, active);
      await sleep(10);
      active--;
    });
    expect(maxActive).toBe(5);
  });
  it('пустой список', async () => {
    expect(await loadAll([], async (x) => x)).toEqual([]);
  });
  it('отклоняется, если один запрос упал', async () => {
    await expect(
      loadAll([1, 2, 3], async (x) => {
        if (x === 2) throw new Error('упал 2');
        return x;
      }),
    ).rejects.toThrow('упал 2');
  });
});
`,
  hints: [
    'Сколько запросов стартовало к моменту первого `await` в цикле? Один — следующая итерация не начнётся, пока он не завершится.',
    '`ids.map(...)` запускает **все** вызовы сразу и возвращает массив промисов.',
    '`Promise.all` ждёт их все и сохраняет порядок — как раз то, что нужно.',
  ],
  walkthrough: {
    steps: [
      { title: 'Где теряется время', text: '`await` внутри `for...of` приостанавливает цикл. Второй запрос стартует, только когда завершился первый. Время = сумма всех запросов.', code: 'for (const id of ids) {\n  result.push(await loadOne(id)); // цикл стоит здесь\n}' },
      { title: 'Запустить все сразу', text: '`ids.map((id) => loadOne(id))` вызывает `loadOne` для каждого id немедленно и без ожидания. На выходе — массив ещё не завершённых промисов.', code: 'const promises = ids.map((id) => loadOne(id));' },
      { title: 'Дождаться всех', text: '`Promise.all(promises)` выполнится массивом результатов в том же порядке и отклонится при первой ошибке. Время = самый долгий запрос.', code: 'return Promise.all(promises);' },
      { title: 'Когда цикл всё-таки нужен', text: 'Если запросы **зависят** друг от друга (следующий использует результат предыдущего) или нужно не больше одного за раз — `await` в цикле правильный выбор. Для «не больше N» — `mapLimit` ниже.' },
    ],
    mistakes: [
      '`ids.map(async (id) => await loadOne(id))` без `Promise.all`: получите массив промисов вместо результатов.',
      'Заменить цикл на `forEach(async ...)`: `forEach` не ждёт, и `loadAll` вернётся раньше, чем что-то загрузится.',
      'Бездумно ставить `Promise.all` на тысячи элементов: упрётесь в лимиты сервера — используйте `mapLimit`.',
    ],
  },
});

export const latestOnly = exercise({
  id: 'latest-only',
  title: 'Только последний запрос',
  level: 'S',
  starter: `
// latestOnly(fn) — обёртка над асинхронной fn для «поиска по мере ввода».
// Каждый вызов обёртки вызывает fn(...args, signal), где signal — AbortSignal.
// Если пока запрос идёт, сделали НОВЫЙ вызов:
//   - signal старого вызова отменяется (abort);
//   - промис старого вызова отклоняется ошибкой с сообщением 'stale'
//     (даже если fn потом успешно вернула значение);
//   - промис нового вызова ведёт себя как обычно.
// Если fn упала и вызов УСТАРЕЛ — всё равно 'stale'; если не устарел — исходная ошибка.
function latestOnly(fn) {
  return (...args) => fn(...args);
}
`,
  solution: `
function latestOnly(fn) {
  let lastId = 0;
  let controller = null;

  return async (...args) => {
    const id = ++lastId;
    controller?.abort();
    controller = new AbortController();
    const { signal } = controller;

    let value;
    try {
      value = await fn(...args, signal);
    } catch (error) {
      if (id !== lastId) throw new Error('stale');
      throw error;
    }
    if (id !== lastId) throw new Error('stale');
    return value;
  };
}
`,
  tests: `
const later = (v, ms) => new Promise((r) => setTimeout(() => r(v), ms));
describe('latestOnly', () => {
  it('одиночный вызов работает как обычно', async () => {
    const search = latestOnly(async (q) => later('res ' + q, 5));
    await expect(search('re')).resolves.toBe('res re');
  });
  it('медленный старый вызов отклоняется, новый выполняется', async () => {
    const search = latestOnly((q) => later('res ' + q, q === 're' ? 40 : 5));
    const first = search('re');
    const second = search('react');
    await expect(first).rejects.toThrow('stale');
    await expect(second).resolves.toBe('res react');
  });
  it('старый, закончившийся уже после нового, не побеждает', async () => {
    const search = latestOnly((q) => later(q, q === 'a' ? 30 : 5));
    const a = search('a');
    const b = search('b');
    const results = await Promise.allSettled([a, b]);
    expect(results[0].status).toBe('rejected');
    expect(results[1]).toMatchObject({ status: 'fulfilled', value: 'b' });
  });
  it('сигнал старого вызова отменяется новым вызовом', async () => {
    const signals = [];
    const search = latestOnly(async (q, signal) => {
      signals.push(signal);
      return later(q, 10);
    });
    const a = search('a').catch(() => {});
    const b = search('b');
    expect(signals[0].aborted).toBe(true);
    expect(signals[1].aborted).toBe(false);
    await Promise.all([a, b]);
  });
  it('если fn упала у последнего вызова — настоящая ошибка', async () => {
    const search = latestOnly(async () => {
      throw new Error('сеть');
    });
    await expect(search('x')).rejects.toThrow('сеть');
  });
  it('если fn упала, но вызов уже устарел — stale', async () => {
    const search = latestOnly((q, signal) =>
      q === 'a'
        ? new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason)))
        : later(q, 5),
    );
    const a = search('a');
    const b = search('b');
    await expect(a).rejects.toThrow('stale');
    await expect(b).resolves.toBe('b');
  });
});
`,
  hints: [
    'Нужны две переменные снаружи возвращаемой функции: номер последнего вызова и текущий `AbortController`.',
    'При новом вызове: `controller?.abort()`, затем новый контроллер и новый номер. Свой номер запомни в локальной переменной.',
    'После `await fn(...)` сравни свой номер с последним: не равны — `throw new Error("stale")`. То же в `catch`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Память между вызовами', text: 'Замыкание (см. 01/02) хранит `lastId` — номер последнего вызова и `controller` — контроллер последнего запроса. Они общие для всех вызовов обёртки.', code: 'let lastId = 0;\nlet controller = null;' },
      { title: 'Новый вызов вытесняет старый', text: 'Получаем свой номер `id`, отменяем сигнал предыдущего запроса (чтобы `fetch` реально оборвался) и заводим новый контроллер.', code: 'const id = ++lastId;\ncontroller?.abort();\ncontroller = new AbortController();' },
      { title: 'Ждём ответ', text: 'Вызываем `fn(...args, signal)` и ждём. За это время мог прийти ещё вызов, и тогда `lastId` уже больше нашего `id`.', code: 'value = await fn(...args, signal);' },
      { title: 'Проверка актуальности', text: 'Сравниваем `id` с `lastId` и после успеха, и в `catch`. Устарели — отдаём `stale` (это не настоящая ошибка, её игнорируют), не устарели — исходный результат или исходную ошибку.', code: "if (id !== lastId) throw new Error('stale');" },
    ],
    mistakes: [
      'Проверять устаревание только после успеха: отменённый запрос бросает `AbortError`, и он попадёт наружу вместо `stale`.',
      'Запомнить номер **после** `await` (`const id = lastId`): к этому моменту он уже изменился, и устаревший вызов решит, что он последний.',
      'Только отменять сигнал, но не проверять номер: функция, не умеющая в `signal`, всё равно вернёт устаревшее значение.',
    ],
  },
});
