import { exercise, quiz } from '../../src/data/types';

export const corsWho = quiz({
  id: 'cors-who',
  level: 'J',
  question: 'Запрос `fetch` со страницы `https://app.example` на `https://api.other` упал с CORS-ошибкой. Что произошло на самом деле?',
  options: [
    {
      text: 'Сервер, скорее всего, получил запрос и ответил, но браузер не отдал ответ JS-коду, потому что в нём нет нужных `Access-Control-Allow-*` заголовков',
      correct: true,
      explain:
        'CORS — проверка на стороне браузера. Простой запрос (GET, POST формы) уходит сразу, сервер его обрабатывает и даже выполняет действие; браузер прячет только ответ. Поэтому CORS **не защищает** сервер от CSRF: для этого нужны SameSite-куки и CSRF-токены. Исключение — непростой запрос: там сначала идёт preflight, и при отказе сам запрос не отправляется.',
    },
    { text: 'Сервер отклонил запрос, потому что домен чужой', explain: 'Сервер про CORS ничего не решает, он лишь присылает заголовки. Решает браузер — поэтому `curl` и Postman тот же запрос выполняют без ошибок.' },
    { text: 'Запрос не ушёл из-за файрвола', explain: 'Сетевая ошибка в JS выглядит так же (`TypeError: Failed to fetch`), но в консоли тогда нет слов «blocked by CORS policy», а во вкладке Network нет ответа.' },
  ],
});

export const sameSite = quiz({
  id: 'same-site',
  level: 'M',
  question: 'Кука `session` выставлена с `SameSite=Lax`. В каком случае браузер её **не** отправит?',
  options: [
    { text: 'Пользователь перешёл по ссылке с другого сайта (GET, навигация верхнего уровня)', explain: 'Lax пропускает переход верхнего уровня методом GET — иначе ты оказывался бы разлогинен при каждом переходе из поиска или из письма.' },
    { text: 'Чужой сайт отправляет на твой домен POST-форму', correct: true, explain: 'Это классический CSRF, и Lax его блокирует: межсайтовый запрос с небезопасным методом (POST) куку не несёт.' },
    { text: 'Твой же сайт делает fetch на свой API', explain: 'Это запрос внутри одного сайта — SameSite на него не влияет, кука уходит.' },
  ],
});

export const corsFix = quiz({
  id: 'cors-fix',
  level: 'M',
  question:
    'Фронтенд на `https://shop.example` делает `fetch("https://api.other.example/me", { credentials: "include" })`. В консоли: `No \'Access-Control-Allow-Origin\' header is present`. В код-ревью предложили «исправления». Какие из них **не работают или опасны**? (несколько ответов)',
  options: [
    {
      text: 'Добавить в `fetch` опцию `mode: "no-cors"`',
      correct: true,
      explain: 'Ошибка исчезнет, но ответ станет «непрозрачным» (opaque): `status` равен 0, тело пустое, заголовков нет. Это режим для «отправил и забыл», прочитать данные так нельзя.',
    },
    {
      text: 'Добавить в запрос заголовок `Access-Control-Allow-Origin: *`',
      correct: true,
      explain: 'Это заголовок **ответа**: разрешение даёт сервер, а не клиент. Хуже того, свой заголовок делает запрос непростым — появится preflight, который тоже упадёт.',
    },
    {
      text: 'На сервере копировать любой пришедший `Origin` в `Access-Control-Allow-Origin` и ставить `Allow-Credentials: true`',
      correct: true,
      explain: 'Ошибка уйдёт, но теперь **любой** сайт сможет читать личные данные залогиненного пользователя: evil.example делает тот же fetch с куками, а сервер разрешает. Сравнивать Origin нужно со списком разрешённых.',
    },
    {
      text: 'На сервере отвечать `Access-Control-Allow-Origin: https://shop.example`, `Access-Control-Allow-Credentials: true` и `Vary: Origin`',
      explain: 'Это правильное исправление: точный origin (с куками `*` нельзя), разрешение на куки и `Vary: Origin`, чтобы кэш не отдал этот ответ другому origin.',
    },
    {
      text: 'Отдавать API с того же origin: `https://shop.example/api/*` проксировать на бэкенд (nginx в проде, `server.proxy` в Vite при разработке)',
      explain: 'Тоже правильно: запрос становится same-origin, CORS не участвует вовсе, и куки можно оставить `SameSite=Strict` или `Lax`.',
    },
  ],
});

export const sameOriginSite = exercise({
  id: 'same-origin-site',
  title: 'Origin или site?',
  level: 'J',
  starter: `
// isSameOrigin(a, b) — true, если у двух адресов совпадают схема, хост и порт.
//   Порт по умолчанию: 80 для http, 443 для https ('https://x.com' и 'https://x.com:443' — один origin).
//
// isSameSite(a, b, suffixes) — true, если совпадают схема и регистрируемый домен (eTLD+1).
//   suffixes — список публичных суффиксов, например ['com', 'github.io', 'co.uk'].
//   Регистрируемый домен = самый длинный подходящий суффикс + одна метка слева от него:
//     'api.shop.co.uk' при ['uk', 'co.uk'] → 'shop.co.uk'.
//   Если ни один суффикс не подошёл, суффиксом считается последняя метка ('a.shop.ru' → 'shop.ru').
//   Хост из одной метки ('localhost') — сам себе сайт.
function isSameOrigin(a, b) {
  // твой код
}

function isSameSite(a, b, suffixes) {
  // твой код
}
`,
  solution: `
function isSameOrigin(a, b) {
  return new URL(a).origin === new URL(b).origin;
}

function registrableDomain(host, suffixes) {
  const labels = host.split('.');
  let suffixLen = 1;
  for (const s of suffixes) {
    const n = s.split('.').length;
    if (n > suffixLen && (host === s || host.endsWith('.' + s))) suffixLen = n;
  }
  if (labels.length <= suffixLen) return host;
  return labels.slice(-suffixLen - 1).join('.');
}

function isSameSite(a, b, suffixes) {
  const ua = new URL(a);
  const ub = new URL(b);
  return ua.protocol === ub.protocol && registrableDomain(ua.hostname, suffixes) === registrableDomain(ub.hostname, suffixes);
}
`,
  tests: `
const PSL = ['com', 'io', 'github.io', 'uk', 'co.uk', 'example'];

describe('isSameOrigin', () => {
  it('порт по умолчанию и путь не важны', () => {
    expect(isSameOrigin('https://shop.com/a?x=1', 'https://shop.com:443/b#top')).toBe(true);
    expect(isSameOrigin('http://shop.com', 'http://shop.com:80/')).toBe(true);
  });
  it('другая схема, порт или хост — другой origin', () => {
    expect(isSameOrigin('https://shop.com', 'http://shop.com')).toBe(false);
    expect(isSameOrigin('http://localhost:3000', 'http://localhost:5173')).toBe(false);
    expect(isSameOrigin('https://shop.com', 'https://api.shop.com')).toBe(false);
  });
  it('регистр хоста не важен', () => {
    expect(isSameOrigin('https://Shop.COM', 'https://shop.com')).toBe(true);
  });
});

describe('isSameSite', () => {
  it('поддомены одного домена — один сайт', () => {
    expect(isSameSite('https://api.shop.com', 'https://shop.com', PSL)).toBe(true);
    expect(isSameSite('https://a.b.shop.com/x', 'https://cdn.shop.com:8443', PSL)).toBe(true);
  });
  it('разные домены — разные сайты', () => {
    expect(isSameSite('https://shop.com', 'https://evil.com', PSL)).toBe(false);
  });
  it('github.io — публичный суффикс: чужие страницы на нём — разные сайты', () => {
    expect(isSameSite('https://alice.github.io', 'https://bob.github.io', PSL)).toBe(false);
    expect(isSameSite('https://alice.github.io/a', 'https://alice.github.io/b', PSL)).toBe(true);
  });
  it('выбирается самый длинный суффикс', () => {
    expect(isSameSite('https://shop.co.uk', 'https://api.shop.co.uk', PSL)).toBe(true);
    expect(isSameSite('https://shop.co.uk', 'https://bank.co.uk', PSL)).toBe(false);
  });
  it('схема входит в site', () => {
    expect(isSameSite('http://shop.com', 'https://shop.com', PSL)).toBe(false);
  });
  it('порт в site не входит', () => {
    expect(isSameSite('http://localhost:3000', 'http://localhost:5173', PSL)).toBe(true);
  });
  it('зона не из списка — суффикс последняя метка', () => {
    expect(isSameSite('https://a.shop.ru', 'https://b.shop.ru', PSL)).toBe(true);
    expect(isSameSite('https://shop.ru', 'https://bank.ru', PSL)).toBe(false);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Origin — разберём адрес встроенным URL',
        text: '`new URL(адрес)` уже знает про порты по умолчанию и регистр: его свойство `origin` — строка `схема://хост[:порт]`, причём порт 443 у https и 80 у http не пишется. Два адреса — один origin, если строки `origin` равны.',
        code: `function isSameOrigin(a, b) {
  return new URL(a).origin === new URL(b).origin;
}`,
      },
      {
        title: 'Ищем самый длинный суффикс',
        text: 'Идём по списку и запоминаем длину (в метках) самого длинного суффикса, которым кончается хост. Начальное значение 1 — правило «неизвестная зона: последняя метка». Проверяем `host.endsWith("." + s)`, а не просто `endsWith(s)`: иначе `notgithub.io` ложно совпадёт с `github.io`.',
        code: `let suffixLen = 1;
for (const s of suffixes) {
  const n = s.split('.').length;
  if (n > suffixLen && (host === s || host.endsWith('.' + s))) suffixLen = n;
}`,
      },
      {
        title: 'Берём суффикс плюс одну метку',
        text: '`labels.slice(-suffixLen - 1)` — последние `suffixLen + 1` меток. Для `api.shop.co.uk` и суффикса `co.uk` (2 метки) получаем 3 метки: `shop.co.uk`. Если меток не больше, чем в суффиксе (`localhost`, сам `github.io`), сайт — весь хост.',
        code: `if (labels.length <= suffixLen) return host;
return labels.slice(-suffixLen - 1).join('.');`,
      },
      {
        title: 'Site = схема + регистрируемый домен',
        text: 'Сравниваем `protocol` (с двоеточием: `https:`) и регистрируемые домены. Порт сюда не входит — поэтому `localhost:3000` и `localhost:5173` один сайт, но разные origin.',
      },
    ],
    mistakes: [
      'Сравнивать хосты строками без URL: `https://shop.com` и `https://shop.com:443` окажутся разными origin.',
      'Брать «две последние метки» без списка суффиксов: тогда `alice.github.io` и `bob.github.io` — один сайт, и куки одного пользователя GitHub Pages достались бы другому.',
      'Забыть схему в site: `http://shop.com` и `https://shop.com` браузеры сейчас считают разными сайтами.',
    ],
  },
  hints: [
    '`new URL("https://Shop.com:443/a").origin` вернёт `"https://shop.com"` — порт по умолчанию и регистр уже учтены.',
    'Для site нужен `hostname` (без порта) и `protocol`.',
    'Суффикс ищи самый длинный: и `uk`, и `co.uk` подходят к `shop.co.uk`, но правильный — `co.uk`.',
  ],
});

export const needsPreflight = exercise({
  id: 'needs-preflight',
  title: 'Будет ли preflight?',
  level: 'M',
  starter: `
// Верни true, если браузер перед этим cross-origin запросом отправит preflight (OPTIONS).
// request = { method: 'GET', headers: { 'Content-Type': 'application/json' } }
// Безопасные заголовки: Accept, Accept-Language, Content-Language, Content-Type
// (Content-Type — только с тремя «типами форм»). Остальные правила (Range, длина значения) не учитываем.
function needsPreflight(request) {
  // твой код
}
`,
  solution: `
const SIMPLE_METHODS = ['GET', 'HEAD', 'POST'];
const SAFE_HEADERS = ['accept', 'accept-language', 'content-language', 'content-type'];
const SIMPLE_CONTENT_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];

function needsPreflight({ method, headers = {} }) {
  if (!SIMPLE_METHODS.includes(method.toUpperCase())) return true;

  for (const [rawName, value] of Object.entries(headers)) {
    const name = rawName.toLowerCase();
    if (!SAFE_HEADERS.includes(name)) return true;
    if (name === 'content-type') {
      const mime = value.split(';')[0].trim().toLowerCase();
      if (!SIMPLE_CONTENT_TYPES.includes(mime)) return true;
    }
  }
  return false;
}
`,
  tests: `
describe('needsPreflight', () => {
  it('простой GET — нет', () => {
    expect(needsPreflight({ method: 'GET' })).toBe(false);
  });
  it('PUT и DELETE — да', () => {
    expect(needsPreflight({ method: 'PUT' })).toBe(true);
    expect(needsPreflight({ method: 'delete' })).toBe(true);
  });
  it('POST с JSON — да (самый частый сюрприз)', () => {
    expect(needsPreflight({ method: 'POST', headers: { 'Content-Type': 'application/json' } })).toBe(true);
  });
  it('POST формы — нет', () => {
    expect(needsPreflight({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' } })).toBe(false);
  });
  it('параметры типа не мешают', () => {
    expect(needsPreflight({ method: 'POST', headers: { 'Content-Type': 'text/plain; charset=utf-8' } })).toBe(false);
  });
  it('регистр типа не важен', () => {
    expect(needsPreflight({ method: 'POST', headers: { 'Content-Type': 'Multipart/Form-Data; boundary=x' } })).toBe(false);
  });
  it('Authorization — да', () => {
    expect(needsPreflight({ method: 'GET', headers: { Authorization: 'Bearer x' } })).toBe(true);
  });
  it('свой заголовок — да', () => {
    expect(needsPreflight({ method: 'GET', headers: { 'X-Request-Id': '1' } })).toBe(true);
  });
  it('безопасные заголовки — нет', () => {
    expect(needsPreflight({ method: 'GET', headers: { Accept: 'application/json', 'Accept-Language': 'ru' } })).toBe(false);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Метод', text: 'Простые методы — только `GET`, `HEAD`, `POST`. Всё остальное (`PUT`, `PATCH`, `DELETE`) — сразу preflight. Метод приводим к верхнему регистру: `fetch` сам нормализует `delete` в `DELETE`.', code: `if (!SIMPLE_METHODS.includes(method.toUpperCase())) return true;` },
      { title: 'Имена заголовков', text: 'Имена HTTP-заголовков регистронезависимы: `Content-Type` и `content-type` — один заголовок. Приводим к нижнему регистру и сверяем с четырьмя безопасными. Любой другой (`Authorization`, `X-Request-Id`) — preflight.' },
      {
        title: 'Значение Content-Type',
        text: 'Безопасен только тип формы или текста. Сравниваем часть до `;` — после неё параметры вроде `charset=utf-8` или `boundary=…`, они не меняют тип. `application/json` сюда не входит, поэтому почти любой запрос к JSON-API с телом идёт с preflight.',
        code: `const mime = value.split(';')[0].trim().toLowerCase();
if (!SIMPLE_CONTENT_TYPES.includes(mime)) return true;`,
      },
      { title: 'Иначе — простой', text: 'Если ни метод, ни заголовки не выдали «непростоту», запрос уходит сразу, без OPTIONS.' },
    ],
    mistakes: [
      'Считать POST всегда простым: POST с `application/json` — непростой.',
      'Сравнивать `Content-Type` целиком: `text/plain; charset=utf-8` — простой тип.',
      'Сравнивать имена заголовков с учётом регистра.',
    ],
  },
  hints: [
    'Простые методы: только `GET`, `HEAD`, `POST`.',
    'Имена заголовков регистронезависимы — приведи к нижнему регистру.',
    '`Content-Type` безопасен только с тремя значениями, и сравнивать надо часть до `;`.',
  ],
});

export const corsCheck = exercise({
  id: 'cors-check',
  title: '🔧 Решение браузера по CORS',
  level: 'S',
  starter: `
// Смоделируй, что делает браузер с fetch со страницы pageOrigin.
// req = { url, method, headers?: { имя: значение }, credentials?: 'omit' | 'same-origin' | 'include' }
// server({ method, headers }) → { status, headers } — «сервер»; имена заголовков ответа в нижнем регистре.
//
// Верни { preflight, sent, ok, reason, visibleHeaders }:
//   preflight — был ли OPTIONS; sent — ушёл ли настоящий запрос; ok — получит ли JS ответ;
//   reason — null | 'preflight-status' | 'origin' | 'credentials' | 'method' | 'header';
//   visibleHeaders — имена заголовков ответа, доступных JS (нижний регистр, по алфавиту), [] если !ok.
//
// 1. Тот же origin → server вызывается один раз с { method, headers }, все заголовки видны.
// 2. Иначе, если запрос непростой (правила из needsPreflight), — preflight:
//    server({ method: 'OPTIONS', headers: { origin, 'access-control-request-method': METHOD,
//      'access-control-request-headers': 'имена,через,запятую' } })  — только небезопасные имена,
//      нижний регистр, по алфавиту; если их нет — этого заголовка нет.
//    Проверки по порядку: статус 2xx → origin/credentials → метод → каждый заголовок.
// 3. Настоящий запрос: server({ method, headers: { ...headers, origin } }), затем origin/credentials.
//
// Origin/credentials: нет Allow-Origin → 'origin'; '*' и credentials 'include' → 'credentials';
//   не '*' и не равен origin → 'origin'; 'include' и Allow-Credentials не 'true' → 'credentials'.
// Метод разрешён, если он GET/HEAD/POST, или есть в Allow-Methods, или там '*' и не 'include'.
// Заголовок разрешён, если есть в Allow-Headers (без учёта регистра), или там '*', не 'include'
//   и это не authorization.
// Видимые заголовки: cache-control, content-language, content-length, content-type, expires,
//   last-modified, pragma + из Access-Control-Expose-Headers ('*' — все, если не 'include').
function corsCheck(pageOrigin, req, server) {
  // твой код
}
`,
  solution: `
const SIMPLE_METHODS = ['GET', 'HEAD', 'POST'];
const SAFE = ['accept', 'accept-language', 'content-language', 'content-type'];
const FORM_TYPES = ['application/x-www-form-urlencoded', 'multipart/form-data', 'text/plain'];
const SAFE_RESPONSE = ['cache-control', 'content-language', 'content-length', 'content-type', 'expires', 'last-modified', 'pragma'];

const list = (v) => (v || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);

function unsafeNames(headers) {
  const out = [];
  for (const [raw, value] of Object.entries(headers)) {
    const name = raw.toLowerCase();
    if (!SAFE.includes(name)) out.push(name);
    else if (name === 'content-type' && !FORM_TYPES.includes(value.split(';')[0].trim().toLowerCase())) out.push(name);
  }
  return out.sort();
}

function checkOrigin(origin, include, h) {
  const allow = h['access-control-allow-origin'];
  if (allow === undefined) return 'origin';
  if (allow === '*') return include ? 'credentials' : null;
  if (allow !== origin) return 'origin';
  if (include && h['access-control-allow-credentials'] !== 'true') return 'credentials';
  return null;
}

function corsCheck(pageOrigin, req, server) {
  const method = req.method.toUpperCase();
  const headers = req.headers || {};
  const include = req.credentials === 'include';
  const result = { preflight: false, sent: false, ok: false, reason: null, visibleHeaders: [] };

  if (new URL(req.url).origin === pageOrigin) {
    const res = server({ method, headers });
    return { ...result, sent: true, ok: true, visibleHeaders: Object.keys(res.headers).sort() };
  }

  const unsafe = unsafeNames(headers);
  if (!SIMPLE_METHODS.includes(method) || unsafe.length > 0) {
    result.preflight = true;
    const pfHeaders = { origin: pageOrigin, 'access-control-request-method': method };
    if (unsafe.length) pfHeaders['access-control-request-headers'] = unsafe.join(',');
    const pf = server({ method: 'OPTIONS', headers: pfHeaders });

    if (pf.status < 200 || pf.status > 299) return { ...result, reason: 'preflight-status' };
    const bad = checkOrigin(pageOrigin, include, pf.headers);
    if (bad) return { ...result, reason: bad };

    const methods = list(pf.headers['access-control-allow-methods']).map((m) => m.toUpperCase());
    const methodOk = SIMPLE_METHODS.includes(method) || methods.includes(method) || (methods.includes('*') && !include);
    if (!methodOk) return { ...result, reason: 'method' };

    const allowed = list(pf.headers['access-control-allow-headers']);
    for (const name of unsafe) {
      const ok = allowed.includes(name) || (allowed.includes('*') && !include && name !== 'authorization');
      if (!ok) return { ...result, reason: 'header' };
    }
  }

  const res = server({ method, headers: { ...headers, origin: pageOrigin } });
  result.sent = true;
  const bad = checkOrigin(pageOrigin, include, res.headers);
  if (bad) return { ...result, reason: bad };

  const expose = list(res.headers['access-control-expose-headers']);
  const visible = Object.keys(res.headers).filter(
    (n) => SAFE_RESPONSE.includes(n) || expose.includes(n) || (expose.includes('*') && !include),
  );
  return { ...result, ok: true, visibleHeaders: visible.sort() };
}
`,
  tests: `
const O = 'https://shop.example';
const API = 'https://api.other.example/orders';
const allow = { 'access-control-allow-origin': O };

function fakeServer(preflight, response) {
  const calls = [];
  const fn = (r) => {
    calls.push(r);
    return r.method === 'OPTIONS' ? preflight : response;
  };
  fn.calls = calls;
  return fn;
}

describe('тот же origin', () => {
  it('без проверок и без preflight', () => {
    const s = fakeServer({ status: 404, headers: {} }, { status: 200, headers: { 'x-total': '3', etag: '"1"' } });
    const r = corsCheck(O, { url: O + '/api', method: 'PUT', headers: { 'Content-Type': 'application/json' } }, s);
    expect(r).toEqual({ preflight: false, sent: true, ok: true, reason: null, visibleHeaders: ['etag', 'x-total'] });
    expect(s.calls.map((c) => c.method)).toEqual(['PUT']);
  });
});

describe('простой запрос', () => {
  it('уходит сразу с Origin, без разрешения ответ спрятан', () => {
    const s = fakeServer(null, { status: 200, headers: {} });
    const r = corsCheck(O, { url: API, method: 'GET' }, s);
    expect(r).toEqual({ preflight: false, sent: true, ok: false, reason: 'origin', visibleHeaders: [] });
    expect(s.calls).toEqual([{ method: 'GET', headers: { origin: O } }]);
  });
  it('с разрешением — ok', () => {
    const s = fakeServer(null, { status: 200, headers: { ...allow } });
    expect(corsCheck(O, { url: API, method: 'post', headers: { 'Content-Type': 'text/plain' } }, s).ok).toBe(true);
  });
  it('Allow-Origin с другим значением', () => {
    const s = fakeServer(null, { status: 200, headers: { 'access-control-allow-origin': 'https://admin.shop.example' } });
    expect(corsCheck(O, { url: API, method: 'GET' }, s).reason).toBe('origin');
  });
});

describe('preflight', () => {
  it('отправляет правильные заголовки', () => {
    const s = fakeServer(
      { status: 204, headers: { ...allow, 'access-control-allow-headers': 'Content-Type, X-Id' } },
      { status: 201, headers: { ...allow } },
    );
    const r = corsCheck(O, { url: API, method: 'POST', headers: { 'X-Id': '7', 'Content-Type': 'application/json', Accept: '*/*' } }, s);
    expect(s.calls[0]).toEqual({
      method: 'OPTIONS',
      headers: { origin: O, 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type,x-id' },
    });
    expect(s.calls[1].headers.origin).toBe(O);
    expect(r).toMatchObject({ preflight: true, sent: true, ok: true });
  });
  it('без небезопасных заголовков нет Access-Control-Request-Headers', () => {
    const s = fakeServer({ status: 204, headers: { ...allow, 'access-control-allow-methods': 'DELETE' } }, { status: 204, headers: { ...allow } });
    corsCheck(O, { url: API, method: 'delete' }, s);
    expect(s.calls[0].headers).toEqual({ origin: O, 'access-control-request-method': 'DELETE' });
  });
  it('статус не 2xx — настоящий запрос не уходит', () => {
    const s = fakeServer({ status: 405, headers: { ...allow } }, { status: 200, headers: { ...allow } });
    expect(corsCheck(O, { url: API, method: 'PUT' }, s)).toEqual({ preflight: true, sent: false, ok: false, reason: 'preflight-status', visibleHeaders: [] });
    expect(s.calls.length).toBe(1);
  });
  it('нет Allow-Origin в ответе на preflight', () => {
    const s = fakeServer({ status: 204, headers: { 'access-control-allow-methods': 'PUT' } }, { status: 200, headers: { ...allow } });
    expect(corsCheck(O, { url: API, method: 'PUT' }, s)).toMatchObject({ sent: false, reason: 'origin' });
  });
  it('метод не разрешён', () => {
    const s = fakeServer({ status: 204, headers: { ...allow, 'access-control-allow-methods': 'GET, POST' } }, { status: 200, headers: allow });
    expect(corsCheck(O, { url: API, method: 'PUT' }, s)).toMatchObject({ sent: false, reason: 'method' });
  });
  it('простой метод не нужно перечислять в Allow-Methods', () => {
    const s = fakeServer({ status: 200, headers: { ...allow, 'access-control-allow-headers': 'content-type' } }, { status: 200, headers: allow });
    expect(corsCheck(O, { url: API, method: 'POST', headers: { 'Content-Type': 'application/json' } }, s).ok).toBe(true);
  });
  it('заголовок не разрешён', () => {
    const s = fakeServer({ status: 204, headers: { ...allow, 'access-control-allow-headers': 'content-type' } }, { status: 200, headers: allow });
    expect(corsCheck(O, { url: API, method: 'GET', headers: { Authorization: 'Bearer t' } }, s)).toMatchObject({ sent: false, reason: 'header' });
  });
  it('звёздочки без credentials работают, но не для Authorization', () => {
    const star = { status: 204, headers: { 'access-control-allow-origin': '*', 'access-control-allow-methods': '*', 'access-control-allow-headers': '*' } };
    const res = { status: 200, headers: { 'access-control-allow-origin': '*' } };
    expect(corsCheck(O, { url: API, method: 'PATCH', headers: { 'X-Id': '1' } }, fakeServer(star, res)).ok).toBe(true);
    expect(corsCheck(O, { url: API, method: 'GET', headers: { Authorization: 'x' } }, fakeServer(star, res)).reason).toBe('header');
  });
  it('с credentials звёздочка в Allow-Methods не считается', () => {
    const pf = { status: 204, headers: { ...allow, 'access-control-allow-credentials': 'true', 'access-control-allow-methods': '*' } };
    expect(corsCheck(O, { url: API, method: 'PUT', credentials: 'include' }, fakeServer(pf, pf)).reason).toBe('method');
  });
});

describe('credentials', () => {
  it('со звёздочкой нельзя', () => {
    const s = fakeServer(null, { status: 200, headers: { 'access-control-allow-origin': '*', 'access-control-allow-credentials': 'true' } });
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'include' }, s)).toMatchObject({ sent: true, ok: false, reason: 'credentials' });
  });
  it('нужен Allow-Credentials: true', () => {
    const s = fakeServer(null, { status: 200, headers: { ...allow } });
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'include' }, s).reason).toBe('credentials');
    const ok = fakeServer(null, { status: 200, headers: { ...allow, 'access-control-allow-credentials': 'true' } });
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'include' }, ok).ok).toBe(true);
  });
  it('omit и same-origin звёздочке не мешают', () => {
    const s = fakeServer(null, { status: 200, headers: { 'access-control-allow-origin': '*' } });
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'omit' }, s).ok).toBe(true);
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'same-origin' }, s).ok).toBe(true);
  });
});

describe('какие заголовки видит JS', () => {
  it('безопасные и из Expose-Headers', () => {
    const s = fakeServer(null, {
      status: 200,
      headers: { ...allow, 'content-type': 'application/json', etag: '"7"', 'x-total-count': '40', 'access-control-expose-headers': 'X-Total-Count' },
    });
    expect(corsCheck(O, { url: API, method: 'GET' }, s).visibleHeaders).toEqual(['content-type', 'x-total-count']);
  });
  it('список по алфавиту', () => {
    const s = fakeServer(null, {
      status: 200,
      headers: { 'x-total-count': '40', 'content-type': 'text/plain', ...allow, 'access-control-expose-headers': 'x-total-count' },
    });
    expect(corsCheck(O, { url: API, method: 'GET' }, s).visibleHeaders).toEqual(['content-type', 'x-total-count']);
  });
  it('звёздочка открывает всё, но не с credentials', () => {
    const h = { 'access-control-allow-origin': O, 'access-control-allow-credentials': 'true', etag: '"7"', 'access-control-expose-headers': '*' };
    expect(corsCheck(O, { url: API, method: 'GET' }, fakeServer(null, { status: 200, headers: h })).visibleHeaders).toContain('etag');
    expect(corsCheck(O, { url: API, method: 'GET', credentials: 'include' }, fakeServer(null, { status: 200, headers: h })).visibleHeaders).toEqual([]);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сначала — свой ли это origin',
        text: 'CORS касается только запросов на чужой origin. Для своего браузер ничего не проверяет: один вызов сервера, ответ и все заголовки доступны JS. Сравниваем `new URL(req.url).origin` с `pageOrigin`.',
      },
      {
        title: 'Решаем, нужен ли preflight',
        text: 'Это `needsPreflight` из прошлой задачи, но теперь нужен ещё и список небезопасных имён — его браузер кладёт в `Access-Control-Request-Headers`. Одна функция `unsafeNames` отвечает на оба вопроса: preflight нужен, если метод не простой или список не пуст.',
        code: `const unsafe = unsafeNames(headers);
if (!SIMPLE_METHODS.includes(method) || unsafe.length > 0) { /* preflight */ }`,
      },
      {
        title: 'Проверяем ответ на preflight по порядку',
        text: 'Статус 2xx → origin и credentials (та же функция, что для обычного ответа) → метод → каждый заголовок. Любой отказ — возвращаем `sent: false`: настоящий запрос браузер не отправит. Звёздочки работают только без `include`, а `Authorization` звёздочкой не покрывается никогда.',
        code: `const ok = allowed.includes(name) || (allowed.includes('*') && !include && name !== 'authorization');`,
      },
      {
        title: 'Настоящий запрос и проверка ответа',
        text: 'Запрос уходит с заголовком `origin` — `sent: true` ставим **до** проверки: сервер уже получил запрос и мог выполнить действие, даже если JS ответа не увидит. Потом снова `checkOrigin` — теперь для основного ответа.',
      },
      {
        title: 'Видимые заголовки',
        text: 'Семь «безопасных» заголовков ответа видны всегда, остальные — только перечисленные в `Access-Control-Expose-Headers`. Поэтому `res.headers.get("x-total-count")` возвращает `null`, хотя в Network заголовок есть.',
      },
    ],
    mistakes: [
      'Ставить `sent: false` при ошибке основного ответа: сервер запрос уже получил — именно поэтому CORS не защищает от CSRF.',
      'Принимать `*` вместе с `credentials: "include"` — браузер требует точный origin.',
      'Требовать простые методы в `Allow-Methods`: GET, HEAD и POST разрешены всегда.',
      'Сравнивать имена из `Allow-Headers` с учётом регистра.',
    ],
  },
  hints: [
    'Одна функция `checkOrigin(origin, include, headers)` нужна дважды: для ответа на preflight и для основного ответа.',
    'Список из заголовка: `value.split(",").map(s => s.trim().toLowerCase()).filter(Boolean)`.',
    'В preflight проверяй по порядку: статус → origin → метод → заголовки; первый отказ — сразу `return`.',
  ],
});

export const cookieJar = exercise({
  id: 'cookie-jar',
  title: '🔧 Банка кук браузера',
  level: 'S',
  starter: `
// createCookieJar() → { set(setCookie, url, now), get(request) }
//
// set('id=7; Path=/; Max-Age=60; Secure; HttpOnly; SameSite=Lax', 'https://shop.example/login', now) → true | false
//   now — время в секундах. Возвращает false, если браузер отбросил куку.
//   Атрибуты регистронезависимы: Domain, Path, Max-Age, Expires, Secure, HttpOnly, SameSite.
//   Domain: точка в начале игнорируется; домен должен совпадать с хостом или быть его родителем,
//     и не может быть одной меткой ('example', 'com') — иначе false. Без Domain кука только для своего хоста.
//   Path: без атрибута — «папка» адреса: '/account/login' → '/account', '/login' → '/'.
//   Max-Age важнее Expires; Max-Age <= 0 или Expires в прошлом удаляют куку.
//   Secure — только если url по https; SameSite=None — только вместе с Secure; иначе false.
//   Кука с тем же name + domain + path заменяет старую.
//
// get({ url, from, kind, method = 'GET', now, script = false }) → строка 'a=1; b=2'
//   from — адрес страницы, с которой начат запрос; kind — 'navigation' (переход вкладки) | 'subresource'.
//   script: true — это document.cookie: HttpOnly не видны.
//   Кука уходит, если: не истекла; хост совпадает (или поддомен, если был Domain); путь подходит
//   ('/admin' подходит к '/admin' и '/admin/users', но не к '/administrator'); Secure — только https;
//   SameSite (по умолчанию Lax): если сайты from и url разные (сайт = схема + две последние метки хоста),
//   Strict не уходит, Lax — только при navigation с GET/HEAD, None — всегда.
//   Порядок: сначала с более длинным Path, при равенстве — раньше созданные.
function createCookieJar() {
  // твой код
}
`,
  solution: `
function createCookieJar() {
  let cookies = [];
  let seq = 0;

  const defaultPath = (p) => {
    const i = p.lastIndexOf('/');
    return i <= 0 ? '/' : p.slice(0, i);
  };
  const domainMatch = (host, d) => host === d || host.endsWith('.' + d);
  const pathMatch = (p, cp) => p === cp || (p.startsWith(cp) && (cp.endsWith('/') || p[cp.length] === '/'));
  const site = (u) => u.protocol + '//' + u.hostname.split('.').slice(-2).join('.');

  function set(header, url, now) {
    const u = new URL(url);
    const host = u.hostname;
    const [pair, ...attrs] = header.split(';');
    const eq = pair.indexOf('=');
    if (eq < 1) return false;
    const c = {
      name: pair.slice(0, eq).trim(), value: pair.slice(eq + 1).trim(),
      domain: host, hostOnly: true, path: defaultPath(u.pathname),
      expires: null, secure: false, httpOnly: false, sameSite: 'lax', created: seq++,
    };
    let maxAge = null;
    let expires = null;
    for (const raw of attrs) {
      const i = raw.indexOf('=');
      const key = (i < 0 ? raw : raw.slice(0, i)).trim().toLowerCase();
      const val = i < 0 ? '' : raw.slice(i + 1).trim();
      if (key === 'domain' && val) {
        const d = val.replace(/^\\./, '').toLowerCase();
        if (!domainMatch(host, d) || !d.includes('.')) return false;
        c.domain = d;
        c.hostOnly = false;
      } else if (key === 'path' && val.startsWith('/')) c.path = val;
      else if (key === 'max-age' && /^-?\\d+$/.test(val)) maxAge = Number(val);
      else if (key === 'expires' && !Number.isNaN(Date.parse(val))) expires = Math.floor(Date.parse(val) / 1000);
      else if (key === 'secure') c.secure = true;
      else if (key === 'httponly') c.httpOnly = true;
      else if (key === 'samesite') c.sameSite = ['strict', 'none'].includes(val.toLowerCase()) ? val.toLowerCase() : 'lax';
    }
    if (maxAge !== null) c.expires = now + maxAge;
    else if (expires !== null) c.expires = expires;
    if (c.secure && u.protocol !== 'https:') return false;
    if (c.sameSite === 'none' && !c.secure) return false;

    const same = (x) => x.name === c.name && x.domain === c.domain && x.path === c.path;
    const old = cookies.find(same);
    cookies = cookies.filter((x) => !same(x));
    if (c.expires !== null && c.expires <= now) return true;
    if (old) c.created = old.created;
    cookies.push(c);
    return true;
  }

  function get({ url, from, kind, method = 'GET', now, script = false }) {
    const u = new URL(url);
    const crossSite = site(new URL(from)) !== site(u);
    const safe = ['GET', 'HEAD'].includes(method.toUpperCase());
    return cookies
      .filter((c) => {
        if (c.expires !== null && c.expires <= now) return false;
        if (c.hostOnly ? u.hostname !== c.domain : !domainMatch(u.hostname, c.domain)) return false;
        if (!pathMatch(u.pathname, c.path)) return false;
        if (c.secure && u.protocol !== 'https:') return false;
        if (script && c.httpOnly) return false;
        if (crossSite && c.sameSite === 'strict') return false;
        if (crossSite && c.sameSite === 'lax' && !(kind === 'navigation' && safe)) return false;
        return true;
      })
      .sort((a, b) => b.path.length - a.path.length || a.created - b.created)
      .map((c) => c.name + '=' + c.value)
      .join('; ');
  }

  return { set, get };
}
`,
  tests: `
const SHOP = 'https://shop.example/';
const own = (url, extra = {}) => ({ url, from: SHOP, kind: 'subresource', now: 1, ...extra });

describe('set и простой get', () => {
  it('кука уходит на свой хост', () => {
    const jar = createCookieJar();
    expect(jar.set('id=7', SHOP, 0)).toBe(true);
    expect(jar.get(own(SHOP))).toBe('id=7');
  });
  it('пробелы и регистр атрибутов', () => {
    const jar = createCookieJar();
    jar.set('  a = 1 ; PATH=/x ;secure', SHOP, 0);
    expect(jar.get(own('https://shop.example/x'))).toBe('a=1');
    expect(jar.get(own(SHOP))).toBe('');
  });
});

describe('Domain', () => {
  it('без Domain — только свой хост', () => {
    const jar = createCookieJar();
    jar.set('a=1', SHOP, 0);
    expect(jar.get(own('https://api.shop.example/'))).toBe('');
  });
  it('с Domain — и поддомены', () => {
    const jar = createCookieJar();
    expect(jar.set('a=1; Domain=.shop.example', 'https://www.shop.example/', 0)).toBe(true);
    expect(jar.get(own('https://api.shop.example/'))).toBe('a=1');
    expect(jar.get(own('https://shop.example/'))).toBe('a=1');
    expect(jar.get(own('https://notshop.example/'))).toBe('');
  });
  it('чужой домен и публичный суффикс отбрасываются', () => {
    const jar = createCookieJar();
    expect(jar.set('a=1; Domain=evil.example', SHOP, 0)).toBe(false);
    expect(jar.set('a=1; Domain=api.shop.example', SHOP, 0)).toBe(false);
    expect(jar.set('a=1; Domain=example', SHOP, 0)).toBe(false);
  });
});

describe('Path', () => {
  it('по умолчанию — папка адреса', () => {
    const jar = createCookieJar();
    jar.set('a=1', 'https://shop.example/account/login', 0);
    expect(jar.get(own('https://shop.example/account'))).toBe('a=1');
    expect(jar.get(own('https://shop.example/account/orders'))).toBe('a=1');
    expect(jar.get(own('https://shop.example/'))).toBe('');
  });
  it('путь по умолчанию для /login — это /, и Path=/ заменяет ту же куку', () => {
    const jar = createCookieJar();
    jar.set('a=1', 'https://shop.example/login', 0);
    jar.set('a=2; Path=/', SHOP, 0);
    expect(jar.get(own('https://shop.example/cart'))).toBe('a=2');
  });
  it('префикс должен кончаться на границе /', () => {
    const jar = createCookieJar();
    jar.set('a=1; Path=/admin', SHOP, 0);
    expect(jar.get(own('https://shop.example/admin/users'))).toBe('a=1');
    expect(jar.get(own('https://shop.example/administrator'))).toBe('');
  });
});

describe('срок жизни', () => {
  it('Max-Age', () => {
    const jar = createCookieJar();
    jar.set('a=1; Max-Age=60', SHOP, 100);
    expect(jar.get(own(SHOP, { now: 159 }))).toBe('a=1');
    expect(jar.get(own(SHOP, { now: 160 }))).toBe('');
  });
  it('Expires и приоритет Max-Age', () => {
    const jar = createCookieJar();
    const t = Date.parse('2030-01-01T00:00:00Z') / 1000;
    jar.set('a=1; Expires=Tue, 01 Jan 2030 00:00:00 GMT', SHOP, 0);
    jar.set('b=1; Max-Age=10; Expires=Tue, 01 Jan 2030 00:00:00 GMT', SHOP, 0);
    expect(jar.get(own(SHOP, { now: t - 1 }))).toBe('a=1');
    expect(jar.get(own(SHOP, { now: 5 }))).toBe('a=1; b=1');
  });
  it('Max-Age=0 удаляет', () => {
    const jar = createCookieJar();
    jar.set('a=1', SHOP, 0);
    expect(jar.set('a=x; Max-Age=0', SHOP, 5)).toBe(true);
    expect(jar.get(own(SHOP, { now: 6 }))).toBe('');
  });
  it('та же кука заменяется, другая Path — отдельная', () => {
    const jar = createCookieJar();
    jar.set('a=1; Path=/', SHOP, 0);
    jar.set('a=2; Path=/', SHOP, 0);
    jar.set('a=3; Path=/x', SHOP, 0);
    expect(jar.get(own('https://shop.example/x/y'))).toBe('a=3; a=2');
  });
  it('замена сохраняет место куки в порядке', () => {
    const jar = createCookieJar();
    jar.set('a=1', SHOP, 0);
    jar.set('b=1', SHOP, 0);
    jar.set('a=2', SHOP, 0);
    expect(jar.get(own(SHOP))).toBe('a=2; b=1');
  });
});

describe('Secure и HttpOnly', () => {
  it('Secure не ставится и не уходит по http', () => {
    const jar = createCookieJar();
    expect(jar.set('a=1; Secure', 'http://shop.example/', 0)).toBe(false);
    jar.set('b=1; Secure', SHOP, 0);
    expect(jar.get(own('http://shop.example/', { from: 'http://shop.example/' }))).toBe('');
  });
  it('HttpOnly не видна скрипту', () => {
    const jar = createCookieJar();
    jar.set('sid=1; HttpOnly', SHOP, 0);
    jar.set('theme=dark', SHOP, 0);
    expect(jar.get(own(SHOP, { script: true }))).toBe('theme=dark');
    expect(jar.get(own(SHOP))).toBe('sid=1; theme=dark');
  });
});

describe('SameSite', () => {
  const evil = (extra) => ({ url: SHOP, from: 'https://evil.example/', now: 1, ...extra });
  function jarWithAll() {
    const jar = createCookieJar();
    jar.set('s=1; SameSite=Strict', SHOP, 0);
    jar.set('l=1; SameSite=Lax', SHOP, 0);
    jar.set('d=1', SHOP, 0);
    jar.set('n=1; SameSite=None; Secure', SHOP, 0);
    return jar;
  }
  it('None без Secure отбрасывается', () => {
    expect(createCookieJar().set('n=1; SameSite=None', SHOP, 0)).toBe(false);
  });
  it('переход по ссылке с чужого сайта: Lax и по умолчанию уходят', () => {
    expect(jarWithAll().get(evil({ kind: 'navigation' }))).toBe('l=1; d=1; n=1');
  });
  it('POST-форма с чужого сайта: только None', () => {
    expect(jarWithAll().get(evil({ kind: 'navigation', method: 'POST' }))).toBe('n=1');
  });
  it('fetch или img с чужого сайта: только None', () => {
    expect(jarWithAll().get(evil({ kind: 'subresource' }))).toBe('n=1');
  });
  it('поддомен — тот же сайт: уходят все', () => {
    expect(jarWithAll().get(evil({ kind: 'subresource', method: 'POST', from: 'https://app.shop.example/' }))).toBe('s=1; l=1; d=1; n=1');
  });
  it('http и https — разные сайты', () => {
    expect(jarWithAll().get(evil({ kind: 'subresource', from: 'http://shop.example/' }))).toBe('n=1');
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Разбор строки Set-Cookie',
        text: 'Режем по `;`: первая часть — `имя=значение` (делим по **первому** `=`, значение может содержать `=`), остальные — атрибуты. У атрибута ключ до `=` в нижнем регистре, значение после; у флагов (`Secure`, `HttpOnly`) значения нет. Начальные значения: хост из адреса, путь по умолчанию, сессионная, SameSite — lax.',
        code: `const [pair, ...attrs] = header.split(';');
const eq = pair.indexOf('=');`,
      },
      {
        title: 'Проверки при установке',
        text: 'Domain: точку в начале убираем, домен должен быть хостом или его родителем (`domainMatch`), и не одной меткой — иначе кука на весь `.example` досталась бы всем сайтам зоны. Secure — только с https. SameSite=None без Secure — отказ. Max-Age важнее Expires.',
        code: `const domainMatch = (host, d) => host === d || host.endsWith('.' + d);`,
      },
      {
        title: 'Замена и удаление',
        text: 'Ключ куки — тройка name + domain + path. Новую версию кладём вместо старой, сохранив время создания (от него зависит порядок). Если срок уже прошёл (`Max-Age=0`), просто убираем старую — так сервер удаляет куки.',
      },
      {
        title: 'Фильтр при запросе',
        text: 'Для каждой куки по порядку: срок → хост → путь → Secure → HttpOnly (для скрипта) → SameSite. Путь сравниваем «по границе папок»: `/admin` подходит к `/admin/users`, но не к `/administrator`.',
        code: `const pathMatch = (p, cp) => p === cp || (p.startsWith(cp) && (cp.endsWith('/') || p[cp.length] === '/'));`,
      },
      {
        title: 'SameSite и порядок',
        text: 'Сайт = схема + две последние метки хоста. Если сайты разные: Strict — нет, Lax — только переход вкладки с GET/HEAD, None — да. Затем сортируем: длинный путь раньше, при равенстве — старшая кука раньше, и склеиваем через `; `.',
      },
    ],
    mistakes: [
      'Делить `имя=значение` по всем `=`: значение вида `a=b=c` (так выглядят многие закодированные токены) обрежется.',
      'Проверять путь через `startsWith` без границы: кука `/admin` уйдёт на `/administrator`.',
      'Забыть, что Max-Age=0 должен удалить уже лежащую куку, а не просто не добавлять новую.',
      'Считать поддомен чужим сайтом: `app.shop.example` и `shop.example` — один сайт, SameSite им не мешает.',
    ],
  },
  hints: [
    'Храни куку объектом `{ name, value, domain, hostOnly, path, expires, secure, httpOnly, sameSite, created }`.',
    'Путь по умолчанию: `i = path.lastIndexOf("/")`, при `i <= 0` — `"/"`, иначе `path.slice(0, i)`.',
    'Для SameSite сравни `protocol + "//" + последние две метки hostname` у `from` и `url`.',
  ],
});
