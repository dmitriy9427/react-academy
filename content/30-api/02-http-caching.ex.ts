import { exercise, quiz } from '../../src/data/types';

export const noCacheQuiz = quiz({
  id: 'api-cache-no-cache-quiz',
  level: 'M',
  question: 'Ответ пришёл с `Cache-Control: no-cache`. Что сделает браузер при следующем запросе того же адреса?',
  options: [
    { text: 'Сохранит ответ, но перед использованием спросит сервер (условный запрос с `If-None-Match`); при `304` возьмёт тело из кэша', correct: true, explain: '`no-cache` — это «храни, но каждый раз ревалидируй». Тело не скачивается заново, если оно не изменилось: сервер отвечает коротким `304`.' },
    { text: 'Не сохранит ответ вообще и скачает его заново целиком', explain: 'Так ведёт себя `no-store`. Название `no-cache` сбивает с толку — это самая частая путаница в теме.' },
    { text: 'Возьмёт ответ из кэша без запроса, пока не пройдёт `max-age`', explain: 'Без запроса к серверу кэш отдаёт только свежий ответ, а `no-cache` делает ответ «требующим проверки» сразу.' },
    { text: 'Возьмёт ответ из кэша и в фоне обновит его', explain: 'Это поведение `stale-while-revalidate`, а не `no-cache`.' },
  ],
});

export const strategyQuiz = quiz({
  id: 'api-cache-strategy-quiz',
  level: 'M',
  question: 'Сборка кладёт в `dist/` файл `index.html` и бандл `assets/app.3f9a1c.js` (хеш содержимого в имени). Какие заголовки разумны? (несколько ответов)',
  options: [
    { text: '`assets/app.3f9a1c.js`: `Cache-Control: public, max-age=31536000, immutable`', correct: true, explain: 'Имя меняется вместе с содержимым, поэтому файл по этому адресу никогда не изменится — его можно кэшировать «навсегда» и даже не ревалидировать при перезагрузке.' },
    { text: '`index.html`: `Cache-Control: no-cache` и `ETag`', correct: true, explain: 'HTML ссылается на актуальные имена бандлов. Его надо проверять при каждом заходе, но благодаря `ETag` неизменившийся файл обойдётся ответом `304` без тела.' },
    { text: '`index.html`: `Cache-Control: max-age=86400`', explain: 'Сутки пользователи будут получать старый HTML, который ссылается на старые бандлы, — после деплоя они не увидят обновления (а если старые файлы удалены, страница сломается).' },
    { text: '`assets/app.3f9a1c.js`: `Cache-Control: no-store`', explain: 'Каждый заход будет скачивать бандл заново, хотя он гарантированно не менялся. Это лишний трафик и медленная загрузка.' },
  ],
});

export const parseCacheControl = exercise({
  id: 'api-parse-cache-control',
  title: 'Разбор заголовка Cache-Control',
  level: 'J',
  starter: `
// parseCacheControl(header) -> объект директив
//   'public, max-age=600, stale-while-revalidate=30'
//     -> { public: true, 'max-age': 600, 'stale-while-revalidate': 30 }
//   - директивы разделены запятыми, пробелы вокруг игнорируются;
//   - имена директив приводятся к нижнему регистру ('Max-Age' -> 'max-age');
//   - директива без значения -> true;
//   - значение из одних цифр -> число; иначе строка без кавычек: private="set-cookie" -> 'set-cookie';
//   - пустые куски ('a,,b') пропускаются; header пустой или undefined -> {}.
function parseCacheControl(header) {
  return null;
}
`,
  solution: `
function parseCacheControl(header) {
  const result = {};
  if (!header) return result;
  for (const part of header.split(',')) {
    const piece = part.trim();
    if (!piece) continue;
    const eq = piece.indexOf('=');
    if (eq === -1) {
      result[piece.toLowerCase()] = true;
      continue;
    }
    const name = piece.slice(0, eq).trim().toLowerCase();
    const raw = piece.slice(eq + 1).trim().replace(/^"(.*)"$/, '$1');
    result[name] = /^\\d+$/.test(raw) ? Number(raw) : raw;
  }
  return result;
}
`,
  tests: `
it('директивы с числами и без значения', () => {
  expect(parseCacheControl('public, max-age=600, stale-while-revalidate=30'))
    .toEqual({ public: true, 'max-age': 600, 'stale-while-revalidate': 30 });
});

it('регистр имён и пробелы', () => {
  expect(parseCacheControl('  No-Cache ,MAX-AGE=0 ')).toEqual({ 'no-cache': true, 'max-age': 0 });
});

it('значение в кавычках — строка', () => {
  expect(parseCacheControl('private="set-cookie", max-age=60'))
    .toEqual({ private: 'set-cookie', 'max-age': 60 });
});

it('пустые куски пропускаются', () => {
  expect(parseCacheControl('no-store,,')).toEqual({ 'no-store': true });
});

it('пустой заголовок', () => {
  expect(parseCacheControl('')).toEqual({});
  expect(parseCacheControl(undefined)).toEqual({});
});
`,
  walkthrough: {
    steps: [
      { title: 'Что разбираем', text: '`Cache-Control` — список директив через запятую. У одних есть значение (`max-age=600`), другие — просто флаги (`no-store`). Объект директив удобнее строки: дальше логика кэша спрашивает `cc[\'max-age\']`, а не ищет подстроки.' },
      { title: 'Разбить и почистить', text: 'Делим по запятой, обрезаем пробелы, пустые куски пропускаем — заголовки собирают прокси и фреймворки, лишние запятые встречаются.', code: `for (const part of header.split(',')) {\n  const piece = part.trim();\n  if (!piece) continue;` },
      { title: 'Имя и значение', text: 'Делим по **первому** `=`. Имена директив регистронезависимы, поэтому приводим к нижнему регистру. Значение может быть в кавычках — снимаем их.', code: `const name = piece.slice(0, eq).trim().toLowerCase();\nconst raw = piece.slice(eq + 1).trim().replace(/^"(.*)"$/, '$1');` },
      { title: 'Числа', text: 'Секунды (`max-age`, `s-maxage`, `stale-while-revalidate`) превращаем в числа, иначе дальше `\'600\' > age` начнёт сравнивать строки.', code: `result[name] = /^\\d+$/.test(raw) ? Number(raw) : raw;` },
    ],
    mistakes: [
      'Искать `max-age` через `includes`: строка `s-maxage=60` или `max-age=600` в `stale-while-revalidate` даст ложные совпадения.',
      'Оставлять значения строками: сравнение `\'600\' > \'90\'` — лексикографическое и ложное.',
      'Не приводить имена к нижнему регистру: `Max-Age` от самописного сервера потеряется.',
    ],
  },
  hints: [
    'Разбей по `,`, обрежь `trim()` и пропусти пустые куски.',
    'Имя — до первого `=` в нижнем регистре; значение `/^\\d+$/` превращай в `Number`, кавычки снимай регуляркой.',
  ],
});

export const freshness = exercise({
  id: 'api-cache-freshness',
  title: 'Свежий, устаревший или ревалидировать',
  level: 'M',
  starter: `
// decide(cc, age) -> 'bypass' | 'revalidate' | 'fresh' | 'stale-while-revalidate'
//   cc  — разобранный Cache-Control ответа из кэша: { 'max-age': 60, 'no-cache': true, ... }
//   age — сколько секунд ответ лежит в кэше (с учётом заголовка Age от CDN).
// Правила браузерного кэша (по приоритету):
//   1. 'no-store'                    -> 'bypass' (кэш не используется вовсе);
//   2. 'no-cache'                    -> 'revalidate' (спросить сервер перед использованием);
//   3. нет 'max-age'                 -> 'revalidate' (эвристику свежести не моделируем);
//   4. age < max-age                 -> 'fresh' (отдать без запроса);
//   5. age < max-age + stale-while-revalidate -> 'stale-while-revalidate'
//                                       (отдать старое сразу, обновить в фоне);
//   6. иначе                         -> 'revalidate'.
//   'must-revalidate' запрещает пункт 5: устаревший ответ — только через ревалидацию.
//   's-maxage' относится к общим кэшам (CDN) — браузер его игнорирует.
function decide(cc, age) {
  return null;
}
`,
  solution: `
function decide(cc, age) {
  if (cc['no-store']) return 'bypass';
  if (cc['no-cache']) return 'revalidate';
  const maxAge = cc['max-age'];
  if (typeof maxAge !== 'number') return 'revalidate';
  if (age < maxAge) return 'fresh';
  const swr = cc['stale-while-revalidate'];
  if (!cc['must-revalidate'] && typeof swr === 'number' && age < maxAge + swr) {
    return 'stale-while-revalidate';
  }
  return 'revalidate';
}
`,
  tests: `
it('свежий в пределах max-age', () => {
  expect(decide({ 'max-age': 60 }, 0)).toBe('fresh');
  expect(decide({ 'max-age': 60 }, 59)).toBe('fresh');
});

it('на границе max-age уже не свежий', () => {
  expect(decide({ 'max-age': 60 }, 60)).toBe('revalidate');
});

it('окно stale-while-revalidate', () => {
  const cc = { 'max-age': 60, 'stale-while-revalidate': 30 };
  expect(decide(cc, 70)).toBe('stale-while-revalidate');
  expect(decide(cc, 89)).toBe('stale-while-revalidate');
  expect(decide(cc, 90)).toBe('revalidate');
});

it('no-store и no-cache важнее max-age', () => {
  expect(decide({ 'no-store': true, 'max-age': 600 }, 0)).toBe('bypass');
  expect(decide({ 'no-cache': true, 'max-age': 600 }, 0)).toBe('revalidate');
});

it('без max-age — ревалидация; max-age=0 — тоже', () => {
  expect(decide({ public: true }, 0)).toBe('revalidate');
  expect(decide({ 'max-age': 0 }, 0)).toBe('revalidate');
});

it('must-revalidate отключает stale-while-revalidate', () => {
  expect(decide({ 'max-age': 60, 'stale-while-revalidate': 30, 'must-revalidate': true }, 70)).toBe('revalidate');
});

it('s-maxage браузер не учитывает', () => {
  expect(decide({ 's-maxage': 600 }, 10)).toBe('revalidate');
  expect(decide({ 'max-age': 5, 's-maxage': 600 }, 10)).toBe('revalidate');
});
`,
  walkthrough: {
    steps: [
      { title: 'Свежесть — это возраст против срока', text: 'Ответ **свежий**, пока его возраст меньше срока свежести (`max-age`). Свежий ответ отдаётся без единого байта по сети. Устаревший — не «плохой», его просто надо проверить у сервера.' },
      { title: 'Сначала запреты', text: '`no-store` и `no-cache` важнее любых сроков, поэтому проверяем их первыми. Порядок проверок и есть приоритет директив.', code: `if (cc['no-store']) return 'bypass';\nif (cc['no-cache']) return 'revalidate';` },
      { title: 'Срок свежести', text: 'Строгое сравнение: при `age === max-age` ответ уже устарел. `max-age=0` поэтому означает «сразу устаревший» — почти как `no-cache`.', code: `if (age < maxAge) return 'fresh';` },
      { title: 'Окно stale-while-revalidate', text: 'После срока свежести есть ещё окно, когда можно мгновенно показать старое и параллельно обновить. `must-revalidate` такое окно запрещает.', code: `if (!cc['must-revalidate'] && typeof swr === 'number' && age < maxAge + swr) {\n  return 'stale-while-revalidate';\n}` },
    ],
    mistakes: [
      'Проверять `max-age` раньше `no-cache`: ответ с обеими директивами отдастся без проверки.',
      'Писать `if (maxAge)` вместо проверки типа: `max-age=0` — ложное значение, и логика «нет max-age» случайно совпадёт, а для `stale-while-revalidate` с `max-age=0` окно потеряется.',
      'Учитывать `s-maxage` в браузере: эта директива только для общих кэшей (CDN, прокси).',
    ],
  },
  hints: [
    'Проверяй директивы в порядке из комментария: `no-store`, `no-cache`, отсутствие `max-age`, свежесть, окно.',
    'Окно — `age < max-age + stale-while-revalidate`, и только если нет `must-revalidate`.',
  ],
});

export const varyKey = exercise({
  id: 'api-cache-vary-key',
  title: 'Ключ кэша с учётом Vary',
  level: 'M',
  starter: `
// cacheKey(url, vary, requestHeaders) -> строка-ключ или null
//   vary — значение заголовка Vary ответа ('Accept-Encoding, Accept-Language') или undefined;
//   requestHeaders — заголовки запроса, имена В ЛЮБОМ регистре: { 'Accept-Language': 'ru' }.
// Ключ: url, затем для каждого заголовка из Vary — '|имя=значение':
//   - имена в нижнем регистре и отсортированы (порядок в Vary не важен);
//   - повторы имён в Vary учитываются один раз;
//   - заголовка нет в запросе -> пустое значение: '|accept-language=';
//   - без Vary ключ — просто url;
//   - 'Vary: *' -> null (ответ нельзя переиспользовать).
//   cacheKey('/api', 'Accept-Language', { 'accept-language': 'ru' }) -> '/api|accept-language=ru'
function cacheKey(url, vary, requestHeaders) {
  return null;
}
`,
  solution: `
function cacheKey(url, vary, requestHeaders) {
  if (!vary) return url;
  const names = [...new Set(vary.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))].sort();
  if (names.includes('*')) return null;
  const headers = {};
  for (const [name, value] of Object.entries(requestHeaders)) headers[name.toLowerCase()] = value;
  return url + names.map((name) => '|' + name + '=' + (headers[name] ?? '')).join('');
}
`,
  tests: `
it('без Vary — только url', () => {
  expect(cacheKey('/api/user', undefined, { Accept: 'application/json' })).toBe('/api/user');
});

it('один заголовок, регистр имён не важен', () => {
  expect(cacheKey('/api', 'Accept-Language', { 'ACCEPT-LANGUAGE': 'ru' })).toBe('/api|accept-language=ru');
});

it('несколько заголовков сортируются', () => {
  const a = cacheKey('/x', 'Accept-Language, Accept-Encoding', { 'accept-encoding': 'br', 'accept-language': 'en' });
  const b = cacheKey('/x', 'accept-encoding,accept-language', { 'Accept-Language': 'en', 'Accept-Encoding': 'br' });
  expect(a).toBe('/x|accept-encoding=br|accept-language=en');
  expect(b).toBe(a);
});

it('разные значения — разные ключи', () => {
  expect(cacheKey('/x', 'Accept-Language', { 'accept-language': 'ru' }))
    .not.toBe(cacheKey('/x', 'Accept-Language', { 'accept-language': 'en' }));
});

it('отсутствующий заголовок — пустое значение, повторы — один раз', () => {
  expect(cacheKey('/x', 'Origin, origin', {})).toBe('/x|origin=');
});

it('Vary: * — не кэшировать', () => {
  expect(cacheKey('/x', '*', {})).toBeNull();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем Vary', text: 'По одному адресу сервер может отдать разное: gzip или brotli, русский или английский. `Vary` говорит кэшу, **от каких заголовков запроса** зависит ответ — они должны войти в ключ, иначе русскому пользователю достанется английская страница из кэша CDN.' },
      { title: 'Нормализовать имена', text: 'Имена заголовков регистронезависимы. Приводим к нижнему регистру, убираем повторы и сортируем — тогда `Vary: A, B` и `Vary: b, a` дадут один ключ.', code: `const names = [...new Set(vary.split(',').map((s) => s.trim().toLowerCase()).filter(Boolean))].sort();` },
      { title: 'Особый случай *', text: '`Vary: *` значит «ответ зависит от чего-то, чего нет в заголовках» — такой ответ переиспользовать нельзя.', code: `if (names.includes('*')) return null;` },
      { title: 'Собрать ключ', text: 'Заголовки запроса тоже приводим к нижнему регистру и берём значение каждого имени из `Vary`; отсутствие заголовка — тоже значение (пустое).', code: `return url + names.map((name) => '|' + name + '=' + (headers[name] ?? '')).join('');` },
    ],
    mistakes: [
      'Отдавать персонализированный ответ без `Vary` (или без `private`): CDN раздаст его всем.',
      'Ставить `Vary: User-Agent` или `Vary: Cookie` на публичных ресурсах: вариантов становится тысячи, и CDN почти перестаёт попадать в кэш.',
      'Забывать `Vary: Origin` при динамическом `Access-Control-Allow-Origin`: другой сайт получит из кэша чужой CORS-заголовок.',
    ],
  },
  hints: [
    'Разбери Vary: `split`, `trim`, `toLowerCase`, `new Set`, `sort`.',
    'Сделай копию заголовков запроса с именами в нижнем регистре и бери из неё `headers[name] ?? \'\'`.',
  ],
});

export const httpCache = exercise({
  id: 'api-http-cache',
  title: '🔧 Мини-кэш с условными запросами',
  level: 'S',
  starter: `
// createHttpCache(fetcher, now) -> { get(url) }
//   fetcher(url, headers) -> Promise<{ status, headers, body }> — «сеть»; имена заголовков в нижнем регистре.
//   now() -> текущее время в секундах (виртуальные часы).
//   get(url) -> Promise<{ body, source }>, source: 'network' | 'cache' | 'revalidated'.
// Поведение:
//   - записи нет -> запрос без условий, ответ 200 сохранить (кроме cache-control: no-store), source 'network';
//   - запись свежая (возраст < max-age и нет no-cache) -> вернуть из кэша без запроса, source 'cache';
//   - иначе условный запрос: заголовок 'if-none-match' = etag записи (если есть)
//     и 'if-modified-since' = last-modified записи (если есть);
//       304 -> тело из кэша, время записи обновить (возраст снова 0), cache-control взять из 304, если он там есть;
//             source 'revalidated';
//       200 -> заменить запись новым ответом, source 'network';
//   - ответ не 200 и не 304 (например 500) -> не кэшировать, бросить Error('HTTP ' + status).
// parseCacheControl уже готов.
function parseCacheControl(header) {
  const result = {};
  for (const part of (header || '').split(',')) {
    const [name, value] = part.trim().split('=');
    if (name) result[name.toLowerCase()] = value === undefined ? true : Number(value);
  }
  return result;
}

function createHttpCache(fetcher, now) {
  return {
    async get(url) {
      return null;
    },
  };
}
`,
  solution: `
function parseCacheControl(header) {
  const result = {};
  for (const part of (header || '').split(',')) {
    const [name, value] = part.trim().split('=');
    if (name) result[name.toLowerCase()] = value === undefined ? true : Number(value);
  }
  return result;
}

function createHttpCache(fetcher, now) {
  const entries = new Map();

  function isFresh(entry) {
    const cc = parseCacheControl(entry.headers['cache-control']);
    if (cc['no-cache'] || typeof cc['max-age'] !== 'number') return false;
    return now() - entry.storedAt < cc['max-age'];
  }

  function store(url, res) {
    const cc = parseCacheControl(res.headers['cache-control']);
    if (cc['no-store']) entries.delete(url);
    else entries.set(url, { body: res.body, headers: { ...res.headers }, storedAt: now() });
  }

  return {
    async get(url) {
      const entry = entries.get(url);
      if (entry && isFresh(entry)) return { body: entry.body, source: 'cache' };

      const headers = {};
      if (entry?.headers.etag) headers['if-none-match'] = entry.headers.etag;
      if (entry?.headers['last-modified']) headers['if-modified-since'] = entry.headers['last-modified'];

      const res = await fetcher(url, headers);
      if (res.status === 304 && entry) {
        entry.storedAt = now();
        entry.headers = { ...entry.headers, ...res.headers };
        return { body: entry.body, source: 'revalidated' };
      }
      if (res.status !== 200) throw new Error('HTTP ' + res.status);
      store(url, res);
      return { body: res.body, source: 'network' };
    },
  };
}
`,
  tests: `
function makeServer() {
  let time = 0;
  const server = {
    clock: () => time,
    tick: (s) => { time += s; },
    resource: { body: 'v1', etag: '"v1"', cacheControl: 'max-age=60' },
    requests: [],
    fetcher: async (url, headers) => {
      server.requests.push({ url, headers: { ...headers } });
      const r = server.resource;
      if (r.status) return { status: r.status, headers: {}, body: '' };
      if (headers['if-none-match'] === r.etag) {
        return { status: 304, headers: { etag: r.etag, 'cache-control': r.cacheControl }, body: '' };
      }
      return { status: 200, headers: { etag: r.etag, 'cache-control': r.cacheControl }, body: r.body };
    },
  };
  return server;
}

it('первый запрос идёт в сеть, повтор в пределах max-age — из кэша', async () => {
  const s = makeServer();
  const cache = createHttpCache(s.fetcher, s.clock);
  expect(await cache.get('/a')).toEqual({ body: 'v1', source: 'network' });
  s.tick(30);
  expect(await cache.get('/a')).toEqual({ body: 'v1', source: 'cache' });
  expect(s.requests).toHaveLength(1);
  expect(s.requests[0].headers).toEqual({});
});

it('после max-age — условный запрос и 304', async () => {
  const s = makeServer();
  const cache = createHttpCache(s.fetcher, s.clock);
  await cache.get('/a');
  s.tick(60);
  expect(await cache.get('/a')).toEqual({ body: 'v1', source: 'revalidated' });
  expect(s.requests[1].headers['if-none-match']).toBe('"v1"');
});

it('после 304 запись снова свежая', async () => {
  const s = makeServer();
  const cache = createHttpCache(s.fetcher, s.clock);
  await cache.get('/a');
  s.tick(100);
  await cache.get('/a');
  s.tick(30);
  expect((await cache.get('/a')).source).toBe('cache');
  expect(s.requests).toHaveLength(2);
});

it('ресурс изменился — 200 и новая запись', async () => {
  const s = makeServer();
  const cache = createHttpCache(s.fetcher, s.clock);
  await cache.get('/a');
  s.tick(61);
  s.resource = { body: 'v2', etag: '"v2"', cacheControl: 'max-age=60' };
  expect(await cache.get('/a')).toEqual({ body: 'v2', source: 'network' });
  s.tick(10);
  expect(await cache.get('/a')).toEqual({ body: 'v2', source: 'cache' });
});

it('no-cache: каждый раз ревалидирует', async () => {
  const s = makeServer();
  s.resource.cacheControl = 'no-cache';
  const cache = createHttpCache(s.fetcher, s.clock);
  await cache.get('/a');
  expect((await cache.get('/a')).source).toBe('revalidated');
  expect(s.requests).toHaveLength(2);
});

it('no-store: не сохраняет, запрос без условий', async () => {
  const s = makeServer();
  s.resource.cacheControl = 'no-store';
  const cache = createHttpCache(s.fetcher, s.clock);
  await cache.get('/a');
  expect((await cache.get('/a')).source).toBe('network');
  expect(s.requests[1].headers).toEqual({});
});

it('last-modified уходит в if-modified-since', async () => {
  let call = 0;
  const seen = [];
  const fetcher = async (url, headers) => {
    seen.push(headers);
    call++;
    if (call === 1) return { status: 200, headers: { 'last-modified': 'Mon, 01 Jan 2024 00:00:00 GMT' }, body: 'x' };
    return { status: 304, headers: {}, body: '' };
  };
  const cache = createHttpCache(fetcher, () => 0);
  await cache.get('/a');
  expect(await cache.get('/a')).toEqual({ body: 'x', source: 'revalidated' });
  expect(seen[1]).toEqual({ 'if-modified-since': 'Mon, 01 Jan 2024 00:00:00 GMT' });
});

it('ошибка сервера не кэшируется', async () => {
  const s = makeServer();
  s.resource = { status: 500 };
  const cache = createHttpCache(s.fetcher, s.clock);
  await expect(cache.get('/a')).rejects.toThrow('HTTP 500');
});

it('разные адреса — разные записи', async () => {
  const s = makeServer();
  const cache = createHttpCache(s.fetcher, s.clock);
  await cache.get('/a');
  expect((await cache.get('/b')).source).toBe('network');
});
`,
  walkthrough: {
    steps: [
      { title: 'Три исхода', text: 'Кэш браузера на каждый запрос выбирает одно из трёх: отдать свежее без сети, спросить сервер «изменилось ли?» (условный запрос), или скачать заново. Модель повторяет эту логику на `Map` и виртуальных часах.' },
      { title: 'Запись и её возраст', text: 'Храним тело, заголовки ответа и момент сохранения. Возраст — `now() - storedAt`; свежесть — сравнение с `max-age`, как в прошлой задаче.', code: `entries.set(url, { body: res.body, headers: { ...res.headers }, storedAt: now() });` },
      { title: 'Условный запрос', text: 'Устаревшую запись не выбрасываем: её `etag` уходит в `If-None-Match`, а `last-modified` — в `If-Modified-Since`. Сервер сравнит и, если ничего не поменялось, ответит `304` без тела.', code: `if (entry?.headers.etag) headers['if-none-match'] = entry.headers.etag;` },
      { title: 'Обработка 304', text: '`304` — это «твоя копия верна». Берём тело из кэша, обновляем время (запись снова свежая) и заголовки — сервер мог прислать новый `Cache-Control`.', code: `entry.storedAt = now();\nentry.headers = { ...entry.headers, ...res.headers };` },
      { title: 'Что не кэшировать', text: '`no-store` — не сохранять вовсе (и удалить старую копию). Ошибки `5xx` — не сохранять и не подменять ими хорошую копию.' },
    ],
    mistakes: [
      'Выбрасывать устаревшую запись: тогда нечего ревалидировать, и каждый раз качается всё тело.',
      'После `304` не обновлять `storedAt`: запись остаётся устаревшей, и каждый следующий запрос снова уходит на сервер.',
      'Кэшировать ответ `500`: пользователи будут видеть ошибку до конца `max-age`.',
    ],
  },
  hints: [
    'Храни `{ body, headers, storedAt }` в `Map` по url; свежесть — `now() - storedAt < max-age` и нет `no-cache`.',
    'Для устаревшей записи собери `if-none-match`/`if-modified-since` из её заголовков; на `304` обнови `storedAt` и верни тело записи.',
  ],
});
