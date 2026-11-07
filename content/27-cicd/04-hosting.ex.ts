import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// ---------------------------------------------------------------------------
// Общий код: cdnDecision (решение второй задачи; в 🔧-задаче дано готовым)
// ---------------------------------------------------------------------------

const DECISION_CODE = String.raw`
function cdnDecision(cacheControl, age) {
  const d = {};
  for (const part of String(cacheControl || '').split(',')) {
    const p = part.trim();
    if (p === '') continue;
    const i = p.indexOf('=');
    const key = (i === -1 ? p : p.slice(0, i)).trim().toLowerCase();
    d[key] = i === -1 ? true : p.slice(i + 1).trim();
  }
  if (d['no-store'] || d['private']) return 'bypass';
  if (d['no-cache']) return 'miss';
  const num = (v) => (typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null);
  let life = num(d['s-maxage']);
  if (life === null) life = num(d['max-age']);
  if (life === null) return 'miss';
  if (age < life) return 'hit';
  const swr = num(d['stale-while-revalidate']) || 0;
  return age < life + swr ? 'stale' : 'miss';
}
`;

// ---------------------------------------------------------------------------
// 1. cacheControlFor (J)
// ---------------------------------------------------------------------------

export const cacheControlForExercise = exercise({
  id: 'hosting-cache-control-for',
  title: 'cacheControlFor: какой Cache-Control отдать файлу',
  level: 'J',
  starter: String.raw`
// Сборка SPA (Vite) складывает файлы в две группы:
//   папка /assets/ — файлы с хешем в имени (app-3f9a1c2b.js): содержимое изменилось — имя изменилось;
//   всё остальное — index.html, favicon.ico, robots.txt, картинки: имя постоянное, содержимое может смениться.
// Заголовок Cache-Control говорит браузеру и CDN, как долго хранить копию файла.
//
// cacheControlFor(path) -> строка заголовка. path — путь запроса без query, начинается с '/'.
//   1) путь начинается с '/assets/'                       -> 'public, max-age=31536000, immutable'
//      (31536000 секунд — один год; файл с таким именем никогда не изменится)
//   2) иначе, если это страница (HTML): путь заканчивается на '/',
//      или последний сегмент (кусок после последнего '/') не содержит точки, или оканчивается на '.html'
//                                                         -> 'no-cache'
//      (хранить можно, но перед каждым использованием спросить у сервера, не изменилась ли страница)
//   3) всё остальное (favicon.ico, /img/logo.png, /robots.txt…) -> 'public, max-age=3600'  (один час)
//   Точка в НЕ последнем сегменте ничего не значит: '/v1.2/page' — страница.
//   Префикс именно '/assets/' (со слешем в конце): '/assetsx/app.js' под правило 1 не попадает.
function cacheControlFor(path) {
  return '';
}
`,
  solution: String.raw`
function cacheControlFor(path) {
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  const last = path.slice(path.lastIndexOf('/') + 1);
  if (last === '' || last.endsWith('.html') || !last.includes('.')) return 'no-cache';
  return 'public, max-age=3600';
}
`,
  tests: String.raw`
const IMM = 'public, max-age=31536000, immutable';

it('файлы из /assets/ — на год и immutable', () => {
  expect(cacheControlFor('/assets/app-3f9a1c2b.js')).toBe(IMM);
  expect(cacheControlFor('/assets/img/logo.svg')).toBe(IMM);
  expect(cacheControlFor('/assets/styles.css')).toBe(IMM);
});

it('страницы: корень, .html, пути без расширения — no-cache', () => {
  expect(cacheControlFor('/')).toBe('no-cache');
  expect(cacheControlFor('/index.html')).toBe('no-cache');
  expect(cacheControlFor('/docs/page.html')).toBe('no-cache');
  expect(cacheControlFor('/profile')).toBe('no-cache');
  expect(cacheControlFor('/profile/42')).toBe('no-cache');
  expect(cacheControlFor('/about/')).toBe('no-cache');
});

it('остальные файлы — час', () => {
  expect(cacheControlFor('/favicon.ico')).toBe('public, max-age=3600');
  expect(cacheControlFor('/robots.txt')).toBe('public, max-age=3600');
  expect(cacheControlFor('/img/logo.png')).toBe('public, max-age=3600');
  expect(cacheControlFor('/.well-known/security.txt')).toBe('public, max-age=3600');
  expect(cacheControlFor('/.htaccess')).toBe('public, max-age=3600');
  expect(cacheControlFor('/x/.env')).toBe('public, max-age=3600');
});

it('точка в каталоге не делает путь файлом', () => {
  expect(cacheControlFor('/v1.2/page')).toBe('no-cache');
  expect(cacheControlFor('/a.b/c.d/e')).toBe('no-cache');
  expect(cacheControlFor('/v1.2/logo.png')).toBe('public, max-age=3600');
});

it('префикс /assets/ — именно со слешем', () => {
  expect(cacheControlFor('/assetsx/app.js')).toBe('public, max-age=3600');
  expect(cacheControlFor('/assets')).toBe('no-cache');
  expect(cacheControlFor('/my/assets/app.js')).toBe('public, max-age=3600');
});

it('/assets/ побеждает остальные правила (даже .html и «без расширения»)', () => {
  expect(cacheControlFor('/assets/page.html')).toBe(IMM);
  expect(cacheControlFor('/assets/noext')).toBe(IMM);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Хешированный файл можно хранить «вечно»: изменится содержимое — изменится имя, и браузер запросит новый адрес. Страница `index.html` с постоянным именем так хранить нельзя: она единственная ссылается на актуальные имена файлов, и её нужно проверять заново. Один заголовок для всех файлов — либо неэффективен (всё перекачивается), либо ломает выкладку (страница устарела).' },
      { title: 'Сначала самое определённое правило', text: 'Всё из `/assets/` — на год. Проверяем первым, чтобы остальные условия (например, «нет точки в имени») не перехватили такой файл.', code: "if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable';" },
      { title: 'Последний сегмент', text: 'Страница это или файл, определяет только последний кусок пути: `/v1.2/page` — страница, хотя в пути есть точка. Берём всё после последнего `/`.', code: "const last = path.slice(path.lastIndexOf('/') + 1);" },
      { title: 'Страница или файл', text: 'Пустой последний сегмент (путь кончается на `/`), нет точки или `.html` — страница, `no-cache`. Остальное — обычный файл на час.', code: "if (last === '' || last.endsWith('.html') || !last.includes('.')) return 'no-cache';" },
    ],
    mistakes: [
      'Проверять `path.includes(\'.\')` по всему пути: `/v1.2/page` ошибочно станет файлом и закэшируется на час.',
      'Поставить `max-age` в год и странице `index.html`: после выкладки пользователь целый год будет видеть старую версию.',
      'Писать `startsWith(\'/assets\')` без слеша: под правило попадёт и `/assetsx/app.js`.',
    ],
  },
  hints: ['Сначала `/assets/`, потом страницы, потом всё остальное.', 'Для проверки «есть ли точка» берите последний сегмент пути: `path.slice(path.lastIndexOf(\'/\') + 1)`.', 'Пустой последний сегмент означает, что путь кончается на `/`.'],
});

// ---------------------------------------------------------------------------
// 2. cdnDecision (M)
// ---------------------------------------------------------------------------

export const cdnDecisionExercise = exercise({
  id: 'hosting-cdn-decision',
  title: 'cdnDecision: попадание, устаревшая копия или промах',
  level: 'M',
  starter: String.raw`
// CDN хранит копию ответа. Когда приходит запрос, он смотрит на заголовок Cache-Control, который сервер отдал вместе
// с этой копией, и на её возраст age (секунд с момента, когда копию получили от сервера), и решает, что делать.
//
// cdnDecision(cacheControl, age) -> 'hit' | 'stale' | 'miss' | 'bypass'
//   cacheControl — строка заголовка: директивы через запятую, например 'public, max-age=60, stale-while-revalidate=30'.
//                  Может быть пустой строкой, null или undefined (заголовка нет).
//                  Названия директив — без учёта регистра, вокруг запятых и '=' могут быть пробелы.
//   age — возраст копии, целое число секунд ≥ 0.
//   Правила по порядку:
//     1) есть 'no-store' или 'private'  -> 'bypass'  (общий кэш CDN такое хранить не должен; private — только для браузера)
//     2) есть 'no-cache'                -> 'miss'    (перед использованием копии надо спросить у сервера: идём к серверу)
//     3) срок свежести life: значение 's-maxage', если оно корректно (только цифры, 0 допустим), иначе значение 'max-age'
//        (так же корректное); если ни того ни другого нет -> 'miss'
//        ('s-maxage' действует только на общий кэш вроде CDN и главнее 'max-age')
//     4) age < life                     -> 'hit'     (копия свежая: отдаём без обращения к серверу)
//     5) 'stale-while-revalidate=N' (N — корректное число, иначе считать 0): если age < life + N -> 'stale'
//        (копию уже можно считать устаревшей, но ещё разрешено отдать её сразу, а свежую подтянуть в фоне)
//     6) иначе                          -> 'miss'
//   Некорректные значения ('max-age=abc', 'max-age=-5', 'max-age=1.5') считаются отсутствующими директивами.
function cdnDecision(cacheControl, age) {
  return 'hit';
}
`,
  solution: DECISION_CODE,
  tests: String.raw`
it('max-age: свежая до границы, на границе — уже нет', () => {
  expect(cdnDecision('max-age=60', 0)).toBe('hit');
  expect(cdnDecision('max-age=60', 59)).toBe('hit');
  expect(cdnDecision('max-age=60', 60)).toBe('miss');
  expect(cdnDecision('public, max-age=60', 1000)).toBe('miss');
});

it('stale-while-revalidate: окно после срока свежести', () => {
  const cc = 'public, max-age=60, stale-while-revalidate=30';
  expect(cdnDecision(cc, 10)).toBe('hit');
  expect(cdnDecision(cc, 59)).toBe('hit');
  expect(cdnDecision(cc, 60)).toBe('stale');
  expect(cdnDecision(cc, 89)).toBe('stale');
  expect(cdnDecision(cc, 90)).toBe('miss');
});

it('s-maxage главнее max-age (в обе стороны)', () => {
  expect(cdnDecision('max-age=60, s-maxage=3600', 1000)).toBe('hit');
  expect(cdnDecision('max-age=60, s-maxage=3600', 3600)).toBe('miss');
  expect(cdnDecision('max-age=60, s-maxage=10', 30)).toBe('miss');
  expect(cdnDecision('s-maxage=100', 99)).toBe('hit');
});

it('s-maxage=0 — корректное значение, не откат к max-age', () => {
  expect(cdnDecision('s-maxage=0, max-age=100', 5)).toBe('miss');
  expect(cdnDecision('max-age=100, s-maxage=0', 0)).toBe('miss');
});

it('некорректный s-maxage — откат к max-age', () => {
  expect(cdnDecision('s-maxage=abc, max-age=60', 10)).toBe('hit');
  expect(cdnDecision('s-maxage=-1, max-age=60', 10)).toBe('hit');
});

it('no-store и private — bypass, что бы ни стояло рядом', () => {
  expect(cdnDecision('no-store', 0)).toBe('bypass');
  expect(cdnDecision('private', 0)).toBe('bypass');
  expect(cdnDecision('public, max-age=60, private', 5)).toBe('bypass');
  expect(cdnDecision('max-age=60, no-store', 5)).toBe('bypass');
  expect(cdnDecision('no-cache, private', 5)).toBe('bypass');
});

it('no-cache — всегда к серверу', () => {
  expect(cdnDecision('no-cache', 0)).toBe('miss');
  expect(cdnDecision('no-cache, max-age=60', 0)).toBe('miss');
  expect(cdnDecision('max-age=60, s-maxage=60, no-cache, stale-while-revalidate=30', 0)).toBe('miss');
});

it('нет срока свежести — miss', () => {
  expect(cdnDecision('', 0)).toBe('miss');
  expect(cdnDecision(null, 0)).toBe('miss');
  expect(cdnDecision(undefined, 0)).toBe('miss');
  expect(cdnDecision('public', 0)).toBe('miss');
  expect(cdnDecision('immutable', 0)).toBe('miss');
});

it('регистр и пробелы', () => {
  expect(cdnDecision('Max-Age=60 ,  Public', 5)).toBe('hit');
  expect(cdnDecision('  MAX-AGE = 60 ', 5)).toBe('hit');
  expect(cdnDecision('Max-Age=60, Stale-While-Revalidate=10', 65)).toBe('stale');
  expect(cdnDecision('No-Store', 0)).toBe('bypass');
});

it('некорректные числа считаются отсутствующими', () => {
  expect(cdnDecision('max-age=abc', 0)).toBe('miss');
  expect(cdnDecision('max-age=-5', 0)).toBe('miss');
  expect(cdnDecision('max-age=1.5', 0)).toBe('miss');
  expect(cdnDecision('max-age=', 0)).toBe('miss');
  expect(cdnDecision('max-age=10, stale-while-revalidate=abc', 10)).toBe('miss');
  expect(cdnDecision('max-age=10, stale-while-revalidate', 10)).toBe('miss');
});

it('max-age=0: свежей не бывает, но окно stale-while-revalidate работает', () => {
  expect(cdnDecision('max-age=0', 0)).toBe('miss');
  expect(cdnDecision('max-age=0, stale-while-revalidate=10', 0)).toBe('stale');
  expect(cdnDecision('max-age=0, stale-while-revalidate=10', 9)).toBe('stale');
  expect(cdnDecision('max-age=0, stale-while-revalidate=10', 10)).toBe('miss');
});

it('immutable на решение общего кэша не влияет', () => {
  expect(cdnDecision('public, max-age=31536000, immutable', 1000000)).toBe('hit');
  expect(cdnDecision('public, max-age=31536000, immutable', 31536000)).toBe('miss');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'У CDN нет своего мнения о том, что и сколько хранить: всё сказано в `Cache-Control`, который отдал сервер. Функция превращает эту строку и возраст копии в одно из четырёх решений. Его принимает каждая CDN на каждый запрос.' },
      { title: 'Разобрать заголовок', text: 'Делим строку по запятым, у каждой части обрезаем пробелы, имя до `=` приводим к нижнему регистру. Директива без `=` (`private`) — просто «есть». Складываем в объект «имя → значение».', code: "d[key] = i === -1 ? true : p.slice(i + 1).trim();" },
      { title: 'Запреты идут первыми', text: '`no-store` и `private` перекрывают всё остальное, даже `max-age`: сервер явно просит не хранить. Затем `no-cache`: хранить можно, но использовать без вопроса нельзя — для CDN это поход к серверу.', code: "if (d['no-store'] || d['private']) return 'bypass';\nif (d['no-cache']) return 'miss';" },
      { title: 'Срок свежести', text: 'Корректное число — только цифры. `s-maxage` проверяем отдельно от `max-age`: `s-maxage=0` корректно и означает «ноль», поэтому сравнивать надо с `null`, а не использовать `||`.', code: "let life = num(d['s-maxage']);\nif (life === null) life = num(d['max-age']);" },
      { title: 'Свежая, устаревшая, чужая', text: 'Строго меньше срока — `hit`. Иначе смотрим окно `stale-while-revalidate`: ещё в пределах `life + N` — `stale`, дальше — `miss`.', code: "if (age < life) return 'hit';\nreturn age < life + swr ? 'stale' : 'miss';" },
    ],
    mistakes: [
      'Писать `age <= life`: копия на границе срока считается свежей на секунду дольше, чем разрешил сервер.',
      'Брать `s-maxage || max-age`: нулевой `s-maxage` пропадает, и CDN хранит копию по `max-age`.',
      'Проверить `max-age` до `no-store`/`private`: приватный ответ окажется в общем кэше.',
      'Не учесть регистр: `Max-Age=60` и `No-Store` — те же директивы.',
    ],
  },
  hints: ['Сначала превратите строку в словарь «директива → значение», потом принимайте решения.', 'Порядок: запреты (`no-store`, `private`), затем `no-cache`, затем срок, затем окно `stale-while-revalidate`.', 'Число корректно, если оно целое и неотрицательное: `/^\\d+$/`; `0` — тоже число.'],
});

// ---------------------------------------------------------------------------
// 3. matchRules (M)
// ---------------------------------------------------------------------------

const RULES_CODE = String.raw`
function matchPattern(pattern, segs) {
  const ps = pattern.split('/').filter(Boolean);
  const params = Object.create(null);
  for (let i = 0; i < ps.length; i++) {
    if (ps[i] === '*' && i === ps.length - 1) {
      params.splat = segs.slice(i).join('/');
      return params;
    }
    if (i >= segs.length) return null;
    if (ps[i].startsWith(':')) params[ps[i].slice(1)] = segs[i];
    else if (ps[i] !== segs[i]) return null;
  }
  return ps.length === segs.length ? params : null;
}

function fill(to, params) {
  return to.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (m, name) => (name in params ? params[name] : m));
}

function matchRules(rules, path, files) {
  const segs = path.split('/').filter(Boolean);
  for (const rule of rules) {
    const params = matchPattern(rule.from, segs);
    if (!params) continue;
    const status = rule.status === undefined ? 301 : rule.status;
    if (status === 200) {
      if (!rule.force && files.includes(path)) return { type: 'file', status: 200, target: path };
      return { type: 'rewrite', status: 200, target: fill(rule.to, params) };
    }
    return { type: 'redirect', status, target: fill(rule.to, params) };
  }
  if (files.includes(path)) return { type: 'file', status: 200, target: path };
  return { type: 'none', status: 404, target: null };
}
`;

export const matchRulesExercise = exercise({
  id: 'hosting-match-rules',
  title: 'matchRules: редиректы и rewrites для SPA',
  level: 'M',
  starter: String.raw`
// Хостинг (Netlify, Vercel, Cloudflare Pages) читает список правил и решает, что ответить на запрос.
// Есть два вида правил:
//   редирект (статус 301, 302, 307, 308…) — браузеру отвечают «иди по другому адресу», адрес в строке браузера МЕНЯЕТСЯ;
//   rewrite (статус 200) — сервер молча отдаёт содержимое другого адреса, а в строке браузера адрес остаётся прежним.
// Rewrite на /index.html — то, что нужно SPA: /profile/42 отдаёт index.html, а роутер в браузере сам покажет страницу.
//
// matchRules(rules, path, files) -> { type, status, target }
//   rules — массив { from, to, status?, force? } в порядке приоритета. status по умолчанию 301.
//   path  — путь запроса, например '/blog/hello' (без query).
//   files — массив путей, которые существуют как настоящие файлы, например ['/index.html', '/favicon.ico'].
//   Шаблон from: сегменты, разделённые '/' (пустые сегменты и слеш в конце игнорируются: '/a/' и '/a' — одно и то же):
//     обычный сегмент  — совпадает с таким же сегментом пути (регистр важен);
//     ':имя'           — любой ОДИН непустой сегмент пути; значение запоминается под этим именем;
//     '*' (только последним сегментом) — всё оставшееся, в том числе ничего; значение запоминается как 'splat'
//       (куски через '/'; если остатка нет — пустая строка).
//   В to каждое ':имя' заменяется запомненным значением (имя — буквы, цифры и '_', начинается с буквы или '_'; '/' и '-' не часть имени);
//   неизвестное ':имя' остаётся как есть. '/docs/*' -> '/manual/:splat' даёт для '/docs/a/b' результат '/manual/a/b'.
//   Решает ПЕРВОЕ подошедшее правило, остальные не смотрятся:
//     статус 200 (rewrite): если файл с точно таким path существует и у правила нет force: true — отдаётся сам файл
//       { type: 'file', status: 200, target: path } (файл важнее rewrite); иначе { type: 'rewrite', status: 200, target };
//     любой другой статус (редирект): всегда { type: 'redirect', status, target } — даже если файл существует.
//   Ни одно правило не подошло: файл есть -> { type: 'file', status: 200, target: path },
//     иначе { type: 'none', status: 404, target: null }.
function matchRules(rules, path, files) {
  return { type: 'none', status: 404, target: null };
}
`,
  solution: RULES_CODE,
  tests: String.raw`
const SPA = [
  { from: '/old-blog/:slug', to: '/blog/:slug', status: 301 },
  { from: '/api/*', to: 'https://api.example.com/:splat', status: 200 },
  { from: '/*', to: '/index.html', status: 200 },
];
const FILES = ['/index.html', '/favicon.ico', '/assets/app.js'];

it('типичный SPA: редирект, прокси, fallback на index.html', () => {
  expect(matchRules(SPA, '/old-blog/hello', FILES)).toEqual({ type: 'redirect', status: 301, target: '/blog/hello' });
  expect(matchRules(SPA, '/api/users/7', FILES)).toEqual({ type: 'rewrite', status: 200, target: 'https://api.example.com/users/7' });
  expect(matchRules(SPA, '/profile/42', FILES)).toEqual({ type: 'rewrite', status: 200, target: '/index.html' });
  expect(matchRules(SPA, '/', FILES)).toEqual({ type: 'rewrite', status: 200, target: '/index.html' });
});

it('настоящий файл важнее rewrite', () => {
  expect(matchRules(SPA, '/favicon.ico', FILES)).toEqual({ type: 'file', status: 200, target: '/favicon.ico' });
  expect(matchRules(SPA, '/assets/app.js', FILES)).toEqual({ type: 'file', status: 200, target: '/assets/app.js' });
  expect(matchRules(SPA, '/index.html', FILES)).toEqual({ type: 'file', status: 200, target: '/index.html' });
});

it('force: rewrite применяется, даже если файл есть', () => {
  const rules = [{ from: '/*', to: '/maintenance.html', status: 200, force: true }];
  expect(matchRules(rules, '/favicon.ico', FILES)).toEqual({ type: 'rewrite', status: 200, target: '/maintenance.html' });
});

it('редирект применяется, даже если файл существует', () => {
  const rules = [{ from: '/favicon.ico', to: '/new.ico', status: 302 }];
  expect(matchRules(rules, '/favicon.ico', FILES)).toEqual({ type: 'redirect', status: 302, target: '/new.ico' });
});

it('первое подошедшее правило решает всё', () => {
  const rules = [{ from: '/a', to: '/b', status: 302 }, { from: '/a', to: '/c' }];
  expect(matchRules(rules, '/a', [])).toEqual({ type: 'redirect', status: 302, target: '/b' });
});

it('первое подошедшее правило решает, даже если файл заслонил его rewrite', () => {
  const rules = [{ from: '/*', to: '/index.html', status: 200 }, { from: '/favicon.ico', to: '/x', status: 301 }];
  expect(matchRules(rules, '/favicon.ico', FILES)).toEqual({ type: 'file', status: 200, target: '/favicon.ico' });
});

it('статус по умолчанию 301, другие коды сохраняются', () => {
  expect(matchRules([{ from: '/a', to: '/b' }], '/a', []).status).toBe(301);
  expect(matchRules([{ from: '/a', to: '/b', status: 308 }], '/a', []).status).toBe(308);
  expect(matchRules([{ from: '/gh', to: 'https://github.com/org/repo', status: 302 }], '/gh', [])).toEqual({ type: 'redirect', status: 302, target: 'https://github.com/org/repo' });
});

it('несколько параметров; имя заканчивается на «-» и «.»', () => {
  const rules = [{ from: '/blog/:year/:slug', to: '/posts/:slug-:year.html' }];
  expect(matchRules(rules, '/blog/2024/hello', []).target).toBe('/posts/hello-2024.html');
});

it(':имя — ровно один непустой сегмент', () => {
  const rules = [{ from: '/blog/:slug', to: '/p/:slug' }];
  expect(matchRules(rules, '/blog/a/b', []).type).toBe('none');
  expect(matchRules(rules, '/blog', []).type).toBe('none');
  expect(matchRules(rules, '/blog/', []).type).toBe('none');
  expect(matchRules(rules, '/blog/x', []).target).toBe('/p/x');
});

it('слеш в конце пути и шаблона игнорируется', () => {
  expect(matchRules([{ from: '/about/', to: '/o' }], '/about', []).target).toBe('/o');
  expect(matchRules([{ from: '/about', to: '/o' }], '/about/', []).target).toBe('/o');
});

it('звёздочка: остаток пути, в том числе пустой', () => {
  const rules = [{ from: '/docs/*', to: '/manual/:splat' }];
  expect(matchRules(rules, '/docs/a/b/c', []).target).toBe('/manual/a/b/c');
  expect(matchRules(rules, '/docs/a', []).target).toBe('/manual/a');
  expect(matchRules(rules, '/docs', []).target).toBe('/manual/');
  expect(matchRules(rules, '/doc/a', []).type).toBe('none');
});

it('параметр вместе со звёздочкой', () => {
  const rules = [{ from: '/:lang/docs/*', to: '/:lang/manual/:splat' }];
  expect(matchRules(rules, '/de/docs/intro/start', []).target).toBe('/de/manual/intro/start');
});

it('регистр важен; литералы сравниваются целиком', () => {
  const rules = [{ from: '/about', to: '/o' }];
  expect(matchRules(rules, '/About', []).type).toBe('none');
  expect(matchRules(rules, '/about/team', []).type).toBe('none');
  expect(matchRules(rules, '/abou', []).type).toBe('none');
});

it('неизвестное :имя в to остаётся как есть', () => {
  expect(matchRules([{ from: '/a/:x', to: '/b/:nope/:x' }], '/a/1', []).target).toBe('/b/:nope/1');
  expect(matchRules([{ from: '/a', to: '/b/:toString' }], '/a', []).target).toBe('/b/:toString');
});

it('адрес с портом в to не портится', () => {
  const rules = [{ from: '/api/*', to: 'http://localhost:8080/:splat', status: 200 }];
  expect(matchRules(rules, '/api/x', []).target).toBe('http://localhost:8080/x');
});

it('нет правил: файл или 404', () => {
  expect(matchRules([], '/favicon.ico', FILES)).toEqual({ type: 'file', status: 200, target: '/favicon.ico' });
  expect(matchRules([], '/nope', FILES)).toEqual({ type: 'none', status: 404, target: null });
  expect(matchRules([{ from: '/a', to: '/b' }], '/zzz', [])).toEqual({ type: 'none', status: 404, target: null });
});

it('входные данные не меняются', () => {
  const rules = [{ from: '/a/:x', to: '/b/:x', status: 200 }];
  const files = ['/a/1'];
  const copy = JSON.stringify([rules, files]);
  matchRules(rules, '/a/2', files);
  expect(JSON.stringify([rules, files])).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Настоящий хостинг SPA отвечает на `/profile/42` содержимым `index.html`, а не ошибкой 404: файла `/profile/42` на диске нет, есть только маршрутизатор внутри JS. Правила (rewrite) и переезды страниц (редиректы) задаются списком, и порядок в нём важен.' },
      { title: 'Разобрать шаблон', text: 'Делим шаблон и путь на сегменты (пустые отбрасываем: так слеш в конце ничего не меняет). Идём по шаблону слева направо: обычный сегмент должен совпасть, `:имя` забирает один сегмент, `*` в конце забирает весь остаток. Если сегментов в шаблоне и в пути поровну — совпало, иначе нет.', code: "const ps = pattern.split('/').filter(Boolean);" },
      { title: 'Подставить значения', text: 'Регулярка находит `:имя` в `to` и заменяет значением. Имя — буквы, цифры и `_`, поэтому `:slug-:year` читается как два параметра, а `localhost:8080` не задевается (после `:` стоит цифра).', code: "to.replace(/:([A-Za-z_][A-Za-z0-9_]*)/g, (m, name) => (name in params ? params[name] : m))" },
      { title: 'Решение первого правила', text: 'Перебираем правила по порядку; первое подошедшее — окончательное. Статус 200 — rewrite, но файл на диске важнее (если нет `force`). Остальные статусы — редирект, он работает всегда.', code: "if (status === 200) {\n  if (!rule.force && files.includes(path)) return { type: 'file', status: 200, target: path };\n  return { type: 'rewrite', status: 200, target: fill(rule.to, params) };\n}" },
      { title: 'Когда ничего не подошло', text: 'Если файл есть — отдаём его, иначе 404. Благодаря этому `/favicon.ico` не попадает в fallback на `index.html`, а настоящая опечатка в адресе картинки остаётся 404.' },
    ],
    mistakes: [
      'Вернуть rewrite даже при существующем файле: `/favicon.ico` отдаст HTML, и иконка «сломается» (то же с `/assets/app.js`: браузер получит HTML вместо JS).',
      'Продолжить перебор правил после подошедшего: второе правило перебьёт первое.',
      'Не отбросить пустые сегменты: `/about/` не совпадёт с шаблоном `/about`.',
      'Считать `:slug` совпадающим с несколькими сегментами: `/blog/a/b` должен не подойти под `/blog/:slug`.',
    ],
  },
  hints: ['Сопоставление шаблона и пути вынесите в отдельную функцию, возвращающую словарь значений или `null`.', '`*` как последний сегмент шаблона забирает `segs.slice(i).join(\'/\')`, пустой остаток — пустая строка.', 'Для `status === 200` сначала проверьте `files.includes(path)` и `force`.'],
});

// ---------------------------------------------------------------------------
// 4. createCdn (S)
// ---------------------------------------------------------------------------

const CDN_CODE = String.raw`
function createCdn(options) {
  const store = new Map();
  function fetchOrigin(path) {
    const res = options.origin(path);
    const decision = cdnDecision(res.cacheControl, 0);
    if (res.status === 200 && decision === 'hit') {
      store.set(path, { status: res.status, body: res.body, cacheControl: res.cacheControl, storedAt: options.now() });
    } else {
      store.delete(path);
    }
    return { res, decision };
  }
  return {
    get(path) {
      const entry = store.get(path);
      if (entry) {
        const age = options.now() - entry.storedAt;
        const d = cdnDecision(entry.cacheControl, age);
        if (d === 'hit') return { status: entry.status, body: entry.body, cache: 'HIT', age };
        if (d === 'stale') {
          fetchOrigin(path);
          return { status: entry.status, body: entry.body, cache: 'STALE', age };
        }
      }
      const { res, decision } = fetchOrigin(path);
      return { status: res.status, body: res.body, cache: decision === 'bypass' ? 'BYPASS' : 'MISS', age: 0 };
    },
    purge(prefix) {
      let n = 0;
      for (const path of [...store.keys()]) {
        if (path.startsWith(prefix)) {
          store.delete(path);
          n++;
        }
      }
      return n;
    },
    cached() {
      return [...store.keys()].sort();
    },
  };
}
`;

export const createCdnExercise = exercise({
  id: 'hosting-create-cdn',
  title: '🔧 createCdn: кэш у края, устаревшая копия и инвалидация',
  level: 'S',
  starter:
    String.raw`
// Мини-CDN: кэш между посетителями и сервером-источником (origin). Функция cdnDecision ниже — решение предыдущей
// задачи (менять не нужно): по заголовку Cache-Control и возрасту копии она говорит 'hit', 'stale', 'miss' или 'bypass'.
` +
    DECISION_CODE +
    String.raw`
// createCdn({ origin, now }) -> { get(path), purge(prefix), cached() }
//   origin(path) -> { status, body, cacheControl } — запрос к серверу-источнику (синхронный; cacheControl может быть
//                   undefined). Считайте его «дорогим»: чем реже вызываете, тем лучше.
//   now()        — текущее время в секундах (число, которое только растёт).
//   Ключ кэша — путь целиком вместе с query: '/a?x=1' и '/a?x=2' — разные записи.
//
//   get(path) -> { status, body, cache, age }
//     Если для path есть запись, её возраст age = now() - (момент, когда запись сохранена), а решение — cdnDecision(её cacheControl, age):
//       'hit'   — отдать запись:        { status, body записи, cache: 'HIT', age }, сервер не трогать;
//       'stale' — устаревшая, но в окне stale-while-revalidate: ОТДАТЬ старую запись сразу { …, cache: 'STALE', age },
//                 а затем (в том же вызове, уже после формирования ответа) обновить запись запросом к серверу — «в фоне»;
//       иначе (запись просрочена, или записи нет) — запрос к серверу, ответ посетителю: { status, body от сервера, cache, age: 0 }, где
//                 cache — 'BYPASS', если cdnDecision(cacheControl сервера, 0) === 'bypass' (no-store/private), иначе 'MISS'.
//     Каждый запрос к серверу (и обычный, и фоновый) обновляет кэш одинаково:
//       ответ со status 200 и cdnDecision(cacheControl, 0) === 'hit' — СОХРАНИТЬ (заменяя запись), время сохранения = now();
//       любой другой ответ (404, 500, no-store, no-cache, нет max-age…) — НЕ хранить и УДАЛИТЬ старую запись этого пути, если она была.
//   purge(prefix) -> число: удалить все записи, чей путь НАЧИНАЕТСЯ на prefix (по началу строки), вернуть, сколько удалено.
//   cached() -> массив путей, лежащих в кэше, по алфавиту.
function createCdn(options) {
  return {
    get(path) {
      return { status: 0, body: '', cache: 'MISS', age: 0 };
    },
    purge(prefix) {
      return 0;
    },
    cached() {
      return [];
    },
  };
}
`,
  solution: DECISION_CODE + CDN_CODE,
  tests: String.raw`
function setup(initial) {
  let t = 1000;
  const calls = [];
  const state = { response: initial };
  const origin = (path) => {
    calls.push(path);
    const r = typeof state.response === 'function' ? state.response(path) : state.response;
    return r;
  };
  const cdn = createCdn({ origin, now: () => t });
  return { cdn, calls, state, at: (x) => { t = 1000 + x; } };
}
const ok = (body, cacheControl) => ({ status: 200, body, cacheControl });

it('первый запрос — MISS, следующие — HIT без обращения к серверу', () => {
  const s = setup(ok('v1', 'public, max-age=60'));
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v1', cache: 'MISS', age: 0 });
  s.at(10);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v1', cache: 'HIT', age: 10 });
  s.at(59);
  expect(s.cdn.get('/a').cache).toBe('HIT');
  expect(s.calls).toEqual(['/a']);
  expect(s.cdn.cached()).toEqual(['/a']);
});

it('срок вышел — снова к серверу, запись обновляется', () => {
  const s = setup(ok('v1', 'max-age=60'));
  s.cdn.get('/a');
  s.state.response = ok('v2', 'max-age=60');
  s.at(60);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v2', cache: 'MISS', age: 0 });
  expect(s.calls.length).toBe(2);
  s.at(61);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v2', cache: 'HIT', age: 1 });
  expect(s.calls.length).toBe(2);
});

it('stale-while-revalidate: сразу старая копия, в фоне — свежая', () => {
  const s = setup(ok('v1', 'max-age=60, stale-while-revalidate=30'));
  s.cdn.get('/a');
  s.state.response = ok('v2', 'max-age=60, stale-while-revalidate=30');
  s.at(70);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v1', cache: 'STALE', age: 70 });
  expect(s.calls.length).toBe(2);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v2', cache: 'HIT', age: 0 });
  expect(s.calls.length).toBe(2);
  s.at(71);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v2', cache: 'HIT', age: 1 });
});

it('окно stale-while-revalidate закончилось — обычный MISS с ответом сервера', () => {
  const s = setup(ok('v1', 'max-age=60, stale-while-revalidate=30'));
  s.cdn.get('/a');
  s.state.response = ok('v2', 'max-age=60, stale-while-revalidate=30');
  s.at(90);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v2', cache: 'MISS', age: 0 });
  expect(s.calls.length).toBe(2);
});

it('no-store и private: BYPASS каждый раз, в кэш не попадает', () => {
  for (const cc of ['no-store', 'private, max-age=60', 'public, max-age=60, private']) {
    const s = setup(ok('secret', cc));
    expect(s.cdn.get('/me')).toEqual({ status: 200, body: 'secret', cache: 'BYPASS', age: 0 });
    expect(s.cdn.get('/me').cache).toBe('BYPASS');
    expect(s.calls.length).toBe(2);
    expect(s.cdn.cached()).toEqual([]);
  }
});

it('no-cache и ответ без заголовка: MISS каждый раз, не храним', () => {
  for (const cc of ['no-cache', undefined, 'public']) {
    const s = setup(ok('page', cc));
    expect(s.cdn.get('/p').cache).toBe('MISS');
    expect(s.cdn.get('/p').cache).toBe('MISS');
    expect(s.calls.length).toBe(2);
    expect(s.cdn.cached()).toEqual([]);
  }
});

it('ошибки не кэшируются, ответ отдаётся как есть', () => {
  const s = setup({ status: 404, body: 'nf', cacheControl: 'max-age=60' });
  expect(s.cdn.get('/x')).toEqual({ status: 404, body: 'nf', cache: 'MISS', age: 0 });
  expect(s.cdn.get('/x').cache).toBe('MISS');
  expect(s.calls.length).toBe(2);
  const e = setup({ status: 500, body: 'boom', cacheControl: 'max-age=60' });
  e.cdn.get('/x');
  e.cdn.get('/x');
  expect(e.calls.length).toBe(2);
  expect(e.cdn.cached()).toEqual([]);
});

it('s-maxage: CDN хранит дольше, чем max-age', () => {
  const s = setup(ok('v1', 'max-age=0, s-maxage=100'));
  s.cdn.get('/a');
  s.at(50);
  expect(s.cdn.get('/a').cache).toBe('HIT');
  s.at(100);
  expect(s.cdn.get('/a').cache).toBe('MISS');
});

it('если свежий ответ сервера перестал быть кэшируемым — старая запись удаляется', () => {
  const s = setup(ok('v1', 'max-age=10'));
  s.cdn.get('/a');
  s.state.response = { status: 500, body: 'boom', cacheControl: 'max-age=10' };
  s.at(20);
  expect(s.cdn.get('/a')).toEqual({ status: 500, body: 'boom', cache: 'MISS', age: 0 });
  expect(s.cdn.cached()).toEqual([]);
  s.state.response = ok('v2', 'max-age=10');
  expect(s.cdn.get('/a').body).toBe('v2');
  expect(s.cdn.get('/a').cache).toBe('HIT');
});

it('то же при фоновом обновлении: no-store от сервера убирает запись', () => {
  const s = setup(ok('v1', 'max-age=10, stale-while-revalidate=100'));
  s.cdn.get('/a');
  s.state.response = ok('v2', 'no-store');
  s.at(20);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v1', cache: 'STALE', age: 20 });
  expect(s.cdn.cached()).toEqual([]);
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v2', cache: 'BYPASS', age: 0 });
});

it('query — часть ключа; пути независимы; cached() по алфавиту', () => {
  const s = setup((p) => ok('body:' + p, 'max-age=60'));
  s.cdn.get('/b');
  s.cdn.get('/a?x=2');
  s.cdn.get('/a?x=1');
  s.cdn.get('/a?x=1');
  expect(s.calls).toEqual(['/b', '/a?x=2', '/a?x=1']);
  expect(s.cdn.get('/a?x=2').body).toBe('body:/a?x=2');
  expect(s.cdn.cached()).toEqual(['/a?x=1', '/a?x=2', '/b']);
});

it('purge по префиксу: удаляет совпавшее, считает, остальное не трогает', () => {
  const s = setup((p) => ok('v:' + p, 'max-age=600'));
  for (const p of ['/img/a.png', '/img/b.png', '/imgs/c.png', '/index.html']) s.cdn.get(p);
  expect(s.cdn.purge('/img/')).toBe(2);
  expect(s.cdn.cached()).toEqual(['/imgs/c.png', '/index.html']);
  expect(s.cdn.purge('/img')).toBe(1);
  expect(s.cdn.cached()).toEqual(['/index.html']);
  expect(s.cdn.purge('/nope')).toBe(0);
  expect(s.calls.length).toBe(4);
  expect(s.cdn.get('/img/a.png').cache).toBe('MISS');
  expect(s.calls.length).toBe(5);
});

it('purge("/") очищает всё; после purge запись берётся у сервера заново', () => {
  const s = setup(ok('v1', 'max-age=600'));
  s.cdn.get('/a');
  s.cdn.get('/b');
  expect(s.cdn.purge('/')).toBe(2);
  expect(s.cdn.cached()).toEqual([]);
  s.state.response = ok('v2', 'max-age=600');
  expect(s.cdn.get('/a')).toEqual({ status: 200, body: 'v2', cache: 'MISS', age: 0 });
});

it('сохранённый ответ не меняется, пока свеж, даже если сервер уже отдаёт другое', () => {
  const s = setup(ok('v1', 'max-age=600'));
  s.cdn.get('/a');
  s.state.response = ok('v2', 'max-age=600');
  s.at(300);
  expect(s.cdn.get('/a').body).toBe('v1');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Теперь соберём то, что делает CDN: запоминает ответы сервера, отдаёт копию, пока она свежа, и хранит даже чуть-чуть устаревшую копию, пока тихо обновляет её. Решение «свежая или нет» уже написано в `cdnDecision` — кэш только применяет его.' },
      { title: 'Один путь к серверу', text: 'И обычный промах, и фоновое обновление делают одно и то же: спросили сервер, решили, хранить ли ответ, обновили кэш. Вынесем это в одну функцию `fetchOrigin`, иначе правила «что сохранять» разойдутся в двух местах.', code: "if (res.status === 200 && decision === 'hit') store.set(...); else store.delete(path);" },
      { title: 'Что сохранять', text: 'Только `200` с положительным сроком (`cdnDecision(…, 0) === \'hit\'`). Иначе запись **удаляется**: если сервер вдруг ответил ошибкой или `no-store`, старая копия больше не актуальна и показывать её нельзя.' },
      { title: 'get: три ветки', text: 'Запись свежая — `HIT`. Устаревшая в окне — отвечаем старой копией, но сначала запоминаем её (ответ формируется из `entry`, а `fetchOrigin` заменит запись), затем вызываем `fetchOrigin`. Иначе — `fetchOrigin`, а ответом служит то, что вернул сервер; метка `BYPASS` для `no-store`/`private`, иначе `MISS`.' },
      { title: 'purge и cached', text: '`purge(prefix)` перебирает копию списка ключей (удалять из `Map` во время обхода нельзя без копии) и удаляет по началу строки. `cached()` — отсортированные ключи.' },
    ],
    mistakes: [
      'Отдать после фонового обновления новое тело: посетитель при `STALE` получает старую копию, свежая нужна следующему.',
      'Не удалять запись при `no-store` или ошибке сервера: CDN продолжит показывать старую страницу, которую сервер уже отозвал.',
      'Считать возраст от первого запроса, а не от момента сохранения: после обновления запись будет «молодиться» неверно.',
      'Сохранять `404` с `max-age`: ошибка «залипнет» и останется после того, как файл появился.',
    ],
  },
  hints: ['Заведите внутреннюю функцию «спросить сервер и обновить кэш» и вызывайте её из двух мест.', 'В ветке `stale` ответ собирайте из старой записи до обращения к серверу.', 'Чтобы удалять ключи из `Map` в цикле, обойдите `[...store.keys()]`.'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const stalePageQuiz = quiz({
  id: 'hosting-stale-page-quiz',
  level: 'M',
  question:
    'Команда выложила новую версию SPA. Часть пользователей получает белый экран, в консоли: «Failed to load /assets/app-A1B2C3D4.js» (404). На сервере уже лежат файлы новой сборки `app-E5F6A7B8.js`; старые удалены. У `index.html` стоит `Cache-Control: public, max-age=86400`, у файлов из `/assets/` — год и `immutable`. В чём причина и что исправить?',
  options: [
    {
      text: 'Браузеры и CDN хранят старый `index.html` до суток, а он ссылается на старый файл, которого на сервере уже нет. Исправить: для `index.html` — `no-cache` (проверять перед каждым использованием), хешированные файлы оставить на год, а предыдущую сборку не удалять сразу, чтобы открытые вкладки доработали, и сбросить кэш CDN для `index.html`.',
      correct: true,
      explain: 'Страница с постоянным именем — единственное место, где «живёт» ссылка на актуальные имена файлов. Если её хранят долго, ссылки устаревают. Хеш в имени позволяет хранить файлы вечно, но только если страница-указатель всегда свежая.',
    },
    { text: 'Нужно убрать `immutable` с файлов в `/assets/`: из-за него браузер не видит новые файлы.', explain: 'Новые файлы имеют новые имена, и `immutable` им не мешает. Проблема не в них, а в старой странице, которая указывает на старые имена.' },
    { text: 'Нужно поставить `max-age=31536000` и на `index.html`, тогда кэш станет эффективнее.', explain: 'Тогда пользователи до года будут видеть старую страницу, и ошибка вырастет, а не исчезнет.' },
    { text: 'Нужно вернуть в имена файлов постоянное имя `app.js`, тогда ссылки не устареют.', explain: 'Тогда пришлось бы либо отключить кэш для скриптов (все перекачивают всё каждый раз), либо получить новую версию страницы со старым скриптом. Хеш в имени — решение, а не причина проблемы.' },
  ],
});

export const spaRefreshQuiz = quiz({
  id: 'hosting-spa-refresh-quiz',
  level: 'M',
  question:
    'SPA лежит в бакете S3 за CloudFront. Переход по ссылкам внутри приложения работает, но обновление страницы на `/profile/42` показывает XML-ошибку «NoSuchKey» (в зависимости от настроек — 403 или 404). Что происходит и как это чинят?',
  options: [
    {
      text: 'При переходе по ссылке URL меняет роутер в браузере, на сервер запроса нет. При обновлении запрос идёт на сервер, а файла `/profile/42` в бакете нет. Чинят тем, что для таких путей отдают `index.html` со статусом 200 (в CloudFront — кастомные ответы на ошибки 403/404; на других платформах — rewrite `/*` на `/index.html`). Побочный эффект: настоящие несуществующие адреса тоже отвечают 200 — «мягкая 404», поэтому для файлов с расширением (`/assets/…`) 404 оставляют.',
      correct: true,
      explain: 'Клиентский роутер — это JavaScript, которого на сервере нет. Сервер знает только файлы, поэтому для «чужих» путей ему нужно правило, которое возвращает точку входа приложения. Для отсутствующих скриптов же нужна настоящая 404: HTML вместо JS даёт загадочную ошибку «Unexpected token <».',
    },
    { text: 'Сервер сломан: нужно заново загрузить файлы в бакет.', explain: 'Файлы на месте, просто пути `/profile/42` в виде файла не существует. Это нормальное поведение хранилища файлов.' },
    { text: 'Нужно в приложении заменить роутер на ссылки с `<a href>` без JavaScript.', explain: 'Тогда это уже не SPA: каждая страница будет загружаться заново, а на сервере всё равно понадобятся файлы для каждого пути.' },
    { text: 'Нужно включить редирект 301 с `/profile/42` на `/`.', explain: 'Редирект меняет адрес в браузере: пользователь окажется на главной, а не на своём профиле. Нужен rewrite со статусом 200: адрес остаётся, содержимое — `index.html`.' },
  ],
});

export const purgeQuiz = quiz({
  id: 'hosting-purge-quiz',
  level: 'S',
  question:
    'Эндпоинт `/api/prices` отдаёт `Cache-Control: public, max-age=600`. Цены поменяли, и в CDN нажали «сбросить кэш» (purge) для `/api/prices`. Но часть пользователей ещё минут десять видит старые цены. Почему?',
  options: [
    {
      text: 'Purge очищает только копии на серверах CDN. Браузеры пользователей хранят свою копию ещё до 10 минут по тому же `max-age` и не обращаются к сети. Для данных, которые нужно быстро обновлять, ставят короткий `max-age` для браузера и более длинный `s-maxage` для CDN (например, `max-age=30, s-maxage=600`) и сбрасывают кэш CDN при изменении.',
      correct: true,
      explain: 'Кэшей два уровня: у браузера и у CDN. Purge достаёт только до второго. `s-maxage` позволяет задать сроки раздельно: CDN бережёт сервер, а браузер быстро спрашивает заново.',
    },
    { text: 'Purge срабатывает с задержкой в десять минут, это значение по умолчанию.', explain: 'Современные CDN сбрасывают кэш за секунды. Десять минут появились из `max-age=600` у браузеров.' },
    { text: 'Нужно было сбросить кэш сервера-источника, а не CDN.', explain: 'У сервера-источника кэша ответов в этой схеме нет, а `max-age` на нём ни при чём: счёт идёт у клиента.' },
    { text: 'Нужно поставить `no-store`: тогда сбрасывать ничего не придётся.', explain: '`no-store` решит проблему, но отключит кэш полностью: каждый запрос пойдёт на сервер, и CDN перестанет защищать его от нагрузки.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const hostingLab = lab({
  id: 'hosting-cache-spa-lab',
  title: 'Свой мини-хостинг: заголовки кэша и fallback для SPA',
  level: 'M',
  goal: 'Поднять локальный сервер для собранной SPA и убедиться своими глазами в трёх вещах: файлы из /assets/ получают «вечный» Cache-Control, страница — no-cache, маршрут клиентского роутера отвечает index.html со статусом 200, а несуществующий файл — настоящей 404.',
  requires: ['Node.js 20+', 'curl (есть в macOS и большинстве Linux; в Windows — в PowerShell вызывайте curl.exe)'],
  steps: [
    {
      title: 'Файлы «сборки» и сервер',
      text: 'Папка `dist` имитирует результат сборки Vite: `index.html` и один файл с хешем в имени. Сервер `server.mjs` — 35 строк на Node без зависимостей. Правило кэша — функция `cacheControl`: то самое решение из `cacheControlFor`. Остальной код отдаёт файл, а если файла нет — для пути без расширения возвращает `index.html` (fallback для SPA), а для пути с расширением — 404.',
      file: {
        path: 'server.mjs',
        code: `import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const root = join(process.cwd(), 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

function cacheControl(path) {
  if (path.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  return 'no-cache';
}

http.createServer(async (req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  let file = normalize(join(root, path === '/' ? 'index.html' : path));
  if (!file.startsWith(root)) {
    res.writeHead(403);
    res.end();
    return;
  }
  let body;
  try {
    body = await readFile(file);
  } catch {
    if (extname(path) !== '') {
      res.writeHead(404, { 'content-type': 'text/plain' });
      res.end('Not found');
      return;
    }
    file = join(root, 'index.html');
    body = await readFile(file);
  }
  res.writeHead(200, {
    'content-type': types[extname(file)] ?? 'application/octet-stream',
    'cache-control': cacheControl(path),
  });
  res.end(body);
}).listen(8787, () => console.log('http://localhost:8787'));`,
      },
      commands: `
mkdir hosting-lab && cd hosting-lab
mkdir -p dist/assets
printf '<!doctype html>\\n<div id="root"></div>\\n<script src="/assets/app.3f9a1c2b.js"></script>\\n' > dist/index.html
echo 'console.log("app")' > dist/assets/app.3f9a1c2b.js
# создай server.mjs с кодом выше, затем запусти сервер в фоне:
node server.mjs &
sleep 1
`,
      expected: 'Сервер печатает http://localhost:8787 и остаётся работать в фоне (знак `&` в конце команды запускает её в фоне, чтобы терминал остался свободным).',
    },
    {
      title: 'Хешированный файл: хранить год',
      text: 'Запрашиваем файл из `/assets/` и смотрим первые три строки ответа: статус, тип, `cache-control`. Флаги `curl`: `-s` — без индикатора загрузки, `-i` — показать заголовки ответа вместе с телом; `head -3` оставляет первые три строки.',
      commands: `
curl -si localhost:8787/assets/app.3f9a1c2b.js | head -3
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: '^HTTP/1\\.1 200 OK', fail: 'Нет строки «HTTP/1.1 200 OK». Сервер запущен? Проверь, что `node server.mjs &` не завершился ошибкой (например, порт 8787 уже занят).' },
          { re: '^cache-control: public, max-age=31536000, immutable', fail: 'Нет заголовка `cache-control: public, max-age=31536000, immutable`. Проверь функцию `cacheControl` в server.mjs.' },
        ],
        reject: [{ re: 'Failed to connect|Connection refused', fail: 'Сервер не отвечает. Запусти его: `node server.mjs &` и подожди секунду.' }],
        sample: `HTTP/1.1 200 OK
content-type: text/javascript; charset=utf-8
cache-control: public, max-age=31536000, immutable`,
      },
      hints: ['Если «Connection refused» — сервер не запущен. Запусти `node server.mjs &` из папки `hosting-lab`.', 'Если «Cannot find module» или файл не найден — запускать нужно из папки, где лежат `server.mjs` и `dist`.'],
    },
    {
      title: 'Страница: всегда спрашивать заново',
      text: 'Тот же запрос для главной страницы: у неё постоянное имя, поэтому `no-cache`.',
      commands: `
curl -si localhost:8787/ | head -3
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: '^HTTP/1\\.1 200 OK', fail: 'Нет строки «HTTP/1.1 200 OK».' },
          { re: '^content-type: text/html', fail: 'Нет `content-type: text/html`: вместо главной вернулось что-то другое.' },
          { re: '^cache-control: no-cache\\s*$', fail: 'Нет заголовка `cache-control: no-cache`. У страницы не должно быть долгого `max-age`.' },
        ],
        sample: `HTTP/1.1 200 OK
content-type: text/html; charset=utf-8
cache-control: no-cache`,
      },
    },
    {
      title: 'Маршрут роутера против отсутствующего файла',
      text: 'Два пути, которых нет на диске: `/profile/42` (страница клиентского роутера) и `/assets/missing.js` (файл, который должен быть). Печатаем статус каждого: `-o /dev/null` выбрасывает тело ответа, `-w \'%{http_code}\'` печатает только код статуса.',
      commands: `
for p in /profile/42 /assets/missing.js; do echo "$p -> $(curl -s -o /dev/null -w '%{http_code}' localhost:8787$p)"; done
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: '^/profile/42 -> 200\\s*$', fail: 'Для `/profile/42` нужен статус 200 (fallback на `index.html`). Проверь ветку `catch` в server.mjs.' },
          { re: '^/assets/missing\\.js -> 404\\s*$', fail: 'Для `/assets/missing.js` нужен статус 404. Если пришло 200 — сервер подменяет и отсутствующие скрипты на `index.html`.' },
        ],
        sample: `/profile/42 -> 200
/assets/missing.js -> 404`,
      },
      hints: ['Если вместо статусов пустота — сервер не запущен.'],
    },
    {
      title: 'Зачем 404 для скрипта',
      text: 'Допустим, сервер на любой неизвестный путь, включая `/assets/missing.js`, отвечал бы `index.html` со статусом 200. Выбери, что тогда увидит браузер.',
      check: {
        type: 'question',
        question: 'Что произойдёт, если страница ссылается на `/assets/app-OLD.js`, а сервер вместо 404 отдаёт на неё HTML?',
        options: [
          { text: 'Браузер получит HTML и попробует выполнить его как JavaScript: ошибка вроде «Unexpected token \'<\'», белый экран и непонятное сообщение; а кэш запомнит этот HTML под именем скрипта.', correct: true, explain: 'Поэтому fallback на `index.html` делают только для путей без расширения (страниц), а для файлов оставляют честную 404: ошибка «файл не найден» понятна и сразу показывает причину.' },
          { text: 'Ничего: HTML и JavaScript браузер различает по расширению файла, поэтому HTML отбросит.', explain: 'Браузер ориентируется на `content-type` и содержимое, а не на расширение в адресе. Он выполнит текст как скрипт и споткнётся на первом символе `<`.' },
          { text: 'Браузер сам запросит новую версию страницы и подставит правильный файл.', explain: 'Браузер ничего не знает о версиях: он делает то, что написано в старой странице.' },
        ],
      },
    },
  ],
  cleanup: `pkill -f server.mjs
cd .. && rm -rf hosting-lab`,
});
