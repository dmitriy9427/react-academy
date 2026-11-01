import { exercise, quiz } from '../../src/data/types';

export const bigOQuiz = quiz({
  id: 'algo-bigo-filter-includes',
  level: 'M',
  question: 'Список из n товаров фильтруется по m выбранным id. Какая сложность и как её улучшить?',
  code: `function selected(items, ids) {
  return items.filter((item) => ids.includes(item.id));
}`,
  options: [
    { text: 'O(n·m); заранее собрать ids в Set и проверять через has — станет O(n + m)', correct: true, explain: '`includes` обходит массив ids для каждого товара. Set проверяет принадлежность за O(1) в среднем, а сборка Set стоит O(m).' },
    { text: 'O(n); `includes` — одна операция', explain: '`includes` внутри — это тоже цикл по ids; вложенные циклы перемножаются.' },
    { text: 'O(n²), и лучше уже не сделать', explain: 'Вторая величина — m, а не n, и она убирается через Set.' },
    { text: 'O(log n), потому что `filter` быстрый', explain: 'Логарифм бывает при делении пополам (бинарный поиск); `filter` проходит каждый элемент.' },
  ],
});

export const twoSum = exercise({
  id: 'algo-two-sum',
  title: 'Два числа с заданной суммой за один проход',
  level: 'J',
  starter: `
// twoSum(nums, target) — найди два РАЗНЫХ индекса i < j, для которых nums[i] + nums[j] === target.
// Верни [i, j] с наименьшим j (при равных j — любой подходящий i), либо null, если пары нет.
// Решение должно читать массив один раз (O(n)): тест считает чтения элементов массива.
function twoSum(nums, target) {
  return null;
}
`,
  solution: `
function twoSum(nums, target) {
  const seen = new Map(); // значение -> индекс
  for (let j = 0; j < nums.length; j++) {
    const need = target - nums[j];
    if (seen.has(need)) return [seen.get(need), j];
    if (!seen.has(nums[j])) seen.set(nums[j], j);
  }
  return null;
}
`,
  tests: `
it('находит пару', () => {
  expect(twoSum([2, 7, 11, 15], 9)).toEqual([0, 1]);
  expect(twoSum([3, 2, 4], 6)).toEqual([1, 2]);
});

it('одинаковые значения — разные индексы', () => {
  expect(twoSum([3, 3], 6)).toEqual([0, 1]);
});

it('один и тот же элемент дважды использовать нельзя', () => {
  expect(twoSum([3], 6)).toBeNull();
  expect(twoSum([3, 2], 6)).toBeNull();
});

it('пары нет — null; отрицательные числа работают', () => {
  expect(twoSum([1, 2, 3], 100)).toBeNull();
  expect(twoSum([-4, 10, 4], 0)).toEqual([0, 2]);
});

it('читает массив за один проход (считаем обращения по индексу)', () => {
  const data = Array.from({ length: 2000 }, (_, i) => i * 2);
  let reads = 0;
  const spy = new Proxy(data, {
    get(target, key) {
      if (typeof key === 'string' && /^\\d+$/.test(key)) reads++;
      return target[key];
    },
  });
  expect(twoSum(spy, 1)).toBeNull();
  expect(reads).toBeLessThan(data.length * 4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Очевидное решение', text: 'Два вложенных цикла: для каждого элемента ищем второй. Это O(n²): на 2000 элементов — миллионы операций. Вопрос «какой элемент мне нужен?» повторяется, и на него можно отвечать быстрее.' },
      { title: 'Что запоминать', text: 'Для текущего `nums[j]` нужен партнёр `target - nums[j]`. Если он уже встречался, мы знаем его индекс. Значит, храним `значение → индекс` в `Map`.', code: `const need = target - nums[j];
if (seen.has(need)) return [seen.get(need), j];` },
      { title: 'Порядок важен', text: 'Сначала ищем партнёра, и только потом кладём текущий элемент в `Map`. Иначе `[3]` с target 6 найдёт сам себя.' },
      { title: 'Цена', text: 'Один проход и O(1) на операцию Map: время O(n), память O(n). Мы поменяли память на время — типичный размен в алгоритмах.' },
    ],
    mistakes: [
      'Положить элемент в Map до проверки: элемент соединится сам с собой.',
      'Искать партнёра через `indexOf`/`includes` внутри цикла — это снова O(n²).',
      'Перезаписывать индекс при дубликатах: тогда [3, 3] потеряет первый индекс.',
    ],
  },
  hints: [
    'Для каждого элемента спроси: «видел ли я уже число target − текущее?»',
    'Используй Map «значение → индекс». Заполняй его по ходу прохода.',
    'Сначала проверка партнёра, потом запись текущего значения.',
  ],
});

export const minStack = exercise({
  id: 'algo-min-stack',
  title: '🔧 Стек с минимумом за O(1)',
  level: 'S',
  starter: `
// createMinStack() — стек, где push, pop, peek и min работают за O(1).
//   push(x) — положить; pop() — снять и вернуть верхний (на пустом стеке undefined);
//   peek() — посмотреть верхний, не снимая (на пустом undefined);
//   min() — наименьший элемент среди тех, что сейчас в стеке (на пустом undefined);
//   size() — сколько элементов.
// Нельзя искать минимум обходом: подсказка — храни вместе с элементом минимум "на этот момент".
function createMinStack() {
  return {
    push(x) {},
    pop() {},
    peek() {},
    min() {},
    size() {
      return 0;
    },
  };
}
`,
  solution: `
function createMinStack() {
  const items = [];
  const mins = [];
  return {
    push(x) {
      items.push(x);
      mins.push(mins.length === 0 ? x : Math.min(x, mins[mins.length - 1]));
    },
    pop() {
      mins.pop();
      return items.pop();
    },
    peek() {
      return items[items.length - 1];
    },
    min() {
      return mins[mins.length - 1];
    },
    size() {
      return items.length;
    },
  };
}
`,
  tests: `
it('обычный стек: LIFO, peek, size', () => {
  const s = createMinStack();
  s.push(5);
  s.push(7);
  expect(s.peek()).toBe(7);
  expect(s.size()).toBe(2);
  expect(s.pop()).toBe(7);
  expect(s.pop()).toBe(5);
  expect(s.size()).toBe(0);
});

it('пустой стек возвращает undefined', () => {
  const s = createMinStack();
  expect(s.pop()).toBeUndefined();
  expect(s.peek()).toBeUndefined();
  expect(s.min()).toBeUndefined();
});

it('min следует за состоянием стека, в том числе после pop', () => {
  const s = createMinStack();
  s.push(5);
  expect(s.min()).toBe(5);
  s.push(2);
  s.push(8);
  expect(s.min()).toBe(2);
  s.push(2);
  s.pop();
  expect(s.min()).toBe(2);
  s.pop();
  s.pop();
  expect(s.min()).toBe(5);
});

it('повторяющиеся минимумы не теряются', () => {
  const s = createMinStack();
  [3, 1, 1, 4].forEach((x) => s.push(x));
  s.pop();
  s.pop();
  expect(s.min()).toBe(1);
  s.pop();
  expect(s.min()).toBe(3);
});

it('большой объём с min на каждом шаге', () => {
  const s = createMinStack();
  let acc = 0;
  for (let i = 0; i < 50000; i++) {
    s.push((i * 7919) % 10007);
    acc += s.min();
  }
  expect(s.size()).toBe(50000);
  expect(acc).toBeGreaterThanOrEqual(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Где это пригодится', text: 'Стек — это история действий (undo), стек вызовов, путь вложенных тегов при разборе HTML. Иногда нужен ещё и агрегат — например, «самый ранний дедлайн среди открытых задач». Обход стека за агрегатом превращает O(1) в O(n).' },
      { title: 'Идея: минимум "на этот момент"', text: 'В момент `push` минимум стека определён однозначно: меньшее из нового значения и прежнего минимума. Запишем его во второй стек. Когда элемент снимается, снимается и его запись — минимум автоматически откатывается к прежнему.', code: `mins.push(mins.length === 0 ? x : Math.min(x, mins[mins.length - 1]));` },
      { title: 'Цена', text: 'Все операции O(1), память — в два раза больше. Это и есть «размен памяти на время».' },
    ],
    mistakes: [
      'Хранить один глобальный `min` и обновлять только при `push`: после `pop` минимума он останется прежним.',
      'Пересчитывать минимум обходом при каждом вызове `min()` — это O(n).',
    ],
  },
  hints: [
    'Заведи второй массив той же длины: на каждом уровне — минимум стека до этого уровня включительно.',
    '`push` пишет в оба массива, `pop` снимает из обоих.',
  ],
});

export const ringBuffer = exercise({
  id: 'algo-ring-buffer',
  title: 'Кольцевой буфер: последние N событий без shift',
  level: 'M',
  starter: `
// createRingBuffer(capacity) — хранит последние capacity элементов (лог действий, undo-история, метрики).
//   push(x) — добавить; если буфер полон, самый старый элемент вытесняется;
//   get(i) — i-й элемент от самого старого (0 — самый старый); вне диапазона — undefined;
//   toArray() — все элементы от старого к новому; size() — сколько элементов сейчас.
// capacity — целое число ≥ 1, иначе бросить Error.
// push должен работать за O(1): не используй shift/splice, пиши по кругу (индекс = счётчик % capacity).
function createRingBuffer(capacity) {
  return {
    push(x) {},
    get(i) {},
    toArray() {
      return [];
    },
    size() {
      return 0;
    },
  };
}
`,
  solution: `
function createRingBuffer(capacity) {
  if (!Number.isInteger(capacity) || capacity < 1) throw new Error('capacity must be a positive integer');
  const buf = new Array(capacity);
  let count = 0; // сколько всего записали
  return {
    push(x) {
      buf[count % capacity] = x;
      count++;
    },
    get(i) {
      const size = Math.min(count, capacity);
      if (!Number.isInteger(i) || i < 0 || i >= size) return undefined;
      const start = count > capacity ? count % capacity : 0;
      return buf[(start + i) % capacity];
    },
    toArray() {
      const size = Math.min(count, capacity);
      const out = [];
      for (let i = 0; i < size; i++) out.push(this.get(i));
      return out;
    },
    size() {
      return Math.min(count, capacity);
    },
  };
}
`,
  tests: `
it('пока не заполнен — порядок вставки', () => {
  const r = createRingBuffer(3);
  r.push('a');
  r.push('b');
  expect(r.toArray()).toEqual(['a', 'b']);
  expect(r.size()).toBe(2);
  expect(r.get(0)).toBe('a');
});

it('после переполнения вытесняет самые старые', () => {
  const r = createRingBuffer(3);
  [1, 2, 3, 4, 5].forEach((x) => r.push(x));
  expect(r.toArray()).toEqual([3, 4, 5]);
  expect(r.size()).toBe(3);
  expect(r.get(0)).toBe(3);
  expect(r.get(2)).toBe(5);
});

it('get вне диапазона — undefined', () => {
  const r = createRingBuffer(2);
  r.push(1);
  expect(r.get(1)).toBeUndefined();
  expect(r.get(-1)).toBeUndefined();
  expect(r.get(0.5)).toBeUndefined();
});

it('ровно capacity элементов и сдвиг на несколько кругов', () => {
  const r = createRingBuffer(4);
  for (let i = 1; i <= 4; i++) r.push(i);
  expect(r.toArray()).toEqual([1, 2, 3, 4]);
  for (let i = 5; i <= 11; i++) r.push(i);
  expect(r.toArray()).toEqual([8, 9, 10, 11]);
});

it('ёмкость 1 и неверная ёмкость', () => {
  const r = createRingBuffer(1);
  r.push('x');
  r.push('y');
  expect(r.toArray()).toEqual(['y']);
  expect(() => createRingBuffer(0)).toThrow();
  expect(() => createRingBuffer(2.5)).toThrow();
});

it('миллион записей в маленький буфер — быстро и корректно', () => {
  const r = createRingBuffer(100);
  for (let i = 0; i < 1000000; i++) r.push(i);
  expect(r.get(0)).toBe(999900);
  expect(r.get(99)).toBe(999999);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не массив с shift', text: 'Хочется `arr.push(x); if (arr.length > N) arr.shift()`. Но `shift` сдвигает все элементы — это O(N) на каждую запись. Для лога из 100 записей незаметно, для потока метрик 10 000 событий в секунду — уже нет.' },
      { title: 'Идея: писать по кругу', text: 'Массив фиксированной длины. Позиция записи — `count % capacity`: после конца массива мы возвращаемся в начало и затираем самое старое. Ничего не двигаем.', code: `buf[count % capacity] = x;
count++;` },
      { title: 'Где начало', text: 'Пока буфер не заполнен, самый старый элемент лежит в позиции 0. После переполнения самый старый — это тот, что будет затёрт следующим: `count % capacity`. Индекс `i` от старого — `(start + i) % capacity`.' },
    ],
    mistakes: [
      'Хранить длину как `buf.length` у массива фиксированного размера: он всегда равен capacity, а не числу записанных элементов.',
      'Забыть про начало после переполнения: `get(0)` вернёт не самый старый, а элемент в позиции 0.',
      'Делать `shift`/`splice` «потому что так проще»: тест на миллион записей покажет разницу.',
    ],
  },
  hints: [
    'Храни общий счётчик записей `count`; позиция записи — `count % capacity`.',
    'Размер = min(count, capacity). Начало: 0, пока count ≤ capacity, иначе count % capacity.',
    'toArray можно собрать через get(0..size-1).',
  ],
});
