import { exercise, quiz } from '../../src/data/types';

export const walkTree = exercise({
  id: 'algo-walk-tree',
  title: 'Обход дерева: в глубину и по уровням',
  level: 'J',
  starter: `
// Узел дерева (как упрощённый DOM): { tag: 'div', children: [узлы] }; children можно не указывать.
// preorder(root) — массив тегов в порядке обхода В ГЛУБИНУ: сначала узел, потом его дети слева направо.
// levels(root) — массив массивов тегов ПО УРОВНЯМ (в ширину): [[корень], [его дети], [внуки], ...].
function preorder(root) {
  return [];
}

function levels(root) {
  return [];
}
`,
  solution: `
function preorder(root) {
  const out = [];
  const stack = [root];
  while (stack.length) {
    const node = stack.pop();
    out.push(node.tag);
    const kids = node.children ?? [];
    for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);
  }
  return out;
}

function levels(root) {
  const out = [];
  let layer = [root];
  while (layer.length) {
    out.push(layer.map((n) => n.tag));
    layer = layer.flatMap((n) => n.children ?? []);
  }
  return out;
}
`,
  tests: `
const tree = {
  tag: 'html',
  children: [
    { tag: 'head', children: [{ tag: 'title' }] },
    { tag: 'body', children: [{ tag: 'main', children: [{ tag: 'p' }, { tag: 'p' }] }, { tag: 'footer' }] },
  ],
};

it('preorder: глубина, слева направо', () => {
  expect(preorder(tree)).toEqual(['html', 'head', 'title', 'body', 'main', 'p', 'p', 'footer']);
});

it('levels: по уровням', () => {
  expect(levels(tree)).toEqual([['html'], ['head', 'body'], ['title', 'main', 'footer'], ['p', 'p']]);
});

it('одиночный узел', () => {
  expect(preorder({ tag: 'a' })).toEqual(['a']);
  expect(levels({ tag: 'a' })).toEqual([['a']]);
});

it('глубокое дерево не переполняет стек вызовов', () => {
  let node = { tag: 'leaf' };
  for (let i = 0; i < 20000; i++) node = { tag: 'n', children: [node] };
  expect(preorder(node)).toHaveLength(20001);
  expect(levels(node)).toHaveLength(20001);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два способа ходить', text: '**В глубину (DFS)** идёт до листа, потом возвращается — так браузер строит DOM и так работает рекурсия. **В ширину (BFS)** обходит уровень за уровнем — так находят «ближайшее» (кратчайший путь).' },
      { title: 'DFS через стек', text: 'Вместо рекурсии держим свой стек. Детей кладём в обратном порядке, чтобы первым вышел самый левый. Тест на 20 000 уровней вложенности показывает, зачем: рекурсия упёрлась бы в предел стека вызовов.', code: `for (let i = kids.length - 1; i >= 0; i--) stack.push(kids[i]);` },
      { title: 'BFS по слоям', text: 'Текущий слой — массив узлов. Записываем теги слоя, а следующий слой — это все дети текущего.', code: `layer = layer.flatMap((n) => n.children ?? []);` },
    ],
    mistakes: [
      'Класть детей в стек в прямом порядке: обход пойдёт справа налево.',
      'Использовать `shift()` как очередь для BFS на больших деревьях — это O(n) на каждую операцию.',
      'Забыть `children ?? []`: у листьев поля может не быть.',
    ],
  },
  hints: [
    'DFS — стек, BFS — слои (или очередь). Структура данных определяет порядок обхода.',
    'Для preorder детей клади в стек справа налево.',
    'Для levels следующий слой — flatMap по детям текущего.',
  ],
});

export const trie = exercise({
  id: 'algo-trie',
  title: '🔧 Trie для автокомплита',
  level: 'S',
  starter: `
// createTrie() — префиксное дерево для автокомплита.
//   insert(word) — добавить слово (регистр не учитываем: приводи к нижнему);
//   has(word) — слово добавлено целиком (а не просто префикс);
//   suggest(prefix, limit = 5) — до limit слов с этим префиксом в АЛФАВИТНОМ порядке (префикс тоже слово — оно идёт первым);
//   size() — число разных слов.
// Нужно идти по буквам префикса, а не перебирать все слова.
function createTrie() {
  return {
    insert(word) {},
    has(word) {
      return false;
    },
    suggest(prefix, limit = 5) {
      return [];
    },
    size() {
      return 0;
    },
  };
}
`,
  solution: `
function createTrie() {
  const root = { next: new Map(), end: false };
  let count = 0;

  function find(prefix) {
    let node = root;
    for (const ch of prefix.toLowerCase()) {
      node = node.next.get(ch);
      if (!node) return null;
    }
    return node;
  }

  return {
    insert(word) {
      let node = root;
      for (const ch of word.toLowerCase()) {
        if (!node.next.has(ch)) node.next.set(ch, { next: new Map(), end: false });
        node = node.next.get(ch);
      }
      if (!node.end) {
        node.end = true;
        count++;
      }
    },
    has(word) {
      return find(word)?.end === true;
    },
    suggest(prefix, limit = 5) {
      const start = find(prefix);
      if (!start) return [];
      const out = [];
      const base = prefix.toLowerCase();
      (function dfs(node, acc) {
        if (out.length >= limit) return;
        if (node.end) out.push(acc);
        for (const ch of [...node.next.keys()].sort()) {
          if (out.length >= limit) return;
          dfs(node.next.get(ch), acc + ch);
        }
      })(start, base);
      return out;
    },
    size() {
      return count;
    },
  };
}
`,
  tests: `
const words = ['car', 'card', 'care', 'careful', 'cat', 'dog', 'do'];
const build = () => {
  const t = createTrie();
  words.forEach((w) => t.insert(w));
  return t;
};

it('has отличает слово от префикса', () => {
  const t = build();
  expect(t.has('car')).toBe(true);
  expect(t.has('ca')).toBe(false);
  expect(t.has('cards')).toBe(false);
  expect(t.has('')).toBe(false);
});

it('suggest: алфавитный порядок, префикс-слово первым', () => {
  const t = build();
  expect(t.suggest('car')).toEqual(['car', 'card', 'care', 'careful']);
  expect(t.suggest('ca')).toEqual(['car', 'card', 'care', 'careful', 'cat']);
  expect(t.suggest('d')).toEqual(['do', 'dog']);
});

it('limit и отсутствие совпадений', () => {
  const t = build();
  expect(t.suggest('ca', 2)).toEqual(['car', 'card']);
  expect(t.suggest('x')).toEqual([]);
  expect(t.suggest('carx')).toEqual([]);
});

it('регистр не важен, дубли не считаются', () => {
  const t = createTrie();
  t.insert('Apple');
  t.insert('apple');
  t.insert('APPLE');
  expect(t.size()).toBe(1);
  expect(t.has('aPPle')).toBe(true);
  expect(t.suggest('APP')).toEqual(['apple']);
});

it('пустой префикс возвращает первые слова по алфавиту', () => {
  expect(build().suggest('', 3)).toEqual(['car', 'card', 'care']);
});

it('работает на большом словаре', () => {
  const t = createTrie();
  for (let i = 0; i < 20000; i++) t.insert('word' + i);
  expect(t.size()).toBe(20000);
  expect(t.suggest('word1999', 3)).toEqual(['word1999', 'word19990', 'word19991']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем префиксное дерево', text: 'Автокомплит на 100 000 слов: перебирать все слова на каждое нажатие клавиши — O(n·длина). **Trie** хранит слова по буквам: общий префикс записан один раз, и поиск по префиксу стоит O(длина префикса) плюс размер ответа.' },
      { title: 'Структура', text: 'Узел — это `Map` «буква → следующий узел» и флаг `end` («здесь слово заканчивается»). Флаг нужен, чтобы отличить слово `car` от префикса в `card`.', code: `{ next: new Map(), end: false }` },
      { title: 'Поиск подсказок', text: 'Спускаемся по буквам префикса (если дороги нет — подсказок нет), затем обходим поддерево в глубину, перебирая буквы по алфавиту. Так результат уже отсортирован, а обход можно остановить, как только набрали `limit`.', code: `for (const ch of [...node.next.keys()].sort()) dfs(node.next.get(ch), acc + ch);` },
    ],
    mistakes: [
      'Забыть флаг `end`: `has("ca")` вернёт true, раз путь существует.',
      'Собирать все слова поддерева и только потом обрезать до limit: на коротком префиксе это весь словарь.',
      'Не приводить регистр одинаково в insert, has и suggest.',
    ],
  },
  hints: [
    'Узел: `{ next: Map, end: boolean }`. Общая функция `find(prefix)` спускается по буквам и возвращает узел или null.',
    'suggest = find(prefix) + DFS по буквам в алфавитном порядке; передавай накопленную строку.',
    'Прекращай обход, когда набралось limit слов.',
  ],
});

export const topoSort = exercise({
  id: 'algo-topo-sort',
  title: '🔧 Порядок сборки пакетов: топологическая сортировка',
  level: 'S',
  starter: `
// topoSort(deps) — порядок сборки пакетов монорепозитория.
//   deps: { имяПакета: [имена пакетов, от которых он зависит] }; пакеты, которые встречаются только в списках
//   зависимостей, тоже считаются существующими (без своих зависимостей).
// Верни массив имён: каждый пакет стоит ПОСЛЕ всех своих зависимостей.
// Если порядков несколько — выбирай по алфавиту (на каждом шаге из доступных берётся наименьшее имя).
// Если есть цикл — бросить Error, в сообщении которого есть слово 'cycle' и имена пакетов цикла через ' -> '
//   (например: 'cycle: a -> b -> a').
function topoSort(deps) {
  return [];
}
`,
  solution: `
function topoSort(deps) {
  const names = new Set(Object.keys(deps));
  for (const list of Object.values(deps)) for (const d of list) names.add(d);

  const indegree = new Map();
  const dependents = new Map();
  for (const n of names) {
    indegree.set(n, 0);
    dependents.set(n, []);
  }
  for (const [pkg, list] of Object.entries(deps)) {
    for (const d of new Set(list)) {
      indegree.set(pkg, indegree.get(pkg) + 1);
      dependents.get(d).push(pkg);
    }
  }

  const ready = [...names].filter((n) => indegree.get(n) === 0).sort();
  const order = [];
  while (ready.length) {
    const n = ready.shift();
    order.push(n);
    for (const p of dependents.get(n)) {
      indegree.set(p, indegree.get(p) - 1);
      if (indegree.get(p) === 0) {
        ready.push(p);
        ready.sort();
      }
    }
  }

  if (order.length < names.size) {
    // найдём цикл среди оставшихся: идём по зависимостям, пока не повторимся
    const left = new Set([...names].filter((n) => !order.includes(n)));
    const start = [...left].sort()[0];
    const path = [];
    let cur = start;
    while (!path.includes(cur)) {
      path.push(cur);
      cur = (deps[cur] ?? []).filter((d) => left.has(d)).sort()[0];
    }
    const cycle = path.slice(path.indexOf(cur)).concat(cur);
    throw new Error('cycle: ' + cycle.join(' -> '));
  }
  return order;
}
`,
  tests: `
it('зависимости идут раньше зависимых', () => {
  const order = topoSort({ ui: ['tokens', 'icons'], app: ['ui'], tokens: [], icons: [] });
  expect(order).toEqual(['icons', 'tokens', 'ui', 'app']);
});

it('пакеты, упомянутые только в зависимостях, тоже в порядке', () => {
  expect(topoSort({ app: ['react'] })).toEqual(['react', 'app']);
});

it('независимые пакеты — по алфавиту', () => {
  expect(topoSort({ c: [], a: [], b: [] })).toEqual(['a', 'b', 'c']);
});

it('ромб зависимостей: общий пакет собирается один раз', () => {
  const order = topoSort({ app: ['left', 'right'], left: ['core'], right: ['core'], core: [] });
  expect(order).toEqual(['core', 'left', 'right', 'app']);
});

it('повторы в списке зависимостей не мешают', () => {
  expect(topoSort({ b: ['a', 'a'], a: [] })).toEqual(['a', 'b']);
});

it('цикл — ошибка с путём', () => {
  expect(() => topoSort({ a: ['b'], b: ['a'] })).toThrow(/cycle: a -> b -> a/);
  expect(() => topoSort({ x: ['y'], y: ['z'], z: ['y'], ok: [] })).toThrow(/cycle: y -> z -> y/);
});

it('самозависимость — тоже цикл', () => {
  expect(() => topoSort({ a: ['a'] })).toThrow(/cycle/);
});

it('пустой граф', () => {
  expect(topoSort({})).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Задача из жизни', text: 'Монорепозиторий: `ui` зависит от `tokens`, `app` — от `ui`. Сборщик (Turborepo, Nx) обязан собрать пакеты в таком порядке, чтобы к моменту сборки зависимости уже были готовы. Это **топологическая сортировка** ориентированного графа.' },
      { title: 'Алгоритм Кана', text: 'Для каждого пакета считаем **входящую степень** — число ещё не собранных зависимостей. Собираем те, у кого 0. После сборки у всех зависимых степень уменьшается; кто дошёл до 0 — становится доступным.', code: `indegree.set(p, indegree.get(p) - 1);
if (indegree.get(p) === 0) ready.push(p);` },
      { title: 'Цикл обнаруживается сам', text: 'Если в цикле `a → b → a`, то у обоих степень никогда не станет 0, и они не попадут в результат. Значит, `order.length < names.size` — это и есть признак цикла. Чтобы показать путь, идём по зависимостям оставшихся пакетов, пока не придём к уже виденному.' },
    ],
    mistakes: [
      'Забыть про пакеты, которые встречаются только в зависимостях: у них нет ключа в `deps`.',
      'Не убрать повторы в списке: степень посчитается лишней и пакет никогда не станет доступным.',
      'Считать порядок «по алфавиту» глобальным, а не среди доступных на данном шаге.',
    ],
  },
  hints: [
    'Составь два словаря: сколько зависимостей у пакета осталось и кто зависит от него.',
    'Очередь доступных держи отсортированной, чтобы выбирать наименьшее имя.',
    'Если собрано меньше пакетов, чем есть, — цикл; путь найди, шагая по зависимостям оставшихся.',
  ],
});

export const diffTree = exercise({
  id: 'algo-diff-tree',
  title: 'Diff деревьев: что изменилось между двумя версиями',
  level: 'M',
  starter: `
// Узел: { tag, text?, children? }. diffTree(a, b) сравнивает два дерева ПО ПОЗИЦИЯМ детей (как React без key)
// и возвращает массив операций в порядке обхода в глубину:
//   { type: 'replace', path }  — у узла по пути path изменился tag (поддерево заменяется целиком, глубже не идём);
//   { type: 'text', path }     — tag тот же, но text отличается;
//   { type: 'add', path }      — у b есть ребёнок, которого нет у a;
//   { type: 'remove', path }   — у a есть ребёнок, которого нет у b.
// path — массив индексов детей от корня ([] — корень, [0, 2] — третий ребёнок первого ребёнка).
// Одинаковые деревья дают [].
function diffTree(a, b) {
  return [];
}
`,
  solution: `
function diffTree(a, b) {
  const ops = [];
  (function walk(x, y, path) {
    if (x.tag !== y.tag) {
      ops.push({ type: 'replace', path });
      return;
    }
    if ((x.text ?? '') !== (y.text ?? '')) ops.push({ type: 'text', path });
    const xs = x.children ?? [];
    const ys = y.children ?? [];
    const common = Math.min(xs.length, ys.length);
    for (let i = 0; i < common; i++) walk(xs[i], ys[i], [...path, i]);
    for (let i = common; i < ys.length; i++) ops.push({ type: 'add', path: [...path, i] });
    for (let i = common; i < xs.length; i++) ops.push({ type: 'remove', path: [...path, i] });
  })(a, b, []);
  return ops;
}
`,
  tests: `
const ul = (...items) => ({ tag: 'ul', children: items.map((t) => ({ tag: 'li', text: t })) });

it('одинаковые деревья — пустой diff', () => {
  expect(diffTree(ul('a', 'b'), ul('a', 'b'))).toEqual([]);
});

it('изменился текст листа', () => {
  expect(diffTree(ul('a', 'b'), ul('a', 'c'))).toEqual([{ type: 'text', path: [1] }]);
});

it('изменился тег: заменяем поддерево целиком, внутрь не заходим', () => {
  const a = { tag: 'div', children: [{ tag: 'p', children: [{ tag: 'b', text: 'x' }] }] };
  const b = { tag: 'div', children: [{ tag: 'section', children: [{ tag: 'i', text: 'y' }] }] };
  expect(diffTree(a, b)).toEqual([{ type: 'replace', path: [0] }]);
});

it('корень можно заменить', () => {
  expect(diffTree({ tag: 'a' }, { tag: 'b' })).toEqual([{ type: 'replace', path: [] }]);
});

it('добавление и удаление детей', () => {
  expect(diffTree(ul('a'), ul('a', 'b', 'c'))).toEqual([
    { type: 'add', path: [1] },
    { type: 'add', path: [2] },
  ]);
  expect(diffTree(ul('a', 'b', 'c'), ul('a'))).toEqual([
    { type: 'remove', path: [1] },
    { type: 'remove', path: [2] },
  ]);
});

it('вставка в начало списка без key даёт каскад изменений текста', () => {
  expect(diffTree(ul('b', 'c'), ul('a', 'b', 'c'))).toEqual([
    { type: 'text', path: [0] },
    { type: 'text', path: [1] },
    { type: 'add', path: [2] },
  ]);
});

it('операции идут в порядке обхода в глубину', () => {
  const a = { tag: 'div', text: 'x', children: [{ tag: 'p', text: '1' }, { tag: 'p', text: '2' }] };
  const b = { tag: 'div', text: 'y', children: [{ tag: 'p', text: '1!' }, { tag: 'p', text: '2' }, { tag: 'p' }] };
  expect(diffTree(a, b)).toEqual([
    { type: 'text', path: [] },
    { type: 'text', path: [0] },
    { type: 'add', path: [2] },
  ]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда задача', text: 'Сравнить два произвольных дерева точно — дорого (общий алгоритм O(n³)). React и другие библиотеки делают два допущения: элементы разных типов дают разные поддеревья, а дети сравниваются **по позиции** (или по `key`). Из-за этого diff стоит O(n).' },
      { title: 'Рекурсия по парам', text: 'Идём по парам узлов с одним путём. Разные теги — `replace` и дальше не заходим: внутри всё равно всё новое. Тот же тег — сравниваем текст и спускаемся в детей.' },
      { title: 'Хвосты', text: 'Общую часть детей сравниваем попарно. Если у нового дерева детей больше — хвост это `add`, если меньше — хвост `remove`.', code: `for (let i = common; i < ys.length; i++) ops.push({ type: 'add', path: [...path, i] });` },
      { title: 'Почему нужны key', text: 'Тест со вставкой в начало списка показывает слабость сравнения по позиции: каждая строка «изменилась». С `key` React сопоставил бы элементы по ключу и добавил бы один узел.' },
    ],
    mistakes: [
      'Заходить внутрь поддерева после смены тега и выдавать лишние операции.',
      'Сравнивать `text` без учёта отсутствия: `undefined` и пустая строка должны считаться одинаковыми.',
      'Возвращать `path` по ссылке на общий массив, который потом мутируется.',
    ],
  },
  hints: [
    'Рекурсивная функция walk(x, y, path): сначала тег, потом текст, потом дети.',
    'Для детей: общую длину сравни попарно, остаток из b — add, остаток из a — remove.',
    'Новый путь для ребёнка — [...path, i].',
  ],
});

export const traversalQuiz = quiz({
  id: 'algo-dfs-bfs-choice',
  level: 'M',
  question: 'В графе дружбы нужно найти кратчайшую цепочку знакомых между двумя людьми (каждое знакомство — одно ребро). Какой обход подходит?',
  options: [
    { text: 'BFS (в ширину): первый раз дойдя до цели, мы нашли путь с минимальным числом рёбер', correct: true, explain: 'BFS обходит вершины слоями по удалению от старта, поэтому первая встреча с целью — на кратчайшем пути.' },
    { text: 'DFS (в глубину): он быстрее добирается до далёких вершин', explain: 'DFS уходит по одной ветке вглубь и первым найдёт какой-то путь, но не обязательно кратчайший.' },
    { text: 'Любой: оба находят кратчайший путь', explain: 'Оба найдут путь, если он существует, но кратчайшим гарантированно будет только путь от BFS.' },
    { text: 'Топологическая сортировка', explain: 'Она применима к ориентированным ациклическим графам и упорядочивает вершины, а не ищет путь.' },
  ],
});
