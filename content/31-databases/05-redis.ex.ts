import { exercise, quiz } from '../../src/data/types';

export const windowBurstQuiz = quiz({
  id: 'db-window-burst-quiz',
  level: 'M',
  question: 'Лимит — 100 запросов в минуту, считаем счётчиком на фиксированные окна по часам (`минута = floor(t / 60)`). Клиент шлёт 100 запросов в 12:00:55 и ещё 100 — в 12:01:05. Что произойдёт?',
  options: [
    { text: 'Все 200 пройдут: за 10 секунд клиент превысил лимит вдвое, хотя ни одно окно не переполнено', correct: true, explain: 'Это недостаток fixed window: на стыке окон возможен всплеск до 2×лимита. Скользящее окно или token bucket такого не допускают.' },
    { text: 'Вторая сотня будет отклонена', explain: 'Нет: 12:01:05 — уже другое окно с нулевым счётчиком.' },
    { text: 'Пройдут только 100 — Redis хранит счётчик 60 секунд с первого запроса', explain: 'Так работает вариант «окно с TTL от первого запроса» — он тоже фиксированный, но привязан к клиенту, а не к часам; в условии окна считаются по часам.' },
    { text: 'Сработает защита от DDoS', explain: 'Лимитер ничего не знает об «атаках» — только считает по ключу.' },
  ],
});

export const stampedeQuiz = quiz({
  id: 'db-stampede-quiz',
  level: 'S',
  question: 'Популярный ключ кэша истёк, и в ту же секунду к нему приходят 1000 запросов; загрузка из базы дорогая. Что помогает против такого «стада» (cache stampede)? (несколько ответов)',
  options: [
    { text: 'Объединять одновременные промахи по одному ключу: один запрос идёт в базу, остальные ждут его результат (single-flight / блокировка)', correct: true, explain: 'Тысяча промахов превращается в один запрос к базе.' },
    { text: 'Добавлять случайный разброс (jitter) к TTL, чтобы много ключей не истекали одновременно', correct: true, explain: 'Если у тысячи ключей TTL ровно час, через час они все умрут сразу. Разброс размазывает нагрузку.' },
    { text: 'Обновлять популярные ключи заранее фоновой задачей, пока старое значение ещё живо (stale-while-revalidate)', correct: true, explain: 'Пользователи получают чуть устаревшее значение, а загрузка идёт в фоне — пика не будет.' },
    { text: 'Увеличить память Redis', explain: 'Память не при чём: проблема не в вытеснении, а в одновременном походе всех запросов в базу за одним и тем же значением.' },
  ],
});

export const createRedis = exercise({
  id: 'db-mini-redis',
  title: '🔧 Мини-Redis: строки, TTL и INCR',
  level: 'S',
  starter: `
// createRedis(now) -> хранилище «ключ → строка» с временем жизни. now() -> текущее время в мс (виртуальное).
//   set(key, value, ttlMs?) -> 'OK'. Перезаписывает значение и СБРАСЫВАЕТ прежний TTL; с ttlMs ключ истекает через ttlMs.
//   get(key) -> строка или null (нет ключа / истёк).
//   del(...keys) -> сколько ключей реально удалено (истёкшие не считаются).
//   expire(key, ms) -> 1, если ключ существует (установили TTL от текущего момента), иначе 0.
//   ttl(key) -> оставшееся время в мс (целое, округление вверх); -1 — ключ без TTL; -2 — ключа нет.
//   incr(key) -> число: нет ключа — становится 1; значение хранится строкой ('1', '2', …) и TTL сохраняется.
//     Если значение не целое число -> Error('ERR value is not an integer').
//   dbsize() -> число живых (неистёкших) ключей.
//   Ключ считается истёкшим, когда now() >= момента истечения.
function createRedis(now) {
  return null;
}
`,
  solution: `
function createRedis(now) {
  const data = new Map();

  function live(key) {
    const entry = data.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt !== null && now() >= entry.expiresAt) {
      data.delete(key);
      return undefined;
    }
    return entry;
  }

  return {
    set(key, value, ttlMs) {
      data.set(key, { value: String(value), expiresAt: ttlMs === undefined ? null : now() + ttlMs });
      return 'OK';
    },
    get(key) {
      const entry = live(key);
      return entry ? entry.value : null;
    },
    del(...keys) {
      let removed = 0;
      for (const key of keys) {
        if (live(key)) {
          data.delete(key);
          removed++;
        }
      }
      return removed;
    },
    expire(key, ms) {
      const entry = live(key);
      if (!entry) return 0;
      entry.expiresAt = now() + ms;
      return 1;
    },
    ttl(key) {
      const entry = live(key);
      if (!entry) return -2;
      if (entry.expiresAt === null) return -1;
      return Math.ceil(entry.expiresAt - now());
    },
    incr(key) {
      const entry = live(key);
      if (!entry) {
        data.set(key, { value: '1', expiresAt: null });
        return 1;
      }
      if (!/^-?\\d+$/.test(entry.value)) throw new Error('ERR value is not an integer');
      entry.value = String(Number(entry.value) + 1);
      return Number(entry.value);
    },
    dbsize() {
      let count = 0;
      for (const key of [...data.keys()]) if (live(key)) count++;
      return count;
    },
  };
}
`,
  tests: `
let t = 0;
const clock = () => t;
function fresh() {
  t = 0;
  return createRedis(clock);
}

it('set / get / del', () => {
  const r = fresh();
  expect(r.set('a', 'x')).toBe('OK');
  expect(r.get('a')).toBe('x');
  expect(r.get('nope')).toBeNull();
  expect(r.del('a', 'nope')).toBe(1);
  expect(r.get('a')).toBeNull();
});

it('ключ с TTL истекает ровно в момент now() >= expiresAt', () => {
  const r = fresh();
  r.set('s', 'v', 1000);
  t = 999;
  expect(r.get('s')).toBe('v');
  t = 1000;
  expect(r.get('s')).toBeNull();
  expect(r.del('s')).toBe(0);
});

it('ttl: остаток, -1 без TTL, -2 без ключа', () => {
  const r = fresh();
  r.set('a', '1');
  r.set('b', '2', 500);
  t = 100;
  expect(r.ttl('a')).toBe(-1);
  expect(r.ttl('b')).toBe(400);
  expect(r.ttl('zzz')).toBe(-2);
  t = 500;
  expect(r.ttl('b')).toBe(-2);
});

it('set сбрасывает прежний TTL; expire ставит новый', () => {
  const r = fresh();
  r.set('k', '1', 100);
  r.set('k', '2');
  t = 1000;
  expect(r.get('k')).toBe('2');
  expect(r.ttl('k')).toBe(-1);
  expect(r.expire('k', 50)).toBe(1);
  expect(r.ttl('k')).toBe(50);
  expect(r.expire('missing', 50)).toBe(0);
  t = 1050;
  expect(r.get('k')).toBeNull();
});

it('incr создаёт, увеличивает и хранит строку; TTL сохраняется', () => {
  const r = fresh();
  expect(r.incr('n')).toBe(1);
  expect(r.incr('n')).toBe(2);
  expect(r.get('n')).toBe('2');
  r.set('c', '5', 100);
  expect(r.incr('c')).toBe(6);
  expect(r.ttl('c')).toBe(100);
  t = 100;
  expect(r.incr('c')).toBe(1);
});

it('incr по нецелому значению — ошибка', () => {
  const r = fresh();
  r.set('s', 'hello');
  expect(() => r.incr('s')).toThrow('ERR value is not an integer');
  r.set('f', '1.5');
  expect(() => r.incr('f')).toThrow('ERR value is not an integer');
});

it('dbsize считает только живые ключи', () => {
  const r = fresh();
  r.set('a', '1');
  r.set('b', '1', 10);
  r.set('c', '1', 20);
  expect(r.dbsize()).toBe(3);
  t = 10;
  expect(r.dbsize()).toBe(2);
  t = 20;
  expect(r.dbsize()).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Redis — хранилище «ключ → значение» в памяти: кэш, сессии, счётчики, очереди, лимитеры. Его сила — простые структуры и **TTL**: ключ сам исчезает через заданное время, поэтому кэш не разрастается, а сессия «протухает». Мы моделируем ядро на `Map` и виртуальных часах `now()`.' },
      { title: 'Запись об истечении', text: 'Вместо отложенного таймера храним `expiresAt` — абсолютный момент смерти ключа (или `null`). Так и устроен «ленивый» TTL в Redis: ключ проверяют при обращении и удаляют, если время вышло (плюс фоновая очистка).', code: `data.set(key, { value, expiresAt: ttlMs === undefined ? null : now() + ttlMs });` },
      { title: 'Один путь доступа', text: 'Вся логика «жив или нет» — в одной функции `live(key)`: она же удаляет истёкшую запись. Все команды идут через неё, поэтому `get`, `del`, `ttl`, `incr` и `dbsize` согласованы.', code: `if (entry.expiresAt !== null && now() >= entry.expiresAt) { data.delete(key); return undefined; }` },
      { title: 'INCR', text: 'Атомарный счётчик — основа лимитеров: значение хранится строкой, как в Redis, а нецелое число — ошибка. Благодаря однопоточности Redis `INCR` не требует блокировок — два клиента не получат одинаковое число.' },
    ],
    mistakes: [
      'Использовать `setTimeout` для удаления: он привязан к реальному времени и мешает тестам; хранить `expiresAt` проще и надёжнее.',
      'Забыть, что `set` без TTL снимает старый TTL ключа — так ведёт себя настоящий Redis.',
      'Считать в `dbsize` истёкшие, но ещё не удалённые ключи.',
      'Сравнивать `now() > expiresAt` вместо `>=`: ключ с TTL 1000 должен исчезнуть ровно через 1000 мс.',
    ],
  },
  hints: [
    'Храните для каждого ключа `{ value, expiresAt }`, где `expiresAt` — абсолютное время или `null`.',
    'Сделайте функцию `live(key)`, которая возвращает запись или удаляет истёкшую и возвращает `undefined`.',
    '`ttl` округляйте вверх (`Math.ceil`) и возвращайте -1/-2 для особых случаев.',
  ],
});

export const leaderboard = exercise({
  id: 'db-leaderboard',
  title: 'Sorted set: таблица лидеров',
  level: 'J',
  starter: `
// createLeaderboard() -> таблица лидеров (аналог Redis sorted set)
//   add(member, score)  — задать счёт (для существующего перезаписать)
//   incr(member, by = 1) -> новый счёт (нет участника — начинаем с 0)
//   score(member) -> число или null
//   top(n) -> [{ member, score }, …] — n лучших; сортировка: счёт по убыванию, при равенстве — member по алфавиту (a < b). n <= 0 -> [].
//   rank(member) -> позиция с нуля в том же порядке, или null, если участника нет.
function createLeaderboard() {
  return null;
}
`,
  solution: `
function createLeaderboard() {
  const scores = new Map();

  function sorted() {
    return [...scores.entries()]
      .map(([member, score]) => ({ member, score }))
      .sort((a, b) => b.score - a.score || (a.member < b.member ? -1 : a.member > b.member ? 1 : 0));
  }

  return {
    add(member, score) {
      scores.set(member, score);
    },
    incr(member, by = 1) {
      const next = (scores.get(member) ?? 0) + by;
      scores.set(member, next);
      return next;
    },
    score(member) {
      return scores.has(member) ? scores.get(member) : null;
    },
    top(n) {
      return n > 0 ? sorted().slice(0, n) : [];
    },
    rank(member) {
      const index = sorted().findIndex((e) => e.member === member);
      return index === -1 ? null : index;
    },
  };
}
`,
  tests: `
it('top сортирует по убыванию счёта, при равенстве — по имени', () => {
  const lb = createLeaderboard();
  lb.add('bob', 50);
  lb.add('alice', 70);
  lb.add('carol', 50);
  lb.add('dan', 10);
  expect(lb.top(3)).toEqual([
    { member: 'alice', score: 70 },
    { member: 'bob', score: 50 },
    { member: 'carol', score: 50 },
  ]);
  expect(lb.top(100)).toHaveLength(4);
  expect(lb.top(0)).toEqual([]);
});

it('incr создаёт участника и меняет порядок', () => {
  const lb = createLeaderboard();
  lb.add('a', 5);
  expect(lb.incr('b')).toBe(1);
  expect(lb.incr('b', 10)).toBe(11);
  expect(lb.top(1)).toEqual([{ member: 'b', score: 11 }]);
});

it('add перезаписывает счёт, score возвращает null для чужих', () => {
  const lb = createLeaderboard();
  lb.add('a', 5);
  lb.add('a', 1);
  expect(lb.score('a')).toBe(1);
  expect(lb.score('x')).toBeNull();
  expect(lb.top(5)).toHaveLength(1);
});

it('rank — позиция с нуля или null', () => {
  const lb = createLeaderboard();
  lb.add('a', 1);
  lb.add('b', 3);
  lb.add('c', 2);
  expect(lb.rank('b')).toBe(0);
  expect(lb.rank('c')).toBe(1);
  expect(lb.rank('a')).toBe(2);
  expect(lb.rank('zzz')).toBeNull();
});

it('отрицательные счета и нули', () => {
  const lb = createLeaderboard();
  lb.add('a', -5);
  lb.add('b', 0);
  expect(lb.top(2).map((e) => e.member)).toEqual(['b', 'a']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Таблица лидеров, «топ-10 статей за сутки», очередь с приоритетами — задачи про **упорядоченное множество**. В Redis для них есть sorted set (`ZADD`, `ZINCRBY`, `ZRANGE`, `ZRANK`): ключи хранятся в порядке счёта, и операции работают за O(log n).' },
      { title: 'Хранение', text: 'Для модели достаточно `Map: участник → счёт`. Участник уникален, поэтому повторный `add` просто обновляет счёт.' },
      { title: 'Порядок с разрешением ничьих', text: 'Сначала счёт по убыванию, затем имя по алфавиту. Без второго критерия порядок при равных счетах зависит от истории вставок, а значит нестабилен.', code: `.sort((a, b) => b.score - a.score || (a.member < b.member ? -1 : …))` },
      { title: 'top и rank', text: 'Оба используют один и тот же отсортированный список, чтобы «позиция» и «топ» не расходились. Реальный Redis поддерживает порядок постоянно (skip list), а не сортирует при каждом запросе.' },
    ],
    mistakes: [
      'Сортировать по возрастанию: «лучший» должен быть первым.',
      'Не задать второй критерий — ничьи расходятся между `top` и `rank`.',
      'Считать `incr` по отсутствующему участнику ошибкой: в Redis он начинается с нуля.',
    ],
  },
  hints: [
    'Храните `Map` участник → счёт; для `top` и `rank` стройте отсортированный массив.',
    'Компаратор: `b.score - a.score`, при нуле — сравнение имён.',
  ],
});

export const cacheAside = exercise({
  id: 'db-cache-aside',
  title: 'Cache-aside с защитой от стада',
  level: 'M',
  starter: `
// createCacheAside({ load, ttlMs, now }) -> { get(key), invalidate(key) }
//   Паттерн cache-aside: сначала смотрим в кэш, при промахе грузим из источника и кладём в кэш на ttlMs.
//   load(key) — функция, возвращающая значение или Promise (источник правды, например база).
//   now() — текущее время в мс (виртуальное).
//   get(key) -> Promise значения.
//     Попадание (запись жива, пока now() < expiresAt) — load не вызываем.
//     Промах — вызываем load(key) СРАЗУ (синхронно, в этом же вызове get).
//     Одновременные get по одному ключу при загрузке делят ОДИН load (без «стада»).
//     Ошибка load: Promise отклоняется, в кэш ничего не кладём, следующий get пробует снова.
//     Значение undefined/null тоже кэшируется (отрицательный кэш).
//   invalidate(key) — удалить запись; результат загрузки, начатой ДО invalidate, в кэш не попадает
//     (но тем, кто на неё уже ждёт, возвращается), следующий get стартует новую загрузку.
function createCacheAside(options) {
  return null;
}
`,
  solution: `
function createCacheAside({ load, ttlMs, now }) {
  const cache = new Map();
  const pending = new Map();

  return {
    get(key) {
      const hit = cache.get(key);
      if (hit && now() < hit.expiresAt) return Promise.resolve(hit.value);
      if (pending.has(key)) return pending.get(key).promise;

      const entry = {};
      entry.promise = (async () => load(key))().then(
        (value) => {
          if (pending.get(key) === entry) {
            pending.delete(key);
            cache.set(key, { value, expiresAt: now() + ttlMs });
          }
          return value;
        },
        (error) => {
          if (pending.get(key) === entry) pending.delete(key);
          throw error;
        }
      );
      pending.set(key, entry);
      return entry.promise;
    },
    invalidate(key) {
      cache.delete(key);
      pending.delete(key);
    },
  };
}
`,
  tests: `
let t = 0;
function setup(loadImpl) {
  t = 0;
  const calls = [];
  const load = (key) => {
    calls.push(key);
    return loadImpl ? loadImpl(key, calls.length) : Promise.resolve('v:' + key);
  };
  return { cache: createCacheAside({ load, ttlMs: 100, now: () => t }), calls };
}

it('промах грузит, попадание — нет; после TTL грузит снова', async () => {
  const { cache, calls } = setup();
  expect(await cache.get('a')).toBe('v:a');
  expect(await cache.get('a')).toBe('v:a');
  expect(calls).toEqual(['a']);
  t = 99;
  await cache.get('a');
  expect(calls).toHaveLength(1);
  t = 100;
  await cache.get('a');
  expect(calls).toEqual(['a', 'a']);
});

it('load вызывается синхронно при get', () => {
  const { cache, calls } = setup();
  cache.get('x');
  expect(calls).toEqual(['x']);
});

it('одновременные промахи делят одну загрузку', async () => {
  const { cache, calls } = setup();
  const results = await Promise.all([cache.get('k'), cache.get('k'), cache.get('k')]);
  expect(results).toEqual(['v:k', 'v:k', 'v:k']);
  expect(calls).toEqual(['k']);
});

it('разные ключи грузятся независимо', async () => {
  const { cache, calls } = setup();
  await Promise.all([cache.get('a'), cache.get('b')]);
  expect(calls.sort()).toEqual(['a', 'b']);
});

it('ошибка загрузки не кэшируется; следующий get пробует снова', async () => {
  const { cache, calls } = setup((key, n) => (n === 1 ? Promise.reject(new Error('db down')) : Promise.resolve('ok')));
  await expect(cache.get('a')).rejects.toThrow('db down');
  expect(await cache.get('a')).toBe('ok');
  expect(calls).toHaveLength(2);
});

it('ошибка достаётся всем ожидающим', async () => {
  const { cache, calls } = setup(() => Promise.reject(new Error('boom')));
  const results = await Promise.allSettled([cache.get('a'), cache.get('a')]);
  expect(results.map((r) => r.status)).toEqual(['rejected', 'rejected']);
  expect(calls).toHaveLength(1);
});

it('null/undefined кэшируются', async () => {
  const { cache, calls } = setup(() => Promise.resolve(null));
  expect(await cache.get('missing')).toBeNull();
  expect(await cache.get('missing')).toBeNull();
  expect(calls).toHaveLength(1);
});

it('синхронный load тоже поддерживается', async () => {
  const cache = createCacheAside({ load: (k) => k.toUpperCase(), ttlMs: 10, now: () => 0 });
  expect(await cache.get('abc')).toBe('ABC');
});

it('invalidate удаляет запись', async () => {
  const { cache, calls } = setup();
  await cache.get('a');
  cache.invalidate('a');
  await cache.get('a');
  expect(calls).toEqual(['a', 'a']);
});

it('результат загрузки, начатой до invalidate, не попадает в кэш', async () => {
  let resolveStale;
  const { cache, calls } = setup((key, n) =>
    n === 1 ? new Promise((resolve) => { resolveStale = resolve; }) : Promise.resolve('fresh')
  );
  const first = cache.get('a');
  cache.invalidate('a');
  resolveStale('stale');
  expect(await first).toBe('stale');
  expect(await cache.get('a')).toBe('fresh');
  expect(calls).toHaveLength(2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '**Cache-aside** — самый распространённый паттерн кэша: приложение само спрашивает кэш, при промахе идёт в базу и кладёт результат обратно с TTL. Простота хорошо, но есть два подвоха: «стадо» (много одновременных промахов бьют по базе) и устаревшие записи.' },
      { title: 'Хранилища', text: 'Две `Map`: `cache` — готовые значения с `expiresAt`, `pending` — загрузки «в полёте». Попадание проверяем по `now() < expiresAt`.', code: `if (hit && now() < hit.expiresAt) return Promise.resolve(hit.value);` },
      { title: 'Single-flight', text: 'Если по ключу уже идёт загрузка, возвращаем её же `Promise`: тысяча промахов превращается в один запрос к базе. `(async () => load(key))()` вызывает `load` сразу и превращает и синхронную ошибку, и результат в `Promise`.' },
      { title: 'Результат только для актуальной загрузки', text: 'Запись в кэш делаем, только если в `pending` всё ещё лежит именно наша загрузка. `invalidate` убирает её оттуда — устаревший результат вернётся ожидающим, но кэш не отравит. Ошибку не кэшируем, чтобы сбой базы не «залип» на весь TTL.', code: `if (pending.get(key) === entry) { pending.delete(key); cache.set(…); }` },
    ],
    mistakes: [
      'Кэшировать `Promise` ошибки: после короткого сбоя базы ключ будет «болеть» весь TTL.',
      'Не разделять загрузки одного ключа: при пике нагрузки база получает N одинаковых запросов.',
      'Класть в кэш результат загрузки, начатой до инвалидации: данные снова устаревшие.',
      'Использовать `if (value)` вместо проверки существования записи: `null`, `0` и пустая строка — тоже валидные значения.',
    ],
  },
  hints: [
    'Две карты: готовые значения `{ value, expiresAt }` и текущие загрузки по ключу.',
    'Для ошибок загрузки уберите её из `pending` и пробросьте исключение дальше.',
    'Чтобы сравнить «та же загрузка», создайте объект-маркер и сравнивайте с `pending.get(key)`.',
  ],
});

export const rateLimiter = exercise({
  id: 'db-rate-limiter',
  title: '🔧 Rate limiter: три алгоритма',
  level: 'S',
  starter: `
// createLimiter(kind, { limit, windowMs }, now) -> { allow(key) -> boolean }
//   now() — текущее время в мс. Состояние хранится отдельно для каждого key.
//   kind:
//     'fixed'   — фиксированное окно: окно номер floor(now / windowMs); в каждом окне не больше limit запросов.
//     'sliding' — скользящий лог: разрешено, если за последние windowMs (интервал (now - windowMs, now]) принято меньше limit запросов.
//     'token'   — token bucket: ведро ёмкостью limit, изначально полное; пополняется равномерно (limit токенов за windowMs, дробно),
//                 не больше ёмкости; запрос забирает 1 токен и разрешён, только если токен есть.
//   Отклонённые запросы не учитываются в лимите (fixed и sliding) и не списывают токены.
//   Неизвестный kind -> Error('unknown limiter: <kind>').
function createLimiter(kind, options, now) {
  return null;
}
`,
  solution: `
function createLimiter(kind, { limit, windowMs }, now) {
  const state = new Map();

  const strategies = {
    fixed(key) {
      const window = Math.floor(now() / windowMs);
      let s = state.get(key);
      if (!s || s.window !== window) {
        s = { window, count: 0 };
        state.set(key, s);
      }
      if (s.count >= limit) return false;
      s.count++;
      return true;
    },
    sliding(key) {
      const t = now();
      const log = (state.get(key) || []).filter((ts) => ts > t - windowMs);
      state.set(key, log);
      if (log.length >= limit) return false;
      log.push(t);
      return true;
    },
    token(key) {
      const t = now();
      const s = state.get(key) || { tokens: limit, last: t };
      s.tokens = Math.min(limit, s.tokens + ((t - s.last) * limit) / windowMs);
      s.last = t;
      state.set(key, s);
      if (s.tokens < 1) return false;
      s.tokens -= 1;
      return true;
    },
  };

  if (!Object.prototype.hasOwnProperty.call(strategies, kind)) throw new Error('unknown limiter: ' + kind);
  return { allow: (key) => strategies[kind](key) };
}
`,
  tests: `
let t = 0;
const clock = () => t;
function burst(limiter, key, n) {
  return Array.from({ length: n }, () => limiter.allow(key));
}

it('fixed: limit в окне, сброс на границе', () => {
  t = 0;
  const l = createLimiter('fixed', { limit: 3, windowMs: 1000 }, clock);
  expect(burst(l, 'u', 4)).toEqual([true, true, true, false]);
  t = 999;
  expect(l.allow('u')).toBe(false);
  t = 1000;
  expect(burst(l, 'u', 4)).toEqual([true, true, true, false]);
});

it('fixed: всплеск 2×limit на стыке окон', () => {
  t = 900;
  const l = createLimiter('fixed', { limit: 3, windowMs: 1000 }, clock);
  expect(burst(l, 'u', 3)).toEqual([true, true, true]);
  t = 1000;
  expect(burst(l, 'u', 3)).toEqual([true, true, true]);
});

it('sliding: на стыке окон всплеска нет', () => {
  t = 900;
  const l = createLimiter('sliding', { limit: 3, windowMs: 1000 }, clock);
  expect(burst(l, 'u', 3)).toEqual([true, true, true]);
  t = 1000;
  expect(l.allow('u')).toBe(false);
  t = 1899;
  expect(l.allow('u')).toBe(false);
  t = 1900;
  expect(l.allow('u')).toBe(true);
});

it('sliding: отклонённые запросы не продлевают блокировку', () => {
  t = 0;
  const l = createLimiter('sliding', { limit: 2, windowMs: 1000 }, clock);
  l.allow('u');
  l.allow('u');
  t = 500;
  expect(l.allow('u')).toBe(false);
  t = 1000;
  expect(l.allow('u')).toBe(true);
});

it('token: разрешает всплеск до ёмкости, потом выдаёт токены по расписанию', () => {
  t = 0;
  const l = createLimiter('token', { limit: 4, windowMs: 1000 }, clock);
  expect(burst(l, 'u', 5)).toEqual([true, true, true, true, false]);
  t = 100;
  expect(l.allow('u')).toBe(false);
  t = 251;
  expect(l.allow('u')).toBe(true);
  expect(l.allow('u')).toBe(false);
});

it('token: простой копит токены, но не больше ёмкости', () => {
  t = 0;
  const l = createLimiter('token', { limit: 4, windowMs: 1000 }, clock);
  burst(l, 'u', 4);
  t = 100000;
  expect(burst(l, 'u', 5)).toEqual([true, true, true, true, false]);
});

it('ключи независимы', () => {
  for (const kind of ['fixed', 'sliding', 'token']) {
    t = 0;
    const l = createLimiter(kind, { limit: 1, windowMs: 1000 }, clock);
    expect(l.allow('a')).toBe(true);
    expect(l.allow('a')).toBe(false);
    expect(l.allow('b')).toBe(true);
  }
});

it('неизвестный алгоритм', () => {
  expect(() => createLimiter('leaky', { limit: 1, windowMs: 1 }, clock)).toThrow('unknown limiter: leaky');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Лимитер защищает API от перебора паролей, парсинга и просто от забагованного клиента (ответ `429` и заголовок `Retry-After`, урок 30/01). В распределённой системе счётчик живёт в Redis: `INCR` атомарен, а `EXPIRE` убирает старые окна. Мы пишем сами алгоритмы на виртуальном времени.' },
      { title: 'Fixed window', text: 'Счётчик на окно `floor(now / windowMs)`: дёшево (один `INCR` на ключ вида `limit:user:12345`), но на стыке двух окон клиент получает до 2×limit запросов подряд.', code: `const window = Math.floor(now() / windowMs);\nif (!s || s.window !== window) s = { window, count: 0 };` },
      { title: 'Sliding log', text: 'Храним времена принятых запросов, на каждом запросе выбрасываем старше `windowMs`. Точно, но память растёт с limit (в Redis это sorted set, где счёт — время).', code: `const log = (state.get(key) || []).filter((ts) => ts > t - windowMs);` },
      { title: 'Token bucket', text: 'Ведро с токенами, которое пополняется равномерно: разрешает всплеск до `limit`, но среднюю скорость держит `limit / windowMs`. Нужны только два числа на ключ — токены и время последнего обновления. Пополнение считаем лениво, при запросе.', code: `s.tokens = Math.min(limit, s.tokens + ((t - s.last) * limit) / windowMs);` },
    ],
    mistakes: [
      'Учитывать отклонённые запросы в sliding log: клиент, продолжающий стучаться, никогда не разблокируется.',
      'Пополнять ведро по таймеру вместо вычисления по прошедшему времени: ленивый подсчёт проще и не требует фоновой работы.',
      'Забыть ограничить токены ёмкостью: после простоя клиент получил бы неограниченный всплеск.',
      'Считать «окно» от первого запроса клиента и не заметить, что при этом лимит всё равно фиксирован — просто со смещением.',
    ],
  },
  hints: [
    'Для каждого алгоритма заведите отдельное состояние на ключ в `Map`.',
    'Sliding: перед проверкой выкиньте записи старше `now - windowMs` (граница — строгая: запись ровно на границе уже старая).',
    'Token bucket: пересчитайте токены по прошедшему времени, ограничьте ёмкостью, потом спишите 1.',
  ],
});
