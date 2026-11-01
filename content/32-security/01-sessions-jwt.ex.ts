import { exercise, quiz } from '../../src/data/types';

export const storageQuiz = quiz({
  id: 'sec-token-storage-quiz',
  level: 'M',
  question: 'SPA получает токен доступа после входа. Где его безопаснее хранить, если на сайте когда-нибудь может появиться XSS?',
  options: [
    { text: 'В cookie с флагами `HttpOnly; Secure; SameSite=Lax`, которую ставит сервер', correct: true, explain: 'Скрипт не может прочитать `HttpOnly`-cookie, поэтому XSS не сможет украсть сам токен (хотя сможет отправлять запросы от имени пользователя, пока вкладка открыта). От CSRF защищают `SameSite` и токены.' },
    { text: 'В `localStorage`: он удобнее, а токен всё равно придётся подставлять в заголовок', explain: '`localStorage` читается любым скриптом на странице: одна XSS — и токен уехал на чужой сервер, а им можно пользоваться откуда угодно и долго.' },
    { text: 'В обычной cookie, записанной из JS через `document.cookie`', explain: 'Такая cookie не может быть `HttpOnly`, то есть она так же доступна скриптам, как `localStorage`, и к тому же уходит на сервер с каждым запросом.' },
    { text: 'В глобальной переменной модуля, а при перезагрузке получать новый токен по refresh-cookie', correct: true, explain: 'Токен в памяти недоступен после закрытия вкладки и не лежит в хранилище, которое можно перебрать. XSS всё равно сможет вызвать ваш код, но «унести» долгоживущий секрет сложнее. Это распространённая схема: короткий access в памяти + refresh в `HttpOnly`-cookie.' },
  ],
});

export const algNoneQuiz = quiz({
  id: 'sec-jwt-alg-quiz',
  level: 'S',
  question: 'Сервер проверяет JWT так: читает `alg` из заголовка токена и, если там `none`, пропускает проверку подписи. Что не так?',
  options: [
    { text: 'Атакующий сам составит токен с `{"alg":"none"}` и любым `payload` (например, `role: admin`) — подпись вообще не проверится', correct: true, explain: 'Заголовок приходит от клиента и не заслуживает доверия. Сервер обязан сам знать, какие алгоритмы допустимы (список заранее), и отвергать всё остальное.' },
    { text: 'Ничего: `none` — штатный алгоритм для случаев, когда токен передаётся по HTTPS', explain: 'Алгоритм `none` существует в спецификации, но принимать его в продакшене нельзя: HTTPS защищает канал, а не подлинность содержимого токена.' },
    { text: 'Токен станет слишком длинным', explain: 'Длина тут ни при чём.' },
    { text: 'Нужно проверять ещё и `typ: "JWT"` — этого достаточно для защиты', explain: '`typ` — просто подсказка о типе. Защищает фиксированный список алгоритмов и проверка подписи ключом, который знает только сервер.' },
  ],
});

export const base64url = exercise({
  id: 'sec-base64url',
  title: 'base64url: кодирование и декодирование',
  level: 'J',
  starter: `
// JWT состоит из трёх частей в base64url. Это обычный base64, где '+' -> '-', '/' -> '_', а '=' в конце убирают.
//   b64urlEncode(str) -> строка base64url для UTF-8 байтов str (без '=').
//   b64urlDecode(s)   -> исходная строка; padding '=' нужно восстановить самому.
// Подсказка: btoa/atob работают с «бинарной строкой», где один символ = один байт; UTF-8 даёт TextEncoder/TextDecoder.
function b64urlEncode(str) {
  return '';
}

function b64urlDecode(s) {
  return '';
}
`,
  solution: `
function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s) {
  const b64 = s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4);
  const bin = atob(b64);
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
`,
  tests: `
it('заголовок JWT кодируется известным образом', () => {
  expect(b64urlEncode('{"alg":"HS256","typ":"JWT"}')).toBe('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9');
});

it('вместо + и / используются - и _', () => {
  expect(b64urlEncode('???>>>')).toBe('Pz8_Pj4-');
});

it('padding = не добавляется', () => {
  expect(b64urlEncode('a')).toBe('YQ');
  expect(b64urlEncode('ab')).toBe('YWI');
  expect(b64urlEncode('abc')).toBe('YWJj');
});

it('декодирует с восстановлением padding', () => {
  expect(b64urlDecode('YQ')).toBe('a');
  expect(b64urlDecode('YWI')).toBe('ab');
  expect(b64urlDecode('Pz8_Pj4-')).toBe('???>>>');
});

it('юникод проходит туда и обратно', () => {
  const text = 'Привет, мир ✓';
  expect(b64urlEncode(text)).toBe('0J_RgNC40LLQtdGCLCDQvNC40YAg4pyT');
  expect(b64urlDecode(b64urlEncode(text))).toBe(text);
});

it('пустая строка', () => {
  expect(b64urlEncode('')).toBe('');
  expect(b64urlDecode('')).toBe('');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'JWT живёт в заголовках, cookie и URL, где символы `+`, `/` и `=` ломают разбор или требуют экранирования. Поэтому токен кодируют не обычным base64, а его «URL-безопасным» вариантом — **base64url**.' },
      { title: 'Строка → байты', text: '`btoa` принимает «бинарную строку»: каждый символ — один байт 0–255. Поэтому текст сначала превращаем в байты UTF-8 (`TextEncoder`), а байты — в такую строку. Без этого шага `btoa("Привет")` просто упадёт.', code: `const bytes = new TextEncoder().encode(str);\nlet bin = '';\nfor (const b of bytes) bin += String.fromCharCode(b);` },
      { title: 'Замены', text: 'Результат `btoa` правим: `+` → `-`, `/` → `_`, хвост `=` отрезаем. Длина тут не теряется — padding вычисляется из длины.', code: `btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '')` },
      { title: 'Обратно', text: 'Меняем символы назад и дополняем `=` до кратности 4: `(4 - len % 4) % 4` штук. Затем `atob`, байты и `TextDecoder`.' },
    ],
    mistakes: [
      'Не восстанавливать padding: `atob` на некоторых длинах бросит ошибку.',
      'Применять `btoa` к строке с кириллицей напрямую.',
      'Заменять только первый `+` или `/` (регулярка без флага `g`).',
      'Считать base64url шифрованием: это лишь кодирование, прочитать токен может каждый.',
    ],
  },
  hints: [
    '`new TextEncoder().encode(str)` даёт `Uint8Array`; соберите из него строку через `String.fromCharCode`.',
    'Регулярки с флагом `g`: `/\\+/g`, `/\\//g`, `/=+$/`.',
    'Padding: `"=".repeat((4 - s.length % 4) % 4)`.',
  ],
});

export const parseSetCookie = exercise({
  id: 'sec-parse-set-cookie',
  title: 'Разбор заголовка Set-Cookie',
  level: 'M',
  starter: `
// parseSetCookie(header) -> { name, value, httpOnly, secure, sameSite, maxAge, path, domain }
//   header: 'sid=abc123; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600'
//   Первая пара — имя и значение (значение может содержать '=', пробелы по краям обрезаем).
//   Имена атрибутов не зависят от регистра. Флаги httpOnly и secure — boolean (по умолчанию false).
//   sameSite — 'lax' | 'strict' | 'none' (в нижнем регистре) или null, если атрибута нет.
//   maxAge — число или null; path и domain — строка или null.
//   Нет '=' в первой паре или пустое имя -> Error('invalid cookie').
function parseSetCookie(header) {
  return null;
}
`,
  solution: `
function parseSetCookie(header) {
  const parts = header.split(';').map((p) => p.trim());
  const first = parts.shift();
  const eq = first.indexOf('=');
  if (eq <= 0) throw new Error('invalid cookie');
  const cookie = {
    name: first.slice(0, eq).trim(),
    value: first.slice(eq + 1).trim(),
    httpOnly: false,
    secure: false,
    sameSite: null,
    maxAge: null,
    path: null,
    domain: null,
  };
  for (const part of parts) {
    if (!part) continue;
    const i = part.indexOf('=');
    const key = (i === -1 ? part : part.slice(0, i)).trim().toLowerCase();
    const val = i === -1 ? '' : part.slice(i + 1).trim();
    if (key === 'httponly') cookie.httpOnly = true;
    else if (key === 'secure') cookie.secure = true;
    else if (key === 'samesite') cookie.sameSite = val.toLowerCase();
    else if (key === 'max-age') cookie.maxAge = Number(val);
    else if (key === 'path') cookie.path = val;
    else if (key === 'domain') cookie.domain = val;
  }
  return cookie;
}
`,
  tests: `
it('разбирает типичную cookie сессии', () => {
  expect(parseSetCookie('sid=abc123; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=3600')).toEqual({
    name: 'sid',
    value: 'abc123',
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    maxAge: 3600,
    path: '/',
    domain: null,
  });
});

it('без атрибутов — безопасные по умолчанию false/null', () => {
  expect(parseSetCookie('theme=dark')).toEqual({
    name: 'theme',
    value: 'dark',
    httpOnly: false,
    secure: false,
    sameSite: null,
    maxAge: null,
    path: null,
    domain: null,
  });
});

it('имена атрибутов без учёта регистра, SameSite приводится к нижнему', () => {
  const c = parseSetCookie('a=1; httponly; SECURE; samesite=STRICT; domain=example.com');
  expect(c.httpOnly).toBe(true);
  expect(c.secure).toBe(true);
  expect(c.sameSite).toBe('strict');
  expect(c.domain).toBe('example.com');
});

it('значение может содержать = и пробелы по краям', () => {
  const c = parseSetCookie('token = eyJ0eXAi==.sig= ; Path=/api');
  expect(c.name).toBe('token');
  expect(c.value).toBe('eyJ0eXAi==.sig=');
  expect(c.path).toBe('/api');
});

it('пустое значение допустимо', () => {
  expect(parseSetCookie('sid=; Max-Age=0').value).toBe('');
  expect(parseSetCookie('sid=; Max-Age=0').maxAge).toBe(0);
});

it('некорректная первая пара — ошибка', () => {
  expect(() => parseSetCookie('HttpOnly; Secure')).toThrow('invalid cookie');
  expect(() => parseSetCookie('=value')).toThrow('invalid cookie');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Атрибуты `HttpOnly`, `Secure` и `SameSite` решают, прочтёт ли cookie скрипт, уйдёт ли она по HTTP и на чужие сайты. Ревью cookie, тесты безопасности и отладка прокси начинаются с умения её разобрать.' },
      { title: 'Первая пара — особая', text: 'Заголовок делится по `;`. Первый кусок — всегда `имя=значение`; разделять его надо по **первому** `=`, потому что значение (например, base64) может содержать свои `=`.', code: `const eq = first.indexOf('=');\nif (eq <= 0) throw new Error('invalid cookie');` },
      { title: 'Атрибуты', text: 'Остальные части — либо флаг без значения (`HttpOnly`), либо `ключ=значение`. Ключ приводим к нижнему регистру: `HTTPONLY`, `HttpOnly` и `httponly` — одно и то же.' },
      { title: 'Типы', text: '`Max-Age` превращаем в число, `SameSite` — в нижний регистр; отсутствующее остаётся `null`/`false`, чтобы дальше по коду можно было отличить «не задано» от «выключено».' },
    ],
    mistakes: [
      '`split("=")` для первой пары: значение с `=` теряет хвост.',
      'Сравнивать имена атрибутов с учётом регистра.',
      'Считать отсутствие `SameSite` равным `Lax` в своём коде: решение принимает браузер, а модель должна показывать, что атрибут не задан.',
      'Не обрезать пробелы вокруг `;`.',
    ],
  },
  hints: [
    '`header.split(";").map((p) => p.trim())`, первый элемент — пара имя/значение.',
    'Ищите `=` через `indexOf`, а не `split`, чтобы сохранить `=` внутри значения.',
    'В цикле по атрибутам `switch` по `key.toLowerCase()`.',
  ],
});

export const jwtHs256 = exercise({
  id: 'sec-jwt-hs256',
  title: '🔧 JWT HS256: подпись и проверка (Web Crypto)',
  level: 'S',
  starter: `
// Вспомогательные функции даны.
const enc = new TextEncoder();
const toB64u = (bytes) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
};
const fromB64u = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
const jsonB64u = (obj) => toB64u(enc.encode(JSON.stringify(obj)));

// signJwt(payload, secret) -> Promise<string> вида 'header.payload.signature'.
//   header = { alg: 'HS256', typ: 'JWT' } (именно в таком порядке ключей); подпись = HMAC-SHA256 от 'header.payload'.
// verifyJwt(token, secret, nowSec) -> Promise<payload>; при проблеме бросает Error с сообщением ровно:
//   'malformed'        — токен не из трёх частей или header/payload не разбираются как JSON;
//   'unsupported alg'  — header.alg не равен 'HS256' (в том числе 'none'); проверяется ДО подписи;
//   'bad signature'    — подпись не совпадает (проверять через crypto.subtle.verify, не сравнением строк);
//   'expired'          — у payload есть exp (секунды) и exp <= nowSec. Проверяется ПОСЛЕ подписи.
// Если exp нет — токен бессрочный. Используйте crypto.subtle.importKey + sign/verify.
async function signJwt(payload, secret) {
  return '';
}

async function verifyJwt(token, secret, nowSec) {
  return null;
}
`,
  solution: `
const enc = new TextEncoder();
const toB64u = (bytes) => {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
};
const fromB64u = (s) =>
  Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
const jsonB64u = (obj) => toB64u(enc.encode(JSON.stringify(obj)));

function importKey(secret, usages) {
  return crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, usages);
}

async function signJwt(payload, secret) {
  const data = jsonB64u({ alg: 'HS256', typ: 'JWT' }) + '.' + jsonB64u(payload);
  const key = await importKey(secret, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return data + '.' + toB64u(new Uint8Array(sig));
}

async function verifyJwt(token, secret, nowSec) {
  const parts = String(token).split('.');
  if (parts.length !== 3) throw new Error('malformed');
  let header, payload, sig;
  try {
    header = JSON.parse(new TextDecoder().decode(fromB64u(parts[0])));
    payload = JSON.parse(new TextDecoder().decode(fromB64u(parts[1])));
    sig = fromB64u(parts[2]);
  } catch {
    throw new Error('malformed');
  }
  if (!header || header.alg !== 'HS256') throw new Error('unsupported alg');
  const key = await importKey(secret, ['verify']);
  const ok = await crypto.subtle.verify('HMAC', key, sig, enc.encode(parts[0] + '.' + parts[1]));
  if (!ok) throw new Error('bad signature');
  if (payload && typeof payload.exp === 'number' && payload.exp <= nowSec) throw new Error('expired');
  return payload;
}
`,
  tests: `
const SECRET = 'your-256-bit-secret';
const b64 = (obj) => btoa(JSON.stringify(obj)).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');

it('подпись совпадает с эталоном jwt.io', async () => {
  const token = await signJwt({ sub: '1234567890', name: 'John Doe', iat: 1516239022 }, SECRET);
  expect(token).toBe(
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c',
  );
});

it('проверка возвращает payload', async () => {
  const token = await signJwt({ sub: 'u1', role: 'user' }, SECRET);
  expect(await verifyJwt(token, SECRET, 1000)).toEqual({ sub: 'u1', role: 'user' });
});

it('чужой секрет — bad signature', async () => {
  const token = await signJwt({ sub: 'u1' }, SECRET);
  await expect(verifyJwt(token, 'other-secret', 1000)).rejects.toThrow('bad signature');
});

it('подмена payload ломает подпись', async () => {
  const token = await signJwt({ sub: 'u1', role: 'user' }, SECRET);
  const [h, , s] = token.split('.');
  const forged = h + '.' + b64({ sub: 'u1', role: 'admin' }) + '.' + s;
  await expect(verifyJwt(forged, SECRET, 1000)).rejects.toThrow('bad signature');
});

it('alg none отвергается до проверки подписи', async () => {
  const forged = b64({ alg: 'none', typ: 'JWT' }) + '.' + b64({ sub: 'u1', role: 'admin' }) + '.';
  await expect(verifyJwt(forged, SECRET, 1000)).rejects.toThrow('unsupported alg');
});

it('другой алгоритм в заголовке тоже отвергается', async () => {
  const forged = b64({ alg: 'HS512', typ: 'JWT' }) + '.' + b64({ sub: 'u1' }) + '.AAAA';
  await expect(verifyJwt(forged, SECRET, 1000)).rejects.toThrow('unsupported alg');
});

it('мусор — malformed', async () => {
  await expect(verifyJwt('a.b', SECRET, 1000)).rejects.toThrow('malformed');
  await expect(verifyJwt('!!!.???.###', SECRET, 1000)).rejects.toThrow('malformed');
  await expect(verifyJwt('', SECRET, 1000)).rejects.toThrow('malformed');
});

it('exp: токен живёт строго до exp', async () => {
  const token = await signJwt({ sub: 'u1', exp: 100 }, SECRET);
  expect((await verifyJwt(token, SECRET, 99)).sub).toBe('u1');
  await expect(verifyJwt(token, SECRET, 100)).rejects.toThrow('expired');
  await expect(verifyJwt(token, SECRET, 500)).rejects.toThrow('expired');
});

it('без exp токен бессрочный', async () => {
  const token = await signJwt({ sub: 'u1' }, SECRET);
  expect((await verifyJwt(token, SECRET, 9e9)).sub).toBe('u1');
});

it('просроченный токен с чужой подписью — bad signature, а не expired', async () => {
  const token = await signJwt({ sub: 'u1', exp: 1 }, 'other');
  await expect(verifyJwt(token, SECRET, 1000)).rejects.toThrow('bad signature');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Подпись не скрывает содержимое токена, а делает его **неподдельным**: изменить `payload`, не зная секрета, нельзя. Сервер проверяет подпись и после этого верит данным (`sub`, `role`, `exp`) без обращения к базе — в этом и смысл JWT.' },
      { title: 'Что подписываем', text: 'Подписывается строка `header.payload` (две части в base64url, соединённые точкой), а не JSON. Подпись — HMAC-SHA256 с секретом, результат тоже кодируется в base64url. Порядок ключей в заголовке важен: он влияет на байты и, значит, на подпись.', code: `const data = jsonB64u({ alg: 'HS256', typ: 'JWT' }) + '.' + jsonB64u(payload);` },
      { title: 'Web Crypto', text: '`crypto.subtle.importKey("raw", секрет, { name: "HMAC", hash: "SHA-256" }, false, ["sign"])` создаёт ключ; `sign` возвращает `ArrayBuffer`. Все операции асинхронные.', code: `const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);` },
      { title: 'Проверка: порядок важен', text: 'Сначала структура (`malformed`), затем алгоритм из белого списка (`unsupported alg` — защита от `alg: none`), затем подпись, и только потом срок жизни. Читать `exp` до проверки подписи нельзя: до неё содержимому доверять нельзя вообще.' },
      { title: 'Сравнение подписей', text: '`crypto.subtle.verify` сравнивает за постоянное время. Обычное `===` на строках может завершиться раньше при первом несовпадении, и по времени ответа можно подбирать подпись побайтово (timing attack).' },
    ],
    mistakes: [
      'Брать алгоритм из заголовка токена как руководство к действию (`alg: none`, подмена RS256 → HS256).',
      'Проверять `exp` до подписи или вообще не проверять.',
      'Сравнивать подписи через `===` вместо `verify`.',
      'Хранить в `payload` секреты: он только закодирован, прочитать его может любой.',
    ],
  },
  hints: [
    'Ключ: `crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"])`.',
    'Подпись: `await crypto.subtle.sign("HMAC", key, enc.encode(data))` — получите `ArrayBuffer`, оберните в `new Uint8Array`.',
    'В `verifyJwt` разбор JSON оберните в `try/catch` и превратите любую ошибку в `malformed`.',
  ],
});
