import { exercise, quiz } from '../../src/data/types';

export const parseFlight = exercise({
  id: 'rsc-parse-flight',
  title: '🔧 Свой мини-парсер Flight: строки payload → дерево',
  level: 'S',
  starter: `
// Flight payload — текст из строк вида ID:ДАННЫЕ. ID — число в шестнадцатеричной записи ('a' = 10).
// Строки могут прийти в любом порядке; корень дерева — строка 0. Пустые строки пропускай.
//
// Виды строк (по первому символу после двоеточия):
//   I[...]  — клиентский модуль: JSON [module, chunks, name] → { client: name, module, chunks }
//   E{...}  — ошибка на сервере: JSON { message }          → { error: message }
//   иначе   — JSON-модель, её нужно «оживить» (см. ниже).
//
// Оживление модели (рекурсивно):
//   ["$", type, key, props]   → элемент { type, key, props } (type и props тоже оживить)
//   прочие массивы и объекты → поэлементно
//   строки, начинающиеся с $:
//     "$$..."       → строка без первого $ ("$$9.99" → "$9.99")
//     "$undefined"  → undefined
//     "$Sимя"       → Symbol.for('имя')
//     "$Dдата"      → new Date('дата')
//     "$L<id>"      → значение строки id (ленивая ссылка); строки ещё нет → { pending: id }
//     "$@<id>"      → промис: { status: 'fulfilled', value } | { status: 'rejected', reason: message }
//                     (если строка id — ошибка) | { status: 'pending' } (если строки нет)
//     "$<id>"       → значение строки id; нет → { pending: id }
// Каждая строка оживляется один раз: две ссылки на неё дают ОДИН и тот же объект.
function parseFlight(payload) {
  const rows = new Map();
  for (const line of payload.split('\\n')) {
    if (!line.trim()) continue;
    const i = line.indexOf(':');
    rows.set(parseInt(line.slice(0, i), 16), JSON.parse(line.slice(i + 1)));
  }
  return rows.get(0);
}
`,
  solution: `
function parseFlight(payload) {
  const rows = new Map();
  for (const line of payload.split('\\n')) {
    if (!line.trim()) continue;
    const i = line.indexOf(':');
    const id = parseInt(line.slice(0, i), 16);
    const rest = line.slice(i + 1);
    if (rest[0] === 'I') {
      const [module, chunks, name] = JSON.parse(rest.slice(1));
      rows.set(id, { tag: 'I', value: { client: name, module, chunks } });
    } else if (rest[0] === 'E') {
      rows.set(id, { tag: 'E', value: { error: JSON.parse(rest.slice(1)).message } });
    } else {
      rows.set(id, { tag: '', raw: JSON.parse(rest) });
    }
  }

  const resolved = new Map();
  const row = (id) => {
    if (!rows.has(id)) return { pending: id };
    if (!resolved.has(id)) {
      const r = rows.get(id);
      resolved.set(id, r.tag ? r.value : revive(r.raw));
    }
    return resolved.get(id);
  };

  const str = (s) => {
    if (s[0] !== '$') return s;
    if (s === '$undefined') return undefined;
    const tag = s[1];
    if (tag === '$') return s.slice(1);
    if (tag === 'S') return Symbol.for(s.slice(2));
    if (tag === 'D') return new Date(s.slice(2));
    if (tag === 'L') return row(parseInt(s.slice(2), 16));
    if (tag === '@') {
      const id = parseInt(s.slice(2), 16);
      if (!rows.has(id)) return { status: 'pending' };
      if (rows.get(id).tag === 'E') return { status: 'rejected', reason: row(id).error };
      return { status: 'fulfilled', value: row(id) };
    }
    return row(parseInt(s.slice(1), 16));
  };

  const revive = (v) => {
    if (typeof v === 'string') return str(v);
    if (Array.isArray(v)) {
      if (v[0] === '$' && v.length === 4) {
        return { type: revive(v[1]), key: v[2], props: revive(v[3]) };
      }
      return v.map(revive);
    }
    if (v && typeof v === 'object') {
      const out = {};
      for (const k of Object.keys(v)) out[k] = revive(v[k]);
      return out;
    }
    return v;
  };

  return row(0);
}
`,
  tests: `
const p = (...lines) => parseFlight(lines.join('\\n'));

it('простая модель без ссылок', () => {
  expect(p('0:"Привет"')).toBe('Привет');
  expect(p('0:{"a":[1,true,null]}')).toEqual({ a: [1, true, null] });
});

it('массив ["$", type, key, props] — это элемент', () => {
  expect(p('0:["$","h1",null,{"children":"Товар"}]')).toEqual({ type: 'h1', key: null, props: { children: 'Товар' } });
});

it('вложенные элементы и ключи', () => {
  const tree = p('0:["$","ul",null,{"children":[["$","li","a",{"children":"1"}],["$","li","b",{"children":"2"}]]}]');
  expect(tree.props.children.map((li) => li.key)).toEqual(['a', 'b']);
  expect(tree.props.children[1]).toEqual({ type: 'li', key: 'b', props: { children: '2' } });
});

it('I-строка — клиентский модуль, $L1 в type ссылается на него', () => {
  const tree = p('1:I["./Counter.js",["chunk-a.js"],"Counter"]', '0:["$","$L1",null,{"initial":3}]');
  expect(tree.type).toEqual({ client: 'Counter', module: './Counter.js', chunks: ['chunk-a.js'] });
  expect(tree.props).toEqual({ initial: 3 });
});

it('порядок строк не важен', () => {
  const tree = p('0:["$","$L1",null,{}]', '1:I["./Like.js",[],"Like"]');
  expect(tree.type.client).toBe('Like');
});

it('ссылка на ещё не пришедшую строку → { pending: id }', () => {
  const tree = p('0:["$","section",null,{"children":"$L3"}]');
  expect(tree.props.children).toEqual({ pending: 3 });
  expect(p('0:"$2"')).toEqual({ pending: 2 });
});

it('ссылка $<id> и $L<id> на модельную строку', () => {
  const tree = p('2:["$","li",null,{"children":"x"}]', '0:["$2","$L2"]');
  expect(tree[0]).toEqual({ type: 'li', key: null, props: { children: 'x' } });
  expect(tree[1]).toBe(tree[0]);
});

it('id в шестнадцатеричной записи', () => {
  expect(p('a:"десять"', '0:["$La","$10"]')).toEqual(['десять', { pending: 16 }]);
});

it('экранирование и особые значения', () => {
  const v = p('0:{"price":"$$9.99","x":"$undefined","s":"$Sreact.suspense","d":"$D2024-01-02T00:00:00.000Z","plain":"a$b"}');
  expect(v.price).toBe('$9.99');
  expect('x' in v && v.x === undefined).toBe(true);
  expect(v.s).toBe(Symbol.for('react.suspense'));
  expect(v.d instanceof Date && v.d.toISOString()).toBe('2024-01-02T00:00:00.000Z');
  expect(v.plain).toBe('a$b');
});

it('Suspense: тип-символ из отдельной строки', () => {
  const tree = p('2:"$Sreact.suspense"', '0:["$","$2",null,{"fallback":"…","children":"$L3"}]');
  expect(tree.type).toBe(Symbol.for('react.suspense'));
  expect(tree.props.children).toEqual({ pending: 3 });
});

it('промисы $@: выполнен, ждёт, отклонён', () => {
  const v = p('0:["$@1","$@2","$@3"]', '1:{"rating":5}', '3:E{"message":"нет доступа"}');
  expect(v[0]).toEqual({ status: 'fulfilled', value: { rating: 5 } });
  expect(v[1]).toEqual({ status: 'pending' });
  expect(v[2]).toEqual({ status: 'rejected', reason: 'нет доступа' });
});

it('E-строка по $L — объект ошибки', () => {
  expect(p('0:"$L1"', '1:E{"message":"упал"}')).toEqual({ error: 'упал' });
});

it('одна строка — один объект, сколько бы ссылок ни было', () => {
  const v = p('0:{"a":"$L1","b":"$1","c":["$L1"]}', '1:{"user":"ann"}');
  expect(v.a).toBe(v.b);
  expect(v.c[0]).toBe(v.a);
});

it('двоеточия внутри данных и пустые строки не мешают', () => {
  expect(p('', '0:"время: 12:30"', '')).toBe('время: 12:30');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем свой формат',
        text: 'Server Component уже выполнился на сервере, клиенту нужно не HTML, а **дерево React-элементов**: чтобы встроить его в существующее дерево без потери состояния. JSON не умеет ссылки, символы, промисы и «дозагрузку частями», поэтому Flight — это JSON по строкам плюс договорённости о строках, начинающихся с `$`.',
      },
      {
        title: 'Сначала таблица строк',
        text: 'Строки приходят потоком и в любом порядке, поэтому сначала собираем `Map` по id и только потом оживляем корень. Делить строку надо по **первому** двоеточию: в данных двоеточия тоже бывают. id — шестнадцатеричный.',
        code: `const i = line.indexOf(':');
const id = parseInt(line.slice(0, i), 16);
const rest = line.slice(i + 1);
if (rest[0] === 'I') { /* клиентский модуль */ }
else if (rest[0] === 'E') { /* ошибка */ }
else rows.set(id, { tag: '', raw: JSON.parse(rest) });`,
      },
      {
        title: 'Элемент — это массив с "$"',
        text: 'Обычная строка "$" в данных была бы закодирована как `"$$"`, поэтому массив, который начинается с одиночного `"$"`, однозначно элемент: `[тип, ключ, пропсы]`. Тип тоже оживляем: это может быть ссылка на клиентский модуль или символ Suspense.',
        code: `if (v[0] === '$' && v.length === 4) {
  return { type: revive(v[1]), key: v[2], props: revive(v[3]) };
}`,
      },
      {
        title: 'Ссылки и кэш',
        text: 'Ленивая ссылка `$L3` — это «здесь будет строка 3». Если её ещё нет, возвращаем заглушку: в настоящем React это бросает промис, и ближайший `<Suspense>` показывает fallback. Кэш `resolved` гарантирует, что одна строка оживляется один раз: так Flight передаёт общий объект без дублирования.',
        code: `const row = (id) => {
  if (!rows.has(id)) return { pending: id };
  if (!resolved.has(id)) {
    const r = rows.get(id);
    resolved.set(id, r.tag ? r.value : revive(r.raw));
  }
  return resolved.get(id);
};`,
      },
      {
        title: 'Префиксы',
        text: 'Порядок проверок важен: сначала точное `$undefined`, потом второй символ. `$$` снимает экранирование, `$S` — глобальный символ (`react.suspense`, `react.fragment`), `$D` — дата, `$@` — промис, который клиент может развернуть через `use()`. Всё остальное после `$` — просто id.',
      },
    ],
    mistakes: [
      'Делить строку через `split(\':\')` — данные с двоеточием разваливаются.',
      'Оживлять строки в порядке прихода: строка 0 может ссылаться на ещё не разобранную строку 1.',
      'Без кэша две ссылки на одну строку дают два разных объекта, а при общей подструктуре работа удваивается.',
      'Считать `"$$..."` ссылкой: это экранированная обычная строка.',
    ],
  },
  hints: [
    'Сначала разбери все строки в Map, затем оживляй строку 0.',
    'Одна функция `row(id)` с кэшем и одна рекурсивная `revive(value)`; строки с $ — отдельная функция.',
    'Для `$@` проверь сам тег строки: E → rejected.',
  ],
});

export const findUnserializable = exercise({
  id: 'rsc-find-unserializable',
  title: 'Граница use client: что нельзя передать в пропсах',
  level: 'S',
  starter: `
// Server Component передаёт props в Client Component. Они уходят по сети через Flight,
// поэтому должны сериализоваться. findUnserializable(props) → массив проблем
// [{ path, reason }] в порядке обхода в глубину (порядок ключей объекта).
//
// path: корень — 'props'; ключ объекта → '.key'; индекс массива → '[i]'.
// Можно:
//   строки, числа, boolean, null, undefined, bigint;
//   глобальные символы (Symbol.for) — у них Symbol.keyFor(s) !== undefined;
//   Date, Map, Set, Promise (содержимое Map/Set не проверяй);
//   Server Action — функция с fn.$$typeof === Symbol.for('react.server.reference');
//   массивы и простые объекты (прототип Object.prototype или null) — проверить содержимое;
//   JSX-элемент: объект с $$typeof === Symbol.for('react.transitional.element').
//     Если его type — строка ('button'), проверь его props по пути path + '.props'.
//     Если type — компонент, не проверяй (его отрисуют отдельно).
// Нельзя:
//   обычная функция → reason 'function'
//   локальный символ Symbol('x') → reason 'symbol'
//   экземпляр класса (любой другой прототип: new URL(), new User()) → reason 'class',
//     внутрь не заходить.
// Уже встреченные объекты повторно не проверяй (циклы не должны вешать функцию).
function findUnserializable(props) {
  const problems = [];
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'function') problems.push({ path: 'props.' + k, reason: 'function' });
  }
  return problems;
}
`,
  solution: `
const SERVER_REF = Symbol.for('react.server.reference');
const ELEMENT = Symbol.for('react.transitional.element');

function findUnserializable(props) {
  const problems = [];
  const seen = new Set();

  const visit = (v, path) => {
    if (typeof v === 'function') {
      if (v.$$typeof !== SERVER_REF) problems.push({ path, reason: 'function' });
      return;
    }
    if (typeof v === 'symbol') {
      if (Symbol.keyFor(v) === undefined) problems.push({ path, reason: 'symbol' });
      return;
    }
    if (v === null || typeof v !== 'object') return;
    if (seen.has(v)) return;
    seen.add(v);

    if (v.$$typeof === ELEMENT) {
      if (typeof v.type === 'string') visit(v.props, path + '.props');
      return;
    }
    if (Array.isArray(v)) {
      v.forEach((item, i) => visit(item, path + '[' + i + ']'));
      return;
    }
    if (v instanceof Date || v instanceof Map || v instanceof Set || v instanceof Promise) return;
    const proto = Object.getPrototypeOf(v);
    if (proto !== Object.prototype && proto !== null) {
      problems.push({ path, reason: 'class' });
      return;
    }
    for (const k of Object.keys(v)) visit(v[k], path + '.' + k);
  };

  visit(props, 'props');
  return problems;
}
`,
  tests: `
const el = (type, props) => ({ $$typeof: Symbol.for('react.transitional.element'), type, key: null, props });
const action = Object.assign(async () => {}, { $$typeof: Symbol.for('react.server.reference') });

it('примитивы, даты, Map/Set/Promise — без проблем', () => {
  expect(findUnserializable({
    s: 'a', n: 1, b: false, nul: null, u: undefined, big: 10n,
    d: new Date(), m: new Map(), set: new Set(), pr: Promise.resolve(1), g: Symbol.for('x'),
  })).toEqual([]);
});

it('обычная функция — проблема, Server Action — нет', () => {
  expect(findUnserializable({ onClick: () => {}, save: action })).toEqual([{ path: 'props.onClick', reason: 'function' }]);
});

it('путь внутри объектов и массивов', () => {
  const props = { user: { name: 'Ann', format: (x) => x }, items: [1, { cb() {} }] };
  expect(findUnserializable(props)).toEqual([
    { path: 'props.user.format', reason: 'function' },
    { path: 'props.items[1].cb', reason: 'function' },
  ]);
});

it('экземпляры классов — проблема, внутрь не заходим', () => {
  class User { constructor() { this.fn = () => {}; } }
  expect(findUnserializable({ url: new URL('https://a.b'), u: new User() })).toEqual([
    { path: 'props.url', reason: 'class' },
    { path: 'props.u', reason: 'class' },
  ]);
});

it('объект без прототипа — простой', () => {
  const o = Object.create(null);
  o.x = 1;
  expect(findUnserializable({ o })).toEqual([]);
});

it('локальный символ — проблема', () => {
  expect(findUnserializable({ s: Symbol('id') })).toEqual([{ path: 'props.s', reason: 'symbol' }]);
});

it('JSX: обработчик на host-элементе — проблема, пропсы компонента не проверяем', () => {
  const Comp = () => null;
  const props = {
    children: [el('button', { onClick: () => {}, children: 'ok' }), el(Comp, { render: () => {} })],
  };
  expect(findUnserializable(props)).toEqual([{ path: 'props.children[0].props.onClick', reason: 'function' }]);
});

it('циклы не вешают обход', () => {
  const a = { name: 'a' };
  a.self = a;
  a.list = [a, () => {}];
  expect(findUnserializable({ a })).toEqual([{ path: 'props.a.list[1]', reason: 'function' }]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему это вообще проблема',
        text: 'Server Component выполняется на сервере, а Client Component — в браузере. Всё, что сервер передаёт в пропсах клиентскому компоненту, проходит через Flight, то есть через сеть. Замыкание (функцию) и экземпляр класса с методами по сети не передать. React бросает ошибку вида «Functions cannot be passed directly to Client Components…».',
      },
      {
        title: 'Исключение — Server Action',
        text: 'Функция с `\'use server\'` превращается в **ссылку**: по сети уходит её id, а на клиенте вызов становится POST-запросом. Её помечает `$$typeof = Symbol.for(\'react.server.reference\')` — ровно так её и распознаём.',
        code: `if (typeof v === 'function') {
  if (v.$$typeof !== SERVER_REF) problems.push({ path, reason: 'function' });
  return;
}`,
      },
      {
        title: 'Простой объект или класс',
        text: 'Отличаем по прототипу: у литерала `{}` — `Object.prototype`, у `Object.create(null)` — `null`. Всё остальное — экземпляр класса: на клиенте он превратился бы в голый объект без методов, поэтому React запрещает его. Встроенные типы, которые Flight умеет кодировать (`Date`, `Map`, `Set`, `Promise`), проверяем до этого.',
        code: `const proto = Object.getPrototypeOf(v);
if (proto !== Object.prototype && proto !== null) {
  problems.push({ path, reason: 'class' });
  return;
}`,
      },
      {
        title: 'JSX в пропсах',
        text: 'Элементы можно передавать: так работает композиция `<ClientTabs>{<ServerList />}</ClientTabs>`. Но host-элемент с `onClick`, созданный в Server Component, сериализуется вместе с пропсами, и обработчик всё равно не пройдёт. Пропсы элемента-компонента не проверяем: он отрисуется отдельно и сам решит, что передать дальше.',
      },
      {
        title: 'Циклы',
        text: 'Множество `seen` хранит уже обойдённые объекты. Это и защита от бесконечной рекурсии, и экономия: общий объект проверяется один раз (Flight его тоже передаёт один раз).',
      },
    ],
    mistakes: [
      'Проверять `typeof v === \'object\'` без отсечения `null` — падение на `Object.getPrototypeOf(null)`.',
      'Считать любую функцию ошибкой: Server Actions передавать можно, это главный способ «вызвать сервер» из клиента.',
      'Заходить внутрь экземпляра класса — получаем лишние проблемы по его полям, хотя ошибка одна: сам объект.',
      'Забыть `seen` — циклическая структура вешает обход.',
    ],
  },
  hints: [
    'Одна рекурсивная функция `visit(value, path)` и общий массив `problems`.',
    'Порядок проверок: функция → символ → не-объект → seen → элемент → массив → встроенные типы → прототип.',
    'Для символов: `Symbol.keyFor(s)` возвращает undefined у локальных.',
  ],
});

export const hooksQuiz = quiz({
  id: 'rsc-where-hooks',
  level: 'M',
  question: 'Файл без директив импортируется из Server Component (app/page.tsx). Что из этого можно написать в таком компоненте?',
  options: [
    {
      text: 'async function Page() { const data = await db.query() … }',
      correct: true,
      explain: 'Server Components могут быть асинхронными: await прямо в теле, без useEffect и API-слоя.',
    },
    {
      text: 'useState и onClick на кнопке',
      explain: 'Состояние и обработчики живут в браузере. Нужен отдельный файл с \'use client\' — «остров» интерактивности.',
    },
    {
      text: 'Чтение секрета process.env.DB_PASSWORD',
      correct: true,
      explain: 'Код Server Component не попадает в бандл, секрет остаётся на сервере. Защитить от случайного импорта в клиент помогает пакет server-only.',
    },
    {
      text: 'useEffect для подписки на window.resize',
      explain: 'На сервере нет ни эффектов, ни window. Это работа клиентского компонента.',
    },
    {
      text: 'use(promise) и useContext',
      explain: 'use(promise) в серверном компоненте не нужен — достаточно await. Контекст на сервере не работает: createContext / useContext доступны только в клиентских компонентах.',
    },
  ],
});

export const boundaryQuiz = quiz({
  id: 'rsc-client-boundary',
  level: 'S',
  question: 'Tabs.tsx начинается с \'use client\'. Какие утверждения верны?',
  code: `// app/page.tsx (Server Component)
import Tabs from './Tabs';
import Reviews from './Reviews'; // async, ходит в БД

export default function Page() {
  return <Tabs><Reviews /></Tabs>;
}

// Tabs.tsx
'use client';
import Chart from './Chart'; // файл без директив
export default function Tabs({ children }) { … }`,
  options: [
    {
      text: 'Reviews остаётся серверным компонентом: в Tabs он приходит уже готовым деревом в children',
      correct: true,
      explain: 'Page рендерит Reviews на сервере, а в Tabs уходит результат — сериализованные элементы. Это главный приём: клиентская оболочка, серверное содержимое.',
    },
    {
      text: 'Chart попадёт в клиентский бандл, хотя в нём нет \'use client\'',
      correct: true,
      explain: '\'use client\' помечает границу в графе импортов: всё, что импортирует клиентский файл, тоже становится клиентским кодом.',
    },
    {
      text: 'Если внутри Tabs написать import Reviews from \'./Reviews\', Reviews останется серверным',
      explain: 'Импорт из клиентского файла делает Reviews клиентским, и async-компонент с доступом к БД сломается. Серверное содержимое передают через пропсы (children, слоты).',
    },
    {
      text: 'Tabs выполняется только в браузере',
      explain: 'Клиентские компоненты тоже рендерятся на сервере при SSR, чтобы получить HTML. «Client» значит «есть JS на клиенте и гидрация», а не «только в браузере».',
    },
  ],
});
