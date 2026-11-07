import { exercise, lab, quiz } from '../../src/data/types';
import { SHA1_CODE, BYTES_CODE, OBJECTS_CODE, COMMIT_ID_CODE, BUILD_TREE_CODE } from './git-helpers';

// Общие куски. Через String.raw. Внутрь нельзя: обратные кавычки и ${.
// Все решения — обычные функции на байтах (Uint8Array), строках и Map: ни git, ни файловой системы не нужно.
// Каждая модель сверена с настоящим git (см. docs/modules/25-git.md, статус урока 02).

const HASH_BLOB_CODE = String.raw`
function hashBlob(text) {
  const body = utf8(text);
  const header = utf8('blob ' + body.length + '\0');
  return toHex(sha1(concat(header, body)));
}
`;
const PARSE_TREE_CODE = String.raw`
function parseTree(body) {
  const entries = [];
  let at = 0;
  while (at < body.length) {
    const space = body.indexOf(0x20, at);
    const nul = body.indexOf(0x00, space);
    const mode = new TextDecoder().decode(body.slice(at, space));
    const name = new TextDecoder().decode(body.slice(space + 1, nul));
    const id = toHex(body.slice(nul + 1, nul + 21));
    entries.push({ mode, name, type: mode === '40000' ? 'tree' : mode === '160000' ? 'commit' : 'blob', id });
    at = nul + 21;
  }
  return entries;
}
`;
const PARSE_COMMIT_CODE = String.raw`
// parseCommit(body) → { tree, parents, author, committer, message }: разбор тела коммита (message — без последнего перевода строки).
function parseCommit(body) {
  const text = new TextDecoder().decode(body);
  const split = text.indexOf('\n\n');
  const commit = { tree: '', parents: [], author: '', committer: '', message: text.slice(split + 2).replace(/\n$/, '') };
  for (const line of text.slice(0, split).split('\n')) {
    const space = line.indexOf(' ');
    const key = line.slice(0, space);
    const value = line.slice(space + 1);
    if (key === 'parent') commit.parents.push(value);
    else commit[key] = value;
  }
  return commit;
}
`;
const MINI_GIT_CODE = String.raw`
function createMiniGit(options) {
  const store = new Map();            // id → сырой объект (то, что лежит в .git/objects)
  const branches = new Map();         // имя ветки → id коммита (то, что лежит в .git/refs/heads)
  let head = { branch: 'main' };      // файл .git/HEAD: имя ветки или (отсоединённый HEAD) id коммита
  let index = new Map();              // путь → содержимое (индекс; рабочей папки у модели нет)
  let time = options.time;

  const read = (id) => decodeObject(store.get(id));
  const headCommit = () => (head.branch ? branches.get(head.branch) || null : head.commit);
  const treeOfCommit = (id) => parseCommit(read(id).body).tree;
  const EMPTY_TREE = idOf(encodeObject('tree', new Uint8Array(0)));
  const headTree = () => (headCommit() ? treeOfCommit(headCommit()) : EMPTY_TREE);
  // id дерева для индекса «понарошку»: во временное хранилище, чтобы ничего не записать по-настоящему
  const indexTree = () => buildTree(Object.fromEntries(index), new Map());
  const readFiles = (treeId, prefix = '') => {
    const out = new Map();
    for (const entry of parseTree(read(treeId).body)) {
      if (entry.type === 'tree') {
        for (const [path, text] of readFiles(entry.id, prefix + entry.name + '/')) out.set(path, text);
      } else {
        out.set(prefix + entry.name, new TextDecoder().decode(read(entry.id).body));
      }
    }
    return out;
  };

  return {
    add(path, content) {
      const blob = encodeObject('blob', utf8(content));
      store.set(idOf(blob), blob);
      index.set(path, content);
    },
    remove(path) {
      if (!index.delete(path)) throw new Error('no such file: ' + path);
    },
    commit(message) {
      const parent = headCommit();
      if (indexTree() === headTree()) throw new Error('nothing to commit');
      const tree = buildTree(Object.fromEntries(index), store);
      const who = { name: options.name, email: options.email, time, tz: options.tz };
      time += 60;
      const raw = encodeObject('commit', utf8(commitText({ tree, parents: parent ? [parent] : [], author: who, committer: who, message })));
      const id = idOf(raw);
      store.set(id, raw);
      if (head.branch) branches.set(head.branch, id);
      else head = { commit: id };
      return id;
    },
    branch(name) {
      if (!headCommit()) throw new Error('no commits yet');
      if (branches.has(name)) throw new Error('branch exists: ' + name);
      branches.set(name, headCommit());
    },
    checkout(target) {
      if (head.branch === target && headCommit()) return;
      if (indexTree() !== headTree()) throw new Error('uncommitted changes');
      let id;
      if (branches.has(target)) {
        id = branches.get(target);
        head = { branch: target };
      } else {
        const found = target.length < 4 ? [] : [...store.keys()].filter((key) => key.startsWith(target) && read(key).type === 'commit');
        if (found.length !== 1) throw new Error('unknown revision: ' + target);
        id = found[0];
        head = { commit: id };
      }
      index = readFiles(treeOfCommit(id));
    },
    log() {
      const out = [];
      for (let id = headCommit(); id; ) {
        const commit = parseCommit(read(id).body);
        out.push({ id, message: commit.message });
        id = commit.parents[0] || null;
      }
      return out;
    },
    head: () => ({ ...head }),
    refs: () => Object.fromEntries([...branches].sort()),
    files: () => Object.fromEntries([...index].sort()),
    catFile(id) {
      if (!store.has(id)) throw new Error('unknown object: ' + id);
      const { type, body } = read(id);
      return { type, size: body.length, body };
    },
    objectCount: () => store.size,
  };
}
`;

// Всё, что нужно, чтобы считать хеши: sha1 + помощники для байтов.
const BASE_CODE = SHA1_CODE + '\n' + BYTES_CODE;
// То же плюс «сырой» вид объекта (заголовок + тело).
const OBJECT_BASE_CODE = BASE_CODE + '\n' + OBJECTS_CODE;

// ---------------------------------------------------------------------------
// 1. hashBlob (J)
// ---------------------------------------------------------------------------

export const hashBlobExercise = exercise({
  id: 'git-objects-hash-blob',
  title: 'hashBlob: какой хеш Git даст содержимому файла',
  level: 'J',
  starter: String.raw`
// Git называет каждый объект отпечатком (хешем) его содержимого. Для содержимого файла (объект типа blob) правило такое:
//   1. взять содержимое файла как БАЙТЫ (текст в кодировке UTF-8);
//   2. приписать спереди заголовок: слово blob, пробел, длина содержимого В БАЙТАХ, нулевой байт (символ '\0');
//   3. посчитать SHA-1 от заголовка вместе с содержимым;
//   4. записать результат шестнадцатеричной строкой из 40 символов.
//
// Ниже уже лежат готовые помощники: sha1(байты) → 20 байт, utf8(текст) → байты, toHex(байты) → строка hex, concat(байты, байты, …) → склеенные байты.
//
// hashBlob(text) → строка из 40 символов 0-9a-f.
//
// Примеры (то же покажет  git hash-object):
//   hashBlob('')        → 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391'   (пустой файл)
//   hashBlob('hello\n') → 'ce013625030ba8dba906f756967f9e9ca394464a'   (заголовок 'blob 6\0', потом 6 байт содержимого)
${BASE_CODE}

function hashBlob(text) {
  return '';
}
`,
  solution: BASE_CODE + '\n' + HASH_BLOB_CODE,
  tests: String.raw`
it('известные значения: пустой файл, hello, строка из книги Pro Git', () => {
  expect(hashBlob('')).toBe('e69de29bb2d1d6434b8b29ae775ad8c2e48c5391');
  expect(hashBlob('hello\n')).toBe('ce013625030ba8dba906f756967f9e9ca394464a');
  expect(hashBlob('hello')).toBe('b6fc4c620b67d95f953a5c1c1230aaab5db5a1b0');
  expect(hashBlob('what is up, doc?')).toBe('bd9dbf5aae1a3862dd1526723246b20206e5fc37');
});

it('в заголовок идёт длина в БАЙТАХ: «привет» — 6 букв, но 12 байт', () => {
  expect(hashBlob('привет')).toBe('d22619db6d6b5f974677d16fe5af1aad771cdfd2');
});

it('результат — 40 символов из 0-9a-f', () => {
  expect(hashBlob('любой текст')).toMatch(/^[0-9a-f]{40}$/);
});

it('одинаковое содержимое — одинаковый хеш, одна лишняя буква — совсем другой', () => {
  expect(hashBlob('a\nb\n')).toBe(hashBlob('a\nb\n'));
  expect(hashBlob('hello\n')).not.toBe(hashBlob('hello'));
  expect(hashBlob('hello\n')).not.toBe(hashBlob('Hello\n'));
});
`,
  walkthrough: {
    steps: [
      {
        title: "Содержимое — это байты",
        text: "SHA-1 умеет считать отпечаток только от байтов, а не от «строки». Поэтому сначала переводим текст в байты в кодировке UTF-8 функцией `utf8`. Латинская буква занимает 1 байт, русская — 2, эмодзи — 4. Длину в заголовок кладём именно длину массива байтов (`body.length`), а не `text.length`: для `привет` это 12, а не 6.",
        code: "const body = utf8(text);",
      },
      {
        title: "Заголовок",
        text: "Заголовок — обычная строка `blob 6\\0`, тоже переведённая в байты: слово, пробел, число, нулевой байт. Он нужен, чтобы два объекта разных типов с одинаковым содержимым (blob и commit) не получили один хеш, и чтобы в хеш входила длина.",
        code: "const header = utf8('blob ' + body.length + '\\0');",
      },
      {
        title: "Склеить и посчитать",
        text: "`concat(header, body)` даёт один массив байтов, `sha1` превращает его в 20 байт отпечатка, `toHex` печатает их шестнадцатеричной строкой (каждый байт — два символа, всего 40).",
        code: "return toHex(sha1(concat(header, body)));",
      },
    ],
    mistakes: [
      "Взять `text.length` вместо длины в байтах: для латиницы совпадёт, а для кириллицы хеш будет другим — и это самая частая причина «у меня не сходится с git».",
      "Забыть нулевой байт в конце заголовка или поставить вместо него пробел: хеш получится совсем другим, ошибки при этом не будет.",
      "Считать SHA-1 только от содержимого, без заголовка: так получится хеш, которого нет ни в одном репозитории.",
    ],
  },
  hints: [
    "Сначала `const body = utf8(text);`. Длина для заголовка — `body.length`.",
    "Заголовок: `utf8('blob ' + body.length + '\\0')`. Внутри строки `'\\0'` — это один символ с кодом 0.",
    "Склейте заголовок и тело функцией `concat` и передайте результат в `sha1`, затем в `toHex`.",
  ],
});

// ---------------------------------------------------------------------------
// 2. commitId (M)
// ---------------------------------------------------------------------------

export const commitIdExercise = exercise({
  id: 'git-objects-commit-id',
  title: 'commitId: хеш коммита из его полей',
  level: 'M',
  starter: String.raw`
// Коммит в Git — тоже объект: текст из строк, который хешируется так же, как blob, только с заголовком 'commit <длина>\0'.
// Текст коммита (строки через \n):
//   tree <id корневого дерева>
//   parent <id родителя>              ← по строке на каждого родителя; у первого коммита истории их нет вовсе, у слияния две
//   author <Имя> <<почта>> <время> <пояс>
//   committer <Имя> <<почта>> <время> <пояс>
//   (пустая строка)
//   <сообщение>
//   (и ещё один перевод строки в самом конце)
//
// commitId(commit) → 40 символов hex.
//   commit = { tree, parents: [id, …], author: { name, email, time, tz }, committer: { … то же … }, message }
//   time — секунды с 1 января 1970 (число), tz — пояс строкой вида '+0300' или '-0800'; message — без перевода строки в конце.
//
// Помощники ниже: encodeObject(тип, байты) уже делает «заголовок + тело» (для blob это делали вы сами), idOf(сырой объект) → hex.
//
// Пример: tree 4b825dc642cb6eb9a060e54bf8d69288fbee4904 (пустое дерево), без родителей, author и committer
//   Ann <ann@example.com> 1700000000 +0300, сообщение 'init' → ccc59af9c0c227a84f66950db1d9b44815b301ea
${OBJECT_BASE_CODE}

function commitId(commit) {
  return '';
}
`,
  solution: OBJECT_BASE_CODE + '\n' + COMMIT_ID_CODE,
  tests: String.raw`
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const T1 = '4ddcf3071007618fa00203f516646c84d059d2f2';
const ann = (time) => ({ name: 'Ann', email: 'ann@example.com', time, tz: '+0300' });
const ROOT = 'ccc59af9c0c227a84f66950db1d9b44815b301ea';
const CHILD = 'eb48f2cb802997313a7838ca848a5b56c9e35456';

it('первый коммит: без строки parent', () => {
  expect(commitId({ tree: EMPTY, parents: [], author: ann(1700000000), committer: ann(1700000000), message: 'init' })).toBe(ROOT);
});

it('коммит с родителем: ссылка на родителя входит в хеш', () => {
  expect(commitId({ tree: T1, parents: [ROOT], author: ann(1700000060), committer: ann(1700000060), message: 'add app' })).toBe(CHILD);
});

it('слияние: две строки parent, в порядке списка', () => {
  const merge = { tree: T1, parents: [ROOT, CHILD], author: ann(1700000060), committer: ann(1700000060), message: 'merge' };
  expect(commitId(merge)).toBe('3c44ee433221e30ebea646e5cdd22c4c3daa745d');
  expect(commitId({ ...merge, parents: [CHILD, ROOT] })).not.toBe('3c44ee433221e30ebea646e5cdd22c4c3daa745d');
});

it('автор и коммитер — разные люди, время и пояс у каждого свои', () => {
  const bob = { name: 'Bob', email: 'bob@example.org', time: 1700000999, tz: '-0800' };
  expect(commitId({ tree: EMPTY, parents: [], author: ann(1700000000), committer: bob, message: 'cherry-pick' })).toBe('d60bcc409ccd5b6ad916175669abffb6414bfc80');
});

it('сообщение: русский текст (длина в байтах) и несколько строк', () => {
  const bob = { name: 'Bob', email: 'bob@example.org', time: 1700000999, tz: '-0800' };
  expect(commitId({ tree: EMPTY, parents: [], author: ann(1700000000), committer: bob, message: 'исправил баг' })).toBe('7210f6f7c110ad3c274060bfc1fc3663cd499321');
  expect(commitId({ tree: EMPTY, parents: [], author: ann(1700000000), committer: bob, message: 'title\n\nbody line' })).toBe('b7808fbbeda539c740b160bbeaad9e55aceb3199');
});

it('любое поле меняет хеш', () => {
  const base = { tree: EMPTY, parents: [], author: ann(1700000000), committer: ann(1700000000), message: 'init' };
  const id = commitId(base);
  expect(commitId({ ...base, message: 'init!' })).not.toBe(id);
  expect(commitId({ ...base, committer: ann(1700000001) })).not.toBe(id);
  expect(commitId({ ...base, author: { ...ann(1700000000), email: 'ann@example.org' } })).not.toBe(id);
});
`,
  walkthrough: {
    steps: [
      {
        title: "Строка про человека",
        text: "И `author`, и `committer` пишутся одинаково: `Имя <почта> время пояс`. Заведите маленькую функцию, чтобы не писать это дважды. Время — число секунд, а не дата; пояс — строка вроде `+0300`, её нужно вставить как есть.",
        code: "const person = (p) => p.name + ' <' + p.email + '> ' + p.time + ' ' + p.tz;",
      },
      {
        title: "Строки по порядку",
        text: "Порядок жёсткий: `tree`, затем по строке `parent` на каждого родителя, затем `author`, `committer`. У первого коммита истории родителей нет — ни одной строки `parent`, пустая строка там не нужна.",
        code: "const lines = ['tree ' + commit.tree];\nfor (const parent of commit.parents) lines.push('parent ' + parent);\nlines.push('author ' + person(commit.author), 'committer ' + person(commit.committer));",
      },
      {
        title: "Пустая строка и сообщение",
        text: "Между заголовком и сообщением — пустая строка (в массиве это пустой элемент ''). После сообщения git ставит перевод строки: если склеить массив через `\\n`, последний `\\n` нужно дописать самим.",
        code: "lines.push('', commit.message);\nconst text = lines.join('\\n') + '\\n';",
      },
      {
        title: "Хеш",
        text: "Дальше всё как у blob: `encodeObject('commit', utf8(text))` добавляет заголовок `commit <длина в байтах>\\0`, а `idOf` считает SHA-1.",
        code: "return idOf(encodeObject('commit', utf8(text)));",
      },
    ],
    mistakes: [
      "Не добавить перевод строки после сообщения: хеш не совпадёт, хотя глазами текст «такой же».",
      "Написать `parent` с пустым значением для первого коммита: у корневого коммита этой строки просто нет.",
      "Перепутать порядок родителей слияния: первый родитель — ветка, в которую вливали, и порядок входит в хеш.",
    ],
  },
  hints: [
    "Соберите массив строк и склейте его через `'\\n'`; в конце допишите ещё один `'\\n'`.",
    "Родителей может быть 0, 1 или 2 и больше: добавляйте по строке `'parent ' + id` в цикле.",
    "Между `committer` и сообщением должна стоять пустая строка — пустой элемент массива `''`.",
  ],
});

// ---------------------------------------------------------------------------
// 3. buildTree (M)
// ---------------------------------------------------------------------------

export const buildTreeExercise = exercise({
  id: 'git-objects-build-tree',
  title: 'buildTree: снимок папки в виде деревьев и blob-ов',
  level: 'M',
  starter: String.raw`
// Снимок папки в Git — дерево (tree): список записей «режим имя → хеш». Каждый файл — отдельный объект blob, каждая вложенная папка — свой tree.
// Запись дерева в «сыром» виде: режим, пробел, имя, нулевой байт, затем 20 БАЙТ хеша (не 40 символов hex, а сами 20 байт).
//   файл:  режим '100644'    папка:  режим '40000' (без нуля впереди)
// Записи идут по порядку имён, но у ПАПКИ к имени для сравнения дописывается '/': так 'a.js' (код символа 46) идёт раньше папки 'a' ('/' — код 47).
//
// buildTree(files, store) → id корневого дерева (hex). files — объект «путь → содержимое», например { 'README.md': 'hello\n', 'src/app.js': 'console.log(1)\n' }.
//   store — Map «id → сырой объект». Кладите в него КАЖДЫЙ созданный объект (все blob и все tree): store.set(id, сырой).
//   Одинаковое содержимое даёт один и тот же id, так что в Map оно окажется один раз.
//   Если одно и то же имя оказалось и файлом, и папкой ({ a: '1', 'a/b': '2' }), бросьте Error.
//   Пустой files → пустое дерево, id 4b825dc642cb6eb9a060e54bf8d69288fbee4904.
//
// Помощники: encodeObject(тип, байты) → сырой объект, idOf(сырой) → hex, fromHex(hex) → 20 байт, utf8, concat.
//
// Пример: { 'README.md': 'hello\n', 'src/app.js': 'console.log(1)\n' } → корневое дерево 4ddcf3071007618fa00203f516646c84d059d2f2, в store 4 объекта.
${OBJECT_BASE_CODE}

function buildTree(files, store) {
  return '';
}
`,
  solution: OBJECT_BASE_CODE + '\n' + BUILD_TREE_CODE,
  tests: String.raw`
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const run = (files) => {
  const store = new Map();
  const id = buildTree(files, store);
  return { id, store };
};

it('пустая папка — пустое дерево', () => {
  const { id, store } = run({});
  expect(id).toBe(EMPTY);
  expect(store.size).toBe(1);
});

it('один файл: blob плюс дерево с одной записью', () => {
  const { id, store } = run({ 'hello.txt': 'hello\n' });
  expect(id).toBe('aaa96ced2d9a1c8e72c56b253a0e2fe78393feb7');
  expect(store.size).toBe(2);
  expect(store.has('ce013625030ba8dba906f756967f9e9ca394464a')).toBe(true);
});

it('файл и вложенная папка: два blob и два дерева', () => {
  const { id, store } = run({ 'README.md': 'hello\n', 'src/app.js': 'console.log(1)\n' });
  expect(id).toBe('4ddcf3071007618fa00203f516646c84d059d2f2');
  expect(store.size).toBe(4);
  expect(store.has('6bf39f886ffb9362a2d2c1fae780940353ea5bb5')).toBe(true);
});

it('порядок ключей в объекте не влияет на результат', () => {
  const a = run({ 'README.md': 'hello\n', 'src/app.js': 'console.log(1)\n' }).id;
  const b = run({ 'src/app.js': 'console.log(1)\n', 'README.md': 'hello\n' }).id;
  expect(a).toBe(b);
});

it('сортировка: у папки к имени дописывается слэш (a-b, a.js, папка a/, a0)', () => {
  expect(run({ 'a.js': '1', 'a/b.js': '2', 'a-b': '3', a0: '4' }).id).toBe('1e2120c12e3966b322329520ce714ec4fb1fe6cb');
});

it('глубокая вложенность: по дереву на каждую папку', () => {
  const { id, store } = run({ 'a/b/c/d.txt': 'x' });
  expect(id).toBe('d303da2c3101e9ebca72fff83b757b91488b34e1');
  expect(store.size).toBe(5);
});

it('одинаковое содержимое хранится один раз', () => {
  const { id, store } = run({ 'one.txt': 'same', 'two.txt': 'same' });
  expect(id).toBe('cb5cecee66fc3387d2c336cf77b890efd2f1e24c');
  expect(store.size).toBe(2);
});

it('русские имена и содержимое', () => {
  expect(run({ 'файл.txt': 'привет\n', Zeta: 'z', beta: 'b' }).id).toBe('614407c381ff49056aa70f4decadf31ce0ca64bd');
});

it('каждый объект в store лежит под собственным хешем', () => {
  const { store } = run({ 'README.md': 'hello\n', 'src/app.js': 'console.log(1)\n', 'src/lib/x.js': '' });
  for (const [id, raw] of store) expect(idOf(raw)).toBe(id);
});

it('имя не может быть и файлом, и папкой', () => {
  expect(() => run({ a: '1', 'a/b': '2' })).toThrow();
  expect(() => run({ 'a/b': '2', a: '1' })).toThrow();
});
`,
  walkthrough: {
    steps: [
      {
        title: "Разложить пути по первой папке",
        text: "Для каждого пути смотрим на часть до первого `/`. Нет слэша — это файл верхнего уровня. Есть — это папка: запоминаем её имя и складываем остаток пути в «подфайлы». Для вложенных папок рекурсивно вызовем эту же `buildTree` на подфайлах. Удобно хранить имя → `{ content }` или `{ files }` в `Map`.",
        code: "const slash = path.indexOf('/');\nconst name = slash === -1 ? path : path.slice(0, slash);",
      },
      {
        title: "Порядок записей",
        text: "Сортируем имена по ключу: у папки это `name + '/'`, у файла просто `name`. Сравнивайте строки через `<` — для латиницы и кириллицы порядок кодов совпадает с порядком байтов UTF-8, а именно по байтам git и сортирует.",
        code: "const sortKey = (name) => (entries.get(name).files ? name + '/' : name);",
      },
      {
        title: "Записать вложенное и получить хеши",
        text: "Для файла: `encodeObject('blob', utf8(content))`, его `idOf`, положить в `store`. Для папки: рекурсивный вызов `buildTree(entry.files, store)` — он вернёт id поддерева и сам положит его объекты в `store`.",
        code: "mode = '40000';\nid = buildTree(entry.files, store);",
      },
      {
        title: "Склеить тело дерева",
        text: "Запись — `utf8(режим + ' ' + имя + '\\0')`, а следом 20 байт хеша: `fromHex(id)`. Тело дерева — все записи подряд. Сырое дерево — `encodeObject('tree', …)`; кладём его в `store` под его `idOf` и возвращаем этот id.",
        code: "parts.push(utf8(mode + ' ' + name + '\\0'), fromHex(id));\nconst tree = encodeObject('tree', concat(...parts));",
      },
    ],
    mistakes: [
      "Записать хеш в дерево 40-символьной строкой hex вместо 20 байтов: дерево получится на 20 байт длиннее, и хеш будет чужой.",
      "Сортировать имена как есть, без `/` у папок: `a` встанет раньше `a-b`, а в git папка `a` идёт после `a.js`.",
      "Записать режим папки как `040000`: в «сыром» дереве нуля впереди нет (его добавляет только команда `git ls-tree`, чтобы выровнять столбцы).",
      "Не положить в `store` промежуточные деревья или повторно записать одинаковые blob-ы: размер `store` перестанет совпадать с числом настоящих объектов.",
    ],
  },
  hints: [
    "Сначала решите задачу для плоского случая (все пути без `/`), потом добавьте папки через рекурсию.",
    "Режимы: обычный файл `'100644'`, папка `'40000'`. Хеш записи — `fromHex(id)`, ровно 20 байт.",
    "Сортируйте имена по ключу `name + '/'` для папок и `name` для файлов; сравнение — обычное `<` на строках.",
  ],
});

// ---------------------------------------------------------------------------
// 4. parseTree (M)
// ---------------------------------------------------------------------------

export const parseTreeExercise = exercise({
  id: 'git-objects-parse-tree',
  title: 'parseTree: прочитать сырое дерево, как git ls-tree',
  level: 'M',
  starter: String.raw`
// Обратная задача к buildTree: у вас есть ТЕЛО объекта tree (байты после заголовка 'tree <длина>\0') и нужно получить список записей.
// Запись: режим (цифры), пробел, имя, нулевой байт, 20 байт хеша. Следующая запись начинается сразу после этих 20 байт.
//
// parseTree(body) → массив { mode, name, type, id } в том порядке, в каком записи лежат в дереве.
//   mode — строка как в дереве ('100644', '100755', '120000', '40000', '160000');
//   type — 'tree' для режима '40000', 'commit' для '160000' (подмодуль: ссылка на коммит другого репозитория), для остальных 'blob';
//   id — 40 символов hex.
// Внимание: среди 20 байт хеша встречаются и нулевые байты, и пробелы (код 32). Поэтому нельзя резать тело по '\0' или по пробелам:
// идите по позициям — после нулевого байта сразу берите ровно 20 байт.
//
// Помощники: utf8, toHex, fromHex, concat; buildTree уже готова (ваше решение из предыдущей задачи) — тесты используют её, чтобы получить тела деревьев.
${OBJECT_BASE_CODE}
${BUILD_TREE_CODE}

function parseTree(body) {
  return [];
}
`,
  solution: OBJECT_BASE_CODE + '\n' + BUILD_TREE_CODE + '\n' + PARSE_TREE_CODE,
  tests: String.raw`
const bodyOf = (files) => {
  const store = new Map();
  const id = buildTree(files, store);
  return decodeObject(store.get(id)).body;
};

it('пустое дерево — пустой список', () => {
  expect(parseTree(new Uint8Array(0))).toEqual([]);
});

it('файл и папка: режимы, типы и хеши', () => {
  expect(parseTree(bodyOf({ 'README.md': 'hello\n', 'src/app.js': 'console.log(1)\n' }))).toEqual([
    { mode: '100644', name: 'README.md', type: 'blob', id: 'ce013625030ba8dba906f756967f9e9ca394464a' },
    { mode: '40000', name: 'src', type: 'tree', id: '6bf39f886ffb9362a2d2c1fae780940353ea5bb5' },
  ]);
});

it('записи идут в порядке дерева, а не в порядке чтения файлов', () => {
  const names = parseTree(bodyOf({ 'a.js': '1', 'a/b.js': '2', 'a-b': '3', a0: '4' })).map((e) => e.name);
  expect(names).toEqual(['a-b', 'a.js', 'a', 'a0']);
});

it('русские имена и имена с пробелами', () => {
  const entries = parseTree(bodyOf({ 'файл с пробелом.txt': 'x', 'папка/ещё.txt': 'y' }));
  expect(entries.map((e) => e.name)).toEqual(['папка', 'файл с пробелом.txt']);
});

it('в хеше есть нулевые байты и пробелы — это не должно ломать разбор', () => {
  const id = 'ab0020cd00200020002000200020002000200020';
  const body = concat(utf8('100644 first.txt\0'), fromHex(id), utf8('100644 second.txt\0'), fromHex(id));
  expect(parseTree(body)).toEqual([
    { mode: '100644', name: 'first.txt', type: 'blob', id },
    { mode: '100644', name: 'second.txt', type: 'blob', id },
  ]);
});

it('исполняемый файл, ссылка и подмодуль', () => {
  const id = 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391';
  const body = concat(
    utf8('100755 run.sh\0'), fromHex(id),
    utf8('120000 link\0'), fromHex(id),
    utf8('160000 vendor\0'), fromHex(id),
  );
  expect(parseTree(body).map((e) => [e.mode, e.type])).toEqual([
    ['100755', 'blob'],
    ['120000', 'blob'],
    ['160000', 'commit'],
  ]);
});

it('разбор и сборка обратимы: парсер читает то, что записал buildTree', () => {
  const files = { 'a/b/c.txt': '1', 'a/d.txt': '2', 'e.txt': '3' };
  const store = new Map();
  const root = buildTree(files, store);
  const top = parseTree(decodeObject(store.get(root)).body);
  expect(top.map((e) => e.name)).toEqual(['a', 'e.txt']);
  const sub = parseTree(decodeObject(store.get(top[0].id)).body);
  expect(sub.map((e) => e.name)).toEqual(['b', 'd.txt']);
});
`,
  walkthrough: {
    steps: [
      {
        title: "Идём по позиции",
        text: "Заведите переменную `at` — где начинается очередная запись — и крутите цикл, пока `at < body.length`. В теле лежат байты (`Uint8Array`), поэтому границы ищем методом `body.indexOf(код, откуда)`: пробел — код `0x20`, нулевой байт — `0x00`.",
        code: "let at = 0;\nwhile (at < body.length) {\n  const space = body.indexOf(0x20, at);\n  const nul = body.indexOf(0x00, space);",
      },
      {
        title: "Режим и имя",
        text: "Режим лежит между `at` и пробелом, имя — между пробелом и нулевым байтом. Байты переводим в текст через `new TextDecoder().decode(…)`: так русские имена читаются правильно.",
        code: "const mode = new TextDecoder().decode(body.slice(at, space));\nconst name = new TextDecoder().decode(body.slice(space + 1, nul));",
      },
      {
        title: "Хеш — ровно 20 байт",
        text: "Сразу после нулевого байта идёт хеш в 20 байт. Берём их срезом и печатаем `toHex`. Следующая запись начнётся ещё через 20 байт: `at = nul + 21`. Искать «следующий нулевой байт» вместо этого нельзя — он может оказаться внутри хеша.",
        code: "const id = toHex(body.slice(nul + 1, nul + 21));\nat = nul + 21;",
      },
      {
        title: "Тип из режима",
        text: "Тип в дереве не записан, он следует из режима: `40000` — папка (`tree`), `160000` — подмодуль (`commit`), всё остальное (`100644`, `100755`, `120000`) — содержимое файла (`blob`).",
        code: "type: mode === '40000' ? 'tree' : mode === '160000' ? 'commit' : 'blob'",
      },
    ],
    mistakes: [
      "Разбить тело `split('\\0')`: байты хеша тоже могут быть нулевыми, и записи разъедутся.",
      "Прочитать хеш как 40 символов: в дереве он хранится 20 байтами, и все следующие записи сместятся.",
      "Декодировать всё тело в строку сразу: хеш — это произвольные байты, при переводе в текст они превратятся в мусор и испортят позиции.",
    ],
  },
  hints: [
    "Не режьте тело на части заранее: держите позицию `at` и двигайте её вперёд на длину прочитанной записи.",
    "`body.indexOf(0x20, at)` находит пробел после режима, `body.indexOf(0x00, space)` — нулевой байт после имени.",
    "Хеш — это `body.slice(nul + 1, nul + 21)`; после него `at = nul + 21`.",
  ],
});

// ---------------------------------------------------------------------------
// 5. 🔧 createMiniGit (S)
// ---------------------------------------------------------------------------

export const miniGitExercise = exercise({
  id: 'git-objects-mini-git',
  title: '🔧 createMiniGit: свой git с настоящими хешами',
  level: 'S',
  starter: String.raw`
// Собираем мини-Git на тех же объектах, что у настоящего: blob, tree, commit в Map «id → сырой объект», ветки как Map «имя → id коммита», HEAD.
// Хеши ваших коммитов должны совпасть с настоящими. Готовы (ваши решения из прошлых задач): sha1, utf8, toHex, fromHex, concat, encodeObject, decodeObject, idOf,
// commitText(commit) → текст коммита, commitId, buildTree(files, store), parseTree(body), parseCommit(body) → { tree, parents, author, committer, message }.
//
// createMiniGit(options) → объект с методами. options = { name, email, time, tz }: автор и коммитер — один и тот же человек; время первого
// коммита options.time (секунды), каждый следующий на 60 секунд позже; tz — пояс, например '+0300'.
//
// Состояние: рабочей папки у модели нет, файлы лежат только в ИНДЕКСЕ (Map «путь → содержимое»). Первая ветка называется main, коммитов нет.
//
//   add(path, content)   положить файл в индекс и записать его blob в хранилище (git add)
//   remove(path)         убрать файл из индекса; Error, если его там нет (git rm)
//   commit(message)      → id нового коммита. Собрать дерево из индекса (buildTree в настоящее хранилище), родитель — текущий коммит (у первого коммита родителей нет);
//                        сдвинуть ту ветку, на которую смотрит HEAD, а при отсоединённом HEAD — сам HEAD. Если дерево совпадает с деревом текущего коммита
//                        (у пустой истории — с пустым деревом 4b825dc642cb6eb9a060e54bf8d69288fbee4904), бросить Error('nothing to commit')
//   branch(name)         создать ветку на текущем коммите. Error('no commits yet'), если коммитов ещё нет; Error('branch exists: имя'), если такая есть
//   checkout(target)     target — имя ветки или id коммита (полный или первые ≥ 4 символа, подходящий ровно один коммит).
//                        Ветка: HEAD смотрит на неё; коммит: HEAD «отсоединён» и хранит id. Индекс заменяется файлами из дерева выбранного коммита.
//                        Если индекс отличается от дерева текущего коммита — Error('uncommitted changes') и ничего не меняется.
//                        Неизвестная ветка или коммит — Error('unknown revision: ' + target). Переход на ту ветку, где уже стоим, — ничего не делает.
//   log()                массив { id, message } от текущего коммита к первому по первым родителям (пустой, если коммитов нет)
//   head()               { branch: 'main' } или { commit: id }
//   refs()               объект «имя ветки → id коммита», имена по алфавиту
//   files()              объект «путь → содержимое» из индекса, пути по алфавиту
//   catFile(id)          → { type, size, body } для любого объекта; Error('unknown object: ' + id), если такого нет
//   objectCount()        сколько объектов в хранилище
${OBJECT_BASE_CODE}
${COMMIT_ID_CODE}
${BUILD_TREE_CODE}
${PARSE_TREE_CODE}
${PARSE_COMMIT_CODE}

function createMiniGit(options) {
  return {};
}
`,
  solution: OBJECT_BASE_CODE + '\n' + COMMIT_ID_CODE + '\n' + BUILD_TREE_CODE + '\n' + PARSE_TREE_CODE + '\n' + PARSE_COMMIT_CODE + '\n' + MINI_GIT_CODE,
  tests: String.raw`
const options = { name: 'Ann', email: 'ann@example.com', time: 1700000000, tz: '+0300' };
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
const M1 = '83e78f36415de819452762718218b7651cd982d1';
const M2 = '4e4ea7f3ef0749bb3bdb2ba9a4e0b8150acd11ee';
const M3 = '3f2ab7cdbb93f3fcdf7374db87cbb55e1f2090d2';
const M4 = '96abab5810726a5c3e5afb21a920ce04d381d27a';

it('новый репозиторий: пусто, HEAD смотрит на main', () => {
  const g = createMiniGit(options);
  expect(g.log()).toEqual([]);
  expect(g.head()).toEqual({ branch: 'main' });
  expect(g.refs()).toEqual({});
  expect(g.files()).toEqual({});
  expect(g.objectCount()).toBe(0);
});

it('хеши коммитов совпадают с настоящим git (та же история, те же даты)', () => {
  const g = createMiniGit(options);
  g.add('README.md', 'hello\n');
  g.add('src/app.js', 'console.log(1)\n');
  expect(g.commit('init')).toBe(M1);
  g.add('src/app.js', 'console.log(2)\n');
  g.add('src/util.js', 'export {}\n');
  expect(g.commit('second')).toBe(M2);
  g.branch('dev');
  g.checkout('dev');
  g.add('docs/guide.md', '# guide\n');
  expect(g.commit('guide')).toBe(M3);
  g.checkout('main');
  expect(g.files()).toEqual({ 'README.md': 'hello\n', 'src/app.js': 'console.log(2)\n', 'src/util.js': 'export {}\n' });
  g.add('README.md', 'hello world\n');
  expect(g.commit('readme')).toBe(M4);
  expect(g.refs()).toEqual({ dev: M3, main: M4 });
  expect(g.log().map((e) => e.message)).toEqual(['readme', 'second', 'init']);
  expect(g.log().map((e) => e.id)).toEqual([M4, M2, M1]);
  expect(g.objectCount()).toBe(17);
});

it('ветка — просто ещё одно имя того же коммита; commit двигает только текущую', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  const first = g.commit('one');
  g.branch('dev');
  expect(g.refs()).toEqual({ dev: first, main: first });
  g.add('a.txt', '2');
  const second = g.commit('two');
  expect(g.refs()).toEqual({ dev: first, main: second });
  expect(g.head()).toEqual({ branch: 'main' });
});

it('одинаковое содержимое — один объект', () => {
  const g = createMiniGit(options);
  g.add('one.txt', 'same');
  expect(g.objectCount()).toBe(1);
  g.add('two.txt', 'same');
  expect(g.objectCount()).toBe(1);
  g.add('three.txt', 'other');
  expect(g.objectCount()).toBe(2);
});

it('нечего коммитить: пустой индекс, повторный коммит без изменений', () => {
  const g = createMiniGit(options);
  expect(() => g.commit('empty')).toThrow('nothing to commit');
  g.add('a.txt', '1');
  g.commit('one');
  expect(() => g.commit('again')).toThrow('nothing to commit');
  g.add('a.txt', '1');
  expect(() => g.commit('same content')).toThrow('nothing to commit');
  expect(g.log().length).toBe(1);
});

it('удаление файла — тоже изменение; удалить отсутствующий нельзя', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  g.add('b.txt', '2');
  g.commit('two files');
  g.remove('a.txt');
  expect(g.files()).toEqual({ 'b.txt': '2' });
  g.commit('drop a');
  expect(() => g.remove('a.txt')).toThrow();
  expect(g.catFile(g.log()[0].id).type).toBe('commit');
});

it('ветку нельзя создать до первого коммита и нельзя создать дважды', () => {
  const g = createMiniGit(options);
  expect(() => g.branch('dev')).toThrow('no commits yet');
  g.add('a.txt', '1');
  g.commit('one');
  g.branch('dev');
  expect(() => g.branch('dev')).toThrow('branch exists: dev');
  expect(() => g.branch('main')).toThrow('branch exists: main');
});

it('checkout ветки восстанавливает файлы, лишние убирает', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  g.commit('one');
  g.branch('feature');
  g.checkout('feature');
  g.add('b.txt', '2');
  g.commit('two');
  expect(Object.keys(g.files())).toEqual(['a.txt', 'b.txt']);
  g.checkout('main');
  expect(Object.keys(g.files())).toEqual(['a.txt']);
  expect(g.head()).toEqual({ branch: 'main' });
});

it('checkout не теряет несохранённую работу', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  g.commit('one');
  g.branch('dev');
  g.add('b.txt', '2');
  expect(() => g.checkout('dev')).toThrow('uncommitted changes');
  expect(g.head()).toEqual({ branch: 'main' });
  expect(g.files()).toEqual({ 'a.txt': '1', 'b.txt': '2' });
});

it('неизвестная ветка и коммит; слишком короткий префикс', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  const first = g.commit('one');
  expect(() => g.checkout('nope')).toThrow('unknown revision: nope');
  expect(() => g.checkout(first.slice(0, 3))).toThrow('unknown revision');
  expect(() => g.checkout('0000000')).toThrow('unknown revision');
});

it('на пустой истории даже main выбрать нельзя (как в git)', () => {
  const g = createMiniGit(options);
  expect(() => g.checkout('main')).toThrow('unknown revision: main');
});

it('отсоединённый HEAD: коммит двигает только HEAD, ветки стоят на месте', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  const first = g.commit('one');
  g.add('a.txt', '2');
  const second = g.commit('two');
  g.checkout(first.slice(0, 7));
  expect(g.head()).toEqual({ commit: first });
  expect(g.files()).toEqual({ 'a.txt': '1' });
  g.add('b.txt', 'x');
  const lost = g.commit('detached');
  expect(g.head()).toEqual({ commit: lost });
  expect(g.refs()).toEqual({ main: second });
  expect(g.log().map((e) => e.message)).toEqual(['detached', 'one']);
  g.checkout('main');
  expect(g.files()).toEqual({ 'a.txt': '2' });
  expect(g.catFile(lost).type).toBe('commit');
  expect(g.log().map((e) => e.message)).toEqual(['two', 'one']);
});

it('в отсоединённом состоянии можно по полному id перейти обратно и создать ветку', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  const first = g.commit('one');
  g.checkout(first);
  expect(g.head()).toEqual({ commit: first });
  g.branch('rescue');
  expect(g.refs()).toEqual({ main: first, rescue: first });
});

it('catFile: тип, размер и тело любого объекта', () => {
  const g = createMiniGit(options);
  g.add('hello.txt', 'hello\n');
  const blob = g.catFile('ce013625030ba8dba906f756967f9e9ca394464a');
  expect(blob.type).toBe('blob');
  expect(blob.size).toBe(6);
  const id = g.commit('init');
  const commit = g.catFile(id);
  expect(commit.type).toBe('commit');
  expect(new TextDecoder().decode(commit.body)).toContain('tree aaa96ced2d9a1c8e72c56b253a0e2fe78393feb7');
  expect(() => g.catFile('f'.repeat(40))).toThrow('unknown object');
});

it('checkout той ветки, где уже стоим, ничего не делает — даже при несохранённой работе', () => {
  const g = createMiniGit(options);
  g.add('a.txt', '1');
  g.commit('one');
  g.add('b.txt', '2');
  expect(() => g.checkout('main')).not.toThrow();
  expect(g.files()).toEqual({ 'a.txt': '1', 'b.txt': '2' });
  expect(g.head()).toEqual({ branch: 'main' });
});

it('checkout принимает только коммиты: id блоба или дерева — «неизвестная ревизия»', () => {
  const g = createMiniGit(options);
  g.add('hello.txt', 'hello\n');
  const commit = g.commit('init');
  const tree = new TextDecoder().decode(g.catFile(commit).body).match(/tree ([0-9a-f]{40})/)[1];
  expect(() => g.checkout('ce013625030ba8dba906f756967f9e9ca394464a')).toThrow('unknown revision');
  expect(() => g.checkout(tree)).toThrow('unknown revision');
  expect(() => g.checkout(tree.slice(0, 8))).toThrow('unknown revision');
  expect(g.head()).toEqual({ branch: 'main' });
});

it('вложенные папки: checkout возвращает файлы по полным путям', () => {
  const g = createMiniGit(options);
  g.add('src/lib/util.js', 'u');
  g.add('src/app.js', 'a');
  g.add('readme', 'r');
  g.commit('one');
  g.branch('base');
  g.add('src/lib/extra.js', 'e');
  g.remove('readme');
  g.commit('two');
  g.checkout('base');
  expect(g.files()).toEqual({ readme: 'r', 'src/app.js': 'a', 'src/lib/util.js': 'u' });
  g.checkout('main');
  expect(g.files()).toEqual({ 'src/app.js': 'a', 'src/lib/extra.js': 'e', 'src/lib/util.js': 'u' });
});

it('refs и files отдают ключи по алфавиту, как бы их ни добавляли', () => {
  const g = createMiniGit(options);
  g.add('b.txt', '2');
  g.add('a.txt', '1');
  g.add('c/x', '3');
  const id = g.commit('one');
  g.branch('zeta');
  g.branch('alpha');
  expect(Object.keys(g.refs())).toEqual(['alpha', 'main', 'zeta']);
  expect(Object.keys(g.files())).toEqual(['a.txt', 'b.txt', 'c/x']);
  expect(g.refs()).toEqual({ alpha: id, main: id, zeta: id });
});

it('objectCount: блобы, деревья и коммит считаются по одному, повторы не добавляются', () => {
  const g = createMiniGit(options);
  expect(g.objectCount()).toBe(0);
  g.add('hello.txt', 'hello\n');
  expect(g.objectCount()).toBe(1);
  g.add('copy.txt', 'hello\n');           // то же содержимое — тот же блоб
  expect(g.objectCount()).toBe(1);
  g.commit('one');                         // + корневое дерево + коммит
  expect(g.objectCount()).toBe(3);
  g.add('dir/a.txt', '1');                 // + блоб
  g.commit('two');                         // + корневое дерево, + дерево dir, + коммит
  expect(g.objectCount()).toBe(7);
});

it('неудачный commit не расходует время: следующий настоящий коммит получает options.time + 60', () => {
  const g = createMiniGit(options);
  g.add('a', '1');
  g.commit('a');
  expect(() => g.commit('again')).toThrow('nothing to commit');
  g.add('a', '2');
  const b = g.commit('b');
  expect(new TextDecoder().decode(g.catFile(b).body)).toContain('committer Ann <ann@example.com> 1700000060 +0300');
});

it('log идёт от текущего коммита к первому и показывает сообщения как есть; после checkout старого коммита — только его предков', () => {
  const g = createMiniGit(options);
  g.add('f', '1');
  const one = g.commit('first line\n\nbody');
  g.add('f', '2');
  g.commit('second');
  expect(g.log().map((e) => e.message)).toEqual(['second', 'first line\n\nbody']);
  g.checkout(one);
  expect(g.log()).toEqual([{ id: one, message: 'first line\n\nbody' }]);
});

it('время коммитов: первый — options.time, каждый следующий на 60 секунд позже', () => {
  const g = createMiniGit(options);
  g.add('a', '1');
  const a = g.commit('a');
  g.add('a', '2');
  const b = g.commit('b');
  expect(new TextDecoder().decode(g.catFile(a).body)).toContain('author Ann <ann@example.com> 1700000000 +0300');
  expect(new TextDecoder().decode(g.catFile(b).body)).toContain('committer Ann <ann@example.com> 1700000060 +0300');
});
`,
  walkthrough: {
    steps: [
      {
        title: "Состояние: три хранилища и HEAD",
        text: "Всё, что есть в Git, укладывается в четыре переменные: `store` (Map «id → сырой объект»), `branches` (Map «имя → id коммита»), `head` (`{ branch }` или `{ commit }`) и `index` (Map «путь → содержимое»). Время для следующего коммита — пятая, число.",
        code: "const store = new Map();\nconst branches = new Map();\nlet head = { branch: 'main' };\nlet index = new Map();\nlet time = options.time;",
      },
      {
        title: "Вспомогательное: текущий коммит и деревья",
        text: "`headCommit()` — id коммита, на который смотрит HEAD: для ветки его берут из `branches`, для отсоединённого HEAD — прямо из `head.commit`. Чтобы узнать, есть ли что коммитить, сравниваем дерево индекса с деревом текущего коммита. Дерево индекса строим во ВРЕМЕННЫЙ `new Map()`, чтобы проверка ничего не записала в настоящее хранилище.",
        code: "const headCommit = () => (head.branch ? branches.get(head.branch) || null : head.commit);\nconst indexTree = () => buildTree(Object.fromEntries(index), new Map());",
      },
      {
        title: "add и commit",
        text: "`add` кладёт blob в хранилище и содержимое в индекс. `commit`: если дерево индекса равно дереву HEAD — ошибка `nothing to commit`. Иначе строим дерево уже в настоящее хранилище, собираем текст коммита (`commitText`), кладём сырой объект, а затем двигаем ссылку: ветку, если HEAD на ветке, иначе сам HEAD. Время после коммита увеличиваем на 60.",
        code: "const raw = encodeObject('commit', utf8(commitText({ tree, parents, author: who, committer: who, message })));\nconst id = idOf(raw);\nstore.set(id, raw);\nif (head.branch) branches.set(head.branch, id);\nelse head = { commit: id };",
      },
      {
        title: "checkout: переставить HEAD и перечитать файлы",
        text: "Сначала защита: если индекс отличается от дерева HEAD — ошибка. Потом определяем, что за цель: имя ветки или (префикс) id коммита. Для коммита ищем среди ключей `store` те, что начинаются с префикса и имеют тип `commit`; нужен ровно один. После перестановки HEAD индекс пересобираем из дерева коммита рекурсивным обходом `parseTree`.",
        code: "index = readFiles(treeOfCommit(id));",
      },
      {
        title: "log, catFile и остальное",
        text: "`log` идёт по первым родителям от текущего коммита: читает объект, берёт `message`, переходит к `parents[0]`. `refs` и `files` возвращают обычные объекты с ключами по алфавиту. `catFile` отдаёт тип, размер и байты тела; `objectCount` — `store.size`.",
      },
    ],
    mistakes: [
      "Строить дерево индекса для проверки сразу в настоящее хранилище: после неудачного `commit` в нём окажутся лишние объекты, и `objectCount` перестанет совпадать с git.",
      "Сдвигать ветку при отсоединённом HEAD: тогда «потерянный» коммит случайно попадёт в историю чужой ветки. Отсоединённый HEAD двигается сам.",
      "Забыть `time += 60` или сдвинуть время до сборки объекта: хеши коммитов разойдутся с настоящими.",
      "В `checkout` не проверять тип найденного объекта: префикс из 4 символов может совпасть и с blob или tree.",
    ],
  },
  hints: [
    "Начните с `add`, `commit` и `log` на одной ветке без `checkout`; тест «хеши совпадают» пройдёт, когда добавите `branch` и `checkout`.",
    "`commit` должен сравнивать деревья: построенное из индекса и дерево текущего коммита (`parseCommit(...).tree`, а для пустой истории — id пустого дерева).",
    "Для `checkout` нужна функция «прочитать дерево целиком в Map путь → текст»: рекурсивно по `parseTree`, для записей-папок добавляйте к пути префикс `имя + '/'`.",
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const dedupeQuiz = quiz({
  id: 'git-objects-dedupe-quiz',
  level: 'J',
  question: 'В репозитории два файла с одним и тем же текстом: README.md и docs/README.md. Сколько объектов типа blob git создаст для этих двух файлов?',
  options: [
    { text: 'Один: blob хранит только содержимое, а оба файла ссылаются на него из деревьев под своими именами', correct: true, explain: 'Хеш blob считается от заголовка и содержимого, имени файла в нём нет. Одинаковое содержимое — одинаковый хеш — одна запись в хранилище. В дереве корня есть запись «README.md → хеш», в дереве docs — запись «README.md → тот же хеш».' },
    { text: 'Два: у каждого файла свой путь, поэтому и объект свой', explain: 'Путь в blob не входит. Он хранится в деревьях, поэтому одинаковые файлы в разных местах ничего не стоят в размере репозитория.' },
    { text: 'Два, но git сожмёт их дельтой при git gc', explain: 'Дельта-сжатие в pack-файлах нужно для ПОХОЖИХ объектов. Здесь объект с самого начала один, и сжимать нечего.' },
    { text: 'Ни одного: blob создаётся только при коммите, а коммита ещё нет', explain: 'Blob записывается уже на git add (в этот момент файл попадает в индекс). Коммит добавляет деревья и сам объект-коммит.' },
  ],
});

export const pathQuiz = quiz({
  id: 'git-objects-path-quiz',
  level: 'M',
  question: 'В проекте файл src/components/ui/button.js лежит на глубине три папки. Вы правите одну строку в нём и делаете коммит. Сколько НОВЫХ объектов появится в хранилище (остальные файлы не менялись)?',
  options: [
    { text: 'Шесть: один blob (новое содержимое), четыре tree (ui, components, src и корень), один commit', correct: true, explain: 'Новое содержимое — новый blob. Его хеш другой, значит, запись в дереве ui другая — значит, дерево ui тоже новое; за ним по цепочке меняются components, src и корневое дерево. Плюс сам коммит. Остальные blob и деревья переиспользуются: например, рядом лежащие src/utils остались прежними.' },
    { text: 'Два: новый blob и новый commit', explain: 'Дерево, в котором лежит файл, ссылается на blob по хешу. Хеш blob изменился, значит изменилось и содержимое дерева, а с ним и его хеш; так по цепочке до корня.' },
    { text: 'Один: изменённый файл целиком', explain: 'Git не хранит «файлы отдельно от структуры»: коммит — это корневое дерево, а у него новый хеш, как только хоть что-то внутри изменилось.' },
    { text: 'Столько же, сколько файлов в проекте: git пересоздаёт снимок целиком', explain: 'Снимок «целиком» возможен именно потому, что неизменённые файлы и папки переиспользуются по хешу. Создаются только объекты на пути от изменённого файла до корня.' },
  ],
});

export const detachedQuiz = quiz({
  id: 'git-objects-detached-quiz',
  level: 'M',
  question: 'Вы выполнили git switch --detach 3f2a1c9 (старый коммит), сделали там два коммита, а затем git switch main. Что произошло с этими двумя коммитами?',
  options: [
    { text: 'Объекты остались в .git/objects, но ни одна ветка на них не указывает: найти их можно по хешу, который git напечатал при переключении, и «подвесить» к ней ветку командой git branch имя хеш', correct: true, explain: 'Коммиты — неизменяемые объекты, переключение их не трогает. Но достижимы они были только через HEAD, а HEAD теперь снова на main. Пока их не убрала сборка мусора (git gc через несколько недель), хеш можно найти (в выводе git switch и в git reflog, о нём — в следующем уроке) и создать ветку.' },
    { text: 'Они переехали в ветку main, потому что HEAD всегда принадлежит текущей ветке', explain: 'В отсоединённом состоянии HEAD хранит хеш напрямую и ни к какой ветке не относится. Ветка main при этом не двигалась.' },
    { text: 'Они немедленно удалены: без ветки коммит не существует', explain: 'Удаляет только сборка мусора, и не сразу. Объект в хранилище остаётся, пока git gc не посчитает его старым и недостижимым.' },
    { text: 'git switch main отказался переключаться, пока вы не создадите ветку', explain: 'Git только предупреждает: «you are leaving 2 commits behind» и печатает команду для спасения, но переключение выполняет.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

const HASHOBJ_SCRIPT = String.raw`
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const sha1 = (bytes) => createHash('sha1').update(bytes).digest();
${BYTES_CODE}
${HASH_BLOB_CODE}

for (const file of process.argv.slice(2)) {
  const mine = hashBlob(readFileSync(file, 'utf8'));
  const real = execFileSync('git', ['hash-object', file], { encoding: 'utf8' }).trim();
  console.log(file + ': ' + mine + ' ' + real + (mine === real ? ' совпало' : ' РАЗНЫЕ'));
}
`;

const OBJECTS_SCRIPT = String.raw`
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const sha1 = (bytes) => createHash('sha1').update(bytes).digest();
${BYTES_CODE}
${OBJECTS_CODE}
${COMMIT_ID_CODE}
${BUILD_TREE_CODE}
${PARSE_COMMIT_CODE}

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const rev = process.argv[2] || 'HEAD';

// 1. дерево: читаем файлы коммита с диска (в чистой папке они совпадают с коммитом) и строим дерево своей buildTree
const files = {};
for (const path of git('ls-tree', '-r', '--name-only', rev).split('\n')) files[path] = readFileSync(path, 'utf8');
const mineTree = buildTree(files, new Map());
const realTree = git('rev-parse', rev + '^{tree}');
console.log('дерево: ' + mineTree + ' ' + realTree + (mineTree === realTree ? ' совпало' : ' РАЗНЫЕ'));

// 2. коммит: разбираем настоящий коммит на поля и считаем хеш своей commitId
const parsed = parseCommit(new Uint8Array(execFileSync('git', ['cat-file', 'commit', rev])));
const person = (line) => {
  const m = line.match(/^(.*) <(.*)> (\d+) ([+-]\d{4})$/);
  return { name: m[1], email: m[2], time: Number(m[3]), tz: m[4] };
};
const mineCommit = commitId({ tree: parsed.tree, parents: parsed.parents, author: person(parsed.author), committer: person(parsed.committer), message: parsed.message });
const realCommit = git('rev-parse', rev);
console.log('коммит: ' + mineCommit + ' ' + realCommit + (mineCommit === realCommit ? ' совпало' : ' РАЗНЫЕ'));
`;

export const gitObjectsLab = lab({
  id: 'git-objects-lab',
  title: 'Заглянуть внутрь .git: объекты, деревья, коммиты, ссылки',
  level: 'S',
  goal: 'на настоящем git увидеть всё, что вы моделировали: посчитать хеш файла вручную и командой, записать blob, найти его файл в `.git/objects`, увидеть дерево и коммит, убедиться, что одинаковые файлы хранятся один раз, что ветка — это файл с хешем, а `HEAD` — файл со ссылкой, и что ваши `buildTree` и `commitId` воспроизводят настоящие хеши. GitHub не нужен.',
  requires: ['Git 2.30+', 'Node.js 20+', 'терминал bash или zsh'],
  steps: [
    {
      title: 'Репозиторий и хеш без записи',
      text: 'Создаём папку и репозиторий. Имя, почта и (в следующих шагах) даты коммитов заданы жёстко: тогда у вас получатся **те же хеши, что в уроке**. Файл `hello.txt` содержит ровно `hello\\n` (шесть байт). `git hash-object` только считает хеш — ничего не записывает, поэтому в `.git/objects` по-прежнему нет ни одного файла (`find … -type f` ничего не находит, `wc -l` печатает `0`).',
      commands: String.raw`
mkdir git-objects
cd git-objects
git init -q -b main
git config user.name "Ann"
git config user.email "ann@example.com"
printf "*.mjs\n*.tmp\n" >> .git/info/exclude
printf 'hello\n' > hello.txt
git hash-object hello.txt
find .git/objects -type f | wc -l
`,
      expected: 'хеш `ce013625030ba8dba906f756967f9e9ca394464a` и число `0`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: '^ce013625030ba8dba906f756967f9e9ca394464a$', fail: 'Для файла с текстом `hello` и переводом строки хеш всегда `ce01362…` (на любой машине). Если у тебя другой, в файле другое содержимое — проверь, что команда `printf \'hello\\n\' > hello.txt` выполнена как есть.' },
          { re: '^\\s*0$', fail: 'Ожидалась последняя строка `0`: `hash-object` без флага `-w` ничего не записывает в `.git/objects`.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
ce013625030ba8dba906f756967f9e9ca394464a
       0
`,
      },
      hints: ['Если `git init -b main` не знает флаг `-b` (старый Git), выполни `git init` и затем `git branch -m main`.'],
    },
    {
      title: 'Записать blob и прочитать его',
      text: 'Флаг `-w` (write) записывает объект. Теперь в `.git/objects` один файл: первые два символа хеша — имя папки, остальные 38 — имя файла (так файлов в одной папке не слишком много). Читать этот файл `cat`-ом бесполезно — он сжат, поэтому для просмотра есть `git cat-file`: `-t` печатает тип, `-s` размер в байтах, `-p` содержимое «красиво».',
      commands: String.raw`
git hash-object -w hello.txt
find .git/objects -type f
git cat-file -t ce01362
git cat-file -s ce01362
git cat-file -p ce01362
`,
      expected: 'хеш, путь `.git/objects/ce/013625…`, затем `blob`, `6` и `hello`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^\\.git/objects/ce/013625030ba8dba906f756967f9e9ca394464a$', fail: 'Файл объекта должен лежать в папке `ce` под именем из остальных 38 символов хеша.' },
          { re: '^blob$', fail: 'Тип объекта — `blob` (содержимое файла).' },
          { re: '^6$', fail: 'Размер — 6 байт: пять букв и перевод строки. Заголовок `blob 6\\0` сюда не входит.' },
          { re: '^hello$', fail: 'Команда `git cat-file -p` должна напечатать содержимое файла — `hello`.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
ce013625030ba8dba906f756967f9e9ca394464a
.git/objects/ce/013625030ba8dba906f756967f9e9ca394464a
blob
6
hello
`,
      },
    },
    {
      title: 'Ваш hashBlob против git',
      text: 'Сохраняем в `hashobj.mjs` вашу функцию `hashBlob` (в таком виде, как в задаче) с одним отличием: SHA-1 здесь берётся из `node:crypto`, а не из нашей функции. Скрипт для каждого файла считает хеш у себя и спрашивает у `git hash-object`. Проверяем пустой файл, русский текст без перевода строки (12 байт) и два файла с несколькими строками.',
      file: { path: 'hashobj.mjs', code: HASHOBJ_SCRIPT },
      commands: String.raw`
printf '' > empty.tmp
printf 'привет' > ru.tmp
printf 'a\nb\n' > two.tmp
node hashobj.mjs hello.txt empty.tmp ru.tmp two.tmp
`,
      expected: 'четыре строки с пометкой `совпало`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод скрипта:',
        rules: [
          { re: '^hello\\.txt: ce013625030ba8dba906f756967f9e9ca394464a ce013625030ba8dba906f756967f9e9ca394464a совпало$', fail: 'Для hello.txt оба хеша должны быть `ce01362…`.' },
          { re: '^empty\\.tmp: e69de29bb2d1d6434b8b29ae775ad8c2e48c5391 e69de29bb2d1d6434b8b29ae775ad8c2e48c5391 совпало$', fail: 'Пустой файл всегда даёт `e69de29…`.' },
          { re: '^ru\\.tmp: d22619db6d6b5f974677d16fe5af1aad771cdfd2 d22619db6d6b5f974677d16fe5af1aad771cdfd2 совпало$', fail: 'Русское слово — 12 байт. Если хеши разные, проверь, что длина в заголовке — это `body.length` (байты), а не длина строки.' },
          { re: '^two\\.tmp: \\w{40} \\w{40} совпало$', fail: 'Для two.tmp хеши должны совпасть.' },
        ],
        reject: [{ re: 'РАЗНЫЕ|Error', fail: 'Хеши разошлись или скрипт упал: сравни скрипт с вашим решением `hashBlob`.' }],
        sample: `
hello.txt: ce013625030ba8dba906f756967f9e9ca394464a ce013625030ba8dba906f756967f9e9ca394464a совпало
empty.tmp: e69de29bb2d1d6434b8b29ae775ad8c2e48c5391 e69de29bb2d1d6434b8b29ae775ad8c2e48c5391 совпало
ru.tmp: d22619db6d6b5f974677d16fe5af1aad771cdfd2 d22619db6d6b5f974677d16fe5af1aad771cdfd2 совпало
two.tmp: 422c2b7ab3b3c668038da977e4e93a5fc623169c 422c2b7ab3b3c668038da977e4e93a5fc623169c совпало
`,
      },
      hints: ['Файл `hashobj.mjs` скрыт от `git status` строкой в `.git/info/exclude` (шаг 1) — как и `*.tmp`.'],
    },
    {
      title: 'Дерево: индекс и снимок',
      text: 'Создаём папки и копию файла: `docs/hello.txt` с тем же текстом, что `hello.txt`. После `git add` команда `git ls-files -s` печатает содержимое индекса: режим, хеш, номер стадии (0 — обычный файл, как в 25/01) и путь. `git write-tree` превращает индекс в дерево и печатает его хеш. `git cat-file -p` показывает записи корневого дерева, `git ls-tree -r` — всё дерево, включая вложенные папки.',
      commands: String.raw`
mkdir src docs
printf 'console.log(1)\n' > src/app.js
cp hello.txt docs/hello.txt
git add -A
git ls-files -s
TREE=$(git write-tree)
echo "tree: $TREE"
git cat-file -p $TREE
git ls-tree -r $TREE
`,
      expected: 'в индексе три файла, у `docs/hello.txt` и `hello.txt` один и тот же хеш; в корневом дереве три записи (docs, hello.txt, src).',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^100644 ce013625030ba8dba906f756967f9e9ca394464a 0\\tdocs/hello\\.txt$', fail: 'В индексе должна быть строка `100644 ce01362… 0<TAB>docs/hello.txt`. Режим 100644 — обычный файл, 0 — стадия.' },
          { re: '^100644 ce013625030ba8dba906f756967f9e9ca394464a 0\\thello\\.txt$', fail: 'У hello.txt тот же хеш `ce01362…`, что и у копии в docs: содержимое одно.' },
          { re: '^100644 e14c4f2a9561ade31986f9319d5c639094509905 0\\tsrc/app\\.js$', fail: 'Для `console.log(1)` с переводом строки хеш `e14c4f2…`.' },
          { re: '^tree: [0-9a-f]{40}$', fail: 'Команда `git write-tree` должна напечатать хеш дерева.' },
          { re: '^040000 tree [0-9a-f]{40}\\tdocs$', fail: 'В корневом дереве должна быть запись о папке docs: `040000 tree … docs` (режим папки в дереве хранится как `40000`, а `cat-file -p` выравнивает его нулём).' },
          { re: '^040000 tree [0-9a-f]{40}\\tsrc$', fail: 'В корневом дереве должна быть запись о папке src.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
100644 ce013625030ba8dba906f756967f9e9ca394464a 0	docs/hello.txt
100644 ce013625030ba8dba906f756967f9e9ca394464a 0	hello.txt
100644 e14c4f2a9561ade31986f9319d5c639094509905 0	src/app.js
tree: aaddbd752e43cb9cc53b0cd6375efb3d5e7fbc0e
040000 tree aaa96ced2d9a1c8e72c56b253a0e2fe78393feb7	docs
100644 blob ce013625030ba8dba906f756967f9e9ca394464a	hello.txt
040000 tree 6bf39f886ffb9362a2d2c1fae780940353ea5bb5	src
100644 blob ce013625030ba8dba906f756967f9e9ca394464a	docs/hello.txt
100644 blob ce013625030ba8dba906f756967f9e9ca394464a	hello.txt
100644 blob e14c4f2a9561ade31986f9319d5c639094509905	src/app.js
`,
      },
    },
    {
      title: 'Коммит и его поля',
      text: 'Коммитим с фиксированными датами: `GIT_AUTHOR_DATE` и `GIT_COMMITTER_DATE` задают время и пояс вручную (секунды с 1970 года и `+0300`). Поэтому хеш коммита будет у всех одинаковым. `git cat-file -p HEAD` печатает ровно тот текст, который мы хешировали в `commitId`: `tree`, `author`, `committer`, пустая строка, сообщение. Строки `parent` нет — это первый коммит.',
      commands: String.raw`
export GIT_AUTHOR_DATE="1700000000 +0300"
export GIT_COMMITTER_DATE="1700000000 +0300"
git commit -q -m init
git cat-file -p HEAD
git cat-file -t HEAD
git cat-file -s HEAD
`,
      expected: 'строки `tree …`, `author Ann <ann@example.com> 1700000000 +0300`, `committer …`, пустая, `init`; затем `commit` и размер.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^tree [0-9a-f]{40}$', fail: 'Первая строка коммита: `tree` и хеш корневого дерева.' },
          { re: '^author Ann <ann@example\\.com> 1700000000 \\+0300$', fail: 'Строка автора должна быть `author Ann <ann@example.com> 1700000000 +0300`. Проверь `git config user.name/user.email` и переменные `GIT_AUTHOR_DATE`/`GIT_COMMITTER_DATE`.' },
          { re: '^committer Ann <ann@example\\.com> 1700000000 \\+0300$', fail: 'Строка коммитера должна совпасть со строкой автора.' },
          { re: '^init$', fail: 'После пустой строки идёт сообщение — `init`.' },
          { re: '^commit$', fail: 'Тип объекта — `commit`.' },
        ],
        reject: [
          { re: '^parent ', fail: 'У первого коммита нет родителя. Если строка `parent` есть, значит репозиторий уже содержал коммиты — начни шаги заново в чистой папке.' },
          { re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' },
        ],
        sample: `
tree aaddbd752e43cb9cc53b0cd6375efb3d5e7fbc0e
author Ann <ann@example.com> 1700000000 +0300
committer Ann <ann@example.com> 1700000000 +0300

init
commit
147
`,
      },
      hints: ['Если `git commit` просит указать личность, шаг 1 выполнен не в той папке: `git config user.name "Ann"` и `git config user.email "ann@example.com"` нужно запускать внутри `git-objects`.'],
    },
    {
      title: 'Ваши buildTree и commitId против git',
      text: 'Скрипт `objects.mjs` собирает из ваших решений `buildTree`, `commitId` и `parseCommit` (SHA-1 снова из `node:crypto`). Он читает файлы коммита, строит дерево своей функцией и сравнивает с `git rev-parse HEAD^{tree}`. Затем разбирает настоящий коммит на поля и считает его хеш своей `commitId`. Хеш коммита в этой лабе у всех один и тот же — `24f6dbf7f4389e1f6e9343fa4dd7e5fae5366e3e`: имя, почта, даты и содержимое заданы жёстко.',
      file: { path: 'objects.mjs', code: OBJECTS_SCRIPT },
      commands: String.raw`
node objects.mjs HEAD
`,
      expected: 'две строки с пометкой `совпало`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод скрипта:',
        rules: [
          { re: '^дерево: ([0-9a-f]{40}) \\1 совпало$', fail: 'Твоя `buildTree` построила другое дерево, чем git. Проверь сортировку (слэш у папок) и 20 байт хеша вместо 40 символов.' },
          { re: '^коммит: ([0-9a-f]{40}) \\1 совпало$', fail: 'Твоя `commitId` посчитала другой хеш, чем git. Проверь перевод строки после сообщения и порядок строк.' },
        ],
        reject: [{ re: 'РАЗНЫЕ|Error', fail: 'Результаты разошлись или скрипт упал — смотри первую ошибку.' }],
        sample: `
дерево: aaddbd752e43cb9cc53b0cd6375efb3d5e7fbc0e aaddbd752e43cb9cc53b0cd6375efb3d5e7fbc0e совпало
коммит: 24f6dbf7f4389e1f6e9343fa4dd7e5fae5366e3e 24f6dbf7f4389e1f6e9343fa4dd7e5fae5366e3e совпало
`,
      },
    },
    {
      title: 'Второй коммит: что переиспользуется',
      text: 'Правим один файл и коммитим на минуту позже. Команда `git ls-tree HEAD~1` показывает корневое дерево первого коммита, `git ls-tree HEAD` — второго: хеши `docs` и `hello.txt` не изменились, изменился только `src`. Теперь в хранилище `blob`-ов три (`hello`, `console.log(1)`, `console.log(2)`), деревьев пять (по три в первом коммите — корень, `docs`, `src` — и новые корень и `src` во втором), коммитов два. Команда `git cat-file --batch-all-objects --batch-check=…` перечисляет все объекты, `sort | uniq -c` считает их по типам.',
      commands: String.raw`
printf 'console.log(2)\n' > src/app.js
export GIT_AUTHOR_DATE="1700000060 +0300"
export GIT_COMMITTER_DATE="1700000060 +0300"
git commit -q -a -m second
echo "--- HEAD~1:"; git ls-tree HEAD~1
echo "--- HEAD:"; git ls-tree HEAD
echo "--- объекты по типам:"
git cat-file --batch-all-objects --batch-check='%(objecttype)' | sort | uniq -c
`,
      expected: 'в двух `ls-tree` одинаковые хеши у `docs` и `hello.txt` и разный у `src`; объектов: `3 blob`, `5 tree`, `2 commit`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^\\s*3 blob$', fail: 'Должно быть 3 blob-а: `hello`, `console.log(1)` и `console.log(2)` (копия в docs — тот же blob, что hello.txt).' },
          { re: '^\\s*5 tree$', fail: 'Должно быть 5 деревьев: три от первого коммита (корень, docs, src) и два новых (корень и src).' },
          { re: '^\\s*2 commit$', fail: 'Должно быть 2 коммита.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
--- HEAD~1:
040000 tree aaa96ced2d9a1c8e72c56b253a0e2fe78393feb7	docs
100644 blob ce013625030ba8dba906f756967f9e9ca394464a	hello.txt
040000 tree 6bf39f886ffb9362a2d2c1fae780940353ea5bb5	src
--- HEAD:
040000 tree aaa96ced2d9a1c8e72c56b253a0e2fe78393feb7	docs
100644 blob ce013625030ba8dba906f756967f9e9ca394464a	hello.txt
040000 tree 465e6a40c0c8dda23752eda4abb4580b4ae82db4	src
--- объекты по типам:
   3 blob
   2 commit
   5 tree
`,
      },
      hints: ['Если счёт не сходится, посмотри, не остались ли в папке лишние файлы после предыдущих шагов: `git status --short` должен быть пустым.'],
    },
    {
      title: 'Ветка и HEAD — это файлы',
      text: 'Ветка — файл `.git/refs/heads/<имя>` с хешем коммита (40 символов и перевод строки). `HEAD` — файл `.git/HEAD`; пока вы на ветке, в нём текст `ref: refs/heads/main`. Команда `git branch dev` создаёт ещё один такой файл, и ничего больше: ни копирования файлов, ни новых объектов. Сначала печатаем `.git/HEAD`, затем файл `main`, затем ответ `git rev-parse HEAD` и файл только что созданной ветки `dev`.',
      commands: String.raw`
cat .git/HEAD
cat .git/refs/heads/main
git rev-parse HEAD
git branch dev
cat .git/refs/heads/dev
find .git/objects -type f | wc -l
`,
      expected: '`ref: refs/heads/main`, затем один и тот же хеш три раза и число файлов в `.git/objects`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^ref: refs/heads/main$', fail: 'Пока вы на ветке, `.git/HEAD` содержит `ref: refs/heads/main`.' },
          { re: '^([0-9a-f]{40})\\n\\1\\n\\1$', fail: 'Три хеша подряд должны совпасть: файл ветки main, `git rev-parse HEAD` и файл ветки dev — это один и тот же коммит.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
ref: refs/heads/main
6306b65256b1992a8a2cff6ebe551abc6d342747
6306b65256b1992a8a2cff6ebe551abc6d342747
6306b65256b1992a8a2cff6ebe551abc6d342747
      10
`,
      },
      hints: ['Если файла `.git/refs/heads/main` нет, git уже упаковал ссылки в `.git/packed-refs` (так бывает после `git gc`): на свежем репозитории этого быть не должно.'],
    },
    {
      title: 'Отсоединённый HEAD',
      text: 'Переключаемся на коммит, а не на ветку: `git switch --detach HEAD~1`. Теперь в `.git/HEAD` не `ref: …`, а хеш. Делаем в этом состоянии коммит и возвращаемся на `main`: git предупреждает, что оставляет коммит, не привязанный ни к одной ветке, и печатает команду для спасения. Последние две строки — спасение: `git branch rescue <хеш>` и лог новой ветки.',
      commands: String.raw`
git switch -q --detach HEAD~1
cat .git/HEAD
printf 'x\n' > lost.txt
git add lost.txt
export GIT_AUTHOR_DATE="1700000120 +0300"
export GIT_COMMITTER_DATE="1700000120 +0300"
git commit -q -m "detached work"
LOST=$(git rev-parse HEAD)
git switch main 2>&1
git branch rescue $LOST
git log --oneline rescue
`,
      expected: 'хеш в `.git/HEAD`, предупреждение `you are leaving 1 commit behind`, затем лог ветки `rescue` с двумя коммитами.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^[0-9a-f]{40}$', fail: 'Первая строка — хеш в `.git/HEAD` (отсоединённый HEAD). Если там `ref: …`, команда `git switch --detach` не сработала.' },
          { re: 'leaving 1 commit behind', fail: 'Git должен предупредить, что оставляет 1 коммит, не принадлежащий ни одной ветке.' },
          { re: '^[0-9a-f]{7,} detached work$', fail: 'В логе ветки `rescue` должен быть коммит `detached work`.' },
          { re: '^[0-9a-f]{7,} init$', fail: 'Ветка `rescue` вышла из первого коммита: в ней должен быть и `init`.' },
        ],
        reject: [
          { re: '^[0-9a-f]{7,} second$', fail: 'Коммит `second` не должен попадать в `rescue`: отсоединялись мы от первого коммита (`HEAD~1`).' },
          { re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' },
        ],
        sample: `
24f6dbf7f4389e1f6e9343fa4dd7e5fae5366e3e
Warning: you are leaving 1 commit behind, not connected to
any of your branches:

  483148b detached work

If you want to keep it by creating a new branch, this may be a good time
to do so with:

 git branch <new-branch-name> 483148b

Switched to branch 'main'
483148b detached work
24f6dbf init
`,
      },
    },
    {
      title: 'Упаковка: git gc',
      text: 'Объекты лежат отдельными файлами («рыхлыми», loose). Когда их тысячи, git упаковывает их в один pack-файл и сжимает похожие объекты друг относительно друга. `git gc` (garbage collection, «сборка мусора») делает это вручную, а в обычной работе git запускает её сам. Ссылки тоже упаковываются в `.git/packed-refs`. На история это не влияет: все хеши прежние. Команда `git count-objects -v` показывает, сколько объектов рыхлых (`count`) и сколько в pack-файлах (`in-pack`).',
      commands: String.raw`
git count-objects -v | grep -E '^(count|in-pack|packs):'
git gc -q
echo "--- после gc:"
git count-objects -v | grep -E '^(count|in-pack|packs):'
ls .git/objects/pack
cat .git/packed-refs
git log --oneline main
`,
      expected: 'до gc `count` больше нуля, после — `count: 0` и ненулевой `in-pack`; в папке pack файлы `.pack` и `.idx`; в `packed-refs` ветки.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^--- после gc:$', fail: 'Нужен весь вывод шага, начиная с первых строк `count:` до `gc`.' },
          { re: '^count: 0$', fail: 'После `git gc` рыхлых объектов не должно остаться (`count: 0`). Если осталось несколько — это недостижимые объекты, которые ещё «слишком молоды» для удаления.' },
          { re: '^in-pack: [1-9]\\d*$', fail: 'После `git gc` объекты должны оказаться в pack-файле: `in-pack` больше нуля.' },
          { re: '\\.pack$', fail: 'В `.git/objects/pack` должен появиться файл `.pack` (и рядом `.idx` — индекс для поиска внутри pack).' },
          { re: '^[0-9a-f]{40} refs/heads/main$', fail: 'После gc ветки лежат в `.git/packed-refs`: должна быть строка `<хеш> refs/heads/main`.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
count: 13
in-pack: 0
packs: 0
--- после gc:
count: 0
in-pack: 13
packs: 1
pack-165a322b2886d6f471dd1bc96204d50ba44c9227.idx
pack-165a322b2886d6f471dd1bc96204d50ba44c9227.pack
pack-165a322b2886d6f471dd1bc96204d50ba44c9227.rev
# pack-refs with: peeled fully-peeled sorted 
6306b65256b1992a8a2cff6ebe551abc6d342747 refs/heads/dev
6306b65256b1992a8a2cff6ebe551abc6d342747 refs/heads/main
483148b054aa602cfde97dbe25b833c475ced396 refs/heads/rescue
6306b65 second
24f6dbf init
`,
      },
    },
    {
      title: 'Тот же алгоритм, другой хеш',
      text: 'SHA-1 считается устаревшим для защиты от подделки, и в Git есть режим на SHA-256. Объекты те же, формат тот же, отличается только функция и длина хеша (64 символа вместо 40). Создадим отдельный репозиторий и посчитаем хеш тех же шести байт.',
      commands: String.raw`
cd ..
git init -q --object-format=sha256 git-sha256
cd git-sha256
printf 'hello\n' | git hash-object --stdin
cd ../git-objects
`,
      expected: 'хеш из 64 символов, начинается с `2cf8d83d`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [{ re: '^2cf8d83d9ee29543b34a87727421fdecb7e3f3a183d337639025de576db9ebb4$', fail: 'Ожидался хеш SHA-256 от `blob 6\\0hello\\n`. Если git ответил `unknown option` или `unsupported`, твой git слишком старый (режим sha256 появился в 2.29 как экспериментальный).' }],
        reject: [{ re: 'fatal|error|unknown', fail: 'Git не умеет создавать SHA-256-репозитории (нужен 2.29+).' }],
        sample: `
2cf8d83d9ee29543b34a87727421fdecb7e3f3a183d337639025de576db9ebb4
`,
      },
    },
    {
      title: 'Вопрос',
      text: 'В шаге 4 вы видели в индексе два файла с одним хешем.',
      check: {
        type: 'question',
        question: 'Почему `docs/hello.txt` и `hello.txt` получили в `git ls-files -s` один и тот же хеш?',
        options: [
          { text: 'Хеш blob считается только от содержимого (и длины), а имя файла в нём не участвует; одинаковое содержимое — один объект', correct: true, explain: 'Имена и режимы хранятся в деревьях: запись «hello.txt → ce01362…» в корневом, «hello.txt → ce01362…» в дереве docs. Сам объект один.' },
          { text: 'Git заметил, что файл скопирован, и заменил копию ссылкой', explain: 'Git ничего не «замечает» при add: он просто считает хеш от содержимого и записывает объект под этим хешем (если такого ещё нет).' },
          { text: 'Это случайное совпадение: у SHA-1 бывают коллизии', explain: 'Совпадение не случайное: одинаковый вход всегда даёт одинаковый хеш. Случайная коллизия двух разных входов у SHA-1 практически не встречается.' },
          { text: 'Потому что оба файла добавлены одной командой git add -A', explain: 'Хеш не зависит от команды и момента. Если добавить такие же файлы в другой день и другим коммитом, хеш будет тем же.' },
        ],
      },
    },
  ],
  cleanup: `cd .. && rm -rf git-objects git-sha256`,
});
