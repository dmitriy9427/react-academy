import { exercise, quiz } from '../../src/data/types';

export const notInQuiz = quiz({
  id: 'db-not-in-null-quiz',
  level: 'M',
  question: 'В таблице `users` есть пользователи с `id` 1, 2, 3. Что вернёт `SELECT * FROM users WHERE id NOT IN (1, NULL)`?',
  options: [
    { text: 'Ни одной строки', correct: true, explain: '`id NOT IN (1, NULL)` раскрывается в `id <> 1 AND id <> NULL`. Сравнение с `NULL` даёт «неизвестно» (UNKNOWN), а `WHERE` пропускает только `TRUE`. Для 2 и 3 условие тоже не истинно.' },
    { text: 'Пользователей 2 и 3', explain: 'Так было бы без `NULL` в списке. Но сравнение с `NULL` ломает всё условие — классическая ловушка.' },
    { text: 'Всех троих', explain: '`id = 1` исключает первого, так что всех троих быть не может.' },
    { text: 'Ошибку выполнения', explain: 'Запрос корректный: `NULL` в списке синтаксически допустим, это логика, а не ошибка.' },
  ],
});

export const orderQuiz = quiz({
  id: 'db-exec-order-quiz',
  level: 'M',
  question: 'Запрос `SELECT price * qty AS total FROM items WHERE total > 100 ORDER BY total` падает с «column total does not exist». Почему и как исправить? (несколько ответов)',
  options: [
    { text: '`WHERE` выполняется до `SELECT`, поэтому алиаса `total` в нём ещё нет', correct: true, explain: 'Логический порядок: `FROM` → `WHERE` → `GROUP BY` → `HAVING` → `SELECT` → `ORDER BY` → `LIMIT`. Алиас появляется только на шаге `SELECT`.' },
    { text: 'В `WHERE` нужно повторить выражение: `WHERE price * qty > 100`', correct: true, explain: 'Либо вынести выражение в подзапрос/CTE, где алиас уже существует.' },
    { text: '`ORDER BY total` тоже недопустим по той же причине', explain: '`ORDER BY` выполняется после `SELECT`, поэтому алиас в нём разрешён.' },
    { text: 'Нужно заменить `WHERE` на `HAVING`', explain: '`HAVING` фильтрует группы после `GROUP BY` и к строкам без группировки не относится; алиас в нём тоже может быть недоступен.' },
  ],
});

export const whereRows = exercise({
  id: 'db-where-rows',
  title: 'WHERE: фильтрация строк и NULL',
  level: 'J',
  starter: `
// whereRows(rows, conditions) -> строки, для которых выполнены ВСЕ условия (AND)
//   condition = { col, op, value }
//   op: '=', '!=', '<', '>', '<=', '>=', 'in' (value — массив), 'isnull', 'notnull' (value не нужен).
//   Правило SQL: сравнение с NULL (null или undefined в данных) никогда не бывает истинным,
//   кроме 'isnull' (значение == null) и 'notnull'. Т. е. { col: 'age', op: '!=', value: 5 }
//   НЕ вернёт строку, где age = null.
//   Порядок строк сохраняется; исходный массив не меняется.
function whereRows(rows, conditions) {
  return null;
}
`,
  solution: `
function matches(row, { col, op, value }) {
  const v = row[col];
  if (op === 'isnull') return v == null;
  if (op === 'notnull') return v != null;
  if (v == null) return false;
  switch (op) {
    case '=': return v === value;
    case '!=': return v !== value;
    case '<': return v < value;
    case '>': return v > value;
    case '<=': return v <= value;
    case '>=': return v >= value;
    case 'in': return value.includes(v);
    default: throw new Error('unknown op ' + op);
  }
}

function whereRows(rows, conditions) {
  return rows.filter((row) => conditions.every((c) => matches(row, c)));
}
`,
  tests: `
const users = [
  { id: 1, name: 'Аня', age: 30, city: 'Минск' },
  { id: 2, name: 'Борис', age: null, city: 'Киев' },
  { id: 3, name: 'Вера', age: 25, city: null },
  { id: 4, name: 'Глеб', age: 41, city: 'Минск' },
];
const ids = (rows) => rows.map((r) => r.id);

it('без условий вернёт все строки', () => {
  expect(ids(whereRows(users, []))).toEqual([1, 2, 3, 4]);
});

it('сравнения и AND', () => {
  expect(ids(whereRows(users, [{ col: 'age', op: '>=', value: 30 }]))).toEqual([1, 4]);
  expect(ids(whereRows(users, [{ col: 'age', op: '>', value: 20 }, { col: 'city', op: '=', value: 'Минск' }]))).toEqual([1, 4]);
});

it('in', () => {
  expect(ids(whereRows(users, [{ col: 'city', op: 'in', value: ['Киев', 'Минск'] }]))).toEqual([1, 2, 4]);
});

it('сравнение с NULL никогда не истинно', () => {
  expect(ids(whereRows(users, [{ col: 'age', op: '!=', value: 30 }]))).toEqual([3, 4]);
  expect(ids(whereRows(users, [{ col: 'age', op: '<', value: 100 }]))).toEqual([1, 3, 4]);
});

it('isnull и notnull', () => {
  expect(ids(whereRows(users, [{ col: 'age', op: 'isnull' }]))).toEqual([2]);
  expect(ids(whereRows(users, [{ col: 'city', op: 'notnull' }]))).toEqual([1, 2, 4]);
});

it('не мутирует вход и возвращает новый массив', () => {
  const copy = JSON.stringify(users);
  const res = whereRows(users, []);
  expect(res).not.toBe(users);
  expect(JSON.stringify(users)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`WHERE` оставляет строки, для которых условие **истинно**. Три исхода — `TRUE`, `FALSE` и `UNKNOWN` (когда участвует `NULL`) — вот что отличает SQL от JavaScript.' },
      { title: 'Одна проверка', text: 'Для каждой строки и одного условия: берём значение колонки. `isnull`/`notnull` проверяем первыми, иначе `null` отсекается как «неизвестно».', code: `if (op === 'isnull') return v == null;\nif (v == null) return false;` },
      { title: 'Операторы', text: 'Остальное — обычное сравнение; `in` — `includes`.', code: `case 'in': return value.includes(v);` },
      { title: 'AND', text: 'Все условия должны выполняться: `every`. Пустой список — «нет ограничений».', code: `rows.filter((row) => conditions.every((c) => matches(row, c)))` },
    ],
    mistakes: [
      'Сравнивать `null !== 30` и считать это истиной: в SQL `NULL <> 30` — это UNKNOWN, строка не попадает в выборку.',
      'Мутировать входной массив (`splice`, `sort` на месте).',
      'Проверять `isnull` после `v == null → false` — условие никогда не сработает.',
    ],
  },
  hints: [
    'Сначала обработайте `isnull`/`notnull`, потом `if (v == null) return false`.',
    'Для нескольких условий используйте `conditions.every(...)` внутри `rows.filter`.',
  ],
});

export const orderRows = exercise({
  id: 'db-order-rows',
  title: 'ORDER BY: сортировка по нескольким колонкам',
  level: 'M',
  starter: `
// orderRows(rows, order) -> новый массив, отсортированный по order
//   order = [{ col, dir }], dir: 'asc' | 'desc'. Сравниваются по порядку: следующая колонка — при равенстве предыдущих.
//   NULL (null или undefined) считается БОЛЬШЕ любого значения: при 'asc' идёт в конце, при 'desc' — в начале (как в PostgreSQL).
//   Сортировка устойчива: строки с равными ключами остаются в исходном порядке.
//   Исходный массив не меняется.
function orderRows(rows, order) {
  return null;
}
`,
  solution: `
function compare(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

function orderRows(rows, order) {
  return [...rows].sort((x, y) => {
    for (const { col, dir } of order) {
      const c = compare(x[col], y[col]);
      if (c !== 0) return dir === 'desc' ? -c : c;
    }
    return 0;
  });
}
`,
  tests: `
const rows = [
  { id: 1, dept: 'b', salary: 100 },
  { id: 2, dept: 'a', salary: null },
  { id: 3, dept: 'b', salary: 300 },
  { id: 4, dept: 'a', salary: 200 },
  { id: 5, dept: 'a', salary: 200 },
];
const ids = (r) => r.map((x) => x.id);

it('по одной колонке, asc: NULL в конце', () => {
  expect(ids(orderRows(rows, [{ col: 'salary', dir: 'asc' }]))).toEqual([1, 4, 5, 3, 2]);
});

it('desc: NULL в начале', () => {
  expect(ids(orderRows(rows, [{ col: 'salary', dir: 'desc' }]))).toEqual([2, 3, 4, 5, 1]);
});

it('по нескольким колонкам', () => {
  expect(ids(orderRows(rows, [{ col: 'dept', dir: 'asc' }, { col: 'salary', dir: 'desc' }]))).toEqual([2, 4, 5, 3, 1]);
});

it('устойчивость: равные ключи сохраняют порядок', () => {
  expect(ids(orderRows(rows, [{ col: 'dept', dir: 'asc' }]))).toEqual([2, 4, 5, 1, 3]);
});

it('не мутирует вход; пустой order — копия', () => {
  const before = ids(rows);
  const res = orderRows(rows, []);
  expect(res).not.toBe(rows);
  expect(ids(rows)).toEqual(before);
  expect(ids(res)).toEqual(before);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`ORDER BY a, b DESC` — лексикографическое сравнение по списку ключей. Так же сортируют таблицы в интерфейсах.' },
      { title: 'Сравнение с NULL', text: 'В PostgreSQL `NULL` — «самое большое». Это правило нужно закодировать явно, JavaScript сравнивает `null` как `0`.', code: `if (a == null) return 1;\nif (b == null) return -1;` },
      { title: 'Цепочка ключей', text: 'Идём по ключам: первый ненулевой результат сравнения решает. Для `desc` меняем знак **всего** результата — тогда `NULL` уходит в начало.', code: `if (c !== 0) return dir === 'desc' ? -c : c;` },
      { title: 'Копия', text: '`sort` меняет массив на месте, поэтому сортируем копию. Устойчивость гарантирует сам `Array.prototype.sort`.', code: `return [...rows].sort(...)` },
    ],
    mistakes: [
      'Сортировать `rows` напрямую — мутация входа.',
      'Менять порядок `NULL` отдельным условием для `desc`: проще и верно инвертировать знак общего сравнения.',
      'Вычитать `a - b`: не работает для строк и даёт `NaN` с `null`.',
    ],
  },
  hints: [
    'Напишите `compare(a, b)` для двух значений с учётом `null`, затем применяйте её по ключам.',
    'Для `desc` инвертируйте знак результата `compare`.',
  ],
});

export const runSql = exercise({
  id: 'db-run-sql',
  title: '🔧 Мини-SQL: разбор и выполнение запроса',
  level: 'S',
  starter: `
// runSql(sql, tables) -> массив строк результата
//   tables = { имя: [ {колонка: значение}, ... ] }
// Поддерживается:
//   SELECT * | col1, col2 FROM table
//   [WHERE cond AND cond ...]     cond: col op literal | col IS NULL | col IS NOT NULL
//                                  op: = != <> < > <= >=; literal: число или строка в одинарных кавычках
//   [ORDER BY col [ASC|DESC], ...]
//   [LIMIT n]
//   Ключевые слова — без учёта регистра, имена — с учётом.
// Порядок выполнения: WHERE -> ORDER BY (NULL больше всего, устойчиво) -> LIMIT -> выбор колонок.
// Сравнение с NULL в WHERE ложно (как в SQL). Ошибки (бросить Error):
//   неизвестная таблица -> 'no such table: имя'; неизвестная колонка (для непустой таблицы) -> 'no such column: имя';
//   всё остальное непонятное -> любое Error('syntax error ...').
function runSql(sql, tables) {
  return null;
}
`,
  solution: `
function tokenize(sql) {
  const re = /\\s*(?:'([^']*)'|(<>|!=|<=|>=|[=<>,*])|(-?\\d+(?:\\.\\d+)?)|([A-Za-z_]\\w*))/y;
  const tokens = [];
  const end = sql.trimEnd().length;
  let pos = 0;
  while (pos < end) {
    re.lastIndex = pos;
    const m = re.exec(sql);
    if (!m) throw new Error('syntax error near ' + sql.slice(pos).trim());
    pos = re.lastIndex;
    if (m[1] !== undefined) tokens.push({ t: 'str', v: m[1] });
    else if (m[2]) tokens.push({ t: 'op', v: m[2] });
    else if (m[3]) tokens.push({ t: 'num', v: Number(m[3]) });
    else tokens.push({ t: 'word', v: m[4] });
  }
  return tokens;
}

function compare(a, b) {
  if (a == null && b == null) return 0;
  if (a == null) return 1;
  if (b == null) return -1;
  return a < b ? -1 : a > b ? 1 : 0;
}

function runSql(sql, tables) {
  const tokens = tokenize(sql);
  let i = 0;
  const isOp = (v) => tokens[i] && tokens[i].t === 'op' && tokens[i].v === v;
  const isKw = (k) => tokens[i] && tokens[i].t === 'word' && tokens[i].v.toUpperCase() === k;
  const eatKw = (k) => (isKw(k) ? (i++, true) : false);
  const eatOp = (v) => (isOp(v) ? (i++, true) : false);
  const expectKw = (k) => { if (!eatKw(k)) throw new Error('syntax error: expected ' + k); };
  const word = () => {
    const t = tokens[i++];
    if (!t || t.t !== 'word') throw new Error('syntax error: expected identifier');
    return t.v;
  };

  expectKw('SELECT');
  let cols = null;
  if (!eatOp('*')) {
    cols = [word()];
    while (eatOp(',')) cols.push(word());
  }
  expectKw('FROM');
  const table = word();
  if (!tables[table]) throw new Error('no such table: ' + table);
  const all = tables[table];

  const conds = [];
  if (eatKw('WHERE')) {
    do {
      const col = word();
      if (eatKw('IS')) {
        const not = eatKw('NOT');
        expectKw('NULL');
        conds.push({ col, op: not ? 'notnull' : 'null' });
      } else {
        const op = tokens[i++];
        const lit = tokens[i++];
        if (!op || op.t !== 'op' || !lit || (lit.t !== 'num' && lit.t !== 'str')) throw new Error('syntax error in condition');
        conds.push({ col, op: op.v, val: lit.v });
      }
    } while (eatKw('AND'));
  }
  const order = [];
  if (eatKw('ORDER')) {
    expectKw('BY');
    do {
      const col = word();
      const dir = eatKw('DESC') ? -1 : (eatKw('ASC'), 1);
      order.push({ col, dir });
    } while (eatOp(','));
  }
  let limit = Infinity;
  if (eatKw('LIMIT')) {
    const t = tokens[i++];
    if (!t || t.t !== 'num') throw new Error('syntax error: LIMIT');
    limit = t.v;
  }
  if (i < tokens.length) throw new Error('syntax error near ' + tokens[i].v);

  if (all.length) {
    const used = [...(cols || []), ...conds.map((c) => c.col), ...order.map((o) => o.col)];
    for (const c of used) if (!(c in all[0])) throw new Error('no such column: ' + c);
  }

  const test = (row, c) => {
    const v = row[c.col];
    if (c.op === 'null') return v == null;
    if (c.op === 'notnull') return v != null;
    if (v == null) return false;
    switch (c.op) {
      case '=': return v === c.val;
      case '!=': case '<>': return v !== c.val;
      case '<': return v < c.val;
      case '>': return v > c.val;
      case '<=': return v <= c.val;
      default: return v >= c.val;
    }
  };

  let rows = all.filter((r) => conds.every((c) => test(r, c)));
  rows = [...rows].sort((x, y) => {
    for (const { col, dir } of order) {
      const c = compare(x[col], y[col]);
      if (c !== 0) return c * dir;
    }
    return 0;
  });
  rows = rows.slice(0, limit);
  return rows.map((r) => (cols ? Object.fromEntries(cols.map((c) => [c, r[c]])) : { ...r }));
}
`,
  tests: `
const tables = {
  users: [
    { id: 1, name: 'Аня', age: 30, city: 'Минск' },
    { id: 2, name: 'Борис', age: null, city: 'Киев' },
    { id: 3, name: 'Вера', age: 25, city: 'Минск' },
    { id: 4, name: 'Глеб', age: 41, city: null },
  ],
  empty: [],
};

it('SELECT * и выбор колонок', () => {
  expect(runSql('SELECT * FROM users', tables)).toHaveLength(4);
  expect(runSql('SELECT name, id FROM users LIMIT 1', tables)).toEqual([{ name: 'Аня', id: 1 }]);
});

it('регистр ключевых слов и пробелы', () => {
  expect(runSql('  select id   from   users  where  age >= 30 ', tables)).toEqual([{ id: 1 }, { id: 4 }]);
});

it('WHERE с AND, строками и числами', () => {
  expect(runSql("SELECT id FROM users WHERE city = 'Минск' AND age < 30", tables)).toEqual([{ id: 3 }]);
  expect(runSql('SELECT id FROM users WHERE age <> 30', tables)).toEqual([{ id: 3 }, { id: 4 }]);
});

it('IS NULL / IS NOT NULL', () => {
  expect(runSql('SELECT id FROM users WHERE age IS NULL', tables)).toEqual([{ id: 2 }]);
  expect(runSql('SELECT id FROM users WHERE city IS NOT NULL', tables)).toEqual([{ id: 1 }, { id: 2 }, { id: 3 }]);
});

it('ORDER BY: направления, NULL, несколько ключей', () => {
  expect(runSql('SELECT id FROM users ORDER BY age', tables).map((r) => r.id)).toEqual([3, 1, 4, 2]);
  expect(runSql('SELECT id FROM users ORDER BY age DESC', tables).map((r) => r.id)).toEqual([2, 4, 1, 3]);
  expect(runSql('SELECT id FROM users ORDER BY city ASC, id DESC', tables).map((r) => r.id)).toEqual([2, 3, 1, 4]);
});

it('ORDER BY может использовать невыбранную колонку, LIMIT после сортировки', () => {
  expect(runSql('SELECT name FROM users ORDER BY age DESC LIMIT 2', tables)).toEqual([{ name: 'Борис' }, { name: 'Глеб' }]);
});

it('результат — копии строк', () => {
  const r = runSql('SELECT * FROM users LIMIT 1', tables);
  r[0].name = 'X';
  expect(tables.users[0].name).toBe('Аня');
});

it('ошибки', () => {
  expect(() => runSql('SELECT * FROM nope', tables)).toThrow('no such table: nope');
  expect(() => runSql('SELECT zzz FROM users', tables)).toThrow('no such column: zzz');
  expect(() => runSql('SELECT id FROM users WHERE nope = 1', tables)).toThrow('no such column: nope');
  expect(() => runSql('SELECT FROM users', tables)).toThrow();
  expect(() => runSql('SELECT id FROM users LIMIT', tables)).toThrow();
  expect(() => runSql('SELECT id FROM users garbage', tables)).toThrow();
});

it('пустая таблица', () => {
  expect(runSql('SELECT * FROM empty', tables)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Любая СУБД начинает с разбора текста запроса в структуру, потом выполняет её. Вы делаете оба этапа в миниатюре: токенизация → разбор → план из шагов «фильтр, сортировка, лимит, проекция».' },
      { title: 'Токенайзер', text: 'Одним регулярным выражением (флаг `y` — «липкий» поиск с позиции) режем строку на литералы, операторы, числа и слова. Незнакомый символ — синтаксическая ошибка.', code: `const re = /\\s*(?:'([^']*)'|(<>|!=|<=|>=|[=<>,*])|(-?\\d+...)|([A-Za-z_]\\w*))/y;` },
      { title: 'Разбор слева направо', text: 'Курсор `i` и помощники `eatKw`/`eatOp`: «если следующий токен такой — съесть». Так устроен рекурсивный спуск: `SELECT` → колонки → `FROM` → необязательные `WHERE`, `ORDER BY`, `LIMIT`.', code: `expectKw('SELECT');\nif (!eatOp('*')) { cols = [word()]; while (eatOp(',')) cols.push(word()); }` },
      { title: 'Проверка имён', text: 'Неизвестную таблицу и колонку ловим до выполнения, чтобы ошибка не зависела от данных.' },
      { title: 'Выполнение', text: 'Порядок как в настоящей СУБД: фильтр → сортировка → `LIMIT` → проекция. Поэтому `ORDER BY` видит колонки, которых нет в `SELECT`.', code: `rows = rows.filter(...).sort(...).slice(0, limit);` },
    ],
    mistakes: [
      'Применять `LIMIT` до сортировки: вернутся «любые» N строк, а не первые N.',
      'Делать проекцию до сортировки — `ORDER BY` по невыбранной колонке сломается.',
      'Возвращать те же объекты строк: правка результата меняет таблицу.',
      'Забыть про `NULL` в `WHERE` и сортировке — правила те же, что в предыдущих задачах.',
    ],
  },
  hints: [
    'Разделите на `tokenize(sql)` и разбор по токенам с курсором `i`.',
    'Для разбора удобны `eatKw(k)` (съесть слово, если оно совпало) и `expectKw(k)` (иначе ошибка).',
    'Порядок выполнения: filter → sort → slice → map по колонкам.',
  ],
});
