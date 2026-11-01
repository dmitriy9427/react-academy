import { exercise, quiz } from '../../src/data/types';

export const prefixQuiz = quiz({
  id: 'db-prefix-quiz',
  level: 'M',
  question: 'Есть составной индекс `(user_id, status, created_at)`. Какие запросы смогут использовать его эффективно? (несколько ответов)',
  options: [
    { text: '`WHERE user_id = 5`', correct: true, explain: 'Это левый префикс индекса — по первой колонке дерево отсортировано целиком.' },
    { text: '`WHERE user_id = 5 AND status = \'paid\' AND created_at > \'2026-01-01\'`', correct: true, explain: 'Равенства по первым колонкам и диапазон по последней: индекс используется по всем трём колонкам.' },
    { text: '`WHERE status = \'paid\'`', explain: 'Нет первой колонки. Внутри индекса значения `status` разбросаны по всем `user_id`, так что бинарный поиск невозможен (в лучшем случае — полный просмотр самого индекса).' },
    { text: '`WHERE user_id = 5 AND created_at > \'2026-01-01\'`', correct: true, explain: 'Индекс сработает по `user_id`, но `created_at` без `status` в середине использоваться как граница поиска не сможет — дерево отфильтрует по префиксу, а условие по дате проверится уже на найденных строках. Выигрыш всё равно большой.' },
    { text: '`WHERE created_at > \'2026-01-01\'`', explain: 'Нет левого префикса — индекс бесполезен для такого условия.' },
  ],
});

export const indexChoiceQuiz = quiz({
  id: 'db-index-choice-quiz',
  level: 'M',
  question: 'Запрос: `WHERE status = \'paid\' AND user_id = 5 ORDER BY created_at DESC LIMIT 20`. Какой индекс подходит лучше всего?',
  options: [
    { text: '`(status, user_id, created_at)`', correct: true, explain: 'Сначала равенства (порядок между ними не критичен), потом колонка сортировки: по префиксу дерево находит нужный участок, а внутри него строки уже лежат в порядке `created_at` — сортировка не нужна, `LIMIT 20` читает 20 строк.' },
    { text: '`(created_at, status, user_id)`', explain: 'Колонка диапазона/сортировки в начале ломает префикс: равенства по `status` и `user_id` придётся проверять уже на каждой строке по дате.' },
    { text: 'Три отдельных индекса по каждой колонке', explain: 'Планировщик возьмёт один (или объединит через bitmap), но сортировку по дате всё равно придётся делать отдельно. Составной индекс решает всё сразу.' },
    { text: '`(user_id)`', explain: 'Лучше, чем ничего, но `status` и сортировка остаются на ручную работу: придётся прочитать все заказы пользователя и отсортировать.' },
  ],
});

export const createIndex = exercise({
  id: 'db-create-index',
  title: '🔧 Индекс: отсортированный массив и бинарный поиск',
  level: 'S',
  starter: `
// createIndex(rows, column) -> индекс по колонке column
//   Строит отсортированную структуру из строк rows (исходный массив не меняется).
//   Порядок: по ключу, при равных ключах — по порядку появления строки (позиции).
//   Строки, где ключ null/undefined, в индекс не попадают.
//   Методы индекса:
//     lookup(v)        -> все строки с ключом === v (по порядку появления), или [].
//     range(lo, hi)    -> строки с lo <= ключ <= hi в порядке (ключ, позиция).
//                         lo или hi могут быть undefined — граница открыта.
//     insert(row)      -> добавляет строку, сохраняя порядок (новая строка — последняя среди равных ключей;
//                         строка с null-ключом игнорируется).
//     comparisons      -> число сравнений ключей, сделанных бинарным поиском в ПОСЛЕДНЕЙ операции.
//   Поиск границ — бинарный (O(log n)), а не перебор массива.
function createIndex(rows, column) {
  return null;
}
`,
  solution: `
function createIndex(rows, column) {
  const entries = [];
  let nextPos = 0;
  let comparisons = 0;

  // первый индекс, где ключ >= key (strict=false) или > key (strict=true)
  function bound(key, strict) {
    let lo = 0;
    let hi = entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      comparisons++;
      const k = entries[mid].key;
      if (strict ? k <= key : k < key) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  for (const row of rows) {
    const key = row[column];
    if (key == null) continue;
    entries.push({ key, pos: nextPos++, row });
  }
  entries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.pos - b.pos));

  return {
    lookup(v) {
      comparisons = 0;
      const from = bound(v, false);
      const out = [];
      for (let i = from; i < entries.length && entries[i].key === v; i++) out.push(entries[i].row);
      return out;
    },
    range(lo, hi) {
      comparisons = 0;
      const from = lo === undefined ? 0 : bound(lo, false);
      const to = hi === undefined ? entries.length : bound(hi, true);
      return entries.slice(from, to).map((e) => e.row);
    },
    insert(row) {
      comparisons = 0;
      const key = row[column];
      if (key == null) return;
      entries.splice(bound(key, true), 0, { key, pos: nextPos++, row });
    },
    get comparisons() {
      return comparisons;
    },
  };
}
`,
  tests: `
const people = [
  { id: 1, age: 30, name: 'Аня' },
  { id: 2, age: 25, name: 'Борис' },
  { id: 3, age: 30, name: 'Вера' },
  { id: 4, age: null, name: 'Призрак' },
  { id: 5, age: 41, name: 'Глеб' },
  { id: 6, age: 25, name: 'Даша' },
];

it('lookup возвращает все строки ключа в порядке появления', () => {
  const idx = createIndex(people, 'age');
  expect(idx.lookup(30).map((r) => r.id)).toEqual([1, 3]);
  expect(idx.lookup(25).map((r) => r.id)).toEqual([2, 6]);
});

it('lookup несуществующего ключа и null — пусто', () => {
  const idx = createIndex(people, 'age');
  expect(idx.lookup(99)).toEqual([]);
  expect(idx.lookup(null)).toEqual([]);
});

it('range: включительно, порядок (ключ, позиция)', () => {
  const idx = createIndex(people, 'age');
  expect(idx.range(25, 30).map((r) => r.id)).toEqual([2, 6, 1, 3]);
  expect(idx.range(26, 40).map((r) => r.id)).toEqual([1, 3]);
});

it('range с открытыми границами', () => {
  const idx = createIndex(people, 'age');
  expect(idx.range(31, undefined).map((r) => r.id)).toEqual([5]);
  expect(idx.range(undefined, 25).map((r) => r.id)).toEqual([2, 6]);
  expect(idx.range(undefined, undefined).map((r) => r.id)).toEqual([2, 6, 1, 3, 5]);
});

it('строки с null-ключом не индексируются', () => {
  const idx = createIndex(people, 'age');
  expect(idx.range(undefined, undefined).some((r) => r.id === 4)).toBe(false);
});

it('insert сохраняет порядок; равные ключи — после существующих', () => {
  const idx = createIndex(people, 'age');
  idx.insert({ id: 7, age: 30, name: 'Егор' });
  idx.insert({ id: 8, age: 10, name: 'Женя' });
  idx.insert({ id: 9, age: null, name: 'Никто' });
  expect(idx.lookup(30).map((r) => r.id)).toEqual([1, 3, 7]);
  expect(idx.range(undefined, 25).map((r) => r.id)).toEqual([8, 2, 6]);
});

it('не меняет исходный массив и работает со строковыми ключами', () => {
  const copy = JSON.stringify(people);
  const byName = createIndex(people, 'name');
  expect(JSON.stringify(people)).toBe(copy);
  expect(byName.range('Б', 'Г').map((r) => r.name)).toEqual(['Борис', 'Вера']);
});

it('пустой вход', () => {
  const idx = createIndex([], 'x');
  expect(idx.lookup(1)).toEqual([]);
  expect(idx.range(0, 10)).toEqual([]);
  idx.insert({ x: 5 });
  expect(idx.lookup(5)).toHaveLength(1);
});

it('поиск бинарный: на 100 000 строк — не больше 20 сравнений', () => {
  const rows = Array.from({ length: 100000 }, (_, i) => ({ id: i, k: (i * 7919) % 100003 }));
  const idx = createIndex(rows, 'k');
  const target = rows[4242].k;
  const found = idx.lookup(target);
  expect(found).toHaveLength(1);
  expect(found[0].id).toBe(4242);
  expect(idx.comparisons).toBeGreaterThan(0);
  expect(idx.comparisons).toBeLessThanOrEqual(20);
  idx.range(1000, 2000);
  expect(idx.comparisons).toBeLessThanOrEqual(40);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Без индекса поиск строки по значению — перебор всей таблицы, O(n). Индекс держит ключи **отсортированными**, поэтому искать можно делением пополам, O(log n): из 100 000 строк — около 17 шагов. B-дерево в СУБД — это та же идея, только узлы-страницы хранят много ключей (сотни), чтобы дерево было низким, а чтение шло блоками диска.' },
      { title: 'Построение', text: 'Каждой строке даём позицию (порядок появления), пропускаем `null`-ключи и сортируем по паре «ключ, позиция». Позиция делает порядок равных ключей предсказуемым.', code: `entries.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.pos - b.pos));` },
      { title: 'Бинарный поиск границы', text: 'Одна функция ищет первое место, где ключ `>= key` (нижняя граница) или `> key` (верхняя). Через неё делается и `lookup` (нижняя граница, затем идём, пока ключ равен), и `range` (две границы), и `insert` (верхняя — новая строка встанет после равных).', code: `if (strict ? k <= key : k < key) lo = mid + 1;\nelse hi = mid;` },
      { title: 'Диапазон и вставка', text: 'Диапазон — это срез между двумя границами, открытая сторона даёт 0 или длину массива. Вставка через `splice` стоит O(n) — у настоящего B-дерева O(log n) за счёт разбиения страниц, но порядок сохраняется так же.' },
    ],
    mistakes: [
      'Использовать `filter`/`find` по массиву: результат верный, но это полный просмотр, а не индекс — тест на число сравнений упадёт.',
      'Сортировать без позиции как второго критерия: порядок равных ключей перестанет совпадать с порядком вставки.',
      'Путать нижнюю и верхнюю границу: `range(25, 30)` должен включать и 25, и 30.',
      'Индексировать `null`: в большинстве СУБД это допустимо, но в нашей модели `null` пропускается, а `lookup(null)` пуст.',
    ],
  },
  hints: [
    'Отсортируйте массив пар `{ key, pos, row }`; сравнивайте сначала `key`, затем `pos`.',
    'Напишите одну функцию бинарного поиска «первый индекс, где ключ >= key (или > key)» и считайте в ней сравнения.',
    '`lookup` — нижняя граница и проход вперёд, пока ключ равен; `range` — срез между двумя границами; `insert` — `splice` по верхней границе.',
  ],
});

export const selectivity = exercise({
  id: 'db-selectivity',
  title: 'Селективность колонки',
  level: 'J',
  starter: `
// selectivity(rows, column) -> число от 0 до 1
//   Селективность = число различных НЕ-NULL значений колонки / число строк.
//   Ближе к 1 — колонка «острее» (индекс по ней отсеивает почти всё), ближе к 0 — почти все значения одинаковы.
//   Пустой массив -> 0.
// bestColumn(rows, columns) -> имя колонки с наибольшей селективностью (при равенстве — первая в списке).
function selectivity(rows, column) {
  return null;
}

function bestColumn(rows, columns) {
  return null;
}
`,
  solution: `
function selectivity(rows, column) {
  if (!rows.length) return 0;
  const distinct = new Set();
  for (const r of rows) if (r[column] != null) distinct.add(r[column]);
  return distinct.size / rows.length;
}

function bestColumn(rows, columns) {
  let best = columns[0];
  let bestValue = -1;
  for (const c of columns) {
    const s = selectivity(rows, c);
    if (s > bestValue) {
      best = c;
      bestValue = s;
    }
  }
  return best;
}
`,
  tests: `
const rows = Array.from({ length: 100 }, (_, i) => ({
  id: i,
  active: i % 2 === 0,
  country: ['ru', 'de', 'fr', 'us'][i % 4],
  nick: i % 10 === 0 ? null : 'u' + i,
}));

it('уникальная колонка — 1', () => {
  expect(selectivity(rows, 'id')).toBe(1);
});

it('булева колонка — почти 0', () => {
  expect(selectivity(rows, 'active')).toBeCloseTo(0.02, 5);
});

it('несколько значений', () => {
  expect(selectivity(rows, 'country')).toBeCloseTo(0.04, 5);
});

it('NULL не считается значением, но строка остаётся в знаменателе', () => {
  expect(selectivity(rows, 'nick')).toBeCloseTo(0.9, 5);
});

it('пустой массив — 0', () => {
  expect(selectivity([], 'id')).toBe(0);
});

it('bestColumn выбирает самую селективную; при равенстве — первую', () => {
  expect(bestColumn(rows, ['active', 'country', 'id'])).toBe('id');
  expect(bestColumn(rows, ['country', 'active'])).toBe('country');
  expect(bestColumn([{ a: 1, b: 2 }], ['b', 'a'])).toBe('b');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Индекс по колонке с двумя значениями (`active`) почти бесполезен: условие `active = true` всё равно оставляет половину таблицы, и проще прочитать её целиком. Индекс окупается, когда условие отсеивает большую часть строк — для этого колонка должна быть **селективной**.' },
      { title: 'Считаем различные значения', text: '`Set` собирает уникальные значения без `null` — в SQL `NULL` не значение, а отсутствие.', code: `for (const r of rows) if (r[column] != null) distinct.add(r[column]);` },
      { title: 'Делим на число строк', text: 'Знаменатель — все строки, в том числе с `NULL`: поэтому колонка с пропусками получает чуть меньшую селективность. Пустая таблица — 0, а не `NaN`.', code: `return distinct.size / rows.length;` },
      { title: 'Лучшая колонка', text: 'Проходим по колонкам и запоминаем максимум; строгое `>` оставляет первую из равных.' },
    ],
    mistakes: [
      'Делить на число различных значений вместо числа строк — получится число больше 1.',
      'Не обработать пустой массив: `0 / 0` даёт `NaN`.',
      'Считать `null` отдельным значением — тест на колонку `nick` покажет расхождение.',
    ],
  },
  hints: [
    'Для уникальных значений удобен `Set`.',
    'Не забудьте особый случай пустого массива.',
  ],
});

export const choosePlan = exercise({
  id: 'db-choose-plan',
  title: 'Выбор индекса: левый префикс',
  level: 'M',
  starter: `
// choosePlan(query, indexes) -> план
//   query:   { eq: ['status', 'user_id'], range: 'created_at' | null }
//            eq — колонки с условиями равенства, range — колонка с условием диапазона (одна, либо null).
//   indexes: [{ name: 'idx_a', columns: ['a', 'b', 'c'] }, ...]
//
//   Сколько колонок индекса можно использовать (левый префикс): идём по columns слева направо;
//     колонка из eq — используем и идём дальше;
//     колонка === range — используем и ОСТАНАВЛИВАЕМСЯ (после диапазона дерево уже не отсортировано по следующей);
//     иначе — останавливаемся.
//   Выбираем индекс, который использует больше всего колонок (при равенстве — первый в списке).
//   Результат:
//     { type: 'Index Scan', index: 'имя', used: ['колонки', 'которые', 'использованы'] }
//     или { type: 'Seq Scan' }, если ни один индекс не использует ни одной колонки.
function choosePlan(query, indexes) {
  return null;
}
`,
  solution: `
function choosePlan(query, indexes) {
  let best = null;
  for (const index of indexes) {
    const used = [];
    for (const column of index.columns) {
      if (query.eq.includes(column)) {
        used.push(column);
      } else if (column === query.range) {
        used.push(column);
        break;
      } else {
        break;
      }
    }
    if (used.length && (!best || used.length > best.used.length)) {
      best = { type: 'Index Scan', index: index.name, used };
    }
  }
  return best || { type: 'Seq Scan' };
}
`,
  tests: `
const indexes = [
  { name: 'i_status', columns: ['status'] },
  { name: 'i_user_created', columns: ['user_id', 'created_at'] },
  { name: 'i_created_user', columns: ['created_at', 'user_id'] },
];

it('равенство + диапазон: подходящий порядок колонок', () => {
  const plan = choosePlan({ eq: ['user_id'], range: 'created_at' }, indexes);
  expect(plan).toEqual({ type: 'Index Scan', index: 'i_user_created', used: ['user_id', 'created_at'] });
});

it('только диапазон по первой колонке индекса', () => {
  const plan = choosePlan({ eq: [], range: 'created_at' }, indexes);
  expect(plan).toEqual({ type: 'Index Scan', index: 'i_created_user', used: ['created_at'] });
});

it('нет подходящей первой колонки — Seq Scan', () => {
  expect(choosePlan({ eq: ['email'], range: null }, indexes)).toEqual({ type: 'Seq Scan' });
  expect(choosePlan({ eq: [], range: null }, indexes)).toEqual({ type: 'Seq Scan' });
});

it('второй колонки без первой недостаточно', () => {
  const plan = choosePlan({ eq: ['created_at'], range: null }, [{ name: 'i', columns: ['user_id', 'created_at'] }]);
  expect(plan).toEqual({ type: 'Seq Scan' });
});

it('колонка в середине пропущена — префикс обрывается', () => {
  const plan = choosePlan({ eq: ['a', 'c'], range: null }, [{ name: 'abc', columns: ['a', 'b', 'c'] }]);
  expect(plan).toEqual({ type: 'Index Scan', index: 'abc', used: ['a'] });
});

it('после диапазона следующие колонки не используются', () => {
  const plan = choosePlan({ eq: ['a', 'c'], range: 'b' }, [{ name: 'abc', columns: ['a', 'b', 'c'] }]);
  expect(plan).toEqual({ type: 'Index Scan', index: 'abc', used: ['a', 'b'] });
});

it('диапазон раньше равенства обрывает префикс', () => {
  const plan = choosePlan({ eq: ['b'], range: 'a' }, [{ name: 'ab', columns: ['a', 'b'] }]);
  expect(plan).toEqual({ type: 'Index Scan', index: 'ab', used: ['a'] });
});

it('побеждает индекс с большим префиксом; при равенстве — первый', () => {
  const idx = [
    { name: 'one', columns: ['a'] },
    { name: 'two', columns: ['a', 'b'] },
    { name: 'also_two', columns: ['b', 'a'] },
  ];
  expect(choosePlan({ eq: ['a', 'b'], range: null }, idx).index).toBe('two');
  expect(choosePlan({ eq: ['a'], range: null }, [idx[0], { name: 'x', columns: ['a', 'z'] }]).index).toBe('one');
});

it('без индексов — Seq Scan', () => {
  expect(choosePlan({ eq: ['a'], range: null }, [])).toEqual({ type: 'Seq Scan' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Составной индекс `(a, b, c)` — это сортировка по `a`, внутри равных `a` — по `b`, и так далее, как в телефонной книге «фамилия, имя». Искать быстро можно только по тому, что идёт с начала: по фамилии — да, по одному имени — нет. Это правило **левого префикса**.' },
      { title: 'Идём по колонкам индекса', text: 'Слева направо: колонка с равенством продолжает префикс, любая другая — обрывает.', code: `if (query.eq.includes(column)) used.push(column);\nelse break;` },
      { title: 'Диапазон — последняя колонка', text: 'После условия-диапазона (`created_at > …`) значения следующей колонки перемешаны между собой, поэтому дерево дальше использовать нельзя. Поэтому в индексе колонки с равенством ставят **перед** колонкой диапазона или сортировки.', code: `} else if (column === query.range) {\n  used.push(column);\n  break;\n}` },
      { title: 'Лучший кандидат', text: 'Выигрывает индекс с самым длинным использованным префиксом; строгое `>` оставляет первый при равенстве. Если никто не подошёл — полный просмотр таблицы.' },
    ],
    mistakes: [
      'Считать, что индекс `(a, b)` помогает запросу только по `b` — без левого префикса дерево не используется.',
      'Продолжать после колонки диапазона: колонки правее неё можно только проверять на найденных строках.',
      'Возвращать индекс с пустым `used` вместо `Seq Scan`.',
      'Смотреть на порядок колонок в запросе: важен порядок в индексе, а не в `WHERE`.',
    ],
  },
  hints: [
    'Для каждого индекса соберите массив `used` — идите по `index.columns` и остановитесь на первой неподходящей колонке.',
    'Колонку диапазона добавьте в `used`, но сразу завершите обход.',
    'Сравнивайте индексы по `used.length`; пустой `used` — это не кандидат.',
  ],
});

export const parsePlan = exercise({
  id: 'db-parse-plan',
  title: 'Читаем EXPLAIN',
  level: 'M',
  starter: `
// parsePlan(text) -> массив узлов-сканов в порядке появления в тексте
//   Это вывод EXPLAIN (как в PostgreSQL). Интересны только строки со сканами таблиц:
//     Seq Scan on orders o  (cost=0.00..30.00 rows=1000 width=40)
//     Index Scan using users_email_idx on users u  (cost=0.29..8.30 rows=1 width=36)
//     Index Only Scan using ...   |   Bitmap Heap Scan on ...
//   Префикс "->" и отступы игнорируются; алиас таблицы (o, u) необязателен. Остальные строки пропускаем.
//   Узел: { node, table, index, startupCost, totalCost, rows }
//     node — 'Seq Scan' | 'Index Scan' | 'Index Only Scan' | 'Bitmap Heap Scan';
//     index — имя индекса или null (если "using" нет); стоимость и rows — числа.
// fullScans(nodes, minRows) -> имена таблиц, где был Seq Scan с rows >= minRows (в порядке появления)
function parsePlan(text) {
  return null;
}

function fullScans(nodes, minRows) {
  return null;
}
`,
  solution: `
function parsePlan(text) {
  const re = /(Seq Scan|Index Only Scan|Index Scan|Bitmap Heap Scan)(?: using (\\w+))? on (\\w+)(?: \\w+)?\\s+\\(cost=([\\d.]+)\\.\\.([\\d.]+) rows=(\\d+)/;
  const nodes = [];
  for (const line of text.split('\\n')) {
    const m = line.match(re);
    if (!m) continue;
    nodes.push({
      node: m[1],
      table: m[3],
      index: m[2] ?? null,
      startupCost: Number(m[4]),
      totalCost: Number(m[5]),
      rows: Number(m[6]),
    });
  }
  return nodes;
}

function fullScans(nodes, minRows) {
  return nodes.filter((n) => n.node === 'Seq Scan' && n.rows >= minRows).map((n) => n.table);
}
`,
  tests: `
const plan = [
  'Hash Join  (cost=12.50..45.20 rows=100 width=72)',
  '  Hash Cond: (o.user_id = u.id)',
  '  ->  Seq Scan on orders o  (cost=0.00..30.00 rows=1000 width=40)',
  "        Filter: (status = 'paid'::text)",
  '  ->  Hash  (cost=8.30..8.30 rows=1 width=36)',
  '        ->  Index Scan using users_email_idx on users u  (cost=0.29..8.30 rows=1 width=36)',
  "              Index Cond: (email = 'a@b.c'::text)",
].join('\\n');

it('находит только строки со сканами таблиц', () => {
  const nodes = parsePlan(plan);
  expect(nodes.map((n) => n.node)).toEqual(['Seq Scan', 'Index Scan']);
});

it('разбирает таблицу, индекс, стоимость и число строк', () => {
  const [seq, idx] = parsePlan(plan);
  expect(seq).toEqual({ node: 'Seq Scan', table: 'orders', index: null, startupCost: 0, totalCost: 30, rows: 1000 });
  expect(idx).toEqual({ node: 'Index Scan', table: 'users', index: 'users_email_idx', startupCost: 0.29, totalCost: 8.3, rows: 1 });
});

it('без алиаса и с другими видами сканов', () => {
  const text = [
    'Index Only Scan using orders_pkey on orders  (cost=0.42..4.44 rows=1 width=4)',
    'Bitmap Heap Scan on logs  (cost=4.30..12.80 rows=20 width=8)',
  ].join('\\n');
  const nodes = parsePlan(text);
  expect(nodes.map((n) => [n.node, n.table, n.index])).toEqual([
    ['Index Only Scan', 'orders', 'orders_pkey'],
    ['Bitmap Heap Scan', 'logs', null],
  ]);
});

it('в плане без сканов — пустой массив', () => {
  expect(parsePlan('Result  (cost=0.00..0.01 rows=1 width=4)')).toEqual([]);
  expect(parsePlan('')).toEqual([]);
});

it('fullScans: только Seq Scan на больших таблицах', () => {
  const nodes = parsePlan(plan);
  expect(fullScans(nodes, 100)).toEqual(['orders']);
  expect(fullScans(nodes, 5000)).toEqual([]);
  expect(fullScans([], 1)).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`EXPLAIN` показывает, как СУБД собирается выполнять запрос: какие таблицы читает полным просмотром (`Seq Scan`), какие индексы использует, какова оценка стоимости и числа строк. Первое, что делают с медленным запросом, — смотрят `EXPLAIN (ANALYZE)` и ищут `Seq Scan` по большой таблице.' },
      { title: 'Формат строки узла', text: 'Узел — `Тип [using индекс] on таблица [алиас]  (cost=старт..итог rows=N width=W)`. Строки с условиями (`Filter`, `Index Cond`) и с другими операциями (`Hash Join`) нам не нужны. Регулярка с необязательными группами берёт всё одним выражением.', code: `/(Seq Scan|Index Only Scan|Index Scan|Bitmap Heap Scan)(?: using (\\w+))? on (\\w+)(?: \\w+)?\\s+\\(cost=…/` },
      { title: 'Числа и null', text: '`cost` и `rows` приводим к числам. Отсутствующая группа `using` даёт `undefined`, а в узле ожидается `null`.', code: `index: m[2] ?? null,\nrows: Number(m[6]),` },
      { title: 'Поиск проблем', text: '`fullScans` отбирает `Seq Scan` с большим `rows`: маленькую таблицу читать целиком нормально, а вот 100 000 строк ради одной — повод для индекса.' },
    ],
    mistakes: [
      'Искать по подстроке `Scan`: строка `Index Scan` не должна считаться `Seq Scan`, а `Index Only Scan` — отдельный вид.',
      'Оставить числа строками: `"30.00" >= 100` сработает неожиданно, а сравнение с `toEqual` не пройдёт.',
      'Не учесть узел без `using` и без алиаса.',
      'Вычёркивать `Seq Scan` как «всегда плохо»: на маленьких таблицах и при выборке большей части строк он быстрее индекса.',
    ],
  },
  hints: [
    'Обработайте текст построчно и применяйте одну регулярку с необязательными группами для `using` и алиаса.',
    'Приведите `cost` и `rows` к числам через `Number`.',
    'Для `fullScans` достаточно `filter` + `map` по готовым узлам.',
  ],
});
