import { exercise, quiz } from '../../src/data/types';

export const noCache = quiz({
  id: 'no-cache',
  question: 'Чем `Cache-Control: no-cache` отличается от `no-store`?',
  options: [
    {
      text: '`no-cache` разрешает хранить ответ, но требует перепроверять его у сервера перед каждым использованием; `no-store` запрещает хранить вообще',
      correct: true,
      explain: 'Название `no-cache` обманчиво: на деле это «храни, но спрашивай». При ETag перепроверка стоит дёшево: сервер отвечает `304` без тела.',
    },
    { text: 'Это синонимы', explain: 'Нет, и путаница между ними — частая ошибка. Первое — про перепроверку, второе — про запрет хранения.' },
    { text: '`no-store` разрешает кэш на CDN, а `no-cache` — нет', explain: 'Для правил «кому можно хранить» есть `private` / `public` и `s-maxage`, а `no-store` запрещает хранить всем.' },
  ],
});

export const hashedAssets = quiz({
  id: 'hashed-assets',
  question: 'Vite собрал `assets/index-4f9a2c.js`. Какая стратегия кэша правильная для **этого файла** и для **index.html**?',
  options: [
    {
      text: 'JS: `max-age=31536000, immutable`; HTML: `no-cache`',
      correct: true,
      explain: 'Хэш в имени меняется при каждом изменении содержимого, поэтому файл можно кэшировать на год. HTML не хэширован и ссылается на актуальные имена — его нужно всегда перепроверять.',
    },
    { text: 'Оба файла: `max-age=3600`', explain: 'Тогда после деплоя пользователи до часа будут получать старый HTML со ссылками на старые (или уже удалённые) бандлы.' },
    { text: 'Оба файла: `no-store`', explain: 'Тогда браузер скачивает весь JS на каждом заходе — это лишний трафик и медленный повторный визит.' },
    { text: 'JS: `no-cache`; HTML: `immutable`', explain: 'Ровно наоборот: после деплоя HTML застрянет в кэше на год.' },
  ],
});

export const deployBug = quiz({
  id: 'deploy-bug',
  level: 'M',
  question:
    'После деплоя SPA у части пользователей белый экран или старая версия. Конфигурация сервера: `index.html` — `Cache-Control: public, max-age=3600`; `assets/*` (с хэшем в имени) — `public, max-age=31536000, immutable`; при деплое папка `assets/` на сервере **полностью заменяется** новой сборкой; для любого несуществующего пути nginx отдаёт `index.html` со статусом 200 (приём `try_files ... /index.html`). Какие места объясняют проблему?',
  options: [
    {
      text: '`index.html` с `max-age=3600`: до часа браузер не спрашивает сервер и берёт старый HTML, а тот ссылается на бандлы, которых уже нет',
      correct: true,
      explain: 'Классическая причина. HTML должен быть `no-cache`: пусть спрашивает каждый раз, стоит это один `304`.',
    },
    {
      text: 'Полная замена `assets/`: у пользователя с открытой вкладкой в памяти старый код, он просит старый чанк при переходе на ленивый маршрут, а файла уже нет',
      correct: true,
      explain: 'Даже при идеальных заголовках у тех, кто не перезагружал вкладку, «в голове» старые имена файлов. Старые ассеты надо хранить ещё несколько дней.',
    },
    {
      text: 'Для несуществующего файла сервер отвечает `200` и HTML-страницей: браузер получает HTML вместо JS и падает с непонятной ошибкой MIME-типа',
      correct: true,
      explain: 'Из-за «ловушки» `try_files` честного `404` нет, и ошибка маскируется. Для путей внутри `assets/` нужен настоящий `404`.',
    },
    {
      text: '`immutable` на хэшированных файлах: браузер никогда не узнает про новую версию файла',
      explain: 'Новая версия лежит под другим именем (другой хэш) — это другой URL, а кэш ключуется по URL. Для таких файлов `immutable` как раз правильный.',
    },
  ],
});

export const varyQuiz = quiz({
  id: 'vary-quiz',
  level: 'M',
  question:
    'Сайт отдаёт страницу `/` на русском или английском в зависимости от заголовка `Accept-Language`. Перед сервером стоит CDN. Англоязычные посетители жалуются, что получают русскую страницу. Что исправит проблему правильно?',
  options: [
    {
      text: 'Добавить в ответ `Vary: Accept-Language`',
      correct: true,
      explain: 'Теперь кэш хранит отдельные копии для разных значений `Accept-Language`. Но значений много (`ru-RU`, `ru`, `en-US,en;q=0.9`…), кэш дробится — многие CDN умеют нормализовать значение.',
    },
    {
      text: 'Развести языки по разным адресам: `/ru/` и `/en/`',
      correct: true,
      explain: 'Самый надёжный способ: у каждой копии свой URL, `Vary` вообще не нужен, ссылками можно делиться, а поисковики видят оба языка.',
    },
    {
      text: 'Добавить `Vary: Cookie`',
      explain: 'Формально ключ кэша станет зависеть от кук, но у каждого пользователя свои куки — общий кэш почти перестанет попадать в цель.',
    },
    {
      text: 'Поставить `Cache-Control: no-store`',
      explain: 'Проблема исчезнет, но вместе с кэшем: каждый визит пойдёт на сервер. Это выключение лекарства вместе с болезнью.',
    },
  ],
});

export const parseCacheControl = exercise({
  id: 'parse-cache-control',
  title: 'Разбери Cache-Control в объект',
  level: 'J',
  starter: `
// parseCacheControl(header) → объект директив
//   'max-age=60, private'              → { 'max-age': 60, private: true }
//   '  Public,MAX-AGE=100 '            → { public: true, 'max-age': 100 }
//   'private="set-cookie", no-cache'   → { private: 'set-cookie', 'no-cache': true }
// Правила:
//   • имена приводим к нижнему регистру, пробелы по краям убираем;
//   • директива без «=» получает значение true;
//   • значение из одних цифр превращаем в число, остальное оставляем строкой без кавычек по краям;
//   • пустые куски (лишние запятые) пропускаем;
//   • header может быть undefined или '' — тогда результат {}.
function parseCacheControl(header) {
  return null;
}
`,
  solution: `
function parseCacheControl(header) {
  const result = {};
  for (const part of String(header ?? '').split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) {
      result[trimmed.toLowerCase()] = true;
      continue;
    }
    const name = trimmed.slice(0, eq).trim().toLowerCase();
    let value = trimmed.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2) value = value.slice(1, -1);
    result[name] = /^\\d+$/.test(value) ? Number(value) : value;
  }
  return result;
}
`,
  tests: `
describe('parseCacheControl', () => {
  it('число и флаг', () => {
    expect(parseCacheControl('max-age=60, private')).toEqual({ 'max-age': 60, private: true });
  });
  it('регистр и пробелы', () => {
    expect(parseCacheControl('  Public,MAX-AGE=100 ')).toEqual({ public: true, 'max-age': 100 });
  });
  it('значение в кавычках остаётся строкой без кавычек', () => {
    expect(parseCacheControl('private="set-cookie", no-cache')).toEqual({ private: 'set-cookie', 'no-cache': true });
  });
  it('пустой заголовок и лишние запятые', () => {
    expect(parseCacheControl('')).toEqual({});
    expect(parseCacheControl(undefined)).toEqual({});
    expect(parseCacheControl(', ,max-age=5,,')).toEqual({ 'max-age': 5 });
  });
  it('ноль — это число, а не «нет значения»', () => {
    expect(parseCacheControl('max-age=0')).toEqual({ 'max-age': 0 });
  });
  it('пробелы вокруг «=» не мешают', () => {
    expect(parseCacheControl('max-age = 30')).toEqual({ 'max-age': 30 });
  });
  it('не-число остаётся строкой', () => {
    expect(parseCacheControl('max-age=abc')).toEqual({ 'max-age': 'abc' });
  });
  it('пустые кавычки — пустая строка, одинокая кавычка остаётся как есть', () => {
    expect(parseCacheControl('private=""')).toEqual({ private: '' });
    expect(parseCacheControl('private="abc')).toEqual({ private: '"abc' });
    expect(parseCacheControl('private=abc"')).toEqual({ private: 'abc"' });
  });
  it('несколько директив подряд', () => {
    expect(parseCacheControl('public, max-age=31536000, immutable')).toEqual({
      public: true,
      'max-age': 31536000,
      immutable: true,
    });
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это нужно', text: 'Значение `Cache-Control` — одна строка из директив через запятую. Любая логика кэша начинается с того, чтобы превратить её в объект, где можно спросить `directives["max-age"]`. Эту функцию мы будем использовать дальше во всех задачах урока.' },
      { title: 'Режем по запятым и чистим', text: 'Делим строку по `,`, у каждого куска убираем пробелы, пустые куски (от лишних запятых) пропускаем. Заголовок может быть `undefined` — приводим к строке через `String(header ?? "")`.', code: `for (const part of String(header ?? '').split(',')) {\n  const trimmed = part.trim();\n  if (!trimmed) continue;` },
      { title: 'Ищем «=»', text: 'Нет `=` — директива-флаг (`private`), значение `true`. Есть — делим по первому `=` через `indexOf`/`slice`: значение может само содержать `=` (в кавычках), поэтому `split("=")` тут опасен.', code: `const eq = trimmed.indexOf('=');\nif (eq === -1) { result[trimmed.toLowerCase()] = true; continue; }` },
      { title: 'Значение: кавычки и число', text: 'Кавычки по краям снимаем. Если осталось только цифры — это число (`max-age=60` → `60`), иначе оставляем строкой. Имя всегда приводим к нижнему регистру: `Max-Age` и `max-age` — одно и то же.', code: `result[name] = /^\\d+$/.test(value) ? Number(value) : value;` },
    ],
    mistakes: [
      'Делить каждую директиву через `split("=")` и брать `[1]`: значение с `=` внутри обрежется, а `max-age=0` превратится в «ложное» значение, если проверять `if (value)`.',
      'Забыть про регистр: `Max-Age=60` не находится по ключу `max-age`.',
      'Проверять число через `Number(value) || value`: ноль окажется «ложью» и вернётся строкой `"0"`.',
    ],
  },
  hints: [
    'Сначала `split(\',\')`, потом у каждого куска `trim()` — и пустые куски пропусти.',
    'Для «имя=значение» ищи первый `=` через `indexOf`; без него это флаг со значением `true`.',
    'Число распознавай регуляркой `/^\\d+$/`, а не проверкой `Number(value) || ...`: ноль тоже число.',
  ],
});

export const freshnessLifetime = exercise({
  id: 'freshness-lifetime',
  title: 'Сколько секунд ответ считается свежим',
  level: 'M',
  starter: `
// freshnessLifetime(headers, { shared }) → число секунд, сколько ответ свеж
// headers — заголовки ответа с именами в нижнем регистре: 'cache-control', 'expires', 'date', 'last-modified'
// shared  — true для общего кэша (CDN), false (по умолчанию) для кэша браузера
// Порядок выбора (первое подходящее):
//   1. shared и есть s-maxage      → его значение;
//   2. есть max-age                → его значение;
//   3. есть expires и date         → разница (expires − date) в секундах, но не меньше 0;
//   4. есть last-modified и date   → 10% от (date − last-modified) в секундах, округлить вниз;
//   5. иначе                       → 0.
// Даты — HTTP-даты вида 'Sun, 11 Oct 2026 12:00:00 GMT', разбирать через Date.parse.
// Некорректная дата в expires (например '0') означает «уже истёк» → 0.
function freshnessLifetime(headers, { shared = false } = {}) {
  return null;
}
`,
  solution: `
function freshnessLifetime(headers, { shared = false } = {}) {
  const dir = {};
  for (const part of String(headers['cache-control'] ?? '').toLowerCase().split(',')) {
    const [name, value] = part.trim().split('=');
    if (name) dir[name] = value === undefined ? true : Number(value);
  }
  if (shared && typeof dir['s-maxage'] === 'number') return dir['s-maxage'];
  if (typeof dir['max-age'] === 'number') return dir['max-age'];

  const date = Date.parse(headers['date']);
  if (headers['expires'] !== undefined && headers['date'] !== undefined) {
    const expires = Date.parse(headers['expires']);
    if (Number.isNaN(expires)) return 0;
    return Math.max(0, Math.floor((expires - date) / 1000));
  }
  if (headers['last-modified'] !== undefined && headers['date'] !== undefined) {
    const modified = Date.parse(headers['last-modified']);
    return Math.max(0, Math.floor(((date - modified) / 1000) * 0.1));
  }
  return 0;
}
`,
  tests: `
const DATE = 'Sun, 11 Oct 2026 12:00:00 GMT';

describe('freshnessLifetime', () => {
  it('max-age главнее всего остального', () => {
    expect(freshnessLifetime({ 'cache-control': 'max-age=600', expires: 'Sun, 11 Oct 2026 13:00:00 GMT', date: DATE })).toBe(600);
  });
  it('s-maxage — только для общего кэша', () => {
    const h = { 'cache-control': 'max-age=60, s-maxage=3600' };
    expect(freshnessLifetime(h, { shared: true })).toBe(3600);
    expect(freshnessLifetime(h)).toBe(60);
    expect(freshnessLifetime(h, { shared: false })).toBe(60);
  });
  it('браузер не смотрит на s-maxage и идёт дальше по списку', () => {
    expect(freshnessLifetime({ 'cache-control': 's-maxage=3600', expires: 'Sun, 11 Oct 2026 12:10:00 GMT', date: DATE })).toBe(600);
    expect(freshnessLifetime({ 'cache-control': 's-maxage=3600' })).toBe(0);
  });
  it('общий кэш без s-maxage берёт max-age', () => {
    expect(freshnessLifetime({ 'cache-control': 'max-age=60' }, { shared: true })).toBe(60);
  });
  it('max-age=0 — это ноль, а не «нет max-age»', () => {
    expect(freshnessLifetime({ 'cache-control': 'max-age=0', expires: 'Sun, 11 Oct 2026 13:00:00 GMT', date: DATE })).toBe(0);
  });
  it('Expires минус Date', () => {
    expect(freshnessLifetime({ expires: 'Sun, 11 Oct 2026 13:00:00 GMT', date: DATE })).toBe(3600);
  });
  it('Expires в прошлом или мусор — 0', () => {
    expect(freshnessLifetime({ expires: 'Sun, 11 Oct 2026 11:00:00 GMT', date: DATE })).toBe(0);
    expect(freshnessLifetime({ expires: '0', date: DATE })).toBe(0);
  });
  it('эвристика: 10% от возраста файла', () => {
    // изменён за 10 суток до ответа: 864 000 секунд → 86 400
    expect(freshnessLifetime({ 'last-modified': 'Thu, 01 Oct 2026 12:00:00 GMT', date: DATE })).toBe(86400);
  });
  it('эвристика округляется вниз', () => {
    // 1 час 5 секунд назад: 3605 с → 360,5 → 360
    expect(freshnessLifetime({ 'last-modified': 'Sun, 11 Oct 2026 10:59:55 GMT', date: DATE })).toBe(360);
  });
  it('Expires важнее эвристики', () => {
    expect(
      freshnessLifetime({ expires: 'Sun, 11 Oct 2026 12:10:00 GMT', 'last-modified': 'Thu, 01 Oct 2026 12:00:00 GMT', date: DATE }),
    ).toBe(600);
  });
  it('одного Last-Modified без Date мало, одного Date без Last-Modified тоже', () => {
    expect(freshnessLifetime({ 'last-modified': 'Thu, 01 Oct 2026 12:00:00 GMT' })).toBe(0);
    expect(freshnessLifetime({ date: DATE })).toBe(0);
    expect(freshnessLifetime({ expires: 'Sun, 11 Oct 2026 13:00:00 GMT' })).toBe(0);
  });
  it('ничего нет — 0', () => {
    expect(freshnessLifetime({})).toBe(0);
    expect(freshnessLifetime({ 'cache-control': 'public' })).toBe(0);
  });
  it('регистр директив не важен', () => {
    expect(freshnessLifetime({ 'cache-control': 'Public, MAX-AGE=30' })).toBe(30);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это нужно', text: 'Прежде чем решать «свежий ли ответ», кэш должен узнать, **сколько** ему положено быть свежим. Это число называют временем свежести (freshness lifetime). Сервер мог указать его тремя способами, а мог не указать вовсе — тогда кэш угадывает.' },
      { title: 'Явные директивы', text: 'Сначала `s-maxage` (только для общего кэша), потом `max-age`. Проверяем именно `typeof === "number"`, а не «значение истинно»: `max-age=0` — осознанное «сразу устарел» и должно вернуть 0, а не провалиться к `Expires`.', code: `if (shared && typeof dir['s-maxage'] === 'number') return dir['s-maxage'];\nif (typeof dir['max-age'] === 'number') return dir['max-age'];` },
      { title: 'Expires', text: 'Старый способ: абсолютная дата. Свежесть — разница с `Date` ответа (не с часами пользователя! Часы компьютера могут врать). Мусор вроде `Expires: 0` не разбирается как дата — по стандарту это «уже истёк».', code: `const expires = Date.parse(headers['expires']);\nif (Number.isNaN(expires)) return 0;\nreturn Math.max(0, Math.floor((expires - date) / 1000));` },
      { title: 'Эвристика 10%', text: 'Нет явных указаний, но есть `Last-Modified`: кэш рассуждает «файл не менялся 10 суток, вряд ли изменится в ближайшие сутки» — берёт 10% возраста. Считаем в секундах и округляем вниз.', code: `Math.floor(((date - modified) / 1000) * 0.1)` },
    ],
    mistakes: [
      'Сравнивать `Expires` с `Date.now()` (часы клиента) вместо заголовка `Date` ответа: при неточных часах на компьютере кэш «живёт» неправильно.',
      'Писать `if (dir["max-age"])`: `max-age=0` ложно и пойдёт в `Expires` или эвристику, хотя сервер явно сказал «0».',
      'Применять `s-maxage` и в браузерном кэше: это директива только для общих кэшей (CDN, прокси).',
    ],
  },
  hints: [
    'Директивы разбери так же, как в предыдущей задаче; проверяй `typeof значение === \'number\'`.',
    '`Date.parse` возвращает миллисекунды — для секунд дели на 1000 и округляй вниз через `Math.floor`.',
    'Порядок строгий: s-maxage (для shared) → max-age → expires → last-modified → 0. Каждый следующий шаг — только если предыдущих нет.',
  ],
});

export const cacheDecision = exercise({
  id: 'cache-decision',
  title: 'Реши, можно ли отдать ответ из кэша',
  level: 'M',
  starter: `
// cacheControl — значение заголовка Cache-Control (строка или пустая строка)
// age — сколько секунд ответ уже лежит в кэше
// Верни одно из:
//   'no-store'                — хранить нельзя вообще
//   'fresh'                   — можно отдать из кэша без запроса
//   'stale-while-revalidate'  — отдать из кэша и параллельно обновить
//   'revalidate'              — сначала спросить сервер (условный запрос)
function cacheDecision(cacheControl, age) {
  // твой код
}
`,
  solution: `
function cacheDecision(cacheControl, age) {
  const directives = {};
  for (const part of cacheControl.toLowerCase().split(',')) {
    const [name, value] = part.trim().split('=');
    if (name) directives[name] = value === undefined ? true : Number(value);
  }

  if (directives['no-store']) return 'no-store';
  if (directives['no-cache']) return 'revalidate';

  const maxAge = directives['max-age'];
  if (typeof maxAge !== 'number') return 'revalidate';
  if (age < maxAge) return 'fresh';

  const swr = directives['stale-while-revalidate'];
  if (typeof swr === 'number' && age < maxAge + swr) return 'stale-while-revalidate';
  return 'revalidate';
}
`,
  tests: `
describe('cacheDecision', () => {
  it('no-store побеждает всё', () => {
    expect(cacheDecision('max-age=600, no-store', 0)).toBe('no-store');
  });
  it('no-cache → перепроверка', () => {
    expect(cacheDecision('no-cache', 0)).toBe('revalidate');
  });
  it('no-cache важнее max-age: даже свежий по часам ответ перепроверяется', () => {
    expect(cacheDecision('max-age=600, no-cache', 10)).toBe('revalidate');
  });
  it('свежий ответ', () => {
    expect(cacheDecision('max-age=60', 59)).toBe('fresh');
  });
  it('ровно на границе уже не свежий', () => {
    expect(cacheDecision('max-age=60', 60)).toBe('revalidate');
  });
  it('stale-while-revalidate', () => {
    expect(cacheDecision('max-age=60, stale-while-revalidate=30', 75)).toBe('stale-while-revalidate');
    expect(cacheDecision('max-age=60, stale-while-revalidate=30', 95)).toBe('revalidate');
  });
  it('граница окна stale-while-revalidate: ровно max-age + swr уже не подходит', () => {
    expect(cacheDecision('max-age=60, stale-while-revalidate=30', 89)).toBe('stale-while-revalidate');
    expect(cacheDecision('max-age=60, stale-while-revalidate=30', 90)).toBe('revalidate');
  });
  it('регистр и пробелы не важны', () => {
    expect(cacheDecision('  Public,MAX-AGE=100 ', 5)).toBe('fresh');
  });
  it('без max-age и без заголовка — перепроверка', () => {
    expect(cacheDecision('public', 0)).toBe('revalidate');
    expect(cacheDecision('', 0)).toBe('revalidate');
  });
  it('max-age=0 — всегда перепроверка', () => {
    expect(cacheDecision('max-age=0', 0)).toBe('revalidate');
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Порядок вопросов', text: 'Кэш задаёт вопросы строго по очереди: можно ли хранить вообще (`no-store`)? Нужно ли перепроверять каждый раз (`no-cache`)? Ещё свежо (`age < max-age`)? Попадаем ли в окно `stale-while-revalidate`? Если на все «нет» — перепроверка.' },
      { title: 'Разбор заголовка', text: 'Режем по запятым, у каждой директивы имя и необязательное значение через `=`. Имена в нижнем регистр, значение — число. Директива без значения (`no-cache`) получает `true`.', code: `const [name, value] = part.trim().split('=');\nif (name) directives[name] = value === undefined ? true : Number(value);` },
      { title: 'no-store и no-cache идут первыми', text: 'Они важнее любых чисел: `max-age=600, no-cache` по часам свеж, но `no-cache` требует спросить сервер. Поэтому `no-store` и `no-cache` проверяются **до** сравнения возраста.', code: `if (directives['no-store']) return 'no-store';\nif (directives['no-cache']) return 'revalidate';` },
      { title: 'Свежесть и окно swr', text: 'Свеж, пока `age < maxAge` — строго меньше: на границе (`age === maxAge`) уже устарел. Окно `stale-while-revalidate` начинается с `maxAge` и длится `swr` секунд: до `maxAge + swr` не включая.', code: `if (age < maxAge) return 'fresh';\nif (typeof swr === 'number' && age < maxAge + swr) return 'stale-while-revalidate';\nreturn 'revalidate';` },
    ],
    mistakes: [
      'Сравнивать `age <= maxAge`: на границе ответ уже не свежий — свежесть кончается ровно в `max-age`.',
      'Проверять `no-cache` после `max-age`: тогда `max-age=600, no-cache` ошибочно вернёт `fresh`.',
      'Читать `swr` как «время, на которое продлить свежесть»: отсчёт идёт от `max-age`, окно — `[maxAge, maxAge + swr)`, а не от нуля.',
    ],
  },
  hints: [
    "Сначала разбери заголовок в объект директив: `split(',')`, затем каждую часть — по `=`.",
    'Порядок проверок важен: `no-store` → `no-cache` → `max-age` → `stale-while-revalidate`.',
    'Будь внимателен со строгими и нестрогими сравнениями: при `age === maxAge` ответ уже устарел.',
  ],
});

export const httpCache = exercise({
  id: 'http-cache',
  title: '🔧 Мини-кэш браузера',
  level: 'S',
  starter: `
// createHttpCache(server, clock) → { get(url, requestHeaders?) }
//   server({ url, headers }) → { status, headers, body } — «сеть»; имена заголовков в нижнем регистре
//   clock() → текущее время в секундах
//   get(url, requestHeaders = {}) → { status, body, source }
//     source: 'network'     — ответ пришёл с сервера (200 или другой статус);
//             'cache'       — свежая копия, на сервер не ходили;
//             'revalidated' — копия устарела, сервер ответил 304, отдали тело из кэша;
//             'stale'       — копия устарела, но попала в окно stale-while-revalidate:
//                             отдаём старое, а на сервер ходим сразу же «в фоне» и обновляем кэш.
//
// Правила:
//   • хранить только ответы 200 без no-store; Vary: * — тоже не хранить. Остальные статусы просто возвращаем;
//   • ключ кэша — url плюс значения заголовков запроса, перечисленных в Vary ответа (имена в нижнем регистре;
//     отсутствующий заголовок = пустая строка). Для одного url может быть несколько копий;
//   • возраст = clock() − время сохранения; свежесть и окно swr — как в cacheDecision: no-cache → всегда перепроверка,
//     age < max-age → 'cache', age < max-age + swr → 'stale', иначе (и без max-age) → перепроверка;
//   • перепроверка: если у копии есть etag — отправь запрос с заголовком if-none-match, иначе если есть
//     last-modified — с if-modified-since, иначе обычный запрос. Остальные заголовки запроса передавай как есть;
//   • ответ 304 после условного запроса: заголовки копии обновляются заголовками из 304, время сохранения = сейчас,
//     тело берётся из кэша (source 'revalidated'). Ответ 200 заменяет копию (если его можно хранить; нельзя — копию удалить);
//   • no-cache у копии значит: даже при age = 0 сначала условный запрос.
function createHttpCache(server, clock) {
  return {
    get(url, requestHeaders = {}) {
      return null;
    },
  };
}
`,
  solution: `
function createHttpCache(server, clock) {
  const store = new Map(); // url → массив копий-вариантов

  const lower = (h) => Object.fromEntries(Object.entries(h || {}).map(([k, v]) => [k.toLowerCase(), v]));

  const parse = (h) => {
    const d = {};
    for (const part of String(h || '').toLowerCase().split(',')) {
      const [name, value] = part.trim().split('=');
      if (name) d[name] = value === undefined ? true : Number(value);
    }
    return d;
  };

  const varyNames = (headers) =>
    String(headers['vary'] || '')
      .toLowerCase()
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const matches = (entry, req) => Object.keys(entry.varyValues).every((n) => (req[n] || '') === entry.varyValues[n]);

  function save(url, res, req) {
    const list = store.get(url) || [];
    const headers = lower(res.headers);
    const names = varyNames(headers);
    const cc = parse(headers['cache-control']);
    const varyValues = {};
    for (const n of names) varyValues[n] = req[n] || '';
    const rest = list.filter((e) => !matches(e, req));
    const storable = res.status === 200 && !cc['no-store'] && !names.includes('*');
    if (!storable) {
      store.set(url, rest);
      return;
    }
    rest.push({ headers, body: res.body, storedAt: clock(), varyValues });
    store.set(url, rest);
  }

  function fetchNew(url, req) {
    const res = server({ url, headers: { ...req } });
    save(url, res, req);
    return { status: res.status, body: res.body, source: 'network' };
  }

  function revalidate(url, req, entry) {
    const headers = { ...req };
    if (entry.headers['etag']) headers['if-none-match'] = entry.headers['etag'];
    else if (entry.headers['last-modified']) headers['if-modified-since'] = entry.headers['last-modified'];
    const conditional = 'if-none-match' in headers || 'if-modified-since' in headers;
    const res = server({ url, headers });
    if (res.status === 304 && conditional) {
      entry.headers = { ...entry.headers, ...lower(res.headers) };
      entry.storedAt = clock();
      return { status: 200, body: entry.body, source: 'revalidated' };
    }
    save(url, res, req);
    return { status: res.status, body: res.body, source: 'network' };
  }

  return {
    get(url, requestHeaders = {}) {
      const req = lower(requestHeaders);
      const entry = (store.get(url) || []).find((e) => matches(e, req));
      if (!entry) return fetchNew(url, req);

      const cc = parse(entry.headers['cache-control']);
      const age = clock() - entry.storedAt;
      if (!cc['no-cache'] && typeof cc['max-age'] === 'number') {
        if (age < cc['max-age']) return { status: 200, body: entry.body, source: 'cache' };
        const swr = cc['stale-while-revalidate'];
        if (typeof swr === 'number' && age < cc['max-age'] + swr) {
          const old = entry.body;
          revalidate(url, req, entry);
          return { status: 200, body: old, source: 'stale' };
        }
      }
      return revalidate(url, req, entry);
    },
  };
}
`,
  tests: `
let now = 0;
let calls = [];
const clock = () => now;
function setup(handler) {
  now = 0;
  calls = [];
  const server = (req) => {
    calls.push(req);
    return handler(req);
  };
  return createHttpCache(server, clock);
}
const ok = (body, headers = {}) => ({ status: 200, headers, body });

describe('createHttpCache', () => {
  it('первый запрос идёт в сеть, второй (пока свеж) — из кэша', () => {
    const cache = setup(() => ok('v1', { 'cache-control': 'max-age=60' }));
    expect(cache.get('/a')).toEqual({ status: 200, body: 'v1', source: 'network' });
    now = 59;
    expect(cache.get('/a')).toEqual({ status: 200, body: 'v1', source: 'cache' });
    expect(calls).toHaveLength(1);
  });

  it('свежесть кончается ровно в max-age', () => {
    const cache = setup(() => ok('v1', { 'cache-control': 'max-age=60' }));
    cache.get('/a');
    now = 60;
    expect(cache.get('/a').source).toBe('network');
    expect(calls).toHaveLength(2);
  });

  it('разные url не мешают друг другу', () => {
    const cache = setup((req) => ok(req.url, { 'cache-control': 'max-age=60' }));
    cache.get('/a');
    expect(cache.get('/b')).toEqual({ status: 200, body: '/b', source: 'network' });
    expect(cache.get('/a').body).toBe('/a');
  });

  it('устарел + ETag → условный запрос, 304 → тело из кэша', () => {
    const cache = setup((req) =>
      req.headers['if-none-match'] === '"v1"'
        ? { status: 304, headers: {}, body: '' }
        : ok('тело', { 'cache-control': 'max-age=60', etag: '"v1"' }),
    );
    cache.get('/a');
    now = 100;
    expect(cache.get('/a')).toEqual({ status: 200, body: 'тело', source: 'revalidated' });
    expect(calls[1].headers['if-none-match']).toBe('"v1"');
  });

  it('после 304 копия снова свежая: время сохранения обновилось', () => {
    const cache = setup((req) =>
      req.headers['if-none-match'] ? { status: 304, headers: {}, body: '' } : ok('x', { 'cache-control': 'max-age=60', etag: '"v1"' }),
    );
    cache.get('/a');
    now = 100;
    cache.get('/a'); // 304
    now = 150;
    expect(cache.get('/a').source).toBe('cache');
    now = 160;
    expect(cache.get('/a').source).toBe('revalidated');
    expect(calls).toHaveLength(3);
  });

  it('304 может обновить заголовки копии: новый max-age продлевает жизнь', () => {
    const cache = setup((req) =>
      req.headers['if-none-match']
        ? { status: 304, headers: { 'cache-control': 'max-age=1000' }, body: '' }
        : ok('x', { 'cache-control': 'max-age=60', etag: '"v1"' }),
    );
    cache.get('/a');
    now = 100;
    cache.get('/a'); // 304 с новым max-age
    now = 600;
    expect(cache.get('/a').source).toBe('cache');
  });

  it('содержимое изменилось: на условный запрос пришёл 200 — берём новое тело', () => {
    let version = 1;
    const cache = setup((req) => {
      if (req.headers['if-none-match'] === '"v' + version + '"') return { status: 304, headers: {}, body: '' };
      return ok('тело ' + version, { 'cache-control': 'max-age=60', etag: '"v' + version + '"' });
    });
    cache.get('/a');
    version = 2;
    now = 100;
    expect(cache.get('/a')).toEqual({ status: 200, body: 'тело 2', source: 'network' });
    now = 110;
    expect(cache.get('/a')).toEqual({ status: 200, body: 'тело 2', source: 'cache' });
  });

  it('вместо ETag работает Last-Modified', () => {
    const cache = setup((req) =>
      req.headers['if-modified-since']
        ? { status: 304, headers: {}, body: '' }
        : ok('x', { 'cache-control': 'max-age=10', 'last-modified': 'Thu, 01 Oct 2026 12:00:00 GMT' }),
    );
    cache.get('/a');
    now = 20;
    expect(cache.get('/a').source).toBe('revalidated');
    expect(calls[1].headers['if-modified-since']).toBe('Thu, 01 Oct 2026 12:00:00 GMT');
    expect(calls[1].headers['if-none-match']).toBeUndefined();
  });

  it('ETag важнее Last-Modified, если есть оба', () => {
    const cache = setup(() =>
      ok('x', { 'cache-control': 'max-age=10', etag: '"e"', 'last-modified': 'Thu, 01 Oct 2026 12:00:00 GMT' }),
    );
    cache.get('/a');
    now = 20;
    cache.get('/a');
    expect(calls[1].headers['if-none-match']).toBe('"e"');
    expect(calls[1].headers['if-modified-since']).toBeUndefined();
  });

  it('без валидаторов устаревшее скачивается заново обычным запросом', () => {
    const cache = setup(() => ok('x', { 'cache-control': 'max-age=10' }));
    cache.get('/a');
    now = 20;
    expect(cache.get('/a').source).toBe('network');
    expect(calls[1].headers['if-none-match']).toBeUndefined();
    expect(calls[1].headers['if-modified-since']).toBeUndefined();
  });

  it('no-store: не храним, каждый раз в сеть', () => {
    const cache = setup(() => ok('секрет', { 'cache-control': 'no-store, max-age=600' }));
    cache.get('/a');
    cache.get('/a');
    expect(calls).toHaveLength(2);
  });

  it('no-cache: хранится, но даже при age = 0 сначала условный запрос', () => {
    const cache = setup((req) =>
      req.headers['if-none-match'] ? { status: 304, headers: {}, body: '' } : ok('x', { 'cache-control': 'no-cache', etag: '"v1"' }),
    );
    cache.get('/a');
    expect(cache.get('/a').source).toBe('revalidated');
    expect(calls).toHaveLength(2);
  });

  it('no-cache важнее max-age', () => {
    const cache = setup((req) =>
      req.headers['if-none-match']
        ? { status: 304, headers: {}, body: '' }
        : ok('x', { 'cache-control': 'max-age=600, no-cache', etag: '"v1"' }),
    );
    cache.get('/a');
    now = 5;
    expect(cache.get('/a').source).toBe('revalidated');
  });

  it('без Cache-Control копия считается устаревшей сразу (эвристику не моделируем)', () => {
    const cache = setup(() => ok('x', { etag: '"v1"' }));
    cache.get('/a');
    expect(cache.get('/a').source).not.toBe('cache');
  });

  it('stale-while-revalidate: отдаём старое, в фоне обновляем, следующий запрос — уже новое', () => {
    let version = 1;
    const cache = setup((req) => {
      if (req.headers['if-none-match'] === '"v' + version + '"') return { status: 304, headers: {}, body: '' };
      return ok('тело ' + version, { 'cache-control': 'max-age=60, stale-while-revalidate=30', etag: '"v' + version + '"' });
    });
    cache.get('/a');
    version = 2;
    now = 70;
    expect(cache.get('/a')).toEqual({ status: 200, body: 'тело 1', source: 'stale' });
    expect(calls).toHaveLength(2); // фоновый запрос уже ушёл
    now = 75;
    expect(cache.get('/a')).toEqual({ status: 200, body: 'тело 2', source: 'cache' });
    expect(calls).toHaveLength(2);
  });

  it('за пределами окна swr — обычная перепроверка', () => {
    const cache = setup((req) =>
      req.headers['if-none-match']
        ? { status: 304, headers: {}, body: '' }
        : ok('x', { 'cache-control': 'max-age=60, stale-while-revalidate=30', etag: '"v1"' }),
    );
    cache.get('/a');
    now = 90;
    expect(cache.get('/a').source).toBe('revalidated');
  });

  it('Vary: разные значения заголовка — разные копии', () => {
    const cache = setup((req) =>
      ok('язык ' + (req.headers['accept-language'] || 'нет'), { 'cache-control': 'max-age=60', vary: 'Accept-Language' }),
    );
    expect(cache.get('/', { 'Accept-Language': 'ru' }).body).toBe('язык ru');
    expect(cache.get('/', { 'Accept-Language': 'en' }).body).toBe('язык en');
    expect(cache.get('/', { 'Accept-Language': 'ru' })).toEqual({ status: 200, body: 'язык ru', source: 'cache' });
    expect(cache.get('/', { 'Accept-Language': 'en' }).source).toBe('cache');
    expect(calls).toHaveLength(2);
  });

  it('Vary: отсутствующий заголовок — это тоже значение (пустая строка)', () => {
    const cache = setup((req) => ok(req.headers['accept-language'] ? 'ru' : 'любой', { 'cache-control': 'max-age=60', vary: 'accept-language' }));
    expect(cache.get('/').body).toBe('любой');
    expect(cache.get('/', { 'accept-language': 'ru' }).body).toBe('ru');
    expect(cache.get('/').body).toBe('любой');
    expect(calls).toHaveLength(2);
  });

  it('заголовки запроса, не названные в Vary, на ключ не влияют', () => {
    const cache = setup(() => ok('x', { 'cache-control': 'max-age=60' }));
    cache.get('/', { 'Accept-Language': 'ru' });
    expect(cache.get('/', { 'Accept-Language': 'en' }).source).toBe('cache');
  });

  it('Vary: * не хранится', () => {
    const cache = setup(() => ok('x', { 'cache-control': 'max-age=60', vary: '*' }));
    cache.get('/');
    cache.get('/');
    expect(calls).toHaveLength(2);
  });

  it('при перепроверке заголовки запроса уходят на сервер вместе с условными', () => {
    const cache = setup(() => ok('x', { 'cache-control': 'max-age=10', etag: '"e"', vary: 'accept-language' }));
    cache.get('/', { 'Accept-Language': 'ru' });
    now = 20;
    cache.get('/', { 'Accept-Language': 'ru' });
    expect(calls[1].headers['accept-language']).toBe('ru');
    expect(calls[1].headers['if-none-match']).toBe('"e"');
  });

  it('ошибки (404) не кэшируются и возвращаются как есть', () => {
    const cache = setup(() => ({ status: 404, headers: { 'cache-control': 'max-age=600' }, body: 'нет' }));
    expect(cache.get('/a')).toEqual({ status: 404, body: 'нет', source: 'network' });
    cache.get('/a');
    expect(calls).toHaveLength(2);
  });

  it('новый ответ с no-store удаляет старую копию', () => {
    let secret = false;
    const cache = setup(() =>
      secret ? ok('новый', { 'cache-control': 'no-store' }) : ok('старый', { 'cache-control': 'max-age=10', etag: '"e"' }),
    );
    cache.get('/a');
    secret = true;
    now = 20;
    expect(cache.get('/a').body).toBe('новый');
    expect(cache.get('/a').source).toBe('network');
    expect(calls).toHaveLength(3);
    expect(calls[2].headers['if-none-match']).toBeUndefined(); // старой копии уже нет, условного запроса нет
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что мы моделируем', text: 'Один браузерный кэш: у него есть «сеть» (функция `server`), часы и таблица сохранённых ответов. Каждый вызов `get` должен решить: ответить сразу, спросить сервер условно или скачать заново. Это та же лестница вопросов, что в `cacheDecision`, плюс хранение и условные запросы.' },
      { title: 'Хранилище и ключ', text: 'Копии лежат в `Map`: `url → массив копий`. Копий несколько, потому что `Vary` делит один URL на варианты: у каждой копии запоминаем значения заголовков запроса из `Vary` (`varyValues`). Копия подходит запросу, если все эти значения совпали.', code: `const matches = (entry, req) =>\n  Object.keys(entry.varyValues).every((n) => (req[n] || '') === entry.varyValues[n]);` },
      { title: 'Что можно хранить', text: 'Только `200` без `no-store` и без `Vary: *`. Остальное (404, 500) возвращаем, но не сохраняем. Если новый ответ нельзя хранить — старую копию надо убрать: иначе следующий `get` отдаст устаревшее вместо того, чтобы идти в сеть.' },
      { title: 'Решение внутри get', text: 'Нет копии — сеть. Есть — считаем возраст. `no-cache` пропускает проверку свежести совсем; иначе `age < max-age` даёт `cache`, `age < max-age + swr` — `stale` (вернуть старое тело, но тут же обновить копию), всё остальное — перепроверка.' },
      { title: 'Перепроверка', text: 'Добавляем к запросу `if-none-match` (если есть `etag`) или `if-modified-since`. `304` → копия остаётся, но обновляются её заголовки и время сохранения: она снова свежая. `200` → новая копия вместо старой. Для `stale` фоновая перепроверка — тот же `revalidate`, только результат не возвращается пользователю.', code: `if (res.status === 304 && conditional) {\n  entry.headers = { ...entry.headers, ...lower(res.headers) };\n  entry.storedAt = clock();\n  return { status: 200, body: entry.body, source: 'revalidated' };\n}` },
    ],
    mistakes: [
      'Забыть обновить `storedAt` после `304`: копия останется «старой» и каждый следующий запрос будет снова перепроверять.',
      'Хранить варианты по `Vary` в одной ячейке: ответ на `Accept-Language: ru` отдадут английскому запросу.',
      'Вернуть из `stale` уже новое тело: смысл `stale-while-revalidate` — пользователь получает **старое** мгновенно, новое увидит следующий запрос.',
      'Оставить старую копию после ответа `no-store`: чувствительные данные продолжат жить в кэше.',
    ],
  },
  hints: [
    'Начни с самого простого: нет копии → сервер → сохранить → вернуть `source: "network"`. Потом добавляй свежесть, потом условные запросы.',
    'Выдели маленькие функции: `parse(header)`, `matches(entry, req)`, `save(url, res, req)`, `revalidate(url, req, entry)` — так `get` читается как список вопросов.',
    'Для `stale` фоновый запрос в этой модели выполняется сразу, до возврата: сначала запомни старое тело, потом вызови `revalidate`, потом верни старое.',
  ],
});
