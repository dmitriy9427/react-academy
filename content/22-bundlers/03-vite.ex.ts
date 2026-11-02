import { exercise, quiz, lab } from '../../src/data/types';

export const devStartQuiz = quiz({
  id: 'bundlers-vite-dev-start-quiz',
  level: 'M',
  question: 'Почему dev-сервер Vite запускается почти мгновенно даже на проекте из трёх тысяч модулей, а сервер, который сначала собирает весь бандл, заметно дольше?',
  options: [
    { text: 'Vite на старте ничего не собирает: он отдаёт браузеру только `index.html`, а каждый модуль преобразует (TS/JSX → JS) в тот момент, когда браузер его запросил', correct: true, explain: 'Работа делится на запросы. Страница, которой нужны 200 модулей из 3000, платит за 200. Остальные 2800 не трогаются, пока их кто-нибудь не импортирует.' },
    { text: 'Vite не преобразует TypeScript и JSX вообще — браузеры сегодня понимают их сами', explain: 'Браузеры TypeScript и JSX не понимают. Vite преобразует каждый файл при запросе (быстрым инструментом — esbuild или Oxc), просто делает это по одному файлу и лениво.' },
    { text: 'Vite хранит весь собранный бандл на диске и при старте только читает его', explain: 'В dev бандла нет вовсе. Хранится кеш pre-bundling для зависимостей из `node_modules`, а не весь проект.' },
    { text: 'Vite отключает проверку типов и поэтому работает быстрее', correct: false, explain: 'Проверку типов Vite действительно не делает (это работа `tsc` или редактора), но старт быстрый не из-за этого: даже с проверкой пришлось бы собирать бандл целиком, а Vite его не собирает.' },
  ],
});

export const fullReloadQuiz = quiz({
  id: 'bundlers-vite-full-reload-quiz',
  level: 'M',
  question: 'Вы поправили `Button.jsx`, и в терминале Vite вместо `hmr update /src/Button.jsx` появилось `page reload src/Button.jsx`: страница перезагрузилась, состояние формы потеряно. Что вероятнее всего произошло?',
  options: [
    { text: 'Файл экспортирует не только компонент, но и константу или функцию — React-плагин не смог объявить файл «принимающим» обновление, и оно поднялось вверх по импортёрам до точки входа', correct: true, explain: 'Fast Refresh умеет подменять только компоненты. Если в файле есть что-то ещё, `import.meta.hot.accept` не вызывается, граница не находится, остаётся полная перезагрузка. Лечится выносом константы в отдельный файл.' },
    { text: 'Оборвалось WebSocket-соединение браузера с dev-сервером', explain: 'Тогда не было бы вообще никакого обновления: сервер не смог бы сообщить о нём странице. Сообщение `page reload` отправил сам сервер — он решил, что границы нет.' },
    { text: 'Браузер закешировал старую версию `Button.jsx`', explain: 'Кеш тут ни при чём: в адресе обновлённого модуля появляется `?t=<время>`, и браузер считает его новым файлом. Проблема на стороне поиска границы.' },
    { text: 'Надо запустить Vite с флагом `--force`', explain: '`--force` сбрасывает кеш pre-bundling зависимостей. К поиску границы HMR он отношения не имеет.' },
  ],
});

export const hmrBoundaryExercise = exercise({
  id: 'bundlers-hmr-boundary',
  title: 'hmrBoundary: где остановить обновление',
  level: 'M',
  starter: `
// graph: { путь: { imports: [пути модулей, которые он импортирует], accepts: true|undefined } }
//   accepts: true — модуль «принимает» собственное обновление (вызывает import.meta.hot.accept()).
// hmrBoundary(graph, changed) -> { reload, boundaries }
//   changed — путь изменённого файла.
// Как ищем границу:
//   1) Берём изменённый модуль. Если он принимает обновление — он и есть граница, дальше не идём.
//   2) Иначе обновление нужно передать «вверх»: всем модулям, которые его импортируют (импортёрам), и проверить каждого так же.
//   3) Если дошли до модуля, который никто не импортирует (точка входа) и он не принимает обновление — границы на этой
//      ветке нет: нужна полная перезагрузка страницы -> { reload: true, boundaries: [] } (даже если на других ветках границы нашлись).
//   4) Иначе -> { reload: false, boundaries: [найденные границы] } в порядке обнаружения. Импортёров перебирай в порядке ключей graph.
//   5) Циклы не должны зациклить поиск. Модуля changed нет в graph -> Error("Unknown module 'x'").
function hmrBoundary(graph, changed) {
  return { reload: false, boundaries: [] };
}
`,
  solution: `
function hmrBoundary(graph, changed) {
  if (!Object.prototype.hasOwnProperty.call(graph, changed)) {
    throw new Error("Unknown module '" + changed + "'");
  }
  const importers = Object.create(null);
  for (const path of Object.keys(graph)) importers[path] = [];
  for (const path of Object.keys(graph)) {
    for (const dep of graph[path].imports) {
      if (importers[dep]) importers[dep].push(path);
    }
  }

  const boundaries = [];
  const seen = new Set([changed]);
  const queue = [changed];
  while (queue.length > 0) {
    const path = queue.shift();
    if (graph[path].accepts) {
      boundaries.push(path);
      continue;
    }
    if (importers[path].length === 0) return { reload: true, boundaries: [] };
    for (const up of importers[path]) {
      if (!seen.has(up)) {
        seen.add(up);
        queue.push(up);
      }
    }
  }
  return { reload: false, boundaries };
}
`,
  tests: `
it('сам принимает обновление — он и граница', () => {
  const graph = {
    'main.jsx': { imports: ['App.jsx'] },
    'App.jsx': { imports: [], accepts: true },
  };
  expect(hmrBoundary(graph, 'App.jsx')).toEqual({ reload: false, boundaries: ['App.jsx'] });
});

it('обновление поднимается вверх до первого принимающего модуля', () => {
  const graph = {
    'main.jsx': { imports: ['App.jsx'] },
    'App.jsx': { imports: ['utils.js'], accepts: true },
    'utils.js': { imports: [] },
  };
  expect(hmrBoundary(graph, 'utils.js')).toEqual({ reload: false, boundaries: ['App.jsx'] });
});

it('несколько импортёров — несколько границ, в порядке ключей graph', () => {
  const graph = {
    'main.jsx': { imports: ['A.jsx', 'B.jsx'] },
    'B.jsx': { imports: ['util.js'], accepts: true },
    'A.jsx': { imports: ['util.js'], accepts: true },
    'util.js': { imports: [] },
  };
  expect(hmrBoundary(graph, 'util.js')).toEqual({ reload: false, boundaries: ['B.jsx', 'A.jsx'] });
});

it('дошли до точки входа, которая не принимает обновление — полная перезагрузка', () => {
  const graph = {
    'main.jsx': { imports: ['store.js'] },
    'store.js': { imports: [] },
  };
  expect(hmrBoundary(graph, 'store.js')).toEqual({ reload: true, boundaries: [] });
  expect(hmrBoundary(graph, 'main.jsx')).toEqual({ reload: true, boundaries: [] });
});

it('одна ветка без границы ломает всё обновление, даже если у другой граница есть', () => {
  const graph = {
    'main.jsx': { imports: ['A.jsx', 'store.js'] },
    'A.jsx': { imports: ['util.js'], accepts: true },
    'store.js': { imports: ['util.js'] },
    'util.js': { imports: [] },
  };
  expect(hmrBoundary(graph, 'util.js')).toEqual({ reload: true, boundaries: [] });
});

it('граница находится раньше точки входа — выше уже не идём', () => {
  const graph = {
    'main.jsx': { imports: ['A.jsx'] },
    'A.jsx': { imports: ['B.jsx'], accepts: true },
    'B.jsx': { imports: ['C.js'] },
    'C.js': { imports: [] },
  };
  expect(hmrBoundary(graph, 'C.js')).toEqual({ reload: false, boundaries: ['A.jsx'] });
});

it('циклы не зацикливают поиск', () => {
  const graph = {
    'main.jsx': { imports: ['a.js'] },
    'a.js': { imports: ['b.js'] },
    'b.js': { imports: ['a.js'] },
  };
  expect(hmrBoundary(graph, 'b.js')).toEqual({ reload: true, boundaries: [] });

  const accepting = {
    'main.jsx': { imports: ['a.js'] },
    'a.js': { imports: ['b.js'], accepts: true },
    'b.js': { imports: ['a.js'] },
  };
  expect(hmrBoundary(accepting, 'b.js')).toEqual({ reload: false, boundaries: ['a.js'] });
});

it('неизвестный модуль — ошибка', () => {
  expect(() => hmrBoundary({ 'main.jsx': { imports: [] } }, 'ghost.js')).toThrow("Unknown module 'ghost.js'");
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Когда вы сохраняете файл, dev-серверу нужно решить: можно обновить только его (быстро, с сохранением состояния) или придётся перезагрузить страницу целиком. Решает именно эта функция: ищет «границу» — модуль, который сказал `import.meta.hot.accept()`.' },
      { title: 'Сначала импортёры', text: 'В графе из теста у каждого модуля есть список `imports` — «кого я импортирую». А нам нужно идти наоборот, к тем, кто импортирует изменённый файл. Один раз проходим по всем модулям и для каждого `dep` дописываем текущий модуль в `importers[dep]`. Получается обратный словарь.' },
      { title: 'Обход вверх', text: 'Очередь начинается с `changed`. Берём модуль: принимает обновление — записываем в `boundaries` и **дальше от него не идём** (выше уже ничего не нужно знать). Не принимает — ставим в очередь всех его импортёров.' },
      { title: 'Тупик = перезагрузка', text: 'Модуль без импортёров, который не принимает обновление, — обычно точка входа. Выше идти некуда: сразу возвращаем `{ reload: true, boundaries: [] }`. Не важно, нашли ли мы границы на других ветках: если хоть одна ветка осталась со старым кодом, страница будет неконсистентной.' },
      { title: 'Циклы', text: 'Если `a` и `b` импортируют друг друга, ход вверх пойдёт по кругу. Множество `seen` запоминает, где мы уже были: в очередь попадает только новый модуль.' },
    ],
    mistakes: [
      'Идти вверх и от принимающего модуля тоже: границу надо остановить, иначе ответ будет содержать лишние модули (и обновление дойдёт до точки входа, которая ничего не принимает).',
      'Вернуть `reload: false`, найдя границу хотя бы на одной ветке: если другая ветка упирается в точку входа, обновить страницу частично нельзя.',
      'Забыть множество `seen`: в цикле `a ⇄ b` очередь никогда не опустеет.',
    ],
  },
  hints: [
    'Сначала постройте `importers` — словарь «путь → кто его импортирует». Для словаря по путям используйте `Object.create(null)`.',
    'Очередь (`queue`) и множество посещённых (`seen`) — как при обходе графа в прошлом уроке, только по стрелкам «вверх».',
    'Условие тупика — не «нет границ», а «у не принимающего модуля нет импортёров».',
  ],
});

export const moduleGraphExercise = exercise({
  id: 'bundlers-module-graph-invalidate',
  title: '🔧 createModuleGraph: граф dev-сервера с кешем и инвалидацией',
  level: 'S',
  starter: `
// Dev-сервер держит в памяти граф модулей: для каждого файла — кого он импортирует, кто импортирует его
// (импортёры) и результат преобразования (код, который отдали браузеру). Это кеш: при запросе браузера
// готовый код отдаётся сразу, а при изменении файла кеш нужно сбросить — и у самого файла, и у тех,
// кто его импортирует (у них в тексте записан адрес с меткой времени ?t=…, он устарел).
//
// createModuleGraph() -> объект с методами:
//   update(path, imports, code) — модуль преобразован: запомнить его imports (массив путей) и code.
//     Если модуль уже был, его старый список imports заменяется новым: импортёры тех, кого он перестал
//     импортировать, должны обновиться. Ещё не виденные модули из imports попадают в граф «пустыми» (без кода).
//   importersOf(path) -> массив путей-импортёров по алфавиту ([] для неизвестного модуля).
//   getCode(path) -> код из кеша или undefined (неизвестный модуль, пустой узел или сброшенный кеш).
//   invalidate(path) -> сбросить код у path и у всех его импортёров, транзитивно (импортёров импортёров
//     и так далее; циклы не должны зациклить обход). Вернуть массив затронутых путей по алфавиту,
//     включая сам path. Неизвестный path -> [] и ничего не делаем.
function createModuleGraph() {
  return {
    update() {},
    importersOf() { return []; },
    getCode() { return undefined; },
    invalidate() { return []; },
  };
}
`,
  solution: `
function createModuleGraph() {
  const nodes = Object.create(null);

  function node(path) {
    if (!nodes[path]) nodes[path] = { imports: new Set(), importers: new Set(), code: undefined };
    return nodes[path];
  }

  return {
    update(path, imports, code) {
      const n = node(path);
      for (const old of n.imports) {
        if (!imports.includes(old)) node(old).importers.delete(path);
      }
      n.imports = new Set(imports);
      for (const dep of imports) node(dep).importers.add(path);
      n.code = code;
    },
    importersOf(path) {
      return nodes[path] ? [...nodes[path].importers].sort() : [];
    },
    getCode(path) {
      return nodes[path] ? nodes[path].code : undefined;
    },
    invalidate(path) {
      if (!nodes[path]) return [];
      const seen = new Set([path]);
      const stack = [path];
      while (stack.length > 0) {
        const current = stack.pop();
        for (const up of nodes[current].importers) {
          if (!seen.has(up)) {
            seen.add(up);
            stack.push(up);
          }
        }
      }
      for (const p of seen) nodes[p].code = undefined;
      return [...seen].sort();
    },
  };
}
`,
  tests: `
function demo() {
  const g = createModuleGraph();
  g.update('main.js', ['a.js', 'b.js'], 'main code');
  g.update('a.js', ['util.js'], 'a code');
  g.update('b.js', ['util.js'], 'b code');
  g.update('util.js', [], 'util code');
  return g;
}

it('кеш отдаёт код, импортёры считаются в обе стороны', () => {
  const g = demo();
  expect(g.getCode('a.js')).toBe('a code');
  expect(g.importersOf('util.js')).toEqual(['a.js', 'b.js']);
  expect(g.importersOf('main.js')).toEqual([]);
  expect(g.importersOf('ghost.js')).toEqual([]);
  expect(g.getCode('ghost.js')).toBe(undefined);
});

it('инвалидация идёт вверх по импортёрам транзитивно и не трогает остальных', () => {
  const g = demo();
  expect(g.invalidate('a.js')).toEqual(['a.js', 'main.js']);
  expect(g.getCode('a.js')).toBe(undefined);
  expect(g.getCode('main.js')).toBe(undefined);
  expect(g.getCode('b.js')).toBe('b code');
  expect(g.getCode('util.js')).toBe('util code');
});

it('изменение листа сбрасывает всю цепочку до точки входа', () => {
  const g = demo();
  expect(g.invalidate('util.js')).toEqual(['a.js', 'b.js', 'main.js', 'util.js']);
  expect(g.getCode('main.js')).toBe(undefined);
});

it('повторное update записывает новый код, новый список imports убирает старые связи', () => {
  const g = demo();
  g.invalidate('util.js');
  g.update('main.js', ['a.js'], 'main v2');
  expect(g.getCode('main.js')).toBe('main v2');
  expect(g.importersOf('b.js')).toEqual([]);
  expect(g.invalidate('b.js')).toEqual(['b.js']);
  expect(g.getCode('main.js')).toBe('main v2');
});

it('импортируемый модуль известен до собственного update, но кода у него нет', () => {
  const g = createModuleGraph();
  g.update('main.js', ['lazy.js'], 'main');
  expect(g.importersOf('lazy.js')).toEqual(['main.js']);
  expect(g.getCode('lazy.js')).toBe(undefined);
  expect(g.invalidate('lazy.js')).toEqual(['lazy.js', 'main.js']);
});

it('циклы не зацикливают инвалидацию', () => {
  const g = createModuleGraph();
  g.update('a.js', ['b.js'], 'a');
  g.update('b.js', ['a.js'], 'b');
  expect(g.invalidate('a.js')).toEqual(['a.js', 'b.js']);
  expect(g.getCode('b.js')).toBe(undefined);
});

it('неизвестный путь — пустой результат, граф не ломается', () => {
  const g = demo();
  expect(g.invalidate('ghost.js')).toEqual([]);
  expect(g.getCode('main.js')).toBe('main code');
});

it('словарь не путается с именами вроде constructor и __proto__', () => {
  const g = createModuleGraph();
  g.update('constructor', ['__proto__'], 'x');
  expect(g.importersOf('__proto__')).toEqual(['constructor']);
  expect(g.invalidate('__proto__')).toEqual(['__proto__', 'constructor']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Это та самая «память» dev-сервера: каждый запрос браузера — это `getCode` (кеш), каждая правка файла — `invalidate`. Без кеша сервер преобразовывал бы одни и те же файлы заново при каждом обновлении страницы, без инвалидации — отдавал бы устаревший код.' },
      { title: 'Узел графа', text: 'На каждый путь заводим узел `{ imports, importers, code }`. Словарь узлов создаём через `Object.create(null)` (так `constructor` и `__proto__` остаются обычными ключами). Функция `node(path)` создаёт узел при первом обращении — это и даёт «пустые» узлы для модулей, которые ещё не успели преобразовать.' },
      { title: 'update: две стороны ребра', text: 'Ребро «a импортирует b» хранится дважды: `a.imports ∋ b` и `b.importers ∋ a`. Поэтому при обновлении сначала удаляем `a` из `importers` у тех, кого `a` перестал импортировать, потом записываем новый список и дописываем `a` в `importers` каждого нового.' },
      { title: 'invalidate: обход вверх', text: 'Стек + множество `seen` (как в `hmrBoundary`), только идём без остановок: инвалидируются **все** импортёры вверх до точки входа. У всех посещённых обнуляем `code` и возвращаем отсортированный список.' },
    ],
    mistakes: [
      'Обновить только `imports` и забыть `importers`: после правки `main.js` модуль `b.js` продолжал бы считать `main.js` своим импортёром.',
      'Сбросить кеш только у самого изменённого файла: импортёры остаются со старым текстом, и браузер получает смесь старого и нового.',
      'Хранить узлы в обычном `{}`: на ключе `constructor` или `__proto__` граф ведёт себя странно.',
    ],
  },
  hints: [
    'Узел — `{ imports: new Set(), importers: new Set(), code: undefined }`; функция `node(path)` создаёт его, если нет.',
    'В `update` сначала разбери старые связи (`for (const old of n.imports)`), потом запиши новые.',
    '`invalidate` — тот же обход, что и в `hmrBoundary`, но без остановок на принимающих модулях.',
  ],
});

export const rewriteImportsExercise = exercise({
  id: 'bundlers-rewrite-imports',
  title: 'rewriteImports: что dev-сервер делает с адресами в import',
  level: 'M',
  starter: `
// Браузер не знает, что такое 'react' (в нативных ES-модулях строка импорта — это адрес, а не имя пакета),
// а './App.jsx' он считает от адреса текущей страницы. Поэтому dev-сервер переписывает адреса в import:
//   • относительные ('./x', '../x') -> путь от корня проекта со слэшем в начале:
//       из 'src/ui/Button.jsx' импорт '../lib/api.js' -> '/src/lib/api.js'
//   • «голые» ('react', 'react-dom/client', '@scope/pkg') -> адрес заранее собранной зависимости:
//       '/node_modules/.vite/deps/' + имя пакета, где каждый '/' заменён на '_', + '.js?v=' + version
//       'react-dom/client' -> '/node_modules/.vite/deps/react-dom_client.js?v=abc123'
//     Имя должно быть в списке optimized, иначе -> Error('Failed to resolve import "x" from "src/main.jsx". Does the file exist?')
//   • адреса, которые браузер поймёт сам, не трогаем: начинающиеся с '/' и с протокола ('https://…').
// Переписывать нужно строку в: import x from '…', import '…', import {…} from '…', export … from '…' и import('…').
// Кавычки сохраняются как были. Остальной код не меняется.
// rewriteImports(code, importer, optimized, version) -> новый код
//   importer — путь файла с этим кодом ('src/main.jsx'); optimized — массив имён ['react', 'react-dom/client'].
function normalize(path) {          // 'src/ui/../a/./b' -> 'src/a/b'
  const out = [];
  for (const part of path.split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') out.pop();
    else out.push(part);
  }
  return out.join('/');
}
function dirname(path) {             // 'src/ui/Button.jsx' -> 'src/ui'; 'main.jsx' -> ''
  const i = path.lastIndexOf('/');
  return i < 0 ? '' : path.slice(0, i);
}

function rewriteImports(code, importer, optimized, version) {
  return code;
}
`,
  solution: `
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

function rewriteImports(code, importer, optimized, version) {
  function fix(spec) {
    if (spec.startsWith('./') || spec.startsWith('../')) {
      return '/' + normalize(dirname(importer) + '/' + spec);
    }
    if (spec.startsWith('/') || /^[a-z][a-z0-9+.-]*:/i.test(spec)) return spec;
    if (optimized.includes(spec)) {
      return '/node_modules/.vite/deps/' + spec.replace(/\\//g, '_') + '.js?v=' + version;
    }
    throw new Error('Failed to resolve import "' + spec + '" from "' + importer + '". Does the file exist?');
  }
  const reStatic = /(\\b(?:import|export)\\s+(?:[^'"();]*?\\s+from\\s+)?)(['"])([^'"]+)\\2/g;
  const reDynamic = /(\\bimport\\s*\\(\\s*)(['"])([^'"]+)\\2/g;
  return code
    .replace(reStatic, (_, head, quote, spec) => head + quote + fix(spec) + quote)
    .replace(reDynamic, (_, head, quote, spec) => head + quote + fix(spec) + quote);
}
`,
  tests: `
const OPT = ['react', 'react-dom/client', '@scope/pkg'];
const run = (code, importer = 'src/main.jsx') => rewriteImports(code, importer, OPT, 'a1b2');

it('голый импорт -> адрес из pre-bundling с версией', () => {
  expect(run("import React from 'react';"))
    .toBe("import React from '/node_modules/.vite/deps/react.js?v=a1b2';");
});

it('слэш в имени пакета заменяется на подчёркивание, в том числе в @scope', () => {
  expect(run('import { createRoot } from "react-dom/client";'))
    .toBe('import { createRoot } from "/node_modules/.vite/deps/react-dom_client.js?v=a1b2";');
  expect(run("import x from '@scope/pkg';"))
    .toBe("import x from '/node_modules/.vite/deps/@scope_pkg.js?v=a1b2';");
});

it('относительные пути превращаются в пути от корня проекта', () => {
  expect(run("import App from './App.jsx';")).toBe("import App from '/src/App.jsx';");
  expect(run("import { get } from '../lib/api.js';", 'src/ui/Button.jsx'))
    .toBe("import { get } from '/src/lib/api.js';");
  expect(run("import './style.css';", 'main.jsx')).toBe("import '/style.css';");
});

it('export … from, import без привязок и динамический import тоже переписываются', () => {
  expect(run("export { a } from './a.js';")).toBe("export { a } from '/src/a.js';");
  expect(run("export * from 'react';")).toBe("export * from '/node_modules/.vite/deps/react.js?v=a1b2';");
  expect(run("import './setup.js';")).toBe("import '/src/setup.js';");
  expect(run("const m = await import('./lazy.js');")).toBe("const m = await import('/src/lazy.js');");
});

it('несколько импортов и многострочный список имён', () => {
  const code = ["import {", "  useState,", "  useEffect", "} from 'react';", "import App from './App.jsx';", "render(App);"].join('\\n');
  const out = run(code);
  expect(out).toContain("} from '/node_modules/.vite/deps/react.js?v=a1b2';");
  expect(out).toContain("import App from '/src/App.jsx';");
  expect(out).toContain('render(App);');
});

it('абсолютные адреса и адреса с протоколом не трогаются', () => {
  const code = "import a from '/src/a.js';\\nimport b from 'https://cdn.example.com/b.js';";
  expect(run(code)).toBe(code);
});

it('остальной код, включая строки не в import, не меняется', () => {
  const code = "const name = 'react';\\nfetch('./data.json');\\nexport const answer = 42;\\nexport default 'x';";
  expect(run(code)).toBe(code);
});

it('пакета нет в списке pre-bundling — понятная ошибка', () => {
  expect(() => run("import pad from 'left-pad';")).toThrow('Failed to resolve import "left-pad" from "src/main.jsx". Does the file exist?');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Dev-сервер отдаёт браузеру не ваш исходник, а слегка переписанный. Главное, что в нём меняется, — адреса в `import`: браузер, увидев `from "react"`, не знает, где искать такой файл. Эта функция — маленькая модель того шага.' },
      { title: 'Одна функция для адреса', text: 'Напишите `fix(spec)`: принимает строку из `import` и возвращает новую. Три случая: относительный (`./`, `../`) → склейка с каталогом файла и `normalize`, плюс `/` в начале; уже понятный (`/…` или `https:`) → без изменений; иначе имя пакета → адрес из pre-bundling или ошибка.' },
      { title: 'Найти строки в коде', text: 'Те же регулярные выражения, что в `parseImports` из первого урока, но с круглыми скобками вокруг начала (`import … from `): `replace` с функцией получает `head` (всё до кавычки), кавычку и адрес, а возвращает `head + кавычка + fix(адрес) + кавычка`. Так остальной текст остаётся нетронутым.' },
      { title: 'Динамический import', text: '`import("…")` — отдельное выражение со скобками. Для него второй `replace` с другим регулярным выражением. Статическое выражение его не поймает: после слова `import` оно ждёт пробел, а не скобку.' },
    ],
    mistakes: [
      'Заменять все строки в кавычках подряд: `fetch("./data.json")` и `const name = "react"` не должны меняться — переписываются только адреса в `import`/`export … from`.',
      'Забыть заменить `/` на `_` в имени пакета: `react-dom/client` превратился бы в вложенный путь `/node_modules/.vite/deps/react-dom/client.js`, а такого файла нет.',
      'Переписывать адреса с протоколом: `https://cdn…` браузер умеет загружать сам, а `/https://cdn…` — уже сломанный адрес.',
    ],
  },
  hints: [
    'Сначала `fix(spec)` для трёх случаев, потом уже `replace` по всему коду.',
    'В `replace(re, (_, head, quote, spec) => …)` скобки регулярки отдают `head`, `quote` и `spec`; `\\2` в регулярке — повтор того, что поймали вторые скобки, то есть та же кавычка, что открывала адрес.',
    'Для проверки протокола подойдёт `/^[a-z][a-z0-9+.-]*:/i.test(spec)`.',
  ],
});

export const viteLab = lab({
  id: 'bundlers-vite-lab',
  title: 'Vite изнутри: модули по запросу, pre-bundling и build',
  level: 'M',
  goal: 'своими глазами увидеть, что dev-сервер Vite отдаёт модули по одному с переписанными адресами, а `vite build` собирает из них несколько файлов с хешами.',
  requires: ['Node.js 20+', 'npm', 'curl'],
  steps: [
    {
      title: 'Создай проект и запусти dev-сервер',
      text: 'Создаём шаблон React и запускаем сервер. Обрати внимание на скорость: до строки с адресом должно пройти около секунды — бандл не собирается.',
      commands: `
npm create vite@latest vite-lab -- --template react
cd vite-lab
npm install
npm run dev
`,
      expected: 'в терминале появится строка `Local: http://localhost:5173/` (порт может быть другим). Сервер оставь работать и дальше открой второй терминал в той же папке.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод dev-сервера (то, что напечатано после `npm run dev`):',
        rules: [
          { re: 'VITE\\s+v\\d+', fail: 'Нет строки с версией Vite. Убедись, что команда `npm run dev` запущена из папки `vite-lab`.' },
          { re: 'Local:\\s+http://localhost:\\d+', fail: 'Нет адреса Local. Дождись завершения запуска и вставь вывод целиком.' },
        ],
        reject: [{ re: 'ERR!|Error:', fail: 'Установка или запуск упали — прочитай первую строку ошибки (чаще всего версия Node.js ниже 20).' }],
        sample: `
  VITE v7.1.0  ready in 312 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: use --host to expose
`,
      },
      hints: ['Если порт 5173 занят, Vite выберет следующий — используй адрес из вывода.'],
    },
    {
      title: 'Посмотри, что получает браузер',
      text: 'Во втором терминале запроси главный модуль и посмотри на строки `import`. Исходник в проекте — `import { StrictMode } from \'react\'`, а сервер отдаёт переписанный текст: адрес зависимости ведёт в `node_modules/.vite/deps` (результат pre-bundling), а локальные файлы — абсолютные пути от корня.',
      commands: `
curl -s http://localhost:5173/src/main.jsx | head -20
`,
      expected: 'Строки `import` ведут на `/node_modules/.vite/deps/react.js?v=…` и `/src/App.jsx`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: '/node_modules/\\.vite/deps/react[^\\s"\']*\\.js\\?v=', fail: 'Не нашёл переписанный импорт зависимости. Должен быть адрес вида `/node_modules/.vite/deps/react.js?v=…`.' },
          { re: '["\']/src/App\\.jsx', fail: 'Не нашёл переписанный импорт `/src/App.jsx`. Проверь, что запрошен именно `/src/main.jsx`.' },
        ],
        reject: [{ re: 'Cannot GET|404', fail: 'Сервер не знает такого адреса. Проверь порт в адресе и имя файла `main.jsx`.' }],
        sample: `
import { createHotContext as __vite__createHotContext } from "/@vite/client";import.meta.hot = __vite__createHotContext("/src/main.jsx");import { StrictMode } from "/node_modules/.vite/deps/react.js?v=5ec3cc3c";
import { createRoot } from "/node_modules/.vite/deps/react-dom_client.js?v=5ec3cc3c";
import "/src/index.css";
import App from "/src/App.jsx";
`,
      },
      hints: ['Если ответ пуст, а в терминале `curl` пишет ошибку подключения, dev-сервер из шага 1 не запущен.'],
    },
    {
      title: 'Собери production-версию',
      text: 'Останови dev-сервер (`Ctrl+C`) и запусти сборку. Теперь работает совсем другой путь: Rollup (или Rolldown) собирает граф, делает tree shaking, минифицирует и называет файлы по хешу.',
      commands: `
npm run build
ls dist/assets
`,
      expected: 'В `dist/assets` появятся файлы вида `index-DiwrgTda.js` и `index-C0HZFXmJ.css` — имена с хешем содержимого, как в первом уроке модуля.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npm run build` и `ls dist/assets`:',
        rules: [
          { re: 'dist/assets/index-[\\w-]+\\.js', fail: 'Нет собранного JS-файла с хешем в имени. Убедись, что сборка завершилась без ошибок.' },
          { re: 'built in', fail: 'Не вижу строки `built in …` — сборка не завершилась.' },
        ],
        reject: [{ re: 'error during build|Error:', fail: 'Сборка упала — прочитай первую строку ошибки.' }],
        sample: `
vite v7.1.0 building for production...
✓ 29 modules transformed.
dist/index.html                   0.46 kB │ gzip:  0.30 kB
dist/assets/react-CHdo91hT.svg    4.13 kB │ gzip:  2.05 kB
dist/assets/index-C0HZFXmJ.css    1.39 kB │ gzip:  0.71 kB
dist/assets/index-DiwrgTda.js   188.31 kB │ gzip: 59.20 kB
✓ built in 612ms
`,
      },
    },
    {
      title: 'Сравни два пути',
      text: 'Подумай о том, что ты увидел в шагах 2 и 3.',
      check: {
        type: 'question',
        question: 'В dev сервер отдал `main.jsx`, `App.jsx` и `react.js` отдельными файлами, а `npm run build` сложил всё в один `index-….js`. Почему Vite не использует в dev ту же сборку, что и в production?',
        options: [
          { text: 'В dev важны мгновенный старт и быстрое обновление после правки: сборка всего графа замедлила бы и то и другое. В production важнее всего число запросов, размер и кеш — их обеспечивает бандлер', correct: true, explain: 'Это и есть идея Vite: у разработки и у поставки пользователю разные цели, поэтому и пути разные. Цена — иногда ошибки встречаются только в одном из режимов, поэтому `npm run preview` (запуск собранной версии) стоит запускать перед релизом.' },
          { text: 'Rollup умеет собирать только production, а для dev он не подходит технически', explain: 'Технически собрать можно и в dev (так делают webpack dev server и другие). Vite выбирает не собирать, чтобы быстрее стартовать и обновляться.' },
          { text: 'Браузеры не умеют загружать один большой файл, поэтому в dev модули приходят по одному', explain: 'Загружать большой файл браузеры умеют отлично — это ровно то, что происходит в production.' },
        ],
      },
    },
  ],
  cleanup: `
cd ..
rm -rf vite-lab
`,
});
