import { exercise, quiz } from '../../src/data/types';

export const cjsEsmQuiz = quiz({
  id: 'node-cjs-esm-quiz',
  level: 'M',
  question: 'Какие утверждения о CommonJS и ES-модулях в Node верны? (несколько ответов)',
  options: [
    { text: '`require` выполняется синхронно и кэширует модуль по абсолютному пути файла', correct: true, explain: 'Первый `require` выполняет файл, результат кладётся в `require.cache`. Повторные вызовы возвращают тот же объект `module.exports`, а код модуля второй раз не запускается.' },
    { text: 'Импорты ESM — «живые привязки»: если модуль изменит экспортируемую переменную, импортёр увидит новое значение', correct: true, explain: 'ESM экспортирует **привязку** к переменной, а не копию значения. В CommonJS `const { count } = require(...)` копирует значение в момент вызова.' },
    { text: 'В ES-модулях можно пользоваться `__dirname` и `require`, как в CommonJS', explain: 'В ESM этих переменных нет: используйте `import.meta.url` (или `import.meta.dirname` в новых версиях) и `createRequire` из `node:module`.' },
    { text: 'В ES-модулях верхнего уровня можно писать `await`', correct: true, explain: 'Top-level await поддерживается в ESM; модуль, который его использует, становится асинхронным, и импортирующие его модули ждут завершения. В CommonJS это невозможно.' },
  ],
});

export const cycleQuiz = quiz({
  id: 'node-cycle-quiz',
  level: 'M',
  question: 'Запускаем `node main.js`, где `main.js` делает `require("./a")`. Что выведется?',
  code: `// a.js
exports.loaded = false;
const b = require('./b');
console.log('в a: b.done =', b.done);
exports.loaded = true;

// b.js
const a = require('./a');
console.log('в b: a.loaded =', a.loaded);
exports.done = true;`,
  options: [
    { text: '«в b: a.loaded = false», затем «в a: b.done = true»', correct: true, explain: 'При `require("./a")` из `b` модуль `a` уже в кэше, но не дописан: `b` получает текущие (частичные) `exports` с `loaded = false`. Бесконечной рекурсии нет. Когда `b` завершается, `a` продолжает и видит `done = true`.' },
    { text: '«в a: b.done = true», затем «в b: a.loaded = true»', explain: 'Так было бы без цикла, но здесь `b` выполняется в середине `a`, поэтому печатает первым. К этому моменту `a.loaded` ещё `false`.' },
    { text: 'Бесконечная рекурсия и переполнение стека', explain: 'Нет: `module` кладётся в кэш **до** выполнения кода, поэтому повторный `require("./a")` вернёт закэшированные частичные `exports`, а не запустит файл заново.' },
    { text: 'Ошибка «Cannot access before initialization»', explain: 'Это поведение ESM с `let`/`const`. В CommonJS циклическая зависимость не падает, а возвращает частично заполненные `exports`.' },
  ],
});

export const parseEnv = exercise({
  id: 'node-parse-env',
  title: 'Парсер .env',
  level: 'J',
  starter: `
// parseEnv(text) -> объект { КЛЮЧ: 'значение' } (все значения — строки).
// Правила:
//   - строки разделяются \\n или \\r\\n; пустые строки и строки, начинающиеся с #, пропускаются;
//   - необязательный префикс "export " отбрасывается;
//   - формат КЛЮЧ=значение, разделитель — первый знак =; ключ и значение обрезаются по краям;
//   - ключ: буквы, цифры, _ , не начинается с цифры; строки с другим ключом или без = пропускаются;
//   - значение в двойных кавычках: кавычки снимаются, последовательность \\n (обратная косая и n) становится переводом строки;
//   - значение в одинарных кавычках: кавычки снимаются, ничего не интерпретируется;
//     всё после закрывающей кавычки игнорируется, # внутри кавычек — обычный символ;
//   - значение без кавычек: комментарий " #..." (пробел перед #) отбрасывается, a#b остаётся как есть;
//   - повторный ключ перезаписывает предыдущий.
function parseEnv(text) {
  return null;
}
`,
  solution: `
function parseEnv(text) {
  const BACKSLASH = String.fromCharCode(92);
  const NL = String.fromCharCode(10);
  const result = {};
  for (const raw of text.split(/\\r?\\n/)) {
    let line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    if (line.startsWith('export ')) line = line.slice(7).trim();
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) continue;
    let value = line.slice(eq + 1).trim();
    const quote = value[0];
    if (quote === '"' || quote === "'") {
      const end = value.indexOf(quote, 1);
      if (end !== -1) {
        value = value.slice(1, end);
        if (quote === '"') value = value.split(BACKSLASH + 'n').join(NL);
      }
    } else {
      const comment = value.search(/\\s#/);
      if (comment !== -1) value = value.slice(0, comment).trimEnd();
    }
    result[key] = value;
  }
  return result;
}
`,
  tests: `
const NL = String.fromCharCode(10);
const BS = String.fromCharCode(92);
const env = (...lines) => parseEnv(lines.join(NL));

it('разбирает пары и обрезает пробелы', () => {
  expect(env('PORT=3000', '  HOST = localhost  ')).toEqual({ PORT: '3000', HOST: 'localhost' });
});

it('пропускает пустые строки и комментарии', () => {
  expect(env('# конфиг', '', 'A=1', '   # ещё комментарий', 'B=2')).toEqual({ A: '1', B: '2' });
});

it('поддерживает префикс export', () => {
  expect(env('export TOKEN=abc', 'export  MODE=dev')).toEqual({ TOKEN: 'abc', MODE: 'dev' });
});

it('разделяет по первому знаку =', () => {
  expect(env('URL=https://x.io/?a=b&c=d')).toEqual({ URL: 'https://x.io/?a=b&c=d' });
});

it('пустое значение — пустая строка', () => {
  expect(env('EMPTY=', 'SPACES=   ')).toEqual({ EMPTY: '', SPACES: '' });
});

it('двойные кавычки: пробелы, # и перенос строки', () => {
  expect(env('A="  два  пробела "', 'B="цвет #fff"', 'C="a' + BS + 'nb"')).toEqual({
    A: '  два  пробела ',
    B: 'цвет #fff',
    C: 'a' + NL + 'b',
  });
});

it('одинарные кавычки ничего не интерпретируют', () => {
  expect(env("A='x" + BS + "ny'", "B='#не комментарий'")).toEqual({ A: 'x' + BS + 'ny', B: '#не комментарий' });
});

it('текст после закрывающей кавычки игнорируется', () => {
  expect(env('A="value" # комментарий', "B='v' хвост")).toEqual({ A: 'value', B: 'v' });
});

it('комментарий без кавычек отделяется пробелом перед #', () => {
  expect(env('A=1 # заметка', 'B=a#b', 'C=ok   #   x')).toEqual({ A: '1', B: 'a#b', C: 'ok' });
});

it('пропускает строки с некорректным ключом или без =', () => {
  expect(env('1BAD=x', '=x', 'no-equals', 'a-b=1', 'OK_1=y')).toEqual({ OK_1: 'y' });
});

it('поздние значения перезаписывают ранние, CRLF поддерживается', () => {
  expect(parseEnv('A=1' + String.fromCharCode(13) + NL + 'A=2' + String.fromCharCode(13) + NL + 'B=3')).toEqual({ A: '2', B: '3' });
});

it('все значения — строки', () => {
  const r = env('N=42', 'F=true');
  expect(typeof r.N).toBe('string');
  expect(r.F).toBe('true');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем .env', text: 'Настройки окружения (порты, адреса БД, ключи) не должны жить в коде. Приложение читает их из `process.env`, а файл `.env` — удобный способ задать их локально. Пакет `dotenv` и флаг `--env-file` в Node делают ровно этот разбор.' },
      { title: 'Построчный разбор', text: 'Режем текст по переводам строк (`\\r?\\n` — и для Windows тоже), отбрасываем пустые и закомментированные строки. Опциональный `export ` убираем, чтобы тот же файл можно было подключить в shell.', code: `if (!line || line.startsWith('#')) continue;` },
      { title: 'Ключ и значение', text: 'Делим по **первому** `=`: значение вполне может содержать свои `=` (например, URL с параметрами). Ключ проверяем регулярным выражением, чтобы мусорные строки не попадали в результат.', code: `const eq = line.indexOf('=');\nif (eq < 1) continue;` },
      { title: 'Кавычки и комментарии', text: 'Если значение начинается с кавычки, ищем закрывающую и берём то, что между ними — `#` внутри кавычек остаётся текстом, хвост после закрывающей кавычки отбрасывается. Без кавычек комментарием считается ` #` (с пробелом), чтобы `a#b` не обрезался. В двойных кавычках `\\n` превращаем в настоящий перенос.' },
    ],
    mistakes: [
      'Делить строку по `split("=")`: значения со знаком `=` ломаются.',
      'Вырезать `#...` из всех значений: пароли и цвета теряют хвост.',
      'Возвращать числа и булевы значения: в `process.env` всегда строки, приведение — дело приложения.',
      'Игнорировать `\\r` в конце строки на Windows: значения получают невидимый символ.',
    ],
  },
  hints: [
    'Разбей текст на строки и обработай каждую отдельно: обрезка, пропуск пустых и комментариев.',
    'Для разделения используй `indexOf("=")`, а не `split`.',
    'Сначала проверь, начинается ли значение с кавычки; только если нет, ищи комментарий (`/\\s#/`).',
  ],
});

export const pathModel = exercise({
  id: 'node-path-model',
  title: 'path: normalize и resolve',
  level: 'M',
  starter: `
// Модель модуля path (posix).
//
// normalizePath(p): схлопывает "." , ".." и повторяющиеся "/".
//   - абсолютный путь остаётся абсолютным; ".." выше корня игнорируется;
//   - относительный путь сохраняет ведущие ".."; пустой результат — ".";
//   - завершающий "/" отбрасывается (кроме корня "/").
//
// resolvePath(cwd, ...segments): как path.resolve — идёт по сегментам справа налево, пока не
//   соберётся абсолютный путь; если не собрался, в начало добавляется cwd.
//   Пустые сегменты пропускаются. Результат нормализован.
function normalizePath(p) {
  return '';
}

function resolvePath(cwd, ...segments) {
  return '';
}
`,
  solution: `
function normalizePath(p) {
  const abs = p.startsWith('/');
  const out = [];
  for (const part of p.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (out.length && out[out.length - 1] !== '..') out.pop();
      else if (!abs) out.push('..');
    } else {
      out.push(part);
    }
  }
  const joined = out.join('/');
  if (abs) return '/' + joined;
  return joined || '.';
}

function resolvePath(cwd, ...segments) {
  let resolved = '';
  for (let i = segments.length - 1; i >= 0 && !resolved.startsWith('/'); i--) {
    if (!segments[i]) continue;
    resolved = resolved ? segments[i] + '/' + resolved : segments[i];
  }
  if (!resolved.startsWith('/')) resolved = cwd + '/' + resolved;
  return normalizePath(resolved);
}
`,
  tests: `
it('normalize: схлопывает . и повторные слеши', () => {
  expect(normalizePath('/a//b/./c')).toBe('/a/b/c');
  expect(normalizePath('a/./b')).toBe('a/b');
});

it('normalize: .. поднимается на уровень выше', () => {
  expect(normalizePath('/a/b/../c')).toBe('/a/c');
  expect(normalizePath('a/b/../../c')).toBe('c');
});

it('normalize: .. выше корня игнорируется, в относительных путях сохраняется', () => {
  expect(normalizePath('/../a')).toBe('/a');
  expect(normalizePath('../../a')).toBe('../../a');
  expect(normalizePath('a/../../b')).toBe('../b');
});

it('normalize: пустой результат и завершающий слеш', () => {
  expect(normalizePath('')).toBe('.');
  expect(normalizePath('a/..')).toBe('.');
  expect(normalizePath('/')).toBe('/');
  expect(normalizePath('/a/b/')).toBe('/a/b');
});

it('resolve: относительные сегменты добавляются к cwd', () => {
  expect(resolvePath('/app', 'src', 'index.js')).toBe('/app/src/index.js');
  expect(resolvePath('/app', 'src', '../lib', 'a.js')).toBe('/app/lib/a.js');
});

it('resolve: абсолютный сегмент отбрасывает всё, что слева', () => {
  expect(resolvePath('/app', 'a', '/etc', 'b')).toBe('/etc/b');
  expect(resolvePath('/app', '/x', '/y')).toBe('/y');
});

it('resolve: пустые сегменты и отсутствие сегментов', () => {
  expect(resolvePath('/app', '', 'a', '')).toBe('/app/a');
  expect(resolvePath('/app')).toBe('/app');
  expect(resolvePath('/', 'a')).toBe('/a');
});

it('resolve: не поднимается выше корня', () => {
  expect(resolvePath('/app', '../../../x')).toBe('/x');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем path', text: 'Склейка путей строками (`dir + "/" + name`) ломается на двойных слешах, `..`, абсолютных путях и на Windows (там разделитель `\\`). Модуль `path` берёт это на себя. Мы реализуем posix-вариант, чтобы увидеть алгоритм.' },
      { title: 'normalize как стек', text: 'Идём по частям пути и ведём стек: обычное имя кладём, `..` снимает последнее имя, `.` и пустые части пропускаем. Для абсолютного пути `..` в пустом стеке игнорируется (выше корня не подняться), для относительного — запоминается.', code: `if (part === '..') {\n  if (out.length && out[out.length - 1] !== '..') out.pop();\n  else if (!abs) out.push('..');\n}` },
      { title: 'resolve идёт справа налево', text: 'Смысл `resolve` — «как бы я перешёл в каталоги по очереди командой `cd`». Последний абсолютный сегмент отменяет всё, что было до него, поэтому достаточно собирать путь с конца, пока он не станет абсолютным.' },
      { title: 'cwd — запасной вариант', text: 'Если абсолютный путь так и не собрался, началом служит текущий каталог процесса (`process.cwd()`). Итог прогоняем через `normalizePath`.', code: `if (!resolved.startsWith('/')) resolved = cwd + '/' + resolved;\nreturn normalizePath(resolved);` },
    ],
    mistakes: [
      'Использовать `join` там, где нужен `resolve`: `join("/a", "/b")` даёт `/a/b`, а `resolve("/a", "/b")` — `/b`.',
      'Забыть, что `..` у корня остаётся корнем, и получить `/..`.',
      'Склеивать пути конкатенацией — это ломается на Windows; всегда `path.join`/`path.resolve`.',
    ],
  },
  hints: [
    'normalize: заведи массив-стек и пройдись по `p.split("/")`.',
    'Различай абсолютный и относительный путь только в одном месте: что делать с `..` на пустом стеке.',
    'resolve: цикл с конца, условие остановки — `resolved.startsWith("/")`; если не вышло, добавь `cwd`.',
  ],
});

export const createModuleSystem = exercise({
  id: 'node-module-system',
  title: '🔧 Мини-require: CommonJS-загрузчик',
  level: 'S',
  starter: `
// createModuleSystem(files) -> { require, cache }
//   files — виртуальная файловая система: { '/app/main.js': 'исходный код', ... }.
//   require(request) — вход «снаружи»: request — путь, абсолютный или начинающийся с "."
//   (относительно корня "/").
//
// Модуль выполняется как в Node, внутри функции (exports, require, module, __filename, __dirname):
//   - в коде модуля require(req) разрешается относительно каталога этого файла;
//   - для req, начинающегося с "." или "/", пробуем по порядку: req, req + ".js", req + "/index.js";
//     не нашли — бросить Error("Cannot find module '<req>'"); «голые» имена (без . и /) — тоже ошибка;
//   - результат — module.exports (учитывай присваивание module.exports = ...);
//   - модуль выполняется один раз: объект module кладётся в cache[filename] ДО выполнения кода
//     (поэтому цикл получает частичные exports); повторный require возвращает тот же exports;
//   - если код модуля бросил ошибку, запись удаляется из cache, а ошибка летит наружу.
//
// Для сборки путей можно пользоваться готовой resolvePath.
function resolvePath(cwd, ...segments) {
  let resolved = '';
  for (let i = segments.length - 1; i >= 0 && !resolved.startsWith('/'); i--) {
    if (!segments[i]) continue;
    resolved = resolved ? segments[i] + '/' + resolved : segments[i];
  }
  if (!resolved.startsWith('/')) resolved = cwd + '/' + resolved;
  const out = [];
  for (const part of resolved.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return '/' + out.join('/');
}

function createModuleSystem(files) {
  return null;
}
`,
  solution: `
function resolvePath(cwd, ...segments) {
  let resolved = '';
  for (let i = segments.length - 1; i >= 0 && !resolved.startsWith('/'); i--) {
    if (!segments[i]) continue;
    resolved = resolved ? segments[i] + '/' + resolved : segments[i];
  }
  if (!resolved.startsWith('/')) resolved = cwd + '/' + resolved;
  const out = [];
  for (const part of resolved.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return '/' + out.join('/');
}

function createModuleSystem(files) {
  const cache = {};

  function resolve(request, fromDir) {
    if (request.startsWith('.') || request.startsWith('/')) {
      const base = resolvePath(fromDir, request);
      for (const candidate of [base, base + '.js', base + '/index.js']) {
        if (Object.prototype.hasOwnProperty.call(files, candidate)) return candidate;
      }
    }
    throw new Error("Cannot find module '" + request + "'");
  }

  function load(filename) {
    if (cache[filename]) return cache[filename].exports;
    const module = { exports: {}, filename, loaded: false };
    cache[filename] = module;
    const dir = filename.slice(0, filename.lastIndexOf('/')) || '/';
    const localRequire = (request) => load(resolve(request, dir));
    try {
      const wrapper = new Function('exports', 'require', 'module', '__filename', '__dirname', files[filename]);
      wrapper.call(module.exports, module.exports, localRequire, module, filename, dir);
      module.loaded = true;
    } catch (error) {
      delete cache[filename];
      throw error;
    }
    return module.exports;
  }

  return { require: (request) => load(resolve(request, '/')), cache };
}
`,
  tests: `
beforeEach(() => {
  globalThis.__log = [];
});

it('возвращает exports модуля: через exports.x и через module.exports', () => {
  const sys = createModuleSystem({
    '/a.js': 'exports.x = 1; exports.y = 2;',
    '/b.js': 'module.exports = function () { return 42; };',
  });
  expect(sys.require('/a.js')).toEqual({ x: 1, y: 2 });
  expect(sys.require('/b.js')()).toBe(42);
});

it('require внутри модуля разрешается относительно файла; пробуются .js и index.js', () => {
  const sys = createModuleSystem({
    '/app/main.js': "module.exports = require('./lib/util').double(21) + require('../shared').k;",
    '/app/lib/util/index.js': 'exports.double = (n) => n * 2;',
    '/shared.js': 'exports.k = 100;',
  });
  expect(sys.require('/app/main.js')).toBe(142);
});

it('модуль выполняется один раз, повторный require возвращает тот же объект', () => {
  const sys = createModuleSystem({
    '/count.js': "globalThis.__log.push('run'); exports.v = {};",
    '/main.js': "exports.a = require('./count'); exports.b = require('./count.js');",
  });
  const main = sys.require('/main.js');
  expect(main.a).toBe(main.b);
  expect(sys.require('/count.js')).toBe(main.a);
  expect(globalThis.__log).toEqual(['run']);
});

it('циклическая зависимость получает частичные exports', () => {
  const sys = createModuleSystem({
    '/a.js': "exports.loaded = false; var b = require('./b'); globalThis.__log.push('a sees b.done=' + b.done); exports.loaded = true;",
    '/b.js': "var a = require('./a'); globalThis.__log.push('b sees a.loaded=' + a.loaded); exports.done = true;",
  });
  sys.require('/a.js');
  expect(globalThis.__log).toEqual(['b sees a.loaded=false', 'a sees b.done=true']);
});

it('__filename и __dirname', () => {
  const sys = createModuleSystem({ '/srv/app/x.js': 'module.exports = [__filename, __dirname];' });
  expect(sys.require('/srv/app/x.js')).toEqual(['/srv/app/x.js', '/srv/app']);
});

it('несуществующий и «голый» модуль — ошибка с понятным сообщением', () => {
  const sys = createModuleSystem({ '/m.js': "require('./nope');", '/n.js': "require('lodash');" });
  expect(() => sys.require('/m.js')).toThrow("Cannot find module './nope'");
  expect(() => sys.require('/n.js')).toThrow("Cannot find module 'lodash'");
  expect(() => sys.require('/zzz.js')).toThrow("Cannot find module '/zzz.js'");
});

it('если модуль бросил ошибку, он не остаётся в кэше и выполнится снова', () => {
  const sys = createModuleSystem({ '/bad.js': "globalThis.__log.push('run'); throw new Error('boom');" });
  expect(() => sys.require('/bad.js')).toThrow('boom');
  expect(() => sys.require('/bad.js')).toThrow('boom');
  expect(globalThis.__log).toEqual(['run', 'run']);
  expect(sys.cache['/bad.js']).toBeUndefined();
});

it('cache хранит загруженные модули', () => {
  const sys = createModuleSystem({ '/a.js': 'exports.v = 1;' });
  sys.require('/a.js');
  expect(sys.cache['/a.js'].exports).toEqual({ v: 1 });
  expect(sys.cache['/a.js'].loaded).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Модуль — это функция', text: 'Node оборачивает файл в функцию с параметрами `exports, require, module, __filename, __dirname`. Поэтому в файле видны эти «глобальные» имена, а ваши `const` не протекают в соседние файлы. Мы повторяем трюк через `new Function`.', code: `new Function('exports', 'require', 'module', '__filename', '__dirname', source)` },
      { title: 'Разрешение пути', text: 'Для относительного запроса берём каталог текущего файла и пробуем `req`, `req.js`, `req/index.js`. Для запроса из `node_modules` в Node алгоритм сложнее (поиск вверх по каталогам), но принцип тот же: список кандидатов и первое совпадение.' },
      { title: 'Кэш кладём до запуска', text: 'Запись `cache[filename] = module` делается **до** выполнения кода. Если `a` через `b` снова запросит `a`, она найдёт запись и получит текущий `exports`, а не запустит файл повторно — так циклы не приводят к рекурсии.', code: `cache[filename] = module;\n// ... только потом выполняем код` },
      { title: 'Результат — module.exports', text: '`exports` и `module.exports` изначально указывают на один объект, но возвращается всегда `module.exports`: поэтому `module.exports = fn` работает, а присваивание `exports = fn` — нет, так как меняет только локальную переменную.' },
      { title: 'Ошибка при загрузке', text: 'Если код бросил исключение, модуль остался бы в кэше «наполовину загруженным» — повторный `require` вернул бы мусор. Node в этом случае удаляет запись; делаем так же.' },
    ],
    mistakes: [
      'Класть модуль в кэш после выполнения: цикл зависимостей уйдёт в бесконечную рекурсию.',
      'Возвращать `exports`, а не `module.exports`: пропадают модули с `module.exports = ...`.',
      'Разрешать относительные пути от корня, а не от каталога файла.',
      'Не удалять модуль из кэша при ошибке.',
    ],
  },
  hints: [
    'Сделай две функции: `resolve(request, fromDir)` и `load(filename)`; `require` — это `load(resolve(...))`.',
    '`load`: проверка кэша → создание `module` → запись в кэш → выполнение через `new Function(...)` → возврат `module.exports`.',
    'Локальный `require` для модуля — замыкание, знающее каталог файла.',
  ],
});
