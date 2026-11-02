import { exercise, quiz, lab } from '../../src/data/types';

export const virtualIdQuiz = quiz({
  id: 'bundlers-vite-plugin-virtual-id-quiz',
  level: 'M',
  question: 'Плагин делает виртуальный модуль `virtual:build-info`. Почему в `resolveId` принято возвращать не сам `virtual:build-info`, а id с нулевым символом в начале (`\'\\0virtual:build-info\'`)?',
  options: [
    { text: 'Это договорённость между плагинами: id, начинающийся с `\\0`, — не путь к файлу. Остальные плагины (в том числе встроенные Vite) такие id пропускают и не пытаются прочитать файл с диска или применить к нему свои правила по расширению', correct: true, explain: 'Именно так: `\\0` помечает «этот модуль существует только в памяти». Заодно id не может совпасть с настоящим путём. В dev-сервере такой id попадает в адрес как `/@id/__x00__virtual:build-info`.' },
    { text: 'Без `\\0` браузер не сможет выполнить модуль', explain: 'Браузер вообще не видит этот id: он видит адрес `/@id/…`, который строит dev-сервер. Работать модуль будет и без `\\0`, но другие плагины могут по ошибке принять его за файл.' },
    { text: '`\\0` сжимает код модуля и уменьшает размер бандла', explain: 'На размер кода нулевой символ не влияет — это только метка в имени.' },
    { text: 'Это требование безопасности: так Vite не даёт странице прочитать `/etc/passwd`', explain: 'Защиту файловой системы делает отдельная проверка путей (`server.fs.allow`). Метка `\\0` к ней отношения не имеет.' },
  ],
});

export const enforceQuiz = quiz({
  id: 'bundlers-vite-plugin-enforce-quiz',
  level: 'M',
  question: 'Вы пишете плагин, который в `transform` ищет в исходнике TypeScript-аннотацию `: number` и по ней вставляет проверку. Плагин без `enforce` ничего не находит: код уже без типов. Что исправить?',
  options: [
    { text: 'Поставить плагину `enforce: \'pre\'`: такие плагины работают раньше встроенных плагинов Vite, в том числе того, что стирает типы (`esbuild`/`oxc`), и видят исходный текст', correct: true, explain: 'Порядок в Vite: `pre`-плагины → встроенные плагины Vite → обычные → встроенные плагины сборки → `post`. Лаба и текст урока показывают это на живом Vite: `pre` увидел `const n: number = 5`, а обычный — уже `const n = 5;`.' },
    { text: 'Поставить `enforce: \'post\'`: такие плагины видят код раньше всех', explain: 'Наоборот: `post` стоит в самом конце и получает уже полностью преобразованный код.' },
    { text: 'Переименовать хук `transform` в `transformTs`', explain: 'Хуков с таким именем нет. Набор хуков фиксирован: `resolveId`, `load`, `transform` и другие из списка в уроке.' },
    { text: 'Переставить плагин в начало массива `plugins`', explain: 'Среди обычных плагинов порядок в массиве важен, но встроенные плагины Vite стоят вне вашего массива: поставить обычный плагин перед ними можно только через `enforce: \'pre\'`.' },
  ],
});

export const orderPluginsExercise = exercise({
  id: 'bundlers-vite-plugin-order-plugins',
  title: 'orderPlugins: порядок плагинов pre → обычные → post',
  level: 'J',
  starter: `
// В Vite плагины идут в массиве plugins, но выполняются не в том порядке, как написаны:
//   сначала все с enforce: 'pre', потом без enforce («обычные»), потом с enforce: 'post'.
//   Внутри каждой группы порядок такой же, как в исходном массиве.
// orderPlugins(plugins) -> НОВЫЙ массив в порядке выполнения (исходный массив не менять).
// Как в настоящем Vite:
//   — «пустые» элементы (false, null, undefined) пропускаются: plugins: [isDev && devTools()] — обычное дело;
//   — вложенные массивы раскрываются: плагин может вернуть сразу несколько плагинов.
// Неизвестный enforce -> Error("Unknown enforce 'late' in plugin 'имя'").
function orderPlugins(plugins) {
  return [];
}
`,
  solution: `
function orderPlugins(plugins) {
  const flat = plugins.flat(Infinity).filter(Boolean);
  const pre = [];
  const normal = [];
  const post = [];
  for (const plugin of flat) {
    if (plugin.enforce === 'pre') pre.push(plugin);
    else if (plugin.enforce === 'post') post.push(plugin);
    else if (plugin.enforce === undefined) normal.push(plugin);
    else throw new Error("Unknown enforce '" + plugin.enforce + "' in plugin '" + plugin.name + "'");
  }
  return [...pre, ...normal, ...post];
}
`,
  tests: `
const names = (list) => list.map((p) => p.name);

it('pre, потом обычные, потом post', () => {
  const list = [
    { name: 'post1', enforce: 'post' },
    { name: 'normal1' },
    { name: 'pre1', enforce: 'pre' },
  ];
  expect(names(orderPlugins(list))).toEqual(['pre1', 'normal1', 'post1']);
});

it('внутри группы порядок исходного массива', () => {
  const list = [
    { name: 'a' }, { name: 'p2', enforce: 'pre' }, { name: 'b' }, { name: 'p1', enforce: 'pre' }, { name: 'c' },
  ];
  expect(names(orderPlugins(list))).toEqual(['p2', 'p1', 'a', 'b', 'c']);
});

it('исходный массив не меняется, результат — новый массив', () => {
  const list = [{ name: 'x', enforce: 'post' }, { name: 'y', enforce: 'pre' }];
  const copy = [...list];
  const result = orderPlugins(list);
  expect(list).toEqual(copy);
  expect(result).not.toBe(list);
});

it('false, null и undefined пропускаются', () => {
  const dev = false;
  const list = [dev && { name: 'devtools' }, null, { name: 'real' }, undefined];
  expect(names(orderPlugins(list))).toEqual(['real']);
});

it('вложенные массивы раскрываются', () => {
  const list = [{ name: 'a' }, [{ name: 'p', enforce: 'pre' }, [{ name: 'q' }]], { name: 'z', enforce: 'post' }];
  expect(names(orderPlugins(list))).toEqual(['p', 'a', 'q', 'z']);
});

it('неизвестный enforce — ошибка с именем плагина', () => {
  expect(() => orderPlugins([{ name: 'late-one', enforce: 'late' }])).toThrow("Unknown enforce 'late' in plugin 'late-one'");
});

it('пустой список', () => {
  expect(orderPlugins([])).toEqual([]);
  expect(orderPlugins([false, null])).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Порядок плагинов влияет на результат: если плагин должен увидеть TypeScript до того, как типы сотрёт встроенный плагин Vite, он обязан идти раньше. Метка `enforce` и есть способ сказать «раньше» или «позже» не двигая элементы массива руками. Эту сортировку Vite делает при запуске.' },
      { title: 'Подготовка', text: '`plugins.flat(Infinity)` раскрывает вложенные массивы на любую глубину: `[a, [b, [c]]]` → `[a, b, c]`. `.filter(Boolean)` выкидывает `false`, `null`, `undefined` (и пустую строку, `0` — в списке плагинов их не бывает). Вместе это даёт плоский список настоящих плагинов.' },
      { title: 'Три корзины', text: 'Заводим три массива: `pre`, `normal`, `post`. Идём по списку один раз и кладём каждый плагин в свою корзину по полю `enforce`. Так порядок внутри корзины остаётся таким же, как в исходном списке: мы просто добавляем в конец.' },
      { title: 'Склейка и ошибка', text: 'Результат: `[...pre, ...normal, ...post]`. Любое другое значение `enforce` (например `\'late\'`) — опечатка в плагине, её лучше поймать сразу и назвать виновника по имени.' },
    ],
    mistakes: [
      'Отсортировать исходный массив через `plugins.sort(...)`: `sort` меняет массив на месте, а по условию он должен остаться прежним. Заодно у старых движков `sort` нестабилен.',
      'Проверять `if (plugin.enforce)` вместо сравнения со строками: тогда любой незнакомый `enforce` молча попадёт в одну из корзин.',
      'Забыть про `false`/`null` в списке: `isDev && devTools()` при `isDev = false` кладёт в массив `false`, и обращение `false.enforce` не падает, но плагин-призрак ломает дальнейший код.',
    ],
  },
  hints: [
    'Сначала сделай из входа плоский массив без «пустых» элементов — потом задача простая.',
    'Три массива `pre`, `normal`, `post` и один проход по списку.',
    'Ветку для неизвестного `enforce` пиши последней: сначала проверь `\'pre\'`, `\'post\'` и `undefined`.',
  ],
});

export const virtualModulesExercise = exercise({
  id: 'bundlers-vite-plugin-virtual-modules',
  title: 'virtualModules: плагин «виртуальные модули»',
  level: 'M',
  starter: `
// Виртуальный модуль — «файл», которого нет на диске: его код плагин выдаёт из памяти.
// virtualModules(modules) -> плагин { name: 'virtual-modules', resolveId(id), load(id) }.
//   modules — словарь «имя -> код»: { 'virtual:build-info': 'export default "1.2.3"' }.
//   Значение может быть и функцией без аргументов, возвращающей строку с кодом: её нужно вызывать при каждом load.
// resolveId(id):
//   — имя есть в modules  -> вернуть '\\0' + id (нулевой символ — метка «это не файл»);
//   — иначе вернуть undefined (null тоже подходит): «я не знаю этот id, спросите следующий плагин».
// load(id):
//   — id начинается с '\\0' и остальная часть есть в modules -> вернуть код модуля (строку);
//   — иначе undefined.
// Ловушка: имена вроде 'constructor' или 'toString' есть у любого объекта, но не должны считаться виртуальными модулями.
function virtualModules(modules) {
  return {
    name: 'virtual-modules',
    resolveId(id) {},
    load(id) {},
  };
}
`,
  solution: `
function virtualModules(modules) {
  const has = (name) => Object.prototype.hasOwnProperty.call(modules, name);
  return {
    name: 'virtual-modules',
    resolveId(id) {
      if (has(id)) return '\\0' + id;
    },
    load(id) {
      if (!id.startsWith('\\0')) return;
      const name = id.slice(1);
      if (!has(name)) return;
      const source = modules[name];
      return typeof source === 'function' ? source() : source;
    },
  };
}
`,
  tests: `
const code = 'export default "1.2.3"';

it('имя плагина', () => {
  expect(virtualModules({}).name).toBe('virtual-modules');
});

it('resolveId добавляет нулевой символ к известному имени', () => {
  const p = virtualModules({ 'virtual:build-info': code });
  expect(p.resolveId('virtual:build-info')).toBe('\\0virtual:build-info');
});

it('resolveId не знает чужих имён и настоящих файлов', () => {
  const p = virtualModules({ 'virtual:build-info': code });
  expect(p.resolveId('./greet.js') == null).toBe(true);
  expect(p.resolveId('react') == null).toBe(true);
  expect(p.resolveId('virtual:other') == null).toBe(true);
});

it('load отдаёт код по id из resolveId', () => {
  const p = virtualModules({ 'virtual:build-info': code });
  const id = p.resolveId('virtual:build-info');
  expect(p.load(id)).toBe(code);
});

it('load не трогает чужие id и id без метки', () => {
  const p = virtualModules({ 'virtual:build-info': code });
  expect(p.load('/src/main.js') == null).toBe(true);
  expect(p.load('virtual:build-info') == null).toBe(true);
  expect(p.load('\\0virtual:other') == null).toBe(true);
});

it('значение-функция вызывается при каждом load', () => {
  let n = 0;
  const p = virtualModules({ 'virtual:counter': () => 'export default ' + ++n });
  expect(p.load('\\0virtual:counter')).toBe('export default 1');
  expect(p.load('\\0virtual:counter')).toBe('export default 2');
});

it('несколько модулей в одном плагине', () => {
  const p = virtualModules({ 'virtual:a': 'export default 1', 'virtual:b': 'export default 2' });
  expect(p.load(p.resolveId('virtual:a'))).toBe('export default 1');
  expect(p.load(p.resolveId('virtual:b'))).toBe('export default 2');
});

it('имена из прототипа объекта не считаются модулями', () => {
  const p = virtualModules({ 'virtual:a': code });
  expect(p.resolveId('constructor') == null).toBe(true);
  expect(p.resolveId('toString') == null).toBe(true);
  expect(p.load('\\0constructor') == null).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две половины одной работы', text: 'Виртуальный модуль — это пара хуков. `resolveId` отвечает на вопрос «что значит строка из `import … from \'virtual:build-info\'`?»: возвращает **id** модуля. `load` отвечает на вопрос «а что лежит под этим id?»: возвращает **код**. Файла на диске нет, но сборщик этого не замечает.' },
      { title: 'resolveId', text: 'Если имя есть в словаре, вернуть `\'\\0\' + id`: для `virtual:build-info` это `\\0virtual:build-info`. Если нет — не возвращать ничего (`undefined`). Это не ошибка, а вежливое «не моё»: следующий плагин из списка попробует сам.' },
      { title: 'load', text: 'Получив id, сначала проверить метку: `id.startsWith(\'\\0\')`. Затем отрезать её (`id.slice(1)`) — получится исходное имя, и по нему достать код из словаря. Если значение — функция, вызвать её: так код может зависеть от момента запроса (время сборки, git-коммит).' },
      { title: 'Ловушка с прототипом', text: 'У любого объекта `{}` есть унаследованные ключи: `constructor`, `toString`. Проверка `name in modules` на строку `\'constructor\'` даст `true`, и плагин попытается «загрузить» функцию-конструктор. `Object.prototype.hasOwnProperty.call(modules, name)` смотрит только собственные ключи словаря.' },
    ],
    mistakes: [
      'Вернуть из `resolveId` само имя без `\\0`: тогда встроенные плагины Vite могут принять `virtual:build-info` за путь и попытаться найти файл.',
      'Вернуть из `resolveId`/`load` пустую строку, когда модуль «не мой». Пустая строка — не `undefined`: для сборщика это ответ «модуль найден, и он пустой».',
      'Проверять `name in modules` вместо `hasOwnProperty`: тест с `constructor` это ловит.',
    ],
  },
  hints: [
    'Заведи маленькую функцию `has(name)` и пользуйся ею и в `resolveId`, и в `load`.',
    '`resolveId` и `load` не должны ничего возвращать, если модуль не ваш — просто выйти из функции.',
    'В `load`: сначала проверь метку `\\0`, потом `slice(1)`, потом словарь.',
  ],
});

export const markdownPluginExercise = exercise({
  id: 'bundlers-vite-plugin-markdown',
  title: 'markdownPlugin: плагин, превращающий .md в модуль',
  level: 'M',
  starter: `
// Плагин, чтобы можно было написать: import text from './readme.md' — и получить текст файла строкой.
// markdownPlugin(options) -> { name: 'markdown', enforce: 'pre', transform(code, id) }.
//   options.extensions — список расширений, по умолчанию ['.md'].
// transform(code, id):
//   id в Vite бывает с запросом: '/src/a.md?v=123' — запрос (всё после '?') не считается частью имени файла.
//   Файл подходит, если его имя (id без запроса) заканчивается на одно из расширений.
//   Подходит  -> вернуть строку 'export default ' + JSON.stringify(code)  (JS-код модуля, отдающего текст).
//   Не подходит -> вернуть undefined: «этот файл не мой».
//   ИСКЛЮЧЕНИЕ: если в запросе есть параметр raw ('?raw' или '?x=1&raw'), Vite сам уже превратил файл в
//   JS-строку; второй раз оборачивать нельзя -> вернуть undefined.
function markdownPlugin(options = {}) {
  return {
    name: 'markdown',
    enforce: 'pre',
    transform(code, id) {},
  };
}
`,
  solution: `
function markdownPlugin(options = {}) {
  const extensions = options.extensions || ['.md'];
  return {
    name: 'markdown',
    enforce: 'pre',
    transform(code, id) {
      const [file, query = ''] = id.split('?');
      if (!extensions.some((ext) => file.endsWith(ext))) return;
      if (query.split('&').includes('raw')) return;
      return 'export default ' + JSON.stringify(code);
    },
  };
}
`,
  tests: `
const run = (plugin, code, id) => plugin.transform.call({}, code, id);
const evalModule = (js) => new Function(js.replace('export default', 'return'))();

it('имя и порядок: pre', () => {
  const p = markdownPlugin();
  expect(p.name).toBe('markdown');
  expect(p.enforce).toBe('pre');
});

it('.md превращается в модуль со строкой', () => {
  const js = run(markdownPlugin(), '# Привет', '/src/readme.md');
  expect(js).toBe('export default "# Привет"');
});

it('текст с кавычками и переводами строк сохраняется точно', () => {
  const text = 'Строка "в кавычках"\\nвторая строка с \\\\ слешем';
  const js = run(markdownPlugin(), text, '/docs/a.md');
  expect(evalModule(js)).toBe(text);
});

it('другие файлы не трогаем', () => {
  const p = markdownPlugin();
  expect(run(p, 'const a = 1', '/src/a.js') == null).toBe(true);
  expect(run(p, 'x', '/src/readme.md.bak') == null).toBe(true);
});

it('запрос не мешает определить расширение', () => {
  const js = run(markdownPlugin(), 'hi', '/src/a.md?v=123');
  expect(js).toBe('export default "hi"');
});

it('?raw не оборачиваем второй раз', () => {
  const p = markdownPlugin();
  expect(run(p, 'export default "hi"', '/src/a.md?raw') == null).toBe(true);
  expect(run(p, 'export default "hi"', '/src/a.md?x=1&raw') == null).toBe(true);
});

it('параметр, в имени которого есть raw, — не raw', () => {
  const js = run(markdownPlugin(), 'hi', '/src/a.md?rawness=1');
  expect(js).toBe('export default "hi"');
});

it('свои расширения заменяют стандартные', () => {
  const p = markdownPlugin({ extensions: ['.txt', '.text'] });
  expect(run(p, 'a', '/x/a.txt')).toBe('export default "a"');
  expect(run(p, 'b', '/x/b.text')).toBe('export default "b"');
  expect(run(p, 'c', '/x/c.md') == null).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает transform', text: 'Хук `transform(code, id)` получает код файла и его id и возвращает новый код. Нам нужно превратить текст Markdown в JavaScript-модуль. Самый простой модуль, отдающий строку, — `export default "…текст…"`.' },
      { title: 'Почему JSON.stringify', text: 'Текст может содержать кавычки, обратные слеши и переводы строк. Склеивать `\'"\' + code + \'"\'` вручную — значит сломать модуль на первой же кавычке. `JSON.stringify("a\\nb")` возвращает `"a\\nb"` вместе с кавычками и правильными экранированиями — готовый литерал строки JavaScript.' },
      { title: 'Id с запросом', text: 'Vite добавляет к id запросы: `/src/a.md?v=123`, `/src/a.md?raw`. `id.split(\'?\')` даёт пару «файл» и «запрос» (запроса может не быть — значение по умолчанию `\'\'`). Расширение проверяем только у файла: `/src/a.md?v=123` — всё ещё `.md`.' },
      { title: 'Параметр raw', text: 'Для `?raw` Vite сам уже загрузил файл как `export default "…"`. Если плагин завернёт этот JS ещё раз, строка будет содержать код модуля вместо текста. Параметры запроса разбираем по `&` и ищем ровно `raw`: так `?rawness=1` не считается.' },
    ],
    mistakes: [
      'Проверять `id.endsWith(\'.md\')` без отрезания запроса: `/src/a.md?v=1` не подойдёт.',
      'Искать `raw` через `id.includes(\'raw\')`: файл `/docs/rawdata.md` перестанет обрабатываться.',
      'Возвращать `code` вместо `undefined` для чужих файлов: это «изменил на то же самое», и плагин попадает в список применённых, а в настоящем Vite ещё и лишний раз пересобирает карту исходников.',
    ],
  },
  hints: [
    '`const [file, query = \'\'] = id.split(\'?\')` — готовое разделение на имя и запрос.',
    '`extensions.some((ext) => file.endsWith(ext))` отвечает, подходит ли файл.',
    'Параметры запроса: `query.split(\'&\')` — массив вроде `[\'x=1\', \'raw\']`; ищи элемент, равный `\'raw\'`.',
  ],
});

export const hotUpdateExercise = exercise({
  id: 'bundlers-vite-plugin-hot-update',
  title: 'runHandleHotUpdate: цепочка handleHotUpdate',
  level: 'M',
  starter: `
// Когда файл меняется, dev-сервер Vite находит затронутые модули (modules) и спрашивает плагины:
// «что обновить в браузере?» — через хук handleHotUpdate(ctx), где ctx = { file, modules, ... }.
//   — вернул массив модулей -> дальше работаем с ним (так плагин сужает или расширяет обновление);
//   — вернул undefined/что-то не массив -> ничего не меняется, список остаётся прежним;
//   — вернул [] -> «обновлять нечего» (плагин сам обработал, например отправил перезагрузку страницы).
// Хук может быть функцией или объектом { handler: функция }.
// runHandleHotUpdate(plugins, ctx) -> Promise итогового списка модулей.
//   Плагины идут в порядке массива (он уже упорядочен). Каждому передаётся копия ctx с ТЕКУЩИМ списком modules;
//   остальные поля ctx (file, server, …) передаются как есть. Хуки могут быть async.
//   Плагины без handleHotUpdate пропускаются. Изначальный ctx.modules менять нельзя.
async function runHandleHotUpdate(plugins, ctx) {
  return ctx.modules;
}
`,
  solution: `
async function runHandleHotUpdate(plugins, ctx) {
  let modules = ctx.modules;
  for (const plugin of plugins) {
    const hook = plugin.handleHotUpdate;
    const fn = hook && typeof hook === 'object' ? hook.handler : hook;
    if (typeof fn !== 'function') continue;
    const result = await fn({ ...ctx, modules });
    if (Array.isArray(result)) modules = result;
  }
  return modules;
}
`,
  tests: `
it('без плагинов — исходный список', async () => {
  const modules = [{ id: 'a' }];
  expect(await runHandleHotUpdate([], { file: '/a.js', modules })).toBe(modules);
});

it('плагин без хука пропускается, хук без ответа ничего не меняет', async () => {
  const modules = [{ id: 'a' }, { id: 'b' }];
  const plugins = [{ name: 'nohook' }, { name: 'spy', handleHotUpdate() {} }];
  expect(await runHandleHotUpdate(plugins, { file: '/a.js', modules })).toEqual(modules);
});

it('вернувшийся массив заменяет список', async () => {
  const modules = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const plugins = [{ name: 'only-b', handleHotUpdate: (ctx) => ctx.modules.filter((m) => m.id === 'b') }];
  expect(await runHandleHotUpdate(plugins, { file: '/b.js', modules })).toEqual([{ id: 'b' }]);
});

it('следующий плагин видит результат предыдущего', async () => {
  const modules = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  const seen = [];
  const plugins = [
    { name: 'p1', handleHotUpdate: (ctx) => { seen.push(ctx.modules.length); return ctx.modules.slice(0, 2); } },
    { name: 'p2', handleHotUpdate: (ctx) => { seen.push(ctx.modules.length); return ctx.modules.slice(0, 1); } },
  ];
  expect(await runHandleHotUpdate(plugins, { file: '/x', modules })).toEqual([{ id: 'a' }]);
  expect(seen).toEqual([3, 2]);
});

it('пустой массив — обновлять нечего, и он тоже передаётся дальше', async () => {
  const plugins = [
    { name: 'swallow', handleHotUpdate: () => [] },
    { name: 'after', handleHotUpdate: (ctx) => (ctx.modules.length === 0 ? [{ id: 'unexpected' }] : undefined) },
  ];
  expect(await runHandleHotUpdate(plugins, { file: '/x', modules: [{ id: 'a' }] })).toEqual([{ id: 'unexpected' }]);
});

it('хук-объект { handler } и async-хук', async () => {
  const modules = [{ id: 'a' }, { id: 'b' }];
  const plugins = [
    { name: 'obj', handleHotUpdate: { handler: (ctx) => ctx.modules.slice(1) } },
    { name: 'async', handleHotUpdate: async (ctx) => { await Promise.resolve(); return ctx.modules.concat([{ id: 'c' }]); } },
  ];
  expect(await runHandleHotUpdate(plugins, { file: '/x', modules })).toEqual([{ id: 'b' }, { id: 'c' }]);
});

it('остальные поля ctx доходят как есть, исходный ctx не меняется', async () => {
  const server = { name: 'srv' };
  const ctx = { file: '/src/a.md', modules: [{ id: 'a' }], server };
  let received;
  const plugins = [{ name: 'p', handleHotUpdate(c) { received = c; return []; } }];
  const result = await runHandleHotUpdate(plugins, ctx);
  expect(result).toEqual([]);
  expect(received.file).toBe('/src/a.md');
  expect(received.server).toBe(server);
  expect(ctx.modules).toEqual([{ id: 'a' }]);
});

it('не-массив в ответе игнорируется', async () => {
  const modules = [{ id: 'a' }];
  const plugins = [{ name: 'p', handleHotUpdate: () => 'ничего' }];
  expect(await runHandleHotUpdate(plugins, { file: '/x', modules })).toEqual(modules);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое modules', text: 'Когда вы сохраняете файл, dev-сервер смотрит в граф модулей (урок 03) и составляет список тех, кого надо обновить в браузере: сам файл и, если он не умеет обновляться сам, его импортёры. Этот список и лежит в `ctx.modules`. `handleHotUpdate` — последний шанс плагина вмешаться: сузить список, расширить или забрать обновление себе.' },
      { title: 'Цепочка', text: 'Хуки вызываются по очереди, и результат одного становится входом следующего — как в `transform`. Заведите переменную `modules`, изначально равную `ctx.modules`; после каждого хука, вернувшего массив, перезаписывайте её.' },
      { title: 'Что считать ответом', text: 'Ответом считается только массив (в том числе пустой). `undefined` значит «не вмешиваюсь». Пустой массив — осмысленный ответ «обновлять нечего», и его надо передать дальше, а не потерять как «ложное значение».' },
      { title: 'Копия контекста', text: 'Каждому хуку передайте `{ ...ctx, modules }`: новые `modules`, остальное (file, server) то же самое. Исходный `ctx` при этом остаётся нетронутым.' },
    ],
    mistakes: [
      'Проверять `if (result)` вместо `Array.isArray(result)`: пустой массив `[]` — истинное значение в JavaScript, но строка `\'ничего\'` тоже, и она не должна заменить список.',
      'Вызывать хуки через `Promise.all`: параллельно они не увидят результата друг друга.',
      'Передавать в хук исходный `ctx` без подстановки текущего `modules`: второй плагин «забудет» решение первого.',
    ],
  },
  hints: [
    'Нужна одна переменная `modules` и цикл `for … of` с `await` внутри.',
    'Хук может быть функцией или объектом — достаньте функцию в `fn`, прежде чем вызывать.',
    'Передавай в хук `{ ...ctx, modules }`, а сохраняй результат, только если `Array.isArray(result)`.',
  ],
});

export const pluginContainerExercise = exercise({
  id: 'bundlers-vite-plugin-container',
  title: '🔧 createPluginContainer: мини-контейнер плагинов',
  level: 'S',
  starter: `
// Контейнер плагинов — часть Vite/Rollup, которая вызывает хуки ваших плагинов в нужном порядке.
// Сделайте мини-версию. orderPlugins уже написан (из первой задачи) — пользуйтесь им.
function orderPlugins(plugins) {
  const flat = plugins.flat(Infinity).filter(Boolean);
  const pre = flat.filter((p) => p.enforce === 'pre');
  const post = flat.filter((p) => p.enforce === 'post');
  const normal = flat.filter((p) => p.enforce !== 'pre' && p.enforce !== 'post');
  return [...pre, ...normal, ...post];
}

// createPluginContainer(plugins, { command }) -> объект:
//   names()        — имена активных плагинов в порядке выполнения;
//   warnings       — массив предупреждений { plugin, message } (сюда попадает this.warn из хуков);
//   resolveId(id, importer)  — async;  load(id) — async;  transform(code, id) — async.
//
// Какие плагины активны: после orderPlugins остаются те, у кого apply не задан или apply === command
//   (command — 'serve' или 'build', по умолчанию 'build'). Плагин с apply: 'serve' в сборке не участвует.
// Хук можно задать функцией или объектом { handler: функция }. Плагины без нужного хука пропускаются.
// Хуки вызываются по очереди (await в цикле), каждый с this = { error(message), warn(message) }:
//   this.error(message) бросает ошибку; this.warn(message) добавляет запись в warnings.
// Любая ошибка из хука (и от this.error, и обычный throw) пробрасывается как Error('[имя плагина] текст исходной ошибки').
//
// resolveId(id, importer): «первый ответивший побеждает». Хуки зовутся по порядку, пока один не вернёт не-null.
//   Ответ — строка или объект { id }; вернуть нужно строку id. Никто не ответил -> null.
// load(id): так же «первый побеждает». Ответ — строка кода или { code }; вернуть строку кода. Никто -> null.
// transform(code, id): конвейер. Каждый плагин получает код после предыдущего. Ответ — строка или { code }
//   (map и прочие поля игнорируем); null/undefined — «не трогаю». Вернуть { code: итоговый код, applied: [имена
//   плагинов, которые вернули ответ] }.
function createPluginContainer(plugins, options = {}) {
  return {
    warnings: [],
    names: () => [],
    async resolveId(id, importer) { return null; },
    async load(id) { return null; },
    async transform(code, id) { return { code, applied: [] }; },
  };
}
`,
  solution: `
function orderPlugins(plugins) {
  const flat = plugins.flat(Infinity).filter(Boolean);
  const pre = flat.filter((p) => p.enforce === 'pre');
  const post = flat.filter((p) => p.enforce === 'post');
  const normal = flat.filter((p) => p.enforce !== 'pre' && p.enforce !== 'post');
  return [...pre, ...normal, ...post];
}

function createPluginContainer(plugins, options = {}) {
  const command = options.command || 'build';
  const active = orderPlugins(plugins).filter((p) => p.apply === undefined || p.apply === command);
  const warnings = [];

  const handlerOf = (plugin, hook) => {
    const h = plugin[hook];
    return h && typeof h === 'object' ? h.handler : h;
  };
  const withHook = (hook) => active.filter((p) => typeof handlerOf(p, hook) === 'function');
  const codeOf = (r) => (typeof r === 'string' ? r : r.code);

  async function call(plugin, hook, args) {
    const context = {
      error(message) { throw new Error(message); },
      warn(message) { warnings.push({ plugin: plugin.name, message }); },
    };
    try {
      return await handlerOf(plugin, hook).apply(context, args);
    } catch (e) {
      throw new Error('[' + plugin.name + '] ' + e.message);
    }
  }

  return {
    warnings,
    names: () => active.map((p) => p.name),
    async resolveId(id, importer) {
      for (const plugin of withHook('resolveId')) {
        const r = await call(plugin, 'resolveId', [id, importer]);
        if (r != null) return typeof r === 'string' ? r : r.id;
      }
      return null;
    },
    async load(id) {
      for (const plugin of withHook('load')) {
        const r = await call(plugin, 'load', [id]);
        if (r != null) return codeOf(r);
      }
      return null;
    },
    async transform(code, id) {
      let current = code;
      const applied = [];
      for (const plugin of withHook('transform')) {
        const r = await call(plugin, 'transform', [current, id]);
        if (r == null) continue;
        current = codeOf(r);
        applied.push(plugin.name);
      }
      return { code: current, applied };
    },
  };
}
`,
  tests: `
it('имена: pre, обычные, post', () => {
  const c = createPluginContainer([
    { name: 'post', enforce: 'post' }, { name: 'mid' }, { name: 'pre', enforce: 'pre' },
  ]);
  expect(c.names()).toEqual(['pre', 'mid', 'post']);
});

it('apply: плагин для serve не участвует в сборке', () => {
  const plugins = [{ name: 'a' }, { name: 'dev', apply: 'serve' }, { name: 'prod', apply: 'build' }];
  expect(createPluginContainer(plugins).names()).toEqual(['a', 'prod']);
  expect(createPluginContainer(plugins, { command: 'serve' }).names()).toEqual(['a', 'dev']);
});

it('resolveId: первый непустой ответ побеждает, остальные не вызываются', async () => {
  const calls = [];
  const c = createPluginContainer([
    { name: 'skip', resolveId() { calls.push('skip'); return null; } },
    { name: 'yes', resolveId(id) { calls.push('yes'); return '/abs/' + id; } },
    { name: 'never', resolveId() { calls.push('never'); return '/other'; } },
  ]);
  expect(await c.resolveId('a.js', '/main.js')).toBe('/abs/a.js');
  expect(calls).toEqual(['skip', 'yes']);
});

it('resolveId: объект { id }, importer передаётся, никто не ответил — null', async () => {
  let seen;
  const c = createPluginContainer([{ name: 'p', resolveId(id, importer) { seen = importer; return { id: 'X' + id }; } }]);
  expect(await c.resolveId('a', '/imp.js')).toBe('Xa');
  expect(seen).toBe('/imp.js');
  expect(await createPluginContainer([{ name: 'q', resolveId() {} }]).resolveId('a')).toBeNull();
  expect(await createPluginContainer([]).resolveId('a')).toBeNull();
});

it('load: первый побеждает, поддерживает { code }', async () => {
  const c = createPluginContainer([
    { name: 'one', load(id) { if (id === 'x') return { code: 'from-one', map: null }; } },
    { name: 'two', load(id) { return 'from-two:' + id; } },
  ]);
  expect(await c.load('x')).toBe('from-one');
  expect(await c.load('y')).toBe('from-two:y');
  expect(await createPluginContainer([{ name: 'z', load() {} }]).load('y')).toBeNull();
});

it('transform: конвейер, каждый видит результат предыдущего', async () => {
  const c = createPluginContainer([
    { name: 'a', transform: (code) => code + 'A' },
    { name: 'skip', transform: () => null },
    { name: 'b', transform: (code) => ({ code: code + 'B', map: null }) },
  ]);
  expect(await c.transform('x', 'id')).toEqual({ code: 'xAB', applied: ['a', 'b'] });
});

it('transform: порядок enforce влияет на результат', async () => {
  const c = createPluginContainer([
    { name: 'post', enforce: 'post', transform: (code) => code + '3' },
    { name: 'normal', transform: (code) => code + '2' },
    { name: 'pre', enforce: 'pre', transform: (code) => code + '1' },
  ]);
  expect((await c.transform('', 'id')).code).toBe('123');
});

it('transform без плагинов или без ответов — исходный код', async () => {
  expect(await createPluginContainer([]).transform('x', 'id')).toEqual({ code: 'x', applied: [] });
  const c = createPluginContainer([{ name: 'n', transform() {} }, { name: 'no-hooks' }]);
  expect(await c.transform('y', 'id')).toEqual({ code: 'y', applied: [] });
});

it('хук-объект { handler } и async-хуки; порядок не зависит от скорости', async () => {
  const c = createPluginContainer([
    { name: 'slow', async resolveId() { await new Promise((r) => setTimeout(r, 5)); return 'slow'; } },
    { name: 'fast', resolveId: { handler: () => 'fast' } },
  ]);
  expect(await c.resolveId('a')).toBe('slow');
  const t = createPluginContainer([{ name: 'o', transform: { handler: (code) => code.toUpperCase() } }]);
  expect((await t.transform('abc', 'id')).code).toBe('ABC');
});

it('this.error даёт ошибку с именем плагина', async () => {
  const c = createPluginContainer([{ name: 'bad', transform() { this.error('нельзя'); } }]);
  await expect(c.transform('x', 'id')).rejects.toThrow('[bad] нельзя');
});

it('обычный throw тоже получает имя плагина', async () => {
  const c = createPluginContainer([{ name: 'oops', load() { throw new Error('boom'); } }]);
  await expect(c.load('a')).rejects.toThrow('[oops] boom');
  const d = createPluginContainer([{ name: 'async-oops', async resolveId() { throw new Error('later'); } }]);
  await expect(d.resolveId('a')).rejects.toThrow('[async-oops] later');
});

it('this.warn копится в warnings, конвейер продолжается', async () => {
  const c = createPluginContainer([
    { name: 'w', transform(code) { this.warn('осторожно'); return code + '!'; } },
  ]);
  expect((await c.transform('x', 'id')).code).toBe('x!');
  expect(c.warnings).toEqual([{ plugin: 'w', message: 'осторожно' }]);
});

it('исходный массив плагинов не меняется', () => {
  const plugins = [{ name: 'b', enforce: 'post' }, { name: 'a', enforce: 'pre' }];
  createPluginContainer(plugins);
  expect(plugins.map((p) => p.name)).toEqual(['b', 'a']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Три вида хуков', text: 'Хуки делятся по тому, как их результаты объединяются. **«Первый побеждает»** (`resolveId`, `load`): ответил один — остальным не звонят, потому что на вопрос «что за файл?» двух ответов не бывает. **Конвейер** (`transform`): код проходит через всех по очереди, выход одного — вход другого. **Параллельные/оповещения** (`buildStart`, `buildEnd`) в нашем контейнере опущены.' },
      { title: 'Подготовка списка', text: 'При создании контейнера: `orderPlugins`, затем отфильтровать по `apply`. Список фиксируется один раз, а `names()` просто показывает его. Вспомогательные функции: `handlerOf` достаёт функцию из хука-функции или хука-объекта `{ handler }`, `withHook` оставляет плагины, у которых этот хук есть.' },
      { title: 'Единая обёртка call', text: 'Вызов хука заворачиваем в `call(plugin, hook, args)`: она создаёт `this` (с `error` и `warn`), вызывает функцию через `.apply(context, args)` и ловит любую ошибку, чтобы приписать к ней имя плагина. `await` внутри `try` ловит и синхронные броски, и ошибки async-хука. Так имя плагина оказывается в одном месте, а не в каждом из трёх методов.' },
      { title: 'resolveId и load', text: 'Цикл по плагинам с хуком; `r != null` (не `null` и не `undefined`) означает «ответил». Строка или объект приводятся к строке и возвращаются сразу: `return` обрывает цикл, и остальные хуки не вызываются.' },
      { title: 'transform', text: 'Переменная `current` начинается с исходного кода. Каждый ответ перезаписывает её и добавляет имя плагина в `applied`; `null`/`undefined` пропускаются. Если ответов не было, вернётся исходный `code` и пустой `applied` — это и есть «никто не тронул файл».' },
    ],
    mistakes: [
      'Использовать `Promise.all` для `resolveId`/`load`: «первый побеждает» означает последовательность, иначе вызовутся и лишние хуки.',
      'Проверять `if (r)` вместо `r != null`: пустая строка `\'\'` — осмысленный ответ «модуль пустой», а не «не знаю».',
      'Вызывать хук как `plugin.transform(code, id)`: `this` внутри будет самим плагином, а не контекстом, и `this.error` не сработает. Нужен `.apply(context, args)`.',
      'Обернуть ошибку дважды: если `this.error` сам добавит `[имя]`, а `call` добавит ещё раз, получится `[bad] [bad] нельзя`.',
    ],
  },
  hints: [
    'Начни с `names()` и фильтра `apply` — эти тесты пройдут сразу. Затем `resolveId`, затем `load` (почти копия), затем `transform`.',
    'Заведи функцию `call(plugin, hook, args)`, которая создаёт контекст `{ error, warn }`, вызывает хук и оборачивает ошибку. Остальные три метода станут короткими.',
    'Хук может быть `{ handler }` — для этого нужна функция `handlerOf(plugin, hook)`. Не забудь `typeof … === \'function\'`.',
  ],
});

export const vitePluginLab = lab({
  id: 'bundlers-vite-plugin-lab',
  title: 'Свой Vite-плагин: виртуальный модуль, transform и dev-сервер',
  level: 'M',
  goal: 'написать три настоящих плагина Vite (виртуальный модуль, правка кода, адрес на dev-сервере), увидеть их работу в сборке и в dev-режиме и понять, как id с `\\0` превращается в адрес `/@id/__x00__…`.',
  requires: ['Node.js 20+', 'npm', 'curl'],
  steps: [
    {
      title: 'Папка и установка',
      text: 'Новая пустая папка. `package.json` пишем вручную с `"type": "module"`, чтобы `vite.config.js` мог быть ES-модулем. Ставим Vite.',
      commands: `
mkdir vite-plugin-lab
cd vite-plugin-lab
`,
      expected: 'терминал находится в `vite-plugin-lab` (проверить: `pwd`).',
    },
    {
      title: 'package.json и Vite',
      text: 'Создай файл и поставь Vite.',
      file: { path: 'package.json', code: '{ "private": true, "type": "module" }' },
      commands: `
npm install --save-dev vite
npx vite --version
`,
      expected: 'последней строкой печатается версия, например `vite/8.3.5 darwin-arm64 node-v24.12.0`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx vite --version`:',
        rules: [{ re: 'vite/\\d+\\.\\d+\\.\\d+', fail: 'Ожидается строка вида `vite/8.3.5 …`. Проверь, что `npm install` прошёл без ошибок.' }],
        reject: [{ re: 'ERR!|not found', fail: 'Установка не удалась — прочитай первую строку ошибки.' }],
        sample: `
vite/8.3.5 darwin-arm64 node-v24.12.0
`,
      },
    },
    {
      title: 'Приложение из трёх файлов',
      text: 'Страница подключает `src/main.js`. Тот импортирует **виртуальный** модуль `virtual:build-info` (файла с таким именем нет — его создаст плагин) и обычный `greet.js`, где в строке стоит заглушка `__BUILD_ID__`: плагин `stamp` заменит её на лету.',
      file: {
        path: 'index.html',
        code: `<script type="module" src="/src/main.js"></script>
`,
      },
      commands: `
mkdir src
`,
      expected: 'в папке появилась `src`. Файлы `src/main.js` и `src/greet.js` создай по следующему шагу.',
    },
    {
      title: 'main.js',
      text: 'Импорт виртуального модуля выглядит как импорт пакета: Vite не знает, что это не файл, пока плагин не ответит.',
      file: {
        path: 'src/main.js',
        code: `import version from 'virtual:build-info'
import { greet } from './greet.js'

console.log(greet('мир'), 'версия', version)
`,
      },
    },
    {
      title: 'greet.js',
      text: 'Заглушка `__BUILD_ID__` в исходнике останется — подменять её будет плагин, а не вы.',
      file: {
        path: 'src/greet.js',
        code: 'export const greet = (name) => `Привет, ${name}! Сборка __BUILD_ID__`\n',
      },
    },
    {
      title: 'Три плагина в vite.config.js',
      text: '`buildInfo` — пара `resolveId` + `load` (виртуальный модуль, `\\0` в начале id). `stamp` — `transform`: только для файла, оканчивающегося на `greet.js`; для остальных ничего не возвращает. `ping` — `configureServer`: добавляет адрес `/ping` на dev-сервер (в сборке этот хук не вызывается). Опции `minify: false` и `modulePreload.polyfill: false` убирают лишнее из результата, чтобы он читался.',
      file: {
        path: 'vite.config.js',
        code: `const VIRTUAL = 'virtual:build-info'
const RESOLVED = '\\0' + VIRTUAL

function buildInfo() {
  return {
    name: 'build-info',
    resolveId(id) {
      if (id === VIRTUAL) return RESOLVED
    },
    load(id) {
      if (id === RESOLVED) return 'export default "1.2.3"'
    },
  }
}

function stamp() {
  return {
    name: 'stamp',
    transform(code, id) {
      if (id.endsWith('greet.js')) return code.replace('__BUILD_ID__', 'b42')
    },
  }
}

function ping() {
  return {
    name: 'ping',
    configureServer(server) {
      server.middlewares.use('/ping', (req, res) => res.end('pong'))
    },
  }
}

export default {
  plugins: [buildInfo(), stamp(), ping()],
  build: { minify: false, modulePreload: { polyfill: false } },
}
`,
      },
    },
    {
      title: 'Сборка',
      text: 'Соберём и посмотрим результат. Обрати внимание: строка комментария `// \\0virtual:build-info` — Rollup/Rolldown подписывает так «файл», которого нет на диске; `b42` на месте заглушки — работа `stamp`; `"1.2.3"` — работа `buildInfo`.',
      commands: `
npx vite build
cat dist/assets/*.js
`,
      expected: 'сборка печатает «built in …ms», а `cat` показывает три куска: виртуальный модуль, `greet` с `b42` и вызов `console.log`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `cat dist/assets/*.js`:',
        rules: [
          { re: 'Сборка b42', fail: 'Вместо `b42` в `greet` осталась заглушка: плагин `stamp` не сработал. Проверь `id.endsWith(\'greet.js\')` и имя файла.' },
          { re: '"1\\.2\\.3"', fail: 'Нет значения `"1.2.3"` из виртуального модуля. Проверь `resolveId` и `load` в `buildInfo`.' },
        ],
        reject: [{ re: '__BUILD_ID__', fail: 'Заглушка `__BUILD_ID__` осталась в результате.' }],
        sample: `
// \\0virtual:build-info
var _virtual_build_info_default = "1.2.3";
// src/greet.js
var greet = (name) => \`Привет, \${name}! Сборка b42\`;
// src/main.js
console.log(greet("мир"), "версия", _virtual_build_info_default);
`,
      },
      hints: ['Если сборка падает с «Rolldown failed to resolve import "virtual:build-info"» — плагин не подключён: проверь массив `plugins` и имя файла `vite.config.js`.'],
    },
    {
      title: 'Dev-сервер: адрес /ping и /@id/',
      text: 'Запусти `npx vite --port 5188` **в одном терминале** (он остаётся работать), а команды ниже — **во втором**. `/ping` — твой `configureServer`. Второй запрос показывает, что делает dev-сервер с импортами: пути `./greet.js` стали `/src/greet.js`, а виртуальный id с `\\0` превратился в `/@id/__x00__virtual:build-info` — в адресе нельзя писать нулевой символ, поэтому его заменили на `__x00__`.',
      commands: `
# терминал 1:
npx vite --port 5188 --strictPort
# терминал 2:
curl -s localhost:5188/ping
curl -s localhost:5188/src/main.js
curl -s localhost:5188/src/greet.js
`,
      expected: '`pong`; затем `main.js` с переписанными импортами; затем `greet.js` с `b42`. Не забудь остановить сервер в первом терминале (Ctrl+C).',
      check: {
        type: 'output',
        prompt: 'Вставь вывод трёх `curl` из второго терминала:',
        rules: [
          { re: 'pong', fail: 'Нет `pong`: плагин `ping` не подключён или сервер запущен на другом порту.' },
          { re: '/@id/__x00__virtual:build-info', fail: 'Нет `/@id/__x00__virtual:build-info`: dev-сервер не переписал импорт. Проверь `curl localhost:5188/src/main.js`.' },
          { re: 'Сборка b42', fail: 'В `greet.js` нет `b42`: в dev-режиме `transform` тоже должен работать.' },
        ],
        sample: `
pong
import version from "/@id/__x00__virtual:build-info"
import { greet } from "/src/greet.js"

console.log(greet('мир'), 'версия', version)

export const greet = (name) => \`Привет, \${name}! Сборка b42\`
`,
      },
      hints: ['Если `curl` отвечает «Failed to connect» — сервер не запущен или порт занят. Номер порта печатается в первом терминале в строке `Local:`.'],
    },
    {
      title: 'Эксперимент: порядок enforce',
      text: 'Положи рядом с `main.js` файл `src/t.ts` с типами и добавь в конфиг три «шпиона» с разным `enforce`, чтобы своими глазами увидеть порядок. Создай папку `ord` с отдельным `vite.config.js` (внутрь `ord` положи ещё `index.html` с `<script type="module" src="/src/t.ts"></script>`) или просто временно замени конфиг.',
      file: {
        path: 'ord/vite.config.js',
        code: `const spy = (name, enforce) => ({
  name,
  enforce,
  transform(code, id) {
    if (id.endsWith('t.ts')) console.log('[' + name + ']', JSON.stringify(code.split('\\n')[0]))
  },
})

export default {
  logLevel: 'error',
  plugins: [spy('post-plugin', 'post'), spy('normal-plugin'), spy('pre-plugin', 'pre')],
}
`,
      },
      commands: `
mkdir -p ord/src
echo '<script type="module" src="/src/t.ts"></script>' > ord/index.html
printf 'const n: number = 5\\nconsole.log(n)\\n' > ord/src/t.ts
npx vite build ord --config ord/vite.config.js
`,
      expected: 'три строки: `pre-plugin` видит `const n: number = 5` (с типом), а `normal-plugin` и `post-plugin` — уже `const n = 5;` без типа. Порядок вывода — pre, normal, post, хотя в массиве они стоят наоборот.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [
          { re: '\\[pre-plugin\\] "const n: number = 5"', fail: 'Плагин `pre` должен видеть исходный код с типом `: number`. Проверь `enforce: \'pre\'`.' },
          { re: '\\[normal-plugin\\] "const n = 5;"', fail: 'Обычный плагин должен видеть код уже без типов.' },
        ],
        sample: `
[pre-plugin] "const n: number = 5"
[normal-plugin] "const n = 5;"
[post-plugin] "const n = 5;"
`,
      },
      hints: ['Если в выводе пусто — `logLevel: \'error\'` скрывает обычные сообщения Vite, но `console.log` плагина должен печататься. Проверь, что `ord/src/t.ts` существует и называется именно `t.ts`.'],
    },
  ],
  cleanup: `
rm -rf dist ord
cd ..
rm -rf vite-plugin-lab
`,
});
