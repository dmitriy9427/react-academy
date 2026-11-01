import { exercise, quiz } from '../../src/data/types';

export const sameSiteQuiz = quiz({
  id: 'sec-samesite-lax-quiz',
  level: 'S',
  question: 'Сессионная cookie банка стоит с `SameSite=Lax`. Какой из сценариев всё ещё работает у атакующего на `evil.com`?',
  options: [
    { text: 'Ссылка `<a href="https://bank.com/delete-account?confirm=1">` — пользователь кликает, а сервер удаляет аккаунт по GET', correct: true, explain: '`Lax` отправляет cookie при переходе по ссылке верхнего уровня с методом GET. Поэтому действия, меняющие состояние, нельзя делать по GET — иначе `SameSite=Lax` не спасёт.' },
    { text: 'Скрытая форма на `evil.com` с `method="POST" action="https://bank.com/transfer"`, отправляемая скриптом', explain: 'Межсайтовый POST с `Lax` идёт без cookie — сервер увидит анонимный запрос. Это именно то, от чего `Lax` защищает.' },
    { text: '`fetch("https://bank.com/transfer", { method: "POST", credentials: "include" })` со страницы `evil.com`', explain: 'Это тоже межсайтовый запрос: cookie с `SameSite=Lax` не отправится. К тому же браузер запросит CORS-разрешение.' },
    { text: 'Картинка `<img src="https://bank.com/transfer?to=evil">`', explain: 'Подзапросы (картинки, iframe, XHR) с `Lax` идут без cookie, так что запрос выполнится от анонима.' },
  ],
});

export const framingQuiz = quiz({
  id: 'sec-clickjacking-quiz',
  level: 'M',
  question: 'Как запретить встраивание вашей страницы в `<iframe>` на чужом сайте (защита от clickjacking)? (несколько ответов)',
  options: [
    { text: 'Заголовок `Content-Security-Policy: frame-ancestors \'self\'`', correct: true, explain: 'Современный стандартный способ: директива `frame-ancestors` перечисляет, кому можно встраивать страницу (`\'none\'` — никому).' },
    { text: 'Заголовок `X-Frame-Options: DENY` или `SAMEORIGIN`', correct: true, explain: 'Старый, но всё ещё поддерживаемый заголовок; его ставят вместе с `frame-ancestors` для совместимости.' },
    { text: 'Проверка в JS «`if (top !== self) top.location = self.location`»', explain: 'Фрейм-бастеры обходятся атрибутом `sandbox` у iframe и не считаются защитой. Нужны заголовки, которые обрабатывает браузер до выполнения скриптов.' },
    { text: '`SameSite=Strict` у cookie сессии', explain: 'Он поможет не отправлять cookie во фрейме с чужого сайта, но страница всё равно встроится, а пользователя можно обмануть на открытых без входа страницах (например, кнопка «Поделиться»). Основная защита — запрет встраивания.' },
  ],
});

export const parseCsp = exercise({
  id: 'sec-parse-csp',
  title: 'Разбор заголовка Content-Security-Policy',
  level: 'M',
  starter: `
// parseCsp(header) -> объект «директива -> массив источников».
//   "default-src 'self'; script-src 'self' https://cdn.example.com; object-src 'none'"
//   -> { 'default-src': ["'self'"], 'script-src': ["'self'", 'https://cdn.example.com'], 'object-src': ["'none'"] }
//   Директивы разделены ';', источники — пробелами. Имена директив приводятся к нижнему регистру, источники — нет.
//   Директива без источников (например, 'upgrade-insecure-requests') -> пустой массив.
//   Если директива повторяется, действует ПЕРВАЯ, остальные игнорируются (так делает браузер).
//   Пустые части и лишние пробелы пропускаются; пустая строка -> {}.
function parseCsp(header) {
  return null;
}
`,
  solution: `
function parseCsp(header) {
  const policy = {};
  for (const part of String(header).split(';')) {
    const tokens = part.trim().split(/\\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const name = tokens.shift().toLowerCase();
    if (!Object.hasOwn(policy, name)) policy[name] = tokens;
  }
  return policy;
}
`,
  tests: `
it('разбирает политику на директивы и источники', () => {
  expect(parseCsp("default-src 'self'; script-src 'self' https://cdn.example.com; object-src 'none'")).toEqual({
    'default-src': ["'self'"],
    'script-src': ["'self'", 'https://cdn.example.com'],
    'object-src': ["'none'"],
  });
});

it('имена директив в нижнем регистре, источники сохраняют регистр (nonce чувствителен)', () => {
  expect(parseCsp("Script-Src 'nonce-AbC123'")).toEqual({ 'script-src': ["'nonce-AbC123'"] });
});

it('директива без источников — пустой массив', () => {
  expect(parseCsp("default-src 'self'; upgrade-insecure-requests")).toEqual({
    'default-src': ["'self'"],
    'upgrade-insecure-requests': [],
  });
});

it('повторная директива игнорируется', () => {
  expect(parseCsp("script-src 'self'; script-src *")).toEqual({ 'script-src': ["'self'"] });
});

it('лишние пробелы и пустые части', () => {
  expect(parseCsp("  default-src   'self'   data: ;; ;img-src *  ")).toEqual({
    'default-src': ["'self'", 'data:'],
    'img-src': ['*'],
  });
});

it('пустая строка', () => {
  expect(parseCsp('')).toEqual({});
  expect(parseCsp(' ; ')).toEqual({});
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '**CSP** (Content Security Policy) — заголовок, где сайт сообщает браузеру, откуда можно грузить скрипты, стили, картинки и т. д. Даже если XSS-вставка прошла, браузер откажется исполнять скрипт, не разрешённый политикой. Разобрав заголовок, мы сможем «прогонять» ресурсы через правила.' },
      { title: 'Формат', text: 'Политика — список директив через `;`. Каждая — имя и источники через пробел. Источник может быть ключевым словом в кавычках (`\'self\'`, `\'none\'`, `\'nonce-…\'`), схемой (`https:`), хостом (`cdn.example.com`, `*.example.com`) или `*`.' },
      { title: 'Разбор', text: 'Режем по `;`, каждую часть по пробелам, первый токен — имя директивы в нижнем регистре, остальное — источники как есть: **nonce чувствителен к регистру**, менять его нельзя.', code: `const tokens = part.trim().split(/\\s+/).filter(Boolean);\nconst name = tokens.shift().toLowerCase();` },
      { title: 'Повторы', text: 'Если директива указана дважды, браузер использует первую. Поэтому записываем имя в объект только если его ещё нет.', code: `if (!Object.hasOwn(policy, name)) policy[name] = tokens;` },
    ],
    mistakes: [
      'Приводить к нижнему регистру всю строку: `nonce` перестанет совпадать.',
      'Перезаписывать директиву последним значением вместо первого.',
      'Делить по пробелам до разделения по `;`.',
      'Забывать про директивы без значений (`upgrade-insecure-requests`, `block-all-mixed-content`).',
    ],
  },
  hints: [
    '`header.split(";")` — части, затем `trim().split(/\\s+/)`.',
    'Первый токен — имя (`toLowerCase()`), остальные — массив источников.',
    '`Object.hasOwn(policy, name)` — проверка, что директива уже была.',
  ],
});

export const cspCheck = exercise({
  id: 'sec-csp-allows',
  title: '🔧 CSP: разрешён ли ресурс',
  level: 'S',
  starter: `
// policy — объект из parseCsp (директива -> массив источников). kind — 'script' | 'style' | 'img' | 'connect' | 'frame' | 'font' | 'object'.
// Эффективная директива: '<kind>-src', а если её нет — 'default-src'; если нет и её — ограничений нет (разрешено всё).
//
// cspAllows(policy, kind, url, origin) -> boolean: можно ли загрузить url (строка, может быть относительной к origin).
//   Источник считается подходящим, если:
//   "'none'"           — никогда не подходит (если в списке только он, не разрешено ничего);
//   "'self'"           — origin ресурса равен origin страницы;
//   '*'                — любой ресурс по схеме http: или https: (data:, blob: не подходят);
//   'https:', 'data:'  — схема источника (с двоеточием на конце) равна схеме ресурса;
//   'https://cdn.example.com' — схема и хост равны; 'cdn.example.com' — хост равен, схема http: или https:;
//   '*.example.com'    — любой поддомен (но не сам example.com); с префиксом схемы работает так же.
//   Остальные ключевые слова в кавычках ('unsafe-inline', 'nonce-…' и т. п.) на загрузку по URL не влияют.
//   Хост сравнивается без учёта регистра. Некорректный url -> false.
//
// cspAllowsInline(policy, kind, nonce) -> boolean: можно ли выполнить встроенный (inline) код/стиль.
//   Без эффективной директивы — разрешено. Разрешено, если в списке есть "'nonce-<nonce>'" (nonce передан и совпал
//   с учётом регистра) ИЛИ есть "'unsafe-inline'" и в списке нет ни одного 'nonce-…' и 'sha256/384/512-…' (с ними
//   'unsafe-inline' браузером игнорируется). Хеши моделировать не нужно.
function cspAllows(policy, kind, url, origin) {
  return true;
}

function cspAllowsInline(policy, kind, nonce) {
  return true;
}
`,
  solution: `
function sourcesFor(policy, kind) {
  const directive = kind + '-src';
  if (Object.hasOwn(policy, directive)) return policy[directive];
  if (Object.hasOwn(policy, 'default-src')) return policy['default-src'];
  return null;
}

function cspAllows(policy, kind, url, origin) {
  const list = sourcesFor(policy, kind);
  if (list === null) return true;
  let u;
  let page;
  try {
    u = new URL(url, origin);
    page = new URL(origin);
  } catch {
    return false;
  }
  const web = u.protocol === 'http:' || u.protocol === 'https:';
  for (const raw of list) {
    const src = raw.toLowerCase();
    if (src === "'none'" || src.startsWith("'")) {
      if (src === "'self'" && u.origin === page.origin) return true;
      continue;
    }
    if (src === '*') {
      if (web) return true;
      continue;
    }
    if (/^[a-z][a-z0-9+.-]*:$/.test(src)) {
      if (u.protocol === src) return true;
      continue;
    }
    const m = /^(?:([a-z][a-z0-9+.-]*):\\/\\/)?(\\*\\.)?([a-z0-9.-]+)$/.exec(src);
    if (!m) continue;
    const [, scheme, wildcard, host] = m;
    if (scheme ? u.protocol !== scheme + ':' : !web) continue;
    const hostname = u.hostname.toLowerCase();
    if (wildcard ? hostname.endsWith('.' + host) : hostname === host) return true;
  }
  return false;
}

function cspAllowsInline(policy, kind, nonce) {
  const list = sourcesFor(policy, kind);
  if (list === null) return true;
  if (nonce && list.includes("'nonce-" + nonce + "'")) return true;
  const strict = list.some((s) => /^'(nonce|sha256|sha384|sha512)-/i.test(s));
  return !strict && list.some((s) => s.toLowerCase() === "'unsafe-inline'");
}
`,
  tests: `
const ORIGIN = 'https://app.example.com';
const policy = {
  'default-src': ["'self'"],
  'script-src': ["'self'", 'https://cdn.example.com', '*.trusted.org'],
  'img-src': ['*', 'data:'],
  'object-src': ["'none'"],
};

it("'self' разрешает свой origin и относительные адреса", () => {
  expect(cspAllows(policy, 'script', '/static/app.js', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'script', 'https://app.example.com/a.js', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'script', 'http://app.example.com/a.js', ORIGIN)).toBe(false);
  expect(cspAllows(policy, 'script', 'https://evil.com/a.js', ORIGIN)).toBe(false);
});

it('хост со схемой требует эту схему', () => {
  expect(cspAllows(policy, 'script', 'https://cdn.example.com/lib.js', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'script', 'http://cdn.example.com/lib.js', ORIGIN)).toBe(false);
});

it('поддомены по *.host, но не сам host и не похожие имена', () => {
  expect(cspAllows(policy, 'script', 'https://a.trusted.org/x.js', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'script', 'https://a.b.trusted.org/x.js', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'script', 'https://trusted.org/x.js', ORIGIN)).toBe(false);
  expect(cspAllows(policy, 'script', 'https://eviltrusted.org/x.js', ORIGIN)).toBe(false);
});

it('хост без схемы подходит для http и https', () => {
  const p = { 'script-src': ['cdn.example.com'] };
  expect(cspAllows(p, 'script', 'https://cdn.example.com/a.js', ORIGIN)).toBe(true);
  expect(cspAllows(p, 'script', 'http://cdn.example.com/a.js', ORIGIN)).toBe(true);
  expect(cspAllows(p, 'script', 'ftp://cdn.example.com/a.js', ORIGIN)).toBe(false);
  expect(cspAllows(p, 'script', 'https://CDN.example.com/a.js', ORIGIN)).toBe(true);
});

it('нет своей директивы — работает default-src', () => {
  expect(cspAllows(policy, 'style', '/s.css', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'style', 'https://cdn.example.com/s.css', ORIGIN)).toBe(false);
});

it('* не включает data: и blob:, но схема data: в списке включает data', () => {
  expect(cspAllows(policy, 'img', 'https://any.com/i.png', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'img', 'data:image/png;base64,AAAA', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'img', 'blob:https://app.example.com/1', ORIGIN)).toBe(false);
  const noData = { 'img-src': ['*'] };
  expect(cspAllows(noData, 'img', 'data:image/png;base64,AAAA', ORIGIN)).toBe(false);
});

it("'none' запрещает всё, даже свой origin", () => {
  expect(cspAllows(policy, 'object', '/flash.swf', ORIGIN)).toBe(false);
});

it('схема в списке: https:', () => {
  const p = { 'connect-src': ['https:'] };
  expect(cspAllows(p, 'connect', 'https://api.any.com/x', ORIGIN)).toBe(true);
  expect(cspAllows(p, 'connect', 'http://api.any.com/x', ORIGIN)).toBe(false);
});

it('без директивы и default-src — ограничений нет; мусорный url — запрещено', () => {
  expect(cspAllows({ 'script-src': ["'self'"] }, 'font', 'https://fonts.example/f.woff', ORIGIN)).toBe(true);
  expect(cspAllows(policy, 'script', 'http://', ORIGIN)).toBe(false);
});

it('inline: по умолчанию запрещён при политике, разрешён при unsafe-inline', () => {
  expect(cspAllowsInline({ 'script-src': ["'self'"] }, 'script', 'abc')).toBe(false);
  expect(cspAllowsInline({ 'script-src': ["'self'", "'unsafe-inline'"] }, 'script', undefined)).toBe(true);
});

it('inline: nonce должен совпасть с учётом регистра', () => {
  const p = { 'script-src': ["'self'", "'nonce-AbC123'"] };
  expect(cspAllowsInline(p, 'script', 'AbC123')).toBe(true);
  expect(cspAllowsInline(p, 'script', 'abc123')).toBe(false);
  expect(cspAllowsInline(p, 'script', undefined)).toBe(false);
});

it("inline: при наличии nonce 'unsafe-inline' игнорируется", () => {
  const p = { 'script-src': ["'unsafe-inline'", "'nonce-xyz'"] };
  expect(cspAllowsInline(p, 'script', 'other')).toBe(false);
  expect(cspAllowsInline(p, 'script', 'xyz')).toBe(true);
  const h = { 'script-src': ["'unsafe-inline'", "'sha256-AAAA'"] };
  expect(cspAllowsInline(h, 'script', undefined)).toBe(false);
});

it('inline: через default-src и без политики', () => {
  expect(cspAllowsInline({ 'default-src': ["'self'"] }, 'style', undefined)).toBe(false);
  expect(cspAllowsInline({}, 'style', undefined)).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'CSP работает как белый список: даже если XSS внесла `<script src="//evil.com/x.js">`, браузер сверит адрес с политикой и откажется грузить. Здесь мы повторяем решающую логику браузера, чтобы понять, *почему* ресурс блокируется — это нужно при отладке «CSP сломал сайт».' },
      { title: 'Какая директива действует', text: 'Для скриптов — `script-src`; если её нет, то `default-src`; если нет и её — ограничений нет. Это «каскад» (fallback): `default-src` задаёт основу, остальные директивы уточняют.', code: `if (Object.hasOwn(policy, directive)) return policy[directive];\nif (Object.hasOwn(policy, 'default-src')) return policy['default-src'];\nreturn null;` },
      { title: 'Сопоставление источников', text: 'Ресурс разрешён, если подошёл *хотя бы один* источник. Разбираем виды: `\'self\'` (тот же origin), `*`, схема (`https:`), хост со схемой или без, `*.host`. Нюансы: `*` не включает `data:` и `blob:`; `*.host` не покрывает сам `host`; `\'none\'` не подходит никогда.' },
      { title: 'Inline-код и nonce', text: 'Встроенные скрипты запрещены, если нет `\'unsafe-inline\'` или `nonce`. **nonce** — случайная строка, которую сервер генерирует на каждый ответ и ставит в заголовок и в атрибут `<script nonce="…">`. Атакующий её не знает, поэтому его вставка не исполнится. Если в списке есть nonce или хеш, `\'unsafe-inline\'` браузер **игнорирует** — так задумано, чтобы можно было оставить его для старых браузеров.' },
    ],
    mistakes: [
      'Считать `*` разрешением на `data:` и `blob:`.',
      'Считать, что `*.example.com` включает `example.com`.',
      'Делать одинаковый nonce для всех ответов: он должен быть непредсказуемым и новым на каждый запрос.',
      'Оставлять `\'unsafe-inline\'` в `script-src` без nonce — политика теряет смысл против XSS.',
      'Смотреть только на `script-src`, забывая про `default-src` как запасной вариант.',
    ],
  },
  hints: [
    'Выделите `sourcesFor(policy, kind)`: `<kind>-src`, затем `default-src`, иначе `null`.',
    '`new URL(url, origin)` разбирает и относительные адреса; `u.origin`, `u.protocol`, `u.hostname` — всё, что нужно.',
    'Для хоста: `/^(?:([a-z][a-z0-9+.-]*):\\/\\/)?(\\*\\.)?([a-z0-9.-]+)$/`.',
    'В `cspAllowsInline` сначала nonce, затем проверка, что нет nonce/хешей, и только потом `\'unsafe-inline\'`.',
  ],
});

export const safeRedirect = exercise({
  id: 'sec-safe-redirect',
  title: 'safeRedirect: защита от open redirect',
  level: 'M',
  starter: `
// После логина сервер редиректит на ?next=... Если принять любой адрес, злоумышленник отправит жертву
// на https://bank.com/login?next=https://evil.com — «настоящий» домен приведёт на фишинг.
// safeRedirect(target, allowedOrigins) -> безопасный адрес или '/'.
//   Сначала нормализация как в браузере: убрать \\t \\n \\r, заменить '\\\\' на '/'.
//   Допустимо: путь внутри сайта — начинается с ровно одного '/' (но не '//'): '/dashboard?tab=1';
//   либо абсолютный http(s)-URL, чей origin (по разбору через new URL) входит в allowedOrigins.
//   Всё остальное (в том числе не строка, 'javascript:', '//host', относительное без '/') -> '/'.
//   Возвращать нужно нормализованную строку.
function safeRedirect(target, allowedOrigins) {
  return target;
}
`,
  solution: `
function safeRedirect(target, allowedOrigins) {
  if (typeof target !== 'string') return '/';
  const s = target.replace(/[\\t\\n\\r]/g, '').replace(/\\\\/g, '/');
  if (s.startsWith('/')) return s.startsWith('//') ? '/' : s;
  try {
    const u = new URL(s);
    if ((u.protocol === 'http:' || u.protocol === 'https:') && allowedOrigins.includes(u.origin)) return s;
  } catch {
    /* не URL */
  }
  return '/';
}
`,
  tests: `
const ALLOWED = ['https://app.example.com', 'https://auth.example.com'];

it('пути внутри сайта проходят', () => {
  expect(safeRedirect('/dashboard', ALLOWED)).toBe('/dashboard');
  expect(safeRedirect('/search?q=1&p=2#top', ALLOWED)).toBe('/search?q=1&p=2#top');
  expect(safeRedirect('/', ALLOWED)).toBe('/');
});

it('чужой origin отвергается', () => {
  expect(safeRedirect('https://evil.com', ALLOWED)).toBe('/');
  expect(safeRedirect('http://evil.com/path', ALLOWED)).toBe('/');
});

it('разрешённый origin проходит, но только точное совпадение', () => {
  expect(safeRedirect('https://app.example.com/home', ALLOWED)).toBe('https://app.example.com/home');
  expect(safeRedirect('http://app.example.com/home', ALLOWED)).toBe('/');
  expect(safeRedirect('https://app.example.com:8443/home', ALLOWED)).toBe('/');
});

it('похожие домены и userinfo не обманывают', () => {
  expect(safeRedirect('https://app.example.com.evil.com/', ALLOWED)).toBe('/');
  expect(safeRedirect('https://app.example.com@evil.com/', ALLOWED)).toBe('/');
  expect(safeRedirect('https://evil.com/?https://app.example.com', ALLOWED)).toBe('/');
});

it('protocol-relative и обратные слэши отвергаются', () => {
  expect(safeRedirect('//evil.com', ALLOWED)).toBe('/');
  expect(safeRedirect('/\\\\evil.com', ALLOWED)).toBe('/');
  expect(safeRedirect('\\\\\\\\evil.com', ALLOWED)).toBe('/');
  expect(safeRedirect('https:\\\\\\\\evil.com', ALLOWED)).toBe('/');
});

it('табуляции и переводы строк не прячут //', () => {
  expect(safeRedirect('/\\t/evil.com', ALLOWED)).toBe('/');
  expect(safeRedirect('/\\n/evil.com', ALLOWED)).toBe('/');
});

it('опасные схемы и мусор', () => {
  expect(safeRedirect('javascript:alert(1)', ALLOWED)).toBe('/');
  expect(safeRedirect('data:text/html,hi', ALLOWED)).toBe('/');
  expect(safeRedirect('dashboard', ALLOWED)).toBe('/');
  expect(safeRedirect('', ALLOWED)).toBe('/');
  expect(safeRedirect(undefined, ALLOWED)).toBe('/');
  expect(safeRedirect({}, ALLOWED)).toBe('/');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '**Open redirect** — уязвимость, когда сайт редиректит на адрес из параметра без проверки. Сама по себе она «невинна», но превращает доверенный домен в трамплин для фишинга и крадёт OAuth-коды (`redirect_uri`, [32/04](/learn/32-security/04-oauth-pkce)).' },
      { title: 'Нормализация как в браузере', text: 'Браузер удаляет `\\t\\n\\r` и считает `\\\\` слэшем. Значит, `/\\t/evil.com` и `/\\\\evil.com` для него — `//evil.com`. Проверять надо уже нормализованную строку, иначе фильтр «не начинается с `//`» обходится.', code: `target.replace(/[\\t\\n\\r]/g, '').replace(/\\\\/g, '/')` },
      { title: 'Путь внутри сайта', text: 'Строка с одним ведущим `/` — путь на нашем же origin, это безопасно. Строка с `//` — адрес «без схемы», то есть другой сайт: отвергаем.' },
      { title: 'Абсолютные URL', text: 'Разбираем `new URL` и сравниваем **origin целиком** с белым списком. Подстроки и `startsWith` не подходят: `https://app.example.com.evil.com` и `https://app.example.com@evil.com` начинаются «правильно», но ведут на `evil.com`.' },
    ],
    mistakes: [
      'Проверять `url.startsWith("https://app.example.com")` или `includes("example.com")`.',
      'Забывать про `//host` и обратные слэши.',
      'Проверять до нормализации, а редиректить — после.',
      'Черный список (`"evil.com"`) вместо белого списка origin.',
    ],
  },
  hints: [
    'Нормализуйте: `replace(/[\\t\\n\\r]/g, "")` и замена `\\\\` на `/`.',
    'Если строка начинается с `/` — безопасно только когда второй символ не `/`.',
    '`new URL(s).origin` и `allowedOrigins.includes(...)`; не забудьте проверить протокол.',
  ],
});

export const csrfToken = exercise({
  id: 'sec-csrf-token',
  title: '🔧 CSRF: подписанный токен и проверка запроса',
  level: 'S',
  starter: `
// Токен привязан к сессии и подписан секретом сервера — чужой сайт его не знает и не подделает.
// issueToken(sessionId, secret) -> Promise<string> вида '<nonce>.<sig>':
//   nonce — 16 случайных байт (crypto.getRandomValues) в hex (32 символа);
//   sig — HMAC-SHA256 (Web Crypto) от строки sessionId + '|' + nonce, секрет — secret, результат в hex (64 символа).
// verifyToken(sessionId, token, secret) -> Promise<boolean>: формат строгий (^[0-9a-f]{32}\\.[0-9a-f]{64}$), подпись
//   проверять через crypto.subtle.verify. Любой мусор (в том числе не строка) -> false, без исключений.
// checkCsrf(req, cfg) -> Promise<boolean>: req = { method, origin, token, sessionId }, cfg = { secret, allowedOrigins }.
//   Безопасные методы (GET, HEAD, OPTIONS, регистр не важен) пропускаются без проверок.
//   Для остальных: если заголовок Origin (req.origin) есть и не входит в cfg.allowedOrigins — false
//   (в том числе строка 'null'); если Origin нет — проверка продолжается; затем токен должен пройти verifyToken.
async function issueToken(sessionId, secret) {
  return '';
}

async function verifyToken(sessionId, token, secret) {
  return true;
}

async function checkCsrf(req, cfg) {
  return true;
}
`,
  solution: `
const enc = new TextEncoder();
const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (s) => Uint8Array.from(s.match(/../g), (h) => parseInt(h, 16));
const hmacKey = (secret, usages) =>
  crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, usages);

async function issueToken(sessionId, secret) {
  const nonce = toHex(crypto.getRandomValues(new Uint8Array(16)));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret, ['sign']), enc.encode(sessionId + '|' + nonce));
  return nonce + '.' + toHex(new Uint8Array(sig));
}

async function verifyToken(sessionId, token, secret) {
  if (typeof token !== 'string') return false;
  const m = /^([0-9a-f]{32})\\.([0-9a-f]{64})$/.exec(token);
  if (!m) return false;
  return crypto.subtle.verify('HMAC', await hmacKey(secret, ['verify']), fromHex(m[2]), enc.encode(sessionId + '|' + m[1]));
}

async function checkCsrf(req, cfg) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(String(req.method).toUpperCase())) return true;
  if (req.origin !== undefined && !cfg.allowedOrigins.includes(req.origin)) return false;
  return verifyToken(req.sessionId, req.token, cfg.secret);
}
`,
  tests: `
const SECRET = 'server-secret';
const cfg = { secret: SECRET, allowedOrigins: ['https://app.example.com'] };

it('формат токена и уникальность', async () => {
  const a = await issueToken('s1', SECRET);
  const b = await issueToken('s1', SECRET);
  expect(a).toMatch(/^[0-9a-f]{32}\\.[0-9a-f]{64}$/);
  expect(a).not.toBe(b);
});

it('проверка принимает свой токен', async () => {
  const token = await issueToken('s1', SECRET);
  expect(await verifyToken('s1', token, SECRET)).toBe(true);
});

it('токен привязан к сессии и секрету', async () => {
  const token = await issueToken('s1', SECRET);
  expect(await verifyToken('s2', token, SECRET)).toBe(false);
  expect(await verifyToken('s1', token, 'other')).toBe(false);
});

it('подделка подписи и nonce отвергается', async () => {
  const token = await issueToken('s1', SECRET);
  const [nonce, sig] = token.split('.');
  const flip = (s) => (s[0] === 'a' ? 'b' : 'a') + s.slice(1);
  expect(await verifyToken('s1', nonce + '.' + flip(sig), SECRET)).toBe(false);
  expect(await verifyToken('s1', flip(nonce) + '.' + sig, SECRET)).toBe(false);
});

it('мусор не бросает исключений', async () => {
  for (const bad of [undefined, null, 42, '', 'abc', 'a.b', '.'.repeat(5), 'x'.repeat(97), {}]) {
    expect(await verifyToken('s1', bad, SECRET)).toBe(false);
  }
});

it('безопасные методы проходят без токена', async () => {
  expect(await checkCsrf({ method: 'GET', sessionId: 's1' }, cfg)).toBe(true);
  expect(await checkCsrf({ method: 'head', sessionId: 's1' }, cfg)).toBe(true);
  expect(await checkCsrf({ method: 'OPTIONS', sessionId: 's1', origin: 'https://evil.com' }, cfg)).toBe(true);
});

it('POST без токена отвергается', async () => {
  expect(await checkCsrf({ method: 'POST', sessionId: 's1', origin: 'https://app.example.com' }, cfg)).toBe(false);
});

it('POST с верным токеном и своим Origin проходит', async () => {
  const token = await issueToken('s1', SECRET);
  expect(await checkCsrf({ method: 'post', sessionId: 's1', origin: 'https://app.example.com', token }, cfg)).toBe(true);
});

it('верный токен не спасает при чужом Origin', async () => {
  const token = await issueToken('s1', SECRET);
  expect(await checkCsrf({ method: 'POST', sessionId: 's1', origin: 'https://evil.com', token }, cfg)).toBe(false);
  expect(await checkCsrf({ method: 'POST', sessionId: 's1', origin: 'null', token }, cfg)).toBe(false);
});

it('без заголовка Origin решает токен', async () => {
  const token = await issueToken('s1', SECRET);
  expect(await checkCsrf({ method: 'DELETE', sessionId: 's1', token }, cfg)).toBe(true);
  expect(await checkCsrf({ method: 'DELETE', sessionId: 's2', token }, cfg)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '**CSRF** (cross-site request forgery): пока пользователь залогинен у вас, страница `evil.com` может заставить его браузер отправить POST на ваш сервер — браузер сам приложит cookie. Сервер не отличает такой запрос от настоящего. Нужен признак, который чужой сайт получить не может: токен.' },
      { title: 'Как работает токен', text: 'Сервер выдаёт значение, привязанное к сессии, и требует вернуть его в заголовке или поле формы. `evil.com` не может прочитать ваши страницы (same-origin policy), а значит, не знает токен. Подпись HMAC делает его неподделываемым без хранения состояния; привязка к `sessionId` не даёт использовать токен одного пользователя для другого.', code: `enc.encode(sessionId + '|' + nonce)` },
      { title: 'Строгая проверка формата', text: 'Формат проверяется регуляркой до обращения к криптографии: мусор отсеивается дёшево, а `fromHex` получает только корректные данные. Сама подпись сверяется через `crypto.subtle.verify` — в постоянное время.' },
      { title: 'Origin как второй рубеж', text: 'Браузер ставит заголовок `Origin` на небезопасные запросы, и его нельзя подделать из JS. Если он есть и чужой — отказываем сразу. Если его нет (старые клиенты, некоторые same-origin запросы) — полагаемся на токен.' },
      { title: 'Безопасные методы', text: '`GET`, `HEAD`, `OPTIONS` не должны менять состояние, поэтому их не проверяют. Если «GET /delete» что-то меняет, защиты уже нет — поэтому изменения делают только небезопасными методами.' },
    ],
    mistakes: [
      'Хранить токен только в cookie и сверять с самим собой (double-submit без подписи): сосед-поддомен может подменить cookie.',
      'Использовать один и тот же токен на всех пользователей.',
      'Сравнивать подписи через `===`.',
      'Считать защитой CORS: простые запросы (форма POST) уходят без preflight, и cookie им приложится.',
      'Менять состояние в обработчике GET.',
    ],
  },
  hints: [
    'hex: `[...bytes].map((b) => b.toString(16).padStart(2, "0")).join("")`.',
    'Сначала проверьте формат регуляркой с двумя группами, затем переводите hex-подпись в `Uint8Array` для `verify`.',
    'В `checkCsrf` порядок: безопасный метод → Origin → токен.',
  ],
});
