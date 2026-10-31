import { exercise, playground, predict, quiz } from '../../src/data/types';

export const typeofPredict = predict({
  id: 'typeof',
  level: 'J',
  code: `
console.log(typeof null);
console.log(typeof undefined);
console.log(typeof NaN);
console.log(typeof []);
console.log(typeof function () {});
console.log(typeof 10n);
console.log(typeof Symbol('id'));
`,
  expected: ['object', 'undefined', 'number', 'object', 'function', 'bigint', 'symbol'],
});

export const plusPredict = predict({
  id: 'coercion-plus',
  level: 'J',
  code: `
console.log(1 + '2');
console.log('3' - 1);
console.log(true + 1);
console.log([1, 2] + [3]);
console.log(null + 1);
console.log(undefined + 1);
console.log('5' * '2');
console.log(+'');
`,
  expected: ['12', '2', '2', '1,23', '1', 'NaN', '10', '0'],
});

export const equalityPredict = predict({
  id: 'equality',
  level: 'M',
  code: `
console.log(null == undefined);
console.log(null == 0);
console.log(null >= 0);
console.log(NaN === NaN);
console.log(Object.is(NaN, NaN));
console.log(0 === -0);
console.log(Object.is(0, -0));
console.log('' == 0);
`,
  expected: ['true', 'false', 'true', 'false', 'true', 'true', 'false', 'true'],
});

export const floats = quiz({
  id: 'floats',
  question: 'Почему `0.1 + 0.2 === 0.3` даёт `false`?',
  options: [
    {
      text: 'Числа хранятся в двоичном формате IEEE 754, и 0.1 в нём — бесконечная дробь, которая округляется',
      correct: true,
      explain: 'Результат — `0.30000000000000004`. Для денег храни целые копейки или используй библиотеки десятичной арифметики; для сравнения — `Math.abs(a - b) < Number.EPSILON`.',
    },
    { text: 'Это баг движка V8', explain: 'Так работает любой язык с double: Python, Java, C — везде то же самое.' },
    { text: 'Из-за приведения типов', explain: 'Оба операнда — числа, приведения нет.' },
  ],
});

export const typeOf = exercise({
  id: 'type-of',
  title: 'Точный тип значения',
  level: 'M',
  starter: `
// typeof врёт: null → 'object', [] → 'object'.
// Напиши typeOf(value), которая возвращает точный тип в нижнем регистре:
// 'null', 'undefined', 'number', 'string', 'boolean', 'bigint', 'symbol', 'function',
// 'array', 'date', 'regexp', 'map', 'set', 'promise', 'object'
function typeOf(value) {
  return typeof value;
}
`,
  solution: `
function typeOf(value) {
  // Object.prototype.toString возвращает '[object Тип]' — встроенный тег объекта
  return Object.prototype.toString.call(value).slice(8, -1).toLowerCase();
}
`,
  tests: `
describe('typeOf', () => {
  it('примитивы', () => {
    expect(typeOf(1)).toBe('number');
    expect(typeOf('a')).toBe('string');
    expect(typeOf(true)).toBe('boolean');
    expect(typeOf(1n)).toBe('bigint');
    expect(typeOf(Symbol())).toBe('symbol');
    expect(typeOf(undefined)).toBe('undefined');
  });
  it('null — не object', () => {
    expect(typeOf(null)).toBe('null');
  });
  it('встроенные объекты', () => {
    expect(typeOf([])).toBe('array');
    expect(typeOf(new Date())).toBe('date');
    expect(typeOf(/x/)).toBe('regexp');
    expect(typeOf(new Map())).toBe('map');
    expect(typeOf(new Set())).toBe('set');
    expect(typeOf(Promise.resolve())).toBe('promise');
  });
  it('функции и обычные объекты', () => {
    expect(typeOf(() => {})).toBe('function');
    expect(typeOf({})).toBe('object');
  });
});
`,
  hints: [
    'У каждого объекта есть внутренний тег, который показывает `Object.prototype.toString.call(x)`.',
    'Он возвращает строку вида `[object Array]` — вырежи середину.',
  ],
});

export const sandbox = playground({
  id: 'types-sandbox',
  title: 'Поэкспериментируй с приведением',
  code: `
console.log([] == false);   // ?
console.log([0] == false);  // ?
console.log({} + []);       // ?
console.log(0.1 + 0.2);
console.log(Number.MAX_SAFE_INTEGER + 2);
console.log(9007199254740993n + 1n);
`,
});
