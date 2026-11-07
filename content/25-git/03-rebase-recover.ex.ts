import { exercise, lab, quiz } from '../../src/data/types';
import { SHA1_CODE, BYTES_CODE, OBJECTS_CODE, COMMIT_ID_CODE, BUILD_TREE_CODE } from './git-helpers';

// Общие куски. Через String.raw. Внутрь нельзя: обратные кавычки и ${.
// Все модели — обычные функции на объектах и строках: ни git, ни файловой системы не нужно.
// Каждая модель сверена с настоящим git (см. docs/modules/25-git.md, статус урока 03).

// Помощники из прошлого урока: sha1, commitId, buildTree (хеши коммитов получаются настоящие).
const GIT_BASE = SHA1_CODE + '\n' + BYTES_CODE + '\n' + OBJECTS_CODE + '\n' + COMMIT_ID_CODE + '\n' + BUILD_TREE_CODE;

const REPO_CODE = String.raw`
// ---- готовые помощники: репозиторий из коммитов со снимками файлов ----
// repo = { commits: { [id]: { files, parents, author, committer, message } }, refs: { [ветка]: id }, head: { branch } | { commit } }
// files — снимок ВСЕХ файлов коммита: { 'путь': 'содержимое' }. Удалённого файла в снимке просто нет.
// treeIdOf(files) → id корневого дерева (buildTree из прошлого урока, в «чистое» хранилище).
const treeIdOf = (files) => buildTree(files, new Map());
// makeCommit(repo, { files, parents, author, committer, message }) → id: считает настоящий хеш коммита (commitId) и кладёт коммит в repo.commits.
function makeCommit(repo, { files, parents, author, committer, message }) {
  const id = commitId({ tree: treeIdOf(files), parents, author, committer, message });
  repo.commits[id] = { files, parents, author, committer, message };
  return id;
}
// parentsOf(repo) → { id: [родители] } — граф в том виде, как его принимает replayList.
const parentsOf = (repo) => Object.fromEntries(Object.entries(repo.commits).map(([id, commit]) => [id, commit.parents]));
// sameFiles(a, b) → одинаковые ли два снимка (те же пути и то же содержимое).
const sameFiles = (a, b) => JSON.stringify(Object.entries(a).sort()) === JSON.stringify(Object.entries(b).sort());
// patchKey(repo, id) → строка-«отпечаток правки»: какие файлы коммит изменил и из чего во что. Настоящий git сравнивает такие отпечатки
// (они называются patch-id), чтобы узнать: «эта правка у нас уже есть, пусть и под другим хешем».
function patchKey(repo, id) {
  const commit = repo.commits[id];
  const before = commit.parents.length ? repo.commits[commit.parents[0]].files : {};
  const changes = [];
  for (const path of new Set([...Object.keys(before), ...Object.keys(commit.files)])) {
    if (before[path] !== commit.files[path]) changes.push([path, before[path] ?? null, commit.files[path] ?? null]);
  }
  return JSON.stringify(changes.sort());
}
`;

const REACH_CODE = String.raw`
// reachable(parents, id) → Set всех коммитов, до которых можно дойти от id по родителям (включая сам id).
function reachable(parents, id) {
  const seen = new Set();
  const stack = [id];
  while (stack.length) {
    const at = stack.pop();
    if (seen.has(at)) continue;
    seen.add(at);
    for (const parent of parents[at]) stack.push(parent);
  }
  return seen;
}
`;

const REPLAY_CODE = String.raw`
function replayList(parents, tip, upstream) {
  const known = reachable(parents, upstream);   // всё, что уже есть в upstream, переносить не нужно
  const list = [];
  let at = tip;
  while (at !== undefined && !known.has(at)) {
    list.push(at);
    at = parents[at][0];
  }
  return list.reverse();                        // шли от нового к старому, а переносить надо от старого к новому
}
`;

const PICK_CODE = String.raw`
function mergeFiles(base, theirs, ours) {
  const files = {};
  const conflicts = [];
  for (const path of new Set([...Object.keys(base), ...Object.keys(theirs), ...Object.keys(ours)])) {
    const b = base[path], t = theirs[path], o = ours[path];
    let value;
    if (t === b) value = o;                    // коммит файл не трогал — остаётся как у нас
    else if (o === b || o === t) value = t;    // у нас файл не менялся или поменялся так же — берём версию коммита
    else { conflicts.push(path); continue; }   // изменили по-разному
    if (value !== undefined) files[path] = value;
  }
  return { files, conflicts: conflicts.sort() };
}

function cherryPick(repo, id, ontoId, committer) {
  const commit = repo.commits[id];
  const base = commit.parents.length ? repo.commits[commit.parents[0]].files : {};
  const onto = repo.commits[ontoId];
  const { files, conflicts } = mergeFiles(base, commit.files, onto.files);
  if (conflicts.length) return { status: 'conflict', paths: conflicts, files };
  if (sameFiles(files, onto.files)) return { status: 'empty' };
  const newId = makeCommit(repo, { files, parents: [ontoId], author: commit.author, committer, message: commit.message });
  return { status: 'ok', id: newId };
}
`;

const REBASE_CODE = String.raw`
function createRebase(repo, committer) {
  let run = null;   // идущий rebase: { branch, tip, todo, created, dropped, stopped }
  const resolveName = (name) => (name in repo.refs ? repo.refs[name] : name);

  // Закончить: ветка переезжает на последний перенесённый коммит, HEAD снова стоит на ветке.
  function finish() {
    repo.refs[run.branch] = run.tip;
    repo.head = { branch: run.branch };
    const result = { status: 'done', tip: run.tip, created: run.created, dropped: run.dropped };
    run = null;
    return result;
  }

  // Переносить коммиты из очереди, пока не кончатся или не упрёмся в конфликт.
  function go() {
    while (run.todo.length) {
      const id = run.todo[0];
      if (repo.commits[id].parents[0] === run.tip) {   // он и так стоит на нужном месте: git не создаёт копию
        run.tip = id;
        run.todo.shift();
        continue;
      }
      const pick = cherryPick(repo, id, run.tip, committer);
      if (pick.status === 'conflict') {
        run.stopped = { id, clean: pick.files, paths: pick.paths };
        repo.head = { commit: run.tip };               // на время остановки HEAD отсоединён и стоит на последнем перенесённом
        return { status: 'conflict', commit: id, paths: pick.paths };
      }
      run.todo.shift();
      if (pick.status === 'empty') run.dropped.push(id);
      else {
        run.tip = pick.id;
        run.created.push(pick.id);
      }
    }
    return finish();
  }

  return {
    start({ upstream, onto }) {
      if (run) throw new Error('rebase already in progress');
      if (!repo.head.branch) throw new Error('not on a branch');
      const branch = repo.head.branch;
      const upstreamId = resolveName(upstream);
      const ontoId = onto ? resolveName(onto) : upstreamId;
      const orig = repo.refs[branch];
      const parents = parentsOf(repo);
      const list = replayList(parents, orig, upstreamId);
      // Если ветка и так стоит на onto (родитель её первого коммита — это onto), переносить нечего: git пишет «Current branch is up to date», ничего не меняет и ORIG_HEAD не трогает.
      if (ontoId === (list.length ? parents[list[0]][0] : orig)) return { status: 'done', tip: orig, created: [], dropped: [] };
      // Правки, которые уже есть в upstream под другими хешами (их туда перенесли cherry-pick-ом или принесли другим путём), переносить не нужно.
      const mine = reachable(parents, orig);
      const applied = new Set([...reachable(parents, upstreamId)].filter((id) => !mine.has(id) && parents[id].length < 2).map((id) => patchKey(repo, id)));
      run = { branch, tip: ontoId, todo: list.filter((id) => !applied.has(patchKey(repo, id))), created: [], dropped: list.filter((id) => applied.has(patchKey(repo, id))), stopped: null };
      repo.origHead = orig;                              // ORIG_HEAD: где ветка стояла до rebase
      return go();
    },
    // resolved: { путь: новое содержимое | null (файл удалён) } для каждого конфликтного пути — как будто вы поправили файл и сделали git add.
    continue(resolved = {}) {
      if (!run || !run.stopped) throw new Error('no rebase in progress');
      const { id, clean, paths } = run.stopped;
      const files = { ...clean };
      for (const path of paths) {
        if (!(path in resolved)) throw new Error('unresolved: ' + path);
        if (resolved[path] !== null) files[path] = resolved[path];
      }
      if (sameFiles(files, repo.commits[run.tip].files)) run.dropped.push(id);   // поправили так, что отличий не осталось: коммит исчезает
      else {
        const commit = repo.commits[id];
        run.tip = makeCommit(repo, { files, parents: [run.tip], author: commit.author, committer, message: commit.message });
        run.created.push(run.tip);
      }
      run.todo.shift();
      run.stopped = null;
      return go();
    },
    skip() {
      if (!run || !run.stopped) throw new Error('no rebase in progress');
      run.dropped.push(run.stopped.id);
      run.todo.shift();
      run.stopped = null;
      return go();
    },
    abort() {
      if (!run) throw new Error('no rebase in progress');
      repo.head = { branch: run.branch };              // ветка и не двигалась: достаточно вернуть на неё HEAD
      run = null;
      return { status: 'aborted' };
    },
    state() {
      return run ? { running: true, stopped: run.stopped ? run.stopped.id : null, left: run.todo.length } : { running: false };
    },
  };
}
`;

const TODO_CODE = String.raw`
function applyTodo(commits, todo) {
  const NAMES = { p: 'pick', pick: 'pick', r: 'reword', reword: 'reword', s: 'squash', squash: 'squash', f: 'fixup', fixup: 'fixup', d: 'drop', drop: 'drop' };
  const result = [];   // получившиеся коммиты по порядку: { message, sources } — sources: id исходных коммитов, вошедших в него
  let seen = 0;        // сколько команд встретили
  for (const raw of todo.split('\n')) {
    const line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;   // пустые строки и комментарии git не читает
    const [word, ref = '', ...rest] = line.split(/\s+/);
    const action = NAMES[word];
    if (!action) throw new Error('unknown command: ' + word);
    const matches = commits.filter((commit) => ref !== '' && commit.id.startsWith(ref));
    if (matches.length !== 1) throw new Error('unknown commit: ' + ref);
    const commit = matches[0];
    seen++;
    if (action === 'drop') continue;
    if (action === 'pick') result.push({ message: commit.message, sources: [commit.id] });
    else if (action === 'reword') result.push({ message: rest.join(' '), sources: [commit.id] });
    else {
      const last = result[result.length - 1];
      if (!last) throw new Error('cannot ' + action + ' without a previous commit');
      last.sources.push(commit.id);
      if (action === 'squash') last.message += '\n\n' + commit.message;   // squash склеивает сообщения, fixup своё выбрасывает
    }
  }
  if (seen === 0) throw new Error('nothing to do');   // пустой список git считает отказом: rebase отменяется
  return result;
}
`;

const PARSE_REFLOG_CODE = String.raw`
function parseReflog(text) {
  const entries = [];
  for (const line of text.split('\n')) {
    // 3f2a1c9 (HEAD -> main) HEAD@{0}: commit (amend): fix typo   — часть в скобках бывает, а бывает и нет
    const match = line.match(/^([0-9a-f]{7,40})(?: \([^)]*\))? \S+@\{(\d+)\}: (.*)$/);
    if (!match) continue;
    const rest = match[3];
    const colon = rest.indexOf(': ');
    entries.push({
      id: match[1],
      n: Number(match[2]),
      action: colon === -1 ? rest : rest.slice(0, colon),
      message: colon === -1 ? '' : rest.slice(colon + 2),
    });
  }
  return entries;
}
`;

const FIND_LOST_CODE = String.raw`
function findLost(entries, query) {
  const isTarget = (entry) => {
    if (query.op === 'reset') return entry.action === 'reset';
    if (query.op === 'amend') return entry.action === 'commit (amend)';
    if (query.op === 'rebase') return entry.action === 'rebase (start)';
    if (query.op === 'leave') return entry.action === 'checkout' && entry.message.startsWith('moving from ' + query.branch + ' to ');
    return false;
  };
  const target = entries.find(isTarget);                          // записи идут от новых к старым: первая найденная — самая свежая
  if (!target) return null;
  const before = entries.find((entry) => entry.n === target.n + 1);   // запись на шаг старше — состояние ДО операции
  return before ? before.id : null;
}
`;

// История из урока, которую собирают тесты (те же коммиты, что в лабе: имена, почта и даты заданы жёстко, поэтому хеши настоящие).
//   I — init; от него две линии:  F1 ← F2 ← F3 (ветка feature)  и  M1 ← M2 (ветка main).
// make(родитель, изменения, сообщение) добавляет коммит автора Ann; время каждого следующего больше на 60 секунд.
const SCENE_CODE = String.raw`
const ann = (time) => ({ name: 'Ann', email: 'ann@example.com', time, tz: '+0300' });
const BOB = { name: 'Bob', email: 'bob@example.com', time: 1700100000, tz: '+0300' };
function scene() {
  const repo = { commits: {}, refs: {}, head: { branch: 'feature' } };
  let time = 1700000000;
  const make = (parent, change, message) => {
    time += 60;
    const files = { ...(parent ? repo.commits[parent].files : {}), ...change };
    return makeCommit(repo, { files, parents: parent ? [parent] : [], author: ann(time), committer: ann(time), message });
  };
  const I = make(null, { 'README.md': '# demo\n', 'app.js': 'one\n' }, 'init');
  const F1 = make(I, { 'header.js': 'header\n' }, 'add header');
  const F2 = make(F1, { 'footer.js': 'footer\n' }, 'add footer');
  const F3 = make(F2, { 'app.js': 'two\n' }, 'tweak app');
  const M1 = make(I, { 'util.js': 'util\n' }, 'add util');
  const M2 = make(M1, { 'README.md': '# demo v2\n' }, 'update readme');
  repo.refs = { main: M2, feature: F3 };
  return { repo, I, F1, F2, F3, M1, M2, make };
}
// Настоящие хеши (получены командами git на этих же коммитах).
const ID = {
  I: 'd998d9616aecb8b11e9dcba2859444f5800fba95',
  F1: '42a3f61fc29eaa551823004f7e28651d11de2752',
  F2: 'f24730e5380d29644968ecb1ace10808cd97e8a2',
  F3: '4432c2c49baf267a10ced2a3a6134965f1b30e14',
  M1: '2fe1862da71f359d1dc0cef61914d85746c4c36e',
  M2: '1bbfad464340bc1ccc2cda982480cc591641e99f',
  M3: '36f0ecdb4915d8abdb797bc95b2d901a0762c6ef',
  // после rebase feature на main (committer Bob)
  F1b: '06535377c085c8ee6d0da34647848355d52528df',
  F2b: '66dd5fc1406373944c615f92001f67089d77b0a4',
  F3b: '4d6880372d65878d48cce29438e084471d7f5016',
  // F3 отдельно на main (rebase --onto main F2)
  F3only: 'bece971718b0582a46be342d77b14f7aada09918',
  // после rebase на main с коммитом M3 (app.js = three) и разрешённым конфликтом
  F1c: 'eddded83d11bea61fc0cee2af034b8562531fb93',
  F2c: 'e11e550b57f58e7043d2698b935138f068065e8a',
  F3c: '29af5efa849e6dae4830b67056390218430e4947',
};
`;

// ---------------------------------------------------------------------------
// 1. replayList (J)
// ---------------------------------------------------------------------------

export const replayListExercise = exercise({
  id: 'git-rewrite-replay-list',
  title: 'replayList: какие коммиты перенесёт rebase',
  level: 'J',
  starter: String.raw`
// Первое, что делает git rebase, — составляет список: какие коммиты вашей ветки нужно перенести.
//
//   parents — граф истории: { 'id коммита': ['id родителя', …] }, как в уроке 25/01 (у самого первого коммита родителей нет);
//   tip     — коммит, на котором стоит ваша ветка (её конец);
//   upstream — коммит, на который ориентируются («всё, что в нём уже есть, переносить не нужно»).
//
// replayList(parents, tip, upstream) → массив id: все коммиты, до которых можно дойти от tip по родителям,
// КРОМЕ тех, до которых можно дойти от upstream. Порядок — от самого старого к самому новому (так их и будут переносить).
// То же самое печатает  git rev-list --reverse upstream..tip.
// Ветка — прямая цепочка: у каждого коммита ветки один родитель (слияний внутри ветки в задаче нет).
//
// Пример:   c1 ← c2 ← m1 ← m2              (main)
//                  ↖
//                   f1 ← f2 ← f3            (feature)
//   replayList(parents, 'f3', 'm2') → ['f1', 'f2', 'f3']
//
// Помощник reachable(parents, id) → Set всех коммитов, до которых можно дойти от id (включая сам id) — уже написан.
${REACH_CODE}

function replayList(parents, tip, upstream) {
  return [];
}
`,
  solution: REACH_CODE + '\n' + REPLAY_CODE,
  tests: String.raw`
const parents = { c1: [], c2: ['c1'], m1: ['c2'], m2: ['m1'], f1: ['c2'], f2: ['f1'], f3: ['f2'] };

it('классика: ветка ответвилась от c2, main ушёл вперёд — переносим всю ветку, старые сверху', () => {
  expect(replayList(parents, 'f3', 'm2')).toEqual(['f1', 'f2', 'f3']);
});

it('upstream — коммит самой ветки (так работает  rebase --onto … f1): переносятся только следующие за ним', () => {
  expect(replayList(parents, 'f3', 'f1')).toEqual(['f2', 'f3']);
  expect(replayList(parents, 'f3', 'f2')).toEqual(['f3']);
});

it('ветка уже целиком внутри upstream — переносить нечего', () => {
  expect(replayList(parents, 'm1', 'm2')).toEqual([]);
  expect(replayList(parents, 'c2', 'm2')).toEqual([]);
});

it('tip и upstream — один и тот же коммит: список пуст', () => {
  expect(replayList(parents, 'm2', 'm2')).toEqual([]);
});

it('upstream позади на той же линии: переносятся только новые коммиты', () => {
  const line = { a: [], b: ['a'], c: ['b'], d: ['c'] };
  expect(replayList(line, 'd', 'b')).toEqual(['c', 'd']);
});

it('в истории upstream есть слияние: коммиты обеих его сторон «уже есть» и не попадают в список', () => {
  const merged = { c1: [], c2: ['c1'], s1: ['c2'], m1: ['c2'], mg: ['m1', 's1'], f1: ['c2'], f2: ['f1'] };
  expect(replayList(merged, 'f2', 'mg')).toEqual(['f1', 'f2']);
  expect(replayList(merged, 's1', 'mg')).toEqual([]);
});

it('граф не меняется', () => {
  const copy = JSON.stringify(parents);
  replayList(parents, 'f3', 'm2');
  expect(JSON.stringify(parents)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что значит «уже есть в upstream»', text: "Коммит «есть в upstream», если до него можно дойти от upstream по родителям. Все такие коммиты нам даёт готовая `reachable(parents, upstream)` — множество (`Set`). Для примера из заготовки это `m2, m1, c2, c1`.", code: "const known = reachable(parents, upstream);" },
      { title: 'Идём от конца ветки назад', text: "Начинаем с `tip` и шагаем к родителю (`parents[at][0]`), пока не упрёмся в коммит из `known` (там ветка «врастает» в чужую историю) или не кончится история. Всё, что прошли, — коммиты, которые надо перенести. Для `f3`: `f3`, `f2`, `f1`, затем `c2` — он в `known`, стоп.", code: "let at = tip;\nwhile (at !== undefined && !known.has(at)) {\n  list.push(at);\n  at = parents[at][0];\n}" },
      { title: 'Развернуть порядок', text: "Мы шли от нового к старому: `['f3', 'f2', 'f1']`. А переносить нужно в порядке появления — сначала `f1`, потому что `f2` построен поверх него. Поэтому `list.reverse()`.", code: "return list.reverse();" },
    ],
    mistakes: [
      "Взять все коммиты ветки до первого коммита истории: тогда в список попадут и `c1`, `c2`, которые есть в `main`, — rebase пересоздал бы общую историю.",
      "Не развернуть список: коммиты переносились бы с конца, и `f3` оказался бы раньше `f1`, от которого зависит.",
      "Остановиться на первом совпадающем id только у `upstream`, а не у всего множества `reachable`: так теряются случаи, когда `upstream` ушёл вперёд по другой линии (например, через слияние).",
    ],
  },
  hints: [
    "Сначала `const known = reachable(parents, upstream);` — всё, что переносить не надо.",
    "Цикл: пока `at` не в `known`, добавить его в массив и перейти к родителю `parents[at][0]`.",
    "Не забудьте остановиться, если родителей нет (`at` станет `undefined`) и развернуть массив.",
  ],
});

// ---------------------------------------------------------------------------
// 2. cherryPick (M)
// ---------------------------------------------------------------------------

export const cherryPickExercise = exercise({
  id: 'git-rewrite-cherry-pick',
  title: 'cherryPick: перенести один коммит на другое место',
  level: 'M',
  starter: String.raw`
// cherry-pick берёт ПРАВКУ одного коммита и применяет её на другое место — получается НОВЫЙ коммит с теми же автором и сообщением.
// Так устроен каждый шаг rebase. Правка = «чем коммит отличается от своего родителя». Применяется она трёхсторонним слиянием (урок 25/01):
//   base   — снимок файлов у родителя коммита (общий предок);
//   theirs — снимок файлов самого коммита (то, что хотим перенести);
//   ours   — снимок файлов того коммита, НА который переносим.
// Здесь слияние идёт по целым файлам. Для каждого пути смотрим три версии (undefined — файла нет):
//   • коммит файл не менял (theirs === base)        → остаётся как у нас (ours);
//   • у нас файл не менялся (ours === base) или изменён так же, как в коммите (ours === theirs) → берём версию коммита (theirs);
//   • иначе изменили по-разному → конфликт, путь попадает в conflicts.
// mergeFiles(base, theirs, ours) → { files, conflicts }: files — результат БЕЗ конфликтных путей, conflicts — отсортированный массив путей.
// Файл, которого в итоге нет (undefined), в files не попадает.
//
// cherryPick(repo, id, ontoId, committer) → один из трёх ответов:
//   { status: 'conflict', paths, files } — есть конфликты (files — то, что слилось чисто); ничего не создаём;
//   { status: 'empty' }                  — на месте onto всё это уже есть (результат не отличается от onto); ничего не создаём;
//   { status: 'ok', id }                 — создан новый коммит: родитель — ontoId, автор и сообщение — как у исходного, committer — переданный.
// Готовые помощники: makeCommit(repo, { files, parents, author, committer, message }) → id (считает настоящий хеш и кладёт коммит в repo.commits),
// sameFiles(a, b) → одинаковы ли два снимка. repo.commits[id] = { files, parents, author, committer, message }.
${GIT_BASE}
${REPO_CODE}

function mergeFiles(base, theirs, ours) {
  return { files: {}, conflicts: [] };
}

function cherryPick(repo, id, ontoId, committer) {
  return { status: 'empty' };
}
`,
  solution: GIT_BASE + '\n' + REPO_CODE + '\n' + PICK_CODE,
  tests: String.raw`
${SCENE_CODE}

it('mergeFiles: таблица случаев по одному файлу a', () => {
  const run = (b, t, o) => {
    const side = (v) => (v === undefined ? {} : { a: v });
    return mergeFiles(side(b), side(t), side(o));
  };
  expect(run('1', '2', '1')).toEqual({ files: { a: '2' }, conflicts: [] });   // поменяли только в коммите
  expect(run('1', '1', '3')).toEqual({ files: { a: '3' }, conflicts: [] });   // коммит файл не трогал
  expect(run('1', '2', '2')).toEqual({ files: { a: '2' }, conflicts: [] });   // одинаковая правка с двух сторон
  expect(run('1', '2', '3')).toEqual({ files: {}, conflicts: ['a'] });        // разная правка — конфликт
  expect(run(undefined, '2', undefined)).toEqual({ files: { a: '2' }, conflicts: [] });   // коммит добавил файл
  expect(run(undefined, '2', '3')).toEqual({ files: {}, conflicts: ['a'] });  // оба добавили, но разное
  expect(run(undefined, '2', '2')).toEqual({ files: { a: '2' }, conflicts: [] });
  expect(run('1', undefined, '1')).toEqual({ files: {}, conflicts: [] });     // коммит удалил файл, у нас не менялся
  expect(run('1', undefined, '3')).toEqual({ files: {}, conflicts: ['a'] });  // удалил — а у нас правили
  expect(run('1', undefined, undefined)).toEqual({ files: {}, conflicts: [] });   // удалили с обеих сторон
  expect(run(undefined, undefined, '9')).toEqual({ files: { a: '9' }, conflicts: [] });   // файл есть только у нас
});

it('mergeFiles: несколько файлов, конфликты по алфавиту', () => {
  const r = mergeFiles({ a: '1', b: '1', c: '1' }, { a: '2', b: '2', c: '1', d: 'new' }, { a: '3', b: '1', c: '5' });
  expect(r.conflicts).toEqual(['a']);
  expect(r.files).toEqual({ b: '2', c: '5', d: 'new' });
});

it('чистый перенос: F1 (add header) на M2 — настоящий хеш из git', () => {
  const s = scene();
  expect(s.F1).toBe(ID.F1);
  const result = cherryPick(s.repo, s.F1, s.M2, BOB);
  expect(result).toEqual({ status: 'ok', id: ID.F1b });
});

it('новый коммит: родитель — onto, автор и сообщение прежние, committer — переданный, файлы = onto + правка', () => {
  const s = scene();
  const { id } = cherryPick(s.repo, s.F1, s.M2, BOB);
  const commit = s.repo.commits[id];
  expect(commit.parents).toEqual([s.M2]);
  expect(commit.message).toBe('add header');
  expect(commit.author).toEqual(ann(1700000120));
  expect(commit.committer).toEqual(BOB);
  expect(commit.files).toEqual({ ...s.repo.commits[s.M2].files, 'header.js': 'header\n' });
});

it('F3 (правит app.js) на M2 — app.js у нас не менялся, перенос чистый', () => {
  const s = scene();
  expect(cherryPick(s.repo, s.F3, s.M2, BOB)).toEqual({ status: 'ok', id: ID.F3only });
});

it('конфликт: на main кто-то уже поменял app.js по-своему', () => {
  const s = scene();
  const M3 = s.make(s.M2, { 'app.js': 'three\n' }, 'main: app three');
  expect(M3).toBe(ID.M3);
  const before = Object.keys(s.repo.commits).length;
  const result = cherryPick(s.repo, s.F3, M3, BOB);
  expect(result.status).toBe('conflict');
  expect(result.paths).toEqual(['app.js']);
  expect(result.files['header.js']).toBeUndefined();            // F3 header.js не создаёт
  expect(result.files['util.js']).toBe('util\n');               // всё чистое — как у нас
  expect(Object.keys(s.repo.commits).length).toBe(before);      // при конфликте коммит не создаётся
});

it('пустой перенос: такая правка на месте onto уже есть', () => {
  const s = scene();
  const first = cherryPick(s.repo, s.F1, s.M2, BOB);
  expect(cherryPick(s.repo, s.F1, first.id, BOB)).toEqual({ status: 'empty' });
});

it('переносить можно на любой коммит, в том числе несколько подряд', () => {
  const s = scene();
  const a = cherryPick(s.repo, s.F1, s.M2, BOB);
  const b = cherryPick(s.repo, s.F2, a.id, BOB);
  expect(a.id).toBe(ID.F1b);
  expect(b.id).toBe(ID.F2b);
  expect(s.repo.commits[b.id].parents).toEqual([a.id]);
});

it('ветки и HEAD не двигаются, исходный коммит не меняется', () => {
  const s = scene();
  const refs = JSON.stringify(s.repo.refs);
  const original = JSON.stringify(s.repo.commits[s.F1]);
  cherryPick(s.repo, s.F1, s.M2, BOB);
  expect(JSON.stringify(s.repo.refs)).toBe(refs);
  expect(JSON.stringify(s.repo.commits[s.F1])).toBe(original);
  expect(s.repo.head).toEqual({ branch: 'feature' });
});
`,
  walkthrough: {
    steps: [
      { title: 'Три версии каждого файла', text: "Для пути смотрим `b` (у родителя коммита), `t` (в самом коммите) и `o` (в том месте, куда переносим). Перебираем все пути из всех трёх снимков: `new Set([...Object.keys(base), …])`. Отсутствие файла — это `undefined`, и сравнивать его можно так же, как строки.", code: "const b = base[path], t = theirs[path], o = ours[path];" },
      { title: 'Правила для одного пути', text: "`t === b` — коммит файл не трогал, оставляем `o`. Иначе, если `o === b` (у нас не менялся) или `o === t` (изменили одинаково) — берём `t`. Во всех остальных случаях правка с двух сторон разная — конфликт: запоминаем путь и в результат не кладём.", code: "if (t === b) value = o;\nelse if (o === b || o === t) value = t;\nelse { conflicts.push(path); continue; }" },
      { title: 'Что делать с результатом слияния', text: "Если есть конфликты — вернуть `{ status: 'conflict', paths, files }` и ничего не создавать. Если результат равен снимку `onto` (`sameFiles`) — вернуть `{ status: 'empty' }`: git в таком случае говорит, что коммит «стал пустым».", code: "if (conflicts.length) return { status: 'conflict', paths: conflicts, files };\nif (sameFiles(files, onto.files)) return { status: 'empty' };" },
      { title: 'Новый коммит', text: "Родитель — `ontoId`, автор и сообщение берём у исходного коммита, committer — переданный. Хеш посчитает `makeCommit`. Базу для слияния берём у ПЕРВОГО родителя исходного коммита (если родителей нет — пустой снимок `{}`).", code: "const newId = makeCommit(repo, { files, parents: [ontoId], author: commit.author, committer, message: commit.message });\nreturn { status: 'ok', id: newId };" },
    ],
    mistakes: [
      "Взять за базу не родителя коммита, а `onto`: тогда любая разница между ветками выглядит как «правка коммита» и всё превращается в конфликты.",
      "Копировать committer из исходного коммита: тогда у перенесённого коммита совпадут автор и время, и хеш получится не тот, который выдаст git (committer всегда тот, кто переносит, и время — момент переноса).",
      "Забыть про удаление файла: `undefined` — это тоже значение, и «коммит удалил, а у нас правили» — конфликт, а не молчаливое восстановление файла.",
    ],
  },
  hints: [
    "Сначала напишите и проверьте `mergeFiles`, потом `cherryPick`: первый тест в списке проверяет только его.",
    "Три значения на путь: `const b = base[path], t = theirs[path], o = ours[path];`. Если `t === b`, значение берём `o`; иначе при `o === b || o === t` — `t`.",
    "В `cherryPick`: `base` — файлы первого родителя (`{}`, если родителей нет), `theirs` — файлы коммита, `ours` — файлы `repo.commits[ontoId]`.",
  ],
});

// ---------------------------------------------------------------------------
// 3. createRebase (🔧 S)
// ---------------------------------------------------------------------------

export const rebaseExercise = exercise({
  id: 'git-rewrite-rebase',
  title: '🔧 createRebase: свой git rebase с остановкой на конфликте',
  level: 'S',
  starter: String.raw`
// Соберите rebase: перенос коммитов ветки на новую основу, остановка на конфликте, --continue / --skip / --abort.
//
// repo = { commits, refs: { ветка: id }, head: { branch } или { commit }, origHead }
//   commits[id] = { files, parents, author, committer, message } — как в прошлой задаче; origHead — то, что git хранит в файле ORIG_HEAD.
// createRebase(repo, committer) → { start, continue, skip, abort, state }; committer — тот, кто переносит ({ name, email, time, tz}).
//
// start({ upstream, onto }) — как  git rebase upstream  или  git rebase --onto onto upstream. upstream и onto — имя ветки или id коммита;
//   если onto не указан, он равен upstream. Переносится текущая ветка (repo.head.branch).
//   Возвращает { status: 'done', tip, created, dropped } или { status: 'conflict', commit, paths }:
//     created — id новых коммитов по порядку; dropped — id ИСХОДНЫХ коммитов, которые не пришлось переносить.
//
// Алгоритм (подробнее — в тексте урока):
//   1. Если ветка и так стоит на onto (родитель её первого переносимого коммита — это onto, а если переносить нечего — сам её конец),
//      вернуть { status: 'done', tip: прежний конец, created: [], dropped: [] }, ничего не трогая (git пишет «Current branch is up to date»).
//   2. Иначе запомнить repo.origHead = прежний конец ветки.
//   3. Список = replayList(...). Выбросить из него коммиты, чья правка (patchKey) уже есть среди коммитов upstream, которых нет в вашей ветке
//      (reachable от upstream, но не от вашего конца; слияния игнорировать) — они попадают в dropped, переносить их не нужно.
//   4. tip = onto. Берём коммиты по одному:
//        • если родитель коммита уже равен tip — перенос не нужен, tip = этот коммит (копия не создаётся);
//        • иначе cherryPick(repo, id, tip, committer): ok → tip = новый id (в created); empty → в dropped; conflict → остановиться:
//          запомнить коммит, чистую часть (files) и пути, repo.head = { commit: tip } (HEAD отсоединён), вернуть { status: 'conflict', … }.
//   5. Список кончился: repo.refs[ветка] = tip, repo.head = { branch }, вернуть { status: 'done', … }.
//
// continue(resolved) — вы поправили файлы и сделали git add: resolved = { путь: новое содержимое или null (файл удалён) } для КАЖДОГО конфликтного пути
//   (нет пути → ошибка 'unresolved: путь'). Из чистой части и resolved собирается снимок; если он совпал со снимком tip, коммит пропадает (в dropped),
//   иначе создаётся новый (автор и сообщение прежние). Дальше rebase идёт как после шага 4.
// skip() — отбросить коммит с конфликтом (в dropped) и идти дальше. abort() — вернуть HEAD на ветку (она и не двигалась): { status: 'aborted' }.
// state() → { running: false } или { running: true, stopped: id исходного коммита с конфликтом или null, left: сколько коммитов в очереди }.
// start при идущем rebase, continue/skip/abort без остановки, start при отсоединённом HEAD — ошибки (throw).
//
// Готовы (это ваши решения прошлых задач и помощники): replayList, cherryPick, mergeFiles, reachable, parentsOf, patchKey, makeCommit, sameFiles.
${GIT_BASE}
${REPO_CODE}
${REACH_CODE}
${REPLAY_CODE}
${PICK_CODE}

function createRebase(repo, committer) {
  return {
    start(options) { throw new Error('start: не написано'); },
    continue(resolved) { throw new Error('continue: не написано'); },
    skip() { throw new Error('skip: не написано'); },
    abort() { throw new Error('abort: не написано'); },
    state() { return { running: false }; },
  };
}
`,
  solution: GIT_BASE + '\n' + REPO_CODE + '\n' + REACH_CODE + '\n' + REPLAY_CODE + '\n' + PICK_CODE + '\n' + REBASE_CODE,
  tests: String.raw`
${SCENE_CODE}
// Та же история, но на main добавлен ещё один коммит M3, поменявший app.js по-своему.
const withM3 = () => {
  const s = scene();
  const M3 = s.make(s.M2, { 'app.js': 'three\n' }, 'main: app three');
  s.repo.refs.main = M3;
  return { ...s, M3 };
};

it('чистый rebase: три новых коммита с настоящими хешами git, ветка переехала', () => {
  const s = scene();
  const rb = createRebase(s.repo, BOB);
  const result = rb.start({ upstream: 'main' });
  expect(result).toEqual({ status: 'done', tip: ID.F3b, created: [ID.F1b, ID.F2b, ID.F3b], dropped: [] });
  expect(s.repo.refs.feature).toBe(ID.F3b);
  expect(s.repo.refs.main).toBe(s.M2);
  expect(s.repo.head).toEqual({ branch: 'feature' });
  expect(s.repo.origHead).toBe(s.F3);
  expect(rb.state()).toEqual({ running: false });
});

it('цепочка: каждый новый коммит стоит на предыдущем, автор и сообщение прежние, committer — Bob', () => {
  const s = scene();
  createRebase(s.repo, BOB).start({ upstream: 'main' });
  const [f1, f2, f3] = [ID.F1b, ID.F2b, ID.F3b].map((id) => s.repo.commits[id]);
  expect(f1.parents).toEqual([s.M2]);
  expect(f2.parents).toEqual([ID.F1b]);
  expect(f3.parents).toEqual([ID.F2b]);
  expect([f1.message, f2.message, f3.message]).toEqual(['add header', 'add footer', 'tweak app']);
  expect(f1.author).toEqual(s.repo.commits[s.F1].author);
  expect(f3.committer).toEqual(BOB);
  expect(f3.files).toEqual({ 'README.md': '# demo v2\n', 'app.js': 'two\n', 'header.js': 'header\n', 'footer.js': 'footer\n', 'util.js': 'util\n' });
});

it('старые коммиты никуда не делись: на них просто больше не указывает ветка', () => {
  const s = scene();
  createRebase(s.repo, BOB).start({ upstream: 'main' });
  for (const id of [s.F1, s.F2, s.F3]) expect(s.repo.commits[id]).toBeDefined();
  expect(s.repo.commits[s.F3].parents).toEqual([s.F2]);
  expect(s.repo.commits[s.F1].parents).toEqual([s.I]);
});

it('upstream можно указать id коммита вместо имени ветки', () => {
  const s = scene();
  expect(createRebase(s.repo, BOB).start({ upstream: s.M2 }).tip).toBe(ID.F3b);
});

it('--onto: upstream — коммит самой ветки, переносится только то, что после него', () => {
  const s = scene();
  const result = createRebase(s.repo, BOB).start({ upstream: s.F2, onto: 'main' });
  expect(result).toEqual({ status: 'done', tip: ID.F3only, created: [ID.F3only], dropped: [] });
  expect(s.repo.refs.feature).toBe(ID.F3only);
  expect(s.repo.commits[ID.F3only].parents).toEqual([s.M2]);
});

it('ветка и так стоит на основе: ничего не создаётся, ORIG_HEAD не трогается', () => {
  const s = scene();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  s.repo.origHead = 'sentinel';
  const count = Object.keys(s.repo.commits).length;
  expect(rb.start({ upstream: 'main' })).toEqual({ status: 'done', tip: ID.F3b, created: [], dropped: [] });
  expect(s.repo.origHead).toBe('sentinel');
  expect(Object.keys(s.repo.commits).length).toBe(count);
});

it('ветка позади upstream: rebase просто перемещает её вперёд, новых коммитов нет', () => {
  const s = scene();
  s.repo.refs.feature = s.M1;
  const result = createRebase(s.repo, BOB).start({ upstream: 'main' });
  expect(result).toEqual({ status: 'done', tip: s.M2, created: [], dropped: [] });
  expect(s.repo.refs.feature).toBe(s.M2);
  expect(s.repo.origHead).toBe(s.M1);
});

it('правка уже есть в upstream под другим хешем (её туда перенесли cherry-pick-ом): коммит пропускается', () => {
  const s = scene();
  const picked = cherryPick(s.repo, s.F1, s.M2, BOB);
  s.repo.refs.main = picked.id;
  const result = createRebase(s.repo, BOB).start({ upstream: 'main' });
  expect(result).toEqual({ status: 'done', tip: ID.F3b, created: [ID.F2b, ID.F3b], dropped: [s.F1] });
});

it('конфликт: rebase останавливается, HEAD отсоединён на последнем перенесённом, ветка не двигалась', () => {
  const s = withM3();
  expect(s.M3).toBe(ID.M3);
  const rb = createRebase(s.repo, BOB);
  expect(rb.start({ upstream: 'main' })).toEqual({ status: 'conflict', commit: s.F3, paths: ['app.js'] });
  expect(s.repo.head).toEqual({ commit: ID.F2c });
  expect(s.repo.refs.feature).toBe(s.F3);
  expect(s.repo.origHead).toBe(s.F3);
  expect(rb.state()).toEqual({ running: true, stopped: s.F3, left: 1 });
});

it('continue с вашим решением: коммит создаётся с тем содержимым, что вы выбрали, rebase заканчивается', () => {
  const s = withM3();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  const result = rb.continue({ 'app.js': 'two+three\n' });
  expect(result).toEqual({ status: 'done', tip: ID.F3c, created: [ID.F1c, ID.F2c, ID.F3c], dropped: [] });
  expect(s.repo.commits[ID.F3c].files['app.js']).toBe('two+three\n');
  expect(s.repo.commits[ID.F3c].message).toBe('tweak app');
  expect(s.repo.refs.feature).toBe(ID.F3c);
  expect(s.repo.head).toEqual({ branch: 'feature' });
  expect(rb.state()).toEqual({ running: false });
});

it('continue без решения для конфликтного файла — ошибка, остановка сохраняется', () => {
  const s = withM3();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  expect(() => rb.continue({})).toThrow(/unresolved: app.js/);
  expect(rb.state().stopped).toBe(s.F3);
  expect(rb.continue({ 'app.js': 'x\n' }).status).toBe('done');
});

it('решение null — «файл удалён»', () => {
  const s = withM3();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  const { tip } = rb.continue({ 'app.js': null });
  expect(s.repo.commits[tip].files['app.js']).toBeUndefined();
  expect(s.repo.commits[tip].files['footer.js']).toBe('footer\n');
});

it('решение, после которого от основы ничего не отличается, делает коммит пустым — он пропадает', () => {
  const s = withM3();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  const result = rb.continue({ 'app.js': 'three\n' });
  expect(result).toEqual({ status: 'done', tip: ID.F2c, created: [ID.F1c, ID.F2c], dropped: [s.F3] });
});

it('skip: коммит с конфликтом отбрасывается, остальное доделывается', () => {
  const s = withM3();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  expect(rb.skip()).toEqual({ status: 'done', tip: ID.F2c, created: [ID.F1c, ID.F2c], dropped: [s.F3] });
  expect(s.repo.refs.feature).toBe(ID.F2c);
});

it('abort: всё как было до rebase', () => {
  const s = withM3();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  expect(rb.abort()).toEqual({ status: 'aborted' });
  expect(s.repo.head).toEqual({ branch: 'feature' });
  expect(s.repo.refs.feature).toBe(s.F3);
  expect(rb.state()).toEqual({ running: false });
  expect(rb.start({ upstream: 'main' }).status).toBe('conflict');   // и можно начать заново
});

it('конфликт в самом первом коммите: HEAD стоит на onto', () => {
  const s = scene();
  const M3 = s.make(s.M2, { 'header.js': 'other header\n' }, 'main: own header');
  s.repo.refs.main = M3;
  const rb = createRebase(s.repo, BOB);
  expect(rb.start({ upstream: 'main' })).toEqual({ status: 'conflict', commit: s.F1, paths: ['header.js'] });
  expect(s.repo.head).toEqual({ commit: M3 });
  expect(rb.state().left).toBe(3);
});

// Конфликт в СЕРЕДИНЕ: main поменял footer.js, поэтому останавливаемся на втором коммите, а за ним есть ещё третий.
const withFooterConflict = () => {
  const s = scene();
  const M3 = s.make(s.M2, { 'footer.js': 'other footer\n' }, 'main: own footer');
  s.repo.refs.main = M3;
  return { ...s, M3 };
};

it('конфликт в середине: HEAD стоит на первом перенесённом, в очереди осталось два коммита', () => {
  const s = withFooterConflict();
  const rb = createRebase(s.repo, BOB);
  const result = rb.start({ upstream: 'main' });
  expect(result).toEqual({ status: 'conflict', commit: s.F2, paths: ['footer.js'] });
  const head = s.repo.head.commit;
  expect(s.repo.commits[head].message).toBe('add header');
  expect(s.repo.commits[head].parents).toEqual([s.M3]);
  expect(rb.state()).toEqual({ running: true, stopped: s.F2, left: 2 });
  expect(s.repo.refs.feature).toBe(s.F3);
});

it('continue в середине: после него переносится и третий коммит, список created полный', () => {
  const s = withFooterConflict();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  const result = rb.continue({ 'footer.js': 'both footers\n' });
  expect(result.status).toBe('done');
  expect(result.created.length).toBe(3);
  expect(result.dropped).toEqual([]);
  const [c1, c2, c3] = result.created.map((id) => s.repo.commits[id]);
  expect([c1.message, c2.message, c3.message]).toEqual(['add header', 'add footer', 'tweak app']);
  expect(c1.parents).toEqual([s.M3]);
  expect(c2.parents).toEqual([result.created[0]]);
  expect(c3.parents).toEqual([result.created[1]]);
  expect(c2.files['footer.js']).toBe('both footers\n');
  expect(c3.files['footer.js']).toBe('both footers\n');
  expect(c3.files['app.js']).toBe('two\n');
  expect(s.repo.refs.feature).toBe(result.tip);
  expect(result.tip).toBe(result.created[2]);
  expect(rb.state()).toEqual({ running: false });
});

it('skip в середине: второй коммит выброшен, третий всё равно переносится на первый', () => {
  const s = withFooterConflict();
  const rb = createRebase(s.repo, BOB);
  rb.start({ upstream: 'main' });
  const result = rb.skip();
  expect(result.status).toBe('done');
  expect(result.dropped).toEqual([s.F2]);
  expect(result.created.length).toBe(2);
  const [c1, c3] = result.created.map((id) => s.repo.commits[id]);
  expect([c1.message, c3.message]).toEqual(['add header', 'tweak app']);
  expect(c3.parents).toEqual([result.created[0]]);
  expect(c3.files['app.js']).toBe('two\n');
  expect(s.repo.refs.feature).toBe(result.tip);
  expect(result.tip).toBe(result.created[1]);
});

it('два конфликта подряд: после первого continue rebase снова останавливается, остальное считается заново', () => {
  const s = scene();
  const M3 = s.make(s.M2, { 'header.js': 'other header\n', 'footer.js': 'other footer\n' }, 'main: both');
  s.repo.refs.main = M3;
  const rb = createRebase(s.repo, BOB);
  expect(rb.start({ upstream: 'main' }).commit).toBe(s.F1);
  expect(rb.state()).toEqual({ running: true, stopped: s.F1, left: 3 });
  expect(rb.continue({ 'header.js': 'merged header\n' })).toEqual({ status: 'conflict', commit: s.F2, paths: ['footer.js'] });
  expect(rb.state()).toEqual({ running: true, stopped: s.F2, left: 2 });
  const result = rb.skip();
  expect(result.dropped).toEqual([s.F2]);
  expect(result.created.length).toBe(2);
  expect(s.repo.commits[result.tip].files['header.js']).toBe('merged header\n');
});

it('коммит уже стоит на нужном месте: копия не создаётся, а tip переезжает на него (так git «пропускает» уже перенесённое)', () => {
  const s = scene();
  // F1 уже влит в main под другим хешем (cherry-pick); переносим на сам F1 — F2 и F3 стоят на нём как раз там, где надо.
  const picked = cherryPick(s.repo, s.F1, s.M2, BOB);
  s.repo.refs.main = picked.id;
  const count = Object.keys(s.repo.commits).length;
  const result = createRebase(s.repo, BOB).start({ upstream: 'main', onto: s.F1 });
  expect(result).toEqual({ status: 'done', tip: s.F3, created: [], dropped: [s.F1] });
  expect(s.repo.refs.feature).toBe(s.F3);
  expect(Object.keys(s.repo.commits).length).toBe(count);
});

it('правка, повторяющая старую правку ИЗ ОБЩЕЙ истории, не считается уже перенесённой', () => {
  // I → A (app.js = two) → B (app.js = one): откат. Дальше main идёт своей дорогой, а feature снова делает app.js = two — как A, но это новая правка.
  const s = scene();
  const A = s.make(s.I, { 'app.js': 'two\n' }, 'A: two');
  const B = s.make(A, { 'app.js': 'one\n' }, 'B: back to one');
  const mainTip = s.make(B, { 'util.js': 'u\n' }, 'main work');
  const F = s.make(B, { 'app.js': 'two\n' }, 'F: two again');
  s.repo.refs = { main: mainTip, feature: F };
  const result = createRebase(s.repo, BOB).start({ upstream: 'main' });
  expect(result.status).toBe('done');
  expect(result.dropped).toEqual([]);
  expect(result.created.length).toBe(1);
  expect(s.repo.commits[result.tip].files['app.js']).toBe('two\n');
  expect(s.repo.commits[result.tip].files['util.js']).toBe('u\n');
  expect(s.repo.commits[result.tip].parents).toEqual([mainTip]);
});

it('ошибки: второй start, continue/skip/abort без rebase, отсоединённый HEAD', () => {
  const s = withM3();
  const rb = createRebase(s.repo, BOB);
  expect(() => rb.continue({})).toThrow();
  expect(() => rb.skip()).toThrow();
  expect(() => rb.abort()).toThrow();
  rb.start({ upstream: 'main' });
  expect(() => rb.start({ upstream: 'main' })).toThrow(/already/);
  rb.abort();
  s.repo.head = { commit: s.F3 };
  expect(() => rb.start({ upstream: 'main' })).toThrow();
});
`,
  walkthrough: {
    steps: [
      { title: 'Подготовка: где остановиться заранее', text: "Сначала два «лёгких» исхода. Если родитель первого переносимого коммита уже равен `onto` — ничего менять не надо, вернуть `done` без изменений (и не трогать `origHead`). Иначе запоминаем `repo.origHead` и строим очередь: `replayList`, из которой убраны коммиты, чья правка (`patchKey`) уже есть в upstream.", code: "if (ontoId === (list.length ? parents[list[0]][0] : orig)) return { status: 'done', … };\nrepo.origHead = orig;" },
      { title: 'Главный цикл go()', text: "Цикл по очереди с текущим `tip` (сначала равным `onto`). Если родитель коммита уже `tip` — просто сдвигаем `tip` на него. Иначе зовём `cherryPick`: `ok` — новый `tip`, `empty` — коммит в `dropped`, `conflict` — запоминаем остановку и выходим из цикла. Цикл вынесите в отдельную функцию: её же вызывают `continue` и `skip`.", code: "while (run.todo.length) {\n  const id = run.todo[0];\n  …\n}\nreturn finish();" },
      { title: 'Остановка и продолжение', text: "При конфликте HEAD отсоединяется на последнем перенесённом коммите (`repo.head = { commit: tip }`), а ветка остаётся на месте — она переедет только в самом конце. `continue(resolved)` берёт чистую часть слияния, подставляет ваши файлы (`null` = удалить), и если снимок не отличается от `tip`, коммит исчезает, иначе создаётся через `makeCommit` с прежними автором и сообщением.", code: "run.stopped = { id, clean: pick.files, paths: pick.paths };\nrepo.head = { commit: run.tip };" },
      { title: 'Завершение и отмена', text: "`finish` двигает ветку на `tip`, возвращает HEAD на ветку и обнуляет состояние. `abort` только возвращает HEAD на ветку: сама ветка и не двигалась, а созданные коммиты просто остаются в `repo.commits` без ссылок — как в настоящем git.", code: "repo.refs[run.branch] = run.tip;\nrepo.head = { branch: run.branch };" },
    ],
    mistakes: [
      "Двигать ветку после каждого перенесённого коммита: тогда при `--abort` вернуться некуда — настоящий git трогает ветку один раз, в самом конце.",
      "Создавать копию коммита, даже когда его родитель уже стоит на месте: у всех таких коммитов поменялся бы committer и хеш, и «ничего не изменилось» превратилось бы в пересоздание всей ветки.",
      "Отдельная логика для `continue` и для `start`: циклы расходятся, и после первого же разрешённого конфликта поведение отличается. Цикл должен быть один.",
      "Забыть про `dropped`: пропущенные коммиты (уже влитые или ставшие пустыми) не должны пропадать молча — тесты проверяют и их.",
    ],
  },
  hints: [
    "Состояние идущего rebase держите в одной переменной `run` (ветка, `tip`, очередь `todo`, `created`, `dropped`, `stopped`) — `null`, когда rebase не идёт.",
    "Напишите функцию `go()`, которая берёт коммиты из очереди, пока они не кончатся или не случится конфликт. `start`, `continue` и `skip` готовят `run` и вызывают `go()`.",
    "Для `continue`: `files = { ...clean }`, затем для каждого пути из `paths` — взять `resolved[path]` (нет — `throw new Error('unresolved: ' + path)`; `null` — файл не добавлять).",
  ],
});

// ---------------------------------------------------------------------------
// 4. applyTodo (M)
// ---------------------------------------------------------------------------

export const applyTodoExercise = exercise({
  id: 'git-rewrite-apply-todo',
  title: 'applyTodo: что получится после git rebase -i',
  level: 'M',
  starter: String.raw`
// git rebase -i открывает список команд («todo»), по одной на коммит, от старого к новому:
//     pick 14ee699 add search
//     fixup 9005403 fix typo
//     pick cbe02ed add sort
//     drop 699d7f0 debug log
//     squash 285a2e9 add tests
// Вы правите список, git выполняет его сверху вниз.
//
// Строка: команда, id коммита (можно только начало id), остальное — подпись (git её не читает). Пустые строки и строки с # пропускаются.
// Команды (у каждой есть однобуквенное имя): pick (p) — взять как есть; reword (r) — взять, но с новым сообщением;
//   squash (s) — влить в ПРЕДЫДУЩИЙ коммит результата, сообщения склеить через пустую строку; fixup (f) — влить в предыдущий, своё сообщение выбросить;
//   drop (d) — выбросить. Коммит, строки о котором в списке нет, тоже выбрасывается.
// В задаче у reword новое сообщение — всё, что написано в строке после id (настоящий git откроет для этого редактор).
//
// applyTodo(commits, todo) → массив получившихся коммитов по порядку: [{ message, sources }], где sources — id исходных коммитов, вошедших в этот.
//   commits — исходные коммиты от старого к новому: [{ id, message }]; todo — текст списка.
// Ошибки (throw new Error(…)): неизвестная команда — 'unknown command: слово'; id не найден (или подходит под несколько) — 'unknown commit: id';
//   squash/fixup, когда вливать некуда (до них ничего не взято) — 'cannot squash without a previous commit' (слово — squash или fixup);
//   в списке нет ни одной команды — 'nothing to do'.
function applyTodo(commits, todo) {
  return [];
}
`,
  solution: TODO_CODE,
  tests: String.raw`
const commits = [
  { id: 'aaa1111', message: 'add search' },
  { id: 'bbb2222', message: 'fix typo' },
  { id: 'ccc3333', message: 'add sort' },
  { id: 'ddd4444', message: 'debug log' },
  { id: 'eee5555', message: 'add tests' },
];
const messages = (result) => result.map((c) => c.message);

it('pick всех подряд ничего не меняет', () => {
  const todo = commits.map((c) => 'pick ' + c.id + ' ' + c.message).join('\n');
  expect(applyTodo(commits, todo)).toEqual(commits.map((c) => ({ message: c.message, sources: [c.id] })));
});

it('пример из урока: fixup, drop, squash', () => {
  const todo = ['pick aaa1111 add search', 'fixup bbb2222 fix typo', 'pick ccc3333 add sort', 'drop ddd4444 debug log', 'squash eee5555 add tests'].join('\n');
  expect(applyTodo(commits, todo)).toEqual([
    { message: 'add search', sources: ['aaa1111', 'bbb2222'] },
    { message: 'add sort\n\nadd tests', sources: ['ccc3333', 'eee5555'] },
  ]);
});

it('порядок строк — порядок результата (перестановка)', () => {
  const result = applyTodo(commits, 'pick ccc3333 x\npick aaa1111 x\npick bbb2222 x');
  expect(messages(result)).toEqual(['add sort', 'add search', 'fix typo']);
});

it('reword: сообщение — всё после id, источник прежний', () => {
  const result = applyTodo(commits, 'reword aaa1111 add full-text search\npick bbb2222 fix typo');
  expect(result).toEqual([
    { message: 'add full-text search', sources: ['aaa1111'] },
    { message: 'fix typo', sources: ['bbb2222'] },
  ]);
});

it('короткие имена команд, начало id, пустые строки и комментарии', () => {
  const todo = '# Rebase aaa1111..eee5555\n\np aaa1 add search\n\n# вот это не читается\nf bbb22 fix typo\ns ccc3 add sort\nd ddd4 debug log\nr eee5555 tests ready\n';
  expect(applyTodo(commits, todo)).toEqual([
    { message: 'add search\n\nadd sort', sources: ['aaa1111', 'bbb2222', 'ccc3333'] },
    { message: 'tests ready', sources: ['eee5555'] },
  ]);
});

it('коммит, которого нет в списке, выбрасывается (как drop)', () => {
  expect(messages(applyTodo(commits, 'pick aaa1111 a\npick ccc3333 c'))).toEqual(['add search', 'add sort']);
});

it('squash после drop вливается в последний ВЗЯТЫЙ коммит', () => {
  const result = applyTodo(commits, 'pick aaa1111 a\ndrop bbb2222 b\nsquash ccc3333 c');
  expect(result).toEqual([{ message: 'add search\n\nadd sort', sources: ['aaa1111', 'ccc3333'] }]);
});

it('цепочка squash: сообщения склеиваются по порядку; fixup сообщения не добавляет', () => {
  const result = applyTodo(commits, 'pick aaa1111 a\nsquash bbb2222 b\nfixup ccc3333 c\nsquash ddd4444 d');
  expect(result).toEqual([{ message: 'add search\n\nfix typo\n\ndebug log', sources: ['aaa1111', 'bbb2222', 'ccc3333', 'ddd4444'] }]);
});

it('сообщения с телом склеиваются целиком', () => {
  const rich = [{ id: 'a1', message: 'feat: x\n\nbody of x' }, { id: 'b2', message: 'fix: y' }];
  expect(applyTodo(rich, 'pick a1\nsquash b2')[0].message).toBe('feat: x\n\nbody of x\n\nfix: y');
});

it('reword + squash: сообщением первого становится новое', () => {
  const result = applyTodo(commits, 'reword aaa1111 brand new\nsquash bbb2222 b');
  expect(result[0].message).toBe('brand new\n\nfix typo');
});

it('ошибки: неизвестная команда, неизвестный коммит, нечего вливать, пустой список', () => {
  expect(() => applyTodo(commits, 'pick aaa1111 a\nedit bbb2222 b')).toThrow('unknown command: edit');
  expect(() => applyTodo(commits, 'pick fff9999 x')).toThrow('unknown commit: fff9999');
  expect(() => applyTodo(commits, 'pick aaa1111 a\npick')).toThrow('unknown commit');
  expect(() => applyTodo(commits, 'squash aaa1111 a')).toThrow('cannot squash without a previous commit');
  expect(() => applyTodo(commits, 'fixup aaa1111 a')).toThrow('cannot fixup without a previous commit');
  expect(() => applyTodo(commits, 'drop aaa1111 a\nsquash bbb2222 b')).toThrow('cannot squash');
  expect(() => applyTodo(commits, '# ничего\n\n')).toThrow('nothing to do');
});

it('общее начало id у двух коммитов — неоднозначно', () => {
  const twins = [{ id: 'ab1', message: 'one' }, { id: 'ab2', message: 'two' }];
  expect(() => applyTodo(twins, 'pick ab x')).toThrow('unknown commit: ab');
  expect(applyTodo(twins, 'pick ab1 x')[0].message).toBe('one');
});

it('исходные коммиты не портятся, результаты независимы', () => {
  const copy = JSON.stringify(commits);
  const result = applyTodo(commits, 'pick aaa1111 a\nsquash bbb2222 b');
  result[0].sources.push('zzz');
  result[0].message += '!';
  expect(JSON.stringify(commits)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Разобрать строку', text: "Пропускаем пустые строки и комментарии (`#`). Остальные режем по пробелам: первое слово — команда (переводим однобуквенное имя в полное через таблицу `NAMES`), второе — начало id, остальное — подпись. Неизвестное слово — ошибка `unknown command`.", code: "const [word, ref = '', ...rest] = line.split(/\\s+/);\nconst action = NAMES[word];" },
      { title: 'Найти коммит', text: "Коммит — тот, чей id начинается с `ref`. Нужен ровно один: ни одного (опечатка) или больше одного (слишком короткое начало) — ошибка `unknown commit`. Пустой `ref` не должен совпадать со всеми — его отдельно отсекаем.", code: "const matches = commits.filter((c) => ref !== '' && c.id.startsWith(ref));\nif (matches.length !== 1) throw …" },
      { title: 'pick, reword, drop', text: "`pick` кладёт в результат `{ message, sources: [id] }`; `reword` — то же, но с сообщением из хвоста строки; `drop` ничего не кладёт. Каждый раз создавайте новые объекты и массивы — результат не должен делить их с исходными коммитами.", code: "result.push({ message: commit.message, sources: [commit.id] });" },
      { title: 'squash и fixup', text: "Оба вливаются в ПОСЛЕДНИЙ элемент результата (`result[result.length - 1]`) — а не в предыдущую строку списка, поэтому `drop` между ними не мешает. Если результат пуст — ошибка. `squash` ещё дописывает сообщение через пустую строку, `fixup` — нет.", code: "last.sources.push(commit.id);\nif (action === 'squash') last.message += '\\n\\n' + commit.message;" },
    ],
    mistakes: [
      "Склеивать сообщения одним переводом строки: git при squash разделяет сообщения пустой строкой, и тесты (и настоящий git) ждут `\\n\\n`.",
      "Вливать squash в «коммит выше по списку», а не в последний взятый: после `drop` вливать окажется некуда, хотя git вливает в предыдущий результат.",
      "Принять пустой список за «ничего не делать»: git в этом случае отменяет rebase, и ветка остаётся прежней — это отдельная ошибка `nothing to do`.",
    ],
  },
  hints: [
    "Заведите массив `result` и идите по строкам списка сверху вниз; строки `drop` просто пропускайте.",
    "Для `squash`/`fixup` берите `result[result.length - 1]`; нет такого — бросайте ошибку.",
    "Считайте, сколько команд встретили; ноль — ошибка `nothing to do`.",
  ],
});

// ---------------------------------------------------------------------------
// 5. parseReflog (J)
// ---------------------------------------------------------------------------

export const parseReflogExercise = exercise({
  id: 'git-rewrite-parse-reflog',
  title: 'parseReflog: разобрать вывод git reflog',
  level: 'J',
  starter: String.raw`
// git reflog печатает журнал: куда указывал HEAD, от самой свежей записи к самой старой. Одна запись — одна строка:
//     227ddb9 HEAD@{1}: reset: moving to 227ddb9
//     ^^^^^^^ ^^^^^^^^  ^^^^^ ^^^^^^^^^^^^^^^^^^
//     id      номер     действие  подробности
// В терминале перед номером бывает ещё часть в скобках — какие ветки стоят на этом коммите:
//     36f0ecd (HEAD -> main, origin/main) HEAD@{0}: commit (amend): fix typo
// Номер записи: HEAD@{0} — самая свежая, HEAD@{1} — на шаг старше. Вместо HEAD может стоять имя ветки (feature@{2}).
//
// parseReflog(text) → массив { id, n, action, message } в том же порядке, что в тексте:
//   id — то, что напечатано в начале строки (как есть, короткое или полное);
//   n — число из фигурных скобок;
//   action — всё от двоеточия после номера до СЛЕДУЮЩЕГО ': ' — например 'commit', 'commit (amend)', 'rebase (start)', 'reset', 'checkout';
//   message — остальное после ': ' ('' — если подробностей нет). В подробностях сами бывают двоеточия: 'commit: fix: typo' → action 'commit', message 'fix: typo'.
// Строки, не похожие на запись журнала (пустые, служебные), пропускаются.
function parseReflog(text) {
  return [];
}
`,
  solution: PARSE_REFLOG_CODE,
  tests: String.raw`
const sample = [
  '36f0ecd HEAD@{0}: reset: moving to HEAD',
  '36f0ecd HEAD@{1}: checkout: moving from work to main',
  '227ddb9 HEAD@{2}: checkout: moving from main to work',
  '227ddb9 HEAD@{3}: reset: moving to 227ddb9',
  '10b2fef HEAD@{4}: reset: moving to HEAD~1',
  '227ddb9 HEAD@{5}: rebase (finish): returning to refs/heads/work',
  '227ddb9 HEAD@{6}: rebase (squash): add sort',
  'a6a425e HEAD@{7}: rebase (pick): add sort',
  '10b2fef HEAD@{8}: rebase (fixup): add search',
  '14ee699 HEAD@{9}: rebase (start): checkout main',
  '285a2e9 HEAD@{10}: commit: add tests',
  '14ee699 HEAD@{11}: commit: add search',
].join('\n');

it('настоящий вывод git reflog: все строки, порядок как в тексте', () => {
  const entries = parseReflog(sample);
  expect(entries.length).toBe(12);
  expect(entries.map((e) => e.n)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
  expect(entries[0]).toEqual({ id: '36f0ecd', n: 0, action: 'reset', message: 'moving to HEAD' });
  expect(entries[11]).toEqual({ id: '14ee699', n: 11, action: 'commit', message: 'add search' });
});

it('действие может содержать скобки и пробелы', () => {
  const entries = parseReflog(sample);
  expect(entries[5]).toEqual({ id: '227ddb9', n: 5, action: 'rebase (finish)', message: 'returning to refs/heads/work' });
  expect(entries[9].action).toBe('rebase (start)');
  expect(entries[2]).toEqual({ id: '227ddb9', n: 2, action: 'checkout', message: 'moving from main to work' });
});

it('двоеточия внутри подробностей остаются в message', () => {
  expect(parseReflog('3f2a1c9 HEAD@{0}: commit: fix: null check')).toEqual([{ id: '3f2a1c9', n: 0, action: 'commit', message: 'fix: null check' }]);
  expect(parseReflog('3f2a1c9 HEAD@{0}: commit (amend): feat: x')[0]).toEqual({ id: '3f2a1c9', n: 0, action: 'commit (amend)', message: 'feat: x' });
});

it('часть в скобках с именами веток (так печатает терминал) пропускается', () => {
  const text = '36f0ecd (HEAD -> main, origin/main, tag: v1) HEAD@{0}: commit (amend): fix typo\n10b2fef (feature) HEAD@{1}: commit: add search';
  expect(parseReflog(text)).toEqual([
    { id: '36f0ecd', n: 0, action: 'commit (amend)', message: 'fix typo' },
    { id: '10b2fef', n: 1, action: 'commit', message: 'add search' },
  ]);
});

it('журнал ветки: вместо HEAD — имя; полный хеш; запись без подробностей', () => {
  const full = '0123456789abcdef0123456789abcdef01234567';
  const text = [full + ' feature@{2}: branch: Created from HEAD', 'abc1234 HEAD@{0}: pull'].join('\n');
  expect(parseReflog(text)).toEqual([
    { id: full, n: 2, action: 'branch', message: 'Created from HEAD' },
    { id: 'abc1234', n: 0, action: 'pull', message: '' },
  ]);
});

it('пустые и посторонние строки пропускаются, перевод строки в конце не мешает', () => {
  expect(parseReflog('')).toEqual([]);
  const entries = parseReflog('\n(END)\n\nabc1234 HEAD@{0}: commit: x\nнекоторый мусор\n');
  expect(entries.length).toBe(1);
  expect(entries[0].id).toBe('abc1234');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что в строке', text: "Запись состоит из четырёх частей: `id`, необязательная часть в скобках, `имя@{номер}` и после двоеточия — описание. Пишем одну регулярку по этой схеме (она в коде ниже). Группы: 1 — id, 2 — номер, 3 — всё описание.", code: "const match = line.match(/^([0-9a-f]{7,40})(?: \\([^)]*\\))? \\S+@\\{(\\d+)\\}: (.*)$/);" },
      { title: 'Описание → действие и подробности', text: "Описание делим по ПЕРВОМУ `': '`: до него — действие, после — подробности. `indexOf(': ')` находит первое вхождение, поэтому в `commit: fix: typo` остаётся `commit` и `fix: typo`. Если `': '` нет вовсе (`pull`), подробности пустые.", code: "const colon = rest.indexOf(': ');" },
      { title: 'Пропуск мусора', text: "Строки, которые не подошли под регулярку (пустые, `(END)` от постраничного просмотра), пропускаем через `continue`. Номер превращаем в число — `Number(...)`.", code: "if (!match) continue;" },
    ],
    mistakes: [
      "Резать описание по ВСЕМ двоеточиям (`split(':')`): сообщение коммита `fix: null check` развалится на части.",
      "Считать скобки с ветками обязательными: в выводе в файл или через конвейер их нет, и разбор ломается.",
      "Оставить номер строкой: `'3' > '10'` при сравнении строк — потом поиск «на шаг старше» (`n + 1`) работает неправильно.",
    ],
  },
  hints: [
    "Регулярка: id из hex-символов, потом необязательные скобки, потом `что-то@{число}`, потом `: ` и остаток строки.",
    "Описание делите методом `indexOf(': ')` один раз, а не `split`.",
    "Если строка не подошла под регулярку, пропустите её через `continue`.",
  ],
});

// ---------------------------------------------------------------------------
// 6. findLost (M)
// ---------------------------------------------------------------------------

export const findLostExercise = exercise({
  id: 'git-rewrite-find-lost',
  title: 'findLost: найти в журнале коммит, который «потерялся»',
  level: 'M',
  starter: String.raw`
// Катастрофа случилась? Коммиты ещё живы: журнал помнит, где был HEAD ДО опасной операции. Нужная запись — ровно на шаг старше той, что оставила операция.
//
// entries — записи журнала от свежих к старым (результат parseReflog): [{ id, n, action, message }], номера n идут подряд: 0, 1, 2, …
// findLost(entries, query) → id коммита, где HEAD стоял ДО последней такой операции, или null, если операции не нашлось или за ней нет более старой записи.
//   query = { op: 'reset' }                  — git reset …: запись с action 'reset';
//   query = { op: 'amend' }                  — git commit --amend: action 'commit (amend)';
//   query = { op: 'rebase' }                 — git rebase: началом считаем action 'rebase (start)';
//   query = { op: 'leave', branch: 'имя' }   — вы ушли с ветки (например, перед её удалением): action 'checkout', message начинается с 'moving from имя to '.
// Если подходящих записей несколько, берётся самая свежая. «Более старая запись» — та, у которой n на единицу больше.
//
// Пример: [{ n: 0, id: '10b2fef', action: 'reset', message: 'moving to HEAD~1' }, { n: 1, id: '227ddb9', action: 'commit', message: 'add sort' }]
//   findLost(entries, { op: 'reset' }) → '227ddb9'   (HEAD стоял на 227ddb9, пока не сделали reset)
function findLost(entries, query) {
  return null;
}
`,
  solution: FIND_LOST_CODE,
  tests: String.raw`
const e = (n, id, action, message = '') => ({ id, n, action, message });
const entries = [
  e(0, '36f0ecd', 'checkout', 'moving from work to main'),
  e(1, '227ddb9', 'reset', 'moving to 227ddb9'),
  e(2, '10b2fef', 'reset', 'moving to HEAD~1'),
  e(3, '227ddb9', 'rebase (finish)', 'returning to refs/heads/work'),
  e(4, '227ddb9', 'rebase (squash)', 'add sort'),
  e(5, 'a6a425e', 'rebase (pick)', 'add sort'),
  e(6, '10b2fef', 'rebase (fixup)', 'add search'),
  e(7, '14ee699', 'rebase (start)', 'checkout main'),
  e(8, '285a2e9', 'commit', 'add tests'),
  e(9, '699d7f0', 'commit', 'debug log'),
  e(10, '777aaaa', 'commit (amend)', 'add sort v2'),
  e(11, '666bbbb', 'commit', 'add sort'),
];

it('reset --hard: HEAD до сброса — запись на шаг старше самого свежего reset', () => {
  expect(findLost(entries, { op: 'reset' })).toBe('10b2fef');   // свежий reset (n=1) вернул HEAD на 227ddb9, а был он на 10b2fef
  expect(findLost(entries.slice(2), { op: 'reset' })).toBe('227ddb9');
});

it('rebase: запись перед rebase (start) — конец ветки до переноса', () => {
  expect(findLost(entries, { op: 'rebase' })).toBe('285a2e9');
});

it('amend: коммит до исправления', () => {
  expect(findLost(entries, { op: 'amend' })).toBe('666bbbb');
});

it('удалённая ветка: запись перед уходом с неё', () => {
  expect(findLost(entries, { op: 'leave', branch: 'work' })).toBe('227ddb9');
});

it('имя ветки сравнивается целиком: work и work2 — разные ветки', () => {
  const list = [e(0, 'aaa0000', 'checkout', 'moving from work2 to main'), e(1, 'bbb1111', 'commit', 'on work2'), e(2, 'ccc2222', 'checkout', 'moving from work to work2'), e(3, 'ddd3333', 'commit', 'on work')];
  expect(findLost(list, { op: 'leave', branch: 'work' })).toBe('ddd3333');
  expect(findLost(list, { op: 'leave', branch: 'work2' })).toBe('bbb1111');
  expect(findLost(list, { op: 'leave', branch: 'wor' })).toBeNull();
});

it('нужной операции нет — null', () => {
  expect(findLost([e(0, 'a', 'commit', 'x'), e(1, 'b', 'commit', 'y')], { op: 'reset' })).toBeNull();
  expect(findLost(entries, { op: 'leave', branch: 'nothing' })).toBeNull();
  expect(findLost([], { op: 'amend' })).toBeNull();
});

it('операция в самой старой записи: перед ней ничего нет — null', () => {
  expect(findLost([e(0, 'a', 'commit', 'x'), e(1, 'b', 'reset', 'moving to HEAD')], { op: 'reset' })).toBeNull();
});

it('берётся самая свежая подходящая запись, а не первая по номеру в массиве', () => {
  const two = [e(0, 'a0', 'commit', 'z'), e(1, 'b1', 'reset', 'second'), e(2, 'c2', 'commit', 'y'), e(3, 'd3', 'reset', 'first'), e(4, 'e4', 'commit', 'x')];
  expect(findLost(two, { op: 'reset' })).toBe('c2');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считать «той» записью', text: "Для каждого вида операции — своё условие на запись: `reset` — `action === 'reset'`, `amend` — `'commit (amend)'`, `rebase` — `'rebase (start)'`, `leave` — `action === 'checkout'` и `message` начинается с `'moving from ' + branch + ' to '` (пробел и `to` в конце не дают спутать `work` и `work2`).", code: "const isTarget = (entry) => { … };" },
      { title: 'Самая свежая', text: "Записи идут от новых к старым, поэтому `entries.find(isTarget)` сразу даёт самую свежую подходящую. Не нашли — возвращаем `null`.", code: "const target = entries.find(isTarget);\nif (!target) return null;" },
      { title: 'Шаг назад по номеру', text: "Состояние «до» — запись с номером `target.n + 1`: она старше. Ищем её по номеру, а не берём «следующий элемент массива» — номера надёжнее, если список обрезали.", code: "const before = entries.find((entry) => entry.n === target.n + 1);\nreturn before ? before.id : null;" },
    ],
    mistakes: [
      "Взять запись самой операции (`target.id`), а не предыдущую: это уже НОВОЕ положение HEAD, после reset он указывает на то, что вы хотели оставить позади.",
      "Сравнивать `message.includes(branch)`: ветка `work` найдётся в сообщении про `work2` или в тексте коммита.",
      "Искать самую старую подходящую запись (через цикл с конца): вернётся состояние перед давним сбросом, а не перед последним.",
    ],
  },
  hints: [
    "Сначала найдите запись самой операции: `entries.find(...)` с условием, зависящим от `query.op`.",
    "«До операции» — это запись с номером `n + 1`.",
    "Для `leave` проверяйте `message.startsWith('moving from ' + query.branch + ' to ')`.",
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const oldCommitsQuiz = quiz({
  id: 'git-rewrite-old-commits-quiz',
  level: 'M',
  question: 'Вы выполнили `git rebase main` на ветке `feature` из трёх коммитов. Что стало со СТАРЫМИ тремя коммитами?',
  options: [
    { text: 'Остались в хранилище без изменений; ветка теперь указывает на три новых коммита, а старые можно найти через `ORIG_HEAD` и `git reflog`', correct: true, explain: 'Объекты неизменяемы, rebase только создал копии и передвинул метку. Старые коммиты исчезают из `git log`, потому что на них никто не указывает, но физически лежат в `.git/objects`, пока их не соберёт `git gc`.' },
    { text: 'Git изменил их содержимое на месте, хеши остались прежними', explain: 'Изменить объект нельзя: хеш считается от содержимого и родителя. У копий другой родитель, значит, другие хеши.' },
    { text: 'Удалены сразу, как только rebase закончился', explain: 'Сразу ничего не удаляется: поэтому и работает `git reset --hard ORIG_HEAD` после неудачного rebase.' },
    { text: 'Стали родителями новых коммитов', explain: 'Нет: родитель первой копии — коммит `main`, на который переносили. Старые коммиты ни с чем новым не связаны.' },
  ],
});

export const oursTheirsQuiz = quiz({
  id: 'git-rewrite-ours-theirs-quiz',
  level: 'M',
  question: 'Идёт `git rebase main` вашей ветки `feature`, и git остановился на конфликте в `app.js`. Чья версия — `three`, а чья — `two`?',
  code: String.raw`<<<<<<< HEAD
three
=======
two
>>>>>>> 4432c2c (tweak app)`,
  options: [
    { text: '`three` — из `main` (то, НА что переносим), `two` — из вашего коммита `tweak app`', correct: true, explain: 'Во время rebase HEAD стоит на `main` плюс уже перенесённые коммиты, а переносимый коммит подаётся как «чужая» правка. Мы повторили это в лабе: слева от `=======` была версия main.' },
    { text: '`three` — ваша, `two` — из `main`, как при обычном `git merge`', explain: 'Здесь наоборот: при merge HEAD — ваша ветка, при rebase — та, на которую вы переносите. Из-за этого `--ours` и `--theirs` при rebase «меняются местами».' },
    { text: 'Обе версии ваши: `three` — старая, `two` — новая', explain: 'Версия `three` ни в одном коммите вашей ветки не встречается: её сделали на `main`.' },
    { text: 'Это зависит от того, какая из веток старше', explain: 'Возраст веток не играет роли: слева всегда HEAD (на что переносим), справа — коммит, который сейчас переносят.' },
  ],
});

export const leaseQuiz = quiz({
  id: 'git-rewrite-lease-quiz',
  level: 'M',
  question: 'Вы переписали (rebase) уже опубликованную ветку `topic`. Пока вы работали, коллега запушил в неё коммит, которого у вас нет. Что сделают `git push --force` и `git push --force-with-lease`?',
  options: [
    { text: '`--force` перезапишет ветку на сервере и коммит коллеги пропадёт из неё; `--force-with-lease` откажет (`stale info`): сервер изменился с тех пор, как вы последний раз его видели', correct: true, explain: '`--force-with-lease` — «перезаписать, но только если на сервере то, что я видел последний раз (origin/topic)». Мы воспроизвели это в лабе на локальном «сервере».' },
    { text: 'Оба откажут: сервер защищает чужие коммиты', explain: 'Обычный `--force` ничего не проверяет: он делает то, что вы попросили.' },
    { text: 'Оба перезапишут ветку, но `--force-with-lease` предварительно сохранит коммит коллеги в отдельную ветку', explain: 'Ничего никуда не сохраняется: `--force-with-lease` только отказывается, если ваши сведения устарели.' },
    { text: '`--force-with-lease` сам сделает merge с коммитом коллеги', explain: 'Он ничего не сливает. Вам нужно самим сделать `git fetch` и решить, что делать дальше.' },
  ],
});

export const stashQuiz = quiz({
  id: 'git-rewrite-stash-quiz',
  level: 'M',
  question: 'Что на самом деле лежит в `stash@{0}`, который создал `git stash`?',
  options: [
    { text: 'Обычный коммит-слияние с двумя родителями (текущий коммит и снимок индекса), на который указывает ссылка `refs/stash`', correct: true, explain: 'Мы проверили в лабе: `git rev-list --parents -n 1 stash@{0}` печатает три хеша — сам stash-коммит и двух родителей. Поэтому stash можно смотреть как любой коммит (`git show stash@{0}`).' },
    { text: 'Файл с патчем в папке `.git/stash`', explain: 'Отдельных файлов-патчей нет: всё хранится в тех же объектах, что и обычная история.' },
    { text: 'Временная ветка, которую git удалит после `git stash pop`', explain: 'Это не ветка, а одна ссылка `refs/stash` со стопкой записей в журнале; `pop` убирает верхнюю запись.' },
    { text: 'Копия всей рабочей папки', explain: 'Копируются не файлы целиком, а только изменённые: как объекты, по обычным правилам хранения.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

const NODE_BASE = String.raw`
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const sha1 = (bytes) => createHash('sha1').update(bytes).digest();
${BYTES_CODE}
${OBJECTS_CODE}
${COMMIT_ID_CODE}
${BUILD_TREE_CODE}
`;

const REPLAY_SCRIPT = String.raw`
import { execFileSync } from 'node:child_process';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
${REACH_CODE}
${REPLAY_CODE}

// граф из настоящего репозитория: { id: [родители] }
const parents = {};
for (const line of git('rev-list', '--parents', '--all').split('\n')) {
  const [id, ...list] = line.split(' ');
  parents[id] = list;
}
const subject = (id) => git('log', '-1', '--format=%s', id);

for (const [tip, upstream] of [['feature', 'main'], ['feature', 'feature~1'], ['main', 'feature'], ['feature', 'feature']]) {
  const mine = replayList(parents, git('rev-parse', tip), git('rev-parse', upstream));
  const real = git('rev-list', '--reverse', upstream + '..' + tip).split('\n').filter(Boolean);
  const same = JSON.stringify(mine) === JSON.stringify(real);
  console.log(upstream + '..' + tip + ': ' + (mine.map(subject).join(', ') || '(пусто)') + (same ? ' — совпало' : ' — РАЗНЫЕ'));
}
`;

const REBASE_SCRIPT = String.raw`
${NODE_BASE}
${REPO_CODE}
${REACH_CODE}
${REPLAY_CODE}
${PICK_CODE}
${REBASE_CODE}

// Запуск:  node rebase-check.mjs <что_переносим> <upstream> <ветка_с_настоящим_результатом> [--onto куда] [--resolve путь=текст]
const run = (...args) => execFileSync('git', args, { encoding: 'utf8' });
const git = (...args) => run(...args).trim();
const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args.splice(args.indexOf(name), 2)[1] : null);
const onto = flag('--onto');
const resolve = flag('--resolve');
const [origName, upstreamName, resultName] = args;

// 1. читаем из настоящего репозитория ВСЕ коммиты: поля и снимки файлов — и проверяем, что ваши buildTree и commitId дают их настоящие хеши
const person = (text) => {
  const m = text.match(/^(.*) <(.*)> (\d+) ([+-]\d{4})$/);
  return { name: m[1], email: m[2], time: Number(m[3]), tz: m[4] };
};
const repo = { commits: {}, refs: {}, head: { branch: 'cur' } };
let same = 0;
const ids = git('rev-list', '--all').split('\n');
for (const id of ids) {
  const raw = run('cat-file', 'commit', id);
  const split = raw.indexOf('\n\n');
  const commit = { files: {}, parents: [], message: raw.slice(split + 2).replace(/\n$/, '') };
  for (const line of raw.slice(0, split).split('\n')) {
    const space = line.indexOf(' ');
    const key = line.slice(0, space);
    if (key === 'parent') commit.parents.push(line.slice(space + 1));
    else if (key === 'author' || key === 'committer') commit[key] = person(line.slice(space + 1));
  }
  for (const path of git('ls-tree', '-r', '--name-only', id).split('\n').filter(Boolean)) commit.files[path] = run('show', id + ':' + path);
  repo.commits[id] = commit;
  if (commitId({ tree: treeIdOf(commit.files), parents: commit.parents, author: commit.author, committer: commit.committer, message: commit.message }) === id) same++;
}
console.log('хеш пересчитан верно у ' + same + ' коммитов из ' + ids.length);

// 2. переносим своим rebase: тот, кто переносит, — Bob (как в bob.sh)
repo.refs.cur = git('rev-parse', origName);
const rebase = createRebase(repo, { name: 'Bob', email: 'bob@example.com', time: 1700100000, tz: '+0300' });
let result = rebase.start({ upstream: git('rev-parse', upstreamName), onto: onto ? git('rev-parse', onto) : undefined });
if (result.status === 'conflict') {
  console.log('модель остановилась на «' + repo.commits[result.commit].message + '», конфликт: ' + result.paths.join(', '));
  if (resolve) {
    const eq = resolve.indexOf('=');
    result = rebase.continue({ [resolve.slice(0, eq)]: resolve.slice(eq + 1) + '\n' });
  }
}
const real = git('rev-parse', resultName);
console.log(origName + ' на ' + upstreamName + ': модель ' + (result.tip || '').slice(0, 7) + ', git ' + real.slice(0, 7) + (result.tip === real ? ' — совпало' : ' — РАЗНЫЕ'));
`;

const TODO_SCRIPT = String.raw`
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
${TODO_CODE}

// исходные коммиты — то, что было до rebase (ORIG_HEAD), от старого к новому; список команд — файл todo.tmp, который мы передали git
const commits = git('rev-list', '--reverse', 'main..ORIG_HEAD').split('\n').map((id) => ({ id, message: git('log', '-1', '--format=%B', id) }));
const mine = applyTodo(commits, readFileSync('todo.tmp', 'utf8')).map((c) => c.message);
const real = git('log', '--reverse', '--format=%B%x00', 'main..HEAD').split('\0').map((m) => m.trim()).filter(Boolean);
console.log('модель: ' + JSON.stringify(mine));
console.log('git:    ' + JSON.stringify(real));
console.log(JSON.stringify(mine) === JSON.stringify(real) ? 'совпало' : 'РАЗНЫЕ');
`;

const REFLOG_SCRIPT = String.raw`
import { execFileSync } from 'node:child_process';
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
${PARSE_REFLOG_CODE}
${FIND_LOST_CODE}

// Запуск:  node reflog-check.mjs reset   |   node reflog-check.mjs rebase   |   node reflog-check.mjs amend   |   node reflog-check.mjs leave имя_ветки
const [op, branch] = process.argv.slice(2);
const entries = parseReflog(git('reflog'));
const id = findLost(entries, { op, branch });
console.log('записей в журнале: ' + entries.length);
console.log(id ? 'найдено: ' + id + ' — ' + git('log', '-1', '--format=%s', id) : 'не найдено');
`;

export const rewriteLab = lab({
  id: 'git-rewrite-lab',
  title: 'Переписать историю и вернуть потерянное: rebase, cherry-pick, reflog, stash',
  level: 'M',
  goal: 'на настоящем git пройти весь путь урока: собрать историю с одинаковыми у всех хешами, перенести ветку через `rebase` (чисто, `--onto`, с конфликтом, `--abort`), перенести один коммит через `cherry-pick`, склеить коммиты через `rebase -i`, потерять коммиты через `reset --hard` и удаление ветки и вернуть их по `reflog`, заглянуть внутрь `stash` и воспроизвести защиту `--force-with-lease` на локальном «сервере». Ваши `replayList`, `createRebase`, `applyTodo`, `parseReflog` и `findLost` проверяются против настоящего git. GitHub не нужен.',
  requires: ['Git 2.30+', 'Node.js 20+', 'терминал bash или zsh'],
  steps: [
    {
      title: 'Подготовка: репозиторий и «часы»',
      text: 'Создаём папку и репозиторий. Хеши коммитов зависят от автора, почты и времени, поэтому мы задаём их жёстко: скрипт `c.sh` делает коммит и каждый раз «заводит часы» на минуту вперёд, а `bob.sh` запускает любую команду git от имени другого человека (Bob, у него тоже фиксированное время) — им мы будем переносить коммиты. Тогда **у вас получатся те же хеши, что в уроке**, и их можно сверять. Все эти файлы скрыты от `git status` через `.git/info/exclude`. Выполняйте все шаги в одном окне терминала, строго по порядку.',
      commands: String.raw`
mkdir git-rewrite
cd git-rewrite
git init -q -b main
git config user.name "Ann"
git config user.email "ann@example.com"
printf "*.mjs\n*.tmp\n*.sh\n" >> .git/info/exclude
cat > c.sh <<'EOF'
#!/bin/sh
# c.sh "сообщение": коммит, у которого время всегда на минуту больше, чем у прошлого
t=$(cat .git/clock 2>/dev/null || echo 1700000000)
t=$((t + 60))
echo "$t" > .git/clock
GIT_AUTHOR_DATE="$t +0300" GIT_COMMITTER_DATE="$t +0300" git commit -q -m "$1"
EOF
printf '#!/bin/sh\nexport GIT_COMMITTER_NAME=Bob GIT_COMMITTER_EMAIL=bob@example.com GIT_COMMITTER_DATE="1700100000 +0300" GIT_EDITOR=true\nexec git "$@"\n' > bob.sh
chmod +x c.sh bob.sh
git config user.email
ls *.sh
`,
      expected: 'почта `ann@example.com` и два файла: `bob.sh`, `c.sh`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод шага:',
        rules: [
          { re: '^ann@example\\.com$', fail: 'Почта автора должна быть `ann@example.com`: от неё зависят хеши коммитов.' },
          { re: '^bob\\.sh$', fail: 'Нет файла `bob.sh`: его создаёт команда `printf … > bob.sh`.' },
          { re: '^c\\.sh$', fail: 'Нет файла `c.sh`: он создаётся блоком `cat > c.sh <<\'EOF\'` … `EOF`, строка `EOF` должна стоять отдельно.' },
        ],
        reject: [{ re: 'fatal|error|not found', fail: 'Git или оболочка сообщили об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
ann@example.com
bob.sh
c.sh
`,
      },
      hints: ['Если `git init -b main` не знает флаг `-b` (старый Git), выполни `git init` и затем `git branch -m main`.'],
    },
    {
      title: 'Сцена: две линии истории',
      text: 'Строим картину из урока: общий `init`, от него ветка `feature` с тремя коммитами и ветка `main` с двумя — они разошлись. Каждая команда `./c.sh "…"` делает коммит с жёстким временем, поэтому хеши в выводе одинаковы у всех: `d998d96 init`, `42a3f61 add header` и т. д.',
      commands: String.raw`
printf '# demo\n' > README.md
printf 'one\n' > app.js
git add . && ./c.sh "init"
git switch -q -c feature
printf 'header\n' > header.js && git add . && ./c.sh "add header"
printf 'footer\n' > footer.js && git add . && ./c.sh "add footer"
printf 'two\n' > app.js && git add . && ./c.sh "tweak app"
git switch -q main
printf 'util\n' > util.js && git add . && ./c.sh "add util"
printf '# demo v2\n' > README.md && git add . && ./c.sh "update readme"
git log --graph --oneline --all
`,
      expected: 'граф из шести коммитов: две линии от `d998d96 init`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `git log --graph`:',
        rules: [
          { re: '^\\* 1bbfad4 update readme$', fail: 'Верхним должен быть `1bbfad4 update readme`. Если хеш другой, значит, имя, почта или время коммитов отличаются от урока: проверь, что коммиты делались через `./c.sh`, а не `git commit`.' },
          { re: '^\\* 2fe1862 add util$', fail: 'Ожидался коммит `2fe1862 add util` на `main`.' },
          { re: '^\\| \\* 4432c2c tweak app$', fail: 'Ожидался коммит `4432c2c tweak app` в линии `feature` (вертикальная черта слева).' },
          { re: '^\\| \\* f24730e add footer$', fail: 'Ожидался коммит `f24730e add footer` в линии `feature`.' },
          { re: '^\\| \\* 42a3f61 add header$', fail: 'Ожидался коммит `42a3f61 add header` в линии `feature`.' },
          { re: '^\\* d998d96 init$', fail: 'Общий предок обеих линий — `d998d96 init`.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
* 1bbfad4 update readme
* 2fe1862 add util
| * 4432c2c tweak app
| * f24730e add footer
| * 42a3f61 add header
|/  
* d998d96 init
`,
      },
    },
    {
      title: 'Ваш replayList против git rev-list',
      text: 'Сохраните в `replay-check.mjs` скрипт ниже: в нём ваше решение `replayList` (и готовая `reachable`). Граф берётся из настоящего репозитория командой `git rev-list --parents --all`, и для четырёх пар «ветка — upstream» ваш список сравнивается с `git rev-list --reverse upstream..ветка`. Названия `main..feature` в выводе — это и есть запись диапазона «до ветки, но не до upstream».',
      file: { path: 'replay-check.mjs', code: REPLAY_SCRIPT },
      commands: String.raw`
node replay-check.mjs
`,
      expected: 'четыре строки, у каждой в конце `совпало`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод скрипта:',
        rules: [
          { re: '^main\\.\\.feature: add header, add footer, tweak app — совпало$', fail: 'Три коммита `feature` должны переноситься от старого к новому: `add header`, `add footer`, `tweak app`.' },
          { re: '^feature~1\\.\\.feature: tweak app — совпало$', fail: 'Если upstream — предпоследний коммит ветки, переносится один: `tweak app`.' },
          { re: '^feature\\.\\.main: add util, update readme — совпало$', fail: 'Для пары «tip = main, upstream = feature» список — два коммита `main`, которых нет в `feature`.' },
          { re: '^feature\\.\\.feature: \\(пусто\\) — совпало$', fail: 'Когда ветка и upstream совпадают, список пуст.' },
        ],
        reject: [{ re: 'РАЗНЫЕ|Error', fail: 'Список разошёлся с git или скрипт упал: сравните скрипт с вашим решением `replayList`.' }],
        sample: `
main..feature: add header, add footer, tweak app — совпало
feature~1..feature: tweak app — совпало
feature..main: add util, update readme — совпало
feature..feature: (пусто) — совпало
`,
      },
    },
    {
      title: 'Чистый rebase: что стало со старыми коммитами',
      text: 'Теперь настоящий `rebase`. `./bob.sh rebase main` — это `git rebase main` от имени Bob. Прогресс git печатает через возврат каретки (`Rebasing (1/3)…`), поэтому весь вывод в терминале выглядит как одна строка. Смотрим результат: **три новых хеша** (`0653537`, `66dd5fc`, `4d68803`), автор прежний (Ann), коммитер — Bob. А прежний конец ветки (`4432c2c`) лежит в `ORIG_HEAD`, и все три старых коммита на месте, хотя в `git log` их больше нет. Мы оставляем на них ветку `old-feature` — она пригодится дальше.',
      commands: String.raw`
git switch -q feature
./bob.sh rebase main 2>&1 | tr '\r' '\n' | tail -1
git log --graph --oneline --all
git rev-parse --short ORIG_HEAD
git log --oneline ORIG_HEAD
git branch old-feature ORIG_HEAD
git log -1 --format='%h автор=%an коммитер=%cn' feature
git log -1 --format='%h автор=%an коммитер=%cn' old-feature
`,
      expected: 'история стала прямой линией, `ORIG_HEAD` = `4432c2c`, у новых коммитов коммитер Bob.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^Successfully rebased and updated refs/heads/feature\\.$', fail: 'Rebase не завершился. Если git остановился на конфликте, скорее всего, в рабочей папке есть незакоммиченные правки: выполни `git status`.' },
          { re: '^\\* 4d68803 tweak app$', fail: 'Новый `tweak app` должен иметь хеш `4d68803`.' },
          { re: '^\\* 66dd5fc add footer$', fail: 'Новый `add footer` должен иметь хеш `66dd5fc`.' },
          { re: '^\\* 0653537 add header$', fail: 'Новый `add header` должен иметь хеш `0653537`.' },
          { re: '^4432c2c$', fail: '`ORIG_HEAD` должен указывать на прежний конец ветки: `4432c2c`.' },
          { re: '^4432c2c tweak app$', fail: 'Старые коммиты должны быть достижимы от `ORIG_HEAD`: первым в `git log ORIG_HEAD` идёт `4432c2c tweak app`.' },
          { re: '^4d68803 автор=Ann коммитер=Bob$', fail: 'У нового коммита автор Ann, а коммитер Bob. Если коммитер Ann, rebase запущен без `./bob.sh`.' },
          { re: '^4432c2c автор=Ann коммитер=Ann$', fail: 'У старого коммита автор и коммитер — Ann.' },
        ],
        reject: [{ re: 'fatal|error|CONFLICT', fail: 'Git сообщил об ошибке или конфликте: найди первую строку с `fatal`, `error` или `CONFLICT`.' }],
        sample: `
Successfully rebased and updated refs/heads/feature.
* 4d68803 tweak app
* 66dd5fc add footer
* 0653537 add header
* 1bbfad4 update readme
* 2fe1862 add util
* d998d96 init
4432c2c
4432c2c tweak app
f24730e add footer
42a3f61 add header
d998d96 init
4d68803 автор=Ann коммитер=Bob
4432c2c автор=Ann коммитер=Ann
`,
      },
      hints: ['Если вы уже запускали rebase и хеши другие, начните лабу заново: удалите папку `git-rewrite` и вернитесь к шагу 1.'],
    },
    {
      title: 'Ваш createRebase против настоящего rebase',
      text: 'Скрипт `rebase-check.mjs` (ниже) читает из настоящего репозитория **все коммиты** вместе со снимками файлов и сначала проверяет, что ваши `buildTree` и `commitId` пересчитывают их настоящие хеши. Затем он берёт старую ветку (`old-feature`), переносит её вашим `createRebase` на `main` от имени Bob и сравнивает полученный конец с настоящей `feature`. Параметры: что переносим, на что, где лежит настоящий результат.',
      file: { path: 'rebase-check.mjs', code: REBASE_SCRIPT },
      commands: String.raw`
node rebase-check.mjs old-feature main feature
`,
      expected: 'хеши совпали у всех коммитов, а модель и git дали один и тот же конец ветки.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод скрипта:',
        rules: [
          { re: '^хеш пересчитан верно у (\\d+) коммитов из \\1$', fail: 'Ваши `buildTree`/`commitId` разошлись с git хотя бы на одном коммите (числа в строке должны быть одинаковые).' },
          { re: '^old-feature на main: модель 4d68803, git 4d68803 — совпало$', fail: 'Конец ветки после вашего rebase должен быть `4d68803`, как у git.' },
        ],
        reject: [{ re: 'РАЗНЫЕ|Error', fail: 'Хеши разошлись или скрипт упал: сравните скрипт с вашими решениями.' }],
        sample: `
хеш пересчитан верно у 9 коммитов из 9
old-feature на main: модель 4d68803, git 4d68803 — совпало
`,
      },
    },
    {
      title: '--onto и cherry-pick',
      text: 'Два способа переносить части истории. `rebase --onto main old-feature~1` берёт **только коммиты после `old-feature~1`** (то есть `tweak app`) и переносит их на `main`: в вывод попадёт один новый коммит. `cherry-pick -x` переносит один выбранный коммит (`add header` = `old-feature~2`) и дописывает к сообщению строку «cherry picked from», по которой видно исходный коммит. Вашу модель проверим на `--onto`: у неё последний аргумент `--onto main`.',
      commands: String.raw`
git switch -q -c only-tweak old-feature
./bob.sh rebase --onto main old-feature~1 2>&1 | tr '\r' '\n' | tail -1
git log --oneline main..only-tweak
git switch -q -c pick-demo main
./bob.sh cherry-pick -x old-feature~2 | tail -1
git log -1 --format=%B
git switch -q main
node rebase-check.mjs old-feature old-feature~1 only-tweak --onto main | tail -1
`,
      expected: 'один новый коммит `tweak app`, перенесённый `add header` с пометкой «cherry picked from», и совпавший результат модели.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^Successfully rebased and updated refs/heads/only-tweak\\.$', fail: 'Rebase `--onto` не завершился: проверь, что команда написана как `rebase --onto main old-feature~1` и ветка `old-feature` существует (шаг 4).' },
          { re: '^bece971 tweak app$', fail: 'После `--onto` на `main` остаётся один коммит `bece971 tweak app` (остальные коммиты старой ветки не переносились).' },
          { re: '^add header$', fail: 'Сообщение перенесённого коммита должно остаться прежним: `add header`.' },
          { re: '^\\(cherry picked from commit 42a3f61fc29eaa551823004f7e28651d11de2752\\)$', fail: 'Флаг `-x` должен дописать строку со ссылкой на исходный коммит `42a3f61…` (старый `add header`).' },
          { re: '^old-feature на old-feature~1: модель bece971, git bece971 — совпало$', fail: 'Ваша модель с `--onto` должна дать тот же конец: `bece971`.' },
        ],
        reject: [{ re: 'fatal|error|CONFLICT|РАЗНЫЕ', fail: 'Git или скрипт сообщили об ошибке: найди первую строку с `fatal`, `error` или `РАЗНЫЕ`.' }],
        sample: `
Successfully rebased and updated refs/heads/only-tweak.
bece971 tweak app
 create mode 100644 header.js
add header

(cherry picked from commit 42a3f61fc29eaa551823004f7e28651d11de2752)

old-feature на old-feature~1: модель bece971, git bece971 — совпало
`,
      },
    },
    {
      title: 'Конфликт при rebase: чьё что и как отказаться',
      text: 'Теперь на `main` кто-то меняет ту же строку, что и ваш `tweak app` (`app.js`: у вас `two`, у них `three`). Возвращаем `feature` к старому состоянию и запускаем rebase: он остановится на последнем из трёх коммитов. Смотрим: статус `UU` (обе стороны изменили), маркеры в файле, на каком коммите стоит `HEAD` (это **последний уже перенесённый**, `add footer`), что такое `REBASE_HEAD` (коммит, который переносят сейчас) и что `feature` всё ещё указывает на старый `tweak app`. **Версия до `=======` — с `main`**, после неё — из вашего коммита. Затем `--abort` возвращает всё как было.',
      commands: String.raw`
git switch -q main
printf 'three\n' > app.js && git add . && ./c.sh "main: app three"
git switch -q feature
git reset -q --hard old-feature
./bob.sh rebase main 2>&1 | tr '\r' '\n' | grep -c "CONFLICT"
git status --short
cat app.js
echo "HEAD:        $(git log -1 --format='%h %s' HEAD)"
echo "REBASE_HEAD: $(git log -1 --format='%h %s' REBASE_HEAD)"
echo "feature:     $(git log -1 --format='%h %s' feature)"
./bob.sh rebase --abort
git status | head -2
git log -1 --format='%h %s'
`,
      expected: 'один `CONFLICT`, `UU app.js`, маркеры (сверху `three`, снизу `two`), `HEAD` на `add footer`, после `--abort` снова `feature` на `4432c2c`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^1$', fail: 'Должно быть ровно одно сообщение `CONFLICT`: в `app.js`. Если `0`, значит, rebase прошёл без остановки — проверь, что коммит `main: app three` сделан на `main`.' },
          { re: '^UU app\\.js$', fail: 'Статус `UU` значит «изменён с обеих сторон». Если его нет, rebase не остановился на конфликте.' },
          { re: '^<<<<<<< HEAD$', fail: 'В `app.js` должны быть маркеры конфликта. Первая строка маркера — `<<<<<<< HEAD`.' },
          { re: '^three$', fail: 'Сразу после `<<<<<<< HEAD` должна идти строка `three` — версия из `main`, на который переносим.' },
          { re: '^two$', fail: 'После `=======` — строка `two` из вашего коммита `tweak app`.' },
          { re: '^>>>>>>> 4432c2c \\(tweak app\\)$', fail: 'Нижний маркер называет коммит, который переносят: `4432c2c (tweak app)`.' },
          { re: '^HEAD:\\s+e11e550 add footer$', fail: 'Во время остановки `HEAD` стоит на последнем перенесённом коммите: новый `add footer` (`e11e550`).' },
          { re: '^REBASE_HEAD:\\s+4432c2c tweak app$', fail: '`REBASE_HEAD` — коммит, который переносят сейчас: старый `tweak app` (`4432c2c`).' },
          { re: '^feature:\\s+4432c2c tweak app$', fail: 'Ветка `feature` на время rebase остаётся на прежнем месте — `4432c2c`.' },
          { re: '^On branch feature$', fail: 'После `--abort` вы снова на ветке `feature`.' },
        ],
        reject: [{ re: 'fatal|error: ', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error:`.' }],
        sample: `
1
UU app.js
<<<<<<< HEAD
three
=======
two
>>>>>>> 4432c2c (tweak app)
HEAD:        e11e550 add footer
REBASE_HEAD: 4432c2c tweak app
feature:     4432c2c tweak app
On branch feature
nothing to commit, working tree clean
4432c2c tweak app
`,
      },
      hints: ['Если `git reset --hard old-feature` сказал, что такой ветки нет, вы пропустили шаг 4: `git branch old-feature 4432c2c`.'],
    },
    {
      title: 'Разрешить конфликт и продолжить',
      text: 'Теперь по-настоящему: снова запускаем rebase, договариваемся, что правильная строка — `two+three`, записываем её в файл, делаем `git add` (так вы сообщаете git, что файл исправлен) и `rebase --continue`. Новый коммит `tweak app` получит содержимое, которое выбрали **вы**, поэтому его хеш `29af5ef` у всех одинаковый. Последняя команда — ваша модель: она останавливается на том же коммите, принимает то же решение (`--resolve app.js=two+three`) и приходит к тому же концу ветки.',
      commands: String.raw`
./bob.sh rebase main 2>&1 | tr '\r' '\n' | grep -c "CONFLICT"
printf 'two+three\n' > app.js
git add app.js
./bob.sh rebase --continue 2>&1 | tr '\r' '\n' | tail -1
git log --graph --oneline | head -4
git log -1 --format='%h автор=%an коммитер=%cn'
node rebase-check.mjs old-feature main feature --resolve 'app.js=two+three' | tail -2
`,
      expected: 'rebase завершился, `tweak app` = `29af5ef`, модель остановилась на том же коммите и пришла к тому же хешу.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^1$', fail: 'Rebase должен был остановиться на конфликте (одно `CONFLICT`).' },
          { re: '^Successfully rebased and updated refs/heads/feature\\.$', fail: 'Rebase не завершился: проверь, что после правки файла выполнен `git add app.js`, а затем `rebase --continue`.' },
          { re: '^\\* 29af5ef tweak app$', fail: 'Разрешённый коммит `tweak app` должен иметь хеш `29af5ef`. Другой хеш — другое содержимое: в `app.js` должна быть ровно одна строка `two+three`.' },
          { re: '^\\* e11e550 add footer$', fail: 'Под `tweak app` должен идти перенесённый `add footer` (`e11e550`).' },
          { re: '^29af5ef автор=Ann коммитер=Bob$', fail: 'Автор перенесённого коммита остаётся Ann, коммитер — Bob.' },
          { re: '^модель остановилась на «tweak app», конфликт: app\\.js$', fail: 'Ваша модель должна остановиться на коммите `tweak app` с конфликтом в `app.js`.' },
          { re: '^old-feature на main: модель 29af5ef, git 29af5ef — совпало$', fail: 'Конец ветки после вашего `continue` должен совпасть с git: `29af5ef`.' },
        ],
        reject: [{ re: 'fatal|РАЗНЫЕ|Error', fail: 'Git или скрипт сообщили об ошибке: найди первую строку с `fatal`, `РАЗНЫЕ` или `Error`.' }],
        sample: `
1
Successfully rebased and updated refs/heads/feature.
* 29af5ef tweak app
* e11e550 add footer
* eddded8 add header
* 36f0ecd main: app three
29af5ef автор=Ann коммитер=Bob
модель остановилась на «tweak app», конфликт: app.js
old-feature на main: модель 29af5ef, git 29af5ef — совпало
`,
      },
    },
    {
      title: 'Интерактивный rebase: склеить, выбросить',
      text: 'Новая ветка `work` с пятью коммитами. Список команд мы готовим сами: `git log --format=\'pick %h %s\'` печатает его в нужном формате, `sed` меняет вторую строку на `fixup`, четвёртую на `drop`, пятую на `squash`. `GIT_SEQUENCE_EDITOR` подсовывает git наш файл вместо редактора. Результат: два коммита — `add search` (с влитым `fix typo`) и `add sort` с сообщением «add sort» + «add tests» (вход squash). Скрипт `todo-check.mjs` прогоняет тот же список через вашу `applyTodo` и сравнивает сообщения с настоящим git.',
      file: { path: 'todo-check.mjs', code: TODO_SCRIPT },
      commands: String.raw`
git switch -q main && git switch -q -c work
printf 'search\n' > search.js && git add . && ./c.sh "add search"
printf 'typo\n' > typo.js && git add . && ./c.sh "fix typo"
printf 'sort\n' > sort.js && git add . && ./c.sh "add sort"
printf 'debug\n' > debug.js && git add . && ./c.sh "debug log"
printf 'tests\n' > tests.js && git add . && ./c.sh "add tests"
git log --reverse --format='pick %h %s' main..work > todo.tmp
sed -i.bak '2s/^pick/fixup/;4s/^pick/drop/;5s/^pick/squash/' todo.tmp && rm todo.tmp.bak
cat todo.tmp
GIT_SEQUENCE_EDITOR="cp $PWD/todo.tmp" ./bob.sh rebase -i main 2>&1 | tr '\r' '\n' | tail -1
git log --reverse --format='%h %s%n%b' main..work | sed '/^$/d'
node todo-check.mjs
`,
      expected: 'в итоге два коммита, а модель и git дали одинаковые сообщения.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^pick [0-9a-f]{7} add search$', fail: 'Первая строка списка — `pick <хеш> add search`.' },
          { re: '^fixup [0-9a-f]{7} fix typo$', fail: 'Вторая строка должна стать `fixup … fix typo` (команду меняет `sed`).' },
          { re: '^drop [0-9a-f]{7} debug log$', fail: 'Четвёртая строка должна стать `drop … debug log`.' },
          { re: '^squash [0-9a-f]{7} add tests$', fail: 'Пятая строка должна стать `squash … add tests`.' },
          { re: '^Successfully rebased and updated refs/heads/work\\.$', fail: 'Rebase не завершился. Если git ждёт редактор — проверьте, что `GIT_SEQUENCE_EDITOR` и `./bob.sh` написаны так, как в шаге.' },
          { re: '^10b2fef add search$', fail: 'Первый итоговый коммит — `add search` с хешем `10b2fef`.' },
          { re: '^227ddb9 add sort$', fail: 'Второй итоговый коммит — `add sort` с хешем `227ddb9`.' },
          { re: '^add tests$', fail: 'Тело второго коммита — сообщение влитого `add tests` (его добавил `squash`).' },
          { re: '^совпало$', fail: 'Сообщения вашей `applyTodo` и настоящего git должны совпасть.' },
        ],
        reject: [{ re: 'fatal|error|РАЗНЫЕ|Error', fail: 'Git или скрипт сообщили об ошибке: найди первую строку с `fatal`, `error` или `РАЗНЫЕ`.' }],
        sample: `
pick 14ee699 add search
fixup 9005403 fix typo
pick cbe02ed add sort
drop 699d7f0 debug log
squash 285a2e9 add tests
Successfully rebased and updated refs/heads/work.
10b2fef add search
227ddb9 add sort
add tests
модель: ["add search","add sort\\n\\nadd tests"]
git:    ["add search","add sort\\n\\nadd tests"]
совпало
`,
      },
      hints: ['Если `sed -i.bak` не принимает такую запись, откройте `todo.tmp` в редакторе и поправьте строки 2, 4 и 5 вручную — содержимое должно получиться как в ожидаемом выводе.'],
    },
    {
      title: 'Катастрофа: reset --hard и возвращение по reflog',
      text: '`git reset --hard HEAD~1` «теряет» последний коммит: ветка отступает назад, а файлы в рабочей папке переписываются. Но в журнале остаётся запись, где HEAD был до сброса. `reflog-check.mjs` разбирает `git reflog` вашей `parseReflog` и ищет вашей `findLost` состояние до последнего `reset`. Вернуть коммит можно как по найденному хешу, так и по `HEAD@{1}` («где HEAD был на шаг назад»).',
      file: { path: 'reflog-check.mjs', code: REFLOG_SCRIPT },
      commands: String.raw`
git reset --hard HEAD~1
git reflog -3
node reflog-check.mjs reset
git reset --hard HEAD@{1}
git log --oneline -2
`,
      expected: 'сначала `add sort` пропадает, потом возвращается; ваш поиск называет `227ddb9`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^HEAD is now at 10b2fef add search$', fail: 'После `reset --hard HEAD~1` ветка должна стоять на `10b2fef add search`.' },
          { re: '^10b2fef HEAD@\\{0\\}: reset: moving to HEAD~1$', fail: 'В журнале сброс записан первой строкой: `reset: moving to HEAD~1`.' },
          { re: '^227ddb9 HEAD@\\{1\\}: rebase \\(finish\\)', fail: 'Одной записью ниже — завершение rebase на коммите `227ddb9`: это и есть «потерянный» `add sort`.' },
          { re: '^найдено: 227ddb9 — add sort$', fail: 'Ваш `findLost` должен назвать `227ddb9` (`add sort`): запись на шаг старше reset.' },
          { re: '^HEAD is now at 227ddb9 add sort$', fail: 'После `reset --hard HEAD@{1}` ветка снова на `227ddb9 add sort`. Если вывод другой, журнал мог измениться — посмотрите `git reflog -5`.' },
        ],
        reject: [{ re: 'fatal|error|не найдено', fail: 'Git или скрипт сообщили об ошибке или не нашли запись: посмотрите вывод `git reflog` и сравните с эталоном.' }],
        sample: `
HEAD is now at 10b2fef add search
10b2fef HEAD@{0}: reset: moving to HEAD~1
227ddb9 HEAD@{1}: rebase (finish): returning to refs/heads/work
227ddb9 HEAD@{2}: rebase (squash): add sort
записей в журнале: 47
найдено: 227ddb9 — add sort
HEAD is now at 227ddb9 add sort
227ddb9 add sort
10b2fef add search
`,
      },
    },
    {
      title: 'Удалённая ветка',
      text: '`git branch -D` удаляет только имя — коммиты остаются. Они «потеряны» в том смысле, что ни одна ветка не знает про них; журнал помнит, где вы были, когда уходили с ветки. Ищем вашей `findLost` с запросом «ушёл с ветки `work`» и создаём ветку заново от найденного коммита.',
      commands: String.raw`
git switch -q main
git branch -D work
git branch --list work | wc -l
node reflog-check.mjs leave work
git switch -q -c work 227ddb9
git log --oneline -2
`,
      expected: 'ветка удалена (`was 227ddb9`), журнал нашёл тот же коммит, ветка воскресла с двумя коммитами.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^Deleted branch work \\(was 227ddb9\\)\\.$', fail: 'Git должен сообщить, что ветка `work` удалена и стояла на `227ddb9`.' },
          { re: '^\\s*0$', fail: 'После удаления в списке веток `work` быть не должно (`wc -l` печатает 0).' },
          { re: '^найдено: 227ddb9 — add sort$', fail: 'Ваш `findLost` с запросом `leave work` должен найти `227ddb9`.' },
          { re: '^227ddb9 add sort$', fail: 'Воскресшая ветка должна начинаться с `227ddb9 add sort`.' },
          { re: '^10b2fef add search$', fail: 'Ниже — `10b2fef add search`.' },
        ],
        reject: [{ re: 'fatal|error|не найдено', fail: 'Git или скрипт сообщили об ошибке или не нашли запись.' }],
        sample: `
Deleted branch work (was 227ddb9).
       0
записей в журнале: 49
найдено: 227ddb9 — add sort
227ddb9 add sort
10b2fef add search
`,
      },
    },
    {
      title: 'Stash — это коммиты',
      text: '`git stash` откладывает незакоммиченные правки и возвращает рабочую папку к чистому состоянию. Внутри это обычный коммит с **двумя родителями** (текущий коммит и снимок индекса), на который указывает `refs/stash`. Мы посмотрим на него как на любой коммит. Заметьте и побочный эффект: `stash` делает `reset --hard` — в журнале появляется запись `reset: moving to HEAD` (поэтому не каждый `reset` в `reflog` значит катастрофу — читайте строки, а не только действия).',
      commands: String.raw`
printf 'draft\n' >> app.js
git stash 2>&1 | head -1
git stash list
git status --short | wc -l
git rev-list --parents -n 1 stash@{0} | wc -w
git cat-file -p stash@{0} | grep -c '^parent'
git reflog -1
git stash pop -q
git status --short
git checkout -- app.js
git stash list | wc -l
`,
      expected: 'stash сохранён и убран из стопки после `pop`; у stash-коммита два родителя (`wc -w` = 3 хеша: он сам и два родителя).',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^Saved working directory and index state WIP on work: 227ddb9 add sort$', fail: 'Git должен сообщить `Saved working directory and index state WIP on main: …`.' },
          { re: '^stash@\\{0\\}: WIP on work: 227ddb9 add sort$', fail: '`git stash list` должен показать одну запись `stash@{0}`.' },
          { re: '^\\s*0$', fail: 'После `git stash` рабочая папка чиста: `git status --short` ничего не печатает (`wc -l` = 0).' },
          { re: '^\\s*3$', fail: 'У stash-коммита два родителя, значит, `rev-list --parents` печатает три хеша (`wc -w` = 3).' },
          { re: '^2$', fail: 'У stash-коммита должно быть ровно две строки `parent`.' },
          { re: '^227ddb9 HEAD@\\{0\\}: reset: moving to HEAD$', fail: '`git stash` оставляет в журнале запись `reset: moving to HEAD` — смотрите `git reflog -1` сразу после stash.' },
          { re: '^ M app\\.js$', fail: 'После `stash pop` изменение должно вернуться: ` M app.js` (первый символ — пробел).' },
        ],
        reject: [{ re: 'fatal|error|CONFLICT', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
Saved working directory and index state WIP on work: 227ddb9 add sort
stash@{0}: WIP on work: 227ddb9 add sort
       0
       3
2
227ddb9 HEAD@{0}: reset: moving to HEAD
 M app.js
       0
`,
      },
      hints: ['Если `git stash` ответил `No local changes to save`, значит, строка `draft` не дописалась в `app.js`: повторите первую команду шага.'],
    },
    {
      title: 'push --force-with-lease на локальном «сервере»',
      text: 'Настоящего сервера не нужно: «удалённым репозиторием» может быть обычная папка, созданная командой `git init --bare` (без рабочих файлов — только хранилище). Ann и Bob клонируют её. Bob допишет в ветку `topic` свой коммит и отправит его; Ann, не зная об этом, переделает свой последний коммит (`--amend`) и попробует отправить. **`--force-with-lease` откажет** (`stale info`: «сервер уже не такой, каким вы видели его в последний раз»). Обычный `--force` в этом случае перезаписал бы коммит Bob — ниже мы просто посмотрим, что он собирался сделать (`--dry-run` ничего не отправляет).',
      commands: String.raw`
cd ..
git init -q --bare -b main server.git
git clone -q server.git ann 2>/dev/null
git clone -q server.git bob 2>/dev/null
cd ann
git config user.name Ann
git config user.email ann@example.com
printf 'one\n' > f.txt && git add . && git commit -qm "one"
git push -q -u origin HEAD:main
git switch -q -c topic
printf 'two\n' >> f.txt && git commit -qam "two"
git push -q -u origin topic
cd ../bob
git config user.name Bob
git config user.email bob@example.com
git fetch -q && git switch -q topic
printf 'bob\n' > bob.txt && git add . && git commit -qm "bob: extra"
git push -q
cd ../ann
git commit -q --amend -m "two (amended)"
git push --force-with-lease origin topic 2>&1 | grep "stale info"
git push --force --dry-run origin topic 2>&1 | grep "forced update"
git fetch -q
git log --oneline origin/topic -1
cd ../git-rewrite
`,
      expected: 'строка `[rejected] … (stale info)` для `--force-with-lease`, строка `(forced update)` для `--force --dry-run` и последний коммит `bob: extra` на сервере.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '\\[rejected\\]\\s+topic -> topic \\(stale info\\)', fail: '`--force-with-lease` должен отказать со словами `(stale info)`. Если push прошёл, значит, Ann успела получить коммит Bob (`git fetch`) до push — повторите шаг с чистого листа.' },
          { re: '\\+ [0-9a-f]{7}\\.\\.\\.[0-9a-f]{7} topic -> topic \\(forced update\\)', fail: 'Обычный `--force --dry-run` показывает, что собирался перезаписать ветку: `(forced update)`.' },
          { re: ' bob: extra$', fail: 'На сервере в ветке `topic` по-прежнему лежит коммит Bob `bob: extra` — именно его защитил `--force-with-lease`.' },
        ],
        reject: [{ re: 'fatal', fail: 'Git сообщил об ошибке: найди первую строку с `fatal`.' }],
        sample: `
 ! [rejected]        topic -> topic (stale info)
 + 921c27c...ee519c6 topic -> topic (forced update)
921c27c bob: extra
`,
      },
      hints: ['Каталоги `ann`, `bob`, `server.git` лежат рядом с `git-rewrite`. Если `mkdir`/`clone` ругается, что они уже есть, удалите их: `rm -rf ../ann ../bob ../server.git`.'],
    },
    {
      title: 'Вопрос',
      text: 'В шаге 7 вы видели: во время остановки `HEAD` стоял на новом `add footer`, а `feature` оставалась на старом `tweak app`.',
      check: {
        type: 'question',
        question: 'Почему rebase двигает ветку только в самом конце, а не после каждого перенесённого коммита?',
        options: [
          { text: 'Пока rebase не закончен, ветка нужна как «точка возврата»: `--abort` просто возвращает на неё `HEAD`, и ничего не нужно восстанавливать', correct: true, explain: 'Новая цепочка строится на отсоединённом `HEAD`. Только когда все коммиты перенесены, git одним движением ставит метку ветки на её конец. Если что-то пошло не так, достаточно вернуть `HEAD` на ветку (и `ORIG_HEAD` хранит прежний конец).' },
          { text: 'Потому что git не умеет менять ветку, пока идёт rebase', explain: 'Умеет: просто не делает этого раньше времени.' },
          { text: 'Это ограничение сервера: ветку нельзя менять часто', explain: 'Сервер здесь ни при чём: всё происходит локально.' },
          { text: 'Чтобы новые коммиты не получили хеши раньше времени', explain: 'Хеши новых коммитов считаются сразу, как только коммит создан.' },
        ],
      },
    },
  ],
  cleanup: `cd .. && rm -rf git-rewrite server.git ann bob`,
});
