import { exercise, lab, quiz } from '../../src/data/types';
import { HAS_CODE, PARSE_DOCKERFILE_CODE } from './docker-helpers';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).

// Общий кусок для .dockerignore и COPY: сопоставление пути с шаблоном по сегментам (* и ? внутри имени, ** — любое число папок).
const SEG_CODE = String.raw`
function segMatch(pattern, name) {
  const source = pattern.replace(/[.+^(){}|$[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]');
  return new RegExp('^' + source + '$').test(name);
}

function matchSegs(p, i, s, j) {
  if (i === p.length) return j === s.length;
  if (p[i] === '**') {
    for (let k = j; k <= s.length; k++) if (matchSegs(p, i + 1, s, k)) return true;
    return false;
  }
  return j < s.length && segMatch(p[i], s[j]) && matchSegs(p, i + 1, s, j + 1);
}
`;

// ---------------------------------------------------------------------------
// 1. isIgnored (M)
// ---------------------------------------------------------------------------

const IGNORE_CODE = String.raw`
function parseIgnore(text) {
  const rules = [];
  for (const raw of text.split(/\r?\n/)) {
    let line = raw.trim();
    if (line === '' || line.startsWith('#')) continue;
    let negate = false;
    if (line.startsWith('!')) { negate = true; line = line.slice(1).trim(); }
    line = line.replace(/^\.\//, '').replace(/^\/+/, '').replace(/\/+$/, '');
    if (line !== '') rules.push({ negate, segments: line.split('/') });
  }
  return rules;
}

function isIgnored(text, path) {
  const parts = path.replace(/^\.\//, '').split('/');
  let ignored = false;
  for (const rule of parseIgnore(text)) {
    let hit = false;
    for (let k = 1; k <= parts.length && !hit; k++) hit = matchSegs(rule.segments, 0, parts.slice(0, k), 0);
    if (hit) ignored = !rule.negate;
  }
  return ignored;
}
`;

export const isIgnoredExercise = exercise({
  id: 'docker-is-ignored',
  title: 'isIgnored: что не попадёт в контекст сборки (.dockerignore)',
  level: 'M',
  starter: String.raw`
// Файл .dockerignore перечисляет пути, которые НЕ нужно отправлять Docker при сборке (node_modules, .git, логи…).
// isIgnored(text, path) -> true, если путь исключён. text — содержимое .dockerignore, path — путь относительно корня контекста ('src/app.js').
//
// Правила чтения файла:
//   • Строки по «\n» (допустим «\r\n»); пробелы по краям строки убираются; пустые строки и строки, начинающиеся с «#», пропускаются.
//   • Начальные «./» и «/» и конечный «/» у шаблона отбрасываются: '/dist', './dist' и 'dist/' — одно и то же.
//   • Шаблон ПРИВЯЗАН К КОРНЮ контекста (в отличие от .gitignore): '*.log' подходит к 'a.log', но НЕ к 'src/a.log'. Чтобы поймать в любой папке — '**/*.log'.
// Шаблон — набор частей, разделённых «/». Часть сравнивается с одним именем в пути:
//   • «*» — любые символы, кроме «/» (в том числе ни одного): 'docs/*.md' подходит к 'docs/a.md', но не к 'docs/x/a.md';
//   • «?» — ровно один символ, кроме «/»;
//   • всё остальное — буквально (точка, плюс, скобки — обычные символы);
//   • часть «**» — любое число папок, в том числе ни одной: 'a/**/c.txt' подходит к 'a/c.txt', 'a/b/c.txt', 'a/b/d/c.txt'.
// Шаблон подходит к пути, если он подходит к самому пути ИЛИ к любой его папке-предку: 'node_modules' исключает и 'node_modules/react/index.js'.
// Строка с «!» в начале — исключение из исключения (файл возвращается в контекст). Правила применяются по порядку, побеждает ПОСЛЕДНЕЕ подошедшее;
// если не подошло ни одно, путь не исключён. Строка из одного «!» или пустой шаблон ничего не значат.
function isIgnored(text, path) {
  return false;
}
`,
  solution: SEG_CODE + IGNORE_CODE,
  tests: String.raw`
it('папка исключается вместе с содержимым, но только в корне контекста', () => {
  const rules = 'node_modules\n.git';
  expect(isIgnored(rules, 'node_modules')).toBe(true);
  expect(isIgnored(rules, 'node_modules/react/index.js')).toBe(true);
  expect(isIgnored(rules, '.git/config')).toBe(true);
  expect(isIgnored(rules, 'src/node_modules/x.js')).toBe(false);
  expect(isIgnored(rules, 'node_modules_backup/a.js')).toBe(false);
  expect(isIgnored(rules, 'src/app.js')).toBe(false);
});

it('«*» не пересекает папки: *.log — только корень', () => {
  expect(isIgnored('*.log', 'a.log')).toBe(true);
  expect(isIgnored('*.log', 'src/a.log')).toBe(false);
  expect(isIgnored('*.log', 'a.log.txt')).toBe(false);
  expect(isIgnored('docs/*.md', 'docs/a.md')).toBe(true);
  expect(isIgnored('docs/*.md', 'docs/x/a.md')).toBe(false);
  expect(isIgnored('*', 'anything.txt')).toBe(true);
});

it('«**» — любое число папок, включая ноль', () => {
  expect(isIgnored('**/*.log', 'a.log')).toBe(true);
  expect(isIgnored('**/*.log', 'src/a.log')).toBe(true);
  expect(isIgnored('**/*.log', 'a/b/c/d.log')).toBe(true);
  expect(isIgnored('**/*.log', 'a/b/c/d.txt')).toBe(false);
  expect(isIgnored('a/**/c.txt', 'a/c.txt')).toBe(true);
  expect(isIgnored('a/**/c.txt', 'a/b/c.txt')).toBe(true);
  expect(isIgnored('a/**/c.txt', 'a/b/d/c.txt')).toBe(true);
  expect(isIgnored('a/**/c.txt', 'x/a/c.txt')).toBe(false);
  expect(isIgnored('**/node_modules', 'packages/ui/node_modules/react/index.js')).toBe(true);
});

it('«?» — ровно один символ, но не «/»', () => {
  expect(isIgnored('file?.txt', 'file1.txt')).toBe(true);
  expect(isIgnored('file?.txt', 'file10.txt')).toBe(false);
  expect(isIgnored('file?.txt', 'file.txt')).toBe(false);
  expect(isIgnored('a?b', 'a/b')).toBe(false);
});

it('спецсимволы регулярных выражений в шаблоне — обычные символы', () => {
  expect(isIgnored('a+b.txt', 'a+b.txt')).toBe(true);
  expect(isIgnored('a+b.txt', 'aab.txt')).toBe(false);
  expect(isIgnored('a.b', 'axb')).toBe(false);
  expect(isIgnored('file(1).txt', 'file(1).txt')).toBe(true);
  expect(isIgnored('a$b', 'a$b')).toBe(true);
});

it('начальные «./» и «/» и конечный «/» не меняют смысла', () => {
  for (const rule of ['dist', '/dist', './dist', 'dist/', '/dist/']) {
    expect(isIgnored(rule, 'dist/index.js')).toBe(true);
    expect(isIgnored(rule, 'src/dist/index.js')).toBe(false);
  }
  expect(isIgnored('dist', './dist/a.js')).toBe(true);
});

it('исключение «!» возвращает файл; побеждает последнее подошедшее правило', () => {
  expect(isIgnored('*.md\n!README.md', 'README.md')).toBe(false);
  expect(isIgnored('*.md\n!README.md', 'CHANGELOG.md')).toBe(true);
  expect(isIgnored('*.md\n!README.md\nREADME.md', 'README.md')).toBe(true);
  expect(isIgnored('!README.md\n*.md', 'README.md')).toBe(true);
  expect(isIgnored('!README.md', 'README.md')).toBe(false);
});

it('исключение внутри исключённой папки', () => {
  const rules = 'node_modules\n!node_modules/keep.txt';
  expect(isIgnored(rules, 'node_modules/keep.txt')).toBe(false);
  expect(isIgnored(rules, 'node_modules/other.txt')).toBe(true);
  expect(isIgnored('*\n!src', 'src/a.js')).toBe(false);
  expect(isIgnored('*\n!src', 'other.js')).toBe(true);
});

it('комментарии, пустые строки, пробелы и окончания Windows', () => {
  const rules = '# логи\n\n  dist  \r\n#node_modules\r\n*.tmp\r\n';
  expect(isIgnored(rules, 'dist/a.js')).toBe(true);
  expect(isIgnored(rules, 'x.tmp')).toBe(true);
  expect(isIgnored(rules, 'node_modules/a.js')).toBe(false);
  expect(isIgnored(rules, '#node_modules')).toBe(false);
});

it('пустой файл и пустые шаблоны ничего не исключают', () => {
  expect(isIgnored('', 'a.js')).toBe(false);
  expect(isIgnored('\n\n', 'a.js')).toBe(false);
  expect(isIgnored('/\n!', 'a.js')).toBe(false);
});

it('сам Dockerfile и файлы в подпапках: привязка к корню', () => {
  expect(isIgnored('Dockerfile', 'Dockerfile')).toBe(true);
  expect(isIgnored('Dockerfile', 'sub/Dockerfile')).toBe(false);
  expect(isIgnored('**/Dockerfile*', 'sub/Dockerfile.dev')).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Разобрать файл в правила', text: "Каждая значимая строка превращается в правило `{ negate, segments }`: уберите пробелы, пропустите пустые и `#`, отделите `!`, срежьте `./`, `/` в начале и `/` в конце, остальное разрежьте по `/`.", code: "line = line.replace(/^\\.\\//, '').replace(/^\\/+/, '').replace(/\\/+$/, '');\nrules.push({ negate, segments: line.split('/') });" },
      { title: 'Сопоставить части с именами', text: "Часть шаблона сравнивается с одним именем из пути: `*` превращается в «любые символы кроме `/`», `?` — в «один символ кроме `/`», остальные спецсимволы экранируются (перед ними ставится `\\`), чтобы точка и плюс считались обычными символами, а не командами регулярного выражения. Часть `**` — особая: она может «съесть» любое число имён, в том числе ни одного. Это удобно написать рекурсией.", code: "if (p[i] === '**') {\n  for (let k = j; k <= s.length; k++) if (matchSegs(p, i + 1, s, k)) return true;\n  return false;\n}" },
      { title: 'Путь или любой предок', text: "Правило подходит, если оно подходит ко всему пути либо к его началу (папке-предку): так шаблон `node_modules` исключает всё внутри. Проверяйте префиксы пути длиной от 1 до n сегментов.", code: "for (let k = 1; k <= parts.length && !hit; k++) hit = matchSegs(rule.segments, 0, parts.slice(0, k), 0);" },
      { title: 'Последнее слово за последним правилом', text: "Идите по правилам по порядку и на каждое подошедшее записывайте `ignored = !rule.negate`. Так `*.md` затем `!README.md` возвращает файл, а третья строка `README.md` снова исключает его.", code: "if (hit) ignored = !rule.negate;" },
    ],
    mistakes: [
      "Считать `*.log` «любой лог в любой папке», как в `.gitignore`: в `.dockerignore` шаблон привязан к корню, нужен `**/*.log`.",
      "Не экранировать спецсимволы: шаблон `a+b.txt`, превращённый в регулярное выражение, ловит `aab.txt`.",
      "Проверять только сам путь, но не его папки-предки: `node_modules` перестанет исключать `node_modules/react/index.js`.",
      "Брать первое подошедшее правило вместо последнего: исключения `!` перестанут работать.",
    ],
  },
  hints: [
    "Для каждой строки получите список `segments`; для сравнения одной части с одним именем используйте регулярное выражение, собранное из `*` и `?`.",
    "`**` — отдельный случай: пробуйте все длины пропуска, включая нулевую.",
    "Проверьте шаблон на каждом префиксе пути; запомните результат последнего подошедшего правила.",
  ],
});

// ---------------------------------------------------------------------------
// 2. copiedFiles (M)
// ---------------------------------------------------------------------------

const COPIED_CODE = String.raw`
function copiedFiles(args, files) {
  let words;
  if (args.trim().startsWith('[')) {
    try { words = JSON.parse(args); } catch (e) { words = args.trim().split(/\s+/); }
  } else words = args.trim().split(/\s+/);
  if (words.some((w) => /^--from=/.test(w))) return [];
  const sources = words.filter((w) => !/^--/.test(w)).slice(0, -1);
  const result = new Set();
  for (const raw of sources) {
    const src = raw.replace(/^\.\//, '').replace(/^\/+/, '').replace(/\/+$/, '');
    for (const file of files) {
      if (src === '' || src === '.') { result.add(file); continue; }
      const parts = file.split('/');
      const segs = src.split('/');
      for (let k = 1; k <= parts.length; k++) {
        if (matchSegs(segs, 0, parts.slice(0, k), 0)) { result.add(file); break; }
      }
    }
  }
  return [...result].sort();
}
`;

export const copiedFilesExercise = exercise({
  id: 'docker-copied-files',
  title: 'copiedFiles: какие файлы возьмёт COPY',
  level: 'M',
  starter: String.raw`
// Слой COPY зависит от файлов, которые он копирует. Чтобы понять, когда кэш слоя сломается, нужно знать, КАКИЕ файлы контекста он берёт.
// copiedFiles(args, files) -> массив путей из files (по алфавиту, без повторов), которые скопирует инструкция COPY с такими аргументами.
//   args — всё после слова COPY: 'package*.json ./', '--chown=node:node src ./src', '["src", "./app"]';
//   files — пути файлов контекста ('package.json', 'src/index.js'; без начального «./»).
// Правила:
//   • Слова-флаги (начинаются с «--», например --chown=…) — не пути. Если среди них есть --from=…, файлы берутся не из контекста: результат [].
//   • Аргументы бывают обычной строкой (слова через пробел) или JSON-массивом строк; последнее слово — назначение, все остальные — источники.
//   • Источник: '.' (или './', или пусто после очистки) — все файлы; имя файла — этот файл; папка ('src' или 'src/') — все файлы внутри неё;
//     шаблон с «*» и «?» — как в .dockerignore: по частям пути, «*» не пересекает «/» ('*.json' — только корень), «**» — любое число папок.
//     Шаблон подходит к файлу, если подходит к самому пути ИЛИ к любой его папке-предку (шаблон 'sr*' берёт всё содержимое папки 'src').
//   • Начальные «./» и «/» и конечный «/» в источнике отбрасываются.
// Готовы (из прошлой задачи): segMatch(часть, имя) и matchSegs(части шаблона, i, части пути, j).
${SEG_CODE}
function copiedFiles(args, files) {
  return [];
}
`,
  solution: SEG_CODE + COPIED_CODE,
  tests: String.raw`
const FILES = ['package.json', 'package-lock.json', 'src/index.js', 'src/lib/util.js', 'README.md', 'public/logo.png'];
const ALL = [...FILES].sort();

it('точка — всё содержимое контекста', () => {
  expect(copiedFiles('. .', FILES)).toEqual(ALL);
  expect(copiedFiles('./ /app/', FILES)).toEqual(ALL);
});

it('шаблон package*.json берёт два файла, но не глубже корня', () => {
  expect(copiedFiles('package*.json ./', FILES)).toEqual(['package-lock.json', 'package.json']);
  expect(copiedFiles('*.json .', [...FILES, 'src/data.json'])).toEqual(['package-lock.json', 'package.json']);
});

it('папка берёт всё внутри — с косой чертой и без', () => {
  expect(copiedFiles('src ./src', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
  expect(copiedFiles('src/ ./src/', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
  expect(copiedFiles('./src /app/src', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
  expect(copiedFiles('/src ./', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
  expect(copiedFiles('src/lib ./lib', FILES)).toEqual(['src/lib/util.js']);
});

it('конкретный файл и несколько источников', () => {
  expect(copiedFiles('src/index.js .', FILES)).toEqual(['src/index.js']);
  expect(copiedFiles('package.json README.md ./', FILES)).toEqual(['README.md', 'package.json']);
  expect(copiedFiles('package.json package*.json ./', FILES)).toEqual(['package-lock.json', 'package.json']);
});

it('шаблон, подошедший к папке, берёт всё её содержимое', () => {
  expect(copiedFiles('sr* ./', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
  expect(copiedFiles('?ublic ./', FILES)).toEqual(['public/logo.png']);
  expect(copiedFiles('**/*.js .', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
});

it('флаги пропускаются; --from — не из контекста', () => {
  expect(copiedFiles('--chown=node:node src ./src', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
  expect(copiedFiles('--chown=node:node --chmod=755 package.json ./', FILES)).toEqual(['package.json']);
  expect(copiedFiles('--from=build /app/dist ./', FILES)).toEqual([]);
  expect(copiedFiles('--chown=a:b --from=build /x /y', FILES)).toEqual([]);
});

it('JSON-форма аргументов', () => {
  expect(copiedFiles('["src", "./app"]', FILES)).toEqual(['src/index.js', 'src/lib/util.js']);
  expect(copiedFiles('["package.json", "README.md", "./"]', FILES)).toEqual(['README.md', 'package.json']);
});

it('ничего не подошло — пустой список; путь, который лишь начинается так же, не считается', () => {
  expect(copiedFiles('nothing ./', FILES)).toEqual([]);
  expect(copiedFiles('src/in ./', FILES)).toEqual([]);
  expect(copiedFiles('pack ./', FILES)).toEqual([]);
});

it('результат отсортирован и без повторов, вход не меняется', () => {
  const files = ['b.txt', 'a.txt', 'dir/c.txt'];
  const copy = [...files];
  expect(copiedFiles('. . ', files)).toEqual(['a.txt', 'b.txt', 'dir/c.txt']);
  expect(copiedFiles('a.txt a.txt .', files)).toEqual(['a.txt']);
  expect(copiedFiles('dir dir/c.txt ./', files)).toEqual(['dir/c.txt']);
  expect(files).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Слова, флаги, назначение', text: "Разберите аргументы в список слов (JSON-массив — через `JSON.parse`, иначе `split` по пробелам). Если есть `--from=`, файлы не из контекста: пустой результат. Остальные флаги отбросьте, а последнее слово — это назначение, а не источник.", code: "const sources = words.filter((w) => !/^--/.test(w)).slice(0, -1);" },
      { title: 'Очистить источник', text: "Уберите `./` и `/` в начале и `/` в конце: `./src/` — это `src`. Источник `.` (или пустой после очистки) означает «все файлы».", code: "const src = raw.replace(/^\\.\\//, '').replace(/^\\/+/, '').replace(/\\/+$/, '');" },
      { title: 'Файл, папка или шаблон — одним правилом', text: "Файл подходит, если источник совпал с самим путём файла или с одним из его начал (папок-предков). Это то же сопоставление по частям, что в `.dockerignore`, поэтому берите готовую `matchSegs`: точное имя, папка и шаблон со звёздочкой обрабатываются одинаково.", code: "for (let k = 1; k <= parts.length; k++) if (matchSegs(segs, 0, parts.slice(0, k), 0)) { result.add(file); break; }" },
    ],
    mistakes: [
      "Считать последнее слово источником: `COPY package.json ./` — это один источник (`package.json`), а `./` — назначение.",
      "Искать совпадение «начинается с» по тексту: источник `src/in` ошибочно возьмёт `src/index.js`. Сравнивайте по целым частям пути.",
      "Забыть про `--from`: слой, копирующий из другой стадии, от файлов контекста не зависит.",
      "Вернуть повторы или произвольный порядок: результат нужно отсортировать и убрать дубликаты.",
    ],
  },
  hints: [
    "Источники — все слова без флагов, кроме последнего.",
    "Проверяйте каждый префикс пути файла (`parts.slice(0, k)`): так одним правилом работают файл, папка и шаблон.",
    "Соберите результат в `Set`, в конце отсортируйте.",
  ],
});

// ---------------------------------------------------------------------------
// 3. rebuiltLayers (M)
// ---------------------------------------------------------------------------

const REBUILT_CODE = String.raw`
function rebuiltLayers(instructions, files, changed) {
  const changedSet = new Set(changed);
  let first = -1;
  instructions.forEach((item, index) => {
    if (first !== -1 || (item.name !== 'COPY' && item.name !== 'ADD')) return;
    if (copiedFiles(item.args, files).some((p) => changedSet.has(p))) first = index;
  });
  if (first === -1) return [];
  const result = [];
  for (let i = first; i < instructions.length; i++) if (instructions[i].name !== 'FROM') result.push(i);
  return result;
}
`;

export const rebuiltLayersExercise = exercise({
  id: 'docker-rebuilt-layers',
  title: 'rebuiltLayers: какие слои пересоберутся после правки файла',
  level: 'M',
  starter: String.raw`
// Docker кэширует слои: если инструкция и копируемые ею файлы не изменились, слой берётся из кэша. Но стоит одному слою измениться — ВСЕ слои ниже
// пересобираются заново (каждый слой строится поверх предыдущего).
// rebuiltLayers(instructions, files, changed) -> массив номеров инструкций (с нуля, по возрастанию), которые выполнятся заново.
//   instructions — результат parseDockerfile; files — все пути контекста, которые есть до или после правки; changed — изменённые, добавленные и удалённые пути.
// Правило: найти ПЕРВУЮ инструкцию COPY или ADD, среди копируемых файлов которой (готовая copiedFiles) есть хотя бы один изменённый путь.
//   Результат — эта инструкция и все после неё, КРОМЕ инструкций FROM (они только выбирают основу). Такой инструкции нет — [].
//   Остальные инструкции (RUN, ENV, WORKDIR…) сами по себе от файлов не зависят: пересобираются, только если стоят ниже изменённого слоя.
// Готовы (из прошлых задач): parseDockerfile, copiedFiles (с segMatch и matchSegs).
${HAS_CODE}${SEG_CODE}${COPIED_CODE}${PARSE_DOCKERFILE_CODE}
function rebuiltLayers(instructions, files, changed) {
  return [];
}
`,
  solution: HAS_CODE + SEG_CODE + COPIED_CODE + PARSE_DOCKERFILE_CODE + REBUILT_CODE,
  tests: String.raw`
const FILES = ['package.json', 'package-lock.json', 'src/index.js', 'src/lib/util.js', 'README.md'];
const GOOD = parseDockerfile(['FROM node:22', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'RUN npm run build', 'CMD ["node", "dist/index.js"]'].join('\n'));
const BAD = parseDockerfile(['FROM node:22', 'WORKDIR /app', 'COPY . .', 'RUN npm ci', 'RUN npm run build', 'CMD ["node", "dist/index.js"]'].join('\n'));

it('правка исходника при правильном порядке: пересобираются только поздние слои', () => {
  expect(rebuiltLayers(GOOD, FILES, ['src/index.js'])).toEqual([4, 5, 6]);
});

it('правка package.json: пересобирается почти всё, кроме FROM и WORKDIR', () => {
  expect(rebuiltLayers(GOOD, FILES, ['package.json'])).toEqual([2, 3, 4, 5, 6]);
  expect(rebuiltLayers(GOOD, FILES, ['package-lock.json', 'src/index.js'])).toEqual([2, 3, 4, 5, 6]);
});

it('правка README (его копирует только COPY . .) — как правка исходника', () => {
  expect(rebuiltLayers(GOOD, FILES, ['README.md'])).toEqual([4, 5, 6]);
});

it('правильный порядок экономит npm ci; неправильный — нет', () => {
  expect(rebuiltLayers(BAD, FILES, ['src/index.js'])).toEqual([2, 3, 4, 5]);
  expect(rebuiltLayers(GOOD, FILES, ['src/index.js']).includes(3)).toBe(false);
  expect(rebuiltLayers(BAD, FILES, ['src/index.js']).includes(3)).toBe(true);
});

it('ничего не изменилось или изменён файл, который никто не копирует', () => {
  expect(rebuiltLayers(GOOD, FILES, [])).toEqual([]);
  const narrow = parseDockerfile('FROM a\nCOPY src ./src\nRUN build');
  expect(rebuiltLayers(narrow, FILES, ['README.md'])).toEqual([]);
  expect(rebuiltLayers(narrow, FILES, ['src/lib/util.js'])).toEqual([1, 2]);
});

it('удалённый и добавленный файлы тоже меняют слой', () => {
  const files = [...FILES, 'src/new.js'];
  expect(rebuiltLayers(GOOD, files, ['src/new.js'])).toEqual([4, 5, 6]);
  expect(rebuiltLayers(GOOD, files, ['src/lib/util.js'])).toEqual([4, 5, 6]);
});

it('COPY --from не зависит от файлов контекста', () => {
  const multi = parseDockerfile(['FROM node AS build', 'COPY . .', 'RUN build', 'FROM nginx', 'COPY --from=build /app/dist /usr/share/nginx/html'].join('\n'));
  expect(rebuiltLayers(multi, FILES, ['src/index.js'])).toEqual([1, 2, 4]);
  const onlyFrom = parseDockerfile(['FROM nginx', 'COPY --from=build /app/dist /html', 'CMD ["nginx"]'].join('\n'));
  expect(rebuiltLayers(onlyFrom, FILES, ['src/index.js'])).toEqual([]);
});

it('ADD тоже считается, а вход не меняется', () => {
  const add = parseDockerfile('FROM a\nADD app.tar.gz /app/\nRUN x');
  expect(rebuiltLayers(add, ['app.tar.gz'], ['app.tar.gz'])).toEqual([1, 2]);
  const copy = JSON.stringify(GOOD);
  const changed = ['src/index.js'];
  rebuiltLayers(GOOD, FILES, changed);
  expect(JSON.stringify(GOOD)).toBe(copy);
  expect(changed).toEqual(['src/index.js']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея: первое изменение ломает всё ниже', text: "Каждый слой строится поверх предыдущего, поэтому кэш работает как цепочка: пока всё совпадает — слои берутся из кэша, после первого несовпадения — пересобирается всё остальное. Значит, ответ определяется ОДНОЙ точкой: первой инструкцией, у которой что-то изменилось.", code: "if (copiedFiles(item.args, files).some((p) => changedSet.has(p))) first = index;" },
      { title: 'Что может измениться у инструкции', text: "У `RUN`, `ENV`, `WORKDIR` кэш зависит только от самого текста инструкции, а он тут не менялся. Файлы влияют только на `COPY` и `ADD`: именно они берут данные из контекста. Поэтому ищем первую такую инструкцию, чьи копируемые файлы пересекаются с `changed`.", code: "if (item.name !== 'COPY' && item.name !== 'ADD') return;" },
      { title: 'Собрать результат', text: "От найденной инструкции до конца вернём все номера, пропустив `FROM`: он только выбирает основу и «пересобираться» не может.", code: "for (let i = first; i < instructions.length; i++) if (instructions[i].name !== 'FROM') result.push(i);" },
    ],
    mistakes: [
      "Вернуть только изменённый COPY: все слои ниже тоже пересобираются, даже если их текст не менялся.",
      "Считать, что правка любого файла ломает всё: слои до первого затронутого COPY остаются в кэше.",
      "Включить в результат FROM или COPY --from: первый только выбирает основу, второй не берёт файлы из контекста.",
    ],
  },
  hints: [
    "Используйте готовую `copiedFiles`: она отвечает, какие файлы копирует инструкция.",
    "Найдите индекс первого затронутого COPY/ADD; всё остальное — цикл до конца.",
  ],
});

// ---------------------------------------------------------------------------
// 4. createBuildCache (S)
// ---------------------------------------------------------------------------

const HASH_CODE = String.raw`
function hash(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16);
}
`;

const BUILD_CACHE_CODE = String.raw`
function createBuildCache() {
  const store = new Set();   // ключи слоёв, которые уже собирались

  return {
    build({ dockerfile, files, dockerignore = '', buildArgs = {}, noCache = false }) {
      const instructions = parseDockerfile(dockerfile);
      const paths = Object.keys(files).filter((p) => !isIgnored(dockerignore, p)).sort();
      let previous = '';
      const steps = instructions.map((item, index) => {
        let material = item.name + ' ' + item.args;
        if (item.name === 'COPY' || item.name === 'ADD') {
          material += '|' + copiedFiles(item.args, paths).map((p) => p + '\x00' + files[p]).join('\x01');
        } else if (item.name === 'ARG') {
          const eq = item.args.indexOf('=');
          const name = (eq === -1 ? item.args : item.args.slice(0, eq)).trim();
          const fallback = eq === -1 ? '' : item.args.slice(eq + 1).trim();
          material += '|' + (has(buildArgs, name) ? buildArgs[name] : fallback);
        }
        const key = hash(previous + '|' + material);
        const hit = !noCache && store.has(key);
        store.add(key);
        previous = key;
        return { index, text: item.name + ' ' + item.args, status: hit ? 'cached' : 'built' };
      });
      const cached = steps.filter((s) => s.status === 'cached').length;
      return { steps, built: steps.length - cached, cached };
    },
  };
}
`;

export const createBuildCacheExercise = exercise({
  id: 'docker-build-cache',
  title: '🔧 createBuildCache: мини-BuildKit с кэшем слоёв',
  level: 'S',
  starter: String.raw`
// Соберём упрощённый сборщик образов: он не строит файловую систему, а лишь решает, какие слои взять из кэша, а какие собрать заново.
//
// createBuildCache() -> { build(options) }; кэш живёт внутри объекта (у каждого createBuildCache свой).
// build({ dockerfile, files, dockerignore, buildArgs, noCache }) -> { steps, built, cached }
//   dockerfile — текст (готова parseDockerfile); files — { путь: содержимое } — контекст сборки; dockerignore — текст .dockerignore (по умолчанию '');
//   buildArgs — значения --build-arg { ИМЯ: 'значение' } (по умолчанию {}); noCache — флаг --no-cache (по умолчанию false).
//   steps — по одному элементу на инструкцию: { index (с нуля), text ('ИМЯ аргументы', имя заглавными), status: 'cached' | 'built' };
//   built и cached — сколько слоёв каждого вида.
//
// Как считается ключ слоя (кэш — цепочка):
//   • материал инструкции — её текст 'ИМЯ аргументы'; у COPY и ADD к нему добавляются копируемые файлы: пути и содержимое, которые выбирает готовая copiedFiles
//     из контекста БЕЗ файлов, исключённых .dockerignore (готова isIgnored); у ARG — ещё и итоговое значение: из buildArgs, если ключ есть,
//     иначе значение по умолчанию из ARG ИМЯ=значение, иначе пусто;
//   • ключ слоя = hash(ключ_предыдущего_слоя + '|' + материал); у первой инструкции предыдущий ключ — пустая строка. Поэтому слой зависит от ВСЕГО, что выше него.
//   • слой 'cached', если его ключ уже встречался в этом кэше и noCache не задан; иначе 'built'. После каждой сборки ключи ВСЕХ слоёв запоминаются
//     (в том числе при noCache): повторная сборка без изменений даёт 'cached', а возврат к прежнему содержимому — снова 'cached'.
//   • Ошибки parseDockerfile пробрасываются.
// Готовы (ваши решения прошлых задач): parseDockerfile, isIgnored (с parseIgnore), copiedFiles (с segMatch и matchSegs) и hash(текст) -> строка.
${HAS_CODE}${SEG_CODE}${IGNORE_CODE}${COPIED_CODE}${PARSE_DOCKERFILE_CODE}${HASH_CODE}
function createBuildCache() {
  return {
    build() {
      return { steps: [], built: 0, cached: 0 };
    },
  };
}
`,
  solution: HAS_CODE + SEG_CODE + IGNORE_CODE + COPIED_CODE + PARSE_DOCKERFILE_CODE + HASH_CODE + BUILD_CACHE_CODE,
  tests: String.raw`
const DF = ['FROM node:22', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'CMD ["node", "index.js"]'].join('\n');
const FILES = { 'package.json': '{"name":"a"}', 'package-lock.json': '{}', 'index.js': 'console.log(1)', 'README.md': '# a' };
const st = (result) => result.steps.map((s) => s.status[0]).join('');   // c — cached, b — built

it('первая сборка: всё собирается; повторная без изменений: всё из кэша', () => {
  const cache = createBuildCache();
  const first = cache.build({ dockerfile: DF, files: FILES });
  expect(st(first)).toBe('bbbbbb');
  expect(first).toMatchObject({ built: 6, cached: 0 });
  expect(first.steps.map((s) => s.text)).toEqual(['FROM node:22', 'WORKDIR /app', 'COPY package*.json ./', 'RUN npm ci', 'COPY . .', 'CMD ["node", "index.js"]']);
  expect(first.steps.map((s) => s.index)).toEqual([0, 1, 2, 3, 4, 5]);
  const second = cache.build({ dockerfile: DF, files: FILES });
  expect(st(second)).toBe('cccccc');
  expect(second).toMatchObject({ built: 0, cached: 6 });
});

it('правка исходника: зависимости остаются в кэше, пересобираются COPY . . и всё после', () => {
  const cache = createBuildCache();
  cache.build({ dockerfile: DF, files: FILES });
  const next = cache.build({ dockerfile: DF, files: { ...FILES, 'index.js': 'console.log(2)' } });
  expect(st(next)).toBe('ccccbb');
});

it('правка package.json: пересобирается всё с COPY package*.json', () => {
  const cache = createBuildCache();
  cache.build({ dockerfile: DF, files: FILES });
  const next = cache.build({ dockerfile: DF, files: { ...FILES, 'package.json': '{"name":"b"}' } });
  expect(st(next)).toBe('ccbbbb');
});

it('плохой порядок: правка любого файла пересобирает npm ci', () => {
  const bad = ['FROM node:22', 'WORKDIR /app', 'COPY . .', 'RUN npm ci', 'CMD ["node", "index.js"]'].join('\n');
  const cache = createBuildCache();
  cache.build({ dockerfile: bad, files: FILES });
  const next = cache.build({ dockerfile: bad, files: { ...FILES, 'README.md': '# changed' } });
  expect(st(next)).toBe('ccbbb');
});

it('файл, который никто не копирует, кэш не трогает', () => {
  const narrow = ['FROM a:1', 'COPY src ./src', 'RUN build'].join('\n');
  const files = { 'src/a.js': '1', 'README.md': 'x' };
  const cache = createBuildCache();
  cache.build({ dockerfile: narrow, files });
  expect(st(cache.build({ dockerfile: narrow, files: { ...files, 'README.md': 'changed' } }))).toBe('ccc');
  expect(st(cache.build({ dockerfile: narrow, files: { ...files, 'src/a.js': '2' } }))).toBe('cbb');
});

it('.dockerignore: исключённые файлы не влияют на ключ; неисключённые влияют', () => {
  const cache = createBuildCache();
  const files = { ...FILES, 'debug.log': 'one', 'node_modules/x/index.js': 'x' };
  const ignore = 'node_modules\n*.log';
  cache.build({ dockerfile: DF, files, dockerignore: ignore });
  expect(st(cache.build({ dockerfile: DF, files: { ...files, 'debug.log': 'two', 'node_modules/x/index.js': 'y' }, dockerignore: ignore }))).toBe('cccccc');
  expect(st(cache.build({ dockerfile: DF, files: { ...files, 'index.js': 'new' }, dockerignore: ignore }))).toBe('ccccbb');
  // без .dockerignore те же файлы ломают кэш COPY . .
  const other = createBuildCache();
  other.build({ dockerfile: DF, files });
  expect(st(other.build({ dockerfile: DF, files: { ...files, 'debug.log': 'two' } }))).toBe('ccccbb');
});

it('--no-cache: всё собирается заново, но следующая обычная сборка снова берёт кэш', () => {
  const cache = createBuildCache();
  cache.build({ dockerfile: DF, files: FILES });
  expect(st(cache.build({ dockerfile: DF, files: FILES, noCache: true }))).toBe('bbbbbb');
  expect(st(cache.build({ dockerfile: DF, files: FILES }))).toBe('cccccc');
});

it('возврат к прежнему содержимому снова даёт попадание в кэш', () => {
  const cache = createBuildCache();
  cache.build({ dockerfile: DF, files: FILES });
  cache.build({ dockerfile: DF, files: { ...FILES, 'index.js': 'v2' } });
  expect(st(cache.build({ dockerfile: DF, files: FILES }))).toBe('cccccc');
});

it('ARG: другое значение пересобирает слой ARG и всё ниже; неизвестный build-arg игнорируется', () => {
  const df = ['FROM a:1', 'COPY app.txt .', 'ARG VERSION=1', 'RUN echo $VERSION', 'CMD ["x"]'].join('\n');
  const files = { 'app.txt': 'a' };
  const cache = createBuildCache();
  cache.build({ dockerfile: df, files });
  expect(st(cache.build({ dockerfile: df, files }))).toBe('ccccc');
  expect(st(cache.build({ dockerfile: df, files, buildArgs: { VERSION: '2' } }))).toBe('ccbbb');
  expect(st(cache.build({ dockerfile: df, files, buildArgs: { VERSION: '1' } }))).toBe('ccccc');
  expect(st(cache.build({ dockerfile: df, files, buildArgs: { OTHER: 'z' } }))).toBe('ccccc');
});

it('изменение Dockerfile: слои до правки в кэше, с правки и ниже — заново; добавление и удаление в конце', () => {
  const cache = createBuildCache();
  cache.build({ dockerfile: DF, files: FILES });
  expect(st(cache.build({ dockerfile: DF.replace('npm ci', 'npm ci --omit=dev'), files: FILES }))).toBe('cccbbb');
  expect(st(cache.build({ dockerfile: DF + '\nEXPOSE 3000', files: FILES }))).toBe('ccccccb');
  expect(st(cache.build({ dockerfile: DF.replace('\nCMD ["node", "index.js"]', ''), files: FILES }))).toBe('ccccc');
});

it('два Dockerfile с общим началом делят слои; разные кэши не пересекаются', () => {
  const cache = createBuildCache();
  cache.build({ dockerfile: DF, files: FILES });
  const sibling = DF.replace('CMD ["node", "index.js"]', 'CMD ["node", "other.js"]');
  expect(st(cache.build({ dockerfile: sibling, files: FILES }))).toBe('cccccb');
  expect(st(createBuildCache().build({ dockerfile: DF, files: FILES }))).toBe('bbbbbb');
});

it('COPY --from не берёт файлы контекста: правки контекста не меняют такой слой', () => {
  const df = ['FROM nginx', 'COPY --from=build /app/dist /html', 'CMD ["nginx"]'].join('\n');
  const cache = createBuildCache();
  cache.build({ dockerfile: df, files: FILES });
  expect(st(cache.build({ dockerfile: df, files: { ...FILES, 'index.js': 'v2', 'new.txt': 'x' } }))).toBe('ccc');
});

it('порядок ключей в files не важен; ошибка разбора пробрасывается', () => {
  const cache = createBuildCache();
  cache.build({ dockerfile: DF, files: { 'a.txt': '1', 'b.txt': '2' } });
  expect(st(cache.build({ dockerfile: DF, files: { 'b.txt': '2', 'a.txt': '1' } }))).toBe('cccccc');
  expect(() => cache.build({ dockerfile: 'FROM a\nBOGUS x', files: {} })).toThrow('unknown instruction');
});
`,
  walkthrough: {
    steps: [
      { title: 'Кэш — это цепочка ключей', text: "Ключ слоя считается от ключа предыдущего слоя и от «материала» своей инструкции. Поэтому изменение одного слоя меняет ключи всех слоёв ниже, и никакой отдельной логики «сломать всё ниже» писать не нужно — она получается сама. Ключ — это хеш: короткий «отпечаток» текста (одинаковый текст даёт одинаковый отпечаток, любое изменение — другой). Память кэша — просто множество (`Set`) ключей, которые уже собирались.", code: "const key = hash(previous + '|' + material);\nconst hit = !noCache && store.has(key);" },
      { title: 'Материал инструкции', text: "У большинства инструкций материал — их текст. У `COPY` и `ADD` к нему добавляются пути и содержимое копируемых файлов (после фильтра `.dockerignore`): именно так правка файла ломает кэш слоя. У `ARG` добавляется значение: из `--build-arg` или по умолчанию.", code: "material += '|' + copiedFiles(item.args, paths).map((p) => p + '\\x00' + files[p]).join('\\x01');" },
      { title: 'Что запоминать и когда', text: "После каждой сборки (даже с `--no-cache`) ключи ВСЕХ слоёв кладутся в `store`. Поэтому следующая сборка без изменений — целиком из кэша, а возврат к старому содержимому снова попадает в старые ключи (как в настоящем Docker: старые слои никуда не делись).", code: "store.add(key);\nprevious = key;" },
    ],
    mistakes: [
      "Сравнивать содержимое слоя «сам с собой», не учитывая предыдущие: тогда изменение верхней инструкции не сломает кэш нижних слоёв, а в Docker ломает.",
      "Не фильтровать контекст через `.dockerignore` до расчёта ключа: лог-файл, изменившийся при каждой сборке, будет ломать кэш `COPY . .`.",
      "Не запоминать ключи при `--no-cache`: сразу после него обычная сборка будет без нужды пересобирать всё.",
      "Хранить в материале порядок файлов как пришёл: объект с теми же файлами в другом порядке не должен ломать кэш — сортируйте пути.",
    ],
  },
  hints: [
    "Сначала только текст инструкции и цепочку ключей; потом COPY/ADD с файлами; потом ARG и `.dockerignore`; потом `--no-cache`.",
    "Не пишите отдельную логику «после изменения всё пересобирается»: цепочка `previous` делает это сама.",
    "Список путей для расчёта: `Object.keys(files)`, без игнорируемых, по алфавиту.",
  ],
});

// ---------------------------------------------------------------------------
// 5. imageSize (J)
// ---------------------------------------------------------------------------

export const imageSizeExercise = exercise({
  id: 'docker-image-size',
  title: 'imageSize: почему удаление файла в следующем слое не уменьшает образ',
  level: 'J',
  starter: String.raw`
// Образ — стопка слоёв только для чтения. Каждый слой хранит файлы, которые он ДОБАВИЛ (или заменил), и пути, которые он УДАЛИЛ.
// imageSize(layers) -> { imageSize, visibleSize, wasted }
//   layers — слои снизу вверх: [{ files: { '/путь': размер_в_байтах }, deleted: ['/путь', …] }]; deleted может отсутствовать.
//   imageSize — сколько занимает образ на диске: сумма размеров файлов ВСЕХ слоёв (удаление в верхнем слое места не освобождает, нижний слой остаётся как есть);
//   visibleSize — сколько занимают файлы, которые видны в итоговой файловой системе;
//   wasted — imageSize − visibleSize («зря занятое место»).
// Как строится итоговая файловая система: слои применяются по порядку; в каждом слое сначала применяется deleted, потом files.
//   • Удаление пути удаляет и всё, что лежит внутри него как папки: удаление '/app' убирает '/app/a.js' (а '/apple' не трогает).
//   • Файл, добавленный повторно, заменяет прежний: видимым считается размер из ВЕРХНЕГО слоя; файл можно удалить в одном слое и снова добавить в более высоком.
function imageSize(layers) {
  return { imageSize: 0, visibleSize: 0, wasted: 0 };
}
`,
  solution: String.raw`
function imageSize(layers) {
  let total = 0;
  const visible = new Map();
  for (const layer of layers) {
    for (const path of layer.deleted || []) {
      for (const key of [...visible.keys()]) {
        if (key === path || key.startsWith(path + '/')) visible.delete(key);
      }
    }
    for (const [path, size] of Object.entries(layer.files || {})) {
      total += size;
      visible.set(path, size);
    }
  }
  let visibleSize = 0;
  for (const size of visible.values()) visibleSize += size;
  return { imageSize: total, visibleSize, wasted: total - visibleSize };
}
`,
  tests: String.raw`
it('обычные слои без удалений: всё видно, ничего не потрачено зря', () => {
  const layers = [{ files: { '/bin/sh': 1000 } }, { files: { '/app/a.js': 200, '/app/b.js': 300 } }];
  expect(imageSize(layers)).toEqual({ imageSize: 1500, visibleSize: 1500, wasted: 0 });
});

it('скачали большой файл в одном слое и удалили в другом: образ не уменьшился', () => {
  const layers = [{ files: { '/bin/sh': 1000 } }, { files: { '/tmp/big.tar': 50000 } }, { files: {}, deleted: ['/tmp/big.tar'] }];
  expect(imageSize(layers)).toEqual({ imageSize: 51000, visibleSize: 1000, wasted: 50000 });
});

it('скачали и удалили в ОДНОМ слое: файла в образе нет вообще', () => {
  const layers = [{ files: { '/bin/sh': 1000 } }, { files: {}, deleted: [] }];
  expect(imageSize(layers)).toEqual({ imageSize: 1000, visibleSize: 1000, wasted: 0 });
});

it('перезапись файла: место занимают обе версии, видна верхняя', () => {
  const layers = [{ files: { '/a': 100 } }, { files: { '/a': 300 } }];
  expect(imageSize(layers)).toEqual({ imageSize: 400, visibleSize: 300, wasted: 100 });
});

it('удаление папки убирает всё внутри, но не соседей с похожим именем', () => {
  const layers = [{ files: { '/app/a.js': 10, '/app/lib/b.js': 20, '/apple': 5 } }, { files: {}, deleted: ['/app'] }];
  expect(imageSize(layers)).toEqual({ imageSize: 35, visibleSize: 5, wasted: 30 });
});

it('удалили в одном слое и снова добавили в более высоком; в слое сначала удаление, потом добавление', () => {
  const layers = [{ files: { '/x': 10 } }, { files: {}, deleted: ['/x'] }, { files: { '/x': 40 } }];
  expect(imageSize(layers)).toEqual({ imageSize: 50, visibleSize: 40, wasted: 10 });
  const sameLayer = [{ files: { '/x': 10 } }, { files: { '/x': 25 }, deleted: ['/x'] }];
  expect(imageSize(sameLayer)).toEqual({ imageSize: 35, visibleSize: 25, wasted: 10 });
});

it('пустой список слоёв и удаление несуществующего', () => {
  expect(imageSize([])).toEqual({ imageSize: 0, visibleSize: 0, wasted: 0 });
  expect(imageSize([{ files: { '/a': 1 }, deleted: ['/nope'] }])).toEqual({ imageSize: 1, visibleSize: 1, wasted: 0 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Два числа: на диске и видно', text: "Размер образа на диске — сумма размеров ВСЕХ слоёв, потому что слой неизменяем: что в нём лежало, то лежит. Видимый размер — то, что останется, если применить слои по порядку (как делает файловая система контейнера).", code: "total += size;          // в образе — всё\nvisible.set(path, size);   // видно — последняя версия" },
      { title: 'Применяем слой', text: "В каждом слое сначала применяем удаления (они убирают и вложенные в удалённый путь файлы), потом добавляем новые файлы. Удаление пути `/app` убирает `/app/a.js`, но не `/apple`: сравнивайте с `path + '/'`.", code: "if (key === path || key.startsWith(path + '/')) visible.delete(key);" },
      { title: 'Вывод для Dockerfile', text: "Раз удаление в следующем слое места не освобождает, скачивать и удалять нужно В ОДНОЙ инструкции `RUN`: `RUN curl … && tar … && rm …`. Тогда лишнего файла нет ни в одном слое.", code: "RUN curl -o /tmp/big.tar … && tar -xf /tmp/big.tar && rm /tmp/big.tar" },
    ],
    mistakes: [
      "Вычитать удалённые файлы из размера образа: слой, где файл был добавлен, никуда не пропал.",
      "Удалять `startsWith(path)` без `/`: удаление `/app` заденет `/apple`.",
      "Считать видимым размер нижнего слоя при перезаписи: видна версия из самого верхнего слоя.",
    ],
  },
  hints: [
    "Заведите `total` для всех добавленных байтов и `Map` «путь → размер» для видимых файлов.",
    "В слое сначала `deleted`, потом `files`.",
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const copyOrderQuiz = quiz({
  id: 'docker-copy-order-quiz',
  level: 'M',
  question: 'В Dockerfile сначала `COPY . .`, а затем `RUN npm ci`. Вы поправили один .js файл и пересобрали образ. Что произойдёт?',
  options: [
    { text: 'Слой COPY . . изменится, поэтому npm ci тоже выполнится заново и скачает все зависимости.', correct: true, explain: 'Кэш — цепочка: слой пересобирается, если изменился он сам или любой слой выше. Копирование файлов проекта поменялось, значит npm ci ниже — тоже. Поэтому сначала копируют только package*.json, ставят зависимости, и лишь потом копируют остальное.' },
    { text: 'Ничего лишнего: Docker понимает, что зависимости не менялись, и берёт npm ci из кэша.', explain: 'Docker не знает, зависит ли RUN от файла. Он сверяет только текст инструкции и то, что лежит выше по цепочке.' },
    { text: 'Пересоберётся только COPY . ., потому что npm ci — другая инструкция.', explain: 'Слои ниже изменившегося всегда пересобираются.' },
    { text: 'Docker выдаст ошибку: порядок инструкций запрещён.', explain: 'Порядок разрешён, просто неэффективен: каждая правка кода будет стоить минуты установки пакетов.' },
  ],
});

export const dockerignoreQuiz = quiz({
  id: 'docker-dockerignore-quiz',
  level: 'M',
  question: 'В .dockerignore есть строка `*.log`. Исключён ли файл `logs/app.log`?',
  options: [
    { text: 'Нет: шаблон привязан к корню контекста и ловит только `app.log` в корне; для любой папки нужно `**/*.log`.', correct: true, explain: 'Здесь .dockerignore отличается от .gitignore, где «*.log» ловит файл в любой папке. Звёздочка не пересекает «/».' },
    { text: 'Да: «*» означает любые символы, включая папки.', explain: 'В .dockerignore «*» не пересекает «/»: логи в подпапках не поймаются.' },
    { text: 'Да, потому что .dockerignore работает как .gitignore.', explain: 'Похоже, но не одинаково: шаблоны .dockerignore привязаны к корню, а в .gitignore строка без «/» ищется на любой глубине.' },
    { text: 'Зависит от того, есть ли файл в Dockerfile.', explain: 'Сначала из контекста выбрасываются исключённые файлы, а уже потом инструкции COPY берут то, что осталось.' },
  ],
});

export const sizeQuiz = quiz({
  id: 'docker-size-quiz',
  level: 'M',
  question: 'В одной инструкции `RUN` вы скачали архив на 200 МБ, а в следующей `RUN rm /tmp/big.tar`. Как изменился размер образа?',
  options: [
    { text: 'Не изменился: архив остался в слое первой инструкции, а удаление записано лишь как «пометка» в следующем слое.', correct: true, explain: 'Слои неизменяемы. Чтобы архива не было в образе, скачивание и удаление нужно писать в ОДНОЙ инструкции RUN (через &&) — тогда в слое файла уже нет.' },
    { text: 'Уменьшился на 200 МБ: файл удалён.', explain: 'Файл удалён из итоговой файловой системы, но слой, где он был создан, остался в образе и занимает те же 200 МБ.' },
    { text: 'Уменьшился вдвое: Docker сжимает слои при удалении.', explain: 'Docker ничего не пересжимает: слои никогда не переписываются.' },
    { text: 'Вырос: удаление — тоже слой, а он весит как файл.', explain: 'Слой с удалением почти ничего не весит (это пометка), но и не уменьшает предыдущие.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const cacheLab = lab({
  id: 'docker-cache-lab',
  samplesFromDocs: true,
  title: 'Кэш слоёв: что пересобирается, а что нет',
  level: 'M',
  goal: 'Собрать образ несколько раз и увидеть на деле, какие шаги берутся из кэша после правки исходника и после правки списка зависимостей; убедиться, что `.dockerignore` сокращает контекст сборки.',
  requires: ['Docker 24+ с BuildKit (включён по умолчанию)'],
  steps: [
    {
      title: 'Подготовь папку и файлы',
      text: 'Вместо настоящих пакетов используем маленькую имитацию. Файл `deps.txt` играет роль `package.json`, а шаг «установка» просто ждёт три секунды: так кэш будет заметен.',
      commands: `
mkdir cachelab && cd cachelab
mkdir src
printf 'react@18\\n' > deps.txt
printf "console.log('v1')\\n" > src/app.js
ls
`,
      expected: 'Печатается deps.txt и src.',
    },
    {
      title: 'Напиши Dockerfile',
      text: 'Порядок как в хороших Dockerfile: сначала то, что меняется редко (`deps.txt` и «установка»), потом то, что меняется часто (`src`). Каждый `RUN` печатает слово, по которому мы увидим, что он действительно выполнялся.',
      file: {
        path: 'Dockerfile',
        code: `FROM alpine:3.20
WORKDIR /app
COPY deps.txt .
RUN echo "installing deps" && sleep 3 && cat deps.txt
COPY src ./src
RUN echo "building" && ls src
`,
      },
    },
    {
      title: 'Первая сборка: всё собирается',
      text: '`--progress=plain` выводит ход сборки обычным текстом. Вывод шагов `RUN` в нём начинается с `#номер время`, мы считаем строки с нашими словами: каждая означает, что шаг выполнялся. Ожидаем по одной строке «installing deps» и «building».',
      commands: `
docker build --progress=plain -t cachelab . > build.log 2>&1
grep -cE '^#[0-9]+ [0-9.]+ installing deps' build.log
grep -cE '^#[0-9]+ [0-9.]+ building' build.log
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд grep (два числа):',
        rules: [{ re: '^1\\s+1$', fail: 'Ожидалось два числа: 1 и 1 (оба шага выполнялись). Если 0 — смотри build.log: сборка могла упасть.' }],
        reject: [{ re: 'ERROR|failed', fail: 'Сборка упала — открой build.log и найди первую строку с ERROR.' }],
        sample: `1
1`,
      },
      hints: ['Если образ alpine:3.20 уже собирался раньше и шаги были закэшированы, очисти кэш: `docker builder prune -f`, и повтори.'],
    },
    {
      title: 'Вторая сборка: всё из кэша',
      text: 'Ничего не менялось: Docker не выполняет ни одного шага, строк со словами нет.',
      commands: `
docker build --progress=plain -t cachelab . > build.log 2>&1
grep -cE '^#[0-9]+ [0-9.]+ installing deps' build.log
grep -cE '^#[0-9]+ [0-9.]+ building' build.log
grep -c CACHED build.log
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод трёх команд grep:',
        rules: [
          { re: '^0\\s+0\\s+[1-9]\\d*$', fail: 'Ожидалось: 0, 0 и положительное число строк CACHED. Если «installing deps» выполнился снова — Dockerfile или файлы менялись между сборками.' },
        ],
        sample: `0
0
6`,
      },
    },
    {
      title: 'Правка исходника: зависимости остаются в кэше',
      text: 'Меняем только `src/app.js`. Слой с «установкой» выше `COPY src` и не зависит от него, поэтому остаётся в кэше; выполняется только «building».',
      commands: `
printf "console.log('v2')\\n" > src/app.js
docker build --progress=plain -t cachelab . > build.log 2>&1
grep -cE '^#[0-9]+ [0-9.]+ installing deps' build.log
grep -cE '^#[0-9]+ [0-9.]+ building' build.log
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд grep:',
        rules: [{ re: '^0\\s+1$', fail: 'Ожидалось 0 и 1: установка зависимостей должна остаться в кэше, а «building» — выполниться.' }],
        sample: `0
1`,
      },
    },
    {
      title: 'Правка зависимостей: ломается всё ниже',
      text: 'Меняем `deps.txt`. Слой `COPY deps.txt` изменился, значит пересобирается и «установка», и всё ниже, включая `COPY src`.',
      commands: `
printf 'react@19\\n' > deps.txt
docker build --progress=plain -t cachelab . > build.log 2>&1
grep -cE '^#[0-9]+ [0-9.]+ installing deps' build.log
grep -cE '^#[0-9]+ [0-9.]+ building' build.log
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод двух команд grep:',
        rules: [{ re: '^1\\s+1$', fail: 'Ожидалось 1 и 1: оба шага должны выполниться заново.' }],
        sample: `1
1`,
      },
    },
    {
      title: 'Большой контекст и .dockerignore',
      text: 'Файлы, которые просят инструкции `COPY`, передаются из контекста демону; в журнале есть строка `transferring context`. Наш основной Dockerfile копирует только `deps.txt` и `src`, поэтому BuildKit не стал бы передавать лишний файл. Сделаем отдельный файл сборки с `COPY . /ctx`, который просит всё, как это часто бывает в проектах. Создадим файл на 20 МБ и посмотрим, сколько передаётся. Потом исключим его через `.dockerignore` и сравним.',
      commands: `
dd if=/dev/zero of=big.bin bs=1048576 count=20 2>/dev/null
printf 'FROM alpine:3.20\nCOPY . /ctx\n' > Dockerfile.ctx
docker build --progress=plain -f Dockerfile.ctx -t cachelab-ctx . 2>&1 | grep "transferring context"
echo "big.bin" > .dockerignore
docker build --progress=plain -f Dockerfile.ctx -t cachelab-ctx . 2>&1 | grep "transferring context"
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод (две строки transferring context):',
        rules: [
          { re: 'transferring context: [0-9.]+\\s?MB', fail: 'В первой строке должно быть около 20 МБ (transferring context: 20.97MB).' },
          { re: 'transferring context: [0-9.]+\\s?k?B\\b', fail: 'После .dockerignore контекст должен стать крошечным (байты или килобайты).' },
        ],
        sample: `#3 transferring context: 20.98MB 0.1s done
#3 transferring context: 1.3kB 0.0s done`,
      },
    },
    {
      title: 'Почему порядок важен',
      text: 'Подведём итог.',
      check: {
        type: 'question',
        question: 'Почему в Dockerfile сначала копируют только файл зависимостей, ставят их, и лишь потом копируют весь исходный код?',
        options: [
          { text: 'Файл зависимостей меняется редко: слой с установкой остаётся в кэше, пока он не изменился, а правки кода пересобирают только слои ниже.', correct: true, explain: 'Так каждая правка кода стоит секунды, а не минуты установки пакетов.' },
          { text: 'Так требует синтаксис Dockerfile.', explain: 'Синтаксис разрешает любой порядок. Порядок влияет только на то, сколько слоёв придётся пересобирать.' },
          { text: 'Так образ получается меньше.', explain: 'Размер образа от порядка почти не зависит; порядок влияет на скорость пересборки.' },
        ],
      },
    },
  ],
  cleanup: `docker rmi cachelab cachelab-ctx
cd .. && rm -rf cachelab`,
});
