import { exercise, lab, quiz } from '../../src/data/types';

// Общие куски. Через String.raw. Внутрь нельзя: обратные кавычки и ${.
// Все решения — обычные функции на строках, числах и массивах: ни парсера, ни дерева не нужно.

// 1. fileKind: какой это файл. Нужен и reviewChecklist (генерируемое не читают), и splitPr (генерируемое не переносят).
const FILE_KIND_CODE = String.raw`
function fileKind(path) {
  const parts = path.split('/');
  const name = parts[parts.length - 1];
  if (/^(package-lock\.json|pnpm-lock\.yaml|yarn\.lock)$/.test(name) || /\.(min\.js|snap)$/.test(name) || parts.includes('dist')) return 'generated';
  if (/\.(test|spec)\.[cm]?[jt]sx?$/.test(name) || parts.includes('__tests__')) return 'test';
  if (/\.mdx?$/.test(name) || parts[0] === 'docs') return 'docs';
  if (parts.some((part) => part.startsWith('.')) || /\.config\.[cm]?[jt]s$/.test(name) || /\.(json|ya?ml|toml)$/.test(name)) return 'config';
  if (/\.[cm]?[jt]sx?$/.test(name)) return 'source';
  return 'other';
}
`;

// 2. reviewChecklist: что может проверить бот ДО того, как PR прочтёт человек.
const REVIEW_CHECKLIST_CODE = String.raw`
const MAX_LINES = 400;
const NO_TESTS_NEEDED = ['docs', 'style', 'chore', 'ci', 'build'];
const SEND_BACK = ['ci-failing', 'no-description', 'too-big'];

function reviewChecklist(pr) {
  const problems = [];
  if (pr.ci === 'fail') problems.push('ci-failing');
  const description = (pr.description || '').trim();
  if (description.length < 20) problems.push('no-description');
  if (!/#\d+|https?:\/\/\S+/.test(pr.title + '\n' + description)) problems.push('no-link');
  const kinds = pr.files.map((file) => fileKind(file.path));
  let lines = 0;
  pr.files.forEach((file, i) => {
    if (kinds[i] !== 'generated') lines += file.added + file.removed;
  });
  if (lines > MAX_LINES) problems.push('too-big');
  const type = (/^([a-z]+)(\([^)]*\))?!?:/i.exec(pr.title) || [])[1];
  const exempt = type !== undefined && NO_TESTS_NEEDED.includes(type.toLowerCase());
  if (!exempt && kinds.includes('source') && !kinds.includes('test')) problems.push('no-tests');
  const verdict = problems.some((p) => SEND_BACK.includes(p)) ? 'return' : problems.length > 0 ? 'comment' : 'read';
  return { verdict, problems };
}
`;

// 3. splitPr: как разрезать большой diff.
const UNIT_OF_CODE = String.raw`
function unitOf(path) {
  const parts = path.split('/');
  if (parts.length === 1) return '.';
  if ((parts[0] === 'packages' || parts[0] === 'apps') && parts.length > 2) return parts[0] + '/' + parts[1];
  return parts[0];
}
`;

const SPLIT_PR_CODE = String.raw`
function splitPr(files, options) {
  const limit = options.limit;
  const deps = options.deps || {};
  const hand = files.filter((file) => fileKind(file.path) !== 'generated');
  const sumLines = (list) => list.reduce((sum, file) => sum + file.added + file.removed, 0);
  const result = [];

  const mechanical = hand.filter((file) => file.mechanical);
  if (mechanical.length > 0) {
    result.push({
      mechanical: true,
      units: [...new Set(mechanical.map((file) => unitOf(file.path)))].sort(),
      files: mechanical.map((file) => file.path).sort(),
      lines: sumLines(mechanical),
      oversized: false,
    });
  }

  const byUnit = new Map();
  for (const file of hand.filter((f) => !f.mechanical)) {
    const unit = unitOf(file.path);
    if (!byUnit.has(unit)) byUnit.set(unit, []);
    byUnit.get(unit).push(file);
  }

  const ordered = [];
  const left = new Set(byUnit.keys());
  while (left.size > 0) {
    const ready = [...left]
      .filter((unit) => (Object.prototype.hasOwnProperty.call(deps, unit) ? deps[unit] : []).every((d) => d === unit || !left.has(d)))
      .sort();
    if (ready.length === 0) throw new Error('dependency cycle');
    ordered.push(ready[0]);
    left.delete(ready[0]);
  }

  const finish = (cur) => {
    result.push({ mechanical: false, units: cur.units, files: cur.files.map((file) => file.path).sort(), lines: cur.lines, oversized: cur.lines > limit });
  };
  let cur = null;
  for (const unit of ordered) {
    const list = byUnit.get(unit);
    const lines = sumLines(list);
    if (cur && cur.lines + lines > limit) {
      finish(cur);
      cur = null;
    }
    if (!cur) cur = { units: [], files: [], lines: 0 };
    cur.units.push(unit);
    cur.files.push(...list);
    cur.lines += lines;
    if (cur.lines > limit) {
      finish(cur);
      cur = null;
    }
  }
  if (cur) finish(cur);
  return result;
}
`;

// 4. ownersFor: CODEOWNERS. Помощник segment выдаётся в стартере.
const SEGMENT_CODE = String.raw`
// segment(glob, text): подходит ли ОДНО имя (без слэшей) под шаблон, где * — любые символы, ? — один символ.
//   segment('*.md', 'README.md') → true;  segment('v?', 'v2') → true;  segment('*.md', 'a.txt') → false.
function segment(glob, text) {
  const source = glob.replace(/[.+^$(){}|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp('^' + source + '$').test(text);
}
`;

const OWNERS_FOR_CODE = String.raw`
function matchesPattern(pattern, path) {
  const dirOnly = pattern.endsWith('/');
  const body = pattern.replace(/\/$/, '');
  const anchored = body.includes('/');
  const pat = body.replace(/^\//, '').split('/');
  const parts = path.split('/');
  if (!anchored) {
    return parts.some((part, i) => segment(pat[0], part) && (i < parts.length - 1 || !dirOnly));
  }
  const go = (pi, si) => {
    if (pi === pat.length) return si < parts.length || !dirOnly;
    if (pat[pi] === '**') {
      if (pi === pat.length - 1) return si < parts.length;
      for (let s = si; s <= parts.length; s++) if (go(pi + 1, s)) return true;
      return false;
    }
    return si < parts.length && segment(pat[pi], parts[si]) && go(pi + 1, si + 1);
  };
  return go(0, 0);
}

function ownersFor(codeowners, path) {
  let owners = [];
  for (const raw of codeowners.split('\n')) {
    const line = raw.replace(/#.*$/, '').trim();
    if (line === '') continue;
    const [pattern, ...who] = line.split(/\s+/);
    if (matchesPattern(pattern, path)) owners = who;
  }
  return owners;
}
`;

// 5. createReviewQueue: очередь ревью с владельцами и сроком ответа.
const REVIEW_QUEUE_CODE = String.raw`
function createReviewQueue(options) {
  const { codeowners, slaHours } = options;
  const requests = new Map();
  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const find = (id) => {
    const request = requests.get(id);
    if (!request) throw new Error('unknown: ' + id);
    return request;
  };
  const live = (id) => {
    const request = find(id);
    if (request.merged) throw new Error('merged: ' + id);
    return request;
  };
  const setVerdict = (id, who, verdict) => {
    const request = live(id);
    if (!request.reviewers.has(who)) throw new Error('not-a-reviewer: ' + who);
    request.reviewers.set(who, { verdict, owesSince: null });
  };
  const status = (id) => {
    const request = find(id);
    if (request.merged) return 'merged';
    const states = [...request.reviewers.values()];
    if (states.some((s) => s.verdict === 'changes')) return 'blocked';
    return states.every((s) => s.verdict === 'approve') ? 'ready' : 'waiting';
  };
  return {
    open({ id, author, files, at }) {
      if (requests.has(id)) throw new Error('duplicate: ' + id);
      const owners = new Set();
      for (const file of files) {
        for (const owner of ownersFor(codeowners, file)) if (owner !== author) owners.add(owner);
      }
      if (owners.size === 0) throw new Error('no-reviewers: ' + id);
      const required = [...owners].sort();
      requests.set(id, { merged: false, reviewers: new Map(required.map((who) => [who, { verdict: null, owesSince: at }])) });
      return { id, required, deadline: at + slaHours };
    },
    approve(id, who) {
      setVerdict(id, who, 'approve');
    },
    requestChanges(id, who) {
      setVerdict(id, who, 'changes');
    },
    push(id, at) {
      const request = live(id);
      for (const [who, state] of request.reviewers) {
        if (state.verdict !== null) request.reviewers.set(who, { verdict: state.verdict === 'approve' ? null : 'changes', owesSince: at });
      }
    },
    status,
    merge(id) {
      if (status(id) !== 'ready') throw new Error('not-ready: ' + id);
      find(id).merged = true;
    },
    overdue(now) {
      const list = [];
      for (const [id, request] of requests) {
        if (request.merged) continue;
        for (const [reviewer, state] of request.reviewers) {
          if (state.owesSince !== null && now - state.owesSince > slaHours) list.push({ id, reviewer, waited: now - state.owesSince });
        }
      }
      return list.sort((a, b) => b.waited - a.waited || cmp(a.id, b.id) || cmp(a.reviewer, b.reviewer));
    },
    next(reviewer) {
      const list = [];
      for (const [id, request] of requests) {
        const state = request.reviewers.get(reviewer);
        if (!request.merged && state && state.owesSince !== null) list.push({ id, since: state.owesSince });
      }
      return list.sort((a, b) => a.since - b.since || cmp(a.id, b.id)).map((item) => item.id);
    },
  };
}
`;

// ---------------------------------------------------------------------------
// 1. fileKind (J)
// ---------------------------------------------------------------------------

export const fileKindExercise = exercise({
  id: 'quality-review-file-kind',
  title: 'fileKind: что за файл в diff',
  level: 'J',
  starter: String.raw`
// Ревьюеру и боту нужно сразу понимать, что за файл попал в PR: код читают внимательно, тесты — в паре с кодом,
// lock-файл не читают вообще. Определите вид файла по пути.
//
// fileKind(path) → одно из: 'generated' | 'test' | 'docs' | 'config' | 'source' | 'other'.
// Проверяем В ЭТОМ ПОРЯДКЕ, первое совпадение побеждает (path — путь с '/' как разделителем, имя файла — последняя часть):
//   1. 'generated' — файл, который создала программа, а не человек: имя package-lock.json, pnpm-lock.yaml или yarn.lock;
//                    имя оканчивается на .min.js или .snap; или в пути есть папка dist.
//   2. 'test'      — имя вида что-то.test.js / .spec.ts / .test.tsx (расширения js, jsx, ts, tsx, mjs, cjs, mts, cts) или в пути есть папка __tests__.
//   3. 'docs'      — имя оканчивается на .md или .mdx, либо путь начинается с папки docs.
//   4. 'config'    — любая часть пути начинается с точки (.github/…, .eslintrc.cjs); или имя вида что-то.config.js / .config.ts (и mjs, cjs, mts, cts);
//                    или расширение .json, .yml, .yaml, .toml.
//   5. 'source'    — расширение js, jsx, ts, tsx, mjs, cjs, mts, cts (включая .d.ts).
//   6. 'other'     — всё остальное (картинки, css, Makefile).
//
// Пример: fileKind('pnpm-lock.yaml') → 'generated' (хотя .yaml — это и config: генерируемое проверяется первым).
function fileKind(path) {
  return 'other';
}
`,
  solution: FILE_KIND_CODE,
  tests: String.raw`
it('обычный код — source, в том числе .mjs и .d.ts', () => {
  expect(fileKind('src/App.jsx')).toBe('source');
  expect(fileKind('packages/core/src/price.js')).toBe('source');
  expect(fileKind('lib/util.mjs')).toBe('source');
  expect(fileKind('types/index.d.ts')).toBe('source');
});

it('тесты: .test, .spec и папка __tests__', () => {
  expect(fileKind('src/App.test.jsx')).toBe('test');
  expect(fileKind('a/b/price.spec.ts')).toBe('test');
  expect(fileKind('src/__tests__/helpers.js')).toBe('test');
});

it('сгенерированное проверяется первым: lock-файлы, dist, .min.js, снимки', () => {
  expect(fileKind('pnpm-lock.yaml')).toBe('generated');
  expect(fileKind('packages/ui/package-lock.json')).toBe('generated');
  expect(fileKind('yarn.lock')).toBe('generated');
  expect(fileKind('packages/ui/dist/index.js')).toBe('generated');
  expect(fileKind('dist/a.test.js')).toBe('generated');
  expect(fileKind('public/app.min.js')).toBe('generated');
  expect(fileKind('src/__tests__/__snapshots__/App.test.js.snap')).toBe('generated');
});

it('документы: .md, .mdx и всё внутри docs/', () => {
  expect(fileKind('README.md')).toBe('docs');
  expect(fileKind('content/01.mdx')).toBe('docs');
  expect(fileKind('docs/img/arch.png')).toBe('docs');
  expect(fileKind('docs/config.json')).toBe('docs');
});

it('конфиги: json/yaml/toml, *.config.*, всё, что начинается с точки', () => {
  expect(fileKind('package.json')).toBe('config');
  expect(fileKind('tsconfig.base.json')).toBe('config');
  expect(fileKind('vite.config.ts')).toBe('config');
  expect(fileKind('.eslintrc.cjs')).toBe('config');
  expect(fileKind('.github/workflows/ci.yml')).toBe('config');
  expect(fileKind('.github/CODEOWNERS')).toBe('config');
});

it('остальное — other', () => {
  expect(fileKind('src/logo.svg')).toBe('other');
  expect(fileKind('styles/app.css')).toBe('other');
  expect(fileKind('Makefile')).toBe('other');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем разбираться по пути',
        text: 'В diff лежат файлы разной «цены чтения»: код нужно понять, lock-файл — нет. Бот и ревьюер решают, что читать, по пути и имени. Мы разберём путь на части: `parts = path.split(\'/\')`, имя — последняя часть.',
        code: "const parts = path.split('/');\nconst name = parts[parts.length - 1];",
      },
      {
        title: 'Порядок проверок важен',
        text: '`pnpm-lock.yaml` подходит и под `generated`, и под `config` (расширение `.yaml`). Побеждает первое совпадение, поэтому «сгенерировано» проверяем раньше всех, а «исходный код» — последним. Так же `dist/a.test.js` — сгенерированный, хоть и похож на тест.',
      },
      {
        title: 'Регулярные выражения для имён',
        text: 'Тест — `/\\.(test|spec)\\.[cm]?[jt]sx?$/`: точка, слово `test` или `spec`, точка, расширение. Знак `$` — «конец имени», `?` — «может быть, а может не быть» (поэтому подходят `js`, `mjs`, `cjs`, `jsx`, `tsx`).',
        code: "if (/\\.(test|spec)\\.[cm]?[jt]sx?$/.test(name) || parts.includes('__tests__')) return 'test';",
      },
      {
        title: 'Папки и точки',
        text: '«Любая часть пути начинается с точки» — это `parts.some((part) => part.startsWith(\'.\'))`: так `.github/CODEOWNERS` попадает в конфиги, хотя у самого файла нет расширения.',
      },
    ],
    mistakes: [
      'Проверить `config` раньше `generated`: `pnpm-lock.yaml` окажется конфигом, а бот потребует прочитать 5000 строк.',
      'Искать `dist` через `path.includes(\'dist\')`: папка `distance/` или файл `redistribute.js` тоже подойдут. Сравнивайте целые части пути.',
      'Забыть `$` в регулярке: `price.test.js.snap` подойдёт под тест, а нужно `generated`. Проверка снимков идёт раньше, но привычка ставить `$` защищает от таких случаев.',
    ],
  },
  hints: [
    "Разбейте путь: `const parts = path.split('/'); const name = parts[parts.length - 1];`. Проверки идут цепочкой `if (...) return '...';` в указанном порядке.",
    "Для `generated`: `/^(package-lock\\.json|pnpm-lock\\.yaml|yarn\\.lock)$/.test(name) || /\\.(min\\.js|snap)$/.test(name) || parts.includes('dist')`.",
    "Расширения кода: `/\\.[cm]?[jt]sx?$/` — подойдут js, mjs, cjs, jsx, ts, tsx, mts, cts. Для `.d.ts` отдельной ветки не нужно.",
  ],
});

// ---------------------------------------------------------------------------
// 2. reviewChecklist (M)
// ---------------------------------------------------------------------------

export const reviewChecklistExercise = exercise({
  id: 'quality-review-checklist',
  title: 'reviewChecklist: что проверит бот до человека',
  level: 'M',
  starter: String.raw`
// Из шести пунктов чек-листа ревьюера машина может проверить только «дешёвые»: красный CI, пустое описание, нет ссылки на задачу,
// слишком большой PR, код без тестов. Остальное (дизайн, корректность, читаемость) — только человек. Бот решает, стоит ли звать человека.
//
// Ниже fileKind выдан готовым (решение предыдущей задачи).
//
// reviewChecklist(pr) → { verdict, problems }
//   pr = { title, description, ci, files }, где ci — 'pass' | 'fail' | 'pending',
//                                 files — [{ path, added, removed }] (сколько строк добавлено и удалено в файле).
//   problems — массив кодов в таком порядке (кто сработал — тот и попал):
//     'ci-failing'     — ci === 'fail'. ('pending' проблемой не считается.)
//     'no-description' — описание (после trim; может отсутствовать совсем) короче 20 символов.
//     'no-link'        — ни в заголовке, ни в описании нет ссылки на задачу: либо #123 (знак # и цифры), либо адрес http:// или https://.
//     'too-big'        — строк больше 400, считаем added + removed по всем файлам, КРОМЕ generated (400 — ещё нормально, 401 — много).
//     'no-tests'       — среди файлов есть 'source' и нет ни одного 'test'. Не проверяем, если тип в заголовке — docs, style, chore, ci или build.
//                        Тип — слово в начале заголовка перед двоеточием, как в Conventional Commits: 'docs: …', 'feat(api): …', 'fix!: …'.
//                        Заголовок без типа (например, 'Исправил баг') не освобождает от тестов.
//   verdict:
//     'return'  — если есть хотя бы одна из: ci-failing, no-description, too-big (вернуть автору, не читая код);
//     'comment' — иначе, если есть другие проблемы (no-link, no-tests): читать можно, но сначала написать автору;
//     'read'    — проблем нет.
${FILE_KIND_CODE}
function reviewChecklist(pr) {
  return { verdict: 'read', problems: [] };
}
`,
  solution: FILE_KIND_CODE + REVIEW_CHECKLIST_CODE,
  tests: String.raw`
const pr = (over = {}) => ({
  title: 'fix(core): скидка от 100 #12',
  description: 'Скидка не применялась при сумме ровно 100, см. #12.',
  ci: 'pass',
  files: [
    { path: 'packages/core/src/price.js', added: 5, removed: 2 },
    { path: 'packages/core/src/price.test.js', added: 12, removed: 0 },
  ],
  ...over,
});
const lines = (path, n) => ({ path, added: n, removed: 0 });

it('нормальный PR: можно читать', () => {
  expect(reviewChecklist(pr())).toEqual({ verdict: 'read', problems: [] });
});

it('красный CI — вернуть автору; pending проблемой не считается', () => {
  expect(reviewChecklist(pr({ ci: 'fail' }))).toEqual({ verdict: 'return', problems: ['ci-failing'] });
  expect(reviewChecklist(pr({ ci: 'pending' })).problems).toEqual([]);
});

it('описание: короче 20 символов после trim, пустое или отсутствующее — проблема', () => {
  expect(reviewChecklist(pr({ description: '' })).problems).toContain('no-description');
  expect(reviewChecklist(pr({ description: undefined })).problems).toContain('no-description');
  expect(reviewChecklist(pr({ description: '   WIP #12            ' })).problems).toContain('no-description');
  expect(reviewChecklist(pr({ description: '1234567890123456789' })).problems).toContain('no-description');
  expect(reviewChecklist(pr({ description: '12345678901234567890' })).problems).not.toContain('no-description');
  expect(reviewChecklist(pr({ description: '' })).verdict).toBe('return');
});

it('ссылка на задачу: #число или адрес, в заголовке или в описании', () => {
  const noLink = { title: 'fix(core): скидка', description: 'Скидка не применялась при сумме ровно 100.' };
  expect(reviewChecklist(pr(noLink))).toEqual({ verdict: 'comment', problems: ['no-link'] });
  expect(reviewChecklist(pr({ ...noLink, title: 'fix(core): скидка #7' })).problems).toEqual([]);
  expect(reviewChecklist(pr({ ...noLink, description: noLink.description + ' https://tracker.example.com/T-1' })).problems).toEqual([]);
  expect(reviewChecklist(pr({ ...noLink, description: '## Зачем\nСкидка не применялась при сумме ровно 100.' })).problems).toEqual(['no-link']);
  expect(reviewChecklist(pr({ ...noLink, description: noLink.description + ' Версия UTF-8, шаг № 3' })).problems).toEqual(['no-link']);
});

it('размер: 400 строк нормально, 401 — много; считаются добавленные и удалённые', () => {
  const body = (n) => pr({ files: [lines('packages/core/src/a.js', n), lines('packages/core/src/a.test.js', 1)] });
  expect(reviewChecklist(body(399)).problems).toEqual([]);
  expect(reviewChecklist(body(400)).problems).toEqual(['too-big']);
  expect(reviewChecklist(pr({ files: [{ path: 'packages/core/src/a.js', added: 200, removed: 200 }, { path: 'a.test.js', added: 1, removed: 0 }] })).problems).toEqual(['too-big']);
  expect(reviewChecklist(body(400)).verdict).toBe('return');
});

it('генерируемые файлы в размер не входят', () => {
  const files = [lines('pnpm-lock.yaml', 5000), lines('dist/index.js', 900), lines('packages/core/src/a.js', 20), lines('packages/core/src/a.test.js', 10)];
  expect(reviewChecklist(pr({ files }))).toEqual({ verdict: 'read', problems: [] });
});

it('код без тестов — проблема; тест рядом, документы и конфиги без кода — нет', () => {
  const code = [lines('packages/core/src/a.js', 10)];
  expect(reviewChecklist(pr({ files: code }))).toEqual({ verdict: 'comment', problems: ['no-tests'] });
  expect(reviewChecklist(pr({ files: [...code, lines('packages/core/src/a.spec.js', 4)] })).problems).toEqual([]);
  expect(reviewChecklist(pr({ files: [lines('docs/guide.md', 10), lines('package.json', 2)] })).problems).toEqual([]);
});

it('тип в заголовке: docs, style, chore, ci, build освобождены; feat, fix, refactor и заголовок без типа — нет', () => {
  const code = [lines('packages/core/src/a.js', 10)];
  const withTitle = (title) => reviewChecklist(pr({ title, files: code })).problems;
  expect(withTitle('docs: поправил пример #1')).toEqual([]);
  expect(withTitle('style(core): отступы #1')).toEqual([]);
  expect(withTitle('chore(deps): обновил vite #1')).toEqual([]);
  expect(withTitle('CI: кеш #1')).toEqual([]);
  expect(withTitle('build!: новая сборка #1')).toEqual([]);
  expect(withTitle('feat(api)!: новый метод #1')).toEqual(['no-tests']);
  expect(withTitle('refactor: вынес функцию #1')).toEqual(['no-tests']);
  expect(withTitle('Исправил баг #1')).toEqual(['no-tests']);
});

it('несколько проблем сразу: порядок кодов фиксирован, вердикт — самый строгий', () => {
  const result = reviewChecklist({ title: 'feat: страница', description: '', ci: 'fail', files: [lines('src/Page.js', 900)] });
  expect(result).toEqual({ verdict: 'return', problems: ['ci-failing', 'no-description', 'no-link', 'too-big', 'no-tests'] });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем бот перед человеком',
        text: 'Время ревьюера дорого. Если CI красный, описания нет, а PR на 900 строк — читать его бессмысленно: автор всё равно будет переделывать. Бот отвечает на вопрос «стоит ли звать человека сейчас?» и возвращает вердикт `return`, `comment` или `read`.',
      },
      {
        title: 'Проверки по очереди',
        text: 'Собираем `problems` по порядку: красный CI, короткое описание (`description.trim().length < 20`; описания может не быть — подставьте `\'\'`), нет ссылки. Ссылка — регулярка `/#\\d+|https?:\\/\\/\\S+/` на «заголовок плюс описание».',
        code: "const description = (pr.description || '').trim();\nif (description.length < 20) problems.push('no-description');",
      },
      {
        title: 'Размер без генерируемого',
        text: 'Сначала узнаём вид каждого файла через `fileKind`, потом складываем `added + removed` только по тем, что не `generated`. Граница: ровно 400 строк — нормально, больше — `too-big`.',
      },
      {
        title: 'Тесты и тип коммита',
        text: 'Тип достаём из заголовка: слово в начале перед `(` или `:` (допустимо `!`). Если он в списке `docs/style/chore/ci/build` — тесты не требуем. Иначе: есть `source` и нет `test` — `no-tests`. Тип сравниваем без учёта регистра: `CI:` и `ci:` — одно и то же.',
        code: "const type = (/^([a-z]+)(\\([^)]*\\))?!?:/i.exec(pr.title) || [])[1];",
      },
      {
        title: 'Вердикт',
        text: 'Три кода «возвращают» PR: `ci-failing`, `no-description`, `too-big`. Остальные только просят автора доработать (`comment`). Нет проблем — `read`.',
      },
    ],
    mistakes: [
      'Считать строки в lock-файле: PR на 3 файла с обновлённым `pnpm-lock.yaml` на 5000 строк объявят «слишком большим».',
      'Требовать тесты для `docs:` и `chore:` — бот, который ругается без повода, быстро начинают игнорировать.',
      'Принимать любую цифру за ссылку: `шаг № 3` и `UTF-8` ссылками не являются, нужен именно `#` и цифры (или адрес).',
    ],
  },
  hints: [
    "Опишите `problems` как пустой массив и добавляйте коды `push` строго в порядке из условия: ci-failing, no-description, no-link, too-big, no-tests.",
    'Тип коммита: `/^([a-z]+)(\\([^)]*\\))?!?:/i.exec(pr.title)` — в `[1]` слово. Если совпадения нет, `exec` вернёт `null`.',
    "Вердикт: `problems.some((p) => ['ci-failing', 'no-description', 'too-big'].includes(p))` → `'return'`; иначе `problems.length > 0` → `'comment'`; иначе `'read'`.",
  ],
});

// ---------------------------------------------------------------------------
// 3. splitPr (M)
// ---------------------------------------------------------------------------

export const splitPrExercise = exercise({
  id: 'quality-review-split-pr',
  title: 'splitPr: как разрезать большой PR',
  level: 'M',
  starter: String.raw`
// Большой PR никто не читает целиком. Разрежем его по правилам, которые мы разобрали: механическое отдельно, остальное по пакетам,
// зависимости — раньше зависимых, каждый PR не больше лимита строк. fileKind и unitOf выданы готовыми.
//
// splitPr(files, { limit, deps }) → массив групп (то есть будущих PR), по порядку слияния.
//   files — [{ path, added, removed, mechanical }]: mechanical === true у файлов, которые изменил форматтер или codemod (читать «по рецепту»).
//   limit — максимум строк (added + removed) в одном PR.
//   deps  — необязательно: { 'packages/ui': ['packages/core'] } — «ui зависит от core», значит core вливаем раньше. Может быть не указан.
//   Группа: { mechanical, units, files, lines, oversized }
//     mechanical — true только у первой группы из механических файлов;
//     units — список «единиц» (unitOf(path)), файлы которых вошли в группу;
//     files — пути файлов группы по алфавиту (обычное сравнение строк); lines — сумма added + removed; oversized — lines > limit.
//
// Правила:
//   1. Файлы вида 'generated' в план не попадают совсем (их не переносят руками, они пересоздаются командой) и в строки не входят.
//   2. Все механические файлы — ОДНА первая группа (если они есть): mechanical true, oversized всегда false (лимит на неё не распространяется),
//      units — единицы этих файлов по алфавиту без повторов.
//   3. Остальные файлы собираем по единицам (unitOf). Порядок единиц: зависимости раньше зависимых; если выбор есть — по алфавиту.
//      Зависимость от единицы, которой нет среди файлов, и зависимость от себя игнорируются. Цикл → выбросить Error('dependency cycle').
//   4. Единицы в порядке слияния укладываем жадно: добавляем единицу в текущую группу, пока сумма строк не больше limit
//      (ровно limit — ещё влезает). Не влезает — закрываем группу и начинаем новую. Единицу не разрезаем.
//      Если единица одна больше limit — она идёт отдельной группой с oversized: true, и никто к ней не добавляется (ни до, ни после).
${FILE_KIND_CODE}
${UNIT_OF_CODE}
function splitPr(files, options) {
  return [];
}
`,
  solution: FILE_KIND_CODE + UNIT_OF_CODE + SPLIT_PR_CODE,
  tests: String.raw`
const f = (path, added, removed = 0, mechanical = false) => ({ path, added, removed, mechanical });
const g = (units, files, lines, extra = {}) => ({ mechanical: false, units, files, lines, oversized: false, ...extra });

it('всё влезает — один PR; файлы по алфавиту, строки = добавлено + удалено', () => {
  const files = [f('packages/core/src/b.js', 10, 5), f('packages/core/src/a.js', 20)];
  expect(splitPr(files, { limit: 100 })).toEqual([g(['packages/core'], ['packages/core/src/a.js', 'packages/core/src/b.js'], 35)]);
});

it('без deps единицы идут по алфавиту; deps переставляют: зависимость раньше', () => {
  const files = [f('packages/ui/src/Button.js', 30), f('packages/core/src/price.js', 30)];
  const core = g(['packages/core'], ['packages/core/src/price.js'], 30);
  const ui = g(['packages/ui'], ['packages/ui/src/Button.js'], 30);
  expect(splitPr(files, { limit: 40 })).toEqual([core, ui]);
  expect(splitPr(files, { limit: 40, deps: { 'packages/ui': ['packages/core'] } })).toEqual([core, ui]);
  expect(splitPr(files, { limit: 40, deps: { 'packages/core': ['packages/ui'] } })).toEqual([ui, core]);
});

it('мелкие соседи склеиваются, пока влезают; единицу не режем', () => {
  const files = [f('a/x.js', 30), f('b/x.js', 30), f('c/x.js', 30), f('d/x.js', 10)];
  expect(splitPr(files, { limit: 50 })).toEqual([
    g(['a'], ['a/x.js'], 30),
    g(['b'], ['b/x.js'], 30),
    g(['c', 'd'], ['c/x.js', 'd/x.js'], 40),
  ]);
});

it('граница: ровно limit влезает, на строку больше — нет', () => {
  const files = [f('a/x.js', 30), f('b/x.js', 20)];
  expect(splitPr(files, { limit: 50 })).toHaveLength(1);
  expect(splitPr(files, { limit: 49 })).toHaveLength(2);
});

it('единица больше лимита — отдельная группа с oversized, соседи не липнут', () => {
  const files = [f('a/x.js', 10), f('big/x.js', 120), f('z/x.js', 10)];
  expect(splitPr(files, { limit: 50 })).toEqual([
    g(['a'], ['a/x.js'], 10),
    g(['big'], ['big/x.js'], 120, { oversized: true }),
    g(['z'], ['z/x.js'], 10),
  ]);
});

it('сгенерированные файлы не попадают ни в группы, ни в счёт', () => {
  const files = [f('pnpm-lock.yaml', 4000, 3000), f('packages/core/package.json', 2, 1), f('packages/core/src/a.js', 8)];
  expect(splitPr(files, { limit: 100 })).toEqual([g(['packages/core'], ['packages/core/package.json', 'packages/core/src/a.js'], 11)]);
});

it('механические файлы — первая группа, лимит на неё не действует', () => {
  const files = [f('apps/web/src/a.js', 500, 500, true), f('apps/web/src/b.js', 100, 100, true), f('packages/core/src/x.js', 30), f('docs/y.md', 5, 0, true)];
  expect(splitPr(files, { limit: 100 })).toEqual([
    { mechanical: true, units: ['apps/web', 'docs'], files: ['apps/web/src/a.js', 'apps/web/src/b.js', 'docs/y.md'], lines: 1205, oversized: false },
    g(['packages/core'], ['packages/core/src/x.js'], 30),
  ]);
});

it('единицы: apps/<имя> и packages/<имя> — две части пути, остальное — первая папка, файл в корне — точка', () => {
  const files = [f('package.json', 1), f('apps/web/a.js', 1), f('docs/x.md', 1), f('.github/workflows/ci.yml', 1), f('src/a.js', 1)];
  const result = splitPr(files, { limit: 100 });
  expect(result).toHaveLength(1);
  expect(result[0].units).toEqual(['.', '.github', 'apps/web', 'docs', 'src']);
});

it('зависимость от единицы, которой нет в PR, игнорируется; цикл — ошибка', () => {
  expect(splitPr([f('packages/ui/a.js', 5)], { limit: 10, deps: { 'packages/ui': ['packages/core'] } })).toHaveLength(1);
  const files = [f('a/x.js', 1), f('b/x.js', 1)];
  expect(() => splitPr(files, { limit: 10, deps: { a: ['b'], b: ['a'] } })).toThrow('cycle');
});

it('порядок файлов на входе не важен; пустой diff — пустой план', () => {
  const files = [f('b/x.js', 5), f('a/x.js', 5), f('a/w.js', 5)];
  const reversed = [...files].reverse();
  expect(splitPr(files, { limit: 100 })).toEqual(splitPr(reversed, { limit: 100 }));
  expect(splitPr([], { limit: 100 })).toEqual([]);
});

it('граница limit у одной единицы и у суммы: ровно limit — не oversized, и следующая единица начинает новую группу', () => {
  const exact = splitPr([f('a/x.js', 30, 20), f('b/x.js', 1)], { limit: 50 });
  expect(exact).toEqual([g(['a'], ['a/x.js'], 50), g(['b'], ['b/x.js'], 1)]);
  const over = splitPr([f('a/x.js', 30, 21), f('b/x.js', 1)], { limit: 50 });
  expect(over).toEqual([g(['a'], ['a/x.js'], 51, { oversized: true }), g(['b'], ['b/x.js'], 1)]);
  // сумма по двум единицам: 20 + 30 = ровно limit — одна группа; 20 + 31 — две
  expect(splitPr([f('a/x.js', 20), f('b/x.js', 30)], { limit: 50 })).toEqual([g(['a', 'b'], ['a/x.js', 'b/x.js'], 50)]);
  expect(splitPr([f('a/x.js', 20), f('b/x.js', 31)], { limit: 50 }).map((x) => x.lines)).toEqual([20, 31]);
  // oversized в самом начале и в самом конце, соседи не прилипают ни с какой стороны
  expect(splitPr([f('a/x.js', 90), f('b/x.js', 5), f('c/x.js', 5), f('d/x.js', 90)], { limit: 50 }).map((x) => [x.units, x.lines, x.oversized])).toEqual([
    [['a'], 90, true],
    [['b', 'c'], 10, false],
    [['d'], 90, true],
  ]);
});

it('файл без изменённых строк помещается даже в полностью занятую группу', () => {
  const files = [f('a/x.js', 30, 20), f('b/x.js', 0, 0)];
  expect(splitPr(files, { limit: 50 })).toEqual([g(['a', 'b'], ['a/x.js', 'b/x.js'], 50)]);
  expect(splitPr([f('a/x.js', 30, 20), f('b/x.js', 0, 0), f('c/x.js', 1)], { limit: 50 }).map((x) => x.units)).toEqual([['a', 'b'], ['c']]);
});

it('порядок: файлы и единицы сортируются обычным сравнением строк (заглавные раньше строчных), а не порядком ввода', () => {
  const files = [f('b/z.js', 1), f('b/Z.js', 1), f('b/a.js', 1), f('B/x.js', 1)];
  const result = splitPr(files, { limit: 100 });
  expect(result).toHaveLength(1);
  expect(result[0].units).toEqual(['B', 'b']);
  expect(result[0].files).toEqual(['B/x.js', 'b/Z.js', 'b/a.js', 'b/z.js']);
});

it('среди готовых единиц первой идёт алфавитно первая, а не первая во входных данных', () => {
  const files = [f('d/x.js', 10), f('c/x.js', 10), f('b/x.js', 10), f('a/x.js', 10)];
  const result = splitPr(files, { limit: 10, deps: { d: ['a'] } });
  expect(result.map((x) => x.units[0])).toEqual(['a', 'b', 'c', 'd']);
  // зависимость освобождает единицу не раньше, чем выдана зависимость, но и не позже, чем она стала готовой по алфавиту
  const chain = splitPr(files, { limit: 10, deps: { a: ['d'], b: ['d'] } });
  expect(chain.map((x) => x.units[0])).toEqual(['c', 'd', 'a', 'b']);
});

it('механическая группа: единицы без повторов по алфавиту, сгенерированный файл с пометкой mechanical её не создаёт', () => {
  const files = [f('z/a.js', 5, 5, true), f('a/a.js', 1, 1, true), f('z/b.js', 2, 2, true), f('packages/core/src/x.js', 30)];
  const result = splitPr(files, { limit: 10 });
  expect(result[0]).toEqual({ mechanical: true, units: ['a', 'z'], files: ['a/a.js', 'z/a.js', 'z/b.js'], lines: 16, oversized: false });
  expect(result[1].mechanical).toBe(false);
  expect(result[1].oversized).toBe(true);
  const onlyLock = splitPr([f('pnpm-lock.yaml', 10, 10, true), f('a/x.js', 3)], { limit: 10 });
  expect(onlyLock).toEqual([g(['a'], ['a/x.js'], 3)]);
});

it('единица раньше своей зависимости не идёт, даже если по алфавиту первая', () => {
  const files = [f('a/x.js', 10), f('b/x.js', 10), f('c/x.js', 10)];
  const result = splitPr(files, { limit: 15, deps: { a: ['c'] } });
  expect(result.map((x) => x.units)).toEqual([['b'], ['c'], ['a']]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея: три решения по очереди',
        text: 'Из файлов нужно получить список PR. Решаем три вещи подряд: (1) что вынести отдельно (генерируемое — прочь, механическое — первой группой), (2) в каком порядке вливать единицы (зависимости вперёд), (3) как упаковать их в PR под лимит.',
      },
      {
        title: 'Отделяем генерируемое и механическое',
        text: 'Отфильтруйте `generated` через `fileKind` — дальше они не участвуют нигде. Из оставшихся механические (`file.mechanical`) собираются в одну первую группу; `units` для неё — `[...new Set(…)].sort()`.',
        code: "const hand = files.filter((file) => fileKind(file.path) !== 'generated');\nconst mechanical = hand.filter((file) => file.mechanical);",
      },
      {
        title: 'Порядок: зависимости вперёд',
        text: 'Остальные файлы разложите по единицам (`Map`: единица → файлы). Затем повторяйте: среди оставшихся единиц найдите «готовые» — у которых все зависимости (кроме отсутствующих и самих себя) уже выданы; из готовых возьмите первую по алфавиту. Нет готовых, а единицы остались — цикл.',
        code: "const ready = [...left].filter((u) => (deps[u] || []).every((d) => d === u || !left.has(d))).sort();\nif (ready.length === 0) throw new Error('dependency cycle');",
      },
      {
        title: 'Упаковка жадно',
        text: 'Идём по единицам в порядке слияния и держим «текущую группу». Следующая не влезает (`cur.lines + lines > limit`) — закрываем текущую, начинаем новую. Если единица одна больше лимита — закрываем её сразу же с `oversized: true`, чтобы никто не прилип сзади.',
      },
    ],
    mistakes: [
      'Класть lock-файл в группу «.» — получится PR из одного lock-файла на 0 читаемых строк.',
      'Сравнивать `cur.lines + lines >= limit`: ровно `limit` ещё влезает.',
      'Брать deps как `deps[unit]` без проверки: у единицы без записи будет `undefined`, а у единицы с именем `constructor` — функция из прототипа. Используйте `Object.prototype.hasOwnProperty`.',
      'Резать единицу по файлам, чтобы «влезть в лимит»: разрез по папкам — решение человека, алгоритм только помечает `oversized`.',
    ],
  },
  hints: [
    "Сначала сделайте только шаги «убрать generated», «сгруппировать по `unitOf`», «упаковать по алфавиту» — тесты без `deps` и `mechanical` пройдут. Потом добавьте порядок по зависимостям и механическую группу.",
    'Порядок по зависимостям: `left` — множество ещё не выданных единиц. На каждом шаге `ready` = те из `left`, чьи зависимости уже не в `left` (или это они сами); берите `ready.sort()[0]`.',
    'Упаковка: `if (cur && cur.lines + lines > limit) { finish(cur); cur = null; }`, затем добавьте единицу, затем `if (cur.lines > limit) { finish(cur); cur = null; }`.',
  ],
});

// ---------------------------------------------------------------------------
// 4. ownersFor (M)
// ---------------------------------------------------------------------------

export const ownersForExercise = exercise({
  id: 'quality-review-owners-for',
  title: 'ownersFor: кто отвечает за файл (CODEOWNERS)',
  level: 'M',
  starter: String.raw`
// Файл CODEOWNERS говорит, чьё ревью обязательно для каких путей. Строка файла — шаблон пути и список владельцев через пробел.
// ПОСЛЕДНЕЕ подходящее правило побеждает (а не первое и не самое точное).
//
// ownersFor(codeowners, path) → массив владельцев (в порядке записи) или [], если подходящих правил нет.
//
// Разбор файла: строки по '\n'; всё после '#' — комментарий (может стоять и после владельцев); пустые строки пропускаем;
//   первое слово — шаблон, остальные слова — владельцы. Правило без владельцев ('/docs/internal') СБРАСЫВАЕТ владельцев: результат [].
//
// Шаблон пути (подмножество, как у .gitignore; пути без начального '/', например 'packages/core/a.js'):
//   '*'            — подходит ко всему.
//   'Makefile', '*.md' — шаблон БЕЗ слэшей: подходит к имени файла ИЛИ любой папки на пути в любом месте дерева.
//   '/docs/a.md'   — начальный '/' (или слэш в середине): путь считается от корня репозитория.
//   'docs/'        — конечный '/': только папка, и всё внутри неё. Файл по имени 'docs' не подходит.
//   '*'  внутри имени — любые символы, но не '/'; '?' — один символ (за это отвечает выданный segment).
//   '**'           — целая часть пути: '**/logs' — папка logs на любой глубине (и в корне), '/a/**/b' — ноль и более папок между,
//                    'a/**' — всё внутри a, но не сам a.
// Шаблон с папкой ('/src/') подходит и к самой папке, и к любому файлу внутри; шаблон '/src/*.js' — только к src/a.js, но не к src/lib/a.js.
${SEGMENT_CODE}
function ownersFor(codeowners, path) {
  return [];
}
`,
  solution: SEGMENT_CODE + OWNERS_FOR_CODE,
  tests: String.raw`
const L = (...lines) => lines.join('\n');
const FILE = L(
  '# Владельцы',
  '*                       @lead',
  '*.md                    @docs-team      # документация где угодно',
  '/packages/core/         @anna @boris',
  '/packages/ui/           @carol',
  '/packages/ui/icons/                     # у иконок владельца нет',
  '**/migrations/          @db-team',
  '/apps/*/src/            @web-team',
  '/apps/web/package.json  @lead @web-team',
);

it('нет подходящего правила — пустой список; пустой файл тоже', () => {
  expect(ownersFor('', 'src/a.js')).toEqual([]);
  expect(ownersFor(L('/docs/ @d'), 'src/a.js')).toEqual([]);
});

it('правило * подходит всему, последнее подходящее выигрывает', () => {
  expect(ownersFor(FILE, 'src/index.js')).toEqual(['@lead']);
  expect(ownersFor(FILE, 'README.md')).toEqual(['@docs-team']);
  expect(ownersFor(FILE, 'docs/deep/inside/guide.md')).toEqual(['@docs-team']);
});

it('порядок решает: более позднее правило перебивает более раннее, даже менее точное', () => {
  expect(ownersFor(FILE, 'packages/core/src/price.js')).toEqual(['@anna', '@boris']);
  expect(ownersFor(FILE, 'packages/core/README.md')).toEqual(['@anna', '@boris']);
  expect(ownersFor(L('/src/ @a', '*.js @b'), 'src/x.js')).toEqual(['@b']);
  expect(ownersFor(L('*.js @b', '/src/ @a'), 'src/x.js')).toEqual(['@a']);
});

it('правило без владельцев сбрасывает; остальные файлы папки остаются за владельцем', () => {
  expect(ownersFor(FILE, 'packages/ui/icons/a.svg')).toEqual([]);
  expect(ownersFor(FILE, 'packages/ui/src/Button.js')).toEqual(['@carol']);
});

it('** : папка на любой глубине, в том числе в корне', () => {
  expect(ownersFor(FILE, 'packages/core/db/migrations/001.sql')).toEqual(['@db-team']);
  expect(ownersFor(FILE, 'migrations/001.sql')).toEqual(['@db-team']);
  expect(ownersFor(FILE, 'db/migrations2/001.sql')).toEqual(['@lead']);
  expect(ownersFor(L('/a/**/b/ @x'), 'a/b/f.js')).toEqual(['@x']);
  expect(ownersFor(L('/a/**/b/ @x'), 'a/q/r/b/f.js')).toEqual(['@x']);
  expect(ownersFor(L('/a/**/b/ @x'), 'a/q/f.js')).toEqual([]);
  expect(ownersFor(L('/a/** @x'), 'a/f.js')).toEqual(['@x']);
  expect(ownersFor(L('/a/** @x'), 'a')).toEqual([]);
});

it('* в середине пути не пересекает слэш', () => {
  expect(ownersFor(FILE, 'apps/web/src/main.js')).toEqual(['@web-team']);
  expect(ownersFor(FILE, 'apps/admin/src/deep/x.js')).toEqual(['@web-team']);
  expect(ownersFor(FILE, 'apps/web/lib/x.js')).toEqual(['@lead']);
  expect(ownersFor(FILE, 'apps/src/x.js')).toEqual(['@lead']);
  expect(ownersFor(L('/src/*.js @x'), 'src/a.js')).toEqual(['@x']);
  expect(ownersFor(L('/src/*.js @x'), 'src/lib/a.js')).toEqual([]);
});

it('начальный слэш привязывает к корню; без него и без слэшей — любая глубина', () => {
  expect(ownersFor(L('/Makefile @ops'), 'Makefile')).toEqual(['@ops']);
  expect(ownersFor(L('/Makefile @ops'), 'tools/Makefile')).toEqual([]);
  expect(ownersFor(L('Makefile @ops'), 'tools/Makefile')).toEqual(['@ops']);
  expect(ownersFor(L('/apps/web/ @w'), 'other/apps/web/x.js')).toEqual([]);
  expect(ownersFor(L('docs/api/ @w'), 'x/docs/api/a.md')).toEqual([]);
});

it('конечный слэш — только папка: файл с таким именем не подходит, содержимое папки подходит на любой глубине', () => {
  expect(ownersFor(L('docs/ @d'), 'docs')).toEqual([]);
  expect(ownersFor(L('docs/ @d'), 'src/docs')).toEqual([]);
  expect(ownersFor(L('docs/ @d'), 'src/docs/a.md')).toEqual(['@d']);
  expect(ownersFor(L('docs @d'), 'src/docs')).toEqual(['@d']);
});

it('? — один символ, точка в шаблоне — обычная точка', () => {
  expect(ownersFor(L('v?.js @x'), 'lib/v2.js')).toEqual(['@x']);
  expect(ownersFor(L('v?.js @x'), 'lib/v22.js')).toEqual([]);
  expect(ownersFor(L('a.js @x'), 'abjs')).toEqual([]);
});

it('комментарии, пустые строки, табы и несколько пробелов', () => {
  const text = L('', '   # только комментарий', '\t*.js\t@a   @b   # хвост', '');
  expect(ownersFor(text, 'x/y.js')).toEqual(['@a', '@b']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Две части: разбор файла и сопоставление пути',
        text: 'Нужны две функции. `matchesPattern(pattern, path)` отвечает «подходит ли правило к пути», а `ownersFor` читает файл строка за строкой и запоминает владельцев **последнего** подошедшего правила. Начните со второй: она короче.',
        code: "let owners = [];\nfor (const raw of codeowners.split('\\n')) {\n  const line = raw.replace(/#.*$/, '').trim();\n  if (line === '') continue;\n  const [pattern, ...who] = line.split(/\\s+/);\n  if (matchesPattern(pattern, path)) owners = who;\n}\nreturn owners;",
      },
      {
        title: 'Шаблон без слэшей',
        text: 'Если в шаблоне (кроме конечного слэша) нет `/`, он сравнивается с каждой частью пути по отдельности: `*.md` подходит к `docs/a/b.md` по последней части, `docs` — по папке `docs` в середине. Если есть конечный слэш, подходят только части, которые не последние (иначе это файл, а не папка).',
        code: "return parts.some((part, i) => segment(pat[0], part) && (i < parts.length - 1 || !dirOnly));",
      },
      {
        title: 'Шаблон со слэшем: от корня',
        text: 'Если слэш есть (в начале или в середине), части шаблона сравниваются с первыми частями пути по порядку. Дошли до конца шаблона — путь подходит: если в пути ещё остались части, шаблон совпал с папкой, и всё внутри неё тоже подходит. Если часть пути закончилась вместе с шаблоном — совпал сам файл (и тогда конечный слэш недопустим).',
      },
      {
        title: 'Двойная звезда',
        text: '`**` как целая часть шаблона означает «ноль и более частей пути». Реализуйте рекурсией: пробуйте подставить 0, 1, 2… частей и смотрите, совпадёт ли хвост. Если `**` — последняя часть (`a/**`), нужна хотя бы одна часть — «всё внутри», но не сама папка.',
        code: "if (pat[pi] === '**') {\n  if (pi === pat.length - 1) return si < parts.length;\n  for (let s = si; s <= parts.length; s++) if (go(pi + 1, s)) return true;\n  return false;\n}",
      },
    ],
    mistakes: [
      'Остановиться на первом подошедшем правиле: в CODEOWNERS (как и в `.gitignore`) последнее подходящее правило перекрывает все предыдущие.',
      'Считать, что более точный шаблон побеждает: `*.js` в конце файла отнимет у `/src/payments/` всю его разметку, если стоит ниже.',
      'Забыть, что шаблон без слэшей ищется на любой глубине, а с начальным `/` — только от корня.',
      'Не обработать `#` после владельцев: `@a # временно` превратит `#`, `временно` в «владельцев».',
    ],
  },
  hints: [
    'Сначала сделайте `ownersFor` с простым `matchesPattern`, который поддерживает только `*` и точное имя; потом добавляйте остальное по одному тесту.',
    'Выделите признаки: `dirOnly = pattern.endsWith(\'/\')`, `body = pattern.replace(/\\/$/, \'\')`, `anchored = body.includes(\'/\')`, части шаблона — `body.replace(/^\\//, \'\').split(\'/\')`.',
    'Для шаблона со слэшем напишите вложенную функцию `go(индексШаблона, индексПути)`: при `pi === pat.length` вернуть `si < parts.length || !dirOnly`.',
  ],
});

// ---------------------------------------------------------------------------
// 5. createReviewQueue (S)
// ---------------------------------------------------------------------------

export const reviewQueueExercise = exercise({
  id: 'quality-review-queue',
  title: '🔧 createReviewQueue: очередь ревью с владельцами и сроком ответа',
  level: 'S',
  starter: String.raw`
// Соберём мини-версию того, что делает GitHub вместе с CODEOWNERS и правилами защиты ветки: кто обязан посмотреть PR, когда PR готов к слиянию
// и кто задерживает ответ. ownersFor выдан готовым (решение предыдущей задачи).
//
// createReviewQueue({ codeowners, slaHours }) → очередь. Время — числа (часы от любого начала отсчёта; рабочие и нерабочие часы не различаем).
//
//   open({ id, author, files, at }) → { id, required, deadline }
//       required — владельцы всех файлов (ownersFor), без автора (свой PR автор не одобряет), без повторов, по алфавиту (обычный sort).
//       deadline — at + slaHours. Все обязательные ревьюеры «должны ответ» с момента at.
//       Ошибки: Error('duplicate: ' + id) — такой id уже есть; Error('no-reviewers: ' + id) — required пуст.
//   approve(id, who) / requestChanges(id, who) — вердикт ревьюера. who не из required → Error('not-a-reviewer: ' + who).
//       Вердикт заменяет прежний вердикт того же ревьюера. После вердикта ревьюер ничего не «должен» (мяч у автора), пока автор не сделает push.
//   push(id, at) — автор отправил новые коммиты:
//       одобрения сбрасываются (ревьюер снова «должен» ответ с момента at); запрос изменений остаётся и продолжает блокировать,
//       но ревьюер снова «должен» ответ с момента at; тот, кто вообще ещё не отвечал, свои часы НЕ обнуляет (ждём его с прежнего момента).
//   status(id) → 'merged' | 'blocked' | 'ready' | 'waiting':
//       merged — уже влит; blocked — есть хотя бы один requestChanges; ready — все обязательные одобрили; иначе waiting.
//   merge(id) — влить. Не 'ready' → Error('not-ready: ' + id).
//   overdue(now) → [{ id, reviewer, waited }] — кто просрочил ответ: «должен» ответ и now − с_какого_момента > slaHours (ровно slaHours ещё не просрочка).
//       waited = now − с_какого_момента. Влитые не учитываются. Порядок: waited по убыванию, затем id, затем reviewer (обычное сравнение строк).
//   next(reviewer) → id PR, которые ждут ответа этого ревьюера (он «должен» ответ), самые давние вперёд (по моменту, с которого он должен), при равенстве — по id.
//
// Неизвестный id в любой операции → Error('unknown: ' + id). Операции над влитым PR (кроме status) → Error('merged: ' + id).
${SEGMENT_CODE}
${OWNERS_FOR_CODE}
function createReviewQueue(options) {
  return {
    open() {},
    approve() {},
    requestChanges() {},
    push() {},
    status() {},
    merge() {},
    overdue() {
      return [];
    },
    next() {
      return [];
    },
  };
}
`,
  solution: SEGMENT_CODE + OWNERS_FOR_CODE + REVIEW_QUEUE_CODE,
  tests: String.raw`
const L = (...lines) => lines.join('\n');
const CODEOWNERS = L('* @lead', '/packages/core/ @anna @boris', '/packages/ui/ @carol', '/docs/ @docs');
const make = () => createReviewQueue({ codeowners: CODEOWNERS, slaHours: 24 });
const openBoth = (q, id = 'pr-1', at = 0) =>
  q.open({ id, author: '@anna', files: ['packages/core/src/price.js', 'packages/ui/src/Button.js'], at });

it('open: обязательные ревьюеры — владельцы всех файлов без автора, по алфавиту, срок = at + SLA', () => {
  const q = make();
  expect(openBoth(q, 'pr-1', 10)).toEqual({ id: 'pr-1', required: ['@boris', '@carol'], deadline: 34 });
  expect(q.open({ id: 'pr-2', author: '@zed', files: ['package.json', 'packages/core/a.js', 'packages/core/b.js'], at: 0 }).required).toEqual(['@anna', '@boris', '@lead']);
});

it('open: ошибки — повтор id и PR, у которого некому смотреть', () => {
  const q = make();
  openBoth(q);
  expect(() => openBoth(q)).toThrow('duplicate: pr-1');
  expect(() => q.open({ id: 'x', author: '@carol', files: ['packages/ui/a.js'], at: 0 })).toThrow('no-reviewers: x');
  expect(() => q.open({ id: 'y', author: '@zed', files: [], at: 0 })).toThrow('no-reviewers: y');
});

it('status: waiting → ready, когда одобрили все; один requestChanges блокирует', () => {
  const q = make();
  openBoth(q);
  expect(q.status('pr-1')).toBe('waiting');
  q.approve('pr-1', '@boris');
  expect(q.status('pr-1')).toBe('waiting');
  q.approve('pr-1', '@carol');
  expect(q.status('pr-1')).toBe('ready');
  q.requestChanges('pr-1', '@carol');
  expect(q.status('pr-1')).toBe('blocked');
  q.approve('pr-1', '@carol');
  expect(q.status('pr-1')).toBe('ready');
});

it('вердикт — только от обязательного ревьюера; автор не одобряет сам; неизвестный PR — ошибка', () => {
  const q = make();
  openBoth(q);
  expect(() => q.approve('pr-1', '@anna')).toThrow('not-a-reviewer: @anna');
  expect(() => q.requestChanges('pr-1', '@lead')).toThrow('not-a-reviewer: @lead');
  expect(() => q.approve('nope', '@boris')).toThrow('unknown: nope');
  expect(() => q.status('nope')).toThrow('unknown: nope');
});

it('merge: только из ready; потом PR влит и ничего не принимает', () => {
  const q = make();
  openBoth(q);
  expect(() => q.merge('pr-1')).toThrow('not-ready: pr-1');
  q.approve('pr-1', '@boris');
  q.requestChanges('pr-1', '@carol');
  expect(() => q.merge('pr-1')).toThrow('not-ready: pr-1');
  q.approve('pr-1', '@carol');
  q.merge('pr-1');
  expect(q.status('pr-1')).toBe('merged');
  expect(() => q.approve('pr-1', '@boris')).toThrow('merged: pr-1');
  expect(() => q.push('pr-1', 5)).toThrow('merged: pr-1');
  expect(() => q.merge('pr-1')).toThrow('not-ready: pr-1');
});

it('push сбрасывает одобрения, а запрос изменений оставляет', () => {
  const q = make();
  openBoth(q);
  q.approve('pr-1', '@boris');
  q.approve('pr-1', '@carol');
  expect(q.status('pr-1')).toBe('ready');
  q.push('pr-1', 5);
  expect(q.status('pr-1')).toBe('waiting');
  q.requestChanges('pr-1', '@carol');
  q.push('pr-1', 6);
  expect(q.status('pr-1')).toBe('blocked');
});

it('overdue: строго больше SLA; считается с момента, с которого ревьюер «должен» ответ', () => {
  const q = make();
  openBoth(q, 'pr-1', 0);
  expect(q.overdue(24)).toEqual([]);
  expect(q.overdue(25)).toEqual([
    { id: 'pr-1', reviewer: '@boris', waited: 25 },
    { id: 'pr-1', reviewer: '@carol', waited: 25 },
  ]);
  q.approve('pr-1', '@boris');
  expect(q.overdue(30)).toEqual([{ id: 'pr-1', reviewer: '@carol', waited: 30 }]);
  q.requestChanges('pr-1', '@carol');
  expect(q.overdue(100)).toEqual([]);
});

it('push: часы начинаются заново у тех, кто уже отвечал, и не сбрасываются у тех, кто ещё не смотрел', () => {
  const q = make();
  openBoth(q, 'pr-1', 0);
  q.approve('pr-1', '@boris');
  q.push('pr-1', 40);
  expect(q.overdue(50)).toEqual([
    { id: 'pr-1', reviewer: '@carol', waited: 50 },
  ]);
  expect(q.overdue(65)).toEqual([
    { id: 'pr-1', reviewer: '@carol', waited: 65 },
    { id: 'pr-1', reviewer: '@boris', waited: 25 },
  ]);
});

it('overdue: порядок — дольше всех ждёт; потом id; влитые не считаются', () => {
  const q = make();
  q.open({ id: 'b', author: '@zed', files: ['packages/ui/a.js'], at: 0 });
  q.open({ id: 'a', author: '@zed', files: ['packages/ui/a.js'], at: 10 });
  q.open({ id: 'c', author: '@zed', files: ['packages/ui/a.js'], at: 0 });
  q.approve('c', '@carol');
  q.merge('c');
  expect(q.overdue(40)).toEqual([
    { id: 'b', reviewer: '@carol', waited: 40 },
    { id: 'a', reviewer: '@carol', waited: 30 },
  ]);
});

it('next: что ждёт этого ревьюера, самое давнее первым', () => {
  const q = make();
  q.open({ id: 'late', author: '@zed', files: ['packages/ui/a.js'], at: 5 });
  q.open({ id: 'early', author: '@zed', files: ['packages/ui/a.js'], at: 1 });
  q.open({ id: 'also', author: '@zed', files: ['packages/ui/a.js'], at: 1 });
  q.open({ id: 'core', author: '@zed', files: ['packages/core/a.js'], at: 0 });
  expect(q.next('@carol')).toEqual(['also', 'early', 'late']);
  expect(q.next('@boris')).toEqual(['core']);
  expect(q.next('@nobody')).toEqual([]);
  q.approve('early', '@carol');
  q.requestChanges('also', '@carol');
  expect(q.next('@carol')).toEqual(['late']);
  q.push('also', 9);
  expect(q.next('@carol')).toEqual(['late', 'also']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранить про один PR',
        text: 'Для каждого PR: влит ли он, и для каждого обязательного ревьюера — пара «вердикт» (`null`, `\'approve\'` или `\'changes\'`) и `owesSince` — с какого момента ревьюер **должен** ответ (`null`, если мяч у автора). Из этих двух полей выводятся и `status`, и `overdue`, и `next`.',
        code: "reviewers: new Map(required.map((who) => [who, { verdict: null, owesSince: at }]))",
      },
      {
        title: 'open: кто обязан смотреть',
        text: 'Для каждого файла вызовите `ownersFor`, соберите владельцев во множество (`Set`), уберите автора, отсортируйте. Пусто — `no-reviewers`: у файлов нет владельцев, а это сигнал дописать CODEOWNERS.',
      },
      {
        title: 'Вердикты и push',
        text: '`approve` и `requestChanges` записывают `{ verdict, owesSince: null }` — мяч у автора. `push` обходит ревьюеров: у кого вердикт есть, одобрение превращается в `null`, запрос изменений остаётся `\'changes\'`, а `owesSince` ставится в `at`. У кого вердикта нет, ничего не меняется.',
      },
      {
        title: 'status, merge, overdue, next',
        text: '`status`: влит → `merged`; есть `changes` → `blocked`; все `approve` → `ready`; иначе `waiting`. `merge` проверяет `ready`. `overdue(now)` обходит невлитые PR и ревьюеров с `owesSince !== null`; просрочка — `now - owesSince > slaHours`. `next(reviewer)` — те PR, где у этого ревьюера `owesSince !== null`, по возрастанию `owesSince`.',
      },
    ],
    mistakes: [
      'Сбрасывать часы всем при `push`: ревьюер, который ещё ни разу не заглянул, получит «чистый лист», и просрочка будет скрыта.',
      'Считать запрос изменений «снятым» после `push`: он блокирует слияние, пока тот же ревьюер не одобрит.',
      'Включить в `required` автора: он не может одобрить свой PR, и PR навсегда застрянет в `waiting`.',
      'Сравнивать `now - owesSince >= slaHours`: ровно в срок — ещё не просрочка.',
    ],
  },
  hints: [
    'Храните `requests = new Map()`: id → `{ merged, reviewers: Map(имя → { verdict, owesSince }) }`. Сначала напишите вспомогательные `find(id)` (бросает `unknown`) и `live(id)` (бросает `merged`).',
    '`status` — отдельная функция, а не метод через `this`: она нужна и `merge`, и тесты могут вызвать метод отдельно.',
    '`overdue` и `next` — обычные обходы всех PR; сортировку делайте в конце: `sort((a, b) => b.waited - a.waited || cmp(a.id, b.id) || cmp(a.reviewer, b.reviewer))`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const reviewOrderQuiz = quiz({
  id: 'quality-review-order-quiz',
  level: 'M',
  question: 'Вам назначили ревью. PR «feat: новая страница заказов»: 38 файлов, 1100 изменённых строк, описание пустое, CI красный (упал линтер). С чего начнёт опытный ревьюер?',
  options: [
    { text: 'Не читая код, напишет автору: починить CI, добавить описание (зачем и как проверить) и разбить PR на части', correct: true, explain: 'Три «дешёвых» признака сразу говорят, что читать рано: красный CI — автор всё равно будет править код; нет описания — непонятно, с чем сравнивать результат; 1100 строк — внимательно прочитать невозможно (после первых сотен строк люди начинают просматривать глазами). Чем раньше автор узнает об этом, тем дешевле. Это ровно то, что проверяет reviewChecklist.' },
    { text: 'Прочитает все 38 файлов подряд и оставит замечания по именам и форматированию', explain: 'Замечания по форматированию должен был сделать линтер (он как раз красный), а подробное чтение 1100 строк без описания даст кучу комментариев вроде «а зачем это?». Автор перепишет код, и ваше время пропадёт.' },
    { text: 'Одобрит с пометкой «потом поправим»: так быстрее для всех', explain: 'Красный CI и пустое описание — не «потом»: после слияния дефекты уходят в main, а описание, которого нет сейчас, не появится никогда. Скорость ревью — это не скорость нажатия кнопки.' },
    { text: 'Начнёт с самого большого файла и будет разбирать его до конца', explain: 'Начинать нужно с вопроса «зачем этот PR» (описание), а не с файла. Самый большой файл — не обязательно самый важный.' },
  ],
});

export const codeownersOrderQuiz = quiz({
  id: 'quality-review-codeowners-quiz',
  level: 'M',
  question: 'В CODEOWNERS такие правила. Чьё ревью потребуется для файла src/payments/charge.test.js?',
  code: `/src/            @frontend
/src/payments/   @payments
*.test.js        @qa`,
  options: [
    { text: 'Только @qa', correct: true, explain: 'Подходят все три правила, и побеждает последнее подходящее — *.test.js. Предыдущие владельцы не добавляются, а заменяются. Чтобы платёжная команда тоже отвечала за свои тесты, нужно переставить правила или записать владельцев явно: /src/payments/*.test.js @payments @qa — в самом конце файла.' },
    { text: '@frontend и @payments — самый точный путь', explain: 'Точность не имеет значения: в CODEOWNERS нет «самого специфичного» правила, как в CSS. Работает только порядок строк, поэтому общие правила пишут сверху, а частные — ниже.' },
    { text: '@frontend, @payments и @qa — все подходящие правила складываются', explain: 'Правила не складываются. Подходящее правило целиком заменяет владельцев, найденных ранее. Если нужно добавить владельца, он должен быть записан в этом же правиле.' },
    { text: '@payments — первое подходящее правило, которое точнее общего', explain: 'Первое правило здесь /src/ (оно тоже подходит), а выигрывает последнее. «Первое точное» в CODEOWNERS не бывает.' },
  ],
});

export const mechanicalQuiz = quiz({
  id: 'quality-review-mechanical-quiz',
  level: 'M',
  question: 'Вы прогнали форматтер по проекту (3000 изменённых строк, правок логики нет) и заодно исправили баг в функции total (6 строк). Как оформить, чтобы PR можно было нормально отревьюить?',
  options: [
    { text: 'Два PR (или хотя бы два коммита): сначала только форматирование, потом исправление бага; номер коммита форматирования добавить в .git-blame-ignore-revs', correct: true, explain: 'Форматирование ревьюят «по рецепту»: проверяют команду и конфиг, а не каждую строку, и принимают за минуты. Баг в 6 строк после этого виден целиком, а не тонет в 3000. Файл .git-blame-ignore-revs не даёт коммиту форматирования стать «автором» всех строк в git blame (в лабе ниже вы это проверите).' },
    { text: 'Один PR с описанием «форматирование + фикс»: ревьюер сам разберётся', explain: 'Шесть значимых строк среди трёх тысяч не найдёт никто — формально PR будет «прочитан», фактически одобрен вслепую. Именно поэтому большие PR получают «LGTM» за пару минут.' },
    { text: 'Не форматировать вовсе: лишние изменения только мешают', explain: 'Единый формат нужен, но его вводят отдельно и один раз (потом форматтер в хуке и CI не даёт сбиться). Пропустить — значит оставить спор о запятых в каждом ревью.' },
    { text: 'Отправить форматирование без ревью, потому что это «просто пробелы»', explain: 'Форматтер иногда меняет смысл (например, при ошибке в конфиге) и всегда меняет историю. Ревью форматирования короткое, но нужно: проверить команду, конфиг и то, что тесты зелёные.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

const PLAN_SCRIPT = String.raw`
import { execSync } from 'node:child_process';
${FILE_KIND_CODE}
${UNIT_OF_CODE}
${SPLIT_PR_CODE}

const [base, head, limitArg, ...mechanicalPrefixes] = process.argv.slice(2);
const numstat = execSync('git diff --numstat ' + base + '...' + head, { encoding: 'utf8' });
const files = numstat.trim().split('\n').map((line) => {
  const [added, removed, path] = line.split('\t');
  return { path, added: Number(added) || 0, removed: Number(removed) || 0, mechanical: mechanicalPrefixes.some((p) => path.startsWith(p)) };
});
const deps = { 'packages/ui': ['packages/core'], docs: ['packages/ui'] };
const groups = splitPr(files, { limit: Number(limitArg), deps });
groups.forEach((group, i) => {
  console.log('PR ' + (i + 1) + (group.mechanical ? ' (механическое)' : '') + ': ' + group.lines + ' строк, ' + group.files.length + ' файлов' + (group.oversized ? '  <- больше лимита' : ''));
  group.files.forEach((path) => console.log('   ' + path));
});
const generated = files.filter((file) => fileKind(file.path) === 'generated').map((file) => file.path);
console.log('вне плана (создаются командой): ' + generated.join(', '));
`;

const OWNERS_SCRIPT = String.raw`
import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
${SEGMENT_CODE}
${OWNERS_FOR_CODE}

const codeowners = readFileSync('.github/CODEOWNERS', 'utf8');
const mode = process.argv[2];
if (mode === '--unowned') {
  const files = execSync('git ls-files', { encoding: 'utf8' }).trim().split('\n');
  const lost = files.filter((path) => ownersFor(codeowners, path).length === 0);
  console.log('без владельца: ' + lost.length + ' из ' + files.length);
  lost.forEach((path) => console.log('  ' + path));
} else if (mode === '--need') {
  const paths = readFileSync(0, 'utf8').split('\n').filter(Boolean);
  const owners = new Set();
  paths.forEach((path) => ownersFor(codeowners, path).forEach((owner) => owners.add(owner)));
  console.log([...owners].sort().join(' ') || '(никого)');
}
`;

export const reviewLab = lab({
  id: 'quality-review-lab',
  title: 'Большой PR: измерить, разрезать, назначить владельцев',
  level: 'M',
  goal: 'на настоящем git сделать «большой PR», измерить его командами git, разрезать на стопку из трёх веток по плану вашего splitPr, проверить, что ничего не потерялось, написать CODEOWNERS и проверить его своим ownersFor, а в конце проверить совет про .git-blame-ignore-revs. GitHub не нужен: всё, что требует сервера (запрос ревью, защита ветки, Actions), здесь честно помечено как непроверенное.',
  requires: ['Git 2.30+', 'Node.js 20+', 'терминал bash или zsh'],
  steps: [
    {
      title: 'Репозиторий-образец',
      text: 'Создаём маленький «монорепозиторий»: пакеты `core` (расчёт цены) и `ui` (кнопка, использует `core`), приложение `web` с файлом маршрутов в одинарных кавычках, документацию и lock-файл на 200 строк. Всё одним коммитом `init` в ветке `main`. Свои имя и почту для git задаём внутри этой папки, чтобы не трогать глобальные настройки.',
      commands: String.raw`
mkdir review-lab
cd review-lab
git init -q -b main
git config user.name "Lab User"
git config user.email "lab@example.com"
mkdir -p packages/core/src packages/ui/src apps/web/src docs .github
cat > packages/core/src/price.js <<'EOF'
export function total(items) {
  let sum = 0;
  for (const item of items) sum += item.price * item.qty;
  return sum;
}
EOF
cat > packages/core/src/price.test.js <<'EOF'
import { total } from './price.js';
console.assert(total([{ price: 10, qty: 2 }]) === 20);
EOF
cat > packages/ui/src/Button.js <<'EOF'
import { total } from '../../core/src/price.js';
export const label = (items) => 'Купить за ' + total(items);
EOF
for i in $(seq 1 30); do echo "export const route$i = '/page$i';"; done > apps/web/src/routes.js
printf "# Руководство\n\nКнопка показывает сумму заказа.\n" > docs/guide.md
{ echo "lockfileVersion: 9"; for i in $(seq 1 200); do echo "  pkg$i: 1.0.$i"; done; } > pnpm-lock.yaml
printf '{ "name": "demo", "private": true }\n' > package.json
git add -A
git commit -q -m "init"
git log --oneline
`,
      expected: 'одна строка лога: короткий хеш и `init`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `git log --oneline`:',
        rules: [{ re: '^[0-9a-f]{7,} init$', fail: 'Нужна одна строка вида `abc1234 init`. Если команда `git commit` не сработала, проверь, что `git config user.name` и `user.email` выполнены.' }],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке — найди первую строку с `fatal` или `error`.' }],
        sample: `
5bece77 init
`,
      },
      hints: ['Если `git init -b main` не знает флаг `-b` (старый Git), выполни `git init` и затем `git branch -m main`.'],
    },
    {
      title: 'Большое изменение одним коммитом',
      text: 'Теперь в ветке `big-change` сделаем «неделю работы» сразу: (1) **механика** — файл маршрутов переписан на двойные кавычки (как после запуска форматтера: 30 строк убрано, 30 добавлено); (2) **логика** в `core`: функция `discount` (скидка 10% от суммы 100), тесты и новый файл `rates.js`; (3) в `ui` кнопка использует скидку, плюс новый `Badge` с тестом; (4) документация; (5) lock-файл «обновился» на 260 строк. И всё в одном коммите, как и пишут, когда торопятся.',
      commands: String.raw`
git switch -q -c big-change
for i in $(seq 1 30); do echo "export const route$i = \"/page$i\";"; done > apps/web/src/routes.js
cat > packages/core/src/price.js <<'EOF'
export function total(items) {
  let sum = 0;
  for (const item of items) sum += item.price * item.qty;
  return sum;
}

export function discount(sum, coupon) {
  if (sum >= 100) sum = sum * 0.9;
  return coupon ? sum - coupon.value : sum;
}
EOF
cat >> packages/core/src/price.test.js <<'EOF'
import { discount } from './price.js';
console.assert(discount(100, null) === 90);
console.assert(discount(99, null) === 99);
EOF
{ echo "export const RATES = {"; for i in $(seq 1 40); do echo "  r$i: 0.$i,"; done; echo "};"; } > packages/core/src/rates.js
cat > packages/ui/src/Button.js <<'EOF'
import { total, discount } from '../../core/src/price.js';
export const label = (items, coupon) => 'Купить за ' + discount(total(items), coupon);
EOF
cat > packages/ui/src/Badge.js <<'EOF'
export const badge = (text) => '[' + text + ']';
EOF
cat > packages/ui/src/Badge.test.js <<'EOF'
import { badge } from './Badge.js';
console.assert(badge('new') === '[new]');
EOF
printf "# Руководство\n\nКнопка показывает сумму заказа со скидкой.\nСкидка 10%% от 100.\n" > docs/guide.md
{ echo "lockfileVersion: 9"; for i in $(seq 1 260); do echo "  pkg$i: 2.0.$i"; done; } > pnpm-lock.yaml
git add -A
git commit -q -m "feat: скидка, маршруты, кавычки, зависимости"
git log --oneline
`,
      expected: 'две строки лога: новый коммит `feat: …` над `init`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `git log --oneline`:',
        rules: [
          { re: '^[0-9a-f]{7,} feat: ', fail: 'Нет строки с коммитом `feat: …`. Проверь, что выполнился `git commit`.' },
          { re: '^[0-9a-f]{7,} init$', fail: 'Нет строки `init` — вы точно в репозитории из прошлого шага?' },
        ],
        sample: `
e695a6a feat: скидка, маршруты, кавычки, зависимости
5bece77 init
`,
      },
      hints: ['В `printf` двойной `%%` нужен, чтобы вывести один знак `%`.'],
    },
    {
      title: 'Измерим: сколько это «на самом деле»',
      text: 'Git умеет считать изменения тремя способами. `git diff --stat` показывает по файлу (график из плюсов и минусов), `--shortstat` — итог одной строкой, `--numstat` — таблицу «добавлено, удалено, путь» для скриптов. Три точки в `main...big-change` значат «изменения ветки с момента, когда она отделилась от main» — именно их показывает PR на GitHub. Вопрос на проверку: сколько строк из этого человек должен прочитать?',
      commands: String.raw`
git diff --stat main...big-change
git diff --shortstat main...big-change
git diff --numstat main...big-change
`,
      expected: 'таблица на девять файлов и итог: `9 files changed, 347 insertions(+), 233 deletions(-)`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод всех трёх команд:',
        rules: [
          { re: '9 files changed, 347 insertions\\(\\+\\), 233 deletions\\(-\\)', fail: 'Нет итога `9 files changed, 347 insertions(+), 233 deletions(-)`. Числа зависят от файлов шага 2 — проверь, что команды выполнены без изменений.' },
          { re: '^260\\s+200\\s+pnpm-lock\\.yaml$', fail: 'В `--numstat` нет строки для `pnpm-lock.yaml` с 260 и 200. Выполни `git diff --numstat main...big-change` ещё раз.' },
        ],
        sample: `
 apps/web/src/routes.js          |  60 +++---
 docs/guide.md                   |   3 +-
 packages/core/src/price.js      |   5 +
 packages/core/src/price.test.js |   3 +
 packages/core/src/rates.js      |  42 ++++
 packages/ui/src/Badge.js        |   1 +
 packages/ui/src/Badge.test.js   |   2 +
 packages/ui/src/Button.js       |   4 +-
 pnpm-lock.yaml                  | 460 +++++++++++++++++++++++-----------------
 9 files changed, 347 insertions(+), 233 deletions(-)
 9 files changed, 347 insertions(+), 233 deletions(-)
30	30	apps/web/src/routes.js
2	1	docs/guide.md
5	0	packages/core/src/price.js
3	0	packages/core/src/price.test.js
42	0	packages/core/src/rates.js
1	0	packages/ui/src/Badge.js
2	0	packages/ui/src/Badge.test.js
2	2	packages/ui/src/Button.js
260	200	pnpm-lock.yaml
`,
      },
      hints: ['Если вывод не помещается и git открывает постраничный просмотр, выйди клавишей `q` или добавь `--no-pager`: `git --no-pager diff --stat …`.'],
    },
    {
      title: 'Что стоит читать: вопрос',
      text: 'Смотрим на таблицу: 580 «изменённых» строк (347 + 233). Но не всё нужно читать одинаково.',
      check: {
        type: 'question',
        question: 'Сколько из 580 строк нужно читать как новую логику?',
        options: [
          { text: 'Около 60: 460 строк — lock-файл (его создала программа), 60 — механическая замена кавычек (проверяется командой, а не глазами), остальное — настоящие изменения', correct: true, explain: 'Строки считаем так: lock-файл 260 + 200 = 460; routes.js 30 + 30 = 60 (механика); остальное — 580 − 460 − 60 = 60 строк кода, тестов и документации. Именно эти 60 строк определяют поведение. Если смешать всё в одном PR, они потеряются среди 520 «шумовых» строк.' },
          { text: 'Все 580: ревьюер отвечает за каждую строку', explain: 'Ответственность не равна одинаковой глубине чтения. Читать lock-файл построчно бессмысленно, а механическую замену проверяют по рецепту (команде и конфигу).' },
          { text: 'Только 9 — по одной на файл', explain: 'Число файлов не говорит о том, сколько в них смысла: один файл может нести 400 строк логики.' },
          { text: 'Ни одной, раз CI зелёный', explain: 'CI проверяет то, что проверяли в тестах и линтере. Он не знает, правильно ли выбрана граница скидки (≥ 100 или > 100) и что делать при пустом купоне.' },
        ],
      },
    },
    {
      title: 'План разбиения вашим splitPr',
      text: 'Положите решение `splitPr` в скрипт `plan.mjs` (ниже подставлено эталонное). Скрипт берёт `git diff --numstat`, считает лимит 55 строк (в жизни — 200–400; репозиторий игрушечный), считает механической папку `apps/web/` и знает зависимости: `ui` зависит от `core`, а документация — от `ui`. Он печатает план и отдельно называет файлы вне плана.',
      file: { path: 'plan.mjs', code: PLAN_SCRIPT },
      commands: String.raw`
node plan.mjs main big-change 55 apps/web/
`,
      expected: 'три PR: механическое (60 строк), core (50), ui + docs (10); внизу lock-файл как «вне плана».',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node plan.mjs main big-change 55 apps/web/`:',
        rules: [
          { re: '^PR 1 \\(механическое\\): 60 строк, 1 файлов$', fail: 'Первая группа должна быть механической (`apps/web/src/routes.js`, 60 строк). Проверь аргумент `apps/web/` в конце команды.' },
          { re: '^PR 2: 50 строк, 3 файлов$', fail: 'Второй PR должен быть пакетом `core`: 3 файла, 50 строк.' },
          { re: '^PR 3: 10 строк, 4 файлов$', fail: 'Третий PR — `ui` и документация: 4 файла, 10 строк.' },
          { re: 'вне плана \\(создаются командой\\): pnpm-lock\\.yaml', fail: 'Lock-файл должен быть назван «вне плана».' },
        ],
        sample: `
PR 1 (механическое): 60 строк, 1 файлов
   apps/web/src/routes.js
PR 2: 50 строк, 3 файлов
   packages/core/src/price.js
   packages/core/src/price.test.js
   packages/core/src/rates.js
PR 3: 10 строк, 4 файлов
   docs/guide.md
   packages/ui/src/Badge.js
   packages/ui/src/Badge.test.js
   packages/ui/src/Button.js
вне плана (создаются командой): pnpm-lock.yaml
`,
      },
      hints: ['Если `node plan.mjs` пишет ошибку про модули, проверь версию Node (`node --version`, нужна 18+).'],
    },
    {
      title: 'Режем на стопку веток',
      text: 'Каждая часть — своя ветка, **стопкой**: вторая отходит от первой, третья от второй. Тогда каждая следующая видит всё, что уже влито в предыдущие, и в её PR виден только её кусок. Команда `git checkout big-change -- путь` берёт из ветки `big-change` готовые файлы по пути (и кладёт их в индекс), поэтому ничего переписывать не надо. Три коммита — три PR: `part1-format` (только механика), `part2-core`, `part3-ui-docs`.',
      commands: String.raw`
git switch -q main
git switch -q -c part1-format
git checkout big-change -- apps/web
git commit -q -m "style(web): двойные кавычки в маршрутах"
git switch -q -c part2-core
git checkout big-change -- packages/core
git commit -q -m "feat(core): скидка 10% от 100"
git switch -q -c part3-ui-docs
git checkout big-change -- packages/ui docs
git commit -q -m "feat(ui): кнопка со скидкой и Badge"
git log --oneline main..part3-ui-docs
`,
      expected: 'три коммита (от нового к старому): `feat(ui)…`, `feat(core)…`, `style(web)…`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `git log --oneline main..part3-ui-docs`:',
        rules: [
          { re: 'feat\\(ui\\): кнопка со скидкой и Badge', fail: 'Нет третьего коммита `feat(ui)…`.' },
          { re: 'feat\\(core\\): скидка 10% от 100', fail: 'Нет коммита `feat(core)…`.' },
          { re: 'style\\(web\\): двойные кавычки в маршрутах', fail: 'Нет коммита `style(web)…`.' },
        ],
        sample: `
db1d9c9 feat(ui): кнопка со скидкой и Badge
73c8cc5 feat(core): скидка 10% от 100
914de7b style(web): двойные кавычки в маршрутах
`,
      },
      hints: ['Ошибка `pathspec … did not match` значит, что вы не в корне репозитория — перейдите в `review-lab` (`cd review-lab`).'],
    },
    {
      title: 'Проверка: ничего не потеряли, части небольшие',
      text: 'Две проверки. (1) Размер каждой части: `git diff --shortstat А...Б` для соседних веток стопки. (2) Дерево последней ветки против `big-change`: **должно отличаться только тем, чего нет в плане** — lock-файлом. Если бы вы забыли папку, она появилась бы в этом списке.',
      commands: String.raw`
size() { echo "$2: $(git diff --shortstat $1...$2)"; }
size main part1-format
size part1-format part2-core
size part2-core part3-ui-docs
echo "--- чем part3-ui-docs отличается от big-change:"
git diff --stat part3-ui-docs big-change
`,
      expected: 'три строки с размерами и в конце один файл — `pnpm-lock.yaml`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: 'part1-format:\\s+1 file changed, 30 insertions\\(\\+\\), 30 deletions\\(-\\)', fail: 'Первая часть должна быть `1 file changed, 30 insertions(+), 30 deletions(-)`.' },
          { re: 'part2-core:\\s+3 files changed, 50 insertions\\(\\+\\)', fail: 'Вторая часть — 3 файла и 50 вставок. Проверь шаг с `git checkout big-change -- packages/core`.' },
          { re: 'part3-ui-docs:\\s+4 files changed', fail: 'Третья часть — 4 файла (`ui` и документация).' },
          { re: '^ pnpm-lock\\.yaml\\s+\\|', fail: 'В разнице с `big-change` должен остаться только `pnpm-lock.yaml`.' },
        ],
        reject: [{ re: '^ (apps|packages|docs)/', fail: 'Разница содержит исходники: какой-то путь не попал ни в одну часть. Сравни со списком шага 5.' }],
        sample: `
part1-format:  1 file changed, 30 insertions(+), 30 deletions(-)
part2-core:  3 files changed, 50 insertions(+)
part3-ui-docs:  4 files changed, 7 insertions(+), 3 deletions(-)
--- чем part3-ui-docs отличается от big-change:
 pnpm-lock.yaml | 460 ++++++++++++++++++++++++++++++++-------------------------
 1 file changed, 260 insertions(+), 200 deletions(-)
`,
      },
      hints: ['Команда `size` — функция оболочки: она живёт, пока открыт этот терминал. Если вывод пустой, проверь, что ветки созданы на прошлом шаге (`git branch`).'],
    },
    {
      title: 'CODEOWNERS и проверка своим скриптом',
      text: 'Файл `.github/CODEOWNERS` называет владельцев путей. Мы записываем его в репозиторий и проверяем **своим** `ownersFor` скриптом `owners.mjs`: сколько файлов остались без владельца. Это та проверка, которую GitHub сам не делает: файл без владельца просто никому не назначат. В первом черновике нарочно нет общего правила `*`.',
      file: { path: '.github/CODEOWNERS', code: String.raw`# Порядок важен: последнее подходящее правило побеждает.
/packages/core/   @anna @boris
/packages/ui/     @carol
/apps/web/        @web-team
*.md              @docs-team
/pnpm-lock.yaml
` },
      commands: String.raw`
cat > owners.mjs <<'EOF'
${OWNERS_SCRIPT}
EOF
node owners.mjs --unowned
`,
      expected: 'в списке без владельца: `package.json` и `pnpm-lock.yaml` (команда `git ls-files` показывает только файлы под git, поэтому сам CODEOWNERS и скрипты, которые мы не добавляли, в списке не появятся).',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node owners.mjs --unowned`:',
        rules: [
          { re: 'без владельца: \\d+ из \\d+', fail: 'Нет итоговой строки `без владельца: N из M`.' },
          { re: '^\\s+package\\.json$', fail: '`package.json` должен быть без владельца: общего правила `*` ещё нет.' },
          { re: '^\\s+pnpm-lock\\.yaml$', fail: '`pnpm-lock.yaml` должен быть без владельца (последнее правило пустое).' },
        ],
        sample: `
без владельца: 2 из 10
  package.json
  pnpm-lock.yaml
`,
      },
      hints: ['Если вместо списка вы видите ошибку `ENOENT`, проверьте, что файл лежит в `.github/CODEOWNERS` (с точкой в имени папки).'],
    },
    {
      title: 'Закрываем дыру и спрашиваем: кого звать',
      text: 'Добавляем **первой строкой** общее правило `* @lead`: оно подходит всем файлам, но все остальные правила ниже его перебивают. Lock-файл остаётся без владельца осознанно: его последнее правило пустое. Затем для каждой части стопки узнаём, чьё ревью потребуется. `git diff --name-only А..Б` печатает только пути изменённых файлов, `--need` собирает владельцев.',
      commands: String.raw`
{ echo '* @lead'; cat .github/CODEOWNERS; } > CODEOWNERS.new && mv CODEOWNERS.new .github/CODEOWNERS
node owners.mjs --unowned
need() { echo "$2: $(git diff --name-only $1..$2 | node owners.mjs --need)"; }
need main part1-format
need part1-format part2-core
need part2-core part3-ui-docs
`,
      expected: 'без владельца остался один файл; для частей — `@web-team`, `@anna @boris`, `@carol @docs-team`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: 'без владельца: 1 из \\d+', fail: 'Должен остаться один файл без владельца — `pnpm-lock.yaml`.' },
          { re: 'part1-format: @web-team$', fail: 'Для `part1-format` ждём `@web-team`.' },
          { re: 'part2-core: @anna @boris$', fail: 'Для `part2-core` ждём `@anna @boris`.' },
          { re: 'part3-ui-docs: @carol @docs-team$', fail: 'Для `part3-ui-docs` ждём `@carol @docs-team`.' },
        ],
        sample: `
без владельца: 1 из 10
  pnpm-lock.yaml
part1-format: @web-team
part2-core: @anna @boris
part3-ui-docs: @carol @docs-team
`,
      },
      hints: ['Правило `* @lead` нужно ставить **первым**: если поставить его последним, оно перебьёт всех и владельцем всего станет `@lead`.'],
    },
    {
      title: 'git blame без коммита форматирования',
      text: 'Коммит `style(web)…` переписал 30 строк, и теперь `git blame` называет «автором» этих строк его. В 24/03 мы советовали `.git-blame-ignore-revs`, но не проверяли. Проверяем. Сначала смотрим, кого `blame` называет автором первых двух строк (ключ `--porcelain` печатает машинный формат; нам нужна строка `summary` — заголовок коммита).',
      commands: String.raw`
git switch -q part3-ui-docs
git blame -L 1,2 --porcelain apps/web/src/routes.js | grep '^summary'
`,
      expected: 'одна строка `summary style(web): двойные кавычки в маршрутах` (формат `--porcelain` печатает заголовок коммита один раз, даже если он относится к двум строкам).',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: '^summary style\\(web\\): двойные кавычки в маршрутах$', fail: 'Ждём, что автором строк назван коммит форматирования.' }],
        sample: `
summary style(web): двойные кавычки в маршрутах
`,
      },
    },
    {
      title: 'Подключаем .git-blame-ignore-revs',
      text: 'Записываем в файл `.git-blame-ignore-revs` полный хеш коммита форматирования (по одному на строку; строки с `#` — комментарии) и говорим git, что это файл с игнорируемыми коммитами: `git config blame.ignoreRevsFile`. Потом тот же `blame`.',
      commands: String.raw`
{ echo "# форматирование маршрутов"; git rev-parse part1-format; } > .git-blame-ignore-revs
git config blame.ignoreRevsFile .git-blame-ignore-revs
git config --get blame.ignoreRevsFile
git --version
git blame -L 1,2 --porcelain apps/web/src/routes.js | grep '^summary'
`,
      expected: 'версия git, и теперь строки приписаны коммиту `init`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: '^git version \\d+\\.\\d+', fail: 'Нет строки `git version …` — вставь вывод целиком.' },
          { re: '^summary init$', fail: 'Теперь автором строк должен быть коммит `init`. Проверь, что файл содержит хеш коммита `part1-format` и что команда `git config blame.ignoreRevsFile …` выполнилась.' },
        ],
        reject: [{ re: '^summary style\\(web\\)', fail: 'Строки всё ещё приписаны коммиту форматирования: `git config --get blame.ignoreRevsFile` должен вернуть путь к файлу.' }],
        sample: `
.git-blame-ignore-revs
git version 2.50.1 (Apple Git-155)
summary init
`,
      },
      hints: ['Хеш в файле должен быть полным (40 символов): `git rev-parse` печатает именно такой.'],
    },
    {
      title: 'Что мы НЕ проверили',
      text: 'Всё выше работало на вашем компьютере, без сервера.',
      check: {
        type: 'question',
        question: 'Что из перечисленного эта лаба проверить не могла?',
        options: [
          { text: 'Что GitHub сам запросит ревью у владельцев из CODEOWNERS, не даст слить без одобрения и подхватит .git-blame-ignore-revs в веб-интерфейсе', correct: true, explain: 'Это возможности сервера: запрос ревью по CODEOWNERS, защита ветки («Require review from Code Owners», обязательные проверки CI) и показ blame в веб-интерфейсе. Локально мы проверили только свои скрипты, git blame и разрезание веток. Правила защиты настраиваются в репозитории на GitHub (или GitLab); как именно разбирает шаблоны его собственная реализация CODEOWNERS, мы не проверяли — поэтому в примерах мы держались подмножества, одинакового с .gitignore.' },
          { text: 'Что git diff --shortstat считает строки', explain: 'Это мы только что запускали и видели числа.' },
          { text: 'Что git checkout ветка -- путь переносит файлы между ветками', explain: 'Это проверено на шаге с разрезанием: последняя ветка отличается от big-change только lock-файлом.' },
          { text: 'Что git blame может пропускать коммиты из файла', explain: 'Это проверено на двух последних шагах: до подключения файла автором строк был коммит форматирования, после — init.' },
        ],
      },
    },
  ],
  cleanup: String.raw`cd .. && rm -rf review-lab`,
});
