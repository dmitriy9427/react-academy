// Модели визуализаций модуля 25 (Git): граф коммитов и подмножество команд, bisect, три области, объекты .git.
// Файлы не моделируются — только граф, метки и журнал (reflog). Числа и хеши — из уроков 25/01–25/04.

export interface GCommit {
  id: string;
  parents: string[];
  /** Дорожка (строка рисунка): у каждой ветки своя, назначается при первом коммите в ней */
  lane: number;
}

export type Head = { branch: string } | { detached: string };

export interface GRepo {
  commits: Record<string, GCommit>;
  /** Порядок создания — он же ось времени слева направо */
  order: string[];
  branches: Record<string, string>;
  tags: Record<string, string>;
  lanes: Record<string, number>;
  head: Head;
  /** Журнал HEAD, свежая запись первой — как печатает git reflog */
  reflog: { id: string; action: string }[];
  origHead?: string;
}

export interface RunResult {
  repo: GRepo;
  out: string[];
  error?: boolean;
  /** Коммиты, созданные командой (подсвечиваются) */
  created: string[];
}

export function emptyRepo(): GRepo {
  return { commits: {}, order: [], branches: {}, tags: {}, lanes: { main: 0 }, head: { branch: 'main' }, reflog: [] };
}

const clone = (r: GRepo): GRepo => ({
  commits: { ...r.commits },
  order: [...r.order],
  branches: { ...r.branches },
  tags: { ...r.tags },
  lanes: { ...r.lanes },
  head: { ...r.head },
  reflog: [...r.reflog],
  origHead: r.origHead,
});

export function headId(r: GRepo): string | undefined {
  return 'branch' in r.head ? r.branches[r.head.branch] : r.head.detached;
}

/** Сам коммит и все его предки по родителям */
export function ancestors(r: Pick<GRepo, 'commits'>, id: string): Set<string> {
  const seen = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const c = stack.pop()!;
    if (seen.has(c) || !r.commits[c]) continue;
    seen.add(c);
    stack.push(...r.commits[c].parents);
  }
  return seen;
}

/** Коммиты, на которые можно выйти от веток, тегов и HEAD. Остальные видны только через reflog */
export function reachable(r: GRepo): Set<string> {
  const all = new Set<string>();
  const tips = [...Object.values(r.branches), ...Object.values(r.tags), headId(r)].filter((x): x is string => !!x);
  for (const t of tips) for (const c of ancestors(r, t)) all.add(c);
  return all;
}

/** Лучшие общие предки: общие, которые не являются предком другого общего */
export function mergeBases(r: GRepo, a: string, b: string): string[] {
  const pa = ancestors(r, a);
  const common = [...ancestors(r, b)].filter((c) => pa.has(c));
  return common.filter((c) => !common.some((o) => o !== c && ancestors(r, o).has(c)));
}

/** Коммиты из `upstream..tip` от старого к новому (по порядку создания) */
export function rangeList(r: GRepo, upstream: string, tip: string): string[] {
  const exclude = ancestors(r, upstream);
  const take = ancestors(r, tip);
  return r.order.filter((c) => take.has(c) && !exclude.has(c));
}

/** Разбор ревизии: ветка, тег, id, HEAD, ORIG_HEAD, HEAD@{n}, суффиксы ~n и ^ */
export function resolve(r: GRepo, rev: string): string | undefined {
  const m = /^(.*?)((?:~\d*|\^)*)$/.exec(rev)!;
  const base = m[1];
  let id: string | undefined;
  const at = /^HEAD@\{(\d+)\}$/.exec(base);
  if (at) id = r.reflog[Number(at[1])]?.id;
  else if (base === 'HEAD') id = headId(r);
  else if (base === 'ORIG_HEAD') id = r.origHead;
  else id = r.branches[base] ?? r.tags[base] ?? (r.commits[base] ? base : undefined);
  for (const s of m[2].match(/~\d*|\^/g) ?? []) {
    const n = s === '^' ? 1 : s === '~' ? 1 : Number(s.slice(1));
    for (let i = 0; i < n && id; i++) id = r.commits[id]?.parents[0];
  }
  return id;
}

function uniqueId(r: GRepo, want: string): string {
  if (!r.commits[want]) return want;
  for (let i = 2; ; i++) if (!r.commits[want + i]) return want + i;
}

/** Копия коммита при rebase / cherry-pick / amend: тот же текст, новый хеш — к имени дописываем штрих */
function copyId(r: GRepo, id: string): string {
  let next = id + '′';
  while (r.commits[next]) next += '′';
  return next;
}

const LETTERS = 'ABCDEFGHIJKLNOPQRSTUVWXYZ'; // без M: M — коммит слияния
function autoId(r: GRepo): string {
  for (const l of LETTERS) if (!r.commits[l]) return l;
  return uniqueId(r, 'C');
}

function laneFor(r: GRepo): number {
  if ('branch' in r.head) {
    const b = r.head.branch;
    if (r.lanes[b] === undefined) r.lanes[b] = Math.max(-1, ...Object.values(r.lanes)) + 1;
    return r.lanes[b];
  }
  // Отсоединённый HEAD: дорожка «без ветки» — следующая свободная, общая для всех таких коммитов
  if (r.lanes['(HEAD)'] === undefined) r.lanes['(HEAD)'] = Math.max(-1, ...Object.values(r.lanes)) + 1;
  return r.lanes['(HEAD)'];
}

function addCommit(r: GRepo, id: string, parents: string[]): void {
  r.commits[id] = { id, parents, lane: laneFor(r) };
  r.order.push(id);
}

/** Сдвинуть то, на что указывает HEAD: ветку или сам HEAD */
function moveHead(r: GRepo, id: string, action: string): void {
  if ('branch' in r.head) r.branches[r.head.branch] = id;
  else r.head = { detached: id };
  r.reflog.unshift({ id, action });
}

const where = (r: GRepo) => ('branch' in r.head ? r.head.branch : 'HEAD');

function fail(repo: GRepo, line: string): RunResult {
  return { repo, out: [line], error: true, created: [] };
}

function tokens(cmd: string): string[] {
  return (cmd.match(/"[^"]*"|'[^']*'|\S+/g) ?? []).map((t) => t.replace(/^["']|["']$/g, ''));
}

/** Список команд, которые понимает песочница — для подсказки под полем ввода */
export const SUPPORTED = [
  'git commit [-m имя]',
  'git commit --amend',
  'git switch [-c] ветка',
  'git switch --detach ревизия',
  'git branch имя [ревизия]',
  'git branch -d|-D имя',
  'git merge ветка [--no-ff|--ff-only]',
  'git rebase основа',
  'git rebase --onto куда от [ветка]',
  'git cherry-pick ревизия',
  'git reset --hard ревизия',
  'git tag имя',
  'git log',
  'git reflog',
  'git merge-base A B',
];

/** Выполнить одну команду. Исходный репозиторий не меняется */
export function run(repo: GRepo, cmd: string): RunResult {
  const t = tokens(cmd.trim());
  if (t[0] !== 'git' || !t[1]) return fail(repo, `команда не распознана: ${cmd}`);
  const r = clone(repo);
  const sub = t[1];
  const args = t.slice(2);
  const ok = (out: string[], created: string[] = []): RunResult => ({ repo: r, out, created });

  switch (sub) {
    case 'commit': {
      const parent = headId(r);
      if (args.includes('--amend')) {
        if (!parent) return fail(repo, 'fatal: You have nothing to amend.');
        const id = copyId(r, parent);
        addCommit(r, id, r.commits[parent].parents);
        moveHead(r, id, `commit (amend): ${parent}`);
        return ok([`[${where(r)} ${id}] ${parent}`], [id]);
      }
      const mi = args.indexOf('-m');
      const name = mi >= 0 && args[mi + 1] ? args[mi + 1] : autoId(r);
      const id = uniqueId(r, name);
      addCommit(r, id, parent ? [parent] : []);
      moveHead(r, id, `commit${parent ? '' : ' (initial)'}: ${name}`);
      return ok([`[${where(r)}${parent ? '' : ' (root-commit)'} ${id}] ${name}`], [id]);
    }

    case 'switch':
    case 'checkout': {
      const create = args[0] === '-c' || args[0] === '-b';
      const detach = args[0] === '--detach';
      const name = create || detach ? args[1] : args[0];
      if (!name) return fail(repo, 'fatal: missing branch or commit argument');
      const from = 'branch' in r.head ? r.head.branch : headId(r);
      if (create) {
        if (r.branches[name]) return fail(repo, `fatal: a branch named '${name}' already exists`);
        const at = args[2] ? resolve(r, args[2]) : headId(r);
        if (!at) return fail(repo, `fatal: invalid reference: ${args[2] ?? 'HEAD'}`);
        r.branches[name] = at;
        r.head = { branch: name };
        r.reflog.unshift({ id: at, action: `checkout: moving from ${from} to ${name}` });
        return ok([`Switched to a new branch '${name}'`]);
      }
      if (!detach && r.branches[name]) {
        r.head = { branch: name };
        r.reflog.unshift({ id: r.branches[name], action: `checkout: moving from ${from} to ${name}` });
        return ok([`Switched to branch '${name}'`]);
      }
      const id = resolve(r, name);
      if (!id) return fail(repo, `fatal: invalid reference: ${name}`);
      if (sub === 'switch' && !detach) return fail(repo, `fatal: a branch is expected, got commit '${name}'`);
      r.head = { detached: id };
      r.reflog.unshift({ id, action: `checkout: moving from ${from} to ${id}` });
      return ok([`HEAD is now at ${id}`, '(отсоединённый HEAD: новые коммиты не попадут ни в одну ветку)']);
    }

    case 'branch': {
      if (args[0] === '-d' || args[0] === '-D') {
        const name = args[1];
        const id = r.branches[name];
        if (!id) return fail(repo, `error: branch '${name}' not found`);
        if ('branch' in r.head && r.head.branch === name) return fail(repo, `error: cannot delete branch '${name}' used by worktree`);
        const here = headId(r);
        if (args[0] === '-d' && !(here && ancestors(r, here).has(id))) return fail(repo, `error: the branch '${name}' is not fully merged`);
        delete r.branches[name];
        return ok([`Deleted branch ${name} (was ${id}).`]);
      }
      const name = args[0];
      if (!name) return ok(Object.keys(r.branches).map((b) => ('branch' in r.head && r.head.branch === b ? '* ' : '  ') + b));
      if (r.branches[name]) return fail(repo, `fatal: a branch named '${name}' already exists`);
      const at = resolve(r, args[1] ?? 'HEAD');
      if (!at) return fail(repo, `fatal: not a valid object name: '${args[1] ?? 'HEAD'}'`);
      r.branches[name] = at;
      return ok([]);
    }

    case 'tag': {
      const name = args[0];
      const at = resolve(r, args[1] ?? 'HEAD');
      if (!name || !at) return fail(repo, 'fatal: tag name and commit required');
      r.tags[name] = at;
      return ok([]);
    }

    case 'merge': {
      const name = args.find((a) => !a.startsWith('--'));
      const other = name && resolve(r, name);
      const cur = headId(r);
      if (!other || !cur) return fail(repo, `merge: ${name ?? ''} - not something we can merge`);
      if (ancestors(r, cur).has(other)) return ok(['Already up to date.']);
      const ff = ancestors(r, other).has(cur);
      if (ff && !args.includes('--no-ff')) {
        r.origHead = cur;
        moveHead(r, other, `merge ${name}: Fast-forward`);
        return ok([`Updating ${cur}..${other}`, 'Fast-forward']);
      }
      if (!ff && args.includes('--ff-only')) return fail(repo, 'fatal: Not possible to fast-forward, aborting.');
      if (!mergeBases(r, cur, other).length) return fail(repo, 'fatal: refusing to merge unrelated histories');
      r.origHead = cur;
      const id = uniqueId(r, 'M');
      addCommit(r, id, [cur, other]);
      moveHead(r, id, `merge ${name}: Merge made by the 'ort' strategy.`);
      return ok([`Merge made by the 'ort' strategy.`, `(${id}: два родителя — ${cur} и ${other})`], [id]);
    }

    case 'rebase': {
      if (!('branch' in r.head)) return fail(repo, 'в песочнице rebase только с ветки');
      const branch = r.head.branch;
      const tip = r.branches[branch];
      let onto: string | undefined;
      let upstream: string | undefined;
      if (args[0] === '--onto') {
        onto = resolve(r, args[1] ?? '');
        upstream = resolve(r, args[2] ?? '');
        if (args[3] && args[3] !== branch) return fail(repo, 'в песочнице сначала переключитесь на ветку (git switch), потом rebase');
      } else {
        upstream = resolve(r, args[0] ?? '');
        onto = upstream;
      }
      if (!onto || !upstream) return fail(repo, `fatal: invalid upstream '${args[args[0] === '--onto' ? 2 : 0] ?? ''}'`);
      const list = rangeList(r, upstream, tip);
      if (!list.length) {
        if (tip === onto || ancestors(r, tip).has(onto)) return ok([`Current branch ${branch} is up to date.`]);
        // Ветка позади основы — просто перемотка, копий нет
        r.origHead = tip;
        moveHead(r, onto, `rebase (finish): returning to refs/heads/${branch}`);
        return ok([`Successfully rebased and updated refs/heads/${branch}.`]);
      }
      // Ветка уже растёт прямо из основы — переносить нечего
      if (r.commits[list[0]].parents[0] === onto) return ok([`Current branch ${branch} is up to date.`]);
      r.origHead = tip;
      r.reflog.unshift({ id: onto, action: `rebase (start): checkout ${args[0] === '--onto' ? args[1] : args[0]}` });
      let at = onto;
      const created: string[] = [];
      for (const c of list) {
        if (r.commits[c].parents.length > 1) continue; // слияния rebase выбрасывает
        const id = copyId(r, c);
        addCommit(r, id, [at]);
        r.reflog.unshift({ id, action: `rebase (pick): ${c}` });
        created.push(id);
        at = id;
      }
      r.branches[branch] = at;
      r.reflog.unshift({ id: at, action: `rebase (finish): returning to refs/heads/${branch}` });
      return ok([`Successfully rebased and updated refs/heads/${branch}.`, `(новые коммиты: ${created.join(', ')}; ORIG_HEAD = ${tip})`], created);
    }

    case 'cherry-pick': {
      const src = resolve(r, args.find((a) => !a.startsWith('-')) ?? '');
      const cur = headId(r);
      if (!src || !cur) return fail(repo, 'fatal: bad revision');
      const id = copyId(r, src);
      addCommit(r, id, [cur]);
      moveHead(r, id, `cherry-pick: ${src}`);
      return ok([`[${where(r)} ${id}] ${src}`], [id]);
    }

    case 'reset': {
      const rev = args.find((a) => !a.startsWith('--')) ?? 'HEAD';
      const id = resolve(r, rev);
      if (!id) return fail(repo, `fatal: ambiguous argument '${rev}': unknown revision`);
      r.origHead = headId(r);
      moveHead(r, id, `reset: moving to ${rev}`);
      return ok([`HEAD is now at ${id} ${id}`]);
    }

    case 'log': {
      const from = headId(r);
      if (!from) return ok(['fatal: your current branch does not have any commits yet']);
      const set = ancestors(r, from);
      return ok(
        [...r.order]
          .reverse()
          .filter((c) => set.has(c))
          .map((c) => {
            const refs = [...('branch' in r.head && r.branches[r.head.branch] === c ? [`HEAD -> ${r.head.branch}`] : !('branch' in r.head) && r.head.detached === c ? ['HEAD'] : []), ...Object.keys(r.branches).filter((b) => r.branches[b] === c && !('branch' in r.head && r.head.branch === b)), ...Object.keys(r.tags).filter((x) => r.tags[x] === c).map((x) => `tag: ${x}`)];
            return `${c}${refs.length ? ` (${refs.join(', ')})` : ''}`;
          }),
      );
    }

    case 'reflog':
      return ok(r.reflog.map((e, i) => `${e.id} HEAD@{${i}}: ${e.action}`));

    case 'merge-base': {
      const a = resolve(r, args[0] ?? '');
      const b = resolve(r, args[1] ?? '');
      if (!a || !b) return fail(repo, 'fatal: Not a valid object name');
      const bases = mergeBases(r, a, b);
      return bases.length ? ok(bases) : { repo: r, out: [], created: [] };
    }

    default:
      return fail(repo, `в песочнице нет команды git ${sub}. Есть: commit, switch, branch, merge, rebase, cherry-pick, reset, tag, log, reflog`);
  }
}

/** Прогнать список команд и сохранить состояние после каждой */
export function runAll(cmds: string[], start: GRepo = emptyRepo()): { cmd: string; res: RunResult }[] {
  let repo = start;
  return cmds.map((cmd) => {
    const res = run(repo, cmd);
    repo = res.repo;
    return { cmd, res };
  });
}

// ---------- Сценарии уроков ----------

export interface GitStep {
  cmd: string;
  note: string;
}

export interface GitScenario {
  title: string;
  /** Команды, которые выполняются до первого кадра (подготовка сцены) */
  setup: string[];
  steps: GitStep[];
}

const c = (cmd: string, note: string): GitStep => ({ cmd, note });

export const GIT_SCENARIOS = {
  ff: {
    title: 'Перемотка вперёд (fast-forward)',
    setup: ['git commit -m A', 'git commit -m B', 'git switch -c feature', 'git commit -m C', 'git commit -m D', 'git switch main'],
    steps: [
      c('git merge feature', 'main после развилки ничего не получила: B — предок D. Git просто переставляет метку main на D, нового коммита нет. История осталась прямой.'),
      c('git log', 'В истории main теперь C и D — те же коммиты, что в feature, с теми же хешами.'),
    ],
  },
  threeWay: {
    title: 'Настоящее слияние: коммит с двумя родителями',
    setup: ['git commit -m A', 'git commit -m B', 'git switch -c feature', 'git commit -m C', 'git commit -m D', 'git switch main', 'git commit -m E'],
    steps: [
      c('git merge-base main feature', 'Общий предок — самый свежий коммит, который есть в обеих историях. Для E и D это B: правки main — «разница B → E», правки feature — «разница B → D».'),
      c('git merge feature', 'Обе ветки получили свои коммиты, перемотка невозможна. Git создаёт коммит слияния M с двумя родителями (E и D) и двигает main на него. feature остаётся на D.'),
      c('git merge feature', 'Повторное слияние: D уже в истории M, делать нечего.'),
    ],
  },
  ffOnly: {
    title: '--no-ff и --ff-only',
    setup: ['git commit -m A', 'git commit -m B', 'git switch -c feature', 'git commit -m C', 'git switch main'],
    steps: [
      c('git merge --no-ff feature', 'Перемотка была возможна, но --no-ff всё равно создаёт коммит слияния: в истории видно, что работа шла в ветке.'),
      c('git switch feature', 'Переходим на feature и делаем там ещё коммит — истории снова разойдутся.'),
      c('git commit -m D', 'Теперь у feature есть D, которого нет в main, а у main есть M, которого нет в feature.'),
      c('git merge --ff-only main', 'Истории разошлись, перемотать нельзя — --ff-only отказывается и ничего не меняет.'),
    ],
  },
  rebase: {
    title: 'git rebase main: копии вместо переноса',
    setup: ['git commit -m init', 'git switch -c feature', 'git commit -m F1', 'git commit -m F2', 'git commit -m F3', 'git switch main', 'git commit -m M1', 'git commit -m M2', 'git switch feature'],
    steps: [
      c('git branch old-feature', 'Ставим метку на прежний конец ветки, чтобы потом увидеть: старые коммиты никуда не делись.'),
      c('git rebase main', 'Список main..feature — F1, F2, F3. Каждый скопирован поверх M2: F1′, F2′, F3′ — новые коммиты с новыми хешами. feature переехала на F3′, старые F1–F3 держит только old-feature.'),
      c('git branch -D old-feature', 'Удаляем метку. Старые коммиты стали недостижимы (пунктир): git log их не покажет, но они ещё лежат в .git/objects.'),
      c('git reflog', 'Журнал помнит всё: rebase (start), три rebase (pick) и rebase (finish). Строка ниже start — где был HEAD до rebase.'),
      c('git reset --hard ORIG_HEAD', 'ORIG_HEAD — где ветка стояла до rebase (F3). Одна команда, и feature снова на старых коммитах, а копии стали недостижимы.'),
    ],
  },
  onto: {
    title: 'git rebase --onto: перенести только часть ветки',
    setup: ['git commit -m init', 'git switch -c a', 'git commit -m A1', 'git commit -m A2', 'git switch -c b', 'git commit -m B1', 'git commit -m B2', 'git switch main', 'git commit -m M1', 'git switch b'],
    steps: [
      c('git rebase --onto main a', 'Ветка b выросла из недоделанной a. Список a..b — только B1 и B2 (A1, A2 есть в a), и переносятся они на main. Ветка a не тронута.'),
      c('git log', 'В истории b теперь init, M1, B1′, B2′ — коммитов A1 и A2 в ней нет.'),
    ],
  },
  cherryPick: {
    title: 'cherry-pick: копия одного коммита',
    setup: ['git commit -m init', 'git switch -c feature', 'git commit -m F1', 'git commit -m F2', 'git commit -m F3', 'git switch main', 'git commit -m M1'],
    steps: [
      c('git cherry-pick F2', 'Берём правку F2 (разницу с его родителем F1) и применяем поверх M1. Получается F2′ — новый коммит на main с тем же автором и сообщением. F1 и F3 в main не попали.'),
      c('git log', 'F2 остался на месте, в ветке feature. В main — его копия F2′.'),
    ],
  },
  reflog: {
    title: 'reset --hard и удалённая ветка: спасение через reflog',
    setup: ['git commit -m init', 'git commit -m A', 'git switch -c work', 'git commit -m W1', 'git commit -m W2'],
    steps: [
      c('git reset --hard HEAD~1', 'Ветка work сдвинулась на W1. W2 больше не виден в git log (пунктир), но объект цел.'),
      c('git reflog', 'Верхняя строка — сам reset. Прежнее место (W2) — строкой ниже, HEAD@{1}.'),
      c('git reset --hard HEAD@{1}', 'Вернулись: work снова на W2.'),
      c('git switch main', 'Уходим с ветки, чтобы её можно было удалить.'),
      c('git branch -D work', 'Ветка удалена, git напечатал, где она была. W1 и W2 недостижимы.'),
      c('git reflog', 'Строка checkout: moving from work to main хранит, где мы были до переключения, — запись на шаг старше указывает на W2.'),
      c('git switch -c work W2', 'Создаём ветку на найденном коммите — всё вернулось.'),
    ],
  },
  trunk: {
    title: 'Trunk-based: короткие ветки, всё сразу в main',
    setup: ['git commit -m A'],
    steps: [
      c('git switch -c fix-1', 'Ветка на несколько часов.'),
      c('git commit -m F', 'Одно маленькое изменение.'),
      c('git switch main', ''),
      c('git merge fix-1', 'main не двигалась — перемотка. История остаётся прямой линией.'),
      c('git branch -d fix-1', 'Ветка больше не нужна.'),
      c('git commit -m B', 'Следующие правки — тоже маленькие и сразу в main (недоделанное прячут за feature flag).'),
      c('git commit -m C', 'Каждый коммит main собирается и проходит тесты — bisect по такой истории идёт без спотыканий.'),
    ],
  },
  gitflow: {
    title: 'GitFlow: develop, feature, release',
    setup: ['git commit -m A', 'git tag v1.0.0', 'git switch -c develop'],
    steps: [
      c('git switch -c feature/search', 'Новая работа начинается от develop.'),
      c('git commit -m S1', ''),
      c('git commit -m S2', ''),
      c('git switch develop', ''),
      c('git merge --no-ff feature/search', 'Функция вливается в develop обязательно коммитом слияния — в истории видно, что была ветка.'),
      c('git switch -c release/1.1.0', 'Подготовка релиза: только исправления и номер версии.'),
      c('git commit -m R1', 'Багфикс в релизной ветке.'),
      c('git switch main', ''),
      c('git merge --no-ff release/1.1.0', 'Релиз вливается в main…'),
      c('git tag v1.1.0', '…и получает тег версии.'),
      c('git switch develop', ''),
      c('git merge --no-ff release/1.1.0', '…и обратно в develop, чтобы исправление R1 не потерялось. Сравните с trunk-based: веток и слияний намного больше.'),
    ],
  },
} satisfies Record<string, GitScenario>;

export type GitScenarioName = keyof typeof GIT_SCENARIOS;

/** Кадры сценария: кадр 0 — после подготовки, дальше по кадру на команду */
export function scenarioFrames(s: GitScenario): { cmd: string; note: string; res: RunResult }[] {
  const ready = runAll(s.setup).at(-1)?.res.repo ?? emptyRepo();
  // Журнал подготовки оставляем: в reflog видно и его
  const first: RunResult = { repo: ready, out: [], created: [] };
  const frames = [{ cmd: '', note: 'Исходная история. Нажмите «Следующий шаг» или введите свою команду ниже.', res: first }];
  let repo = ready;
  for (const st of s.steps) {
    const res = run(repo, st.cmd);
    frames.push({ cmd: st.cmd, note: st.note, res });
    repo = res.repo;
  }
  return frames;
}

// ---------- Раскладка графа ----------

export interface GNode {
  id: string;
  x: number;
  y: number;
  live: boolean;
  labels: string[];
  head: boolean;
}

export function layout(r: GRepo): { nodes: GNode[]; edges: { from: GNode; to: GNode }[]; lanes: number } {
  const live = reachable(r);
  const h = headId(r);
  // Пустые дорожки (ветки без своих коммитов) не занимают места
  const used = [...new Set(r.order.map((c) => r.commits[c].lane))].sort((a, b) => a - b);
  const row = new Map(used.map((l, i) => [l, i]));
  const nodes = r.order.map((id, i): GNode => {
    const labels = [
      ...Object.keys(r.branches).filter((b) => r.branches[b] === id),
      ...Object.keys(r.tags).filter((t) => r.tags[t] === id).map((t) => `🏷 ${t}`),
    ];
    return { id, x: i, y: row.get(r.commits[id].lane) ?? 0, live: live.has(id), labels, head: id === h };
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = nodes.flatMap((n) => r.commits[n.id].parents.map((p) => ({ from: byId.get(p)!, to: n })));
  return { nodes, edges, lanes: used.length };
}

// ---------- bisect (25/04) ----------

export interface BisectCommit {
  id: string;
  msg: string;
  parents: string[];
  lane: number;
}

/** История из лабы 25/04: двенадцать коммитов, ветка cache вливается слиянием. Хеши настоящие */
export const BISECT_HISTORY: BisectCommit[] = [
  { id: 'bf118ef', msg: 'chore: init', parents: [], lane: 0 },
  { id: '3f6ccc0', msg: 'feat: add search', parents: ['bf118ef'], lane: 0 },
  { id: 'a46fcd2', msg: 'docs: describe search', parents: ['3f6ccc0'], lane: 0 },
  { id: '3972176', msg: 'fix: trim query', parents: ['a46fcd2'], lane: 0 },
  { id: 'adf58c0', msg: 'chore: bump lint rules', parents: ['3972176'], lane: 0 },
  { id: 'b2f6c3b', msg: 'feat: add cache layer', parents: ['3972176'], lane: 1 },
  { id: 'e8ab06c', msg: 'fix: escape html', parents: ['adf58c0'], lane: 0 },
  { id: '3be55a7', msg: 'feat: cache results', parents: ['b2f6c3b'], lane: 1 },
  { id: '8c2ff47', msg: 'docs: cache notes', parents: ['3be55a7'], lane: 1 },
  { id: '083a3e8', msg: "Merge branch 'cache'", parents: ['e8ab06c', '8c2ff47'], lane: 0 },
  { id: '76822ea', msg: 'feat: add sorting', parents: ['083a3e8'], lane: 0 },
  { id: '962ed67', msg: 'fix: sort stability', parents: ['76822ea'], lane: 0 },
];
export const BISECT_CULPRIT = '3be55a7';
/** Какие коммиты по очереди предложил настоящий git (CodeSteps урока) — при ничьей по расстоянию берём их */
export const BISECT_GIT_PICKS = ['8c2ff47', '3972176', '3be55a7', 'b2f6c3b'];

const bisectRepo = (h: BisectCommit[]) => ({ commits: Object.fromEntries(h.map((x) => [x.id, { id: x.id, parents: x.parents, lane: x.lane }])) });

export interface BisectRow {
  id: string;
  weight: number;
  distance: number;
}

/** Подозреваемые good..bad, вес и расстояние каждого (по правилам урока 25/04) */
export function bisectState(h: BisectCommit[], bad: string, goods: string[]): { suspects: BisectRow[]; best: string[] } {
  const r = bisectRepo(h);
  const excluded = new Set(goods.flatMap((g) => [...ancestors(r, g)]));
  const inRange = [...ancestors(r, bad)].filter((c) => !excluded.has(c));
  const set = new Set(inRange);
  const all = set.size;
  const order = h.map((x) => x.id).filter((id) => set.has(id));
  const suspects = order.map((id) => {
    const weight = [...ancestors(r, id)].filter((c) => set.has(c)).length;
    return { id, weight, distance: Math.min(weight, all - weight) };
  });
  const max = Math.max(...suspects.map((s) => s.distance));
  return { suspects, best: suspects.filter((s) => s.distance === max && all > 1).map((s) => s.id) };
}

/** Хороший ли коммит: баг есть во всех потомках виновника, включая его самого */
export function isBad(h: BisectCommit[], id: string, culprit = BISECT_CULPRIT): boolean {
  return ancestors(bisectRepo(h), id).has(culprit);
}

/** Оценка git «roughly N steps» (Callout в 25/04) */
export function estimateSteps(all: number): number {
  if (all < 3) return 0;
  const n = Math.floor(Math.log2(all));
  const e = 2 ** n;
  return e < 3 * (all - e) ? n : n - 1;
}

// ---------- три области (25/01) ----------

/** Две буквы git status --short для одного файла: X — индекс против HEAD, Y — папка против индекса */
export function statusXY(head: string | null, index: string | null, work: string | null): string {
  if (index === null && work !== null && head === null) return '??';
  const x = head === index ? ' ' : head === null ? 'A' : index === null ? 'D' : 'M';
  const y = index === work ? ' ' : work === null ? 'D' : 'M';
  return x + y === '  ' ? '' : x + y;
}

export interface AreasStep {
  cmd: string;
  work: string | null;
  index: string | null;
  head: string | null;
  /** Какая область изменилась на этом шаге */
  changed: ('work' | 'index' | 'head')[];
  note: string;
}

/** Семь команд CodeSteps урока 25/01: содержимое app.js в трёх областях */
export function areasSteps(): AreasStep[] {
  let work: string | null = null;
  let index: string | null = null;
  let head: string | null = null;
  const steps: AreasStep[] = [];
  const push = (cmd: string, changed: AreasStep['changed'], note: string) => steps.push({ cmd, work, index, head, changed, note });
  push('', [], 'Пустой репозиторий: файла нет нигде.');
  work = 'v1';
  push('echo "v1" > app.js', ['work'], 'Файл появился только в рабочей папке. В индексе и в коммите его нет — git его не отслеживает.');
  index = work;
  push('git add app.js', ['index'], 'git add копирует файл в индекс таким, какой он сейчас.');
  work = 'v1\nv2';
  push('echo "v2" >> app.js', ['work'], 'Правка после add попала только в папку. Индекс хранит старую копию.');
  head = index;
  push('git commit -m "first"', ['head'], 'Коммит собран из индекса: в нём только v1. Строка v2 осталась в папке.');
  index = work;
  push('git add app.js', ['index'], 'Теперь и v2 в индексе.');
  work = 'v1\nv2\nv3';
  push('echo "v3" >> app.js', ['work'], 'Ещё одна правка — снова только в папке.');
  index = work;
  head = work;
  push('git commit -am "second"', ['index', 'head'], 'Флаг -a сам делает git add для отслеживаемых файлов и сразу коммитит. Все три области совпали.');
  return steps;
}

// ---------- объекты .git (25/02) ----------

export interface GitObject {
  id: string;
  type: 'blob' | 'tree' | 'commit';
  /** Подпись в схеме */
  label: string;
  /** Что печатает git cat-file -p (хеши сокращены до 7 знаков) */
  body: string[];
  links: string[];
  /** На каком шаге CodeSteps появился (номер строки команды, с 1) */
  step: number;
}

/** Объекты из CodeSteps «Какие объекты появляются» в 25/02. Хеши настоящие, сокращены до 7 знаков */
export const GIT_OBJECTS: GitObject[] = [
  { id: 'ce01362', type: 'blob', label: 'hello', body: ['hello'], links: [], step: 2 },
  { id: 'e14c4f2', type: 'blob', label: 'console.log(1)', body: ['console.log(1)'], links: [], step: 4 },
  { id: '6bf39f8', type: 'tree', label: 'src', body: ['100644 blob e14c4f2    app.js'], links: ['e14c4f2'], step: 5 },
  { id: '4ddcf30', type: 'tree', label: 'корень', body: ['100644 blob ce01362    README.md', '040000 tree 6bf39f8    src'], links: ['ce01362', '6bf39f8'], step: 5 },
  {
    id: '83e78f3',
    type: 'commit',
    label: 'init',
    body: ['tree 4ddcf30…', 'author Ann <ann@example.com> 1700000000 +0300', 'committer Ann <ann@example.com> 1700000000 +0300', '', 'init'],
    links: ['4ddcf30'],
    step: 5,
  },
  { id: '32926e2', type: 'blob', label: 'console.log(2)', body: ['console.log(2)'], links: [], step: 7 },
  { id: '465e6a4', type: 'tree', label: 'src', body: ['100644 blob 32926e2    app.js'], links: ['32926e2'], step: 7 },
  { id: '96b5765', type: 'tree', label: 'корень', body: ['100644 blob ce01362    README.md', '040000 tree 465e6a4    src'], links: ['ce01362', '465e6a4'], step: 7 },
  {
    id: 'f1387f3',
    type: 'commit',
    label: 'second',
    body: ['tree 96b5765…', 'parent 83e78f3…', 'author Ann <ann@example.com> 1700000060 +0300', 'committer Ann <ann@example.com> 1700000060 +0300', '', 'second'],
    links: ['96b5765', '83e78f3'],
    step: 7,
  },
];

export const OBJECT_COMMANDS = ['echo hello > README.md', 'git add README.md', 'echo "console.log(1)" > src/app.js', 'git add src/app.js', 'git commit -m "init"', 'echo "console.log(2)" > src/app.js', 'git commit -a -m "second"', 'git branch dev'];

/** Ссылки после шага: файлы .git/refs/heads/* и .git/HEAD */
export function refsAt(step: number): { name: string; target: string }[] {
  const refs: { name: string; target: string }[] = [];
  if (step >= 5) refs.push({ name: 'main', target: step >= 7 ? 'f1387f3' : '83e78f3' });
  if (step >= 8) refs.push({ name: 'dev', target: 'f1387f3' });
  return refs;
}
