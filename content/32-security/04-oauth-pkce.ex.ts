import { exercise, quiz } from '../../src/data/types';

export const pkceQuiz = quiz({
  id: 'sec-pkce-quiz',
  level: 'M',
  question: 'Какую именно атаку закрывает PKCE в схеме Authorization Code?',
  options: [
    { text: 'Перехват `authorization code` по пути назад в приложение (чужое приложение с той же схемой ссылок, расширение, лог прокси): без `code_verifier` обменять код на токен нельзя', correct: true, explain: 'Верификатор знает только тот клиент, который начал вход. Украденный код сам по себе бесполезен — сервер сверит `SHA256(code_verifier)` с `code_challenge` из первого запроса.' },
    { text: 'XSS: скрипт на странице не сможет прочитать токен из памяти', explain: 'PKCE не про XSS. Скрипт на вашей странице видит и `code_verifier`, и токен — защита от него в другом месте (CSP, санитизация).' },
    { text: 'CSRF на callback: подмена чужого `code` в ссылке жертвы', explain: 'От подмены кода в callback защищает параметр `state`. PKCE помогает и здесь косвенно, но его главная задача — другая.' },
    { text: 'Подделку `redirect_uri` атакующим', explain: 'Её закрывает точное сравнение `redirect_uri` на сервере авторизации с зарегистрированным. PKCE этого не делает.' },
  ],
});

export const stateNonceQuiz = quiz({
  id: 'sec-state-nonce-quiz',
  level: 'S',
  question: 'Клиент OIDC хранит `state` и `nonce`. Что верно? (несколько ответов)',
  options: [
    { text: '`state` отправляется в authorize-запросе и возвращается в callback; клиент сверяет его с сохранённым и так отвергает чужие/подложенные callback-запросы', correct: true, explain: 'Это защита от CSRF на стороне клиента: login CSRF, когда жертву «входят» в аккаунт атакующего чужим кодом.' },
    { text: '`nonce` попадает в ID-токен (claim `nonce`); клиент сверяет его и так отвергает повторно предъявленный или подложенный ID-токен', correct: true, explain: '`nonce` привязывает ID-токен к конкретной сессии входа. Он нужен именно OIDC; чистый OAuth 2.0 его не знает.' },
    { text: '`state` и `nonce` — одно и то же, достаточно передавать любое из них', explain: 'Они защищают разные звенья: `state` — callback-запрос, `nonce` — выданный ID-токен. Современные клиенты проверяют оба (плюс PKCE).' },
    { text: 'Значения можно сделать предсказуемыми, например, `state=1`: их сервер всё равно не проверяет', explain: 'Проверяет клиент, и именно предсказуемость уничтожает защиту: атакующий подставит ожидаемое значение. Нужны случайные значения, на каждый вход новые.' },
  ],
});

export const pkce = exercise({
  id: 'sec-pkce',
  title: 'PKCE: code_verifier и code_challenge (S256)',
  level: 'M',
  starter: `
// PKCE (RFC 7636): клиент придумывает секрет code_verifier и в authorize-запросе отправляет только его хеш.
// generateVerifier(bytes = 32) -> строка: base64url (без '=') от bytes случайных байтов (crypto.getRandomValues).
//   32 байта дают 43 символа — минимум, который требует RFC.
// codeChallenge(verifier) -> Promise<string>: base64url(SHA-256(verifier)) — метод S256.
//   base64url: обычный base64, где '+' -> '-', '/' -> '_', а '=' в конце убирается.
//   Допустимый verifier: от 43 до 128 символов из набора A-Z a-z 0-9 - . _ ~.
//   Иначе (в том числе не строка) бросить Error('invalid_verifier') — до обращения к crypto.
function generateVerifier(bytes = 32) {
  return '';
}

async function codeChallenge(verifier) {
  return '';
}
`,
  solution: `
const b64url = (bytes) =>
  btoa(String.fromCharCode(...bytes)).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');

function generateVerifier(bytes = 32) {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

async function codeChallenge(verifier) {
  if (typeof verifier !== 'string' || !/^[A-Za-z0-9._~-]{43,128}$/.test(verifier)) {
    throw new Error('invalid_verifier');
  }
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
  return b64url(new Uint8Array(hash));
}
`,
  tests: `
it('пример из RFC 7636 (приложение B)', async () => {
  const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
  expect(await codeChallenge(verifier)).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
});

it('verifier: 43 символа base64url, каждый раз новый', () => {
  const a = generateVerifier();
  const b = generateVerifier();
  expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(a).not.toBe(b);
});

it('verifier длиннее при большем числе байтов', () => {
  expect(generateVerifier(64)).toMatch(/^[A-Za-z0-9_-]{86}$/);
});

it('challenge от сгенерированного verifier — 43 символа без "=", "+" и "/"', async () => {
  const challenge = await codeChallenge(generateVerifier());
  expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/);
});

it('challenge детерминирован, а разные verifier дают разные challenge', async () => {
  const v1 = 'a'.repeat(43);
  const v2 = 'a'.repeat(42) + 'b';
  expect(await codeChallenge(v1)).toBe(await codeChallenge(v1));
  expect(await codeChallenge(v1)).not.toBe(await codeChallenge(v2));
});

it('недопустимый verifier отвергается', async () => {
  for (const bad of ['short', 'a'.repeat(42), 'a'.repeat(129), 'a'.repeat(42) + '!', 'a'.repeat(42) + ' ', undefined, null, 42]) {
    await expect(codeChallenge(bad)).rejects.toThrow('invalid_verifier');
  }
});

it('границы длины 43 и 128 допустимы', async () => {
  expect(await codeChallenge('x'.repeat(43))).toMatch(/^[A-Za-z0-9_-]{43}$/);
  expect(await codeChallenge('x'.repeat(128))).toMatch(/^[A-Za-z0-9_-]{43}$/);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Публичный клиент (SPA, мобильное приложение) не может хранить `client_secret`. Значит, любой, кто перехватил `code` из redirect-а, мог бы обменять его на токен. **PKCE** (произносится «пикси») добавляет одноразовый секрет: клиент сначала отправляет только его хеш, а при обмене кода — сам секрет.' },
      { title: 'code_verifier', text: 'Случайная строка 43–128 символов. Берём 32 случайных байта из `crypto.getRandomValues` (не `Math.random`: он предсказуем) и кодируем в base64url — получается ровно 43 символа.', code: `b64url(crypto.getRandomValues(new Uint8Array(bytes)))` },
      { title: 'code_challenge', text: 'Метод **S256**: `base64url(SHA-256(verifier))`. Хеш односторонний, поэтому тот, кто увидел challenge в адресной строке, не восстановит verifier. Метод `plain` (challenge = verifier) допустим только для совсем старых клиентов — он ничего не скрывает.', code: `const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));\nreturn b64url(new Uint8Array(hash));` },
      { title: 'base64url', text: 'В URL нельзя `+`, `/` и `=`, поэтому первые два заменяются на `-` и `_`, а выравнивание отбрасывается. Проверьте себя на векторе из RFC — он есть в тестах.' },
    ],
    mistakes: [
      'Использовать `Math.random()` вместо `crypto.getRandomValues` для verifier.',
      'Оставить `=`, `+` или `/` в challenge — сервер посчитает другое значение.',
      'Считать хеш от base64 вместо исходной строки verifier.',
      'Повторно использовать один verifier для нескольких входов: он должен быть новым на каждый.',
    ],
  },
  hints: [
    '`btoa(String.fromCharCode(...bytes))` даёт base64; затем замените символы.',
    '`crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))` возвращает `ArrayBuffer`.',
    'Проверку формата verifier делайте регуляркой `/^[A-Za-z0-9._~-]{43,128}$/` до вызова crypto.',
  ],
});

export const authorizeUrl = exercise({
  id: 'sec-authorize-url',
  title: 'Authorize-URL и разбор callback',
  level: 'M',
  starter: `
// buildAuthorizeUrl(cfg, p) -> строка с адресом, на который отправляют пользователя.
//   cfg = { authorizeEndpoint, clientId, redirectUri }; p = { scope: ['openid', 'profile'], state, codeChallenge, nonce? }.
//   Параметры запроса: response_type=code, client_id, redirect_uri, scope (элементы через пробел), state,
//   code_challenge, code_challenge_method=S256 и nonce — если он передан. Параметры, которые уже есть в
//   authorizeEndpoint (?tenant=a), сохраняются. Значения кодируются автоматически (URLSearchParams).
//   Ошибки (Error с таким message): нет state или codeChallenge -> 'missing_state' / 'missing_code_challenge';
//   в scope есть 'openid', а nonce не передан -> 'missing_nonce'.
//
// parseCallback(callbackUrl, expectedState) -> { code }: разбирает адрес, на который сервер авторизации вернул пользователя.
//   Порядок проверок: state в адресе должен точно совпасть с expectedState, иначе Error('state_mismatch')
//   (и если expectedState пустой — тоже); затем если есть параметр error — Error(error) (например, 'access_denied');
//   затем если нет code — Error('missing_code'). Данные читаются из query (после '?'), не из fragment.
function buildAuthorizeUrl(cfg, p) {
  return '';
}

function parseCallback(callbackUrl, expectedState) {
  return { code: '' };
}
`,
  solution: `
function buildAuthorizeUrl(cfg, p) {
  if (!p.state) throw new Error('missing_state');
  if (!p.codeChallenge) throw new Error('missing_code_challenge');
  if (p.scope.includes('openid') && !p.nonce) throw new Error('missing_nonce');
  const url = new URL(cfg.authorizeEndpoint);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('client_id', cfg.clientId);
  url.searchParams.set('redirect_uri', cfg.redirectUri);
  url.searchParams.set('scope', p.scope.join(' '));
  url.searchParams.set('state', p.state);
  url.searchParams.set('code_challenge', p.codeChallenge);
  url.searchParams.set('code_challenge_method', 'S256');
  if (p.nonce) url.searchParams.set('nonce', p.nonce);
  return url.toString();
}

function parseCallback(callbackUrl, expectedState) {
  const q = new URL(callbackUrl).searchParams;
  if (!expectedState || q.get('state') !== expectedState) throw new Error('state_mismatch');
  if (q.has('error')) throw new Error(q.get('error'));
  const code = q.get('code');
  if (!code) throw new Error('missing_code');
  return { code };
}
`,
  tests: `
const cfg = { authorizeEndpoint: 'https://auth.example.com/authorize', clientId: 'spa-1', redirectUri: 'https://app.example.com/callback' };
const base = { scope: ['openid', 'profile', 'email'], state: 'st-123', codeChallenge: 'CH_abc', nonce: 'no-456' };

it('собирает все параметры', () => {
  const u = new URL(buildAuthorizeUrl(cfg, base));
  expect(u.origin + u.pathname).toBe('https://auth.example.com/authorize');
  const q = Object.fromEntries(u.searchParams);
  expect(q).toEqual({
    response_type: 'code',
    client_id: 'spa-1',
    redirect_uri: 'https://app.example.com/callback',
    scope: 'openid profile email',
    state: 'st-123',
    code_challenge: 'CH_abc',
    code_challenge_method: 'S256',
    nonce: 'no-456',
  });
});

it('redirect_uri кодируется, а не склеивается строкой', () => {
  const url = buildAuthorizeUrl(cfg, base);
  expect(url).not.toContain('redirect_uri=https://');
  expect(new URL(url).searchParams.get('redirect_uri')).toBe(cfg.redirectUri);
});

it('чистый OAuth без openid не требует nonce и не добавляет его', () => {
  const u = new URL(buildAuthorizeUrl(cfg, { scope: ['repo'], state: 's', codeChallenge: 'c' }));
  expect(u.searchParams.has('nonce')).toBe(false);
  expect(u.searchParams.get('scope')).toBe('repo');
});

it('существующие параметры endpoint сохраняются', () => {
  const u = new URL(buildAuthorizeUrl({ ...cfg, authorizeEndpoint: 'https://auth.example.com/authorize?tenant=a' }, base));
  expect(u.searchParams.get('tenant')).toBe('a');
  expect(u.searchParams.get('client_id')).toBe('spa-1');
});

it('обязательные поля: state, challenge, nonce для openid', () => {
  expect(() => buildAuthorizeUrl(cfg, { ...base, state: '' })).toThrow('missing_state');
  expect(() => buildAuthorizeUrl(cfg, { ...base, codeChallenge: undefined })).toThrow('missing_code_challenge');
  expect(() => buildAuthorizeUrl(cfg, { ...base, nonce: undefined })).toThrow('missing_nonce');
});

it('callback: возвращает code при совпавшем state', () => {
  expect(parseCallback('https://app.example.com/callback?code=abc&state=st-123', 'st-123')).toEqual({ code: 'abc' });
});

it('callback: чужой, пустой или отсутствующий state — state_mismatch', () => {
  expect(() => parseCallback('https://app.example.com/callback?code=abc&state=evil', 'st-123')).toThrow('state_mismatch');
  expect(() => parseCallback('https://app.example.com/callback?code=abc', 'st-123')).toThrow('state_mismatch');
  expect(() => parseCallback('https://app.example.com/callback?code=abc&state=', '')).toThrow('state_mismatch');
});

it('callback: ошибка от сервера авторизации пробрасывается', () => {
  expect(() => parseCallback('https://app.example.com/callback?error=access_denied&state=st-123', 'st-123')).toThrow('access_denied');
});

it('callback: проверка state идёт раньше error', () => {
  expect(() => parseCallback('https://app.example.com/callback?error=access_denied&state=evil', 'st-123')).toThrow('state_mismatch');
});

it('callback: нет code — missing_code; fragment игнорируется', () => {
  expect(() => parseCallback('https://app.example.com/callback?state=st-123', 'st-123')).toThrow('missing_code');
  expect(() => parseCallback('https://app.example.com/callback?state=st-123#code=abc', 'st-123')).toThrow('missing_code');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что происходит', text: 'Приложение отправляет браузер пользователя на сервер авторизации (`/authorize`) с описанием запроса в адресе. Пользователь входит и соглашается; сервер возвращает браузер на `redirect_uri` с одноразовым `code` и тем же `state`.' },
      { title: 'Сборка адреса', text: 'Параметры нельзя склеивать строкой: `redirect_uri` сам содержит `:`, `/` и `?`, значения могут содержать `&`. `URLSearchParams` кодирует всё правильно и сохраняет то, что уже было в адресе endpoint.', code: `const url = new URL(cfg.authorizeEndpoint);\nurl.searchParams.set('scope', p.scope.join(' '));` },
      { title: 'Обязательные поля', text: 'Без `state` нет защиты callback-а, без `code_challenge` — PKCE. Для `openid` (OIDC) нужен ещё `nonce`. Лучше сразу бросить ошибку, чем отправить пользователя на небезопасный вход.' },
      { title: 'Callback и порядок проверок', text: 'Сначала `state`: пока он не сошёлся, нельзя доверять ни `code`, ни `error` — запрос мог быть подложен. Только потом смотрим на `error` и `code`. Данные читаем из query: fragment (`#…`) — для устаревшего implicit-потока, где токены оказываются в истории браузера.', code: `if (!expectedState || q.get('state') !== expectedState) throw new Error('state_mismatch');` },
    ],
    mistakes: [
      'Собирать адрес шаблонной строкой без `encodeURIComponent`.',
      'Сравнивать `state` только когда он есть в адресе: отсутствие state — тоже ошибка.',
      'Пропускать callback без проверки `state`, «потому что у нас PKCE».',
      'Хранить ожидаемый `state` в одной общей переменной на всех пользователей, а не в сессии/`sessionStorage` вкладки.',
    ],
  },
  hints: [
    '`new URL(endpoint)` + `url.searchParams.set(...)` — кодирование и сохранение параметров бесплатно.',
    '`scope` — массив: склейте через пробел.',
    'В `parseCallback`: `state` → `error` → `code`, строго в таком порядке.',
  ],
});

export const refreshStore = exercise({
  id: 'sec-refresh-store',
  title: '🔧 Refresh-токены: ротация и обнаружение кражи',
  level: 'S',
  starter: `
// Серверная модель хранилища refresh-токенов с ротацией (refresh token rotation).
// Идея: каждый refresh-токен одноразовый. Обмен токена выдаёт НОВЫЙ и помечает старый использованным.
// Если использованный токен предъявлен снова, значит, его украли (легитимный клиент уже получил следующий),
// и мы не знаем, у кого из двоих «живой» токен — отзываем всю «семью» токенов этого входа.
//
// new RefreshStore({ ttlMs, absoluteMs, now }) — now() возвращает время в мс (по умолчанию Date.now).
// issue(userId) -> token: начинает новую семью (вход) и выдаёт первый токен. Токены: 'rt_1', 'rt_2', ...
//   (общий счётчик; в настоящей системе — случайные 32 байта, здесь для тестов).
// rotate(token) -> новый токен той же семьи. Ошибки (Error с message):
//   неизвестный токен -> 'invalid_grant';
//   токен уже использован -> семья отзывается целиком, 'reuse_detected';
//   семья отозвана, токен просрочен (прошло больше ttlMs с выдачи) или семья старше absoluteMs
//   (отсчёт от первого issue) -> 'invalid_grant'.
// isActive(token) -> boolean: токен существует, не использован, не просрочен и семья жива.
// revokeUser(userId): отзывает все семьи пользователя (смена пароля, «выйти везде»).
class RefreshStore {
  constructor(options) {}
  issue(userId) {
    return '';
  }
  rotate(token) {
    return '';
  }
  isActive(token) {
    return true;
  }
  revokeUser(userId) {}
}
`,
  solution: `
class RefreshStore {
  constructor({ ttlMs, absoluteMs, now = () => Date.now() }) {
    this.ttlMs = ttlMs;
    this.absoluteMs = absoluteMs;
    this.now = now;
    this.tokens = new Map();
    this.families = new Map();
    this.counter = 0;
  }

  _mint(family) {
    const token = 'rt_' + ++this.counter;
    this.tokens.set(token, { family, used: false, expiresAt: this.now() + this.ttlMs });
    return token;
  }

  issue(userId) {
    const family = { userId, revoked: false, startedAt: this.now() };
    this.families.set(family, true);
    return this._mint(family);
  }

  isActive(token) {
    const rec = this.tokens.get(token);
    if (!rec || rec.used || rec.family.revoked) return false;
    const t = this.now();
    return t < rec.expiresAt && t < rec.family.startedAt + this.absoluteMs;
  }

  rotate(token) {
    const rec = this.tokens.get(token);
    if (!rec) throw new Error('invalid_grant');
    if (rec.used) {
      rec.family.revoked = true;
      throw new Error('reuse_detected');
    }
    if (!this.isActive(token)) throw new Error('invalid_grant');
    rec.used = true;
    return this._mint(rec.family);
  }

  revokeUser(userId) {
    for (const family of this.families.keys()) {
      if (family.userId === userId) family.revoked = true;
    }
  }
}
`,
  tests: `
function setup(opts = {}) {
  const clock = { t: 0 };
  const store = new RefreshStore({ ttlMs: 1000, absoluteMs: 5000, now: () => clock.t, ...opts });
  return { clock, store };
}

it('issue выдаёт активный токен', () => {
  const { store } = setup();
  const t = store.issue('alice');
  expect(t).toBe('rt_1');
  expect(store.isActive(t)).toBe(true);
  expect(store.isActive('nope')).toBe(false);
});

it('rotate выдаёт новый токен, старый перестаёт быть активным', () => {
  const { store } = setup();
  const t1 = store.issue('alice');
  const t2 = store.rotate(t1);
  expect(t2).not.toBe(t1);
  expect(store.isActive(t1)).toBe(false);
  expect(store.isActive(t2)).toBe(true);
  const t3 = store.rotate(t2);
  expect(store.isActive(t3)).toBe(true);
});

it('неизвестный токен — invalid_grant', () => {
  const { store } = setup();
  expect(() => store.rotate('rt_999')).toThrow('invalid_grant');
});

it('повторное использование отзывает всю семью', () => {
  const { store } = setup();
  const t1 = store.issue('alice');
  const t2 = store.rotate(t1);
  expect(() => store.rotate(t1)).toThrow('reuse_detected');
  expect(store.isActive(t2)).toBe(false);
  expect(() => store.rotate(t2)).toThrow('invalid_grant');
});

it('кража раньше легитимного клиента: легитимный получает отказ, вор тоже', () => {
  const { store } = setup();
  const t1 = store.issue('alice');
  const stolen = store.rotate(t1);
  const legit = store.rotate(stolen);
  expect(() => store.rotate(stolen)).toThrow('reuse_detected');
  expect(store.isActive(legit)).toBe(false);
});

it('другие входы и пользователи не затрагиваются', () => {
  const { store } = setup();
  const a1 = store.issue('alice');
  const a2 = store.rotate(a1);
  const phone = store.issue('alice');
  const b = store.issue('bob');
  expect(() => store.rotate(a1)).toThrow('reuse_detected');
  expect(store.isActive(a2)).toBe(false);
  expect(store.isActive(phone)).toBe(true);
  expect(store.isActive(b)).toBe(true);
});

it('просроченный токен — invalid_grant, семья не отзывается', () => {
  const { store, clock } = setup();
  const t1 = store.issue('alice');
  clock.t = 1000;
  expect(store.isActive(t1)).toBe(false);
  expect(() => store.rotate(t1)).toThrow('invalid_grant');
  clock.t = 500;
  expect(store.isActive(t1)).toBe(true);
  expect(store.rotate(t1)).toBe('rt_2');
});

it('ttl считается от выдачи каждого нового токена', () => {
  const { store, clock } = setup();
  let t = store.issue('alice');
  for (const at of [900, 1800, 2700]) {
    clock.t = at;
    t = store.rotate(t);
  }
  expect(store.isActive(t)).toBe(true);
});

it('абсолютный срок семьи ограничивает цепочку обменов', () => {
  const { store, clock } = setup();
  let t = store.issue('alice');
  for (const at of [900, 1800, 2700, 3600, 4500]) {
    clock.t = at;
    t = store.rotate(t);
  }
  clock.t = 5000;
  expect(store.isActive(t)).toBe(false);
  expect(() => store.rotate(t)).toThrow('invalid_grant');
});

it('revokeUser отзывает все входы пользователя, но не чужие', () => {
  const { store } = setup();
  const a1 = store.issue('alice');
  const a2 = store.issue('alice');
  const b1 = store.issue('bob');
  store.revokeUser('alice');
  expect(store.isActive(a1)).toBe(false);
  expect(store.isActive(a2)).toBe(false);
  expect(() => store.rotate(a1)).toThrow('invalid_grant');
  expect(store.isActive(b1)).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Access-токен живёт минуты, поэтому клиент получает новый по **refresh-токену**, который живёт дни и недели. Значит, refresh-токен — самая ценная вещь: украл его — получил вход надолго. Ротация делает кражу заметной.' },
      { title: 'Семья токенов', text: 'Каждый вход (устройство, браузер) начинает «семью»: цепочку токенов, где каждый следующий выдан вместо предыдущего. Отзыв — флаг на семье, а не на каждом токене: так одним действием гасится вся цепочка.', code: `const family = { userId, revoked: false, startedAt: this.now() };` },
      { title: 'Одноразовость', text: 'При `rotate` старый токен помечается `used`, выдаётся новый. Легитимный клиент всегда держит самый свежий. Если приходит **использованный** токен, значит, их двое: клиент и тот, кто токен скопировал. Определить, кто есть кто, нельзя — поэтому отзываем всё и заставляем пользователя войти заново.', code: `if (rec.used) {\n  rec.family.revoked = true;\n  throw new Error('reuse_detected');\n}` },
      { title: 'Сроки', text: 'У каждого токена свой `ttl` от выдачи (скользящее окно: пока пользуешься — не выкидывает), но у семьи есть **абсолютный** срок от первого входа, чтобы бесконечная цепочка не жила вечно. Просроченный токен — обычный отказ без отзыва семьи.' },
    ],
    mistakes: [
      'Выдавать новый токен, не помечая старый использованным.',
      'Отзывать только предъявленный токен при повторе — вор остаётся с «живым» следующим.',
      'Не ограничивать абсолютный срок: цепочка ротаций бессмертна.',
      'Отзывать семью при просрочке: честный пользователь, вернувшийся через неделю, не атакует вас.',
      'Не обрабатывать гонки: две вкладки одновременно обменивают один токен — на практике добавляют короткое «окно прощения» (grace period).',
    ],
  },
  hints: [
    'Храните `Map` токен → `{ family, used, expiresAt }` и объекты семей с флагом `revoked`.',
    'Сначала проверка `used` (это кража), потом `isActive` (это просто отказ).',
    '`revokeUser` проходит по всем семьям и помечает те, где `userId` совпал.',
  ],
});
