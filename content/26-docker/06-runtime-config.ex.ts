import { exercise, lab, quiz } from '../../src/data/types';
import { HAS_CODE } from './docker-helpers';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).
// Знак доллара вместе с фигурной скобкой в тестах пишем через «@»: const S = (s) => s.split('@').join('$').

// Описание правил envsubst: обычные строки (в них «доллар-скобка» безопасна), подставляются в заготовку.
const ENVSUBST_RULES = [
  '// Подстановка: $ИМЯ и ${ИМЯ} заменяются значением env[ИМЯ]. Имя — буквы, цифры и «_», начинается не с цифры. Не задана в env — пустая строка.',
  '//   «$» без имени ($5, $$, «$ »), а также ${ без закрывающей скобки остаются как есть. Подставленное значение заново не разбирается (значение со знаком «$» остаётся).',
  '//   Третий аргумент only (необязательный) — строка вида \'$A ${B}\': подставляются ТОЛЬКО перечисленные в ней переменные (имена ищутся так же: $ИМЯ или ${ИМЯ}),',
  '//   остальные записи остаются в тексте нетронутыми. Пустая строка — не подставляется ничего. Нет аргумента — подставляются все.',
].join('\n');

// ---------------------------------------------------------------------------
// 1. exposedEnv (J)
// ---------------------------------------------------------------------------

const EXPOSED_CODE = String.raw`
function exposedEnv(env, prefix = 'VITE_') {
  const out = {};
  for (const key of Object.keys(env)) {
    if (key.startsWith(prefix)) out[key] = env[key];
  }
  return out;
}
`;

export const exposedEnvExercise = exercise({
  id: 'runtime-exposed-env',
  title: 'exposedEnv: какие переменные Vite отдаёт в браузер',
  level: 'J',
  starter: String.raw`
// Vite не вшивает в бандл все переменные окружения: чтобы случайно не выдать пароль от базы, в код попадают только те, чьё имя начинается с префикса (по умолчанию VITE_).
// exposedEnv(env, prefix = 'VITE_') -> НОВЫЙ объект только с теми парами env, чьё имя начинается с prefix (регистр важен). Значения не менять. env не менять.
function exposedEnv(env, prefix = 'VITE_') {
  return null;
}
`,
  solution: EXPOSED_CODE,
  tests: String.raw`
it('остаются только переменные с префиксом VITE_', () => {
  const env = { VITE_API_URL: 'https://api.example.com', DATABASE_PASSWORD: 'secret', VITE_FLAG: '1', NODE_ENV: 'production' };
  expect(exposedEnv(env)).toEqual({ VITE_API_URL: 'https://api.example.com', VITE_FLAG: '1' });
});

it('регистр важен', () => {
  expect(exposedEnv({ vite_a: '1', Vite_b: '2', VITE_C: '3' })).toEqual({ VITE_C: '3' });
});

it('префикс — именно начало имени', () => {
  expect(exposedEnv({ MY_VITE_A: '1', VITE_B: '2' })).toEqual({ VITE_B: '2' });
});

it('свой префикс', () => {
  expect(exposedEnv({ PUBLIC_A: '1', VITE_B: '2' }, 'PUBLIC_')).toEqual({ PUBLIC_A: '1' });
});

it('пустые значения сохраняются; вход не меняется; результат — новый объект', () => {
  const env = { VITE_EMPTY: '', SECRET: 'x' };
  const out = exposedEnv(env);
  expect(out).toEqual({ VITE_EMPTY: '' });
  expect(out).not.toBe(env);
  expect(env).toEqual({ VITE_EMPTY: '', SECRET: 'x' });
});

it('пустой env', () => {
  expect(exposedEnv({})).toEqual({});
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем префикс', text: 'Всё, что попало в бандл, увидит каждый, кто откроет сайт: бандл — это просто файл. Префикс `VITE_` — явная отметка «эту переменную можно публиковать». Без неё пароль от базы из `.env` мог бы уехать в браузер по ошибке.' },
      { title: 'Фильтр по началу имени', text: 'Идём по ключам `env` и копируем пары, чьё имя начинается с префикса. `startsWith` различает регистр, поэтому `vite_a` не пройдёт.', code: "if (key.startsWith(prefix)) out[key] = env[key];" },
    ],
    mistakes: [
      'Проверять `key.includes(prefix)`: `MY_VITE_SECRET` попадёт в браузер.',
      'Возвращать сам `env` с удалёнными ключами: входной объект нельзя менять.',
    ],
  },
  hints: [
    'Создайте пустой объект и копируйте в него подходящие ключи.',
    '`Object.keys(env)` и `String.prototype.startsWith` — всё, что нужно.',
  ],
});

// ---------------------------------------------------------------------------
// 2. inlineEnv (M)
// ---------------------------------------------------------------------------

const INLINE_CODE = String.raw`
function inlineEnv(code, env) {
  const exposed = exposedEnv(env);
  const BUILTIN = { MODE: 'production', DEV: false, PROD: true, BASE_URL: '/', SSR: false };
  return code.replace(/import\.meta\.env(?:\.([A-Za-z_]\w*)|(?![\w$]))/g, (whole, name) => {
    if (name === undefined) return JSON.stringify({ ...BUILTIN, ...exposed });
    if (has(BUILTIN, name)) return JSON.stringify(BUILTIN[name]);
    if (has(exposed, name)) return JSON.stringify(exposed[name]);
    return 'undefined';
  });
}
`;

export const inlineEnvExercise = exercise({
  id: 'runtime-inline-env',
  title: 'inlineEnv: как значение env оказывается вшитым в код при сборке',
  level: 'M',
  starter: String.raw`
// При сборке Vite ПРОСТО ЗАМЕНЯЕТ ТЕКСТ import.meta.env.ИМЯ на значение — как «найти и заменить». После этого код ни от какой среды не зависит:
// значение навсегда осталось в файле. Поэтому, чтобы сменить адрес API, надо пересобирать.
// inlineEnv(code, env) -> код, в котором:
//   • import.meta.env.ИМЯ для ИМЯ из встроенных заменяется их значением: MODE → "production", DEV → false, PROD → true, BASE_URL → "/", SSR → false
//     (на значения env с такими именами не смотрим);
//   • для остальных ИМЯ, которые есть в exposedEnv(env) (то есть начинаются с VITE_), — на JSON.stringify(значение) (строка в двойных кавычках, с экранированием);
//   • для всех остальных (нет в env или без префикса) — на слово undefined;
//   • import.meta.env БЕЗ имени за ним (например const e = import.meta.env; или import.meta.env[ключ]) — на JSON.stringify({ ...встроенные, ...exposedEnv(env) }).
//     Это ровно по границе слова: import.meta.environment и import.meta.envX не трогать.
// Имя: буква или «_», затем буквы, цифры и «_». Заменять надо во ВСЕЙ строке кода. Значения с символами «$&» и им подобными вставлять буквально.
// Готовы: has, exposedEnv.
${HAS_CODE}${EXPOSED_CODE}
function inlineEnv(code, env) {
  return code;
}
`,
  solution: HAS_CODE + EXPOSED_CODE + INLINE_CODE,
  tests: String.raw`
const ENV = { VITE_API_URL: 'https://api.example.com', DATABASE_PASSWORD: 'secret' };

it('значение с префиксом VITE_ вшивается строкой', () => {
  expect(inlineEnv("fetch(import.meta.env.VITE_API_URL + '/users')", ENV)).toBe("fetch(\"https://api.example.com\" + '/users')");
});

it('переменная без префикса и отсутствующая превращаются в undefined', () => {
  expect(inlineEnv('a = import.meta.env.DATABASE_PASSWORD; b = import.meta.env.VITE_MISSING;', ENV)).toBe('a = undefined; b = undefined;');
});

it('встроенные значения сборки', () => {
  expect(inlineEnv('[import.meta.env.MODE, import.meta.env.PROD, import.meta.env.DEV, import.meta.env.BASE_URL, import.meta.env.SSR]', ENV)).toBe('["production", true, false, "/", false]');
});

it('встроенные нельзя переопределить обычной переменной', () => {
  expect(inlineEnv('import.meta.env.MODE', { MODE: 'development' })).toBe('"production"');
});

it('все вхождения заменяются', () => {
  expect(inlineEnv('import.meta.env.VITE_A + import.meta.env.VITE_A + import.meta.env.VITE_B', { VITE_A: '1', VITE_B: '2' })).toBe('"1" + "1" + "2"');
});

it('имена с цифрами и подчёркиваниями', () => {
  expect(inlineEnv('import.meta.env.VITE_A_B2', { VITE_A_B2: 'x' })).toBe('"x"');
});

it('значение экранируется как строка JSON и вставляется буквально', () => {
  expect(inlineEnv('import.meta.env.VITE_A', { VITE_A: 'say "hi"\n' })).toBe(JSON.stringify('say "hi"\n'));
  expect(inlineEnv('x = import.meta.env.VITE_A;', { VITE_A: 'a$&b$1' })).toBe('x = "a$&b$1";');
});

it('import.meta.env без имени — объект со встроенными и VITE_', () => {
  const out = inlineEnv('const e = import.meta.env;', ENV);
  expect(out.startsWith('const e = ')).toBe(true);
  expect(JSON.parse(out.slice('const e = '.length, -1))).toEqual({ MODE: 'production', DEV: false, PROD: true, BASE_URL: '/', SSR: false, VITE_API_URL: 'https://api.example.com' });
});

it('динамический ключ получает тот же объект', () => {
  const out = inlineEnv('import.meta.env[k]', { VITE_A: '1' });
  expect(out.endsWith('[k]')).toBe(true);
  expect(JSON.parse(out.slice(0, -3)).VITE_A).toBe('1');
  expect(JSON.parse(out.slice(0, -3)).SECRET).toBe(undefined);
});

it('похожие слова не трогаются', () => {
  expect(inlineEnv('import.meta.environment; import.meta.envX; import.meta.url', ENV)).toBe('import.meta.environment; import.meta.envX; import.meta.url');
});

it('код без import.meta.env возвращается без изменений; env не меняется', () => {
  const env = { VITE_A: '1' };
  expect(inlineEnv('const a = 1;', env)).toBe('const a = 1;');
  inlineEnv('import.meta.env.VITE_A', env);
  expect(env).toEqual({ VITE_A: '1' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Это поиск и замена', text: 'Подстановка при сборке — не магия: сборщик находит в тексте `import.meta.env.ИМЯ` и подставляет значение. Поэтому достаточно одного `String.replace` с регулярным выражением. Из-за этого же значение «вшито» в файл и меняется только пересборкой.' },
      { title: 'Что подставить', text: 'По порядку: встроенные значения сборки (`MODE`, `PROD`…) имеют приоритет; затем переменные из `exposedEnv` (только `VITE_*`) в виде строки JSON (`JSON.stringify` расставляет кавычки и экранирует); всё остальное — слово `undefined`: так секреты без префикса не утекут, а код не упадёт.', code: "if (has(BUILTIN, name)) return JSON.stringify(BUILTIN[name]);" },
      { title: 'Граница слова', text: 'Если после `import.meta.env` нет `.имени`, заменяем на весь объект. Но `import.meta.environment` — другое слово: проверяем, что следом не идёт буква или цифра (`(?![\\w$])`). Функцию подстановки используем вместо готовой строки, иначе значение вроде `a$&b` будет понято как шаблон замены.' },
    ],
    mistakes: [
      'Подставлять значение без `JSON.stringify`: `https://api` превратится в идентификатор, а не в строку.',
      'Подставлять и переменные без `VITE_`: пароль окажется в бандле.',
      'Передавать значение в `replace` строкой: `$&` и `$1` в нём будут истолкованы как шаблоны.',
      'Не проверять границу слова: `import.meta.environment` превратится в `{…}ironment`.',
    ],
  },
  hints: [
    'Одно регулярное выражение с необязательной группой имени: `import\\.meta\\.env(?:\\.(имя)|…)`.',
    'Вторым аргументом `replace` дайте функцию: `(whole, name) => …`.',
    'Для «без имени» используйте проверку, что дальше не идёт символ слова: `(?![\\w$])`.',
  ],
});

// ---------------------------------------------------------------------------
// 3. envsubst (M)
// ---------------------------------------------------------------------------

const ENVSUBST_CODE = String.raw`
function envsubst(template, env, only) {
  const NAME = '[A-Za-z_][A-Za-z0-9_]*';
  const allowed = only === undefined ? null : new Set([...only.matchAll(new RegExp('\\$\\{?(' + NAME + ')\\}?', 'g'))].map((m) => m[1]));
  return template.replace(new RegExp('\\$(?:\\{(' + NAME + ')\\}|(' + NAME + '))', 'g'), (whole, braced, plain) => {
    const name = braced || plain;
    if (allowed !== null && !allowed.has(name)) return whole;
    return has(env, name) ? String(env[name]) : '';
  });
}
`;

export const envsubstExercise = exercise({
  id: 'runtime-envsubst',
  title: 'envsubst: подставляем переменные окружения в шаблон',
  level: 'M',
  starter: String.raw`
// envsubst — программа командной строки (пакет gettext), которая читает шаблон и заменяет в нём записи вида $ИМЯ значениями переменных окружения.
// Её запускают при старте контейнера, чтобы превратить шаблон конфигурации в готовый файл.
// envsubst(template, env, only?) -> строка
${ENVSUBST_RULES}
// Пример: envsubst('url=$URL', { URL: 'x' }) → 'url=x'; envsubst('$a $b', { a: '1' }, '$a') → '1 $b'.
${HAS_CODE}
function envsubst(template, env, only) {
  return template;
}
`,
  solution: HAS_CODE + ENVSUBST_CODE,
  tests: String.raw`
const S = (s) => s.split('@').join('$');

it('простая и фигурная формы', () => {
  expect(envsubst(S('a=@A b=@{B}c'), { A: '1', B: '2' })).toBe('a=1 b=2c');
});

it('в простой форме имя забирает все буквы и цифры', () => {
  expect(envsubst(S('@AB'), { A: '1', AB: '2' })).toBe('2');
  expect(envsubst(S('@A_1x.'), { A_1x: 'v' })).toBe('v.');
});

it('не заданная переменная — пустая строка', () => {
  expect(envsubst(S('[@MISSING][@{MISSING}]'), {})).toBe('[][]');
});

it('пустое значение и значения-нули подставляются', () => {
  expect(envsubst(S('[@A][@B]'), { A: '', B: 0 })).toBe('[][0]');
});

it('«$» без имени остаётся', () => {
  expect(envsubst(S('price @5, @@, end@ @{'), { '5': 'x' })).toBe(S('price @5, @@, end@ @{'));
});

it('подставленное значение заново не разбирается', () => {
  expect(envsubst(S('@A'), { A: S('@B'), B: 'no' })).toBe(S('@B'));
  expect(envsubst('$A', { A: 'a$&b' })).toBe('a$&b');
});

it('only: подставляются только перечисленные, остальное остаётся', () => {
  const tpl = S('server @HOST; try_files @uri =404; api @{API_URL};');
  expect(envsubst(tpl, { HOST: 'h', API_URL: 'u', uri: 'X' }, S('@{API_URL}'))).toBe(S('server @HOST; try_files @uri =404; api u;'));
  expect(envsubst(tpl, { HOST: 'h', API_URL: 'u' }, S('@HOST @API_URL'))).toBe(S('server h; try_files @uri =404; api u;'));
});

it('only: не заданная, но перечисленная переменная становится пустой', () => {
  expect(envsubst(S('[@A][@B]'), { B: '1' }, S('@A'))).toBe(S('[][@B]'));
});

it('only пустой — не подставляется ничего, без only — подставляется всё', () => {
  expect(envsubst(S('@A'), { A: '1' }, '')).toBe(S('@A'));
  expect(envsubst(S('x @uri y'), {})).toBe('x  y');
});

it('вхождений может быть много, текст вокруг сохраняется построчно', () => {
  expect(envsubst(S('@A\n@A@A\n'), { A: 'z' })).toBe('z\nzz\n');
});
`,
  walkthrough: {
    steps: [
      { title: 'Найти записи', text: 'Запись — это `$` и сразу за ним либо имя (`$API_URL`), либо имя в фигурных скобках (`${API_URL}`). Имя — буквы, цифры и `_`, но не с цифры, поэтому `$5` и `$$` остаются как есть. Одно регулярное выражение с двумя вариантами и функция подстановки.' },
      { title: 'Откуда значение', text: 'Есть в `env` — подставляем, нет — пустая строка (так делает и настоящий `envsubst`: опечатка в имени тихо превращается в ничто, поэтому нужна проверка обязательных переменных — следующая задача). Значение вставляем функцией, а не готовой строкой, и повторно не разбираем.' },
      { title: 'Фильтр only', text: 'Это главная причина существования третьего аргумента. В шаблоне конфига nginx есть свои переменные (`$uri`, `$host`), которые не надо трогать. Передав список `\'$API_URL\'`, мы подставляем только его, а `$uri` остаётся. Имена из списка достаём тем же регулярным выражением.', code: "if (allowed !== null && !allowed.has(name)) return whole;" },
    ],
    mistakes: [
      'Подставлять все переменные в шаблон nginx: `$uri` исчезнет, конфиг перестанет работать.',
      'Считать, что `$AB` — это переменная `A` и затем `B`: имя забирает все подходящие символы.',
      'Падать на незаданной переменной: настоящий `envsubst` подставляет пустую строку.',
      'Повторно разбирать подставленное значение: значение со знаком `$` останется как есть.',
    ],
  },
  hints: [
    'Строка с именем: `[A-Za-z_][A-Za-z0-9_]*`; два варианта записи — `\\{имя\\}` и просто `имя`.',
    'Для `only` соберите `Set` имён из этой строки тем же шаблоном.',
    'В `replace` возвращайте `whole` (запись как была), чтобы оставить её нетронутой.',
  ],
});

// ---------------------------------------------------------------------------
// 4. renderConfigJs (M)
// ---------------------------------------------------------------------------

const RENDER_CODE = String.raw`
function renderConfigJs(env, keys) {
  for (const key of keys) {
    if (/SECRET|PASSWORD|TOKEN|PRIVATE/i.test(key)) throw new Error('secret key: ' + key);
  }
  const missing = keys.filter((k) => !has(env, k) || env[k] === undefined);
  if (missing.length) throw new Error('missing env: ' + missing.join(', '));
  const out = {};
  for (const key of keys) out[key] = env[key];
  return 'window.__CONFIG__ = ' + JSON.stringify(out, null, 2) + ';\n';
}
`;

export const renderConfigJsExercise = exercise({
  id: 'runtime-render-config',
  title: 'renderConfigJs: файл config.js для браузера',
  level: 'M',
  starter: String.raw`
// Runtime-конфигурация SPA: при старте контейнера создаётся файл config.js, который index.html подключает ДО основного скрипта; приложение читает window.__CONFIG__.
// renderConfigJs(env, keys) -> текст файла. env — переменные окружения контейнера; keys — массив имён, которые разрешено отдать в браузер.
// Формат ровно такой: 'window.__CONFIG__ = ' + JSON.stringify(объект, null, 2) + ';' и перевод строки в конце. В объекте только ключи из keys, в порядке keys.
//   Пустой keys даёт 'window.__CONFIG__ = {};\n'.
// Проверки (в таком порядке):
//   1) config.js публичен, любой может его открыть. Имя ключа, содержащее SECRET, PASSWORD, TOKEN или PRIVATE (без учёта регистра), — это ошибка
//      new Error('secret key: ' + имя) (первое по порядку keys);
//   2) значения не заданы в env (нет ключа или он undefined; пустая строка — задано) — new Error('missing env: ' + имена через запятую и пробел, по порядку keys):
//      приложение должно упасть при старте, а не работать с undefined.
// Готово: has.
${HAS_CODE}
function renderConfigJs(env, keys) {
  return '';
}
`,
  solution: HAS_CODE + RENDER_CODE,
  tests: String.raw`
it('только перечисленные ключи, формат строго заданный', () => {
  const env = { API_URL: 'https://api.example.com', SENTRY_DSN: 'dsn', NODE_VERSION: '22' };
  expect(renderConfigJs(env, ['API_URL', 'SENTRY_DSN'])).toBe('window.__CONFIG__ = {\n  "API_URL": "https://api.example.com",\n  "SENTRY_DSN": "dsn"\n};\n');
});

it('лишние переменные не попадают в файл', () => {
  const out = renderConfigJs({ API_URL: 'u', OTHER: 'o' }, ['API_URL']);
  expect(out).not.toContain('OTHER');
});

it('порядок ключей — как в keys', () => {
  expect(renderConfigJs({ A: '1', B: '2' }, ['B', 'A'])).toBe('window.__CONFIG__ = {\n  "B": "2",\n  "A": "1"\n};\n');
});

it('пустой список ключей', () => {
  expect(renderConfigJs({ A: '1' }, [])).toBe('window.__CONFIG__ = {};\n');
});

it('значения экранируются как JSON', () => {
  const out = renderConfigJs({ MSG: 'say "hi"\n' }, ['MSG']);
  expect(out).toBe('window.__CONFIG__ = {\n  "MSG": "say \\"hi\\"\\n"\n};\n');
});

it('пустая строка считается заданным значением', () => {
  expect(renderConfigJs({ A: '' }, ['A'])).toBe('window.__CONFIG__ = {\n  "A": ""\n};\n');
});

it('отсутствующие переменные — ошибка со списком', () => {
  expect(() => renderConfigJs({ A: '1' }, ['A', 'B', 'C'])).toThrow('missing env: B, C');
  expect(() => renderConfigJs({ A: undefined }, ['A'])).toThrow('missing env: A');
});

it('секретные имена запрещены, без учёта регистра', () => {
  expect(() => renderConfigJs({ API_TOKEN: 't' }, ['API_TOKEN'])).toThrow('secret key: API_TOKEN');
  expect(() => renderConfigJs({ db_password: 'p' }, ['db_password'])).toThrow('secret key: db_password');
  expect(() => renderConfigJs({ MY_SECRET_X: 'p' }, ['MY_SECRET_X'])).toThrow('secret key: MY_SECRET_X');
  expect(() => renderConfigJs({ PRIVATE_KEY: 'p' }, ['PRIVATE_KEY'])).toThrow('secret key: PRIVATE_KEY');
});

it('проверка секретных имён идёт раньше проверки отсутствия', () => {
  expect(() => renderConfigJs({}, ['MISSING', 'API_TOKEN'])).toThrow('secret key: API_TOKEN');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое config.js', text: 'Обычный JavaScript-файл из одной строки: `window.__CONFIG__ = { … };`. Его подключают тегом `<script src="/config.js">` до основного бандла, и приложение читает значения из `window.__CONFIG__`. Файл создаётся при старте контейнера, поэтому один образ работает в любом окружении.' },
      { title: 'Файл публичный', text: 'Любой посетитель откроет `/config.js`. Поэтому в нём не место паролям и токенам: сначала проверяем имена ключей на «секретные» слова. Это страховка от ошибки, а не защита: настоящую защиту дают правильные имена и привычка.', code: "if (/SECRET|PASSWORD|TOKEN|PRIVATE/i.test(key)) throw new Error('secret key: ' + key);" },
      { title: 'Падать громко', text: 'Если нужной переменной нет, приложение с `undefined` внутри поведёт себя странно уже в браузере у пользователя. Лучше остановить контейнер при старте с понятным сообщением (так делает и `${VAR:?}` в shell — следующая задача).' },
    ],
    mistakes: [
      'Отдавать в браузер весь `env`: попадут внутренние переменные и, возможно, секреты.',
      'Считать пустую строку «не заданной»: значение может быть пустым намеренно.',
      'Формировать JSON руками через склейку строк: кавычка или перевод строки в значении сломают файл.',
    ],
  },
  hints: [
    'Сначала проверки (секреты, потом отсутствующие), потом сборка объекта.',
    'Формат: `JSON.stringify(obj, null, 2)` — два пробела отступа.',
    'Отсутствующая — нет ключа или значение `undefined`.',
  ],
});

// ---------------------------------------------------------------------------
// 5. entrypoint (S)
// ---------------------------------------------------------------------------

const ENTRYPOINT_CODE = String.raw`
function entrypoint(spec, env, args) {
  const final = { ...env };
  for (const name of Object.keys(spec.defaults || {})) {
    if (!has(final, name) || final[name] === '') final[name] = spec.defaults[name];
  }
  for (const name of spec.required || []) {
    if (!has(final, name) || final[name] === '') throw new Error(name + ' is required');
  }
  const only = (spec.vars || []).map((v) => '$' + v).join(' ');
  const written = {};
  for (const path of Object.keys(spec.templates)) {
    if (!path.endsWith('.template')) throw new Error('not a template: ' + path);
    written[path.slice(0, -'.template'.length)] = envsubst(spec.templates[path], final, only);
  }
  return { written, exec: args && args.length ? args : spec.cmd };
}
`;

export const entrypointExercise = exercise({
  id: 'runtime-entrypoint',
  title: '🔧 entrypoint: скрипт, который готовит конфиг при старте контейнера',
  level: 'S',
  starter: String.raw`
// Типичный docker-entrypoint.sh для SPA на nginx делает пять вещей: подставляет значения по умолчанию, проверяет обязательные переменные,
// превращает шаблоны в готовые файлы через envsubst, и в конце exec "$@" — запускает основную команду (nginx), заменяя процесс скрипта.
// entrypoint(spec, env, args?) -> { written, exec }, где
//   spec.templates — { путь_шаблона: текст }: пути ОБЯЗАНЫ оканчиваться на '.template' (иначе new Error('not a template: ' + путь)); результат —
//     файл с тем же путём без '.template', в written: { путь_готового_файла: текст_после_envsubst };
//   spec.vars     — массив имён, которые подставляются (это фильтр only для envsubst: строка '$А $Б'; остальные записи в шаблонах не трогаются); пустой/нет — не подставляется ничего;
//   spec.required — имена, которые обязаны быть заданы И не пусты (так работает проверка «:?» в shell): иначе new Error(ИМЯ + ' is required'), первое по порядку;
//   spec.defaults — { ИМЯ: значение по умолчанию }, применяется, если переменная не задана ИЛИ пуста (форма «:-» в shell); значения по умолчанию применяются ДО проверки required;
//   spec.cmd      — команда по умолчанию (массив, например ['nginx', '-g', 'daemon off;']);
//   env           — переменные окружения контейнера (не менять); args — аргументы docker run (массив), необязательно.
//   exec — какая команда запустится в конце: args, если он непустой, иначе spec.cmd (как CMD и аргументы docker run из урока 02).
// Порядок: defaults → required → шаблоны (сначала проверки, потом запись: при ошибке written не возвращается).
// Готовы: has, envsubst (с only).
${HAS_CODE}${ENVSUBST_CODE}
function entrypoint(spec, env, args) {
  return { written: {}, exec: [] };
}
`,
  solution: HAS_CODE + ENVSUBST_CODE + ENTRYPOINT_CODE,
  tests: String.raw`
const S = (s) => s.split('@').join('$');
const DIR = '/usr/share/nginx/html/';
const spec = () => ({
  templates: { [DIR + 'config.js.template']: S('window.__CONFIG__ = { apiUrl: "@{API_URL}", mode: "@MODE" };') },
  vars: ['API_URL'],
  required: ['API_URL'],
  defaults: {},
  cmd: ['nginx', '-g', 'daemon off;'],
});

it('шаблон превращается в файл без суффикса .template', () => {
  const r = entrypoint(spec(), { API_URL: 'https://api.example.com' });
  expect(Object.keys(r.written)).toEqual([DIR + 'config.js']);
  expect(r.written[DIR + 'config.js']).toBe(S('window.__CONFIG__ = { apiUrl: "https://api.example.com", mode: "@MODE" };'));
});

it('один образ — разные окружения: тот же spec, другой env — другой файл', () => {
  const a = entrypoint(spec(), { API_URL: 'https://one' }).written[DIR + 'config.js'];
  const b = entrypoint(spec(), { API_URL: 'https://two' }).written[DIR + 'config.js'];
  expect(a).toContain('https://one');
  expect(b).toContain('https://two');
});

it('команда: CMD по умолчанию и аргументы docker run', () => {
  expect(entrypoint(spec(), { API_URL: 'u' }).exec).toEqual(['nginx', '-g', 'daemon off;']);
  expect(entrypoint(spec(), { API_URL: 'u' }, ['sh']).exec).toEqual(['sh']);
  expect(entrypoint(spec(), { API_URL: 'u' }, []).exec).toEqual(['nginx', '-g', 'daemon off;']);
});

it('обязательная переменная: нет или пусто — ошибка', () => {
  expect(() => entrypoint(spec(), {})).toThrow('API_URL is required');
  expect(() => entrypoint(spec(), { API_URL: '' })).toThrow('API_URL is required');
});

it('сообщение называет первую недостающую по порядку required', () => {
  const sp = spec();
  sp.required = ['B', 'A'];
  expect(() => entrypoint(sp, {})).toThrow('B is required');
});

it('значение по умолчанию: если не задана или пуста; заданное побеждает', () => {
  const sp = spec();
  sp.defaults = { API_URL: '/api' };
  expect(entrypoint(sp, {}).written[DIR + 'config.js']).toContain('apiUrl: "/api"');
  expect(entrypoint(sp, { API_URL: '' }).written[DIR + 'config.js']).toContain('apiUrl: "/api"');
  expect(entrypoint(sp, { API_URL: 'https://x' }).written[DIR + 'config.js']).toContain('apiUrl: "https://x"');
});

it('значения по умолчанию применяются до проверки обязательных', () => {
  const sp = spec();
  sp.defaults = { API_URL: '/api' };
  expect(() => entrypoint(sp, {})).not.toThrow();
});

it('фильтр vars: чужие записи остаются; nginx-переменные не страдают', () => {
  const sp = {
    templates: { '/etc/nginx/conf.d/default.conf.template': S('location /api/ { proxy_pass @{API_HOST}; }\nlocation / { try_files @uri /index.html; }') },
    vars: ['API_HOST'],
    required: [],
    cmd: ['nginx'],
  };
  const r = entrypoint(sp, { API_HOST: 'http://api:3000', uri: 'LOST' });
  expect(r.written['/etc/nginx/conf.d/default.conf']).toBe(S('location /api/ { proxy_pass http://api:3000; }\nlocation / { try_files @uri /index.html; }'));
});

it('пустой или отсутствующий vars — ничего не подставляется', () => {
  const t = { '/a.template': S('@X') };
  expect(entrypoint({ templates: t, vars: [], cmd: ['x'] }, { X: '1' }).written['/a']).toBe(S('@X'));
  expect(entrypoint({ templates: t, cmd: ['x'] }, { X: '1' }).written['/a']).toBe(S('@X'));
});

it('перечисленная, но не заданная переменная становится пустой', () => {
  const r = entrypoint({ templates: { '/a.template': S('[@X]') }, vars: ['X'], cmd: ['x'] }, {});
  expect(r.written['/a']).toBe('[]');
});

it('несколько шаблонов обрабатываются все', () => {
  const sp = { templates: { '/a.template': S('@A'), '/dir/b.json.template': S('{"b":"@A"}') }, vars: ['A'], cmd: ['x'] };
  expect(entrypoint(sp, { A: '1' }).written).toEqual({ '/a': '1', '/dir/b.json': '{"b":"1"}' });
});

it('файл без суффикса .template — ошибка с путём', () => {
  expect(() => entrypoint({ templates: { '/usr/share/nginx/html/config.js': 'x' }, cmd: ['x'] }, {})).toThrow('not a template: /usr/share/nginx/html/config.js');
});

it('при ошибке проверки ничего не записывается (бросается исключение до результата)', () => {
  const sp = spec();
  sp.templates['/bad'] = 'x';
  expect(() => entrypoint(sp, {})).toThrow('API_URL is required');
});

it('вход не меняется', () => {
  const env = { API_URL: '' };
  const sp = spec();
  sp.defaults = { API_URL: '/api' };
  entrypoint(sp, env);
  expect(env).toEqual({ API_URL: '' });
  expect(sp.defaults).toEqual({ API_URL: '/api' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает настоящий скрипт', text: 'Это короткий shell-файл. Строка `: "${API_URL:?API_URL is required}"` останавливает запуск, если переменная не задана или пуста. Строка `envsubst \'${API_URL}\' < шаблон > файл` создаёт готовый файл; кавычки нужны, чтобы shell не подставил значение раньше. Последняя `exec "$@"` запускает основную команду (nginx) вместо скрипта, и nginx становится главным процессом контейнера (PID 1, [урок 02](/learn/26-docker/02-dockerfile)): сигнал `docker stop` дойдёт именно до него.' },
      { title: 'Порядок шагов', text: 'Сначала значения по умолчанию (`${ИМЯ:-значение}` срабатывает и когда переменная пуста), затем проверка обязательных (она учитывает уже применённые значения по умолчанию), и только потом запись файлов: сломанный запуск не должен оставить половину конфигурации.', code: "if (!has(final, name) || final[name] === '') final[name] = spec.defaults[name];" },
      { title: 'Шаблоны и команда', text: 'Каждый путь должен оканчиваться на `.template`, результат — путь без суффикса. Для `envsubst` собираем фильтр из `vars` (`\'$А $Б\'`), чтобы не затронуть чужие переменные, например `$uri` в конфиге nginx. Команда — аргументы `docker run`, если они есть, иначе `CMD` образа.' },
    ],
    mistakes: [
      'Подставлять все переменные: `$uri` и `$host` в конфиге nginx превратятся в пустоту.',
      'Не учитывать пустую строку: `-e API_URL=` задаёт переменную, но значение пусто — для `:?` и `:-` это «не задана».',
      'Применять значения по умолчанию после проверки обязательных: переменная с запасным значением окажется «обязательной».',
      'Менять входной `env`: он должен остаться прежним.',
    ],
  },
  hints: [
    'Сначала сделайте копию `env` и примените `defaults` — дальше работайте с копией.',
    'Фильтр для `envsubst`: `vars.map((v) => \'$\' + v).join(\' \')` — пустой список даёт пустую строку.',
    'Путь готового файла: `path.slice(0, -\'.template\'.length)`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const buildTimeQuiz = quiz({
  id: 'runtime-build-time-quiz',
  level: 'M',
  question: 'Образ `app:1.4` собран с `VITE_API_URL=https://staging.example.com` (значение передано при сборке). Вы запускаете его в production с `docker run -e VITE_API_URL=https://api.example.com app:1.4`. К какому адресу обратится приложение?',
  options: [
    { text: 'К `https://staging.example.com`: значение уже вшито в JavaScript-файлы при сборке, а переменная контейнера на них не влияет — в браузере нет процесса с окружением.', correct: true, explain: 'Сборщик заменил import.meta.env.VITE_API_URL текстом при сборке. Код выполняется в браузере пользователя, где никаких переменных контейнера нет. Чтобы сменить адрес, нужна либо пересборка (минус: образ из staging уже не тот, что идёт в production), либо runtime-конфиг.' },
    { text: 'К `https://api.example.com`: Docker передаст переменную в приложение.', explain: 'Переменные контейнера видит процесс внутри него (nginx), но не JavaScript в браузере.' },
    { text: 'К обоим адресам по очереди.', explain: 'Значение в коде одно.' },
    { text: 'Приложение не запустится: конфликт значений.', explain: 'Конфликта нет: значение из контейнера просто никто не читает.' },
  ],
});

export const secretsQuiz = quiz({
  id: 'runtime-secrets-quiz',
  level: 'M',
  question: 'Разработчик добавил в SPA переменную `VITE_STRIPE_SECRET_KEY` и использует её в коде, чтобы запросы к платёжному API шли «напрямую». Что не так?',
  options: [
    { text: 'Значение окажется в файле бандла, который скачивает каждый посетитель: секрет станет публичным. Секретные вызовы нужно делать на сервере, а в браузер отдавать только публичные ключи.', correct: true, explain: 'В SPA нет места секретам: весь её код и вся конфигурация открыты любому через DevTools. Префикс VITE_ значит «публикуемое», а не «безопасное». То же верно для runtime-конфига: config.js — обычный публичный файл.' },
    { text: 'Ничего: переменные окружения в Docker надёжно скрыты.', explain: 'Скрыты от других контейнеров и процессов, но не от браузера: значение вшито в код, который вы сами отдаёте.' },
    { text: 'Название слишком длинное, Vite его обрежет.', explain: 'Длина имени не важна.' },
    { text: 'Нужно только добавить префикс `PRIVATE_`.', explain: 'Имя не защищает: что попало в бандл или config.js, то публично.' },
  ],
});

export const runtimeQuiz = quiz({
  id: 'runtime-config-quiz',
  level: 'M',
  question: 'В `index.html` скрипт `<script src="/config.js">` стоит ПОСЛЕ основного `<script src="/assets/app.js">`. Что произойдёт?',
  options: [
    { text: 'Основной скрипт выполнится раньше, чем появится `window.__CONFIG__`, и прочитает `undefined` — приложение упадёт при старте. Config.js подключают до основного бандла.', correct: true, explain: 'Обычные скрипты выполняются в порядке подключения. Если конфигурация нужна на старте приложения, она должна быть создана до него (или приложение должно ждать её, например загрузив config.json запросом).' },
    { text: 'Ничего: браузер сначала загружает все скрипты, потом выполняет.', explain: 'Загружает параллельно, но выполняет в порядке записи (если нет async/defer/type=module). Для type="module" порядок тоже сохраняется, но модуль выполняется после разбора страницы, а обычный config.js — сразу.' },
    { text: 'Браузер сам переставит скрипты.', explain: 'Порядок определяете вы.' },
    { text: 'Сработает, но config.js не закэшируется.', explain: 'Кэш здесь ни при чём.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба (не прогонялась: на машине автора нет docker)
// ---------------------------------------------------------------------------

export const runtimeLab = lab({
  id: 'runtime-config-lab',
  samplesFromDocs: true,
  title: 'Один образ — разные окружения',
  level: 'M',
  goal: 'Собрать образ nginx, который при старте создаёт `config.js` из переменной окружения, и запустить его дважды с разными значениями; увидеть, что без обязательной переменной контейнер отказывается стартовать.',
  requires: ['Docker 24+', 'curl'],
  steps: [
    {
      title: 'Шаблон и скрипт',
      text: 'Официальный образ nginx перед запуском выполняет все исполняемые файлы `*.sh` из папки `/docker-entrypoint.d/`. Мы положим туда скрипт: он проверит переменную `API_URL`, превратит шаблон в `config.js` и вернёт управление (nginx стартует сам). Кавычки у `envsubst` важны: без них shell подставит значение сам, и фильтр не сработает.',
      commands: `
mkdir configlab && cd configlab
`,
      file: {
        path: 'config.js.template',
        code: `window.__CONFIG__ = { apiUrl: "\${API_URL}" };
`,
      },
    },
    {
      title: 'Скрипт старта и Dockerfile',
      text: 'Скрипт: `:` — «пустая команда», нужна только ради проверки `${API_URL:?…}`, которая останавливает скрипт с сообщением, если переменная не задана или пуста. `set -e` прерывает запуск при любой ошибке.',
      file: {
        path: '40-config.sh',
        code: `#!/bin/sh
set -e
: "\${API_URL:?API_URL is required}"
envsubst '\${API_URL}' < /usr/share/nginx/html/config.js.template > /usr/share/nginx/html/config.js
`,
      },
      commands: `
cat > Dockerfile <<'EOF'
FROM nginx:alpine
COPY config.js.template /usr/share/nginx/html/config.js.template
COPY 40-config.sh /docker-entrypoint.d/40-config.sh
RUN chmod +x /docker-entrypoint.d/40-config.sh
EOF
docker build -t spa-config .
`,
      expected: 'Сборка успешна (в конце Successfully … или writing image).',
    },
    {
      title: 'Два окружения из одного образа',
      text: 'Запускаем один образ дважды с разными значениями `API_URL` на разных портах и смотрим, что отдаёт `config.js`.',
      commands: `
docker run -d --rm --name one -e API_URL=https://one.example -p 8080:80 spa-config
docker run -d --rm --name two -e API_URL=https://two.example -p 8081:80 spa-config
sleep 2
curl -s localhost:8080/config.js
curl -s localhost:8081/config.js
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд `curl`:',
        rules: [
          { re: 'apiUrl:\\s*"https://one\\.example"', fail: 'В первом ответе должен быть apiUrl: "https://one.example".' },
          { re: 'apiUrl:\\s*"https://two\\.example"', fail: 'Во втором ответе должен быть apiUrl: "https://two.example".' },
        ],
        reject: [{ re: 'API_URL', fail: 'В config.js осталась запись ${API_URL}: envsubst не сработал. Проверь, что скрипт исполняемый (chmod +x) и лежит в /docker-entrypoint.d/.' }],
        sample: `window.__CONFIG__ = { apiUrl: "https://one.example" };
window.__CONFIG__ = { apiUrl: "https://two.example" };`,
      },
      hints: ['Пустой ответ — контейнер ещё не стартовал: подожди секунду и повтори `curl`. Если контейнера нет в `docker ps`, смотри `docker logs one`.'],
    },
    {
      title: 'Без обязательной переменной',
      text: 'Запускаем без `-e`: проверка в скрипте должна остановить контейнер. Поток ошибок объединяем с обычным (`2>&1`).',
      commands: `
docker run --rm spa-config 2>&1 | tail -3
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: 'API_URL is required', fail: 'Ожидалось сообщение «API_URL is required». Если вместо него запустился nginx — скрипт не выполнился (проверь права и имя файла).' }],
        sample: `/docker-entrypoint.sh: Running /docker-entrypoint.d/40-config.sh
/docker-entrypoint.d/40-config.sh: line 3: API_URL: API_URL is required`,
      },
    },
    {
      title: 'Подумай про безопасность',
      text: 'Теперь адрес API меняется без пересборки. А что, если бы вместо адреса вы положили в такую переменную ключ доступа?',
      check: {
        type: 'question',
        question: 'Можно ли так передавать секретный токен?',
        options: [
          { text: 'Нет: `config.js` — обычный файл, который скачивает любой посетитель; всё, что в нём лежит, публично.', correct: true, explain: 'Runtime-конфиг решает проблему «разные адреса в разных окружениях», но не делает значения секретными. Секреты нужны только серверу.' },
          { text: 'Можно: переменная окружения контейнера скрыта от посетителей.', explain: 'Она скрыта, пока остаётся внутри контейнера, но мы сами записали её в публичный файл.' },
        ],
      },
    },
  ],
  cleanup: `docker rm -f one two; docker rmi spa-config`,
});
