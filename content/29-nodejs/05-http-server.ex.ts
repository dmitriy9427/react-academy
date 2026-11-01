import { exercise, lab, quiz } from '../../src/data/types';

export const errorHandlerQuiz = quiz({
  id: 'node-error-handler-quiz',
  level: 'M',
  question: 'Ошибка в обработчике маршрута не доходит до вашего обработчика ошибок, а клиент получает стандартную страницу 500. Что не так?',
  code: `app.use((err, req, res) => {
  res.status(500).json({ error: err.message });
});

app.get('/users', (req, res) => {
  throw new Error('db down');
});`,
  options: [
    { text: 'Обработчик ошибок объявлен с тремя параметрами и стоит до маршрутов', correct: true, explain: 'Express отличает обработчик ошибок по числу параметров функции: нужно ровно четыре `(err, req, res, next)`. Кроме того, цепочка идёт по порядку регистрации: обработчик ошибок должен стоять после маршрутов, иначе ошибка до него не дойдёт.' },
    { text: 'В обработчике нужно вызвать `res.end()` вместо `res.json`', explain: '`res.json` корректно завершает ответ. Проблема раньше: обработчик вообще не вызывается.' },
    { text: 'Ошибки можно перехватывать только через `process.on("uncaughtException")`', explain: 'Это последняя линия обороны для всего процесса, а не способ обработать ошибку запроса. Для HTTP-ошибок есть обработчик с четырьмя параметрами.' },
    { text: 'Синхронное `throw` в обработчике не перехватывается фреймворком вообще', explain: 'Синхронные исключения Express перехватывает и передаёт дальше как `next(err)` (а в Express 5 так же обрабатываются и отклонённые промисы async-обработчиков).' },
  ],
});

export const statusQuiz = quiz({
  id: 'node-status-quiz',
  level: 'M',
  question: 'Вошедший пользователь без прав администратора вызывает `DELETE /users/7`. Какой статус вернуть?',
  options: [
    { text: '403 Forbidden', correct: true, explain: 'Сервер понял, кто вы (аутентификация пройдена), но прав на действие нет (авторизация не пройдена).' },
    { text: '401 Unauthorized', explain: '401 означает «не удалось установить, кто вы»: токена нет или он недействителен. Здесь пользователь известен.' },
    { text: '400 Bad Request', explain: '400/422 — запрос некорректен по содержанию (невалидное тело, параметры). Здесь запрос корректен, но запрещён.' },
    { text: '404 Not Found', explain: '404 иногда используют, чтобы скрыть существование ресурса от посторонних, но это осознанная политика, а не стандартный ответ на нехватку прав.' },
  ],
});

export const matchRoute = exercise({
  id: 'node-match-route',
  title: 'Сопоставить путь с шаблоном маршрута',
  level: 'J',
  starter: `
// matchRoute(pattern, path) -> объект параметров или null, если путь не подходит.
//   Сегменты шаблона вида ':name' захватывают значение (декодировать через decodeURIComponent).
//   Остальные сегменты должны совпасть точно (регистр важен).
//   Число сегментов должно совпасть; лишние слеши в начале и конце не учитываются.
// matchRoute('/users/:id', '/users/42')            -> { id: '42' }
// matchRoute('/users/:id/posts/:postId', '/users/1/posts/9') -> { id: '1', postId: '9' }
// matchRoute('/users/:id', '/users')               -> null
// matchRoute('/', '/')                             -> {}
function matchRoute(pattern, path) {
  return null;
}
`,
  solution: `
function matchRoute(pattern, path) {
  const split = (s) => s.split('/').filter(Boolean);
  const p = split(pattern);
  const a = split(path);
  if (p.length !== a.length) return null;
  const params = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
    else if (p[i] !== a[i]) return null;
  }
  return params;
}
`,
  tests: `
it('захватывает параметры', () => {
  expect(matchRoute('/users/:id', '/users/42')).toEqual({ id: '42' });
  expect(matchRoute('/users/:id/posts/:postId', '/users/1/posts/9')).toEqual({ id: '1', postId: '9' });
});

it('статичные сегменты совпадают точно', () => {
  expect(matchRoute('/users/:id', '/people/42')).toBeNull();
  expect(matchRoute('/users', '/Users')).toBeNull();
  expect(matchRoute('/users', '/users')).toEqual({});
});

it('число сегментов должно совпасть', () => {
  expect(matchRoute('/users/:id', '/users')).toBeNull();
  expect(matchRoute('/users/:id', '/users/1/edit')).toBeNull();
});

it('корень и лишние слеши', () => {
  expect(matchRoute('/', '/')).toEqual({});
  expect(matchRoute('/users/:id', '/users/42/')).toEqual({ id: '42' });
});

it('декодирует значения параметров', () => {
  expect(matchRoute('/search/:q', '/search/hello%20world')).toEqual({ q: 'hello world' });
  expect(matchRoute('/tag/:name', '/tag/%D0%BF%D1%80%D0%B8%D0%B2%D0%B5%D1%82')).toEqual({ name: 'привет' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое маршрут', text: 'Шаблон `/users/:id` описывает целое семейство путей. Роутер Express делает то же, что эта функция, только с регулярными выражениями и дополнительными возможностями.' },
      { title: 'Разбиваем на сегменты', text: 'Режем путь по `/` и отбрасываем пустые строки: так лишние слеши в начале и конце не мешают.', code: `const split = (s) => s.split('/').filter(Boolean);` },
      { title: 'Сравниваем по сегментам', text: 'Если число сегментов разное — путь не подходит. Иначе идём парами: `:имя` — параметр, всё остальное должно совпасть дословно.', code: `if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);\nelse if (p[i] !== a[i]) return null;` },
      { title: 'Декодирование', text: 'В URL пробел приходит как `%20`, кириллица — в процентном кодировании. Параметр нужно декодировать, иначе в обработчик попадёт «мусор».' },
    ],
    mistakes: [
      'Сравнивать пути как строки целиком: параметры невозможно извлечь.',
      'Забыть проверку числа сегментов: `/users/:id` подошёл бы к `/users/1/edit`.',
      'Не декодировать параметры: поиск по `hello%20world` не найдёт ничего.',
    ],
  },
  hints: [
    'Разбей оба пути на сегменты: `path.split("/").filter(Boolean)`.',
    'Сегмент шаблона, начинающийся с `:`, — параметр; ключ — всё после двоеточия.',
  ],
});

export const createApp = exercise({
  id: 'node-mini-express',
  title: '🔧 Мини-Express: middleware, маршруты и ошибки',
  level: 'S',
  starter: `
// createApp() -> приложение (без реального сервера, запрос подаётся вручную).
//   app.use(fn)              middleware для всех запросов
//   app.use(prefix, fn)      только если путь равен prefix или начинается с prefix + '/'
//   app.get(path, ...fns), app.post(path, ...fns)
//                            маршрут: совпадает метод и шаблон path (параметры ':id' попадают в req.params)
//   app.handle(req)          req = { method, path, body? } -> Promise<{ status, body }>
// Обработчик: (req, res, next). res: status(code) (цепочка, по умолчанию 200), json(body), send(body) — отправляют
//   ответ, повторные отправки игнорируются; next() — перейти к следующему подходящему слою, next(err) — к ошибке.
// Слои выполняются строго в порядке регистрации.
// Обработчик ошибок — функция с ЧЕТЫРЬМЯ параметрами (err, req, res, next); вызывается только при ошибке,
//   обычные слои при ошибке пропускаются. Ошибка: next(err), синхронный throw или отклонённый промис.
// Если ответа нет к концу цепочки: нет ошибки → 404 { error: 'Not Found' };
//   ошибка без обработчика → статус err.status || 500, тело { error: err.message }.
function createApp() {
  return null;
}
`,
  solution: `
function createApp() {
  const layers = [];

  function matchPattern(pattern, path) {
    const split = (s) => s.split('/').filter(Boolean);
    const p = split(pattern);
    const a = split(path);
    if (p.length !== a.length) return null;
    const params = {};
    for (let i = 0; i < p.length; i++) {
      if (p[i].startsWith(':')) params[p[i].slice(1)] = decodeURIComponent(a[i]);
      else if (p[i] !== a[i]) return null;
    }
    return params;
  }

  function matchLayer(layer, req) {
    if (layer.method && layer.method !== req.method) return null;
    if (layer.pattern !== undefined) return matchPattern(layer.pattern, req.path);
    if (layer.prefix === undefined || layer.prefix === '/') return {};
    const prefix = layer.prefix.replace(/\\/+$/, '');
    return req.path === prefix || req.path.startsWith(prefix + '/') ? {} : null;
  }

  const app = {
    use(prefixOrFn, maybeFn) {
      if (typeof prefixOrFn === 'function') layers.push({ fn: prefixOrFn });
      else layers.push({ prefix: prefixOrFn, fn: maybeFn });
      return app;
    },
    handle(req) {
      return new Promise((resolve) => {
        let finished = false;
        const request = { ...req, params: {} };
        const res = {
          statusCode: 200,
          status(code) {
            res.statusCode = code;
            return res;
          },
          json(body) {
            send(body);
          },
          send(body) {
            send(body);
          },
        };
        function send(body) {
          if (finished) return;
          finished = true;
          resolve({ status: res.statusCode, body });
        }
        let index = 0;
        function next(err) {
          if (finished) return;
          while (index < layers.length) {
            const layer = layers[index++];
            const isErrorHandler = layer.fn.length === 4;
            if (Boolean(err) !== isErrorHandler) continue;
            const params = matchLayer(layer, request);
            if (!params) continue;
            request.params = params;
            try {
              const result = err ? layer.fn(err, request, res, next) : layer.fn(request, res, next);
              if (result && typeof result.then === 'function') result.then(undefined, (e) => next(e));
            } catch (e) {
              next(e);
            }
            return;
          }
          if (err) {
            res.statusCode = typeof err.status === 'number' ? err.status : 500;
            send({ error: err.message });
          } else {
            res.statusCode = 404;
            send({ error: 'Not Found' });
          }
        }
        next();
      });
    },
  };

  for (const method of ['get', 'post']) {
    app[method] = (path, ...fns) => {
      for (const fn of fns) layers.push({ method: method.toUpperCase(), pattern: path, fn });
      return app;
    };
  }
  return app;
}
`,
  tests: `
const get = (path) => ({ method: 'GET', path });

it('маршрут с параметрами', async () => {
  const app = createApp();
  app.get('/users/:id', (req, res) => res.json({ id: req.params.id }));
  expect(await app.handle(get('/users/42'))).toEqual({ status: 200, body: { id: '42' } });
});

it('нет подходящего маршрута → 404; метод должен совпасть', async () => {
  const app = createApp();
  app.post('/items', (req, res) => res.status(201).json(req.body));
  expect(await app.handle(get('/items'))).toEqual({ status: 404, body: { error: 'Not Found' } });
  expect(await app.handle({ method: 'POST', path: '/items', body: { a: 1 } })).toEqual({ status: 201, body: { a: 1 } });
});

it('middleware выполняются по порядку и передают данные через req', async () => {
  const app = createApp();
  const log = [];
  app.use((req, res, next) => { log.push('a'); req.user = 'bob'; next(); });
  app.use((req, res, next) => { log.push('b'); next(); });
  app.get('/me', (req, res) => { log.push('route'); res.json({ user: req.user }); });
  const r = await app.handle(get('/me'));
  expect(r.body).toEqual({ user: 'bob' });
  expect(log).toEqual(['a', 'b', 'route']);
});

it('middleware может оборвать цепочку, не вызвав next', async () => {
  const app = createApp();
  let reached = false;
  app.use((req, res) => res.status(401).json({ error: 'no token' }));
  app.get('/x', () => { reached = true; });
  expect(await app.handle(get('/x'))).toEqual({ status: 401, body: { error: 'no token' } });
  expect(reached).toBe(false);
});

it('use с префиксом срабатывает только на подходящих путях', async () => {
  const app = createApp();
  app.use('/api', (req, res, next) => { req.api = true; next(); });
  app.get('/api/ping', (req, res) => res.json({ api: Boolean(req.api) }));
  app.get('/ping', (req, res) => res.json({ api: Boolean(req.api) }));
  expect((await app.handle(get('/api/ping'))).body).toEqual({ api: true });
  expect((await app.handle(get('/ping'))).body).toEqual({ api: false });
});

it('у маршрута может быть несколько обработчиков', async () => {
  const app = createApp();
  const auth = (req, res, next) => (req.body && req.body.admin ? next() : res.status(403).json({ error: 'forbidden' }));
  app.post('/admin', auth, (req, res) => res.json({ ok: true }));
  expect((await app.handle({ method: 'POST', path: '/admin', body: { admin: false } })).status).toBe(403);
  expect((await app.handle({ method: 'POST', path: '/admin', body: { admin: true } })).body).toEqual({ ok: true });
});

it('синхронный throw и next(err) попадают в обработчик с четырьмя параметрами', async () => {
  const app = createApp();
  app.get('/throw', () => { throw new Error('sync'); });
  app.get('/next', (req, res, next) => next(new Error('via next')));
  app.get('/skipped', (req, res, next) => next(new Error('boom')), (req, res) => res.json('never'));
  app.use((err, req, res, next) => res.status(500).json({ message: err.message }));
  expect(await app.handle(get('/throw'))).toEqual({ status: 500, body: { message: 'sync' } });
  expect((await app.handle(get('/next'))).body).toEqual({ message: 'via next' });
  expect((await app.handle(get('/skipped'))).body).toEqual({ message: 'boom' });
});

it('отклонённый промис async-обработчика тоже считается ошибкой', async () => {
  const app = createApp();
  app.get('/async', async () => { throw new Error('async fail'); });
  app.use((err, req, res, next) => res.status(502).json({ message: err.message }));
  expect(await app.handle(get('/async'))).toEqual({ status: 502, body: { message: 'async fail' } });
});

it('ошибка без обработчика → 500 или err.status', async () => {
  const app = createApp();
  app.get('/a', () => { throw new Error('oops'); });
  app.get('/b', (req, res, next) => { const e = new Error('bad input'); e.status = 400; next(e); });
  expect(await app.handle(get('/a'))).toEqual({ status: 500, body: { error: 'oops' } });
  expect(await app.handle(get('/b'))).toEqual({ status: 400, body: { error: 'bad input' } });
});

it('обработчик ошибок до маршрута не вызывается, а обычные слои после ошибки пропускаются', async () => {
  const app = createApp();
  const calls = [];
  app.use((err, req, res, next) => { calls.push('early'); res.json('early'); });
  app.use((req, res, next) => next(new Error('x')));
  app.use((req, res, next) => { calls.push('normal'); next(); });
  app.use((err, req, res, next) => { calls.push('late'); res.status(500).json('late'); });
  const r = await app.handle(get('/'));
  expect(r.body).toBe('late');
  expect(calls).toEqual(['late']);
});

it('повторная отправка ответа игнорируется', async () => {
  const app = createApp();
  app.get('/x', (req, res) => { res.json('first'); res.json('second'); });
  expect((await app.handle(get('/x'))).body).toBe('first');
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: конвейер слоёв', text: 'Express — это массив функций. Запрос проходит по ним по порядку; каждая либо отвечает, либо вызывает `next()` и передаёт эстафету. Маршруты — те же слои с условием «метод и путь совпали».' },
      { title: 'Единый индекс и next', text: 'Одна переменная `index` на запрос и функция `next`: она берёт следующий слой, проверяет, подходит ли он, и вызывает. Если ничего не подошло — 404.', code: `while (index < layers.length) {\n  const layer = layers[index++];\n  ...\n}` },
      { title: 'Слои для ошибок', text: 'Обычный слой принимает `(req, res, next)`, обработчик ошибок — четыре аргумента. Различаем по `fn.length`. Если ошибки нет, пропускаем обработчики ошибок; если есть — пропускаем обычные.', code: `if (Boolean(err) !== (layer.fn.length === 4)) continue;` },
      { title: 'Все пути ошибок ведут в next(err)', text: 'Синхронный `throw` ловим через `try/catch`, отклонённый промис — через `.then(undefined, next)`. Так один механизм обрабатывает все три способа выбросить ошибку.', code: `try { const r = layer.fn(req, res, next); if (r?.then) r.then(undefined, next); }\ncatch (e) { next(e); }` },
      { title: 'Завершение запроса', text: 'Ответ — это резолв промиса. Флаг `finished` защищает от повторной отправки (классическая ошибка «Cannot set headers after they are sent»).' },
    ],
    mistakes: [
      'Не вызвать `next()` в middleware и не отправить ответ: запрос зависает до тайм-аута.',
      'Объявить обработчик ошибок с тремя параметрами: Express считает его обычным middleware.',
      'Зарегистрировать обработчик ошибок до маршрутов: при ошибке в маршруте он уже «позади».',
      'Вызвать `next()` после отправки ответа: код ниже продолжит выполняться и может попытаться ответить ещё раз.',
    ],
  },
  hints: [
    'Храни слои в массиве `{ method?, pattern?, prefix?, fn }`; `get`/`post` добавляют по слою на каждый обработчик.',
    'Внутри `handle` заведи `index` и функцию `next(err)`, которая ищет следующий подходящий слой.',
    'Слой — обработчик ошибок, если `fn.length === 4`; при `err` вызывай только их, без `err` — только обычные.',
  ],
});

export const validateBody = exercise({
  id: 'node-validate-body',
  title: 'Валидатор тела запроса по схеме',
  level: 'M',
  starter: `
// validate(schema, data) -> { ok, errors }, errors — массив { field, code } в порядке полей схемы.
// schema: { поле: { type, required?, min?, max?, minLength?, maxLength?, oneOf? } }
//   type: 'string' | 'number' | 'boolean'
// Для каждого поля проверяется ОДНО первое нарушение:
//   1) значение отсутствует (undefined или null): если required → 'required', иначе поле пропускается;
//   2) тип не совпал (number — только настоящие числа, NaN не годится; '5' — не число) → 'type';
//   3) number: меньше min → 'min', больше max → 'max';
//      string: короче minLength → 'minLength', длиннее maxLength → 'maxLength';
//   4) значение не из oneOf → 'oneOf'.
// Поля, которых нет в схеме, игнорируются. data может быть не объектом — тогда все поля считаются отсутствующими.
function validate(schema, data) {
  return null;
}
`,
  solution: `
function validate(schema, data) {
  const source = data !== null && typeof data === 'object' ? data : {};
  const errors = [];
  for (const [field, rule] of Object.entries(schema)) {
    const value = source[field];
    const fail = (code) => errors.push({ field, code });
    if (value === undefined || value === null) {
      if (rule.required) fail('required');
      continue;
    }
    if (typeof value !== rule.type || (rule.type === 'number' && Number.isNaN(value))) {
      fail('type');
      continue;
    }
    if (rule.type === 'number') {
      if (rule.min !== undefined && value < rule.min) { fail('min'); continue; }
      if (rule.max !== undefined && value > rule.max) { fail('max'); continue; }
    }
    if (rule.type === 'string') {
      if (rule.minLength !== undefined && value.length < rule.minLength) { fail('minLength'); continue; }
      if (rule.maxLength !== undefined && value.length > rule.maxLength) { fail('maxLength'); continue; }
    }
    if (rule.oneOf && !rule.oneOf.includes(value)) fail('oneOf');
  }
  return { ok: errors.length === 0, errors };
}
`,
  tests: `
const schema = {
  name: { type: 'string', required: true, minLength: 2, maxLength: 5 },
  age: { type: 'number', min: 18, max: 120 },
  role: { type: 'string', oneOf: ['user', 'admin'] },
  active: { type: 'boolean' },
};

it('корректные данные', () => {
  expect(validate(schema, { name: 'Ann', age: 30, role: 'user', active: true })).toEqual({ ok: true, errors: [] });
});

it('обязательное поле', () => {
  expect(validate(schema, {})).toEqual({ ok: false, errors: [{ field: 'name', code: 'required' }] });
  expect(validate(schema, { name: null }).errors).toEqual([{ field: 'name', code: 'required' }]);
});

it('необязательные поля можно не передавать', () => {
  expect(validate(schema, { name: 'Bob' }).ok).toBe(true);
});

it('проверяет тип: строка вместо числа и NaN — ошибки', () => {
  expect(validate(schema, { name: 'Bob', age: '30' }).errors).toEqual([{ field: 'age', code: 'type' }]);
  expect(validate(schema, { name: 'Bob', age: NaN }).errors).toEqual([{ field: 'age', code: 'type' }]);
  expect(validate(schema, { name: 42 }).errors).toEqual([{ field: 'name', code: 'type' }]);
});

it('границы чисел и длины строк', () => {
  expect(validate(schema, { name: 'Bob', age: 17 }).errors).toEqual([{ field: 'age', code: 'min' }]);
  expect(validate(schema, { name: 'Bob', age: 121 }).errors).toEqual([{ field: 'age', code: 'max' }]);
  expect(validate(schema, { name: 'B' }).errors).toEqual([{ field: 'name', code: 'minLength' }]);
  expect(validate(schema, { name: 'Bobbbbb' }).errors).toEqual([{ field: 'name', code: 'maxLength' }]);
  expect(validate(schema, { name: 'Bob', age: 18 }).ok).toBe(true);
});

it('oneOf и одно нарушение на поле, ошибки в порядке схемы', () => {
  const r = validate(schema, { name: 'B', role: 'guest', active: 'yes' });
  expect(r.errors).toEqual([
    { field: 'name', code: 'minLength' },
    { field: 'role', code: 'oneOf' },
    { field: 'active', code: 'type' },
  ]);
  expect(r.ok).toBe(false);
});

it('лишние поля игнорируются; data может быть не объектом', () => {
  expect(validate(schema, { name: 'Bob', admin: true }).ok).toBe(true);
  expect(validate(schema, 'text').errors).toEqual([{ field: 'name', code: 'required' }]);
  expect(validate(schema, null).ok).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем валидировать на сервере', text: 'Клиенту доверять нельзя: запрос можно собрать вручную через `curl`. Всё, что пришло в `req.body`, `req.query` и `req.params`, — непроверенный ввод. Валидация защищает от некорректных данных и от части атак.' },
      { title: 'Порядок проверок', text: 'Сначала «есть ли значение», потом тип, потом диапазон и перечисление. Следующая проверка осмысленна только после предыдущей: нельзя сравнивать длину у числа.' },
      { title: 'Одно нарушение на поле', text: 'Пользователю достаточно первой причины. `continue` после каждой ошибки не даёт добавить несколько записей для одного поля.', code: `if (rule.minLength !== undefined && value.length < rule.minLength) { fail('minLength'); continue; }` },
      { title: 'Тонкости типов', text: '`typeof NaN === "number"`, поэтому число проверяем отдельно. Строка `"30"` — не число: из query-параметров всегда приходят строки, и приведение типов — явный шаг, а не неявная магия.', code: `typeof value !== rule.type || (rule.type === 'number' && Number.isNaN(value))` },
    ],
    mistakes: [
      'Проверять тип через `!value`: `0`, `false` и пустая строка — валидные значения.',
      'Забыть про `NaN`: `typeof NaN` — `"number"`.',
      'Возвращать только первую ошибку всей формы: пользователь исправляет по одному полю за раз.',
      'Валидировать только на клиенте.',
    ],
  },
  hints: [
    'Идёт `for (const [field, rule] of Object.entries(schema))`; значение — `data[field]`.',
    'Используй `continue` после записи ошибки, чтобы не проверять поле дальше.',
    'Числа: `typeof value === "number" && !Number.isNaN(value)`.',
  ],
});

export const serverLab = lab({
  id: 'node-http-lab',
  title: 'Свой HTTP-сервер на node:http и проверка через curl',
  level: 'J',
  goal: 'сервер без фреймворка: `GET /health`, `POST /users` с валидацией и ответы с правильными кодами — 200, 201, 422, 400, 404.',
  requires: ['Node.js 20+', 'curl (есть в macOS, Linux и Windows 10+)'],
  steps: [
    {
      title: 'Создай сервер',
      text: 'В пустой папке создай файл `server.mjs`. Расширение `.mjs` включает ES-модули без `package.json`. Тело запроса — читаемый поток, поэтому `readBody` собирает его через `for await`.',
      file: {
        path: 'server.mjs',
        code: `
import { createServer } from 'node:http';

const json = (res, status, body) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(body));
};

const readBody = async (req) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  return raw ? JSON.parse(raw) : {};
};

const server = createServer(async (req, res) => {
  console.log(req.method, req.url);
  try {
    if (req.method === 'GET' && req.url === '/health') return json(res, 200, { ok: true });
    if (req.method === 'POST' && req.url === '/users') {
      const body = await readBody(req);
      if (typeof body.name !== 'string' || body.name.trim() === '') {
        return json(res, 422, { error: { code: 'invalid', fields: { name: 'обязательное поле' } } });
      }
      return json(res, 201, { id: 1, name: body.name });
    }
    json(res, 404, { error: { code: 'not_found' } });
  } catch {
    json(res, 400, { error: { code: 'bad_json' } });
  }
});

server.listen(3000, () => console.log('Слушаю http://localhost:3000'));
`,
      },
    },
    {
      title: 'Запусти',
      text: 'Сервер занимает терминал: пока он работает, команды выполняй во **втором** окне терминала.',
      commands: `
node server.mjs
`,
      expected: 'Слушаю http://localhost:3000',
      hints: [
        '`EADDRINUSE` — порт 3000 занят другим процессом: останови его или поменяй порт в `listen` и в командах ниже.',
        '`SyntaxError: Cannot use import statement` — файл назван `.js`, а не `.mjs`.',
      ],
    },
    {
      title: 'Запрос к /health',
      text: 'Флаг `-i` показывает статус и заголовки ответа — то, что не видно во вкладке браузера.',
      commands: `
curl -i http://localhost:3000/health
`,
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод `curl -i`:',
        rules: [
          { re: '^HTTP/[\\d.]+ 200', fail: 'Нет строки статуса `HTTP/1.1 200` — точно ли запущен `curl` с флагом `-i`?' },
          { re: '^content-type: application/json', fail: 'Нет заголовка `content-type: application/json`.' },
          { re: '\\{"ok":true\\}', fail: 'В теле нет `{"ok":true}`.' },
        ],
        reject: [{ re: 'Connection refused|Failed to connect', fail: 'Сервер не отвечает — он запущен в другом терминале?' }],
        sample: `
HTTP/1.1 200 OK
content-type: application/json
Date: Sun, 01 Nov 2026 09:00:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"ok":true}
`,
      },
    },
    {
      title: 'Невалидное тело',
      text: 'Отправь пользователя с пустым именем. Сервер должен ответить `422` и сказать, какое поле не прошло проверку.',
      commands: `
curl -i -X POST -H 'content-type: application/json' -d '{"name":""}' http://localhost:3000/users
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: '^HTTP/[\\d.]+ 422', fail: 'Ожидался статус `422`.' },
          { re: '"fields":\\{"name"', fail: 'В теле ответа нет `fields.name` — клиент не узнает, что исправить.' },
        ],
        sample: `
HTTP/1.1 422 Unprocessable Entity
content-type: application/json
Date: Sun, 01 Nov 2026 09:00:13 GMT
Connection: keep-alive
Keep-Alive: timeout=5
Transfer-Encoding: chunked

{"error":{"code":"invalid","fields":{"name":"обязательное поле"}}}
`,
      },
      hints: [
        'В PowerShell одинарные кавычки внутри JSON ломаются: запусти команду в Git Bash или WSL, либо замени `-d` на `--data-raw "{\\"name\\":\\"\\"}"`.',
        'Получил `400` — сервер не разобрал JSON: проверь кавычки в `-d`.',
      ],
    },
    {
      title: 'Проверь остальные ветки',
      text: 'Попробуй корректное имя, сломанный JSON и несуществующий путь. В терминале сервера появляется строка на каждый запрос — это и есть простейший лог.',
      commands: `
curl -i -X POST -H 'content-type: application/json' -d '{"name":"Ада"}' http://localhost:3000/users
curl -i -X POST -d '{oops' http://localhost:3000/users
curl -i http://localhost:3000/nope
`,
      expected: `
HTTP/1.1 201 Created … {"id":1,"name":"Ада"}
HTTP/1.1 400 Bad Request … {"error":{"code":"bad_json"}}
HTTP/1.1 404 Not Found … {"error":{"code":"not_found"}}
`,
      check: {
        type: 'question',
        question: 'Убери `return` перед `json(res, 200, …)` в ветке `/health` и перезапусти сервер. Что вернёт `curl -i /health`?',
        options: [
          {
            text: '`200`, а сервер упадёт с `ERR_HTTP_HEADERS_SENT`',
            correct: true,
            explain: 'Код идёт дальше и доходит до `json(res, 404, …)`: заголовки уже отправлены, `writeHead` бросает исключение. `catch` вызывает `json` ещё раз — и это исключение уже никто не ловит, асинхронный обработчик отклоняется, процесс падает. Ровно та ошибка «ответили дважды» из раздела про middleware.',
          },
          { text: '`404` — сработает последняя строка', explain: 'Первый ответ уже ушёл клиенту, второй отправить нельзя.' },
          { text: 'Запрос повиснет до тайм-аута', explain: 'Висит, когда ответа нет вовсе; здесь ответов два.' },
        ],
      },
    },
  ],
  cleanup: `
# в терминале сервера: Ctrl+C
rm server.mjs
`,
});
