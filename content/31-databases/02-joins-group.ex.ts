import { exercise, quiz } from '../../src/data/types';

export const joinCountQuiz = quiz({
  id: 'db-join-count-quiz',
  level: 'M',
  question: 'В `users` 3 строки (id 1, 2, 3), в `orders` 4 строки: `user_id` = 1, 1, 2, NULL. Сколько строк вернёт `users LEFT JOIN orders ON orders.user_id = users.id`?',
  options: [
    { text: '4', correct: true, explain: 'Пользователь 1 — 2 строки (два заказа), пользователь 2 — 1 строка, пользователь 3 — 1 строка с `NULL`-ми вместо заказа. Заказ с `user_id = NULL` сюда не попадает: `LEFT JOIN` сохраняет строки **левой** таблицы.' },
    { text: '3', explain: 'Было бы так при связи «один к одному». Но у пользователя 1 два заказа — он размножится на две строки.' },
    { text: '5', explain: 'Заказ с `user_id = NULL` никогда не равен ни одному `users.id` и в `LEFT JOIN` слева не сохраняется (это был бы `FULL JOIN`).' },
    { text: '2', explain: 'Двух строк не получится: даже `INNER JOIN` вернул бы 3 (пользователь 1 дважды и пользователь 2), а `LEFT JOIN` добавляет ещё пользователя 3.' },
  ],
});

export const whereHavingQuiz = quiz({
  id: 'db-where-having-quiz',
  level: 'M',
  question: 'Нужны отделы, где средняя зарплата активных сотрудников выше 100. Где какое условие писать? (несколько ответов)',
  options: [
    { text: '`WHERE active = true` — фильтр строк до группировки', correct: true, explain: '`WHERE` выполняется до `GROUP BY` и отбрасывает отдельные строки, поэтому и считаются средние только по активным.' },
    { text: '`HAVING AVG(salary) > 100` — фильтр групп после агрегирования', correct: true, explain: 'Агрегат известен только после `GROUP BY`, поэтому условие на него пишется в `HAVING`.' },
    { text: '`WHERE AVG(salary) > 100`', explain: 'Агрегаты в `WHERE` запрещены: на этом шаге групп ещё нет.' },
    { text: '`HAVING active = true` — всё равно, что `WHERE`', explain: 'Формально часто допустимо, но неэффективно: СУБД сначала сгруппирует все строки, а потом выбросит часть. Фильтры строк — в `WHERE`.' },
  ],
});

export const innerJoin = exercise({
  id: 'db-inner-join',
  title: 'INNER JOIN: hash join',
  level: 'M',
  starter: `
// innerJoin(left, right, leftKey, rightKey) -> объединённые строки
//   Для каждой строки left (в исходном порядке) найти все строки right,
//   у которых right[rightKey] === left[leftKey]; результат — { ...l, ...r } (при совпадении имён колонок побеждает right).
//   Несколько совпадений дают несколько строк (в порядке right).
//   Ключ null/undefined не совпадает ни с чем, даже с null.
//   Реализуйте за O(left + right): постройте Map по right, а не вложенные циклы.
function innerJoin(left, right, leftKey, rightKey) {
  return null;
}
`,
  solution: `
function innerJoin(left, right, leftKey, rightKey) {
  const index = new Map();
  for (const r of right) {
    const k = r[rightKey];
    if (k == null) continue;
    if (!index.has(k)) index.set(k, []);
    index.get(k).push(r);
  }
  const result = [];
  for (const l of left) {
    const k = l[leftKey];
    if (k == null) continue;
    for (const r of index.get(k) || []) result.push({ ...l, ...r });
  }
  return result;
}
`,
  tests: `
const users = [{ id: 1, name: 'Аня' }, { id: 2, name: 'Борис' }, { id: 3, name: 'Вера' }, { id: null, name: 'Призрак' }];
const orders = [
  { oid: 10, user_id: 1, sum: 5 },
  { oid: 11, user_id: 2, sum: 7 },
  { oid: 12, user_id: 1, sum: 9 },
  { oid: 13, user_id: null, sum: 1 },
  { oid: 14, user_id: 99, sum: 2 },
];

it('соединяет по ключу, порядок — по левой таблице, затем по правой', () => {
  const r = innerJoin(users, orders, 'id', 'user_id');
  expect(r.map((x) => [x.name, x.oid])).toEqual([['Аня', 10], ['Аня', 12], ['Борис', 11]]);
});

it('объединяет колонки; при коллизии побеждает right', () => {
  const r = innerJoin([{ id: 1, v: 'L' }], [{ id: 1, v: 'R', w: 2 }], 'id', 'id');
  expect(r).toEqual([{ id: 1, v: 'R', w: 2 }]);
});

it('NULL-ключи не совпадают', () => {
  const r = innerJoin([{ k: null }], [{ k: null }], 'k', 'k');
  expect(r).toEqual([]);
});

it('нет совпадений — пусто; вход не меняется', () => {
  const before = JSON.stringify(users);
  expect(innerJoin(users, [], 'id', 'user_id')).toEqual([]);
  expect(innerJoin([], orders, 'id', 'user_id')).toEqual([]);
  expect(JSON.stringify(users)).toBe(before);
});

it('работает за линейное время', () => {
  const n = 20000;
  const a = Array.from({ length: n }, (_, i) => ({ id: i }));
  const b = Array.from({ length: n }, (_, i) => ({ ref: i, x: i }));
  const t = Date.now();
  expect(innerJoin(a, b, 'id', 'ref')).toHaveLength(n);
  expect(Date.now() - t).toBeLessThan(1500);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`JOIN` склеивает строки двух таблиц по условию (обычно `внешний_ключ = первичный_ключ`). Простейшая реализация — два вложенных цикла, O(n·m). Вот почему на больших таблицах СУБД использует hash join.' },
      { title: 'Индекс по правой таблице', text: 'Один проход по `right` строит `Map: ключ → список строк`. Строки с `null`-ключом пропускаем: они ни с чем не совпадут.', code: `if (!index.has(k)) index.set(k, []);\nindex.get(k).push(r);` },
      { title: 'Проход по левой', text: 'Для каждой строки слева берём совпадения из `Map` за O(1). Порядок получается: сначала по левой таблице, затем по порядку правой.', code: `for (const r of index.get(k) || []) result.push({ ...l, ...r });` },
    ],
    mistakes: [
      'Вложенные циклы `for l … for r …`: на 20 000 × 20 000 строк это 400 миллионов сравнений.',
      'Считать `null === null` совпадением: в SQL `NULL = NULL` — `UNKNOWN`.',
      'Не обработать несколько совпадений (взять только первое): `JOIN` размножает строки.',
    ],
  },
  hints: [
    'Постройте `Map` из правой таблицы: ключ → массив строк.',
    'Пропускайте строки, у которых ключ `null`/`undefined`.',
  ],
});

export const leftJoin = exercise({
  id: 'db-left-join',
  title: 'LEFT JOIN',
  level: 'M',
  starter: `
// leftJoin(left, right, leftKey, rightKey, rightCols) -> строки
//   Как INNER JOIN, но каждая строка left попадает в результат всегда:
//   если совпадений нет — { ...l } и все колонки из rightCols (массив имён) равны null.
//   Несколько совпадений — несколько строк. Ключ null/undefined не совпадает ни с чем.
function leftJoin(left, right, leftKey, rightKey, rightCols) {
  return null;
}
`,
  solution: `
function leftJoin(left, right, leftKey, rightKey, rightCols) {
  const index = new Map();
  for (const r of right) {
    const k = r[rightKey];
    if (k == null) continue;
    if (!index.has(k)) index.set(k, []);
    index.get(k).push(r);
  }
  const empty = Object.fromEntries(rightCols.map((c) => [c, null]));
  const result = [];
  for (const l of left) {
    const matches = l[leftKey] == null ? undefined : index.get(l[leftKey]);
    if (matches) for (const r of matches) result.push({ ...l, ...r });
    else result.push({ ...l, ...empty });
  }
  return result;
}
`,
  tests: `
const users = [{ id: 1, name: 'Аня' }, { id: 2, name: 'Борис' }, { id: 3, name: 'Вера' }];
const orders = [
  { oid: 10, user_id: 1 },
  { oid: 11, user_id: 1 },
  { oid: 12, user_id: 2 },
  { oid: 13, user_id: null },
];

it('сохраняет левые строки без пары', () => {
  const r = leftJoin(users, orders, 'id', 'user_id', ['oid', 'user_id']);
  expect(r).toEqual([
    { id: 1, name: 'Аня', oid: 10, user_id: 1 },
    { id: 1, name: 'Аня', oid: 11, user_id: 1 },
    { id: 2, name: 'Борис', oid: 12, user_id: 2 },
    { id: 3, name: 'Вера', oid: null, user_id: null },
  ]);
});

it('левая строка с null-ключом тоже сохраняется', () => {
  const r = leftJoin([{ id: null, n: 1 }], orders, 'id', 'user_id', ['oid']);
  expect(r).toEqual([{ id: null, n: 1, oid: null }]);
});

it('«пользователи без заказов» через leftJoin + фильтр', () => {
  const r = leftJoin(users, orders, 'id', 'user_id', ['oid']).filter((x) => x.oid === null);
  expect(r.map((x) => x.name)).toEqual(['Вера']);
});

it('пустая правая таблица', () => {
  const r = leftJoin(users, [], 'id', 'user_id', ['oid']);
  expect(r.map((x) => x.oid)).toEqual([null, null, null]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`INNER JOIN` теряет строки без пары. `LEFT JOIN` нужен, когда надо показать всех пользователей — в том числе без заказов. Шаблон «найти тех, у кого нет X» — `LEFT JOIN … WHERE right.key IS NULL`.' },
      { title: 'Заготовка правой части', text: 'Если пары нет, колонки правой таблицы должны присутствовать со значением `null`, иначе форма строки зависит от данных.', code: `const empty = Object.fromEntries(rightCols.map((c) => [c, null]));` },
      { title: 'Две ветви', text: 'Есть совпадения — по строке на каждое; нет — одна строка с `null`-ами.', code: `if (matches) ... else result.push({ ...l, ...empty });` },
    ],
    mistakes: [
      'Потерять левую строку с `null`-ключом: она должна остаться.',
      'Вернуть `undefined` вместо `null` — в данных SQL это разные вещи для кода, который проверяет `=== null`.',
      'Фильтровать правую таблицу в `WHERE` после `LEFT JOIN` — это превращает его в `INNER JOIN`; условие по правой таблице кладут в `ON`.',
    ],
  },
  hints: [
    'Начните с кода `innerJoin`, добавьте ветку «нет совпадений».',
    'Колонки правой таблицы для отсутствующей пары берите из `rightCols`.',
  ],
});

export const groupBy = exercise({
  id: 'db-group-by',
  title: '🔧 GROUP BY и агрегаты',
  level: 'S',
  starter: `
// groupBy(rows, keys, aggs, having?) -> строки групп
//   keys: массив колонок группировки (может быть пустым — одна группа на все строки, если есть строки).
//   aggs: { алиас: { fn, col } }, fn: 'count' | 'sum' | 'avg' | 'min' | 'max'.
//     count с col '*' считает все строки группы; count(col) — только не-NULL значения;
//     sum/avg/min/max игнорируют NULL; если не-NULL значений нет -> null (count даёт 0).
//   Результат: по одной строке на группу, в порядке первого появления группы:
//     { ...значения ключей, ...агрегаты }.
//   NULL в ключе образует свою группу (все NULL — одна группа).
//   having(row) — необязательный предикат по строке результата (после агрегатов).
//   Пустой вход -> [].
function groupBy(rows, keys, aggs, having) {
  return null;
}
`,
  solution: `
function aggregate(fn, col, rows) {
  if (fn === 'count' && col === '*') return rows.length;
  const values = rows.map((r) => r[col]).filter((v) => v != null);
  if (fn === 'count') return values.length;
  if (!values.length) return null;
  switch (fn) {
    case 'sum': return values.reduce((a, b) => a + b, 0);
    case 'avg': return values.reduce((a, b) => a + b, 0) / values.length;
    case 'min': return values.reduce((a, b) => (b < a ? b : a));
    case 'max': return values.reduce((a, b) => (b > a ? b : a));
    default: throw new Error('unknown aggregate ' + fn);
  }
}

function groupBy(rows, keys, aggs, having) {
  const groups = new Map();
  for (const row of rows) {
    const keyValues = keys.map((k) => row[k] ?? null);
    const id = JSON.stringify(keyValues);
    if (!groups.has(id)) groups.set(id, { keyValues, rows: [] });
    groups.get(id).rows.push(row);
  }
  const result = [];
  for (const { keyValues, rows: members } of groups.values()) {
    const out = {};
    keys.forEach((k, i) => { out[k] = keyValues[i]; });
    for (const [alias, { fn, col }] of Object.entries(aggs)) out[alias] = aggregate(fn, col, members);
    if (!having || having(out)) result.push(out);
  }
  return result;
}
`,
  tests: `
const sales = [
  { dept: 'a', rep: 'x', amount: 10 },
  { dept: 'b', rep: 'y', amount: 20 },
  { dept: 'a', rep: 'x', amount: 30 },
  { dept: 'a', rep: 'z', amount: null },
  { dept: null, rep: 'q', amount: 5 },
  { dept: 'b', rep: 'y', amount: 40 },
];

it('count(*), sum, avg по ключу; порядок первого появления', () => {
  const r = groupBy(sales, ['dept'], {
    n: { fn: 'count', col: '*' },
    total: { fn: 'sum', col: 'amount' },
    mean: { fn: 'avg', col: 'amount' },
  });
  expect(r).toEqual([
    { dept: 'a', n: 3, total: 40, mean: 20 },
    { dept: 'b', n: 2, total: 60, mean: 30 },
    { dept: null, n: 1, total: 5, mean: 5 },
  ]);
});

it('count(col) пропускает NULL, min/max', () => {
  const r = groupBy(sales, ['dept'], {
    filled: { fn: 'count', col: 'amount' },
    lo: { fn: 'min', col: 'amount' },
    hi: { fn: 'max', col: 'amount' },
  });
  expect(r[0]).toEqual({ dept: 'a', filled: 2, lo: 10, hi: 30 });
});

it('агрегат без значений: sum/avg/min/max = null, count = 0', () => {
  const r = groupBy([{ g: 1, v: null }], ['g'], {
    s: { fn: 'sum', col: 'v' },
    a: { fn: 'avg', col: 'v' },
    m: { fn: 'min', col: 'v' },
    c: { fn: 'count', col: 'v' },
  });
  expect(r).toEqual([{ g: 1, s: null, a: null, m: null, c: 0 }]);
});

it('несколько ключей', () => {
  const r = groupBy(sales, ['dept', 'rep'], { n: { fn: 'count', col: '*' } });
  expect(r.map((x) => [x.dept, x.rep, x.n])).toEqual([['a', 'x', 2], ['b', 'y', 2], ['a', 'z', 1], [null, 'q', 1]]);
});

it('без ключей — одна группа на все строки', () => {
  const r = groupBy(sales, [], { n: { fn: 'count', col: '*' }, total: { fn: 'sum', col: 'amount' } });
  expect(r).toEqual([{ n: 6, total: 105 }]);
});

it('having фильтрует группы по агрегатам', () => {
  const r = groupBy(sales, ['dept'], { total: { fn: 'sum', col: 'amount' } }, (g) => g.total >= 40);
  expect(r.map((x) => x.dept)).toEqual(['a', 'b']);
});

it('пустой вход и неизменность', () => {
  expect(groupBy([], ['dept'], { n: { fn: 'count', col: '*' } })).toEqual([]);
  const before = JSON.stringify(sales);
  groupBy(sales, ['dept'], { n: { fn: 'count', col: '*' } });
  expect(JSON.stringify(sales)).toBe(before);
});

it('группа — не путаница с undefined и ключами-строками', () => {
  const r = groupBy([{ k: 'null' }, { k: null }, { }], ['k'], { n: { fn: 'count', col: '*' } });
  expect(r.map((x) => [x.k, x.n])).toEqual([['null', 1], [null, 2]]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`GROUP BY` схлопывает строки с одинаковыми ключами в одну, а агрегатные функции считают значения по группе. Отсюда отчёты: выручка по отделам, число заказов по пользователям.' },
      { title: 'Разложить по группам', text: 'Ключ группы — значения колонок группировки. Сериализуем в строку, чтобы использовать `Map`; `undefined` приводим к `null`, потому что в SQL он один и тот же `NULL`.', code: `const keyValues = keys.map((k) => row[k] ?? null);\nconst id = JSON.stringify(keyValues);` },
      { title: 'Агрегат', text: 'Сначала решаем про `count(*)`, дальше отбрасываем `NULL`. `count` пустого набора — 0, остальные — `null`, а не `0` или `NaN`.', code: `const values = rows.map((r) => r[col]).filter((v) => v != null);\nif (!values.length) return null;` },
      { title: 'HAVING', text: 'Предикат применяется к уже собранной строке результата — поэтому в нём видны агрегаты, в отличие от `WHERE`.', code: `if (!having || having(out)) result.push(out);` },
    ],
    mistakes: [
      'Склеивать ключи через `+` или `join(",")`: `["a,b","c"]` и `["a","b,c"]` дадут одинаковую строку. `JSON.stringify` устойчивее.',
      'Считать `sum` пустой группы нулём или `avg` — делением на число строк вместо числа не-NULL значений.',
      'Различать `undefined` и `null` как разные группы.',
      'Брать `Map` и `Object.entries` результата в произвольном порядке — тест ждёт порядок первого появления.',
    ],
  },
  hints: [
    'Сначала разложите строки по `Map`: ключ группы → массив строк; затем посчитайте агрегаты по каждой группе.',
    'Для функций `sum/avg/min/max` предварительно отфильтруйте `null`.',
    'Ключ группы — `JSON.stringify(keys.map((k) => row[k] ?? null))`.',
  ],
});
