import { exercise, playground, predict, quiz } from '../../src/data/types';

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

export const thisRules = quiz({
  id: 'this-rules',
  level: 'J',
  question: 'Какое правило привязки `this` **сильнее** всех остальных?',
  options: [
    { text: '`new`', correct: true, explain: 'Порядок: `new` > явная привязка (`bind`/`call`/`apply`) > неявная (`obj.method()`) > по умолчанию (`undefined` в strict). Даже `bind` не перебивает `new`.' },
    { text: '`bind`', explain: 'bind перебивает call/apply и вызов через точку, но `new boundFn()` всё равно создаст новый объект.' },
    { text: 'Вызов через точку `obj.method()`', explain: 'Это неявная привязка — слабее явной.' },
  ],
});

export const thisPuzzle = predict({
  id: 'this-puzzle',
  title: 'Одна функция — шесть способов вызова',
  level: 'S',
  code: `
function who() {
  return this ? this.name : 'нет this';
}

const a = { name: 'A', who };
const b = { name: 'B' };
a.inner = { name: 'I', who };

console.log(a.who());
const f = a.who;
console.log(f());
console.log(who.call(b));
console.log(who.bind(a).call(b));
console.log((0, a.who)());
console.log(a.inner.who());
`,
  expected: ['A', 'нет this', 'B', 'A', 'нет this', 'I'],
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

export const bindNewPredict = predict({
  id: 'bind-new-predict',
  title: 'new против bind',
  level: 'S',
  code: `
function Point(x, y) {
  this.x = x;
  this.y = y;
}
const ctx = { fake: true };
const Bound = Point.bind(ctx, 1);

const p = new Bound(2);
console.log(p.x, p.y, p.fake);
console.log(p instanceof Point);
console.log(Bound.name, Bound.length);

Bound(3);
console.log(ctx);
`,
  expected: ['1 2 undefined', 'true', 'bound Point 1', '{ fake: true, x: 1, y: 3 }'],
});

export const classFieldQuiz = quiz({
  id: 'class-field-arrow-quiz',
  level: 'M',
  question: 'В классе два способа объявить обработчик: метод `handle() { … }` и поле `handle = () => { … }`. Что из этого верно? (Отметь все верные.)',
  code: `
class Button {
  handle() { /* метод */ }
  handleArrow = () => { /* поле-стрелка */ };
}
`,
  options: [
    { text: 'Метод `handle` лежит в `Button.prototype` в одном экземпляре на всех; поле-стрелка создаётся заново в каждом `new Button()`.', correct: true, explain: 'Поля класса — это присваивание в конструкторе: `this.handleArrow = () => …` выполняется для каждого экземпляра. Метод один на всех, в прототипе. Для тысячи кнопок — тысяча стрелок в памяти.' },
    { text: 'Поле-стрелку можно безопасно передать как колбэк (`setTimeout(btn.handleArrow)`): `this` в ней — всегда этот экземпляр.', correct: true, explain: 'У стрелки нет своего `this`: она берёт его из окружения, где написана, то есть из конструктора, где `this` — создаваемый объект. Как вызовут стрелку — неважно.' },
    { text: 'Метод `handle` можно безопасно передать как колбэк: `this` у него определяется местом, где он написан.', explain: 'Наоборот: `this` определяется **вызовом**. `setTimeout(btn.handle)` вызовет голую функцию — `this` будет `undefined`. Это и есть «потеря this».' },
    { text: 'Подкласс может вызвать стрелку из родителя через `super.handleArrow()`.', explain: '`super.x` ищет `x` в прототипе родителя, а стрелка-поле лежит не в прототипе, а на экземпляре. Получится `undefined`, и вызов упадёт с `TypeError`.' },
  ],
});

export const sandbox = playground({
  id: 'this-sandbox',
  title: 'Поэкспериментируй с this',
  code: `
const o = {
  name: 'o',
  show() {
    return this === undefined ? 'undefined' : this.name;
  },
};

console.log(o.show());          // 1
console.log((o.show)());        // 2 — скобки что-то меняют?
console.log((0, o.show)());     // 3
const f = o.show;
console.log(f());               // 4
console.log(f.call({ name: 'x' })); // 5

// Попробуй: добавь в o стрелку show2: () => this, и вызови o.show2().
// Попробуй: new o.show() — это вообще работает?
`,
});

export const myCall = exercise({
  id: 'my-call',
  title: '🔧 Реализуй call',
  level: 'M',
  starter: `
// myCall(fn, context, ...args) — как fn.call(context, ...args), но «как в нестрогом режиме»:
//   - context === null или undefined  →  this = globalThis;
//   - примитив (число, строка, boolean) →  this = его объект-обёртка (Object(context));
//   - иначе this = context.
// Возвращает то, что вернула fn. Если fn бросила ошибку — ошибка летит наружу.
// Нельзя использовать fn.call / fn.apply / fn.bind / Reflect.apply — только «метод объекта».
// После вызова в context не должно остаться лишних свойств.
function myCall(fn, context, ...args) {
  // твой код
  return null;
}
`,
  solution: `
function myCall(fn, context, ...args) {
  const target = context === null || context === undefined ? globalThis : Object(context);
  const key = Symbol('fn');
  target[key] = fn;
  try {
    return target[key](...args);
  } finally {
    delete target[key];
  }
}
`,
  tests: `
describe('myCall', () => {
  function greet(greeting, mark) {
    return greeting + ', ' + this.name + mark;
  }
  it('задаёт this и передаёт аргументы', () => {
    expect(myCall(greet, { name: 'Ann' }, 'Hi', '!')).toBe('Hi, Ann!');
  });
  it('возвращает результат функции', () => {
    expect(myCall(function () { return 42; }, {})).toBe(42);
    expect(myCall(function () {}, {})).toBeUndefined();
  });
  it('this — тот самый объект, а не копия', () => {
    const ctx = { n: 0 };
    myCall(function () { this.n++; }, ctx);
    myCall(function () { this.n++; }, ctx);
    expect(ctx.n).toBe(2);
  });
  it('null и undefined дают globalThis', () => {
    const get = function () { return this; };
    expect(myCall(get, null)).toBe(globalThis);
    expect(myCall(get, undefined)).toBe(globalThis);
  });
  it('примитив оборачивается в объект', () => {
    const get = function () { return this; };
    const t = myCall(get, 5);
    expect(typeof t).toBe('object');
    expect(t + 1).toBe(6);
    expect(myCall(function () { return this.length; }, 'abc')).toBe(3);
  });
  it('не оставляет следов в context', () => {
    const ctx = { a: 1 };
    myCall(function () {}, ctx);
    expect(Object.keys(ctx)).toEqual(['a']);
    expect(Object.getOwnPropertySymbols(ctx)).toEqual([]);
  });
  it('не затирает собственные свойства context (ключ — не строка)', () => {
    const ctx = { fn: 'моё', f: 'тоже моё', key: 'и это' };
    myCall(function () { return this.fn; }, ctx);
    expect(ctx).toEqual({ fn: 'моё', f: 'тоже моё', key: 'и это' });
  });
  it('внутри функции видно свойство context с именем fn', () => {
    expect(myCall(function () { return this.fn; }, { fn: 'x' })).toBe('x');
  });
  it('ошибка fn летит наружу, а следы всё равно убираются', () => {
    const ctx = {};
    expect(() => myCall(function () { throw new Error('boom'); }, ctx)).toThrow('boom');
    expect(Object.getOwnPropertySymbols(ctx)).toEqual([]);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: вызвать функцию «через точку»', text: 'Правило неявной привязки: в `obj.method()` значение `this` — объект слева от точки. Значит, чтобы получить нужный `this`, достаточно **временно сделать функцию методом** нужного объекта и вызвать её через точку. Ровно так `call` и объясняют на собеседованиях.' },
      { title: 'Подготовь объект', text: 'Что бы ни пришло в `context`, привязывать нужно к объекту. `null` и `undefined` в нестрогом режиме превращаются в глобальный объект, примитив — в объект-обёртку (`Object(5)` даёт `Number {5}`). Это та самая нормализация `this`, которую движок делает для нестрогих функций.', code: 'const target = context === null || context === undefined\n  ? globalThis\n  : Object(context);' },
      { title: 'Ключ, который ни с чем не столкнётся', text: 'Положить функцию под именем `fn` нельзя: затрёшь чужое свойство `fn`. Выручает `Symbol()`: каждый символ уникален, поэтому ключ `Symbol("fn")` не совпадёт ни с одним существующим ключом объекта.', code: 'const key = Symbol(\'fn\');\ntarget[key] = fn;' },
      { title: 'Вызови и убери за собой', text: 'Вызов `target[key](...args)` — это вызов через точку (через квадратные скобки), `this` = `target`. Убираем свойство в `finally`: так след исчезнет, даже если `fn` бросит ошибку.', code: 'try {\n  return target[key](...args);\n} finally {\n  delete target[key];\n}' },
    ],
    mistakes: [
      'Записать `context.fn = fn` строковым ключом: затрёт собственное свойство `fn` у объекта.',
      'Забыть `finally`: если `fn` бросит ошибку, в объекте останется лишний ключ.',
      'Вызвать `fn.apply(context, args)` внутри: задача как раз в том, чтобы сделать `apply` самому, без готового.',
      'Не обработать `null`: `null[key] = fn` бросит `TypeError`.',
    ],
  },
  hints: [
    'Правило неявной привязки: в `obj.method()` значение `this` равно `obj`. Сделай функцию методом объекта на время вызова.',
    'Свойство для функции назови `Symbol()`, а не строкой — так не затрёшь чужое.',
    'Не забудь убрать свойство после вызова, в том числе когда функция бросила ошибку (`try … finally`).',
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
// Особый случай: если результат вызвать через new (new bound(...)),
// context игнорируется: this — новый объект (как в настоящем bind),
// аргументы preset всё равно подставляются, а instanceof fn даёт true.
function bind(fn, context, ...preset) {
  // твой код
}
`,
  solution: `
function bind(fn, context, ...preset) {
  function bound(...args) {
    const self = new.target ? this : context;
    return fn.apply(self, [...preset, ...args]);
  }
  if (fn.prototype) bound.prototype = Object.create(fn.prototype);
  return bound;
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
  it('повторный bind ничего не меняет', () => {
    const f = bind(bind(greet, { name: 'Ann' }), { name: 'Eve' });
    expect(f('Hi', '!')).toBe('Hi, Ann!');
  });
  it('каждый вызов независим', () => {
    const f = bind(greet, { name: 'Ann' }, 'Hi');
    expect(f('!')).toBe('Hi, Ann!');
    expect(f('?')).toBe('Hi, Ann?');
  });
  it('с new: context игнорируется, preset сохраняются', () => {
    function Point(x, y) {
      this.x = x;
      this.y = y;
    }
    const Bound = bind(Point, { fake: 1 }, 1);
    const p = new Bound(2);
    expect(p.x).toBe(1);
    expect(p.y).toBe(2);
    expect(p.fake).toBeUndefined();
  });
  it('с new: цепочка прототипов сохраняется', () => {
    function Animal(name) {
      this.name = name;
    }
    Animal.prototype.hi = function () {
      return 'я ' + this.name;
    };
    const Bound = bind(Animal, null);
    const a = new Bound('Рекс');
    expect(a instanceof Animal).toBe(true);
    expect(a.hi()).toBe('я Рекс');
  });
  it('без new context по-прежнему работает на конструкторе', () => {
    function Point(x) {
      this.x = x;
    }
    const ctx = {};
    bind(Point, ctx)(7);
    expect(ctx.x).toBe(7);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое bound-функция', text: '`bind` не вызывает `fn`, а возвращает **новую функцию-обёртку**, которая запоминает `context` и `preset` в замыкании (урок 02). Обёртка сама вызывает `fn`, и потому ни `call`, ни повторный `bind` не могут сменить `this`: он зашит внутрь обёртки, а не передаётся снаружи.' },
      { title: 'Простой случай', text: 'Вызов `fn.apply(context, [...preset, ...args])`: `apply` принимает `this` и массив аргументов. Сначала идут аргументы из `bind`, потом из вызова — как в настоящем `bind`.', code: 'function bound(...args) {\n  return fn.apply(context, [...preset, ...args]);\n}' },
      { title: 'Особый случай — new', text: 'Если вызвать обёртку через `new`, «сильнее» всех правил `new`: `this` — новый объект, созданный движком. Узнать, что вызов был через `new`, можно через `new.target` (он `undefined` при обычном вызове). Тогда `this` брать **из самой обёртки**, а не из `context`.', code: 'const self = new.target ? this : context;' },
      { title: 'Прототип', text: 'Объект, созданный через `new bound()`, должен быть `instanceof fn`. Для этого у обёртки заведи `prototype`, который наследует от `fn.prototype`. У стрелок и методов `prototype` нет — проверяем `if (fn.prototype)`. Настоящий `bind` устроен чуть иначе: у bound-функции вообще нет `prototype`, движок при `new` берёт прототип исходной `fn` напрямую, а `instanceof` тоже смотрит на исходную функцию. Поэтому у настоящего `new Bound()` прототип — ровно `fn.prototype`, а у нашего — промежуточный объект, унаследованный от него; для `instanceof` и методов разницы нет.', code: 'if (fn.prototype) bound.prototype = Object.create(fn.prototype);' },
    ],
    mistakes: [
      'Вернуть `fn.bind(context, ...preset)`: это ровно то, что нужно написать самому.',
      'Взять `preset` из аргументов обёртки, а не из `bind`: аргументы bind при каждом вызове должны подставляться заново.',
      'Использовать стрелку для обёртки: у стрелки нет `new.target` и `this` — она берёт их снаружи, `new` на ней падает.',
      'Склеить `[...args, ...preset]` в другом порядке: сначала аргументы `bind`, потом переданные при вызове.',
    ],
  },
  hints: [
    'Нужна функция-обёртка, которая при вызове делает `fn.apply(context, args)`.',
    'Аргументы склеивай так: `[...preset, ...args]`.',
    'Для `new`: внутри обёртки (обычной `function`) проверь `new.target` — если он есть, используй `this`, а не `context`.',
  ],
});

export const myNew = exercise({
  id: 'my-new',
  title: '🔧 Реализуй new',
  level: 'S',
  starter: `
// myNew(Ctor, ...args) — как new Ctor(...args), для обычных функций-конструкторов (не class).
// Что делает new (по порядку):
//   1. создаёт пустой объект, прототип которого — Ctor.prototype;
//   2. вызывает Ctor с this = этот объект и переданными аргументами;
//   3. если Ctor вернула объект или функцию — результатом будет именно она;
//      иначе (undefined, число, строка, null…) — созданный в шаге 1 объект.
// Ctor без свойства prototype (стрелка, метод) конструктором быть не может:
//   бросить TypeError.
function myNew(Ctor, ...args) {
  // твой код
  return null;
}
`,
  solution: `
function myNew(Ctor, ...args) {
  if (typeof Ctor !== 'function' || !Ctor.prototype) {
    throw new TypeError('not a constructor');
  }
  const obj = Object.create(Ctor.prototype);
  const result = Ctor.apply(obj, args);
  if ((typeof result === 'object' && result !== null) || typeof result === 'function') return result;
  return obj;
}
`,
  tests: `
describe('myNew', () => {
  function Point(x, y) {
    this.x = x;
    this.y = y;
  }
  it('создаёт объект с полями', () => {
    const p = myNew(Point, 1, 2);
    expect(p.x).toBe(1);
    expect(p.y).toBe(2);
  });
  it('прототип — Ctor.prototype', () => {
    Point.prototype.len = function () { return Math.hypot(this.x, this.y); };
    const p = myNew(Point, 3, 4);
    expect(Object.getPrototypeOf(p)).toBe(Point.prototype);
    expect(p instanceof Point).toBe(true);
    expect(p.len()).toBe(5);
  });
  it('каждый вызов — новый объект', () => {
    expect(myNew(Point, 1, 1)).not.toBe(myNew(Point, 1, 1));
  });
  it('конструктор получает this нового объекта', () => {
    let seen;
    function Spy() { seen = this; }
    const s = myNew(Spy);
    expect(seen).toBe(s);
  });
  it('конструктор вернул объект — он и есть результат', () => {
    const custom = { custom: true };
    function Ret() { this.a = 1; return custom; }
    expect(myNew(Ret)).toBe(custom);
  });
  it('конструктор вернул функцию — она и есть результат', () => {
    const fn = () => 1;
    function Ret() { return fn; }
    expect(myNew(Ret)).toBe(fn);
  });
  it('примитив в return игнорируется', () => {
    function Ret1() { this.a = 1; return 5; }
    function Ret2() { this.a = 1; return null; }
    function Ret3() { this.a = 1; return 'str'; }
    for (const C of [Ret1, Ret2, Ret3]) {
      const r = myNew(C);
      expect(r instanceof C).toBe(true);
      expect(r.a).toBe(1);
    }
  });
  it('не вызывает Ctor лишний раз и передаёт все аргументы', () => {
    const calls = [];
    function Rec(...a) { calls.push(a); }
    myNew(Rec, 1, 'b', null);
    expect(calls).toEqual([[1, 'b', null]]);
  });
  it('стрелка и метод — не конструкторы', () => {
    expect(() => myNew(() => {})).toThrow(TypeError);
    expect(() => myNew({ m() {} }.m)).toThrow(TypeError);
  });
  it('не функция — TypeError, даже если у объекта есть prototype', () => {
    expect(() => myNew({ prototype: {}, apply() { return {}; } })).toThrow(TypeError);
  });
  it('не функция — TypeError', () => {
    expect(() => myNew({})).toThrow(TypeError);
    expect(() => myNew(undefined)).toThrow(TypeError);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает new на самом деле', text: '`new F(a)` — не магия, а четыре действия: создать объект, связать его с `F.prototype`, вызвать `F` с этим объектом в роли `this`, вернуть объект. Правило «`new` сильнее всех» как раз в том, что `this` назначает не вызов через точку и не `bind`, а сам `new`.' },
      { title: 'Проверка', text: 'Конструктором может быть не всякая функция: у стрелок и методов-сокращений нет внутреннего метода `[[Construct]]` (так в спецификации называется умение функции работать с `new`) и нет свойства `prototype`. Это дешёвая проверка: `!Ctor.prototype`.', code: "if (typeof Ctor !== 'function' || !Ctor.prototype) {\n  throw new TypeError('not a constructor');\n}" },
      { title: 'Объект с нужным прототипом', text: '`Object.create(proto)` создаёт пустой объект, у которого `Object.getPrototypeOf(obj) === proto`. Благодаря этому `obj instanceof Ctor` и методы из `Ctor.prototype` работают (подробнее — урок 04).', code: 'const obj = Object.create(Ctor.prototype);' },
      { title: 'Вызов и правило return', text: 'Вызови `Ctor` с `this = obj`. Если конструктор явно вернул **объект или функцию**, результат `new` — именно они; примитивы (`5`, `null`, `\'str\'`) игнорируются. Это единственный случай, когда `new` может вернуть не «свой» объект.', code: "const result = Ctor.apply(obj, args);\nif ((typeof result === 'object' && result !== null) || typeof result === 'function') return result;\nreturn obj;" },
    ],
    mistakes: [
      'Проверить `typeof result === \'object\'` без `result !== null`: `typeof null` — `\'object\'`, и `return null` из конструктора вернёт `null`.',
      'Забыть про функцию как результат: конструктор может вернуть и функцию, она тоже перебивает созданный объект.',
      'Создать объект через `{}`: прототип будет `Object.prototype`, и `instanceof Ctor` даст `false`.',
      'Вызвать `Ctor(...args)` без `apply`: `this` будет не `obj`.',
    ],
  },
  hints: [
    'Нужны три действия: `Object.create(Ctor.prototype)`, вызов `Ctor` с этим объектом в роли `this`, выбор результата.',
    'Результат конструктора выбирай так: если вернулся объект (не `null`) или функция — возьми его; иначе — созданный объект.',
    'Ctor без `prototype` (стрелка, метод) — сразу `throw new TypeError(...)`.',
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
  it('два секундомера считают независимо', () => {
    vi.useFakeTimers();
    const a = new Stopwatch();
    const b = new Stopwatch();
    a.start();
    vi.advanceTimersByTime(2000);
    b.start();
    vi.advanceTimersByTime(1000);
    a.stop();
    b.stop();
    expect(a.seconds).toBe(3);
    expect(b.seconds).toBe(1);
  });
  it('tick работает и когда его вызвали отдельно от объекта', () => {
    const sw = new Stopwatch();
    const { tick } = sw;
    tick();
    tick();
    expect(sw.seconds).toBe(2);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что передаётся в setInterval', text: '`this.tick` — это выражение читает свойство и отдаёт **только функцию**, без объекта `this`. `setInterval` получает голую функцию и вызывает её сам, не через точку, и сам передаёт ей `this`: в браузере — `window` (даже в строгом коде класса), в Node — объект `Timeout`. Это не твой `Stopwatch`, и `this.seconds++` молча превращает чужое `seconds` в `NaN`.' },
      { title: 'Способ 1: стрелка-обёртка', text: 'Вместо голой функции передай стрелку, которая вызывает метод через точку: `() => this.tick()`. Стрелка берёт `this` из `start`, а внутри неё `this.tick()` — вызов через точку, `this` = экземпляр.', code: 'this.timer = setInterval(() => this.tick(), 1000);' },
      { title: 'Способ 2: bind', text: '`this.tick.bind(this)` возвращает новую функцию, у которой `this` зашит. Её можно передавать куда угодно.', code: 'this.timer = setInterval(this.tick.bind(this), 1000);' },
      { title: 'Способ 3: стрелка в поле класса', text: '`tick = () => { … }` — поле класса. Оно выполняется в конструкторе, где `this` — новый экземпляр, и стрелка запоминает его навсегда. Метод тогда можно передавать откуда угодно — но он создаётся заново в каждом экземпляре, а не лежит в прототипе.', code: 'tick = () => {\n  this.seconds++;\n};' },
    ],
    mistakes: [
      'Заменить метод на стрелку внутри `start`, но оставить `setInterval(this.tick, …)`: проблема не в стрелке, а в том, что метод оторван от объекта.',
      '`setInterval(this.tick(), 1000)` — вызвать метод сразу и передать в таймер его результат (`undefined`).',
      'Привязать `this` в конструкторе, но потом вызывать `bind` ещё раз в каждом `start`: работает, но плодит лишние функции.',
    ],
  },
  hints: [
    '`setInterval(this.tick, 1000)` передаёт функцию **без объекта** — при вызове `this` будет не твой секундомер.',
    'Варианты: `setInterval(() => this.tick(), 1000)`, `this.tick.bind(this)` или стрелка в поле класса.',
  ],
});
