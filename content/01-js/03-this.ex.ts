import { exercise, predict, quiz } from '../../src/data/types';

export const lostThis = predict({
  id: 'lost-this',
  level: 'M',
  code: `
const user = {
  name: 'Ann',
  getName() {
    return this.name;
  },
  getNameArrow: () => typeof this,
};

console.log(user.getName());

const getName = user.getName;
try {
  console.log(getName());
} catch (e) {
  console.log(e.name);
}

console.log(user.getNameArrow());
console.log(getName.call({ name: 'Bob' }));
`,
  expected: ['Ann', 'TypeError', 'undefined', 'Bob'],
});

export const arrowInMethod = predict({
  id: 'arrow-in-method',
  level: 'M',
  code: `
const team = {
  title: 'Core',
  members: ['Ann', 'Bob'],
  list() {
    return this.members.map((m) => m + ' @ ' + this.title);
  },
};
console.log(team.list());

const bound = team.list.bind({ title: 'Infra', members: ['Eve'] });
console.log(bound());
console.log(bound.call({ title: 'X', members: ['Y'] }));
`,
  expected: ["[ 'Ann @ Core', 'Bob @ Core' ]", "[ 'Eve @ Infra' ]", "[ 'Eve @ Infra' ]"],
});

export const thisRules = quiz({
  id: 'this-rules',
  question: 'Какое правило привязки `this` **сильнее** всех остальных?',
  options: [
    { text: '`new`', correct: true, explain: 'Порядок: `new` > явная привязка (`bind`/`call`/`apply`) > неявная (`obj.method()`) > по умолчанию (`undefined` в strict). Даже `bind` не перебивает `new`.' },
    { text: '`bind`', explain: 'bind перебивает call/apply и вызов через точку, но `new boundFn()` всё равно создаст новый объект.' },
    { text: 'Вызов через точку `obj.method()`', explain: 'Это неявная привязка — слабее явной.' },
  ],
});

export const myBind = exercise({
  id: 'my-bind',
  title: 'Реализуй bind',
  level: 'M',
  starter: `
// bind(fn, context, ...preset) — как fn.bind(context, ...preset):
// возвращает функцию, которая вызывает fn с this = context
// и аргументами: сначала preset, потом переданные при вызове.
function bind(fn, context, ...preset) {
  // твой код
}
`,
  solution: `
function bind(fn, context, ...preset) {
  return function (...args) {
    return fn.apply(context, [...preset, ...args]);
  };
}
`,
  tests: `
describe('bind', () => {
  function greet(greeting, mark) {
    return greeting + ', ' + this.name + mark;
  }
  it('фиксирует this', () => {
    const f = bind(greet, { name: 'Ann' });
    expect(f('Hi', '!')).toBe('Hi, Ann!');
  });
  it('частичное применение аргументов', () => {
    const hello = bind(greet, { name: 'Bob' }, 'Hello');
    expect(hello('?')).toBe('Hello, Bob?');
  });
  it('this нельзя переопределить через call', () => {
    const f = bind(greet, { name: 'Ann' });
    expect(f.call({ name: 'Eve' }, 'Yo', '.')).toBe('Yo, Ann.');
  });
  it('возвращает результат', () => {
    expect(bind(Math.max, null, 1)(5, 3)).toBe(5);
  });
});
`,
  hints: [
    'Нужна функция-обёртка, которая при вызове делает `fn.apply(context, args)`.',
    'Аргументы склеивай так: `[...preset, ...args]`.',
  ],
});

export const timerBug = exercise({
  id: 'timer-this-bug',
  title: 'Почему таймер не тикает?',
  kind: 'bug',
  level: 'M',
  starter: `
class Stopwatch {
  constructor() {
    this.seconds = 0;
    this.timer = null;
  }
  tick() {
    this.seconds++;
  }
  start() {
    this.timer = setInterval(this.tick, 1000);
  }
  stop() {
    clearInterval(this.timer);
  }
}
`,
  solution: `
class Stopwatch {
  constructor() {
    this.seconds = 0;
    this.timer = null;
  }
  // Стрелка в поле класса навсегда привязана к экземпляру
  tick = () => {
    this.seconds++;
  };
  start() {
    this.timer = setInterval(this.tick, 1000);
  }
  stop() {
    clearInterval(this.timer);
  }
}
`,
  tests: `
describe('Stopwatch', () => {
  it('считает секунды', () => {
    vi.useFakeTimers();
    const sw = new Stopwatch();
    sw.start();
    vi.advanceTimersByTime(3000);
    sw.stop();
    expect(sw.seconds).toBe(3);
  });
  it('останавливается', () => {
    vi.useFakeTimers();
    const sw = new Stopwatch();
    sw.start();
    vi.advanceTimersByTime(1000);
    sw.stop();
    vi.advanceTimersByTime(5000);
    expect(sw.seconds).toBe(1);
  });
});
`,
  hints: [
    '`setInterval(this.tick, 1000)` передаёт функцию **без объекта** — при вызове `this` будет `undefined`.',
    'Варианты: `setInterval(() => this.tick(), 1000)`, `this.tick.bind(this)` или стрелка в поле класса.',
  ],
});
