import { exercise, lab, quiz } from '../../src/data/types';

// Общие помощники для planRelease и createRegistry. Через String.raw. Внутрь нельзя: обратные кавычки и ${.

const VERSION_HELPERS = String.raw`
// ---- ГОТОВО, менять не нужно ----
// parseVer('1.4.0-beta.2') → { major: 1, minor: 4, patch: 0, pre: 'beta.2' } (pre — null у обычной версии).
// Не версия ('v1', '1.0') — ошибка 'Invalid version: …'.
function parseVer(v) {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(v);
  if (!m) throw new Error('Invalid version: ' + v);
  return { major: +m[1], minor: +m[2], patch: +m[3], pre: m[4] || null };
}

// cmpVer(a, b): -1, 0 или 1 — как сравнивает semver. Числа сравниваются числами (1.10.0 > 1.9.0),
// 1.0.0-beta.1 < 1.0.0 (пререлиз «раньше» обычной версии), beta.2 < beta.10.
function cmpVer(a, b) {
  const x = parseVer(a);
  const y = parseVer(b);
  for (const k of ['major', 'minor', 'patch']) {
    if (x[k] !== y[k]) return x[k] < y[k] ? -1 : 1;
  }
  if (x.pre === y.pre) return 0;
  if (x.pre === null) return 1;
  if (y.pre === null) return -1;
  const p = x.pre.split('.');
  const q = y.pre.split('.');
  for (let i = 0; i < Math.max(p.length, q.length); i++) {
    if (p[i] === undefined) return -1;
    if (q[i] === undefined) return 1;
    const pn = /^\d+$/.test(p[i]);
    const qn = /^\d+$/.test(q[i]);
    if (pn && qn) {
      if (+p[i] !== +q[i]) return +p[i] < +q[i] ? -1 : 1;
    } else if (pn) return -1;
    else if (qn) return 1;
    else if (p[i] !== q[i]) return p[i] < q[i] ? -1 : 1;
  }
  return 0;
}

// satisfiesRange(range, version) — подходит ли версия под диапазон. Понимает: '*', '>=1.2.0', '^1.2.0', '~1.2.0',
// точную '1.2.0'. Версия-пререлиз подходит только под точную запись самой себя (как в npm).
function satisfiesRange(range, version) {
  const v = parseVer(version);
  if (v.pre !== null) return range === version;
  if (range === '*') return true;
  if (range.startsWith('>=')) return cmpVer(version, range.slice(2)) >= 0;
  const op = range[0];
  if (op === '^' || op === '~') {
    const r = parseVer(range.slice(1));
    if (cmpVer(version, range.slice(1)) < 0) return false;
    if (op === '~') return v.major === r.major && v.minor === r.minor;
    if (r.major > 0) return v.major === r.major;
    if (r.minor > 0) return v.major === 0 && v.minor === r.minor;
    return v.major === 0 && v.minor === 0 && v.patch === r.patch;
  }
  return cmpVer(version, range) === 0;
}

// bumpVersion('1.2.3', 'minor') → '1.3.0'. type: 'patch' | 'minor' | 'major'. Только для обычных версий.
function bumpVersion(version, type) {
  const v = parseVer(version);
  if (type === 'major') return (v.major + 1) + '.0.0';
  if (type === 'minor') return v.major + '.' + (v.minor + 1) + '.0';
  if (type === 'patch') return v.major + '.' + v.minor + '.' + (v.patch + 1);
  throw new Error('Unknown bump: ' + type);
}
// ---- конец готового ----
`;

// ---------------------------------------------------------------------------
// 1. parseChangeset (J)
// ---------------------------------------------------------------------------

export const parseChangesetExercise = exercise({
  id: 'packages-parse-changeset',
  title: 'parseChangeset: разобрать файл-намерение',
  level: 'J',
  starter: String.raw`
// parseChangeset(text) — разбирает файл из папки .changeset (changesets). Пример файла:
//
//   ---
//   "@acme/utils": minor
//   "@acme/ui": patch
//   ---
//
//   Добавили formatMoney, поправили отступ у кнопки.
//
// Структура: строка '---', затем строки «"имя пакета": тип правки», затем снова '---', затем описание (текст
// для CHANGELOG) в свободной форме.
// Возвращает { releases: [{ name: '@acme/utils', bump: 'minor' }, ...], summary: 'Добавили formatMoney, ...' }
//   releases — в том порядке, в каком строки идут в файле; summary — всё после второй '---', без пробелов и
//   пустых строк по краям (внутри абзацев переводы строк остаются).
// Правила:
//   - имя пакета может быть в двойных кавычках, в одинарных или без них; вокруг ':' могут быть пробелы;
//   - пустые строки между строками пакетов игнорируются; строки могут оканчиваться на \r (файл из Windows);
//   - тип правки — только 'patch', 'minor' или 'major', иначе throw new Error('Invalid bump "huge" for @acme/utils');
//   - один пакет дважды — throw new Error('Duplicate package: @acme/utils');
//   - файл не начинается со строки '---' — throw new Error('Missing frontmatter');
//   - вторая '---' не найдена — throw new Error('Unclosed frontmatter');
//   - строка, которая не похожа на «имя: тип» — throw new Error('Invalid line: <строка>');
//   - «пустой» changeset (между '---' ничего нет) — это нормально: releases: [].
function parseChangeset(text) {
  return { releases: [], summary: '' };
}
`,
  solution: String.raw`
function parseChangeset(text) {
  const lines = text.split(/\r?\n/);
  if (lines[0].trim() !== '---') throw new Error('Missing frontmatter');
  let end = -1;
  for (let i = 1; i < lines.length; i++) {
    if (lines[i].trim() === '---') {
      end = i;
      break;
    }
  }
  if (end === -1) throw new Error('Unclosed frontmatter');

  const releases = [];
  const seen = new Set();
  for (const raw of lines.slice(1, end)) {
    const line = raw.trim();
    if (line === '') continue;
    const m = /^(?:"([^"]+)"|'([^']+)'|([^\s:"']+))\s*:\s*(\S+)$/.exec(line);
    if (!m) throw new Error('Invalid line: ' + line);
    const name = m[1] || m[2] || m[3];
    const bump = m[4];
    if (!['patch', 'minor', 'major'].includes(bump)) throw new Error('Invalid bump "' + bump + '" for ' + name);
    if (seen.has(name)) throw new Error('Duplicate package: ' + name);
    seen.add(name);
    releases.push({ name, bump });
  }
  return { releases, summary: lines.slice(end + 1).join('\n').trim() };
}
`,
  tests: String.raw`
const FILE = '---\n"@acme/utils": minor\n"@acme/ui": patch\n---\n\nДобавили formatMoney.\n';

it('читает пакеты и типы правок по порядку, отделяет описание', () => {
  expect(parseChangeset(FILE)).toEqual({
    releases: [
      { name: '@acme/utils', bump: 'minor' },
      { name: '@acme/ui', bump: 'patch' },
    ],
    summary: 'Добавили formatMoney.',
  });
});

it('кавычки двойные, одинарные или без них; пробелы вокруг двоеточия', () => {
  const t = "---\n'a': major\nb:minor\n\"c\" :  patch\n---\nтекст";
  expect(parseChangeset(t).releases).toEqual([
    { name: 'a', bump: 'major' },
    { name: 'b', bump: 'minor' },
    { name: 'c', bump: 'patch' },
  ]);
});

it('пустые строки между пакетами и переводы строк Windows не мешают', () => {
  const t = '---\r\n"a": patch\r\n\r\n"b": minor\r\n---\r\n\r\nописание\r\n';
  const r = parseChangeset(t);
  expect(r.releases.map((x) => x.name)).toEqual(['a', 'b']);
  expect(r.summary).toBe('описание');
});

it('в описании остаются абзацы и строки, лишь края обрезаются', () => {
  const t = '---\n"a": patch\n---\n\n  Первая строка\n\nВторая с --- внутри текста\n\n';
  expect(parseChangeset(t).summary).toBe('Первая строка\n\nВторая с --- внутри текста');
});

it('пустой changeset: пакетов нет, описание может быть', () => {
  expect(parseChangeset('---\n---\n')).toEqual({ releases: [], summary: '' });
  expect(parseChangeset('---\n---\n\nТолько документация\n')).toEqual({ releases: [], summary: 'Только документация' });
});

it('описания может не быть совсем', () => {
  expect(parseChangeset('---\n"a": patch\n---')).toEqual({ releases: [{ name: 'a', bump: 'patch' }], summary: '' });
});

it('неизвестный тип правки — ошибка с пакетом', () => {
  expect(() => parseChangeset('---\n"@acme/utils": huge\n---\nx')).toThrow('Invalid bump "huge" for @acme/utils');
  expect(() => parseChangeset('---\n"a": none\n---\nx')).toThrow('Invalid bump "none" for a');
});

it('один пакет дважды — ошибка', () => {
  expect(() => parseChangeset('---\n"a": patch\n"a": minor\n---\nx')).toThrow('Duplicate package: a');
});

it('нет начальной --- или нет закрывающей', () => {
  expect(() => parseChangeset('"a": patch\n---\nx')).toThrow('Missing frontmatter');
  expect(() => parseChangeset('')).toThrow('Missing frontmatter');
  expect(() => parseChangeset('---\n"a": patch\nx')).toThrow('Unclosed frontmatter');
});

it('строка без двоеточия — ошибка с этой строкой', () => {
  expect(() => parseChangeset('---\n"a" patch\n---\nx')).toThrow('Invalid line: "a" patch');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'В changesets разработчик вместе с кодом кладёт в репозиторий маленький файл: «какие пакеты менялись, насколько сильно, что написать в CHANGELOG». Инструмент потом читает все такие файлы и считает новые версии. Разбор этого файла — первый шаг любого релизного скрипта.' },
      { title: 'Найдите границы', text: 'Файл состоит из трёх частей: первая строка `---`, строки с пакетами, вторая `---`, затем описание. Разбейте текст на строки (`split(/\\r?\\n/)`, чтобы пережить Windows) и найдите индекс второй `---`.', code: "const lines = text.split(/\\r?\\n/);\nif (lines[0].trim() !== '---') throw new Error('Missing frontmatter');" },
      { title: 'Разберите строку пакета', text: 'Регулярка читает три варианта имени (в двойных кавычках, одинарных, без кавычек), затем `:` и слово — тип правки. Имя пакета вроде `@acme/utils` содержит `@` и `/`, но не содержит пробелов, двоеточий и кавычек.', code: "const m = /^(?:\"([^\"]+)\"|'([^']+)'|([^\\s:\"']+))\\s*:\\s*(\\S+)$/.exec(line);" },
      { title: 'Проверки', text: 'Тип должен быть из трёх допустимых, пакет не должен повторяться. Описание — всё после второй `---`, склеенное обратно через `\\n` и обрезанное по краям.' },
    ],
    mistakes: [
      'Делить файл по `---` целиком: в описании тоже может встретиться `---`, и оно потеряется. Берите только вторую `---`.',
      'Забыть про `\\r` в конце строк файла из Windows: тип правки превратится в `minor\\r` и не пройдёт проверку.',
      'Не убрать кавычки из имени: пакет `"@acme/utils"` и `@acme/utils` — разные строки при поиске.',
      'Считать пустой changeset ошибкой: он нужен в CI, чтобы сказать «в этой правке релиз не требуется».',
    ],
  },
  hints: [
    'Разбейте на строки и найдите индекс второй строки `---` циклом. Всё между ними — пакеты, всё после — описание.',
    'Для строки пакета удобна одна регулярка с тремя вариантами имени и группой для типа.',
    'Допустимые типы храните массивом `["patch", "minor", "major"]` и проверяйте `includes`; для повторов заведите `Set`.',
  ],
});

// ---------------------------------------------------------------------------
// 2. planRelease (M)
// ---------------------------------------------------------------------------

const PLAN_RELEASE = String.raw`
function planRelease(packages, changesets) {
  const FIELDS = ['dependencies', 'optionalDependencies', 'peerDependencies'];
  const RANK = { patch: 1, minor: 2, major: 3 };
  const byName = new Map(packages.map((p) => [p.name, p]));

  // Версия dep.version → next: подходит ли она под запись spec в package.json потребителя.
  function fits(spec, oldVersion, next) {
    if (spec.startsWith('workspace:')) {
      const rest = spec.slice('workspace:'.length);
      if (rest === '*') return false;
      spec = rest === '^' || rest === '~' ? rest + oldVersion : rest;
    }
    return satisfiesRange(spec, next);
  }

  const planned = new Map();
  for (const cs of changesets) {
    for (const r of cs.releases) {
      if (!byName.has(r.name)) throw new Error('Unknown package: ' + r.name);
      if (byName.get(r.name).private) continue;
      const cur = planned.get(r.name);
      if (cur === undefined || RANK[r.bump] > RANK[cur]) planned.set(r.name, r.bump);
    }
  }

  const queue = [...planned.keys()];
  while (queue.length > 0) {
    const name = queue.shift();
    const dep = byName.get(name);
    const next = bumpVersion(dep.version, planned.get(name));
    for (const user of packages) {
      if (user.private || planned.has(user.name)) continue;
      for (const field of FIELDS) {
        const spec = (user[field] || {})[name];
        if (spec !== undefined && !fits(spec, dep.version, next)) {
          planned.set(user.name, 'patch');
          queue.push(user.name);
          break;
        }
      }
    }
  }

  return [...planned]
    .map(([name, bump]) => {
      const from = byName.get(name).version;
      return { name, from, to: bumpVersion(from, bump), bump };
    })
    .sort((a, b) => (a.name < b.name ? -1 : 1));
}
`;

export const planReleaseExercise = exercise({
  id: 'packages-plan-release',
  title: 'planRelease: какие пакеты получат какие версии',
  level: 'M',
  starter: String.raw`${VERSION_HELPERS}
// planRelease(packages, changesets) — план релиза монорепозитория, как у changesets.
//   packages   — [{ name, version, private?, dependencies?, optionalDependencies?, peerDependencies?, devDependencies? }]
//                зависимости — объекты «имя пакета → запись»: '^1.2.0', '~1.2.0', '1.2.0', '*', '>=1.0.0',
//                'workspace:*', 'workspace:^', 'workspace:~'
//   changesets — [{ releases: [{ name, bump }] }] — разобранные файлы-намерения (bump: 'patch' | 'minor' | 'major')
// Возвращает массив { name, from, to, bump } только для тех пакетов, чья версия меняется, по алфавиту имени.
//
// Шаг 1. Прямые правки. Если один пакет упомянут в нескольких changeset — побеждает самый сильный bump
//   (major > minor > patch). Имени нет среди packages — throw new Error('Unknown package: имя').
// Шаг 2. Каскад. Если у пакета X новая версия НЕ подходит под запись о X в package.json потребителя U,
//   то U нужно выпустить заново: U получает 'patch' (если у него уже есть правка — оставляем её). А раз версия U
//   изменилась, те же проверки нужны для потребителей U, и так далее.
//   - подходит ли версия, решает satisfiesRange(запись, новаяВерсия) — функция готова выше;
//   - 'workspace:*' при публикации превращается в ТОЧНУЮ версию X, поэтому новая версия не подходит никогда;
//   - 'workspace:^' и 'workspace:~' работают как '^' и '~', построенные от ТЕКУЩЕЙ версии X: для X 1.2.0 это '^1.2.0';
//   - 'workspace:' + диапазон — как этот диапазон без приставки;
//   - зависимости учитываются из dependencies, optionalDependencies, peerDependencies; devDependencies — НЕ вызывают
//     каскад (они не попадают к пользователям пакета);
//   - пакеты с private: true не публикуются, поэтому версию не получают вообще: ни каскадом, ни по своей правке в
//     changeset (имя такого пакета в changeset не ошибка — правка просто игнорируется).
// Версию после правки даёт bumpVersion(версия, bump) — тоже готова выше. Входные данные не менять.
function planRelease(packages, changesets) {
  return [];
}
`,
  solution: String.raw`${VERSION_HELPERS}
${PLAN_RELEASE}`,
  tests: String.raw`
const pk = (name, version, deps = {}, extra = {}) => ({ name, version, dependencies: deps, ...extra });
const cs = (...releases) => ({ releases: releases.map(([name, bump]) => ({ name, bump })) });
const brief = (plan) => plan.map((x) => x.name + ' ' + x.from + '→' + x.to + ' ' + x.bump);

it('одна правка: minor поднимает версию пакета', () => {
  const plan = planRelease([pk('utils', '1.2.0')], [cs(['utils', 'minor'])]);
  expect(plan).toEqual([{ name: 'utils', from: '1.2.0', to: '1.3.0', bump: 'minor' }]);
});

it('major и patch считаются правильно', () => {
  expect(brief(planRelease([pk('a', '1.2.3')], [cs(['a', 'major'])]))).toEqual(['a 1.2.3→2.0.0 major']);
  expect(brief(planRelease([pk('a', '1.2.3')], [cs(['a', 'patch'])]))).toEqual(['a 1.2.3→1.2.4 patch']);
});

it('несколько changeset на один пакет: побеждает самый сильный', () => {
  const plan = planRelease([pk('a', '1.0.0')], [cs(['a', 'patch']), cs(['a', 'minor']), cs(['a', 'patch'])]);
  expect(brief(plan)).toEqual(['a 1.0.0→1.1.0 minor']);
});

it('workspace:^ — minor соседа укладывается в диапазон, потребитель не трогается', () => {
  const plan = planRelease([pk('utils', '1.2.0'), pk('ui', '2.0.0', { utils: 'workspace:^' })], [cs(['utils', 'minor'])]);
  expect(brief(plan)).toEqual(['utils 1.2.0→1.3.0 minor']);
});

it('workspace:^ — major соседа выходит из диапазона, потребитель получает patch', () => {
  const plan = planRelease([pk('utils', '1.2.0'), pk('ui', '2.0.0', { utils: 'workspace:^' })], [cs(['utils', 'major'])]);
  expect(brief(plan)).toEqual(['ui 2.0.0→2.0.1 patch', 'utils 1.2.0→2.0.0 major']);
});

it('workspace:* всегда поднимает потребителя (в архиве будет точная версия)', () => {
  const plan = planRelease([pk('utils', '1.2.0'), pk('ui', '2.0.0', { utils: 'workspace:*' })], [cs(['utils', 'patch'])]);
  expect(brief(plan)).toEqual(['ui 2.0.0→2.0.1 patch', 'utils 1.2.0→1.2.1 patch']);
});

it('workspace:~: patch укладывается, minor — нет', () => {
  const pkgs = [pk('utils', '1.2.0'), pk('ui', '2.0.0', { utils: 'workspace:~' })];
  expect(brief(planRelease(pkgs, [cs(['utils', 'patch'])]))).toEqual(['utils 1.2.0→1.2.1 patch']);
  expect(brief(planRelease(pkgs, [cs(['utils', 'minor'])]))).toEqual(['ui 2.0.0→2.0.1 patch', 'utils 1.2.0→1.3.0 minor']);
});

it('обычные записи работают так же: ^1.2.0, ~1.2.0, точная 1.2.0, *', () => {
  const mk = (spec) => [pk('utils', '1.2.0'), pk('ui', '2.0.0', { utils: spec })];
  const names = (spec, bump) => planRelease(mk(spec), [cs(['utils', bump])]).map((x) => x.name);
  expect(names('^1.2.0', 'minor')).toEqual(['utils']);
  expect(names('^1.2.0', 'major')).toEqual(['ui', 'utils']);
  expect(names('~1.2.0', 'minor')).toEqual(['ui', 'utils']);
  expect(names('1.2.0', 'patch')).toEqual(['ui', 'utils']);
  expect(names('*', 'major')).toEqual(['utils']);
  expect(names('>=1.0.0', 'major')).toEqual(['utils']);
});

it('для 0.x каретка строже: minor выходит из ^0.2.0', () => {
  const pkgs = [pk('core', '0.2.0'), pk('app', '1.0.0', { core: '^0.2.0' })];
  expect(brief(planRelease(pkgs, [cs(['core', 'patch'])]))).toEqual(['core 0.2.0→0.2.1 patch']);
  expect(brief(planRelease(pkgs, [cs(['core', 'minor'])]))).toEqual(['app 1.0.0→1.0.1 patch', 'core 0.2.0→0.3.0 minor']);
});

it('каскад идёт дальше, только если новая версия потребителя не подходит его потребителю', () => {
  const pkgs = [
    pk('utils', '1.2.0'),
    pk('ui', '2.0.0', { utils: 'workspace:^' }),
    pk('web', '3.0.0', { ui: 'workspace:^' }),
    pk('docs', '1.0.0', { ui: 'workspace:*' }),
  ];
  // ui → 2.0.1 подходит под ^2.0.0 у web, но не под точную версию у docs
  expect(brief(planRelease(pkgs, [cs(['utils', 'major'])]))).toEqual([
    'docs 1.0.0→1.0.1 patch',
    'ui 2.0.0→2.0.1 patch',
    'utils 1.2.0→2.0.0 major',
  ]);
});

it('цепочка из workspace:* поднимается до самого верха', () => {
  const pkgs = [
    pk('a', '1.0.0'),
    pk('b', '1.0.0', { a: 'workspace:*' }),
    pk('c', '1.0.0', { b: 'workspace:*' }),
  ];
  expect(brief(planRelease(pkgs, [cs(['a', 'patch'])]))).toEqual(['a 1.0.0→1.0.1 patch', 'b 1.0.0→1.0.1 patch', 'c 1.0.0→1.0.1 patch']);
});

it('каскадный patch не понижает собственную правку потребителя', () => {
  const pkgs = [pk('utils', '1.0.0'), pk('ui', '1.0.0', { utils: 'workspace:*' })];
  const plan = planRelease(pkgs, [cs(['utils', 'patch'], ['ui', 'minor'])]);
  expect(brief(plan)).toEqual(['ui 1.0.0→1.1.0 minor', 'utils 1.0.0→1.0.1 patch']);
});

it('devDependencies каскад не вызывают, optional и peer — вызывают', () => {
  const pkgs = [
    pk('core', '1.0.0'),
    pk('dev', '1.0.0', {}, { devDependencies: { core: 'workspace:*' } }),
    pk('opt', '1.0.0', {}, { optionalDependencies: { core: 'workspace:*' } }),
    pk('peer', '1.0.0', {}, { peerDependencies: { core: 'workspace:*' } }),
  ];
  expect(planRelease(pkgs, [cs(['core', 'patch'])]).map((x) => x.name)).toEqual(['core', 'opt', 'peer']);
});

it('private-пакеты не получают версию: ни каскадом, ни по своей правке', () => {
  const pkgs = [pk('utils', '1.0.0'), pk('web', '0.0.1', { utils: 'workspace:*' }, { private: true })];
  expect(brief(planRelease(pkgs, [cs(['utils', 'patch'])]))).toEqual(['utils 1.0.0→1.0.1 patch']);
  expect(planRelease(pkgs, [cs(['web', 'minor'])])).toEqual([]);
});

it('private-пакет не передаёт каскад дальше: через него цепочка не идёт', () => {
  const pkgs = [
    pk('core', '1.0.0'),
    pk('mid', '1.0.0', { core: 'workspace:*' }, { private: true }),
    pk('top', '1.0.0', { mid: 'workspace:*' }),
  ];
  expect(brief(planRelease(pkgs, [cs(['core', 'major'])]))).toEqual(['core 1.0.0→2.0.0 major']);
});

it('внешние зависимости игнорируются; пустой список — пустой план', () => {
  const pkgs = [pk('ui', '1.0.0', { react: '^18.0.0' })];
  expect(planRelease(pkgs, [])).toEqual([]);
  expect(planRelease(pkgs, [cs()])).toEqual([]);
  expect(brief(planRelease(pkgs, [cs(['ui', 'patch'])]))).toEqual(['ui 1.0.0→1.0.1 patch']);
});

it('неизвестный пакет в changeset — ошибка', () => {
  expect(() => planRelease([pk('a', '1.0.0')], [cs(['b', 'patch'])])).toThrow('Unknown package: b');
});

it('результат отсортирован по имени, вход не меняется, циклы не вешают', () => {
  const pkgs = [
    pk('z', '1.0.0', { a: 'workspace:*' }),
    pk('a', '1.0.0', { z: 'workspace:*' }),
    pk('m', '1.0.0', { a: 'workspace:*' }),
  ];
  const copy = JSON.stringify(pkgs);
  expect(planRelease(pkgs, [cs(['a', 'patch'])]).map((x) => x.name)).toEqual(['a', 'm', 'z']);
  expect(JSON.stringify(pkgs)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Когда в монорепо десяток пакетов, никто не помнит, кому какую версию поднимать. Changesets решает это так: люди пишут, **что изменили**, а инструмент сам считает, **какие версии выпустить**. Здесь вы повторяете его расчёт — тот, что показывает `npx changeset status`.' },
      { title: 'Прямые правки', text: 'Пройдите по всем `changesets` и всем `releases`. Для каждого пакета запомните самый сильный `bump`: удобно хранить ранг (`patch` = 1, `minor` = 2, `major` = 3) и заменять запись, только если новый ранг больше.', code: "if (cur === undefined || RANK[r.bump] > RANK[cur]) planned.set(r.name, r.bump);" },
      { title: 'Подходит ли новая версия', text: 'Для каждого потребителя проверьте запись о поднятом пакете. `workspace:*` — всегда «не подходит» (в архиве будет точная версия). `workspace:^` и `workspace:~` превращаются в `^1.2.0` и `~1.2.0` от **текущей** версии соседа. Дальше готовая `satisfiesRange`.', code: "if (rest === '*') return false;\nspec = rest === '^' || rest === '~' ? rest + oldVersion : rest;\nreturn satisfiesRange(spec, next);" },
      { title: 'Каскад — очередью', text: 'Если запись не подходит, потребитель получает `patch` и сам встаёт в очередь: ведь его версия тоже изменилась, и его потребители проверяются так же. Уже запланированных не трогаем, `private` пропускаем (их не публикуют, версия им не нужна) — это же защищает от зацикливания.' },
      { title: 'Собрать ответ', text: 'Для каждой записи плана посчитайте новую версию `bumpVersion` и отсортируйте по имени.' },
    ],
    mistakes: [
      'Поднимать всех потребителей подряд: правка `minor` в соседа с `workspace:^` потребителя не трогает.',
      'Забыть каскад второго уровня: `ui` поднялся — проверьте и тех, кто зависит от `ui`.',
      'Считать `workspace:^` как `^` от **новой** версии: тогда запись всегда «подходит» самой себе, и major не заметен.',
      'Затереть `minor` потребителя каскадным `patch`: у уже запланированного пакета правка остаётся как есть.',
    ],
  },
  hints: [
    'Сначала соберите `planned = new Map()` из changeset-ов, и только потом запускайте каскад — иначе порядок changeset-ов повлияет на результат.',
    'Каскад — очередь: достали пакет, посчитали его новую версию, перебрали всех потребителей в трёх полях.',
    '`workspace:*` — «не подходит» всегда; `workspace:^`/`~` склейте с текущей версией соседа и отдайте в `satisfiesRange`.',
  ],
});

// ---------------------------------------------------------------------------
// 3. createRegistry (S)
// ---------------------------------------------------------------------------

const CREATE_REGISTRY = String.raw`
function createRegistry(options = {}) {
  const store = Object.create(null);

  const auth = (opts) => {
    if (options.tokens && !options.tokens.includes(opts.token)) throw new Error('Unauthorized');
  };
  const checkTag = (tag) => {
    if (/^[\^~<>=v]*\d+(\.(\d+|[xX*]))*$/.test(tag) || /^[*xX]$/.test(tag)) throw new Error('Invalid tag: ' + tag);
  };
  const stableDesc = (e) =>
    [...e.versions.keys()].filter((v) => parseVer(v).pre === null).sort(cmpVer).reverse();
  const need = (name) => {
    if (!store[name]) throw new Error('Not found: ' + name);
    return store[name];
  };

  function publish(pkg, opts = {}) {
    auth(opts);
    const v = parseVer(pkg.version);
    const e = store[pkg.name] || { versions: new Map(), tags: Object.create(null), burned: new Set() };
    if (e.versions.has(pkg.version)) throw new Error('Cannot publish over existing version ' + pkg.version);
    if (e.burned.has(pkg.version)) throw new Error('Version ' + pkg.version + ' was unpublished and cannot be reused');
    let tag = opts.tag;
    if (tag === undefined) {
      if (v.pre !== null) throw new Error('Prerelease ' + pkg.version + ' needs an explicit tag');
      const higher = stableDesc(e).find((x) => cmpVer(x, pkg.version) > 0);
      if (higher) throw new Error('Cannot apply "latest" to ' + pkg.version + ': ' + higher + ' is higher, pass a tag');
      tag = 'latest';
    } else {
      checkTag(tag);
    }
    e.versions.set(pkg.version, { name: pkg.name, version: pkg.version, dependencies: { ...(pkg.dependencies || {}) } });
    e.tags[tag] = pkg.version;
    store[pkg.name] = e;
    return { name: pkg.name, version: pkg.version, tag };
  }

  function unpublish(name, version, opts = {}) {
    auth(opts);
    const e = store[name];
    if (!e || !e.versions.has(version)) throw new Error('No such version: ' + name + '@' + version);
    const wasLatest = e.tags.latest === version;
    e.versions.delete(version);
    e.burned.add(version);
    for (const t of Object.keys(e.tags)) if (e.tags[t] === version) delete e.tags[t];
    if (wasLatest) {
      const rest = stableDesc(e);
      if (rest.length > 0) e.tags.latest = rest[0];
    }
  }

  function tag(name, version, tagName, opts = {}) {
    auth(opts);
    checkTag(tagName);
    const e = store[name];
    if (!e || !e.versions.has(version)) throw new Error('No such version: ' + name + '@' + version);
    e.tags[tagName] = version;
  }

  const distTags = (name) => ({ ...need(name).tags });
  const versions = (name) => [...need(name).versions.keys()].sort(cmpVer);

  function resolve(name, spec = 'latest') {
    const e = need(name);
    if (e.tags[spec] !== undefined) return e.tags[spec];
    if (e.versions.has(spec)) return spec;
    if (!/^[\^~>*\d]/.test(spec)) throw new Error('No such tag: ' + spec + ' (' + name + ')');
    const ok = [...e.versions.keys()].filter((v) => satisfiesRange(spec, v)).sort(cmpVer);
    if (ok.length === 0) throw new Error('No matching version for ' + name + '@' + spec);
    return ok[ok.length - 1];
  }

  function install(name, spec = 'latest') {
    const out = {};
    const visit = (n, s) => {
      const version = resolve(n, s);
      if (out[n] !== undefined) return;
      out[n] = version;
      const deps = store[n].versions.get(version).dependencies;
      for (const d of Object.keys(deps)) visit(d, deps[d]);
    };
    visit(name, spec);
    return out;
  }

  return { publish, unpublish, tag, distTags, versions, resolve, install };
}
`;

export const createRegistryExercise = exercise({
  id: 'packages-create-registry',
  title: 'createRegistry: мини-npm-реестр с тегами и запретом перезаписи',
  level: 'S',
  starter: String.raw`${VERSION_HELPERS}
// createRegistry(options) — реестр пакетов в памяти: публикация, теги (dist-tags), удаление, установка.
//   options.tokens — необязательный массив допустимых токенов. Если он задан, publish/unpublish/tag без
//   opts.token из этого массива бросают new Error('Unauthorized'). Чтение (distTags, versions, resolve, install) открыто.
// Возвращает объект с методами:
//
// publish(pkg, opts = {}) — pkg: { name, version, dependencies? }, opts: { tag?, token? }. Возвращает { name, version, tag }.
//   Проверки по порядку:
//   1. версия должна быть записана как x.y.z или x.y.z-пререлиз (parseVer бросит 'Invalid version: …' сама);
//   2. такая версия уже есть — 'Cannot publish over existing version 1.0.0' (содержимое неважно);
//   3. такая версия когда-то была и её удалили (unpublish) — 'Version 1.0.0 was unpublished and cannot be reused';
//   4. тег. Если opts.tag не задан:
//        - версия-пререлиз (1.1.0-beta.1) — 'Prerelease 1.1.0-beta.1 needs an explicit tag';
//        - иначе тег 'latest', но только если нет опубликованной ОБЫЧНОЙ (не пререлиз) версии выше новой: иначе
//          'Cannot apply "latest" to 1.0.1: 2.0.0 is higher, pass a tag' (2.0.0 — самая высокая обычная версия);
//      Если opts.tag задан — он используется как есть, но имя тега не должно быть похоже на версию или диапазон
//      ('v1', '1.x', '^1.0.0', '2024', '*' — 'Invalid tag: v1'); 'v1-lts', 'next', 'legacy' допустимы.
//   Публикация сохраняет версию и ПЕРЕДВИГАЕТ тег на неё. Копию dependencies храните свою, чтобы
//   дальнейшие изменения объекта pkg реестр не затрагивали.
//
// unpublish(name, version, opts = {}) — удаляет версию. Нет такой — 'No such version: name@version'.
//   Все теги, указывающие на неё, удаляются. Если это был тег latest, он переезжает на самую высокую из оставшихся
//   обычных версий (если такие есть). Номер удалённой версии навсегда «сгорает» (см. проверку 3 в publish).
//
// tag(name, version, tagName, opts = {}) — dist-tag add: поставить тег на уже опубликованную версию.
//   Те же правила имени тега ('Invalid tag: …') и 'No such version: …'.
//
// distTags(name) — копия объекта { latest: '1.1.0', next: '1.2.0-beta.1' }. versions(name) — все версии по возрастанию semver.
//   Пакета нет — 'Not found: name'.
//
// resolve(name, spec = 'latest') — какая версия скачается. spec — имя тега, точная версия или диапазон
//   ('^1.0.0', '~1.2.0', '>=1.0.0', '*'). Порядок: тег → точная версия → диапазон (берётся САМАЯ ВЫСОКАЯ подходящая;
//   satisfiesRange уже не пускает пререлизы в диапазон). Пакета нет — 'Not found: name'; такого тега нет —
//   'No such tag: next (name)'; диапазон ничему не подходит — 'No matching version for name@^9.0.0'.
//
// install(name, spec = 'latest') — как npm install: resolve для пакета и рекурсивно для его dependencies
//   (там записаны диапазоны). Возвращает { имя: версия } для всех найденных, включая сам пакет. Каждый пакет в
//   результате один: побеждает первая найденная версия. Циклы между пакетами не должны зависать.
function createRegistry(options = {}) {
  return {
    publish() {},
    unpublish() {},
    tag() {},
    distTags() {},
    versions() {},
    resolve() {},
    install() {},
  };
}
`,
  solution: String.raw`${VERSION_HELPERS}
${CREATE_REGISTRY}`,
  tests: String.raw`
const p = (name, version, dependencies) => ({ name, version, dependencies });

it('первая обычная публикация получает latest', () => {
  const r = createRegistry();
  expect(r.publish(p('a', '1.0.0'))).toEqual({ name: 'a', version: '1.0.0', tag: 'latest' });
  expect(r.distTags('a')).toEqual({ latest: '1.0.0' });
  expect(r.publish(p('a', '1.1.0'))).toEqual({ name: 'a', version: '1.1.0', tag: 'latest' });
  expect(r.distTags('a')).toEqual({ latest: '1.1.0' });
});

it('опубликованную версию перезаписать нельзя, даже с другим содержимым', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0', { x: '^1.0.0' }));
  expect(() => r.publish(p('a', '1.0.0', { y: '^2.0.0' }))).toThrow('Cannot publish over existing version 1.0.0');
  expect(() => r.publish(p('a', '1.0.0'), { tag: 'next' })).toThrow('Cannot publish over existing version 1.0.0');
  expect(r.distTags('a')).toEqual({ latest: '1.0.0' });
});

it('версия должна быть корректной', () => {
  const r = createRegistry();
  expect(() => r.publish(p('a', 'v1'))).toThrow('Invalid version: v1');
  expect(() => r.publish(p('a', '1.0'))).toThrow('Invalid version: 1.0');
  expect(() => r.versions('a')).toThrow('Not found: a');
});

it('пререлиз без тега нельзя; с тегом — latest не двигается', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  expect(() => r.publish(p('a', '1.1.0-beta.1'))).toThrow('Prerelease 1.1.0-beta.1 needs an explicit tag');
  expect(r.versions('a')).toEqual(['1.0.0']);
  expect(r.publish(p('a', '1.1.0-beta.1'), { tag: 'next' }).tag).toBe('next');
  expect(r.distTags('a')).toEqual({ latest: '1.0.0', next: '1.1.0-beta.1' });
});

it('тег передвигается на новую публикацию', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.publish(p('a', '1.1.0-beta.1'), { tag: 'next' });
  r.publish(p('a', '1.1.0-beta.2'), { tag: 'next' });
  expect(r.distTags('a').next).toBe('1.1.0-beta.2');
});

it('нельзя неявно сдвинуть latest назад: нужен явный тег', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.publish(p('a', '2.0.0'));
  expect(() => r.publish(p('a', '1.0.1'))).toThrow('Cannot apply "latest" to 1.0.1: 2.0.0 is higher, pass a tag');
  expect(r.versions('a')).toEqual(['1.0.0', '2.0.0']);
  expect(r.publish(p('a', '1.0.1'), { tag: 'v1-lts' }).tag).toBe('v1-lts');
  expect(r.distTags('a')).toEqual({ latest: '2.0.0', 'v1-lts': '1.0.1' });
});

it('пререлиз выше не мешает неявному latest', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.publish(p('a', '2.0.0-beta.1'), { tag: 'next' });
  expect(r.publish(p('a', '1.0.1')).tag).toBe('latest');
  expect(r.distTags('a')).toEqual({ latest: '1.0.1', next: '2.0.0-beta.1' });
});

it('имя тега не может быть похоже на версию или диапазон', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  for (const bad of ['v1', '1', '1.x', '^1.0.0', '2024', '*', '1.2.3']) {
    expect(() => r.publish(p('a', '1.0.1'), { tag: bad })).toThrow('Invalid tag: ' + bad);
  }
  expect(r.versions('a')).toEqual(['1.0.0']);
  for (const ok of ['next', 'legacy', 'v1-lts', 'beta', 'canary']) {
    expect(() => r.tag('a', '1.0.0', ok)).not.toThrow();
  }
});

it('tag(): поставить тег на существующую версию, на несуществующую нельзя', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.publish(p('a', '1.1.0'));
  r.tag('a', '1.0.0', 'stable');
  expect(r.distTags('a')).toEqual({ latest: '1.1.0', stable: '1.0.0' });
  expect(() => r.tag('a', '9.9.9', 'foo')).toThrow('No such version: a@9.9.9');
  expect(() => r.tag('nope', '1.0.0', 'foo')).toThrow('No such version: nope@1.0.0');
  expect(() => r.tag('a', '1.0.0', 'v1')).toThrow('Invalid tag: v1');
});

it('versions(): по возрастанию semver, а не по алфавиту', () => {
  const r = createRegistry();
  for (const v of ['1.10.0', '1.9.0', '2.0.0', '1.2.0']) r.publish(p('a', v), { tag: 'x' + v.replace(/\./g, '-') });
  r.publish(p('a', '2.1.0-beta.10'), { tag: 'next' });
  r.publish(p('a', '2.1.0-beta.2'), { tag: 'next' });
  r.publish(p('a', '2.1.0'), { tag: 'next' });
  expect(r.versions('a')).toEqual(['1.2.0', '1.9.0', '1.10.0', '2.0.0', '2.1.0-beta.2', '2.1.0-beta.10', '2.1.0']);
});

it('resolve(): latest по умолчанию, тег, точная версия', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.publish(p('a', '1.1.0'));
  r.publish(p('a', '2.0.0-rc.1'), { tag: 'next' });
  expect(r.resolve('a')).toBe('1.1.0');
  expect(r.resolve('a', 'latest')).toBe('1.1.0');
  expect(r.resolve('a', 'next')).toBe('2.0.0-rc.1');
  expect(r.resolve('a', '1.0.0')).toBe('1.0.0');
  expect(r.resolve('a', '2.0.0-rc.1')).toBe('2.0.0-rc.1');
});

it('resolve(): диапазон берёт самую высокую подходящую обычную версию, пререлизы не берёт', () => {
  const r = createRegistry();
  for (const v of ['1.0.0', '1.2.0', '1.10.0', '2.0.0']) r.publish(p('a', v), { tag: 't' + v.replace(/\./g, '-') });
  r.publish(p('a', '1.11.0-beta.1'), { tag: 'next' });
  expect(r.resolve('a', '^1.0.0')).toBe('1.10.0');
  expect(r.resolve('a', '~1.2.0')).toBe('1.2.0');
  expect(r.resolve('a', '>=1.0.0')).toBe('2.0.0');
  expect(r.resolve('a', '*')).toBe('2.0.0');
});

it('resolve(): понятные ошибки', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  expect(() => r.resolve('zzz')).toThrow('Not found: zzz');
  expect(() => r.resolve('a', 'next')).toThrow('No such tag: next (a)');
  expect(() => r.resolve('a', '^9.0.0')).toThrow('No matching version for a@^9.0.0');
});

it('unpublish(): версия и теги на неё исчезают', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.publish(p('a', '1.1.0-beta.1'), { tag: 'next' });
  r.unpublish('a', '1.1.0-beta.1');
  expect(r.versions('a')).toEqual(['1.0.0']);
  expect(r.distTags('a')).toEqual({ latest: '1.0.0' });
  expect(() => r.unpublish('a', '1.1.0-beta.1')).toThrow('No such version: a@1.1.0-beta.1');
});

it('unpublish(): latest переезжает на самую высокую оставшуюся обычную версию', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.publish(p('a', '1.5.0'));
  r.publish(p('a', '2.0.0'));
  r.publish(p('a', '3.0.0-rc.1'), { tag: 'next' });
  r.unpublish('a', '2.0.0');
  expect(r.distTags('a')).toEqual({ latest: '1.5.0', next: '3.0.0-rc.1' });
  r.unpublish('a', '1.5.0');
  r.unpublish('a', '1.0.0');
  expect(r.distTags('a')).toEqual({ next: '3.0.0-rc.1' });
});

it('удалённый номер версии занять снова нельзя', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0'));
  r.unpublish('a', '1.0.0');
  expect(() => r.publish(p('a', '1.0.0'))).toThrow('Version 1.0.0 was unpublished and cannot be reused');
  expect(r.publish(p('a', '1.0.1')).tag).toBe('latest');
});

it('токены: запись требует токен из списка, чтение открыто', () => {
  const r = createRegistry({ tokens: ['secret'] });
  expect(() => r.publish(p('a', '1.0.0'))).toThrow('Unauthorized');
  expect(() => r.publish(p('a', '1.0.0'), { token: 'wrong' })).toThrow('Unauthorized');
  r.publish(p('a', '1.0.0'), { token: 'secret' });
  expect(() => r.unpublish('a', '1.0.0')).toThrow('Unauthorized');
  expect(() => r.tag('a', '1.0.0', 'foo')).toThrow('Unauthorized');
  expect(r.resolve('a')).toBe('1.0.0');
  expect(r.versions('a')).toEqual(['1.0.0']);
  r.tag('a', '1.0.0', 'foo', { token: 'secret' });
  r.unpublish('a', '1.0.0', { token: 'secret' });
});

it('без options.tokens токены не нужны', () => {
  expect(() => createRegistry().publish(p('a', '1.0.0'))).not.toThrow();
});

it('install(): диапазоны зависимостей, самая высокая обычная версия, вложенные зависимости', () => {
  const r = createRegistry();
  r.publish(p('ms', '2.0.0'), { tag: 'old' });
  r.publish(p('ms', '2.1.3'));
  r.publish(p('ms', '2.2.0-beta.1'), { tag: 'next' });
  r.publish(p('debug', '4.0.0', { ms: '^2.0.0' }));
  r.publish(p('app', '1.0.0', { debug: '^4.0.0' }));
  expect(r.install('app')).toEqual({ app: '1.0.0', debug: '4.0.0', ms: '2.1.3' });
});

it('install(): по тегу и по диапазону; побеждает первая найденная версия общей зависимости', () => {
  const r = createRegistry();
  r.publish(p('shared', '1.0.0'), { tag: 'one' });
  r.publish(p('shared', '2.0.0'));
  r.publish(p('left', '1.0.0', { shared: '^1.0.0' }));
  r.publish(p('right', '1.0.0', { shared: '^2.0.0' }));
  r.publish(p('top', '1.0.0', { left: '^1.0.0', right: '^1.0.0' }));
  expect(r.install('top')).toEqual({ top: '1.0.0', left: '1.0.0', shared: '1.0.0', right: '1.0.0' });
  r.publish(p('top', '2.0.0-rc.1', { right: '^1.0.0' }), { tag: 'next' });
  expect(r.install('top', 'next')).toEqual({ top: '2.0.0-rc.1', right: '1.0.0', shared: '2.0.0' });
  expect(r.install('left', '^1.0.0')).toEqual({ left: '1.0.0', shared: '1.0.0' });
});

it('install(): циклы не вешают, отсутствующая зависимость — ошибка', () => {
  const r = createRegistry();
  r.publish(p('a', '1.0.0', { b: '^1.0.0' }));
  r.publish(p('b', '1.0.0', { a: '^1.0.0' }));
  expect(r.install('a')).toEqual({ a: '1.0.0', b: '1.0.0' });
  r.publish(p('c', '1.0.0', { ghost: '^1.0.0' }));
  expect(() => r.install('c')).toThrow('Not found: ghost');
});

it('реестр хранит копию: правка исходного объекта после publish его не меняет; distTags — копия', () => {
  const r = createRegistry();
  const deps = { x: '^1.0.0' };
  r.publish(p('x', '1.0.0'));
  r.publish(p('a', '1.0.0', deps));
  deps.x = '^9.0.0';
  expect(r.install('a')).toEqual({ a: '1.0.0', x: '1.0.0' });
  const tags = r.distTags('x');
  tags.latest = 'hacked';
  expect(r.distTags('x')).toEqual({ latest: '1.0.0' });
});

it('два реестра независимы', () => {
  const r1 = createRegistry();
  const r2 = createRegistry();
  r1.publish(p('a', '1.0.0'));
  expect(() => r2.resolve('a')).toThrow('Not found: a');
  expect(r2.publish(p('a', '1.0.0')).tag).toBe('latest');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Реестр — это просто сервер, который хранит версии пакетов и **указатели** на них (теги). Всё поведение `npm publish`, о котором вы слышите «странности» — отказ перезаписать версию, `--tag next`, `latest` не едет назад — это правила нескольких проверок. Вы пишете эти проверки сами и после этого не удивляетесь им в настоящем реестре.' },
      { title: 'Устройство данных', text: 'На каждый пакет нужны три вещи: `versions` — `Map` «версия → что опубликовано»; `tags` — «имя тега → версия» (**указатель**, не копия данных); `burned` — набор номеров, которые уже использовались и больше никогда не будут разрешены. Все три лежат в записи пакета.' },
      { title: 'publish: проверки по порядку', text: 'Версия корректна → версия не занята → версия не сгорела → выбор тега. Без явного тега пререлиз отклоняется, а обычная версия ниже уже опубликованной обычной — тоже: иначе `latest` поехал бы назад, и все, кто ставит без версии, получили бы старьё.', code: "const higher = stableDesc(e).find((x) => cmpVer(x, pkg.version) > 0);\nif (higher) throw new Error('Cannot apply \"latest\" to ...');" },
      { title: 'resolve и install', text: '`resolve` сначала смотрит теги, потом точные версии, потом диапазон. Для диапазона берём все версии, которые проходят `satisfiesRange`, сортируем `cmpVer` и берём последнюю. `install` — рекурсивный обход зависимостей с множеством уже найденных, чтобы цикл не зациклил.' },
      { title: 'unpublish', text: 'Удалить версию, добавить её номер в `burned`, снять все теги, которые на неё указывали. Если ушёл `latest` — передвинуть на самую высокую из оставшихся обычных версий.' },
    ],
    mistakes: [
      'Сортировать версии как строки: `1.10.0` окажется раньше `1.9.0`. Всегда `cmpVer`.',
      'Дать пререлизу тег `latest` по умолчанию: тогда `npm install` без версии поставит бету.',
      'Забыть про `burned`: удалённую версию можно будет занять другим кодом — а у тех, кто успел скачать, лежит старый.',
      'Не скопировать `dependencies` при публикации: пока вы правите исходный объект, «опубликованное» тоже меняется.',
      'Считать для диапазона и пререлизы: `^1.0.0` не должен ставить `1.1.0-beta.1`.',
    ],
  },
  hints: [
    'Для каждого пакета храните `{ versions: new Map(), tags: {}, burned: new Set() }`. Теги — это просто объект «имя → версия».',
    'Проверки в `publish` расположите именно в порядке из описания и делайте запись в хранилище **последним действием**, чтобы неудачная публикация ничего не оставляла.',
    'Для `install` нужна внутренняя функция `visit(name, spec)` с общим объектом `out` — если пакет там уже есть, возвращайтесь сразу.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const implicitLatestQuiz = quiz({
  id: 'packages-implicit-latest-quiz',
  level: 'M',
  question: 'У пакета в реестре версии 1.0.0 и 2.0.0, тег `latest` указывает на 2.0.0. Нужно срочно выпустить исправление безопасности 1.0.1 для тех, кто остался на первой ветке. Вы запускаете `npm publish` без ключей (npm 11). Что произойдёт и как правильно?',
  options: [
    { text: 'npm откажется: «Cannot implicitly apply the "latest" tag because previously published version 2.0.0 is higher than the new version 1.0.1». Публикуйте с явным тегом, например `npm publish --tag v1-lts`.', correct: true, explain: 'Верно, мы видели это сообщение в лабе. Без защиты `latest` поехал бы назад на 1.0.1, и все, кто ставит `npm install имя`, внезапно получили бы старую ветку. Название тега не должно быть похоже на версию: `--tag v1` npm отклонит («Tag name must not be a valid SemVer range»), `v1-lts` пройдёт. Пользователи первой ветки ставят `имя@v1-lts` или фиксируют `^1.0.0`.' },
    { text: 'Опубликуется 1.0.1 и тег `latest` переедет на неё: теги всегда указывают на последнюю опубликованную версию.', explain: 'Раньше так и было: старые версии npm двигали `latest` назад молча, а ошибки это породило немало. Современный npm защищает от этого и просит явный тег.' },
    { text: 'npm откажется навсегда: выпускать версию ниже уже опубликованной запрещено.', explain: 'Запрета нет: версии публикуются в любом порядке. Нужно лишь явно указать тег, чтобы не двигать `latest`.' },
    { text: 'Опубликуется 1.0.1 без изменения тегов: `latest` остаётся на 2.0.0 автоматически.', explain: 'Автоматически это не происходит: без тега npm не решает за вас, а останавливается с ошибкой.' },
  ],
});

export const prereleaseRangeQuiz = quiz({
  id: 'packages-prerelease-range-quiz',
  level: 'M',
  question: 'В реестре у `@acme/ui` версии 2.0.0 (тег `latest`) и 2.1.0-beta.1 (тег `next`). В приложении записано `"@acme/ui": "^2.0.0"`. Какую версию поставит `npm install` на свежей машине, и что нужно, чтобы получить бету?',
  options: [
    { text: '2.0.0: диапазон `^2.0.0` не включает пререлизы. Бету ставят явно: `npm install @acme/ui@next` (запишется `^2.1.0-beta.1`) или `@acme/ui@2.1.0-beta.1`.', correct: true, explain: 'Верно. Пререлиз попадает в результат диапазона, только если сам диапазон содержит пререлиз той же версии. Поэтому беты безопасно публиковать для желающих: у остальных ничего не меняется. В лабе после `npm install @acme/hello@next` в `package.json` появилась запись `^1.1.0-beta.1`.' },
    { text: '2.1.0-beta.1: она выше и подходит под `^2`, а npm всегда берёт самую свежую версию.', explain: 'Нет. Пререлизы в диапазон `^2.0.0` не входят. Иначе любая публикация беты ломала бы чужие сборки.' },
    { text: 'Ошибку: в реестре есть пререлиз, и npm не может выбрать.', explain: 'npm просто игнорирует пререлизы при подборе по диапазону — никакой ошибки.' },
    { text: 'Ту версию, на которую указывает тег `next`, потому что теги главнее диапазонов.', explain: 'Теги применяются только когда вы сами указали тег (`@next`). Диапазон из `package.json` их не использует.' },
  ],
});

export const changesetCascadeQuiz = quiz({
  id: 'packages-changeset-cascade-quiz',
  level: 'M',
  question: 'Монорепо: `@acme/utils` 1.2.0, `@acme/ui` 2.0.0 с зависимостью `"@acme/utils": "workspace:^"`. В `.changeset` лежит файл с `"@acme/utils": minor`. Что покажет `changeset status`, и поднимется ли версия `@acme/ui`?',
  options: [
    { text: 'Только `@acme/utils` 1.2.0 → 1.3.0. `workspace:^` при публикации станет `^1.2.0`, а 1.3.0 под него подходит, поэтому `ui` выпускать заново не нужно.', correct: true, explain: 'Верно, мы запускали это в лабе. Версия потребителя поднимается каскадом только тогда, когда новая версия зависимости не подходит под его запись: major у `utils`, minor при `workspace:~`, любая правка при `workspace:*`. Тот же расчёт вы написали в `planRelease`.' },
    { text: '`@acme/utils` → 1.3.0 и `@acme/ui` → 2.0.1: потребитель всегда получает patch вслед за зависимостью.', explain: 'Это было бы верно для `workspace:*` (в архиве запишется точная версия, потребителя надо выпускать заново). Для `workspace:^` и minor — нет.' },
    { text: '`@acme/utils` → 1.3.0 и `@acme/ui` → 2.1.0: minor передаётся потребителям.', explain: 'Тип правки потребителю не передаётся: каскад даёт только patch, и только когда нужно.' },
    { text: 'Ошибку: changeset должен перечислять и `@acme/ui`, иначе файл неполный.', explain: 'Перечислять потребителей не нужно: инструмент находит их сам по графу зависимостей.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const publishingLab = lab({
  id: 'packages-publishing-lab',
  title: 'Публикация без интернета и аккаунта: свой реестр, теги, changesets',
  level: 'M',
  goal: 'поднять у себя настоящий реестр npm (Verdaccio), опубликовать пакет, увидеть отказ перезаписать версию, теги latest/next и защиту latest от отката, установить пакет в «приложение»; затем выпустить два пакета монорепозитория через changesets: файлы-намерения, расчёт версий, CHANGELOG, публикация и prerelease-режим.',
  requires: ['Node.js 20+', 'npm', 'git', 'два окна (вкладки) терминала', 'доступ в интернет (пакеты Verdaccio, changesets и pnpm скачиваются; публикуем мы только к себе на компьютер)'],
  steps: [
    {
      title: 'Свой реестр: Verdaccio',
      text: '**Verdaccio** — лёгкий реестр npm, который запускается одной командой и хранит пакеты в папке. Это настоящий сервер с тем же протоколом, что у npmjs.com, поэтому `npm publish` общается с ним точно так же, но ничего не уходит в интернет. В конфиге: `storage` — где лежат пакеты; `uplinks` — откуда брать то, чего у нас нет (чужие пакеты вроде `@changesets/cli` он скачает с npmjs.com и запомнит); `publish: $all` — публиковать может любой (в настоящем реестре здесь проверка пользователя). Конструкция `cat > файл <<\'EOF\' … EOF` записывает строки между метками `EOF` в файл — так мы создаём файлы одной вставкой в терминал. Команда запуска не возвращает управление: реестр работает, пока окно открыто. Остальные шаги — в **новой вкладке терминала** (в той же папке `pub-lab`).',
      commands: `
mkdir pub-lab
cd pub-lab
mkdir registry
cat > registry/config.yaml <<'EOF'
storage: ./storage
uplinks:
  npmjs:
    url: https://registry.npmjs.org/
packages:
  '**':
    access: $all
    publish: $all
    unpublish: $all
    proxy: npmjs
log: { type: stdout, format: pretty, level: warn }
EOF
npx -y verdaccio@6 --config registry/config.yaml --listen 4873
`,
      expected: 'в окне появится строка `http address - http://localhost:4873/ - verdaccio/6.…` и команда «зависнет» — это нормально. Во **второй** вкладке в папке `pub-lab` выполните `curl -s localhost:4873/-/ping`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `curl -s localhost:4873/-/ping` из второй вкладки:',
        rules: [{ re: '\\{\\}', fail: 'Ожидается `{}`. Если пусто или «Connection refused» — реестр ещё не запустился или упал: посмотри первое окно.' }],
        sample: `
{}
`,
      },
      hints: ['Порт 4873 занят? Поменяйте `--listen 4873` и порт во всех адресах ниже.', 'Если `npx` ругается на версию Node, проверьте `node -v` (нужен 18+).'],
    },
    {
      title: 'Первая публикация',
      text: 'Пакет `@acme/hello`: имя со **scope** (`@acme/` — «область» имён, обычно организация или команда). `.npmrc` — файл настроек npm рядом с проектом: `registry=` говорит, куда ходить вместо npmjs.com, а строка с `_authToken` — токен. Наш реестр токен не проверяет, но клиент `npm` без токена откажется публиковать (`ENEEDAUTH`), поэтому подставляем любой. Сначала пробный прогон `--dry-run`: он показывает, **что и куда уйдёт**, но ничего не публикует.',
      commands: `
mkdir hello
cd hello
cat > package.json <<'EOF'
{
  "name": "@acme/hello",
  "version": "1.0.0",
  "main": "index.js"
}
EOF
echo 'module.exports = () => "hi";' > index.js
cat > .npmrc <<'EOF'
registry=http://localhost:4873/
//localhost:4873/:_authToken=fake-token
EOF
npm publish --dry-run
npm publish
npm view @acme/hello
`,
      expected: '`Publishing to http://localhost:4873/ with tag latest …`, строка `+ @acme/hello@1.0.0`, затем описание пакета с `dist-tags: latest: 1.0.0`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод последних двух команд (`npm publish` и `npm view`):',
        rules: [
          { re: '\\+ @acme/hello@1\\.0\\.0', fail: 'Нет строки `+ @acme/hello@1.0.0` — публикация не прошла. Проверь `.npmrc` (registry и токен) и что реестр запущен.' },
          { re: 'latest: 1\\.0\\.0', fail: 'В `dist-tags` должен быть `latest: 1.0.0`: первая обычная версия автоматически получает тег `latest`.' },
        ],
        reject: [{ re: 'ENEEDAUTH', fail: 'Нет токена: проверь строку `//localhost:4873/:_authToken=…` в `.npmrc`.' }],
        sample: `
npm notice Publishing to http://localhost:4873/ with tag latest and default access
+ @acme/hello@1.0.0

@acme/hello@1.0.0 | Proprietary | deps: none | versions: 1

dist
.tarball: http://localhost:4873/@acme/hello/-/hello-1.0.0.tgz

dist-tags:
latest: 1.0.0

published just now
`,
      },
    },
    {
      title: 'Нельзя перезаписать, пререлиз и теги',
      text: 'Три правила реестра подряд. (1) Опубликованную версию **нельзя изменить**: даже если исправили опечатку, нужна новая версия. (2) Пререлиз (`1.1.0-beta.1`) нельзя опубликовать без явного тега, иначе он стал бы `latest`. (3) Тег `next` — просто указатель на версию; `npm dist-tag ls` показывает все указатели. Первая и третья команды завершатся ошибкой — так и задумано.',
      commands: `
npm publish
npm version 1.1.0-beta.1 --no-git-tag-version
npm publish
npm publish --tag next
npm dist-tag ls
`,
      expected: 'ошибки `You cannot publish over the previously published versions: 1.0.0.` и `You must specify a tag using --tag when publishing a prerelease version.`, затем `+ @acme/hello@1.1.0-beta.1` и два тега: `latest: 1.0.0`, `next: 1.1.0-beta.1`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод всех пяти команд:',
        rules: [
          { re: 'cannot publish over', fail: 'Нет отказа перезаписать версию. Первой командой должна быть повторная `npm publish` версии 1.0.0.' },
          { re: 'must specify a tag', fail: 'Нет ошибки про тег у пререлиза: проверь, что `npm version 1.1.0-beta.1` сработал (версия должна содержать `-beta.1`).' },
          { re: 'next: 1\\.1\\.0-beta\\.1', fail: 'Тег `next` должен указывать на 1.1.0-beta.1. Публикуйте командой `npm publish --tag next`.' },
          { re: 'latest: 1\\.0\\.0', fail: '`latest` должен остаться на 1.0.0: пререлиз с тегом `next` его не двигает.' },
        ],
        sample: `
npm error You cannot publish over the previously published versions: 1.0.0.
v1.1.0-beta.1
npm error You must specify a tag using --tag when publishing a prerelease version.
npm notice Publishing to http://localhost:4873/ with tag next and default access
+ @acme/hello@1.1.0-beta.1
latest: 1.0.0
next: 1.1.0-beta.1
`,
      },
    },
    {
      title: 'Потребитель: что поставит npm install',
      text: 'Теперь «приложение», которое ставит наш пакет. Обратите внимание на то, **что npm запишет в `package.json`** в каждом случае. Без версии берётся тег `latest`; с `@next` — версия под тегом `next`.',
      commands: `
cd ..
mkdir app
cd app
cat > package.json <<'EOF'
{
  "name": "app",
  "version": "0.0.0",
  "private": true
}
EOF
cp ../hello/.npmrc .
npm install @acme/hello
grep -A2 '"dependencies"' package.json
npm install @acme/hello@next
grep -A2 '"dependencies"' package.json
`,
      expected: 'после первой установки в `package.json` запись `"@acme/hello": "^1.0.0"`, после второй — `"^1.1.0-beta.1"`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд `grep`:',
        rules: [
          { re: '"@acme/hello": "\\^1\\.0\\.0"', fail: 'Первая установка (без тега) должна записать `^1.0.0`: берётся `latest`.' },
          { re: '"@acme/hello": "\\^1\\.1\\.0-beta\\.1"', fail: 'Вторая установка (`@next`) должна записать `^1.1.0-beta.1`.' },
        ],
        sample: `
  "dependencies": {
    "@acme/hello": "^1.0.0"
  }
  "dependencies": {
    "@acme/hello": "^1.1.0-beta.1"
  }
`,
      },
    },
    {
      title: 'Ловушка: latest не едет назад',
      text: 'Выпускаем 2.0.0, а затем срочный патч для старой ветки — 1.0.1. Без защиты тег `latest` переехал бы назад, и все, кто ставит пакет без версии, получили бы устаревшую ветку. Современный npm требует явный тег. Следующая команда падает по другой причине: имя `v1` похоже на диапазон версий (`>=1.0.0 <2.0.0`), поэтому как имя тега запрещено. Подходит `v1-lts`.',
      commands: `
cd ../hello
npm version 2.0.0 --no-git-tag-version
npm publish
npm version 1.0.1 --no-git-tag-version
npm publish
npm publish --tag v1
npm publish --tag v1-lts
npm dist-tag ls
`,
      expected: 'две ошибки (`Cannot implicitly apply the "latest" tag …` и `Tag name must not be a valid SemVer range: v1`), затем `+ @acme/hello@1.0.1` и теги `latest: 2.0.0`, `next: 1.1.0-beta.1`, `v1-lts: 1.0.1`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод всех семи команд:',
        rules: [
          { re: 'Cannot implicitly apply the "latest" tag', fail: 'Нет отказа npm двигать `latest` назад. Версия 1.0.1 должна публиковаться ПОСЛЕ 2.0.0.' },
          { re: 'must not be a valid SemVer range', fail: 'Нет ошибки про имя тега `v1`.' },
          { re: 'latest: 2\\.0\\.0', fail: '`latest` должен остаться на 2.0.0.' },
          { re: 'v1-lts: 1\\.0\\.1', fail: 'Тег `v1-lts` должен указывать на 1.0.1 (последняя публикация с `--tag v1-lts`).' },
        ],
        sample: `
v2.0.0
+ @acme/hello@2.0.0
v1.0.1
npm error Cannot implicitly apply the "latest" tag because previously published version 2.0.0 is higher than the new version 1.0.1. You must specify a tag using --tag.
npm error Tag name must not be a valid SemVer range: v1
+ @acme/hello@1.0.1
latest: 2.0.0
next: 1.1.0-beta.1
v1-lts: 1.0.1
`,
      },
    },
    {
      title: 'Удаление версии и указатели',
      text: 'Удалим пререлиз и посмотрим, что стало с тегом `next`, который на него указывал, а затем удалим и `2.0.0`. **Оговорка:** так ведёт себя Verdaccio. Настоящий npmjs.com удалять версии почти не даёт: по правилам npm это возможно только в первые 72 часа и если на пакет никто не опирается, а номер версии после удаления занять нельзя никогда (мы описали это в модели `createRegistry`, но на настоящем сервере не проверяли — на публичном реестре практики не ставим).',
      commands: `
npm unpublish @acme/hello@1.1.0-beta.1
npm dist-tag ls
npm unpublish @acme/hello@2.0.0
npm dist-tag ls
npm view @acme/hello versions
`,
      check: {
        type: 'question',
        question: 'Что случилось с тегами после удаления версий?',
        options: [
          { text: 'Тег `next` исчез вместе с версией, на которую указывал; `latest` переехал с удалённой 2.0.0 на самую высокую из оставшихся обычных версий — 1.0.1.', correct: true, explain: 'Верно: указатель без версии не имеет смысла, поэтому реестр его убирает, а `latest` должен всегда куда-то вести. Это же поведение вы реализовали в `unpublish` в `createRegistry`.' },
          { text: 'Теги остались и указывают на несуществующие версии: `next: 1.1.0-beta.1` и `latest: 2.0.0`.', explain: 'Нет, в выводе `npm dist-tag ls` после удаления этих тегов нет.' },
          { text: 'Реестр отказал в удалении: опубликованное удалять запрещено.', explain: 'Verdaccio разрешает (мы это включили строкой `unpublish: $all` в конфиге). Публичный npmjs.com — с ограничениями.' },
          { text: '`latest` стал указывать на 1.1.0-beta.1.', explain: 'Пререлиз не может быть `latest` автоматически; к тому же эта версия уже удалена.' },
        ],
      },
    },
    {
      title: 'Монорепозиторий для changesets',
      text: 'Переходим к релизам монорепо. Берём три пакета, как в [23/03](/learn/23-packages/03-monorepo): `@acme/utils` 1.2.0, `@acme/ui` 2.0.0 (зависит от `utils` по `workspace:^`), приложение `web` (`private`, зависит от `ui` по `workspace:*`). Файл `.changeset/config.json` — настройки: `access: public` (публиковать с публичным доступом, нужно для scoped-пакетов на настоящем npmjs.com), `baseBranch` — основная ветка, `updateInternalDependencies` — как реагировать на обновление внутренних зависимостей. (Команда `npx changeset init` в версии 3 задаёт вопросы в интерактивном режиме, поэтому файл настроек мы создаём сами — результат тот же.) В корне также нужен `pnpm` как зависимость: `changeset publish` вызывает его командой `pnpm`.',
      commands: `
cd ..
mkdir rel-lab
cd rel-lab
mkdir -p packages/utils packages/ui apps/web .changeset
cat > pnpm-workspace.yaml <<'EOF'
packages:
  - "packages/*"
  - "apps/*"
EOF
cat > package.json <<'EOF'
{
  "name": "rel-lab",
  "private": true,
  "packageManager": "pnpm@10.34.9"
}
EOF
cat > packages/utils/package.json <<'EOF'
{
  "name": "@acme/utils",
  "version": "1.2.0",
  "main": "index.js"
}
EOF
cat > packages/ui/package.json <<'EOF'
{
  "name": "@acme/ui",
  "version": "2.0.0",
  "main": "index.js",
  "dependencies": { "@acme/utils": "workspace:^" }
}
EOF
cat > apps/web/package.json <<'EOF'
{
  "name": "web",
  "version": "0.0.1",
  "private": true,
  "dependencies": { "@acme/ui": "workspace:*" }
}
EOF
for d in packages/utils packages/ui apps/web; do echo 'module.exports = 1' > $d/index.js; done
cp ../hello/.npmrc .
cat > .gitignore <<'EOF'
node_modules
.npmrc
EOF
cat > .changeset/config.json <<'EOF'
{
  "$schema": "https://unpkg.com/@changesets/config@3.1.1/schema.json",
  "changelog": "@changesets/cli/changelog",
  "commit": false,
  "fixed": [],
  "linked": [],
  "access": "public",
  "baseBranch": "main",
  "updateInternalDependencies": "patch",
  "ignore": []
}
EOF
npx -y pnpm@10 add -D -w @changesets/cli pnpm@10
git init -q -b main
git add -A
git commit -qm init
npx changeset status
`,
      expected: 'pnpm печатает `+ @changesets/cli …`, `Done in …`; последняя команда пишет `🦋 changeset v3…` и заголовок «Packages to be bumped:» без списка под ним (файлов-намерений пока нет).',
      check: {
        type: 'output',
        prompt: 'Вставь вывод последних строк (`npx changeset status`):',
        rules: [{ re: 'changeset v3', fail: 'Нет строки `changeset v3…`: инструмент не запустился. Проверь, что `pnpm add` завершился без ошибки.' }],
        reject: [{ re: 'ERR_PNPM', fail: 'pnpm выдал ошибку: чаще всего реестр из первого окна не запущен (`.npmrc` ведёт на localhost:4873).' }],
        sample: `
Done in 2.6s using pnpm v10.34.9
🦋 changeset v3.0.3

Packages to be bumped:
`,
      },
      hints: ['Если `git init -b main` не поддерживается старым git, выполните `git init -q` и после первого коммита `git branch -M main`.'],
    },
    {
      title: 'Файл-намерение и расчёт версий',
      text: 'Разработчик, меняющий `utils`, добавляет файл в `.changeset`. Имя файла любое (инструмент придумывает случайные: `brave-owls-sing.md`), содержимое — то, что разбирает ваша `parseChangeset`. Тип правки здесь `minor`: добавили функцию. `status` показывает, какие пакеты получат новые версии.',
      commands: `
cat > .changeset/brave-owls-sing.md <<'EOF'
---
"@acme/utils": minor
---

Добавили formatMoney
EOF
npx changeset status
`,
      check: {
        type: 'question',
        question: 'Какие пакеты получат новую версию? Подумайте про записи зависимостей, затем сверьтесь с выводом.',
        options: [
          { text: 'Только `@acme/utils` (1.2.0 → 1.3.0). У `ui` запись `workspace:^`, при публикации она станет `^1.2.0`, а 1.3.0 под неё подходит.', correct: true, explain: 'Верно: в выводе только `- minor / @acme/utils`. Потребитель получает новую версию лишь тогда, когда версия зависимости перестаёт подходить под его запись. Вы это считали в `planRelease`.' },
          { text: '`@acme/utils` и `@acme/ui` (patch): потребитель всегда поднимается вслед.', explain: 'Так было бы для `workspace:*` (точная версия в архиве). Для `workspace:^` и minor — нет.' },
          { text: '`@acme/utils`, `@acme/ui` и `web`: каскад идёт до самого верха.', explain: 'Каскад идёт, только пока версии выходят из диапазонов; здесь он не начался. К тому же `web` — приватное приложение, версию ему не дают.' },
          { text: 'Никто: changesets сам ничего не считает, пока не выполнен `version`.', explain: '`status` как раз показывает расчёт заранее, без изменения файлов.' },
        ],
      },
    },
    {
      title: 'Ломающая правка: каскад',
      text: 'Теперь второй файл: из `utils` убрали функцию — это **major**. Два файла на один пакет — норма: побеждает самый сильный. Новая версия `utils` будет 2.0.0, а она не подходит под `^1.2.0` в `ui` — значит `ui` нужно выпустить заново (patch). Проверим, а затем применим: `version` потребляет файлы-намерения, поднимает версии, пишет CHANGELOG и удаляет прочитанные файлы.',
      commands: `
cat > .changeset/calm-pens-wave.md <<'EOF'
---
"@acme/utils": major
---

Убрали formatDate: используйте Intl.DateTimeFormat
EOF
npx changeset status
npx changeset version
git status --short
cat packages/utils/CHANGELOG.md
cat packages/ui/CHANGELOG.md
grep '"version"' packages/*/package.json
`,
      expected: 'в `status`: `major — @acme/utils`, `patch — @acme/ui`; версии 2.0.0 и 2.0.1; в CHANGELOG пакета `utils` разделы Major и Minor; у `ui` — «Updated dependencies».',
      check: {
        type: 'output',
        prompt: 'Вставь вывод всех команд:',
        rules: [
          { re: '- major\\s+- @acme/utils', fail: 'В статусе `@acme/utils` должен быть в разделе `major`: самый сильный из двух файлов.' },
          { re: '- patch\\s+- @acme/ui', fail: '`@acme/ui` должен получить `patch`: версия 2.0.0 не подходит под `^1.2.0`.' },
          { re: '"version": "2\\.0\\.1"', fail: 'У `@acme/ui` ожидается версия 2.0.1.' },
        ],
        sample: `
🦋 changeset v3.0.3

Packages to be bumped:
- major
  - @acme/utils

- patch
  - @acme/ui

🦋 changeset v3.0.3

All files have been updated. Review them and commit at your leisure
 M packages/ui/package.json
 M packages/utils/package.json
?? packages/ui/CHANGELOG.md
?? packages/utils/CHANGELOG.md
# @acme/utils

## 2.0.0

### Major Changes

- Убрали formatDate: используйте Intl.DateTimeFormat

### Minor Changes

- Добавили formatMoney
# @acme/ui

## 2.0.1

### Patch Changes

- Updated dependencies
- Updated dependencies
  - @acme/utils@2.0.0
packages/ui/package.json:  "version": "2.0.1",
packages/utils/package.json:  "version": "2.0.0",
`,
      },
      hints: ['Если в `status` нет `@acme/ui`, проверьте, что в `packages/ui/package.json` стоит `workspace:^`, а не `workspace:*` или другая запись.'],
    },
    {
      title: 'Публикация монорепо',
      text: '`pnpm install` после `version` обязателен: версии пакетов поменялись, и pnpm должен обновить свои сведения о рабочем пространстве. Без него `changeset publish` падает (мы это проверили): `ERR_PNPM_CANNOT_RESOLVE_WORKSPACE_PROTOCOL`. Дальше `changeset publish` сам смотрит, каких версий в реестре ещё нет, публикует их и ставит git-теги вида `@acme/utils@2.0.0`. Приложение `web` приватное, его он пропускает. Главное в конце: во что превратилась запись `workspace:^` в опубликованном `ui`.',
      commands: `
npx -y pnpm@10 install
git add -A
git commit -qm "Version Packages"
npx changeset publish
git tag
npm view @acme/ui version dependencies
`,
      expected: 'в выводе `publish` — `@acme/utils@2.0.0` и `@acme/ui@2.0.1` как опубликованные; `git tag` показывает два тега; в `dependencies` у `ui` — `{ \'@acme/utils\': \'^2.0.0\' }`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `npx changeset publish`, `git tag` и `npm view`:',
        rules: [
          { re: '@acme/utils@2\\.0\\.0', fail: 'Не опубликован `@acme/utils@2.0.0`.' },
          { re: '@acme/ui@2\\.0\\.1', fail: 'Не опубликован `@acme/ui@2.0.1`.' },
          { re: "'@acme/utils': '\\^2\\.0\\.0'", fail: 'В опубликованном `ui` зависимость должна быть `^2.0.0`: `workspace:^` подменён версией.' },
        ],
        reject: [{ re: 'ERR_PNPM', fail: 'Публикация упала. Выполните `npx -y pnpm@10 install` и повторите `npx changeset publish` — он доделает то, что не опубликовано.' }],
        sample: `
🦋 changeset v3.0.3

These packages will be published as they were not found in the registry:
@acme/ui@2.0.1
@acme/utils@2.0.0
0 packages are already published.
@acme/ui@2.0.1
@acme/utils@2.0.0
◇  Created git tags.
@acme/ui@2.0.1
@acme/utils@2.0.0
version = '2.0.1'
dependencies = { '@acme/utils': '^2.0.0' }
`,
      },
    },
    {
      title: 'Prerelease-режим',
      text: 'Хотим выпустить бету новой функции. `pre enter beta` включает режим: `version` теперь выдаёт `…-beta.N`, а `publish` ставит тег `beta`, не трогая `latest`. `pre exit` выключает режим; следующий `version` соберёт настоящие версии и объединит описания. Обратите внимание: `ui` тоже получил бету, хотя мы его не меняли, — каскад: пререлиз `utils` не подходит под `^2.0.0` (пререлизы в диапазон не входят).',
      commands: `
npx changeset pre enter beta
cat > .changeset/quick-lions-run.md <<'EOF'
---
"@acme/utils": minor
---

Добавили formatPercent
EOF
npx changeset version
npx -y pnpm@10 install
git add -A
git commit -qm "Version Packages (beta)"
npx changeset publish
npm view @acme/utils dist-tags
npm view @acme/ui dist-tags
npx changeset pre exit
npx changeset version
grep '"version"' packages/*/package.json
`,
      expected: 'версии `2.1.0-beta.0` и `2.0.2-beta.0`; `dist-tags` у `utils`: `latest: 2.0.0`, `beta: 2.1.0-beta.0`; после `pre exit` и `version` — обычные `2.1.0` и `2.0.2`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд `npm view … dist-tags` и последней `grep`:',
        rules: [
          { re: "latest: '2\\.0\\.0', beta: '2\\.1\\.0-beta\\.0'", fail: 'У `utils` `latest` должен остаться на 2.0.0, а `beta` указывать на 2.1.0-beta.0.' },
          { re: '"version": "2\\.1\\.0"', fail: 'После `pre exit` и `version` у `utils` ожидается обычная версия 2.1.0.' },
        ],
        sample: `
{ latest: '2.0.0', beta: '2.1.0-beta.0' }
{ latest: '2.0.1', beta: '2.0.2-beta.0' }
packages/ui/package.json:  "version": "2.0.2",
packages/utils/package.json:  "version": "2.1.0",
`,
      },
    },
  ],
  cleanup: `
# в первой вкладке остановите реестр (Ctrl+C), затем:
cd ../..
rm -rf pub-lab
`,
});
