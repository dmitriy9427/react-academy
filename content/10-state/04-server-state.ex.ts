import { exercise, quiz } from '../../src/data/types';

export const queryClient = exercise({
  id: 'mini-query-client',
  title: 'QueryClient: кэш, дедупликация, staleTime, gcTime',
  level: 'S+',
  starter: `
// createQueryClient({ staleTime = 0, gcTime = 300_000 })
// - fetchQuery(key, fn): key — массив, хэш = JSON.stringify(key)
//     * данные свежие (Date.now() - updatedAt < staleTime) → вернуть из кэша, fn не вызывать
//     * запрос по этому ключу уже идёт → вернуть ТОТ ЖЕ промис (дедупликация)
//     * иначе вызвать fn(), сохранить данные и время; при ошибке — пробросить её, кэш не портить
// - getQueryData(key) → данные или undefined
// - setQueryData(key, updater | value) — updater получает старые данные; запись считается свежей
// - invalidateQueries(prefix) — все записи, чей ключ начинается с prefix, становятся устаревшими
// - observe(key) → unobserve. Запись без наблюдателей удаляется через gcTime;
//   новый наблюдатель отменяет удаление
function createQueryClient({ staleTime = 0, gcTime = 300_000 } = {}) {
  const cache = new Map();
  return {
    async fetchQuery(key, fn) {
      const data = await fn();
      cache.set(JSON.stringify(key), data);
      return data;
    },
    getQueryData: (key) => cache.get(JSON.stringify(key)),
    setQueryData() {},
    invalidateQueries() {},
    observe: () => () => {},
  };
}
`,
  solution: `
function createQueryClient({ staleTime = 0, gcTime = 300_000 } = {}) {
  const cache = new Map();
  const hash = (key) => JSON.stringify(key);

  function entry(key) {
    const h = hash(key);
    if (!cache.has(h)) {
      cache.set(h, { key, data: undefined, updatedAt: 0, hasData: false, promise: null, observers: 0, gcTimer: null });
    }
    return cache.get(h);
  }

  function scheduleGc(e) {
    clearTimeout(e.gcTimer);
    e.gcTimer = setTimeout(() => {
      if (e.observers === 0 && !e.promise) cache.delete(hash(e.key));
    }, gcTime);
  }

  return {
    fetchQuery(key, fn) {
      const e = entry(key);
      if (e.hasData && Date.now() - e.updatedAt < staleTime) return Promise.resolve(e.data);
      if (e.promise) return e.promise;
      e.promise = Promise.resolve()
        .then(fn)
        .then(
          (data) => {
            Object.assign(e, { data, hasData: true, updatedAt: Date.now(), promise: null });
            if (e.observers === 0) scheduleGc(e);
            return data;
          },
          (error) => {
            e.promise = null;
            throw error;
          },
        );
      return e.promise;
    },
    getQueryData: (key) => cache.get(hash(key))?.data,
    setQueryData(key, updater) {
      const e = entry(key);
      const data = typeof updater === 'function' ? updater(e.data) : updater;
      Object.assign(e, { data, hasData: true, updatedAt: Date.now() });
      if (e.observers === 0) scheduleGc(e);
    },
    invalidateQueries(prefix) {
      for (const e of cache.values()) {
        if (prefix.every((part, i) => JSON.stringify(e.key[i]) === JSON.stringify(part))) e.updatedAt = -Infinity;
      }
    },
    observe(key) {
      const e = entry(key);
      e.observers++;
      clearTimeout(e.gcTimer);
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        e.observers--;
        if (e.observers === 0) scheduleGc(e);
      };
    },
  };
}
`,
  tests: `
beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const user = (id) => vi.fn(async () => ({ id, name: 'Пользователь ' + id }));

it('дедупликация: одновременные запросы — один вызов', async () => {
  const client = createQueryClient();
  const fn = user(1);
  const [a, b] = await Promise.all([client.fetchQuery(['user', 1], fn), client.fetchQuery(['user', 1], fn)]);
  expect(fn).toHaveBeenCalledTimes(1);
  expect(a).toBe(b);
});
it('staleTime: свежие данные из кэша, устаревшие — новый запрос', async () => {
  const client = createQueryClient({ staleTime: 1000 });
  const fn = user(1);
  await client.fetchQuery(['user', 1], fn);
  vi.advanceTimersByTime(500);
  await client.fetchQuery(['user', 1], fn);
  expect(fn).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(600);
  await client.fetchQuery(['user', 1], fn);
  expect(fn).toHaveBeenCalledTimes(2);
});
it('staleTime 0 по умолчанию: каждый fetch идёт в сеть, но кэш отдаёт данные сразу', async () => {
  const client = createQueryClient();
  const fn = user(2);
  await client.fetchQuery(['user', 2], fn);
  expect(client.getQueryData(['user', 2])).toEqual({ id: 2, name: 'Пользователь 2' });
  await client.fetchQuery(['user', 2], fn);
  expect(fn).toHaveBeenCalledTimes(2);
});
it('ошибка пробрасывается и не портит кэш', async () => {
  const client = createQueryClient();
  await client.fetchQuery(['x'], async () => 'старое');
  await expect(client.fetchQuery(['x'], async () => { throw new Error('500'); })).rejects.toThrow('500');
  expect(client.getQueryData(['x'])).toBe('старое');
  await expect(client.fetchQuery(['x'], async () => 'новое')).resolves.toBe('новое');
});
it('invalidateQueries по префиксу', async () => {
  const client = createQueryClient({ staleTime: Infinity });
  const a = user(1);
  const b = user(2);
  const c = vi.fn(async () => ['заказ']);
  await client.fetchQuery(['user', 1], a);
  await client.fetchQuery(['user', 2], b);
  await client.fetchQuery(['orders'], c);
  client.invalidateQueries(['user']);
  await client.fetchQuery(['user', 1], a);
  await client.fetchQuery(['user', 2], b);
  await client.fetchQuery(['orders'], c);
  expect([a.mock.calls.length, b.mock.calls.length, c.mock.calls.length]).toEqual([2, 2, 1]);
});
it('setQueryData с функцией', async () => {
  const client = createQueryClient({ staleTime: 1000 });
  await client.fetchQuery(['todos'], async () => [1, 2]);
  client.setQueryData(['todos'], (old) => [...old, 3]);
  expect(client.getQueryData(['todos'])).toEqual([1, 2, 3]);
});
it('gcTime: без наблюдателей запись удаляется, наблюдатель отменяет удаление', async () => {
  const client = createQueryClient({ gcTime: 1000 });
  const unobserve = client.observe(['user', 1]);
  await client.fetchQuery(['user', 1], user(1));
  unobserve();
  vi.advanceTimersByTime(900);
  const again = client.observe(['user', 1]);
  vi.advanceTimersByTime(5000);
  expect(client.getQueryData(['user', 1])).toBeDefined();
  again();
  vi.advanceTimersByTime(1000);
  expect(client.getQueryData(['user', 1])).toBeUndefined();
});
`,
  hints: [
    'Запись кэша: `{ key, data, hasData, updatedAt, promise, observers, gcTimer }`. Карта по `JSON.stringify(key)`.',
    'Дедупликация — хранить промис в записи, пока запрос идёт, и обнулить его в then/catch.',
    'gc — обычный setTimeout на gcTime, когда observers стало 0; observe() делает clearTimeout. Устаревание при invalidate — `updatedAt = -Infinity`.',
  ],
});

export const optimistic = exercise({
  id: 'optimistic-update',
  title: 'Оптимистичное обновление с откатом',
  level: 'S',
  starter: `
// Упрощённый кэш (готов): get(key), set(key, value), invalidate(key)
function createCache() {
  const data = new Map();
  const invalidated = [];
  return {
    get: (key) => data.get(key),
    set: (key, value) => data.set(key, value),
    invalidate: (key) => invalidated.push(key),
    invalidated,
  };
}

// toggleTodo(cache, id, request):
// 1. сразу (синхронно, до ответа сервера) переключить done у задачи в cache.get('todos')
// 2. дождаться request(id)
// 3. при ошибке — вернуть кэш к снимку до изменения и пробросить ошибку
// 4. в любом случае — cache.invalidate('todos'), чтобы перезапросить правду с сервера
// Данные в кэше не мутировать: новый массив и новый объект задачи.
async function toggleTodo(cache, id, request) {
  await request(id);
  const todos = cache.get('todos');
  todos.find((t) => t.id === id).done = true;
}
`,
  solution: `
function createCache() {
  const data = new Map();
  const invalidated = [];
  return {
    get: (key) => data.get(key),
    set: (key, value) => data.set(key, value),
    invalidate: (key) => invalidated.push(key),
    invalidated,
  };
}

async function toggleTodo(cache, id, request) {
  const snapshot = cache.get('todos');
  cache.set(
    'todos',
    snapshot.map((t) => (t.id === id ? { ...t, done: !t.done } : t)),
  );
  try {
    await request(id);
  } catch (error) {
    cache.set('todos', snapshot);
    throw error;
  } finally {
    cache.invalidate('todos');
  }
}
`,
  tests: `
const initial = () => [
  { id: 1, text: 'Молоко', done: false },
  { id: 2, text: 'Хлеб', done: true },
];

it('интерфейс обновляется до ответа сервера', async () => {
  const cache = createCache();
  cache.set('todos', initial());
  let finish;
  const request = vi.fn(() => new Promise((r) => (finish = r)));
  const pending = toggleTodo(cache, 1, request);
  expect(cache.get('todos')[0].done).toBe(true);
  finish();
  await pending;
  expect(request).toHaveBeenCalledWith(1);
});
it('без мутаций', async () => {
  const cache = createCache();
  const before = initial();
  cache.set('todos', before);
  await toggleTodo(cache, 2, async () => {});
  expect(before[1].done).toBe(true);
  expect(cache.get('todos')).not.toBe(before);
  expect(cache.get('todos')[0]).toBe(before[0]);
  expect(cache.get('todos')[1].done).toBe(false);
});
it('ошибка — откат к снимку и проброс', async () => {
  const cache = createCache();
  const before = initial();
  cache.set('todos', before);
  await expect(toggleTodo(cache, 1, async () => { throw new Error('409'); })).rejects.toThrow('409');
  expect(cache.get('todos')).toBe(before);
});
it('инвалидация в любом случае', async () => {
  const cache = createCache();
  cache.set('todos', initial());
  await toggleTodo(cache, 1, async () => {});
  await toggleTodo(cache, 1, async () => { throw new Error('x'); }).catch(() => {});
  expect(cache.invalidated).toEqual(['todos', 'todos']);
});
`,
  hints: [
    'Снимок — это просто ссылка на старый массив: раз мы его не мутируем, он остаётся целым.',
    'try / catch (откат + throw) / finally (invalidate).',
  ],
});

export const staleQuiz = quiz({
  id: 'stale-vs-gc',
  level: 'M',
  question: 'Чем staleTime отличается от gcTime в TanStack Query?',
  options: [
    {
      text: 'staleTime — сколько данные считаются свежими (без фоновых запросов); gcTime — сколько неиспользуемая запись живёт в памяти',
      correct: true,
      explain: 'Устаревшие данные всё равно показываются мгновенно — просто в фоне идёт обновление (stale-while-revalidate). Удаляются только записи без наблюдателей и только через gcTime (по умолчанию 5 минут). staleTime по умолчанию 0: любые данные сразу считаются устаревшими.',
    },
    { text: 'Это одно и то же, gcTime — новое имя staleTime', explain: 'Новое имя есть у cacheTime → gcTime (v5). staleTime — другое.' },
    { text: 'После staleTime данные удаляются, после gcTime — перезапрашиваются', explain: 'Наоборот.' },
  ],
});
