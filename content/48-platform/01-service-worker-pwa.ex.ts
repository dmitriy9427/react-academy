import { exercise, quiz } from '../../src/data/types';

export const lifecycleQuiz = quiz({
  id: 'pl-sw-lifecycle-quiz',
  level: 'M',
  question: 'Вы выкатили новую версию Service Worker, но пользователи с открытой вкладкой ещё видят старое приложение. Почему и что делать? (несколько ответов)',
  options: [
    { text: 'Новый воркер установился, но ждёт (`waiting`): пока открыты вкладки под старым воркером, он не активируется', correct: true, explain: 'Это сделано намеренно: две версии не должны управлять одной страницей одновременно.' },
    { text: 'Показать пользователю «Доступна новая версия — обновить» и по клику отправить воркеру сообщение `SKIP_WAITING`, затем перезагрузить страницу', correct: true, explain: 'Так обновление под контролем пользователя: он не потеряет несохранённые данные.' },
    { text: 'Вызвать `skipWaiting()` безусловно в `install` — это всегда безопасно', explain: 'Новый воркер возьмёт под управление страницу, загруженную старым кодом: файлы и кэши могут не совпасть по версии. Нужна осознанность.' },
    { text: 'Дело в браузерном кэше: у файла `sw.js` должен быть длинный `max-age`, тогда он обновится быстрее', explain: 'Наоборот: `sw.js` отдают без долгого кэша (`no-cache`), иначе браузер долго не заметит новую версию.' },
  ],
});

export const strategyQuiz = quiz({
  id: 'pl-sw-strategy-quiz',
  level: 'J',
  question: 'Какую стратегию кэширования выбрать для: (а) хешированных файлов сборки `app.3f9a1c.js`, (б) ленты новостей, (в) аватарок, которые меняются редко и чуть устаревшие значения допустимы?',
  options: [
    { text: '(а) cache-first, (б) network-first, (в) stale-while-revalidate', correct: true, explain: 'Имя файла меняется при изменении содержимого — кэш безопасен навсегда; лента должна быть свежей, но офлайн — из кэша; аватарка показывается сразу и обновляется в фоне.' },
    { text: '(а) network-first, (б) cache-first, (в) network-first', explain: 'Хешированный файл незачем каждый раз спрашивать у сети, а ленту из кэша без проверки будут видеть устаревшей.' },
    { text: 'Для всего — cache-first: так быстрее всего', explain: 'Быстро, но лента и данные устареют, а исправленный баг не дойдёт до пользователя.' },
    { text: 'Для всего — network-only: тогда SW не нужен вовсе', explain: 'Без кэша теряется смысл офлайн-режима и ускорения повторных визитов.' },
  ],
});

export const staleExercise = exercise({
  id: 'pl-stale-cache-names',
  title: 'Какие кэши удалить при активации',
  level: 'J',
  starter: `
// В событии activate воркер удаляет кэши старых версий приложения.
// staleCacheNames(allNames, currentNames, prefix) -> имена кэшей, которые нужно удалить:
//   только те, что начинаются с prefix (чужие кэши — других приложений на том же домене — трогать нельзя)
//   и не входят в currentNames. Порядок — как в allNames.
function staleCacheNames(allNames, currentNames, prefix) {
  return [];
}
`,
  solution: `
function staleCacheNames(allNames, currentNames, prefix) {
  return allNames.filter((name) => name.startsWith(prefix) && !currentNames.includes(name));
}
`,
  tests: `
it('удаляет старые версии своего приложения', () => {
  expect(staleCacheNames(['app-v1', 'app-v2', 'app-v3'], ['app-v3'], 'app-')).toEqual(['app-v1', 'app-v2']);
});

it('не трогает чужие кэши', () => {
  expect(staleCacheNames(['app-v1', 'other-v1', 'workbox-precache'], ['app-v2'], 'app-')).toEqual(['app-v1']);
});

it('текущие кэши сохраняются, их может быть несколько', () => {
  expect(staleCacheNames(['app-static-v2', 'app-pages-v2', 'app-static-v1'], ['app-static-v2', 'app-pages-v2'], 'app-')).toEqual(['app-static-v1']);
});

it('нечего удалять — пустой список', () => {
  expect(staleCacheNames([], ['app-v1'], 'app-')).toEqual([]);
  expect(staleCacheNames(['app-v1'], ['app-v1'], 'app-')).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем версии кэшей', text: 'Имя кэша содержит версию (`app-v3`). Новый воркер кладёт файлы в новый кэш, а старый оставляет, пока работают вкладки на старой версии. Когда новый воркер активируется, старые кэши больше не нужны.' },
      { title: 'Что удалять', text: 'В `activate` перебирают `caches.keys()` и удаляют всё «своё» старое. Условие «своё» — префикс: на одном домене могут жить другие воркеры и библиотеки (Workbox), и чужие кэши удалять нельзя.', code: `allNames.filter((n) => n.startsWith(prefix) && !currentNames.includes(n))` },
      { title: 'Где вызывается', text: 'Внутри `event.waitUntil(...)`: пока обещание не завершится, браузер не считает активацию законченной.' },
    ],
    mistakes: [
      'Удалять все кэши, кроме текущего: сломаются другие воркеры на том же домене.',
      'Забыть удалять старые версии: хранилище растёт, а квота ограничена.',
      'Не обернуть очистку в `event.waitUntil`: браузер может остановить воркер раньше, чем кэши удалятся.',
    ],
  },
  hints: [
    'Нужен фильтр по двум условиям.',
    '`name.startsWith(prefix)` — своё; `!currentNames.includes(name)` — не текущее.',
  ],
});

export const pickExercise = exercise({
  id: 'pl-pick-strategy',
  title: 'Выбор стратегии по запросу',
  level: 'M',
  starter: `
// Маршрутизация в Service Worker: по запросу выбираем стратегию.
// pickStrategy(routes, request) -> 'cache-first' | 'network-first' | 'stale-while-revalidate' | 'network-only'
//   routes — [{ test: RegExp, strategy }] — проверяются по порядку, побеждает первый подошедший по request.url;
//   request — { url, method, mode?: 'navigate' }.
//   • запросы не GET — всегда 'network-only' (POST/PUT нельзя кэшировать), даже если маршрут подошёл;
//   • если ни один маршрут не подошёл: навигация (mode === 'navigate') -> 'network-first', остальное -> 'stale-while-revalidate';
//   • URL с путём, начинающимся на /api/auth, всегда 'network-only' (приватные данные), раньше маршрутов.
function pickStrategy(routes, request) {
  return 'network-first';
}
`,
  solution: `
function pickStrategy(routes, request) {
  if (request.method !== 'GET') return 'network-only';
  const path = new URL(request.url, 'https://app.test').pathname;
  if (path.startsWith('/api/auth')) return 'network-only';
  const route = routes.find((r) => r.test.test(request.url));
  if (route) return route.strategy;
  return request.mode === 'navigate' ? 'network-first' : 'stale-while-revalidate';
}
`,
  tests: `
const routes = [
  { test: /\\/assets\\/.*\\.[0-9a-f]{6,}\\.(js|css)$/, strategy: 'cache-first' },
  { test: /\\/api\\/feed/, strategy: 'network-first' },
  { test: /\\.(png|jpg|svg)$/, strategy: 'stale-while-revalidate' },
];
const get = (url, extra = {}) => ({ url, method: 'GET', ...extra });

it('первый подошедший маршрут побеждает', () => {
  expect(pickStrategy(routes, get('https://app.test/assets/main.3f9a1c.js'))).toBe('cache-first');
  expect(pickStrategy(routes, get('https://app.test/api/feed?page=2'))).toBe('network-first');
  expect(pickStrategy(routes, get('https://app.test/img/logo.png'))).toBe('stale-while-revalidate');
});

it('не GET — всегда сеть', () => {
  expect(pickStrategy(routes, { url: 'https://app.test/api/feed', method: 'POST' })).toBe('network-only');
  expect(pickStrategy(routes, { url: 'https://app.test/img/a.png', method: 'DELETE' })).toBe('network-only');
});

it('/api/auth не кэшируется, даже если маршрут подошёл', () => {
  const wide = [{ test: /\\/api\\//, strategy: 'cache-first' }];
  expect(pickStrategy(wide, get('https://app.test/api/auth/session'))).toBe('network-only');
  expect(pickStrategy(wide, get('https://app.test/api/users'))).toBe('cache-first');
});

it('без совпадений: навигация — network-first, остальное — stale-while-revalidate', () => {
  expect(pickStrategy(routes, get('https://app.test/about', { mode: 'navigate' }))).toBe('network-first');
  expect(pickStrategy(routes, get('https://app.test/fonts/inter.woff2'))).toBe('stale-while-revalidate');
});

it('пустой список маршрутов', () => {
  expect(pickStrategy([], get('https://app.test/x', { mode: 'navigate' }))).toBe('network-first');
});
`,
  walkthrough: {
    steps: [
      { title: 'Маршрутизатор запросов', text: 'Обработчик `fetch` в воркере получает **все** запросы страницы. Для каждого нужно решить: кэш или сеть, и в каком порядке. Эту роль играет маршрутизатор: список «шаблон → стратегия» (так устроен `registerRoute` в Workbox).' },
      { title: 'Правила безопасности — раньше маршрутов', text: 'Запись (`POST`, `PUT`, `DELETE`) не кэшируют: ответ на неё не заменяет ресурс. Приватные адреса (авторизация, платежи) тоже лучше жёстко исключить, чтобы широкий маршрут их случайно не захватил.', code: `if (request.method !== 'GET') return 'network-only';` },
      { title: 'Значения по умолчанию', text: 'Для страницы (навигации) разумно «сеть, при отказе — кэш»: пользователь видит свежую версию, но офлайн что-то откроется. Для прочего — «из кэша и обновить в фоне».' },
    ],
    mistakes: [
      'Кэшировать POST-запросы: Cache API это запрещает, а логика ломается.',
      'Широкий маршрут вроде `/api/` с cache-first: пользователь видит чужие или устаревшие данные.',
      'Перепутать порядок маршрутов: более общий шаблон перед более точным «съедает» запросы.',
    ],
  },
  hints: [
    'Сначала отсеките не-GET и `/api/auth`.',
    '`routes.find(...)` по `r.test.test(request.url)`.',
    'Значение по умолчанию зависит от `request.mode`.',
  ],
});

export const handlerExercise = exercise({
  id: 'pl-fetch-handler',
  title: '🔧 createFetchHandler: три стратегии кэширования',
  level: 'S',
  starter: `
// Ядро обработчика fetch Service Worker без настоящих API. Подставные зависимости:
//   cache  = { get(url) -> Promise<response | undefined>, put(url, response) -> Promise };
//   network(url) -> Promise<response> (reject — сети нет); response = { status, body }.
// createFetchHandler({ routes, cache, network }) -> { handle(url), idle() }
//   routes — [{ test: RegExp, strategy }]; первый подошедший по url, иначе 'network-first'.
//   handle(url) -> Promise<{ status, body, source: 'cache' | 'network' }>:
//   • 'cache-first': есть в кэше — отдать из кэша (сеть не трогать); нет — сеть и сохранить;
//   • 'network-first': идти в сеть; при ошибке сети ИЛИ ответе со status >= 500 отдать кэш, если он есть;
//       кэша нет — при ошибке сети handle отклоняется (та же ошибка), ответ 5xx возвращается как есть;
//   • 'stale-while-revalidate': есть кэш — сразу отдать его, а обновление из сети идти в фоне
//       (ошибки фонового обновления игнорируются); нет кэша — как сеть с сохранением;
//   • в кэш кладутся ТОЛЬКО ответы со status 200 (без поля source);
//   idle() -> Promise, завершается, когда закончились все фоновые обновления.
function createFetchHandler({ routes, cache, network }) {
  return {
    handle: async () => ({ status: 200, body: '', source: 'network' }),
    idle: async () => {},
  };
}
`,
  solution: `
function createFetchHandler({ routes, cache, network }) {
  const background = new Set();

  async function fromNetwork(url) {
    const res = await network(url);
    if (res.status === 200) await cache.put(url, res);
    return { ...res, source: 'network' };
  }

  const fromCache = (cached) => ({ ...cached, source: 'cache' });

  async function handle(url) {
    const route = routes.find((r) => r.test.test(url));
    const strategy = route ? route.strategy : 'network-first';
    const cached = await cache.get(url);

    if (strategy === 'cache-first') {
      return cached ? fromCache(cached) : fromNetwork(url);
    }

    if (strategy === 'stale-while-revalidate') {
      if (!cached) return fromNetwork(url);
      const p = fromNetwork(url)
        .catch(() => {})
        .finally(() => background.delete(p));
      background.add(p);
      return fromCache(cached);
    }

    try {
      const res = await fromNetwork(url);
      if (res.status >= 500 && cached) return fromCache(cached);
      return res;
    } catch (error) {
      if (cached) return fromCache(cached);
      throw error;
    }
  }

  return {
    handle,
    idle: async () => {
      await Promise.all([...background]);
    },
  };
}
`,
  tests: `
function makeCache(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    get: async (url) => store.get(url),
    put: async (url, res) => { store.set(url, res); },
    store,
  };
}
function makeNetwork(responses) {
  const calls = [];
  const state = { offline: false };
  const fn = async (url) => {
    calls.push(url);
    if (state.offline) throw new Error('offline');
    return responses[url] ?? { status: 404, body: 'not found' };
  };
  fn.calls = calls;
  fn.state = state;
  return fn;
}
const routes = [
  { test: /\\.js$/, strategy: 'cache-first' },
  { test: /\\/avatar\\//, strategy: 'stale-while-revalidate' },
];

it('cache-first: попадание в кэш не ходит в сеть, промах — сохраняет ответ', async () => {
  const cache = makeCache({ '/a.js': { status: 200, body: 'cached' } });
  const net = makeNetwork({ '/b.js': { status: 200, body: 'fresh' } });
  const h = createFetchHandler({ routes, cache, network: net });
  expect(await h.handle('/a.js')).toEqual({ status: 200, body: 'cached', source: 'cache' });
  expect(net.calls).toEqual([]);
  expect(await h.handle('/b.js')).toEqual({ status: 200, body: 'fresh', source: 'network' });
  expect(cache.store.get('/b.js')).toEqual({ status: 200, body: 'fresh' });
});

it('network-first по умолчанию: свежий ответ из сети, кэш обновляется', async () => {
  const cache = makeCache({ '/feed': { status: 200, body: 'old' } });
  const net = makeNetwork({ '/feed': { status: 200, body: 'new' } });
  const h = createFetchHandler({ routes, cache, network: net });
  expect(await h.handle('/feed')).toEqual({ status: 200, body: 'new', source: 'network' });
  expect(cache.store.get('/feed').body).toBe('new');
});

it('network-first офлайн: отдаёт кэш; без кэша — ошибка', async () => {
  const cache = makeCache({ '/feed': { status: 200, body: 'old' } });
  const net = makeNetwork({});
  net.state.offline = true;
  const h = createFetchHandler({ routes, cache, network: net });
  expect(await h.handle('/feed')).toEqual({ status: 200, body: 'old', source: 'cache' });
  await expect(h.handle('/other')).rejects.toThrow('offline');
});

it('network-first: ответ 5xx заменяется кэшем, а без кэша возвращается как есть; не-200 не кэшируются', async () => {
  const cache = makeCache({ '/feed': { status: 200, body: 'old' } });
  const net = makeNetwork({ '/feed': { status: 503, body: 'down' }, '/new': { status: 500, body: 'boom' }, '/gone': { status: 404, body: 'nf' } });
  const h = createFetchHandler({ routes, cache, network: net });
  expect(await h.handle('/feed')).toEqual({ status: 200, body: 'old', source: 'cache' });
  expect(await h.handle('/new')).toEqual({ status: 500, body: 'boom', source: 'network' });
  expect((await h.handle('/gone')).status).toBe(404);
  expect(cache.store.has('/new')).toBe(false);
  expect(cache.store.has('/gone')).toBe(false);
  expect(cache.store.get('/feed').body).toBe('old');
});

it('stale-while-revalidate: сразу кэш, потом фоновое обновление', async () => {
  const cache = makeCache({ '/avatar/1': { status: 200, body: 'old-face' } });
  const net = makeNetwork({ '/avatar/1': { status: 200, body: 'new-face' } });
  const h = createFetchHandler({ routes, cache, network: net });
  expect(await h.handle('/avatar/1')).toEqual({ status: 200, body: 'old-face', source: 'cache' });
  await h.idle();
  expect(net.calls).toEqual(['/avatar/1']);
  expect(await h.handle('/avatar/1')).toMatchObject({ body: 'new-face', source: 'cache' });
  await h.idle();
});

it('stale-while-revalidate: без кэша ждёт сеть; сбой фонового обновления не ломает idle', async () => {
  const cache = makeCache();
  const net = makeNetwork({ '/avatar/2': { status: 200, body: 'face' } });
  const h = createFetchHandler({ routes, cache, network: net });
  expect(await h.handle('/avatar/2')).toEqual({ status: 200, body: 'face', source: 'network' });
  net.state.offline = true;
  expect(await h.handle('/avatar/2')).toMatchObject({ source: 'cache', body: 'face' });
  await expect(h.idle()).resolves.toBeUndefined();
});

it('idle() без фоновых задач завершается сразу', async () => {
  const h = createFetchHandler({ routes, cache: makeCache(), network: makeNetwork({}) });
  await expect(h.idle()).resolves.toBeUndefined();
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает fetch-обработчик', text: 'Каждый запрос страницы проходит через событие `fetch` воркера, где вызывается `event.respondWith(promise)`. Стратегия — это порядок обращений к `caches.match` и `fetch` и правила, что класть в кэш. Здесь `cache` и `network` — подставные, поэтому логику можно проверить без браузера.' },
      { title: 'Три порядка', text: '**cache-first** — «кэш, иначе сеть» (для неизменяемых файлов). **network-first** — «сеть, иначе кэш» (свежесть важнее). **stale-while-revalidate** — «кэш сразу, а в фоне обновить» (скорость и умеренная свежесть). Фоновое обновление нужно отслеживать (`waitUntil` в настоящем воркере), иначе браузер остановит воркер раньше.', code: `const p = fromNetwork(url).catch(() => {}).finally(() => background.delete(p));\nbackground.add(p);` },
      { title: 'Кэшировать только удачное', text: 'Ответ 404 или 500 в кэше превратит случайный сбой в постоянную ошибку. Поэтому `put` вызывается только для `status === 200`. А ответ 5xx при network-first — повод отдать кэш, если он есть.' },
      { title: 'Копии ответов', text: 'В настоящем Cache API ответ можно прочитать один раз — перед `cache.put` его клонируют (`response.clone()`). В модели мы возвращаем копию объекта с полем `source`, чтобы не менять хранимые данные.' },
    ],
    mistakes: [
      'Класть в кэш любые ответы, включая 404 и 500: ошибка «залипает».',
      'Запускать фоновое обновление без `waitUntil`: воркер останавливается, обновление не доходит до кэша.',
      'Читать тело ответа и класть в кэш тот же объект без `clone()`: «body already used».',
      'Применять cache-first к изменяемым данным: пользователь вечно видит старое.',
    ],
  },
  hints: [
    'Вынесите `fromNetwork(url)`: запрос, `put` только при 200, ответ с `source: \'network\'`.',
    'Для SWR храните обещание фонового обновления в `Set` и убирайте его в `finally`.',
    'Network-first: `try { ... } catch { кэш или повторный throw }`; 5xx при наличии кэша — отдать кэш.',
    '`idle()` — это `Promise.all` по фоновым обещаниям.',
  ],
});
