import { exercise, quiz } from '../../src/data/types';

export const treeShakeQuiz = quiz({
  id: 'bundlers-treeshake-quiz',
  level: 'M',
  question: 'Вы пишете `import { debounce } from "some-lib"` и используете только эту функцию. В каких случаях в бандл всё равно попадёт почти весь пакет? (несколько ответов)',
  options: [
    { text: 'Пакет написан на CommonJS (`module.exports = { … }`): сборщик не может заранее доказать, какие свойства объекта понадобятся', correct: true, explain: '`require` — обычная функция, а `module.exports` — обычный объект, который можно менять на лету. Статически «выкинуть лишнее» нельзя.' },
    { text: 'Пакет на ESM, но в его `package.json` нет `"sideEffects": false`, а файлы пакета на верхнем уровне что-то делают (например, регистрируют обработчик)', correct: true, explain: 'Сборщик не имеет права выбросить модуль, который мог на что-то повлиять при запуске. Пока автор пакета не пообещал «побочных эффектов нет», модули остаются.' },
    { text: 'Вы пишете `import * as lib from "some-lib"` и потом передаёте `lib` целиком в другую функцию', correct: true, explain: 'Если объект пространства имён используется как значение целиком, сборщик не знает, какие поля из него читают, и сохраняет все экспорты.' },
    { text: 'Пакет на ESM с `"sideEffects": false` и вы импортируете только одну функцию по имени', explain: 'Это лучший случай: сборщик видит, что нужен один экспорт, а остальные модули пакета ничего не делают при запуске — их можно не включать вовсе.' },
  ],
});

export const chunkHashQuiz = quiz({
  id: 'bundlers-chunk-hash-quiz',
  level: 'M',
  question: 'Сборка делит приложение на чанки: `main` (ваш код), `vendor` (React и другие библиотеки), `settings` (ленивая страница). В релизе поменяли одну строку в странице настроек. Что верно при хеше от содержимого? (несколько ответов)',
  options: [
    { text: 'Имя чанка `vendor` не изменится, браузер возьмёт его из кеша', correct: true, explain: 'Содержимое `vendor` то же самое, значит и хеш, и имя прежние. В этом и смысл выноса библиотек в отдельный чанк.' },
    { text: 'Имя чанка `settings` изменится: у него другое содержимое', correct: true, explain: 'Хеш — отпечаток содержимого. Правка в файле — другой отпечаток — другое имя — браузер скачает новый файл.' },
    { text: 'Имя чанка `main` тоже может измениться, если в нём записано имя файла чанка `settings`', correct: true, explain: 'Чтобы подгрузить `settings`, `main` должен знать его имя. Новое имя внутри `main` — это другое содержимое `main`, а значит, другой хеш. Поэтому в реальных сборках таблицу имён часто выносят в крошечный отдельный файл рантайма.' },
    { text: 'Имена всех чанков изменятся, потому что изменилась версия сборки', explain: 'Так бывает, если вставлять в имя дату или номер сборки. При хеше от содержимого неизменённый файл сохраняет имя.' },
  ],
});

export const resolveExercise = exercise({
  id: 'bundlers-resolve-module',
  title: 'resolveModule: из строки импорта в путь файла',
  level: 'M',
  starter: `
// Файловая система — обычный объект: { 'src/main.ts': 'код…', 'node_modules/react/index.js': '…' }.
// resolveModule(spec, from, files) -> путь файла из files или null.
//   spec — то, что написано в import ('./utils', '../ui/Button', 'react', 'react/jsx-runtime');
//   from — путь файла, в котором написан импорт ('src/main.ts').
// Правила:
//   1) Относительный импорт (начинается с './' или '../'): берём каталог файла from, приклеиваем spec, нормализуем.
//   2) Для получившегося пути base пробуем по порядку:
//        а) файл base как есть ('src/data.json');
//        б) base + расширение из EXTS по порядку ('src/utils' -> 'src/utils.ts');
//        в) base как каталог: если там есть package.json с полем "main" — файл из main (тоже с перебором расширений);
//        г) base + '/index' с перебором расширений.
//   3) Голый импорт ('react'): ищем node_modules/<spec> в каталоге файла, потом в родительском, и так вверх до корня;
//      в каждой точке применяем те же шаги а)–г). Побеждает ближайший.
//   4) Ничего не нашли — null. Относительные импорты в node_modules не ищутся.
const EXTS = ['.ts', '.tsx', '.js'];

// Уже написанные помощники (менять не нужно).
function normalize(path) {          // 'src/ui/../a/./b' -> 'src/a/b'
  const out = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}
function dirname(path) {             // 'src/ui/Button.tsx' -> 'src/ui'; 'main.ts' -> ''
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}
function has(files, path) {
  return Object.prototype.hasOwnProperty.call(files, path);
}

function resolveModule(spec, from, files) {
  return null;
}
`,
  solution: `
const EXTS = ['.ts', '.tsx', '.js'];

function normalize(path) {
  const out = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}
function dirname(path) {
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}
function has(files, path) {
  return Object.prototype.hasOwnProperty.call(files, path);
}

function tryFile(files, base) {
  if (has(files, base)) return base;
  for (const ext of EXTS) if (has(files, base + ext)) return base + ext;
  return null;
}

function tryDir(files, base) {
  const pkg = base + '/package.json';
  if (has(files, pkg)) {
    const main = JSON.parse(files[pkg]).main;
    if (main) {
      const hit = tryFile(files, normalize(base + '/' + main));
      if (hit) return hit;
    }
  }
  return tryFile(files, base + '/index');
}

function tryPath(files, base) {
  return tryFile(files, base) || tryDir(files, base);
}

function resolveModule(spec, from, files) {
  if (spec.startsWith('./') || spec.startsWith('../')) {
    return tryPath(files, normalize(dirname(from) + '/' + spec));
  }
  let dir = dirname(from);
  while (true) {
    const hit = tryPath(files, normalize(dir + '/node_modules/' + spec));
    if (hit) return hit;
    if (dir === '') return null;
    dir = dirname(dir);
  }
}
`,
  tests: `
it('относительный путь: расширение подставляется', () => {
  const files = { 'src/main.ts': '', 'src/utils.ts': '', 'src/ui/Button.tsx': '' };
  expect(resolveModule('./utils', 'src/main.ts', files)).toBe('src/utils.ts');
  expect(resolveModule('./ui/Button', 'src/main.ts', files)).toBe('src/ui/Button.tsx');
  expect(resolveModule('../utils', 'src/ui/Button.tsx', files)).toBe('src/utils.ts');
});

it('точное имя с расширением берётся как есть', () => {
  const files = { 'src/main.ts': '', 'src/data.json': '{}' };
  expect(resolveModule('./data.json', 'src/main.ts', files)).toBe('src/data.json');
});

it('расширения перебираются по порядку: .ts раньше .js', () => {
  const files = { 'src/main.ts': '', 'src/a.js': '', 'src/a.ts': '' };
  expect(resolveModule('./a', 'src/main.ts', files)).toBe('src/a.ts');
});

it('каталог: index, а файл с тем же именем важнее каталога', () => {
  const files = { 'src/main.ts': '', 'src/ui/index.ts': '', 'src/lib.ts': '', 'src/lib/index.ts': '' };
  expect(resolveModule('./ui', 'src/main.ts', files)).toBe('src/ui/index.ts');
  expect(resolveModule('./lib', 'src/main.ts', files)).toBe('src/lib.ts');
});

it('нет такого файла — null', () => {
  expect(resolveModule('./ghost', 'src/main.ts', { 'src/main.ts': '' })).toBe(null);
});

it('голый импорт: node_modules, package.json main и вложенные пути', () => {
  const files = {
    'src/main.ts': '',
    'node_modules/dayjs/index.js': '',
    'node_modules/react/package.json': JSON.stringify({ main: 'cjs/react' }),
    'node_modules/react/cjs/react.js': '',
    'node_modules/react/jsx-runtime.js': '',
  };
  expect(resolveModule('dayjs', 'src/main.ts', files)).toBe('node_modules/dayjs/index.js');
  expect(resolveModule('react', 'src/main.ts', files)).toBe('node_modules/react/cjs/react.js');
  expect(resolveModule('react/jsx-runtime', 'src/main.ts', files)).toBe('node_modules/react/jsx-runtime.js');
});

it('голый импорт поднимается вверх по каталогам; ближайший node_modules побеждает', () => {
  const files = {
    'packages/app/src/a.ts': '',
    'packages/app/node_modules/x/index.js': 'ближний',
    'node_modules/x/index.js': 'дальний',
    'node_modules/only-root/index.js': '',
  };
  expect(resolveModule('x', 'packages/app/src/a.ts', files)).toBe('packages/app/node_modules/x/index.js');
  expect(resolveModule('only-root', 'packages/app/src/a.ts', files)).toBe('node_modules/only-root/index.js');
});

it('пакета нет — null; относительный импорт в node_modules не заглядывает', () => {
  const files = { 'src/main.ts': '', 'node_modules/left-pad/index.js': '' };
  expect(resolveModule('nope', 'src/main.ts', files)).toBe(null);
  expect(resolveModule('./left-pad', 'src/main.ts', files)).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Граф модулей строится по путям файлов, а в коде написаны строки вроде `./utils` и `react`. Эта функция — «переводчик» из строки в путь. Если она вернула `null`, сборка падает с привычным «Cannot resolve».' },
      { title: 'Одна функция «попробуй этот путь»', text: 'Правила а)–г) одинаковы для относительных и голых импортов, меняется только то, откуда берётся `base`. Поэтому пишем `tryPath(files, base)`: файл как есть → с расширением → каталог с `package.json` → `base/index`. Каждая проверка возвращает путь или `null`, поэтому их удобно соединять через `||`.' },
      { title: 'Относительный импорт', text: 'Склеиваем каталог файла и spec: для `from = "src/ui/Button.tsx"` и `spec = "../utils"` получаем `src/ui/../utils`. `normalize` схлопывает `..` и `.`, остаётся `src/utils`. Дальше `tryPath`.' },
      { title: 'Голый импорт: подъём вверх', text: 'Для `from = "packages/app/src/a.ts"` проверяем `packages/app/src/node_modules/x`, затем `packages/app/node_modules/x`, `packages/node_modules/x`, `node_modules/x`. Цикл: проверили — если пусто, берём `dirname` и повторяем; остановились, когда каталог стал пустой строкой (корень).' },
      { title: 'package.json', text: 'Файл — это JSON-строка в `files`: `JSON.parse(files[pkg]).main`. Значение `main` тоже может быть без расширения (`cjs/react`), поэтому его пропускаем через `tryFile`.' },
    ],
    mistakes: [
      'Искать `index` раньше, чем проверять файл с таким же именем: для `./lib` при наличии `lib.ts` и `lib/index.ts` правильный ответ — `lib.ts`.',
      'Забыть остановить подъём: когда каталог стал пустым, `dirname("")` снова пуст, и цикл `while (true)` не закончится.',
      'Искать относительные импорты (`./left-pad`) ещё и в `node_modules`: относительный путь всегда указывает на конкретный каталог, а не на пакеты.',
    ],
  },
  hints: [
    'Сначала напиши `tryFile(files, base)`: сам путь, затем `base + ext` для каждого из `EXTS`.',
    'Каталог — это `tryFile(files, base + "/index")` плюс чтение `package.json` с полем `main`.',
    'Для голого импорта: `let dir = dirname(from)`, в цикле пробуй `dir + "/node_modules/" + spec`, затем `dir = dirname(dir)`.',
  ],
});

export const buildGraphExercise = exercise({
  id: 'bundlers-build-graph',
  title: 'buildGraph: обход зависимостей от точки входа',
  level: 'M',
  starter: `
// buildGraph(files, entry, resolve) -> modules — словарь «путь файла -> узел».
//   files: { путь: исходный код }; entry — путь точки входа;
//   resolve(spec, importerPath) -> путь | null (разрешение импортов; передаётся снаружи, в бандлере это resolveModule).
// Узел: { code, deps, lazy }
//   code — исходный код файла;
//   deps — статические импорты: { 'строка из import': 'путь файла' }, в порядке появления в коде;
//   lazy — динамические import('...'): тот же формат.
// Что нужно:
//   • обойти все файлы, достижимые от entry (по статическим и динамическим импортам); каждый файл — один раз;
//   • циклические импорты не должны зациклить обход;
//   • если resolve вернул null -> Error("Cannot resolve './x' from 'src/main.ts'");
//   • если entry нет в files -> Error("Entry 'src/main.ts' not found").
// parseImports из прошлого урока дана готовой (менять не нужно).
function parseImports(source) {
  const code = source.replace(/\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*/g, '');
  const unique = (list) => [...new Set(list)];
  const stat = [];
  const dyn = [];
  const reStatic = /\\b(?:import|export)\\s+(?:[^'"();]*?\\s+from\\s+)?(['"])([^'"]+)\\1/g;
  const reDynamic = /\\bimport\\s*\\(\\s*(['"])([^'"]+)\\1\\s*\\)/g;
  let m;
  while ((m = reStatic.exec(code))) stat.push(m[2]);
  while ((m = reDynamic.exec(code))) dyn.push(m[2]);
  return { static: unique(stat), dynamic: unique(dyn) };
}

function buildGraph(files, entry, resolve) {
  return {};
}
`,
  solution: `
function parseImports(source) {
  const code = source.replace(/\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*/g, '');
  const unique = (list) => [...new Set(list)];
  const stat = [];
  const dyn = [];
  const reStatic = /\\b(?:import|export)\\s+(?:[^'"();]*?\\s+from\\s+)?(['"])([^'"]+)\\1/g;
  const reDynamic = /\\bimport\\s*\\(\\s*(['"])([^'"]+)\\1\\s*\\)/g;
  let m;
  while ((m = reStatic.exec(code))) stat.push(m[2]);
  while ((m = reDynamic.exec(code))) dyn.push(m[2]);
  return { static: unique(stat), dynamic: unique(dyn) };
}

function buildGraph(files, entry, resolve) {
  const has = (path) => Object.prototype.hasOwnProperty.call(files, path);
  if (!has(entry)) throw new Error("Entry '" + entry + "' not found");
  const modules = {};
  const target = (spec, from) => {
    const path = resolve(spec, from);
    if (path === null || !has(path)) throw new Error("Cannot resolve '" + spec + "' from '" + from + "'");
    return path;
  };
  function visit(path) {
    if (Object.prototype.hasOwnProperty.call(modules, path)) return;
    const code = files[path];
    const found = parseImports(code);
    const node = { code, deps: {}, lazy: {} };
    modules[path] = node;
    for (const spec of found.static) node.deps[spec] = target(spec, path);
    for (const spec of found.dynamic) node.lazy[spec] = target(spec, path);
    for (const next of Object.values(node.deps)) visit(next);
    for (const next of Object.values(node.lazy)) visit(next);
  }
  visit(entry);
  return modules;
}
`,
  tests: `
// Простейший резолвер для плоской папки: './a' -> 'a.js'.
const flat = (files) => (spec) => {
  const name = spec.replace('./', '') + '.js';
  return Object.prototype.hasOwnProperty.call(files, name) ? name : null;
};

it('обходит цепочку зависимостей и записывает пары «spec → путь»', () => {
  const files = {
    'main.js': "import { a } from './a';\\nimport './b';",
    'a.js': "export const a = 1;",
    'b.js': "import { a } from './a';",
  };
  const g = buildGraph(files, 'main.js', flat(files));
  expect(Object.keys(g).sort()).toEqual(['a.js', 'b.js', 'main.js']);
  expect(g['main.js'].deps).toEqual({ './a': 'a.js', './b': 'b.js' });
  expect(g['b.js'].deps).toEqual({ './a': 'a.js' });
  expect(g['main.js'].code).toBe(files['main.js']);
});

it('динамические импорты попадают в lazy, а их файлы — в граф', () => {
  const files = {
    'main.js': "import './ui';\\nbutton.onclick = () => import('./admin');",
    'ui.js': 'export const ui = 1;',
    'admin.js': "import './ui';\\nexport const admin = 1;",
  };
  const g = buildGraph(files, 'main.js', flat(files));
  expect(g['main.js'].deps).toEqual({ './ui': 'ui.js' });
  expect(g['main.js'].lazy).toEqual({ './admin': 'admin.js' });
  expect(Object.keys(g).sort()).toEqual(['admin.js', 'main.js', 'ui.js']);
});

it('недостижимые файлы в граф не попадают', () => {
  const files = { 'main.js': "import './a';", 'a.js': '', 'orphan.js': "import './a';" };
  const g = buildGraph(files, 'main.js', flat(files));
  expect(Object.keys(g).sort()).toEqual(['a.js', 'main.js']);
});

it('общий файл и цикл не зацикливают обход', () => {
  const files = {
    'main.js': "import './a';\\nimport './b';",
    'a.js': "import './b';",
    'b.js': "import './a';",
  };
  const g = buildGraph(files, 'main.js', flat(files));
  expect(Object.keys(g).sort()).toEqual(['a.js', 'b.js', 'main.js']);
  expect(g['a.js'].deps).toEqual({ './b': 'b.js' });
  expect(g['b.js'].deps).toEqual({ './a': 'a.js' });
});

it('resolve получает строку импорта и путь файла-импортёра', () => {
  const files = { 'main.js': "import './a';", 'a.js': "import './c';", 'c.js': '' };
  const calls = [];
  const resolve = (spec, from) => { calls.push([spec, from]); return flat(files)(spec); };
  buildGraph(files, 'main.js', resolve);
  expect(calls).toEqual([['./a', 'main.js'], ['./c', 'a.js']]);
});

it('не нашли импорт — понятная ошибка', () => {
  const files = { 'main.js': "import './ghost';" };
  expect(() => buildGraph(files, 'main.js', flat(files))).toThrow("Cannot resolve './ghost' from 'main.js'");
});

it('нет точки входа — ошибка', () => {
  expect(() => buildGraph({}, 'main.js', () => null)).toThrow("Entry 'main.js' not found");
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Граф — это ответ на вопрос «какие файлы вообще нужны приложению?». Всё, что на него не ссылается, в бандл не попадёт: поэтому лишние файлы в проекте размера бандла не раздувают.' },
      { title: 'Обход в глубину', text: 'Внутренняя функция `visit(path)`: если файл уже в `modules` — выйти; иначе разобрать импорты, создать узел, обойти каждого соседа тем же `visit`.' },
      { title: 'Узел записываем до обхода соседей', text: '`modules[path] = node` стоит **до** циклов по `deps` и `lazy`. Тогда `a → b → a` встретит `a` уже записанным и остановится. Это тот же приём, что кеш в рантайме из прошлого урока.' },
      { title: 'Две карты на узел', text: '`deps` — для `import` и `export … from`, `lazy` — для `import("…")`. Ключ — строка из кода (`./a`), значение — путь файла, который вернул `resolve`. Позже бандлер по этой карте подменит строки в коде на пути.' },
      { title: 'Ошибки', text: 'Если `resolve` вернул `null` — бросаем ошибку «Cannot resolve» с указанием строки импорта и файла. Это самое частое сообщение, которое вы видите при сломанном импорте.' },
    ],
    mistakes: [
      'Записать узел в `modules` после обхода соседей: цикл `a ↔ b` уйдёт в бесконечную рекурсию.',
      'Обойти только `deps` и забыть `lazy`: файлы ленивых страниц не попадут в граф, и сборка их не увидит.',
      'Складывать в граф все файлы из `files`: тогда неиспользуемые файлы окажутся в бандле.',
    ],
  },
  hints: [
    'Нужны: словарь `modules` и функция `visit(path)` с проверкой «уже есть — выходим».',
    '`parseImports(code)` возвращает `{ static, dynamic }` — по ним заполняй `deps` и `lazy`.',
    'Запись `modules[path] = node` сделай до того, как зайдёшь в зависимости.',
  ],
});

export const bundleExercise = exercise({
  id: 'bundlers-mini-bundle',
  title: '🔧 bundle: мини-бандлер — граф в один файл',
  level: 'S',
  starter: `
// Последний шаг сборки: граф модулей -> текст одного JS-файла.
// bundle(modules, entry) -> строка с кодом. Её запускают как new Function(строка)(), и она ВОЗВРАЩАЕТ exports точки входа.
//   modules: { путь: { code, deps } }, где code уже на CommonJS (в нём require('./a') и exports.x = …),
//            а deps — карта { './a': 'src/a.js' } от строки в require к пути файла.
// Что должна содержать строка:
//   • словарь обёрток: { 'путь': function (module, exports, require) { …код модуля… }, … };
//   • в коде каждого модуля require('./a') заменён на require('src/a.js') — по карте deps. Идентификатор модуля = путь:
//     две разные папки могут содержать './util', а пути у них разные;
//   • рантайм createRuntime из прошлого урока (ниже, готов) — вставить в строку как текст: createRuntime.toString();
//   • в конце: запуск точки входа и return её exports.
// Строки в require, которых нет в deps (внешние пакеты), не трогать: рантайм сам скажет «Cannot find module».
function createRuntime(defs) {
  const cache = Object.create(null);
  function req(id) {
    if (cache[id]) return cache[id].exports;
    if (!Object.prototype.hasOwnProperty.call(defs, id)) throw new Error("Cannot find module '" + id + "'");
    const module = { exports: {} };
    cache[id] = module;
    try {
      defs[id](module, module.exports, req);
    } catch (e) {
      delete cache[id];
      throw e;
    }
    return module.exports;
  }
  return { require: req };
}

function bundle(modules, entry) {
  return '';
}
`,
  solution: `
function createRuntime(defs) {
  const cache = Object.create(null);
  function req(id) {
    if (cache[id]) return cache[id].exports;
    if (!Object.prototype.hasOwnProperty.call(defs, id)) throw new Error("Cannot find module '" + id + "'");
    const module = { exports: {} };
    cache[id] = module;
    try {
      defs[id](module, module.exports, req);
    } catch (e) {
      delete cache[id];
      throw e;
    }
    return module.exports;
  }
  return { require: req };
}

function bundle(modules, entry) {
  const defs = Object.keys(modules).map((path) => {
    const { code, deps } = modules[path];
    const body = code.replace(/require\\((['"])([^'"]+)\\1\\)/g, (whole, quote, spec) =>
      Object.prototype.hasOwnProperty.call(deps, spec) ? 'require(' + JSON.stringify(deps[spec]) + ')' : whole
    );
    return JSON.stringify(path) + ': function (module, exports, require) {\\n' + body + '\\n}';
  });
  return (
    'return (' + createRuntime.toString() + ')({\\n' +
    defs.join(',\\n') +
    '\\n}).require(' + JSON.stringify(entry) + ');'
  );
}
`,
  tests: `
const run = (code) => new Function(code)();

it('собранный файл запускается и возвращает exports точки входа', () => {
  const modules = {
    'src/main.js': { code: "const { add } = require('./math');\\nexports.out = add(2, 3);", deps: { './math': 'src/math.js' } },
    'src/math.js': { code: 'exports.add = (a, b) => a + b;', deps: {} },
  };
  const out = bundle(modules, 'src/main.js');
  expect(typeof out).toBe('string');
  expect(run(out).out).toBe(5);
});

it('одинаковая строка require в разных папках ведёт в разные файлы', () => {
  const modules = {
    'main.js': { code: "exports.sum = require('./a/index').name + require('./b/index').name;", deps: { './a/index': 'a/index.js', './b/index': 'b/index.js' } },
    'a/index.js': { code: "exports.name = require('./util').v;", deps: { './util': 'a/util.js' } },
    'b/index.js': { code: "exports.name = require('./util').v;", deps: { './util': 'b/util.js' } },
    'a/util.js': { code: "exports.v = 'A';", deps: {} },
    'b/util.js': { code: "exports.v = 'B';", deps: {} },
  };
  expect(run(bundle(modules, 'main.js')).sum).toBe('AB');
});

it('общий модуль выполняется один раз', () => {
  globalThis.__bundleRuns = 0;
  const modules = {
    'main.js': { code: "require('./x'); require('./y'); exports.n = globalThis.__bundleRuns;", deps: { './x': 'x.js', './y': 'y.js' } },
    'x.js': { code: "require('./shared');", deps: { './shared': 'shared.js' } },
    'y.js': { code: "require('./shared');", deps: { './shared': 'shared.js' } },
    'shared.js': { code: 'globalThis.__bundleRuns++;', deps: {} },
  };
  expect(run(bundle(modules, 'main.js')).n).toBe(1);
  delete globalThis.__bundleRuns;
});

it('циклические зависимости работают так же, как в рантайме', () => {
  const modules = {
    'a.js': { code: "exports.early = 1;\\nconst b = require('./b');\\nexports.seen = b.sawEarly;", deps: { './b': 'b.js' } },
    'b.js': { code: "const a = require('./a');\\nexports.sawEarly = a.early;", deps: { './a': 'a.js' } },
  };
  expect(run(bundle(modules, 'a.js')).seen).toBe(1);
});

it('внешний пакет без записи в deps остаётся как есть и даёт понятную ошибку', () => {
  const modules = { 'main.js': { code: "require('ghost');", deps: {} } };
  expect(() => run(bundle(modules, 'main.js'))).toThrow("Cannot find module 'ghost'");
});

it('двойные кавычки в require и пути с точками', () => {
  const modules = {
    'src/v1.2/main.js': { code: 'exports.v = require("./dep").v;', deps: { './dep': 'src/v1.2/dep.js' } },
    'src/v1.2/dep.js': { code: 'exports.v = 42;', deps: {} },
  };
  expect(run(bundle(modules, 'src/v1.2/main.js')).v).toBe(42);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Это итог всей цепочки: граф (`buildGraph`) → перевод `import`/`export` в CommonJS (`esmToCjs` из прошлого урока) → **этот шаг**: склеить модули в один файл, который сам себя запускает. По такой же схеме устроен классический webpack-бандл.' },
      { title: 'Идентификатор модуля — путь', text: 'В рантайме модули лежат в словаре по строке-ключу. Если взять в качестве ключа `./util`, то `a/util.js` и `b/util.js` столкнутся. Поэтому ключ — путь файла, а в коде каждого модуля `require("./util")` переписывается на `require("a/util.js")` по карте `deps`.' },
      { title: 'Переписывание require', text: 'Одним `replace` с функцией: регулярка находит `require("…")` в одинарных или двойных кавычках и отдаёт функции три значения — найденный текст целиком, кавычку и строку внутри. Функция смотрит `deps[spec]`: есть — подставляет путь через `JSON.stringify` (он сам расставит кавычки и экранирует), нет — возвращает найденный текст без изменений.' },
      { title: 'Обёртка и словарь', text: 'Каждый модуль превращается в `"путь": function (module, exports, require) { код }`. Все обёртки соединяются запятыми в один объект — тот самый `defs`, который принимает `createRuntime`.' },
      { title: 'Рантайм как текст', text: '`createRuntime.toString()` возвращает исходный текст функции. Склеиваем: `return (` + текст рантайма + `)({ словарь }).require("точка входа");`. Слово `return` нужно, потому что строку запускают как тело функции и ждут от неё exports.' },
    ],
    mistakes: [
      'Оставить `require("./util")` как есть и ключевать словарь строками из импортов: два разных `./util` в разных папках сольются в один.',
      'Вставлять путь без `JSON.stringify`: путь с кавычкой или обратной косой чертой сломает синтаксис итогового файла.',
      'Забыть `return` в начале строки: бандл выполнится, но `new Function(...)()` вернёт `undefined`.',
    ],
  },
  hints: [
    'Результат — строка. Собери её из кусков: рантайм (`createRuntime.toString()`), словарь обёрток и вызов `.require(entry)`.',
    'Ключ в словаре и аргумент `require` оформляй через `JSON.stringify(путь)` — получатся правильные кавычки.',
    'Переписывание: `code.replace(регулярка, (whole, quote, spec) => …)`; если `spec` нет в `deps`, верни `whole`.',
  ],
});

export const treeShakeExercise = exercise({
  id: 'bundlers-tree-shake',
  title: 'treeShake: выбросить то, что никто не использует',
  level: 'S',
  starter: `
// Модель tree shaking на данных (без разбора кода): про каждый модуль известно, что он экспортирует и кого использует.
// modules: {
//   'путь': {
//     imports: ['путь', …],               // от каких модулей зависит (import … from)
//     exports: { имя: ['путь#имя', …] },   // экспорт -> какие чужие экспорты использует его тело
//     top: ['путь#имя', …],                // что использует код верхнего уровня модуля (он выполняется при запуске)
//     sideEffects: false                   // необязательно; false = «при запуске модуль ничего не делает, кроме объявлений»
//   }
// }
// treeShake(modules, entry) -> { modules: [пути], used: { путь: [имена экспортов] } }
//   • entry попадает в бандл всегда: выполняется его top;
//   • использованный экспорт 'путь#имя' попадает в used; модуль 'путь' тоже в бандл, выполняется его top, а экспорты,
//     которые использует тело этого экспорта, тоже считаются использованными (цепочкой);
//   • модуль, включённый в бандл, тащит за собой свои imports, у которых sideEffects НЕ false (по умолчанию — не false);
//     модуль с sideEffects: false включается только если у него что-то использовано;
//   • у каждого включённого модуля есть запись в used (пустой массив, если ни один экспорт не нужен);
//   • в ответе modules — в порядке ключей входного объекта, имена в used — в порядке объявления в exports;
//   • использован несуществующий экспорт -> Error("'имя' is not exported by 'путь'").
function treeShake(modules, entry) {
  return { modules: [], used: {} };
}
`,
  solution: `
function treeShake(modules, entry) {
  const included = new Set();
  const used = {};

  function include(path) {
    if (included.has(path)) return;
    included.add(path);
    used[path] = new Set();
    const mod = modules[path];
    for (const ref of mod.top || []) use(ref);
    for (const dep of mod.imports || []) {
      if (modules[dep].sideEffects !== false) include(dep);
    }
  }

  function use(ref) {
    const cut = ref.indexOf('#');
    const path = ref.slice(0, cut);
    const name = ref.slice(cut + 1);
    include(path);
    const exp = modules[path].exports || {};
    if (!Object.prototype.hasOwnProperty.call(exp, name)) {
      throw new Error("'" + name + "' is not exported by '" + path + "'");
    }
    if (used[path].has(name)) return;
    used[path].add(name);
    for (const next of exp[name]) use(next);
  }

  include(entry);

  const order = Object.keys(modules).filter((p) => included.has(p));
  const result = {};
  for (const p of order) {
    result[p] = Object.keys(modules[p].exports || {}).filter((n) => used[p].has(n));
  }
  return { modules: order, used: result };
}
`,
  tests: `
it('неиспользуемый экспорт выбрасывается', () => {
  const m = {
    'main.js': { imports: ['lib.js'], exports: {}, top: ['lib.js#a'] },
    'lib.js': { imports: [], exports: { a: [], b: [], c: [] }, sideEffects: false },
  };
  const r = treeShake(m, 'main.js');
  expect(r.modules).toEqual(['main.js', 'lib.js']);
  expect(r.used).toEqual({ 'main.js': [], 'lib.js': ['a'] });
});

it('использование идёт цепочкой через тела экспортов', () => {
  const m = {
    'main.js': { imports: ['a.js'], exports: {}, top: ['a.js#f'] },
    'a.js': { imports: ['b.js'], exports: { f: ['b.js#g'], other: ['b.js#h'] }, sideEffects: false },
    'b.js': { imports: [], exports: { g: [], h: [], z: [] }, sideEffects: false },
  };
  const r = treeShake(m, 'main.js');
  expect(r.used['a.js']).toEqual(['f']);
  expect(r.used['b.js']).toEqual(['g']);
});

it('модуль без побочных эффектов и без использования пропадает целиком', () => {
  const m = {
    'main.js': { imports: ['used.js', 'unused.js'], exports: {}, top: ['used.js#x'] },
    'used.js': { imports: [], exports: { x: [] }, sideEffects: false },
    'unused.js': { imports: [], exports: { y: [] }, sideEffects: false },
  };
  expect(treeShake(m, 'main.js').modules).toEqual(['main.js', 'used.js']);
});

it('модуль с побочными эффектами остаётся, даже если из него ничего не берут', () => {
  const m = {
    'main.js': { imports: ['polyfill.js'], exports: {}, top: [] },
    'polyfill.js': { imports: [], exports: { unused: [] } },
  };
  const r = treeShake(m, 'main.js');
  expect(r.modules).toEqual(['main.js', 'polyfill.js']);
  expect(r.used['polyfill.js']).toEqual([]);
});

it('top включённого модуля тоже тянет экспорты', () => {
  const m = {
    'main.js': { imports: ['setup.js'], exports: {}, top: [] },
    'setup.js': { imports: ['util.js'], exports: {}, top: ['util.js#helper'] },
    'util.js': { imports: [], exports: { helper: [], spare: [] }, sideEffects: false },
  };
  const r = treeShake(m, 'main.js');
  expect(r.modules).toEqual(['main.js', 'setup.js', 'util.js']);
  expect(r.used['util.js']).toEqual(['helper']);
});

it('циклы между экспортами не зацикливают обход', () => {
  const m = {
    'main.js': { imports: ['a.js'], exports: {}, top: ['a.js#ping'] },
    'a.js': { imports: ['b.js'], exports: { ping: ['b.js#pong'] }, sideEffects: false },
    'b.js': { imports: ['a.js'], exports: { pong: ['a.js#ping'] }, sideEffects: false },
  };
  const r = treeShake(m, 'main.js');
  expect(r.used['a.js']).toEqual(['ping']);
  expect(r.used['b.js']).toEqual(['pong']);
});

it('порядок модулей — как во входном объекте, имена — в порядке объявления', () => {
  const m = {
    'z.js': { imports: [], exports: { b: [], a: [] }, sideEffects: false },
    'main.js': { imports: ['z.js'], exports: {}, top: ['z.js#a', 'z.js#b'] },
  };
  const r = treeShake(m, 'main.js');
  expect(r.modules).toEqual(['z.js', 'main.js']);
  expect(r.used['z.js']).toEqual(['b', 'a']);
});

it('обращение к несуществующему экспорту — ошибка', () => {
  const m = {
    'main.js': { imports: ['lib.js'], exports: {}, top: ['lib.js#nope'] },
    'lib.js': { imports: [], exports: { a: [] }, sideEffects: false },
  };
  expect(() => treeShake(m, 'main.js')).toThrow("'nope' is not exported by 'lib.js'");
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Именно так, только по настоящему дереву разбора, работает tree shaking: сборщик не «вырезает» код, а **ищет достижимое** из точки входа. Всё, до чего не дошли, — мусор.' },
      { title: 'Два множества', text: '`included` — какие модули попали в бандл, `used[путь]` — какие экспорты этого модуля понадобились. Начинаем с точки входа и растим оба множества, пока есть что добавлять.' },
      { title: 'include(path)', text: 'Отмечаем модуль включённым (один раз!), выполняем его `top` (всё, что модуль делает при запуске, — использование), и затягиваем соседей из `imports`, но только тех, у кого `sideEffects` не `false`. Такие «молчаливые» соседи ждут, пока кто-то обратится к их экспорту.' },
      { title: 'use(ref)', text: '`"lib.js#a"` режем по `#`. Включаем модуль (на случай, если он молчаливый и ещё не включён), проверяем, что экспорт существует, помечаем использованным и **идём дальше по его телу**: `exports[name]` — список других экспортов, нужных этой функции. Проверка «уже использован» стоит до рекурсии — она останавливает циклы.' },
      { title: 'Упорядочить ответ', text: 'Модули — `Object.keys(modules)`, отфильтрованные по `included`; имена экспортов — `Object.keys(exports)`, отфильтрованные по `used`. Так порядок не зависит от того, в какой последовательности мы случайно обошли граф.' },
    ],
    mistakes: [
      'Включать все `imports` без проверки `sideEffects`: молчаливые модули, которыми никто не пользуется, остаются в бандле.',
      'Выбрасывать модуль без `sideEffects: false`, если из него «ничего не берут»: он мог что-то делать при запуске (регистрировать обработчик, дополнять `Array.prototype`).',
      'Проверять «уже использован» после рекурсивного вызова: цикл `ping → pong → ping` не закончится.',
    ],
  },
  hints: [
    'Две вспомогательные функции, вызывающие друг друга: `include(path)` и `use(ref)`.',
    'Защита от повторов: у `include` — `Set` включённых модулей, у `use` — `Set` использованных имён.',
    'Для имён в нужном порядке отфильтруй `Object.keys(modules[path].exports)` по `used`.',
  ],
});

export const splitChunksExercise = exercise({
  id: 'bundlers-split-chunks',
  title: 'splitChunks: разрезать граф на чанки',
  level: 'S',
  starter: `
// Граф уже построен, осталось решить, какие модули в каких файлах-чанках окажутся.
// modules: { путь: { deps: [пути статических импортов], lazy: [пути динамических import()] } }
// splitChunks(modules, entry) -> { chunks, loads }
//   • чанк 'main': точка входа и всё, что достижимо от неё по deps (статически);
//   • «корень» — модуль, на который указывает чей-то lazy, если его нет в main. Корни находим по всему загруженному коду:
//     в main и в чанках других корней (ленивый импорт внутри ленивого);
//   • в чанк корня попадает всё, что достижимо от корня по deps и не лежит в main (main уже загружен);
//   • если модуль достижим от нескольких корней, он идёт в общий чанк с именем 'common(корень1+корень2)'
//     (корни — в порядке обнаружения); если от одного — в чанк с именем этого корня (например 'admin.js');
//   • chunks: { имя чанка: [пути в порядке ключей modules] }; сначала 'main'. Недостижимые от entry модули игнорируются;
//   • loads: { корень: [имена чанков, которые надо загрузить, чтобы открыть этот корень] }, имена отсортированы
//     обычным .sort(). Чанк main в loads не входит.
function splitChunks(modules, entry) {
  return { chunks: {}, loads: {} };
}
`,
  solution: `
function splitChunks(modules, entry) {
  const reach = (root) => {
    const seen = new Set();
    const stack = [root];
    while (stack.length) {
      const p = stack.pop();
      if (seen.has(p)) continue;
      seen.add(p);
      for (const d of modules[p].deps) stack.push(d);
    }
    return seen;
  };

  const main = reach(entry);

  const roots = [];
  const scan = (members) => {
    for (const p of Object.keys(modules)) {
      if (!members.has(p)) continue;
      for (const l of modules[p].lazy) {
        if (!main.has(l) && !roots.includes(l)) roots.push(l);
      }
    }
  };
  scan(main);
  const members = {};
  for (let i = 0; i < roots.length; i++) {
    const root = roots[i];
    members[root] = new Set([...reach(root)].filter((p) => !main.has(p)));
    scan(members[root]);
  }

  const owners = {};
  for (const root of roots) {
    for (const p of members[root]) (owners[p] = owners[p] || []).push(root);
  }
  const nameOf = (p) => (owners[p].length === 1 ? owners[p][0] : 'common(' + owners[p].join('+') + ')');

  const chunks = { main: [] };
  for (const p of Object.keys(modules)) {
    if (main.has(p)) chunks.main.push(p);
    else if (owners[p]) (chunks[nameOf(p)] = chunks[nameOf(p)] || []).push(p);
  }

  const loads = {};
  for (const root of roots) {
    loads[root] = [...new Set([...members[root]].map(nameOf))].sort();
  }
  return { chunks, loads };
}
`,
  tests: `
const node = (deps = [], lazy = []) => ({ deps, lazy });

it('без ленивых импортов — один чанк main', () => {
  const m = { 'main.js': node(['ui.js']), 'ui.js': node(), 'orphan.js': node() };
  expect(splitChunks(m, 'main.js')).toEqual({ chunks: { main: ['main.js', 'ui.js'] }, loads: {} });
});

it('динамический import() выделяет отдельный чанк', () => {
  const m = {
    'main.js': node(['ui.js'], ['admin.js']),
    'ui.js': node(),
    'admin.js': node(['charts.js']),
    'charts.js': node(),
  };
  const r = splitChunks(m, 'main.js');
  expect(r.chunks).toEqual({ main: ['main.js', 'ui.js'], 'admin.js': ['admin.js', 'charts.js'] });
  expect(r.loads).toEqual({ 'admin.js': ['admin.js'] });
});

it('то, что уже есть в main, в ленивый чанк не дублируется', () => {
  const m = {
    'main.js': node(['ui.js'], ['admin.js']),
    'ui.js': node(),
    'admin.js': node(['ui.js', 'tools.js']),
    'tools.js': node(),
  };
  expect(splitChunks(m, 'main.js').chunks['admin.js']).toEqual(['admin.js', 'tools.js']);
});

it('модуль, нужный двум ленивым чанкам, уходит в общий', () => {
  const m = {
    'main.js': node([], ['a.js', 'b.js']),
    'a.js': node(['shared.js']),
    'b.js': node(['shared.js']),
    'shared.js': node(),
  };
  const r = splitChunks(m, 'main.js');
  expect(r.chunks).toEqual({
    main: ['main.js'],
    'a.js': ['a.js'],
    'b.js': ['b.js'],
    'common(a.js+b.js)': ['shared.js'],
  });
  expect(r.loads['a.js']).toEqual(['a.js', 'common(a.js+b.js)']);
  expect(r.loads['b.js']).toEqual(['b.js', 'common(a.js+b.js)']);
});

it('ленивый импорт внутри ленивого чанка — свой чанк', () => {
  const m = {
    'main.js': node([], ['a.js']),
    'a.js': node([], ['b.js']),
    'b.js': node(),
  };
  const r = splitChunks(m, 'main.js');
  expect(Object.keys(r.chunks)).toEqual(['main', 'a.js', 'b.js']);
  expect(r.loads).toEqual({ 'a.js': ['a.js'], 'b.js': ['b.js'] });
});

it('ленивый импорт модуля, который и так есть в main, чанка не создаёт', () => {
  const m = { 'main.js': node(['ui.js'], ['ui.js']), 'ui.js': node() };
  expect(splitChunks(m, 'main.js')).toEqual({ chunks: { main: ['main.js', 'ui.js'] }, loads: {} });
});

it('циклы между модулями не зацикливают обход', () => {
  const m = {
    'main.js': node(['a.js'], ['x.js']),
    'a.js': node(['main.js']),
    'x.js': node(['y.js']),
    'y.js': node(['x.js']),
  };
  const r = splitChunks(m, 'main.js');
  expect(r.chunks).toEqual({ main: ['main.js', 'a.js'], 'x.js': ['x.js', 'y.js'] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Один большой бандл заставляет скачать админку тех, кто в неё не заходит. Динамический `import("./admin")` — подсказка сборщику: «этот кусок нужен позже». Он вырезает его в отдельный файл-чанк.' },
      { title: 'Достижимость по deps', text: 'Вспомогательная `reach(root)` — обход в глубину только по `deps` (статические связи «грузятся вместе»). `main = reach(entry)`.' },
      { title: 'Корни ленивых чанков', text: 'Корень — цель `lazy`, которой нет в `main`. Ищем цели среди модулей `main`, а затем среди модулей каждого найденного корня: так находится ленивый импорт внутри ленивого. Список `roots` растёт, пока цикл по нему идёт.' },
      { title: 'Владельцы модулей', text: 'Для каждого корня считаем `reach(root)` без модулей `main`. Для каждого модуля копим список корней, которым он нужен (`owners`). Один владелец — чанк носит имя корня; несколько — общий чанк `common(a.js+b.js)`.' },
      { title: 'loads', text: 'Чтобы открыть корень, нужны чанки, в которых лежат все его модули: берём имена по `nameOf`, убираем повторы через `Set`, сортируем. `main` уже загружен, поэтому в список не попадает.' },
    ],
    mistakes: [
      'Класть общий модуль в чанк первого найденного корня: второй корень тогда зависит от чужого чанка, который может быть не загружен.',
      'Дублировать в ленивый чанк модули из `main`: пользователь скачает их второй раз.',
      'Считать корнем любую цель `lazy`, даже если она уже статически входит в `main`: лишний, всегда пустой чанк.',
    ],
  },
  hints: [
    'Сначала `reach(root)` — обход по `deps` со `Set` посещённых. Им считаются и `main`, и содержимое каждого корня.',
    'Корни собирай по очереди: сначала цели `lazy` из `main`, потом цели `lazy` из модулей уже найденных корней.',
    'Для каждого модуля заведи список «кому он нужен». Длина 1 — имя корня, больше — `common(…)`.',
  ],
});
