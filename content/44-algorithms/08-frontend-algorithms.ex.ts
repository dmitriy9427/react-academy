import { exercise, quiz } from '../../src/data/types';

export const frontendQuiz = quiz({
  id: 'algo-frontend-quiz',
  level: 'M',
  question: 'Дан плоский список `[{id, parentId, name}]` из 10 000 пунктов меню. Как собрать из него дерево быстрее всего?',
  options: [
    { text: 'Один раз положить все узлы в `Map` по `id`, затем одним проходом прикрепить каждый узел к родителю из `Map` — O(n)', correct: true, explain: 'Поиск родителя в `Map` стоит O(1), поэтому весь проход линейный. Это и есть «убрать повтор»: не искать родителя заново.' },
    { text: 'Для каждого узла искать родителя через `list.find(...)` — O(n²)', explain: 'Работает, но на 10 000 узлов это до 100 миллионов сравнений. `find` каждый раз идёт по списку заново.' },
    { text: 'Отсортировать список по `parentId` и склеить соседние элементы', explain: 'Сортировка не даёт доступа к родителю по `id`: дети одного родителя окажутся рядом, но сам родитель лежит в другом месте.' },
    { text: 'Рекурсивно для каждого узла фильтровать список по `parentId === node.id` — O(n²) в худшем случае', explain: 'Каждый вызов `filter` проходит весь список. Для глубокого дерева это снова квадрат.' },
  ],
});

export const chunkPaginate = exercise({
  id: 'algo-chunk-paginate',
  title: 'Страницы: chunkArray и paginate',
  level: 'J',
  starter: `
// chunkArray(arr, size) — разбить массив на куски по size элементов; последний кусок может быть короче.
// chunkArray([1,2,3,4,5], 2) → [[1,2],[3,4],[5]]. Пустой массив → []. Исходный массив не менять.
// Если size — не целое число ≥ 1, бросить RangeError (иначе цикл с шагом 0 зависнет).
function chunkArray(arr, size) {
  return null;
}

// paginate(items, page, pageSize) — вернуть { items, page, totalPages } для страницы page (нумерация с 1).
// totalPages — не меньше 1, даже для пустого списка. Номер страницы вне диапазона «прижимается» к границе:
// paginate([1,2,3,4,5], 9, 2) → { items: [5], page: 3, totalPages: 3 }.
function paginate(items, page, pageSize) {
  return null;
}
`,
  solution: `
function chunkArray(arr, size) {
  if (!Number.isInteger(size) || size < 1) throw new RangeError('size должен быть целым ≥ 1');
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function paginate(items, page, pageSize) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(Math.max(1, page), totalPages);
  const start = (current - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), page: current, totalPages };
}
`,
  tests: `
it('chunkArray: последний кусок короче', () => {
  expect(chunkArray([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
});
it('chunkArray: делится нацело, пусто, size больше длины', () => {
  expect(chunkArray([1, 2, 3, 4], 2)).toEqual([[1, 2], [3, 4]]);
  expect(chunkArray([], 3)).toEqual([]);
  expect(chunkArray([1, 2], 5)).toEqual([[1, 2]]);
  expect(chunkArray([1, 2, 3], 1)).toEqual([[1], [2], [3]]);
});
it('chunkArray: не меняет вход и не отдаёт тот же массив', () => {
  const src = [1, 2, 3];
  const res = chunkArray(src, 3);
  expect(src).toEqual([1, 2, 3]);
  expect(res[0]).not.toBe(src);
});
it('chunkArray: плохой size бросает RangeError, а не виснет', () => {
  expect(() => chunkArray([1], 0)).toThrow(RangeError);
  expect(() => chunkArray([1], -1)).toThrow(RangeError);
  expect(() => chunkArray([1], 1.5)).toThrow(RangeError);
});
it('paginate: обычная страница', () => {
  expect(paginate([1, 2, 3, 4, 5], 2, 2)).toEqual({ items: [3, 4], page: 2, totalPages: 3 });
});
it('paginate: последняя неполная страница', () => {
  expect(paginate([1, 2, 3, 4, 5], 3, 2)).toEqual({ items: [5], page: 3, totalPages: 3 });
});
it('paginate: страница вне диапазона прижимается', () => {
  expect(paginate([1, 2, 3, 4, 5], 9, 2).page).toBe(3);
  expect(paginate([1, 2, 3], 0, 2)).toEqual({ items: [1, 2], page: 1, totalPages: 2 });
  expect(paginate([1, 2, 3], -4, 2).page).toBe(1);
});
it('paginate: пустой список — одна пустая страница', () => {
  expect(paginate([], 1, 10)).toEqual({ items: [], page: 1, totalPages: 1 });
  expect(paginate([], 5, 10).page).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Страницы с 1 или с 0? Что вернуть для пустого списка? Что делать с номером страницы, которого нет? Здесь: с 1, одна пустая страница, номер прижимаем к границе.' },
      { title: 'chunkArray: шаг цикла равен size', text: 'Вместо счётчика по одному элементу шагаем сразу на `size` и берём `slice(i, i + size)`. `slice` сам обрежет конец, поэтому последний кусок получается короче без особых случаев.', code: `for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));` },
      { title: 'Защита от size = 0', text: 'При `size = 0` шаг `i += 0` никогда не сдвинет `i` — цикл бесконечный. Дробный `size` тоже даёт странные куски. Проверяем в начале.' },
      { title: 'paginate: сколько страниц', text: '`Math.ceil(5 / 2) = 3`. Для пустого списка `Math.ceil(0 / 10) = 0`, а страница нужна хотя бы одна: `Math.max(1, …)`.' },
      { title: 'Прижать номер и вырезать', text: 'Номер зажимаем в `[1, totalPages]`, затем начало среза — `(page - 1) * pageSize`. Страница 2 при размере 2 начинается с индекса 2.', code: `const start = (current - 1) * pageSize;` },
    ],
    mistakes: [
      'Считать начало среза как `page * pageSize` при нумерации страниц с 1: первая страница уйдёт во вторую.',
      'Оставить `Math.ceil(0 / n) = 0` страниц: интерфейс покажет «страница 1 из 0».',
      'Забыть проверку `size`: `chunkArray(x, 0)` повесит вкладку.',
    ],
  },
  hints: [
    'Для chunkArray достаточно одного цикла с шагом `size` и `slice`.',
    'totalPages — `Math.ceil(длина / размер)`, но не меньше 1.',
    'Сначала зажми номер страницы между 1 и totalPages, потом считай начало среза.',
  ],
});

export const flattenUnflatten = exercise({
  id: 'algo-flatten-object',
  title: 'Плоский объект: flattenObject и unflatten',
  level: 'M',
  starter: `
// flattenObject(obj) — превратить вложенный объект в плоский, ключи — пути через точку.
// flattenObject({ a: 1, b: { c: 2, d: { e: 3 } } }) → { a: 1, 'b.c': 2, 'b.d.e': 3 }
// Массивы и null не раскрываем — это значения. Пустой объект {} тоже значение: { g: {} } → { g: {} }.
function flattenObject(obj) {
  return null;
}

// unflatten(flat) — обратная операция: { 'b.c': 2 } → { b: { c: 2 } }.
// Считаем, что в ключах нет точки, кроме разделителей пути.
function unflatten(flat) {
  return null;
}
`,
  solution: `
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;

function flattenObject(obj, prefix = '', out = {}) {
  for (const key of Object.keys(obj)) {
    const path = prefix ? prefix + '.' + key : key;
    const v = obj[key];
    if (isPlain(v) && Object.keys(v).length > 0) flattenObject(v, path, out);
    else out[path] = v;
  }
  return out;
}

function unflatten(flat) {
  const root = {};
  for (const path of Object.keys(flat)) {
    const keys = path.split('.');
    let node = root;
    for (let i = 0; i < keys.length - 1; i++) {
      if (!Object.hasOwn(node, keys[i])) node[keys[i]] = {};
      node = node[keys[i]];
    }
    node[keys[keys.length - 1]] = flat[path];
  }
  return root;
}
`,
  tests: `
it('flatten: вложенность', () => {
  expect(flattenObject({ a: 1, b: { c: 2, d: { e: 3 } } })).toEqual({ a: 1, 'b.c': 2, 'b.d.e': 3 });
});
it('flatten: массивы, null и пустой объект — значения', () => {
  const r = flattenObject({ f: [1, 2], h: null, g: {}, u: undefined });
  expect(r.f).toEqual([1, 2]);
  expect(r.h).toBeNull();
  expect(r.g).toEqual({});
  expect('u' in r).toBe(true);
});
it('flatten: пустой вход и не меняет исходный', () => {
  expect(flattenObject({})).toEqual({});
  const src = { a: { b: 1 } };
  flattenObject(src);
  expect(src).toEqual({ a: { b: 1 } });
});
it('flatten: у каждого уровня свой префикс', () => {
  expect(flattenObject({ a: { x: 1 }, b: { x: 2 } })).toEqual({ 'a.x': 1, 'b.x': 2 });
});
it('unflatten: собирает вложенность', () => {
  expect(unflatten({ a: 1, 'b.c': 2, 'b.d.e': 3 })).toEqual({ a: 1, b: { c: 2, d: { e: 3 } } });
});
it('unflatten: общие префиксы не затирают друг друга', () => {
  expect(unflatten({ 'a.x': 1, 'a.y': 2 })).toEqual({ a: { x: 1, y: 2 } });
});
it('unflatten: пустой вход', () => {
  expect(unflatten({})).toEqual({});
});
it('туда и обратно возвращает исходный объект', () => {
  const src = { a: 1, b: { c: [1, 2], d: { e: null } } };
  expect(unflatten(flattenObject(src))).toEqual(src);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Что считать «листом»? Массивы раскрывать? Что с `null`, пустым `{}`, `undefined`? Здесь: раскрываем только непустые обычные объекты, всё остальное — значение.' },
      { title: 'Рекурсия по вложенности', text: 'Идём по ключам. Если значение — непустой объект, вызываем себя с префиксом `путь.`; иначе записываем `out[путь] = значение`. Глубина рекурсии равна глубине объекта.', code: `if (isPlain(v) && Object.keys(v).length > 0) flattenObject(v, path, out);
else out[path] = v;` },
      { title: 'Почему null отдельно', text: '`typeof null === "object"` — известная особенность JS. Без проверки `v !== null` вызов `Object.keys(null)` бросит ошибку.' },
      { title: 'unflatten: идём по пути', text: 'Разбиваем путь по точке. Для всех ключей, кроме последнего, берём вложенный объект (создаём, если его ещё нет) и спускаемся в него. Последний ключ получает значение.' },
      { title: 'Сложность', text: 'Оба прохода посещают каждый ключ один раз: O(n) по числу листьев и узлов, плюс стоимость склейки строк. Память O(n) под результат и O(глубина) под стек.' },
    ],
    mistakes: [
      'Не проверить `null`: `typeof null === "object"`, и `Object.keys(null)` падает.',
      'Раскрывать массивы как объекты: `{ f: [1,2] }` превратится в `f.0`, `f.1`, и обратно уже не соберётся в массив.',
      'В `unflatten` каждый раз создавать `node[key] = {}` без проверки: второй ключ с тем же префиксом затрёт первый.',
    ],
  },
  hints: [
    'Для вложенного объекта вызови ту же функцию с префиксом `путь.` — это рекурсия.',
    'Проверка «обычный объект»: не `null`, не массив, `typeof === "object"`.',
    'В unflatten спускайся по частям пути, создавая объект, если его ещё нет.',
  ],
});

export const listTree = exercise({
  id: 'algo-list-tree',
  title: 'Дерево и список: listToTree и treeToList',
  level: 'M',
  starter: `
// listToTree(list) — из плоского списка [{ id, parentId, ...поля }] собрать дерево.
// У узла появляется поле children (массив). Корни — узлы с parentId == null
// ИЛИ с parentId, которого нет в списке («сироты» кладём в корень, а не теряем).
// Порядок детей — как в исходном списке. Исходные объекты не менять.
// Сложность O(n): не искать родителя через find.
function listToTree(list) {
  return null;
}

// treeToList(tree) — обратно: плоский список в порядке обхода «сначала родитель, потом дети».
// У каждого элемента: все поля узла, кроме children, и parentId (у корня null).
function treeToList(tree) {
  return null;
}
`,
  solution: `
function listToTree(list) {
  const nodes = new Map();
  for (const item of list) nodes.set(item.id, { ...item, children: [] });
  const roots = [];
  for (const item of list) {
    const node = nodes.get(item.id);
    const parent = item.parentId == null ? undefined : nodes.get(item.parentId);
    if (parent) parent.children.push(node);
    else roots.push(node);
  }
  return roots;
}

function treeToList(tree) {
  const out = [];
  const walk = (nodes, parentId) => {
    for (const { children = [], ...rest } of nodes) {
      out.push({ ...rest, parentId });
      walk(children, rest.id);
    }
  };
  walk(tree, null);
  return out;
}
`,
  tests: `
const flat = [
  { id: 1, parentId: null, name: 'a' },
  { id: 2, parentId: 1, name: 'b' },
  { id: 3, parentId: 2, name: 'c' },
  { id: 4, parentId: 1, name: 'd' },
];
it('listToTree: вложенность и порядок детей', () => {
  expect(listToTree(flat)).toEqual([
    { id: 1, parentId: null, name: 'a', children: [
      { id: 2, parentId: 1, name: 'b', children: [{ id: 3, parentId: 2, name: 'c', children: [] }] },
      { id: 4, parentId: 1, name: 'd', children: [] },
    ] },
  ]);
});
it('listToTree: ребёнок раньше родителя в списке', () => {
  const shuffled = [flat[2], flat[3], flat[1], flat[0]];
  const tree = listToTree(shuffled);
  expect(tree).toHaveLength(1);
  expect(tree[0].id).toBe(1);
  expect(tree[0].children.map(n => n.id).sort()).toEqual([2, 4]);
  expect(tree[0].children.find(n => n.id === 2).children[0].id).toBe(3);
});
it('listToTree: несколько корней и сирота не теряются', () => {
  const tree = listToTree([{ id: 1, parentId: null }, { id: 2, parentId: null }, { id: 5, parentId: 99 }]);
  expect(tree.map(n => n.id)).toEqual([1, 2, 5]);
});
it('listToTree: пустой список и не мутирует вход', () => {
  expect(listToTree([])).toEqual([]);
  const src = [{ id: 1, parentId: null }];
  listToTree(src);
  expect(src).toEqual([{ id: 1, parentId: null }]);
});
it('listToTree: id = 0 — обычный id, а не «нет родителя»', () => {
  const tree = listToTree([{ id: 0, parentId: null }, { id: 1, parentId: 0 }]);
  expect(tree).toHaveLength(1);
  expect(tree[0].children[0].id).toBe(1);
});
it('treeToList: порядок обхода и parentId', () => {
  const tree = listToTree(flat);
  expect(treeToList(tree)).toEqual([
    { id: 1, parentId: null, name: 'a' },
    { id: 2, parentId: 1, name: 'b' },
    { id: 3, parentId: 2, name: 'c' },
    { id: 4, parentId: 1, name: 'd' },
  ]);
});
it('treeToList: пустое дерево и узел без children', () => {
  expect(treeToList([])).toEqual([]);
  expect(treeToList([{ id: 7, name: 'x' }])).toEqual([{ id: 7, name: 'x', parentId: null }]);
});
it('туда и обратно сохраняет список', () => {
  expect(treeToList(listToTree(flat))).toEqual(flat);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Список отсортирован так, что родитель всегда раньше ребёнка? Могут быть «сироты» с несуществующим `parentId`? Несколько корней? Здесь: порядок произвольный, сирот кладём в корень.' },
      { title: 'Наивное решение', text: 'Для каждого узла искать родителя `list.find(...)` — O(n²). Повтор здесь — поиск по `id`, а поиск по ключу — работа для `Map`.' },
      { title: 'Первый проход: все узлы в Map', text: 'Сначала создаём **все** узлы с пустым `children` и кладём в `Map` по `id`. Благодаря этому не важно, в каком порядке идут записи: родитель уже существует, когда понадобится.', code: `nodes.set(item.id, { ...item, children: [] });` },
      { title: 'Второй проход: прикрепить к родителю', text: 'Родитель найден в `Map` — кладём узел в его `children`. Не найден (корень или сирота) — в `roots`. Проверку делаем через `== null`, а не `!item.parentId`: у `id = 0` родитель тоже существует.' },
      { title: 'treeToList: обход в глубину', text: 'Рекурсия: записали узел (без `children`, с `parentId`), затем обошли его детей. Деструктуризация `{ children = [], ...rest }` отделяет `children` от остальных полей.' },
    ],
    mistakes: [
      'Искать родителя через `find` в цикле: O(n²), на 10 000 узлов тормозит.',
      'Строить дерево за один проход в предположении, что родитель всегда раньше: при другом порядке дети потеряются.',
      'Проверять `!item.parentId`: родитель с `id = 0` будет считаться «нет родителя».',
      'Мутировать исходные объекты, добавляя им `children`: список после вызова испорчен.',
    ],
  },
  hints: [
    'Сначала пройди по списку и создай все узлы в `Map`, и только вторым проходом связывай их.',
    'Узел без родителя в `Map` — корень.',
    'Для treeToList: запиши узел, потом рекурсивно его детей.',
  ],
});

export const findPath = exercise({
  id: 'algo-find-path',
  title: 'Путь в дереве: findPathInTree',
  level: 'M',
  starter: `
// findPathInTree(tree, id) — массив id от корня до узла с этим id (включительно), либо null, если узла нет.
// tree — массив корней; у узла может быть children (массив) или не быть его вообще.
// findPathInTree([{ id: 1, children: [{ id: 2, children: [{ id: 3 }] }] }], 3) → [1, 2, 3]
// Так строят «хлебные крошки» и раскрывают нужные папки в проводнике.
function findPathInTree(tree, id) {
  return null;
}
`,
  solution: `
function findPathInTree(tree, id) {
  for (const node of tree) {
    if (node.id === id) return [node.id];
    const sub = findPathInTree(node.children ?? [], id);
    if (sub) return [node.id, ...sub];
  }
  return null;
}
`,
  tests: `
const tree = [
  { id: 1, children: [
    { id: 2, children: [{ id: 3 }, { id: 4 }] },
    { id: 5 },
  ] },
  { id: 6, children: [{ id: 7, children: [{ id: 8 }] }] },
];
it('корень', () => {
  expect(findPathInTree(tree, 1)).toEqual([1]);
});
it('глубокий узел', () => {
  expect(findPathInTree(tree, 4)).toEqual([1, 2, 4]);
  expect(findPathInTree(tree, 8)).toEqual([6, 7, 8]);
});
it('узел без children в середине списка', () => {
  expect(findPathInTree(tree, 5)).toEqual([1, 5]);
});
it('нет такого узла и пустое дерево', () => {
  expect(findPathInTree(tree, 99)).toBeNull();
  expect(findPathInTree([], 1)).toBeNull();
});
it('id = 0 находится', () => {
  expect(findPathInTree([{ id: 0 }], 0)).toEqual([0]);
  expect(findPathInTree([{ id: 1, children: [{ id: 0 }] }], 0)).toEqual([1, 0]);
});
it('не мутирует дерево', () => {
  const copy = JSON.stringify(tree);
  findPathInTree(tree, 4);
  expect(JSON.stringify(tree)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Что вернуть, если узла нет — `null` или пустой массив? Могут ли `id` повторяться? Есть ли у каждого узла `children`? Здесь: `null`, `id` уникальны, `children` может отсутствовать.' },
      { title: 'Идея: путь собирается на возврате', text: 'Спросим у каждого поддерева: «есть у тебя этот `id`, и каков путь внутри тебя?». Если ответ найден — приписываем свой `id` спереди и возвращаем наверх.' },
      { title: 'База рекурсии', text: 'Нашли `node.id === id` — путь состоит из одного id. Дети кончились, а узла нет — вернули `null`.', code: `if (node.id === id) return [node.id];` },
      { title: 'Передать наверх', text: 'Если поддерево вернуло не `null`, достраиваем путь: `[node.id, ...sub]` (`...sub` вставляет элементы массива `sub` по одному). Проверка `if (sub)` годится: найденный путь — непустой массив, а «не нашли» — это `null`.' },
      { title: 'Сложность', text: 'Каждый узел посещаем не более одного раза: O(n) по времени, O(глубина) памяти на стек. Когда ищут часто, один раз строят `Map` «id → родитель» и поднимаются по нему вверх за O(глубина).' },
    ],
    mistakes: [
      'Проверять `if (node.id)`: `id = 0` будет считаться «пусто».',
      'Продолжать перебор после успешной находки: путь в результате склеится из нескольких веток.',
      'Падать на узле без `children`: нужно `node.children ?? []`.',
    ],
  },
  hints: [
    'Для каждого узла: если это нужный id — верни `[id]`, иначе спроси то же у его детей.',
    'Нашли в детях путь `sub` — верни `[node.id, ...sub]`.',
    'Не нашли нигде — верни `null`.',
  ],
});

export const diffObjects = exercise({
  id: 'algo-diff-objects',
  title: 'Разница объектов: diffObjects',
  level: 'S',
  starter: `
// diffObjects(a, b) — сравнить два объекта и вернуть { added, removed, changed }: массивы путей через точку.
// added   — ключи, которые есть в b и нет в a; removed — есть в a и нет в b;
// changed — ключ есть в обоих, но значение отличается.
// Вложенные обычные объекты сравниваем рекурсивно: путь 'b.c'. Всё остальное (числа, строки, массивы, null) — значение,
// сравнивать через Object.is. Массивы целиком: другой массив (по ссылке) — changed.
// diffObjects({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 9 }, d: 0 }) → { added: ['d'], removed: [], changed: ['b.c'] }
function diffObjects(a, b) {
  return null;
}
`,
  solution: `
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;

function diffObjects(a, b, prefix = '') {
  const out = { added: [], removed: [], changed: [] };
  for (const k of Object.keys(a)) {
    const p = prefix ? prefix + '.' + k : k;
    if (!Object.hasOwn(b, k)) out.removed.push(p);
    else if (isPlain(a[k]) && isPlain(b[k])) {
      const d = diffObjects(a[k], b[k], p);
      out.added.push(...d.added);
      out.removed.push(...d.removed);
      out.changed.push(...d.changed);
    } else if (!Object.is(a[k], b[k])) out.changed.push(p);
  }
  for (const k of Object.keys(b)) {
    const p = prefix ? prefix + '.' + k : k;
    if (!Object.hasOwn(a, k)) out.added.push(p);
  }
  return out;
}
`,
  tests: `
it('пример из условия', () => {
  expect(diffObjects({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 9 }, d: 0 })).toEqual({ added: ['d'], removed: [], changed: ['b.c'] });
});
it('одинаковые объекты — пустой результат', () => {
  expect(diffObjects({ a: 1, b: { c: 2 } }, { a: 1, b: { c: 2 } })).toEqual({ added: [], removed: [], changed: [] });
  expect(diffObjects({}, {})).toEqual({ added: [], removed: [], changed: [] });
});
it('добавлен и удалён ключ, в том числе вложенный', () => {
  const r = diffObjects({ a: 1, b: { c: 2, d: 3 }, e: 5 }, { a: 1, b: { c: 2, f: 1 }, g: 0 });
  expect([...r.added].sort()).toEqual(['b.f', 'g']);
  expect([...r.removed].sort()).toEqual(['b.d', 'e']);
  expect(r.changed).toEqual([]);
});
it('ключ со значением undefined — это не «нет ключа»', () => {
  expect(diffObjects({ a: undefined }, {})).toEqual({ added: [], removed: ['a'], changed: [] });
  expect(diffObjects({}, { a: undefined })).toEqual({ added: ['a'], removed: [], changed: [] });
  expect(diffObjects({ a: undefined }, { a: undefined })).toEqual({ added: [], removed: [], changed: [] });
});
it('объект стал значением и наоборот — changed', () => {
  expect(diffObjects({ a: { x: 1 } }, { a: 5 }).changed).toEqual(['a']);
  expect(diffObjects({ a: 5 }, { a: { x: 1 } }).changed).toEqual(['a']);
  expect(diffObjects({ a: null }, { a: { x: 1 } }).changed).toEqual(['a']);
});
it('NaN равен сам себе, 0 и -0 различаются', () => {
  expect(diffObjects({ a: NaN }, { a: NaN }).changed).toEqual([]);
  expect(diffObjects({ a: 0 }, { a: -0 }).changed).toEqual(['a']);
});
it('массивы сравниваются по ссылке', () => {
  expect(diffObjects({ a: [1] }, { a: [1] }).changed).toEqual(['a']);
  const arr = [1];
  expect(diffObjects({ a: arr }, { a: arr }).changed).toEqual([]);
});
it('не мутирует вход', () => {
  const a = { x: { y: 1 } };
  const b = { x: { y: 2 } };
  diffObjects(a, b);
  expect(a).toEqual({ x: { y: 1 } });
  expect(b).toEqual({ x: { y: 2 } });
});
`,
  walkthrough: {
    steps: [
      { title: 'Уточнить условие', text: 'Что значит «изменилось» для массива и вложенного объекта? Нужно ли различать `undefined` и отсутствие ключа? Сравнивать глубоко или по ссылке? Здесь: вложенные объекты — рекурсивно, остальное — через `Object.is`, `undefined` ≠ «нет ключа».' },
      { title: 'Два прохода по ключам', text: 'Проход по ключам `a` находит удалённые и изменённые, проход по ключам `b` — добавленные. Так каждый ключ обходится один раз за свой объект.' },
      { title: 'Ключ есть, а значения разные', text: 'Если оба значения — обычные объекты, спускаемся вглубь с префиксом и объединяем результаты. Иначе сравниваем `Object.is`: он считает `NaN` равным `NaN`, а `0` и `-0` разными (в отличие от `===`).', code: `else if (!Object.is(a[k], b[k])) out.changed.push(p);` },
      { title: 'Ключ или значение undefined', text: 'Проверяем наличие ключа через `Object.hasOwn(b, k)`, а не `b[k] === undefined`: ключ со значением `undefined` — всё же ключ.' },
      { title: 'Сложность', text: 'O(n) по общему числу ключей в обоих объектах (с учётом вложенных), память O(n) под результат и O(глубина) под стек.' },
    ],
    mistakes: [
      'Проверять `if (!b[k])`: нулевые и пустые значения (`0`, `""`, `false`) будут приняты за «ключа нет».',
      'Сравнивать вложенные объекты через `!==`: два разных объекта с одинаковым содержимым всегда «разные».',
      'Забыть второй проход по ключам `b`: добавленные ключи пропадут.',
    ],
  },
  hints: [
    'Нужны два цикла: по ключам `a` (removed и changed) и по ключам `b` (added).',
    'Если оба значения — обычные объекты, вызови себя же с путём-префиксом.',
    'Наличие ключа — `Object.hasOwn(b, k)`, сравнение значений — `Object.is`.',
  ],
});
