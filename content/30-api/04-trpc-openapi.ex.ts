import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from '../02-ts/helpers';

export const chooseQuiz = quiz({
  id: 'api-trpc-choose-quiz',
  level: 'M',
  question: 'В каких ситуациях tRPC — хороший выбор? (несколько ответов)',
  options: [
    { text: 'Монорепозиторий: Next.js-приложение и его бэкенд на TypeScript, одна команда', correct: true, explain: 'Это родная среда tRPC: клиент импортирует **тип** роутера, и любое изменение процедуры сразу подсвечивается в компонентах без кодогенерации.' },
    { text: 'Внутренняя админка на React поверх своего Node-сервера', correct: true, explain: 'Один язык на обеих сторонах и один владелец API — сквозная типизация экономит время, а публичный контракт не нужен.' },
    { text: 'Публичный API для партнёров, которые пишут на Go, Python и Java', explain: 'tRPC не даёт языконезависимого контракта: типы существуют только в TypeScript. Партнёрам нужен OpenAPI (или GraphQL), по которому они сгенерируют клиентов.' },
    { text: 'Бэкенд на Kotlin, фронтенд на TypeScript', explain: 'Тип роутера нельзя импортировать из Kotlin. Мост между языками — контракт (OpenAPI, protobuf, GraphQL-схема) и кодогенерация.' },
  ],
});

export const schemaToTs = exercise({
  id: 'api-openapi-schema-to-ts',
  title: 'Из JSON Schema в TypeScript',
  level: 'M',
  starter: `
// schemaToTs(schema) -> строка с TS-типом (как это делает openapi-typescript)
//   { type: 'string' } -> 'string'; 'integer' и 'number' -> 'number'; 'boolean' -> 'boolean'
//   { enum: ['a', 'b'] } -> '"a" | "b"'  (каждое значение через JSON.stringify)
//   { $ref: '#/components/schemas/User' } -> 'User'  (последний сегмент ссылки)
//   { type: 'array', items } -> T + '[]'; если T содержит ' | ' -> '(' + T + ')[]'
//   { type: 'object', properties, required } -> '{ id: number; name?: string }'
//       поля — в порядке properties; не перечисленные в required — с '?';
//       без properties или пустой -> '{}'
//   nullable: true -> к готовому типу добавить ' | null'
//   всё остальное -> 'unknown'
function schemaToTs(schema) {
  return null;
}
`,
  solution: `
function schemaToTs(schema) {
  let type;
  if (schema.$ref) type = schema.$ref.split('/').pop();
  else if (schema.enum) type = schema.enum.map((v) => JSON.stringify(v)).join(' | ');
  else if (schema.type === 'string' || schema.type === 'boolean') type = schema.type;
  else if (schema.type === 'integer' || schema.type === 'number') type = 'number';
  else if (schema.type === 'array') {
    const item = schemaToTs(schema.items);
    type = item.includes(' | ') ? '(' + item + ')[]' : item + '[]';
  } else if (schema.type === 'object') {
    const required = schema.required || [];
    const fields = Object.entries(schema.properties || {}).map(
      ([name, prop]) => name + (required.includes(name) ? '' : '?') + ': ' + schemaToTs(prop),
    );
    type = fields.length ? '{ ' + fields.join('; ') + ' }' : '{}';
  } else type = 'unknown';
  return schema.nullable ? type + ' | null' : type;
}
`,
  tests: `
it('примитивы', () => {
  expect(schemaToTs({ type: 'string' })).toBe('string');
  expect(schemaToTs({ type: 'integer' })).toBe('number');
  expect(schemaToTs({ type: 'number' })).toBe('number');
  expect(schemaToTs({ type: 'boolean' })).toBe('boolean');
  expect(schemaToTs({})).toBe('unknown');
});

it('enum и $ref', () => {
  expect(schemaToTs({ type: 'string', enum: ['draft', 'published'] })).toBe('"draft" | "published"');
  expect(schemaToTs({ $ref: '#/components/schemas/User' })).toBe('User');
});

it('массивы', () => {
  expect(schemaToTs({ type: 'array', items: { type: 'string' } })).toBe('string[]');
  expect(schemaToTs({ type: 'array', items: { enum: [1, 2] } })).toBe('(1 | 2)[]');
  expect(schemaToTs({ type: 'array', items: { type: 'array', items: { type: 'integer' } } })).toBe('number[][]');
});

it('объект с обязательными и необязательными полями', () => {
  expect(schemaToTs({
    type: 'object',
    required: ['id', 'status'],
    properties: {
      id: { type: 'integer' },
      title: { type: 'string' },
      status: { enum: ['draft', 'published'] },
      author: { $ref: '#/components/schemas/User' },
    },
  })).toBe('{ id: number; title?: string; status: "draft" | "published"; author?: User }');
  expect(schemaToTs({ type: 'object' })).toBe('{}');
});

it('nullable', () => {
  expect(schemaToTs({ type: 'string', nullable: true })).toBe('string | null');
  expect(schemaToTs({ type: 'array', items: { type: 'string', nullable: true } })).toBe('(string | null)[]');
});
`,
  walkthrough: {
    steps: [
      { title: 'Контракт и кодогенерация', text: 'OpenAPI-документ описывает эндпойнты и схемы данных на JSON Schema. Генератор (`openapi-typescript`, `orval`, `openapi-generator`) превращает схемы в типы и клиентов для любого языка. Наша функция — сердце такого генератора для TypeScript.' },
      { title: 'Листья', text: 'Ссылка `$ref` становится именем типа, `enum` — объединением литералов, примитивы отображаются один к одному (`integer` и `number` в TS — оба `number`).', code: `if (schema.$ref) type = schema.$ref.split('/').pop();\nelse if (schema.enum) type = schema.enum.map((v) => JSON.stringify(v)).join(' | ');` },
      { title: 'Рекурсия', text: 'Массив и объект вызывают функцию для вложенных схем. У массива объединение надо обернуть в скобки: `string | null[]` — это «строка или массив null», а не то, что нужно.', code: `type = item.includes(' | ') ? '(' + item + ')[]' : item + '[]';` },
      { title: 'Обязательность и null', text: 'В JSON Schema «поле может отсутствовать» (`required`) и «поле может быть null» (`nullable`) — разные вещи, и в TS это тоже разное: `name?: string` против `name: string | null`.' },
    ],
    mistakes: [
      'Склеивать `nullable` и необязательность: `?:` и `| null` по-разному ведут себя в коде клиента.',
      'Забывать скобки вокруг объединения в массиве.',
      'Писать типы ответов руками рядом с API: через месяц они разойдутся с реальностью. Генерация в CI ловит расхождение сразу.',
    ],
  },
  hints: [
    'Сначала вычисли `type` по `$ref`, `enum`, `type`, а в конце добавь `" | null"` при `nullable`.',
    'Для объекта: `Object.entries(properties)` → `имя` + (`?`, если не в `required`) + `: ` + рекурсивный тип; склей через `"; "`.',
  ],
});

export const handleRpc = exercise({
  id: 'api-trpc-handle-rpc',
  title: 'HTTP-адаптер для процедур',
  level: 'M',
  starter: `
// router — вложенные объекты; лист-процедура: { type: 'query' | 'mutation', input?, resolve }
//   input(raw) -> разобранный input или бросает ошибку валидации (необязателен: тогда input = raw);
//   resolve({ input, ctx }) -> значение или Promise.
// handleRpc(router, req, ctx) -> Promise<{ status, body }>
//   req = { method: 'GET' | 'POST', path: 'user.byId', input }
//   - путь разделён точками; нет такой процедуры -> 404 { error: { code: 'NOT_FOUND' } }
//     (ищи только собственные ключи: путь 'toString' — это тоже 404);
//   - query — только GET, mutation — только POST, иначе 405 { error: { code: 'METHOD_NOT_SUPPORTED' } };
//   - input бросил -> 400 { error: { code: 'BAD_REQUEST', message: текст ошибки } };
//   - resolve бросил -> 500 { error: { code: 'INTERNAL_SERVER_ERROR' } } (подробности не раскрываем);
//   - успех -> 200 { result: { data } }.
async function handleRpc(router, req, ctx) {
  return null;
}
`,
  solution: `
async function handleRpc(router, req, ctx) {
  let node = router;
  for (const key of req.path.split('.')) {
    node = node && typeof node === 'object' && Object.hasOwn(node, key) ? node[key] : undefined;
  }
  if (!node || typeof node.resolve !== 'function') {
    return { status: 404, body: { error: { code: 'NOT_FOUND' } } };
  }
  const expected = node.type === 'query' ? 'GET' : 'POST';
  if (req.method !== expected) {
    return { status: 405, body: { error: { code: 'METHOD_NOT_SUPPORTED' } } };
  }
  let input;
  try {
    input = node.input ? node.input(req.input) : req.input;
  } catch (error) {
    return { status: 400, body: { error: { code: 'BAD_REQUEST', message: error.message } } };
  }
  try {
    const data = await node.resolve({ input, ctx });
    return { status: 200, body: { result: { data } } };
  } catch {
    return { status: 500, body: { error: { code: 'INTERNAL_SERVER_ERROR' } } };
  }
}
`,
  tests: `
const users = [{ id: 1, name: 'Аня' }];
const idInput = (raw) => {
  if (!raw || typeof raw.id !== 'number') throw new Error('id must be a number');
  return { id: raw.id };
};
const router = {
  health: { type: 'query', resolve: () => 'ok' },
  user: {
    byId: { type: 'query', input: idInput, resolve: ({ input }) => users.find((u) => u.id === input.id) ?? null },
    create: { type: 'mutation', resolve: async ({ input, ctx }) => ({ id: 2, name: input.name, by: ctx.userId }) },
    crash: { type: 'query', resolve: () => { throw new Error('db password leaked'); } },
  },
};

it('query по вложенному пути', async () => {
  expect(await handleRpc(router, { method: 'GET', path: 'user.byId', input: { id: 1 } }, {}))
    .toEqual({ status: 200, body: { result: { data: { id: 1, name: 'Аня' } } } });
});

it('mutation получает input и ctx', async () => {
  const res = await handleRpc(router, { method: 'POST', path: 'user.create', input: { name: 'Вера' } }, { userId: 7 });
  expect(res).toEqual({ status: 200, body: { result: { data: { id: 2, name: 'Вера', by: 7 } } } });
});

it('несуществующая процедура и не-лист', async () => {
  for (const path of ['user.delete', 'nope', 'user', 'toString', 'health.x']) {
    expect((await handleRpc(router, { method: 'GET', path }, {})).status).toBe(404);
  }
});

it('неверный метод', async () => {
  expect(await handleRpc(router, { method: 'POST', path: 'health' }, {}))
    .toEqual({ status: 405, body: { error: { code: 'METHOD_NOT_SUPPORTED' } } });
  expect((await handleRpc(router, { method: 'GET', path: 'user.create', input: {} }, {})).status).toBe(405);
});

it('ошибка валидации — 400 с сообщением', async () => {
  expect(await handleRpc(router, { method: 'GET', path: 'user.byId', input: { id: '1' } }, {}))
    .toEqual({ status: 400, body: { error: { code: 'BAD_REQUEST', message: 'id must be a number' } } });
});

it('ошибка резолвера — 500 без подробностей', async () => {
  expect(await handleRpc(router, { method: 'GET', path: 'user.crash' }, {}))
    .toEqual({ status: 500, body: { error: { code: 'INTERNAL_SERVER_ERROR' } } });
});
`,
  walkthrough: {
    steps: [
      { title: 'RPC поверх HTTP', text: 'tRPC — это RPC: клиент вызывает **процедуру** по имени (`user.byId`), а не ресурс по адресу. Под капотом это обычный HTTP: query — `GET /trpc/user.byId?input=…` (можно кэшировать), mutation — `POST`. Адаптер переводит запрос в вызов функции и обратно.' },
      { title: 'Найти процедуру', text: 'Идём по пути через вложенные объекты. `Object.hasOwn` защищает от ключей из прототипа: путь `toString` или `__proto__` не должен куда-то «попасть».', code: `node = node && typeof node === 'object' && Object.hasOwn(node, key) ? node[key] : undefined;` },
      { title: 'Метод и валидация', text: 'Тип процедуры диктует метод. Входные данные — пользовательский ввод: валидатор (в настоящем tRPC — zod) превращает `unknown` в типизированный input или даёт `400` с понятным сообщением.' },
      { title: 'Ошибки сервера', text: 'Исключение в резолвере — `500`, а текст ошибки не уходит клиенту: в нём бывают SQL, пути и секреты. Подробности — в логи.' },
    ],
    mistakes: [
      'Доверять `input` без валидации: тип TypeScript на сервере не проверяет то, что пришло по сети.',
      'Отдавать клиенту `error.message` из резолвера — утечка внутренностей.',
      'Разрешать мутации через `GET`: их вызовут предзагрузка браузера и краулеры (см. 30/01).',
    ],
  },
  hints: [
    'Пройди `req.path.split(\'.\')` по объектам с `Object.hasOwn`; процедура — объект с функцией `resolve`.',
    'Валидацию и резолвер оберни в **разные** `try/catch`: первая ошибка — 400 с сообщением, вторая — 500 без него.',
  ],
});

export const procedureBuilder = exercise({
  id: 'api-trpc-procedure-builder',
  title: '🔧 Билдер процедур с middleware',
  level: 'S',
  starter: `
// procedure() -> билдер. Билдер НЕИЗМЕНЯЕМЫЙ: каждый метод возвращает новый билдер, старый не меняется.
//   .use(mw)      — middleware: ({ ctx, next }) => next() | next({ ctx: новыйCtx });
//                   next возвращает результат дальнейшей цепочки, middleware должен его вернуть;
//                   middleware может бросить ошибку (например, нет пользователя).
//   .input(parse) — parse(raw) -> разобранный input или бросает.
//   .query(fn) / .mutation(fn) -> { type: 'query' | 'mutation', call(rawInput, ctx) -> Promise }
//     call: middleware по порядку добавления, затем parse (если задан), затем fn({ input, ctx })
//           с ctx, который получился после всех middleware.
// createCaller(router, ctx) -> объект той же формы, где caller.user.byId(input) === router.user.byId.call(input, ctx).
function procedure() {
  return {
    use(mw) { return this; },
    input(parse) { return this; },
    query(fn) { return { type: 'query', call: async () => null }; },
    mutation(fn) { return { type: 'mutation', call: async () => null }; },
  };
}

function createCaller(router, ctx) {
  return {};
}
`,
  solution: `
function procedure(def = { middlewares: [], parse: null }) {
  function build(type, fn) {
    return {
      type,
      async call(raw, ctx) {
        const run = async (i, current) => {
          if (i === def.middlewares.length) {
            const input = def.parse ? def.parse(raw) : raw;
            return fn({ input, ctx: current });
          }
          return def.middlewares[i]({
            ctx: current,
            next: (opts) => run(i + 1, opts && opts.ctx ? opts.ctx : current),
          });
        };
        return run(0, ctx);
      },
    };
  }
  return {
    use: (mw) => procedure({ ...def, middlewares: [...def.middlewares, mw] }),
    input: (parse) => procedure({ ...def, parse }),
    query: (fn) => build('query', fn),
    mutation: (fn) => build('mutation', fn),
  };
}

function createCaller(router, ctx) {
  const caller = {};
  for (const [key, value] of Object.entries(router)) {
    caller[key] = typeof value.call === 'function'
      ? (input) => value.call(input, ctx)
      : createCaller(value, ctx);
  }
  return caller;
}
`,
  tests: `
const isAuthed = ({ ctx, next }) => {
  if (!ctx.userId) throw new Error('UNAUTHORIZED');
  return next({ ctx: { ...ctx, user: { id: ctx.userId, role: 'admin' } } });
};
const numberId = (raw) => {
  if (typeof raw?.id !== 'number') throw new Error('BAD_INPUT');
  return raw;
};

it('query без middleware', async () => {
  const p = procedure().query(({ input }) => 'привет, ' + input);
  expect(p.type).toBe('query');
  expect(await p.call('Аня', {})).toBe('привет, Аня');
});

it('middleware расширяет ctx', async () => {
  const p = procedure().use(isAuthed).mutation(({ ctx }) => ctx.user.role);
  expect(p.type).toBe('mutation');
  expect(await p.call(undefined, { userId: 1 })).toBe('admin');
});

it('middleware может остановить вызов', async () => {
  let called = false;
  const p = procedure().use(isAuthed).query(() => { called = true; });
  await expect(p.call(undefined, {})).rejects.toThrow('UNAUTHORIZED');
  expect(called).toBe(false);
});

it('порядок: middleware «луковицей», затем input, затем fn', async () => {
  const log = [];
  const mw = (name) => async ({ next }) => { log.push(name + ' до'); const r = await next(); log.push(name + ' после'); return r; };
  const p = procedure().use(mw('A')).use(mw('B'))
    .input((raw) => { log.push('input'); return raw; })
    .query(() => { log.push('fn'); return 42; });
  expect(await p.call(1, {})).toBe(42);
  expect(log).toEqual(['A до', 'B до', 'input', 'fn', 'B после', 'A после']);
});

it('ошибка валидации', async () => {
  const p = procedure().input(numberId).query(({ input }) => input.id);
  await expect(p.call({ id: 'x' }, {})).rejects.toThrow('BAD_INPUT');
  expect(await p.call({ id: 3 }, {})).toBe(3);
});

it('билдер неизменяемый', async () => {
  const base = procedure().use(isAuthed);
  const pub = procedure();
  const withInput = base.input(numberId);
  const plain = base.query(({ input }) => input);
  expect(await plain.call('сырое', { userId: 1 })).toBe('сырое');
  expect(await pub.query(() => 'ok').call(undefined, {})).toBe('ok');
  await expect(withInput.query(() => 1).call({ id: 'x' }, { userId: 1 })).rejects.toThrow('BAD_INPUT');
});

it('createCaller повторяет форму роутера', async () => {
  const router = {
    health: procedure().query(() => 'ok'),
    user: { me: procedure().use(isAuthed).query(({ ctx }) => ctx.user.id) },
  };
  const caller = createCaller(router, { userId: 5 });
  expect(await caller.health()).toBe('ok');
  expect(await caller.user.me()).toBe(5);
  await expect(createCaller(router, {}).user.me()).rejects.toThrow('UNAUTHORIZED');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что строим', text: 'В tRPC процедура собирается цепочкой: `t.procedure.use(isAuthed).input(z.object(…)).query(fn)`. Из общих «заготовок» (`publicProcedure`, `protectedProcedure`) делают десятки процедур — поэтому билдер обязан быть **неизменяемым**: `.use` у общей заготовки не должен задеть остальных.' },
      { title: 'Неизменяемость', text: 'Билдер хранит описание `{ middlewares, parse }` и на каждый вызов возвращает новый билдер с копией описания.', code: `use: (mw) => procedure({ ...def, middlewares: [...def.middlewares, mw] }),` },
      { title: 'Цепочка middleware', text: 'Рекурсивная функция `run(i, ctx)` вызывает i-й middleware и даёт ему `next`, который запускает следующий. Последний шаг — разбор input и сама процедура. Так получается «луковица»: код до `await next()` идёт сверху вниз, после — снизу вверх (как в Koa).', code: `return def.middlewares[i]({\n  ctx: current,\n  next: (opts) => run(i + 1, opts && opts.ctx ? opts.ctx : current),\n});` },
      { title: 'Caller', text: '`createCaller` обходит роутер и для каждой процедуры создаёт функцию с подставленным `ctx`. Это вызов процедур напрямую, без HTTP, — для тестов и серверного рендеринга. Клиент tRPC выглядит так же, но его функции отправляют HTTP-запрос.' },
    ],
    mistakes: [
      'Мутировать `this` в `.use`: `protectedProcedure.use(logger)` в одном файле молча добавит логгер всем процедурам.',
      'Не возвращать результат `next()` из middleware: процедура вернёт `undefined`.',
      'Разбирать input до middleware: неавторизованный запрос получит 400 вместо 401 и потратит ресурсы на валидацию.',
    ],
  },
  hints: [
    'Передавай в `procedure` объект-описание `{ middlewares, parse }` и в `use`/`input` возвращай `procedure({ ...def, … })`.',
    'В `call` напиши `run(i, ctx)`: при `i === middlewares.length` — `parse` и `fn`, иначе вызов middleware с `next: (opts) => run(i + 1, opts?.ctx ?? ctx)`.',
  ],
});

export const clientTypes = exercise({
  id: 'api-trpc-client-types',
  title: 'Тип клиента из типа роутера',
  env: 'types',
  level: 'S',
  starter: `
// Маркер процедуры: тип входа I и тип результата O
interface Procedure<I, O> {
  _input: I;
  _output: O;
}

// Client<R> — тип клиента для роутера R (как в tRPC):
//   - процедура Procedure<I, O> -> (input: I) => Promise<O>;
//   - процедура без входа (I = void) -> () => Promise<O>;
//   - вложенный роутер (обычный объект) -> рекурсивно Client.
type Client<R> = any;

// RouterOutputs<R> — та же форма, но вместо функций — типы результатов O.
type RouterOutputs<R> = any;
`,
  solution: `
interface Procedure<I, O> {
  _input: I;
  _output: O;
}

type Client<R> = {
  [K in keyof R]: R[K] extends Procedure<infer I, infer O>
    ? [I] extends [void]
      ? () => Promise<O>
      : (input: I) => Promise<O>
    : Client<R[K]>;
};

type RouterOutputs<R> = {
  [K in keyof R]: R[K] extends Procedure<any, infer O> ? O : RouterOutputs<R[K]>;
};
`,
  tests: `type User = { id: number; name: string };
type AppRouter = {
  health: Procedure<void, 'ok'>;
  user: {
    byId: Procedure<{ id: number }, User | null>;
    list: Procedure<void, User[]>;
    admin: { ban: Procedure<{ id: number; reason: string }, { ok: boolean }> };
  };
};

type C = Client<AppRouter>;
type O = RouterOutputs<AppRouter>;

type cases = [
  Expect<Equal<C['health'], () => Promise<'ok'>>>,
  Expect<Equal<C['user']['byId'], (input: { id: number }) => Promise<User | null>>>,
  Expect<Equal<C['user']['list'], () => Promise<User[]>>>,
  Expect<Equal<C['user']['admin']['ban'], (input: { id: number; reason: string }) => Promise<{ ok: boolean }>>>,
  Expect<Equal<O['user']['byId'], User | null>>,
  Expect<Equal<O['user']['admin']['ban'], { ok: boolean }>>,
];

declare const client: C;
// @ts-expect-error — id должен быть числом
client.user.byId({ id: '1' });
// @ts-expect-error — такой процедуры нет
client.user.remove({ id: 1 });
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Магия tRPC — это типы', text: 'Клиент tRPC делает `import type { AppRouter } from \'../server/router\'`. В бандл не попадает ни строчки сервера, но компилятор знает форму роутера, и вызов `trpc.user.byId.query({ id: \'1\' })` подсвечивается красным. Задача — построить тип клиента из типа роутера.' },
      { title: 'Mapped type по ключам', text: 'Проходим по ключам роутера. Если значение — процедура, достаём `I` и `O` через `infer`; иначе это вложенный роутер — рекурсия.', code: `[K in keyof R]: R[K] extends Procedure<infer I, infer O>\n  ? /* функция */\n  : Client<R[K]>;` },
      { title: 'Процедура без входа', text: 'Для `void` хочется `() => Promise<O>`. Проверку оборачиваем в кортеж `[I] extends [void]`, чтобы условный тип не распределился по объединению, если `I` — union.', code: `[I] extends [void] ? () => Promise<O> : (input: I) => Promise<O>` },
      { title: 'Выходные типы', text: '`RouterOutputs` — то же дерево, но с типами результатов: в tRPC это `inferRouterOutputs<AppRouter>`, им типизируют пропсы компонентов (`user: RouterOutputs[\'user\'][\'byId\']`).' },
    ],
    mistakes: [
      'Импортировать роутер без `type`: в клиентский бандл утащит серверный код (и, возможно, секреты).',
      'Писать `I extends void` без кортежа — для union-входа условие распределится и тип развалится на объединение функций.',
      'Описывать типы ответов вручную рядом с `fetch` — пропадает весь смысл сквозной типизации.',
    ],
  },
  hints: [
    'Начни с `{ [K in keyof R]: R[K] extends Procedure<infer I, infer O> ? … : Client<R[K]> }`.',
    'Для процедуры без входа: `[I] extends [void] ? () => Promise<O> : (input: I) => Promise<O>`.',
  ],
});
