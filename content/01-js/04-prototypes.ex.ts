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

export const myNew = exercise({
  id: 'my-new',
  title: 'Реализуй оператор new',
  level: 'S',
  starter: `
// myNew(Ctor, ...args) должен вести себя как new Ctor(...args):
// 1) создать объект с прототипом Ctor.prototype
// 2) вызвать Ctor с this = этот объект
// 3) если конструктор вернул объект — вернуть его, иначе — созданный объект
function myNew(Ctor, ...args) {
  // твой код
}
`,
  solution: `
function myNew(Ctor, ...args) {
  const obj = Object.create(Ctor.prototype);
  const result = Ctor.apply(obj, args);
  const isObject = (typeof result === 'object' && result !== null) || typeof result === 'function';
  return isObject ? result : obj;
}
`,
  tests: `
function Person(name) {
  this.name = name;
}
Person.prototype.greet = function () {
  return 'I am ' + this.name;
};

describe('myNew', () => {
  it('создаёт объект с полями', () => {
    expect(myNew(Person, 'Ann').name).toBe('Ann');
  });
  it('подключает прототип', () => {
    const p = myNew(Person, 'Bob');
    expect(p.greet()).toBe('I am Bob');
    expect(p instanceof Person).toBe(true);
  });
  it('уважает возвращённый объект', () => {
    function Factory() {
      this.a = 1;
      return { b: 2 };
    }
    expect(myNew(Factory)).toEqual({ b: 2 });
  });
  it('игнорирует возвращённый примитив', () => {
    function Weird() {
      this.a = 1;
      return 42;
    }
    expect(myNew(Weird)).toEqual({ a: 1 });
  });
});
`,
  hints: [
    '`Object.create(proto)` создаёт пустой объект с заданным прототипом.',
    'Вызови конструктор через `Ctor.apply(obj, args)` и посмотри, что он вернул.',
    'Возвращённое значение побеждает, только если это объект (не `null`) или функция.',
  ],
});

export const myInstanceOf = exercise({
  id: 'my-instanceof',
  title: 'Реализуй instanceof',
  level: 'M',
  starter: `
// myInstanceOf(obj, Ctor) — true, если Ctor.prototype есть в цепочке прототипов obj
function myInstanceOf(obj, Ctor) {
  // твой код
}
`,
  solution: `
function myInstanceOf(obj, Ctor) {
  if (obj === null || (typeof obj !== 'object' && typeof obj !== 'function')) return false;
  let proto = Object.getPrototypeOf(obj);
  while (proto !== null) {
    if (proto === Ctor.prototype) return true;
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
    expect(myInstanceOf(null, Object)).toBe(false);
  });
  it('объект без прототипа', () => {
    expect(myInstanceOf(Object.create(null), Object)).toBe(false);
  });
});
`,
  hints: ['Иди по цепочке через `Object.getPrototypeOf`, пока не дойдёшь до `null`.', 'Для примитивов `instanceof` всегда возвращает `false`.'],
});
