import { exercise, lab, quiz } from '../../src/data/types';

// Общие помощники. Через String.raw: внутри регулярки с обратными слэшами остаются как написаны.
// Внутрь нельзя: обратные кавычки и ${.

const MODULE_FORMAT = String.raw`
function moduleFormat(file, type) {
  if (/\.d\.mts$|\.mjs$/.test(file)) return 'esm';
  if (/\.d\.cts$|\.cjs$/.test(file)) return 'cjs';
  if (/\.d\.ts$|\.js$/.test(file)) return type === 'module' ? 'esm' : 'cjs';
  return null;
}
`;

const GLOB = String.raw`
function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        i++;
        if (glob[i + 1] === '/') { i++; re += '(?:.*/)?'; } else re += '.*';
      } else re += '[^/]*';
    } else if (c === '?') re += '[^/]';
    else re += c.replace(/[.+^$(){}|[\]\\]/g, '\\$&');
  }
  return new RegExp('^' + re + '$');
}
`;

// ---------------------------------------------------------------------------
// 1. moduleFormat (J)
// ---------------------------------------------------------------------------

export const moduleFormatExercise = exercise({
  id: 'packages-module-format',
  title: 'moduleFormat: ESM это файл или CommonJS',
  level: 'J',
  starter: String.raw`
// moduleFormat(file, type) — какой модульной системой Node (и TypeScript) считает файл.
//   file — имя файла: 'index.mjs', 'index.cjs', 'index.js', 'index.d.ts', 'index.d.mts', 'index.d.cts', 'dist/a/index.js'
//   type — поле "type" из ближайшего package.json: 'module', 'commonjs' или undefined (его нет — значит commonjs)
// Правила:
//   .mjs и .d.mts — всегда 'esm'
//   .cjs и .d.cts — всегда 'cjs'
//   .js и .d.ts — зависят от type: 'module' → 'esm', иначе 'cjs'
//   всё остальное (.json, .css, .ts, .d.json.ts …) → null
function moduleFormat(file, type) {
  return null;
}
`,
  solution: MODULE_FORMAT,
  tests: String.raw`
it('.mjs и .cjs не зависят от type', () => {
  expect(moduleFormat('index.mjs', 'commonjs')).toBe('esm');
  expect(moduleFormat('index.mjs', undefined)).toBe('esm');
  expect(moduleFormat('index.cjs', 'module')).toBe('cjs');
});

it('.js зависит от type', () => {
  expect(moduleFormat('dist/index.js', 'module')).toBe('esm');
  expect(moduleFormat('dist/index.js', 'commonjs')).toBe('cjs');
  expect(moduleFormat('dist/index.js', undefined)).toBe('cjs');
});

it('файлы деклараций ведут себя так же', () => {
  expect(moduleFormat('index.d.mts', 'commonjs')).toBe('esm');
  expect(moduleFormat('index.d.cts', 'module')).toBe('cjs');
  expect(moduleFormat('index.d.ts', 'module')).toBe('esm');
  expect(moduleFormat('index.d.ts', undefined)).toBe('cjs');
});

it('остальное — null', () => {
  expect(moduleFormat('package.json', 'module')).toBe(null);
  expect(moduleFormat('styles.css', 'module')).toBe(null);
  expect(moduleFormat('src/index.ts', 'module')).toBe(null);
});

it('расширение смотрим по концу имени, а не по середине', () => {
  expect(moduleFormat('a.mjs.map', 'commonjs')).toBe(null);
  expect(moduleFormat('my.js.backup', 'module')).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Одно и то же имя `index.js` бывает ES-модулем и CommonJS — всё решает `"type"` в `package.json`. Расширения `.mjs` и `.cjs` — «явные»: они не зависят от соседних файлов. На этом правиле построена сборка библиотеки: сборщик кладёт рядом `index.mjs` и `index.js`, и Node сам понимает, кто есть кто.' },
      { title: 'Сначала явные расширения', text: 'Проверьте `.mjs`/`.d.mts` → `esm` и `.cjs`/`.d.cts` → `cjs`. Эти ветки не смотрят на `type`.', code: "if (/\\.d\\.mts$|\\.mjs$/.test(file)) return 'esm';" },
      { title: 'Потом зависимые', text: '`.js` и `.d.ts` — «как решит package.json». `type === "module"` → `esm`, всё остальное (в том числе `undefined`) → `cjs`.' },
      { title: 'Всё остальное — null', text: '`.json`, `.css`, обычный `.ts` — не про JS-модули. Регулярка с `$` привязана к концу имени, поэтому `a.mjs.map` под `.mjs` не попадает.' },
    ],
    mistakes: [
      'Искать подстроку без `$` в конце: `a.mjs.map` ошибочно станет `esm`.',
      'Считать `.d.ts` всегда CommonJS: в пакете с `"type": "module"` это файл деклараций для ESM.',
      'Забыть, что при отсутствии `"type"` Node считает `.js` файлом CommonJS.',
    ],
  },
  hints: [
    'Две ветки без `type`: оканчивается на `.mjs`/`.d.mts` → esm, на `.cjs`/`.d.cts` → cjs.',
    'Для `.js` и `.d.ts` сравните `type === "module"`.',
    'Регулярки с `$`: `/\\.mjs$/` — расширение ровно в конце имени.',
  ],
});

// ---------------------------------------------------------------------------
// 2. loadedCopies (M)
// ---------------------------------------------------------------------------

export const loadedCopiesExercise = exercise({
  id: 'packages-loaded-copies',
  title: 'loadedCopies: сколько копий библиотеки загрузит приложение',
  level: 'M',
  starter: String.raw`
// loadedCopies(exportsField, importers) — сколько РАЗНЫХ файлов библиотеки по пути '.' загрузится,
// если её подключают файлы разных форматов.
//   exportsField — поле exports из package.json библиотеки. Это либо строка, либо объект условий
//     ({ import: ..., require: ..., default: ... }), либо карта подпутей ({ '.': <то же самое>, './format': ... }).
//   importers — массив форматов файлов, которые подключают библиотеку: 'esm' (import) или 'cjs' (require).
// Как Node выбирает цель: условия перебираются в порядке ключей, берётся ПЕРВОЕ подходящее.
//   Подходящие условия: 'node', 'default' и 'import' (для esm) или 'require' (для cjs).
//   Условие может вести в строку или во вложенный объект условий — тогда ищем внутри так же.
//   Остальные ключи (например 'types') не подходят и пропускаются.
// Вернуть число различных путей-целей (один и тот же путь, найденный дважды, считается за одну копию).
// Если ни для одного файла цель не нашлась — они просто не считаются.
function loadedCopies(exportsField, importers) {
  return 0;
}
`,
  solution: String.raw`
function loadedCopies(exportsField, importers) {
  const entry =
    exportsField && typeof exportsField === 'object' && exportsField['.'] !== undefined
      ? exportsField['.']
      : exportsField;

  function pick(node, active) {
    if (typeof node === 'string') return node;
    if (!node || typeof node !== 'object') return null;
    for (const key of Object.keys(node)) {
      if (!active.has(key)) continue;
      const found = pick(node[key], active);
      if (found !== null) return found;
    }
    return null;
  }

  const targets = new Set();
  for (const format of importers) {
    const active = new Set(['node', 'default', format === 'esm' ? 'import' : 'require']);
    const target = pick(entry, active);
    if (target !== null) targets.add(target);
  }
  return targets.size;
}
`,
  tests: String.raw`
const dual = { import: './dist/index.mjs', require: './dist/index.js' };

it('приложение на ESM и зависимость на CJS грузят две копии', () => {
  expect(loadedCopies(dual, ['esm', 'cjs'])).toBe(2);
});

it('если все подключают одним способом — копия одна', () => {
  expect(loadedCopies(dual, ['esm', 'esm', 'esm'])).toBe(1);
  expect(loadedCopies(dual, ['cjs', 'cjs'])).toBe(1);
});

it('никто не подключает — ноль', () => {
  expect(loadedCopies(dual, [])).toBe(0);
});

it('типы в условиях пропускаются, вложенные условия раскрываются', () => {
  const nested = {
    import: { types: './dist/index.d.mts', default: './dist/index.mjs' },
    require: { types: './dist/index.d.ts', default: './dist/index.js' },
  };
  expect(loadedCopies(nested, ['esm', 'cjs'])).toBe(2);
  expect(loadedCopies(nested, ['esm'])).toBe(1);
});

it('один файл на оба формата — одна копия (ESM-only с default)', () => {
  expect(loadedCopies({ types: './dist/index.d.ts', default: './dist/index.js' }, ['esm', 'cjs'])).toBe(1);
  expect(loadedCopies('./dist/index.js', ['esm', 'cjs'])).toBe(1);
});

it('побеждает первое подходящее условие по порядку ключей', () => {
  expect(loadedCopies({ node: './dist/node.js', import: './dist/index.mjs', require: './dist/index.js' }, ['esm', 'cjs'])).toBe(1);
  expect(loadedCopies({ import: './dist/index.mjs', default: './dist/index.js' }, ['esm', 'cjs'])).toBe(2);
});

it('карта подпутей: смотрим на "."', () => {
  const map = {
    '.': dual,
    './format': { import: './dist/format.mjs', require: './dist/format.js' },
  };
  expect(loadedCopies(map, ['esm', 'cjs'])).toBe(2);
  expect(loadedCopies(map, ['esm'])).toBe(1);
});

it('условие, подходящее никому, даёт ноль целей', () => {
  expect(loadedCopies({ browser: './dist/browser.js' }, ['esm', 'cjs'])).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Node держит кеш модулей **по пути файла**. Если ESM-код и CJS-код получили разные пути (`index.mjs` и `index.js`), то это две независимые копии со своим состоянием — dual package hazard. Задача считает такие копии.' },
      { title: 'Карта подпутей или условия?', text: 'Если у `exportsField` есть ключ `"."` — берём его значение, иначе само поле и есть условия для точки входа.', code: "const entry = exportsField && typeof exportsField === 'object' && exportsField['.'] !== undefined ? exportsField['.'] : exportsField;" },
      { title: 'Выбор цели: первое подходящее', text: 'Рекурсивная `pick(node, active)`: строка — готовый ответ; объект — идём по ключам **в порядке записи**, пропускаем неподходящие, на первом подходящем спускаемся глубже. Если внутри ничего не нашлось (`null`) — пробуем следующий ключ.' },
      { title: 'Множество целей', text: 'Для каждого файла-импортёра считаем цель и кладём в `Set`: одинаковые пути схлопнутся. Размер множества — число копий.' },
    ],
    mistakes: [
      'Считать копии по числу импортёров, а не по числу различных путей.',
      'Не пропускать условие `types`: оно не подходит Node и не должно давать цель.',
      'Брать не первое подходящее условие, а последнее, — порядок ключей в exports важен.',
    ],
  },
  hints: [
    'Нужен `Set` из найденных путей; ответ — его размер.',
    'Подходящие ключи: `node`, `default` и один из `import`/`require` по формату импортёра.',
    'Рекурсия: значение условия может быть объектом — ищем внутри тем же правилом.',
  ],
});

// ---------------------------------------------------------------------------
// 3. buildExportsMap (M)
// ---------------------------------------------------------------------------

export const buildExportsMapExercise = exercise({
  id: 'packages-build-exports-map',
  title: 'buildExportsMap: поле exports по тому, что собрал tsup',
  level: 'M',
  starter: String.raw`
// buildExportsMap(entries, dist, type) — собрать поле "exports" для package.json.
//   entries — точки входа: { '.': 'index', './format': 'format' } (подпуть → имя файла в dist без расширения)
//   dist    — имена файлов, которые лежат в dist/: ['index.mjs', 'index.js', 'index.d.mts', 'index.d.ts', ...]
//   type    — поле "type" из package.json: 'module' или 'commonjs'
// Расширения файлов:
//   type 'commonjs':  ESM → .mjs (типы .d.mts),  CJS → .js  (типы .d.ts)
//   type 'module':    ESM → .js  (типы .d.ts),   CJS → .cjs (типы .d.cts)
// Для каждой точки входа:
//   - ветка формата есть, только если лежит её JS-файл. Если лежит и файл типов — ветка { types, default } (types первым),
//     иначе — просто строка './dist/<файл>'. Пути всегда начинаются с './dist/'.
//   - есть обе ветки → { import: <ветка ESM>, require: <ветка CJS> } (именно в этом порядке)
//   - есть одна ветка → значение точки входа и есть эта ветка (без обёртки import/require)
//   - нет ни одной → throw new Error('No build output for ' + подпуть)
// В конце результата всегда добавить './package.json': './package.json' (последним ключом).
function buildExportsMap(entries, dist, type) {
  return null;
}
`,
  solution: String.raw`
function buildExportsMap(entries, dist, type) {
  const esm = type === 'module' ? { js: '.js', dts: '.d.ts' } : { js: '.mjs', dts: '.d.mts' };
  const cjs = type === 'module' ? { js: '.cjs', dts: '.d.cts' } : { js: '.js', dts: '.d.ts' };

  function branch(base, ext) {
    if (!dist.includes(base + ext.js)) return null;
    const js = './dist/' + base + ext.js;
    if (!dist.includes(base + ext.dts)) return js;
    return { types: './dist/' + base + ext.dts, default: js };
  }

  const result = {};
  for (const subpath of Object.keys(entries)) {
    const base = entries[subpath];
    const i = branch(base, esm);
    const r = branch(base, cjs);
    if (!i && !r) throw new Error('No build output for ' + subpath);
    result[subpath] = i && r ? { import: i, require: r } : i || r;
  }
  result['./package.json'] = './package.json';
  return result;
}
`,
  tests: String.raw`
const dist = ['index.mjs', 'index.js', 'index.d.mts', 'index.d.ts', 'format.mjs', 'format.js', 'format.d.mts', 'format.d.ts'];

it('commonjs-пакет: .mjs для import и .js для require, типы рядом', () => {
  expect(buildExportsMap({ '.': 'index' }, dist, 'commonjs')).toEqual({
    '.': {
      import: { types: './dist/index.d.mts', default: './dist/index.mjs' },
      require: { types: './dist/index.d.ts', default: './dist/index.js' },
    },
    './package.json': './package.json',
  });
});

it('type module: расширения меняются местами', () => {
  const d = ['index.js', 'index.cjs', 'index.d.ts', 'index.d.cts'];
  expect(buildExportsMap({ '.': 'index' }, d, 'module')).toEqual({
    '.': {
      import: { types: './dist/index.d.ts', default: './dist/index.js' },
      require: { types: './dist/index.d.cts', default: './dist/index.cjs' },
    },
    './package.json': './package.json',
  });
});

it('порядок ключей важен: types первым, import раньше require, package.json последним', () => {
  const out = buildExportsMap({ '.': 'index' }, dist, 'commonjs');
  expect(Object.keys(out['.'])).toEqual(['import', 'require']);
  expect(Object.keys(out['.'].import)).toEqual(['types', 'default']);
  expect(Object.keys(out['.'].require)).toEqual(['types', 'default']);
  expect(Object.keys(out)).toEqual(['.', './package.json']);
});

it('несколько точек входа', () => {
  const out = buildExportsMap({ '.': 'index', './format': 'format' }, dist, 'commonjs');
  expect(Object.keys(out)).toEqual(['.', './format', './package.json']);
  expect(out['./format'].require).toEqual({ types: './dist/format.d.ts', default: './dist/format.js' });
});

it('без файлов типов ветка — просто строка', () => {
  expect(buildExportsMap({ '.': 'index' }, ['index.mjs', 'index.js'], 'commonjs')['.']).toEqual({
    import: './dist/index.mjs',
    require: './dist/index.js',
  });
});

it('одного формата достаточно — обёртка import/require не нужна', () => {
  expect(buildExportsMap({ '.': 'index' }, ['index.mjs', 'index.d.mts'], 'commonjs')['.']).toEqual({
    types: './dist/index.d.mts',
    default: './dist/index.mjs',
  });
  expect(buildExportsMap({ '.': 'index' }, ['index.js'], 'commonjs')['.']).toBe('./dist/index.js');
  expect(buildExportsMap({ '.': 'index' }, ['index.js', 'index.d.ts'], 'module')['.']).toEqual({
    types: './dist/index.d.ts',
    default: './dist/index.js',
  });
});

it('нет ни одного выходного файла — понятная ошибка', () => {
  expect(() => buildExportsMap({ './utils': 'utils' }, dist, 'commonjs')).toThrow('No build output for ./utils');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что на входе, что на выходе', text: 'tsup положил в `dist/` файлы по правилу «формат → расширение». Нам нужно описать это в `exports` так, чтобы Node, сборщик и TypeScript пошли каждый в свой файл. Исходная проблема: расширения зависят от `"type"` — для `commonjs` ESM-файл называется `.mjs`, для `module` — `.js`.' },
      { title: 'Таблица расширений', text: 'Заведите две пары: `esm = { js, dts }` и `cjs = { js, dts }` в зависимости от `type`. Дальше код один и тот же — он работает с этими парами, а не с `if (type === …)` в каждой строке.' },
      { title: 'Ветка формата', text: 'Функция `branch(base, ext)`: нет JS-файла → `null`; есть JS, нет типов → строка; есть оба → объект `{ types, default }` (ключ `types` записан первым, иначе TypeScript его не увидит).' },
      { title: 'Склейка', text: 'Обе ветки → `{ import, require }`; одна → она сама (если пакет только ESM, условия формата не нужны); ни одной → ошибка с именем подпути. После цикла добавьте `./package.json`: его просят инструменты и некоторые сборщики.' },
    ],
    mistakes: [
      'Записать `default` раньше `types`: TypeScript читает условия по порядку и до `types` не дойдёт.',
      'Положить один `types` на уровне `exports["."]` для обоих форматов: файл `.d.ts` не может одновременно описывать и ESM, и CJS (attw ругается «Masquerading as CJS»).',
      'Забыть про `./package.json`: часть инструментов читает его через `require("pkg/package.json")` и получит ERR_PACKAGE_PATH_NOT_EXPORTED.',
    ],
  },
  hints: [
    'Сделайте вспомогательную функцию `branch(base, ext)`, которая возвращает `null`, строку или объект `{ types, default }`.',
    'Расширения: `commonjs` — ESM `.mjs`/`.d.mts`, CJS `.js`/`.d.ts`; `module` — ESM `.js`/`.d.ts`, CJS `.cjs`/`.d.cts`.',
    'Если есть только одна ветка, подпуть получает её значение без обёртки `import`/`require`.',
  ],
});

// ---------------------------------------------------------------------------
// 4. checkPackage (M)
// ---------------------------------------------------------------------------

export const checkPackageExercise = exercise({
  id: 'packages-check-package',
  title: 'checkPackage: мини-publint для package.json',
  level: 'M',
  starter: String.raw`
// checkPackage(pkg, files) — найти типичные ошибки в package.json библиотеки.
//   pkg   — разобранный package.json (поля type, main, module, types, exports);
//   files — пути файлов, которые попадут в tarball: ['package.json', 'dist/index.js', ...] (без './').
// Вернуть массив строк вида '<код> <место>', ОТСОРТИРОВАННЫЙ обычным .sort(). Нет проблем — [].
// moduleFormat(file, type) готова (из первой задачи), at(where, key) строит место: at('exports', '.') → 'exports["."]',
// at('exports["."]', 'import') → 'exports["."].import'.
//
// exports бывает: строкой; объектом условий (ключи не начинаются с '.'); картой подпутей (ключи '.', './format', …).
// Правила:
//  1. 'module-without-exports module' — в pkg есть "module", но нет "exports".
//  2. Для каждого объекта УСЛОВИЙ внутри exports (место — путь до объекта, например 'exports["."]'):
//       'types-not-first <место>'        — ключ "types" есть, но он не первый;
//       'default-not-last <место>'       — ключ "default" есть, но он не последний;
//       'types-format-mismatch <место>'  — "types" — строка, и хотя бы у одной другой строки-соседа формат файла
//                                          (moduleFormat с pkg.type) отличается от формата файла в "types".
//  3. 'condition-extension <место>' — строка лежит под условием import, но это .cjs или .d.cts; или под require,
//       но это .mjs или .d.mts. Условие может быть выше по вложенности (ближайшее import/require вверх по пути).
//  4. 'missing-file <место>' — строка-путь из main, module, types (место 'main', 'module', 'types') или из exports
//       (пути со звёздочкой '*' пропускаем) указывает на файл, которого нет в files.
//       Путь сравниваем без начального './'.
${MODULE_FORMAT}
function at(where, key) {
  return where + (key[0] === '.' ? '[' + JSON.stringify(key) + ']' : '.' + key);
}

function checkPackage(pkg, files) {
  return null;
}
`,
  solution: String.raw`
${MODULE_FORMAT}
function at(where, key) {
  return where + (key[0] === '.' ? '[' + JSON.stringify(key) + ']' : '.' + key);
}

function checkPackage(pkg, files) {
  const problems = [];
  const norm = (p) => p.replace(/^\.\//, '');

  function checkFile(where, path) {
    if (path.includes('*')) return;
    if (!files.includes(norm(path))) problems.push('missing-file ' + where);
  }

  if (pkg.module !== undefined && pkg.exports === undefined) problems.push('module-without-exports module');
  for (const key of ['main', 'module', 'types']) {
    if (typeof pkg[key] === 'string') checkFile(key, pkg[key]);
  }

  function walk(node, where, cond) {
    if (typeof node === 'string') {
      if (cond === 'import' && /\.cjs$|\.d\.cts$/.test(node)) problems.push('condition-extension ' + where);
      if (cond === 'require' && /\.mjs$|\.d\.mts$/.test(node)) problems.push('condition-extension ' + where);
      checkFile(where, node);
      return;
    }
    if (!node || typeof node !== 'object') return;
    const keys = Object.keys(node);
    if (keys.some((k) => k[0] === '.')) {
      for (const k of keys) walk(node[k], at(where, k), null);
      return;
    }
    if (keys.includes('types') && keys[0] !== 'types') problems.push('types-not-first ' + where);
    if (keys.includes('default') && keys[keys.length - 1] !== 'default') problems.push('default-not-last ' + where);
    if (typeof node.types === 'string') {
      const typesFormat = moduleFormat(node.types, pkg.type);
      const differs = keys.some(
        (k) => k !== 'types' && typeof node[k] === 'string' && moduleFormat(node[k], pkg.type) !== typesFormat,
      );
      if (differs) problems.push('types-format-mismatch ' + where);
    }
    for (const k of keys) walk(node[k], at(where, k), k === 'import' || k === 'require' ? k : cond);
  }

  if (pkg.exports !== undefined) walk(pkg.exports, 'exports', null);
  return problems.sort();
}
`,
  tests: String.raw`
const files = ['package.json', 'dist/index.js', 'dist/index.mjs', 'dist/index.d.ts', 'dist/index.d.mts'];

it('правильный пакет — проблем нет', () => {
  const pkg = {
    type: 'commonjs',
    main: './dist/index.js',
    module: './dist/index.mjs',
    types: './dist/index.d.ts',
    exports: {
      '.': {
        import: { types: './dist/index.d.mts', default: './dist/index.mjs' },
        require: { types: './dist/index.d.ts', default: './dist/index.js' },
      },
      './package.json': './package.json',
    },
  };
  expect(checkPackage(pkg, files)).toEqual([]);
});

it('ESM-only пакет с type module — без проблем', () => {
  const pkg = { type: 'module', exports: { types: './dist/index.d.ts', default: './dist/index.js' } };
  expect(checkPackage(pkg, ['dist/index.js', 'dist/index.d.ts'])).toEqual([]);
});

it('types последним и один .d.ts на оба формата', () => {
  const pkg = { exports: { '.': { import: './dist/index.mjs', require: './dist/index.js', types: './dist/index.d.ts' } } };
  expect(checkPackage(pkg, files)).toEqual([
    'types-format-mismatch exports["."]',
    'types-not-first exports["."]',
  ]);
});

it('default должен быть последним', () => {
  const pkg = { exports: { '.': { default: './dist/index.js', import: './dist/index.mjs' } } };
  expect(checkPackage(pkg, files)).toEqual(['default-not-last exports["."]']);
});

it('module без exports', () => {
  const pkg = { main: './dist/index.js', module: './dist/index.mjs' };
  expect(checkPackage(pkg, files)).toEqual(['module-without-exports module']);
});

it('расширение не соответствует условию, в том числе во вложенном объекте', () => {
  const pkg = {
    exports: {
      '.': {
        import: { types: './dist/index.d.ts', default: './dist/index.mjs' },
        require: { types: './dist/index.d.mts', default: './dist/index.mjs' },
      },
    },
  };
  expect(checkPackage(pkg, files)).toEqual([
    'condition-extension exports["."].require.default',
    'condition-extension exports["."].require.types',
    'types-format-mismatch exports["."].import',
  ]);
});

it('файлы из main/types/exports должны лежать в tarball', () => {
  const pkg = {
    main: './dist/index.cjs',
    types: './dist/missing.d.ts',
    exports: { '.': { import: './dist/gone.mjs', require: './dist/index.js' }, './*': './dist/*.js' },
  };
  expect(checkPackage(pkg, files)).toEqual([
    'missing-file exports["."].import',
    'missing-file main',
    'missing-file types',
  ]);
});

it('строка в exports и карта подпутей', () => {
  expect(checkPackage({ exports: './dist/nope.js' }, files)).toEqual(['missing-file exports']);
  expect(checkPackage({ exports: { '.': './dist/index.js', './x': './dist/x.js' } }, files)).toEqual(['missing-file exports["./x"]']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что мы пишем', text: 'Инструмент publint делает то же самое: читает `package.json` и список файлов и находит ошибки, которые иначе вскроются у потребителей. Мы реализуем шесть правил, каждое — настоящий случай, на который наткнётся каждый, кто публикует библиотеку.' },
      { title: 'Плоские поля', text: 'Правило «module без exports» и проверка `main`/`module`/`types` не требуют обхода дерева: три строки в начале функции.' },
      { title: 'Обход exports рекурсией', text: '`walk(node, where, cond)`: строка — проверяем расширение под условием и существование файла; объект с ключами-подпутями (`.`-ключи) — идём по каждому; объект условий — проверяем порядок и формат типов, затем спускаемся, передавая вниз ближайшее `import`/`require`.', code: "for (const k of keys) walk(node[k], at(where, k), k === 'import' || k === 'require' ? k : cond);" },
      { title: 'types-format-mismatch', text: 'В объекте условий сравниваем формат файла из `types` с форматом каждой строки-соседки. Для `{ types: "index.d.mts", default: "index.mjs" }` оба `esm` — ок. Для плоского `{ import: "index.mjs", require: "index.js", types: "index.d.ts" }` у `types` формат `cjs`, а у `import` — `esm`: нашли несоответствие.' },
      { title: 'Сортировка', text: 'Результат — `problems.sort()`: порядок обхода не важен, тест не зависит от того, в каком порядке вы нашли проблемы.' },
    ],
    mistakes: [
      'Проверять `types-not-first` только в корне `exports`, а не в каждом объекте условий.',
      'Не пропускать пути со звёздочкой в `missing-file`: `./dist/*.js` — шаблон, а не файл.',
      'Считать ключи `.`/`./format` условиями: условия (`import`, `types`) — это другой уровень.',
    ],
  },
  hints: [
    'Начните с плоских проверок (`module`, `main`, `types`), потом напишите рекурсивный `walk`.',
    'Различайте узлы: строка → лист; объект с ключами на «.» → карта подпутей; иначе → условия.',
    'Для `condition-extension` передавайте вниз ближайшее `import`/`require` третьим аргументом.',
  ],
});

// ---------------------------------------------------------------------------
// 5. packFiles (S)
// ---------------------------------------------------------------------------

export const packFilesExercise = exercise({
  id: 'packages-pack-files',
  title: '🔧 packFiles: что попадёт в tarball (мини npm pack)',
  level: 'S',
  starter: String.raw`
// packFiles(pkg, paths, ignores) — какие файлы npm положит в архив при публикации.
//   pkg     — package.json (нужны files и main);
//   paths   — все файлы проекта (пути с '/', без './'): ['package.json', 'src/a.ts', 'dist/index.js', ...];
//   ignores — тексты файлов игнорирования: { '.npmignore': 'src\n', 'dist/.npmignore': '*.map', '.gitignore': '...' }.
// Вернуть отсортированный (.sort()) массив путей.
//
// Порядок работы:
//  1. Всегда ИСКЛЮЧАЮТСЯ: всё внутри node_modules и .git (на любой глубине), а также файлы с именем .DS_Store, .npmrc,
//     package-lock.json, .gitignore, .npmignore и файлы *.orig.
//  2. Если в pkg есть массив files: берём только то, что он выбирает. Элементы разбираются по порядку, «последний
//     совпавший побеждает»: обычный элемент включает, элемент с '!' в начале выключает. Все элементы — от корня пакета.
//     Элемент 'dist' выбирает и сам путь, и всё, что лежит внутри такой папки.
//     Если files нет — берём все файлы.
//  3. Файлы игнорирования. В каждой папке действует один файл: .npmignore, а если его нет — .gitignore.
//     Файл папки D применяется к путям внутри D (путь считается относительно D); более глубокие папки решают позже
//     и перекрывают более мелкие. В режиме files корневой файл НЕ применяется, вложенные — применяются;
//     без files применяются и корневой.
//     Строки: пустые и начинающиеся с '#' пропускаем; '!' в начале — «вернуть»; завершающий '/' отбрасываем;
//     если в шаблоне есть '/' — он привязан к папке файла игнорирования, иначе он сопоставляется с именем на любой
//     глубине. Шаблон, совпавший с папкой, выбирает и всё внутри неё. Снова «последний совпавший побеждает».
//  4. Всегда ВКЛЮЧАЮТСЯ (если файл есть в paths и не исключён пунктом 1): корневой package.json, корневые файлы
//     README*, LICENSE*, LICENCE* (регистр не важен) и файл, путь которого в pkg.main записан в точности так же, как в paths
//     (то есть 'dist/index.js'; запись './dist/index.js' npm 11 сама не подхватывает — проверено).
// globToRegExp(glob) даёт RegExp для шаблона: * — любые символы кроме '/', ** — включая '/', ? — один символ.
${GLOB}
function packFiles(pkg, paths, ignores) {
  return null;
}
`,
  solution: String.raw`
${GLOB}
function lastMatch(patterns, path, anchorAll) {
  let result = null;
  for (const raw of patterns) {
    let p = raw.trim();
    if (!p || p[0] === '#') continue;
    const negate = p[0] === '!';
    if (negate) p = p.slice(1);
    p = p.replace(/^\.\//, '').replace(/\/+$/, '');
    const anchored = anchorAll || p.includes('/');
    p = p.replace(/^\//, '');
    const re = globToRegExp(p);
    const parts = path.split('/');
    let hit = false;
    for (let i = 1; i <= parts.length && !hit; i++) {
      const subject = anchored ? parts.slice(0, i).join('/') : parts[i - 1];
      if (re.test(subject)) hit = true;
    }
    if (hit) result = !negate;
  }
  return result;
}

function packFiles(pkg, paths, ignores) {
  const NEVER_NAMES = ['.DS_Store', '.npmrc', 'package-lock.json', '.gitignore', '.npmignore'];
  const never = (path) => {
    const parts = path.split('/');
    const name = parts[parts.length - 1];
    return parts.includes('node_modules') || parts.includes('.git') || NEVER_NAMES.includes(name) || /\.orig$/.test(name);
  };

  const hasFiles = Array.isArray(pkg.files);
  const main = typeof pkg.main === 'string' ? pkg.main : null;
  const result = [];

  for (const path of paths) {
    if (never(path)) continue;

    const forced = path === 'package.json' || /^(readme|license|licence)(\..*)?$/i.test(path) || path === main;
    let keep = true;

    if (hasFiles) keep = lastMatch(pkg.files, path, true) === true;

    if (keep) {
      const parts = path.split('/');
      let ignored = false;
      for (let depth = hasFiles ? 1 : 0; depth < parts.length; depth++) {
        const dir = parts.slice(0, depth).join('/');
        const prefix = dir ? dir + '/' : '';
        const text = ignores[prefix + '.npmignore'] !== undefined ? ignores[prefix + '.npmignore'] : ignores[prefix + '.gitignore'];
        if (text === undefined) continue;
        const verdict = lastMatch(text.split('\n'), parts.slice(depth).join('/'), false);
        if (verdict !== null) ignored = verdict;
      }
      if (ignored) keep = false;
    }

    if (keep || forced) result.push(path);
  }
  return result.sort();
}
`,
  tests: String.raw`
const paths = [
  '.DS_Store', '.env', '.npmrc', 'CHANGELOG.md', 'LICENSE', 'README.md', 'package-lock.json', 'package.json',
  'docs/guide.md', 'src/a.ts', 'dist/index.js', 'dist/index.js.map',
  'dist/__tests__/a.test.js', 'dist/sub/x.js', 'node_modules/x/i.js',
];
const pkg = (extra) => ({ name: 'pk', version: '1.0.0', ...extra });

it('без files и без ignore — всё, кроме служебного (и .env в том числе!)', () => {
  expect(packFiles(pkg({}), paths, {})).toEqual([
    '.env', 'CHANGELOG.md', 'LICENSE', 'README.md', 'dist/__tests__/a.test.js', 'dist/index.js', 'dist/index.js.map',
    'dist/sub/x.js', 'docs/guide.md', 'package.json', 'src/a.ts',
  ]);
});

it('files: папка включается целиком, плюс README, LICENSE и package.json сами', () => {
  expect(packFiles(pkg({ files: ['dist'] }), paths, {})).toEqual([
    'LICENSE', 'README.md', 'dist/__tests__/a.test.js', 'dist/index.js', 'dist/index.js.map', 'dist/sub/x.js', 'package.json',
  ]);
});

it('files с исключениями через "!"', () => {
  const files = ['dist', '!dist/**/*.map', '!dist/__tests__'];
  expect(packFiles(pkg({ main: 'dist/index.js', files }), paths, {})).toEqual([
    'LICENSE', 'README.md', 'dist/index.js', 'dist/sub/x.js', 'package.json',
  ]);
});

it('files со звёздочкой', () => {
  expect(packFiles(pkg({ files: ['dist/*.js'] }), paths, {})).toEqual(['LICENSE', 'README.md', 'dist/index.js', 'package.json']);
});

it('main включается, даже если files его не выбрал', () => {
  expect(packFiles(pkg({ main: 'src/a.ts', files: ['dist/index.js'] }), paths, {})).toEqual([
    'LICENSE', 'README.md', 'dist/index.js', 'package.json', 'src/a.ts',
  ]);
});

it('.npmignore: шаблоны без слэша — на любой глубине, со слэшем — от корня, "!" возвращает', () => {
  const ignores = { '.npmignore': '*.map\n/docs\n__tests__\n!dist/index.js.map\n' };
  expect(packFiles(pkg({}), paths, ignores)).toEqual([
    '.env', 'CHANGELOG.md', 'LICENSE', 'README.md', 'dist/index.js', 'dist/index.js.map', 'dist/sub/x.js', 'package.json', 'src/a.ts',
  ]);
});

it('"dist/*" и возврат одного файла', () => {
  const ignores = { '.npmignore': 'dist/*\n!dist/index.js\n' };
  expect(packFiles(pkg({}), paths, ignores)).toEqual([
    '.env', 'CHANGELOG.md', 'LICENSE', 'README.md', 'dist/index.js', 'docs/guide.md', 'package.json', 'src/a.ts',
  ]);
});

it('.npmignore главнее .gitignore в той же папке', () => {
  const ignores = { '.gitignore': 'dist\n.env\n', '.npmignore': 'src\ndocs\n' };
  expect(packFiles(pkg({}), paths, ignores)).toEqual([
    '.env', 'CHANGELOG.md', 'LICENSE', 'README.md', 'dist/__tests__/a.test.js', 'dist/index.js', 'dist/index.js.map', 'dist/sub/x.js', 'package.json',
  ]);
  expect(packFiles(pkg({}), paths, { '.gitignore': 'dist\n.env\n' })).toEqual([
    'CHANGELOG.md', 'LICENSE', 'README.md', 'docs/guide.md', 'package.json', 'src/a.ts',
  ]);
});

it('при files корневой .npmignore не действует, а вложенный — действует', () => {
  expect(packFiles(pkg({ files: ['dist'] }), paths, { '.npmignore': 'dist\n*.md\n' })).toEqual([
    'LICENSE', 'README.md', 'dist/__tests__/a.test.js', 'dist/index.js', 'dist/index.js.map', 'dist/sub/x.js', 'package.json',
  ]);
  expect(packFiles(pkg({ files: ['dist'] }), paths, { 'dist/.npmignore': '*.map\n' })).toEqual([
    'LICENSE', 'README.md', 'dist/__tests__/a.test.js', 'dist/index.js', 'dist/sub/x.js', 'package.json',
  ]);
});

it('README, LICENSE и package.json нельзя выгнать игнорированием', () => {
  const ignores = { '.npmignore': '*.md\nLICENSE\npackage.json\n' };
  const out = packFiles(pkg({}), paths, ignores);
  expect(out).toContain('README.md');
  expect(out).toContain('LICENSE');
  expect(out).toContain('package.json');
  expect(out).not.toContain('CHANGELOG.md');
  expect(out).not.toContain('docs/guide.md');
});

it('вложенные README в папках не особенные', () => {
  const p = [...paths, 'docs/README.md'];
  expect(packFiles(pkg({}), p, { '.npmignore': '*.md\n' })).not.toContain('docs/README.md');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Все помнят про `.gitignore`, но в архив npm он не влияет так, как ждут: `files` в `package.json`, `.npmignore`, вложенные игнор-файлы — три механизма с разными приоритетами. Ошибка выглядит либо как «в архиве нет `dist`, пакет пуст» (слишком строгий `.npmignore`), либо как «в архиве лежит `.env`». Модель из ста строк делает правила видимыми.' },
      { title: 'Общий механизм «последний совпавший побеждает»', text: 'И `files`, и игнор-файлы — список шаблонов, где `!` отменяет предыдущие. Напишите `lastMatch(patterns, path, anchorAll)`: возвращает `true`, `false` или `null` (ни один не совпал). Шаблон совпадает с путём, если совпал **сам путь или любая из его папок-родителей** — поэтому `dist` выбирает всё внутри.', code: "for (let i = 1; i <= parts.length; i++) {\n  const subject = anchored ? parts.slice(0, i).join('/') : parts[i - 1];\n  if (re.test(subject)) hit = true;\n}" },
      { title: 'Привязка шаблона', text: 'В игнор-файле шаблон `__tests__` без слэша ищется по **имени** на любой глубине, а `dist/*` и `/docs` — от папки игнор-файла. В `files` все элементы привязаны к корню пакета. Это один флаг `anchored`.' },
      { title: 'Конвейер', text: 'Для каждого пути: сначала «никогда» (node_modules, lock, .npmrc…), затем отбор `files`, затем игнор-файлы папка за папкой (глубокие решают позже), в конце — «всегда включать» (package.json, README, LICENSE, main). Запомните: «всегда включать» побеждает игнор-файлы, но не побеждает «никогда».' },
      { title: 'Сверка с реальностью', text: 'Каждый тест повторяет настоящий запуск `npm pack --dry-run` на таком же дереве файлов — вы можете воспроизвести любой сценарий в лабе.' },
    ],
    mistakes: [
      'Применять корневой `.npmignore` вместе с `files`: когда есть `files`, он игнорируется.',
      'Считать, что `.gitignore` игнорируется всегда: он действует, пока в той же папке нет `.npmignore`.',
      'Забыть README и LICENSE: они попадают в архив сами, как и package.json.',
      'Привязать шаблон без слэша к корню: `__tests__` должен находиться на любой глубине.',
    ],
  },
  hints: [
    'Сначала сделайте `lastMatch(patterns, path, anchorAll)` и проверьте его на `files` из первых тестов.',
    'Глубина игнор-файла: для пути `a/b/c.js` это папки `""`, `a`, `a/b` — в таком порядке; относительный путь — хвост после папки.',
    '«Всегда включать» добавляйте в самом конце: `if (keep || forced) result.push(path)`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const typesFirstQuiz = quiz({
  id: 'packages-types-first-quiz',
  level: 'M',
  question: 'Библиотека собрана в `dist/index.mjs`, `dist/index.js` и `dist/index.d.ts`. В exports записано так. Что произойдёт у TypeScript-пользователя с `moduleResolution: "node16"`, когда он напишет `import { clamp } from "tiny-lib"` в ESM-файле?',
  code: `"exports": {
  ".": {
    "import": "./dist/index.mjs",
    "require": "./dist/index.js",
    "types": "./dist/index.d.ts"
  }
}`,
  options: [
    { text: 'TypeScript возьмёт `dist/index.mjs`: условия идут по порядку, `import` совпало первым, а у него нет типов — подключить типы нечем.', correct: true, explain: 'Верно. TypeScript проходит условия по порядку и берёт первое подходящее. `import` подходит раньше, чем он доберётся до `types`, и ведёт в `.mjs` без деклараций. Поэтому `types` ставят первым (publint говорит об этом прямо).' },
    { text: 'Всё хорошо: `types` специальное условие, TypeScript ищет его независимо от порядка.', explain: 'Нет: порядок важен для всех условий, `types` не особенный. Именно поэтому его нужно ставить первым.' },
    { text: 'Node выдаст ошибку при запуске, потому что `types` нельзя писать рядом с `import`.', explain: 'Node про `types` ничего не знает и просто пропускает это условие. Проблема не в запуске, а в типах.' },
    { text: 'TypeScript возьмёт `dist/index.d.ts`, потому что рядом лежит файл с таким же именем.', explain: 'В режиме node16 TypeScript не угадывает типы по имени соседнего файла для цели из exports; он берёт то, что подскажет условие. Да и `.d.ts` для файла `.mjs` был бы описанием CommonJS.' },
  ],
});

export const sideEffectsQuiz = quiz({
  id: 'packages-side-effects-quiz',
  level: 'M',
  question: 'В библиотеке UI-компонентов в `package.json` написано `"sideEffects": false`. Компонент `Button` делает `import "./button.css"`. Что произойдёт при сборке приложения (webpack/Vite в production)?',
  options: [
    { text: 'Стили потеряются только если Button нигде не используется; если используется — `button.css` останется в сборке.', explain: 'Нет: из `button.css` никто ничего не импортирует по имени, и при `sideEffects: false` сборщик вправе выбросить этот модуль, даже когда сам Button используется. Неиспользуемый Button выбросят, конечно, тоже — но беда в том, что стили пропадают и у используемого.' },
    { text: 'Сборщик может выбросить `import "./button.css"` как модуль без значимых эффектов, и стили пропадут — даже для используемого Button.', correct: true, explain: 'Верно. `sideEffects: false` — обещание «импорт моих модулей ничего не делает, кроме экспорта». Импорт CSS — это побочный эффект, и ради него надо перечислить файлы: `"sideEffects": ["*.css"]`.' },
    { text: 'Ничего: CSS-файлы сборщики никогда не удаляют.', explain: 'Удаляют, если модуль помечен как свободный от побочных эффектов и ничего из него не используется по имени.' },
    { text: 'Сборка упадёт с ошибкой: `sideEffects` можно писать только массивом.', explain: 'Булево значение допустимо; ошибки не будет, будет тихая потеря стилей.' },
  ],
});

export const devDepsBundleQuiz = quiz({
  id: 'packages-devdeps-bundle-quiz',
  level: 'S',
  question: 'Библиотека хуков импортирует `react`, но в её `package.json` React только в `devDependencies` (для тестов). Что сделает tsup при сборке, и что увидит пользователь библиотеки?',
  options: [
    { text: 'tsup посчитает React «внутренней» зависимостью и вшьёт его в `dist/`; у приложения окажется вторая копия React, хуки библиотеки сломаются с `Invalid hook call`.', correct: true, explain: 'Верно. tsup по умолчанию не вшивает только `dependencies` и `peerDependencies`. Всё, что в `devDependencies`, он считает частью кода и включает в бандл (в нашем эксперименте крошечный `ms` из devDependencies превратил файл из 93 байт в 4,3 КБ). React надо объявить в `peerDependencies`.' },
    { text: 'tsup оставит `import "react"` как есть, потому что React известный пакет.', explain: 'Он ориентируется не на известность, а на поля `dependencies` и `peerDependencies` в `package.json`.' },
    { text: 'tsup выдаст ошибку «react not found».', explain: 'React в devDependencies установлен, tsup его найдёт и спокойно вошьёт.' },
    { text: 'Ничего плохого: вшитая копия работает независимо и даже быстрее.', explain: 'Два экземпляра React в одном приложении — классическая причина `Invalid hook call`: хуки не видят общего «диспетчера» React.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const libraryBuildLab = lab({
  id: 'packages-library-build-lab',
  title: 'Своя библиотека: tsup, exports, npm pack, publint и attw, dual package hazard',
  level: 'M',
  goal: 'собрать крошечную библиотеку в двух форматах, посмотреть, что попадает в архив до и после настройки `files`, описать `exports`, проверить результат инструментами `publint` и `attw`, увидеть dual package hazard своими глазами и сломать порядок условий, чтобы прочитать ошибку.',
  requires: ['Node.js 20+', 'npm', 'доступ в интернет'],
  steps: [
    {
      title: 'Проект и «секретный» файл',
      text: 'Создаём библиотеку `tiny-lib` из одного файла и заодно кладём рядом `.env`, чтобы потом увидеть, как он утекает в архив.',
      commands: `
mkdir lib-lab
cd lib-lab
mkdir src
echo 'API_KEY=secret' > .env
`,
      file: {
        path: 'package.json',
        code: `{
  "name": "tiny-lib",
  "version": "1.0.0",
  "license": "MIT"
}
`,
      },
      expected: 'папка `lib-lab` с `package.json`, `.env` и пустой `src/`. Создайте ещё файл `src/index.ts` (код — на следующем шаге).',
    },
    {
      title: 'Исходник и установка сборщика',
      text: 'В `src/index.ts` — класс и функция. Ставим `tsup` (сборщик библиотек поверх esbuild) и TypeScript. Версию TypeScript фиксируем: на момент проверки свежий `typescript` (7.x) не предоставлял программного интерфейса, нужного tsup для генерации `.d.ts`, и сборка с `--dts` падала с понятным сообщением. TypeScript 5 работает.',
      file: {
        path: 'src/index.ts',
        code: `export class Counter {
  count = 0;
  inc(): number {
    return ++this.count;
  }
}

export function clamp(x: number, min: number, max: number): number {
  return Math.min(Math.max(x, min), max);
}
`,
      },
      commands: `
npm install -D tsup typescript@5
`,
      expected: 'строка `added … packages`; `tsup` и `typescript` появились в `devDependencies`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm install -D tsup typescript@5`:',
        rules: [{ re: 'added \\d+ packages', fail: 'Ожидается `added N packages`. Проверь интернет и что ты в папке lib-lab.' }],
        reject: [{ re: 'npm error|ERR!', fail: 'Установка упала — прочитай первую строку ошибки.' }],
        sample: `
added 47 packages, and audited 48 packages in 1s

found 0 vulnerabilities
`,
      },
    },
    {
      title: 'Собрать в два формата',
      text: '`--format esm,cjs` — оба формата, `--dts` — файлы деклараций. Так как в `package.json` нет `"type"`, tsup называет ESM-файлы `.mjs`, CJS-файлы `.js`, а декларации — `.d.mts` и `.d.ts`: ровно та таблица расширений, которую мы кодировали в `buildExportsMap`.',
      commands: `
npx tsup src/index.ts --format esm,cjs --dts
ls dist
`,
      expected: 'в `dist` четыре файла: `index.d.mts`, `index.d.ts`, `index.js`, `index.mjs`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: 'index\\.mjs', fail: 'Нет `index.mjs` — не указан формат esm.' },
          { re: 'index\\.js', fail: 'Нет `index.js` — не указан формат cjs.' },
          { re: 'index\\.d\\.mts', fail: 'Нет `index.d.mts` — забыт флаг `--dts` или упал TypeScript.' },
          { re: 'index\\.d\\.ts', fail: 'Нет `index.d.ts`.' },
        ],
        reject: [{ re: 'TypeScript 7|compiler API', fail: 'Установился TypeScript 7 — поставь `npm install -D typescript@5`.' }],
        sample: `
CLI Building entry: src/index.ts
CLI tsup v9.0.0
CLI Target: node16
ESM Build start
CJS Build start
CJS dist/index.js 1.18 KB
CJS ⚡️ Build success in 11ms
ESM dist/index.mjs 198.00 B
ESM ⚡️ Build success in 11ms
DTS Build start
DTS ⚡️ Build success in 160ms
DTS dist/index.d.mts 161.00 B
DTS dist/index.d.ts  161.00 B
index.d.mts
index.d.ts
index.js
index.mjs
`,
      },
      hints: ['Если `ls dist` пуст — читайте первую ошибку tsup: чаще всего нет файла `src/index.ts`.'],
    },
    {
      title: 'Что уйдёт в архив без настройки',
      text: '`npm pack --dry-run` показывает содержимое архива, ничего не создавая. Пока в `package.json` нет `files`, npm берёт почти всё: исходники и `.env` в том числе. Публикация сейчас выложила бы ваш «секрет» в открытый реестр.',
      commands: `
npm pack --dry-run
`,
      expected: 'в списке `Tarball Contents` есть `.env` и `src/index.ts`, `total files: 7`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm pack --dry-run`:',
        rules: [
          { re: '\\.env', fail: 'Ожидается, что `.env` попал в список. Создал ли ты файл `.env` на первом шаге?' },
          { re: 'src/index\\.ts', fail: 'Ожидается, что исходник тоже попал в список.' },
          { re: 'total files:\\s*7', fail: 'Должно быть 7 файлов: .env, 4 файла dist, package.json, src/index.ts.' },
        ],
        sample: `
npm notice package: tiny-lib@1.0.0
npm notice Tarball Contents
npm notice 15B .env
npm notice 161B dist/index.d.mts
npm notice 161B dist/index.d.ts
npm notice 1.2kB dist/index.js
npm notice 198B dist/index.mjs
npm notice 144B package.json
npm notice 199B src/index.ts
npm notice Tarball Details
npm notice name: tiny-lib
npm notice version: 1.0.0
npm notice filename: tiny-lib-1.0.0.tgz
npm notice package size: 975 B
npm notice unpacked size: 2.1 kB
npm notice shasum: 3b1f2b0c2a8d5a6f0c9a5b4e1d7d0a1e2f3a4b5c
npm notice integrity: sha512-xxxx[...]xxxx==
npm notice total files: 7
`,
      },
    },
    {
      title: 'files и exports',
      text: 'Заменяем `package.json`: `files` оставляет в архиве только `dist` (плюс package.json и README/LICENSE npm добавит сам), `exports` описывает точку входа в двух форматах с типами, `main`/`module`/`types` — запасные поля для старых инструментов, `sideEffects: false` — обещание сборщикам, что импорт ничего не делает. Блок `devDependencies`, записанный npm на втором шаге, сохраните как есть.',
      file: {
        path: 'package.json',
        code: `{
  "name": "tiny-lib",
  "version": "1.0.0",
  "license": "MIT",
  "type": "commonjs",
  "sideEffects": false,
  "engines": { "node": ">=18" },
  "files": ["dist"],
  "main": "./dist/index.js",
  "module": "./dist/index.mjs",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": { "types": "./dist/index.d.mts", "default": "./dist/index.mjs" },
      "require": { "types": "./dist/index.d.ts", "default": "./dist/index.js" }
    },
    "./package.json": "./package.json"
  }
}
`,
      },
      commands: `
npm pack --dry-run
`,
      expected: '`total files: 5`; в списке только четыре файла из `dist` и `package.json`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm pack --dry-run`:',
        rules: [
          { re: 'total files:\\s*5', fail: 'Ожидается 5 файлов: 4 из dist и package.json.' },
          { re: 'dist/index\\.d\\.mts', fail: 'Не хватает файлов из dist — выполни сборку (шаг 3).' },
        ],
        reject: [
          { re: '\\.env', fail: '`.env` всё ещё в архиве — проверь, что в package.json есть `"files": ["dist"]`.' },
          { re: 'src/index\\.ts', fail: 'Исходник в архиве — проверь поле `files`.' },
        ],
        sample: `
npm notice package: tiny-lib@1.0.0
npm notice Tarball Contents
npm notice 161B dist/index.d.mts
npm notice 161B dist/index.d.ts
npm notice 1.2kB dist/index.js
npm notice 198B dist/index.mjs
npm notice 636B package.json
npm notice Tarball Details
npm notice name: tiny-lib
npm notice version: 1.0.0
npm notice filename: tiny-lib-1.0.0.tgz
npm notice package size: 1.1 kB
npm notice unpacked size: 2.4 kB
npm notice shasum: 3b1f2b0c2a8d5a6f0c9a5b4e1d7d0a1e2f3a4b5c
npm notice integrity: sha512-xxxx[...]xxxx==
npm notice total files: 5
`,
      },
    },
    {
      title: 'publint — проверка package.json',
      text: '`publint` распаковывает архив так же, как `npm pack`, и ищет ошибки в `package.json` и `exports` (наш `checkPackage` — его упрощённая версия).',
      commands: `
npx publint
`,
      expected: 'строка `All good!`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx publint`:',
        rules: [{ re: 'All good!', fail: 'publint нашёл проблемы — прочитай блок `Errors:` и сверь `package.json` с шагом 5.' }],
        reject: [{ re: 'Errors:', fail: 'Есть ошибки. Чаще всего: `types` не первым в объекте условий, либо файл из exports не лежит в dist.' }],
        sample: `
Running publint v0.3.25 for tiny-lib...
Packing files with \`npm pack\`...
Linting...
All good!
`,
      },
      hints: ['Если publint советует `type`, `engines` или `sideEffects` — это «Suggestions», не ошибки; здесь они уже добавлены.'],
    },
    {
      title: 'attw — проверка типов',
      text: '`Are the types wrong?` (CLI `@arethetypeswrong/cli`) проверяет, что TypeScript в разных режимах (`node10`, `node16` из CJS и из ESM, `bundler`) находит типы и формат файла. Пишите **полное** имя пакета: на момент проверки `npx attw` скачал не нужную утилиту, а пакет-заглушку против подмены имён (dependency confusion).',
      commands: `
npx -y @arethetypeswrong/cli --pack .
`,
      expected: 'надпись `No problems found` и таблица, где во всех строках зелёные кружки.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [{ re: 'No problems found', fail: 'attw нашёл проблемы. Сверь `exports` и расширения типов с шагом 5.' }],
        reject: [{ re: 'Masquerading|Resolution failed|placeholder', fail: 'Проверь, что в команде полное имя `@arethetypeswrong/cli`, и что `types` лежат во вложенных объектах import/require.' }],
        sample: `
 No problems found 🌟


┌───────────────────┬────────────┬─────────────────────────┐
│                   │ "tiny-lib" │ "tiny-lib/package.json" │
├───────────────────┼────────────┼─────────────────────────┤
│ node10            │ 🟢         │ 🟢 (JSON)               │
├───────────────────┼────────────┼─────────────────────────┤
│ node16 (from CJS) │ 🟢 (CJS)   │ 🟢 (JSON)               │
├───────────────────┼────────────┼─────────────────────────┤
│ node16 (from ESM) │ 🟢 (ESM)   │ 🟢 (JSON)               │
├───────────────────┼────────────┼─────────────────────────┤
│ bundler           │ 🟢         │ 🟢 (JSON)               │
└───────────────────┴────────────┴─────────────────────────┘
`,
      },
    },
    {
      title: 'Dual package hazard вживую',
      text: 'Упаковываем библиотеку по-настоящему и ставим её в соседний «потребитель». Один файл потребителя — CommonJS (`legacy.cjs`, делает `require`), другой — ESM (`main.mjs`, делает `import`). Сравниваем: один и тот же ли класс `Counter` они получили?',
      commands: `
npm pack
mkdir ../consumer
cd ../consumer
npm init -y
npm install ../lib-lab/tiny-lib-1.0.0.tgz
`,
      file: {
        path: 'main.mjs',
        code: `import * as esm from 'tiny-lib';
import legacy from './legacy.cjs';

console.log(esm.Counter === legacy.Counter);
console.log(new legacy.Counter() instanceof esm.Counter);
`,
      },
      expected: 'создайте в папке `consumer` ещё `legacy.cjs` с одной строкой `module.exports = require("tiny-lib");`, затем выполните `node main.mjs` — обе строки `false`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node main.mjs`:',
        rules: [{ re: '^false\\s+false\\s*$', fail: 'Ожидается два `false`. Если видишь `true` — проверь, что `legacy.cjs` делает `require("tiny-lib")`, а `main.mjs` — `import`, и что в exports есть обе ветки.' }],
        reject: [{ re: 'ERR_|Cannot find', fail: 'Node не нашёл пакет или файл. Проверь, что `npm install` прошёл в папке consumer и что файл называется `legacy.cjs`.' }],
        sample: `
false
false
`,
      },
    },
    {
      title: 'Почему две копии',
      text: 'Подумайте над результатом предыдущего шага.',
      check: {
        type: 'question',
        question: 'Обе строки напечатали `false`. Что на самом деле произошло?',
        options: [
          { text: 'Node загрузил два разных файла библиотеки — `index.mjs` для `import` и `index.js` для `require`; у каждого свой класс `Counter`.', correct: true, explain: 'Верно. Кеш модулей Node ключуется путём файла. Два файла — две копии кода и двух «Counter», и `instanceof` между ними не работает. Это и есть dual package hazard: безопасно только для библиотек без состояния и без проверок `instanceof`.' },
          { text: 'Node сломал класс при преобразовании CJS в ESM.', explain: 'Преобразования нет: загружены два готовых, независимых файла.' },
          { text: 'tsup собрал баг: классы в двух форматах отличаются по коду.', explain: 'Код одинаковый, но это разные объекты в памяти. Даже одинаковый по тексту класс из двух файлов не равен сам себе.' },
          { text: 'Это ошибка `exports`: надо убрать ветку `require`.', explain: 'Убирать нельзя: CommonJS-потребители перестанут подключать пакет. Решения — другие: сделать пакет ESM-only (Node 22+ умеет `require` ESM) или вынести общее состояние в один файл, а ветку другого формата сделать тонкой обёрткой над ним.' },
        ],
      },
    },
    {
      title: 'Сломать порядок условий',
      text: 'Поменяем `exports` на «самый частый неверный вариант»: плоские `import`/`require` и общий `types` в конце. Запустите `publint` и прочитайте ошибку. Потом верните вариант из шага 5.',
      file: {
        path: 'package.json',
        code: `// только поле exports (остальное не меняем)
"exports": {
  ".": {
    "import": "./dist/index.mjs",
    "require": "./dist/index.js",
    "types": "./dist/index.d.ts"
  }
}
`,
      },
      commands: `
cd ../lib-lab
npx publint
`,
      expected: 'в блоке `Errors:` сказано, что `types` должен быть первым.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx publint`:',
        rules: [{ re: 'types should be the first', fail: 'Ожидается ошибка про `types` в начале. Убедись, что заменил именно `exports` и сохранил файл.' }],
        sample: `
Running publint v0.3.25 for tiny-lib...
Packing files with \`npm pack\`...
Linting...
Errors:
1. pkg.exports["."].types should be the first in the object as conditions are order-sensitive so it can be resolved by TypeScript.
`,
      },
    },
  ],
  cleanup: `
cd ..
rm -rf lib-lab consumer
`,
});
