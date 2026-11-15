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

export const catchPositionPredict = predict({
  id: 'catch-position',
  title: 'Что выведет цепочка с обработчиком ошибки',
  level: 'M',
  code: `
Promise.reject(new Error('a'))
  .then(
    () => console.log('A'),
    () => console.log('B'),
  )
  .then(() => console.log('C'))
  .catch(() => console.log('D'))
  .then(() => console.log('E'));
`,
  expected: ['B', 'C', 'E'],
});

export const thenableTicks = predict({
  id: 'thenable-ticks',
  title: 'Когда вызывается then у thenable',
  level: 'S',
  code: `
const thenable = {
  then(resolve) {
    console.log('then вызван');
    resolve('T');
  },
};

Promise.resolve(thenable).then(() => console.log('thenable'));
Promise.resolve()
  .then(() => console.log('tick 1'))
  .then(() => console.log('tick 2'))
  .then(() => console.log('tick 3'));
`,
  expected: ['then вызван', 'tick 1', 'thenable', 'tick 2', 'tick 3'],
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
  walkthrough: {
    steps: [
      { title: 'Заготовить итог и счётчик', text: 'Нужны массив `results` нужной длины и число «ещё не готовых» — сначала равное длине входа.', code: 'const results = new Array(items.length);\nlet remaining = items.length;' },
      { title: 'Пустой вход', text: 'Для `[]` ни один `then` не сработает, и счётчик никогда не дойдёт до нуля. Поэтому пустой массив разрешаем сразу.', code: 'if (remaining === 0) return resolve(results);' },
      { title: 'Подписаться на каждого', text: '`Promise.resolve(item)` превращает и промис, и обычное значение в промис. В колбэке пишем результат **по индексу `i`** — так порядок исходный, а не «кто быстрее».', code: 'Promise.resolve(item).then((value) => {\n  results[i] = value;\n  remaining -= 1;\n});' },
      { title: 'Закончить', text: 'Когда `remaining` дошёл до нуля — все готовы, вызываем `resolve(results)`. Ошибку отдаём прямо в `reject`: он срабатывает один раз, поэтому «первая ошибка побеждает» получается сама.', code: 'if (remaining === 0) resolve(results);\n// второй аргумент then:\n}, reject);' },
    ],
    mistakes: [
      '`results.push(value)` вместо `results[i] = value` — порядок станет порядком завершения.',
      'Проверить `results.length === items.length` вместо счётчика: при записи по индексу длина массива может стать «полной», хотя часть ячеек пуста.',
      'Забыть пустой массив: промис не выполнится никогда, а тест зависнет по таймауту.',
    ],
  },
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
  hints: [
    'Преврати каждый промис в такой, который **всегда выполняется** — объектом со статусом.',
    'Для этого у `then` два аргумента: один для успеха, другой для ошибки; оба возвращают объект.',
    'Когда ни один промис не может отклониться, `Promise.all` над ними превращается в «подожди всех».',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея', text: '`Promise.all` падает из-за первой ошибки. Значит, надо сделать так, чтобы ошибок у промисов, которые мы ему отдаём, **не было**: ошибку превратим в обычное значение.' },
      { title: 'Превратить успех', text: 'Первый аргумент `then` получает значение — заворачиваем его в объект со статусом.', code: "(value) => ({ status: 'fulfilled', value })" },
      { title: 'Превратить ошибку', text: 'Второй аргумент `then` получает причину отклонения. Он **возвращает** объект, а не бросает — поэтому новый промис выполнен, а не отклонён.', code: "(reason) => ({ status: 'rejected', reason })" },
      { title: 'Собрать', text: '`Promise.all(items.map(...))` — теперь все промисы выполняются, порядок сохраняется, пустой массив даёт `[]`.' },
    ],
    mistakes: [
      'Поставить `.catch` после `Promise.all` — это поймает только первую ошибку и потеряет остальные результаты.',
      'Написать `throw reason` во втором колбэке: промис опять отклонён, `Promise.all` снова падает.',
      'Забыть `Promise.resolve(item)`: обычное число (`3`) не имеет метода `then`.',
    ],
  },
});

export const promiseRace = exercise({
  id: 'promise-race',
  title: 'Реализуй Promise.race',
  level: 'J',
  starter: `
// promiseRace(items) — как Promise.race: берёт результат ПЕРВОГО завершившегося
// промиса — и успешный, и ошибочный. Не-промисы тоже допускаются.
// Пустой массив — промис навсегда остаётся в ожидании (так делает и настоящий race).
function promiseRace(items) {
  // твой код
}
`,
  solution: `
function promiseRace(items) {
  return new Promise((resolve, reject) => {
    items.forEach((item) => {
      Promise.resolve(item).then(resolve, reject);
    });
  });
}
`,
  tests: `
const delay = (v, ms, fail) => new Promise((res, rej) => setTimeout(() => (fail ? rej(v) : res(v)), ms));

describe('promiseRace', () => {
  it('побеждает самый быстрый', async () => {
    await expect(promiseRace([delay('медленный', 40), delay('быстрый', 5)])).resolves.toBe('быстрый');
  });
  it('быстрая ошибка тоже побеждает', async () => {
    await expect(promiseRace([delay('ok', 40), delay(new Error('fail'), 5, true)])).rejects.toThrow('fail');
  });
  it('обычное значение побеждает сразу', async () => {
    await expect(promiseRace([delay('a', 20), 7])).resolves.toBe(7);
  });
  it('пустой массив — вечное ожидание', async () => {
    const NEVER = Symbol('never');
    const result = await Promise.race([promiseRace([]), new Promise((r) => setTimeout(() => r(NEVER), 30))]);
    expect(result).toBe(NEVER);
  });
});
`,
  hints: [
    'Нужен один внешний `new Promise` и подписка на каждый элемент.',
    'Не считай результаты: победитель — первый, кто вызовет `resolve` или `reject`.',
    'Повторные вызовы `resolve`/`reject` игнорируются, поэтому «остановить остальных» не нужно.',
  ],
  walkthrough: {
    steps: [
      { title: 'Внешний промис', text: 'Создаём `new Promise((resolve, reject) => ...)`: его судьба — судьба победителя.' },
      { title: 'Подписка на всех', text: 'Для каждого элемента — `Promise.resolve(item).then(resolve, reject)`: успех и ошибка передаются наружу как есть.', code: 'items.forEach((item) => {\n  Promise.resolve(item).then(resolve, reject);\n});' },
      { title: 'Почему этого достаточно', text: 'Первый, кто завершился, вызывает `resolve` или `reject`. Все остальные вызовы проигнорированы — промис уже выполнен (см. раздел про состояния).' },
      { title: 'Пустой массив', text: 'Ни одной подписки — ни `resolve`, ни `reject` не вызовется. Это не баг, а поведение настоящего `Promise.race([])`.' },
    ],
    mistakes: [
      'Добавить `if (items.length === 0) resolve()` — настоящий `race([])` не завершается никогда, тест это проверяет.',
      'Подписаться только через `.then(resolve)`: быстрая ошибка потеряется, а промис повиснет.',
    ],
  },
});

export const promiseAny = exercise({
  id: 'promise-any',
  title: 'Реализуй Promise.any',
  level: 'M',
  starter: `
// promiseAny(items) — как Promise.any: выполняется ПЕРВЫМ УСПЕШНЫМ значением.
// Если все промисы отклонены (или массив пуст) — отклоняется AggregateError,
// у которого в errors лежат причины В ИСХОДНОМ ПОРЯДКЕ.
function promiseAny(items) {
  // твой код
}
`,
  solution: `
function promiseAny(items) {
  return new Promise((resolve, reject) => {
    const errors = new Array(items.length);
    let remaining = items.length;
    if (remaining === 0) {
      return reject(new AggregateError([], 'All promises were rejected'));
    }
    items.forEach((item, i) => {
      Promise.resolve(item).then(resolve, (error) => {
        errors[i] = error;
        remaining -= 1;
        if (remaining === 0) reject(new AggregateError(errors, 'All promises were rejected'));
      });
    });
  });
}
`,
  tests: `
const delay = (v, ms, fail) => new Promise((res, rej) => setTimeout(() => (fail ? rej(v) : res(v)), ms));

describe('promiseAny', () => {
  it('первый успех, даже если раньше были ошибки', async () => {
    await expect(promiseAny([delay('e', 5, true), delay('ok', 20), delay('later', 40)])).resolves.toBe('ok');
  });
  it('все отклонены — AggregateError с причинами по порядку', async () => {
    const error = await promiseAny([delay('первая', 30, true), delay('вторая', 5, true)]).catch((e) => e);
    expect(error).toBeInstanceOf(AggregateError);
    expect(error.errors).toEqual(['первая', 'вторая']);
  });
  it('обычное значение — успех', async () => {
    await expect(promiseAny([delay('e', 5, true), 3])).resolves.toBe(3);
  });
  it('пустой массив — сразу AggregateError', async () => {
    const error = await promiseAny([]).catch((e) => e);
    expect(error).toBeInstanceOf(AggregateError);
    expect(error.errors).toEqual([]);
  });
});
`,
  hints: [
    '`any` — зеркало `all`: успех завершает сразу, а ошибки приходится **считать**.',
    'Причины складывай по индексу (`errors[i] = ...`), чтобы порядок не зависел от скорости.',
    '`new AggregateError(errors, "сообщение")` — стандартный класс ошибки-«пакета».',
  ],
  walkthrough: {
    steps: [
      { title: 'Зеркало `all`', text: 'У `all` успехи считаются, а первая ошибка завершает. У `any` наоборот: первый успех завершает, а ошибки считаются.' },
      { title: 'Пустой вход', text: 'Ни успеха, ни ошибки не придёт, считать нечего — по спецификации это сразу `AggregateError` с пустым `errors`.', code: "if (remaining === 0) return reject(new AggregateError([], '...'));" },
      { title: 'Успех — сразу наружу', text: '`resolve` передаём первым аргументом `then`: первый успешный выполнит внешний промис, остальные вызовы игнорируются.' },
      { title: 'Ошибки — по индексу', text: 'Во втором аргументе `then` пишем причину в `errors[i]`, уменьшаем счётчик; когда он стал нулём — все отклонены, отдаём `AggregateError(errors)`.' },
    ],
    mistakes: [
      '`errors.push(error)`: порядок причин станет порядком отказов, а не порядком в массиве.',
      'Отклонять на первой же ошибке — это `race`/`all`, а не `any`.',
      'Забыть пустой массив: промис повиснет, а настоящий `any([])` отклоняется сразу.',
    ],
  },
});

export const promisifyFn = exercise({
  id: 'promisify-fn',
  title: 'Превратить колбэк в промис',
  level: 'M',
  starter: `
// promisify(fn) — fn принимает аргументы и ПОСЛЕДНИМ колбэк в стиле Node: callback(error, value).
// Верни функцию, которая принимает те же аргументы без колбэка и возвращает промис:
// error → reject(error), иначе resolve(value). this должен сохраняться.
function promisify(fn) {
  // твой код
}
`,
  solution: `
function promisify(fn) {
  return function (...args) {
    return new Promise((resolve, reject) => {
      fn.call(this, ...args, (error, value) => {
        if (error) reject(error);
        else resolve(value);
      });
    });
  };
}
`,
  tests: `
describe('promisify', () => {
  it('значение → resolve', async () => {
    const add = promisify((a, b, cb) => setTimeout(() => cb(null, a + b), 5));
    await expect(add(2, 3)).resolves.toBe(5);
  });
  it('ошибка → reject', async () => {
    const fail = promisify((cb) => cb(new Error('нет файла')));
    await expect(fail()).rejects.toThrow('нет файла');
  });
  it('синхронный вызов колбэка тоже работает', async () => {
    const sync = promisify((x, cb) => cb(null, x * 2));
    await expect(sync(4)).resolves.toBe(8);
  });
  it('сохраняет this', async () => {
    const obj = { n: 7, get: promisify(function (cb) { cb(null, this.n); }) };
    await expect(obj.get()).resolves.toBe(7);
  });
  it('колбэк вызван дважды — работает только первый', async () => {
    const twice = promisify((cb) => { cb(null, 'первый'); cb(null, 'второй'); });
    await expect(twice()).resolves.toBe('первый');
  });
  it('исключение внутри fn → reject', async () => {
    const boom = promisify(() => { throw new Error('бум'); });
    await expect(boom()).rejects.toThrow('бум');
  });
});
`,
  hints: [
    'Верни обычную функцию (не стрелочную), чтобы у неё был свой `this`, и передай его в `fn.call(this, ...)`.',
    'Колбэк, который ты подставляешь последним аргументом, решает судьбу промиса: `(error, value) => ...`.',
    'Исключение внутри executor `new Promise` само превращается в `reject` — отдельный `try/catch` не нужен.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что менять', text: 'Колбэк Node-стиля: «первый аргумент — ошибка, второй — результат». Промис — то же самое, но результат возвращают, а не передают в функцию.' },
      { title: 'Обычная функция снаружи', text: 'Возвращаем `function (...args)`, а не стрелку: у стрелки нет своего `this`, и вызов `obj.method()` потерял бы объект.', code: 'return function (...args) { ... };' },
      { title: 'Промис вокруг вызова', text: 'Внутри `new Promise` вызываем исходную функцию, добавив в конец аргументов свой колбэк.', code: 'fn.call(this, ...args, (error, value) => { ... });' },
      { title: 'Колбэк решает судьбу', text: 'Есть `error` — `reject(error)`, иначе `resolve(value)`. Второй вызов колбэка проигнорируется сам: промис уже выполнен.' },
    ],
    mistakes: [
      'Стрелочная функция снаружи — `this` теряется (проверяет тест «сохраняет this»).',
      'Проверять `if (value)` вместо `if (error)`: значение `0` или `""` будет принято за ошибку.',
      'Обернуть вызов в `try/catch` и сделать `reject` вручную — работает, но лишнее: executor и так ловит исключения.',
    ],
  },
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
// - resolve(thenable): then у thenable вызывается НЕ синхронно, а микрозадачей
// - resolve(сам промис) → отклонение TypeError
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
    if (value === this) {
      this.#settle('rejected', new TypeError('Chaining cycle detected for promise'));
      return;
    }
    const isThenable = value !== null && (typeof value === 'object' || typeof value === 'function') && typeof value.then === 'function';
    if (isThenable) {
      queueMicrotask(() => value.then((v) => this.#adopt(v), (e) => this.#settle('rejected', e)));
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
  it('колбэк вернул промис — следующий then получает значение, а не промис', async () => {
    let got;
    await new MyPromise((r) => r(1))
      .then((x) => new MyPromise((r) => r(x + 1)))
      .then((x) => {
        got = x;
      });
    expect(got).toBe(2);
  });
  it('reject после resolve игнорируется', async () => {
    let got;
    await new MyPromise((resolve, reject) => {
      resolve(1);
      reject(new Error('поздно'));
    }).then((v) => { got = v; }, () => { got = 'ошибка'; });
    expect(got).toBe(1);
  });
  it('resolve после reject игнорируется', async () => {
    let got;
    await new MyPromise((resolve, reject) => {
      reject('первая');
      resolve(1);
    }).then(() => { got = 'успех'; }, (e) => { got = e; });
    expect(got).toBe('первая');
  });
  it('then у thenable вызывается не синхронно', async () => {
    let called = false;
    const thenable = { then(resolve) { called = true; resolve('T'); } };
    const p = new MyPromise((r) => r(thenable));
    expect(called).toBe(false);
    expect(await p).toBe('T');
  });
  it('resolve самого себя → TypeError', async () => {
    const p = new MyPromise((r) => setTimeout(() => r(p), 0));
    expect(await p.catch((e) => e.constructor.name)).toBe('TypeError');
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
    'Thenable: объект или функция с методом `then`. Чтобы «принять» его состояние, вызови `value.then(resolveSelf, rejectSelf)` — но не сразу, а через `queueMicrotask`.',
    'Промис, которым разрешили самого себя, никогда не завершится — спецификация требует отклонить его `TypeError`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Данные', text: 'Три поля: `state` (`pending` → `fulfilled` / `rejected`), `value` (результат или причина) и `handlers` — список тех, кто уже вызвал `then`, пока ответа нет.' },
      { title: 'Конструктор', text: 'Создаём `resolve` и `reject` с защитой «только один раз» (`done`) и запускаем executor в `try`: исключение внутри становится `reject`.' },
      { title: 'Завершение (`#settle`)', text: 'Записываем состояние и значение, затем **каждому** накопленному обработчику ставим задачу в микрозадачи — вот почему `then` всегда асинхронный.' },
      { title: '`then`', text: 'Возвращает **новый** `MyPromise`. Обработчик — это четвёрка: два колбэка пользователя и `resolve`/`reject` нового промиса. Если мы ещё `pending` — кладём в список, иначе сразу планируем.' },
      { title: 'Запуск обработчика', text: 'В микрозадаче берём нужный колбэк. Нет колбэка — передаём значение/ошибку дальше без изменений. Есть — вызываем в `try` и результат отдаём в `resolve` нового промиса, а бросок — в `reject`.' },
      { title: 'Принять thenable (`#adopt`)', text: 'Если в `resolve` пришёл объект с методом `then` — подписываемся на него (в микрозадаче) и повторяем разбор с его результатом: он сам может оказаться промисом. Если пришёл сам промис — `TypeError`.' },
    ],
    mistakes: [
      'Вызвать колбэк `then` синхронно, когда промис уже выполнен: нарушает порядок (тест «then вызывается асинхронно»).',
      'Записать результат колбэка в `value` прямо, а не через `resolve` нового промиса: цепочка не поймёт, что вернули промис.',
      'Забыть, что `handlers` у одного промиса может быть много (`p.then(a); p.then(b)`).',
      'Вызывать `then` у thenable синхронно внутри `resolve`: настоящий `Promise` этого не делает.',
    ],
  },
});
