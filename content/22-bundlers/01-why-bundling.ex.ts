import { exercise, quiz } from '../../src/data/types';

export const bundleWhyQuiz = quiz({
  id: 'bundlers-why-quiz',
  level: 'M',
  question: 'Браузеры умеют ES-модули, а HTTP/2 дёшево гоняет много файлов. Какие причины собирать бандл остаются? (несколько ответов)',
  options: [
    { text: 'Браузер не понимает TypeScript и JSX, а голые импорты вроде `import React from "react"` ему нечем разрешить в адрес файла', correct: true, explain: 'Сборщик превращает исходники в то, что браузер умеет исполнять, и подставляет реальные пути вместо имён пакетов.' },
    { text: 'Каскад запросов: браузер узнаёт об импортах файла только после его загрузки, поэтому цепочка из десяти уровней вложенности — десять последовательных круговых обходов сети', correct: true, explain: 'HTTP/2 убирает стоимость соединения, но не ожидание: зависимость нельзя запросить, пока не прочитан файл, который на неё ссылается.' },
    { text: 'Минификация, удаление неиспользуемого кода (tree shaking) и хеши в именах файлов для долгого кеширования', correct: true, explain: 'Это работа над всем графом модулей сразу, в отдельном браузерном файле её не сделать.' },
    { text: 'HTTP/2 делает число запросов бесплатным, поэтому сборка не даёт ничего, кроме совместимости', explain: 'Соединение стало дешевле, но задержки каскада, лишний код и отсутствие кеш-инвалидации никуда не делись.' },
  ],
});

export const cacheQuiz = quiz({
  id: 'bundlers-cache-quiz',
  level: 'M',
  question: 'Вы раздаёте сайт: `index.html` ссылается на `app.3fa9c1d2.js`. Какая политика кеширования разумна?',
  options: [
    { text: '`app.3fa9c1d2.js` — `Cache-Control: max-age=31536000, immutable`; `index.html` — не кешировать надолго (всегда спрашивать сервер)', correct: true, explain: 'Имя файла зависит от содержимого, поэтому оно «навсегда» то же самое. Новая сборка даёт новое имя, а узнают о нём из свежего HTML.' },
    { text: 'Кешировать на год и `index.html`, и `app.js`: так быстрее всего', explain: 'Пользователи годами будут видеть старый HTML, который ссылается на старые файлы; обновление им не доедет.' },
    { text: 'Ничего не кешировать: так пользователи всегда получают свежую версию', explain: 'Свежесть гарантирована, но каждый визит скачивает весь бандл заново, хотя файл с тем же хешем не менялся.' },
    { text: 'Кешировать только `index.html`, а JS отдавать без кеша', explain: 'Наоборот: HTML маленький и должен быть свежим, а тяжёлые файлы с хешем как раз выгодно кешировать надолго.' },
  ],
});

export const parseImportsExercise = exercise({
  id: 'bundlers-parse-imports',
  title: 'parseImports: найти зависимости модуля',
  level: 'J',
  starter: `
// Бандлер начинает с вопроса «от чего зависит этот файл?». Ответим на него регулярками (настоящие инструменты
// используют парсер, но суть та же).
// parseImports(source) -> { static: string[], dynamic: string[] }
//   • static: пути из 'import ... from "x"', 'import "x"', 'export ... from "x"' (в том числе 'export * from'),
//     импорт может занимать несколько строк;
//   • dynamic: пути из import('x') — только если аргумент строка в кавычках; import(name) пропускаем;
//   • комментарии (// ... и /* ... */) игнорируются;
//   • каждый путь один раз, в порядке первого появления.
function parseImports(source) {
  return { static: [], dynamic: [] };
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
`,
  tests: `
it('все формы статического импорта', () => {
  const src = [
    "import React from 'react';",
    'import { a, b as c } from "./utils";',
    "import * as all from './all';",
    "import './side-effect.css';",
    "export { x } from './x';",
    "export * from './y';",
  ].join('\\n');
  expect(parseImports(src).static).toEqual(['react', './utils', './all', './side-effect.css', './x', './y']);
});

it('многострочный импорт', () => {
  const src = "import {\\n  one,\\n  two,\\n} from './many';\\nconst z = 1;";
  expect(parseImports(src).static).toEqual(['./many']);
});

it('динамический импорт отдельно, нестроковый пропускается', () => {
  const src = "const a = import('./lazy');\\nconst b = import(name);\\nconst c = await import(\\"./other\\");";
  const r = parseImports(src);
  expect(r.dynamic).toEqual(['./lazy', './other']);
  expect(r.static).toEqual([]);
});

it('комментарии игнорируются', () => {
  const src = "// import a from './a';\\n/* import b from './b'; */\\nimport c from './c'; // import d from './d'";
  expect(parseImports(src).static).toEqual(['./c']);
});

it('дубли убираются, порядок первого появления', () => {
  const src = "import a from './a';\\nimport { b } from './b';\\nexport { a2 } from './a';";
  expect(parseImports(src).static).toEqual(['./a', './b']);
});

it('обычные export и строки с from не путаются с импортами', () => {
  const src = "export const fromage = 'brie';\\nexport function f() { return 1; }\\nexport default 5;";
  expect(parseImports(src)).toEqual({ static: [], dynamic: [] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Граф модулей строится по результату этой функции: пути из `static` — зависимости, которые нужны сразу, а из `dynamic` — отдельные чанки, подгружаемые позже.' },
      { title: 'Сначала убрать комментарии', text: 'Закомментированный `import` не зависимость. Одним `replace` с двумя ветвями (`/* … */` и `// …`) вычищаем всё до поиска.', code: `const code = source.replace(/\\/\\*[\\s\\S]*?\\*\\/|\\/\\/[^\\n]*/g, '');` },
      { title: 'Один шаблон на все статические формы', text: 'После `import` или `export` может идти список имён и слово `from`, а может — сразу строка (`import "x.css"`). Поэтому часть «имена + from» необязательная: `(?:[^\'"();]*?\\s+from\\s+)?`. Запрет на кавычки, скобки и `;` не даёт шаблону «уехать» за конец оператора.' },
      { title: 'Динамический — отдельным шаблоном', text: '`import(` со строкой внутри. Если аргумент — переменная, шаблон не совпадёт, и мы её пропустим: заранее не узнать, что там будет.' },
      { title: 'Дубли', text: '`[...new Set(list)]` убирает повторы и сохраняет порядок первого появления.' },
    ],
    mistakes: [
      'Забыть убрать комментарии: закомментированный импорт попадёт в граф, и сборщик попытается его найти.',
      'Требовать обязательный `from`: тогда `import "./style.css"` (импорт ради побочного эффекта) потеряется.',
      'Использовать жадное `.*` вместо `[^\'"();]*?`: шаблон «съест» кусок кода между двумя разными операторами.',
    ],
  },
  hints: [
    'Начни с удаления комментариев: хватит одного регулярного выражения с флагом `g`.',
    'Часть «что импортируем + слово from» необязательна — оберни её в `(?: … )?`.',
    'Для списка результатов без повторов: `[...new Set(массив)]`.',
  ],
});

export const hashAssetsExercise = exercise({
  id: 'bundlers-hash-assets',
  title: 'hashedName и buildManifest: имена файлов с хешем содержимого',
  level: 'M',
  starter: `
// Хеш — короткий «отпечаток» содержимого: то же содержимое всегда даёт тот же отпечаток, а любое изменение — другой.
// fnv1a уже написана, её менять не нужно: она превращает строку в 8 шестнадцатеричных символов.
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// hashedName(name, content) -> имя с хешем перед последним расширением:
//   ('app.js', код)            -> 'app.3fa9c1d2.js'
//   ('vendor.min.js', код)     -> 'vendor.min.3fa9c1d2.js'
//   ('assets/logo.svg', код)   -> 'assets/logo.3fa9c1d2.svg'
//   ('LICENSE', текст)         -> 'LICENSE.3fa9c1d2'      (нет расширения — хеш в конец)
function hashedName(name, content) {
  return null;
}

// buildManifest(files) -> { исходное_имя: имя_с_хешем } для объекта { имя: содержимое }.
// Манифест нужен, чтобы подставить новые имена в HTML.
function buildManifest(files) {
  return null;
}
`,
  solution: `
function fnv1a(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

function hashedName(name, content) {
  const hash = fnv1a(content);
  if (/\\.[^./]+$/.test(name)) return name.replace(/(\\.[^./]+)$/, '.' + hash + '$1');
  return name + '.' + hash;
}

function buildManifest(files) {
  const manifest = {};
  for (const name of Object.keys(files)) manifest[name] = hashedName(name, files[name]);
  return manifest;
}
`,
  tests: `
it('хеш вставляется перед последним расширением', () => {
  expect(hashedName('app.js', 'let a = 1')).toMatch(/^app\\.[0-9a-f]{8}\\.js$/);
  expect(hashedName('vendor.min.js', 'x')).toMatch(/^vendor\\.min\\.[0-9a-f]{8}\\.js$/);
  expect(hashedName('assets/logo.svg', '<svg/>')).toMatch(/^assets\\/logo\\.[0-9a-f]{8}\\.svg$/);
});

it('без расширения хеш в конце; точка в каталоге не считается расширением', () => {
  expect(hashedName('LICENSE', 'MIT')).toMatch(/^LICENSE\\.[0-9a-f]{8}$/);
  expect(hashedName('v1.2/README', 'text')).toMatch(/^v1\\.2\\/README\\.[0-9a-f]{8}$/);
});

it('то же содержимое — то же имя, другое содержимое — другое', () => {
  expect(hashedName('app.js', 'console.log(1)')).toBe(hashedName('app.js', 'console.log(1)'));
  expect(hashedName('app.js', 'console.log(1)')).not.toBe(hashedName('app.js', 'console.log(2)'));
});

it('хеш зависит от содержимого, а не от имени', () => {
  const a = hashedName('a.js', 'same').split('.')[1];
  const b = hashedName('b.js', 'same').split('.')[1];
  expect(a).toBe(b);
});

it('манифест сопоставляет каждое исходное имя', () => {
  const files = { 'app.js': 'one', 'style.css': 'body{}' };
  const m = buildManifest(files);
  expect(Object.keys(m)).toEqual(['app.js', 'style.css']);
  expect(m['app.js']).toBe(hashedName('app.js', 'one'));
  expect(m['style.css']).toBe(hashedName('style.css', 'body{}'));
});

it('изменился один файл — изменилось только его имя', () => {
  const before = buildManifest({ 'app.js': 'v1', 'vendor.js': 'lib' });
  const after = buildManifest({ 'app.js': 'v2', 'vendor.js': 'lib' });
  expect(after['app.js']).not.toBe(before['app.js']);
  expect(after['vendor.js']).toBe(before['vendor.js']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Имя с хешем позволяет кешировать файл «навсегда»: изменился код — изменилось имя, браузер скачивает новый файл; не изменился — берёт из кеша.' },
      { title: 'Где вставлять хеш', text: 'Перед **последним** расширением: у `vendor.min.js` это `.js`. Расширение — точка и символы без точек и слэшей до конца: `/\\.[^./]+$/`. Так точка в имени каталога (`v1.2/README`) расширением не считается.' },
      { title: 'Подстановка', text: '`replace` с группой захвата: `\'$1\'` возвращает найденное расширение на место, а хеш встаёт перед ним.', code: `name.replace(/(\\.[^./]+)$/, '.' + hash + '$1')` },
      { title: 'Манифест', text: 'Обычный проход по ключам объекта: для каждого имени посчитать новое. В реальной сборке по манифесту потом переписывают ссылки в HTML.' },
    ],
    mistakes: [
      'Класть хеш в самый конец (`app.js.3fa9c1d2`): сервер перестанет определять тип файла по расширению.',
      'Считать хеш от имени файла, а не от содержимого: имя не изменится при правке кода, и кеш «залипнет».',
      'Использовать `lastIndexOf(\'.\')` по всему пути: для `v1.2/README` вставка окажется внутри каталога.',
    ],
  },
  hints: [
    'Хеш всегда один: `const hash = fnv1a(content)`. Дальше вопрос только в том, куда его вставить.',
    'Есть ли у имени расширение, проверь шаблоном `/\\.[^./]+$/`.',
    'Манифест — цикл `for…of` по `Object.keys(files)`.',
  ],
});

export const esmToCjsExercise = exercise({
  id: 'bundlers-esm-to-cjs',
  title: 'esmToCjs: мини-транспилятор import/export в require/exports',
  level: 'M',
  starter: `
// Бандл работает на CommonJS-рантайме (см. следующую задачу), поэтому import/export надо превратить в require/exports.
// esmToCjs(source) -> string. Каждый оператор занимает ОДНУ строку (кроме тела функций). Что нужно уметь:
//   import d from './m'            -> const d = require('./m').default;
//   import * as ns from './m'      -> const ns = require('./m');
//   import { a, b as c } from './m'-> const { a, b: c } = require('./m');
//   import './m'                   -> require('./m');
//   export const x = 1;            -> const x = 1;  и сразу после этой строки  exports.x = x;
//   export function f() {          -> перед функцией строка  exports.f = f;  (объявление поднимается, порядок не важен)
//   export default <выражение>;    -> exports.default = <выражение>;
//   export { a, b as c };          -> exports.a = a;  exports.c = b;
// Остальные строки не трогать.
function esmToCjs(source) {
  return source;
}
`,
  solution: `
function esmToCjs(source) {
  const q = "(['\\"][^'\\"]+['\\"])";
  return source
    .split('\\n')
    .map((line) => {
      let m;
      if ((m = line.match(new RegExp('^import\\\\s+\\\\*\\\\s+as\\\\s+(\\\\w+)\\\\s+from\\\\s+' + q + ';?\\\\s*$')))) return 'const ' + m[1] + ' = require(' + m[2] + ');';
      if ((m = line.match(new RegExp('^import\\\\s+(\\\\w+)\\\\s+from\\\\s+' + q + ';?\\\\s*$')))) return 'const ' + m[1] + ' = require(' + m[2] + ').default;';
      if ((m = line.match(new RegExp('^import\\\\s+\\\\{([^}]*)\\\\}\\\\s+from\\\\s+' + q + ';?\\\\s*$')))) {
        const names = m[1].trim().replace(/(\\w+)\\s+as\\s+(\\w+)/g, '$1: $2');
        return 'const { ' + names + ' } = require(' + m[2] + ');';
      }
      if ((m = line.match(new RegExp('^import\\\\s+' + q + ';?\\\\s*$')))) return 'require(' + m[1] + ');';
      if ((m = line.match(/^export\\s+default\\s+(.*?);?\\s*$/))) return 'exports.default = ' + m[1] + ';';
      if ((m = line.match(/^export\\s+(const|let|var)\\s+(\\w+)\\s*=(.*)$/))) return m[1] + ' ' + m[2] + ' =' + m[3] + '\\nexports.' + m[2] + ' = ' + m[2] + ';';
      if ((m = line.match(/^export\\s+(async\\s+)?function\\s+(\\w+)(.*)$/))) return 'exports.' + m[2] + ' = ' + m[2] + ';\\n' + (m[1] || '') + 'function ' + m[2] + m[3];
      if ((m = line.match(/^export\\s*\\{([^}]*)\\};?\\s*$/))) {
        return m[1].split(',').map((s) => s.trim()).filter(Boolean).map((s) => {
          const [local, outer] = s.split(/\\s+as\\s+/);
          return 'exports.' + (outer || local) + ' = ' + local + ';';
        }).join('\\n');
      }
      return line;
    })
    .join('\\n');
}
`,
  tests: `
// Выполняет результат как CommonJS-модуль; modules — словарь «путь -> exports» для require.
function run(code, modules = {}) {
  const exports = {};
  new Function('require', 'exports', code)((id) => modules[id], exports);
  return exports;
}

it('import по умолчанию, пространство имён и именованные', () => {
  const code = esmToCjs([
    "import d from './d';",
    "import * as ns from './ns';",
    "import { a, b as c } from './m';",
    'export const out = [d, ns.k, a, c];',
  ].join('\\n'));
  const exp = run(code, { './d': { default: 'D' }, './ns': { k: 'K' }, './m': { a: 'A', b: 'B' } });
  expect(exp.out).toEqual(['D', 'K', 'A', 'B']);
});

it('импорт ради побочного эффекта', () => {
  let called = 0;
  const code = esmToCjs("import './polyfill';\\nexport const ok = true;");
  const exp = run(code, new Proxy({}, { get: (_, id) => { if (id === './polyfill') called++; return {}; } }));
  expect(called).toBe(1);
  expect(exp.ok).toBe(true);
});

it('export const и export function', () => {
  const code = esmToCjs('export const x = 41;\\nexport function inc(n) {\\n  return n + 1;\\n}');
  const exp = run(code);
  expect(exp.x).toBe(41);
  expect(exp.inc(exp.x)).toBe(42);
});

it('export default и export-список с переименованием', () => {
  const code = esmToCjs("const a = 1;\\nconst b = 2;\\nexport { a, b as bee };\\nexport default a + b;");
  const exp = run(code);
  expect(exp.a).toBe(1);
  expect(exp.bee).toBe(2);
  expect(exp.default).toBe(3);
});

it('кавычки двойные, точка с запятой необязательна', () => {
  const code = esmToCjs('import d from "./d"\\nexport default d');
  expect(run(code, { './d': { default: 7 } }).default).toBe(7);
});

it('прочие строки остаются как есть', () => {
  const src = 'const z = 1;\\nconsole.log(z);';
  expect(esmToCjs(src)).toBe(src);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Рантайм бандла знает только `require` и `exports`. Транспилятор — это «переводчик» из одной модульной системы в другую; настоящие (Babel, SWC, esbuild) делают то же, но по дереву разбора, а не по строкам.' },
      { title: 'План: строка за строкой', text: 'Разбиваем исходник по `\\n`, каждую строку пробуем сопоставить с шаблонами по очереди, при первом совпадении возвращаем перевод, иначе строку не меняем. Порядок важен: `import * as` проверяем раньше `import x from`.' },
      { title: 'Именованные импорты', text: 'Различие в записи: в `import` переименование пишется `b as c`, а в деструктуризации — `b: c`. Одна замена: `replace(/(\\w+)\\s+as\\s+(\\w+)/g, \'$1: $2\')`.' },
      { title: 'Экспорты', text: '`export const x = 1` оставляем объявлением и добавляем `exports.x = x;`. Для функций строку `exports.f = f;` кладём **перед** объявлением: функция поднимается (hoisting), поэтому работает и для многострочного тела.' },
      { title: 'export { a, b as c }', text: 'Разобрать список через запятую; в паре `b as c` слева локальное имя, справа внешнее: `exports.c = b;`.' },
    ],
    mistakes: [
      'Перепутать направление в переименовании: `import { b as c }` даёт локальное имя `c`, значит `const { b: c }`, а не `{ c: b }`.',
      'Проверять `import x from` раньше `import * as`: звёздочка не `\\w`, но порядок защищает от случайных совпадений при расширении шаблонов.',
      'Ставить `exports.f = f` после тела функции построчно: многострочное тело оторвёт её от объявления. Перед объявлением безопасно.',
    ],
  },
  hints: [
    'Один список шаблонов, проверяемых по очереди; для каждой формы — свой `match`.',
    'Для `export function` строка `exports.имя = имя;` идёт перед функцией — hoisting сделает остальное.',
    'Имена из `{ a, b as c }` разбирай `split(\',\')` и `trim()`, затем разделяй по ` as `.',
  ],
});

export const runtimeExercise = exercise({
  id: 'bundlers-module-runtime',
  title: '🔧 createRuntime: рантайм модулей бандла',
  level: 'S',
  starter: `
// Бандл — это один файл со словарём модулей и крошечным «рантаймом», который их выполняет. Напишем его.
// createRuntime(defs) -> { require(id) }
//   defs: { 'id': function (module, exports, require) { ... } } — функции-обёртки модулей.
//   • require(id) выполняет модуль ОДИН раз, повторные вызовы возвращают тот же module.exports (кеш);
//   • в функцию модуля передаются module = { exports: {} }, exports (это тот же объект) и require;
//   • модуль может заменить module.exports целиком — require вернёт новое значение;
//   • неизвестный id -> Error("Cannot find module 'id'");
//   • циклы: если a требует b, а b требует a, то b получает ЧАСТИЧНО заполненный exports модуля a (без зависания);
//   • если модуль бросил ошибку, она летит наружу, а запись в кеше удаляется (повторный require выполнит модуль заново).
function createRuntime(defs) {
  return { require(id) { return null; } };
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
`,
  tests: `
it('выполняет модуль и возвращает exports', () => {
  const rt = createRuntime({
    main(module, exports, require) {
      exports.sum = require('math').add(1, 2);
    },
    math(module, exports) {
      exports.add = (a, b) => a + b;
    },
  });
  expect(rt.require('main').sum).toBe(3);
});

it('каждый модуль выполняется один раз', () => {
  let runs = 0;
  const rt = createRuntime({ once(module, exports) { runs++; exports.value = runs; } });
  rt.require('once');
  rt.require('once');
  expect(runs).toBe(1);
  expect(rt.require('once')).toBe(rt.require('once'));
});

it('exports и module.exports — один объект; module.exports можно заменить', () => {
  const rt = createRuntime({
    same(module, exports) { exports.same = module.exports === exports; },
    swap(module) { module.exports = function answer() { return 42; }; },
  });
  expect(rt.require('same').same).toBe(true);
  expect(rt.require('swap')()).toBe(42);
});

it('неизвестный модуль', () => {
  const rt = createRuntime({});
  expect(() => rt.require('ghost')).toThrow("Cannot find module 'ghost'");
});

it('циклическая зависимость: b видит частично заполненный a', () => {
  const rt = createRuntime({
    a(module, exports, require) {
      exports.early = 1;
      const b = require('b');
      exports.late = 2;
      exports.bSaw = b.sawEarly;
    },
    b(module, exports, require) {
      const a = require('a');
      exports.sawEarly = a.early;
      exports.sawLate = a.late;
    },
  });
  const a = rt.require('a');
  expect(a.bSaw).toBe(1);
  expect(rt.require('b').sawLate).toBeUndefined();
  expect(a.late).toBe(2);
});

it('упавший модуль не остаётся в кеше', () => {
  let attempts = 0;
  const rt = createRuntime({
    flaky(module, exports) {
      attempts++;
      if (attempts === 1) throw new Error('boom');
      exports.ok = true;
    },
  });
  expect(() => rt.require('flaky')).toThrow('boom');
  expect(rt.require('flaky').ok).toBe(true);
  expect(attempts).toBe(2);
});

it('не путает id с именами из прототипа объекта', () => {
  const rt = createRuntime({});
  expect(() => rt.require('toString')).toThrow('Cannot find module');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Без рантайма `require` в браузере не существует. Бандлер оборачивает каждый модуль в функцию и кладёт все в словарь; вот этот небольшой кусок кода и есть то, что делает словарь программой. Эту же схему в уроке 02 сгенерирует наш мини-бандлер.' },
      { title: 'План', text: '1) Кеш `{ id: module }`. 2) Если в кеше есть — вернуть `exports`. 3) Иначе создать `module`, **сразу положить в кеш**, выполнить обёртку, вернуть `module.exports`.' },
      { title: 'Почему кеш раньше выполнения', text: 'Если a требует b, а b — a, то второй `require(\'a\')` найдёт запись в кеше и вернёт то, что a успел положить в `exports` к этому моменту. Если положить в кеш после выполнения — получится бесконечная рекурсия.' },
      { title: 'Ошибки', text: 'Обернуть выполнение в `try/catch`: при ошибке удалить запись из кеша и пробросить ошибку дальше, иначе следующий `require` получит «полумодуль».' },
      { title: 'Неизвестный id', text: 'Проверять через `Object.prototype.hasOwnProperty.call(defs, id)`: обычное `id in defs` примет и `toString`.' },
    ],
    mistakes: [
      'Класть модуль в кеш после выполнения: цикл превращается в бесконечную рекурсию.',
      'Передавать в модуль новый `{}` как `exports` вместо `module.exports`: `module.exports === exports` перестанет выполняться.',
      'Возвращать из кеша `module`, а не `module.exports`: потребитель получит обёртку.',
    ],
  },
  hints: [
    'Нужен один объект-кеш и внутренняя функция `req(id)`, которую передают модулям как `require`.',
    'Запись в кеш создаётся до вызова `defs[id](...)`.',
    'При ошибке: `delete cache[id]; throw e;` в блоке `catch`.',
  ],
});
