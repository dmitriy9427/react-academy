import { exercise, quiz } from '../../src/data/types';

export const retryQuiz = quiz({
  id: 'arch-api-retry-quiz',
  level: 'M',
  question: 'Какие запросы клиент вправе автоматически повторить после сетевой ошибки или ответа 503? (несколько ответов)',
  options: [
    { text: '`GET /products` — чтение ничего не меняет', correct: true, explain: 'GET безопасен и идемпотентен: повторить можно сколько угодно раз, результат тот же.' },
    { text: '`PUT /users/42` с полным новым профилем', correct: true, explain: 'PUT идемпотентен по определению: десять одинаковых PUT дают то же состояние, что один.' },
    { text: '`DELETE /cart/items/7`', correct: true, explain: 'Идемпотентен: после первого удаления состояние «товара нет». Повтор может вернуть 404 — это нормально, его стоит трактовать как успех.' },
    { text: '`POST /orders` — «создать заказ»', explain: 'Нет. Если запрос дошёл, а упал только ответ, повтор создаст второй заказ. Повторять POST можно лишь с ключом идемпотентности (`Idempotency-Key`), который сервер умеет дедуплицировать.' },
  ],
});

export const layerQuiz = quiz({
  id: 'arch-api-layer-quiz',
  level: 'S',
  question: 'Зачем нужен единый слой API (клиент) вместо вызовов `fetch` прямо в компонентах и хуках?',
  options: [
    { text: 'Базовый URL, заголовки авторизации, таймауты, ретраи и разбор ошибок настраиваются в одном месте, а компоненты получают уже нормализованный результат', correct: true, explain: 'Сквозные заботы живут в одном слое. Смена способа авторизации или политики ретраев — правка одного файла, а не сотни вызовов.' },
    { text: 'Потому что `fetch` в браузере не умеет отправлять JSON', explain: 'Умеет. Дело не в возможностях, а в том, что одинаковые решения не стоит повторять в каждом компоненте.' },
    { text: 'Чтобы UI не зависел от формы ответа сервера: на границе данные проверяются и приводятся к модели приложения', correct: true, explain: 'Сервер может поменять поле или прислать мусор. Если проверка на границе, падать будет один понятный адаптер, а не десять компонентов с `undefined`.' },
    { text: 'Чтобы можно было подменить транспорт в тестах (подставной `fetch`) и не ходить в сеть', correct: true, explain: 'Зависимость передаётся снаружи (см. DI в 45/01), поэтому тестировать ретраи и таймауты можно без сети и без реальных пауз.' },
  ],
});

export const normalizeError = exercise({
  id: 'arch-normalize-error',
  title: 'normalizeError: единый вид ошибки',
  level: 'M',
  starter: `
// Любой сбой запроса приводим к одному виду: { kind, message, retryable, status?, code? }.
// normalizeError(error):
//   - уже нормализованная ошибка (есть строковое поле kind) -> возвращается как есть;
//   - error.name === 'AbortError' (отмена)       -> { kind: 'aborted', message: 'Запрос отменён', retryable: false };
//   - TypeError (fetch не смог достучаться)      -> { kind: 'network', message: 'Нет соединения', retryable: true };
//   - SyntaxError (ответ не разобрался как JSON) -> { kind: 'parse', message: 'Некорректный ответ сервера', retryable: false };
//   - объект { status, body } (ответ с HTTP-ошибкой)
//       -> { kind: 'http', status, code: body?.code ?? null, message: body?.message ?? 'HTTP ' + status, retryable }
//     retryable = true для 5xx, 408 и 429; для остальных 4xx — false;
//   - всё остальное -> { kind: 'unknown', message: String(error?.message ?? error), retryable: false }.
function normalizeError(error) {
  return null;
}
`,
  solution: `
function normalizeError(error) {
  if (error && typeof error.kind === 'string') return error;
  if (error?.name === 'AbortError') return { kind: 'aborted', message: 'Запрос отменён', retryable: false };
  if (error instanceof TypeError) return { kind: 'network', message: 'Нет соединения', retryable: true };
  if (error instanceof SyntaxError) return { kind: 'parse', message: 'Некорректный ответ сервера', retryable: false };
  if (error && typeof error.status === 'number') {
    const { status, body } = error;
    return {
      kind: 'http',
      status,
      code: body?.code ?? null,
      message: body?.message ?? 'HTTP ' + status,
      retryable: status >= 500 || status === 408 || status === 429,
    };
  }
  return { kind: 'unknown', message: String(error?.message ?? error), retryable: false };
}
`,
  tests: `
it('отмена', () => {
  const abort = Object.assign(new Error('The user aborted'), { name: 'AbortError' });
  expect(normalizeError(abort)).toEqual({ kind: 'aborted', message: 'Запрос отменён', retryable: false });
});

it('сеть: TypeError из fetch можно повторять', () => {
  expect(normalizeError(new TypeError('Failed to fetch'))).toEqual({ kind: 'network', message: 'Нет соединения', retryable: true });
});

it('разбор JSON: SyntaxError не повторяем', () => {
  expect(normalizeError(new SyntaxError('Unexpected token')))
    .toEqual({ kind: 'parse', message: 'Некорректный ответ сервера', retryable: false });
});

it('HTTP: сообщение и код берутся из тела, иначе — по статусу', () => {
  expect(normalizeError({ status: 422, body: { code: 'invalid_email', message: 'Неверный email' } }))
    .toEqual({ kind: 'http', status: 422, code: 'invalid_email', message: 'Неверный email', retryable: false });
  expect(normalizeError({ status: 500, body: null }))
    .toEqual({ kind: 'http', status: 500, code: null, message: 'HTTP 500', retryable: true });
});

it('какие статусы повторяемы', () => {
  for (const s of [500, 502, 503, 504, 408, 429]) expect(normalizeError({ status: s }).retryable).toBe(true);
  for (const s of [400, 401, 403, 404, 409, 422]) expect(normalizeError({ status: s }).retryable).toBe(false);
});

it('нормализованная ошибка проходит насквозь', () => {
  const e = { kind: 'timeout', message: 'Таймаут', retryable: true };
  expect(normalizeError(e)).toBe(e);
});

it('неизвестное', () => {
  expect(normalizeError(new Error('boom'))).toEqual({ kind: 'unknown', message: 'boom', retryable: false });
  expect(normalizeError('oops')).toEqual({ kind: 'unknown', message: 'oops', retryable: false });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Источников сбоя много: `fetch` бросает `TypeError`, при отмене — `AbortError`, `res.json()` — `SyntaxError`, а сервер отвечает 4xx/5xx без всякого исключения. Если каждый компонент разбирается с этим сам, получаются десятки разных `catch`. Один нормализатор даёт всему приложению один вид: `kind` — что случилось, `retryable` — можно ли повторить.' },
      { title: 'Порядок проверок', text: 'Сначала «уже нормализовано» (чтобы функция была идемпотентной и не затирала `timeout`), потом по имени (`AbortError` — это `DOMException`, не всегда `instanceof Error`), затем по классу, затем по форме `{ status }`.', code: `if (error?.name === 'AbortError') return { kind: 'aborted', ... };` },
      { title: 'Что повторять', text: 'Сеть и 5xx — сбой временный, 408 и 429 — «подождите и повторите». Остальные 4xx — ошибка запроса: повтор того же самого даст тот же отказ, поэтому `retryable: false`.', code: `retryable: status >= 500 || status === 408 || status === 429` },
    ],
    mistakes: [
      'Помечать все 4xx как повторяемые: бесконечные повторы заведомо неверного запроса.',
      'Проверять `instanceof Error` для отмены: `DOMException` может им не быть — надёжнее смотреть на `name`.',
      'Терять тело ошибки: сообщение сервера («Неверный email») нужно пользователю.',
      'Бросать в UI «сырой» `TypeError: Failed to fetch` вместо понятной ошибки.',
    ],
  },
  hints: [
    'Порядок: `kind` → `name === "AbortError"` → `instanceof TypeError/SyntaxError` → `typeof status === "number"` → остальное.',
    'Для HTTP: `body?.message ?? "HTTP " + status`.',
    '`retryable` для HTTP: `status >= 500 || status === 408 || status === 429`.',
  ],
});

export const createClient = exercise({
  id: 'arch-create-client',
  title: '🔧 createClient: ретраи, таймаут и отмена',
  level: 'S',
  starter: `
// createClient({ fetch, sleep, setTimer, retries = 2, base = 100, max = 1000, timeout = 0 }) -> { request }
//   fetch(url, { method, headers, body, signal }) -> Promise<{ ok, status, json() }> — подставная «сеть»;
//   sleep(ms) -> Promise — ожидание между ретраями; setTimer(fn, ms) -> cancel() — таймер таймаута.
// request(path, { method = 'GET', body, signal } = {}) -> Promise<данные ответа> или reject нормализованной ошибкой.
// Правила:
//   - body (если есть) уходит как JSON.stringify(body) с заголовком 'content-type': 'application/json';
//   - ответ !ok -> ошибка normalizeError({ status, body: await res.json() или null, если не разобрался });
//   - любой сбой проходит через normalizeError (она уже написана ниже);
//   - ретраи: только для GET, HEAD, PUT, DELETE, OPTIONS и только если ошибка retryable;
//     всего до retries повторов; перед n-м повтором (n с 0) sleep(min(max, base * 2 ** n));
//   - timeout > 0: на каждую попытку ставится setTimer(…, timeout); по сроку попытка отменяется внутренним
//     AbortController и даёт ошибку { kind: 'timeout', message: 'Таймаут', retryable: true } (её можно повторять);
//     таймер обязательно снимается (cancel), когда попытка завершилась;
//   - signal пользователя: уже отменён -> fetch не вызывается, ошибка 'aborted'; отмена во время попытки
//     пробрасывается в fetch, ошибка 'aborted' не повторяется и без sleep.
function normalizeError(error) {
  if (error && typeof error.kind === 'string') return error;
  if (error?.name === 'AbortError') return { kind: 'aborted', message: 'Запрос отменён', retryable: false };
  if (error instanceof TypeError) return { kind: 'network', message: 'Нет соединения', retryable: true };
  if (error instanceof SyntaxError) return { kind: 'parse', message: 'Некорректный ответ сервера', retryable: false };
  if (error && typeof error.status === 'number') {
    const { status, body } = error;
    return {
      kind: 'http', status, code: body?.code ?? null, message: body?.message ?? 'HTTP ' + status,
      retryable: status >= 500 || status === 408 || status === 429,
    };
  }
  return { kind: 'unknown', message: String(error?.message ?? error), retryable: false };
}

function createClient({ fetch, sleep, setTimer, retries = 2, base = 100, max = 1000, timeout = 0 }) {
  async function request(path, { method = 'GET', body, signal } = {}) {
    return undefined;
  }
  return { request };
}
`,
  solution: `
function normalizeError(error) {
  if (error && typeof error.kind === 'string') return error;
  if (error?.name === 'AbortError') return { kind: 'aborted', message: 'Запрос отменён', retryable: false };
  if (error instanceof TypeError) return { kind: 'network', message: 'Нет соединения', retryable: true };
  if (error instanceof SyntaxError) return { kind: 'parse', message: 'Некорректный ответ сервера', retryable: false };
  if (error && typeof error.status === 'number') {
    const { status, body } = error;
    return {
      kind: 'http', status, code: body?.code ?? null, message: body?.message ?? 'HTTP ' + status,
      retryable: status >= 500 || status === 408 || status === 429,
    };
  }
  return { kind: 'unknown', message: String(error?.message ?? error), retryable: false };
}

const IDEMPOTENT = ['GET', 'HEAD', 'PUT', 'DELETE', 'OPTIONS'];

function createClient({ fetch, sleep, setTimer, retries = 2, base = 100, max = 1000, timeout = 0 }) {
  async function attempt(path, init, signal) {
    const ctrl = new AbortController();
    let timedOut = false;
    const onAbort = () => ctrl.abort();
    signal?.addEventListener('abort', onAbort);
    const cancel = timeout > 0
      ? setTimer(() => { timedOut = true; ctrl.abort(); }, timeout)
      : () => {};
    try {
      const res = await fetch(path, { ...init, signal: ctrl.signal });
      if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw { status: res.status, body: errBody };
      }
      return await res.json();
    } catch (e) {
      if (timedOut) throw { kind: 'timeout', message: 'Таймаут', retryable: true };
      throw normalizeError(e);
    } finally {
      cancel();
      signal?.removeEventListener('abort', onAbort);
    }
  }

  async function request(path, { method = 'GET', body, signal } = {}) {
    const init = { method };
    if (body !== undefined) {
      init.body = JSON.stringify(body);
      init.headers = { 'content-type': 'application/json' };
    }
    for (let n = 0; ; n++) {
      if (signal?.aborted) throw normalizeError({ name: 'AbortError' });
      try {
        return await attempt(path, init, signal);
      } catch (err) {
        const canRetry = err.retryable && IDEMPOTENT.includes(method) && n < retries;
        if (!canRetry) throw err;
        await sleep(Math.min(max, base * 2 ** n));
      }
    }
  }
  return { request };
}
`,
  tests: `
const tick = () => new Promise((r) => setTimeout(r, 0));
const ok = (data) => () => Promise.resolve({ ok: true, status: 200, json: async () => data });
const http = (status, body = null) => () => Promise.resolve({ ok: false, status, json: async () => body });
const down = () => () => Promise.reject(new TypeError('Failed to fetch'));
const garbage = () => () => Promise.resolve({ ok: true, status: 200, json: async () => { throw new SyntaxError('bad json'); } });
const hang = () => (init) => new Promise((_, reject) => {
  init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
});

function setup(script, extra = {}) {
  const calls = [];
  const sleeps = [];
  const timers = [];
  let cancelled = 0;
  const client = createClient({
    fetch: (url, init) => {
      calls.push({ url, init });
      const step = script[Math.min(calls.length - 1, script.length - 1)];
      return step(init);
    },
    sleep: (ms) => { sleeps.push(ms); return Promise.resolve(); },
    setTimer: (fn, ms) => { const t = { fn, ms, off: false }; timers.push(t); return () => { t.off = true; cancelled++; }; },
    ...extra,
  });
  return { client, calls, sleeps, timers, cancelled: () => cancelled };
}

const catchErr = (p) => p.then(() => null, (e) => e);

it('GET возвращает разобранный JSON', async () => {
  const s = setup([ok({ id: 1 })]);
  expect(await s.client.request('/users/1')).toEqual({ id: 1 });
  expect(s.calls[0].url).toBe('/users/1');
  expect(s.calls[0].init.method).toBe('GET');
});

it('body уходит как JSON с заголовком', async () => {
  const s = setup([ok({ id: 5 })]);
  await s.client.request('/users', { method: 'POST', body: { name: 'Аня' } });
  expect(s.calls[0].init.body).toBe('{"name":"Аня"}');
  expect(s.calls[0].init.headers['content-type']).toBe('application/json');
});

it('503, затем 200: повтор с паузой base', async () => {
  const s = setup([http(503), ok({ done: true })]);
  expect(await s.client.request('/data')).toEqual({ done: true });
  expect(s.calls.length).toBe(2);
  expect(s.sleeps).toEqual([100]);
});

it('пауза растёт вдвое до потолка max', async () => {
  const s = setup([http(500), http(500), http(500), ok(1)], { retries: 3, base: 100, max: 300 });
  expect(await s.client.request('/x')).toBe(1);
  expect(s.sleeps).toEqual([100, 200, 300]);
});

it('ретраи заканчиваются: возвращается последняя ошибка', async () => {
  const s = setup([http(503, { message: 'Занято' })]);
  const err = await catchErr(s.client.request('/x'));
  expect(err).toMatchObject({ kind: 'http', status: 503, message: 'Занято' });
  expect(s.calls.length).toBe(3);
  expect(s.sleeps).toEqual([100, 200]);
});

it('4xx не повторяется', async () => {
  const s = setup([http(404), ok(1)]);
  const err = await catchErr(s.client.request('/x'));
  expect(err).toMatchObject({ kind: 'http', status: 404 });
  expect(s.calls.length).toBe(1);
  expect(s.sleeps).toEqual([]);
});

it('POST не повторяется, PUT и DELETE повторяются', async () => {
  const post = setup([http(503), ok(1)]);
  expect(await catchErr(post.client.request('/orders', { method: 'POST', body: {} }))).toMatchObject({ status: 503 });
  expect(post.calls.length).toBe(1);
  for (const method of ['PUT', 'DELETE']) {
    const s = setup([down(), ok(1)]);
    expect(await s.client.request('/x', { method })).toBe(1);
    expect(s.calls.length).toBe(2);
  }
});

it('сетевой сбой повторяется, кривой JSON — нет', async () => {
  const net = setup([down(), ok({ a: 1 })]);
  expect(await net.client.request('/x')).toEqual({ a: 1 });
  const bad = setup([garbage(), ok(1)]);
  expect(await catchErr(bad.client.request('/x'))).toMatchObject({ kind: 'parse' });
  expect(bad.calls.length).toBe(1);
});

it('таймаут: попытка отменяется и даёт ошибку timeout', async () => {
  const s = setup([hang()], { retries: 0, timeout: 500 });
  const p = catchErr(s.client.request('/slow'));
  await tick();
  expect(s.timers.length).toBe(1);
  expect(s.timers[0].ms).toBe(500);
  s.timers[0].fn();
  expect(await p).toMatchObject({ kind: 'timeout', retryable: true });
});

it('таймаут можно повторить, у каждой попытки свой таймер', async () => {
  const s = setup([hang(), ok('fast')], { retries: 1, timeout: 500 });
  const p = s.client.request('/slow');
  await tick();
  s.timers[0].fn();
  expect(await p).toBe('fast');
  expect(s.timers.length).toBe(2);
  expect(s.calls.length).toBe(2);
});

it('таймер снимается после завершения попытки', async () => {
  const s = setup([ok(1)], { timeout: 500 });
  await s.client.request('/x');
  expect(s.timers.length).toBe(1);
  expect(s.timers[0].off).toBe(true);
});

it('отмена пользователем: aborted, без повторов и пауз', async () => {
  const s = setup([hang(), ok(1)]);
  const ctrl = new AbortController();
  const p = catchErr(s.client.request('/x', { signal: ctrl.signal }));
  await tick();
  ctrl.abort();
  expect(await p).toMatchObject({ kind: 'aborted', retryable: false });
  expect(s.calls.length).toBe(1);
  expect(s.sleeps).toEqual([]);
});

it('уже отменённый signal: fetch не вызывается', async () => {
  const s = setup([ok(1)]);
  const ctrl = new AbortController();
  ctrl.abort();
  expect(await catchErr(s.client.request('/x', { signal: ctrl.signal }))).toMatchObject({ kind: 'aborted' });
  expect(s.calls.length).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Одна попытка', text: 'Выносим в функцию `attempt` одну попытку: свой `AbortController`, таймер таймаута, вызов `fetch`, разбор ответа. Любой сбой превращается в нормализованную ошибку. Что отличает таймаут от отмены пользователем — флаг `timedOut`: оба вызывают `abort()`, но по-разному трактуются.', code: `const cancel = timeout > 0 ? setTimer(() => { timedOut = true; ctrl.abort(); }, timeout) : () => {};` },
      { title: 'Пробрасываем отмену', text: 'Сигнал пользователя подписываем на внутренний контроллер: `signal.addEventListener("abort", ...)`. Так в `fetch` уходит один сигнал, который срабатывает и по таймеру, и по отмене. Слушатель и таймер снимаем в `finally`, иначе будут утечки.', code: `finally { cancel(); signal?.removeEventListener('abort', onAbort); }` },
      { title: 'Цикл ретраев', text: 'Повтор разрешён, если ошибка `retryable`, метод идемпотентен и попытки не кончились. Пауза перед n-м повтором — `min(max, base * 2 ** n)`. Проверка `signal.aborted` в начале каждой итерации не даёт стартовать новую попытку после отмены.', code: `const canRetry = err.retryable && IDEMPOTENT.includes(method) && n < retries;` },
      { title: 'Зачем подставные зависимости', text: '`fetch`, `sleep` и `setTimer` приходят снаружи, поэтому тест проверяет ретраи и таймауты мгновенно: пауза — просто запись в массив, таймер — функция, которую тест вызывает вручную. С реальным временем такие тесты были бы медленными и нестабильными.' },
    ],
    mistakes: [
      'Повторять POST: при потерянном ответе заказ создастся дважды.',
      'Ретраить сразу, без паузы и без потолка, — «шторм» повторов добивает упавший сервер.',
      'Не снимать таймер таймаута после успеха: он сработает позже и отменит чужую попытку или удержит память.',
      'Считать отмену пользователя ошибкой, которую надо повторить.',
      'Путать таймаут и отмену: пользователю нельзя показывать «Таймаут», когда он сам ушёл со страницы.',
    ],
  },
  hints: [
    'Отдельная `async function attempt(...)`: `try { ... } catch { ... } finally { cancel(); ... }`.',
    'Ответ с `!res.ok`: `throw { status: res.status, body: await res.json().catch(() => null) }`, дальше `normalizeError`.',
    'Цикл `for (let n = 0; ; n++)`: `try { return await attempt() } catch (err) { if (!canRetry) throw err; await sleep(...) }`.',
  ],
});

export const validateResponse = exercise({
  id: 'arch-validate-response',
  title: 'validate: проверка ответа на границе',
  level: 'M',
  starter: `
// Сервер — внешний мир: форме ответа нельзя доверять. validate(schema, value) -> { ok, data } или { ok: false, errors }.
// Схема: объект «поле -> описание». Описание:
//   'string' | 'number' | 'boolean'        — примитив;  с '?' на конце ('string?') поле необязательно (undefined допустим, null — нет);
//   ['тип']                                 — массив элементов этого типа (тип — строка или вложенная схема-объект);
//   { ... }                                 — вложенный объект (вложенная схема).
// Результат ok: data — копия значения только с полями из схемы (лишние поля отбрасываются).
// Ошибка: { path, expected, got }; path — 'user.tags[1]', корень схемы — пустой путь у самих полей ('name'),
//   got: 'null' | 'array' | 'undefined' | typeof значения. Собираем ВСЕ ошибки, а не первую.
// Не объект (null, массив, примитив) на месте объекта — одна ошибка с этим путём, expected: 'object'.
function validate(schema, value) {
  return { ok: true, data: value };
}
`,
  solution: `
const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

function check(desc, v, path, errors) {
  if (typeof desc === 'string') {
    const optional = desc.endsWith('?');
    const type = optional ? desc.slice(0, -1) : desc;
    if (v === undefined && optional) return undefined;
    if (typeOf(v) !== type) {
      errors.push({ path, expected: type, got: typeOf(v) });
      return undefined;
    }
    return v;
  }
  if (Array.isArray(desc)) {
    if (!Array.isArray(v)) {
      errors.push({ path, expected: 'array', got: typeOf(v) });
      return undefined;
    }
    return v.map((item, i) => check(desc[0], item, path + '[' + i + ']', errors));
  }
  if (typeOf(v) !== 'object') {
    errors.push({ path, expected: 'object', got: typeOf(v) });
    return undefined;
  }
  const out = {};
  for (const key of Object.keys(desc)) {
    const r = check(desc[key], v[key], path ? path + '.' + key : key, errors);
    if (r !== undefined) out[key] = r;
  }
  return out;
}

function validate(schema, value) {
  const errors = [];
  const data = check(schema, value, '', errors);
  return errors.length ? { ok: false, errors } : { ok: true, data };
}
`,
  tests: `
const userSchema = { id: 'number', name: 'string', email: 'string?', tags: ['string'], address: { city: 'string', zip: 'string?' } };

it('корректный ответ проходит, лишние поля отбрасываются', () => {
  const res = validate(userSchema, {
    id: 1, name: 'Аня', tags: ['a', 'b'], address: { city: 'Тбилиси', secret: 1 }, debug: true,
  });
  expect(res).toEqual({ ok: true, data: { id: 1, name: 'Аня', tags: ['a', 'b'], address: { city: 'Тбилиси' } } });
});

it('необязательное поле можно опустить, но null — нет', () => {
  const base = { id: 1, name: 'A', tags: [], address: { city: 'X' } };
  expect(validate(userSchema, base).ok).toBe(true);
  expect(validate(userSchema, { ...base, email: 'a@b.c' }).data.email).toBe('a@b.c');
  expect(validate(userSchema, { ...base, email: null }).errors).toEqual([{ path: 'email', expected: 'string', got: 'null' }]);
});

it('неверный тип и отсутствие обязательного поля', () => {
  const res = validate(userSchema, { id: '1', tags: [], address: { city: 'X' } });
  expect(res.ok).toBe(false);
  expect(res.errors).toEqual([
    { path: 'id', expected: 'number', got: 'string' },
    { path: 'name', expected: 'string', got: 'undefined' },
  ]);
});

it('путь к элементам массива и вложенным полям', () => {
  const res = validate(userSchema, { id: 1, name: 'A', tags: ['ok', 7], address: { city: 5 } });
  expect(res.errors).toEqual([
    { path: 'tags[1]', expected: 'string', got: 'number' },
    { path: 'address.city', expected: 'string', got: 'number' },
  ]);
});

it('массив вместо объекта и объект вместо массива', () => {
  expect(validate({ items: [{ id: 'number' }] }, { items: { id: 1 } }).errors)
    .toEqual([{ path: 'items', expected: 'array', got: 'object' }]);
  expect(validate({ a: { b: 'string' } }, { a: [] }).errors)
    .toEqual([{ path: 'a', expected: 'object', got: 'array' }]);
});

it('массив вложенных объектов', () => {
  const schema = { users: [{ id: 'number', name: 'string' }] };
  const res = validate(schema, { users: [{ id: 1, name: 'A', x: 1 }, { id: 'z', name: 'B' }] });
  expect(res.errors).toEqual([{ path: 'users[1].id', expected: 'number', got: 'string' }]);
  expect(validate(schema, { users: [{ id: 1, name: 'A', x: 1 }] }).data).toEqual({ users: [{ id: 1, name: 'A' }] });
});

it('корень не объект', () => {
  expect(validate({ a: 'string' }, null).errors).toEqual([{ path: '', expected: 'object', got: 'null' }]);
  expect(validate({ a: 'string' }, 'text').errors).toEqual([{ path: '', expected: 'object', got: 'string' }]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'TypeScript-типы существуют только при сборке: `const user: User = await res.json()` ничего не проверяет. Если сервер прислал `name: null`, упадёт где-то далеко от границы, и причину искать долго. Проверка на границе (в слое API) превращает «странный `undefined` в карточке» в понятную ошибку «`user.name`: ожидалась строка».' },
      { title: 'Рекурсивная проверка', text: 'Одна функция `check(описание, значение, путь, errors)` разбирает три вида описаний — строка, массив, объект — и вызывает себя для вложенных. Путь собирается по пути: `address.city`, `tags[1]`.', code: `check(desc[key], v[key], path ? path + '.' + key : key, errors)` },
      { title: 'Собираем все ошибки', text: 'Ошибки накапливаются в общем массиве, проверка не останавливается на первой. Для разработчика один отчёт со всеми проблемами полезнее, чем цикл «исправил — упало на следующем».' },
      { title: 'Лишние поля', text: 'Результат собирается заново только из полей схемы. Так «мусорные» поля сервера не просачиваются в приложение, а контракт данных явный. В промышленном коде это делают Zod, Valibot, ArkType: схема даёт и проверку, и тип TypeScript.' },
    ],
    mistakes: [
      'Доверять `res.json()` и надеяться на тип: проверка есть только в рантайме.',
      'Останавливаться на первой ошибке: придётся чинить по одной.',
      'Путать `null` и `undefined`: необязательное поле допускает отсутствие, но не `null`.',
      'Использовать `typeof` для массивов и `null`: оба дают `"object"` — нужны отдельные ветки.',
    ],
  },
  hints: [
    'Вспомогательная `typeOf(v)`: `null` → `"null"`, массив → `"array"`, иначе `typeof`.',
    'Один рекурсивный `check(desc, v, path, errors)` с тремя ветками: строка, массив `[…]`, объект.',
    'Для массива путь элемента — `path + "[" + i + "]"`, для поля — `path ? path + "." + key : key`.',
  ],
});
