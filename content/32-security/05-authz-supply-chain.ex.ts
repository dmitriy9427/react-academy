import { exercise, quiz } from '../../src/data/types';

export const clientCheckQuiz = quiz({
  id: 'sec-client-check-quiz',
  level: 'M',
  question: 'В админке кнопку «Удалить пользователя» скрыли для всех, кроме роли `admin` (`{user.role === "admin" && <DeleteButton />}`). Достаточно ли этого для защиты?',
  options: [
    { text: 'Нет: это удобство интерфейса. Сервер обязан сам проверить права в обработчике `DELETE /users/:id`, потому что запрос можно отправить из консоли, curl или подделанного клиента', correct: true, explain: 'Клиентский код полностью под контролем пользователя. Скрытая кнопка не мешает вручную вызвать API. Проверка прав — только на сервере, на каждом запросе.' },
    { text: 'Да, если роль лежит в подписанном JWT и клиент не может её поменять', explain: 'JWT защищает роль от изменения, но не заставляет сервер её проверять. Если эндпоинт принимает запрос от любого вошедшего, права обходятся без подделки токена.' },
    { text: 'Да, если запретить кнопку и в роутере (`<Route>` только для админов)', explain: 'Роутер — тоже клиентский код. Он решает, что *показать*, а не что *разрешить*.' },
    { text: 'Да, если минифицировать и обфусцировать бандл, чтобы адрес эндпоинта было трудно найти', explain: 'Безопасность через неизвестность не работает: все запросы видны во вкладке Network, а адрес можно угадать.' },
  ],
});

export const bundleSecretsQuiz = quiz({
  id: 'sec-bundle-secrets-quiz',
  level: 'S',
  question: 'Что из перечисленного можно без опасений оставить в клиентском бандле? (несколько ответов)',
  options: [
    { text: 'Публичный ключ Stripe (`pk_live_…`), Google Maps API-ключ с ограничением по домену (HTTP referrer)', correct: true, explain: 'Такие ключи рассчитаны на публичное использование. Их защищают ограничениями (домен, набор API, квоты), а не скрытием.' },
    { text: '`anon`-ключ Supabase / Firebase `apiKey` при включённых серверных правилах доступа (RLS / Security Rules)', correct: true, explain: 'Эти ключи только идентифицируют проект. Данные защищены правилами на стороне сервиса; без них утечка «публичного» ключа равна открытой базе.' },
    { text: 'Секретный ключ Stripe (`sk_live_…`) в переменной `VITE_STRIPE_SECRET`', explain: 'Всё с префиксом `VITE_` (в Next — `NEXT_PUBLIC_`) вставляется в бандл при сборке. Секретные ключи живут только на сервере и в его окружении.' },
    { text: 'Приватный ключ подписи JWT или пароль БД в файле `config.ts`, «минифицированном» в сборке', explain: 'Минификация не шифрует. Строки остаются в коде, а такие ключи сканируют боты по публичным репозиториям и CDN за минуты.' },
  ],
});

export const rbac = exercise({
  id: 'sec-rbac',
  title: 'RBAC: роли, наследование, wildcard',
  level: 'M',
  starter: `
// RBAC: права привязаны к ролям, пользователю выдают роли.
// roles = { viewer: { permissions: ['posts:read'] },
//           editor: { inherits: ['viewer'], permissions: ['posts:write'] },
//           admin:  { permissions: ['*'] } }
// Право — строка 'ресурс:действие'.
// can(roles, userRoles, permission) -> boolean: есть ли у пользователя право.
//   Право роли подходит, если оно равно запрошенному, либо это '*' (всё), либо 'ресурс:*' (любое действие над
//   этим ресурсом; 'posts:*' подходит к 'posts:read', но не к 'postsx:read' и не к 'comments:read').
//   Роль наследует права ролей из inherits, рекурсивно; циклы (a -> b -> a) не должны зависать.
//   Неизвестные роли игнорируются; userRoles не массив или permission не строка -> false.
function can(roles, userRoles, permission) {
  return true;
}
`,
  solution: `
function collect(roles, name, seen) {
  if (seen.has(name) || !Object.hasOwn(roles, name)) return [];
  seen.add(name);
  const role = roles[name];
  const list = [...(role.permissions ?? [])];
  for (const parent of role.inherits ?? []) list.push(...collect(roles, parent, seen));
  return list;
}

function matches(granted, wanted) {
  if (granted === '*' || granted === wanted) return true;
  return granted.endsWith(':*') && wanted.startsWith(granted.slice(0, -1));
}

function can(roles, userRoles, permission) {
  if (!Array.isArray(userRoles) || typeof permission !== 'string') return false;
  return userRoles.some((name) => collect(roles, name, new Set()).some((granted) => matches(granted, permission)));
}
`,
  tests: `
const roles = {
  viewer: { permissions: ['posts:read', 'comments:read'] },
  editor: { inherits: ['viewer'], permissions: ['posts:write', 'posts:delete'] },
  moderator: { inherits: ['viewer'], permissions: ['comments:*'] },
  admin: { permissions: ['*'] },
};

it('права самой роли', () => {
  expect(can(roles, ['viewer'], 'posts:read')).toBe(true);
  expect(can(roles, ['viewer'], 'posts:write')).toBe(false);
});

it('наследование: editor умеет всё, что viewer', () => {
  expect(can(roles, ['editor'], 'posts:read')).toBe(true);
  expect(can(roles, ['editor'], 'posts:delete')).toBe(true);
  expect(can(roles, ['editor'], 'comments:delete')).toBe(false);
});

it("'*' разрешает всё", () => {
  expect(can(roles, ['admin'], 'anything:at-all')).toBe(true);
});

it("'ресурс:*' — только этот ресурс", () => {
  expect(can(roles, ['moderator'], 'comments:delete')).toBe(true);
  expect(can(roles, ['moderator'], 'comments:read')).toBe(true);
  expect(can(roles, ['moderator'], 'posts:write')).toBe(false);
  expect(can({ r: { permissions: ['posts:*'] } }, ['r'], 'postsx:read')).toBe(false);
  expect(can({ r: { permissions: ['posts:*'] } }, ['r'], 'posts')).toBe(false);
});

it('несколько ролей объединяются', () => {
  expect(can(roles, ['viewer', 'moderator'], 'comments:delete')).toBe(true);
  expect(can(roles, ['viewer', 'moderator'], 'posts:write')).toBe(false);
});

it('цикл наследования не виснет', () => {
  const loop = { a: { inherits: ['b'], permissions: ['x:1'] }, b: { inherits: ['a'], permissions: ['y:2'] } };
  expect(can(loop, ['a'], 'y:2')).toBe(true);
  expect(can(loop, ['b'], 'x:1')).toBe(true);
  expect(can(loop, ['a'], 'z:3')).toBe(false);
});

it('неизвестные роли и мусор — отказ', () => {
  expect(can(roles, ['ghost'], 'posts:read')).toBe(false);
  expect(can(roles, ['__proto__'], 'posts:read')).toBe(false);
  expect(can(roles, [], 'posts:read')).toBe(false);
  expect(can(roles, undefined, 'posts:read')).toBe(false);
  expect(can(roles, 'admin', 'posts:read')).toBe(false);
  expect(can(roles, ['admin'], undefined)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '**RBAC** (role-based access control) отвечает на вопрос «можно ли этому пользователю это действие?» через роли. Список прав на каждого человека не поддерживать: роль `editor` задаётся один раз, а пользователям выдаются роли. Это основа почти любой админки.' },
      { title: 'Сбор прав роли', text: 'Права роли — её собственные плюс права родителей (`inherits`). Обход рекурсивный, а `seen` защищает от цикла `a -> b -> a`, иначе функция зависнет. Неизвестное имя роли даёт пустой список; `Object.hasOwn` не даёт `__proto__` притвориться ролью.', code: `if (seen.has(name) || !Object.hasOwn(roles, name)) return [];` },
      { title: 'Совпадение права', text: 'Три вида права: точное (`posts:read`), всё (`*`) и «всё над ресурсом» (`posts:*`). Для последнего берём префикс `posts:` вместе с двоеточием — тогда `postsx:read` не подходит.', code: `granted.endsWith(':*') && wanted.startsWith(granted.slice(0, -1))` },
      { title: 'Отказ по умолчанию', text: 'Всё, что непонятно (мусор вместо массива, неизвестная роль), — **запрет**. Система прав должна ошибаться в сторону отказа: «закрыто по умолчанию» (deny by default).' },
    ],
    mistakes: [
      'Сравнивать право по `startsWith("posts")` — `postsecret:read` пройдёт.',
      'Забыть защиту от цикла в наследовании.',
      'Проверять `roles[name]` без `hasOwn`: имя `__proto__` или `constructor` вернёт объект.',
      'Возвращать `true` для пользователя без ролей или при ошибке в данных.',
      'Проверять права только в UI: сервер обязан проверять каждый запрос сам.',
    ],
  },
  hints: [
    'Вынесите `collect(roles, name, seen)` — рекурсивный сбор прав с учётом `inherits`.',
    '`seen` — новый `Set` на каждую роль пользователя, иначе наследование «съедается» соседней ролью.',
    'Сопоставление: `granted === "*" || granted === wanted || (granted.endsWith(":*") && wanted.startsWith(granted.slice(0, -1)))`.',
  ],
});

export const abac = exercise({
  id: 'sec-abac',
  title: '🔧 ABAC: движок политик с запретами и условиями',
  level: 'S',
  starter: `
// ABAC: решение зависит от атрибутов пользователя, ресурса и окружения («автор может править свой документ»).
// decide(policies, req) -> { allowed, reason }.
//   req = { subject, action, resource, env }, ctx = { subject, action, resource, env } (отсутствующие объекты -> {}).
//   policy = { id, effect: 'allow' | 'deny', actions: ['read', ...] ('*' — любое), resourceType?: 'doc' ('*' или нет — любой),
//              condition?: Cond }.
//   Политика применима, если действие подходит, тип ресурса подходит (resource.type) и условие истинно (нет условия — истинно).
//   Итог: если применима хоть одна deny -> { allowed: false, reason: id этой политики } (запрет сильнее любого разрешения, порядок не важен);
//         иначе если применима allow -> { allowed: true, reason: id первой такой по порядку в списке };
//         иначе { allowed: false, reason: 'default_deny' }.
// Условие Cond — объект с одним оператором:
//   { and: [Cond...] }  { or: [Cond...] }  { not: Cond }
//   { eq: [a, b] }  { in: [a, list] }  { gt: [a, b] }  { lt: [a, b] }
//   Операнд — литерал или { ref: 'subject.id' } (путь через точку по ctx; нет пути -> undefined; прототипы не читаются).
//   eq: ложь, если любой операнд null/undefined (две пустоты не равны!) — иначе a === b.
//   in: a не null/undefined и list — массив, содержащий a. gt/lt: только числа, иначе ложь.
//   Неизвестный оператор -> Error('unknown_operator:<имя>').
function decide(policies, req) {
  return { allowed: true, reason: '' };
}
`,
  solution: `
function lookup(ctx, path) {
  let cur = ctx;
  for (const key of path.split('.')) {
    if (cur === null || typeof cur !== 'object' || !Object.hasOwn(cur, key)) return undefined;
    cur = cur[key];
  }
  return cur;
}

function operand(ctx, x) {
  const isRef = x !== null && typeof x === 'object' && !Array.isArray(x) && typeof x.ref === 'string';
  return isRef ? lookup(ctx, x.ref) : x;
}

function holds(cond, ctx) {
  if (cond === undefined) return true;
  const [op, arg] = Object.entries(cond)[0] ?? [];
  switch (op) {
    case 'and':
      return arg.every((c) => holds(c, ctx));
    case 'or':
      return arg.some((c) => holds(c, ctx));
    case 'not':
      return !holds(arg, ctx);
    case 'eq': {
      const [a, b] = arg.map((v) => operand(ctx, v));
      return a != null && b != null && a === b;
    }
    case 'in': {
      const [a, list] = arg.map((v) => operand(ctx, v));
      return a != null && Array.isArray(list) && list.includes(a);
    }
    case 'gt': {
      const [a, b] = arg.map((v) => operand(ctx, v));
      return typeof a === 'number' && typeof b === 'number' && a > b;
    }
    case 'lt': {
      const [a, b] = arg.map((v) => operand(ctx, v));
      return typeof a === 'number' && typeof b === 'number' && a < b;
    }
    default:
      throw new Error('unknown_operator:' + op);
  }
}

function decide(policies, req) {
  const ctx = { subject: req.subject ?? {}, action: req.action, resource: req.resource ?? {}, env: req.env ?? {} };
  let allowedBy = null;
  for (const p of policies) {
    if (!p.actions.includes('*') && !p.actions.includes(req.action)) continue;
    if (p.resourceType && p.resourceType !== '*' && p.resourceType !== ctx.resource.type) continue;
    if (!holds(p.condition, ctx)) continue;
    if (p.effect === 'deny') return { allowed: false, reason: p.id };
    if (p.effect === 'allow' && allowedBy === null) allowedBy = p.id;
  }
  return allowedBy === null ? { allowed: false, reason: 'default_deny' } : { allowed: true, reason: allowedBy };
}
`,
  tests: `
const isOwner = { eq: [{ ref: 'subject.id' }, { ref: 'resource.ownerId' }] };
const policies = [
  { id: 'suspended', effect: 'deny', actions: ['*'], condition: { eq: [{ ref: 'subject.suspended' }, true] } },
  { id: 'public-read', effect: 'allow', actions: ['read'], resourceType: 'doc', condition: { eq: [{ ref: 'resource.public' }, true] } },
  { id: 'owner-edit', effect: 'allow', actions: ['read', 'update'], resourceType: 'doc', condition: isOwner },
  { id: 'team-read', effect: 'allow', actions: ['read'], resourceType: 'doc', condition: { in: [{ ref: 'subject.team' }, { ref: 'resource.sharedWith' }] } },
  { id: 'admin-delete-day', effect: 'allow', actions: ['delete'], resourceType: 'doc', condition: { and: [{ in: ['admin', { ref: 'subject.roles' }] }, { gt: [{ ref: 'env.hour' }, 8] }, { lt: [{ ref: 'env.hour' }, 20] }] } },
];
const doc = { type: 'doc', ownerId: 'u1', public: false, sharedWith: ['design'] };

it('владелец читает и правит своё', () => {
  expect(decide(policies, { subject: { id: 'u1' }, action: 'update', resource: doc })).toEqual({ allowed: true, reason: 'owner-edit' });
});

it('чужой не правит: default_deny', () => {
  expect(decide(policies, { subject: { id: 'u2' }, action: 'update', resource: doc })).toEqual({ allowed: false, reason: 'default_deny' });
});

it('публичный документ читают все, причём причина — первая подходящая политика', () => {
  const pub = { ...doc, public: true };
  expect(decide(policies, { subject: { id: 'u9' }, action: 'read', resource: pub })).toEqual({ allowed: true, reason: 'public-read' });
});

it('доступ по атрибуту команды (in со ссылкой на массив)', () => {
  expect(decide(policies, { subject: { id: 'u2', team: 'design' }, action: 'read', resource: doc }).allowed).toBe(true);
  expect(decide(policies, { subject: { id: 'u2', team: 'sales' }, action: 'read', resource: doc }).allowed).toBe(false);
});

it('deny сильнее allow независимо от порядка', () => {
  const s = { id: 'u1', suspended: true };
  expect(decide(policies, { subject: s, action: 'update', resource: doc })).toEqual({ allowed: false, reason: 'suspended' });
  const reversed = [...policies].reverse();
  expect(decide(reversed, { subject: s, action: 'update', resource: doc })).toEqual({ allowed: false, reason: 'suspended' });
});

it('тип ресурса учитывается', () => {
  expect(decide(policies, { subject: { id: 'u1' }, action: 'update', resource: { ...doc, type: 'invoice' } }).allowed).toBe(false);
});

it('пустые атрибуты не равны друг другу (fail closed)', () => {
  // у пользователя нет id и у ресурса нет ownerId: undefined === undefined не должно открыть доступ
  const res = { type: 'doc' };
  expect(decide(policies, { subject: {}, action: 'update', resource: res })).toEqual({ allowed: false, reason: 'default_deny' });
  expect(decide(policies, { subject: { id: null }, action: 'update', resource: { type: 'doc', ownerId: null } }).allowed).toBe(false);
});

it('and / in / gt / lt и окружение', () => {
  const admin = { id: 'a', roles: ['admin'] };
  expect(decide(policies, { subject: admin, action: 'delete', resource: doc, env: { hour: 12 } })).toEqual({ allowed: true, reason: 'admin-delete-day' });
  expect(decide(policies, { subject: admin, action: 'delete', resource: doc, env: { hour: 23 } }).allowed).toBe(false);
  expect(decide(policies, { subject: admin, action: 'delete', resource: doc, env: { hour: '12' } }).allowed).toBe(false);
  expect(decide(policies, { subject: { id: 'a', roles: ['user'] }, action: 'delete', resource: doc, env: { hour: 12 } }).allowed).toBe(false);
});

it('or и not', () => {
  const p = [{ id: 'p', effect: 'allow', actions: ['*'], condition: { or: [{ eq: [{ ref: 'subject.id' }, 'x'] }, { not: { eq: [{ ref: 'env.mode' }, 'locked'] } }] } }];
  expect(decide(p, { subject: { id: 'y' }, action: 'any', env: { mode: 'open' } }).allowed).toBe(true);
  expect(decide(p, { subject: { id: 'y' }, action: 'any', env: { mode: 'locked' } }).allowed).toBe(false);
  expect(decide(p, { subject: { id: 'x' }, action: 'any', env: { mode: 'locked' } }).allowed).toBe(true);
});

it('ref не читает прототип; неизвестный оператор — ошибка', () => {
  const p = [{ id: 'p', effect: 'allow', actions: ['*'], condition: { eq: [{ ref: 'subject.constructor' }, { ref: 'subject.constructor' }] } }];
  expect(decide(p, { subject: {}, action: 'a' }).allowed).toBe(false);
  const bad = [{ id: 'b', effect: 'allow', actions: ['*'], condition: { regex: ['a', 'b'] } }];
  expect(() => decide(bad, { subject: {}, action: 'a' })).toThrow('unknown_operator:regex');
});

it('без политик — отказ', () => {
  expect(decide([], { subject: { id: 'u' }, action: 'read', resource: doc })).toEqual({ allowed: false, reason: 'default_deny' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Ролей не хватает, когда правило зависит от *данных*: «править может автор», «читать может команда, с которой документ расшарен», «удалять — только днём». **ABAC** (attribute-based access control) описывает такие правила политиками над атрибутами субъекта, ресурса и окружения.' },
      { title: 'Политика и условие', text: 'Политика — данные, а не код: действия, тип ресурса, условие. Условие — маленькое дерево операторов (`and`, `or`, `not`, `eq`, `in`, `gt`, `lt`). Операнд либо литерал, либо `{ ref: "subject.id" }` — путь в контексте. Данные можно хранить в базе, версионировать и показывать в аудите.', code: `{ eq: [{ ref: 'subject.id' }, { ref: 'resource.ownerId' }] }` },
      { title: 'Fail closed', text: 'Если у пользователя нет `id` и у документа нет `ownerId`, то `undefined === undefined` — истина, и правило «автор правит» пропустит анонима. Поэтому `eq` с пустым операндом **ложен**. Так же `lookup` читает только собственные поля: `subject.constructor` не должен вернуть функцию из прототипа.', code: `return a != null && b != null && a === b;` },
      { title: 'Порядок решения', text: 'Идём по всем политикам: нашлась применимая `deny` — сразу отказ (deny-overrides, запрет сильнее разрешений и не зависит от порядка). Применимые `allow` запоминаем, берём первую для объяснения решения. Никто не подошёл — `default_deny`. Поле `reason` пригодится для логов и отладки «почему мне отказали».' },
    ],
    mistakes: [
      'Сравнивать операнды через `==`/`===` без проверки на `undefined`: две пустоты «совпали» — доступ открыт.',
      'Считать порядок политик значимым для `deny`: он должен побеждать независимо от места в списке.',
      'Читать пути через `obj[key]`, не проверяя собственные поля: прототип подсовывает чужие значения.',
      'Использовать `not` вокруг условия с пустыми операндами: `not(eq(undefined, x))` истинно — внимательнее, лучше перечислять разрешающие случаи.',
      'Доверять атрибутам, пришедшим от клиента (`subject.roles` из тела запроса): атрибуты субъекта берутся из сессии/токена на сервере.',
    ],
  },
  hints: [
    '`lookup(ctx, path)`: идите по `path.split(".")`, на каждом шаге проверяйте `Object.hasOwn`.',
    'Условие — `Object.entries(cond)[0]` даёт `[оператор, аргумент]`; `switch` по оператору.',
    'В `decide` не выходите на первой `allow`: `deny` может быть дальше в списке.',
  ],
});

export const integrity = exercise({
  id: 'sec-integrity-lock',
  title: 'Целостность: SRI-хеш и аудит lock-файла',
  level: 'M',
  starter: `
// integrityOf(data, algo = 'sha384') -> Promise<string>: значение для атрибута integrity, вида 'sha384-<base64>'.
//   data — строка (UTF-8) или Uint8Array; algo — 'sha256' | 'sha384' | 'sha512'; хеш — Web Crypto, base64 обычный (с '+', '/', '=').
//   Другой algo -> Error('unsupported_algorithm').
// verifyIntegrity(integrity, data) -> Promise<boolean>: по правилам SRI.
//   integrity — один или несколько токенов через пробел: 'sha256-AAA sha512-BBB'.
//   Токены неизвестных алгоритмов и мусор игнорируются. Берётся САМЫЙ СИЛЬНЫЙ из присутствующих алгоритмов
//   (sha512 > sha384 > sha256), и данные подходят, если совпал ЛЮБОЙ токен именно этого алгоритма.
//   Нет ни одного корректного токена (или integrity не строка) -> false.
//
// auditLock(lock, opts = {}) -> массив проблем { path, name, problem }, отсортированный по path, затем в порядке проверок.
//   lock — package-lock.json v3: { packages: { '': {...}, 'node_modules/a': { version, resolved, integrity }, ... } }.
//   Пропускаются: корень (''), записи с link: true и пути без 'node_modules/' (исходники воркспейсов).
//   name — часть пути после последнего 'node_modules/'.
//   Проверки: resolved начинается с 'git+', 'git:' или 'github:' -> 'git_dependency' (и больше для пакета ничего не проверять);
//   нет integrity -> 'missing_integrity'; integrity есть, но среди токенов нет sha512- -> 'weak_integrity';
//   resolved начинается с 'http://' -> 'insecure_resolved'; иначе если resolved задан и его hostname не входит
//   в opts.allowedRegistries (по умолчанию ['registry.npmjs.org']) или это не URL -> 'untrusted_registry'.
async function integrityOf(data, algo = 'sha384') {
  return '';
}

async function verifyIntegrity(integrity, data) {
  return true;
}

function auditLock(lock, opts = {}) {
  return [];
}
`,
  solution: `
const ALGOS = { sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512' };
const STRENGTH = ['sha512', 'sha384', 'sha256'];

async function digest(data, algo) {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : data;
  const hash = new Uint8Array(await crypto.subtle.digest(ALGOS[algo], bytes));
  return btoa(String.fromCharCode(...hash));
}

async function integrityOf(data, algo = 'sha384') {
  if (!Object.hasOwn(ALGOS, algo)) throw new Error('unsupported_algorithm');
  return algo + '-' + (await digest(data, algo));
}

async function verifyIntegrity(integrity, data) {
  if (typeof integrity !== 'string') return false;
  const tokens = integrity
    .split(/\\s+/)
    .map((t) => /^(sha256|sha384|sha512)-([A-Za-z0-9+/]+={0,2})$/.exec(t))
    .filter(Boolean);
  const best = STRENGTH.find((a) => tokens.some((m) => m[1] === a));
  if (!best) return false;
  const actual = await digest(data, best);
  return tokens.some((m) => m[1] === best && m[2] === actual);
}

function auditLock(lock, opts = {}) {
  const allowed = opts.allowedRegistries ?? ['registry.npmjs.org'];
  const issues = [];
  const packages = lock.packages ?? {};
  for (const path of Object.keys(packages).sort()) {
    const pkg = packages[path];
    const cut = path.lastIndexOf('node_modules/');
    if (path === '' || pkg.link || cut === -1) continue;
    const name = path.slice(cut + 'node_modules/'.length);
    const add = (problem) => issues.push({ path, name, problem });
    const resolved = pkg.resolved ?? '';
    if (/^(git\\+|git:|github:)/.test(resolved)) {
      add('git_dependency');
      continue;
    }
    if (!pkg.integrity) add('missing_integrity');
    else if (!pkg.integrity.split(/\\s+/).some((h) => h.startsWith('sha512-'))) add('weak_integrity');
    if (resolved.startsWith('http://')) add('insecure_resolved');
    else if (resolved) {
      let host = '';
      try {
        host = new URL(resolved).hostname;
      } catch {
        /* не URL */
      }
      if (!allowed.includes(host)) add('untrusted_registry');
    }
  }
  return issues;
}
`,
  tests: `
const HELLO = 'hello world';
const SHA256 = 'uU0nuZNNPgilLlLX2n2r+sSE7+N6U4DukIj3rOLvzek=';
const SHA384 = '/b2OdaZ/KfcBpOBAOF4uI5hjA+oQI5IRr5B/y7g1eLPkF8txzmRu/QgZ3YwIjeG9';
const SHA512 = 'MJ7MSJwS1utMxA9QyQLytNDtd+5RGnx6m808qG1M2G+YndNbxf9JlnDaNCVbRbDP2DDoH2Bdz33FVC6TrpzXbw==';

it('integrityOf: известные значения', async () => {
  expect(await integrityOf(HELLO, 'sha256')).toBe('sha256-' + SHA256);
  expect(await integrityOf(HELLO)).toBe('sha384-' + SHA384);
  expect(await integrityOf(HELLO, 'sha512')).toBe('sha512-' + SHA512);
});

it('integrityOf: строка и байты дают одно и то же; неподдерживаемый алгоритм — ошибка', async () => {
  expect(await integrityOf(new TextEncoder().encode(HELLO), 'sha256')).toBe('sha256-' + SHA256);
  await expect(integrityOf(HELLO, 'md5')).rejects.toThrow('unsupported_algorithm');
  await expect(integrityOf(HELLO, 'constructor')).rejects.toThrow('unsupported_algorithm');
});

it('verifyIntegrity: совпадение и подмена содержимого', async () => {
  const sri = await integrityOf(HELLO);
  expect(await verifyIntegrity(sri, HELLO)).toBe(true);
  expect(await verifyIntegrity(sri, HELLO + '!')).toBe(false);
});

it('verifyIntegrity: несколько токенов — совпасть должен любой из сильнейшего алгоритма', async () => {
  const wrong512 = 'sha512-' + 'A'.repeat(86) + '==';
  expect(await verifyIntegrity('sha256-' + SHA256 + ' ' + wrong512, HELLO)).toBe(false);
  expect(await verifyIntegrity('sha256-' + 'A'.repeat(43) + '= sha512-' + SHA512, HELLO)).toBe(true);
  expect(await verifyIntegrity(wrong512 + ' sha512-' + SHA512, HELLO)).toBe(true);
});

it('verifyIntegrity: неизвестные алгоритмы игнорируются', async () => {
  expect(await verifyIntegrity('md5-abc sha256-' + SHA256, HELLO)).toBe(true);
  expect(await verifyIntegrity('md5-abc', HELLO)).toBe(false);
});

it('verifyIntegrity: мусор — false без исключений', async () => {
  for (const bad of ['', '  ', 'sha256', 'sha256-', 'garbage', undefined, null, 42]) {
    expect(await verifyIntegrity(bad, HELLO)).toBe(false);
  }
});

const lock = {
  lockfileVersion: 3,
  packages: {
    '': { name: 'app', dependencies: {} },
    'node_modules/ok': { version: '1.0.0', resolved: 'https://registry.npmjs.org/ok/-/ok-1.0.0.tgz', integrity: 'sha512-AAAA' },
    'node_modules/no-hash': { version: '1.0.0', resolved: 'https://registry.npmjs.org/no-hash/-/no-hash-1.0.0.tgz' },
    'node_modules/weak': { version: '1.0.0', resolved: 'https://registry.npmjs.org/weak/-/weak-1.0.0.tgz', integrity: 'sha1-BBBB' },
    'node_modules/plain': { version: '1.0.0', resolved: 'http://registry.npmjs.org/plain/-/plain-1.0.0.tgz', integrity: 'sha512-CCCC' },
    'node_modules/mirror': { version: '1.0.0', resolved: 'https://evil.example.com/mirror-1.0.0.tgz', integrity: 'sha512-DDDD' },
    'node_modules/from-git': { version: '1.0.0', resolved: 'git+ssh://git@github.com/x/y.git#abc123' },
    'node_modules/local': { resolved: 'packages/local', link: true },
    'packages/local': { name: 'local', version: '1.0.0' },
    'node_modules/ok/node_modules/@scope/nested': { version: '2.0.0', resolved: 'https://registry.npmjs.org/@scope/nested/-/nested-2.0.0.tgz', integrity: 'sha1-EEEE sha512-FFFF' },
  },
};

it('auditLock: чистый пакет и служебные записи не дают замечаний', () => {
  const issues = auditLock(lock);
  expect(issues.filter((i) => ['ok', 'local', 'app', '@scope/nested'].includes(i.name))).toEqual([]);
});

it('auditLock: находит все виды проблем, сортировка по path', () => {
  expect(auditLock(lock)).toEqual([
    { path: 'node_modules/from-git', name: 'from-git', problem: 'git_dependency' },
    { path: 'node_modules/mirror', name: 'mirror', problem: 'untrusted_registry' },
    { path: 'node_modules/no-hash', name: 'no-hash', problem: 'missing_integrity' },
    { path: 'node_modules/plain', name: 'plain', problem: 'insecure_resolved' },
    { path: 'node_modules/weak', name: 'weak', problem: 'weak_integrity' },
  ]);
});

it('auditLock: у пакета может быть несколько проблем', () => {
  const l = { packages: { 'node_modules/x': { resolved: 'http://registry.npmjs.org/x.tgz' } } };
  expect(auditLock(l).map((i) => i.problem)).toEqual(['missing_integrity', 'insecure_resolved']);
});

it('auditLock: свои реестры и вложенные имена', () => {
  const l = { packages: { 'node_modules/a/node_modules/@s/b': { resolved: 'https://npm.corp.local/b.tgz', integrity: 'sha512-X' } } };
  expect(auditLock(l)).toEqual([{ path: 'node_modules/a/node_modules/@s/b', name: '@s/b', problem: 'untrusted_registry' }]);
  expect(auditLock(l, { allowedRegistries: ['npm.corp.local'] })).toEqual([]);
});

it('auditLock: пустой lock', () => {
  expect(auditLock({})).toEqual([]);
  expect(auditLock({ packages: {} })).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Ваши зависимости — чужой код с полными правами в вашем приложении. Две защиты: **хеш содержимого** (файл не подменили по пути) и **осмысленный lock-файл** (версии и источники зафиксированы и проверяемы). Обе — про целостность.' },
      { title: 'SRI-хеш', text: 'В `integrity` лежит `алгоритм-base64(хеш)`. Браузер скачивает файл, считает хеш и сверяет. Мы повторяем это на Web Crypto: `digest` возвращает байты, `btoa` кодирует. Обратите внимание: здесь обычный base64 (с `+`, `/`, `=`), а не base64url, как в PKCE.', code: `const hash = new Uint8Array(await crypto.subtle.digest('SHA-384', bytes));\nreturn btoa(String.fromCharCode(...hash));` },
      { title: 'Несколько хешей', text: 'Спецификация SRI: из перечисленных алгоритмов выбирается **самый сильный**, и достаточно совпадения любого хеша *этого* алгоритма. Так нельзя ослабить проверку добавлением слабого хеша рядом с сильным и можно держать два хеша на время смены версии файла.' },
      { title: 'Аудит lock-файла', text: 'В `package-lock.json` для каждого пакета есть `resolved` (откуда скачан) и `integrity` (sha512 содержимого архива). Подозрительно: нет `integrity`; слабый хеш (`sha1`); `http://`; чужой реестр (подмена зависимости зеркалом); зависимость прямо из git (нет контроля версии). Каждая находка — вопрос на code review, а не обязательно «атака».' },
    ],
    mistakes: [
      'Считать, что подходит любой токен из списка: слабый алгоритм обходит сильный.',
      'Использовать base64url вместо base64 для `integrity`.',
      'Ставить SRI на скрипты, адрес которых меняет содержимое (`latest`, `/v3/lib.js`): после обновления страница сломается.',
      'Не коммитить lock-файл или в CI запускать `npm install`, а не `npm ci` — версии «поплывут».',
      'Принимать правки lock-файла в PR без просмотра: именно туда подкладывают `resolved` на чужой реестр.',
    ],
  },
  hints: [
    '`crypto.subtle.digest("SHA-384", bytes)` → `ArrayBuffer`; `btoa(String.fromCharCode(...new Uint8Array(buf)))`.',
    'В `verifyIntegrity` сначала разберите токены регуляркой `/^(sha256|sha384|sha512)-([A-Za-z0-9+/]+={0,2})$/`, потом найдите сильнейший алгоритм.',
    'Для `auditLock` идите по `Object.keys(packages).sort()` и собирайте `issues.push({ path, name, problem })`.',
  ],
});

export const secretScan = exercise({
  id: 'sec-secret-scan',
  title: 'Сканер секретов в бандле',
  level: 'M',
  starter: `
// scanSecrets(text, opts = {}) -> массив находок { type, line, preview } по порядку строк (line — с 1).
//   preview — первые 4 символа найденного значения + '…' (полное значение в отчёты не попадает).
//   opts.allow — массив значений, которые пропускаются (публичные по замыслу ключи).
//   Известные виды (type), каждый ищется по строкам; на одной строке может быть несколько находок:
//     'aws_access_key'  AKIA или ASIA + 16 символов [0-9A-Z]
//     'github_token'    ghp_, gho_, ghu_, ghs_ или ghr_ + не менее 36 символов [A-Za-z0-9]
//     'stripe_secret'   sk_live_ + не менее 24 символов [0-9a-zA-Z] (sk_test_ и pk_live_ не считаются утечкой)
//     'private_key'     строка '-----BEGIN [RSA |EC |OPENSSH |DSA ]PRIVATE KEY-----'
//     'jwt'             три части base64url через точку, первые две начинаются с 'eyJ' (каждая не короче 8 символов)
//   Плюс 'generic_secret': имя содержит api_key / apikey / api-key / secret / password / passwd / token (без учёта регистра),
//   затем ':' или '=' и значение в кавычках из 16+ символов без пробелов и кавычек. Значение пропускается, если это
//   заглушка (xxxx..., ****, changeme, your_..., <...>), если его энтропия Шеннона < 3 бит/символ, либо если оно
//   уже найдено на этой строке как известный вид.
//   Одно и то же значение на одной строке сообщается один раз.
function scanSecrets(text, opts = {}) {
  return [];
}
`,
  solution: `
const SPECIFIC = [
  ['aws_access_key', /\\b(?:AKIA|ASIA)[0-9A-Z]{16}\\b/g],
  ['github_token', /\\bgh[pousr]_[A-Za-z0-9]{36,}\\b/g],
  ['stripe_secret', /\\bsk_live_[0-9a-zA-Z]{24,}\\b/g],
  ['private_key', /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/g],
  ['jwt', /\\beyJ[A-Za-z0-9_-]{5,}\\.eyJ[A-Za-z0-9_-]{5,}\\.[A-Za-z0-9_-]{8,}/g],
];
const GENERIC = /(?:api[_-]?key|secret|passw(?:or)?d|token)["']?\\s*[:=]\\s*["']([^"'\\s]{16,})["']/gi;
const PLACEHOLDER = /^(?:x+|\\*+|changeme|your[_-].*|<.*>)$/i;

function entropy(s) {
  const freq = {};
  for (const ch of s) freq[ch] = (freq[ch] || 0) + 1;
  let h = 0;
  for (const n of Object.values(freq)) h -= (n / s.length) * Math.log2(n / s.length);
  return h;
}

function scanSecrets(text, opts = {}) {
  const allow = new Set(opts.allow ?? []);
  const found = [];
  String(text).split('\\n').forEach((line, i) => {
    const seen = new Set();
    const add = (type, value) => {
      if (allow.has(value) || seen.has(value)) return;
      seen.add(value);
      found.push({ type, line: i + 1, preview: value.slice(0, 4) + '…' });
    };
    for (const [type, re] of SPECIFIC) for (const m of line.matchAll(re)) add(type, m[0]);
    for (const m of line.matchAll(GENERIC)) {
      const value = m[1];
      if (PLACEHOLDER.test(value) || entropy(value) < 3) continue;
      if ([...seen].some((s) => s.includes(value))) continue;
      add('generic_secret', value);
    }
  });
  return found;
}
`,
  tests: `
const AWS = 'AKIA' + 'IOSFODNN7EXAMPLE';
const GH = 'ghp_' + 'a1B2c3D4e5F6g7H8i9J0k1L2m3N4o5P6q7R8';
const STRIPE = 'sk_live_' + '4eC39HqLyjWDarjtT1zdp7dc';
const JWT = 'eyJhbGciOiJIUzI1NiJ9' + '.' + 'eyJzdWIiOiIxMjM0NTY3ODkwIn0' + '.' + 'abcDEF123_-xyz456';

it('известные виды ключей с номером строки и редактированием', () => {
  const text = ['const a = 1;', 'aws("' + AWS + '")', 'const gh = "' + GH + '";', 'stripe: "' + STRIPE + '"'].join('\\n');
  expect(scanSecrets(text)).toEqual([
    { type: 'aws_access_key', line: 2, preview: 'AKIA…' },
    { type: 'github_token', line: 3, preview: 'ghp_…' },
    { type: 'stripe_secret', line: 4, preview: 'sk_l…' },
  ]);
});

it('публичные ключи и тестовые секреты не считаются утечкой', () => {
  const text = 'pk_live_' + '4eC39HqLyjWDarjtT1zdp7dc' + '\\n' + 'sk_test_' + '4eC39HqLyjWDarjtT1zdp7dc';
  expect(scanSecrets(text)).toEqual([]);
});

it('приватный ключ', () => {
  expect(scanSecrets('x\\n-----BEGIN RSA PRIVATE KEY-----\\nMIIE...')).toEqual([{ type: 'private_key', line: 2, preview: '----…' }]);
  expect(scanSecrets('-----BEGIN PRIVATE KEY-----')[0].type).toBe('private_key');
  expect(scanSecrets('-----BEGIN PUBLIC KEY-----')).toEqual([]);
});

it('JWT находится, а allow пропускает публичные значения', () => {
  expect(scanSecrets('const t = "' + JWT + '"')).toEqual([{ type: 'jwt', line: 1, preview: 'eyJh…' }]);
  expect(scanSecrets('const t = "' + JWT + '"', { allow: [JWT] })).toEqual([]);
});

it('generic: значение рядом с именем секрета', () => {
  expect(scanSecrets('const apiKey = "k9Xv2LmQ8rTz4WpB7sNd";')).toEqual([{ type: 'generic_secret', line: 1, preview: 'k9Xv…' }]);
  expect(scanSecrets("{ clientSecret: 'Qz81mLw0Pd5Rt3NvXy' }")[0].type).toBe('generic_secret');
  expect(scanSecrets('db.password = "S3cr3tPassw0rd!x9"')[0].type).toBe('generic_secret');
});

it('generic: заглушки, короткие значения и низкая энтропия пропускаются', () => {
  expect(scanSecrets('const apiKey = "your_api_key_goes_here";')).toEqual([]);
  expect(scanSecrets('token = "xxxxxxxxxxxxxxxxxxxx"')).toEqual([]);
  expect(scanSecrets('password: "changeme"')).toEqual([]);
  expect(scanSecrets('secret = "<insert-secret-value-here>"')).toEqual([]);
  expect(scanSecrets('password = "short"')).toEqual([]);
  expect(scanSecrets('token: "aaaaaaaaaaaaaaaaaaaa"')).toEqual([]);
});

it('известный ключ рядом с именем сообщается один раз', () => {
  const found = scanSecrets('const awsSecret = "' + AWS + '"');
  expect(found).toEqual([{ type: 'aws_access_key', line: 1, preview: 'AKIA…' }]);
});

it('несколько находок на одной строке (минифицированный бандл) и чистый текст', () => {
  const line = 'a("' + AWS + '");b("' + GH + '")';
  expect(scanSecrets(line).map((f) => f.type)).toEqual(['aws_access_key', 'github_token']);
  expect(scanSecrets('const x = 1;\\nfunction f() {}')).toEqual([]);
  expect(scanSecrets('')).toEqual([]);
});

it('полное значение в отчёт не попадает', () => {
  const [f] = scanSecrets('x = "' + GH + '"');
  expect(JSON.stringify(f)).not.toContain(GH);
  expect(f.preview.endsWith('…')).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Всё, что попало в клиентский бандл, публично: его скачивает любой, а боты сканируют публичные репозитории и CDN. Ключ AWS из бандла находят за минуты. Сканер секретов в CI (аналог `gitleaks`, `trufflehog`) останавливает утечку до публикации.' },
      { title: 'Известные форматы', text: 'У многих сервисов ключи имеют узнаваемый **префикс и длину** (`AKIA…`, `ghp_…`, `sk_live_…`). По ним ищем регулярками без ложных срабатываний. Важный нюанс: не всё с «ключом» в названии секрет — `pk_live_…` и тестовые `sk_test_…` не сообщаем, а публичные JWT (anon-ключ Supabase) пропускаем через `allow`.', code: `['aws_access_key', /\\bAKIA…/g]` },
      { title: 'Общий случай и энтропия', text: 'Для неизвестных сервисов смотрим на пары «имя секрета — значение в кавычках». Чтобы не ругаться на `password = "changeme"`, отсекаем заглушки и считаем **энтропию Шеннона**: у случайной строки она высокая (≥ 3 бит/символ), у `aaaa…` — нулевая.', code: `h -= (n / s.length) * Math.log2(n / s.length);` },
      { title: 'Не повторять и не светить', text: 'Один и тот же ключ может подойти и под известный шаблон, и под общий — сообщаем один раз. В отчёт идёт только `preview` (4 символа): сам отчёт не должен превращаться в ещё одну утечку.' },
    ],
    mistakes: [
      'Класть секрет в переменную `VITE_…`/`NEXT_PUBLIC_…`: эти префиксы означают «вставить в бандл».',
      'Считать, что удаление секрета из репозитория его уничтожило: он остаётся в истории git, ключ надо **отозвать** и выпустить новый.',
      'Печатать найденное значение целиком в лог CI.',
      'Ругаться на все строки с «token» в имени: сканер, на который перестали смотреть, бесполезен.',
      'Хранить «секрет» на клиенте, «чтобы бэкенд не писать»: нужен прокси/BFF, который держит ключ у себя.',
    ],
  },
  hints: [
    'Для каждой строки: `line.matchAll(re)` по списку `[type, regex]` (флаг `g` обязателен для `matchAll`).',
    'Энтропия: частоты символов → `-Σ p·log2(p)`.',
    'Ведите `Set` уже найденных значений строки: он нужен и для дедупликации, и чтобы generic не повторял известный ключ.',
  ],
});
