import { exercise, predict, quiz } from '../../src/data/types';

export const protoPredict = predict({
  id: 'proto-lookup',
  level: 'M',
  code: `
const animal = { eats: true, describe() { return this.name + ' eats: ' + this.eats; } };
const rabbit = Object.create(animal);
rabbit.name = 'Rabbit';

console.log(rabbit.describe());
console.log(Object.keys(rabbit));
console.log('eats' in rabbit, rabbit.hasOwnProperty('eats'));

rabbit.eats = false;
console.log(rabbit.describe(), animal.eats);
`,
  expected: ['Rabbit eats: true', "[ 'name' ]", 'true false', 'Rabbit eats: false true'],
});

export const classPredict = predict({
  id: 'class-sugar',
  level: 'M',
  code: `
class User {
  #password = 'secret';
  static count = 0;
  constructor(name) {
    this.name = name;
    User.count++;
  }
  hello() {
    return 'Hi, ' + this.name;
  }
}
class Admin extends User {
  hello() {
    return super.hello() + ' (admin)';
  }
}
const a = new Admin('Ann');
console.log(a.hello());
console.log(typeof User);
console.log(Object.getPrototypeOf(Admin.prototype) === User.prototype);
console.log(a.hasOwnProperty('hello'), User.count);
console.log(a);
`,
  expected: ['Hi, Ann (admin)', 'function', 'true', 'false 1', "Admin { name: 'Ann' }"],
});

export const privateQuiz = quiz({
  id: 'private-fields',
  question: 'Чем `#password` отличается от `_password`?',
  options: [
    {
      text: '`#password` — настоящее приватное поле: снаружи класса к нему не обратиться вообще, это синтаксическая ошибка',
      correct: true,
      explain: 'Приватные поля не видны в `Object.keys`, их нет в прототипе, а прокси не может их перехватить. `_password` — лишь соглашение.',
    },
    { text: 'Ничем, это соглашения об именовании', explain: '`_` — соглашение, а `#` — часть языка с гарантией приватности.' },
    { text: '`#password` можно прочитать через `obj["#password"]`', explain: 'Нет: строковый ключ `"#password"` — это другое, обычное свойство.' },
  ],
});

export const ctorProtoPredict = predict({
  id: 'ctor-proto-replaced',
  level: 'M',
  code: `
function Box() {}
const before = new Box();

Box.prototype = { open() { return 'open'; } };
const after = new Box();

console.log(before instanceof Box, after instanceof Box);
console.log(before.constructor === Box, after.constructor === Box, after.constructor === Object);
console.log(typeof before.open, typeof after.open);
`,
  expected: ['false true', 'true false true', 'undefined function'],
});

export const myObjectCreate = exercise({
  id: 'my-object-create',
  title: 'Реализуй Object.create',
  level: 'J',
  starter: `
// myObjectCreate(proto) — новый пустой объект, у которого [[Prototype]] — proto.
// proto может быть объектом или null (тогда у результата вообще нет прототипа).
// Всё остальное (число, строка, undefined, функция-примитив…) — TypeError.
// Встроенный Object.create использовать нельзя.
function myObjectCreate(proto) {
  // твой код
  return {};
}
`,
  solution: `
function myObjectCreate(proto) {
  if (proto !== null && (typeof proto !== 'object' && typeof proto !== 'function')) {
    throw new TypeError('Object prototype may only be an Object or null');
  }
  return Object.setPrototypeOf({}, proto);
}
`,
  tests: `
describe('myObjectCreate', () => {
  it('прототип — переданный объект', () => {
    const base = { hi() { return 'hi'; } };
    const o = myObjectCreate(base);
    expect(Object.getPrototypeOf(o)).toBe(base);
    expect(o.hi()).toBe('hi');
  });
  it('собственных свойств нет', () => {
    const o = myObjectCreate({ a: 1 });
    expect(Object.keys(o)).toEqual([]);
    expect(Object.hasOwn(o, 'a')).toBe(false);
    expect(o.a).toBe(1);
  });
  it('запись затеняет, прототип не меняется', () => {
    const base = { n: 1 };
    const o = myObjectCreate(base);
    o.n = 2;
    expect(base.n).toBe(1);
    expect(Object.hasOwn(o, 'n')).toBe(true);
  });
  it('каждый вызов — новый объект', () => {
    const base = {};
    expect(myObjectCreate(base)).not.toBe(myObjectCreate(base));
  });
  it('null: прототипа нет, даже у toString', () => {
    const o = myObjectCreate(null);
    expect(Object.getPrototypeOf(o)).toBe(null);
    expect(o.toString).toBe(undefined);
    expect('toString' in o).toBe(false);
  });
  it('функция тоже может быть прототипом', () => {
    const fn = () => 1;
    expect(Object.getPrototypeOf(myObjectCreate(fn))).toBe(fn);
  });
  it('не объект и не null — TypeError', () => {
    for (const bad of [undefined, 1, 'str', true, Symbol('s')]) {
      expect(() => myObjectCreate(bad)).toThrow(TypeError);
    }
  });
  it('цепочка из трёх уровней', () => {
    const a = { x: 'a' };
    const b = myObjectCreate(a);
    b.y = 'b';
    const c = myObjectCreate(b);
    expect(c.x + c.y).toBe('ab');
    expect(Object.getPrototypeOf(Object.getPrototypeOf(c))).toBe(a);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно получить', text: 'Пустой объект, у которого скрытая ссылка `[[Prototype]]` указывает на `proto`. Свойства `proto` объекту не копируются: они находятся при чтении по цепочке.' },
      { title: 'Проверка аргумента', text: 'Прототипом может быть только объект (функции — это тоже объекты) или `null`. Примитив — `TypeError`. Не забудь, что `typeof null === \'object\'`, поэтому `null` проверяется отдельно.', code: "if (proto !== null && typeof proto !== 'object' && typeof proto !== 'function') {\n  throw new TypeError('Object prototype may only be an Object or null');\n}" },
      { title: 'Как выставить прототип', text: '`Object.setPrototypeOf(obj, proto)` меняет `[[Prototype]]` у уже созданного объекта. Для только что созданного пустого `{}` это безопасно (цена переключения — в разделе про производительность). Вариант без функции: литерал `{ __proto__: proto }`.', code: 'return Object.setPrototypeOf({}, proto);' },
    ],
    mistakes: [
      'Скопировать свойства: `Object.assign({}, proto)` — это копия, а не наследование; изменения `proto` потом не видны.',
      'Обойтись трюком `function F() {}; F.prototype = proto; return new F()`: для `null` прототипом станет `Object.prototype`, а не «ничего».',
      'Забыть проверку для функции: функция тоже объект, и `Object.create(fn)` разрешён, а вот строка или число — `TypeError`.',
    ],
  },
  hints: [
    '`Object.setPrototypeOf(obj, proto)` выставляет прототип существующему объекту.',
    'Проверь аргумент до создания объекта: объект, функция или `null` — иначе `throw new TypeError(...)`.',
  ],
});

export const mixinBug = exercise({
  id: 'mixin-bug',
  title: 'Две корзины делят товары',
  level: 'M',
  kind: 'bug',
  starter: `
// Методы корзины лежат в одном объекте и наследуются через прототип — это правильно (экономия памяти).
// Но у двух корзин почему-то общий список товаров. Почини createCart, не меняя способ наследования
// (прототип корзины по-прежнему должен быть объектом с методами add и clear).
const cartMethods = {
  items: [],
  total: 0,
  add(name, price) {
    this.items.push(name);
    this.total += price;
    return this;
  },
  clear() {
    this.items = [];
    this.total = 0;
    return this;
  },
};

function createCart() {
  return Object.create(cartMethods);
}
`,
  solution: `
const cartMethods = {
  add(name, price) {
    this.items.push(name);
    this.total += price;
    return this;
  },
  clear() {
    this.items = [];
    this.total = 0;
    return this;
  },
};

function createCart() {
  const cart = Object.create(cartMethods);
  cart.items = [];
  cart.total = 0;
  return cart;
}
`,
  tests: `
describe('createCart', () => {
  it('корзины независимы: товары', () => {
    const a = createCart();
    const b = createCart();
    a.add('tea', 3);
    expect(a.items).toEqual(['tea']);
    expect(b.items).toEqual([]);
  });
  it('корзины независимы: сумма', () => {
    const a = createCart();
    const b = createCart();
    a.add('tea', 3).add('cake', 5);
    b.add('milk', 2);
    expect(a.total).toBe(8);
    expect(b.total).toBe(2);
  });
  it('add возвращает ту же корзину', () => {
    const a = createCart();
    expect(a.add('x', 1)).toBe(a);
  });
  it('прототип остаётся общим: методы не копируются', () => {
    const a = createCart();
    const b = createCart();
    expect(Object.getPrototypeOf(a)).toBe(Object.getPrototypeOf(b));
    expect(a.add).toBe(b.add);
    expect(Object.hasOwn(a, 'add')).toBe(false);
  });
  it('прототип не накапливает данные', () => {
    const a = createCart();
    a.add('tea', 3);
    const proto = Object.getPrototypeOf(a);
    expect(proto.items ?? []).toEqual([]);
    expect(proto.total ?? 0).toBe(0);
  });
  it('clear очищает только свою корзину', () => {
    const a = createCart();
    const b = createCart();
    a.add('tea', 3);
    b.add('milk', 2);
    a.clear();
    expect(a.items).toEqual([]);
    expect(a.total).toBe(0);
    expect(b.items).toEqual(['milk']);
  });
  it('у новой корзины данные — собственные свойства', () => {
    const a = createCart();
    expect(Object.keys(a).sort()).toEqual(['items', 'total']);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Найди, что именно сломано', text: 'Сумма (`total`) у корзин независима, а список (`items`) общий. Почему разное поведение у «одинаковых» полей? Запись `this.total += price` — это `this.total = this.total + price`: чтение идёт по цепочке (0 из прототипа), а **запись создаёт собственное свойство** у корзины. А `this.items.push(...)` ничего не присваивает: он **читает** `items` (находит массив в прототипе) и меняет этот общий массив.' },
      { title: 'Правило', text: 'Изменяемые данные (массивы, объекты, счётчики) нельзя держать в прототипе: чтение найдёт общий экземпляр. В прототипе — только методы и неизменяемые константы. Данные каждого экземпляра создаются при его создании.' },
      { title: 'Исправление', text: 'Убери `items` и `total` из `cartMethods` и создавай их в фабрике — как собственные свойства корзины. Прототип при этом остаётся общим, методы по-прежнему не копируются.', code: 'function createCart() {\n  const cart = Object.create(cartMethods);\n  cart.items = [];\n  cart.total = 0;\n  return cart;\n}' },
    ],
    mistakes: [
      'Оставить `items: []` в прототипе и «лечить» методом `add` (`this.items = [...this.items, name]`): сработает, но в прототипе остаётся мина для любого, кто забудет так писать.',
      'Скопировать методы в каждую корзину (`{ ...cartMethods, items: [] }`): корзины независимы, но прототипа больше нет, методы дублируются, `a.add !== b.add`.',
      'Забыть `total` и оставить его в прототипе: тесты на сумму проходят случайно, потому что запись создаёт собственное свойство, но `clear()` и чтение до первого `add` ходят в общий.',
    ],
  },
  hints: [
    'Сравни `total` и `items`: у какого из них меняется общее значение, а у какого создаётся своё?',
    '`this.items.push(x)` не присваивает ничего, а меняет массив, найденный по цепочке — в прототипе.',
    'Данные экземпляра создай в `createCart` присваиванием `cart.items = []`.',
  ],
});

export const myInstanceOf = exercise({
  id: 'my-instanceof',
  title: 'Реализуй instanceof',
  level: 'M',
  starter: `
// myInstanceOf(obj, Ctor) — true, если Ctor.prototype есть в цепочке прототипов obj.
// Ctor не функция — TypeError. Примитивы и null слева — просто false.
function myInstanceOf(obj, Ctor) {
  // твой код
}
`,
  solution: `
function myInstanceOf(obj, Ctor) {
  if (typeof Ctor !== 'function') {
    throw new TypeError("Right-hand side of 'instanceof' is not callable");
  }
  if (obj === null || (typeof obj !== 'object' && typeof obj !== 'function')) return false;
  const target = Ctor.prototype;
  let proto = Object.getPrototypeOf(obj);
  while (proto !== null) {
    if (proto === target) return true;
    proto = Object.getPrototypeOf(proto);
  }
  return false;
}
`,
  tests: `
class A {}
class B extends A {}
describe('myInstanceOf', () => {
  it('прямой экземпляр', () => expect(myInstanceOf(new A(), A)).toBe(true));
  it('через наследование', () => expect(myInstanceOf(new B(), A)).toBe(true));
  it('чужой класс', () => expect(myInstanceOf(new A(), B)).toBe(false));
  it('встроенные', () => {
    expect(myInstanceOf([], Array)).toBe(true);
    expect(myInstanceOf([], Object)).toBe(true);
    expect(myInstanceOf(() => {}, Function)).toBe(true);
  });
  it('примитивы и null', () => {
    expect(myInstanceOf(1, Number)).toBe(false);
    expect(myInstanceOf('s', String)).toBe(false);
    expect(myInstanceOf(null, Object)).toBe(false);
    expect(myInstanceOf(undefined, Object)).toBe(false);
  });
  it('объект без прототипа', () => {
    expect(myInstanceOf(Object.create(null), Object)).toBe(false);
  });
  it('смотрит на текущий Ctor.prototype, а не на «кем создан»', () => {
    function F() {}
    const before = new F();
    F.prototype = {};
    const after = new F();
    expect(myInstanceOf(before, F)).toBe(false);
    expect(myInstanceOf(after, F)).toBe(true);
  });
  it('цепочка, собранная вручную', () => {
    function Base() {}
    const o = Object.create(Object.create(Base.prototype));
    expect(myInstanceOf(o, Base)).toBe(true);
  });
  it('правая часть не функция — TypeError', () => {
    expect(() => myInstanceOf({}, {})).toThrow(TypeError);
    expect(() => myInstanceOf({}, 5)).toThrow(TypeError);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что на самом деле проверяет instanceof', text: '`obj instanceof Ctor` не спрашивает, «кто создал» `obj`. Он спрашивает: есть ли объект `Ctor.prototype` где-нибудь в цепочке `[[Prototype]]` у `obj`. Поэтому `[] instanceof Object` — `true`, а после подмены `Ctor.prototype` старые экземпляры перестают быть `instanceof Ctor`.' },
      { title: 'Отсечь лишнее', text: 'Справа должна быть функция, иначе `TypeError`. Слева примитив или `null` — сразу `false` (у `1` и `null` нет цепочки, которую можно обойти).', code: "if (typeof Ctor !== 'function') throw new TypeError('…');\nif (obj === null || (typeof obj !== 'object' && typeof obj !== 'function')) return false;" },
      { title: 'Пройти по цепочке', text: 'Начни с `Object.getPrototypeOf(obj)`, сравнивай с `Ctor.prototype` и поднимайся выше, пока не дойдёшь до `null` (конец цепочки). `Ctor.prototype` прочти один раз до цикла.', code: 'let proto = Object.getPrototypeOf(obj);\nwhile (proto !== null) {\n  if (proto === target) return true;\n  proto = Object.getPrototypeOf(proto);\n}\nreturn false;' },
    ],
    mistakes: [
      'Начать сравнение с самого `obj`: `obj === Ctor.prototype` — это не «экземпляр», у экземпляра прототип выше.',
      'Забыть про `null` в цикле: `Object.getPrototypeOf(null)` бросает `TypeError`, цикл должен остановиться раньше.',
      'Сравнивать `obj.constructor === Ctor`: свойство `constructor` можно перезаписать, и оно не видит наследников.',
    ],
  },
  hints: [
    'Иди по цепочке через `Object.getPrototypeOf`, пока не дойдёшь до `null`.',
    'Для примитивов `instanceof` всегда возвращает `false`, а для не-функции справа бросает `TypeError`.',
  ],
});

export const myExtends = exercise({
  id: 'my-extends',
  title: '🔧 Наследование без class',
  level: 'S',
  starter: `
// До class (до 2015 года) наследование делали руками. Реализуй myExtends(Child, Parent) так, чтобы
// после него Child вёл себя как "class Child extends Parent":
//  1. экземпляры Child наследуют методы Parent.prototype (цепочка Child.prototype → Parent.prototype);
//  2. Child.prototype.constructor === Child, но это свойство НЕ перечисляется в for…in (как у class);
//  3. статические свойства Parent доступны на Child (цепочка Child → Parent);
//  4. Parent.prototype не меняется;
//  5. вернуть Child.
// Вызов родительского конструктора (аналог super(...)) — в самом Child: Parent.call(this, ...).
function myExtends(Child, Parent) {
  // твой код
  return Child;
}
`,
  solution: `
function myExtends(Child, Parent) {
  Child.prototype = Object.create(Parent.prototype, {
    constructor: { value: Child, writable: true, configurable: true, enumerable: false },
  });
  Object.setPrototypeOf(Child, Parent);
  return Child;
}
`,
  tests: `
function Animal(name) {
  this.name = name;
}
Animal.prototype.speak = function () {
  return this.name + ' makes a sound';
};
Animal.create = function (name) {
  return new this(name);
};

function Dog(name) {
  Animal.call(this, name);
}
myExtends(Dog, Animal);
Dog.prototype.speak = function () {
  return Animal.prototype.speak.call(this) + ': woof';
};
Dog.prototype.fetch = function () {
  return this.name + ' fetches';
};

describe('myExtends', () => {
  it('возвращает Child', () => {
    function P() {}
    function C() {}
    expect(myExtends(C, P)).toBe(C);
  });
  it('цепочка прототипов', () => {
    const d = new Dog('Rex');
    expect(Object.getPrototypeOf(d)).toBe(Dog.prototype);
    expect(Object.getPrototypeOf(Dog.prototype)).toBe(Animal.prototype);
    expect(d instanceof Dog).toBe(true);
    expect(d instanceof Animal).toBe(true);
  });
  it('поля родителя и методы обоих', () => {
    const d = new Dog('Rex');
    expect(d.name).toBe('Rex');
    expect(d.fetch()).toBe('Rex fetches');
    expect(d.speak()).toBe('Rex makes a sound: woof');
  });
  it('метод Parent.prototype не затронут переопределением', () => {
    expect(new Animal('Cat').speak()).toBe('Cat makes a sound');
    expect(Animal.prototype.fetch).toBe(undefined);
  });
  it('constructor указывает на Child', () => {
    expect(Dog.prototype.constructor).toBe(Dog);
    expect(new Dog('Rex').constructor).toBe(Dog);
    expect(Animal.prototype.constructor).toBe(Animal);
  });
  it('constructor не перечисляется (как у class)', () => {
    const keys = [];
    for (const k in new Dog('Rex')) keys.push(k);
    expect(keys).not.toContain('constructor');
    expect(Object.keys(Dog.prototype)).not.toContain('constructor');
    const desc = Object.getOwnPropertyDescriptor(Dog.prototype, 'constructor');
    expect(desc.enumerable).toBe(false);
    expect(desc.writable).toBe(true);
    expect(desc.configurable).toBe(true);
  });
  it('статические свойства наследуются', () => {
    expect(Object.getPrototypeOf(Dog)).toBe(Animal);
    const d = Dog.create('Rex');
    expect(d instanceof Dog).toBe(true);
    expect(d.name).toBe('Rex');
  });
  it('три уровня', () => {
    function Puppy(name) {
      Dog.call(this, name);
    }
    myExtends(Puppy, Dog);
    const p = new Puppy('Tim');
    expect(p instanceof Animal).toBe(true);
    expect(p.fetch()).toBe('Tim fetches');
    expect(p.speak()).toBe('Tim makes a sound: woof');
    expect(Puppy.create).toBe(Animal.create);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Чего хотим добиться', text: 'Две цепочки: у экземпляров `d → Dog.prototype → Animal.prototype → Object.prototype`, а у самих функций `Dog → Animal → Function.prototype` (так наследуются статические члены). `class Dog extends Animal` делает ровно эти две связи и ещё пару мелочей.' },
      { title: 'Цепочка экземпляров', text: 'Заменить `Dog.prototype` на новый объект, наследующий от `Animal.prototype`. Нельзя просто `Dog.prototype = Animal.prototype`: тогда оба «класса» делят один объект, и метод, добавленный в `Dog`, появится у `Animal`. Нельзя и `new Animal()`: он вызовет родительский конструктор без аргументов и положит чужие поля в прототип.', code: 'Child.prototype = Object.create(Parent.prototype);' },
      { title: 'constructor', text: 'Новый `Child.prototype` — пустой объект, и `.constructor` у него «по наследству» — `Parent`. Верни его на место, но не простым присваиванием: оно создало бы перечисляемое свойство, и `for…in` по экземпляру стал бы выдавать `constructor`. Второй аргумент `Object.create` принимает описание свойств; `enumerable: false` — значение по умолчанию.', code: 'Child.prototype = Object.create(Parent.prototype, {\n  constructor: { value: Child, writable: true, configurable: true },\n});' },
      { title: 'Статические члены', text: '`Object.setPrototypeOf(Child, Parent)` — цепочка самих функций: `Dog.create` не найдётся в `Dog`, и поиск пойдёт в `Animal`. Это единственное место, где `setPrototypeOf` на функции оправдан: делается один раз при объявлении.', code: 'Object.setPrototypeOf(Child, Parent);\nreturn Child;' },
    ],
    mistakes: [
      '`Child.prototype = Parent.prototype`: прототипы совпали, методы потомка попадают к родителю.',
      '`Child.prototype = new Parent()`: родительский конструктор вызывается при объявлении, поля становятся общими на всех потомков (тот же баг, что в `mixinBug`).',
      'Забыть вернуть `constructor`: `new Dog().constructor === Animal`, клонирование через `obj.constructor` создаёт не то.',
      'Присвоить `constructor` обычной записью: свойство перечисляемое, попадает в `for…in` и `Object.keys` прототипа.',
    ],
  },
  hints: [
    '`Object.create(Parent.prototype)` даёт пустой объект, наследующий от прототипа родителя, — его и нужно поставить в `Child.prototype`.',
    'Второй аргумент `Object.create(proto, { constructor: { value: Child, writable: true, configurable: true } })` создаёт неперечисляемое свойство.',
    'Для статических членов нужна ещё одна цепочка: `Object.setPrototypeOf(Child, Parent)`.',
  ],
});
