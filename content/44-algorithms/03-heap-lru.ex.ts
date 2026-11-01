import { exercise, quiz } from '../../src/data/types';

export const heapQuiz = quiz({
  id: 'algo-heap-quiz',
  level: 'M',
  question:
    'Планировщику нужно много раз подряд: добавить задачу с приоритетом и достать самую срочную. Какая структура даёт лучшую цену обеих операций?',
  options: [
    { text: 'Бинарная куча: добавление и извлечение O(log n)', correct: true, explain: 'Куча не хранит полный порядок, только «родитель не больше детей». Этого хватает, чтобы минимум всегда был сверху, а поддержка порядка стоит высоту дерева — log n.' },
    { text: 'Массив с `sort` после каждого добавления', explain: 'Сортировка стоит O(n log n) на каждое добавление — сразу тормозит на тысячах задач. Полный порядок нам не нужен, нужен только минимум.' },
    { text: 'Неотсортированный массив: добавление O(1), поиск минимума O(n)', explain: 'Достать самую срочную задачу — линейный проход. На очереди из 100 000 задач это 100 000 сравнений на каждое извлечение.' },
    { text: 'Отсортированный массив с вставкой через `splice`', explain: 'Найти место можно бинарным поиском, но `splice` сдвигает хвост — O(n). Достать минимум дёшево, а вот добавлять дорого.' },
  ],
});

export const lruQuiz = quiz({
  id: 'algo-lru-quiz',
  level: 'M',
  question: 'Почему LRU-кэш удобно строить на `Map`, а не на обычном объекте?',
  options: [
    { text: '`Map` помнит порядок вставки, а `delete` + `set` переносит ключ в конец за O(1)', correct: true, explain: 'Самый старый ключ всегда первый в `map.keys()`, самый свежий — последний. Больше ничего хранить не нужно.' },
    { text: 'В `Map` нет ограничения на размер, а в объекте оно есть', explain: 'Ограничение размера задаёт сам кэш (capacity), это не свойство структуры.' },
    { text: '`Map` автоматически удаляет давно не используемые ключи', explain: 'Нет: `Map` держит всё, что в него положили. Вытеснение — это код кэша. Автоматически чистит только `WeakMap` — по сборщику мусора, а не по давности.' },
    { text: 'У объекта нет метода `delete`', explain: 'Оператор `delete` у объекта есть. Проблема в другом: у объекта порядок числовых ключей особый, а ключами могут быть только строки и символы.' },
  ],
});

export const isMinHeap = exercise({
  id: 'algo-is-min-heap',
  title: 'Куча в массиве: индексы родителя и детей',
  level: 'J',
  starter: `
// Бинарная куча хранится в обычном массиве, без указателей. Для узла с индексом i:
//   родитель — floor((i - 1) / 2), дети — 2i + 1 и 2i + 2.
// parent(i) — индекс родителя (для корня i = 0 вернуть -1).
// children(i, n) — индексы детей, которые существуют в куче размера n (0, 1 или 2 числа).
// isMinHeap(arr) — true, если каждый родитель не больше своих детей.
function parent(i) {
  return null;
}

function children(i, n) {
  return null;
}

function isMinHeap(arr) {
  return false;
}
`,
  solution: `
function parent(i) {
  return i === 0 ? -1 : Math.floor((i - 1) / 2);
}

function children(i, n) {
  return [2 * i + 1, 2 * i + 2].filter((c) => c < n);
}

function isMinHeap(arr) {
  for (let i = 1; i < arr.length; i++) {
    if (arr[parent(i)] > arr[i]) return false;
  }
  return true;
}
`,
  tests: `
it('parent', () => {
  expect(parent(0)).toBe(-1);
  expect(parent(1)).toBe(0);
  expect(parent(2)).toBe(0);
  expect(parent(5)).toBe(2);
  expect(parent(6)).toBe(2);
});

it('children учитывает размер кучи', () => {
  expect(children(0, 7)).toEqual([1, 2]);
  expect(children(2, 7)).toEqual([5, 6]);
  expect(children(2, 6)).toEqual([5]);
  expect(children(3, 7)).toEqual([]);
});

it('isMinHeap: корректные кучи', () => {
  expect(isMinHeap([])).toBe(true);
  expect(isMinHeap([5])).toBe(true);
  expect(isMinHeap([1, 3, 2, 7, 4, 5, 9])).toBe(true);
  expect(isMinHeap([2, 2, 2])).toBe(true);
});

it('isMinHeap: нарушение порядка', () => {
  expect(isMinHeap([3, 1, 2])).toBe(false);
  expect(isMinHeap([1, 3, 2, 7, 4, 5, 0])).toBe(false);
});

it('отсортированный массив — тоже куча, обратный — нет', () => {
  expect(isMinHeap([1, 2, 3, 4, 5, 6, 7])).toBe(true);
  expect(isMinHeap([7, 6, 5, 4, 3, 2, 1])).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Дерево без указателей', text: 'Полное бинарное дерево можно уложить в массив по уровням: корень, его дети, их дети. Тогда связи не хранятся, а вычисляются арифметикой. Поэтому куча быстрая и занимает ровно столько памяти, сколько элементов.' },
      { title: 'Индексы', text: 'У узла `i` дети `2i + 1` и `2i + 2`, родитель — `floor((i - 1) / 2)`. Проверьте на корне: дети 1 и 2, и оба возвращают его как родителя.', code: `const parent = (i) => Math.floor((i - 1) / 2);` },
      { title: 'Свойство кучи', text: 'Достаточно проверить каждого не-корня против его родителя. Полный порядок не требуется — это и делает кучу дешёвой в поддержке.', code: `for (let i = 1; i < arr.length; i++) {\n  if (arr[parent(i)] > arr[i]) return false;\n}` },
    ],
    mistakes: [
      'Считать, что куча отсортирована: `[1, 3, 2]` — корректная куча, но не отсортированный массив.',
      'Забыть проверку `c < n` у `children`: без неё у листьев «появляются» дети за пределами массива.',
      'Путать индексацию с нуля и с единицы: в формулах с единицы дети `2i` и `2i + 1`.',
    ],
  },
  hints: [
    'Корень — индекс 0; для остальных родитель считается по формуле с `Math.floor`.',
    '`children`: возьми оба кандидата и оставь те, что меньше `n`.',
    'В `isMinHeap` не нужно смотреть на детей: достаточно сравнить каждый элемент со своим родителем.',
  ],
});

export const minHeap = exercise({
  id: 'algo-min-heap',
  title: '🔧 Своя куча: MinHeap',
  level: 'S',
  starter: `
// MinHeap(compare) — бинарная куча в массиве. compare(a, b) < 0, если a должен выйти раньше b
// (по умолчанию числа по возрастанию).
//   push(x)  — добавить за O(log n);
//   pop()    — убрать и вернуть минимальный элемент (undefined, если куча пуста) за O(log n);
//   peek()   — посмотреть минимум, не убирая;
//   size     — геттер: число элементов.
class MinHeap {
  constructor(compare = (a, b) => a - b) {
    this.compare = compare;
    this.items = [];
  }
  get size() {
    return 0;
  }
  push(x) {}
  pop() {
    return null;
  }
  peek() {
    return null;
  }
}
`,
  solution: `
class MinHeap {
  constructor(compare = (a, b) => a - b) {
    this.compare = compare;
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  peek() {
    return this.items[0];
  }
  push(x) {
    const a = this.items;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.compare(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    if (a.length === 0) return undefined;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.compare(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.compare(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}
`,
  tests: `
it('pop отдаёт элементы по возрастанию', () => {
  const h = new MinHeap();
  [5, 3, 8, 1, 9, 2, 7].forEach((x) => h.push(x));
  expect(h.size).toBe(7);
  const out = [];
  while (h.size) out.push(h.pop());
  expect(out).toEqual([1, 2, 3, 5, 7, 8, 9]);
});

it('peek не убирает элемент, пустая куча возвращает undefined', () => {
  const h = new MinHeap();
  expect(h.pop()).toBeUndefined();
  expect(h.peek()).toBeUndefined();
  h.push(4);
  h.push(2);
  expect(h.peek()).toBe(2);
  expect(h.size).toBe(2);
});

it('свой компаратор: максимум наверху и объекты по полю', () => {
  const max = new MinHeap((a, b) => b - a);
  [3, 9, 1].forEach((x) => max.push(x));
  expect(max.pop()).toBe(9);
  const byAge = new MinHeap((a, b) => a.age - b.age);
  byAge.push({ name: 'Анна', age: 30 });
  byAge.push({ name: 'Борис', age: 20 });
  expect(byAge.pop().name).toBe('Борис');
});

it('смешанные push и pop дают тот же результат, что и сортировка', () => {
  const h = new MinHeap();
  const data = Array.from({ length: 500 }, (_, i) => (i * 7919) % 1009);
  const out = [];
  data.forEach((x, i) => {
    h.push(x);
    if (i % 3 === 2) out.push(h.pop());
  });
  while (h.size) out.push(h.pop());
  expect(out).toHaveLength(500);
  expect(out.slice().sort((a, b) => a - b)).toEqual(data.slice().sort((a, b) => a - b));
  const tail = out.slice(166);
  expect(tail).toEqual(tail.slice().sort((a, b) => a - b));
});

it('число сравнений растёт как n log n, а не как n²', () => {
  let calls = 0;
  const h = new MinHeap((a, b) => {
    calls++;
    return a - b;
  });
  const n = 8000;
  for (let i = 0; i < n; i++) h.push((i * 7919) % 10007);
  let prev = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = h.pop();
    expect(x).toBeGreaterThanOrEqual(prev);
    prev = x;
  }
  expect(calls).toBeLessThan(n * 13 * 2 + n * 3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что обещает куча', text: 'Минимум всегда в корне (`items[0]`), а любой родитель не больше детей. Полный порядок не поддерживается, поэтому и вставка, и извлечение стоят высоту дерева — около `log2(n)` шагов.' },
      { title: 'push: всплытие', text: 'Кладём элемент в конец и пока он меньше родителя — меняем их местами. Остановились, когда родитель не больше или дошли до корня.', code: `while (i > 0) {\n  const p = (i - 1) >> 1;\n  if (this.compare(a[i], a[p]) >= 0) break;\n  [a[i], a[p]] = [a[p], a[i]];\n  i = p;\n}` },
      { title: 'pop: погружение', text: 'Корень отдаём, на его место ставим последний элемент (массив сжимается без сдвигов) и «топим»: меняем с меньшим из детей, пока он больше хотя бы одного ребёнка.', code: `let m = i;\nif (l < a.length && this.compare(a[l], a[m]) < 0) m = l;\nif (r < a.length && this.compare(a[r], a[m]) < 0) m = r;\nif (m === i) break;` },
      { title: 'Граничные случаи', text: 'Пустая куча возвращает `undefined`. Если после `pop()` массив опустел, ставить `last` в корень нельзя — иначе вернётся «призрак».' },
    ],
    mistakes: [
      'Реализовать `pop` через `sort()` или поиск минимума по массиву: тест на число сравнений это поймает.',
      'Погружать, сравнивая только с левым ребёнком: правый может быть меньше.',
      'Использовать `shift()` для удаления корня: сдвиг массива — O(n).',
      'Забыть про случай единственного элемента: после `a.pop()` массив пуст, и подставлять `last` не надо.',
    ],
  },
  hints: [
    '`push`: добавь в конец массива и поднимай, пока элемент меньше родителя `(i - 1) >> 1`.',
    '`pop`: сохрани `a[0]`, вынь последний элемент, поставь его в начало и опускай.',
    'При опускании выбери меньшего из двух детей (проверь, что они существуют: индекс < длины).',
  ],
});

export const lruCache = exercise({
  id: 'algo-lru-cache',
  title: '🔧 LRU-кэш на Map',
  level: 'M',
  starter: `
// lruCache(capacity, onEvict?) — кэш, который хранит не больше capacity записей и при переполнении
// выбрасывает ту, к которой дольше всего не обращались (Least Recently Used).
//   get(key)       — значение или undefined; чтение делает запись «свежей»;
//   set(key, v)    — записать (новая или существующая — в любом случае «свежая»);
//                    при переполнении удалить самую старую запись и вызвать onEvict(key, value);
//   has(key)       — есть ли ключ, НЕ меняя свежесть;
//   size           — геттер: число записей.
// Все операции O(1).
function lruCache(capacity, onEvict) {
  return {
    get(key) {},
    set(key, value) {},
    has(key) {
      return false;
    },
    get size() {
      return -1;
    },
  };
}
`,
  solution: `
function lruCache(capacity, onEvict) {
  const map = new Map();
  return {
    get(key) {
      if (!map.has(key)) return undefined;
      const value = map.get(key);
      map.delete(key);
      map.set(key, value);
      return value;
    },
    set(key, value) {
      if (capacity <= 0) return;
      if (map.has(key)) map.delete(key);
      map.set(key, value);
      if (map.size > capacity) {
        const oldest = map.keys().next().value;
        const oldValue = map.get(oldest);
        map.delete(oldest);
        if (onEvict) onEvict(oldest, oldValue);
      }
    },
    has(key) {
      return map.has(key);
    },
    get size() {
      return map.size;
    },
  };
}
`,
  tests: `
it('хранит и отдаёт значения', () => {
  const c = lruCache(2);
  c.set('a', 1);
  c.set('b', 2);
  expect(c.get('a')).toBe(1);
  expect(c.get('b')).toBe(2);
  expect(c.get('x')).toBeUndefined();
  expect(c.size).toBe(2);
});

it('вытесняет самую давнюю запись', () => {
  const c = lruCache(2);
  c.set('a', 1);
  c.set('b', 2);
  c.set('c', 3);
  expect(c.has('a')).toBe(false);
  expect(c.has('b')).toBe(true);
  expect(c.has('c')).toBe(true);
  expect(c.size).toBe(2);
});

it('get обновляет свежесть', () => {
  const c = lruCache(2);
  c.set('a', 1);
  c.set('b', 2);
  c.get('a');
  c.set('c', 3);
  expect(c.has('a')).toBe(true);
  expect(c.has('b')).toBe(false);
});

it('повторный set обновляет значение и свежесть, не вытесняя лишнего', () => {
  const evicted = [];
  const c = lruCache(2, (k, v) => evicted.push([k, v]));
  c.set('a', 1);
  c.set('b', 2);
  c.set('a', 10);
  expect(evicted).toEqual([]);
  expect(c.get('a')).toBe(10);
  c.set('c', 3);
  expect(evicted).toEqual([['b', 2]]);
});

it('has не меняет свежесть', () => {
  const c = lruCache(2);
  c.set('a', 1);
  c.set('b', 2);
  c.has('a');
  c.set('c', 3);
  expect(c.has('a')).toBe(false);
});

it('значения undefined и falsy не теряются', () => {
  const c = lruCache(2);
  c.set('zero', 0);
  expect(c.get('zero')).toBe(0);
  expect(c.has('zero')).toBe(true);
});

it('ёмкость 0 ничего не хранит', () => {
  const c = lruCache(0);
  c.set('a', 1);
  expect(c.size).toBe(0);
  expect(c.get('a')).toBeUndefined();
});

it('большая нагрузка укладывается в ёмкость', () => {
  const c = lruCache(100);
  for (let i = 0; i < 20000; i++) c.set(i, i);
  expect(c.size).toBe(100);
  expect(c.has(19999)).toBe(true);
  expect(c.has(19899)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое «давность»', text: 'Нужен порядок записей от самой старой к самой свежей и возможность быстро перенести запись в конец при обращении. Список с поиском по ключу дал бы O(n); хэш-таблица + двусвязный список — O(1), но `Map` уже сделал это за нас: он хранит ключи в порядке вставки.' },
      { title: 'Свежесть: delete + set', text: 'Чтобы «освежить» ключ, удаляем его и вставляем заново — он оказывается последним. Это и есть весь LRU-алгоритм.', code: `const value = map.get(key);\nmap.delete(key);\nmap.set(key, value);` },
      { title: 'Вытеснение', text: 'Самый старый ключ — первый в итераторе. Не нужно сканировать всё: `map.keys().next().value` отдаёт его за O(1).', code: `if (map.size > capacity) {\n  const oldest = map.keys().next().value;\n  ...\n}` },
      { title: 'Тонкости', text: 'Проверять наличие надо через `map.has`, а не по значению: в кэше могут лежать `0`, `\'\'` и `undefined`. `has` не должен менять порядок — это просто проверка.' },
    ],
    mistakes: [
      'Проверять `if (!map.get(key))`: значения `0` и пустая строка выглядят как «нет в кэше».',
      'Не удалять ключ перед повторным `set`: `Map` оставит его на старом месте, и «свежим» он не станет.',
      'Вытеснять до вставки нового ключа при обновлении существующего: кэш теряет лишнюю запись.',
      'Хранить порядок в массиве и искать через `indexOf`/`splice`: каждая операция становится O(n).',
    ],
  },
  hints: [
    'Заведи `const map = new Map()` — порядок вставки уже у тебя.',
    '`get`: если ключ есть — достань значение, `delete`, затем снова `set`.',
    '`set`: если ключ уже есть — сначала `delete`; после вставки, если `map.size > capacity`, удали `map.keys().next().value`.',
  ],
});

export const scheduler = exercise({
  id: 'algo-priority-scheduler',
  title: 'Планировщик задач с приоритетами',
  level: 'S',
  starter: `
// createScheduler() — очередь задач. Меньшее число priority = задача срочнее.
//   add(task, priority) — добавить задачу;
//   next()              — убрать и вернуть самую срочную задачу (undefined, если очередь пуста);
//   size                — геттер: сколько задач ждёт.
// Задачи с одинаковым приоритетом выходят в порядке добавления (FIFO).
// Ниже готовая куча: использовать её нельзя «как есть» — подумай, чего ей не хватает для FIFO.
class MinHeap {
  constructor(compare) {
    this.compare = compare;
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(x) {
    const a = this.items;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.compare(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    if (a.length === 0) return undefined;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.compare(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.compare(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

function createScheduler() {
  return {
    add(task, priority) {},
    next() {
      return null;
    },
    get size() {
      return -1;
    },
  };
}
`,
  solution: `
class MinHeap {
  constructor(compare) {
    this.compare = compare;
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(x) {
    const a = this.items;
    a.push(x);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (this.compare(a[i], a[p]) >= 0) break;
      [a[i], a[p]] = [a[p], a[i]];
      i = p;
    }
  }
  pop() {
    const a = this.items;
    if (a.length === 0) return undefined;
    const top = a[0];
    const last = a.pop();
    if (a.length > 0) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && this.compare(a[l], a[m]) < 0) m = l;
        if (r < a.length && this.compare(a[r], a[m]) < 0) m = r;
        if (m === i) break;
        [a[i], a[m]] = [a[m], a[i]];
        i = m;
      }
    }
    return top;
  }
}

function createScheduler() {
  let seq = 0;
  const heap = new MinHeap((a, b) => a.priority - b.priority || a.seq - b.seq);
  return {
    add(task, priority) {
      heap.push({ task, priority, seq: seq++ });
    },
    next() {
      const entry = heap.pop();
      return entry ? entry.task : undefined;
    },
    get size() {
      return heap.size;
    },
  };
}
`,
  tests: `
it('срочные задачи выходят первыми', () => {
  const s = createScheduler();
  s.add('отчёт', 3);
  s.add('авария', 1);
  s.add('письмо', 2);
  expect(s.next()).toBe('авария');
  expect(s.next()).toBe('письмо');
  expect(s.next()).toBe('отчёт');
  expect(s.next()).toBeUndefined();
});

it('одинаковый приоритет — порядок добавления', () => {
  const s = createScheduler();
  for (let i = 0; i < 50; i++) s.add('t' + i, 5);
  const out = [];
  while (s.size) out.push(s.next());
  expect(out).toEqual(Array.from({ length: 50 }, (_, i) => 't' + i));
});

it('FIFO внутри приоритета при смешанных добавлениях', () => {
  const s = createScheduler();
  s.add('a1', 2);
  s.add('b1', 1);
  s.add('a2', 2);
  s.add('b2', 1);
  s.add('a3', 2);
  expect([s.next(), s.next(), s.next(), s.next(), s.next()]).toEqual(['b1', 'b2', 'a1', 'a2', 'a3']);
});

it('новая срочная задача обгоняет ожидающие', () => {
  const s = createScheduler();
  s.add('фон', 9);
  expect(s.next()).toBe('фон');
  s.add('фон2', 9);
  s.add('срочно', 0);
  expect(s.next()).toBe('срочно');
  expect(s.size).toBe(1);
});

it('задачи могут быть любыми значениями, в том числе функциями и 0', () => {
  const s = createScheduler();
  const fn = () => 42;
  s.add(fn, 1);
  s.add(0, 2);
  expect(s.next()).toBe(fn);
  expect(s.next()).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно от очереди', text: 'Добавлять в произвольном порядке, а доставать самое срочное. Это приоритетная очередь, и бинарная куча — её стандартная реализация: обе операции O(log n).' },
      { title: 'Куча нестабильна', text: 'Если сравнивать только приоритет, то задачи с равным приоритетом выйдут в произвольном порядке: куча меняет элементы местами и порядок добавления не помнит. Для планировщика это баг: письма одного уровня должны идти по очереди.' },
      { title: 'Порядковый номер как второй ключ', text: 'Каждой задаче даём возрастающий номер `seq`. Сравниваем сначала приоритет, при равенстве — номер. Теперь все пары различимы, и порядок однозначен.', code: `new MinHeap((a, b) => a.priority - b.priority || a.seq - b.seq)` },
      { title: 'Наружу — только задача', text: 'Внутри хранится запись `{ task, priority, seq }`, а `next()` возвращает `entry.task`. Проверка `entry ?` вместо `task ?` важна: сама задача может быть `0`.', code: `const entry = heap.pop();\nreturn entry ? entry.task : undefined;` },
    ],
    mistakes: [
      'Сравнивать только `priority`: тест на FIFO упадёт или будет мигать, порядок равных зависит от структуры кучи.',
      'Использовать `Date.now()` вместо счётчика: в одну миллисекунду добавляется много задач.',
      'Возвращать `heap.pop()` целиком: наружу уйдёт служебная запись, а не задача.',
      'Проверять `if (task)` вместо наличия записи: задача `0` или пустая строка будет потеряна.',
    ],
  },
  hints: [
    'Внутри кучи храни объект `{ task, priority, seq }`.',
    'Компаратор: `a.priority - b.priority || a.seq - b.seq`.',
    'Счётчик `seq` — обычная переменная в замыкании, `seq++` при каждом `add`.',
  ],
});
