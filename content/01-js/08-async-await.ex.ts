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
});
`,
  hints: [
    'Сначала проверь `signal?.aborted` — тогда отклоняй сразу.',
    'Подпишись на событие `abort`: `signal.addEventListener("abort", onAbort, { once: true })`. В обработчике очисти таймер и отклони с `signal.reason`.',
    'Не забудь отписаться, если таймер сработал раньше — иначе обработчик будет висеть на сигнале.',
  ],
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
});
