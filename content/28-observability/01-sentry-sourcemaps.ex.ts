import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).
// Источники: формат source map v3 сверен с библиотекой source-map-js на 18 000 случайных запросов; значения по умолчанию
// Sentry (sampleRate 1.0, maxBreadcrumbs 100, beforeSend) — из документации docs.sentry.io.

// Общий код: кодирование и разбор записей source map (используют задачи 2 и 3).
const VLQ_CODE = String.raw`
const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function decodeVlq(segment) {
  const out = [];
  let value = 0;
  let shift = 0;
  for (const ch of segment) {
    const digit = BASE64.indexOf(ch);
    if (digit < 0) throw new Error('bad char ' + ch);
    value += (digit & 31) * Math.pow(2, shift);
    if (digit & 32) {
      shift += 5;
    } else {
      const half = Math.floor(value / 2);
      out.push(value % 2 === 1 ? (half === 0 ? 0 : -half) : half);
      value = 0;
      shift = 0;
    }
  }
  if (shift !== 0) throw new Error('unfinished');
  return out;
}
`;

// ---------------------------------------------------------------------------
// 1. parseStack (J)
// ---------------------------------------------------------------------------

const PARSE_STACK_CODE = String.raw`
function parseStack(text) {
  const frames = [];
  for (const raw of text.split('\n')) {
    const m = /^\s*at\s+(?:async\s+)?(?:(.+?)\s+\()?(.+?):(\d+):(\d+)\)?\s*$/.exec(raw);
    if (!m) continue;
    frames.push({ fn: m[1] === undefined ? null : m[1], file: m[2], line: Number(m[3]), col: Number(m[4]) });
  }
  return frames;
}
`;

export const parseStackExercise = exercise({
  id: 'obs-parse-stack',
  title: 'parseStack: разобрать стек ошибки на кадры',
  level: 'J',
  starter: String.raw`
// Ошибка из браузера Chrome приходит текстом (свойство error.stack). Чтобы с ней что-то делать, текст нужно разобрать.
//
// parseStack(text) -> массив кадров (frames), сверху вниз, как в тексте
//   Каждый кадр: { fn, file, line, col }
//     fn   — имя функции или null, если функция безымянная;
//     file — адрес файла (в нём тоже есть двоеточия: https://example.com/app.js);
//     line, col — числа (номер строки и номер символа в строке; в стеке они считаются с 1).
//   Строки стека бывают двух видов:
//     "    at render (https://example.com/app.js:1:482)"   — функция с именем и адресом в скобках;
//     "    at https://example.com/app.js:1:50"             — безымянная: скобок нет, fn = null.
//   Перед именем может стоять слово async ("at async load (...)") — оно в fn НЕ входит.
//   Слова new остаются в имени: "at new Cart (...)" -> fn: 'new Cart'.
//   Первая строка стека ("TypeError: x is undefined") и любые строки, не похожие на кадр
//   (например "at <anonymous>"), пропускаются.
function parseStack(text) {
  return null;
}
`,
  solution: PARSE_STACK_CODE,
  tests: String.raw`
const stack = [
  'TypeError: Cannot read properties of undefined (reading \'id\')',
  '    at render (https://example.com/assets/app-3f9a1c.js:1:48213)',
  '    at https://example.com/assets/app-3f9a1c.js:1:50',
  '    at <anonymous>',
].join('\n');

it('функция с именем и безымянная', () => {
  expect(parseStack(stack)).toEqual([
    { fn: 'render', file: 'https://example.com/assets/app-3f9a1c.js', line: 1, col: 48213 },
    { fn: null, file: 'https://example.com/assets/app-3f9a1c.js', line: 1, col: 50 },
  ]);
});

it('async не входит в имя, new остаётся', () => {
  const r = parseStack('Error: x\n    at async load (https://a.com/x.js:10:5)\n    at new Cart (https://a.com/x.js:3:9)');
  expect(r.map((f) => f.fn)).toEqual(['load', 'Cart'.replace('Cart', 'new Cart')]);
  expect(r[0].line).toBe(10);
  expect(r[0].col).toBe(5);
});

it('адрес с портом и путём: двоеточия в адресе не мешают', () => {
  const r = parseStack('    at go (http://localhost:5173/src/main.js:12:7)');
  expect(r).toEqual([{ fn: 'go', file: 'http://localhost:5173/src/main.js', line: 12, col: 7 }]);
});

it('безымянная async-функция', () => {
  const r = parseStack('    at async https://a.com/x.js:2:3');
  expect(r).toEqual([{ fn: null, file: 'https://a.com/x.js', line: 2, col: 3 }]);
});

it('имя метода с точкой и пробелом: Object.run, Array.map', () => {
  const r = parseStack('    at Object.run (https://a.com/x.js:4:8)\n    at Array.map (<anonymous>)\n    at Cart.total [as sum] (https://a.com/x.js:9:1)');
  expect(r.map((f) => f.fn)).toEqual(['Object.run', 'Cart.total [as sum]']);
});

it('нет кадров — пустой массив; строки без at пропускаются', () => {
  expect(parseStack('')).toEqual([]);
  expect(parseStack('Error: boom')).toEqual([]);
  expect(parseStack('Error: at home:1:2\n    at <anonymous>')).toEqual([]);
});

it('числа — числа, а не строки', () => {
  const [f] = parseStack('    at f (a.js:7:9)');
  expect(typeof f.line).toBe('number');
  expect(typeof f.col).toBe('number');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Стек ошибки — просто текст. Чтобы потом найти исходную строку по source map, нужны числа: файл, строка, символ. Разбор текста на кадры — первый шаг любого сервиса вроде Sentry.' },
      { title: 'Строка за строкой', text: 'Режем текст по переводам строки и каждую строку проверяем регулярным выражением. Что не подошло (заголовок «TypeError: …», `at <anonymous>`) — просто пропускаем: `continue`.', code: "for (const raw of text.split('\\n')) {\n  const m = /.../.exec(raw);\n  if (!m) continue;\n}" },
      { title: 'Читаем регулярку', text: '`^\\s*at\\s+` — пробелы и слово `at`. `(?:async\\s+)?` — необязательное `async ` (скобки `(?:` значат «группа без запоминания»). `(?:(.+?)\\s+\\()?` — необязательное «имя, пробел, открывающая скобка». `(.+?):(\\d+):(\\d+)` — адрес (как можно короче), двоеточие, строка, двоеточие, символ. `\\)?` — необязательная закрывающая скобка.' },
      { title: 'Безымянный кадр', text: 'Если группа с именем не сработала, `m[1]` равно `undefined` — превращаем в `null`. Числа из текста переводим в `Number`.', code: 'fn: m[1] === undefined ? null : m[1]' },
    ],
    mistakes: [
      'Резать адрес по `:` через `split(\':\')`: в `https://example.com` двоеточие уже есть, и адрес развалится.',
      'Оставлять `async` в имени функции: два одинаковых кадра с `async` и без будут считаться разными.',
      'Забыть пропустить первую строку стека: заголовок ошибки — не кадр.',
      'Оставить `line` и `col` строками: сравнивать `\'10\' < \'9\'` в JavaScript нельзя.',
    ],
  },
  hints: ['Одна регулярка на строку; пропускайте то, что она не опознала.', 'Имя функции — необязательная часть: если её нет, скобок вокруг адреса тоже нет.', 'Номер строки и символа — две последние группы цифр через двоеточие.'],
});

// ---------------------------------------------------------------------------
// 2. decodeVlq (M)
// ---------------------------------------------------------------------------

export const decodeVlqExercise = exercise({
  id: 'obs-decode-vlq',
  title: 'decodeVlq: прочитать запись Base64-VLQ из source map',
  level: 'M',
  starter: String.raw`
// В source map позиции хранятся в строке "mappings" в сжатом виде: числа закодированы буквами (Base64 VLQ).
// Задача — научиться читать одну запись (segment): строку вроде "AAgBC" -> числа [0, 0, 16, 1].
//
// decodeVlq(segment) -> массив целых чисел (могут быть отрицательными)
//   Алфавит из 64 символов; номер буквы — число от 0 до 63:
//     ABCDEFGHIJKLMNOPQRSTUVWXYZ (0..25) abcdefghijklmnopqrstuvwxyz (26..51) 0123456789 (52..61) + (62) / (63)
//   Каждая буква даёт 6 бит. Нумерация битов справа налево (самый младший — бит 0):
//     бит 5 (значение 32) — «число продолжается в следующей букве»;
//     биты 0..4 (значения 0..31) — полезные данные (5 бит).
//   Число собирается из групп: первая группа даёт младшие 5 бит, вторая — следующие 5, и так далее
//   (группа номер k умножается на 32 в степени k, считая с нуля; используйте умножение, а не сдвиги,
//   чтобы не бояться больших чисел). Пока у буквы бит 5 = 1 — число не закончено.
//   Когда набралось полное число value:
//     самый младший бит value — знак (1 — минус, 0 — плюс); остальные биты — модуль: половина value без остатка.
//     Примеры: value 0 -> 0;  value 2 -> +1;  value 3 -> -1;  value 32 (две буквы) -> +16.
//   Результат — по числу на каждую законченную группу букв: "AAgBC" -> A=0, A=0, gB=16, C=1.
//   Если в строке встретилась буква не из алфавита — выбросить Error. Если строка закончилась на букве с
//   битом продолжения (число не закончено) — тоже Error. Пустая строка -> [].
//   Значение «минус ноль» (value 1) возвращайте как обычный 0.
function decodeVlq(segment) {
  return null;
}
`,
  solution: VLQ_CODE,
  tests: String.raw`
it('одна буква — одно число', () => {
  expect(decodeVlq('A')).toEqual([0]);
  expect(decodeVlq('C')).toEqual([1]);
  expect(decodeVlq('D')).toEqual([-1]);
  expect(decodeVlq('E')).toEqual([2]);
  expect(decodeVlq('F')).toEqual([-2]);
});

it('минус ноль — это 0', () => {
  const r = decodeVlq('B');
  expect(Object.is(r[0], 0)).toBe(true);
});

it('несколько чисел подряд', () => {
  expect(decodeVlq('AAAA')).toEqual([0, 0, 0, 0]);
  expect(decodeVlq('UAEEA')).toEqual([10, 0, 2, 2, 0]);
  expect(decodeVlq('KDHJC')).toEqual([5, -1, -3, -4, 1]);
});

it('число из нескольких букв: бит продолжения', () => {
  expect(decodeVlq('gB')).toEqual([16]);
  expect(decodeVlq('hB')).toEqual([-16]);
  expect(decodeVlq('AAgBC')).toEqual([0, 0, 16, 1]);
});

it('границы: 15 влезает в одну букву, 16 — нет', () => {
  expect(decodeVlq('e')).toEqual([15]);
  expect(decodeVlq('f')).toEqual([-15]);
  expect(decodeVlq('gB')).toEqual([16]);
});

it('длинные числа и отрицательные', () => {
  expect(decodeVlq('2H')).toEqual([123]);
  expect(decodeVlq('3H')).toEqual([-123]);
  expect(decodeVlq('p6E')).toEqual([-2468]);
  expect(decodeVlq('w+B')).toEqual([1000]);
  expect(decodeVlq('qxmvrH')).toEqual([123456789]);
  expect(decodeVlq('rxmvrH')).toEqual([-123456789]);
});

it('буквы разных частей алфавита', () => {
  expect(decodeVlq('a')).toEqual([13]);
  expect(decodeVlq('iB')).toEqual([17]);
  expect(decodeVlq('xC')).toEqual([-40]);
});

it('пустая строка', () => {
  expect(decodeVlq('')).toEqual([]);
});

it('ошибки: чужая буква, обрыв числа', () => {
  expect(() => decodeVlq('A!')).toThrow();
  expect(() => decodeVlq('g')).toThrow();
  expect(() => decodeVlq('AAg')).toThrow();
});
`,
  walkthrough: {
    steps: [
      { title: 'Буква → число 0..63', text: 'Находим позицию буквы в алфавите: `BASE64.indexOf(ch)`. Если вернулся `-1` — буква чужая, это ошибка.', code: 'const digit = BASE64.indexOf(ch);\nif (digit < 0) throw new Error(\'bad char \' + ch);' },
      { title: 'Пять бит данных и флаг', text: '`digit & 31` оставляет младшие 5 бит (31 = `11111`), а `digit & 32` проверяет бит продолжения (32 = `100000`). Данные добавляем к `value`, умножив на 32 в степени `shift / 5`: у каждой следующей группы вес в 32 раза больше. Для этого `shift` растёт на 5.', code: 'value += (digit & 31) * Math.pow(2, shift);\nif (digit & 32) shift += 5;' },
      { title: 'Число закончилось: знак', text: 'Если бита продолжения нет — число готово. Младший бит — знак, остальное — модуль: `Math.floor(value / 2)`. Нечётное число — минус. Не забудьте превратить `-0` в `0`.', code: 'const half = Math.floor(value / 2);\nout.push(value % 2 === 1 ? (half === 0 ? 0 : -half) : half);\nvalue = 0; shift = 0;' },
      { title: 'Конец строки', text: 'Если после цикла `shift` не ноль — последняя буква обещала продолжение, которого нет: ошибка.' },
    ],
    mistakes: [
      'Забыть, что знак хранится в младшем бите первой группы, а не отдельной буквой.',
      'Складывать группы без умножения на 32 в степени k: `gB` даст 17 вместо 16.',
      'Делить `value / 2` без `Math.floor`: нечётные числа получат дробную часть.',
      'Не сбросить `value` и `shift` после готового числа: следующее число «прилипнет» к предыдущему.',
    ],
  },
  hints: ['Накапливайте value и shift, пока у буквы есть бит 32; как только его нет — число готово.', 'Для знака смотрите на `value % 2`, модуль — `Math.floor(value / 2)`.', 'Проверьте себя на «gB»: g — это номер 32 (бит продолжения 32 + данные 0), B — номер 1. Данные: 0 + 1 · 32 = 32, это чётное число, значит плюс, модуль 32 / 2 = 16.'],
});

// ---------------------------------------------------------------------------
// 3. createSourceMap (S)
// ---------------------------------------------------------------------------

const SOURCE_MAP_CODE =
  VLQ_CODE +
  String.raw`
function createSourceMap(map) {
  const lines = [];
  let src = 0;
  let oLine = 0;
  let oCol = 0;
  let name = 0;
  for (const lineText of map.mappings.split(';')) {
    const segs = [];
    let gCol = 0;
    if (lineText !== '') {
      for (const text of lineText.split(',')) {
        const f = decodeVlq(text);
        gCol += f[0];
        if (f.length === 1) {
          segs.push({ gCol, mapped: false });
          continue;
        }
        src += f[1];
        oLine += f[2];
        oCol += f[3];
        if (f.length > 4) name += f[4];
        segs.push({ gCol, mapped: true, src, oLine, oCol, name: f.length > 4 ? name : -1 });
      }
    }
    lines.push(segs);
  }
  return {
    originalPositionFor(line, column) {
      const segs = lines[line - 1];
      if (!segs) return null;
      let best = null;
      for (const s of segs) {
        if (s.gCol <= column) best = s;
        else break;
      }
      if (!best || !best.mapped) return null;
      return {
        source: map.sources[best.src],
        line: best.oLine + 1,
        column: best.oCol,
        name: best.name >= 0 ? map.names[best.name] : null,
      };
    },
  };
}
`;

export const createSourceMapExercise = exercise({
  id: 'obs-create-source-map',
  title: '🔧 createSourceMap: по позиции в минифицированном файле найти исходную строку',
  level: 'S',
  starter: String.raw`
// Минифицированный файл app.min.js — одна длинная строка; ошибка случилась в строке 1, символе 232.
// Source map — это таблица «позиция в app.min.js -> позиция в исходном файле». Соберите мини-версию того,
// что делает Sentry, когда получает ошибку из продакшена.
//
// В задаче уже есть функция decodeVlq(segment) (из прошлой задачи) — она разбирает одну запись в числа.
// Здесь она дана готовой, можно ею пользоваться.
//
// createSourceMap(map) -> { originalPositionFor(line, column) }
//   map — объект source map: { version: 3, sources: [...], names: [...], mappings: '...' }
//   (поля sourceRoot и sourcesContent не нужны).
//
// Как устроена строка mappings:
//   — строки сгенерированного файла разделены ';' (пустая строка между ';;' — в этой строке нет записей);
//   — записи одной строки разделены ','; каждая запись — это decodeVlq даёт 1, 4 или 5 чисел:
//       [колонка в сгенерированной строке]                               — 1 число: «здесь исходного кода нет»
//       [колонка, номер источника, строка источника, колонка источника]  — 4 числа
//       [... + номер имени]                                              — 5 чисел
//   — все числа ОТНОСИТЕЛЬНЫЕ: каждое прибавляется к такому же числу предыдущей записи.
//     Колонка в сгенерированной строке начинает отсчёт с 0 в каждой новой строке (после ';').
//     Номер источника, строка источника, колонка источника и номер имени НЕ сбрасываются на новой строке:
//     они продолжают накапливаться по всему файлу. Номер имени накапливается только по записям, где он есть.
//
// originalPositionFor(line, column)
//   line — номер строки сгенерированного файла С ЕДИНИЦЫ; column — номер символа в ней С НУЛЯ.
//   (В стеке ошибки колонка считается с единицы — вызывающий код сам вычтет 1.)
//   Берётся последняя запись этой строки, чья колонка <= column. Нет такой записи (все правее), строки нет
//   или запись из одного числа -> null.
//   Иначе -> { source, line, column, name }:
//     source — sources[номер источника]; line — строка источника С ЕДИНИЦЫ (в записи она хранится с нуля);
//     column — колонка источника С НУЛЯ; name — names[номер имени] или null, если в записи 4 числа.
` + VLQ_CODE + String.raw`
function createSourceMap(map) {
  return null;
}
`,
  solution: SOURCE_MAP_CODE,
  tests: String.raw`
const MAP = {
  version: 3,
  sources: ['src/cart.ts', 'src/api.ts'],
  names: ['total', 'price'],
  mappings: 'AAAA,UAEEA,eCOE,e;;KDHJC',
};

it('точное попадание в начало записи', () => {
  const sm = createSourceMap(MAP);
  expect(sm.originalPositionFor(1, 0)).toEqual({ source: 'src/cart.ts', line: 1, column: 0, name: null });
  expect(sm.originalPositionFor(1, 10)).toEqual({ source: 'src/cart.ts', line: 3, column: 2, name: 'total' });
  expect(sm.originalPositionFor(1, 25)).toEqual({ source: 'src/api.ts', line: 10, column: 4, name: null });
});

it('между записями берётся последняя левее (или на той же колонке)', () => {
  const sm = createSourceMap(MAP);
  expect(sm.originalPositionFor(1, 9)).toEqual({ source: 'src/cart.ts', line: 1, column: 0, name: null });
  expect(sm.originalPositionFor(1, 24)).toEqual({ source: 'src/cart.ts', line: 3, column: 2, name: 'total' });
  expect(sm.originalPositionFor(1, 39)).toEqual({ source: 'src/api.ts', line: 10, column: 4, name: null });
});

it('запись из одного числа — «исходного кода нет»', () => {
  const sm = createSourceMap(MAP);
  expect(sm.originalPositionFor(1, 40)).toBeNull();
  expect(sm.originalPositionFor(1, 400)).toBeNull();
});

it('пустые строки и строки за пределами', () => {
  const sm = createSourceMap(MAP);
  expect(sm.originalPositionFor(2, 0)).toBeNull();
  expect(sm.originalPositionFor(9, 0)).toBeNull();
  expect(sm.originalPositionFor(0, 0)).toBeNull();
});

it('перед первой записью строки — null; номера источника, строки и имени накапливаются через строки', () => {
  const sm = createSourceMap(MAP);
  expect(sm.originalPositionFor(3, 4)).toBeNull();
  expect(sm.originalPositionFor(3, 5)).toEqual({ source: 'src/cart.ts', line: 7, column: 0, name: 'price' });
  expect(sm.originalPositionFor(3, 99)).toEqual({ source: 'src/cart.ts', line: 7, column: 0, name: 'price' });
});

it('несколько источников: числа накапливаются, разность бывает отрицательной, имена повторяются', () => {
  const map = {
    version: 3,
    sources: ['a.ts', 'c.ts', 'b.ts'],
    names: ['y', 'x', 'z'],
    mappings: 'AAAA,KCEIA,KCDHC,EFDDC;GEuCE,MFnCKD',
  };
  const sm = createSourceMap(map);
  expect(sm.originalPositionFor(1, 0)).toEqual({ source: 'a.ts', line: 1, column: 0, name: null });
  expect(sm.originalPositionFor(1, 7)).toEqual({ source: 'c.ts', line: 3, column: 4, name: 'y' });
  expect(sm.originalPositionFor(1, 11)).toEqual({ source: 'b.ts', line: 2, column: 1, name: 'x' });
  expect(sm.originalPositionFor(1, 50)).toEqual({ source: 'a.ts', line: 1, column: 0, name: 'z' });
  expect(sm.originalPositionFor(2, 3)).toEqual({ source: 'b.ts', line: 40, column: 2, name: null });
  expect(sm.originalPositionFor(2, 8)).toEqual({ source: 'b.ts', line: 40, column: 2, name: null });
  expect(sm.originalPositionFor(2, 9)).toEqual({ source: 'a.ts', line: 5, column: 7, name: 'x' });
});

it('пустой mappings — нет ни одной записи', () => {
  const sm = createSourceMap({ version: 3, sources: [], names: [], mappings: '' });
  expect(sm.originalPositionFor(1, 0)).toBeNull();
});

it('карту можно запрашивать многократно, ответы не зависят от порядка запросов', () => {
  const sm = createSourceMap(MAP);
  const a = sm.originalPositionFor(1, 25);
  sm.originalPositionFor(3, 5);
  sm.originalPositionFor(1, 0);
  expect(sm.originalPositionFor(1, 25)).toEqual(a);
});
`,
  walkthrough: {
    steps: [
      { title: 'Таблица по строкам', text: 'Ответ на запрос — «последняя запись строки, левее позиции». Поэтому сначала разбираем весь `mappings` в массив строк, а в каждой строке — массив записей. Строки режем по `;`, записи по `,`.', code: "for (const lineText of map.mappings.split(';')) {\n  const segs = [];\n  /* записи строки */\n  lines.push(segs);\n}" },
      { title: 'Относительные числа', text: 'Каждое число из записи прибавляется к предыдущему такому же. Для этого нужны счётчики. Колонка сгенерированного кода сбрасывается в `0` в начале каждой строки, остальные счётчики (источник, строка и колонка источника, имя) живут весь файл.', code: 'gCol += f[0];\nsrc += f[1]; oLine += f[2]; oCol += f[3];\nif (f.length > 4) name += f[4];' },
      { title: 'Запись из одного числа', text: 'Если чисел одно — это «здесь исходного кода нет» (например, код, который вставил сборщик). Запоминаем такую запись, но помечаем: исходной позиции нет. Запрос в эту область даст `null`.' },
      { title: 'Поиск', text: 'Записи строки идут по возрастанию колонки. Перебираем, пока `gCol <= column`, запоминая последнюю подошедшую. Настоящие библиотеки ищут двоичным поиском — результат тот же, но быстрее. Если подходящей нет или она «пустая» — `null`.', code: 'let best = null;\nfor (const s of segs) { if (s.gCol <= column) best = s; else break; }' },
      { title: 'Единица или ноль', text: 'Строки в записях хранятся с нуля, а у людей — с единицы: к строке источника прибавляем 1. Колонка остаётся с нуля.' },
    ],
    mistakes: [
      'Сбрасывать номер источника, строку и колонку источника в начале каждой строки: они накапливаются по всему файлу, сбрасывается только колонка сгенерированного кода.',
      'Забыть `+ 1` у строки источника: ошибка «съезжает» на строку выше.',
      'Брать первую запись правее позиции вместо последней левее: ответ будет про следующий фрагмент кода.',
      'Считать запись из одного числа обычной: у неё нет `src` и `oLine`, получится `NaN`.',
    ],
  },
  hints: ['Сначала один раз разберите `mappings` в `lines[i] = [записи]`, потом отвечайте на запросы по готовой таблице.', 'Заведите счётчики src, oLine, oCol, name снаружи цикла по строкам, а gCol — внутри.', 'Запись из 1 числа сохраните с признаком «нет источника», чтобы запрос в неё вернул null.'],
});

// ---------------------------------------------------------------------------
// 4. fingerprint (M)
// ---------------------------------------------------------------------------

const FINGERPRINT_CODE = String.raw`
function normalizeMessage(message) {
  return message
    .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, '<uuid>')
    .replace(/\b(?:0x)?[0-9a-f]{8,}\b/gi, '<id>')
    .replace(/\d+/g, '<n>')
    .replace(/\s+/g, ' ')
    .trim();
}

function fingerprint(event) {
  const frames = event.frames || [];
  const inApp = frames.filter((f) => f.inApp !== false);
  const used = inApp.length > 0 ? inApp : frames;
  let base;
  if (used.length > 0) {
    base = event.type + '|' + JSON.stringify(used.map((f) => [f.file, f.fn === undefined ? null : f.fn]));
  } else {
    base = event.type + '|' + normalizeMessage(event.message);
  }
  if (Array.isArray(event.fingerprint) && event.fingerprint.length > 0) {
    return event.fingerprint.map((p) => (p === '{{ default }}' ? base : p)).join('|');
  }
  return base;
}
`;

export const fingerprintExercise = exercise({
  id: 'obs-fingerprint',
  title: 'fingerprint: склеить одинаковые ошибки в одну проблему',
  level: 'M',
  starter: String.raw`
// Если приложение упало у 10 000 пользователей, в списке должна быть ОДНА проблема (issue) с счётчиком 10 000,
// а не 10 000 строк. Для этого каждой ошибке вычисляют отпечаток (fingerprint): одинаковый отпечаток — одна проблема.
//
// fingerprint(event) -> строка
//   event: { type, message, frames, fingerprint? }
//     type    — тип ошибки: 'TypeError', 'RangeError'...
//     message — текст ошибки;
//     frames  — кадры стека после обратной расшифровки, сверху вниз: [{ file, fn, line, inApp }];
//               fn может быть null; inApp: true — наш код, false — чужой (node_modules, библиотеки).
//               Поле frames может отсутствовать (тогда это пустой массив).
//
// Правила:
//   1) Если кадры есть — отпечаток зависит от типа и кадров, а НЕ от текста сообщения и НЕ от номеров строк
//      (строки сдвигаются при любой правке файла, а проблема та же).
//      Берутся только наши кадры (inApp !== false). Если наших нет совсем — берутся все.
//      Два события с одинаковыми type и одинаковой последовательностью пар (file, fn) -> одинаковый отпечаток.
//      Другой файл, другая функция, другой порядок или другой type -> другой отпечаток.
//      Отсутствующее имя (fn: null или undefined) — особое значение, не совпадающее ни с каким именем функции
//      (в том числе со строкой 'null' или '?'). Пары не должны «склеиваться»: файл 'a:b' с именем 'c' и файл 'a'
//      с именем 'b:c' — разные кадры (подсказка: сериализуйте пары через JSON.stringify).
//   2) Если кадров нет совсем — отпечаток зависит от типа и ПОДЧИЩЕННОГО текста сообщения:
//      замените в нём (в таком порядке)
//        uuid вида 3f2b8c1a-9d4e-4b7a-8c1d-5e6f7a8b9c0d      -> <uuid>
//        шестнадцатеричные слова из 8+ символов (можно с 0x)  -> <id>
//        любые оставшиеся числа                                -> <n>
//      и схлопните подряд идущие пробелы в один (по краям пробелы убрать). Регистр букв сохраняется.
//      Так "Order 4821 failed" и "Order 77 failed" — одна проблема, а "Order 1 failed" и "Cart 1 failed" — разные.
//   3) Если у события есть непустой массив fingerprint (ручная настройка), отпечаток строится из него:
//      элементы склеиваются; элемент '{{ default }}' заменяется отпечатком по правилам 1–2.
//      ['checkout'] -> одна проблема на все такие события; ['{{ default }}', 'eu'] -> обычные проблемы,
//      разделённые по метке 'eu'.
function fingerprint(event) {
  return null;
}
`,
  solution: FINGERPRINT_CODE,
  tests: String.raw`
const frame = (file, fn, line, inApp = true) => ({ file, fn, line, inApp });
const base = {
  type: 'TypeError',
  message: "Cannot read properties of undefined (reading 'price')",
  frames: [frame('node_modules/react-dom.js', 'commit', 10, false), frame('src/cart.ts', 'cartTotal', 4), frame('src/page.ts', 'render', 20)],
};

it('одинаковые события — одинаковый отпечаток', () => {
  expect(fingerprint(base)).toBe(fingerprint({ ...base }));
  expect(typeof fingerprint(base)).toBe('string');
});

it('текст сообщения и номера строк не важны, если есть кадры', () => {
  const other = { ...base, message: 'другой текст, вообще', frames: base.frames.map((f) => ({ ...f, line: f.line + 100 })) };
  expect(fingerprint(other)).toBe(fingerprint(base));
});

it('чужие кадры не важны, если есть наши', () => {
  const other = { ...base, frames: [frame('node_modules/other.js', 'zzz', 1, false), ...base.frames.slice(1)] };
  expect(fingerprint(other)).toBe(fingerprint(base));
  const none = { ...base, frames: base.frames.filter((f) => f.inApp) };
  expect(fingerprint(none)).toBe(fingerprint(base));
});

it('inApp не задан — кадр считается нашим', () => {
  const a = { type: 'Error', message: 'x', frames: [{ file: 'a.ts', fn: 'f', line: 1 }, frame('lib.js', 'g', 2, false)] };
  const b = { type: 'Error', message: 'x', frames: [{ file: 'a.ts', fn: 'f', line: 1 }] };
  expect(fingerprint(a)).toBe(fingerprint(b));
  const c = { type: 'Error', message: 'x', frames: [{ file: 'a.ts', fn: 'f', line: 1 }, { file: 'b.ts', fn: 'g', line: 2 }] };
  expect(fingerprint(c)).not.toBe(fingerprint(b));
});

it('если наших кадров нет — используются все', () => {
  const a = { type: 'Error', message: 'x', frames: [frame('lib/a.js', 'f', 1, false)] };
  const b = { type: 'Error', message: 'x', frames: [frame('lib/b.js', 'f', 1, false)] };
  expect(fingerprint(a)).not.toBe(fingerprint(b));
  expect(fingerprint(a)).toBe(fingerprint({ ...a, message: 'другое' }));
});

it('другая функция, другой файл, другой порядок или другой тип — другая проблема', () => {
  const f = fingerprint(base);
  expect(fingerprint({ ...base, frames: [base.frames[0], frame('src/cart.ts', 'other', 4), base.frames[2]] })).not.toBe(f);
  expect(fingerprint({ ...base, frames: [base.frames[0], frame('src/cart2.ts', 'cartTotal', 4), base.frames[2]] })).not.toBe(f);
  expect(fingerprint({ ...base, frames: [base.frames[0], base.frames[2], base.frames[1]] })).not.toBe(f);
  expect(fingerprint({ ...base, type: 'RangeError' })).not.toBe(f);
});

it('безымянная функция не совпадает с функцией по имени', () => {
  const a = { type: 'Error', message: 'x', frames: [frame('a.ts', null, 1)] };
  const b = { type: 'Error', message: 'x', frames: [frame('a.ts', 'null', 1)] };
  const c = { type: 'Error', message: 'x', frames: [frame('a.ts', '?', 1)] };
  expect(fingerprint(a)).not.toBe(fingerprint(b));
  expect(fingerprint(a)).not.toBe(fingerprint(c));
  expect(fingerprint(a)).toBe(fingerprint({ ...a, frames: [frame('a.ts', undefined, 9)] }));
});

it('граница между файлом и именем: a.ts:b и a.ts + b — разные пары не склеиваются', () => {
  const a = { type: 'Error', message: 'x', frames: [frame('a', 'b:c', 1), frame('d', 'e', 1)] };
  const b = { type: 'Error', message: 'x', frames: [frame('a:b', 'c', 1), frame('d', 'e', 1)] };
  const c = { type: 'Error', message: 'x', frames: [frame('a', 'b', 1), frame('c:d', 'e', 1)] };
  expect(fingerprint(a)).not.toBe(fingerprint(b));
  expect(fingerprint(b)).not.toBe(fingerprint(c));
});

it('без кадров: числа, uuid и длинные hex-слова подчищаются', () => {
  const mk = (message) => ({ type: 'Error', message });
  expect(fingerprint(mk('Order 4821 failed'))).toBe(fingerprint(mk('Order 77 failed')));
  expect(fingerprint(mk('Order 1 failed'))).not.toBe(fingerprint(mk('Cart 1 failed')));
  expect(fingerprint(mk('User 3f2b8c1a-9d4e-4b7a-8c1d-5e6f7a8b9c0d not found'))).toBe(
    fingerprint(mk('User a1b2c3d4-0000-4000-8000-123456789abc not found')),
  );
  expect(fingerprint(mk('Bad token deadbeef12 at 5'))).toBe(fingerprint(mk('Bad token 0123abcd99ff at 12')));
  expect(fingerprint(mk('Bad token 0x7ffee4c2 at 5'))).toBe(fingerprint(mk('Bad token 0x1a2b3c4d at 5')));
  expect(fingerprint(mk('a   b'))).toBe(fingerprint(mk('  a b ')));
});

it('без кадров: другой тип — другая проблема; регистр важен', () => {
  expect(fingerprint({ type: 'Error', message: 'boom' })).not.toBe(fingerprint({ type: 'TypeError', message: 'boom' }));
  expect(fingerprint({ type: 'Error', message: 'Boom' })).not.toBe(fingerprint({ type: 'Error', message: 'boom' }));
  expect(fingerprint({ type: 'Error', message: 'boom', frames: [] })).toBe(fingerprint({ type: 'Error', message: 'boom' }));
});

it('ручной отпечаток: заменяет, а {{ default }} добавляет к обычному', () => {
  const a = { ...base, fingerprint: ['checkout'] };
  const b = { type: 'Error', message: 'совсем другое', fingerprint: ['checkout'] };
  expect(fingerprint(a)).toBe(fingerprint(b));
  expect(fingerprint({ ...base, fingerprint: ['payments'] })).not.toBe(fingerprint(a));
  const eu = { ...base, fingerprint: ['{{ default }}', 'eu'] };
  const us = { ...base, fingerprint: ['{{ default }}', 'us'] };
  expect(fingerprint(eu)).not.toBe(fingerprint(us));
  expect(fingerprint(eu)).not.toBe(fingerprint(base));
  expect(fingerprint({ ...eu, message: 'иначе' })).toBe(fingerprint(eu));
  expect(fingerprint({ ...base, fingerprint: [] })).toBe(fingerprint(base));
});

it('ручной отпечаток: порядок частей важен', () => {
  expect(fingerprint({ ...base, fingerprint: ['a', '{{ default }}'] })).not.toBe(fingerprint({ ...base, fingerprint: ['{{ default }}', 'a'] }));
});
`,
  walkthrough: {
    steps: [
      { title: 'Что должно совпадать', text: 'Одна и та же ошибка у разных людей отличается мелочами: номер заказа в тексте, строка в файле после правки, чужие кадры из библиотек. Отпечаток — это то, что остаётся, когда мелочи убрали: тип ошибки и «дорожка» из пар (файл, функция).' },
      { title: 'Наши кадры', text: 'Кадры библиотек (`inApp: false`) меняются при обновлении зависимостей, а ошибка у нас та же. Поэтому берём только наши. Если наших нет — берём все, иначе у разных ошибок получился бы одинаковый «пустой» след.', code: 'const inApp = frames.filter((f) => f.inApp !== false);\nconst used = inApp.length > 0 ? inApp : frames;' },
      { title: 'Склеиваем без путаницы', text: 'Пары (файл, имя) собираем не склейкой строк, а через `JSON.stringify` массива пар: кавычки и скобки не дают разным парам превратиться в одну строку (`a`+`bc` и `ab`+`c` совпали бы при простой склейке). Безымянная функция — `null`, а имя «null» — строка в кавычках, так что их не спутать.' },
      { title: 'Нет кадров — чистим сообщение', text: 'Порядок замен важен: сначала uuid целиком, потом длинные hex-слова, потом оставшиеся числа. Иначе числа внутри uuid превратятся в `<n>`, и два разных uuid дадут разный результат.', code: ".replace(/\\b[0-9a-f]{8}-.../gi, '<uuid>')\n.replace(/\\b(?:0x)?[0-9a-f]{8,}\\b/gi, '<id>')\n.replace(/\\d+/g, '<n>')" },
      { title: 'Ручная настройка', text: 'Если пользователь задал `fingerprint`, склеиваем его части; `{{ default }}` заменяем на обычный отпечаток. Так можно «разделить» проблему по региону или «слить» разные ошибки в одну.' },
    ],
    mistakes: [
      'Включить в отпечаток номер строки: любой коммит, сдвинувший код, породит «новую» проблему.',
      'Включить текст сообщения как есть: «Order 4821 failed» и «Order 77 failed» окажутся разными проблемами.',
      'Брать все кадры, включая библиотеки: обновили зависимость — все проблемы «пересоздались».',
      'Склеивать файл и имя простым `+` или через `:`: разные пары (файл, функция) могут дать одинаковую строку, а у безымянной функции будет то же «имя», что у функции `null`.',
    ],
  },
  hints: ['Сначала вычислите «обычный» отпечаток по правилам 1–2, потом примените ручной массив.', 'Замены в сообщении делайте в порядке uuid → hex → числа.', 'Не склеивайте файл и имя вручную: сериализуйте массив пар через JSON.stringify, тогда разные пары не совпадут.'],
});

// ---------------------------------------------------------------------------
// 5. crashFreeRate (M)
// ---------------------------------------------------------------------------

const CRASH_FREE_CODE = String.raw`
function crashFreeRate(sessions) {
  const by = new Map();
  for (const s of sessions) {
    if (!by.has(s.release)) by.set(s.release, { total: 0, crashed: 0, users: new Set(), crashedUsers: new Set() });
    const r = by.get(s.release);
    r.total += 1;
    const crashed = s.status === 'crashed';
    if (crashed) r.crashed += 1;
    if (s.user !== null && s.user !== undefined) {
      r.users.add(s.user);
      if (crashed) r.crashedUsers.add(s.user);
    }
  }
  const pct = (bad, all) => (all === 0 ? null : Math.round(((all - bad) / all) * 10000) / 100);
  const out = {};
  for (const [release, r] of by) {
    out[release] = {
      sessions: r.total,
      crashFreeSessions: pct(r.crashed, r.total),
      users: r.users.size,
      crashFreeUsers: pct(r.crashedUsers.size, r.users.size),
    };
  }
  return out;
}
`;

export const crashFreeRateExercise = exercise({
  id: 'obs-crash-free-rate',
  title: 'crashFreeRate: насколько новая версия стабильнее старой',
  level: 'M',
  starter: String.raw`
// Релиз — это метка версии на каждой ошибке и каждом сеансе. По ней видно, какая версия стала хуже. Главные числа:
// «сеансов без падений» и «пользователей без падений» (crash-free sessions / crash-free users).
// Сеанс (session) — одно посещение: от открытия приложения до закрытия.
//
// crashFreeRate(sessions) -> объект «версия -> числа»
//   sessions — массив { release, user, status }; user — строка или null (аноним), status:
//     'healthy' (всё хорошо), 'errored' (были пойманные ошибки, но приложение работало),
//     'crashed' (упало), 'abnormal' (сеанс оборвался неизвестно как: села батарея, убили вкладку).
//   Падением считается ТОЛЬКО 'crashed'. Остальные статусы — сеанс без падения.
//   Для каждой версии, у которой есть хотя бы один сеанс:
//     { sessions: сколько сеансов, crashFreeSessions: процент сеансов без падения,
//       users: сколько разных user (null не считаем), crashFreeUsers: процент пользователей без падения }
//   Пользователь «упал» в версии, если хотя бы один его сеанс этой версии имеет статус 'crashed'.
//   Проценты округляйте до двух знаков после запятой (99.5, 66.67); если считать нечего (нет ни одного
//   пользователя с именем) — null. Все сеансы с user null участвуют в процентах сеансов, но не пользователей.
function crashFreeRate(sessions) {
  return null;
}
`,
  solution: CRASH_FREE_CODE,
  tests: String.raw`
const s = (release, user, status) => ({ release, user, status });

it('процент сеансов без падений', () => {
  const r = crashFreeRate([s('1.0', 'a', 'healthy'), s('1.0', 'b', 'crashed'), s('1.0', 'c', 'healthy'), s('1.0', 'd', 'healthy')]);
  expect(r['1.0'].sessions).toBe(4);
  expect(r['1.0'].crashFreeSessions).toBe(75);
});

it('errored и abnormal — не падения', () => {
  const r = crashFreeRate([s('1.0', 'a', 'errored'), s('1.0', 'b', 'abnormal'), s('1.0', 'c', 'crashed')]);
  expect(r['1.0'].crashFreeSessions).toBe(66.67);
});

it('пользователь упал, если упал хотя бы один его сеанс; падений много, пострадавших мало', () => {
  const list = [];
  for (let i = 0; i < 8; i++) list.push(s('2.0', 'u1', 'crashed'));
  for (let i = 0; i < 2; i++) list.push(s('2.0', 'u2', 'healthy'));
  list.push(s('2.0', 'u3', 'healthy'), s('2.0', 'u4', 'healthy'));
  const r = crashFreeRate(list)['2.0'];
  expect(r.sessions).toBe(12);
  expect(r.crashFreeSessions).toBe(33.33);
  expect(r.users).toBe(4);
  expect(r.crashFreeUsers).toBe(75);
});

it('несколько версий считаются раздельно', () => {
  const r = crashFreeRate([s('1', 'a', 'crashed'), s('2', 'a', 'healthy'), s('2', 'b', 'healthy')]);
  expect(Object.keys(r).sort()).toEqual(['1', '2']);
  expect(r['1'].crashFreeSessions).toBe(0);
  expect(r['1'].crashFreeUsers).toBe(0);
  expect(r['2'].crashFreeSessions).toBe(100);
  expect(r['2'].users).toBe(2);
});

it('аноним участвует в сеансах, но не в пользователях', () => {
  const r = crashFreeRate([s('1', null, 'crashed'), s('1', null, 'healthy'), s('1', 'a', 'healthy')])['1'];
  expect(r.sessions).toBe(3);
  expect(r.crashFreeSessions).toBe(66.67);
  expect(r.users).toBe(1);
  expect(r.crashFreeUsers).toBe(100);
});

it('только анонимы: пользователей нет — null', () => {
  const r = crashFreeRate([s('1', null, 'healthy')])['1'];
  expect(r.users).toBe(0);
  expect(r.crashFreeUsers).toBeNull();
  expect(r.crashFreeSessions).toBe(100);
});

it('падение одного пользователя в разных версиях считается в каждой отдельно', () => {
  const r = crashFreeRate([s('1', 'a', 'crashed'), s('2', 'a', 'healthy'), s('2', 'a', 'healthy')]);
  expect(r['1'].crashFreeUsers).toBe(0);
  expect(r['2'].crashFreeUsers).toBe(100);
});

it('нет сеансов — пустой объект', () => {
  expect(crashFreeRate([])).toEqual({});
});

it('округление до сотых', () => {
  const list = [];
  for (let i = 0; i < 3; i++) list.push(s('1', 'u' + i, 'healthy'));
  list.push(s('1', 'u9', 'crashed'));
  list.push(s('1', 'u8', 'healthy'), s('1', 'u7', 'healthy'), s('1', 'u0', 'healthy'));
  const r = crashFreeRate(list)['1'];
  expect(r.crashFreeSessions).toBe(85.71);
  expect(r.crashFreeUsers).toBe(83.33);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считаем', text: 'Для каждой версии нужны четыре числа: всего сеансов, сколько упало, сколько разных пользователей и сколько из них упало. Складываем их в `Map` «версия → накопитель».' },
      { title: 'Один проход', text: 'Идём по сеансам один раз: увеличиваем счётчик сеансов, а при `status === \'crashed\'` — счётчик падений. Пользователей собираем в `Set`: повторы он отбрасывает сам, а значит «упавший» пользователь с десятью падениями посчитается один раз.', code: "const crashed = s.status === 'crashed';\nr.users.add(s.user);\nif (crashed) r.crashedUsers.add(s.user);" },
      { title: 'Аноним', text: 'Сеанс без `user` считаем в сеансах, но в `Set` пользователей не кладём: иначе все анонимы «слиплись» бы в одного человека по имени `null`.' },
      { title: 'Процент', text: 'Доля без падений — `(все - упавшие) / все`, умноженная на 100 и округлённая до сотых: `Math.round(x * 10000) / 100`. Если делить не на что — `null`.', code: 'const pct = (bad, all) => all === 0 ? null : Math.round((all - bad) / all * 10000) / 100;' },
    ],
    mistakes: [
      'Считать `errored` падением: приложение работало, это другая метрика.',
      'Считать пользователей по числу сеансов: тогда один неудачник с десятью падениями «стоит» как десять пользователей.',
      'Считать анонимов пользователем `null`: все они станут одним человеком.',
      'Делить на ноль, когда нет пользователей: получится `NaN` вместо `null`.',
    ],
  },
  hints: ['Заведите `Map` версия → { total, crashed, users: Set, crashedUsers: Set }.', 'Падение — только статус crashed; пользователей считайте через Set.', 'Процент: Math.round(доля * 10000) / 100.'],
});

// ---------------------------------------------------------------------------
// 6. createErrorClient (S)
// ---------------------------------------------------------------------------

const CLIENT_CODE = String.raw`
function createErrorClient(options) {
  const o = options || {};
  const sampleRate = o.sampleRate === undefined ? 1 : o.sampleRate;
  const maxBreadcrumbs = o.maxBreadcrumbs === undefined ? 100 : o.maxBreadcrumbs;
  const now = o.now || Date.now;
  const random = o.random || Math.random;
  let breadcrumbs = [];
  let user = null;
  const tags = {};
  let counter = 0;
  let previous = null;

  return {
    addBreadcrumb(b) {
      breadcrumbs.push({
        category: b.category,
        message: b.message,
        level: b.level === undefined ? 'info' : b.level,
        timestamp: now(),
      });
      if (breadcrumbs.length > maxBreadcrumbs) breadcrumbs = breadcrumbs.slice(breadcrumbs.length - maxBreadcrumbs);
    },
    setUser(u) {
      user = u === null || u === undefined ? null : { ...u };
    },
    setTag(key, value) {
      tags[key] = value;
    },
    captureException(err) {
      const isError = err instanceof Error;
      const type = isError ? err.name : 'NonError';
      const message = isError ? err.message : String(err);
      const stack = isError && typeof err.stack === 'string' ? err.stack : null;
      if (random() >= sampleRate) return null;
      if (previous && previous.type === type && previous.message === message && previous.stack === stack) return null;
      counter += 1;
      let event = {
        id: 'evt-' + counter,
        type,
        message,
        stack,
        release: o.release === undefined ? null : o.release,
        environment: o.environment === undefined ? null : o.environment,
        user: user === null ? null : { ...user },
        tags: { ...tags },
        breadcrumbs: breadcrumbs.map((b) => ({ ...b })),
        timestamp: now(),
      };
      if (o.beforeSend) {
        event = o.beforeSend(event);
        if (!event) return null;
      }
      previous = { type, message, stack };
      if (o.transport) o.transport(event);
      return event.id;
    },
  };
}
`;

export const createErrorClientExercise = exercise({
  id: 'obs-create-error-client',
  title: '🔧 createErrorClient: мини-Sentry на странице',
  level: 'S',
  starter: String.raw`
// Соберите мини-версию клиента Sentry: он копит «хлебные крошки» (breadcrumbs — что делал пользователь перед ошибкой),
// помнит пользователя и метки и по captureException отправляет событие через transport.
//
// createErrorClient({ release, environment, sampleRate, maxBreadcrumbs, beforeSend, transport, now, random })
//   release, environment — строки, попадают в каждое событие (если не заданы — null);
//   sampleRate — доля отправляемых ошибок от 0 до 1 (по умолчанию 1); maxBreadcrumbs — по умолчанию 100;
//   beforeSend(event) — функция: вернуть событие (можно изменённое) или null/undefined — не отправлять;
//   transport(event) — отправка (в тестах — запись в массив); now() — текущее время в мс (по умолчанию Date.now);
//   random() — число [0, 1) (по умолчанию Math.random).
//
// client.addBreadcrumb({ category, message, level? })
//   добавляет { category, message, level, timestamp: now() }; level по умолчанию 'info'.
//   Хранятся только последние maxBreadcrumbs (самые старые выбрасываются).
// client.setUser(user | null), client.setTag(key, value) — запоминают данные для следующих событий.
// client.captureException(error) -> id события или null, если событие не отправлено. Порядок шагов:
//   1) собрать данные: type = error.name, message = error.message, stack = error.stack (или null), если error — настоящий
//      Error; для чего угодно другого (строка, объект) type = 'NonError', message = String(error), stack = null;
//   2) выбор: если random() >= sampleRate — выбросить событие (вернуть null). random() вызывать при каждом вызове;
//   3) повтор: если type, message и stack совпадают с последним ОТПРАВЛЕННЫМ событием — выбросить (цикл с ошибкой
//      не должен завалить сервис тысячами одинаковых событий);
//   4) собрать событие { id, type, message, stack, release, environment, user, tags, breadcrumbs, timestamp: now() },
//      id — 'evt-1', 'evt-2', ... (счётчик растёт при каждом событии, дошедшем до этого шага);
//      user, tags и breadcrumbs — КОПИИ на момент вызова: позднейшие изменения не меняют уже собранное;
//   5) если есть beforeSend — вызвать с событием; null/undefined — выбросить (вернуть null); иначе дальше идёт то, что вернули;
//   6) вызвать transport(событие) и вернуть id отправленного события.
//   Выброшенные на шагах 2, 3 и 5 события не считаются «последним отправленным».
//   Хлебные крошки после отправки НЕ очищаются.
function createErrorClient(options) {
  return null;
}
`,
  solution: CLIENT_CODE,
  tests: String.raw`
function make(extra = {}) {
  const sent = [];
  let t = 1000;
  const client = createErrorClient({ release: 'app@1.2.0', environment: 'production', transport: (e) => sent.push(e), now: () => (t += 10), ...extra });
  return { client, sent };
}

it('отправляет событие с типом, сообщением, стеком, релизом и окружением', () => {
  const { client, sent } = make();
  const err = new TypeError('x is undefined');
  const id = client.captureException(err);
  expect(sent).toHaveLength(1);
  expect(id).toBe(sent[0].id);
  expect(sent[0]).toMatchObject({ type: 'TypeError', message: 'x is undefined', release: 'app@1.2.0', environment: 'production', stack: err.stack });
  expect(sent[0].user).toBeNull();
  expect(sent[0].tags).toEqual({});
  expect(sent[0].breadcrumbs).toEqual([]);
  expect(typeof sent[0].timestamp).toBe('number');
});

it('не Error: строка и объект — NonError', () => {
  const { client, sent } = make();
  client.captureException('boom');
  expect(sent[0]).toMatchObject({ type: 'NonError', message: 'boom', stack: null });
  client.captureException(404);
  expect(sent[1]).toMatchObject({ type: 'NonError', message: '404' });
});

it('объект с полем stack, но не Error — стек null', () => {
  const { client, sent } = make();
  client.captureException({ message: 'm', stack: 'fake stack' });
  expect(sent[0]).toMatchObject({ type: 'NonError', stack: null });
});

it('release и environment не заданы — null', () => {
  const sent = [];
  const client = createErrorClient({ transport: (e) => sent.push(e) });
  client.captureException(new Error('a'));
  expect(sent[0].release).toBeNull();
  expect(sent[0].environment).toBeNull();
});

it('хлебные крошки: уровень по умолчанию, время, порядок', () => {
  const { client, sent } = make();
  client.addBreadcrumb({ category: 'ui.click', message: 'button#pay' });
  client.addBreadcrumb({ category: 'xhr', message: 'POST /api/order', level: 'error' });
  client.captureException(new Error('a'));
  const [a, b] = sent[0].breadcrumbs;
  expect(a).toEqual({ category: 'ui.click', message: 'button#pay', level: 'info', timestamp: 1010 });
  expect(b).toEqual({ category: 'xhr', message: 'POST /api/order', level: 'error', timestamp: 1020 });
});

it('хранятся только последние maxBreadcrumbs', () => {
  const { client, sent } = make({ maxBreadcrumbs: 3 });
  for (let i = 1; i <= 5; i++) client.addBreadcrumb({ category: 'c', message: 'm' + i });
  client.captureException(new Error('a'));
  expect(sent[0].breadcrumbs.map((b) => b.message)).toEqual(['m3', 'm4', 'm5']);
});

it('по умолчанию — 100 крошек', () => {
  const { client, sent } = make();
  for (let i = 1; i <= 130; i++) client.addBreadcrumb({ category: 'c', message: 'm' + i });
  client.captureException(new Error('a'));
  expect(sent[0].breadcrumbs).toHaveLength(100);
  expect(sent[0].breadcrumbs[0].message).toBe('m31');
  expect(sent[0].breadcrumbs[99].message).toBe('m130');
});

it('maxBreadcrumbs 0 — крошек нет', () => {
  const { client, sent } = make({ maxBreadcrumbs: 0 });
  client.addBreadcrumb({ category: 'c', message: 'm' });
  client.captureException(new Error('a'));
  expect(sent[0].breadcrumbs).toEqual([]);
});

it('пользователь и метки попадают в событие; setUser(null) сбрасывает', () => {
  const { client, sent } = make();
  client.setUser({ id: 'u1', email: 'a@b.c' });
  client.setTag('page', 'checkout');
  client.setTag('plan', 'pro');
  client.captureException(new Error('a'));
  expect(sent[0].user).toEqual({ id: 'u1', email: 'a@b.c' });
  expect(sent[0].tags).toEqual({ page: 'checkout', plan: 'pro' });
  client.setUser(null);
  client.captureException(new Error('b'));
  expect(sent[1].user).toBeNull();
});

it('событие — снимок: позднейшие изменения его не меняют', () => {
  const { client, sent } = make();
  const u = { id: 'u1' };
  client.setUser(u);
  client.setTag('k', 'v1');
  client.addBreadcrumb({ category: 'c', message: 'first' });
  client.captureException(new Error('a'));
  u.id = 'changed';
  client.setUser({ id: 'u2' });
  client.setTag('k', 'v2');
  client.addBreadcrumb({ category: 'c', message: 'second' });
  expect(sent[0].user).toEqual({ id: 'u1' });
  expect(sent[0].tags).toEqual({ k: 'v1' });
  expect(sent[0].breadcrumbs.map((b) => b.message)).toEqual(['first']);
});

it('крошки после отправки не очищаются', () => {
  const { client, sent } = make();
  client.addBreadcrumb({ category: 'c', message: 'm1' });
  client.captureException(new Error('a'));
  client.captureException(new Error('b'));
  expect(sent[1].breadcrumbs.map((b) => b.message)).toEqual(['m1']);
});

it('sampleRate: random() >= rate — событие выброшено', () => {
  const values = [0.05, 0.1, 0.5, 0.99];
  const sent = [];
  const client = createErrorClient({ sampleRate: 0.1, transport: (e) => sent.push(e), random: () => values.shift() });
  expect(client.captureException(new Error('a'))).not.toBeNull();
  expect(client.captureException(new Error('b'))).toBeNull();
  expect(client.captureException(new Error('c'))).toBeNull();
  expect(client.captureException(new Error('d'))).toBeNull();
  expect(sent.map((e) => e.message)).toEqual(['a']);
});

it('sampleRate 0 — ничего, 1 — всё', () => {
  const sent0 = [];
  const c0 = createErrorClient({ sampleRate: 0, transport: (e) => sent0.push(e), random: () => 0 });
  expect(c0.captureException(new Error('a'))).toBeNull();
  expect(sent0).toHaveLength(0);
  const sent1 = [];
  const c1 = createErrorClient({ sampleRate: 1, transport: (e) => sent1.push(e), random: () => 0.999999 });
  expect(c1.captureException(new Error('a'))).not.toBeNull();
});

it('повтор подряд не отправляется, но другая ошибка и возврат к первой — отправляются', () => {
  const { client, sent } = make();
  const a = new Error('same');
  const id1 = client.captureException(a);
  expect(client.captureException(a)).toBeNull();
  expect(client.captureException(a)).toBeNull();
  expect(client.captureException(new Error('other'))).not.toBeNull();
  expect(client.captureException(a)).not.toBeNull();
  expect(sent.map((e) => e.message)).toEqual(['same', 'other', 'same']);
  expect(id1).toBe(sent[0].id);
});

it('повтор: одно сообщение, но разный тип или стек — разные события', () => {
  const { client, sent } = make();
  client.captureException(new Error('x'));
  client.captureException(new TypeError('x'));
  const e1 = new Error('x');
  e1.stack = 'other stack';
  client.captureException(e1);
  expect(sent).toHaveLength(3);
});

it('выброшенное выбором событие не считается «последним отправленным»', () => {
  const values = [0, 0.9, 0];
  const sent = [];
  const client = createErrorClient({ sampleRate: 0.5, transport: (e) => sent.push(e), random: () => values.shift() });
  const a = new Error('a');
  expect(client.captureException(a)).not.toBeNull();
  expect(client.captureException(new Error('b'))).toBeNull();
  expect(client.captureException(a)).toBeNull();
  expect(sent).toHaveLength(1);
});

it('идентификаторы уникальны и растут', () => {
  const { client, sent } = make();
  client.captureException(new Error('a'));
  client.captureException(new Error('b'));
  expect(sent[0].id).toBe('evt-1');
  expect(sent[1].id).toBe('evt-2');
});

it('beforeSend может изменить событие, и уходит именно изменённое', () => {
  const { client, sent } = make({
    beforeSend: (e) => ({ ...e, user: { id: e.user.id }, message: e.message.replace(/token=\w+/, 'token=***') }),
  });
  client.setUser({ id: 'u1', email: 'secret@x.y' });
  const id = client.captureException(new Error('bad token=abc123'));
  expect(sent[0].user).toEqual({ id: 'u1' });
  expect(sent[0].message).toBe('bad token=***');
  expect(id).toBe(sent[0].id);
});

it('beforeSend вернул null или undefined — не отправляем; такое событие не «последнее отправленное»', () => {
  let drop = true;
  const sent = [];
  const client = createErrorClient({ transport: (e) => sent.push(e), beforeSend: (e) => (drop ? null : e) });
  const a = new Error('a');
  expect(client.captureException(a)).toBeNull();
  expect(sent).toHaveLength(0);
  drop = false;
  expect(client.captureException(a)).not.toBeNull();
  expect(sent).toHaveLength(1);
  const c2 = createErrorClient({ transport: (e) => sent.push(e), beforeSend: () => undefined });
  expect(c2.captureException(new Error('z'))).toBeNull();
  expect(sent).toHaveLength(1);
});

it('beforeSend получает событие после сборки (с крошками и меткой)', () => {
  let seen = null;
  const { client } = make({ beforeSend: (e) => { seen = e; return e; } });
  client.addBreadcrumb({ category: 'c', message: 'm' });
  client.setTag('t', '1');
  client.captureException(new Error('a'));
  expect(seen.breadcrumbs).toHaveLength(1);
  expect(seen.tags).toEqual({ t: '1' });
  expect(seen.type).toBe('Error');
});

it('без transport не падает', () => {
  const client = createErrorClient({});
  expect(() => client.captureException(new Error('a'))).not.toThrow();
});

it('два клиента независимы', () => {
  const a = make();
  const b = make();
  a.client.addBreadcrumb({ category: 'c', message: 'only-a' });
  a.client.setTag('x', '1');
  b.client.captureException(new Error('b'));
  expect(b.sent[0].breadcrumbs).toEqual([]);
  expect(b.sent[0].tags).toEqual({});
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние клиента', text: 'Клиент помнит: список крошек, пользователя, метки, счётчик событий и «последнее отправленное событие» (для проверки повторов). Всё это — переменные внутри `createErrorClient`, поэтому два клиента не мешают друг другу.' },
      { title: 'Крошки', text: 'Каждый вызов добавляет запись со временем. После добавления лишнее обрезаем с начала: `slice(length - max)`. При `max = 0` обрезается всё.', code: 'if (breadcrumbs.length > max) breadcrumbs = breadcrumbs.slice(breadcrumbs.length - max);' },
      { title: 'Порядок шагов в captureException', text: 'Сначала дешёвые проверки: выбор по `sampleRate`, потом повтор подряд. Только затем собираем событие, спрашиваем `beforeSend` и отправляем. Порядок важен: выброшенное событие не должно становиться «последним отправленным».' },
      { title: 'Снимок', text: 'Пользователя, метки и крошки в событие кладём копиями: `{ ...tags }`, `breadcrumbs.map(b => ({ ...b }))`. Иначе правка метки после отправки изменит и событие, которое уже ушло (или ждёт в очереди).', code: 'user: user && { ...user },\ntags: { ...tags },\nbreadcrumbs: breadcrumbs.map((b) => ({ ...b })),' },
      { title: 'beforeSend', text: 'Это последняя возможность убрать лишнее (почту, токен в адресе) или отказаться от отправки. Что вернула функция, то и уходит; пусто — не отправляем.' },
    ],
    mistakes: [
      'Класть в событие сам массив `breadcrumbs`, а не копию: следующие крошки «задним числом» появятся в уже отправленном событии.',
      'Запоминать как «последнее отправленное» событие, которое выбросил `beforeSend`: после этого настоящая ошибка будет принята за повтор.',
      'Вызывать `random()` только при `sampleRate < 1`: результат зависит от порядка вызовов, а поведение трудно проверить.',
      'Очищать крошки после отправки: следующая ошибка потеряет историю действий.',
    ],
  },
  hints: ['Все переменные состояния заведите внутри createErrorClient, а методы верните объектом.', 'Порядок: данные → random → повтор → сборка с копиями → beforeSend → transport.', '`previous` обновляйте только перед transport, после beforeSend.'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const mapsTimingQuiz = quiz({
  id: 'obs-maps-timing-quiz',
  level: 'M',
  question:
    'Команда настроила Sentry, но в панели стеки выглядят так: «at c (app-3f9a1c.js:1:232)». Source maps при сборке генерируются. Проверили: карты выкладывают на тот же сайт рядом с файлами, а загрузка в Sentry вручную идёт в конце недели. Что исправить?',
  options: [
    {
      text: 'Загружать карты в Sentry автоматически на этапе сборки в CI, до выкладки (плагин сборщика или `sentry-cli`), а на сайт карты не выкладывать: ошибки приходят сразу после выкладки, и карта должна уже лежать в Sentry; публичная карта открывает всем читаемый исходный код.',
      correct: true,
      explain: 'Sentry расшифровывает стек в момент приёмки события. Если карты нет, событие остаётся нерасшифрованным. Документация называет типичные причины нечитаемых стеков: нет Debug ID в выложенном коде и карты, загруженные слишком поздно. Публичный хостинг карт допустим, но документация настоятельно советует загружать их при сборке.',
    },
    { text: 'Включить `minify: false` в продакшене.', explain: 'Это вернёт читаемость, но раздует файлы и замедлит загрузку страницы для всех пользователей. Карты как раз решают проблему «компактно для людей, понятно для разработчиков».' },
    { text: 'Увеличить `maxBreadcrumbs`.', explain: 'Крошки — история действий пользователя, они не влияют на расшифровку стека.' },
    { text: 'Ничего: Sentry сам найдёт нужные карты.', explain: 'Sentry может связать карту с файлом только если она у него есть и связана через Debug ID или релиз. Без загрузки искать нечего.' },
  ],
});

export const groupByMessageQuiz = quiz({
  id: 'obs-group-by-message-quiz',
  level: 'S',
  question:
    'Сервис ошибок группирует события только по тексту сообщения. В списке «Order 4821 failed», «Order 77 failed» и ещё тысяча таких строк, а одно сообщение «Cannot read properties of undefined» объединило пять разных багов в разных местах. Что не так и что лучше?',
  options: [
    {
      text: 'Текст сообщения содержит переменные части (номера) и поэтому дробит одну проблему на множество, а обезличенный общий текст сливает разные. Лучше группировать по типу ошибки и «дорожке» из пар (файл, функция) в наших кадрах стека (без номеров строк), а сообщение нормализовать, только когда кадров нет; для особых случаев — задавать fingerprint вручную.',
      correct: true,
      explain: 'Стек говорит, ГДЕ сломалось, — это стабильнее текста. Номера строк не берут: после любой правки они сдвигаются. Чужие кадры не берут: обновление библиотеки не должно «пересоздавать» проблемы.',
    },
    { text: 'Группировать по пользователю: одна проблема на человека.', explain: 'Так список разрастётся пропорционально числу пользователей, а смысл группировки (одна причина — одна строка) потеряется.' },
    { text: 'Группировать по номеру строки и колонке в минифицированном файле.', explain: 'После каждой выкладки файл другой и позиции другие: все проблемы «появятся заново» в каждом релизе. Группировать нужно по расшифрованным позициям, и то без номеров строк.' },
    { text: 'Не группировать вообще, пусть каждый смотрит все события.', explain: 'Тысяча одинаковых строк скрывает реальные проблемы; именно ради счётчика «сколько людей затронуло» группировку и придумали.' },
  ],
});

export const crashFreeQuiz = quiz({
  id: 'obs-crash-free-quiz',
  level: 'M',
  question:
    'Версия 2.4.0: 10 000 сеансов, из них 50 завершились падением — «99,5% сеансов без падений». Но все 50 падений случились у пяти пользователей, которые перезапускали страницу по десять раз; всего пользователей было 1 000. Какой вывод верен?',
  options: [
    {
      text: 'Падений мало в сеансах, но они сосредоточены: без падений 99,5% сеансов и 99,5% пользователей (995 из 1 000) — но у пяти человек приложение не работает совсем. Нужно искать, что общего у этих пяти (устройство, данные, браузер), потому что среднее число скрывает то, что для них продукт сломан.',
      correct: true,
      explain: 'Процент пользователей без падений считает «людей, у которых ломалось хотя бы раз», а процент сеансов — все попытки. Совпадение 99,5 здесь случайное; важнее, что 5 человек имеют 100% сеансов с падением. Поэтому смотрят обе метрики и сами проблемы.',
    },
    { text: 'Версия безупречна: 99,5% — отличный показатель, ничего делать не нужно.', explain: 'Пять человек не могут пользоваться продуктом. Среднее по всем скрывает «хвост».' },
    { text: 'Процент пользователей без падений нужно считать от числа сеансов.', explain: 'Тогда это был бы тот же процент сеансов. Пользователь — человек, и один человек с десятью падениями — один пострадавший.' },
    { text: 'Падения нужно считать только у зарегистрированных пользователей.', explain: 'Анонимов тоже затрагивают падения; в метрике «пользователей» их нельзя учесть без идентификатора, но в метрике сеансов они считаются.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const sourceMapLab = lab({
  id: 'obs-source-map-lab',
  title: 'Минифицированный стек и source map: от «app.js:1:232» до «cart.js:4:19»',
  level: 'M',
  goal: 'Собрать маленькое приложение с настоящим сборщиком (esbuild), получить ошибку из минифицированного файла, увидеть нечитаемый стек, а затем тот же стек, расшифрованный через source map. Заглянуть внутрь карты и понять, почему её не выкладывают на публичный сайт.',
  requires: ['Node.js 22+', 'npm и доступ в интернет (установка esbuild)'],
  steps: [
    {
      title: 'Проект и две маленькие функции',
      text: 'Создаём папку, ставим сборщик `esbuild` (он собирает и минифицирует JavaScript) и два файла. В `cart.js` — функция, которая считает сумму корзины, в `main.js` — вызов с «плохими» данными: вторым элементом идёт `undefined`, и чтение `item.price` упадёт.',
      commands: `
mkdir sm-lab && cd sm-lab
npm init -y
npm install --save-dev esbuild
mkdir src
`,
      file: {
        path: 'src/cart.js',
        code: `export function cartTotal(items) {
  let total = 0;
  for (const item of items) {
    total += item.price * item.qty;
  }
  return total;
}`,
      },
      expected: 'Папка `sm-lab` с `package.json`, `node_modules` и пустой `src`. Сохрани файл `src/cart.js`, затем создай `src/main.js` на следующем шаге.',
      hints: ['Если `npm install` пишет предупреждение про `allow-scripts`, это нормально: esbuild работает и без него.'],
    },
    {
      title: 'Собираем «как в продакшене»',
      text: 'Сохрани `src/main.js`, затем собери один файл с минификацией (`--minify` — убрать пробелы и сократить имена) и картой (`--sourcemap` — создать `dist/app.js.map`). Запусти минифицированный файл: ошибка покажет позиции в **минифицированном** коде.',
      file: {
        path: 'src/main.js',
        code: `import { cartTotal } from './cart.js';

function checkout(items) {
  return cartTotal(items);
}

console.log(checkout([{ price: 10, qty: 2 }, undefined]));`,
      },
      commands: `
npx esbuild src/main.js --bundle --minify --sourcemap --outfile=dist/app.js --log-level=warning
node dist/app.js 2>&1 | grep -E "TypeError|^    at"
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод второй команды (строки с `TypeError` и `at`):',
        rules: [
          { re: "TypeError: Cannot read properties of undefined \\(reading 'price'\\)", fail: 'Ожидается ошибка `TypeError … reading \'price\'`. Проверь, что в `main.js` вторым элементом массива стоит `undefined`.' },
          { re: 'at c \\(.*dist/app\\.js:1:\\d+\\)', fail: 'В стеке должно быть имя `c` и позиция в `dist/app.js:1:…`: функцию `cartTotal` минификатор переименовал. Если видишь `cartTotal`, значит, собралось без `--minify`.' },
        ],
        reject: [{ re: 'Cannot find module|esbuild: not found|command not found', fail: 'Сборка не выполнилась: проверь, что `npm install --save-dev esbuild` прошёл и ты в папке `sm-lab`.' }],
        sample: `TypeError: Cannot read properties of undefined (reading 'price')
    at c (/Users/you/sm-lab/dist/app.js:1:232)
    at l (/Users/you/sm-lab/dist/app.js:1:307)
    at /Users/you/sm-lab/dist/app.js:1:324`,
      },
      hints: ['Позиции `1:232` у тебя могут отличаться на несколько символов: это зависит от версии esbuild. Важно, что имена функций короткие (`c`, `l`), а строка всегда `1`.'],
    },
    {
      title: 'Тот же запуск с расшифровкой',
      text: 'Node умеет сам читать карты: флаг `--enable-source-maps`. Он делает то же самое, что Sentry делает на сервере: берёт позицию в минифицированном файле, ищет в карте исходную. Сравни имена функций и позиции с прошлым шагом.',
      commands: `
node --enable-source-maps dist/app.js 2>&1 | grep -E "TypeError|^    at"
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод команды:',
        rules: [
          { re: 'at cartTotal \\(.*src/cart\\.js:4:19\\)', fail: 'Ожидается строка `at cartTotal (…/src/cart.js:4:19)`: четвёртая строка файла `cart.js`, внутри `total += item.price …`. Проверь, что сборка прошла с флагом `--sourcemap` и файл `dist/app.js.map` существует.' },
          { re: 'at checkout \\(.*src/main\\.js:4:10\\)', fail: 'Ожидается кадр `checkout` в `src/main.js:4:10`.' },
        ],
        reject: [{ re: 'dist/app\\.js:1:', fail: 'Позиции всё ещё из минифицированного файла: нет флага `--enable-source-maps` или не создалась карта.' }],
        sample: `TypeError: Cannot read properties of undefined (reading 'price')
    at cartTotal (/Users/you/sm-lab/src/cart.js:4:19)
    at checkout (/Users/you/sm-lab/src/main.js:4:10)
    at <anonymous> (/Users/you/sm-lab/src/main.js:7:13)`,
      },
      hints: ['В `4:19` число 19 — это колонка 19 в исходной строке `    total += item.price * item.qty;`: на месте слова `price`.'],
    },
    {
      title: 'Заглянем внутрь карты',
      text: 'Карта — обычный JSON. Выведи, какие в ней поля, какие исходные файлы и имена она хранит, и как выглядит конец минифицированного файла: именно по комментарию `sourceMappingURL` инструменты находят карту.',
      commands: `
node -e "const m=JSON.parse(require('fs').readFileSync('dist/app.js.map','utf8'));console.log(m.version, Object.keys(m).join(','), m.sources.join(','))"
tail -c 40 dist/app.js
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: '^3\\s', fail: 'Первое число в первой строке — версия формата карты: `3`.' },
          { re: 'sources', fail: 'Среди полей карты ожидается `sources` — список исходных файлов.' },
          { re: 'mappings', fail: 'Среди полей ожидается `mappings` — сжатая таблица позиций (та самая, что читает задача `createSourceMap`).' },
          { re: 'sourceMappingURL=app\\.js\\.map', fail: 'Последняя строка минифицированного файла должна быть комментарием `//# sourceMappingURL=app.js.map`.' },
        ],
        sample: `3 version,sources,sourcesContent,mappings,names ../src/cart.js,../src/main.js
//# sourceMappingURL=app.js.map`,
      },
      hints: ['Если поле `sourcesContent` есть, значит, в карту положен ПОЛНЫЙ исходный код: проверь `m.sourcesContent[0]`.'],
    },
    {
      title: 'Зачем карты не выкладывают на сайт',
      text: 'Теперь вывод из последнего шага.',
      check: {
        type: 'question',
        question: 'Почему source map обычно загружают в сервис ошибок, а не кладут рядом с файлами на публичный сайт?',
        options: [
          { text: 'Карта вместе с `sourcesContent` содержит исходный код (и комментарии), так что любой посетитель сможет прочитать его целиком; сервису ошибок она нужна только на его стороне.', correct: true, explain: 'Минификация и так не защита, но выкладывать полный исходный код вместе с названиями внутренних функций и комментариями незачем. Sentry советует загружать карты при сборке, а не публиковать.' },
          { text: 'Потому что браузер не умеет читать карты.', explain: 'Умеет: DevTools подгружает карту по `sourceMappingURL` и показывает исходный код. Именно поэтому публичная карта открывает исходники.' },
          { text: 'Потому что карта замедляет работу страницы у каждого посетителя.', explain: 'Браузер скачивает карту только когда открыты инструменты разработчика, обычные посетители её не загружают.' },
        ],
      },
    },
  ],
  cleanup: `cd .. && rm -rf sm-lab`,
});
