import { exercise, predict } from '../../src/data/types';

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
  hints: [
    'Кэш — `Map` в замыкании. Ключ можно получить через `JSON.stringify(args)` — он различает `1` и `"1"`.',
    'Проверяй наличие ключа через `cache.has`, а не по значению: результат может быть `0` или `undefined`.',
    'Функция — тоже объект: `memoized.clear = () => cache.clear()`.',
  ],
});
