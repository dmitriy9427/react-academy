import { exercise, quiz } from '../../src/data/types';

export const liveBindings = quiz({
  id: 'live-bindings',
  question: 'Что выведет `main.js`?',
  code: `
// counter.js
export let count = 0;
export function increment() { count++; }

// main.js
import { count, increment } from './counter.js';
increment();
console.log(count);
`,
  options: [
    { text: '`1`', correct: true, explain: 'ESM-импорты — это живые привязки (live bindings) к переменной модуля, а не копии значений. В CommonJS `require` вернул бы копию на момент импорта — там было бы `0`.' },
    { text: '`0`', explain: 'Так было бы в CommonJS: `const { count } = require(...)` копирует значение.' },
    { text: 'Ошибка: импорт нельзя изменять', explain: 'Нельзя присвоить импорту снаружи (`count = 5` — TypeError), но модуль-владелец может менять свою переменную.' },
  ],
});

export const treeShaking = quiz({
  id: 'tree-shaking',
  question: 'Почему tree shaking работает с ESM и плохо работает с CommonJS?',
  options: [
    { text: 'Импорты ESM статические: их видно до выполнения кода, поэтому сборщик знает, что не используется', correct: true, explain: '`import`/`export` — только на верхнем уровне, имена известны на этапе разбора. `require(name)` можно вызвать где угодно и с вычисляемым именем.' },
    { text: 'CommonJS-модули больше по размеру', explain: 'Дело не в размере, а в возможности статического анализа.' },
    { text: 'Так решили авторы webpack', explain: 'Это следствие устройства языка, а не решение конкретного инструмента.' },
  ],
});

export const sideEffects = quiz({
  id: 'side-effects',
  question: 'Зачем в `package.json` библиотеки пишут `"sideEffects": false`?',
  options: [
    { text: 'Чтобы сборщик мог выкинуть целый модуль, если из него ничего не импортировано', correct: true, explain: 'Модуль может что-то делать при импорте (полифилл, регистрация, глобальные стили). Если автор гарантирует, что таких действий нет, сборщик выкидывает неиспользуемые модули целиком. CSS-файлы при этом указывают отдельно: `"sideEffects": ["*.css"]`.' },
    { text: 'Чтобы запретить мутации в коде библиотеки', explain: 'Поле ничего не запрещает, это подсказка для сборщика.' },
    { text: 'Чтобы отключить строгий режим', explain: 'Не связано.' },
  ],
});

export const dynamicImport = quiz({
  id: 'dynamic-import',
  question: 'Что делает `const { Chart } = await import("./chart.js")`?',
  options: [
    { text: 'Загружает модуль по требованию; сборщик выносит его в отдельный чанк', correct: true, explain: 'Это основа code splitting и `React.lazy`. Тяжёлая библиотека графиков не попадёт в основной бандл и загрузится, только когда понадобится.' },
    { text: 'То же, что статический import, но медленнее', explain: 'Принципиальная разница — в отложенной загрузке и отдельном чанке.' },
    { text: 'Работает только в Node.js', explain: 'Динамический импорт поддерживается всеми современными браузерами.' },
  ],
});

export const miniRequire = exercise({
  id: 'mini-require',
  title: 'Свой require (как в сборщиках)',
  level: 'S+',
  starter: `
// modules — объект { имя: (module, exports, require) => { ...код модуля... } }
// createRequire(modules) возвращает функцию require(name), которая:
// - выполняет модуль ОДИН раз и кэширует module.exports
// - поддерживает module.exports = ... и exports.x = ...
// - при циклической зависимости возвращает ещё не до конца заполненный exports
// - для неизвестного имени бросает Error('Cannot find module <name>')
function createRequire(modules) {
  return function require(name) {
    // твой код
  };
}
`,
  solution: `
function createRequire(modules) {
  const cache = {};
  return function require(name) {
    if (cache[name]) return cache[name].exports;
    const factory = modules[name];
    if (!factory) throw new Error('Cannot find module ' + name);

    const module = { exports: {} };
    cache[name] = module; // кладём в кэш ДО выполнения — так работают циклы
    factory(module, module.exports, require);
    return module.exports;
  };
}
`,
  tests: `
describe('createRequire', () => {
  it('module.exports и exports.x', () => {
    const require = createRequire({
      math: (module) => { module.exports = { sum: (a, b) => a + b }; },
      greet: (module, exports) => { exports.hi = (n) => 'hi ' + n; },
    });
    expect(require('math').sum(2, 3)).toBe(5);
    expect(require('greet').hi('Ann')).toBe('hi Ann');
  });
  it('модуль выполняется один раз', () => {
    const factory = vi.fn((module) => { module.exports = {}; });
    const require = createRequire({ a: factory });
    expect(require('a')).toBe(require('a'));
    expect(factory).toHaveBeenCalledTimes(1);
  });
  it('зависимости через require', () => {
    const require = createRequire({
      config: (m) => { m.exports = { base: 10 }; },
      app: (m, e, req) => { m.exports = req('config').base * 2; },
    });
    expect(require('app')).toBe(20);
  });
  it('циклы не зависают', () => {
    const log = [];
    const require = createRequire({
      a: (m, e, req) => { e.name = 'a'; log.push('b видит: ' + JSON.stringify(req('b'))); e.done = true; },
      b: (m, e, req) => { e.fromA = req('a').name; e.aDone = Boolean(req('a').done); },
    });
    require('a');
    expect(log).toEqual(['b видит: {"fromA":"a","aDone":false}']);
  });
  it('неизвестный модуль', () => {
    expect(() => createRequire({})('nope')).toThrow('Cannot find module nope');
  });
});
`,
  hints: [
    'Нужен кэш `имя → module`. При повторном require возвращай `cache[name].exports`.',
    'Создай `module = { exports: {} }` и вызови фабрику с `(module, module.exports, require)`.',
    'Ключ к циклам: положи module в кэш **до** вызова фабрики. Тогда второй модуль получит частично заполненный exports.',
  ],
});
