import { exercise, predict, quiz } from '../../src/data/types';

export const tdzPredict = predict({
  id: 'tdz-predict',
  level: 'M',
  code: `
let x = 'outer';
function f() {
  try {
    console.log(x);
  } catch (e) {
    console.log(e.name);
  }
  let x = 'inner';
  console.log(x);
}
f();

console.log(typeof undeclared);
try {
  console.log(typeof later);
} catch (e) {
  console.log(e.name);
}
let later = 1;
`,
  expected: ['ReferenceError', 'inner', 'undefined', 'ReferenceError'],
});

export const closureMemoryQuiz = quiz({
  id: 'closure-memory-quiz',
  level: 'M',
  question: 'Функция `make` создаёт два замыкания. Что остаётся в памяти, пока жив хотя бы один из возвращённых колбэков `a` и `b`?',
  code: `
function make() {
  const big = new Array(1_000_000).fill(0);
  const small = 'hi';
  const a = () => small;
  const b = () => big.length;
  return { a, b };
}
const { a } = make();
`,
  options: [
    { text: 'Окружение `make` с `small`: его держит `a`', correct: true, explain: '`a` живёт в переменной снаружи, а у неё есть ссылка на окружение создания. Окружение хранит то, что захвачено замыканиями.' },
    { text: 'Ничего: `make` завершилась, её переменные удалены', explain: 'Так было бы без замыканий. Но у `a` есть `[[Environment]]`, и пока `a` достижима, окружение не освобождают.' },
    { text: 'Массив `big` может остаться в памяти, хотя `a` его не использует', correct: true, explain: 'В V8 замыкания одной функции делят одно окружение: `big` захвачена функцией `b`, и пока жива `a`, она может держать общий контекст вместе с `big`. Это деталь движка, не гарантия языка, но на утечки через неё в реальных приложениях натыкались.' },
    { text: 'Объект `{ a, b }` целиком: без него `a` не заработает', explain: 'Объект — лишь «коробка» для двух функций. Функция `a` ссылается на окружение `make`, а не на коробку, поэтому после деструктуризации коробку можно собрать.' },
  ],
});

export const hoisting = predict({
  id: 'hoisting',
  level: 'M',
  code: `
console.log(a);
var a = 1;

console.log(sayHi());
function sayHi() {
  return 'hi';
}

try {
  console.log(b);
} catch (e) {
  console.log(e.name);
}
let b = 2;
`,
  expected: ['undefined', 'hi', 'ReferenceError'],
});

export const loopPredict = predict({
  id: 'loop-var-let',
  level: 'M',
  code: `
for (var i = 0; i < 3; i++) {
  setTimeout(() => console.log('var', i));
}
for (let j = 0; j < 3; j++) {
  setTimeout(() => console.log('let', j));
}
`,
  expected: ['var 3', 'var 3', 'var 3', 'let 0', 'let 1', 'let 2'],
});

export const shadowing = predict({
  id: 'shadowing',
  level: 'J',
  code: `
let x = 'global';
function outer() {
  let x = 'outer';
  function inner() {
    return x;
  }
  return inner;
}
const fn = outer();
x = 'changed';
console.log(fn());
`,
  expected: ['outer'],
});

export const counter = exercise({
  id: 'counter',
  title: 'Счётчик с приватным состоянием',
  level: 'J',
  starter: `
// createCounter(start = 0) возвращает объект с методами:
//   increment() — увеличивает и возвращает новое значение
//   decrement() — уменьшает и возвращает новое значение
//   value()     — текущее значение
// Само число не должно быть доступно снаружи как свойство.
function createCounter(start = 0) {
  // твой код
}
`,
  solution: `
function createCounter(start = 0) {
  let count = start;
  return {
    increment: () => ++count,
    decrement: () => --count,
    value: () => count,
  };
}
`,
  tests: `
describe('createCounter', () => {
  it('считает', () => {
    const c = createCounter();
    expect(c.increment()).toBe(1);
    expect(c.increment()).toBe(2);
    expect(c.decrement()).toBe(1);
    expect(c.value()).toBe(1);
  });
  it('начальное значение', () => {
    expect(createCounter(10).increment()).toBe(11);
  });
  it('счётчики независимы', () => {
    const a = createCounter();
    const b = createCounter();
    a.increment();
    a.increment();
    expect(a.value()).toBe(2);
    expect(b.value()).toBe(0);
  });
  it('состояние приватно', () => {
    const c = createCounter(5);
    expect(Object.values(c).every((v) => typeof v === 'function')).toBe(true);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Где хранить число', text: 'Объект с полем `count` отдаст число наружу: `c.count = 100` сломает счётчик. Нужно место, до которого снаружи не дотянуться, но которое видят методы. Это **окружение вызова** `createCounter`: переменная, объявленная внутри функции, живёт в нём.' },
      { title: 'Объяви переменную', text: 'Заведи `let count = start` внутри функции, **до** `return`. Каждый вызов `createCounter` создаёт своё окружение, поэтому у двух счётчиков будут две разные `count`.', code: 'let count = start;' },
      { title: 'Верни методы, созданные в том же месте', text: 'Функции `increment`, `decrement`, `value` написаны внутри `createCounter` — значит, их `[[Environment]]` (ссылка на окружение создания) указывает на него, и они «помнят» `count` после выхода из `createCounter`.', code: 'return { increment: () => ++count, decrement: () => --count, value: () => count };' },
    ],
    mistakes: [
      'Положить счётчик в поле объекта (`this.count`): он станет публичным, и тест «состояние приватно» упадёт.',
      'Объявить `let count` снаружи функции: все счётчики разделят одну переменную.',
      '`count++` вместо `++count` в `increment`: вернётся старое значение, а не новое.',
    ],
  },
  hints: ['Объяви `let count` внутри `createCounter` — методы, созданные там же, будут его «помнить».'],
});

export const once = exercise({
  id: 'once',
  title: 'once — вызвать только один раз',
  level: 'J',
  starter: `
// once(fn) возвращает функцию, которая вызывает fn только при первом вызове.
// Последующие вызовы возвращают результат первого. Аргументы и this пробрасываются.
function once(fn) {
  // твой код
}
`,
  solution: `
function once(fn) {
  let called = false;
  let result;
  return function (...args) {
    if (!called) {
      called = true;
      result = fn.apply(this, args);
    }
    return result;
  };
}
`,
  tests: `
describe('once', () => {
  it('вызывает один раз', () => {
    const spy = vi.fn(() => 42);
    const init = once(spy);
    expect(init()).toBe(42);
    expect(init()).toBe(42);
    expect(spy).toHaveBeenCalledTimes(1);
  });
  it('пробрасывает аргументы', () => {
    const add = once((a, b) => a + b);
    expect(add(2, 3)).toBe(5);
    expect(add(10, 10)).toBe(5);
  });
  it('сохраняет this', () => {
    const obj = { name: 'Ann', greet: once(function () { return this.name; }) };
    expect(obj.greet()).toBe('Ann');
  });
  it('запоминает и undefined', () => {
    const spy = vi.fn();
    const f = once(spy);
    f();
    f();
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно помнить между вызовами', text: 'Два факта: «уже вызывали?» и «что вернули в первый раз». Оба должны пережить вызов обёртки — значит, лежат в окружении `once`, а не внутри возвращаемой функции (там они обнулялись бы при каждом вызове).', code: 'let called = false;\nlet result;' },
      { title: 'Обёртка', text: 'Возвращаем обычную `function` (не стрелку): ей нужен свой `this`, который мы передадим дальше. `...args` собирает все аргументы.', code: 'return function (...args) { /* … */ };' },
      { title: 'Первый вызов', text: 'Если `called` ложно — ставим флаг **до** вызова `fn` (так повторный вход из самой `fn` не вызовет её второй раз) и сохраняем результат: `fn.apply(this, args)`.', code: 'called = true;\nresult = fn.apply(this, args);' },
      { title: 'Любой вызов', text: 'Возвращаем `result`: при первом вызове — свежий, потом — запомненный.' },
    ],
    mistakes: [
      'Проверять `result === undefined` вместо флага: функция, честно вернувшая `undefined`, будет вызвана повторно.',
      'Вызвать `fn(...args)` без `apply`: `this` потеряется.',
      'Объявить `called` внутри возвращаемой функции: флаг обнуляется на каждом вызове.',
    ],
  },
  hints: [
    'Нужны две переменные в замыкании: флаг «уже вызывали» и сохранённый результат.',
    'Для проброса `this` возвращай обычную `function`, а не стрелку, и вызывай `fn.apply(this, args)`.',
    'Не проверяй `result === undefined` вместо флага — функция может честно вернуть undefined.',
  ],
});

export const memoize = exercise({
  id: 'memoize',
  title: 'memoize — кэш результатов',
  level: 'M',
  starter: `
// memoize(fn) кэширует результат по набору аргументов (примитивов).
// У возвращённой функции есть метод clear(), очищающий кэш.
function memoize(fn) {
  // твой код
}
`,
  solution: `
function memoize(fn) {
  const cache = new Map();
  function memoized(...args) {
    const key = JSON.stringify(args);
    if (!cache.has(key)) cache.set(key, fn.apply(this, args));
    return cache.get(key);
  }
  memoized.clear = () => cache.clear();
  return memoized;
}
`,
  tests: `
describe('memoize', () => {
  it('не пересчитывает для тех же аргументов', () => {
    const slowSquare = vi.fn((n) => n * n);
    const fast = memoize(slowSquare);
    expect(fast(4)).toBe(16);
    expect(fast(4)).toBe(16);
    expect(slowSquare).toHaveBeenCalledTimes(1);
  });
  it('различает наборы аргументов', () => {
    const add = vi.fn((a, b) => a + b);
    const m = memoize(add);
    m(1, 2);
    m(2, 1);
    m(1, 2);
    expect(add).toHaveBeenCalledTimes(2);
  });
  it('не путает 1 и "1"', () => {
    const m = memoize((x) => typeof x);
    expect(m(1)).toBe('number');
    expect(m('1')).toBe('string');
  });
  it('кэширует falsy-результаты', () => {
    const f = vi.fn(() => 0);
    const m = memoize(f);
    m();
    m();
    expect(f).toHaveBeenCalledTimes(1);
  });
  it('clear сбрасывает кэш', () => {
    const f = vi.fn((x) => x);
    const m = memoize(f);
    m(1);
    m.clear();
    m(1);
    expect(f).toHaveBeenCalledTimes(2);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Кэш живёт в замыкании', text: '`Map` создаётся один раз в `memoize` и доступен только возвращённой функции: у каждой мемоизированной функции свой кэш.', code: 'const cache = new Map();' },
      { title: 'Ключ из аргументов', text: 'Аргументов может быть несколько, а ключ `Map` — одно значение. `JSON.stringify(args)` превращает массив в строку: `[1,2]` и `[2,1]` разные, `[1]` и `["1"]` тоже разные.', code: 'const key = JSON.stringify(args);' },
      { title: 'Есть ключ — отдай', text: 'Проверка через `cache.has(key)`, а не `if (cache.get(key))`: результат `0`, `""` или `undefined` — тоже результат.', code: 'if (!cache.has(key)) cache.set(key, fn.apply(this, args));\nreturn cache.get(key);' },
      { title: 'clear', text: 'Функция — объект, у неё можно завести свойство. Метод `clear` тоже замыкает `cache`.', code: 'memoized.clear = () => cache.clear();' },
    ],
    mistakes: [
      'Ключ через `args.join(",")`: `[1, "1"]` и `["1", 1]` дадут одинаковый ключ, а `1` и `"1"` не различатся.',
      '`if (cache.get(key))` вместо `has`: нулевой результат будет считаться заново каждый раз.',
      'Общий кэш на уровне модуля: две разные мемоизированные функции начнут отдавать результаты друг друга.',
    ],
  },
  hints: [
    'Кэш — `Map` в замыкании. Ключ можно получить через `JSON.stringify(args)` — он различает `1` и `"1"`.',
    'Проверяй наличие ключа через `cache.has`, а не по значению: результат может быть `0` или `undefined`.',
    'Функция — тоже объект: `memoized.clear = () => cache.clear()`.',
  ],
});

export const privateCounterBug = exercise({
  id: 'private-counter-bug',
  title: '🐞 Счётчики мешают друг другу',
  level: 'M',
  kind: 'bug',
  starter: `
// createCounter(start = 0) возвращает объект { increment, value, reset }:
//   increment() — +1 и новое значение; value() — текущее;
//   reset() — вернуть счётчик к start (тому, с которым он создан).
// Баг: два счётчика влияют друг на друга. Исправь, не меняя набор методов.
let count = 0;
let initial = 0;

function createCounter(start = 0) {
  count = start;
  initial = start;
  return {
    increment() {
      count += 1;
      return count;
    },
    value() {
      return count;
    },
    reset() {
      count = initial;
    },
  };
}
`,
  solution: `
function createCounter(start = 0) {
  let count = start;
  return {
    increment() {
      count += 1;
      return count;
    },
    value() {
      return count;
    },
    reset() {
      count = start;
    },
  };
}
`,
  tests: `
describe('createCounter', () => {
  it('считает', () => {
    const c = createCounter(5);
    expect(c.increment()).toBe(6);
    expect(c.increment()).toBe(7);
    expect(c.value()).toBe(7);
  });
  it('счётчики независимы', () => {
    const a = createCounter(0);
    const b = createCounter(100);
    a.increment();
    expect(a.value()).toBe(1);
    expect(b.value()).toBe(100);
    b.increment();
    expect(a.value()).toBe(1);
    expect(b.value()).toBe(101);
  });
  it('reset возвращает к своему start', () => {
    const a = createCounter(3);
    const b = createCounter(50);
    a.increment();
    b.increment();
    a.reset();
    expect(a.value()).toBe(3);
    expect(b.value()).toBe(51);
    b.reset();
    expect(b.value()).toBe(50);
  });
  it('по умолчанию start = 0', () => {
    const c = createCounter();
    c.increment();
    c.reset();
    expect(c.value()).toBe(0);
  });
  it('набор методов не изменился', () => {
    expect(Object.keys(createCounter()).sort()).toEqual(['increment', 'reset', 'value']);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизведи', text: 'Создай `a = createCounter(0)` и `b = createCounter(100)`, вызови `a.value()`. Получишь `100`: оба объекта читают одну и ту же переменную `count`, которую второй вызов перезаписал.' },
      { title: 'Найди, где живёт переменная', text: '`let count` и `let initial` объявлены **вне** функции — в окружении модуля. Окружение одно, значит, и переменная одна, сколько бы счётчиков ни создали. Замыкание «запоминает окружение», а не копию значения.' },
      { title: 'Перенеси состояние внутрь', text: 'Каждый вызов функции создаёт **новое** окружение. Если `count` объявить внутри `createCounter`, у каждого счётчика будет своя.', code: 'function createCounter(start = 0) {\n  let count = start;\n  // …\n}' },
      { title: 'initial не нужен', text: 'Параметр `start` тоже живёт в окружении вызова и тоже захвачен методами. `reset` может использовать его напрямую: `count = start`.' },
    ],
    mistakes: [
      'Оставить `initial` снаружи и перенести только `count`: `reset` одного счётчика вернёт значение, записанное последним созданным.',
      'Копировать состояние в поле объекта (`this.count`): баг уйдёт, но число станет публичным и потеряется при отрыве метода от объекта.',
      'Решить проблему «глобальным» массивом счётчиков с индексом: работает, но это то же общее состояние с ручным управлением.',
    ],
  },
  hints: [
    'Сколько окружений создаётся при двух вызовах `createCounter`? А сколько переменных `count` есть в коде сейчас?',
    'Объяви `count` внутри `createCounter`.',
    'Параметр `start` уже сохранён в замыкании — отдельная переменная `initial` не нужна.',
  ],
});

export const rateLimiter = exercise({
  id: 'rate-limiter',
  title: '🔧 Ограничитель частоты вызовов',
  level: 'S',
  starter: `
// createRateLimiter({ limit, windowMs, now = Date.now }) — «не больше limit вызовов за windowMs».
// Возвращает объект с тремя методами (состояние — только в замыкании):
//   tryAcquire() — true, если вызов разрешён (и он засчитывается); false — если лимит исчерпан
//                  (отказ НЕ засчитывается и слот не занимает);
//   remaining()  — сколько вызовов можно сделать прямо сейчас;
//   retryAfter() — через сколько мс освободится слот (0, если свободен уже сейчас).
// Окно скользящее: вызов, сделанный в момент t, занимает слот на интервале [t, t + windowMs),
// то есть в момент t + windowMs слот уже свободен.
// now — функция, возвращающая время в мс (в тестах подменяется часами).
function createRateLimiter({ limit, windowMs, now = Date.now }) {
  // твой код
}
`,
  solution: `
function createRateLimiter({ limit, windowMs, now = Date.now }) {
  const hits = [];
  function prune() {
    const t = now();
    while (hits.length > 0 && t - hits[0] >= windowMs) hits.shift();
    return t;
  }
  return {
    tryAcquire() {
      const t = prune();
      if (hits.length >= limit) return false;
      hits.push(t);
      return true;
    },
    remaining() {
      prune();
      return limit - hits.length;
    },
    retryAfter() {
      const t = prune();
      return hits.length < limit ? 0 : hits[0] + windowMs - t;
    },
  };
}
`,
  tests: `
function makeClock() {
  const clock = { t: 0, now: () => clock.t };
  return clock;
}
describe('createRateLimiter', () => {
  it('пропускает limit вызовов и отказывает следующему', () => {
    const c = makeClock();
    const rl = createRateLimiter({ limit: 3, windowMs: 1000, now: c.now });
    expect([rl.tryAcquire(), rl.tryAcquire(), rl.tryAcquire(), rl.tryAcquire()]).toEqual([true, true, true, false]);
  });
  it('граница окна: слот свободен ровно через windowMs', () => {
    const c = makeClock();
    const rl = createRateLimiter({ limit: 3, windowMs: 1000, now: c.now });
    rl.tryAcquire(); rl.tryAcquire(); rl.tryAcquire();
    c.t = 999;
    expect(rl.tryAcquire()).toBe(false);
    c.t = 1000;
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(false);
  });
  it('отказ не занимает слот', () => {
    const c = makeClock();
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: c.now });
    c.t = 0; expect(rl.tryAcquire()).toBe(true);
    c.t = 100; expect(rl.tryAcquire()).toBe(true);
    c.t = 200; expect(rl.tryAcquire()).toBe(false);
    c.t = 300; expect(rl.tryAcquire()).toBe(false);
    c.t = 1000; expect(rl.tryAcquire()).toBe(true);
    c.t = 1050; expect(rl.tryAcquire()).toBe(false);
    c.t = 1100; expect(rl.tryAcquire()).toBe(true);
  });
  it('окно скользящее, а не «по часам»', () => {
    const c = makeClock();
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: c.now });
    c.t = 900; expect(rl.tryAcquire()).toBe(true);
    c.t = 950; expect(rl.tryAcquire()).toBe(true);
    c.t = 1000; expect(rl.tryAcquire()).toBe(false);
    c.t = 1899; expect(rl.tryAcquire()).toBe(false);
    c.t = 1900; expect(rl.tryAcquire()).toBe(true);
    c.t = 1950; expect(rl.tryAcquire()).toBe(true);
    c.t = 1951; expect(rl.tryAcquire()).toBe(false);
  });
  it('remaining', () => {
    const c = makeClock();
    const rl = createRateLimiter({ limit: 3, windowMs: 1000, now: c.now });
    expect(rl.remaining()).toBe(3);
    rl.tryAcquire();
    expect(rl.remaining()).toBe(2);
    rl.tryAcquire(); rl.tryAcquire(); rl.tryAcquire();
    expect(rl.remaining()).toBe(0);
    c.t = 1000;
    expect(rl.remaining()).toBe(3);
  });
  it('retryAfter', () => {
    const c = makeClock();
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: c.now });
    expect(rl.retryAfter()).toBe(0);
    c.t = 100; rl.tryAcquire();
    c.t = 300; rl.tryAcquire();
    c.t = 400;
    expect(rl.retryAfter()).toBe(700);
    c.t = 1000;
    expect(rl.retryAfter()).toBe(100);
    c.t = 1100;
    expect(rl.retryAfter()).toBe(0);
  });
  it('retryAfter 0, пока есть свободные слоты', () => {
    const c = makeClock();
    const rl = createRateLimiter({ limit: 2, windowMs: 1000, now: c.now });
    rl.tryAcquire();
    expect(rl.retryAfter()).toBe(0);
  });
  it('ограничители независимы', () => {
    const c = makeClock();
    const a = createRateLimiter({ limit: 1, windowMs: 1000, now: c.now });
    const b = createRateLimiter({ limit: 1, windowMs: 1000, now: c.now });
    expect(a.tryAcquire()).toBe(true);
    expect(b.tryAcquire()).toBe(true);
    expect(a.tryAcquire()).toBe(false);
  });
  it('по умолчанию использует Date.now', () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 60000 });
    expect(rl.tryAcquire()).toBe(true);
    expect(rl.tryAcquire()).toBe(false);
  });
  it('состояние приватно', () => {
    const rl = createRateLimiter({ limit: 1, windowMs: 1000 });
    expect(Object.keys(rl).sort()).toEqual(['remaining', 'retryAfter', 'tryAcquire']);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что запоминать', text: 'Достаточно списка моментов времени, когда вызовы были **разрешены**. Он должен пережить вызов `tryAcquire`, поэтому лежит в окружении `createRateLimiter` — как `count` в счётчике. Отказы в список не попадают: иначе тот, кто упёрся в лимит, сам продлевал бы себе блокировку.', code: 'const hits = [];' },
      { title: 'Забудь старое', text: 'Прежде чем что-то решать, выбрасываем из начала списка записи, у которых `now - t >= windowMs` (слот уже свободен). Список упорядочен по времени, поэтому старые всегда спереди и хватает цикла `while` с `shift`. Эту работу делают все три метода, её стоит вынести в общую функцию.', code: 'while (hits.length > 0 && t - hits[0] >= windowMs) hits.shift();' },
      { title: 'tryAcquire', text: 'После очистки: если записей уже `limit` — вернуть `false`, ничего не записывая. Иначе записать текущее время и вернуть `true`.' },
      { title: 'remaining и retryAfter', text: '`remaining` — `limit - hits.length` после очистки. `retryAfter` — 0, если есть место; иначе слот освободится, когда истечёт **самая старая** запись: `hits[0] + windowMs - now`.', code: 'return hits.length < limit ? 0 : hits[0] + windowMs - t;' },
    ],
    mistakes: [
      'Считать окна по часам (`Math.floor(t / windowMs)`): на границе окон можно пропустить `2 × limit` вызовов подряд, а тест «скользящее окно» упадёт.',
      'Записывать время и отказов: вызовы после лимита будут вечно сдвигать освобождение слота.',
      'Сравнивать `>` вместо `>=`: слот освободится на 1 мс позже, а граничный тест упадёт.',
      'Хранить список в `this` или в свойстве возвращённого объекта: он станет публичным.',
    ],
  },
  hints: [
    'Каждому вызову нужно помнить момент времени. Где хранить их, чтобы они пережили возврат из `tryAcquire`?',
    'Перед проверкой лимита выкинь записи, которые старше `windowMs` (граница включительно).',
    'Когда освободится слот? Когда истечёт самая старая запись в списке.',
  ],
});
