import { exercise, predict, quiz } from '../../src/data/types';

export const refPredict = predict({
  id: 'references',
  level: 'J',
  code: `
const a = { count: 1, tags: ['x'] };
const b = a;
const c = { ...a };

b.count = 2;
c.count = 3;
c.tags.push('y');

console.log(a.count, b.count, c.count);
console.log(a.tags);
console.log(a === b, a === c, a.tags === c.tags);
`,
  expected: ['2 2 3', "[ 'x', 'y' ]", 'true false true'],
});

export const paramPredict = predict({
  id: 'params',
  level: 'M',
  code: `
function update(user, name) {
  user.name = name;
  user = { name: 'Новый объект' };
  user.name = 'не попадёт наружу';
}
const u = { name: 'Ann' };
update(u, 'Bob');
console.log(u.name);
`,
  expected: ['Bob'],
});

export const mutatingPredict = predict({
  id: 'mutating-methods',
  level: 'M',
  code: `
const nums = [3, 1, 2];
const a = nums.sort();
const b = nums.toSorted((x, y) => y - x);
const c = nums.map((n) => n * 2).reverse();

console.log(a === nums, b === nums);
console.log(nums);
console.log(b);
console.log(c, nums.length);
`,
  expected: ['true false', '[ 1, 2, 3 ]', '[ 3, 2, 1 ]', '[ 6, 4, 2 ] 3'],
});

export const structuredQuiz = quiz({
  id: 'structured-clone',
  question: 'Что **не умеет** копировать `structuredClone`?',
  options: [
    { text: 'Функции', correct: true, explain: 'Бросит `DataCloneError`. Функции (и методы) не сериализуются.' },
    { text: 'Циклические ссылки', explain: 'Умеет — в отличие от `JSON.parse(JSON.stringify())`.' },
    { text: '`Date`, `Map`, `Set`', explain: 'Умеет и сохраняет их типы. JSON бы превратил Date в строку, а Map — в `{}`.' },
    { text: 'Прототип экземпляра класса', correct: true, explain: 'Получится обычный объект: класс и методы теряются, копируются только данные.' },
  ],
});

export const updateIn = exercise({
  id: 'update-in',
  title: 'Иммутабельное обновление по пути',
  level: 'M',
  starter: `
// updateIn(obj, path, updater) — вернуть НОВЫЙ объект, в котором значение по пути path
// заменено на updater(старое значение). Исходный obj менять нельзя.
//   path — массив ключей: ['user', 'address', 'city'] или ['items', 1, 'done'] (число — индекс массива).
//   path = [] — обновляется сам obj: вернуть updater(obj).
// Требования:
//   • копируются только объекты на пути; всё остальное остаётся тем же объектом (та же ссылка);
//   • массив остаётся массивом, объект — объектом;
//   • если по пути чего-то нет — создать: следующий ключ-число → массив, иначе объект;
//   • если updater вернул то же значение (Object.is), весь obj остаётся прежним — та же ссылка.
function updateIn(obj, path, updater) {
  // твой код
}
`,
  solution: `
function updateIn(obj, path, updater) {
  if (path.length === 0) return updater(obj);

  const [key, ...rest] = path;
  const child = obj == null ? undefined : obj[key];
  const next = updateIn(child, rest, updater);

  if (obj != null && Object.hasOwn(obj, key) && Object.is(next, child)) return obj;

  const copy = obj == null ? (typeof key === 'number' ? [] : {}) : Array.isArray(obj) ? [...obj] : { ...obj };
  copy[key] = next;
  return copy;
}
`,
  tests: `
function deepFreeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(deepFreeze);
  }
  return x;
}

describe('updateIn', () => {
  it('меняет значение по пути и не трогает исходный объект', () => {
    const state = deepFreeze({ user: { name: 'Ann', address: { city: 'Омск', zip: '644000' } }, tags: ['a'] });
    const next = updateIn(state, ['user', 'address', 'city'], () => 'Казань');
    expect(next.user.address.city).toBe('Казань');
    expect(next.user.address.zip).toBe('644000');
    expect(state.user.address.city).toBe('Омск');
  });
  it('копирует только путь: остальное — те же ссылки', () => {
    const state = { user: { name: 'Ann', address: { city: 'Омск' }, tags: ['a'] }, list: [1, 2] };
    const next = updateIn(state, ['user', 'address', 'city'], () => 'Казань');
    expect(next).not.toBe(state);
    expect(next.user).not.toBe(state.user);
    expect(next.user.address).not.toBe(state.user.address);
    expect(next.user.tags).toBe(state.user.tags);
    expect(next.list).toBe(state.list);
  });
  it('updater получает старое значение', () => {
    const state = { counters: { a: 1, b: 10 } };
    const next = updateIn(state, ['counters', 'b'], (n) => n + 1);
    expect(next.counters).toEqual({ a: 1, b: 11 });
  });
  it('индексы массивов: массив остаётся массивом, соседи — теми же объектами', () => {
    const state = deepFreeze({ items: [{ id: 1, done: false }, { id: 2, done: false }] });
    const next = updateIn(state, ['items', 1, 'done'], () => true);
    expect(Array.isArray(next.items)).toBe(true);
    expect(next.items).toEqual([{ id: 1, done: false }, { id: 2, done: true }]);
    expect(next.items[0]).toBe(state.items[0]);
    expect(next.items).not.toBe(state.items);
  });
  it('пустой путь — обновляется сам объект', () => {
    const state = { a: 1 };
    expect(updateIn(state, [], (s) => ({ ...s, b: 2 }))).toEqual({ a: 1, b: 2 });
    expect(updateIn(5, [], (n) => n * 2)).toBe(10);
  });
  it('нет пути — создаём: объект для строки, массив для числа', () => {
    expect(updateIn({}, ['a', 'b'], () => 1)).toEqual({ a: { b: 1 } });
    const next = updateIn({}, ['list', 0], () => 'x');
    expect(Array.isArray(next.list)).toBe(true);
    expect(next.list).toEqual(['x']);
    expect(updateIn(undefined, ['a'], () => 1)).toEqual({ a: 1 });
  });
  it('если значение не изменилось — вернуть ту же ссылку', () => {
    const state = { user: { name: 'Ann' }, n: 1 };
    expect(updateIn(state, ['user', 'name'], (v) => v)).toBe(state);
    expect(updateIn(state, ['n'], (v) => v)).toBe(state);
  });
  it('обновление значения-объекта: новая ссылка от updater подставляется как есть', () => {
    const state = { box: { items: [1] } };
    const next = updateIn(state, ['box', 'items'], (arr) => [...arr, 2]);
    expect(next.box.items).toEqual([1, 2]);
    expect(state.box.items).toEqual([1]);
  });
  it('ключ со значением undefined: updater получает undefined, свойство создаётся', () => {
    const next = updateIn({ a: 1 }, ['b'], (v) => (v === undefined ? 'new' : 'old'));
    expect(next).toEqual({ a: 1, b: 'new' });
  });
});
`,
  hints: [
    'Рекурсия по пути: если путь пуст — вернуть `updater(obj)`. Иначе возьми первый ключ, обнови потомка рекурсивно (`updateIn(obj[key], restOfPath, updater)`), а потом собери копию текущего уровня.',
    'Копия уровня: `Array.isArray(obj) ? [...obj] : { ...obj }`, затем `copy[key] = обновлённый потомок`.',
    'Чтобы не создавать лишних копий: если обновлённый потомок совпал со старым по `Object.is`, верни `obj` как есть.',
    'Если `obj` — `undefined` или `null`, копировать нечего: создай `[]`, когда ключ — число, иначе `{}`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что нужно получить', text: 'Новый корень, но только те объекты, которые стоят **на пути**, заменены новыми. Остальные ветки остаются теми же объектами — на них просто ссылаются из двух состояний сразу. Это называется «общая структура» (structural sharing): React по ссылке видит, какая часть дерева не менялась, и пропускает её.' },
      { title: 'База рекурсии', text: 'Когда путь закончился, мы стоим на значении, которое надо заменить: вернуть `updater(obj)`. Это же даёт ответ на `path = []`.', code: 'if (path.length === 0) return updater(obj);' },
      { title: 'Шаг рекурсии', text: 'Берём первый ключ, остальное — путь для потомка. Сначала обновляем потомка (получаем `next`), потом собираем копию текущего уровня с подставленным `next`.', code: 'const [key, ...rest] = path;\nconst child = obj == null ? undefined : obj[key];\nconst next = updateIn(child, rest, updater);' },
      { title: 'Копия уровня и пустые места', text: 'Массив копируем как массив (`[...obj]`), объект — как объект (`{ ...obj }`). Если на этом уровне ничего нет (`undefined`), создаём новый: массив для числового ключа, иначе объект.', code: 'const copy = obj == null\n  ? (typeof key === \'number\' ? [] : {})\n  : Array.isArray(obj) ? [...obj] : { ...obj };\ncopy[key] = next;\nreturn copy;' },
      { title: 'Ничего не изменилось', text: 'Если потомок после обновления тот же (`Object.is(next, child)`) и ключ уже существовал, копия бесполезна — вернуть исходный `obj`. Тогда «ничего не поменялось» видно по ссылке, и `setState` с тем же значением не вызовет перерисовку.', code: 'if (obj != null && Object.hasOwn(obj, key) && Object.is(next, child)) return obj;' },
    ],
    mistakes: [
      'Мутировать на пути: `obj[key] = next; return obj` — исходное состояние изменено, ссылка прежняя, React не перерисует.',
      'Копировать всё дерево целиком (`structuredClone`): работает, но все ветки получают новые ссылки, и мемоизация `React.memo` по ним перестаёт работать.',
      'Превратить массив в объект: `{ ...arr }` даёт `{ 0: …, 1: … }`, а не массив.',
      'Не вернуть ту же ссылку при отсутствии изменений: каждый вызов создаёт новое состояние.',
    ],
  },
});

export const sortStateBug = exercise({
  id: 'sort-state-bug',
  title: 'Сортировка не перерисовывает список',
  level: 'M',
  kind: 'bug',
  starter: `
// Редьюсер списка дел (так его пишут для useReducer): принимает ПРЕДЫДУЩЕЕ состояние и действие,
// возвращает НОВОЕ. Баг: после 'sort' и 'reverse' список на экране не меняется, а «отмена» (хранение
// прошлых состояний) показывает уже отсортированное. Почини все три действия — не мутируй state.
// Форма состояния: { items: [{ id, title, done }], filter: 'all' }
function todosReducer(state, action) {
  switch (action.type) {
    case 'add':
      state.items.push({ id: action.id, title: action.title, done: false });
      return { ...state };
    case 'sort':
      state.items.sort((a, b) => a.title.localeCompare(b.title));
      return { ...state };
    case 'reverse':
      state.items.reverse();
      return { ...state };
    default:
      return state;
  }
}
`,
  solution: `
function todosReducer(state, action) {
  switch (action.type) {
    case 'add':
      return { ...state, items: [...state.items, { id: action.id, title: action.title, done: false }] };
    case 'sort':
      return { ...state, items: state.items.toSorted((a, b) => a.title.localeCompare(b.title)) };
    case 'reverse':
      return { ...state, items: state.items.toReversed() };
    default:
      return state;
  }
}
`,
  tests: `
function deepFreeze(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    Object.freeze(x);
    Object.values(x).forEach(deepFreeze);
  }
  return x;
}
const make = () =>
  deepFreeze({
    filter: 'all',
    items: [
      { id: 1, title: 'pear', done: false },
      { id: 2, title: 'apple', done: true },
      { id: 3, title: 'melon', done: false },
    ],
  });

describe('todosReducer', () => {
  it('sort: правильный порядок, исходное состояние не тронуто', () => {
    const prev = make();
    const next = todosReducer(prev, { type: 'sort' });
    expect(next.items.map((i) => i.title)).toEqual(['apple', 'melon', 'pear']);
    expect(prev.items.map((i) => i.title)).toEqual(['pear', 'apple', 'melon']);
  });
  it('sort: новая ссылка на состояние и на массив', () => {
    const prev = make();
    const next = todosReducer(prev, { type: 'sort' });
    expect(next).not.toBe(prev);
    expect(next.items).not.toBe(prev.items);
  });
  it('sort: сами задачи — те же объекты, остальные поля сохранены', () => {
    const prev = make();
    const next = todosReducer(prev, { type: 'sort' });
    expect(next.items.find((i) => i.id === 2)).toBe(prev.items[1]);
    expect(next.filter).toBe('all');
  });
  it('reverse', () => {
    const prev = make();
    const next = todosReducer(prev, { type: 'reverse' });
    expect(next.items.map((i) => i.id)).toEqual([3, 2, 1]);
    expect(prev.items.map((i) => i.id)).toEqual([1, 2, 3]);
    expect(next.items).not.toBe(prev.items);
  });
  it('add: новый элемент в конце, старый массив не изменён', () => {
    const prev = make();
    const next = todosReducer(prev, { type: 'add', id: 4, title: 'kiwi' });
    expect(next.items).toHaveLength(4);
    expect(next.items[3]).toEqual({ id: 4, title: 'kiwi', done: false });
    expect(prev.items).toHaveLength(3);
    expect(next.items).not.toBe(prev.items);
    expect(next.items[0]).toBe(prev.items[0]);
  });
  it('неизвестное действие — то же состояние', () => {
    const prev = make();
    expect(todosReducer(prev, { type: 'unknown' })).toBe(prev);
  });
  it('последовательность действий не ломает историю', () => {
    const s0 = make();
    const s1 = todosReducer(s0, { type: 'add', id: 4, title: 'fig' });
    const s2 = todosReducer(s1, { type: 'sort' });
    expect(s0.items.map((i) => i.id)).toEqual([1, 2, 3]);
    expect(s1.items.map((i) => i.id)).toEqual([1, 2, 3, 4]);
    expect(s2.items.map((i) => i.title)).toEqual(['apple', 'fig', 'melon', 'pear']);
  });
});
`,
  hints: [
    'Состояние в тестах заморожено: любая мутация массива (`push`, `sort`, `reverse`) бросит `TypeError`. Загляни, какой метод где мутирует (таблица в уроке).',
    'Для сортировки и разворота есть копирующие версии: `toSorted` и `toReversed` (или `[...arr].sort()`).',
    'Для `add` — spread: `[...state.items, новый]`. И не забудь положить новый массив в `items` нового состояния.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему ломается', text: '`state.items.sort(...)` переставляет элементы **в самом массиве**, на который ссылается и старое состояние. Потом `{ ...state }` создаёт новый объект, но `items` в нём — **тот же** массив. Для `React.memo`, `useMemo([items])` и `useEffect([items])` ничего не изменилось: ссылка прежняя. А «отмена» хранит старый объект, который указывает на тот же уже отсортированный массив.' },
      { title: 'Что значит «чинить»', text: 'Новое состояние должно содержать **новый массив**, а старое — остаться таким, каким было. Это и есть тест на чистоту: в тестах состояние заморожено (`Object.freeze`), и мутирующий метод падает с `TypeError`.' },
      { title: 'sort и reverse', text: 'Копирующие версии `toSorted` и `toReversed` возвращают новый массив и не трогают исходный. Подмена на `[...items].sort(...)` даёт то же самое — это запись для старых сред.', code: "return { ...state, items: state.items.toSorted((a, b) => a.title.localeCompare(b.title)) };" },
      { title: 'add', text: '`push` меняет массив. Вместо него — spread: новый массив, в который сначала положили все старые элементы, а потом новый. Сами задачи остаются теми же объектами: копия массива поверхностная, и это нормально.', code: "return { ...state, items: [...state.items, { id: action.id, title: action.title, done: false }] };" },
    ],
    mistakes: [
      '`{ ...state, items: state.items.sort(...) }`: `sort` сначала мутирует исходный массив, а потом возвращает **его же** — ссылка не новая.',
      'Скопировать массив и потом мутировать **элементы**: `[...items].forEach(i => i.done = true)` — копия массива поверхностная, объекты задач общие.',
      'Решить проблему `structuredClone(state)`: работает, но все задачи получают новые ссылки, и перерисовывается каждая строка списка.',
      'Забыть `default`: если действие неизвестно, нужно вернуть тот же `state`, а не новый объект.',
    ],
  },
});

export const deepClone = exercise({
  id: 'deep-clone',
  title: 'Глубокое копирование',
  level: 'S',
  starter: `
// deepClone(value) — глубокая копия, без structuredClone и JSON.
// Должна поддерживать: примитивы, массивы, обычные объекты (и экземпляры классов — с их прототипом),
// Date, Map, Set и циклические ссылки (объект, ссылающийся сам на себя).
// Один и тот же объект, встречающийся в разных местах, в копии тоже должен быть ОДНИМ объектом.
function deepClone(value) {
  // твой код
}
`,
  solution: `
function deepClone(value, seen = new Map()) {
  if (typeof value !== 'object' || value === null) return value;
  if (seen.has(value)) return seen.get(value);

  if (value instanceof Date) return new Date(value.getTime());

  if (value instanceof Map) {
    const copy = new Map();
    seen.set(value, copy);
    value.forEach((v, k) => copy.set(deepClone(k, seen), deepClone(v, seen)));
    return copy;
  }
  if (value instanceof Set) {
    const copy = new Set();
    seen.set(value, copy);
    value.forEach((v) => copy.add(deepClone(v, seen)));
    return copy;
  }

  const copy = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));
  seen.set(value, copy);
  for (const key of Object.keys(value)) {
    copy[key] = deepClone(value[key], seen);
  }
  return copy;
}
`,
  tests: `
describe('deepClone', () => {
  it('примитивы как есть', () => {
    expect(deepClone(5)).toBe(5);
    expect(deepClone(null)).toBe(null);
    expect(deepClone(undefined)).toBe(undefined);
    expect(deepClone('s')).toBe('s');
  });
  it('вложенные объекты копируются, а не делятся', () => {
    const src = { a: { b: [1, { c: 2 }] } };
    const copy = deepClone(src);
    expect(copy).toEqual(src);
    expect(copy.a).not.toBe(src.a);
    expect(copy.a.b[1]).not.toBe(src.a.b[1]);
    copy.a.b[1].c = 99;
    expect(src.a.b[1].c).toBe(2);
  });
  it('массивы остаются массивами', () => {
    const copy = deepClone({ list: [1, [2, 3]] });
    expect(Array.isArray(copy.list)).toBe(true);
    expect(Array.isArray(copy.list[1])).toBe(true);
  });
  it('Date', () => {
    const d = new Date(2020, 0, 1);
    const copy = deepClone({ d });
    expect(copy.d).toBeInstanceOf(Date);
    expect(copy.d).not.toBe(d);
    expect(copy.d.getTime()).toBe(d.getTime());
  });
  it('Map и Set', () => {
    const src = { m: new Map([['k', { v: 1 }]]), s: new Set([1, 2]) };
    const copy = deepClone(src);
    expect(copy.m).toBeInstanceOf(Map);
    expect(copy.m.get('k')).toEqual({ v: 1 });
    expect(copy.m.get('k')).not.toBe(src.m.get('k'));
    expect(copy.s).toEqual(new Set([1, 2]));
    expect(copy.s).not.toBe(src.s);
  });
  it('объекты внутри Set и в ключах Map тоже копируются', () => {
    const key = { id: 1 };
    const item = { id: 2 };
    const copy = deepClone({ m: new Map([[key, 'v']]), s: new Set([item]) });
    const [k] = [...copy.m.keys()];
    expect(k).toEqual({ id: 1 });
    expect(k).not.toBe(key);
    const [it] = [...copy.s];
    expect(it).toEqual({ id: 2 });
    expect(it).not.toBe(item);
  });
  it('циклические ссылки', () => {
    const node = { name: 'root' };
    node.self = node;
    const copy = deepClone(node);
    expect(copy.self).toBe(copy);
    expect(copy).not.toBe(node);
  });
  it('цикл через две вершины и через массив', () => {
    const a = { name: 'a' };
    const b = { name: 'b', list: [a] };
    a.next = b;
    const copy = deepClone(a);
    expect(copy.next.list[0]).toBe(copy);
    expect(copy.next).not.toBe(b);
  });
  it('цикл через Map и Set', () => {
    const m = new Map();
    m.set('me', m);
    const s = new Set();
    s.add(s);
    const cm = deepClone(m);
    const cs = deepClone(s);
    expect(cm.get('me')).toBe(cm);
    expect(cm).not.toBe(m);
    expect([...cs][0]).toBe(cs);
  });
  it('общий объект в двух местах остаётся одним объектом', () => {
    const shared = { v: 1 };
    const copy = deepClone({ a: shared, b: [shared] });
    expect(copy.a).toBe(copy.b[0]);
    expect(copy.a).not.toBe(shared);
  });
  it('экземпляр класса сохраняет прототип', () => {
    class Point {
      constructor(x, y) {
        this.x = x;
        this.y = y;
      }
      len() {
        return Math.hypot(this.x, this.y);
      }
    }
    const copy = deepClone({ p: new Point(3, 4) });
    expect(copy.p).toBeInstanceOf(Point);
    expect(copy.p.len()).toBe(5);
  });
});
`,
  hints: [
    'Рекурсия: примитив возвращай как есть, для объекта создай пустую копию и скопируй каждый ключ рекурсивно.',
    'Для циклов нужна `Map` «оригинал → копия». Кладите копию в неё **до** рекурсивного обхода детей — иначе цикл не замкнётся.',
    'Та же `Map` решает и «общий объект в двух местах»: если оригинал уже копировали, верни готовую копию.',
    'Date, Map и Set обработай отдельно, до общего случая. Для обычного объекта: `Object.create(Object.getPrototypeOf(value))` сохранит прототип.',
  ],
  walkthrough: {
    steps: [
      { title: 'Примитивы', text: 'Число, строка, `null`, `undefined`, булево копируются присваиванием — это значения, делить нечего. Всё, что не объект, возвращаем сразу. Функции тоже вернутся «как есть» (ветка `typeof value !== \'object\'`), копировать их не нужно.', code: "if (typeof value !== 'object' || value === null) return value;" },
      { title: 'Память о копиях', text: 'Заводим `seen` — карту «оригинал → его копия». Если оригинал уже копировали (цикл или объект в двух местах), возвращаем готовую копию вместо нового обхода.', code: 'if (seen.has(value)) return seen.get(value);' },
      { title: 'Особые типы', text: '`Date` хранит число миллисекунд внутри — копируем через `new Date(value.getTime())`. `Map` и `Set` создаём новыми и заполняем копиями ключей и значений. **Копию кладём в `seen` до заполнения** — иначе `m.set(\'me\', m)` уйдёт в бесконечность.' },
      { title: 'Обычные объекты и массивы', text: 'Для массива начинаем с `[]`, для объекта — с `Object.create(Object.getPrototypeOf(value))`: так у экземпляра класса сохраняется прототип и методы. Снова: сначала `seen.set`, потом копируем свойства рекурсивно.', code: 'const copy = Array.isArray(value) ? [] : Object.create(Object.getPrototypeOf(value));\nseen.set(value, copy);\nfor (const key of Object.keys(value)) copy[key] = deepClone(value[key], seen);' },
    ],
    mistakes: [
      'Записать копию в `seen` после обхода детей: цикл уходит в бесконечную рекурсию (`RangeError: Maximum call stack size exceeded`).',
      '`typeof null === \'object\'`: без проверки `value === null` дойдёшь до `Object.keys(null)` и упадёшь.',
      'Сделать `{}` вместо `Object.create(proto)`: экземпляр класса превратится в обычный объект без методов.',
      'Не копировать ключи `Map`: объект-ключ в копии останется оригиналом, и две «независимые» копии делят его.',
      'Одна общая `seen` на все вызовы (глобальная): копии из разных вызовов перепутаются. Она должна жить на время одного обхода.',
    ],
  },
});

export const deepEqual = exercise({
  id: 'deep-equal',
  title: 'Глубокое сравнение',
  level: 'M',
  starter: `
// deepEqual(a, b) — true, если значения структурно равны.
// Примитивы сравнивай через Object.is, объекты и массивы — рекурсивно по ключам.
// Даты равны, если равно их время (getTime). Остальное (Map, Set, циклы) не нужно.
function deepEqual(a, b) {
  // твой код
}
`,
  solution: `
function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((key) => Object.prototype.hasOwnProperty.call(b, key) && deepEqual(a[key], b[key]));
}
`,
  tests: `
describe('deepEqual', () => {
  it('примитивы', () => {
    expect(deepEqual(1, 1)).toBe(true);
    expect(deepEqual(NaN, NaN)).toBe(true);
    expect(deepEqual(1, '1')).toBe(false);
  });
  it('вложенные структуры', () => {
    expect(deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toBe(true);
    expect(deepEqual({ a: [1, { b: 2 }] }, { a: [1, { b: 3 }] })).toBe(false);
  });
  it('разное число ключей', () => {
    expect(deepEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
  });
  it('массив не равен объекту с теми же ключами', () => {
    expect(deepEqual([1], { 0: 1 })).toBe(false);
  });
  it('массивы разной длины', () => {
    expect(deepEqual([1, 2], [1, 2, 3])).toBe(false);
    expect(deepEqual([], [])).toBe(true);
  });
  it('ключ со значением undefined', () => {
    expect(deepEqual({ a: undefined }, { b: undefined })).toBe(false);
  });
  it('примитив против объекта', () => {
    expect(deepEqual(1, {})).toBe(false);
    expect(deepEqual({}, 1)).toBe(false);
    expect(deepEqual('a', ['a'])).toBe(false);
  });
  it('null', () => {
    expect(deepEqual(null, {})).toBe(false);
    expect(deepEqual({}, null)).toBe(false);
    expect(deepEqual(null, null)).toBe(true);
  });
  it('даты сравниваются по времени', () => {
    expect(deepEqual(new Date(2020, 0, 1), new Date(2020, 0, 1))).toBe(true);
    expect(deepEqual(new Date(2020, 0, 1), new Date(2021, 0, 1))).toBe(false);
    expect(deepEqual({ d: new Date(5) }, { d: new Date(6) })).toBe(false);
    expect(deepEqual(new Date(5), {})).toBe(false);
  });
  it('NaN внутри структур', () => {
    expect(deepEqual({ a: [NaN] }, { a: [NaN] })).toBe(true);
  });
});
`,
  hints: [
    'Начни с `Object.is(a, b)` — это закроет примитивы и одну и ту же ссылку.',
    'Сравни количество ключей, затем каждый ключ рекурсивно. Проверяй, что ключ действительно есть в `b` — `undefined` может врать.',
    'У двух разных `Date` нет собственных ключей — без отдельной ветки они покажутся равными. Сравни `getTime()`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Быстрый выход', text: '`Object.is(a, b)` отвечает «да» для одинаковых примитивов, для той же ссылки и для `NaN` (в отличие от `===`). Если «да» — дальше смотреть незачем.', code: 'if (Object.is(a, b)) return true;' },
      { title: 'Всё, что не объект', text: 'Если дошли сюда, значения не одинаковы по `Object.is`. Если хоть одно из них примитив или `null` — они разные. Массив против объекта — тоже разные, даже при одинаковых ключах.', code: "if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;\nif (Array.isArray(a) !== Array.isArray(b)) return false;" },
      { title: 'Даты', text: 'У `Date` нет собственных свойств, поэтому сравнение по ключам объявило бы любые две даты равными. Сравниваем `getTime()`.' },
      { title: 'Ключи', text: 'Сначала сравниваем количество ключей, потом для каждого ключа `a` проверяем, что он есть **у `b` самого** (`hasOwnProperty`), и значения равны рекурсивно. Проверка `hasOwnProperty` нужна, потому что `{ a: undefined }` и `{ b: undefined }` дают одинаковое количество ключей и `undefined` при чтении отсутствующего.' },
    ],
    mistakes: [
      '`a === b` вместо `Object.is`: `NaN` не равен себе, и `deepEqual(NaN, NaN)` вернёт `false`.',
      'Сравнивать только ключи `a`: `{ a: 1 }` и `{ a: 1, b: 2 }` окажутся «равными».',
      'Читать `b[key] === undefined` вместо проверки наличия ключа: `{ a: undefined }` и `{ b: undefined }` совпадут.',
      'Забыть про `Date`: все даты оказываются равными.',
    ],
  },
});
