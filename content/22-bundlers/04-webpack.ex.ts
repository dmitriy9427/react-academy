import { exercise, quiz, lab } from '../../src/data/types';

export const loaderOrderQuiz = quiz({
  id: 'bundlers-webpack-loader-order-quiz',
  level: 'M',
  question: 'В конфиге webpack для файлов `.scss` записано `use: [\'style-loader\', \'css-loader\', \'sass-loader\']`. В каком порядке они обработают файл и что получится на выходе?',
  options: [
    { text: 'Сначала `sass-loader` (SCSS → обычный CSS), затем `css-loader` (CSS-текст → JS-модуль со строкой), последним `style-loader` (JS-модуль, который при запуске вставляет `<style>` на страницу)', correct: true, explain: 'Загрузчики выполняются справа налево, как вложенные вызовы функций: style(css(sass(исходник))). Самый левый должен вернуть JavaScript — потому что webpack понимает только JS и JSON.' },
    { text: 'Слева направо: сначала `style-loader`, потом `css-loader`, потом `sass-loader`', explain: '`style-loader` ждёт на входе уже готовый CSS, а SCSS-текст для него — мусор. Порядок в массиве записан «снаружи внутрь»: ближе к началу — позже выполняется.' },
    { text: 'Все три получают исходный текст файла одновременно, а результаты склеиваются', explain: 'Цепочка последовательная: результат одного — вход следующего. Параллельно загрузчики не работают.' },
    { text: 'Порядок не важен: webpack сам определяет, какой загрузчик за каким должен идти', explain: 'Webpack ничего не угадывает. Поменяйте порядок местами — получите ошибку разбора (например, `css-loader` увидит SCSS с `$переменными`).' },
  ],
});

export const singletonQuiz = quiz({
  id: 'bundlers-webpack-singleton-quiz',
  level: 'M',
  question: 'Хост-приложение использует React 18.2, удалённое (remote) приложение собрано с React 19. Оба не отмечены как `singleton`. Remote отдаёт компонент с хуками, хост рисует его у себя. Что вероятнее всего произойдёт и как это исправить?',
  options: [
    { text: 'В странице окажутся две копии React, и компонент с хуками получит «чужой» React: ошибка `Invalid hook call`. Исправление — объявить `react` и `react-dom` общими с `singleton: true` и согласовать мажорную версию', correct: true, explain: 'Хуки хранят состояние в «текущем рендерере» внутри одной копии React. Вторая копия про этот рендерер не знает. Поэтому React, React DOM и подобные библиотеки (с общим глобальным состоянием: контекст, стор) делают singleton.' },
    { text: 'Webpack автоматически возьмёт самый новый React для обоих, всё заработает', explain: 'Без `singleton` и `shared` каждое приложение использует свою копию. Автоматического выбора нет — его надо включить в конфиге.' },
    { text: 'Ничего: две версии React спокойно работают рядом, потому что у каждой своё пространство имён', explain: 'Рядом они работают, пока не пытаются обмениваться деревом компонентов. Как только хост рисует компонент remote своим React, начинаются ошибки.' },
    { text: 'Сборка remote упадёт, потому что версии React разные', explain: 'Сборка независима: каждое приложение собирается отдельно и про версии соседей не знает. Конфликт обнаруживается во время работы в браузере.' },
  ],
});

export const loadersForExercise = exercise({
  id: 'bundlers-webpack-loaders-for',
  title: 'loadersFor: какие загрузчики подойдут файлу',
  level: 'J',
  starter: `
// rules — массив правил из module.rules:
//   { test: 'регулярное выражение строкой', exclude?: 'регулярное выражение строкой', use: 'loader' или ['a', 'b'] }
// loadersFor(rules, file) -> массив имён загрузчиков для файла file (путь строкой).
// Как выбирает webpack:
//   1) Правило подходит, если test совпадает с путём файла (new RegExp(rule.test).test(file)).
//   2) Если у правила есть exclude и он совпал с путём — правило пропускается.
//   3) Загрузчики ВСЕХ подошедших правил складываются в один массив в порядке правил
//      (use-строка считается массивом из одного элемента).
//   4) Ни одно правило не подошло -> [].
function loadersFor(rules, file) {
  return [];
}
`,
  solution: `
function loadersFor(rules, file) {
  const result = [];
  for (const rule of rules) {
    if (!new RegExp(rule.test).test(file)) continue;
    if (rule.exclude && new RegExp(rule.exclude).test(file)) continue;
    result.push(...[].concat(rule.use || []));
  }
  return result;
}
`,
  tests: `
const rules = [
  { test: '[.]jsx?$', exclude: 'node_modules', use: 'babel-loader' },
  { test: '[.]css$', use: ['style-loader', 'css-loader'] },
  { test: '[.]module[.]css$', use: 'postcss-loader' },
];

it('подходит одно правило', () => {
  expect(loadersFor(rules, 'src/App.jsx')).toEqual(['babel-loader']);
});

it('use-массив возвращается как есть, по порядку', () => {
  expect(loadersFor(rules, 'src/app.css')).toEqual(['style-loader', 'css-loader']);
});

it('подходят несколько правил: загрузчики складываются в порядке правил', () => {
  expect(loadersFor(rules, 'src/Button.module.css')).toEqual(['style-loader', 'css-loader', 'postcss-loader']);
});

it('exclude отключает правило', () => {
  expect(loadersFor(rules, 'node_modules/lib/index.js')).toEqual([]);
  expect(loadersFor(rules, 'src/index.js')).toEqual(['babel-loader']);
});

it('ничего не подошло — пустой массив', () => {
  expect(loadersFor(rules, 'logo.png')).toEqual([]);
  expect(loadersFor([], 'a.js')).toEqual([]);
});

it('не меняет переданные правила', () => {
  const copy = JSON.stringify(rules);
  loadersFor(rules, 'src/app.css');
  expect(JSON.stringify(rules)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Когда webpack встречает `import "./a.scss"`, он смотрит в `module.rules`, чтобы понять, чем обработать файл. Эта функция — именно тот выбор: по пути файла вернуть список загрузчиков.' },
      { title: 'Подходит ли правило', text: 'У правила есть `test` — регулярное выражение для пути (в нашей задаче оно записано строкой, из неё делаем `new RegExp(rule.test)`). Метод `.test(file)` вернёт `true`, если путь подходит. Например, `[.]css$` подходит к `src/app.css` (заканчивается на `.css`) и не подходит к `src/app.css.map`.' },
      { title: 'Исключения', text: 'Если у правила есть `exclude` и путь ему соответствует — правило пропускается, даже если `test` подошёл. Так не дают Babel переписывать `node_modules`.' },
      { title: 'Складываем', text: 'Подошедшие правила не соревнуются: **все** вносят свои загрузчики. `use` бывает строкой или массивом; `[].concat(rule.use)` превращает оба случая в массив, а `push(...массив)` дописывает его элементы в итог.' },
    ],
    mistakes: [
      'Остановиться на первом подошедшем правиле: webpack применяет все подошедшие (останавливает только `oneOf`, но он в задаче не нужен).',
      'Добавить в результат `use` целиком как вложенный массив: `result.push(rule.use)` даст `[["style-loader","css-loader"]]` вместо плоского списка.',
      'Проверять `exclude` без проверки, что он задан: у большинства правил его нет, и `new RegExp(undefined)` совпадёт с чем угодно.',
    ],
  },
  hints: [
    'Цикл по правилам с `continue`: если `test` не совпал или совпал `exclude`, сразу переходим к следующему.',
    '`[].concat(x)` оборачивает строку в массив, а массив оставляет массивом.',
    'Результат — один плоский массив, который вы дополняете в конце каждой итерации.',
  ],
});

export const runLoadersExercise = exercise({
  id: 'bundlers-webpack-run-loaders',
  title: 'runLoaders: цепочка справа налево',
  level: 'M',
  starter: `
// Загрузчик (loader) — обычная функция: получает текст файла, возвращает новый текст.
// В нём доступен this.resourcePath — путь обрабатываемого файла (webpack кладёт его в this).
//   function upper(source) { return source.toUpperCase() + ' // ' + this.resourcePath; }
//
// runLoaders(source, loaders, file) -> итоговый текст.
//   loaders — массив функций В ПОРЯДКЕ КОНФИГА (как в use: [...]); выполнять надо СПРАВА НАЛЕВО:
//   последний в массиве получает исходный текст, его результат идёт предпоследнему, и так далее.
//   Каждый загрузчик вызывается так, чтобы внутри this.resourcePath === file.
//   Пустой массив -> source без изменений.
//   Результат загрузчика не строка -> Error("Loader 'имя' must return a string"), где имя — fn.loaderName,
//     а если его нет, fn.name, а если и его нет, 'anonymous'.
//   Загрузчик бросил ошибку -> Error("Module build failed (from имя): текст исходной ошибки").
function runLoaders(source, loaders, file) {
  return source;
}
`,
  solution: `
function runLoaders(source, loaders, file) {
  let value = source;
  for (let i = loaders.length - 1; i >= 0; i--) {
    const loader = loaders[i];
    const name = loader.loaderName || loader.name || 'anonymous';
    try {
      value = loader.call({ resourcePath: file }, value);
    } catch (e) {
      throw new Error('Module build failed (from ' + name + '): ' + e.message);
    }
    if (typeof value !== 'string') {
      throw new Error("Loader '" + name + "' must return a string");
    }
  }
  return value;
}
`,
  tests: `
it('без загрузчиков текст не меняется', () => {
  expect(runLoaders('a', [], 'x.txt')).toBe('a');
});

it('один загрузчик', () => {
  const upper = (s) => s.toUpperCase();
  expect(runLoaders('abc', [upper], 'x.txt')).toBe('ABC');
});

it('порядок справа налево: последний в массиве выполняется первым', () => {
  const wrap = (s) => '[' + s + ']';
  const exclaim = (s) => s + '!';
  // wrap(exclaim('hi')) = '[hi!]', а не exclaim(wrap('hi')) = '[hi]!'
  expect(runLoaders('hi', [wrap, exclaim], 'x.txt')).toBe('[hi!]');
});

it('цепочка из трёх: sass -> css -> style', () => {
  const sass = (s) => s.replace('$c', 'red');
  const css = (s) => 'export default ' + JSON.stringify(s);
  const style = (s) => s + '; /* inject */';
  const out = runLoaders('.a { color: $c }', [style, css, sass], 'a.scss');
  expect(out).toBe('export default ".a { color: red }"; /* inject */');
});

it('в this.resourcePath лежит путь файла', () => {
  const tag = function (s) { return s + '@' + this.resourcePath; };
  expect(runLoaders('x', [tag], 'src/a.txt')).toBe('x@src/a.txt');
  expect(runLoaders('x', [tag, tag], 'b.txt')).toBe('x@b.txt@b.txt');
});

it('не строка на выходе — понятная ошибка с именем', () => {
  function toNumber() { return 42; }
  expect(() => runLoaders('x', [toNumber], 'a.txt')).toThrow("Loader 'toNumber' must return a string");
  const named = () => undefined;
  named.loaderName = 'my-loader';
  expect(() => runLoaders('x', [named], 'a.txt')).toThrow("Loader 'my-loader' must return a string");
  expect(() => runLoaders('x', [() => null], 'a.txt')).toThrow('must return a string');
});

it('ошибка загрузчика оборачивается', () => {
  function broken() { throw new Error('Unexpected token'); }
  expect(() => runLoaders('x', [broken], 'a.txt')).toThrow('Module build failed (from broken): Unexpected token');
});

it('после ошибки остальные загрузчики не вызываются', () => {
  const calls = [];
  const first = function () { calls.push('first'); return 'ok'; };
  function broken() { calls.push('broken'); throw new Error('boom'); }
  try { runLoaders('x', [first, broken], 'a.txt'); } catch (e) {}
  expect(calls).toEqual(['broken']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Эта функция — ядро любого загрузчика-конвейера: `style-loader(css-loader(sass-loader(исходник)))`. Webpack записывает такую вложенность плоским списком `use: [...]`, а выполняет, идя по списку с конца.' },
      { title: 'Цикл с конца', text: 'Заведите `value = source` и пройдите индексами от `loaders.length - 1` до `0`: `for (let i = loaders.length - 1; i >= 0; i--)`. На каждом шаге `value` заменяется результатом очередного загрузчика. Так результат предыдущего шага — вход следующего.' },
      { title: 'this.resourcePath', text: 'Загрузчик, объявленный как `function`, может обратиться к `this`. Вызов `loader.call({ resourcePath: file }, value)` подставляет в `this` объект с путём. (У стрелочных функций своего `this` нет — они его просто не используют.)' },
      { title: 'Ошибки', text: 'Результат проверяем сразу после вызова: не строка — бросаем ошибку с именем загрузчика (`loaderName`, иначе `name`, иначе `anonymous`). Исключение внутри загрузчика ловим в `try/catch` и бросаем заново с префиксом `Module build failed (from …)` — так выглядит настоящая ошибка webpack, и по ней видно, кто виноват.' },
    ],
    mistakes: [
      'Идти по массиву слева направо: `[wrap, exclaim]` даст `[hi]!` вместо `[hi!]`.',
      'Вызвать `loader(value)` вместо `loader.call({ resourcePath: file }, value)`: у загрузчиков с `this.resourcePath` будет ошибка «cannot read properties of undefined».',
      'Проверять тип результата только у последнего загрузчика: промежуточный `undefined` тоже ломает цепочку (следующий упадёт на `undefined.replace`).',
    ],
  },
  hints: [
    'Цикл `for (let i = loaders.length - 1; i >= 0; i--)` идёт по массиву с конца.',
    '`fn.call(obj, arg)` вызывает `fn` так, что внутри `this === obj`.',
    'Имя для сообщений: `loader.loaderName || loader.name || \'anonymous\'`.',
  ],
});

export const createHooksExercise = exercise({
  id: 'bundlers-webpack-create-hooks',
  title: '🔧 createHooks: мини-tapable для плагинов',
  level: 'S',
  starter: `
// Webpack расширяется плагинами. Плагин — объект с методом apply(compiler); в нём он подписывается («tap»)
// на хуки компилятора: compiler.hooks.done.tap('Имя плагина', (stats) => { ... }).
// Сам webpack в нужные моменты вызывает хук: hooks.done.call(stats). Библиотека хуков называется tapable.
//
// createHooks(kinds) -> объект hooks. kinds — словарь «имя хука -> вид»:
//   createHooks({ run: 'sync', emit: 'waterfall', resolve: 'bail' })
// Для каждого имени в hooks есть объект с методами:
//   tap(name, fn) — подписка. name — непустая строка (имя плагина), иначе TypeError('Plugin name must be a non-empty string').
//                   fn — функция, иначе TypeError("Tap 'name' must be a function").
//   taps() -> массив имён подписавшихся плагинов в порядке подписки.
//   call(...args) — вызвать подписчиков по порядку, передав им args. Что вернёт call, зависит от вида:
//     'sync'      — просто вызывает всех; call возвращает undefined.
//     'waterfall' — первый аргумент «течёт» через плагины: результат каждого (если он не undefined) становится
//                   первым аргументом следующего; остальные аргументы те же. call возвращает итоговое значение
//                   (если никто не подписан — исходный первый аргумент).
//     'bail'      — как только какой-то плагин вернул не undefined, вызов останавливается и call возвращает это
//                   значение; остальные плагины не вызываются. Все вернули undefined -> undefined.
//   Плагин бросил ошибку -> Error("Plugin 'имя' failed: текст исходной ошибки").
// Неизвестный вид -> Error("Unknown hook kind 'вид' for hook 'имя'") при вызове createHooks.
// Разные вызовы createHooks не делят подписчиков.
function createHooks(kinds) {
  return {};
}
`,
  solution: `
function createHooks(kinds) {
  const hooks = {};
  for (const hookName of Object.keys(kinds)) {
    const kind = kinds[hookName];
    if (kind !== 'sync' && kind !== 'waterfall' && kind !== 'bail') {
      throw new Error("Unknown hook kind '" + kind + "' for hook '" + hookName + "'");
    }
    const list = [];
    hooks[hookName] = {
      tap(name, fn) {
        if (typeof name !== 'string' || name === '') {
          throw new TypeError('Plugin name must be a non-empty string');
        }
        if (typeof fn !== 'function') {
          throw new TypeError("Tap '" + name + "' must be a function");
        }
        list.push({ name, fn });
      },
      taps() {
        return list.map((t) => t.name);
      },
      call(...args) {
        let current = args.slice();
        for (const t of list) {
          let result;
          try {
            result = t.fn(...current);
          } catch (e) {
            throw new Error("Plugin '" + t.name + "' failed: " + e.message);
          }
          if (kind === 'bail' && result !== undefined) return result;
          if (kind === 'waterfall' && result !== undefined) current = [result, ...current.slice(1)];
        }
        return kind === 'waterfall' ? current[0] : undefined;
      },
    };
  }
  return hooks;
}
`,
  tests: `
it('sync: подписчики вызываются по порядку с аргументами, call возвращает undefined', () => {
  const hooks = createHooks({ run: 'sync' });
  const log = [];
  hooks.run.tap('A', (x, y) => { log.push('A' + x + y); return 'ignored'; });
  hooks.run.tap('B', (x, y) => { log.push('B' + x + y); });
  expect(hooks.run.call(1, 2)).toBeUndefined();
  expect(log).toEqual(['A12', 'B12']);
});

it('taps() показывает имена плагинов по порядку подписки', () => {
  const hooks = createHooks({ done: 'sync' });
  hooks.done.tap('First', () => {});
  hooks.done.tap('Second', () => {});
  expect(hooks.done.taps()).toEqual(['First', 'Second']);
});

it('waterfall: значение течёт по цепочке', () => {
  const hooks = createHooks({ emit: 'waterfall' });
  hooks.emit.tap('AddHeader', (text) => '// header\\n' + text);
  hooks.emit.tap('Upper', (text) => text.toUpperCase());
  expect(hooks.emit.call('code')).toBe('// HEADER\\nCODE');
});

it('waterfall: undefined не затирает значение, остальные аргументы сохраняются', () => {
  const hooks = createHooks({ emit: 'waterfall' });
  const seen = [];
  hooks.emit.tap('Spy', (text, name) => { seen.push(text + '|' + name); });
  hooks.emit.tap('Add', (text, name) => text + '+' + name);
  hooks.emit.tap('Spy2', (text, name) => { seen.push(text + '|' + name); });
  expect(hooks.emit.call('a', 'main.js')).toBe('a+main.js');
  expect(seen).toEqual(['a|main.js', 'a+main.js|main.js']);
});

it('waterfall без подписчиков возвращает первый аргумент', () => {
  const hooks = createHooks({ emit: 'waterfall' });
  expect(hooks.emit.call('same')).toBe('same');
});

it('bail: первый не-undefined результат останавливает вызов', () => {
  const hooks = createHooks({ resolve: 'bail' });
  const calls = [];
  hooks.resolve.tap('Alias', (name) => { calls.push('Alias'); return name === 'react' ? '/vendor/react.js' : undefined; });
  hooks.resolve.tap('Fallback', (name) => { calls.push('Fallback'); return '/node_modules/' + name; });
  expect(hooks.resolve.call('react')).toBe('/vendor/react.js');
  expect(calls).toEqual(['Alias']);
  expect(hooks.resolve.call('lodash')).toBe('/node_modules/lodash');
});

it('bail: все вернули undefined — undefined; значения 0 и пустая строка тоже останавливают', () => {
  const hooks = createHooks({ resolve: 'bail', zero: 'bail' });
  hooks.resolve.tap('Nothing', () => undefined);
  expect(hooks.resolve.call('x')).toBeUndefined();
  hooks.zero.tap('Zero', () => 0);
  hooks.zero.tap('Never', () => { throw new Error('should not run'); });
  expect(hooks.zero.call()).toBe(0);
});

it('плагин в стиле webpack: объект с apply(compiler)', () => {
  const compiler = { hooks: createHooks({ done: 'sync', emit: 'waterfall' }) };
  const events = [];
  const plugin = {
    apply(c) {
      c.hooks.emit.tap('Banner', (code) => '/* v1 */ ' + code);
      c.hooks.done.tap('Report', () => events.push('done'));
    },
  };
  plugin.apply(compiler);
  expect(compiler.hooks.emit.call('x')).toBe('/* v1 */ x');
  compiler.hooks.done.call();
  expect(events).toEqual(['done']);
});

it('ошибка плагина называет плагин', () => {
  const hooks = createHooks({ run: 'sync' });
  hooks.run.tap('Broken', () => { throw new Error('boom'); });
  expect(() => hooks.run.call()).toThrow("Plugin 'Broken' failed: boom");
});

it('проверка аргументов tap и вида хука', () => {
  const hooks = createHooks({ run: 'sync' });
  expect(() => hooks.run.tap('', () => {})).toThrow('Plugin name must be a non-empty string');
  expect(() => hooks.run.tap('P', 'not a function')).toThrow("Tap 'P' must be a function");
  expect(() => createHooks({ later: 'async' })).toThrow("Unknown hook kind 'async' for hook 'later'");
});

it('разные наборы хуков независимы', () => {
  const a = createHooks({ run: 'sync' });
  const b = createHooks({ run: 'sync' });
  a.run.tap('Only in a', () => {});
  expect(a.run.taps()).toEqual(['Only in a']);
  expect(b.run.taps()).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Плагины webpack не знают друг о друге и не правят ядро: они только подписываются на события сборки. Эта задача — модель такой подписки. Понимая её, вы читаете любой плагин: `apply(compiler)` → `compiler.hooks.X.tap(...)`.' },
      { title: 'Хранилище подписчиков', text: 'Для каждого хука заведите свой массив `list` с объектами `{ name, fn }`. Он живёт в замыкании `createHooks`, поэтому у разных хуков и разных вызовов `createHooks` подписчики не смешиваются.' },
      { title: 'Три вида call', text: 'Все три вида — один и тот же цикл по `list`; различается только то, что происходит с результатом `fn`. `sync` результат игнорирует. `bail` при первом не-`undefined` сразу делает `return`. `waterfall` подменяет первый аргумент для следующего подписчика.' },
      { title: 'Аргументы', text: 'Сохраните аргументы вызова в массиве `current = args.slice()` и вызывайте `fn(...current)`. Для waterfall новое значение записывается на место `current[0]`, остальные аргументы остаются: `current = [result, ...current.slice(1)]`.' },
      { title: 'Проверки и ошибки', text: '`createHooks` проверяет вид каждого хука сразу. `tap` проверяет имя и функцию. Вызов `fn` обернут в `try/catch`, чтобы сообщение называло плагин: когда в проекте двадцать плагинов, без имени отладка превращается в угадывание.' },
    ],
    mistakes: [
      'Проверять результат на «ложность» (`if (result)`) вместо `result !== undefined`: плагин, вернувший `0` или пустую строку, тоже «ответил» — для `bail` это сигнал остановиться, а для `waterfall` — новое значение.',
      'Использовать одну общую очередь подписчиков на все хуки: плагин, подписанный на `emit`, начнёт вызываться на `done`.',
      'В waterfall передавать следующему плагину только новое значение, потеряв остальные аргументы (`main.js` в тесте).',
    ],
  },
  hints: [
    'Сначала цикл по `Object.keys(kinds)` с проверкой вида, потом внутри цикла собирайте объект `{ tap, taps, call }`.',
    'Общая часть всех видов — цикл `for (const t of list)` с `try/catch`. Различия — две строки после вызова.',
    'Для waterfall проще всего держать текущие аргументы в массиве и заменять нулевой элемент.',
  ],
});

export const resolveSharedExercise = exercise({
  id: 'bundlers-webpack-resolve-shared',
  title: 'resolveShared: общие библиотеки в Module Federation',
  level: 'S',
  starter: `
// Module Federation: несколько независимо собранных приложений (host и remote) работают в одном окне браузера.
// Каждое объявляет, какие библиотеки готово делить с остальными (shared). В рантайме для каждой библиотеки
// выбирается ОДНА копия — самая новая из предложенных — и приложения берут её, если им подходит версия.
//
// apps — словарь «имя приложения -> { библиотека: { version, requiredVersion?, singleton?, strictVersion? } }»:
//   { host: { react: { version: '18.2.0', singleton: true } }, cart: { react: { version: '18.3.1' } } }
//   version — установленная у приложения версия (формат 'major.minor.patch', только цифры).
//   requiredVersion — какие версии приложение принимает; по умолчанию '^' + version.
//   Допустимые записи requiredVersion:
//     '*'        — любая;
//     '1.2.3'    — ровно эта;
//     '>=1.2.3'  — эта и новее;
//     '^1.2.3'   — не ниже 1.2.3 и тот же major (1.х.х; в задаче major всегда >= 1);
//     '~1.2.3'   — не ниже 1.2.3 и те же major и minor (1.2.х).
//   Другая запись -> Error("Unsupported range 'запись'").
//
// resolveShared(apps) -> { chosen, loads, warnings }
//   chosen: для каждой библиотеки { version, from } — самая новая версия среди приложений и имя приложения,
//           которое её дало (при равных версиях побеждает приложение, которое идёт первым в apps).
//   loads: loads[приложение][библиотека] === 'shared' (берёт chosen) или 'own' (берёт свою копию), по правилу:
//     1) chosen.version подходит под requiredVersion приложения -> 'shared';
//     2) не подходит, singleton: false/нет -> 'own';
//     3) не подходит и singleton: true -> всё равно 'shared' (копия должна быть одна), а в warnings
//        добавляется строка
//        'приложение: Unsatisfied version V from ИМЯ of shared singleton module БИБЛИОТЕКА (required ДИАПАЗОН)'
//        (V и ИМЯ — из chosen);
//     4) не подходит, singleton: true и strictVersion: true -> бросить Error с такой же строкой (без
//        'приложение: ' в начале).
//   Библиотеки обрабатываются по алфавиту, внутри — приложения в порядке apps; warnings идут в этом же порядке.
function resolveShared(apps) {
  return { chosen: {}, loads: {}, warnings: [] };
}
`,
  solution: `
function resolveShared(apps) {
  const parse = (v) => v.split('.').map(Number);
  const cmp = (a, b) => {
    const x = parse(a);
    const y = parse(b);
    for (let i = 0; i < 3; i++) {
      if (x[i] !== y[i]) return x[i] - y[i];
    }
    return 0;
  };
  function satisfies(version, range) {
    if (range === '*') return true;
    const m = /^(\\^|~|>=)?(\\d+\\.\\d+\\.\\d+)$/.exec(range);
    if (!m) throw new Error("Unsupported range '" + range + "'");
    const op = m[1] || '=';
    const base = m[2];
    if (op === '=') return cmp(version, base) === 0;
    if (cmp(version, base) < 0) return false;
    if (op === '>=') return true;
    const v = parse(version);
    const b = parse(base);
    if (op === '^') return v[0] === b[0];
    return v[0] === b[0] && v[1] === b[1];
  }

  const appNames = Object.keys(apps);
  const libs = new Set();
  for (const app of appNames) {
    for (const lib of Object.keys(apps[app])) libs.add(lib);
  }

  const chosen = {};
  const loads = {};
  const warnings = [];
  for (const app of appNames) loads[app] = {};

  for (const lib of [...libs].sort()) {
    let best = null;
    for (const app of appNames) {
      const entry = apps[app][lib];
      if (entry && (!best || cmp(entry.version, best.version) > 0)) {
        best = { version: entry.version, from: app };
      }
    }
    chosen[lib] = best;

    for (const app of appNames) {
      const entry = apps[app][lib];
      if (!entry) continue;
      const range = entry.requiredVersion || '^' + entry.version;
      if (satisfies(best.version, range)) {
        loads[app][lib] = 'shared';
        continue;
      }
      if (!entry.singleton) {
        loads[app][lib] = 'own';
        continue;
      }
      const message = 'Unsatisfied version ' + best.version + ' from ' + best.from + ' of shared singleton module ' + lib + ' (required ' + range + ')';
      if (entry.strictVersion) throw new Error(message);
      loads[app][lib] = 'shared';
      warnings.push(app + ': ' + message);
    }
  }
  return { chosen, loads, warnings };
}
`,
  tests: `
it('одинаковые версии: все берут общую копию, предупреждений нет', () => {
  const out = resolveShared({
    host: { react: { version: '18.2.0' } },
    cart: { react: { version: '18.2.0' } },
  });
  expect(out.chosen).toEqual({ react: { version: '18.2.0', from: 'host' } });
  expect(out.loads).toEqual({ host: { react: 'shared' }, cart: { react: 'shared' } });
  expect(out.warnings).toEqual([]);
});

it('выбирается самая новая версия; при совместимом major все её берут', () => {
  const out = resolveShared({
    host: { react: { version: '18.2.0' } },
    cart: { react: { version: '18.3.1' } },
    search: { react: { version: '18.0.0' } },
  });
  expect(out.chosen.react).toEqual({ version: '18.3.1', from: 'cart' });
  expect(out.loads).toEqual({
    host: { react: 'shared' },
    cart: { react: 'shared' },
    search: { react: 'shared' },
  });
});

it('несовместимая версия без singleton: приложение берёт свою копию', () => {
  const out = resolveShared({
    host: { lodash: { version: '4.17.21' } },
    legacy: { lodash: { version: '3.10.1' } },
  });
  expect(out.chosen.lodash).toEqual({ version: '4.17.21', from: 'host' });
  expect(out.loads).toEqual({ host: { lodash: 'shared' }, legacy: { lodash: 'own' } });
  expect(out.warnings).toEqual([]);
});

it('singleton с несовместимой версией: копия общая, но есть предупреждение', () => {
  const out = resolveShared({
    host: { react: { version: '18.2.0', singleton: true } },
    shop: { react: { version: '19.0.0', singleton: true } },
  });
  expect(out.chosen.react).toEqual({ version: '19.0.0', from: 'shop' });
  expect(out.loads).toEqual({ host: { react: 'shared' }, shop: { react: 'shared' } });
  expect(out.warnings).toEqual([
    'host: Unsatisfied version 19.0.0 from shop of shared singleton module react (required ^18.2.0)',
  ]);
});

it('strictVersion у singleton: ошибка вместо предупреждения', () => {
  expect(() =>
    resolveShared({
      host: { react: { version: '18.2.0', singleton: true, strictVersion: true } },
      shop: { react: { version: '19.0.0' } },
    }),
  ).toThrow('Unsatisfied version 19.0.0 from shop of shared singleton module react (required ^18.2.0)');
});

it('requiredVersion: ~, >=, точная версия и *', () => {
  const run = (requiredVersion) =>
    resolveShared({
      a: { x: { version: '1.4.2' } },
      b: { x: { version: '1.2.0', requiredVersion } },
    }).loads.b.x;
  expect(run('~1.2.0')).toBe('own');
  expect(run('^1.2.0')).toBe('shared');
  expect(run('>=1.0.0')).toBe('shared');
  expect(run('1.4.2')).toBe('shared');
  expect(run('1.2.0')).toBe('own');
  expect(run('*')).toBe('shared');
  expect(run('~1.4.0')).toBe('shared');
});

it('версии сравниваются числами, а не строками', () => {
  const out = resolveShared({
    a: { x: { version: '1.9.0' } },
    b: { x: { version: '1.10.0' } },
  });
  expect(out.chosen.x).toEqual({ version: '1.10.0', from: 'b' });
  expect(out.loads).toEqual({ a: { x: 'shared' }, b: { x: 'shared' } });
});

it('библиотека есть не у всех; библиотеки по алфавиту, приложения в порядке apps', () => {
  const out = resolveShared({
    host: { react: { version: '18.2.0' }, zustand: { version: '4.5.0' } },
    cart: { 'react-dom': { version: '18.2.0' }, react: { version: '18.2.0' } },
  });
  expect(Object.keys(out.chosen)).toEqual(['react', 'react-dom', 'zustand']);
  expect(out.loads.host).toEqual({ react: 'shared', zustand: 'shared' });
  expect(out.loads.cart).toEqual({ 'react-dom': 'shared', react: 'shared' });
});

it('равные версии: побеждает первое приложение', () => {
  const out = resolveShared({
    second: { x: { version: '2.0.0' } },
    first: { x: { version: '2.0.0' } },
  });
  expect(out.chosen.x.from).toBe('second');
});

it('неизвестная запись диапазона — ошибка', () => {
  expect(() =>
    resolveShared({ a: { x: { version: '1.0.0', requiredVersion: 'latest' } } }),
  ).toThrow("Unsupported range 'latest'");
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Это решение принимается в браузере при загрузке страницы: хост и несколько remote приходят каждый со своим React, а использовать надо одну копию. Если ошибиться, получите две копии React и `Invalid hook call`. Задача — модель того, как Module Federation выбирает версию.' },
      { title: 'Сравнение версий', text: 'Напишите `parse("18.2.0") → [18, 2, 0]` и `cmp(a, b)`: сравнивает по очереди major, minor, patch **как числа**. Строками нельзя: `"1.9.0" > "1.10.0"` даёт `true`, потому что символ `9` больше символа `1`.' },
      { title: 'satisfies(версия, диапазон)', text: 'Разберите диапазон регулярным выражением: необязательный знак (`^`, `~`, `>=`) и три числа. Для `^1.2.0` проверки такие: версия не ниже 1.2.0 и `major` совпадает. Для `~1.2.0` — не ниже и совпадают `major` и `minor`. `*` пропускает любую версию, непонятная запись — ошибка.' },
      { title: 'Выбор копии', text: 'Для каждой библиотеки (по алфавиту) пройдите по приложениям в порядке `apps` и найдите самую новую версию; строгое `>` оставляет первого при равенстве. Это `chosen`.' },
      { title: 'Что берёт каждое приложение', text: 'Для каждого приложения, у которого библиотека объявлена: подходит `chosen` под его `requiredVersion` (по умолчанию `^` + своя версия) — `shared`. Не подходит — смотрим на `singleton`: нет → `own`; да → всё равно `shared`, но с предупреждением, а при `strictVersion` — ошибка.' },
    ],
    mistakes: [
      'Сравнивать версии строками: `"1.9.0"` окажется «новее» `"1.10.0"`. Разбирайте на числа.',
      'Забыть, что `requiredVersion` по умолчанию берётся из версии самого приложения (`^18.2.0`), а не `*`: тогда remote с React 17 не получит React 18 «по умолчанию».',
      'При `singleton` ставить `own`: смысл singleton в том, что копия одна, даже когда версии не сходятся — разница лишь в предупреждении.',
    ],
  },
  hints: [
    'Сначала две вспомогательные функции: `cmp(a, b)` и `satisfies(version, range)`; без них остальное громоздко.',
    'Регулярное выражение диапазона: `/^(\\^|~|>=)?(\\d+\\.\\d+\\.\\d+)$/` — первая группа знак, вторая версия.',
    'Порядок проверки в цикле по приложениям: подходит → `shared`; иначе не singleton → `own`; иначе strictVersion → throw; иначе `shared` + предупреждение.',
  ],
});

export const webpackLab = lab({
  id: 'bundlers-webpack-lab',
  title: 'Webpack изнутри: свой загрузчик и свой плагин',
  level: 'M',
  goal: 'написать настоящий loader и plugin для webpack и увидеть, как первый преобразует файл `.txt` в JS-модуль, а второй подписывается на хук `done`.',
  requires: ['Node.js 20+', 'npm'],
  steps: [
    {
      title: 'Создай папку проекта',
      text: 'Работаем в отдельной пустой папке, чтобы потом её можно было просто удалить.',
      commands: `
mkdir webpack-lab
cd webpack-lab
`,
      expected: 'терминал теперь находится в папке `webpack-lab` (проверить: `pwd`).',
    },
    {
      title: 'package.json',
      text: 'Файл создаём вручную, без поля `"type"`: команда `npm init -y` добавляет `"type": "commonjs"`, а с ним webpack отказывается принимать `import` в `.js`-файлах.',
      file: { path: 'package.json', code: '{ "private": true }' },
    },
    {
      title: 'Поставь webpack',
      text: 'Ставим сам webpack и его командную строку.',
      commands: `
npm install --save-dev webpack webpack-cli
npx webpack --version
`,
      expected: 'в выводе появится строка с версией `webpack: 5.x.x`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx webpack --version`:',
        rules: [{ re: 'webpack:\\s+5\\.\\d+', fail: 'Нет строки `webpack: 5.x.x`. Убедись, что `npm install` завершилась без ошибок.' }],
        reject: [{ re: 'ERR!', fail: 'Установка упала — прочитай первую строку ошибки.' }],
        sample: `
webpack-cli: 7.3.1
webpack: 5.112.2
`,
      },
    },
    {
      title: 'Исходники: точка входа и файл .txt',
      text: 'Модуль импортирует текстовый файл. Без загрузчика webpack не поймёт, что с ним делать.',
      file: { path: 'src/index.js', code: `import text from './hello.txt';\nconsole.log(text);\n` },
      commands: `
echo "hello, webpack" > src/hello.txt
`,
    },
    {
      title: 'Загрузчик',
      text: 'Загрузчик — функция из текста в текст. Мы переводим содержимое в верхний регистр и оборачиваем в JS-модуль: `JSON.stringify` ставит кавычки и экранирует всё, что нужно.',
      file: { path: 'upper-loader.js', code: `module.exports = function (source) {\n  return 'export default ' + JSON.stringify(source.toUpperCase());\n};\n` },
    },
    {
      title: 'Конфиг с правилом и плагином',
      text: 'Правило `test` отправляет все `.txt` в наш загрузчик. Плагин — объект с `apply`: он подписывается на хук `done` и печатает имена созданных файлов. `devtool: false` убирает `eval`, чтобы бандл читался.',
      file: {
        path: 'webpack.config.js',
        code: `const path = require('path');

module.exports = {
  mode: 'development',
  devtool: false,
  module: {
    rules: [{ test: /\\.txt$/, use: path.resolve(__dirname, 'upper-loader.js') }],
  },
  plugins: [
    {
      apply(compiler) {
        compiler.hooks.done.tap('ListAssets', (stats) => {
          console.log('ASSETS:', Object.keys(stats.compilation.assets).join(', '));
        });
      },
    },
  ],
};
`,
      },
    },
    {
      title: 'Собери и запусти результат',
      text: 'Сборка складывает бандл в `dist/main.js`. Запусти его обычным Node — в консоли должен появиться текст, который прошёл через загрузчик.',
      commands: `
npx webpack
node dist/main.js
`,
      expected: 'после сборки строка `ASSETS: main.js` (это сработал плагин), а `node dist/main.js` печатает `HELLO, WEBPACK`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: 'ASSETS:\\s+main\\.js', fail: 'Нет строки от плагина. Проверь, что в `webpack.config.js` есть блок `plugins` с `compiler.hooks.done.tap`.' },
          { re: 'HELLO, WEBPACK', fail: 'Нет `HELLO, WEBPACK`: загрузчик не сработал. Проверь `test: /\\.txt$/` и путь к `upper-loader.js`.' },
          { re: 'compiled successfully', fail: 'Нет `compiled successfully` — сборка прошла с ошибками.' },
        ],
        reject: [{ re: 'Module parse failed|ERROR in', fail: 'Webpack не смог разобрать файл. Чаще всего правило в `module.rules` не подошло к `.txt` или в `package.json` остался `"type": "commonjs"`.' }],
        sample: `
ASSETS: main.js
asset main.js 3.33 KiB [emitted] (name: main)
runtime modules 614 bytes 3 modules
cacheable modules 84 bytes
  ./src/index.js 51 bytes [built] [code generated]
  ./src/hello.txt 33 bytes [built] [code generated]
webpack 5.112.2 compiled successfully in 42 ms
HELLO, WEBPACK
`,
      },
      hints: ['Если сборка пишет `Module parse failed`, откройте `package.json`: поле `"type": "commonjs"` (его добавляет `npm init -y`) нужно удалить.'],
    },
    {
      title: 'Что ты увидел',
      text: 'Подумай об одном различии между двумя вещами, которые ты написал.',
      check: {
        type: 'question',
        question: 'Загрузчик `upper-loader.js` и плагин из конфига — чем они принципиально отличаются?',
        options: [
          { text: 'Загрузчик вызывается для каждого файла, подошедшего под `test`, и превращает его текст в другой; плагин подписывается на события всей сборки (хуки компилятора) и видит процесс целиком', correct: true, explain: 'Именно так: загрузчик — преобразование отдельного модуля, плагин — вмешательство в жизненный цикл сборки (собрать, оптимизировать, выложить файлы, вывести отчёт).' },
          { text: 'Загрузчик пишется на JavaScript, а плагин — на специальном языке webpack', explain: 'И то и другое — обычный JavaScript. Различие в точке подключения, а не в языке.' },
          { text: 'Плагин выполняется до загрузчиков и подготавливает для них файлы', explain: 'Порядок определяется хуками: плагин может подписаться на любой момент сборки, до загрузчиков или после. Различие не в порядке.' },
        ],
      },
    },
  ],
  cleanup: `
cd ..
rm -rf webpack-lab
`,
});
