import { exercise, predict, quiz } from '../../src/data/types';

export const firstMove = quiz({
  id: 'poly-first-move',
  level: 'J',
  question: 'Вам дали задачу «напиши `flat`». Что делать первым?',
  options: [
    { text: 'Уточнить контракт и привести 2–3 примера входа и выхода, потом писать', correct: true, explain: 'Так вы выясняете, что делать с глубиной, пустыми местами и мутацией, пока не написали ни строки. Это то, что оценивает интервьюер.' },
    { text: 'Сразу писать самое оптимальное решение', explain: 'Оптимальное, но не то, о чём спрашивали, — потеря времени. Сначала простое и верное.' },
    { text: 'Молча думать, пока решение не сложится целиком', explain: 'Интервьюер не видит, как вы думаете, и не может направить. Рассуждайте вслух.' },
    { text: 'Вспомнить код из интернета', explain: 'Заученный код ломается на первом уточнении: «а если глубина `Infinity`?»' },
  ],
});

export const holesPredict = predict({
  id: 'poly-holes-predict',
  level: 'M',
  code: `const arr = [1, , 3];
console.log(arr.length);
console.log(arr.map((x) => x * 2));
console.log(arr.flat());
console.log(1 in arr);`,
  expected: ['3', '[ 2, <1 empty item>, 6 ]', '[ 1, 3 ]', 'false'],
});

export const flatPoly = exercise({
  id: 'poly-flat',
  title: 'flat — разворачиваем вложенные массивы',
  level: 'J',
  starter: `
// flat(arr, depth = 1) — как arr.flat(depth):
// - разворачивает вложенные массивы на depth уровней (depth может быть Infinity);
// - возвращает НОВЫЙ массив, исходный не меняет;
// - пустые места («дырки», как в [1, , 3]) пропускает.
function flat(arr, depth = 1) {
  return arr;
}
`,
  solution: `
function flat(arr, depth = 1) {
  const out = [];
  arr.forEach((item) => {
    if (Array.isArray(item) && depth > 0) {
      out.push(...flat(item, depth - 1));
    } else {
      out.push(item);
    }
  });
  return out;
}
`,
  tests: `
describe('flat', () => {
  it('по умолчанию — один уровень', () => {
    expect(flat([1, [2, [3]]])).toEqual([1, 2, [3]]);
  });
  it('глубина задаётся числом', () => {
    expect(flat([1, [2, [3, [4]]]], 2)).toEqual([1, 2, 3, [4]]);
  });
  it('глубина 0 — копия', () => {
    const src = [1, [2]];
    const out = flat(src, 0);
    expect(out).toEqual([1, [2]]);
    expect(out).not.toBe(src);
  });
  it('Infinity разворачивает всё', () => {
    expect(flat([1, [2, [3, [4, [5]]]]], Infinity)).toEqual([1, 2, 3, 4, 5]);
  });
  it('пустые места пропускаются', () => {
    // eslint-disable-next-line no-sparse-arrays
    const out = flat([1, , [2, , 3]]);
    expect(out).toEqual([1, 2, 3]);
    expect(out.length).toBe(3);
  });
  it('исходный массив не меняется', () => {
    const inner = [2];
    const src = [1, inner];
    flat(src);
    expect(src).toEqual([1, [2]]);
    expect(src[1]).toBe(inner);
  });
  it('не разворачивает не-массивы', () => {
    expect(flat([{ a: [1] }, 'ab', [null]])).toEqual([{ a: [1] }, 'ab', null]);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Контракт', text: 'Уточняем: что значит «глубина», что с пустыми местами, меняем ли исходный массив. Примеры: `flat([1, [2, [3]]])` → `[1, 2, [3]]`; с глубиной 2 → `[1, 2, 3]`.' },
      { title: 'Простой случай', text: 'Обходим элементы. Не массив — кладём в результат как есть. Это уже `flat` на глубине 0.', code: `arr.forEach((item) => out.push(item));` },
      { title: 'Рекурсия', text: 'Элемент — массив и глубина больше нуля: разворачиваем его тем же `flat`, но с глубиной на единицу меньше, и кладём результат в `out`.', code: `if (Array.isArray(item) && depth > 0) out.push(...flat(item, depth - 1));` },
      { title: 'Дырки', text: '`forEach` пропускает пустые места сам, поэтому они в результат не попадут, как и у настоящего `flat`. Цикл `for` по индексам их бы увидел как `undefined`.' },
    ],
    mistakes: [
      'Цикл `for (let i = 0; ...)` вместо `forEach`: пустые места превращаются в `undefined` в результате.',
      'Не уменьшить глубину в рекурсивном вызове: развернётся всё независимо от `depth`.',
      'Править `arr` на месте (например, `splice`): исходный массив меняется, а `flat` обязан вернуть новый.',
    ],
  },
  hints: [
    'Заведи `out = []` и пройди по `arr` методом `forEach`.',
    'Если элемент массив и `depth > 0`, вызови `flat(item, depth - 1)` и добавь элементы результата в `out`.',
    'Условие `depth > 0` работает и для `Infinity`: `Infinity - 1` остаётся `Infinity`.',
  ],
});

export const bindPoly = exercise({
  id: 'poly-bind',
  title: 'bind — привязываем this и аргументы',
  level: 'M',
  starter: `
// myBind(fn, ctx, ...preset) — как fn.bind(ctx, ...preset):
// - возвращает функцию, которая вызывает fn с this = ctx и аргументами preset + новые;
// - если вызвать результат через new, ctx игнорируется: this — новый объект,
//   и он должен быть instanceof fn (когда у fn есть prototype).
function myBind(fn, ctx, ...preset) {
  return fn;
}
`,
  solution: `
function myBind(fn, ctx, ...preset) {
  function bound(...args) {
    const self = this instanceof bound ? this : ctx;
    return fn.apply(self, [...preset, ...args]);
  }
  if (fn.prototype) {
    bound.prototype = Object.create(fn.prototype);
  }
  return bound;
}
`,
  tests: `
describe('myBind', () => {
  it('подставляет this', () => {
    function who() { return this.name; }
    expect(myBind(who, { name: 'Аня' })()).toBe('Аня');
  });
  it('this не перебить call-ом', () => {
    function who() { return this.name; }
    const b = myBind(who, { name: 'Аня' });
    expect(b.call({ name: 'Борис' })).toBe('Аня');
  });
  it('частичное применение: сначала preset, потом новые', () => {
    function join(a, b, c) { return [a, b, c].join('-'); }
    expect(myBind(join, null, 1)(2, 3)).toBe('1-2-3');
    expect(myBind(join, null, 1, 2)(3)).toBe('1-2-3');
  });
  it('возвращает результат fn', () => {
    expect(myBind((x) => x * 2, null)(21)).toBe(42);
  });
  it('с new ctx игнорируется, экземпляр — instanceof fn', () => {
    function Point(x, y) { this.x = x; this.y = y; }
    const Bound = myBind(Point, { x: 'чужой' }, 1);
    const p = new Bound(2);
    expect(p.x).toBe(1);
    expect(p.y).toBe(2);
    expect(p instanceof Point).toBe(true);
  });
  it('методы prototype доступны экземпляру', () => {
    function Box(v) { this.v = v; }
    Box.prototype.get = function () { return this.v; };
    const B = myBind(Box, null);
    expect(new B(7).get()).toBe(7);
  });
  it('работает со стрелочной функцией (у неё нет prototype)', () => {
    const f = myBind((a, b) => a + b, null, 1);
    expect(f(2)).toBe(3);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое bound', text: 'Нужна новая функция, которая при вызове вызывает `fn` с зафиксированным `this`. Фиксируем `ctx` и `preset` в замыкании ([01/02](/learn/01-js/02-closures)).' },
      { title: 'Вызов через apply', text: '`fn.apply(ctx, [...preset, ...args])` — правило явной привязки из [01/03](/learn/01-js/03-this). Сначала preset, потом аргументы вызова.', code: `return fn.apply(ctx, [...preset, ...args]);` },
      { title: 'new', text: 'При `new bound()` внутри `bound` значение `this` — свежий объект, чья цепочка прототипов ведёт к `bound.prototype`. Проверка `this instanceof bound` отличает такой вызов от обычного.', code: `const self = this instanceof bound ? this : ctx;` },
      { title: 'Прототип', text: 'Чтобы экземпляр был `instanceof fn` и видел методы `fn.prototype`, делаем `bound.prototype` наследником `fn.prototype`. У стрелок `prototype` нет — проверяем.', code: `if (fn.prototype) bound.prototype = Object.create(fn.prototype);` },
    ],
    mistakes: [
      'Вернуть из `myBind` стрелочную функцию: у стрелки нет своего `this` и она не умеет `new`, поэтому ни `instanceof bound`, ни конструктор не заработают.',
      'Забыть preset-аргументы или поставить их после новых: `bind(f, null, 1)(2)` должен вызвать `f(1, 2)`.',
      'Не обработать `new`: `ctx` затрёт `this` конструктора, поля попадут не в тот объект.',
    ],
  },
  hints: [
    'Внутри `myBind` объяви обычную `function bound(...args)` (не стрелку: ей нужен свой `this`).',
    'Вызови `fn.apply(self, [...preset, ...args])`, где `self` — `ctx` или `this`, смотря на то, был ли `new`.',
    '`this instanceof bound` — признак вызова через `new`. Не забудь про `bound.prototype`.',
  ],
});

export const getPoly = exercise({
  id: 'poly-get',
  title: 'get — безопасное чтение по пути',
  level: 'M',
  starter: `
// get(obj, path, defaultValue) — читает вложенное значение по строке-пути.
// Путь: 'a.b[0].c' — ключи через точку и индексы в квадратных скобках.
// - если на пути встретились null или undefined — вернуть defaultValue;
// - если итоговое значение undefined — вернуть defaultValue;
// - итоговое null, 0, '' и false — возвращаются как есть (это настоящие значения).
function get(obj, path, defaultValue) {
  return undefined;
}
`,
  solution: `
function get(obj, path, defaultValue) {
  const keys = path.replace(/\\[(\\d+)\\]/g, '.$1').replace(/^\\./, '').split('.');
  let cur = obj;
  for (const key of keys) {
    if (cur == null) return defaultValue;
    cur = cur[key];
  }
  return cur === undefined ? defaultValue : cur;
}
`,
  tests: `
describe('get', () => {
  const data = { user: { name: 'Аня', tags: ['a', 'b'], cart: [{ price: 10 }], zero: 0, nothing: null, empty: '', off: false } };
  it('читает по точкам', () => {
    expect(get(data, 'user.name')).toBe('Аня');
  });
  it('читает индексы в скобках', () => {
    expect(get(data, 'user.tags[1]')).toBe('b');
    expect(get(data, 'user.cart[0].price')).toBe(10);
  });
  it('нет пути — значение по умолчанию', () => {
    expect(get(data, 'user.age', 18)).toBe(18);
    expect(get(data, 'a.b.c.d', 'нет')).toBe('нет');
    expect(get(data, 'user.tags[5].x', 'нет')).toBe('нет');
  });
  it('без значения по умолчанию — undefined', () => {
    expect(get(data, 'x.y')).toBeUndefined();
  });
  it('0, пустая строка, false и null — настоящие значения', () => {
    expect(get(data, 'user.zero', 5)).toBe(0);
    expect(get(data, 'user.empty', 'x')).toBe('');
    expect(get(data, 'user.off', true)).toBe(false);
    expect(get(data, 'user.nothing', 'x')).toBeNull();
  });
  it('null на пути не вызывает ошибку', () => {
    expect(get(data, 'user.nothing.deep', 'x')).toBe('x');
    expect(get(null, 'a', 'x')).toBe('x');
  });
  it('индекс в самом начале пути', () => {
    expect(get([{ a: 1 }], '[0].a')).toBe(1);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Разбить путь', text: 'Заменяем `[0]` на `.0` и режем по точке: `a.b[0].c` → `a.b.0.c` → `["a","b","0","c"]`. Индекс массива — тоже ключ-строка, `arr["0"]` работает как `arr[0]`. Путь, начинающийся с индекса (`[0].a`), даст лишнюю точку в начале и пустой ключ — её убираем вторым `replace`.', code: `path.replace(/\\[(\\d+)\\]/g, '.$1').replace(/^\\./, '').split('.')` },
      { title: 'Идти по ключам', text: 'Держим текущее значение `cur`. На каждом шаге: если `cur` — `null` или `undefined`, дальше идти некуда, возвращаем значение по умолчанию.', code: `if (cur == null) return defaultValue;` },
      { title: 'Конец пути', text: 'Только `undefined` заменяем на значение по умолчанию. Проверка `cur || defaultValue` ошибочна: она затёрла бы `0`, `\'\'` и `false`.', code: `return cur === undefined ? defaultValue : cur;` },
    ],
    mistakes: [
      '`cur || defaultValue` в конце вместо проверки `=== undefined`: `0`, пустая строка и `false` пропадают.',
      'Не проверять `cur == null` внутри цикла: `get({a: null}, "a.b")` бросает TypeError.',
      'Разбить путь только по точке: `tags[1]` останется ключом `"tags[1]"` и ничего не найдётся.',
    ],
  },
  hints: [
    'Сначала превращаем путь в массив ключей: `[0]` заменяем на `.0`, затем `split(\'.\')`.',
    'В цикле: если `cur == null` — вернуть `defaultValue`, иначе `cur = cur[key]`.',
    'В конце сравнивай именно с `undefined`, а не «ложностью».',
  ],
});

export const promisifyPoly = exercise({
  id: 'poly-promisify',
  title: 'promisify — из колбэка в промис',
  level: 'M',
  starter: `
// promisify(fn) — fn принимает аргументы и ПОСЛЕДНИМ колбэк (err, value) => void.
// Вернуть функцию, которая принимает те же аргументы (без колбэка) и возвращает промис:
// - колбэк вызван с err — промис отклоняется этим err;
// - иначе — промис выполняется значением value;
// - this вызова передаётся в fn.
function promisify(fn) {
  return fn;
}
`,
  solution: `
function promisify(fn) {
  return function (...args) {
    return new Promise((resolve, reject) => {
      fn.call(this, ...args, (err, value) => {
        if (err) reject(err);
        else resolve(value);
      });
    });
  };
}
`,
  tests: `
describe('promisify', () => {
  it('выполняется значением', async () => {
    const add = (a, b, cb) => setTimeout(() => cb(null, a + b), 0);
    await expect(promisify(add)(1, 2)).resolves.toBe(3);
  });
  it('отклоняется ошибкой', async () => {
    const boom = (cb) => cb(new Error('упало'));
    await expect(promisify(boom)()).rejects.toThrow('упало');
  });
  it('возвращает промис', () => {
    const f = promisify((cb) => cb(null, 1));
    expect(f()).toBeInstanceOf(Promise);
  });
  it('сохраняет this', async () => {
    const obj = {
      base: 10,
      read: promisify(function (n, cb) { cb(null, this.base + n); }),
    };
    await expect(obj.read(5)).resolves.toBe(15);
  });
  it('синхронное исключение в fn — отклонение, а не throw', async () => {
    const bad = () => { throw new Error('синхронно'); };
    const p = promisify(bad)();
    await expect(p).rejects.toThrow('синхронно');
  });
  it('каждый вызов независим', async () => {
    const echo = (v, cb) => setTimeout(() => cb(null, v), v);
    const f = promisify(echo);
    const out = await Promise.all([f(20), f(5)]);
    expect(out).toEqual([20, 5]);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно', text: 'Колбэк-стиль Node: последний аргумент `(err, value)`. Промис: `resolve(value)` или `reject(err)` — по тому, пришла ли ошибка.' },
      { title: 'Обёртка', text: 'Возвращаем обычную `function` (чтобы был свой `this`), внутри — `new Promise`.', code: `return function (...args) { return new Promise((resolve, reject) => { ... }); };` },
      { title: 'Свой колбэк', text: 'Вызываем `fn` с теми же аргументами и нашим колбэком в конце. Ошибка → `reject`, иначе `resolve`.', code: `fn.call(this, ...args, (err, value) => (err ? reject(err) : resolve(value)));` },
      { title: 'Исключения', text: 'Если `fn` бросит ошибку синхронно, `executor` промиса сам превратит её в отклонение ([01/07](/learn/01-js/07-promises)): отдельного `try/catch` не нужно.' },
    ],
    mistakes: [
      'Вызвать `fn(...args, cb)` без `call(this, ...)`: методы объектов теряют `this`.',
      'Сделать колбэк стрелкой, а возвращаемую функцию тоже стрелкой: `this` берётся снаружи, и методы ломаются.',
      'Не передать `err` в `reject` или резолвить ошибкой: `await` не бросит исключение.',
    ],
  },
  hints: [
    'Возвращай функцию, которая возвращает `new Promise((resolve, reject) => ...)`.',
    'Колбэк, который ты передаёшь в `fn`, вызывает `reject(err)` при ошибке и `resolve(value)` иначе.',
    'Не используй стрелку для внешней функции, чтобы `this` приходил от вызывающего.',
  ],
});

export const debouncePoly = exercise({
  id: 'poly-debounce',
  title: 'debounce с режимом leading',
  level: 'M',
  starter: `
// debounce(fn, wait, { leading = false }) — склеивает серию вызовов.
// Серия — вызовы, между которыми проходит меньше wait мс; пауза в wait мс её заканчивает.
// - leading: false (по умолчанию): fn вызывается ОДИН раз, через wait мс после последнего вызова серии,
//   с this и аргументами ПОСЛЕДНЕГО вызова.
// - leading: true: fn вызывается СРАЗУ на первом вызове серии, остальные вызовы серии игнорируются.
// У результата есть cancel(): забыть текущую серию (следующий вызов начнёт новую).
function debounce(fn, wait, options) {
  return fn;
}
`,
  solution: `
function debounce(fn, wait, { leading = false } = {}) {
  let timer = null;
  function debounced(...args) {
    const startOfSeries = timer === null;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      if (!leading) fn.apply(this, args);
    }, wait);
    if (leading && startOfSeries) fn.apply(this, args);
  }
  debounced.cancel = () => {
    clearTimeout(timer);
    timer = null;
  };
  return debounced;
}
`,
  tests: `
describe('debounce', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('trailing: один вызов через wait после последнего', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100);
    d(1);
    vi.advanceTimersByTime(60);
    d(2);
    vi.advanceTimersByTime(60);
    expect(fn).not.toHaveBeenCalled();
    vi.advanceTimersByTime(40);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(2);
  });
  it('trailing: сохраняет this', () => {
    const obj = { v: 7, run: debounce(function () { this.got = this.v; }, 10) };
    obj.run();
    vi.advanceTimersByTime(10);
    expect(obj.got).toBe(7);
  });
  it('leading: первый вызов — сразу, остальные в серии молчат', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100, { leading: true });
    d('a');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('a');
    d('b');
    d('c');
    vi.advanceTimersByTime(100);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('leading: каждый вызов продлевает серию', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100, { leading: true });
    d();
    vi.advanceTimersByTime(90);
    d();
    vi.advanceTimersByTime(90);
    d();
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('leading: после паузы начинается новая серия', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100, { leading: true });
    d();
    vi.advanceTimersByTime(100);
    d();
    expect(fn).toHaveBeenCalledTimes(2);
  });
  it('cancel отменяет отложенный вызов', () => {
    const fn = vi.fn();
    const d = debounce(fn, 50);
    d();
    d.cancel();
    vi.advanceTimersByTime(100);
    expect(fn).not.toHaveBeenCalled();
  });
  it('cancel в режиме leading начинает новую серию', () => {
    const fn = vi.fn();
    const d = debounce(fn, 100, { leading: true });
    d();
    d.cancel();
    d();
    expect(fn).toHaveBeenCalledTimes(2);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние', text: 'Одна переменная `timer` в замыкании: `null` — серии нет, иначе серия идёт. Этого хватает для обоих режимов.' },
      { title: 'Каждый вызов', text: 'Сбрасываем старый таймер и ставим новый на `wait`. Именно так серия «продлевается» ([01/06](/learn/01-js/06-event-loop): `setTimeout` — макрозадача, колбэк выполнится не раньше срока).', code: `clearTimeout(timer);\ntimer = setTimeout(() => { timer = null; ... }, wait);` },
      { title: 'Trailing', text: 'Когда таймер сработал, серия закончилась: вызываем `fn.apply(this, args)` с запомненными аргументами последнего вызова.' },
      { title: 'Leading', text: 'Первый вызов серии узнаём до `clearTimeout`: тогда `timer === null`. Только в этом случае вызываем `fn` сразу, а по таймеру не вызываем ничего — он лишь закрывает серию.', code: `const startOfSeries = timer === null;` },
      { title: 'cancel', text: 'Сбрасываем таймер и обнуляем `timer`, чтобы следующий вызов считался началом новой серии.' },
    ],
    mistakes: [
      'Проверять `timer === null` после `clearTimeout`/`setTimeout`: таймер уже поставлен, начало серии не распознать.',
      'Стрелка вместо `function` для `debounced`: теряется `this` вызывающего.',
      'Забыть обнулить `timer` в `cancel`: после отмены в режиме leading следующий вызов молчит.',
    ],
  },
  hints: [
    'Храни один `timer`. Начало серии — это `timer === null` на входе в функцию.',
    'Каждый вызов: `clearTimeout(timer)`, затем новый `setTimeout`, который в конце обнуляет `timer`.',
    'При `leading: true` вызывай `fn` сразу на первом вызове серии, а в колбэке таймера — не вызывай.',
  ],
});

export const throttlePoly = exercise({
  id: 'poly-throttle',
  title: 'throttle — не чаще раза в wait',
  level: 'S',
  starter: `
// throttle(fn, wait) — fn вызывается не чаще одного раза в wait мс.
// - первый вызов выполняется сразу;
// - вызовы внутри окна в wait мс ИГНОРИРУЮТСЯ (не откладываются);
// - вызов, пришедший после окна, снова выполняется сразу;
// - fn получает this и аргументы того вызова, который прошёл.
function throttle(fn, wait) {
  return fn;
}
`,
  solution: `
function throttle(fn, wait) {
  let last = -Infinity;
  return function (...args) {
    const now = Date.now();
    if (now - last >= wait) {
      last = now;
      fn.apply(this, args);
    }
  };
}
`,
  tests: `
describe('throttle', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('первый вызов — сразу, с аргументами', () => {
    const fn = vi.fn();
    throttle(fn, 100)('a', 'b');
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('a', 'b');
  });
  it('вызовы внутри окна игнорируются', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    t(1);
    vi.advanceTimersByTime(50);
    t(2);
    t(3);
    vi.advanceTimersByTime(49);
    t(4);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenLastCalledWith(1);
  });
  it('и после окна ничего не «доигрывается»', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    t(1);
    t(2);
    vi.advanceTimersByTime(500);
    expect(fn).toHaveBeenCalledTimes(1);
  });
  it('после окна следующий вызов проходит сразу', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    t(1);
    vi.advanceTimersByTime(100);
    t(2);
    expect(fn).toHaveBeenCalledTimes(2);
    expect(fn).toHaveBeenLastCalledWith(2);
  });
  it('поток вызовов раз в 10 мс при окне 100 мс — 5 вызовов за 500 мс', () => {
    const fn = vi.fn();
    const t = throttle(fn, 100);
    for (let i = 0; i < 50; i++) {
      t(i);
      vi.advanceTimersByTime(10);
    }
    expect(fn).toHaveBeenCalledTimes(5);
  });
  it('сохраняет this', () => {
    const obj = { v: 3, run: throttle(function () { this.got = this.v; }, 10) };
    obj.run();
    expect(obj.got).toBe(3);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Контракт', text: 'Уточняем: что делать с вызовами внутри окна — выбросить или отложить? Здесь выбрасываем. Версия с отложенным последним вызовом сложнее — см. «для работы» ниже.' },
      { title: 'Время последнего вызова', text: 'В замыкании храним `last` — время, когда `fn` реально вызвали. Начальное `-Infinity` делает первый вызов всегда допустимым.', code: `let last = -Infinity;` },
      { title: 'Проверка окна', text: 'На каждом вызове берём `Date.now()`. Прошло не меньше `wait` — вызываем `fn` и запоминаем время. Иначе — ничего не делаем.', code: `if (now - last >= wait) { last = now; fn.apply(this, args); }` },
      { title: 'Числа', text: 'Окно 100, вызовы в 0, 10, …, 490 мс: проходят вызовы в 0, 100, 200, 300, 400 — ровно пять.' },
    ],
    mistakes: [
      'Обновлять `last` на каждом вызове, а не только на прошедшем: окно «ползёт» и вызовов не будет вовсе.',
      'Сравнивать `>` вместо `>=`: вызов ровно в конце окна пропадает, число вызовов в потоке падает.',
      'Стрелка вместо `function` в результате: теряется `this`.',
    ],
  },
  hints: [
    'Заведи `let last = -Infinity` и сравнивай `Date.now() - last` с `wait`.',
    '`last` обновляй только когда реально вызвал `fn`.',
    'В тестах фейковые таймеры сдвигают и `Date.now()`, так что отдельных таймеров ставить не нужно.',
  ],
});

export const bindNewQuiz = quiz({
  id: 'poly-bind-new',
  level: 'M',
  question: 'Что выведет код?',
  code: `function Point(x) { this.x = x; }
const Bound = Point.bind({ x: 'чужой' }, 1);
const p = new Bound();
console.log(p.x, p instanceof Point);`,
  options: [
    { text: '`1 true`', correct: true, explain: 'С `new` привязанный `this` игнорируется: создаётся новый объект, а `1` приходит из частично применённого аргумента.' },
    { text: '`чужой true`', explain: '`bind` фиксирует `this` только для обычного вызова. Через `new` его побеждает правило конструктора.' },
    { text: '`1 false`', explain: 'Экземпляр, созданный через bound-функцию, считается экземпляром оригинального конструктора.' },
    { text: '`undefined true`', explain: 'Аргумент `1` из `bind` подставляется и при `new`.' },
  ],
});
