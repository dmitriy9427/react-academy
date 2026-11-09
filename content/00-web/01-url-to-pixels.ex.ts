import { exercise, quiz } from '../../src/data/types';

export const dnsOrder = quiz({
  id: 'dns-order',
  level: 'J',
  question: 'В каком порядке происходят шаги при первом заходе на `https://shop.example`?',
  options: [
    { text: 'TCP → DNS → TLS → HTTP', explain: 'Чтобы открыть TCP-соединение, нужен IP-адрес — его даёт DNS.' },
    { text: 'DNS → TCP → TLS → HTTP', correct: true, explain: 'Сначала узнаём IP, затем рукопожатие TCP, затем TLS поверх него и только потом HTTP-запрос.' },
    { text: 'DNS → TLS → TCP → HTTP', explain: 'TLS работает поверх уже установленного TCP-соединения (в HTTP/3 — поверх QUIC, но и там сначала нужен IP).' },
    { text: 'HTTP → DNS → TCP', explain: 'HTTP-запрос — последний шаг: его не во что отправить, пока нет соединения.' },
  ],
});

export const rttQuiz = quiz({
  id: 'rtt',
  level: 'M',
  question: 'Почему для мобильного интернета критичен именно **RTT** (время туда-обратно), а не ширина канала?',
  options: [
    {
      text: 'Каждое рукопожатие (DNS, TCP, TLS) — это полный круг до сервера и обратно, и они идут последовательно',
      correct: true,
      explain: 'DNS + TCP + TLS 1.2 + сам запрос — 5 кругов до первого байта HTML. При RTT 300 мс это полторы секунды, и никакая ширина канала их не сократит: в эти круги почти нет данных.',
    },
    { text: 'Ширина канала на мобильных всегда больше, чем на проводе', explain: 'Нет. Дело не в ширине: маленький HTML упирается в задержку, а не в пропускную способность.' },
    { text: 'RTT влияет только на видео', explain: 'RTT влияет на каждое новое соединение и каждый запрос: любой обмен «спросил — ответили» стоит минимум один круг.' },
  ],
});

export const hashQuiz = quiz({
  id: 'url-hash-server',
  level: 'J',
  question: 'Пользователь открыл ссылку ниже. Что окажется в первой строке HTTP-запроса, которую получит сервер?',
  code: `https://shop.example:443/catalog/shoes?size=42&color=red#reviews`,
  options: [
    { text: '`GET /catalog/shoes?size=42&color=red HTTP/1.1`', correct: true, explain: 'Путь и query уходят на сервер. Хост — в отдельном заголовке `Host`, схема и порт определяют, куда и как подключаться, а hash остаётся в браузере.' },
    { text: '`GET /catalog/shoes?size=42&color=red#reviews HTTP/1.1`', explain: 'Hash (фрагмент) браузер не отправляет никогда: он нужен только странице — прокрутить к якорю или выбрать экран в hash-роутере.' },
    { text: '`GET https://shop.example:443/catalog/shoes?size=42&color=red HTTP/1.1`', explain: 'Полный адрес в стартовой строке шлют только прокси-серверу. Обычному серверу — путь и query, а имя хоста — в заголовке `Host`.' },
    { text: '`GET /catalog/shoes HTTP/1.1`, а параметры — отдельным заголовком', explain: 'Query — часть цели запроса, он идёт в стартовой строке сразу после пути, через `?`.' },
  ],
});

export const parseQuery = exercise({
  id: 'parse-query',
  title: 'Разбери query-строку',
  level: 'J',
  starter: `
// Верни объект с параметрами из URL.
// Повторяющиеся ключи собирай в массив, значения декодируй (%D0%94 → «Д», + → пробел).
// parseQuery('https://a.dev/?tag=js&tag=css&q=a+b') → { tag: ['js', 'css'], q: 'a b' }
function parseQuery(url) {
  // твой код
}
`,
  solution: `
function parseQuery(url) {
  const params = new URL(url).searchParams;
  const result = {};
  for (const [key, value] of params) {
    if (key in result) {
      result[key] = [].concat(result[key], value);
    } else {
      result[key] = value;
    }
  }
  return result;
}
`,
  tests: `
describe('parseQuery', () => {
  it('простые параметры', () => {
    expect(parseQuery('https://a.dev/search?q=react&page=2')).toEqual({ q: 'react', page: '2' });
  });
  it('без параметров — пустой объект', () => {
    expect(parseQuery('https://a.dev/')).toEqual({});
  });
  it('декодирует значения', () => {
    expect(parseQuery('https://a.dev/?name=%D0%94%D0%B8%D0%BC%D0%B0&q=a+b')).toEqual({ name: 'Дима', q: 'a b' });
  });
  it('повторяющиеся ключи → массив', () => {
    expect(parseQuery('https://a.dev/?tag=js&tag=css&tag=html')).toEqual({ tag: ['js', 'css', 'html'] });
  });
  it('игнорирует hash', () => {
    expect(parseQuery('https://a.dev/?a=1#section')).toEqual({ a: '1' });
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Не разбирать руками', text: 'Строку можно порезать по `?`, `&` и `=`, но тогда придётся самому декодировать `%D0%94`, превращать `+` в пробел и отрезать hash. Всё это уже умеет встроенный класс `URL`: его свойство `searchParams` — готовый разобранный query.', code: `const params = new URL(url).searchParams;` },
      { title: 'Пройти по парам', text: '`URLSearchParams` итерируемый: `for...of` выдаёт пары `[ключ, значение]` в порядке появления, уже декодированные. Повторяющийся ключ встретится несколько раз.', code: `for (const [key, value] of params) { /* ... */ }` },
      { title: 'Повторы — в массив', text: 'Первый раз кладём строку. Если ключ уже есть, `[].concat(старое, новое)` делает массив и в случае «было строкой», и в случае «уже массив»: `concat` раскрывает массивы и добавляет одиночные значения.', code: `result[key] = key in result ? [].concat(result[key], value) : value;` },
      { title: 'Проверить на hash', text: 'Hash `#section` не входит в `searchParams` — его отрезал парсер `URL`, отдельно ничего делать не нужно.' },
    ],
    mistakes: [
      'Резать строку по `&` и `=` вручную: ломается на `%26` (закодированный `&`), на `+` и на значениях с `=` внутри.',
      'Использовать `Object.fromEntries(params)`: при повторах останется только последнее значение, массив не получится.',
      'Возвращать массив всегда, даже для одиночных ключей: контракт задачи — строка для одного значения.',
    ],
  },
  hints: [
    'Не парси руками: в JS есть встроенный класс `URL`, у него есть свойство `searchParams`.',
    '`URLSearchParams` итерируемый: `for (const [key, value] of params)`.',
    'Для повторов проверь, есть ли ключ в результате, и превращай значение в массив: `[].concat(old, value)`.',
  ],
});

export const searchUrlBug = exercise({
  id: 'search-url-bug',
  title: 'Поиск по «c++ & c#» ищет не то',
  level: 'J',
  kind: 'bug',
  starter: `
// Адрес страницы поиска: путь /search, параметр q — текст запроса,
// page — номер страницы (если page равен 1, параметр не добавляем).
// buildSearchUrl('react', 2) → '/search?q=react&page=2'
// Баг: пользователь ищет «c++ & c#», а сервер получает q = «c  ». Найди и исправь.
function buildSearchUrl(q, page) {
  let url = '/search?q=' + q;
  if (page > 1) url += '&page=' + page;
  return url;
}
`,
  solution: `
function buildSearchUrl(q, page) {
  const params = new URLSearchParams({ q });
  if (page > 1) params.set('page', String(page));
  return '/search?' + params.toString();
}
`,
  tests: `
const read = (url) => new URL(url, 'https://shop.example').searchParams;

describe('buildSearchUrl', () => {
  it('обычный запрос', () => {
    const p = read(buildSearchUrl('react', 2));
    expect(p.get('q')).toBe('react');
    expect(p.get('page')).toBe('2');
  });
  it('путь /search и без page на первой странице', () => {
    const url = buildSearchUrl('react', 1);
    expect(url.startsWith('/search?')).toBe(true);
    expect(read(url).has('page')).toBe(false);
  });
  it('плюс не превращается в пробел', () => {
    expect(read(buildSearchUrl('c++', 1)).get('q')).toBe('c++');
  });
  it('& не разрезает параметр', () => {
    const p = read(buildSearchUrl('tom & jerry', 3));
    expect(p.get('q')).toBe('tom & jerry');
    expect(p.get('page')).toBe('3');
  });
  it('# не обрезает адрес', () => {
    expect(read(buildSearchUrl('c#', 1)).get('q')).toBe('c#');
    expect(read(buildSearchUrl('c#', 2)).get('page')).toBe('2');
  });
  it('= и кириллица доходят как есть', () => {
    expect(read(buildSearchUrl('a=b', 1)).get('q')).toBe('a=b');
    expect(read(buildSearchUrl('кроссовки 42', 1)).get('q')).toBe('кроссовки 42');
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизвести', text: 'Склеим руками: `/search?q=c++ & c#&page=2`. Парсер видит `#` — всё после него hash, на сервер не уйдёт. Остаётся `q=c++ & c`, `&` начинает новый параметр ` c` без значения, а `+` в query означает пробел. Итог: `q = "c  "`, страницы нет.' },
      { title: 'Почему так', text: 'Символы `?`, `&`, `=`, `#`, `+`, `%` в URL служебные. Если они нужны как данные, их кодируют: `&` → `%26`, `#` → `%23`, `+` → `%2B`. Склейка строк этого не делает.' },
      { title: 'Исправить', text: '`URLSearchParams` кодирует каждое значение сам: пробел станет `+`, `&` — `%26`, кириллица — байтами UTF-8 через `%`.', code: `const params = new URLSearchParams({ q });\nif (page > 1) params.set('page', String(page));\nreturn '/search?' + params.toString();` },
      { title: 'Другой способ', text: 'Можно оставить склейку, но каждое значение пропустить через `encodeURIComponent(q)`: он тоже кодирует `&`, `#`, `+`, `=` (пробел — как `%20`).' },
    ],
    mistakes: [
      '`encodeURI` вместо `encodeURIComponent`: `encodeURI` оставляет `&`, `#`, `+`, `=` как есть — он для целого адреса, а не для значения параметра.',
      'Кодировать всю строку `/search?q=...` целиком: служебные `?` и `&` тоже закодируются, и параметров не станет.',
      'Чинить только `&` через `replace`: остаются `#`, `+`, `%`, и следующий баг придёт с другим символом.',
    ],
  },
  hints: [
    'Подставь в код `q = "c++ & c#"` и выпиши получившуюся строку. Какие символы в ней служебные?',
    'Значение параметра нужно закодировать. Встроенный способ — `new URLSearchParams({ q })` или `encodeURIComponent(q)`.',
  ],
});

export const resolveUrl = exercise({
  id: 'resolve-url',
  title: '🔧 Свой new URL(относительный, базовый)',
  level: 'S',
  starter: `
// resolveUrl(base, ref) — абсолютный адрес, в который превратится ссылка ref на странице base.
// Как new URL(ref, base).href, но без new URL (тест его отключает).
// base — всегда полный адрес вида схема://хост/путь?query#hash (путь начинается с /, query и hash могут быть пустыми).
// ref бывает:
//   'http://x.dev/a'     — полный адрес со схемой: берётся он (точки в пути убрать);
//   '//cdn.example/a.js' — без схемы: схема от base, остальное от ref;
//   '/about'             — от корня: схема и хост от base;
//   '?page=2'            — путь от base, query новый, hash пропадает;
//   '#reviews'           — всё от base, hash новый;
//   ''                   — base без hash;
//   'a.html', './a/', '../b', '..' — относительный путь: от «папки» base (путь до последнего /),
//                          затем сегменты '.' выбросить, '..' — подняться на уровень (выше корня нельзя).
// Если путь кончается на '.' или '..', результат кончается на '/'.
function resolveUrl(base, ref) {
  return base;
}
`,
  solution: `
const ABS = /^([a-z][a-z0-9+.-]*:)\\/\\/([^/?#]*)([^?#]*)(\\?[^#]*)?(#.*)?$/i;

function removeDots(path) {
  const segs = path.split('/').slice(1);
  const out = [];
  segs.forEach((seg, i) => {
    const last = i === segs.length - 1;
    if (seg === '.' || seg === '..') {
      if (seg === '..') out.pop();
      if (last) out.push('');
    } else {
      out.push(seg);
    }
  });
  return '/' + out.join('/');
}

function resolveUrl(base, ref) {
  const [, scheme, host, path, query = '', hash = ''] = base.match(ABS);
  if (/^[a-z][a-z0-9+.-]*:/i.test(ref)) {
    const [, s, h, p, q = '', f = ''] = ref.match(ABS);
    return s + '//' + h + removeDots(p || '/') + q + f;
  }
  if (ref.startsWith('//')) return resolveUrl(base, scheme + ref);
  if (ref === '') return scheme + '//' + host + path + query;
  if (ref.startsWith('#')) return scheme + '//' + host + path + query + ref;
  if (ref.startsWith('?')) return scheme + '//' + host + path + ref;

  const [, rpath, rquery = '', rhash = ''] = ref.match(/^([^?#]*)(\\?[^#]*)?(#.*)?$/);
  const dir = path.slice(0, path.lastIndexOf('/') + 1);
  const merged = rpath.startsWith('/') ? rpath : dir + rpath;
  return scheme + '//' + host + removeDots(merged) + rquery + rhash;
}
`,
  tests: `
const BASE = 'https://shop.example/catalog/shoes/list.html?size=42#top';

// Во время вызова настоящий URL отключён — нужно собрать адрес самому
function r(base, ref) {
  const Real = globalThis.URL;
  globalThis.URL = function () { throw new Error('Без new URL: собери адрес сам'); };
  try { return resolveUrl(base, ref); } finally { globalThis.URL = Real; }
}

describe('resolveUrl', () => {
  it('имя файла — рядом с текущим', () => {
    expect(r(BASE, 'guide.html')).toBe('https://shop.example/catalog/shoes/guide.html');
    expect(r(BASE, './guide.html')).toBe('https://shop.example/catalog/shoes/guide.html');
  });
  it('../ поднимается на папку, выше корня нельзя', () => {
    expect(r(BASE, '../bags/')).toBe('https://shop.example/catalog/bags/');
    expect(r(BASE, '../../../x')).toBe('https://shop.example/x');
  });
  it('путь от корня', () => {
    expect(r(BASE, '/about')).toBe('https://shop.example/about');
    expect(r(BASE, '/a/./b/../../c')).toBe('https://shop.example/c');
  });
  it('только query: путь прежний, hash пропал', () => {
    expect(r(BASE, '?page=2')).toBe('https://shop.example/catalog/shoes/list.html?page=2');
  });
  it('только hash и пустая ссылка', () => {
    expect(r(BASE, '#reviews')).toBe('https://shop.example/catalog/shoes/list.html?size=42#reviews');
    expect(r(BASE, '')).toBe('https://shop.example/catalog/shoes/list.html?size=42');
  });
  it('без схемы и полный адрес', () => {
    expect(r(BASE, '//cdn.example/app.js')).toBe('https://cdn.example/app.js');
    expect(r('http://a.dev/x/y', '//cdn.example/app.js')).toBe('http://cdn.example/app.js');
    expect(r(BASE, 'http://other.example/a/./b/../c')).toBe('http://other.example/a/c');
  });
  it('путь кончается на . или ..', () => {
    expect(r(BASE, './')).toBe('https://shop.example/catalog/shoes/');
    expect(r(BASE, '..')).toBe('https://shop.example/catalog/');
    expect(r(BASE, 'a/..')).toBe('https://shop.example/catalog/shoes/');
  });
  it('у относительного пути свои query и hash', () => {
    expect(r(BASE, 'sizes/../img/1.png?x=1#y')).toBe('https://shop.example/catalog/shoes/img/1.png?x=1#y');
  });
  it('база без query и с путём-папкой', () => {
    expect(r('https://a.dev/docs/', 'intro')).toBe('https://a.dev/docs/intro');
    expect(r('https://a.dev/docs', 'intro')).toBe('https://a.dev/intro');
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Разобрать base', text: 'Одна регулярка режет абсолютный адрес на пять частей: схема с двоеточием, хост (до первого `/`, `?` или `#`), путь, query с `?`, hash с `#`. Пустые части — пустые строки.', code: `const [, scheme, host, path, query = '', hash = ''] = base.match(ABS);` },
      { title: 'Короткие случаи — по первому символу', text: 'Схема в начале — адрес полный. `//` — подставить схему base и решить заново. `#` — всё от base, новый hash. `?` — путь от base, новый query. Пустая строка — base без hash.', code: `if (ref.startsWith('//')) return resolveUrl(base, scheme + ref);\nif (ref.startsWith('#')) return scheme + '//' + host + path + query + ref;` },
      { title: 'Склеить путь', text: 'Путь от `/` берётся как есть. Иначе — «папка» base (всё до последнего `/` включительно) плюс путь ссылки: `/catalog/shoes/list.html` + `../bags/` → `/catalog/shoes/../bags/`.', code: `const dir = path.slice(0, path.lastIndexOf('/') + 1);\nconst merged = rpath.startsWith('/') ? rpath : dir + rpath;` },
      { title: 'Убрать точки стеком', text: 'Режем путь по `/` и идём по сегментам: обычный — в стек, `.` — пропустить, `..` — снять верхний (на пустом стеке `pop` ничего не делает — это и есть «выше корня нельзя»). Если `.` или `..` последний, в конце нужен `/`, поэтому кладём пустой сегмент.', code: `if (seg === '..') out.pop();\nif (last) out.push('');` },
      { title: 'Собрать', text: 'Схема, `//`, хост, путь без точек, query и hash ссылки. Пример целиком: `/catalog/shoes/../bags/` → стек `catalog`, `shoes`, затем `..` снял `shoes`, затем `bags` и пустой сегмент → `/catalog/bags/`.' },
    ],
    mistakes: [
      'Брать «папку» как путь целиком: `list.html` тоже считается сегментом, ссылка `guide.html` должна заменить его, а не встать после.',
      'Для `?page=2` оставлять старый hash или старый query: query заменяется целиком, hash пропадает.',
      'Убирать `..` через `replace` регуляркой за один проход: `a/b/../../c` требует двух подъёмов, и после замены могут появиться новые пары.',
      'Забыть конечный `/` для `./` и `..`: `new URL(\'..\', base)` даёт папку, а не файл.',
    ],
  },
  hints: [
    'Сначала разбери base на схему, хост, путь, query и hash — регуляркой `^(схема:)//(хост)(путь)(?query)?(#hash)?$`.',
    'Относительный путь: возьми путь base до последнего `/` включительно и допиши к нему путь ссылки.',
    'Точки убирай стеком сегментов: обычный — `push`, `..` — `pop`, `.` — пропустить.',
  ],
});

export const firstByteTime = exercise({
  id: 'first-byte-time',
  title: 'Сколько ждать первый байт',
  level: 'M',
  starter: `
// firstByteTime({ rtt, dnsCached, tls, reused, serverMs }) → { dns, tcp, tls, wait, total } (всё в мс)
//   rtt       — время туда-обратно до сервера (и до DNS-резолвера — для простоты то же);
//   dnsCached — IP хоста уже в кэше браузера или ОС;
//   tls       — 'none' (http://), '1.2' или '1.3';
//   reused    — соединение к хосту уже открыто (keep-alive): ни DNS, ни рукопожатий;
//   serverMs  — сколько сервер готовит ответ.
// Стоимость: DNS — 1 RTT, TCP — 1 RTT, TLS 1.2 — 2 RTT, TLS 1.3 — 1 RTT,
// wait — запрос и первый байт ответа: 1 RTT + serverMs. total — сумма.
function firstByteTime({ rtt, dnsCached, tls, reused, serverMs }) {
  return { dns: 0, tcp: 0, tls: 0, wait: 0, total: 0 };
}
`,
  solution: `
function firstByteTime({ rtt, dnsCached, tls, reused, serverMs }) {
  const TLS_RTT = { none: 0, '1.2': 2, '1.3': 1 };
  const dns = reused || dnsCached ? 0 : rtt;
  const tcp = reused ? 0 : rtt;
  const tlsMs = reused ? 0 : TLS_RTT[tls] * rtt;
  const wait = rtt + serverMs;
  return { dns, tcp, tls: tlsMs, wait, total: dns + tcp + tlsMs + wait };
}
`,
  tests: `
const cold = { rtt: 100, dnsCached: false, tls: '1.3', reused: false, serverMs: 0 };

describe('firstByteTime', () => {
  it('первый заход, TLS 1.3, RTT 100: 4 круга', () => {
    expect(firstByteTime(cold)).toEqual({ dns: 100, tcp: 100, tls: 100, wait: 100, total: 400 });
  });
  it('TLS 1.2 — два круга на шифрование', () => {
    expect(firstByteTime({ ...cold, tls: '1.2', rtt: 300, serverMs: 50 })).toEqual({ dns: 300, tcp: 300, tls: 600, wait: 350, total: 1550 });
  });
  it('http без TLS', () => {
    expect(firstByteTime({ ...cold, tls: 'none', rtt: 20 })).toEqual({ dns: 20, tcp: 20, tls: 0, wait: 20, total: 60 });
  });
  it('DNS в кэше', () => {
    expect(firstByteTime({ ...cold, dnsCached: true, serverMs: 30 })).toEqual({ dns: 0, tcp: 100, tls: 100, wait: 130, total: 330 });
  });
  it('открытое соединение: только запрос и сервер', () => {
    expect(firstByteTime({ ...cold, tls: '1.2', reused: true, serverMs: 40 })).toEqual({ dns: 0, tcp: 0, tls: 0, wait: 140, total: 140 });
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считаем', text: 'Время до первого байта — сумма последовательных шагов. Каждый шаг, где нужно спросить и дождаться ответа, стоит целое число RTT, плюс сервер думает `serverMs`.' },
      { title: 'Таблица стоимостей', text: 'TLS — словарь «версия → число кругов», чтобы не писать цепочку `if`.', code: `const TLS_RTT = { none: 0, '1.2': 2, '1.3': 1 };` },
      { title: 'Что отменяет кэш и keep-alive', text: 'Открытое соединение отменяет всё, кроме запроса: адрес известен, рукопожатия сделаны. DNS в кэше отменяет только DNS.', code: `const dns = reused || dnsCached ? 0 : rtt;\nconst tcp = reused ? 0 : rtt;\nconst tlsMs = reused ? 0 : TLS_RTT[tls] * rtt;` },
      { title: 'Ожидание и сумма', text: 'Запрос и первый байт — всегда 1 RTT плюс работа сервера. Проверка на числах: RTT 300, TLS 1.2, сервер 50 → 300 + 300 + 600 + 350 = 1550 мс.', code: `const wait = rtt + serverMs;` },
    ],
    mistakes: [
      'Считать DNS при открытом соединении: адрес уже известен, соединение не переустанавливается.',
      'Пропустить сам запрос (`wait`): даже после всех рукопожатий нужен круг на «спросил — получил первый байт».',
      'Считать TLS 1.3 за два круга, как 1.2: в 1.3 клиент сразу шлёт свою часть ключа, второй круг не нужен.',
    ],
  },
  hints: [
    'Каждое рукопожатие — целое число RTT: заведи таблицу «шаг → сколько кругов».',
    '`reused` обнуляет DNS, TCP и TLS; `dnsCached` — только DNS.',
    '`wait` есть всегда: `rtt + serverMs`.',
  ],
});
