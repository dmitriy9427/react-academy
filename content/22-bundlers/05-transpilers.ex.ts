import { exercise, quiz, lab } from '../../src/data/types';

export const typesQuiz = quiz({
  id: 'bundlers-transpilers-types-quiz',
  level: 'M',
  question: 'Проект на TypeScript собирается через esbuild (или SWC). Разработчик написал `const n: number = \'text\'` и запустил сборку — она прошла без ошибок. Почему и что делать, чтобы такие ошибки ловились?',
  options: [
    { text: 'esbuild и SWC лишь стирают аннотации типов и не проверяют их. Нужен отдельный шаг `tsc --noEmit` (в CI и в редакторе), который только проверяет типы и ничего не пишет на диск', correct: true, explain: 'Проверка типов требует знать типы всех файлов сразу, а быстрые транспайлеры обрабатывают каждый файл отдельно. Поэтому проверка вынесена в `tsc`, а сборка отвечает только за превращение кода.' },
    { text: 'Это баг esbuild: надо обновить его до последней версии, и он начнёт проверять типы', explain: 'Это сознательное решение авторов: быстрый инструмент не должен делать медленную работу. Версия ничего не изменит.' },
    { text: 'Ошибок нет: `\'text\'` для TypeScript — число, если в нём нет букв', explain: '`\'text\'` — строка. `tsc` ответит: `Type \'string\' is not assignable to type \'number\'`.' },
    { text: 'Нужно добавить в конфиг esbuild опцию `strict: true`', explain: 'У esbuild нет проверки типов вообще, поэтому и опции для неё нет. `strict` — опция `tsc` (в `tsconfig.json`).' },
  ],
});

export const polyfillQuiz = quiz({
  id: 'bundlers-transpilers-polyfill-quiz',
  level: 'M',
  question: 'В коде есть `items.at(-1)` (метод массива) и `user?.name` (оператор `?.`). В целях сборки — старый браузер, где нет ни того ни другого. Что сделает транспайлер с настройкой `target` и что нужно дополнительно?',
  options: [
    { text: '`?.` транспайлер перепишет в `user == null ? void 0 : user.name`, потому что это синтаксис. А для `.at()` нужен полифил (например `core-js`): метод — это не синтаксис, переписать вызов нечем, нужно, чтобы в браузере появилась недостающая функция', correct: true, explain: 'Синтаксис транспайлер меняет сам. Недостающие функции и объекты (методы массивов, `Promise`, `Map`) он не создаёт: их добавляет отдельный код — полифил, загружаемый до вашего.' },
    { text: 'Транспайлер перепишет и то и другое: `.at(-1)` превратится в `items[items.length - 1]`', explain: 'Такая замена верна только для конкретного случая с `-1` на массиве. Транспайлер не знает тип `items` (массив это или строка, а у объекта может быть свой `.at`), поэтому вызовы методов не трогает.' },
    { text: 'Ни то ни другое: транспайлер переписывает только `import`/`export`', explain: 'Он переписывает любой синтаксис, которого нет в `target`: стрелки, `?.`, `??`, поля классов, JSX, TypeScript.' },
    { text: 'Оба варианта сработают сами, если в `package.json` указан `browserslist`', explain: '`browserslist` только описывает, какие браузеры нужно поддерживать. Выбрать, что именно сделать для них, должен инструмент: синтаксис — транспайлер, функции — полифил.' },
  ],
});

export const featuresToTranspileExercise = exercise({
  id: 'bundlers-transpilers-features-to-transpile',
  title: 'featuresToTranspile: что нужно переписать под целевые браузеры',
  level: 'J',
  starter: `
// support — таблица «возможность -> с какой версии браузера она есть»:
//   { arrow: { chrome: 45, firefox: 22, safari: 10 }, nullish: { chrome: 80, firefox: 72, safari: 13.1 } }
// targets — браузеры, которые нужно поддержать, и их самые старые версии: { chrome: 70, safari: 14 }.
// featuresToTranspile(used, targets, support) -> массив возможностей из used, которые надо переписать.
// Возможность надо переписать, если хотя бы ДЛЯ ОДНОГО браузера из targets:
//   — его версия в targets меньше той, с которой возможность поддерживается; или
//   — для этого браузера в support[возможность] вообще нет записи (не поддерживается никогда).
// Порядок результата — как в used. Дубли в used в результат не попадают (каждая возможность один раз).
// Возможности нет в support -> Error("Unknown feature 'имя'").
function featuresToTranspile(used, targets, support) {
  return [];
}
`,
  solution: `
function featuresToTranspile(used, targets, support) {
  const result = [];
  for (const feature of used) {
    const table = support[feature];
    if (!table) throw new Error("Unknown feature '" + feature + "'");
    if (result.includes(feature)) continue;
    const needs = Object.keys(targets).some(
      (browser) => table[browser] === undefined || targets[browser] < table[browser]
    );
    if (needs) result.push(feature);
  }
  return result;
}
`,
  tests: `
const support = {
  arrow: { chrome: 45, firefox: 22, safari: 10 },
  optionalChaining: { chrome: 80, firefox: 74, safari: 13.1 },
  nullish: { chrome: 80, firefox: 72, safari: 13.1 },
};

it('новый браузер — переписывать нечего', () => {
  expect(featuresToTranspile(['arrow', 'nullish'], { chrome: 120 }, support)).toEqual([]);
});

it('старый браузер — переписать то, что ему не знакомо', () => {
  expect(featuresToTranspile(['arrow', 'optionalChaining', 'nullish'], { chrome: 70 }, support))
    .toEqual(['optionalChaining', 'nullish']);
});

it('версия ровно на границе поддерживается', () => {
  expect(featuresToTranspile(['arrow'], { chrome: 45 }, support)).toEqual([]);
  expect(featuresToTranspile(['arrow'], { chrome: 44 }, support)).toEqual(['arrow']);
});

it('из нескольких браузеров решает самый старый', () => {
  expect(featuresToTranspile(['optionalChaining'], { chrome: 120, safari: 12 }, support)).toEqual(['optionalChaining']);
  expect(featuresToTranspile(['optionalChaining'], { chrome: 120, safari: 14 }, support)).toEqual([]);
});

it('браузера нет в таблице возможности — считаем, что не поддерживается', () => {
  expect(featuresToTranspile(['arrow'], { ie: 11 }, support)).toEqual(['arrow']);
});

it('порядок как в used, без дублей', () => {
  expect(featuresToTranspile(['nullish', 'arrow', 'nullish'], { chrome: 30 }, support)).toEqual(['nullish', 'arrow']);
});

it('неизвестная возможность — ошибка', () => {
  expect(() => featuresToTranspile(['teleport'], { chrome: 100 }, support)).toThrow("Unknown feature 'teleport'");
});

it('пустые входные данные', () => {
  expect(featuresToTranspile([], { chrome: 1 }, support)).toEqual([]);
  expect(featuresToTranspile(['arrow'], {}, support)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Так работает идея `preset-env`: вы говорите, какие браузеры нужны (`browserslist`), а инструмент сам сравнивает их версии с таблицей поддержки и включает преобразования только для того, что браузеры не знают. Для новых браузеров лишнего кода не появляется.' },
      { title: 'Одна возможность', text: 'Возьмём `nullish` с таблицей `{ chrome: 80, firefox: 72, safari: 13.1 }` и цели `{ chrome: 70 }`. Для `chrome` версия цели 70 меньше 80, значит, возможность надо переписать. Для цели `{ chrome: 120 }`: 120 не меньше 80 — переписывать нечего.' },
      { title: 'Несколько браузеров', text: 'Достаточно, чтобы **один** из браузеров не справлялся, — `Object.keys(targets).some(...)`. Если `chrome: 120`, но `safari: 12`, а Safari поддерживает с 13.1, переписывать надо: страница должна работать в обоих.' },
      { title: 'Нет записи', text: 'Если в таблице возможности вообще нет браузера из целей (`table[browser] === undefined`), считаем, что она там не поддерживается. Сравнение `число < undefined` дало бы `false` и пропустило бы проблему, поэтому этот случай проверяем отдельно.' },
    ],
    mistakes: [
      'Сравнивать версии как строки: `\'9\' < \'10\'` — `false`. Здесь версии — числа; в настоящих инструментах для них нужен разбор `major.minor.patch`.',
      'Потребовать, чтобы возможность не поддерживали **все** браузеры (`every`) вместо **хотя бы одного** (`some`).',
      'Не проверить дубли: `used` может содержать одну возможность несколько раз, а в результат она должна попасть однажды.',
    ],
  },
  hints: [
    'Для одной возможности нужен ответ «да/нет»; результат — те, у которых «да».',
    '`Object.keys(targets).some((browser) => ...)` — ответит «да», если условие верно хотя бы для одного браузера.',
    'Условие для браузера: `table[browser] === undefined || targets[browser] < table[browser]`.',
  ],
});

export const tokenizeExercise = exercise({
  id: 'bundlers-transpilers-tokenize',
  title: 'tokenize: разбить код на токены',
  level: 'M',
  starter: `
// Первый шаг любого транспайлера — разбить текст кода на токены («слова» языка).
// tokenize(src) -> массив { type, value }. Виды токенов:
//   'ident'  — слово из букв, цифр, _ и $, не начинающееся с цифры: x, user, const, function, this
//   'number' — целое или десятичное: 42, 3.14 (десятичная точка только если после неё цифра)
//   'string' — строка в '...' или "...", value включает кавычки; внутри работает экранирование \\ (\\' не закрывает строку)
//   'punct'  — знак препинания или оператор. Многосимвольные берутся по самому длинному совпадению:
//              === !== ... => == != <= >= && || ?? ?. ++ -- += -=
//              Остальные — по одному символу из ( ) { } [ ] ; , . : ? + - * / % < > = ! & | ^ ~
// Пробелы, переводы строк и комментарии (// до конца строки, /* ... */) пропускаются — токенов не дают.
// Ошибки:
//   строка не закрыта        -> Error('Unterminated string at N'), N — позиция открывающей кавычки
//   неизвестный символ       -> Error("Unexpected character '@' at N"), N — позиция символа
function tokenize(src) {
  return [];
}
`,
  solution: `
function tokenize(src) {
  const tokens = [];
  const MULTI = ['===', '!==', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-='];
  const SINGLE = '(){}[];,.:?+-*/%<>=!&|^~';
  const isDigit = (c) => c !== undefined && c >= '0' && c <= '9';
  const isIdentStart = (c) => /[A-Za-z_$]/.test(c);
  const isIdentPart = (c) => c !== undefined && /[A-Za-z0-9_$]/.test(c);
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\\s/.test(ch)) { i++; continue; }
    if (src.startsWith('//', i)) {
      while (i < src.length && src[i] !== '\\n') i++;
      continue;
    }
    if (src.startsWith('/*', i)) {
      const end = src.indexOf('*/', i + 2);
      i = end === -1 ? src.length : end + 2;
      continue;
    }
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (isIdentPart(src[j])) j++;
      tokens.push({ type: 'ident', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (isDigit(ch)) {
      let j = i + 1;
      while (isDigit(src[j])) j++;
      if (src[j] === '.' && isDigit(src[j + 1])) {
        j++;
        while (isDigit(src[j])) j++;
      }
      tokens.push({ type: 'number', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) {
        if (src[j] === '\\\\') j++;
        j++;
      }
      if (j >= src.length) throw new Error('Unterminated string at ' + i);
      tokens.push({ type: 'string', value: src.slice(i, j + 1) });
      i = j + 1;
      continue;
    }
    const multi = MULTI.find((p) => src.startsWith(p, i));
    if (multi) {
      tokens.push({ type: 'punct', value: multi });
      i += multi.length;
      continue;
    }
    if (SINGLE.includes(ch)) {
      tokens.push({ type: 'punct', value: ch });
      i++;
      continue;
    }
    throw new Error("Unexpected character '" + ch + "' at " + i);
  }
  return tokens;
}
`,
  tests: `
const vals = (src) => tokenize(src).map((t) => t.value);
const types = (src) => tokenize(src).map((t) => t.type);

it('пустой код — пустой список', () => {
  expect(tokenize('')).toEqual([]);
  expect(tokenize('  \\n ')).toEqual([]);
});

it('стрелка x => x + 1: пять токенов', () => {
  expect(tokenize('x => x + 1')).toEqual([
    { type: 'ident', value: 'x' },
    { type: 'punct', value: '=>' },
    { type: 'ident', value: 'x' },
    { type: 'punct', value: '+' },
    { type: 'number', value: '1' },
  ]);
});

it('пробелы не нужны: a+b и a + b дают одно и то же', () => {
  expect(vals('a+b')).toEqual(['a', '+', 'b']);
  expect(vals('a   +\\n b')).toEqual(['a', '+', 'b']);
});

it('числа: целые и десятичные, точка метода — отдельный токен', () => {
  expect(vals('42 3.14')).toEqual(['42', '3.14']);
  expect(types('42 3.14')).toEqual(['number', 'number']);
  expect(vals('a.b')).toEqual(['a', '.', 'b']);
  expect(vals('arr[0].x')).toEqual(['arr', '[', '0', ']', '.', 'x']);
});

it('идентификаторы с _ и $ и цифрами внутри', () => {
  expect(vals('_a $b c1')).toEqual(['_a', '$b', 'c1']);
  expect(types('_a $b c1')).toEqual(['ident', 'ident', 'ident']);
});

it('многосимвольные операторы берутся целиком', () => {
  expect(vals('a === b !== c')).toEqual(['a', '===', 'b', '!==', 'c']);
  expect(vals('a ?? b ?. c')).toEqual(['a', '??', 'b', '?.', 'c']);
  expect(vals('i++ >= 2 && ok || no')).toEqual(['i', '++', '>=', '2', '&&', 'ok', '||', 'no']);
  expect(vals('f(...args)')).toEqual(['f', '(', '...', 'args', ')']);
  expect(vals('a=>b')).toEqual(['a', '=>', 'b']);
  expect(vals('a = b')).toEqual(['a', '=', 'b']);
});

it('строки: кавычки входят в value, внутри можно другую кавычку и экранирование', () => {
  expect(tokenize('"a b"')).toEqual([{ type: 'string', value: '"a b"' }]);
  expect(tokenize("'it\\\\'s'")).toEqual([{ type: 'string', value: "'it\\\\'s'" }]);
  expect(vals('"x => y" + \\'z\\'')).toEqual(['"x => y"', '+', "'z'"]);
});

it('операторы со знаком равенства: <=, >=, +=, -= и -- берутся целиком, а соседний = остаётся отдельно', () => {
  expect(vals('a <= b')).toEqual(['a', '<=', 'b']);
  expect(vals('a<=b')).toEqual(['a', '<=', 'b']);
  expect(vals('a >= b')).toEqual(['a', '>=', 'b']);
  expect(vals('x += 1; y -= 2; z--')).toEqual(['x', '+=', '1', ';', 'y', '-=', '2', ';', 'z', '--']);
  expect(vals('a < = b')).toEqual(['a', '<', '=', 'b']);
  expect(vals('a == b != c')).toEqual(['a', '==', 'b', '!=', 'c']);
  expect(vals('a <== b')).toEqual(['a', '<=', '=', 'b']);
});

it('число и точка: точка забирается в число, только если за ней цифра', () => {
  expect(tokenize('1.foo')).toEqual([
    { type: 'number', value: '1' },
    { type: 'punct', value: '.' },
    { type: 'ident', value: 'foo' },
  ]);
  expect(vals('1.5.toFixed')).toEqual(['1.5', '.', 'toFixed']);
  expect(vals('1.')).toEqual(['1', '.']);
  expect(vals('007')).toEqual(['007']);
  expect(vals('3.14.15')).toEqual(['3.14', '.', '15']);
});

it('комментарий /*/ ещё не закрыт: закрывает его только следующий */', () => {
  expect(vals('a /*/ b */ c')).toEqual(['a', 'c']);
  expect(vals('a /**/ b')).toEqual(['a', 'b']);
  expect(vals('a /* x */ b /* y */ c')).toEqual(['a', 'b', 'c']);
  expect(vals('a /*/')).toEqual(['a']);
  expect(vals('a /* без конца b c')).toEqual(['a']);
});

it('комментарий // и деление: один слэш — оператор, два — комментарий', () => {
  expect(vals('a / b')).toEqual(['a', '/', 'b']);
  expect(vals('a / b // c / d\\ne')).toEqual(['a', '/', 'b', 'e']);
  expect(vals('a * /* x */ b')).toEqual(['a', '*', 'b']);
});

it('сразу после строки без пробела всё продолжается: ничего не съедается', () => {
  expect(vals("f('a')+x")).toEqual(['f', '(', "'a'", ')', '+', 'x']);
  expect(vals('["a","b"]')).toEqual(['[', '"a"', ',', '"b"', ']']);
  expect(vals("'x'y")).toEqual(["'x'", 'y']);
});

it('комментарии пропускаются', () => {
  expect(vals('a // решение\\n+ b')).toEqual(['a', '+', 'b']);
  expect(vals('a /* между */ + b')).toEqual(['a', '+', 'b']);
  expect(vals('a // всё до конца')).toEqual(['a']);
});

it('незакрытая строка — ошибка с позицией', () => {
  expect(() => tokenize('x = "abc')).toThrow('Unterminated string at 4');
  expect(() => tokenize("'a\\\\'")).toThrow('Unterminated string at 0');
});

it('неизвестный символ — ошибка с позицией', () => {
  expect(() => tokenize('a @ b')).toThrow("Unexpected character '@' at 2");
  expect(() => tokenize('#x')).toThrow("Unexpected character '#' at 0");
});

it('целая функция', () => {
  expect(vals('const add = (a, b) => { return a + b; };')).toEqual(
    ['const', 'add', '=', '(', 'a', ',', 'b', ')', '=>', '{', 'return', 'a', '+', 'b', ';', '}', ';']
  );
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Текст `x => x + 1` для программы — просто 10 символов подряд. Прежде чем что-то понимать, надо превратить его в «слова»: `x`, `=>`, `x`, `+`, `1`. Это и есть токены. Следующий шаг (парсер) строит из них дерево; в задаче 🔧 мы обойдёмся без дерева и будем править список токенов.' },
      { title: 'Идём по тексту', text: 'Заведите позицию `i = 0` и цикл `while (i < src.length)`. На каждом шаге смотрим на символ `src[i]` и решаем, какой токен начинается здесь. Затем **сдвигаем** `i` на длину найденного токена. Если ни одно правило не подошло — символ неизвестен, бросаем ошибку с позицией `i`.' },
      { title: 'Правила по порядку', text: 'Сначала пропускаем пробелы и комментарии (токенов не создаём, но `i` двигаем). Потом слово: начало — буква, `_` или `$`, дальше любые буквы и цифры. Потом число: цифры, и если дальше стоит `.` **и после неё цифра** — дробная часть (поэтому `arr[0].x` не склеится). Потом строка: идём до такой же кавычки, пропуская символ после `\\`. Последними — знаки.' },
      { title: 'Самое длинное совпадение', text: 'Для знаков сначала ищем среди многосимвольных (`===`, `=>`, `??`…), и только потом берём один символ. Иначе `=>` развалился бы на `=` и `>`, а `===` — на три `=`. Порядок в списке тоже важен: `===` должен стоять раньше `==`.' },
    ],
    mistakes: [
      'Искать одиночные знаки раньше многосимвольных: `a === b` превратится в `a`, `=`, `=`, `=`, `b`.',
      'Не пропустить символ после `\\` в строке: `\'it\\\'s\'` закончится на первой внутренней кавычке.',
      'Забыть сдвинуть `i` после токена (или после пропущенного пробела) — цикл не закончится. В тестах заготовки цикл ограничен, но в своём коде бесконечный `while` подвесит вкладку.',
    ],
  },
  hints: [
    'Скелет: `let i = 0; while (i < src.length) { const ch = src[i]; ... }`. В каждой ветке сдвиньте `i` и перейдите к следующему шагу через `continue`.',
    'Слово: `let j = i + 1; while (j < src.length && /[A-Za-z0-9_$]/.test(src[j])) j++;` — тогда токен это `src.slice(i, j)`.',
    'Многосимвольные знаки: `["===", "!==", ...].find((p) => src.startsWith(p, i))`. Метод `startsWith(текст, позиция)` проверяет, что с позиции `i` идёт именно этот текст.',
  ],
});

export const transformArrowExercise = exercise({
  id: 'bundlers-transpilers-transform-arrow',
  title: '🔧 transformArrow: стрелочные функции → function',
  level: 'S',
  starter: `
// Мини-транспайлер: переписывает стрелочные функции в обычные \`function\`, работая со списком токенов.
//   x => x + 1               ->  function (x) { return x + 1; }
//   (a, b) => a + b          ->  function (a, b) { return a + b; }
//   (n) => { return n * 2; } ->  function (n) { return n * 2; }
//   n => ({ n })             ->  function (n) { return ({ n }); }
// У стрелки нет своего this (берётся снаружи), а у function — есть. Поэтому, если в теле встретился
// идентификатор this, функцию оборачивают: (function (...) {...}).bind(this)
// Вложенные стрелки (a => b => a + b) превращаются все.
// transformArrow(code) -> новый код строкой. Пробелы вывода не проверяются (тесты запускают результат),
//   но токены разделяйте пробелами: tokens.map((t) => t.value).join(' ').
// Конец тела-выражения (без { }) — первый из: , или ; на глубине 0, закрывающая скобка без пары, конец кода.
// Глубина растёт от ( [ { и падает от ) ] }.
// Стрелка с async перед ней -> Error('async arrows are not supported').
// Строки, содержащие "=>", не трогать (они — один токен-строка).
// Подсказка по порядку работы: ищите самую ПРАВУЮ стрелку и заменяйте её; повторяйте, пока стрелки есть.
// tokenize уже готова (решение прошлой задачи), её править не надо.

function tokenize(src) {
  const tokens = [];
  const MULTI = ['===', '!==', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-='];
  const SINGLE = '(){}[];,.:?+-*/%<>=!&|^~';
  const isDigit = (c) => c !== undefined && c >= '0' && c <= '9';
  const isIdentPart = (c) => c !== undefined && /[A-Za-z0-9_$]/.test(c);
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\\s/.test(ch)) { i++; continue; }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (isIdentPart(src[j])) j++;
      tokens.push({ type: 'ident', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (isDigit(ch)) {
      let j = i + 1;
      while (isDigit(src[j])) j++;
      if (src[j] === '.' && isDigit(src[j + 1])) { j++; while (isDigit(src[j])) j++; }
      tokens.push({ type: 'number', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) { if (src[j] === '\\\\') j++; j++; }
      if (j >= src.length) throw new Error('Unterminated string at ' + i);
      tokens.push({ type: 'string', value: src.slice(i, j + 1) });
      i = j + 1;
      continue;
    }
    const multi = MULTI.find((p) => src.startsWith(p, i));
    if (multi) { tokens.push({ type: 'punct', value: multi }); i += multi.length; continue; }
    if (SINGLE.includes(ch)) { tokens.push({ type: 'punct', value: ch }); i++; continue; }
    throw new Error("Unexpected character '" + ch + "' at " + i);
  }
  return tokens;
}

function transformArrow(code) {
  const tokens = tokenize(code);
  return tokens.map((t) => t.value).join(' ');
}
`,
  solution: `
function tokenize(src) {
  const tokens = [];
  const MULTI = ['===', '!==', '...', '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-='];
  const SINGLE = '(){}[];,.:?+-*/%<>=!&|^~';
  const isDigit = (c) => c !== undefined && c >= '0' && c <= '9';
  const isIdentPart = (c) => c !== undefined && /[A-Za-z0-9_$]/.test(c);
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (/\\s/.test(ch)) { i++; continue; }
    if (/[A-Za-z_$]/.test(ch)) {
      let j = i + 1;
      while (isIdentPart(src[j])) j++;
      tokens.push({ type: 'ident', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (isDigit(ch)) {
      let j = i + 1;
      while (isDigit(src[j])) j++;
      if (src[j] === '.' && isDigit(src[j + 1])) { j++; while (isDigit(src[j])) j++; }
      tokens.push({ type: 'number', value: src.slice(i, j) });
      i = j;
      continue;
    }
    if (ch === '"' || ch === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== ch) { if (src[j] === '\\\\') j++; j++; }
      if (j >= src.length) throw new Error('Unterminated string at ' + i);
      tokens.push({ type: 'string', value: src.slice(i, j + 1) });
      i = j + 1;
      continue;
    }
    const multi = MULTI.find((p) => src.startsWith(p, i));
    if (multi) { tokens.push({ type: 'punct', value: multi }); i += multi.length; continue; }
    if (SINGLE.includes(ch)) { tokens.push({ type: 'punct', value: ch }); i++; continue; }
    throw new Error("Unexpected character '" + ch + "' at " + i);
  }
  return tokens;
}

function transformArrow(code) {
  const tokens = tokenize(code);
  const punct = (value) => ({ type: 'punct', value });
  const ident = (value) => ({ type: 'ident', value });
  const isPunct = (t, v) => t.type === 'punct' && t.value === v;

  for (;;) {
    let i = -1;
    for (let k = tokens.length - 1; k >= 0; k--) {
      if (isPunct(tokens[k], '=>')) { i = k; break; }
    }
    if (i === -1) break;

    let start;
    let params;
    if (isPunct(tokens[i - 1], ')')) {
      let depth = 0;
      let k = i - 1;
      for (; k >= 0; k--) {
        if (isPunct(tokens[k], ')')) depth++;
        if (isPunct(tokens[k], '(')) { depth--; if (depth === 0) break; }
      }
      start = k;
      params = tokens.slice(k + 1, i - 1);
    } else {
      start = i - 1;
      params = [tokens[i - 1]];
    }
    if (start > 0 && tokens[start - 1].type === 'ident' && tokens[start - 1].value === 'async') {
      throw new Error('async arrows are not supported');
    }

    let end;
    let body;
    if (isPunct(tokens[i + 1], '{')) {
      let depth = 0;
      let k = i + 1;
      for (; k < tokens.length; k++) {
        if (isPunct(tokens[k], '{')) depth++;
        if (isPunct(tokens[k], '}')) { depth--; if (depth === 0) break; }
      }
      end = k;
      body = tokens.slice(i + 1, k + 1);
    } else {
      let depth = 0;
      let k = i + 1;
      for (; k < tokens.length; k++) {
        const t = tokens[k];
        if (t.type === 'punct') {
          if (t.value === '(' || t.value === '[' || t.value === '{') depth++;
          else if (t.value === ')' || t.value === ']' || t.value === '}') {
            if (depth === 0) break;
            depth--;
          } else if (depth === 0 && (t.value === ',' || t.value === ';')) break;
        }
      }
      end = k - 1;
      body = [punct('{'), ident('return'), ...tokens.slice(i + 1, k), punct(';'), punct('}')];
    }

    const usesThis = body.some((t) => t.type === 'ident' && t.value === 'this');
    let fn = [ident('function'), punct('('), ...params, punct(')'), ...body];
    if (usesThis) {
      fn = [punct('('), ...fn, punct(')'), punct('.'), ident('bind'), punct('('), ident('this'), punct(')')];
    }
    tokens.splice(start, end - start + 1, ...fn);
  }
  return tokens.map((t) => t.value).join(' ');
}
`,
  tests: `
const run = (code) => new Function(transformArrow(code))();

it('без стрелок код не меняется по смыслу', () => {
  expect(run('function f(x) { return x * 2; } return f(4);')).toBe(8);
});

it('одна стрелка с выражением: результат без =>', () => {
  const out = transformArrow('const inc = x => x + 1; return inc(4);');
  expect(out).not.toContain('=>');
  expect(out).toContain('function');
  expect(new Function(out)()).toBe(5);
});

it('скобки и несколько параметров', () => {
  expect(run('const add = (a, b) => a + b; return add(2, 3);')).toBe(5);
  expect(run('const zero = () => 0; return zero();')).toBe(0);
});

it('тело в фигурных скобках остаётся как есть', () => {
  expect(run('const f = (n) => { const k = n * 2; return k + 1; }; return f(5);')).toBe(11);
});

it('объект в круглых скобках', () => {
  expect(run('const f = n => ({ n }); return f(7).n;')).toBe(7);
});

it('стрелка внутри вызова: выражение кончается на запятой или скобке', () => {
  expect(run('const call = (f, v) => f(v); return call(x => x + 1, 5);')).toBe(6);
  expect(run('return [3, 1, 2].sort((a, b) => a - b);')).toEqual([1, 2, 3]);
  expect(run('return [1, 2, 3].map(x => x * 2).filter(x => x > 2);')).toEqual([4, 6]);
});

it('вложенные стрелки', () => {
  expect(run('const add = a => b => a + b; return add(1)(2);')).toBe(3);
  const out = transformArrow('const f = a => b => c => a + b + c; return f(1)(2)(3);');
  expect(out).not.toContain('=>');
  expect(new Function(out)()).toBe(6);
});

it('запятая внутри скобок не заканчивает тело', () => {
  expect(run('const f = x => Math.max(x, 10); return f(3);')).toBe(10);
  expect(run('const f = x => [x, x]; return f(2);')).toEqual([2, 2]);
});

it('this: стрелка берёт this снаружи', () => {
  const src = 'return { n: 5, later() { return [1, 2].map(x => x + this.n); } };';
  const obj = new Function(transformArrow(src))();
  expect(obj.later()).toEqual([6, 7]);
});

it('this в вложенной стрелке тоже сохраняется', () => {
  const src = 'return { n: 2, run() { return [1].map(a => [10].map(b => a + b + this.n)); } };';
  const obj = new Function(transformArrow(src))();
  expect(obj.run()).toEqual([[13]]);
});

it('функция без this не получает bind', () => {
  expect(transformArrow('const f = x => x;')).not.toContain('bind');
});

it('строка с => не трогается', () => {
  expect(run("return 'a => b';")).toBe('a => b');
});

it('async-стрелка — понятная ошибка', () => {
  expect(() => transformArrow('const f = async x => x;')).toThrow('async arrows are not supported');
  expect(() => transformArrow('const f = async (x) => x;')).toThrow('async arrows are not supported');
});

it('параметры по умолчанию и остаточные переносятся как есть', () => {
  expect(run('const f = (a, b = 2) => a + b; return f(1);')).toBe(3);
  expect(run('const f = (...xs) => xs.length; return f(1, 2, 3);')).toBe(3);
});
`,
  walkthrough: {
    steps: [
      { title: 'План', text: 'Работаем со списком токенов, а не с текстом. Повторяем: найти стрелку `=>` → вырезать «параметры, =>, тело» → вставить на их место `function (параметры) { тело }`. Пока стрелки есть — снова. Это тот самый «обход дерева и замена узла», только на плоском списке.' },
      { title: 'Какую стрелку брать первой', text: 'Самую правую (последний `=>` в списке). Для `a => b => a + b` правая — `b => a + b`; её тело кончается на `;`, и она превращается в `function (b) { return a + b; }`. Теперь левая стрелка `a => ...` имеет простое тело, и никакие вложенности не мешают.' },
      { title: 'Параметры', text: 'Слева от `=>` стоит либо одно слово (`x`), либо `)`. Во втором случае идём назад, считая скобки: `)` увеличивает счётчик, `(` уменьшает; когда счётчик дошёл до нуля — это начало. Параметры — токены между скобками. Сложные случаи (`b = 2`, `...xs`) переносятся как есть: в `function` они записываются так же.' },
      { title: 'Тело', text: 'Если после `=>` идёт `{`, тело — до парной `}` (счёт скобок), оставляем как есть. Иначе это выражение: идём вправо с глубиной 0 и останавливаемся на `,` или `;` на глубине 0, на закрывающей скобке без пары (`)` из `map(x => x + 1)`) или в конце. Выражение заворачиваем в `{ return …; }`.' },
      { title: 'this', text: 'Если в теле есть слово `this`, итог оборачиваем: `(function (…) {…}).bind(this)`. Метод `.bind(this)` возвращает функцию, у которой `this` намертво равен тому, что был снаружи, — ровно как у стрелки.' },
      { title: 'Сборка', text: '`tokens.splice(start, end - start + 1, ...новые)` заменяет участок от первого токена параметров до последнего токена тела. В конце токены склеиваются через пробел.' },
    ],
    mistakes: [
      'Брать самую левую стрелку: у `a => b => a + b` тело левой не кончается на `;`, пока правая не превращена в `function`, и нужно разбирать вложенность вручную.',
      'Остановить выражение на первой запятой: в `x => Math.max(x, 10)` запятая стоит внутри скобок, её глубина 1.',
      'Не завернуть выражение в `return`: функция выполнится, но вернёт `undefined`.',
      'Забыть `bind(this)`: пока `this` нигде не используется, разницы не видно, но в методе объекта результат станет `NaN`.',
    ],
  },
  hints: [
    'Найдите индекс самого правого `=>`: цикл `for (let k = tokens.length - 1; k >= 0; k--)`.',
    'Параметры: если токен слева — `)`, идите влево и считайте глубину скобок; иначе параметр один — токен слева.',
    'Тело-выражение: идите вправо, `depth` растёт от `(`, `[`, `{` и падает от `)`, `]`, `}`; остановка — закрывающая скобка при `depth === 0` либо `,` / `;` при `depth === 0`.',
    'Замена: `tokens.splice(start, end - start + 1, ...newTokens)`.',
  ],
});

export const transpilersLab = lab({
  id: 'bundlers-transpilers-lab',
  title: 'Транспайлер в деле: esbuild убирает типы и переписывает синтаксис',
  level: 'M',
  goal: 'увидеть на реальном esbuild, как один TypeScript-файл превращается в разный JavaScript для разных целевых версий, и убедиться, что проверку типов он не делает.',
  requires: ['Node.js 20+', 'npm'],
  steps: [
    {
      title: 'Создай папку проекта',
      text: 'Отдельная пустая папка: потом её можно просто удалить.',
      commands: `
mkdir transpilers-lab
cd transpilers-lab
`,
      expected: 'терминал теперь находится в папке `transpilers-lab` (проверить: `pwd`).',
    },
    {
      title: 'package.json и установка',
      text: 'Файл создаём вручную. Ставим esbuild (транспайлер) и typescript (там живёт `tsc`, проверяющий типы).',
      file: { path: 'package.json', code: '{ "private": true }' },
      commands: `
npm install --save-dev esbuild typescript
npx esbuild --version
`,
      expected: 'в конце выводится номер версии esbuild, например `0.28.2`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx esbuild --version`:',
        rules: [{ re: '^\\s*\\d+\\.\\d+\\.\\d+\\s*$', fail: 'Ожидается одна строка с номером версии, например `0.28.2`. Проверь, что `npm install` завершилась без ошибок.' }],
        reject: [{ re: 'ERR!|not found', fail: 'Установка не удалась — прочитай первую строку ошибки.' }],
        sample: `
0.28.2
`,
      },
    },
    {
      title: 'Файл на TypeScript',
      text: 'Здесь четыре «современные» вещи: тип `User` (его нет в JavaScript), стрелка, оператор `??` («если слева `null` или `undefined`, взять правое») и `?.` («достать поле, если объект не `null`»).',
      file: {
        path: 'src/a.ts',
        code: `type User = { name?: string; age: number };
const user: User = { age: 20 };
export const label = (u: User): string => u.name ?? 'guest';
console.log(label(user), user?.age);
`,
      },
    },
    {
      title: 'Две цели сборки',
      text: 'Флаг `--target` говорит, какой версии JavaScript должен понимать результат. `es2019` старше, чем `??` и `?.` (они появились в ES2020), поэтому esbuild их перепишет. `es2022` их уже знает, и они останутся как есть. Типы пропадают в обоих случаях.',
      commands: `
npx esbuild src/a.ts --target=es2019
npx esbuild src/a.ts --target=es2022
`,
      expected: 'для `es2019` вместо `??` и `?.` — конструкции с `!= null` и `void 0` (и временная переменная `_a`); для `es2022` — исходные `??` и `?.`. Строки `type User` нет нигде.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: 'var _a', fail: 'В выводе для `es2019` нет временной переменной `_a`: `??` не был переписан. Проверь флаг `--target=es2019`.' },
          { re: 'u\\.name \\?\\? "guest"', fail: 'В выводе для `es2022` нет `u.name ?? "guest"`. Проверь вторую команду и флаг `--target=es2022`.' },
        ],
        reject: [{ re: 'type User', fail: 'Тип `User` остался в выводе: esbuild должен стирать типы. Проверь, что файл называется `a.ts`.' }],
        sample: `
const user = { age: 20 };
export const label = (u) => {
  var _a;
  return (_a = u.name) != null ? _a : "guest";
};
console.log(label(user), user == null ? void 0 : user.age);
const user = { age: 20 };
export const label = (u) => u.name ?? "guest";
console.log(label(user), user?.age);
`,
      },
      hints: ['Стрелка `(u) => ...` осталась в обоих вариантах: она появилась в ES2015, и `es2019` её знает. Чтобы увидеть переписывание стрелок, цель должна быть `es5`, но esbuild её не поддерживает — для этого нужен Babel или SWC.'],
    },
    {
      title: 'Файл с ошибкой типа',
      text: 'Число нельзя присвоить строке. Любой редактор с TypeScript подчеркнёт это красным. Посмотрим, заметит ли ошибку сборщик.',
      file: { path: 'src/b.ts', code: `const bad: number = 'text';\nconsole.log(bad);\n` },
      commands: `
npx esbuild src/b.ts
npx tsc --noEmit src/b.ts
`,
      expected: 'esbuild спокойно печатает JavaScript (`const bad = "text";`), а `tsc` пишет ошибку `TS2322: Type \'string\' is not assignable to type \'number\'`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: 'const bad = "text"', fail: 'esbuild не вывел JavaScript. Проверь, что файл `src/b.ts` создан и команда запущена из корня проекта.' },
          { re: 'TS2322', fail: 'Нет ошибки от `tsc`. Проверь, что typescript установлен и в файле именно `const bad: number = \'text\'`.' },
        ],
        reject: [],
        sample: `
const bad = "text";
console.log(bad);
src/b.ts(1,7): error TS2322: Type 'string' is not assignable to type 'number'.
`,
      },
    },
    {
      title: 'Что ты увидел',
      text: 'Подумай, как это отражается на настройке проекта.',
      check: {
        type: 'question',
        question: 'esbuild превратил файл с ошибкой типа в JavaScript без единого замечания. Как правильно выстроить проект?',
        options: [
          { text: 'Сборку отдать быстрому транспайлеру, а проверку типов запускать отдельно (`tsc --noEmit` в CI, в скрипте `typecheck` и в редакторе)', correct: true, explain: 'Именно так устроены Vite, Next.js и большинство проектов: сборка быстрая, потому что ничего не проверяет, а типы проверяются параллельным шагом, который падает при ошибках.' },
          { text: 'Заменить esbuild на Babel: он проверяет типы', explain: 'Babel (`@babel/preset-typescript`) так же стирает типы без проверки. Единственный инструмент, который проверяет типы, — сам TypeScript (`tsc`).' },
          { text: 'Доверять сборке: если она прошла, то типы в порядке', explain: 'Мы только что видели обратное: сборка прошла, а `tsc` нашёл ошибку.' },
        ],
      },
    },
  ],
  cleanup: `
cd ..
rm -rf transpilers-lab
`,
});
