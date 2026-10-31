import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';
import { MSW_LITE } from './msw-lite';

export const mswLite = exercise({
  id: 'msw-from-scratch',
  title: '🔧 MSW с нуля',
  level: 'S+',
  starter: `
// Сделай мини-MSW, который перехватывает fetch.
//   http.get(path, resolver), http.post / put / delete — обработчики. path: '/api/users/:id'
//   resolver({ request, params }) → Response или Promise<Response>
//     request: { method, url, json() }  params: { id: '7' }
//   HttpResponse.json(data, { status }?) — Response с JSON; HttpResponse.error() — сетевая ошибка:
//     fetch должен отклониться с TypeError('Failed to fetch')
//   setupServer(...handlers) → {
//     listen({ onUnhandledRequest: 'error' | 'bypass' })  — подменить globalThis.fetch
//     use(...handlers)  — добавить обработчики В НАЧАЛО (перекрывают базовые)
//     resetHandlers()   — убрать всё, что добавил use
//     close()           — вернуть настоящий fetch
//   }
//   без обработчика: 'error' → reject Error('[MSW] Unhandled request: GET /path'); 'bypass' → настоящий fetch
//   url может быть абсолютным ('https://api.x/a?b=1') — сравнивается только путь
const HttpResponse = {
  json: (data) => new Response(JSON.stringify(data)),
  error: () => null,
};
const http = { get: (path, resolver) => ({ path, resolver }) };
function setupServer(...handlers) {
  return { listen() {}, use() {}, resetHandlers() {}, close() {} };
}
`,
  solution: MSW_LITE,
  tests: `
let server;
afterEach(() => server?.close());

it('перехватывает fetch, разбирает параметры пути', async () => {
  server = setupServer(http.get('/api/users/:id', ({ params }) => HttpResponse.json({ id: params.id, name: 'Ann' })));
  server.listen();
  const res = await fetch('/api/users/7');
  expect(res.status).toBe(200);
  expect(res.headers.get('Content-Type')).toBe('application/json');
  expect(await res.json()).toEqual({ id: '7', name: 'Ann' });
});
it('абсолютный URL и query-строка — сравнивается путь', async () => {
  server = setupServer(http.get('/search', () => HttpResponse.json([1])));
  server.listen();
  expect(await (await fetch('https://api.example.com/search?q=x')).json()).toEqual([1]);
});
it('метод и тело запроса', async () => {
  server = setupServer(
    http.get('/items', () => HttpResponse.json('get')),
    http.post('/items', async ({ request }) => HttpResponse.json({ got: await request.json() }, { status: 201 })),
  );
  server.listen();
  const res = await fetch('/items', { method: 'POST', body: JSON.stringify({ a: 1 }) });
  expect(res.status).toBe(201);
  expect(await res.json()).toEqual({ got: { a: 1 } });
});
it('use перекрывает, resetHandlers возвращает базовые', async () => {
  server = setupServer(http.get('/me', () => HttpResponse.json('base')));
  server.listen();
  server.use(http.get('/me', () => HttpResponse.json(null, { status: 500 })));
  expect((await fetch('/me')).status).toBe(500);
  server.resetHandlers();
  expect(await (await fetch('/me')).json()).toBe('base');
});
it('сетевая ошибка — отклонение fetch', async () => {
  server = setupServer(http.get('/down', () => HttpResponse.error()));
  server.listen();
  await expect(fetch('/down')).rejects.toThrow(TypeError);
});
it('необработанный запрос: error и bypass', async () => {
  const realFetch = globalThis.fetch;
  server = setupServer();
  server.listen({ onUnhandledRequest: 'error' });
  await expect(fetch('/nope')).rejects.toThrow('[MSW] Unhandled request: GET /nope');
  server.close();
  expect(globalThis.fetch).toBe(realFetch);

  const fake = vi.fn(async () => new Response('real'));
  vi.stubGlobal('fetch', fake);
  server = setupServer();
  server.listen({ onUnhandledRequest: 'bypass' });
  expect(await (await fetch('/passthrough')).text()).toBe('real');
  expect(fake).toHaveBeenCalledWith('/passthrough', {});
});
`,
  hints: [
    'listen запоминает `globalThis.fetch` и ставит свою функцию-перехватчик; close возвращает оригинал.',
    'Список обработчиков = `[...runtime, ...initial]` — то, что добавил use, проверяется первым.',
    'Путь: срежь протокол и хост, отбрось query. Сравни по сегментам: `:id` совпадает с любым сегментом и попадает в params.',
  ],
});

export const fetchProfileTests = exercise({
  id: 'msw-scenarios-tests',
  title: 'Сценарии сети через server.use',
  level: 'M',
  starter: `
// fetchProfile(id): GET /api/users/:id
//   200 → { id, name } (тело ответа)
//   404 → null
//   другие ошибки HTTP → throw Error('HTTP ' + status)
//   сетевая ошибка → пробрасывается (не глотать!)
//
// Сервер уже запущен (MSW из прошлой задачи, сбрасывается после каждого прогона).
// Опиши сценарии через server.use(http.get(...)) и проверь каждый.
async function testFetchProfile(fetchProfile) {
  server.use(http.get('/api/users/:id', ({ params }) => HttpResponse.json({ id: params.id, name: 'Ann' })));
  await fetchProfile('1');
}
`,
  solution: `
async function testFetchProfile(fetchProfile) {
  // успех — и URL, и разбор тела
  server.use(http.get('/api/users/:id', ({ params }) => HttpResponse.json({ id: params.id, name: 'Ann' })));
  expect(await fetchProfile('7')).toEqual({ id: '7', name: 'Ann' });

  // 404 → null
  server.use(http.get('/api/users/:id', () => HttpResponse.json({ message: 'not found' }, { status: 404 })));
  expect(await fetchProfile('7')).toBeNull();

  // 500 → ошибка с кодом
  server.use(http.get('/api/users/:id', () => HttpResponse.json({ message: 'oops' }, { status: 500 })));
  await expect(fetchProfile('7')).rejects.toThrow('HTTP 500');

  // сеть упала → ошибка доходит до вызывающего
  server.use(http.get('/api/users/:id', () => HttpResponse.error()));
  await expect(fetchProfile('7')).rejects.toThrow(TypeError);
}
`,
  tests: mutationTests({
    fn: 'testFetchProfile',
    setup: `${MSW_LITE}
const server = setupServer();
beforeEach(() => server.listen({ onUnhandledRequest: 'error' }));
afterEach(() => {
  server.resetHandlers();
  server.close();
});

const makeFetch = (bug = '') => async (id) => {
  let res;
  try {
    res = await fetch(bug === 'url' ? '/api/user/' + id : '/api/users/' + id);
  } catch (error) {
    if (bug === 'swallow') return null;
    throw error;
  }
  if (res.status === 404 && bug !== '404-error') return null;
  if (!res.ok && bug !== 'no-ok') throw new Error('HTTP ' + res.status);
  return bug === 'raw' ? res : res.json();
};
const viaThen = (id) =>
  fetch(\`/api/users/\${encodeURIComponent(id)}\`).then((res) => {
    if (res.ok) return res.json();
    if (res.status === 404) return null;
    throw new Error(\`HTTP \${res.status}\`);
  });
`,
    correct: [
      { name: 'async/await', impl: 'makeFetch()' },
      { name: 'then', impl: 'viaThen' },
    ],
    mutants: [
      { name: '404 считается ошибкой', impl: "makeFetch('404-error')" },
      { name: 'не проверяет res.ok', impl: "makeFetch('no-ok')" },
      { name: 'не тот URL', impl: "makeFetch('url')" },
      { name: 'возвращает Response вместо данных', impl: "makeFetch('raw')" },
      { name: 'глотает сетевую ошибку', impl: "makeFetch('swallow')" },
    ],
  }),
  hints: [
    'Четыре сценария: 200, 404, 500, сетевая ошибка. Каждый — свой `server.use(...)`: новые обработчики перекрывают старые.',
    'Ответ с кодом: `HttpResponse.json(body, { status: 500 })`. Сетевая ошибка: `HttpResponse.error()`.',
    'Мутант «не тот URL» ловится сам: обработчика для `/api/user/` нет, и MSW отклонит запрос как необработанный.',
  ],
});

export const mswQuiz = quiz({
  id: 'msw-vs-fetch-mock',
  question: 'Чем MSW лучше, чем `vi.stubGlobal("fetch", vi.fn().mockResolvedValue(...))`? (несколько ответов)',
  options: [
    { text: 'Тест не зависит от того, чем код ходит в сеть: fetch, axios, ky, Apollo — всё перехватывается одинаково', correct: true, explain: 'Мок fetch ломается, как только код переходит на axios (а тот в Node использует http, а не fetch).' },
    { text: 'Обработчики описывают API (метод + путь + ответ), а не вызовы функции — их можно переиспользовать в тестах, Storybook и в dev-режиме браузера', correct: true, explain: 'Один слой моков на весь проект — главная архитектурная выгода.' },
    { text: 'Проверяется настоящий код запроса: URL, метод, заголовки, разбор ответа и обработка статусов', correct: true, explain: 'Мок fetch пропускает ошибку в URL — вызов «вернул данные» при любом адресе.' },
    { text: 'MSW делает настоящие запросы к серверу, поэтому тесты точнее', explain: 'Нет: запросы перехватываются и не уходят в сеть. Настоящий сервер — это e2e.' },
  ],
});
