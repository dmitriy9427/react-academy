import { exercise, quiz } from '../../src/data/types';

export const nPlusOneQuiz = quiz({
  id: 'api-graphql-n-plus-one-quiz',
  level: 'M',
  question: 'Резолвер `posts` возвращает 20 постов одним SQL-запросом, а резолвер `Post.author` делает `db.users.findById(post.authorId)`. Сколько запросов к базе уйдёт на этот GraphQL-запрос без DataLoader?',
  code: `query {
  posts(limit: 20) {
    title
    author { name }
  }
}`,
  options: [
    { text: '21: один за постами и по одному за автора каждого поста', correct: true, explain: 'Это и есть проблема **N+1**: резолвер поля вызывается для каждого родителя отдельно и ничего не знает о соседях. Даже если у всех постов три разных автора, запросов будет 20.' },
    { text: '2: посты и все авторы одним запросом', explain: 'Так будет с DataLoader: он соберёт 20 вызовов `load(authorId)` в один `WHERE id IN (...)`. Сам GraphQL так не умеет.' },
    { text: '1: GraphQL объединяет запрос в один JOIN', explain: 'GraphQL — не ORM и не знает про SQL. Он только вызывает резолверы по дереву запроса.' },
    { text: 'Зависит от числа уникальных авторов', explain: 'Без кэша по ключу каждый вызов резолвера идёт в базу, даже для повторного автора. Дедупликацию добавляет DataLoader.' },
  ],
});

export const selectFields = exercise({
  id: 'api-graphql-select-fields',
  title: 'Ровно те поля, что запрошены',
  level: 'J',
  starter: `
// selectFields(data, selection) -> новый объект только с запрошенными полями
//   selection — дерево выбора, как в запросе GraphQL:
//     { name: true, posts: { title: true } }  ~  { name posts { title } }
//   - true -> скопировать значение поля как есть;
//   - объект -> рекурсивно выбрать поля вложенного значения;
//   - массив -> выбрать поля у каждого элемента;
//   - null/undefined во вложенном поле -> null;
//   - поле, которого нет в data, -> null (в GraphQL nullable-поле без значения — null).
function selectFields(data, selection) {
  return null;
}
`,
  solution: `
function selectFields(data, selection) {
  if (data == null) return null;
  if (Array.isArray(data)) return data.map((item) => selectFields(item, selection));
  const result = {};
  for (const [field, sub] of Object.entries(selection)) {
    const value = data[field];
    if (sub === true) result[field] = value === undefined ? null : value;
    else result[field] = selectFields(value, sub);
  }
  return result;
}
`,
  tests: `
const user = {
  id: 1, name: 'Аня', email: 'a@x.ru', password: 'secret',
  posts: [{ id: 10, title: 'Первый', body: '...' }, { id: 11, title: 'Второй', body: '...' }],
  manager: null,
};

it('плоские поля', () => {
  expect(selectFields(user, { name: true })).toEqual({ name: 'Аня' });
});

it('вложенный массив', () => {
  expect(selectFields(user, { name: true, posts: { title: true } }))
    .toEqual({ name: 'Аня', posts: [{ title: 'Первый' }, { title: 'Второй' }] });
});

it('null во вложенном объекте', () => {
  expect(selectFields(user, { manager: { name: true } })).toEqual({ manager: null });
});

it('отсутствующее поле — null', () => {
  expect(selectFields(user, { avatar: true })).toEqual({ avatar: null });
});

it('корень-массив и исходник не меняется', () => {
  const list = [user, { ...user, id: 2, name: 'Борис' }];
  expect(selectFields(list, { id: true })).toEqual([{ id: 1 }, { id: 2 }]);
  expect(user.password).toBe('secret');
});
`,
  walkthrough: {
    steps: [
      { title: 'Форма ответа = форма запроса', text: 'Главное обещание GraphQL: клиент перечисляет поля, и ответ повторяет эту форму — без лишних полей (overfetching) и без дозапросов (underfetching). Дерево выбора здесь — упрощённый разобранный запрос.' },
      { title: 'Рекурсия по дереву', text: 'Для каждого поля выбора: `true` — лист, копируем значение; объект — спускаемся во вложенное значение с поддеревом.', code: `if (sub === true) result[field] = value === undefined ? null : value;\nelse result[field] = selectFields(value, sub);` },
      { title: 'Списки и null', text: 'Списочное поле применяет один и тот же выбор к каждому элементу. `null` не «проваливается» дальше: у пустого менеджера нет полей.', code: `if (data == null) return null;\nif (Array.isArray(data)) return data.map((item) => selectFields(item, selection));` },
    ],
    mistakes: [
      'Копировать объект целиком и удалять лишнее: легко «протечь» полю вроде `password`.',
      'Падать на `null` во вложенном поле: GraphQL возвращает `null`, а не ошибку.',
      'Возвращать `undefined` вместо `null`: в JSON такое поле просто исчезнет.',
    ],
  },
  hints: [
    'Обойди `Object.entries(selection)`; для `true` копируй значение, для объекта вызывай функцию рекурсивно.',
    'В начале: `null`/`undefined` → `null`, массив → `map` с тем же выбором.',
  ],
});

export const execute = exercise({
  id: 'api-graphql-execute',
  title: 'Мини-исполнитель с резолверами',
  level: 'M',
  starter: `
// execute(schema, selection, context) -> Promise<data>
// schema — описание типов: { Query: { поле: { type?, resolve? } }, User: { ... }, ... }
//   resolve(parent, args, context) -> значение или Promise; без resolve — parent[поле];
//   type — имя типа для вложенного выбора (у скаляров нет).
// selection — запрос: { поле: true } для скаляров или { поле: { args?, fields } } для объектов:
//   { user: { args: { id: 1 }, fields: { name: true, posts: { fields: { title: true } } } } }
// Правила:
//   - корень — тип Query, parent корня — undefined;
//   - результат резолвера-объекта обрабатывается по его type с выбором fields;
//     массив — каждый элемент; null -> null;
//   - поля одного объекта резолвятся ПАРАЛЛЕЛЬНО (Promise.all), а не по очереди;
//   - поле, которого нет в схеме типа, -> Error('Cannot query field "x" on type "T"').
function execute(schema, selection, context) {
  return null;
}
`,
  solution: `
async function execute(schema, selection, context) {
  async function resolveObject(typeName, parent, fields) {
    const type = schema[typeName];
    const entries = await Promise.all(Object.entries(fields).map(async ([name, sub]) => {
      const def = type[name];
      if (!def) throw new Error('Cannot query field "' + name + '" on type "' + typeName + '"');
      const args = sub === true ? {} : sub.args || {};
      const value = def.resolve ? await def.resolve(parent, args, context) : parent?.[name];
      return [name, sub === true ? value ?? null : await complete(def.type, value, sub.fields)];
    }));
    return Object.fromEntries(entries);
  }

  async function complete(typeName, value, fields) {
    if (value == null) return null;
    if (Array.isArray(value)) return Promise.all(value.map((item) => complete(typeName, item, fields)));
    return resolveObject(typeName, value, fields);
  }

  return resolveObject('Query', undefined, selection);
}
`,
  tests: `
const db = {
  users: [{ id: 1, name: 'Аня' }, { id: 2, name: 'Борис' }],
  posts: [{ id: 10, title: 'A', authorId: 1 }, { id: 11, title: 'B', authorId: 1 }, { id: 12, title: 'C', authorId: 2 }],
};

const schema = {
  Query: {
    user: { type: 'User', resolve: (_, { id }, ctx) => ctx.db.users.find((u) => u.id === id) ?? null },
    posts: { type: 'Post', resolve: (_, __, ctx) => ctx.db.posts },
  },
  User: {
    id: {},
    name: {},
    posts: { type: 'Post', resolve: async (user, _, ctx) => ctx.db.posts.filter((p) => p.authorId === user.id) },
  },
  Post: {
    id: {},
    title: {},
    author: { type: 'User', resolve: (post, _, ctx) => ctx.db.users.find((u) => u.id === post.authorId) },
  },
};

it('скалярные поля корневого объекта', async () => {
  const data = await execute(schema, { user: { args: { id: 2 }, fields: { name: true } } }, { db });
  expect(data).toEqual({ user: { name: 'Борис' } });
});

it('вложенные списки и объекты', async () => {
  const data = await execute(schema, {
    user: { args: { id: 1 }, fields: { name: true, posts: { fields: { title: true, author: { fields: { name: true } } } } } },
  }, { db });
  expect(data).toEqual({
    user: { name: 'Аня', posts: [{ title: 'A', author: { name: 'Аня' } }, { title: 'B', author: { name: 'Аня' } }] },
  });
});

it('null из резолвера', async () => {
  expect(await execute(schema, { user: { args: { id: 99 }, fields: { name: true } } }, { db })).toEqual({ user: null });
});

it('неизвестное поле — ошибка', async () => {
  await expect(execute(schema, { user: { args: { id: 1 }, fields: { password: true } } }, { db }))
    .rejects.toThrow('Cannot query field "password" on type "User"');
});

it('поля резолвятся параллельно', async () => {
  const log = [];
  const slow = (name, ms) => ({ resolve: () => new Promise((r) => { log.push('start ' + name); setTimeout(() => { log.push('end ' + name); r(name); }, ms); }) });
  const s = { Query: { a: slow('a', 20), b: slow('b', 5) } };
  expect(await execute(s, { a: true, b: true }, {})).toEqual({ a: 'a', b: 'b' });
  expect(log).toEqual(['start a', 'start b', 'end b', 'end a']);
});

it('резолвер получает контекст', async () => {
  const s = { Query: { me: { resolve: (_, __, ctx) => ctx.userId } } };
  expect(await execute(s, { me: true }, { userId: 7 })).toEqual({ me: 7 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Резолвер на каждое поле', text: 'В GraphQL у **каждого** поля есть функция-резолвер `(parent, args, context)`. Сервер обходит дерево запроса и вызывает их сверху вниз: результат родителя становится `parent` для полей уровнем ниже. Резолвер по умолчанию просто читает `parent[поле]`.' },
      { title: 'Обработка объекта', text: 'Для каждого запрошенного поля находим его описание в типе, вызываем резолвер и «достраиваем» значение по вложенному выбору. Поля одного уровня независимы — запускаем их через `Promise.all`.', code: `const value = def.resolve ? await def.resolve(parent, args, context) : parent?.[name];` },
      { title: 'Достройка значения', text: '`complete` разбирает три случая: `null` остаётся `null`, список обрабатывается поэлементно, объект — рекурсивно по его типу.', code: `if (value == null) return null;\nif (Array.isArray(value)) return Promise.all(value.map((item) => complete(typeName, item, fields)));\nreturn resolveObject(typeName, value, fields);` },
      { title: 'Валидация по схеме', text: 'Поле, которого нет в типе, — ошибка запроса. Настоящий сервер проверяет это ещё до выполнения: запрос валидируется по схеме, поэтому клиенту нельзя запросить `password`, если его нет в типе.' },
    ],
    mistakes: [
      'Резолвить поля по очереди через `for … await`: независимые запросы к сервисам выстраиваются в цепочку.',
      'Читать `args` и `fields` у скалярного выбора `true` — `TypeError`.',
      'Тяжёлая работа в резолвере родителя «на всякий случай»: если поле не запрошено, его резолвер просто не вызовется — пусть работа живёт там.',
    ],
  },
  hints: [
    'Напиши две функции: `resolveObject(typeName, parent, fields)` и `complete(typeName, value, fields)`, которые вызывают друг друга.',
    'В `resolveObject` собери `Promise.all` по `Object.entries(fields)` и сделай объект через `Object.fromEntries`.',
  ],
});

export const dataLoader = exercise({
  id: 'api-graphql-dataloader',
  title: '🔧 DataLoader: батчинг и кэш',
  level: 'S',
  starter: `
// createLoader(batchFn) -> { load(key), loadMany(keys) }
//   batchFn(keys) -> Promise<массив результатов> — в ТОМ ЖЕ порядке и той же длины, что keys;
//     элемент-экземпляр Error означает ошибку только для своего ключа.
//   load(key) -> Promise<значение>:
//     - все load, вызванные синхронно в одном такте, уходят в ОДИН вызов batchFn
//       (планируй отправку через queueMicrotask);
//     - одинаковые ключи в пачке передаются один раз;
//     - результат кэшируется по ключу: повторный load того же ключа не вызывает batchFn;
//     - batchFn вернул массив другой длины -> все load пачки отклоняются с ошибкой;
//     - batchFn отклонил промис -> все load пачки отклоняются этой ошибкой.
//   loadMany(keys) -> Promise.all(keys.map(load)).
function createLoader(batchFn) {
  return {
    load(key) {
      return Promise.resolve(null);
    },
    loadMany(keys) {
      return Promise.resolve([]);
    },
  };
}
`,
  solution: `
function createLoader(batchFn) {
  const cache = new Map();
  let queue = [];

  async function dispatch() {
    const batch = queue;
    queue = [];
    const keys = batch.map((item) => item.key);
    try {
      const values = await batchFn(keys);
      if (!Array.isArray(values) || values.length !== keys.length) {
        throw new Error('batchFn must return an array of the same length as keys');
      }
      batch.forEach((item, i) => {
        if (values[i] instanceof Error) item.reject(values[i]);
        else item.resolve(values[i]);
      });
    } catch (error) {
      batch.forEach((item) => item.reject(error));
    }
  }

  function load(key) {
    if (cache.has(key)) return cache.get(key);
    const promise = new Promise((resolve, reject) => {
      if (queue.length === 0) queueMicrotask(dispatch);
      queue.push({ key, resolve, reject });
    });
    cache.set(key, promise);
    return promise;
  }

  return {
    load,
    loadMany: (keys) => Promise.all(keys.map(load)),
  };
}
`,
  tests: `
function makeUsers() {
  const calls = [];
  const users = { 1: 'Аня', 2: 'Борис', 3: 'Вера' };
  const batchFn = async (keys) => {
    calls.push([...keys]);
    return keys.map((k) => users[k] ?? new Error('not found: ' + k));
  };
  return { calls, batchFn };
}

it('загрузки одного такта — один вызов batchFn', async () => {
  const { calls, batchFn } = makeUsers();
  const loader = createLoader(batchFn);
  const result = await Promise.all([loader.load(1), loader.load(2), loader.load(3)]);
  expect(result).toEqual(['Аня', 'Борис', 'Вера']);
  expect(calls).toEqual([[1, 2, 3]]);
});

it('повторные ключи в пачке передаются один раз', async () => {
  const { calls, batchFn } = makeUsers();
  const loader = createLoader(batchFn);
  const result = await Promise.all([loader.load(1), loader.load(2), loader.load(1)]);
  expect(result).toEqual(['Аня', 'Борис', 'Аня']);
  expect(calls).toEqual([[1, 2]]);
});

it('кэш между тактами', async () => {
  const { calls, batchFn } = makeUsers();
  const loader = createLoader(batchFn);
  await loader.load(1);
  expect(await loader.load(1)).toBe('Аня');
  await loader.load(2);
  expect(calls).toEqual([[1], [2]]);
});

it('ошибка одного ключа не ломает остальные', async () => {
  const { batchFn } = makeUsers();
  const loader = createLoader(batchFn);
  const [ok, bad] = await Promise.allSettled([loader.load(1), loader.load(42)]);
  expect(ok).toEqual({ status: 'fulfilled', value: 'Аня' });
  expect(bad.status).toBe('rejected');
  expect(bad.reason.message).toBe('not found: 42');
});

it('отклонённый batchFn отклоняет всю пачку', async () => {
  const loader = createLoader(async () => { throw new Error('db down'); });
  const results = await Promise.allSettled([loader.load(1), loader.load(2)]);
  expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  expect(results[0].reason.message).toBe('db down');
});

it('массив другой длины — ошибка', async () => {
  const loader = createLoader(async () => ['только один']);
  await expect(Promise.all([loader.load(1), loader.load(2)])).rejects.toThrow();
});

it('loadMany', async () => {
  const { calls, batchFn } = makeUsers();
  const loader = createLoader(batchFn);
  expect(await loader.loadMany([3, 1])).toEqual(['Вера', 'Аня']);
  expect(calls).toEqual([[3, 1]]);
});

it('убирает N+1 в резолверах', async () => {
  const { calls, batchFn } = makeUsers();
  const loader = createLoader(batchFn);
  const posts = [{ authorId: 1 }, { authorId: 2 }, { authorId: 1 }, { authorId: 3 }];
  const authors = await Promise.all(posts.map((p) => loader.load(p.authorId)));
  expect(authors).toEqual(['Аня', 'Борис', 'Аня', 'Вера']);
  expect(calls).toHaveLength(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Резолвер `Post.author` вызывается для каждого поста отдельно, и сам по себе не может «объединиться» с соседями. DataLoader откладывает загрузку до конца текущего такта: все `load(id)`, вызванные за это время, уходят одним `batchFn([id1, id2, …])` — то есть одним `WHERE id IN (…)`.' },
      { title: 'Очередь и микрозадача', text: 'Первый `load` в такте планирует отправку через `queueMicrotask` — она выполнится после текущего синхронного кода, когда все резолверы уровня уже вызвали `load`.', code: `if (queue.length === 0) queueMicrotask(dispatch);\nqueue.push({ key, resolve, reject });` },
      { title: 'Кэш промисов', text: 'Кэшируем не значение, а **промис**: тогда повторный ключ в той же пачке получит тот же промис и не попадёт в `batchFn` второй раз, а ключ из прошлого такта вернётся без запроса.', code: `if (cache.has(key)) return cache.get(key);\n// …\ncache.set(key, promise);` },
      { title: 'Раздать результаты', text: 'Контракт `batchFn` — массив той же длины и порядка, что ключи. По индексу отдаём каждому промису его значение; `Error` в ячейке — ошибка только этого ключа.', code: `batch.forEach((item, i) => {\n  if (values[i] instanceof Error) item.reject(values[i]);\n  else item.resolve(values[i]);\n});` },
      { title: 'Время жизни', text: 'В реальном сервере DataLoader создают **на каждый запрос** (кладут в `context`): кэш на всё приложение отдавал бы устаревшие данные и смешивал права разных пользователей.' },
    ],
    mistakes: [
      'Кэшировать значения, а не промисы: два `load(1)` подряд в одном такте уйдут в пачку дважды.',
      'Отправлять пачку через `setTimeout`: лишняя задержка на каждый уровень вложенности.',
      'Вернуть из `batchFn` строки базы как есть: `WHERE id IN (…)` не гарантирует порядок и пропускает ненайденные — надо выровнять результат по ключам.',
      'Один загрузчик на весь сервер — утечка данных между пользователями и устаревший кэш.',
    ],
  },
  hints: [
    'Держи `queue` из `{ key, resolve, reject }` и `Map` ключ → промис; первый `load` в пустой очереди вызывает `queueMicrotask(dispatch)`.',
    'В `dispatch` забери очередь, вызови `batchFn(keys)`, проверь длину и раздай `values[i]` по индексу; при исключении отклони всех.',
  ],
});

export const normalize = exercise({
  id: 'api-graphql-normalize',
  title: 'Нормализованный кэш клиента',
  level: 'M',
  starter: `
// normalize(data, store) -> результат с ссылками; store пополняется сущностями.
//   Сущность — объект с __typename и id; ключ — '__typename:id' ('User:1').
//   - сущность кладётся в store[ключ] (поля СЛИВАЮТСЯ с уже лежащими там),
//     а на её месте в результате — { __ref: 'User:1' };
//   - вложенные сущности внутри сущности тоже заменяются ссылками (в store лежат ссылки);
//   - массивы обрабатываются поэлементно; объекты без __typename/id остаются вложенными (но их поля обходятся);
//   - примитивы и null — как есть.
// normalize({ user: { __typename: 'User', id: 1, name: 'Аня' } }, store)
//   -> { user: { __ref: 'User:1' } }, store['User:1'] = { __typename: 'User', id: 1, name: 'Аня' }
function normalize(data, store) {
  return null;
}
`,
  solution: `
function normalize(data, store) {
  if (data === null || typeof data !== 'object') return data;
  if (Array.isArray(data)) return data.map((item) => normalize(item, store));
  const fields = {};
  for (const [name, value] of Object.entries(data)) fields[name] = normalize(value, store);
  if (data.__typename && data.id !== undefined) {
    const key = data.__typename + ':' + data.id;
    store[key] = { ...store[key], ...fields };
    return { __ref: key };
  }
  return fields;
}
`,
  tests: `
it('сущность заменяется ссылкой', () => {
  const store = {};
  expect(normalize({ user: { __typename: 'User', id: 1, name: 'Аня' } }, store)).toEqual({ user: { __ref: 'User:1' } });
  expect(store).toEqual({ 'User:1': { __typename: 'User', id: 1, name: 'Аня' } });
});

it('вложенные сущности и массивы', () => {
  const store = {};
  const data = {
    posts: [
      { __typename: 'Post', id: 10, title: 'A', author: { __typename: 'User', id: 1, name: 'Аня' } },
      { __typename: 'Post', id: 11, title: 'B', author: { __typename: 'User', id: 1, name: 'Аня' } },
    ],
  };
  expect(normalize(data, store)).toEqual({ posts: [{ __ref: 'Post:10' }, { __ref: 'Post:11' }] });
  expect(store['Post:10']).toEqual({ __typename: 'Post', id: 10, title: 'A', author: { __ref: 'User:1' } });
  expect(Object.keys(store).sort()).toEqual(['Post:10', 'Post:11', 'User:1']);
});

it('поля сливаются: один запрос обновляет данные другого', () => {
  const store = {};
  normalize({ me: { __typename: 'User', id: 1, name: 'Аня', email: 'a@x.ru' } }, store);
  normalize({ user: { __typename: 'User', id: 1, name: 'Анна' } }, store);
  expect(store['User:1']).toEqual({ __typename: 'User', id: 1, name: 'Анна', email: 'a@x.ru' });
});

it('объекты без id остаются вложенными', () => {
  const store = {};
  const res = normalize({ stats: { views: 5, top: { __typename: 'User', id: 2, name: 'Борис' } }, total: 3, empty: null }, store);
  expect(res).toEqual({ stats: { views: 5, top: { __ref: 'User:2' } }, total: 3, empty: null });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем нормализовать', text: 'Один и тот же пользователь приходит в разных запросах: в шапке, в списке комментариев, на странице профиля. Если хранить ответы как есть, после переименования в одном месте остальные покажут старое имя. Нормализованный кэш (Apollo, urql, Relay) хранит каждую сущность **один раз** по ключу `Тип:id`, а ответы ссылаются на неё.' },
      { title: 'Сначала дети', text: 'Обходим поля рекурсивно, и только потом решаем, что делать с самим объектом. Тогда вложенные сущности уже превратились в ссылки.', code: `for (const [name, value] of Object.entries(data)) fields[name] = normalize(value, store);` },
      { title: 'Сущность → ссылка', text: 'Если у объекта есть `__typename` и `id`, сливаем его поля с тем, что уже есть в хранилище, и возвращаем ссылку. Слияние важно: другой запрос мог загрузить другие поля той же сущности.', code: `store[key] = { ...store[key], ...fields };\nreturn { __ref: key };` },
    ],
    mistakes: [
      'Перезаписывать сущность целиком: запрос с полем `name` сотрёт `email`, загруженный другим запросом.',
      'Не запрашивать `id` в GraphQL-запросе: сущность нечем идентифицировать, и кэш хранит её копией внутри ответа.',
      'Строить ключ только из `id`: у `User:1` и `Post:1` id совпадают.',
    ],
  },
  hints: [
    'Примитивы и `null` возвращай как есть, массивы — `map`, у объекта сначала нормализуй все поля.',
    'Если есть `__typename` и `id` — ключ `Тип:id`, `store[key] = { ...store[key], ...fields }` и верни `{ __ref: key }`.',
  ],
});
