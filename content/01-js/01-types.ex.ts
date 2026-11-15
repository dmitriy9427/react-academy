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

export const toPrimitivePredict = predict({
  id: 'to-primitive',
  level: 'M',
  code: `
const a = {
  valueOf() { return 42; },
  toString() { return 'str'; },
};
const b = {
  [Symbol.toPrimitive](hint) { return hint; },
};

console.log(a + 1);
console.log(\`\${a}\`);
console.log(a + '');
console.log(String(a));
console.log(\`\${b}\`);
console.log(+b);
console.log(b + '');
console.log([] + {});
console.log([1] == 1);
`,
  expected: ['43', 'str', '42', 'str', 'string', 'NaN', 'default', '[object Object]', 'true'],
});

export const nullishPredict = predict({
  id: 'nullish-predict',
  level: 'M',
  code: `
function f(x = 'по умолчанию') {
  return x;
}

console.log(f(undefined));
console.log(f(null));
console.log(null ?? 'a');
console.log(0 ?? 'a');
console.log(0 || 'a');
console.log(JSON.stringify({ a: undefined, b: null }));
console.log(typeof notDeclaredAnywhere);
console.log(null == undefined, null === undefined);
`,
  expected: ['по умолчанию', 'null', 'a', '0', 'a', '{"b":null}', 'undefined', 'true false'],
});

export const floats = quiz({
  id: 'floats',
  question: 'Почему `0.1 + 0.2 === 0.3` даёт `false`?',
  options: [
    {
      text: 'Числа хранятся в двоичном формате IEEE 754, и 0.1 в нём — бесконечная дробь, которая округляется',
      correct: true,
      explain: 'Результат — `0.30000000000000004`. Для денег храни целые копейки или используй библиотеки десятичной арифметики; для сравнения — допуск, растущий с величиной чисел: `Math.abs(a - b) <= Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b))`.',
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
  walkthrough: {
    steps: [
      {
        title: 'Что не так с typeof',
        text: '`typeof` различает только 8 ответов и путает важное: `null` и массив дают `\'object\'`. Нам нужны ещё `\'null\'`, `\'array\'`, `\'date\'` и другие.',
      },
      {
        title: 'Внутренний тег',
        text: 'У каждого встроенного объекта есть «ярлык» с названием вида. Достать его можно, вызвав **чужой** `Object.prototype.toString` на нашем значении: `call(value)` подставляет `value` вместо `this`.',
        code: `Object.prototype.toString.call([]);   // '[object Array]'
Object.prototype.toString.call(null); // '[object Null]'`,
      },
      {
        title: 'Вырезаем середину',
        text: 'Строка всегда `[object ` (8 символов), затем имя, затем `]`. `slice(8, -1)` оставляет только имя, `toLowerCase()` приводит к нужному виду.',
        code: `return Object.prototype.toString.call(value).slice(8, -1).toLowerCase();`,
      },
    ],
    mistakes: [
      'Вызвать `value.toString()` вместо `Object.prototype.toString.call(value)`: у массива, даты и функции своя версия `toString`, она вернёт не тег; а у `null` вызов упадёт с ошибкой.',
      'Проверять через `instanceof Array`: между окнами и iframe у каждого свой `Array`, и проверка соврёт. Для массива в коде бери `Array.isArray`.',
      'Забыть про `toLowerCase()`: тесты ждут `\'array\'`, а не `\'Array\'`.',
    ],
  },
  hints: [
    'У каждого объекта есть внутренний тег, который показывает `Object.prototype.toString.call(x)`.',
    'Он возвращает строку вида `[object Array]` — вырежи середину.',
  ],
});

export const looseEqual = exercise({
  id: 'loose-equal',
  title: '🔧 Мини-==: looseEqual по алгоритму спецификации',
  level: 'S',
  starter: `
// Напиши looseEqual(x, y) — то же, что x == y, но без использования == и !=.
// Алгоритм из спецификации (IsLooselyEqual) разобран в уроке по шагам.
// Разрешено: ===, typeof, Number(...), BigInt(...), Number.isInteger и т. п.
// toPrimitive дана готовой (разобрана в уроке) — НЕ меняй.

function isObject(v) {
  return (typeof v === 'object' && v !== null) || typeof v === 'function';
}

function toPrimitive(obj, hint = 'default') {
  const exotic = obj[Symbol.toPrimitive];
  if (exotic !== undefined && exotic !== null) {
    const r = exotic.call(obj, hint);
    if (!isObject(r)) return r;
    throw new TypeError('Symbol.toPrimitive вернул объект');
  }
  const names = hint === 'string' ? ['toString', 'valueOf'] : ['valueOf', 'toString'];
  for (const name of names) {
    const method = obj[name];
    if (typeof method === 'function') {
      const r = method.call(obj);
      if (!isObject(r)) return r;
    }
  }
  throw new TypeError('Нельзя превратить объект в примитив');
}

function looseEqual(x, y) {
  return x === y;
}
`,
  solution: `
function isObject(v) {
  return (typeof v === 'object' && v !== null) || typeof v === 'function';
}

function toPrimitive(obj, hint = 'default') {
  const exotic = obj[Symbol.toPrimitive];
  if (exotic !== undefined && exotic !== null) {
    const r = exotic.call(obj, hint);
    if (!isObject(r)) return r;
    throw new TypeError('Symbol.toPrimitive вернул объект');
  }
  const names = hint === 'string' ? ['toString', 'valueOf'] : ['valueOf', 'toString'];
  for (const name of names) {
    const method = obj[name];
    if (typeof method === 'function') {
      const r = method.call(obj);
      if (!isObject(r)) return r;
    }
  }
  throw new TypeError('Нельзя превратить объект в примитив');
}

function stringToBigInt(s) {
  try {
    return BigInt(s);
  } catch {
    return undefined;
  }
}

function looseEqual(x, y) {
  const kind = (v) => (v === null ? 'null' : isObject(v) ? 'object' : typeof v);
  const kx = kind(x);
  const ky = kind(y);
  const primitiveForObject = (k) => k === 'string' || k === 'number' || k === 'bigint' || k === 'symbol';

  // 1. одинаковый тип — строгое сравнение
  if (kx === ky) return x === y;
  // 2. null и undefined равны друг другу
  if (kx === 'null' && ky === 'undefined') return true;
  if (kx === 'undefined' && ky === 'null') return true;
  // 3. число и строка — строку в число
  if (kx === 'number' && ky === 'string') return looseEqual(x, Number(y));
  if (kx === 'string' && ky === 'number') return looseEqual(Number(x), y);
  // 4. BigInt и строка — строку в BigInt (не получилось — false)
  if (kx === 'bigint' && ky === 'string') {
    const n = stringToBigInt(y);
    return n === undefined ? false : looseEqual(x, n);
  }
  if (kx === 'string' && ky === 'bigint') return looseEqual(y, x);
  // 5. boolean — в число
  if (kx === 'boolean') return looseEqual(Number(x), y);
  if (ky === 'boolean') return looseEqual(x, Number(y));
  // 6. объект против примитива — объект в примитив
  if (primitiveForObject(kx) && ky === 'object') return looseEqual(x, toPrimitive(y));
  if (kx === 'object' && primitiveForObject(ky)) return looseEqual(toPrimitive(x), y);
  // 7. BigInt и число — сравнение по математическому значению
  if (kx === 'bigint' && ky === 'number') return Number.isInteger(y) && BigInt(y) === x;
  if (kx === 'number' && ky === 'bigint') return Number.isInteger(x) && BigInt(x) === y;
  // 8. всё остальное
  return false;
}
`,
  tests: `
const sym = Symbol('s');
const pool = [
  undefined, null, true, false,
  0, -0, 1, 2, -1, NaN, Infinity,
  '', '0', '1', ' 1 ', '1.5', 'abc', 'true', '0x10', '16',
  0n, 1n, 16n, 2n ** 64n, 2 ** 64,
  sym,
  [], [0], [1], [[]], [1, 2],
  {},
  { valueOf() { return 1; } },
  { toString() { return '1'; } },
  { valueOf() { return {}; }, toString() { return '0'; } },
  { [Symbol.toPrimitive]: (h) => (h === 'default' ? 16 : 0) },
  { valueOf() { return null; } },
  { valueOf() { return undefined; } },
  { [Symbol.toPrimitive]: () => sym },
  new Date(0),
];
const show = (v) => {
  if (typeof v === 'bigint') return v + 'n';
  if (typeof v === 'symbol') return v.toString();
  if (Object.is(v, -0)) return '-0';
  if (typeof v === 'string') return JSON.stringify(v);
  if (v && typeof v === 'object') return Array.isArray(v) ? 'array' + JSON.stringify(v) : 'object#' + pool.indexOf(v);
  return String(v);
};

describe('looseEqual', () => {
  it('примеры из урока', () => {
    expect(looseEqual(null, undefined)).toBe(true);
    expect(looseEqual(null, 0)).toBe(false);
    expect(looseEqual('', 0)).toBe(true);
    expect(looseEqual('0', false)).toBe(true);
    expect(looseEqual('', '0')).toBe(false);
    expect(looseEqual([1], 1)).toBe(true);
    expect(looseEqual([], false)).toBe(true);
    expect(looseEqual(NaN, NaN)).toBe(false);
  });

  it('совпадает с настоящим == на всех парах из набора значений', () => {
    const bad = [];
    for (let i = 0; i < pool.length; i++) {
      for (let j = 0; j < pool.length; j++) {
        if (looseEqual(pool[i], pool[j]) !== (pool[i] == pool[j])) {
          bad.push(show(pool[i]) + ' == ' + show(pool[j]) + ' должно быть ' + (pool[i] == pool[j]));
        }
      }
    }
    expect(bad).toEqual([]);
  });

  it('BigInt и строка: BigInt(строка) может не получиться', () => {
    expect(looseEqual(0n, '')).toBe(true);
    expect(looseEqual(16n, '0x10')).toBe(true);
    expect(looseEqual(1n, '1.5')).toBe(false);
    expect(looseEqual('abc', 1n)).toBe(false);
  });

  it('объект превращается в примитив ровно один раз, а два объекта сравниваются по ссылке', () => {
    let calls = 0;
    const o = { valueOf() { calls++; return 1; } };
    expect(looseEqual(o, 1)).toBe(true);
    expect(calls).toBe(1);
    expect(looseEqual('1', o)).toBe(true);
    expect(calls).toBe(2);
    expect(looseEqual(o, o)).toBe(true);
    expect(calls).toBe(2);
    expect(looseEqual({}, {})).toBe(false);
  });

  it('символ не равен строке с таким же описанием', () => {
    expect(looseEqual(Symbol('a'), 'a')).toBe(false);
    expect(looseEqual(sym, sym)).toBe(true);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сначала определи «вид» значения',
        text: '`typeof null` — `\'object\'`, а нам нужно отличать `null` и объекты. Заведи функцию `kind(v)`: `null` → `\'null\'`, объект или функция → `\'object\'`, иначе `typeof`. Дальше работаем с парой видов `kx` и `ky`.',
        code: `const kind = (v) => (v === null ? 'null' : isObject(v) ? 'object' : typeof v);`,
      },
      {
        title: 'Идём по правилам сверху вниз',
        text: 'Порядок правил важен и совпадает с таблицей из урока: одинаковый вид → `===`; `null`/`undefined`; число и строка; BigInt и строка; boolean; объект; BigInt и число; иначе `false`. Каждое правило либо возвращает ответ, либо **вызывает `looseEqual` ещё раз** с преобразованным значением.',
      },
      {
        title: 'Каждое правило — в обе стороны',
        text: 'Спецификация пишет «x — число, y — строка» и отдельно «x — строка, y — число». Не забудь зеркальную строку для каждого правила, иначе `\'1\' == 1` заработает, а `1 == \'1\'` — нет.',
      },
      {
        title: 'BigInt и строка',
        text: '`BigInt(строка)` выбрасывает `SyntaxError`, если строка не число (`\'1.5\'`, `\'abc\'`). Спецификация в этом случае говорит «равенства нет», поэтому оберни вызов в `try/catch` и верни `false`. Пустая строка при этом превращается в `0n`.',
      },
      {
        title: 'Проверь на настоящем ==',
        text: 'Тесты прогоняют все пары из набора значений через твою функцию и через настоящий `==`. Если пара не совпала, в сообщении видно, какая именно.',
      },
    ],
    mistakes: [
      'Забыть правило «boolean → число» или поставить его после правила про объекты: тогда `[] == false` вернёт `false`, хотя по спецификации сначала `false` становится `0`, и только потом `[]` превращается в `\'\'`.',
      'Привести `null` к `0` «на всякий случай»: в алгоритме нет такого шага, поэтому `null == 0` ложно.',
      'Вызвать `toPrimitive` дважды для одного объекта: у `valueOf` могут быть побочные эффекты, тест это проверяет.',
      'Сравнивать BigInt и число через `Number(big) === num`: для больших значений это теряет точность. Нужно `BigInt(num) === big`, и только для целых чисел.',
    ],
  },
  hints: [
    'Правила в таблице урока идут по порядку — пиши `if` в том же порядке и возвращай ответ сразу.',
    'Правило «преобразовать и сравнить заново» — это вызов `looseEqual` с изменённым аргументом.',
    '`BigInt(\'1.5\')` падает с исключением; `Number.isInteger(1.5)` — `false`, а `BigInt(1.5)` тоже падает, поэтому сначала проверь `Number.isInteger`.',
  ],
});

export const moneyBug = exercise({
  id: 'money-bug',
  title: '🐞 Корзина теряет копейки',
  level: 'M',
  kind: 'bug',
  starter: `
// Корзина магазина. items — массив { price, qty }:
// price — цена в рублях с копейками (например 19.99), qty — целое количество.
// cartTotal(items) возвращает сумму в рублях ровно до копейки.
// Баг: на некоторых корзинах сумма получается вида 0.30000000000000004. Исправь.
function cartTotal(items) {
  let total = 0;
  for (const item of items) {
    total += item.price * item.qty;
  }
  return total;
}
`,
  solution: `
function cartTotal(items) {
  let cents = 0;
  for (const item of items) {
    // Math.round, а не trunc/floor: 1.15 * 100 === 114.99999999999999
    cents += Math.round(item.price * 100) * item.qty;
  }
  return cents / 100;
}
`,
  tests: `
describe('cartTotal', () => {
  it('пустая корзина', () => {
    expect(cartTotal([])).toBe(0);
  });
  it('0.1 + 0.2', () => {
    expect(cartTotal([{ price: 0.1, qty: 1 }, { price: 0.2, qty: 1 }])).toBe(0.3);
  });
  it('десять раз по 0.1', () => {
    expect(cartTotal([{ price: 0.1, qty: 10 }])).toBe(1);
  });
  it('умножение на количество', () => {
    expect(cartTotal([{ price: 19.99, qty: 3 }])).toBe(59.97);
    expect(cartTotal([{ price: 0.07, qty: 100 }])).toBe(7);
    expect(cartTotal([{ price: 1.15, qty: 3 }])).toBe(3.45);
  });
  it('цены, которые при умножении на 100 дают 114.99999999999999 и 434.99999999999994', () => {
    expect(cartTotal([{ price: 1.15, qty: 1 }])).toBe(1.15);
    expect(cartTotal([{ price: 4.35, qty: 1 }])).toBe(4.35);
    expect(cartTotal([{ price: 4.35, qty: 100 }, { price: 1.15, qty: 1 }])).toBe(436.15);
  });
  it('нулевое количество', () => {
    expect(cartTotal([{ price: 5.5, qty: 0 }, { price: 0.1, qty: 1 }])).toBe(0.1);
  });
  it('не меняет переданные данные', () => {
    const items = [{ price: 0.1, qty: 2 }];
    cartTotal(items);
    expect(items).toEqual([{ price: 0.1, qty: 2 }]);
  });
  it('случайные корзины совпадают с целочисленным подсчётом', () => {
    let seed = 12345;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 200; t++) {
      const items = [];
      let expectedCents = 0;
      const n = 1 + Math.floor(rnd() * 6);
      for (let i = 0; i < n; i++) {
        const cents = Math.floor(rnd() * 100000);
        const qty = Math.floor(rnd() * 20);
        items.push({ price: cents / 100, qty });
        expectedCents += cents * qty;
      }
      expect(cartTotal(items)).toBe(expectedCents / 100);
    }
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Найди, откуда берётся ошибка',
        text: 'Каждое `price * qty` и каждое `+=` округляют результат до ближайшего двоичного числа. Одна ошибка крошечная (~10⁻¹⁷), но они копятся: `0.1 + 0.2` уже `0.30000000000000004`.',
      },
      {
        title: 'Считай в целых копейках',
        text: 'Целые числа (до 2⁵³) хранятся точно, и сложение целых точно. Переведи цену в копейки: `price * 100`. Но и тут ловушка: `1.15 * 100` — это `114.99999999999999`.',
        code: `Math.round(item.price * 100)`,
      },
      {
        title: 'Округляй, а не отбрасывай',
        text: '`Math.trunc` и `Math.floor` дали бы `114` вместо `115`. `Math.round` убирает хвост от неточности умножения: ближайшее целое — это и есть правильные копейки.',
      },
      {
        title: 'Делим один раз в конце',
        text: 'Копейки складываем и умножаем на `qty` как целые, а делим на 100 только при возврате: деление одно, поэтому и ошибка округления одна — самая маленькая из возможных, и результат совпадает с «красивым» числом вроде `0.3`.',
        code: `return cents / 100;`,
      },
    ],
    mistakes: [
      'Округлять итог через `toFixed(2)` и возвращать строку: тесты ждут число, а `toFixed` сам ошибается на значениях вроде `1.005` (даёт `\'1.00\'`).',
      'Округлять сумму в конце (`Math.round(total * 100) / 100`) и считать, что всё починено: это скрывает мелкие ошибки, но на большой корзине накопленная ошибка может перескочить порог округления.',
      'Использовать `Math.floor` или `Math.trunc` для перевода в копейки: `1.15 * 100` меньше 115, и копейка теряется.',
    ],
  },
  hints: [
    'Проблема в накоплении ошибок при сложении дробных чисел. Что можно складывать точно?',
    'Переведи цену в целые копейки и складывай их. `1.15 * 100` — `114.99999999999999`, поэтому нужно округление, а не отбрасывание.',
    'Делить обратно на 100 надо один раз — в самом конце.',
  ],
});

export const isEqualNumbers = exercise({
  id: 'is-equal-numbers',
  title: 'Сравнение чисел с допуском',
  level: 'J',
  starter: `
// isEqualNumbers(a, b) — «равны ли числа с точностью до ошибки округления».
// Допуск: Number.EPSILON * max(1, |a|, |b|) — то есть абсолютный около нуля и
// пропорциональный величине чисел, когда они большие. Равны, если |a - b| <= допуск.
// Особые случаи: NaN не равен ничему; Infinity равен только Infinity того же знака;
// 0 и -0 равны.
function isEqualNumbers(a, b) {
  return a === b;
}
`,
  solution: `
function isEqualNumbers(a, b) {
  if (a === b) return true; // и Infinity, и 0 с -0
  if (!Number.isFinite(a) || !Number.isFinite(b)) return false; // NaN, ±Infinity
  const tolerance = Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));
  return Math.abs(a - b) <= tolerance;
}
`,
  tests: `
describe('isEqualNumbers', () => {
  it('классические «неравные» суммы равны с допуском', () => {
    expect(isEqualNumbers(0.1 + 0.2, 0.3)).toBe(true);
    expect(isEqualNumbers(0.1 * 3, 0.3)).toBe(true);
    expect(isEqualNumbers(0.7 + 0.1, 0.8)).toBe(true);
    expect(isEqualNumbers(0.57 * 100, 57)).toBe(true);
  });
  it('допуск растёт вместе с величиной чисел', () => {
    // у чисел порядка 1e10 шаг между соседними double — около 2e-6, больше EPSILON
    expect(isEqualNumbers(1e10 + 0.1 + 0.2, 1e10 + 0.3)).toBe(true);
  });
  it('разные числа остаются разными', () => {
    expect(isEqualNumbers(1, 1.0000001)).toBe(false);
    expect(isEqualNumbers(0, 1e-10)).toBe(false);
    expect(isEqualNumbers(1e10, 1e10 + 1)).toBe(false);
    expect(isEqualNumbers(5, -5)).toBe(false);
  });
  it('граница допуска: ровно EPSILON ещё равно, 2 * EPSILON уже нет', () => {
    expect(isEqualNumbers(1, 1 + Number.EPSILON)).toBe(true);
    expect(isEqualNumbers(1, 1 + 2 * Number.EPSILON)).toBe(false);
    // у нуля допуск равен EPSILON ровно: разность и допуск совпадают бит в бит
    expect(isEqualNumbers(0, Number.EPSILON)).toBe(true);
    expect(isEqualNumbers(0, 2 * Number.EPSILON)).toBe(false);
  });
  it('около нуля допуск абсолютный', () => {
    expect(isEqualNumbers(1e-20, 2e-20)).toBe(true);
    expect(isEqualNumbers(0, -0)).toBe(true);
  });
  it('NaN и бесконечности', () => {
    expect(isEqualNumbers(NaN, NaN)).toBe(false);
    expect(isEqualNumbers(NaN, 1)).toBe(false);
    expect(isEqualNumbers(Infinity, Infinity)).toBe(true);
    expect(isEqualNumbers(-Infinity, -Infinity)).toBe(true);
    expect(isEqualNumbers(Infinity, -Infinity)).toBe(false);
    expect(isEqualNumbers(Infinity, 1e308)).toBe(false);
    expect(isEqualNumbers(1, Infinity)).toBe(false);
  });
  it('симметрична', () => {
    expect(isEqualNumbers(0.3, 0.1 + 0.2)).toBe(true);
    expect(isEqualNumbers(1 + 2 * Number.EPSILON, 1)).toBe(false);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему не ===',
        text: '`0.1 + 0.2` — это `0.30000000000000004`, на один «шаг» (расстояние между соседними числами) правее `0.3`. Нужно считать числа равными, если они отличаются не больше, чем на ошибку округления.',
      },
      {
        title: 'Допуск должен зависеть от величины',
        text: '`Number.EPSILON` (≈2,2·10⁻¹⁶) — шаг между `1` и следующим числом. У чисел порядка 1000 шаг в 1000 раз больше, поэтому допуск тоже умножаем на величину: `EPSILON * max(1, |a|, |b|)`. «1» в `max` нужна, чтобы около нуля допуск не схлопывался.',
        code: `const tolerance = Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b));`,
      },
      {
        title: 'Особые значения — до вычитания',
        text: '`Infinity - Infinity` это `NaN`, а допуск от `Infinity` — `Infinity`, из-за чего «любое число равно бесконечности». Поэтому: `a === b` возвращает `true` сразу (так ловим `Infinity`, `0` и `-0`), а если число не конечное (`NaN`, `±Infinity`) — `false`.',
        code: `if (a === b) return true;
if (!Number.isFinite(a) || !Number.isFinite(b)) return false;`,
      },
    ],
    mistakes: [
      'Использовать голый `Math.abs(a - b) < Number.EPSILON`: для чисел больше ~2 он перестаёт работать (шаг между соседними числами уже больше `EPSILON`).',
      'Забыть про `Infinity`: без проверки `isFinite` получится, что `Infinity` «равна» любому числу.',
      'Писать `<` вместо `<=`: числа, отличающиеся ровно на допуск, должны считаться равными.',
    ],
  },
  hints: [
    'Сначала обработай случаи, где вычитать нельзя: `a === b`, `NaN`, бесконечности.',
    'Допуск — `Number.EPSILON * Math.max(1, Math.abs(a), Math.abs(b))`.',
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
