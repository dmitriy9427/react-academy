import { exercise, predict, quiz } from '../../src/data/types';

export const refPredict = predict({
  id: 'references',
  level: 'J',
  code: `
const a = { count: 1, tags: ['x'] };
const b = a;
const c = { ...a };

b.count = 2;
c.count = 3;
c.tags.push('y');

console.log(a.count, b.count, c.count);
console.log(a.tags);
console.log(a === b, a === c, a.tags === c.tags);
`,
  expected: ['2 2 3', "[ 'x', 'y' ]", 'true false true'],
});

export const paramPredict = predict({
  id: 'params',
  level: 'M',
  code: `
function update(user, name) {
  user.name = name;
  user = { name: 'Новый объект' };
  user.name = 'не попадёт наружу';
}
const u = { name: 'Ann' };
update(u, 'Bob');
console.log(u.name);
`,
  expected: ['Bob'],
});

export const structuredQuiz = quiz({
  id: 'structured-clone',
  question: 'Что **не умеет** копировать `structuredClone`?',
  options: [
    { text: 'Функции', correct: true, explain: 'Бросит `DataCloneError`. Функции (и методы) не сериализуются.' },
    { text: 'Циклические ссылки', explain: 'Умеет — в отличие от `JSON.parse(JSON.stringify())`.' },
    { text: '`Date`, `Map`, `Set`', explain: 'Умеет и сохраняет их типы. JSON бы превратил Date в строку, а Map — в `{}`.' },
    { text: 'Прототип экземпляра класса', correct: true, explain: 'Получится обычный объект: класс и методы теряются, копируются только данные.' },
  ],
});

export const deepClone = exercise({
  id: 'deep-clone',
  title: 'Глубокое копирование',
  level: 'S',
  starter: `
// deepClone(value) — глубокая копия, без structuredClone и JSON.
// Должна поддерживать: примитивы, массивы, обычные объекты, Date, Map, Set
// и циклические ссылки (объект, ссылающийся сам на себя).
function deepClone(value) {
  // твой код
}
`,
  solution: `
function deepClone(value, seen = new Map()) {
  if (typeof value !== 'object' || value === null) return value;
  if (seen.has(value)) return seen.get(value);

  if (value instanceof Date) return new Date(value.getTime());

  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    value.forEach((v, k) => copy.set(deepClone(k, seen), deepClone(v, seen)));
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    value.forEach((v) => copy.add(deepClone(v, seen)));
    return copy;
  }

  const copy = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    copy[key] = deepClone(value[key], seen);
  }
  return copy;
}
`,
  tests: `
describe('deepClone', () => {
  it('примитивы как есть', () => {
    expect(deepClone(5)).toBe(5);
    expect(deepClone(null)).toBe(null);
  });
  it('вложенные объекты копируются, а не делятся', () => {
    const src = { a: { b: [1, { c: 2 }] } };
    const copy = deepClone(src);
    expect(copy).toEqual(src);
    expect(copy.a).not.toBe(src.a);
    expect(copy.a.b[1]).not.toBe(src.a.b[1]);
  });
  it('Date', () => {
    const d = new Date(2020, 0, 1);
    const copy = deepClone({ d });
    expect(copy.d).toBeInstanceOf(Date);
    expect(copy.d).not.toBe(d);
    expect(copy.d.getTime()).toBe(d.getTime());
  });
  it('Map и Set', () => {
    const src = { m: new Map([['k', { v: 1 }]]), s: new Set([1, 2]) };
    const copy = deepClone(src);
    expect(copy.m).toBeInstanceOf(Map);
    expect(copy.m.get('k')).toEqual({ v: 1 });
    expect(copy.m.get('k')).not.toBe(src.m.get('k'));
    expect(copy.s).toEqual(new Set([1, 2]));
  });
  it('циклические ссылки', () => {
    const node = { name: 'root' };
    node.self = node;
    const copy = deepClone(node);
    expect(copy.self).toBe(copy);
    expect(copy).not.toBe(node);
  });
});
`,
  hints: [
    'Рекурсия: примитив возвращай как есть, для объекта создай пустую копию и скопируй каждый ключ рекурсивно.',
    'Для циклов нужна `Map` «оригинал → копия». Кладите копию в неё **до** рекурсивного обхода детей.',
    'Date, Map и Set обработай отдельно, до общего случая.',
  ],
});

export const deepEqual = exercise({
  id: 'deep-equal',
  title: 'Глубокое сравнение',
  level: 'M',
  starter: `
// deepEqual(a, b) — true, если значения структурно равны.
// Примитивы сравнивай через Object.is, объекты и массивы — рекурсивно по ключам.
function deepEqual(a, b) {
  // твой код
}
`,
  solution: `
function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => Object.prototype.hasOwnProperty.call(b, key) && deepEqual(a[key], b[key]));
}
`,
  tests: `
describe('deepEqual', () => {
  it('примитивы', () => {
    expect(deepEqual(1, 1)).toBe(true);
    expect(deepEqual(NaN, NaN)).toBe(true);
    expect(deepEqual(1, '1')).toBe(false);
  });
  it('вложенные структуры', () => {
    expect(deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 3 }] })).toBe(false);
  });
  it('разное число ключей', () => {
    expect(deepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });
  it('массив не равен объекту с теми же ключами', () => {
    expect(deepEqual([1], { 0: 1 })).toBe(false);
  });
  it('ключ со значением undefined', () => {
    expect(deepEqual({ a: undefined }, { b: undefined })).toBe(false);
  });
  it('null', () => {
    expect(deepEqual(null, {})).toBe(false);
    expect(deepEqual(null, null)).toBe(true);
  });
});
`,
  hints: [
    'Начни с `Object.is(a, b)` — это закроет примитивы и одну и ту же ссылку.',
    'Сравни количество ключей, затем каждый ключ рекурсивно. Проверяй, что ключ действительно есть в `b` — `undefined` может врать.',
  ],
});
