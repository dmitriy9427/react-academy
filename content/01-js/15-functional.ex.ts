import { exercise, quiz } from '../../src/data/types';

export const purity = quiz({
  id: 'purity',
  question: 'Какие функции **чистые**?',
  options: [
    { text: '`(a, b) => a + b`', correct: true, explain: 'Результат зависит только от аргументов, побочных эффектов нет.' },
    { text: '`(items) => [...items].sort()`', correct: true, explain: 'Сортирует копию, исходный массив не трогает.' },
    { text: '`(items) => items.sort()`', explain: '`sort` мутирует исходный массив — это побочный эффект. Для этого появился `toSorted()`.' },
    { text: '`() => Date.now()`', explain: 'Результат зависит от внешнего мира (времени).' },
    { text: '`(user) => { log(user); return user.name; }`', explain: 'Логирование — побочный эффект.' },
  ],
});

export const curry = exercise({
  id: 'curry',
  title: 'curry',
  level: 'M',
  starter: `
// curry(fn) позволяет вызывать fn по частям:
// curry(sum3)(1)(2)(3), curry(sum3)(1, 2)(3), curry(sum3)(1)(2, 3) — всё равно sum3(1, 2, 3).
// Количество нужных аргументов — fn.length.
function curry(fn) {
  // твой код
}
`,
  solution: `
function curry(fn) {
  return function curried(...args) {
    if (args.length >= fn.length) return fn.apply(this, args);
    return (...more) => curried.apply(this, [...args, ...more]);
  };
}
`,
  tests: `
const sum3 = (a, b, c) => a + b + c;
describe('curry', () => {
  it('по одному', () => expect(curry(sum3)(1)(2)(3)).toBe(6));
  it('группами', () => {
    expect(curry(sum3)(1, 2)(3)).toBe(6);
    expect(curry(sum3)(1)(2, 3)).toBe(6);
    expect(curry(sum3)(1, 2, 3)).toBe(6);
  });
  it('промежуточные функции переиспользуются', () => {
    const add10 = curry(sum3)(10);
    expect(add10(1)(1)).toBe(12);
    expect(add10(5, 5)).toBe(20);
  });
});
`,
  hints: [
    'Возвращай функцию, которая копит аргументы. Как только их `>= fn.length` — вызывай fn.',
    'Иначе возвращай новую функцию, которая добавит следующие аргументы к накопленным и вызовет «копилку» снова.',
  ],
});

export const pipe = exercise({
  id: 'pipe',
  title: 'pipe и compose',
  level: 'J',
  starter: `
// pipe(f, g, h)(x)    === h(g(f(x)))  — слева направо
// compose(f, g, h)(x) === f(g(h(x)))  — справа налево
// Без функций — возвращают x как есть.
function pipe(...fns) {}
function compose(...fns) {}
`,
  solution: `
function pipe(...fns) {
  return (x) => fns.reduce((acc, fn) => fn(acc), x);
}
function compose(...fns) {
  return (x) => fns.reduceRight((acc, fn) => fn(acc), x);
}
`,
  tests: `
const inc = (x) => x + 1;
const double = (x) => x * 2;
describe('pipe / compose', () => {
  it('pipe — слева направо', () => expect(pipe(inc, double)(3)).toBe(8));
  it('compose — справа налево', () => expect(compose(inc, double)(3)).toBe(7));
  it('без функций — тождество', () => {
    expect(pipe()(5)).toBe(5);
    expect(compose()(5)).toBe(5);
  });
  it('работает со строками', () => {
    const slug = pipe((s) => s.trim(), (s) => s.toLowerCase(), (s) => s.replace(/\\s+/g, '-'));
    expect(slug('  Hello React World ')).toBe('hello-react-world');
  });
});
`,
  hints: ['`reduce` с начальным значением `x`: на каждом шаге применяем следующую функцию к накопленному результату.', 'Для compose — `reduceRight`.'],
});

export const emitter = exercise({
  id: 'event-emitter',
  title: 'EventEmitter',
  level: 'M',
  starter: `
// Реализуй класс EventEmitter:
//   on(event, fn)   — подписка, возвращает функцию отписки
//   off(event, fn)  — отписка
//   once(event, fn) — подписка на один вызов
//   emit(event, ...args) — вызвать подписчиков по порядку подписки; вернуть true, если были подписчики
class EventEmitter {}
`,
  solution: `
class EventEmitter {
  #events = new Map();

  on(event, fn) {
    if (!this.#events.has(event)) this.#events.set(event, []);
    this.#events.get(event).push(fn);
    return () => this.off(event, fn);
  }

  off(event, fn) {
    const list = this.#events.get(event);
    if (!list) return;
    const i = list.findIndex((l) => l === fn || l.original === fn);
    if (i !== -1) list.splice(i, 1);
  }

  once(event, fn) {
    const wrapper = (...args) => {
      this.off(event, wrapper);
      fn(...args);
    };
    wrapper.original = fn;
    return this.on(event, wrapper);
  }

  emit(event, ...args) {
    const list = this.#events.get(event);
    if (!list || list.length === 0) return false;
    [...list].forEach((fn) => fn(...args));
    return true;
  }
}
`,
  tests: `
describe('EventEmitter', () => {
  it('on + emit с аргументами', () => {
    const e = new EventEmitter();
    const fn = vi.fn();
    e.on('msg', fn);
    expect(e.emit('msg', 1, 2)).toBe(true);
    expect(fn).toHaveBeenCalledWith(1, 2);
  });
  it('emit без подписчиков', () => {
    expect(new EventEmitter().emit('nope')).toBe(false);
  });
  it('порядок подписчиков', () => {
    const e = new EventEmitter();
    const order = [];
    e.on('x', () => order.push(1));
    e.on('x', () => order.push(2));
    e.emit('x');
    expect(order).toEqual([1, 2]);
  });
  it('off и функция отписки', () => {
    const e = new EventEmitter();
    const a = vi.fn();
    const b = vi.fn();
    e.on('x', a);
    const offB = e.on('x', b);
    e.off('x', a);
    offB();
    e.emit('x');
    expect(a).not.toHaveBeenCalled();
    expect(b).not.toHaveBeenCalled();
  });
  it('once', () => {
    const e = new EventEmitter();
    const fn = vi.fn();
    e.once('x', fn);
    e.emit('x');
    e.emit('x');
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('once можно отменить через off с исходной функцией', () => {
    const e = new EventEmitter();
    const fn = vi.fn();
    e.once('x', fn);
    e.off('x', fn);
    e.emit('x');
    expect(fn).not.toHaveBeenCalled();
  });
  it('отписка во время emit не ломает обход', () => {
    const e = new EventEmitter();
    const second = vi.fn();
    const off = e.on('x', () => off());
    e.on('x', second);
    e.emit('x');
    expect(second).toHaveBeenCalledTimes(1);
  });
});
`,
  hints: [
    'Храни `Map: событие → массив слушателей`.',
    'В `emit` перебирай **копию** массива: слушатель может отписаться прямо во время вызова.',
    'Для `once` создай обёртку, которая отписывается и вызывает fn. Запомни исходную fn в обёртке (`wrapper.original = fn`), чтобы `off(event, fn)` её нашёл.',
  ],
});
