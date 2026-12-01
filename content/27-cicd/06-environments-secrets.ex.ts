import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// ---------------------------------------------------------------------------
// 1. redactConfig (J)
// ---------------------------------------------------------------------------

const REDACT_CODE = String.raw`
function redactConfig(config) {
  if (Array.isArray(config)) return config.map(redactConfig);
  if (typeof config === 'object' && config !== null) {
    const out = {};
    for (const key of Object.keys(config)) {
      const value = config[key];
      const looksSecret = /password|secret|token|api[_-]?key/i.test(key);
      if (looksSecret && value !== null && value !== undefined && value !== '') out[key] = '***';
      else out[key] = redactConfig(value);
    }
    return out;
  }
  return config;
}
`;

export const redactConfigExercise = exercise({
  id: 'env-redact-config',
  title: 'redactConfig: показать конфиг, не показывая секреты',
  level: 'J',
  starter: String.raw`
// При старте приложение часто печатает свой конфиг в лог: «с какими настройками я запустилось». Если в конфиге пароль,
// он окажется в логе — а логи читают многие. Нужна копия конфига, в которой значения секретов заменены на '***'.
//
// redactConfig(config) -> новая копия конфига (исходный объект НЕ менять)
//   Конфиг — объект; внутри могут быть вложенные объекты, массивы, числа, строки, true/false, null.
//   Ключ считается «секретным», если в его имени (регистр не важен) встречается одна из частей:
//     password, secret, token, apikey, api_key, api-key        (например: dbPassword, CLIENT_SECRET, authToken, API_KEY)
//   1) значение секретного ключа заменяется на строку '***' — каким бы оно ни было (строка, число, даже вложенный объект);
//   2) КРОМЕ случая, когда значения «нет»: пустая строка '', null или undefined остаются как есть —
//      так в логе видно, что секрет НЕ задан (а это частая причина «почему не подключается»);
//   3) значения остальных ключей остаются, но вглубь заходим: вложенные объекты и массивы обрабатываются так же
//      (элементы массива, которые сами объекты, — тоже; числа и строки в массиве остаются);
//   4) числа, строки, true/false вне секретных ключей не меняются.
function redactConfig(config) {
  return null;
}
`,
  solution: REDACT_CODE,
  tests: String.raw`
it('секретные ключи скрываются, остальное остаётся', () => {
  expect(redactConfig({ host: 'db.example.com', port: 5432, password: 'hunter2hunter2' })).toEqual({
    host: 'db.example.com',
    port: 5432,
    password: '***',
  });
});

it('регистр и части имени: dbPassword, CLIENT_SECRET, authToken, API_KEY, api-key, apiKey', () => {
  const r = redactConfig({ dbPassword: 'a', CLIENT_SECRET: 'b', authToken: 'c', API_KEY: 'd', 'x-api-key': 'e', apiKey: 'f', name: 'ok' });
  expect(r).toEqual({ dbPassword: '***', CLIENT_SECRET: '***', authToken: '***', API_KEY: '***', 'x-api-key': '***', apiKey: '***', name: 'ok' });
});

it('вложенные объекты и массивы обрабатываются вглубь', () => {
  const r = redactConfig({
    db: { url: 'postgres://db', auth: { password: 'p' } },
    services: [{ name: 'a', token: 't' }, { name: 'b' }, 'plain', 7],
  });
  expect(r).toEqual({
    db: { url: 'postgres://db', auth: { password: '***' } },
    services: [{ name: 'a', token: '***' }, { name: 'b' }, 'plain', 7],
  });
});

it('значение секретного ключа заменяется любое: число, объект, массив, true', () => {
  const r = redactConfig({ password: 12345678, secret: { a: 1 }, token: ['x', 'y'], apiKey: true });
  expect(r).toEqual({ password: '***', secret: '***', token: '***', apiKey: '***' });
});

it('отсутствующее значение секрета остаётся видно: пустая строка, null, undefined', () => {
  const r = redactConfig({ password: '', token: null, secret: undefined, apiKey: 'x' });
  expect(r.password).toBe('');
  expect(r.token).toBe(null);
  expect('secret' in r).toBe(true);
  expect(r.secret).toBe(undefined);
  expect(r.apiKey).toBe('***');
});

it('число 0 и false у секретного ключа — это значение, оно скрывается', () => {
  const r = redactConfig({ password: 0, token: false });
  expect(r).toEqual({ password: '***', token: '***' });
});

it('исходный объект не меняется, результат не делит с ним вложенные объекты', () => {
  const src = { a: { password: 'p', list: [1, 2] }, b: 'x' };
  const snapshot = JSON.stringify(src);
  const r = redactConfig(src);
  expect(JSON.stringify(src)).toBe(snapshot);
  r.a.list.push(3);
  r.a.extra = 1;
  expect(JSON.stringify(src)).toBe(snapshot);
});

it('простые значения и пустые структуры', () => {
  expect(redactConfig({})).toEqual({});
  expect(redactConfig([])).toEqual([]);
  expect(redactConfig('text')).toBe('text');
  expect(redactConfig(5)).toBe(5);
  expect(redactConfig(null)).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем копия', text: 'Конфиг нужен приложению целиком, а в лог идёт только его «безопасный портрет». Поэтому исходный объект трогать нельзя: строим новый.' },
      { title: 'Три вида значений', text: 'Массив — обрабатываем каждый элемент. Объект — обрабатываем каждое поле. Всё остальное (число, строка, `true`, `null`) возвращаем как есть. Это обычная рекурсия: функция вызывает сама себя на вложенном.', code: 'if (Array.isArray(config)) return config.map(redactConfig);\nif (typeof config === \'object\' && config !== null) { /* поля */ }\nreturn config;' },
      { title: 'Секретный ключ', text: 'Имя ключа проверяем регулярным выражением без учёта регистра: оно находит часть `password` и в `dbPassword`, и в `DB_PASSWORD`.', code: "const looksSecret = /password|secret|token|api[_-]?key/i.test(key);" },
      { title: 'Пустое не прячем', text: 'Если секрет не задан (`\'\'`, `null`, `undefined`), то прятать нечего, а видеть это полезно: «пароль пустой» объясняет ошибку подключения лучше, чем звёздочки.', code: "if (looksSecret && value !== null && value !== undefined && value !== '') out[key] = '***';" },
    ],
    mistakes: [
      'Написать `if (value)` вместо проверки на «нет значения»: число `0` и `false` — настоящие значения, их тоже нужно скрыть.',
      'Заменять значение прямо в переданном объекте: после печати лога приложение работает с испорченным конфигом.',
      'Не заходить в массивы: пароль в списке сервисов остаётся в логе.',
      'Сравнивать имя ключа точно (`key === \'password\'`): `dbPassword` и `DB_PASSWORD` пролетают мимо.',
    ],
  },
  hints: ['Три ветки: массив (`map`), объект (цикл по `Object.keys`), всё остальное — вернуть как есть.', 'Имя ключа проверяйте регулярным выражением с флагом `i`.', '«Значения нет» — это `\'\'`, `null` и `undefined`; `0` и `false` значения есть.'],
});

// ---------------------------------------------------------------------------
// 2. mergeConfig (M)
// ---------------------------------------------------------------------------

const MERGE_CODE = String.raw`
const SKIP_KEYS = ['__proto__', 'constructor', 'prototype'];

function isObj(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function clone(v) {
  if (Array.isArray(v)) return v.map(clone);
  if (isObj(v)) {
    const out = {};
    for (const key of Object.keys(v)) {
      if (SKIP_KEYS.includes(key)) continue;
      out[key] = clone(v[key]);
    }
    return out;
  }
  return v;
}

function mergeInto(base, layer) {
  const out = clone(base);
  for (const key of Object.keys(layer)) {
    if (SKIP_KEYS.includes(key)) continue;
    const value = layer[key];
    if (value === undefined) continue;
    if (isObj(value) && isObj(out[key])) out[key] = mergeInto(out[key], value);
    else out[key] = clone(value);
  }
  return out;
}

function mergeConfig(...layers) {
  let result = {};
  for (const layer of layers) {
    if (!isObj(layer)) continue;
    result = mergeInto(result, layer);
  }
  return result;
}
`;

export const mergeConfigExercise = exercise({
  id: 'env-merge-config',
  title: 'mergeConfig: слои конфига — по умолчанию, окружение, секреты',
  level: 'M',
  starter: String.raw`
// Конфиг приложения собирают из слоёв: «значения по умолчанию» → «настройки окружения» (dev/staging/prod) → «секреты».
// Более поздний слой важнее раннего. Нужна функция, которая накладывает слои друг на друга.
//
// mergeConfig(...layers) -> новый объект
//   layers — любое число слоёв (объектов), от самого слабого к самому сильному. Слои null и undefined пропускаются.
//   Нет слоёв — результат {}.
//   Для каждого ключа слоя:
//     1) значение undefined — пропускается: слой «не говорит ничего», прежнее значение остаётся;
//     2) если и в результате, и в слое по этому ключу ОБЪЕКТЫ (не массивы) — сливаем их так же, рекурсивно
//        ({ api: { url, timeoutMs } } + { api: { url: 'новый' } } даёт { api: { url: 'новый', timeoutMs } });
//     3) иначе значение слоя ЗАМЕНЯЕТ прежнее целиком: число, строка, true/false, null и МАССИВ
//        (массивы не склеиваются: ['a'] + ['b'] даёт ['b']); null — это осознанное «выключено», он перекрывает прежнее.
//   Исходные слои НЕ менять, и результат не должен делить с ними вложенные объекты и массивы (копировать вглубь).
//   Безопасность: ключи '__proto__', 'constructor' и 'prototype' игнорируются на любой глубине
//   (иначе вредный JSON из внешнего источника испортит прототип всех объектов — «загрязнение прототипа»).
function mergeConfig(...layers) {
  return null;
}
`,
  solution: MERGE_CODE,
  tests: String.raw`
const defaults = { api: { url: 'http://localhost:3000', timeoutMs: 5000 }, features: ['a'], debug: true, name: 'shop' };

it('слои накладываются: по умолчанию → окружение → секреты', () => {
  const prod = { api: { url: 'https://api.example.com' }, debug: false, features: ['b', 'c'] };
  const secrets = { api: { key: 'k-123' } };
  expect(mergeConfig(defaults, prod, secrets)).toEqual({
    api: { url: 'https://api.example.com', timeoutMs: 5000, key: 'k-123' },
    features: ['b', 'c'],
    debug: false,
    name: 'shop',
  });
});

it('нет слоёв — пустой объект; один слой — его копия; null и undefined пропускаются', () => {
  expect(mergeConfig()).toEqual({});
  expect(mergeConfig(null, undefined)).toEqual({});
  expect(mergeConfig(null, { a: 1 }, undefined, { b: 2 })).toEqual({ a: 1, b: 2 });
  const one = { a: { b: 1 } };
  const r = mergeConfig(one);
  expect(r).toEqual(one);
  expect(r).not.toBe(one);
});

it('поздний слой важнее раннего, порядок имеет значение', () => {
  expect(mergeConfig({ a: 1 }, { a: 2 }, { a: 3 }).a).toBe(3);
  expect(mergeConfig({ a: 3 }, { a: 2 }, { a: 1 }).a).toBe(1);
});

it('undefined пропускается и не стирает прежнее значение', () => {
  const r = mergeConfig({ a: 1, n: { x: 1 } }, { a: undefined, n: { x: undefined } });
  expect(r).toEqual({ a: 1, n: { x: 1 } });
});

it('false, 0 и пустая строка — настоящие значения: они заменяют прежние', () => {
  const r = mergeConfig({ a: true, b: 5, c: 'x' }, { a: false, b: 0, c: '' });
  expect(r).toEqual({ a: false, b: 0, c: '' });
});

it('null заменяет прежнее значение, в том числе целый объект', () => {
  expect(mergeConfig({ cache: { ttl: 60 } }, { cache: null })).toEqual({ cache: null });
  expect(mergeConfig({ a: 1 }, { a: null }, { b: 2 })).toEqual({ a: null, b: 2 });
});

it('массивы заменяются целиком, не склеиваются', () => {
  expect(mergeConfig({ list: [1, 2, 3] }, { list: [9] }).list).toEqual([9]);
  expect(mergeConfig({ list: [1, 2, 3] }, { list: [] }).list).toEqual([]);
  expect(mergeConfig({ list: [{ a: 1 }] }, { list: [{ b: 2 }] }).list).toEqual([{ b: 2 }]);
});

it('объект и не-объект заменяют друг друга в любую сторону', () => {
  expect(mergeConfig({ a: { x: 1 } }, { a: 5 })).toEqual({ a: 5 });
  expect(mergeConfig({ a: 5 }, { a: { x: 1 } })).toEqual({ a: { x: 1 } });
  expect(mergeConfig({ a: [1] }, { a: { x: 1 } })).toEqual({ a: { x: 1 } });
  expect(mergeConfig({ a: { x: 1 } }, { a: [1] })).toEqual({ a: [1] });
});

it('глубокое слияние на нескольких уровнях', () => {
  const r = mergeConfig({ a: { b: { c: 1, d: 2 }, e: 3 } }, { a: { b: { c: 10 } } }, { a: { b: { f: 4 }, g: 5 } });
  expect(r).toEqual({ a: { b: { c: 10, d: 2, f: 4 }, e: 3, g: 5 } });
});

it('исходные слои не меняются', () => {
  const l1 = { a: { b: 1 }, list: [1] };
  const l2 = { a: { c: 2 }, list: [2, 3] };
  const s1 = JSON.stringify(l1);
  const s2 = JSON.stringify(l2);
  mergeConfig(l1, l2);
  expect(JSON.stringify(l1)).toBe(s1);
  expect(JSON.stringify(l2)).toBe(s2);
});

it('результат не делит вложенные объекты и массивы со слоями', () => {
  const l1 = { a: { b: 1 }, list: [{ x: 1 }] };
  const l2 = { c: { d: 2 }, tags: ['t'] };
  const r = mergeConfig(l1, l2);
  r.a.b = 99;
  r.list[0].x = 99;
  r.list.push(5);
  r.c.d = 99;
  r.tags.push('u');
  expect(l1).toEqual({ a: { b: 1 }, list: [{ x: 1 }] });
  expect(l2).toEqual({ c: { d: 2 }, tags: ['t'] });
});

it('загрязнение прототипа: __proto__, constructor и prototype игнорируются', () => {
  const evil = JSON.parse('{"__proto__":{"admin":true},"nested":{"__proto__":{"deep":true}},"constructor":{"prototype":{"x":1}},"ok":1}');
  const r = mergeConfig({}, evil);
  expect({}.admin).toBe(undefined);
  expect({}.deep).toBe(undefined);
  expect(r.admin).toBe(undefined);
  expect(r.nested.deep).toBe(undefined);
  expect(Object.keys(r).sort()).toEqual(['nested', 'ok']);
  expect(r.ok).toBe(1);
  const r2 = mergeConfig(evil, { more: 1 });
  expect(Object.keys(r2).sort()).toEqual(['more', 'nested', 'ok']);
  expect({}.admin).toBe(undefined);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что значит «слой»', text: 'Каждый слой — частичное описание конфига. Слой окружения говорит только то, чем prod отличается от значений по умолчанию, секреты добавляют ключи. Мы идём слоями по порядку и накладываем каждый на накопленный результат.', code: 'let result = {};\nfor (const layer of layers) {\n  if (!isObj(layer)) continue;\n  result = mergeInto(result, layer);\n}' },
      { title: 'Объекты сливаем, остальное заменяем', text: 'Если по ключу и там и там объекты — рекурсивно сливаем. Иначе (число, строка, массив, `null`) значение слоя перекрывает прежнее целиком. Массивы не склеиваем: список из окружения — это новый полный список, а не «добавка».', code: 'if (isObj(value) && isObj(out[key])) out[key] = mergeInto(out[key], value);\nelse out[key] = clone(value);' },
      { title: 'undefined — «слой молчит»', text: '`undefined` пропускаем, а `null`, `false`, `0` и `\'\'` — нет: это осознанные значения. Разница важна: переменная окружения не задана (`undefined`) — оставляем значение по умолчанию; задана как «выключено» (`null`/`false`) — выключаем.' },
      { title: 'Копия вглубь', text: 'Вложенные объекты и массивы копируем (`clone`), иначе правка результата испортит слой, из которого он взят — типичная ошибка «общего состояния».' },
      { title: 'Защита ключей', text: 'JSON из внешнего источника может содержать ключ `__proto__`. Присваивание ему меняет прототип объекта, а рекурсивное слияние — прототип всех объектов. Поэтому три опасных имени пропускаем и при слиянии, и при копировании.', code: "const SKIP_KEYS = ['__proto__', 'constructor', 'prototype'];" },
    ],
    mistakes: [
      'Использовать `Object.assign` или `{ ...a, ...b }`: слияние поверхностное, вложенный `api` целиком заменяется, и `timeoutMs` пропадает.',
      'Склеивать массивы: список разрешённых адресов prod получает ещё и адреса dev.',
      'Проверять значение слоя через `if (value)`: `false`, `0` и `\'\'` теряются, и «выключить» нельзя.',
      'Класть в результат ссылку на вложенный объект слоя без копирования: правка результата меняет слой.',
      'Не фильтровать `__proto__`: конфиг из чужого JSON меняет поведение всего приложения.',
    ],
  },
  hints: ['Вспомогательные функции: `isObj` (объект, не массив, не `null`), `clone` (копия вглубь), `mergeInto(base, layer)` (одно наложение).', 'Для каждого ключа слоя: `undefined` — пропустить; оба объекта — рекурсивно; иначе — скопировать значение слоя.', 'Опасные ключи пропускайте и при слиянии, и в `clone`.'],
});

// ---------------------------------------------------------------------------
// 3. findSecrets (M)
// ---------------------------------------------------------------------------

const FIND_CODE = String.raw`
const ASSIGN = /(?:password|passwd|secret|token|api[_-]?key)["']?\s*[:=]\s*["']?([^\s"',;]+)/gi;

function isPlaceholder(value) {
  return (
    value.length < 8 ||
    /^[$<{%]/.test(value) ||
    /^(process\.env|import\.meta)/.test(value) ||
    value.includes('(')
  );
}

function findSecrets(text) {
  const found = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes('nosecret')) continue;
    let rule = null;
    if (/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(line)) rule = 'private-key';
    else if (/\bAKIA[0-9A-Z]{16}\b/.test(line)) rule = 'aws-access-key';
    else if (/\bgh[pousr]_[A-Za-z0-9]{36}\b/.test(line)) rule = 'github-token';
    else {
      for (const m of line.matchAll(ASSIGN)) {
        if (!isPlaceholder(m[1])) {
          rule = 'assignment';
          break;
        }
      }
    }
    if (rule) found.push({ line: i + 1, rule });
  }
  return found;
}
`;

export const findSecretsExercise = exercise({
  id: 'env-find-secrets',
  title: 'findSecrets: найти ключи в тексте до того, как они попадут в Git',
  level: 'M',
  starter: String.raw`
// Сканер секретов (такие запускают в pre-commit-хуке и в CI) читает текст файла и ищет в нём то, что похоже на ключи.
// Наша упрощённая версия ищет по четырём правилам.
//
// findSecrets(text) -> [{ line, rule }, ...]
//   text делим на строки (разделитель — \n или \r\n); line — НОМЕР строки, считая с 1.
//   На каждую строку — не больше одной находки, в порядке строк. Правила проверяются по очереди, срабатывает первое:
//     1) 'private-key'    — строка содержит -----BEGIN <что-то из заглавных букв и пробелов, может быть пусто> PRIVATE KEY-----
//                           (RSA PRIVATE KEY, OPENSSH PRIVATE KEY, просто PRIVATE KEY; а PUBLIC KEY — не секрет);
//     2) 'aws-access-key' — «AKIA» и ровно 16 символов из A–Z и 0–9, на границе слова (слева и справа не буква/цифра/подчёркивание);
//     3) 'github-token'   — «ghp_», «gho_», «ghu_», «ghs_» или «ghr_» и ровно 36 символов из латинских букв и цифр, тоже на границе слова;
//     4) 'assignment'     — присваивание: одно из слов password, passwd, secret, token, api_key (также api-key, apikey; регистр
//                           не важен), СРАЗУ за ним (можно закрывающая кавычка) двоеточие или «=», потом пробелы, возможно
//                           открывающая кавычка и значение. Значение — подряд идущие символы, кроме пробела, кавычек, запятой и «;».
//                           Значение считается НАСТОЯЩИМ, если оно не «заглушка»; заглушка — это значение, которое
//                             • короче 8 символов, или
//                             • начинается с $, <, { или % (подстановка: $DB_PASSWORD, <your-token>), или
//                             • начинается с process.env или import.meta (берётся из окружения), или
//                             • содержит «(» (вызов функции: getPassword()).
//                           Если в строке несколько присваиваний — достаточно одного настоящего.
//   Слово, за которым сразу идёт ещё что-то (maxTokens: 100000000, DB_PASSWORD_FILE=/run/secrets/db), присваиванием НЕ считается.
//   Исключение: строки, содержащие слово nosecret, пропускаются (так разработчик помечает «это не секрет, я проверил»).
function findSecrets(text) {
  return [];
}
`,
  solution: FIND_CODE,
  tests: String.raw`
const AWS = 'AKIAIOSFODNN7EXAMPLE';
const GH = 'ghp_' + 'a'.repeat(36);

it('чистый текст — пустой список', () => {
  expect(findSecrets('')).toEqual([]);
  expect(findSecrets('const x = 1;\nconsole.log(x);')).toEqual([]);
});

it('ключи AWS и GitHub находятся по форме', () => {
  const text = ['const region = "eu-west-1";', 'AWS_ACCESS_KEY_ID=' + AWS, 'x', 'deploy with ' + GH + ' now'].join('\n');
  expect(findSecrets(text)).toEqual([
    { line: 2, rule: 'aws-access-key' },
    { line: 4, rule: 'github-token' },
  ]);
});

it('границы формы: длина и префиксы', () => {
  expect(findSecrets('AKIAIOSFODNN7EXAMPL')).toEqual([]);
  expect(findSecrets('AKIAIOSFODNN7EXAMPLES')).toEqual([]);
  expect(findSecrets('xAKIAIOSFODNN7EXAMPLE')).toEqual([]);
  expect(findSecrets('AKIA' + 'a'.repeat(16))).toEqual([]);
  expect(findSecrets('ghp_' + 'a'.repeat(35))).toEqual([]);
  expect(findSecrets('ghp_' + 'a'.repeat(37))).toEqual([]);
  for (const p of ['ghp', 'gho', 'ghu', 'ghs', 'ghr']) expect(findSecrets(p + '_' + 'B1'.repeat(18))).toEqual([{ line: 1, rule: 'github-token' }]);
  expect(findSecrets('ghx_' + 'a'.repeat(36))).toEqual([]);
});

it('приватные ключи: RSA, OPENSSH, без типа; публичный — не секрет', () => {
  expect(findSecrets('-----BEGIN RSA PRIVATE KEY-----')).toEqual([{ line: 1, rule: 'private-key' }]);
  expect(findSecrets('a\n-----BEGIN OPENSSH PRIVATE KEY-----')).toEqual([{ line: 2, rule: 'private-key' }]);
  expect(findSecrets('-----BEGIN PRIVATE KEY-----')).toEqual([{ line: 1, rule: 'private-key' }]);
  expect(findSecrets('-----BEGIN PUBLIC KEY-----')).toEqual([]);
  expect(findSecrets('-----BEGIN CERTIFICATE-----')).toEqual([]);
});

it('присваивания: разные написания, JSON, YAML, кавычки', () => {
  const cases = [
    'DB_PASSWORD=hunter2hunter2',
    'password: "correct-horse-battery"',
    "const token = 'abcdef123456';",
    '{ "apiKey": "abcd1234efgh" }',
    'api_key = zxcvbnm123',
    'API-KEY: zxcvbnm123',
    'client_secret=0123456789abcdef',
    'passwd=Password1',
  ];
  for (const c of cases) expect(findSecrets(c)).toEqual([{ line: 1, rule: 'assignment' }]);
});

it('заглушки и подстановки — не секреты', () => {
  const cases = [
    'password: $DB_PASSWORD',
    'password: <your-password>',
    'token: {{ vault_token }}',
    'password: %DB_PASS%',
    'const token = process.env.API_TOKEN;',
    'token = import.meta.env.VITE_TOKEN',
    'const password = getPasswordFromVault();',
    'password: short',
    'secret=1234567',
    'token: ',
    'password:',
  ];
  for (const c of cases) expect(findSecrets(c)).toEqual([]);
});

it('значение ровно из 8 символов — настоящее, из 7 — нет', () => {
  expect(findSecrets('token=12345678')).toEqual([{ line: 1, rule: 'assignment' }]);
  expect(findSecrets('token=1234567')).toEqual([]);
});

it('слово должно быть непосредственно перед двоеточием или «=»', () => {
  expect(findSecrets('maxTokens: 100000000')).toEqual([]);
  expect(findSecrets('DB_PASSWORD_FILE=/run/secrets/db_password')).toEqual([]);
  expect(findSecrets('the password is hunter2hunter2')).toEqual([]);
});

it('в строке несколько присваиваний: достаточно одного настоящего', () => {
  expect(findSecrets('password: $X, token: abcdef123456')).toEqual([{ line: 1, rule: 'assignment' }]);
  expect(findSecrets('password: $X, token: $Y')).toEqual([]);
});

it('порядок правил: на строку одна находка, первое сработавшее', () => {
  expect(findSecrets('token=' + GH)).toEqual([{ line: 1, rule: 'github-token' }]);
  expect(findSecrets('password=' + AWS)).toEqual([{ line: 1, rule: 'aws-access-key' }]);
  expect(findSecrets('-----BEGIN RSA PRIVATE KEY----- ' + AWS)).toEqual([{ line: 1, rule: 'private-key' }]);
  expect(findSecrets(AWS + ' ' + GH)).toEqual([{ line: 1, rule: 'aws-access-key' }]);
});

it('nosecret пропускает строку целиком', () => {
  expect(findSecrets('password: abcdefgh1234 // nosecret: пример для документации')).toEqual([]);
  expect(findSecrets('x\n' + AWS + ' # nosecret\n' + AWS)).toEqual([{ line: 3, rule: 'aws-access-key' }]);
});

it('номера строк и перевод строки \\r\\n', () => {
  const text = 'a\r\nb\r\npassword=abcdefgh1234\r\n\r\ntoken: "abcdef123456"\r\n';
  expect(findSecrets(text)).toEqual([
    { line: 3, rule: 'assignment' },
    { line: 5, rule: 'assignment' },
  ]);
});

it('регистр слов в присваивании не важен', () => {
  expect(findSecrets('PASSWORD=abcdefgh1234')).toEqual([{ line: 1, rule: 'assignment' }]);
  expect(findSecrets('Api_Key: abcdefgh1234')).toEqual([{ line: 1, rule: 'assignment' }]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идём по строкам', text: 'Находка — это пара «номер строки + название правила», поэтому делим текст на строки (`\\r?\\n` понимает и Windows-переводы строки) и проверяем каждую. Номер — `i + 1`, потому что люди считают строки с единицы.', code: "const lines = text.split(/\\r?\\n/);\nfor (let i = 0; i < lines.length; i++) { /* ... */ }" },
      { title: 'Форма ключа — по шаблону', text: 'У ключей облака и GitHub известная форма: фиксированная приставка и фиксированная длина. Шаблон `\\bAKIA[0-9A-Z]{16}\\b` читается так: граница слова, «AKIA», шестнадцать заглавных букв или цифр, граница слова. Граница нужна, чтобы не ловить кусок длинного слова.' },
      { title: 'Присваивание', text: 'Ищем имя вроде `password`, сразу за ним (с необязательной кавычкой) `:` или `=`, затем значение. Заглушки (`$VAR`, `<token>`, `process.env…`, вызов функции, слишком короткое) отбрасываем: иначе сканер завалит разработчика ложными тревогами, и его отключат.', code: "const ASSIGN = /(?:password|passwd|secret|token|api[_-]?key)[\"']?\\s*[:=]\\s*[\"']?([^\\s\"',;]+)/gi;" },
      { title: 'Порядок и «одна находка на строку»', text: 'Правила идут по приоритету: сначала самые точные (по форме), потом общее присваивание. В цепочке `if / else if` сработает первое — и строка даст одну находку, а не две.' },
      { title: 'Пропуск', text: 'Строки со словом `nosecret` пропускаем целиком (`continue`): у настоящих сканеров это комментарий-разрешение вроде `gitleaks:allow`.' },
    ],
    mistakes: [
      'Не отбрасывать заглушки: `password: $DB_PASSWORD` — это как раз правильный способ, а сканер ругается на него.',
      'Считать строки с нуля: сообщение «строка 0» никому не поможет.',
      'Шаблон `AKIA.{16}` без границ и без ограничения символов: срабатывает на любое слово, куда эта приставка попала.',
      'Разрешать любые символы между словом и `=`: `maxTokens: 100000000` превращается в «секрет».',
      'Использовать глобальное регулярное выражение с `.test` в цикле: оно хранит позицию (`lastIndex`) и пропускает совпадения; для перебора есть `matchAll`.',
    ],
  },
  hints: ['Сначала три правила по форме (приватный ключ, AWS, GitHub), потом присваивание — через `if / else if`.', 'Для присваивания: `line.matchAll(регулярка_с_флагом_g)`, у каждого совпадения значение — в группе `m[1]`.', 'Заглушка — четыре признака из контракта; отдельная функция `isPlaceholder(value)` делает код читаемым.'],
});

// ---------------------------------------------------------------------------
// 4. createPromotion (S)
// ---------------------------------------------------------------------------

const PROMOTION_CODE = String.raw`
function createPromotion(options) {
  const envs = [...options.envs];
  const manual = new Set(options.manual || []);
  const authors = new Map();
  const current = {};
  const history = {};
  for (const env of envs) {
    current[env] = null;
    history[env] = [];
  }
  const checks = new Map();
  const approvals = new Map();
  const key = (env, artifact) => env + '|' + artifact;

  function needArtifact(artifact) {
    if (!authors.has(artifact)) throw new Error('unknown artifact');
  }
  function needEnv(env) {
    if (!envs.includes(env)) throw new Error('unknown env');
  }
  function deploy(env, artifact) {
    current[env] = artifact;
    history[env].push(artifact);
    checks.delete(key(env, artifact));
  }

  return {
    release(artifact, author) {
      if (authors.has(artifact)) throw new Error('already released');
      authors.set(artifact, author);
      deploy(envs[0], artifact);
    },
    report(artifact, env, ok) {
      needArtifact(artifact);
      needEnv(env);
      if (current[env] !== artifact) throw new Error('not deployed in ' + env);
      checks.set(key(env, artifact), ok === true);
    },
    approve(artifact, env, user) {
      needArtifact(artifact);
      needEnv(env);
      if (!manual.has(env)) throw new Error('no approval needed');
      if (user === authors.get(artifact)) throw new Error('author cannot approve');
      const k = key(env, artifact);
      if (!approvals.has(k)) approvals.set(k, new Set());
      approvals.get(k).add(user);
    },
    promote(artifact, env) {
      needArtifact(artifact);
      needEnv(env);
      const index = envs.indexOf(env);
      if (index === 0) throw new Error('use release');
      const prev = envs[index - 1];
      if (current[prev] !== artifact) throw new Error('not deployed in ' + prev);
      if (checks.get(key(prev, artifact)) !== true) throw new Error('not verified in ' + prev);
      if (current[env] === artifact) throw new Error('already deployed');
      if (manual.has(env)) {
        const given = approvals.get(key(env, artifact));
        if (!given || given.size === 0) throw new Error('approval required');
        approvals.delete(key(env, artifact));
      }
      deploy(env, artifact);
    },
    rollback(env) {
      needEnv(env);
      const list = history[env];
      if (list.length < 2) throw new Error('nothing to roll back');
      list.pop();
      current[env] = list[list.length - 1];
      return current[env];
    },
    state() {
      const h = {};
      for (const env of envs) h[env] = [...history[env]];
      return { current: { ...current }, history: h };
    },
  };
}
`;

export const createPromotionExercise = exercise({
  id: 'env-create-promotion',
  title: '🔧 createPromotion: один артефакт идёт dev → staging → prod',
  level: 'S',
  starter: String.raw`
// Мини-конвейер продвижения по окружениям. Идея «собрать один раз»: артефакт (готовая сборка) получает имя один раз
// и по цепочке окружений идёт ТЕМ ЖЕ самым; в следующее окружение он попадает, только если прошёл проверку в предыдущем,
// а в «ручное» (обычно prod) — ещё и после одобрения человеком, который не является автором.
//
// createPromotion({ envs, manual }) -> объект
//   envs   — окружения по порядку, например ['dev', 'staging', 'prod'];
//   manual — (необязательно) окружения, куда нужно одобрение, например ['prod'].
//
//   release(artifact, author)   новая сборка (artifact — строка-имя, author — кто автор) сразу выкладывается в ПЕРВОЕ окружение.
//                               Имя уже выпускали -> Error('already released').
//   report(artifact, env, ok)   результат проверки (smoke-теста) артефакта в окружении env; ok === true — прошла, иначе нет.
//                               Артефакт должен СЕЙЧАС стоять в env, иначе Error('not deployed in ' + env).
//                               Новая проверка заменяет прежнюю; свежая выкладка в env стирает прежний результат.
//   approve(artifact, env, user) одобрение выкладки artifact в env. env не в manual -> Error('no approval needed');
//                               user — автор артефакта -> Error('author cannot approve'). Одобрения разных людей копятся.
//   promote(artifact, env)      выложить artifact в env (не первое окружение). Проверки по порядку, первая сработавшая — ошибка:
//                                 неизвестный артефакт  Error('unknown artifact');  неизвестное окружение  Error('unknown env');
//                                 env — первое          Error('use release');
//                                 в предыдущем окружении сейчас стоит другой артефакт   Error('not deployed in ' + предыдущее);
//                                 в предыдущем не было успешной проверки (нет или false) Error('not verified in ' + предыдущее);
//                                 в env он уже стоит    Error('already deployed');
//                                 env в manual и нет ни одного одобрения   Error('approval required').
//                               Одобрения тратятся: после успешной выкладки в manual-окружение они стираются.
//   rollback(env)               вернуть в env предыдущий артефакт из его истории выкладок; вернуть его имя.
//                               Меньше двух выкладок -> Error('nothing to roll back'). Неизвестное окружение -> Error('unknown env').
//   state()                     { current: { env: артефакт или null, ... }, history: { env: [артефакты по порядку выкладок], ... } } —
//                               копии: изменение результата не влияет на конвейер.
//   Во всех методах, где есть и artifact, и env, сначала проверяется артефакт (unknown artifact), затем окружение (unknown env).
function createPromotion(options) {
  return {
    release() {},
    report() {},
    approve() {},
    promote() {},
    rollback() {
      return null;
    },
    state() {
      return {};
    },
  };
}
`,
  solution: PROMOTION_CODE,
  tests: String.raw`
const make = (manual = ['prod']) => createPromotion({ envs: ['dev', 'staging', 'prod'], manual });
const msg = (fn) => {
  try {
    fn();
  } catch (e) {
    return e.message;
  }
  return null;
};

it('release выкладывает в первое окружение', () => {
  const p = make();
  p.release('app-1', 'alice');
  expect(p.state()).toEqual({
    current: { dev: 'app-1', staging: null, prod: null },
    history: { dev: ['app-1'], staging: [], prod: [] },
  });
});

it('полный путь: проверка, продвижение, одобрение не автором', () => {
  const p = make();
  p.release('app-1', 'alice');
  p.report('app-1', 'dev', true);
  p.promote('app-1', 'staging');
  p.report('app-1', 'staging', true);
  p.approve('app-1', 'prod', 'bob');
  p.promote('app-1', 'prod');
  expect(p.state().current).toEqual({ dev: 'app-1', staging: 'app-1', prod: 'app-1' });
  expect(p.state().history.prod).toEqual(['app-1']);
});

it('без успешной проверки продвигать нельзя: нет результата и ok = false', () => {
  const p = make();
  p.release('app-1', 'a');
  expect(msg(() => p.promote('app-1', 'staging'))).toBe('not verified in dev');
  p.report('app-1', 'dev', false);
  expect(msg(() => p.promote('app-1', 'staging'))).toBe('not verified in dev');
  p.report('app-1', 'dev', 'yes');
  expect(msg(() => p.promote('app-1', 'staging'))).toBe('not verified in dev');
  p.report('app-1', 'dev', true);
  p.promote('app-1', 'staging');
  expect(p.state().current.staging).toBe('app-1');
});

it('новая проверка заменяет прежнюю', () => {
  const p = make();
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  p.report('app-1', 'dev', false);
  expect(msg(() => p.promote('app-1', 'staging'))).toBe('not verified in dev');
});

it('нельзя перепрыгнуть окружение', () => {
  const p = make();
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  expect(msg(() => p.promote('app-1', 'prod'))).toBe('not deployed in staging');
  p.promote('app-1', 'staging');
  expect(msg(() => p.promote('app-1', 'prod'))).toBe('not verified in staging');
});

it('в manual-окружение нужно одобрение, автор одобрить не может', () => {
  const p = make();
  p.release('app-1', 'alice');
  p.report('app-1', 'dev', true);
  p.promote('app-1', 'staging');
  p.report('app-1', 'staging', true);
  expect(msg(() => p.promote('app-1', 'prod'))).toBe('approval required');
  expect(msg(() => p.approve('app-1', 'prod', 'alice'))).toBe('author cannot approve');
  expect(msg(() => p.promote('app-1', 'prod'))).toBe('approval required');
  p.approve('app-1', 'prod', 'bob');
  p.approve('app-1', 'prod', 'bob');
  p.promote('app-1', 'prod');
  expect(p.state().current.prod).toBe('app-1');
});

it('approve для не-manual окружения — ошибка', () => {
  const p = make();
  p.release('app-1', 'a');
  expect(msg(() => p.approve('app-1', 'staging', 'bob'))).toBe('no approval needed');
  expect(msg(() => p.approve('app-1', 'dev', 'bob'))).toBe('no approval needed');
});

it('manual по умолчанию пуст: без него одобрение не нужно', () => {
  const p = createPromotion({ envs: ['dev', 'prod'] });
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  p.promote('app-1', 'prod');
  expect(p.state().current.prod).toBe('app-1');
});

it('одобрение тратится: после отката в prod нужно новое', () => {
  const p = make();
  const ship = (name, author) => {
    p.release(name, author);
    p.report(name, 'dev', true);
    p.promote(name, 'staging');
    p.report(name, 'staging', true);
    p.approve(name, 'prod', 'boss');
    p.promote(name, 'prod');
  };
  ship('app-1', 'a');
  ship('app-2', 'a');
  expect(p.rollback('prod')).toBe('app-1');
  p.report('app-2', 'staging', true);
  expect(msg(() => p.promote('app-2', 'prod'))).toBe('approval required');
  p.approve('app-2', 'prod', 'boss');
  p.promote('app-2', 'prod');
  expect(p.state().history.prod).toEqual(['app-1', 'app-2']);
});

it('повторная выкладка и первое окружение', () => {
  const p = make();
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  p.promote('app-1', 'staging');
  expect(msg(() => p.promote('app-1', 'staging'))).toBe('already deployed');
  expect(msg(() => p.promote('app-1', 'dev'))).toBe('use release');
  expect(msg(() => p.release('app-1', 'b'))).toBe('already released');
});

it('когда в предыдущем окружении уже другой артефакт, старый продвигать нельзя', () => {
  const p = make();
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  p.release('app-2', 'a');
  expect(msg(() => p.promote('app-1', 'staging'))).toBe('not deployed in dev');
  expect(p.state().current.dev).toBe('app-2');
  expect(p.state().history.dev).toEqual(['app-1', 'app-2']);
});

it('report: артефакт должен стоять в этом окружении', () => {
  const p = make();
  p.release('app-1', 'a');
  expect(msg(() => p.report('app-1', 'staging', true))).toBe('not deployed in staging');
  p.release('app-2', 'a');
  expect(msg(() => p.report('app-1', 'dev', true))).toBe('not deployed in dev');
});

it('rollback возвращает предыдущий артефакт, не стирая проверку у него', () => {
  const p = make();
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  p.promote('app-1', 'staging');
  p.release('app-2', 'a');
  p.report('app-2', 'dev', true);
  p.promote('app-2', 'staging');
  expect(p.state().history.staging).toEqual(['app-1', 'app-2']);
  expect(p.rollback('staging')).toBe('app-1');
  expect(p.state().current.staging).toBe('app-1');
  expect(p.state().history.staging).toEqual(['app-1']);
  expect(msg(() => p.rollback('staging'))).toBe('nothing to roll back');
  expect(msg(() => p.rollback('prod'))).toBe('nothing to roll back');
});

it('после отката окружения проверка у вернувшегося артефакта сохраняется', () => {
  const p = make();
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  p.release('app-2', 'a');
  p.report('app-2', 'dev', true);
  expect(p.rollback('dev')).toBe('app-1');
  p.promote('app-1', 'staging');
  expect(p.state().current.staging).toBe('app-1');
});

it('повторная выкладка того же артефакта после отката стирает его проверку', () => {
  const p = make();
  p.release('app-1', 'a');
  p.report('app-1', 'dev', true);
  p.promote('app-1', 'staging');
  p.release('app-2', 'a');
  p.report('app-2', 'dev', true);
  p.promote('app-2', 'staging');
  p.report('app-2', 'staging', true);
  p.rollback('staging');
  p.report('app-2', 'dev', true);
  p.promote('app-2', 'staging');
  expect(msg(() => p.approve('app-2', 'prod', 'x'))).toBe(null);
  expect(msg(() => p.promote('app-2', 'prod'))).toBe('not verified in staging');
});

it('порядок проверок: сначала артефакт, потом окружение', () => {
  const p = make();
  p.release('app-1', 'a');
  expect(msg(() => p.promote('nope', 'nowhere'))).toBe('unknown artifact');
  expect(msg(() => p.promote('app-1', 'nowhere'))).toBe('unknown env');
  expect(msg(() => p.report('nope', 'nowhere', true))).toBe('unknown artifact');
  expect(msg(() => p.report('app-1', 'nowhere', true))).toBe('unknown env');
  expect(msg(() => p.approve('nope', 'nowhere', 'x'))).toBe('unknown artifact');
  expect(msg(() => p.approve('app-1', 'nowhere', 'x'))).toBe('unknown env');
  expect(msg(() => p.rollback('nowhere'))).toBe('unknown env');
});

it('ошибка не меняет состояние', () => {
  const p = make();
  p.release('app-1', 'a');
  const before = JSON.stringify(p.state());
  msg(() => p.promote('app-1', 'staging'));
  msg(() => p.promote('app-1', 'prod'));
  msg(() => p.rollback('dev'));
  expect(JSON.stringify(p.state())).toBe(before);
});

it('state возвращает копию, конвейеры независимы', () => {
  const p = make();
  const q = make();
  p.release('app-1', 'a');
  const s = p.state();
  s.history.dev.push('hack');
  s.current.dev = 'hack';
  expect(p.state().current.dev).toBe('app-1');
  expect(p.state().history.dev).toEqual(['app-1']);
  expect(q.state().current.dev).toBe(null);
});

it('другие названия окружений и их число', () => {
  const p = createPromotion({ envs: ['qa', 'preprod', 'live', 'eu-live'], manual: ['live', 'eu-live'] });
  p.release('x', 'a');
  p.report('x', 'qa', true);
  p.promote('x', 'preprod');
  p.report('x', 'preprod', true);
  p.approve('x', 'live', 'b');
  p.promote('x', 'live');
  expect(msg(() => p.promote('x', 'eu-live'))).toBe('not verified in live');
  p.report('x', 'live', true);
  expect(msg(() => p.promote('x', 'eu-live'))).toBe('approval required');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранит конвейер', text: 'Для каждого окружения — текущий артефакт и список выкладок (история). Кроме того: автор каждого артефакта, результаты проверок по паре «окружение + артефакт», одобрения по той же паре. Пары кладём в `Map` с ключом `env + \'|\' + artifact`.', code: "const key = (env, artifact) => env + '|' + artifact;\nconst checks = new Map();      // key -> true | false\nconst approvals = new Map();   // key -> Set(людей)" },
      { title: 'Одна функция выкладки', text: 'И `release`, и `promote` в итоге делают одно: ставят артефакт в окружение, дописывают историю и стирают старый результат проверки (новая выкладка — новая проверка). Выносим это в `deploy(env, artifact)`.', code: 'current[env] = artifact;\nhistory[env].push(artifact);\nchecks.delete(key(env, artifact));' },
      { title: 'Проверки promote по порядку', text: 'Порядок — часть контракта: сначала «артефакт известен», «окружение известно», потом «это не первое окружение», «артефакт стоит в предыдущем», «там прошла проверка», «ещё не стоит здесь», и только для ручного окружения — «есть одобрение». Пишем цепочкой `if (...) throw`.' },
      { title: 'Одобрение тратится', text: 'Одобрение относится к одной выкладке. Если оставить его после выкладки, то после отката и повторного продвижения в prod артефакт уйдёт без нового согласия человека. Поэтому после успешной выкладки в ручное окружение стираем одобрения.', code: 'approvals.delete(key(env, artifact));' },
      { title: 'Откат и состояние', text: 'Откат — это `pop()` из истории: текущим становится предыдущий. Результаты его проверок не трогаем: он уже стоял в этом окружении и был проверен. `state()` возвращает копии (`{ ...current }`, `[...history[env]]`).' },
    ],
    mistakes: [
      'Хранить одобрение «на артефакт вообще», а не «на выкладку в окружение»: одобренное для staging окажется одобренным для prod.',
      'Не стирать результат проверки при новой выкладке: старый «успех» разрешит продвинуть то, что в этом окружении ещё не проверялось.',
      'Разрешать автору одобрять собственную выкладку: правило «двух пар глаз» теряет смысл.',
      'Класть откатываемый артефакт обратно в историю: два отката подряд будут бесконечно переключать две версии.',
      'Менять состояние до проверок: при ошибке половина действия уже сделана.',
    ],
  },
  hints: ['Состояние: `current` и `history` по окружениям (объекты с ключами из `envs`), `authors` (Map), `checks` (Map), `approvals` (Map множеств).', 'Выкладка — одна внутренняя функция `deploy(env, artifact)`; ошибки бросайте ДО неё.', 'В `promote` проверки идут в порядке из описания; одобрение проверяйте последним и только для `manual`.', '`state()` собирайте заново, чтобы не отдавать внутренние массивы.'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const rebuildPerEnvQuiz = quiz({
  id: 'env-rebuild-per-env-quiz',
  level: 'M',
  question:
    'Команда собирает фронтенд заново для каждого окружения: для staging — с адресом `https://api.staging.example.com`, для prod — с `https://api.example.com`, подставляя адрес при сборке. Версия прошла все проверки на staging, её выложили в prod, и там сломалась авторизация. Что не так в процессе и что менять?',
  options: [
    {
      text: 'В prod ушёл не тот файл, который проверяли на staging: адрес зашит в сборку, поэтому это другая сборка. Нужно собирать один раз и класть конфиг рядом (runtime-конфиг, как в 26/06) или подставлять при старте; тогда на staging проверяется ровно тот артефакт, который уйдёт в prod, а различаются только настройки.',
      correct: true,
      explain: 'Проверка имеет смысл, когда проверяется то, что выкладывают. Две сборки одного коммита могут отличаться не только адресом: другая версия пакета, другое время сборки, другие переменные. Артефакт собирается один раз, а различия окружений — это конфиг, который накладывается на него снаружи.',
    },
    { text: 'Нужно проверять ещё и на prod перед выкладкой, пересобрав артефакт в третий раз.', explain: 'Третья сборка — ещё одна непроверенная версия. Проблема не в количестве проверок, а в том, что проверяют не тот файл, который выкладывают.' },
    { text: 'Нужно хранить адрес API прямо в коде и менять его вручную перед выкладкой.', explain: 'Ручная правка кода перед выкладкой не воспроизводится и не проверяется — это тот же источник ошибок, только вручную.' },
    { text: 'Ничего менять не нужно: авторизация сломалась случайно.', explain: 'Адрес API, зашитый при сборке, — типичная причина «на staging работало, в prod нет»: другой адрес, другие настройки cookie и CORS (правила, каким сайтам браузер разрешает обращаться к API).' },
  ],
});

export const leakedSecretQuiz = quiz({
  id: 'env-leaked-secret-quiz',
  level: 'S',
  question:
    'Разработчик закоммитил файл `.env` с рабочим ключом доступа к облаку и запушил. Через минуту заметил, удалил файл следующим коммитом и запушил снова: «в последней версии файла уже нет». Что на самом деле нужно сделать и в каком порядке?',
  options: [
    {
      text: 'Сначала немедленно отозвать (revoke) ключ и выпустить новый: он уже был публичен, а удаление файла не убирает его из истории, форков, локальных копий коллег и кэшей. Затем проверить журнал использования старого ключа за это время, заменить ключ в хранилище секретов, и только после этого при желании вычистить историю (она не заменяет отзыв ключа). Добавить сканер секретов в pre-commit и CI.',
      correct: true,
      explain: 'Правило: утёкший секрет считается скомпрометированным навсегда. Чистка истории — гигиена, а не защита: боты сканируют новые коммиты за секунды, а копии репозитория уже существуют. Поэтому порядок — отозвать, заменить, проверить следы, затем (по желанию) почистить и добавить защиту.',
    },
    { text: 'Ничего: в последнем коммите файла нет, значит секрет не виден.', explain: 'История Git хранит все коммиты. Достаточно `git show` или `git log -p`, чтобы достать старую версию файла.' },
    { text: 'Переписать историю (`git filter-repo`, `git push --force`) и считать вопрос закрытым.', explain: 'Переписывание истории не убирает копии: клоны, форки, кэши хостинга и уведомления остаются. Ключ нужно отозвать в любом случае, а чистка — дополнительная мера.' },
    { text: 'Сделать репозиторий приватным.', explain: 'Ключ уже мог прочитать любой, кто успел клонировать. Приватность репозитория — правильная привычка, но не заменяет отзыв ключа.' },
  ],
});

export const oidcQuiz = quiz({
  id: 'env-oidc-quiz',
  level: 'M',
  question:
    'Для выкладки в облако в секретах репозитория лежит постоянный ключ доступа, ему уже два года. Что даёт переход на OIDC (когда облако доверяет подписанному токену запуска CI, а не хранимому ключу)?',
  options: [
    {
      text: 'Постоянного ключа больше нет: каждый запуск получает временный токен на несколько минут, привязанный к репозиторию, ветке или окружению (облако проверяет эти поля). Украсть из репозитория нечего, а запуск из чужой ветки или форка просто не получит прав.',
      correct: true,
      explain: 'OIDC превращает «секрет, который надо хранить и менять» в «подтверждение личности запуска». Токен живёт минуты, а условия доверия (`repo:компания/сайт:environment:production`) записаны на стороне облака — менять ключи по расписанию не нужно.',
    },
    { text: 'Ключ становится зашифрованным, поэтому его нельзя прочитать из логов.', explain: 'Секреты GitHub и так зашифрованы и маскируются. Суть OIDC в другом: постоянного ключа нет вообще.' },
    { text: 'Токен можно один раз выпустить и положить в код: он живёт вечно.', explain: 'Наоборот: токен OIDC живёт минуты и не хранится нигде.' },
    { text: 'Ротация ключей становится быстрее, потому что ключ меняют кнопкой.', explain: 'Ротировать нечего: нет постоянного ключа. Это и есть выигрыш.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const leakLab = lab({
  id: 'env-leaked-secret-lab',
  samplesFromDocs: true,
  title: 'Секрет в истории Git: удалил файл — а ключ остался',
  level: 'M',
  goal: 'Своими руками увидеть, что удаление файла с секретом следующим коммитом ничего не прячет: ключ по-прежнему лежит в предыдущем коммите, его находят `git log -S`, `git show` и поиск по всей истории. Понять, почему первое действие при утечке — отозвать ключ, а не чистить историю.',
  requires: ['Git 2.28+ (флаг `-b` в `git init`)'],
  steps: [
    {
      title: 'Репозиторий и «случайный» коммит',
      text: 'Создаём временный репозиторий и кладём в него файл `.env` с ключом. Ключ — **учебный**: `AKIAIOSFODNN7EXAMPLE` — пример из документации AWS, он никуда не подходит. Сам формат настоящий: `AKIA` и 16 символов — по такому шаблону сканеры секретов и находят ключи AWS (как в задаче `findSecrets`).',
      commands: `
mkdir leak-lab && cd leak-lab
git init -q -b main
git config user.email you@example.com
git config user.name you
printf 'AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE\\nAPI_URL=https://api.example.com\\n' > .env
git add .env
git commit -qm 'add config'
git log --oneline
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод `git log --oneline`:',
        rules: [{ re: '^[0-9a-f]{7,}\\s+add config\\s*$', fail: 'Должна быть одна строка с хешем и сообщением «add config». Проверь, что коммит сделан в папке `leak-lab`.' }],
        reject: [{ re: 'fatal|not a git repository', fail: 'Git не нашёл репозиторий: выполни команды из папки `leak-lab`.' }],
        sample: `d4739f5 add config`,
      },
      hints: ['Если `git init -b main` не знает флага — Git старше 2.28: выполни `git init -q`, затем `git branch -m main`.'],
    },
    {
      title: '«Исправляем»: удаляем файл',
      text: 'Заметили ошибку и удалили файл новым коммитом. В рабочей папке `.env` больше нет. Команда `git log -S строка` показывает коммиты, в которых **количество вхождений строки изменилось**: файл был добавлен, потом удалён — значит, оба коммита.',
      commands: `
git rm -q .env
git commit -qm 'remove .env'
ls -a
git log --oneline -S AKIAIOSFODNN7EXAMPLE
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух последних команд (`ls -a` и `git log`):',
        rules: [
          { re: 'remove \\.env', fail: 'Ожидается коммит «remove .env» в выводе `git log -S`. Проверь, что `git rm` и `git commit` выполнились.' },
          { re: 'add config', fail: 'В выводе `git log -S` должен быть и коммит «add config»: ключ по-прежнему лежит в нём. Проверь, что строка ключа введена без опечаток.' },
        ],
        reject: [{ re: '^\\.env\\s*$', fail: 'Файл `.env` ещё в рабочей папке: команда `git rm` не выполнилась.' }],
        sample: `.
..
.git
45cb02f remove .env
d4739f5 add config`,
      },
    },
    {
      title: 'Достаём ключ из «удалённого» файла',
      text: 'Любой, у кого есть копия репозитория, делает то же самое. `git rev-list --all` перечисляет все коммиты всех веток, а `git grep` ищет шаблон ключа AWS в каждом из них — так работают сканеры истории. Строка в выводе начинается с хеша коммита, затем путь файла, номер строки и сама строка.',
      commands: `
git grep -nE 'AKIA[0-9A-Z]{16}' $(git rev-list --all)
git show HEAD~1:.env
`,
      expected: 'Первая команда находит ключ в старом коммите; вторая печатает старую версию файла целиком.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: ':\\.env:1:AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE', fail: 'Ожидается строка вида «<хеш>:.env:1:AWS_ACCESS_KEY_ID=AKIA…» от `git grep`. Если вывода нет — ключ не попал в историю: повтори шаг 1.' },
          { re: '^API_URL=https://api\\.example\\.com\\s*$', fail: 'Вторая команда (`git show HEAD~1:.env`) должна напечатать обе строки файла, в том числе `API_URL=…`.' },
        ],
        reject: [{ re: 'fatal', fail: 'Git сообщил об ошибке. Для `HEAD~1` нужны два коммита: убедись, что шаг 2 выполнен.' }],
        sample: `d4739f54c966b555d1f35bf955e35f0f50b1a9bc:.env:1:AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
API_URL=https://api.example.com`,
      },
    },
    {
      title: 'Что делать первым',
      text: 'Теперь представь, что ключ настоящий, а репозиторий уже отправлен на сервер.',
      check: {
        type: 'question',
        question: 'Какое действие в этой ситуации идёт первым?',
        options: [
          { text: 'Отозвать (revoke) ключ у провайдера и выпустить новый: ключ уже скомпрометирован, а всё остальное — после.', correct: true, explain: 'Копии репозитория могут быть где угодно: клоны, форки, кэши, письма с уведомлениями. Пока ключ действует, им могут пользоваться. Чистка истории — вторая, необязательная мера.' },
          { text: 'Переписать историю (`git filter-repo`) и принудительно запушить.', explain: 'Переписанная история не уничтожает уже сделанные копии. Это можно делать, но после отзыва ключа.' },
          { text: 'Добавить `.env` в `.gitignore`.', explain: '`.gitignore` защищает от будущих ошибок, но не убирает то, что уже попало в историю. Полезная мера — следом, не первая.' },
        ],
      },
    },
  ],
  cleanup: `cd .. && rm -rf leak-lab`,
});
