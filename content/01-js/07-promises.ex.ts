import { exercise, predict } from '../../src/data/types';

export const executor = predict({
  id: 'executor',
  level: 'M',
  code: `
const p = new Promise((resolve, reject) => {
  console.log('executor');
  resolve(1);
  resolve(2);
  reject(new Error('поздно'));
  console.log('после resolve');
});
p.then((v) => console.log('then', v));
console.log('sync');
`,
  expected: ['executor', 'после resolve', 'sync', 'then 1'],
});

export const chain = predict({
  id: 'chain',
  level: 'M',
  code: `
Promise.resolve(1)
  .then((x) => x + 1)
  .then((x) => {
    throw new Error('boom ' + x);
  })
  .then(() => console.log('пропущен'))
  .catch((e) => {
    console.log(e.message);
    return 'восстановились';
  })
  .then((v) => console.log(v))
  .finally(() => console.log('finally'));
`,
  expected: ['boom 2', 'восстановились', 'finally'],
});

export const forgottenReturn = predict({
  id: 'forgotten-return',
  level: 'M',
  code: `
const wait = (v) => new Promise((r) => setTimeout(() => r(v), 10));

wait(1)
  .then((v) => {
    wait(v + 1);
  })
  .then((v) => console.log('без return:', v));

wait(1)
  .then((v) => wait(v + 1))
  .then((v) => console.log('с return:', v));
`,
  expected: ['без return: undefined', 'с return: 2'],
});

export const promiseAll = exercise({
  id: 'promise-all',
  title: 'Реализуй Promise.all',
  level: 'M',
  starter: `
// promiseAll(items) — как Promise.all:
// - выполняется массивом результатов В ИСХОДНОМ ПОРЯДКЕ, когда выполнились все
// - отклоняется сразу при первой ошибке
// - элементы могут быть не промисами
// - пустой массив → сразу []
function promiseAll(items) {
  // твой код
}
`,
  solution: `
function promiseAll(items) {
  return new Promise((resolve, reject) => {
    const results = new Array(items.length);
    let remaining = items.length;
    if (remaining === 0) return resolve(results);

    items.forEach((item, i) => {
      Promise.resolve(item).then((value) => {
        results[i] = value;
        remaining -= 1;
        if (remaining === 0) resolve(results);
      }, reject);
    });
  });
}
`,
  tests: `
const delay = (v, ms, fail) => new Promise((res, rej) => setTimeout(() => (fail ? rej(v) : res(v)), ms));

describe('promiseAll', () => {
  it('сохраняет порядок, а не порядок завершения', async () => {
    await expect(promiseAll([delay('a', 30), delay('b', 10), delay('c', 20)])).resolves.toEqual(['a', 'b', 'c']);
  });
  it('принимает не-промисы', async () => {
    await expect(promiseAll([1, Promise.resolve(2), 3])).resolves.toEqual([1, 2, 3]);
  });
  it('пустой массив', async () => {
    await expect(promiseAll([])).resolves.toEqual([]);
  });
  it('первая ошибка отклоняет всё', async () => {
    const started = Date.now();
    await expect(promiseAll([delay('ok', 200), delay(new Error('fail'), 10, true)])).rejects.toThrow('fail');
    expect(Date.now() - started).toBeLessThan(150);
  });
});
`,
  hints: [
    'Оберни всё в `new Promise((resolve, reject) => ...)` и считай, сколько осталось незавершённых.',
    'Записывай результат по индексу `results[i] = value`, а не через `push` — иначе порядок будет по времени завершения.',
    '`Promise.resolve(item)` превращает любое значение в промис.',
  ],
});

export const allSettled = exercise({
  id: 'promise-all-settled',
  title: 'Реализуй Promise.allSettled',
  level: 'M',
  starter: `
// promiseAllSettled(items) — ждёт все промисы и никогда не отклоняется.
// Результат: [{ status: 'fulfilled', value }, { status: 'rejected', reason }, ...]
function promiseAllSettled(items) {
  // твой код
}
`,
  solution: `
function promiseAllSettled(items) {
  return Promise.all(
    items.map((item) =>
      Promise.resolve(item).then(
        (value) => ({ status: 'fulfilled', value }),
        (reason) => ({ status: 'rejected', reason }),
      ),
    ),
  );
}
`,
  tests: `
describe('promiseAllSettled', () => {
  it('собирает и успехи, и ошибки', async () => {
    const err = new Error('x');
    const failed = Promise.reject(err);
    failed.catch(() => {}); // помечаем как обработанный — сам промис остаётся отклонённым
    const result = await promiseAllSettled([Promise.resolve(1), failed, 3]);
    expect(result).toEqual([
      { status: 'fulfilled', value: 1 },
      { status: 'rejected', reason: err },
      { status: 'fulfilled', value: 3 },
    ]);
  });
  it('пустой массив', async () => {
    expect(await promiseAllSettled([])).toEqual([]);
  });
});
`,
  hints: ['Преврати каждый промис в такой, который **всегда выполняется** — объектом со статусом. Потом можно использовать `Promise.all`.'],
});

export const myPromise = exercise({
  id: 'my-promise',
  title: 'Свой Promise с нуля',
  level: 'S+',
  starter: `
// Реализуй класс MyPromise:
// - new MyPromise((resolve, reject) => ...) — исключение в executor = reject
// - состояние меняется только один раз
// - then(onFulfilled, onRejected) возвращает НОВЫЙ MyPromise и вызывает колбэки асинхронно (микрозадачей)
// - если колбэк вернул промис/thenable — новый промис «принимает» его состояние
// - если колбэка нет, значение/ошибка проходят дальше по цепочке
// - catch(onRejected)
class MyPromise {
  constructor(executor) {
    // твой код
  }
  then(onFulfilled, onRejected) {
    throw new Error('then ещё не реализован');
  }
  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
}
`,
  solution: `
class MyPromise {
  #state = 'pending';
  #value;
  #handlers = [];

  constructor(executor) {
    let done = false;
    const resolve = (value) => {
      if (done) return;
      done = true;
      this.#adopt(value);
    };
    const reject = (reason) => {
      if (done) return;
      done = true;
      this.#settle('rejected', reason);
    };
    try {
      executor(resolve, reject);
    } catch (error) {
      reject(error);
    }
  }

  #adopt(value) {
    const isThenable = value !== null && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function';
    if (isThenable) {
      value.then((v) => this.#adopt(v), (e) => this.#settle('rejected', e));
    } else {
      this.#settle('fulfilled', value);
    }
  }

  #settle(state, value) {
    this.#state = state;
    this.#value = value;
    this.#handlers.forEach((h) => this.#schedule(h));
    this.#handlers = [];
  }

  #schedule({ onFulfilled, onRejected, resolve, reject }) {
    queueMicrotask(() => {
      const fulfilled = this.#state === 'fulfilled';
      const callback = fulfilled ? onFulfilled : onRejected;
      if (typeof callback !== 'function') {
        (fulfilled ? resolve : reject)(this.#value);
        return;
      }
      try {
        resolve(callback(this.#value));
      } catch (error) {
        reject(error);
      }
    });
  }

  then(onFulfilled, onRejected) {
    return new MyPromise((resolve, reject) => {
      const handler = { onFulfilled, onRejected, resolve, reject };
      if (this.#state === 'pending') this.#handlers.push(handler);
      else this.#schedule(handler);
    });
  }

  catch(onRejected) {
    return this.then(undefined, onRejected);
  }
}
`,
  tests: `
describe('MyPromise', () => {
  it('выполняется значением', async () => {
    expect(await new MyPromise((r) => r(5))).toBe(5);
  });
  it('асинхронное разрешение', async () => {
    expect(await new MyPromise((r) => setTimeout(() => r('позже'), 10))).toBe('позже');
  });
  it('then вызывается асинхронно', async () => {
    const order = [];
    const p = new MyPromise((r) => r()).then(() => order.push('then'));
    order.push('sync');
    await p;
    expect(order).toEqual(['sync', 'then']);
  });
  it('цепочки', async () => {
    const v = await new MyPromise((r) => r(1)).then((x) => x + 1).then((x) => x * 10);
    expect(v).toBe(20);
  });
  it('колбэк вернул промис — цепочка его ждёт', async () => {
    const v = await new MyPromise((r) => r(2)).then((x) => new MyPromise((r) => setTimeout(() => r(x * 2), 5)));
    expect(v).toBe(4);
  });
  it('reject и catch', async () => {
    const msg = await new MyPromise((_, reject) => reject(new Error('x'))).catch((e) => e.message);
    expect(msg).toBe('x');
  });
  it('исключение в executor', async () => {
    const msg = await new MyPromise(() => {
      throw new Error('boom');
    }).catch((e) => e.message);
    expect(msg).toBe('boom');
  });
  it('исключение в then уходит в catch', async () => {
    const msg = await new MyPromise((r) => r(1))
      .then(() => {
        throw new Error('в then');
      })
      .catch((e) => e.message);
    expect(msg).toBe('в then');
  });
  it('ошибка проходит через then без обработчика', async () => {
    const v = await new MyPromise((_, rej) => rej('err')).then((x) => x).catch((e) => 'поймали ' + e);
    expect(v).toBe('поймали err');
  });
  it('состояние меняется один раз', async () => {
    const v = await new MyPromise((resolve, reject) => {
      resolve(1);
      resolve(2);
      reject(3);
    });
    expect(v).toBe(1);
  });
  it('несколько подписчиков', async () => {
    const p = new MyPromise((r) => setTimeout(() => r('общий'), 5));
    const [a, b] = await Promise.all([p.then((x) => x + '1'), p.then((x) => x + '2')]);
    expect([a, b]).toEqual(['общий1', 'общий2']);
  });
});
`,
  hints: [
    'Храни состояние (`pending/fulfilled/rejected`), значение и список отложенных обработчиков.',
    '`then` создаёт новый промис и запоминает четвёрку: два колбэка пользователя + `resolve/reject` нового промиса.',
    'Когда промис разрешился, каждый обработчик запускай через `queueMicrotask`. Результат колбэка передай в `resolve` нового промиса — а `resolve` сам разберётся, если это thenable.',
    'Thenable: объект или функция с методом `then`. Чтобы «принять» его состояние, вызови `value.then(resolveSelf, rejectSelf)`.',
  ],
});
