import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const inlineSnapshot = exercise({
  id: 'inline-snapshot-workflow',
  title: 'Inline-снапшот: записать и прочитать',
  level: 'J',
  starter: `
// buildConfig('prod') собирает конфиг приложения.
// 1. Запусти тесты: toMatchInlineSnapshot() без аргумента упадёт и покажет сериализованное значение.
// 2. Скопируй его в toMatchInlineSnapshot(\`…\`) — в настоящем Vitest это сделал бы флаг -u.
// 3. Прочитай снапшот глазами: это и есть ревью. Правильно ли, что debug выключен?
function testConfig(buildConfig) {
  expect(buildConfig('prod')).toMatchInlineSnapshot();
}
`,
  solution: `
function testConfig(buildConfig) {
  expect(buildConfig('prod')).toMatchInlineSnapshot(\`
    {
      "api": "https://api.example.com",
      "debug": false,
      "features": [
        "search",
        "chat",
      ],
      "retries": 3,
    }
  \`);
}
`,
  tests: mutationTests({
    fn: 'testConfig',
    setup: `
const config = (over = {}) => (env) => ({
  api: env === 'prod' ? 'https://api.example.com' : 'http://localhost:3000',
  retries: 3,
  features: ['search', 'chat'],
  debug: env !== 'prod',
  ...over,
});
`,
    correct: [{ name: 'эталон', impl: 'config()' }],
    mutants: [
      { name: 'включён debug', impl: 'config({ debug: true })' },
      { name: 'другое число повторов', impl: 'config({ retries: 5 })' },
      { name: 'изменён порядок фич', impl: "config({ features: ['chat', 'search'] })" },
      { name: 'api по http', impl: "config({ api: 'http://api.example.com' })" },
    ],
  }),
  hints: [
    'Нажми «Проверить» — в ошибке будет блок «Получено:». Это и есть снапшот.',
    'Вставь его между обратными кавычками: `toMatchInlineSnapshot(` + перевод строки + снапшот + перевод строки + `)`. Отступы неважны — общий отступ убирается.',
  ],
});

export const prettyFormat = exercise({
  id: 'mini-pretty-format',
  title: '🔧 Сериализатор снапшотов',
  level: 'S',
  starter: `
// serialize(value) — упрощённый pretty-format, как в снапшотах Vitest:
//   строки — в двойных кавычках (JSON.stringify), числа/boolean/null/undefined — как есть
//   массив:  [] или "[\\n  элемент,\\n  элемент,\\n]"   (каждый элемент с запятой, отступ 2 пробела на уровень)
//   объект:  {} или "{\\n  \\"ключ\\": значение,\\n}"  — ключи ПО АЛФАВИТУ
//   экземпляр класса: имя класса перед скобкой — "User {\\n  \\"name\\": \\"Ann\\",\\n}"
//   Map: "Map {\\n  \\"k\\" => 1,\\n}",  Set: "Set {\\n  1,\\n}"
//   циклическая ссылка — "[Circular]"
function serialize(value) {
  return JSON.stringify(value, null, 2);
}
`,
  solution: `
function serialize(value, indent = '', seen = new Set()) {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === null || typeof value !== 'object') return String(value);
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  const inner = indent + '  ';
  const block = (open, items, close) =>
    items.length === 0 ? open + close : open + '\\n' + items.map((item) => inner + item + ',\\n').join('') + indent + close;
  const child = (v) => serialize(v, inner, seen);

  let out;
  if (Array.isArray(value)) out = block('[', value.map(child), ']');
  else if (value instanceof Map) out = block('Map {', [...value].map(([k, v]) => child(k) + ' => ' + child(v)), '}');
  else if (value instanceof Set) out = block('Set {', [...value].map(child), '}');
  else {
    const proto = Object.getPrototypeOf(value);
    const name = proto && proto !== Object.prototype ? proto.constructor.name + ' ' : '';
    const keys = Object.keys(value).sort();
    out = block(name + '{', keys.map((k) => JSON.stringify(k) + ': ' + child(value[k])), '}');
  }
  seen.delete(value);
  return out;
}
`,
  tests: `
it('примитивы', () => {
  expect(serialize('hi')).toBe('"hi"');
  expect(serialize(42)).toBe('42');
  expect(serialize(true)).toBe('true');
  expect(serialize(null)).toBe('null');
  expect(serialize(undefined)).toBe('undefined');
});
it('пустые и плоские структуры', () => {
  expect(serialize([])).toBe('[]');
  expect(serialize({})).toBe('{}');
  expect(serialize([1, 'a'])).toBe('[\\n  1,\\n  "a",\\n]');
});
it('ключи по алфавиту, вложенные отступы', () => {
  expect(serialize({ b: 1, a: { c: [true] } })).toBe(
    ['{', '  "a": {', '    "c": [', '      true,', '    ],', '  },', '  "b": 1,', '}'].join('\\n'),
  );
});
it('класс, Map, Set', () => {
  class User {
    constructor() {
      this.name = 'Ann';
    }
  }
  expect(serialize(new User())).toBe('User {\\n  "name": "Ann",\\n}');
  expect(serialize(new Map([['k', [1]]]))).toBe('Map {\\n  "k" => [\\n    1,\\n  ],\\n}');
  expect(serialize(new Set([1]))).toBe('Set {\\n  1,\\n}');
});
it('циклы — [Circular], но повтор не-цикла печатается', () => {
  const a = { name: 'a' };
  a.self = a;
  expect(serialize(a)).toBe('{\\n  "name": "a",\\n  "self": [Circular],\\n}');
  const shared = { x: 1 };
  expect(serialize([shared, shared])).toBe('[\\n  {\\n    "x": 1,\\n  },\\n  {\\n    "x": 1,\\n  },\\n]');
});
`,
  hints: [
    'Рекурсия с параметром indent: дети печатаются с отступом indent + 2 пробела, закрывающая скобка — с indent.',
    'Общий помощник `block(open, items, close)`: пусто → open + close, иначе каждая строка — отступ + элемент + запятая.',
    'Для циклов держи Set «объектов на текущем пути»: добавляй перед обходом и удаляй после — тогда повторная (не циклическая) ссылка напечатается нормально.',
  ],
});

export const snapshotQuiz = quiz({
  id: 'snapshot-when',
  question: 'Где снапшот-тест уместен? (несколько ответов)',
  options: [
    { text: 'Небольшой inline-снапшот результата сериализатора, сообщения об ошибке или сгенерированного SQL', correct: true, explain: 'Маленький, читается в ревью прямо в коде теста, меняется осознанно.' },
    { text: 'Вывод CLI или кодогенератора, где важно каждое изменение', correct: true, explain: 'Снапшот — дешёвый способ заметить любое отличие и показать diff.' },
    { text: 'toMatchSnapshot() на весь DOM страницы в 400 строк', explain: 'Его никто не читает: любое изменение → «обновить снапшот» без ревью. Ловит только то, что что-то изменилось, но не что сломалось.' },
    { text: 'Как замена проверок поведения: «снапшот совпал — значит работает»', explain: 'Снапшот фиксирует текущее состояние, включая баги. Если записать снапшот с багом — тест будет защищать баг.' },
  ],
});
