import { exercise, lab, quiz } from '../../src/data/types';

// Общие куски. Через String.raw. Внутрь нельзя: обратные кавычки и ${.
// Все решения — обычные функции на строках, массивах и объектах: ни git, ни файловой системы не нужно.

// 1. fileStatus: два символа из `git status --short` для одного файла по трём его версиям.
const FILE_STATUS_CODE = String.raw`
function fileStatus(head, index, work) {
  const codes = [];
  let x = ' ';
  if (head === null && index !== null) x = 'A';
  else if (head !== null && index === null) x = 'D';
  else if (head !== index) x = 'M';
  let y = ' ';
  if (index !== null && work === null) y = 'D';
  else if (index !== null && work !== index) y = 'M';
  if (x !== ' ' || y !== ' ') codes.push(x + y);
  if (index === null && work !== null) codes.push('??');
  return codes;
}
`;

// 2. mergePlan: что сделает git merge и от какого общего предка будет считать слияние.
const MERGE_PLAN_CODE = String.raw`
function mergePlan(parents, current, other) {
  const ancestors = (id) => {
    const seen = new Set();
    const stack = [id];
    while (stack.length > 0) {
      const next = stack.pop();
      if (seen.has(next)) continue;
      seen.add(next);
      for (const parent of parents[next] || []) stack.push(parent);
    }
    return seen;
  };
  const fromCurrent = ancestors(current);
  const fromOther = ancestors(other);
  const common = [...fromCurrent].filter((id) => fromOther.has(id));
  const bases = common.filter((id) => !common.some((x) => x !== id && ancestors(x).has(id)));
  let kind = 'merge';
  if (fromCurrent.has(other)) kind = 'up-to-date';
  else if (fromOther.has(current)) kind = 'fast-forward';
  return { kind, bases: bases.sort() };
}
`;

// 3. merge3: трёхстороннее слияние строк. diffHunks (поиск изменённых блоков) дан ученику готовым.
const DIFF_HUNKS_CODE = String.raw`
// diffHunks(base, side) → блоки, которыми side отличается от base, по порядку.
// Блок { b0, b1, s0, s1 }: строки base[b0..b1) заменены строками side[s0..s1)  (b1 не входит).
//   удаление:  b0 < b1, s0 === s1        вставка:  b0 === b1, s0 < s1        замена:  обе части непустые
function diffHunks(base, side) {
  const n = base.length;
  const m = side.length;
  // table[i][j] — длина самой длинной общей подпоследовательности хвостов base[i..] и side[j..]
  const table = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      table[i][j] = base[i] === side[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const hunks = [];
  let i = 0;
  let j = 0;
  let hunk = null;
  while (i < n || j < m) {
    if (i < n && j < m && base[i] === side[j]) {
      if (hunk) { hunks.push(hunk); hunk = null; }
      i++;
      j++;
      continue;
    }
    if (!hunk) hunk = { b0: i, b1: i, s0: j, s1: j };
    if (j < m && (i === n || table[i][j + 1] >= table[i + 1][j])) { j++; hunk.s1 = j; }
    else { i++; hunk.b1 = i; }
  }
  if (hunk) hunks.push(hunk);
  return hunks;
}
`;

const MERGE3_CODE = String.raw`
function merge3(base, ours, theirs, options) {
  const diff3 = Boolean(options && options.diff3);
  const mine = diffHunks(base, ours);
  const their = diffHunks(base, theirs);
  const out = [];
  let conflicts = 0;
  let pos = 0;
  let a = 0;
  let b = 0;
  const same = (x, y) =>
    x.b0 === y.b0 && x.b1 === y.b1 && ours.slice(x.s0, x.s1).join('\n') === theirs.slice(y.s0, y.s1).join('\n') && x.s1 - x.s0 === y.s1 - y.s0;
  const take = (hunk, side) => {
    out.push(...base.slice(pos, hunk.b0), ...side.slice(hunk.s0, hunk.s1));
    pos = hunk.b1;
  };
  while (a < mine.length || b < their.length) {
    const x = mine[a];
    const y = their[b];
    if (!y || (x && x.b1 < y.b0)) { take(x, ours); a++; continue; }
    if (!x || y.b1 < x.b0) { take(y, theirs); b++; continue; }
    if (same(x, y)) { take(x, ours); a++; b++; continue; }
    const start = Math.min(x.b0, y.b0);
    let end = Math.max(x.b1, y.b1);
    const fromA = [x];
    const fromB = [y];
    a++;
    b++;
    for (let grew = true; grew; ) {
      grew = false;
      if (a < mine.length && mine[a].b0 <= end) { fromA.push(mine[a]); end = Math.max(end, mine[a].b1); a++; grew = true; }
      if (b < their.length && their[b].b0 <= end) { fromB.push(their[b]); end = Math.max(end, their[b].b1); b++; grew = true; }
    }
    const apply = (list, side) => {
      const text = [];
      let at = start;
      for (const hunk of list) {
        text.push(...base.slice(at, hunk.b0), ...side.slice(hunk.s0, hunk.s1));
        at = hunk.b1;
      }
      text.push(...base.slice(at, end));
      return text;
    };
    out.push(...base.slice(pos, start));
    out.push('<<<<<<< ours', ...apply(fromA, ours));
    if (diff3) out.push('||||||| base', ...base.slice(start, end));
    out.push('=======', ...apply(fromB, theirs), '>>>>>>> theirs');
    pos = end;
    conflicts++;
  }
  out.push(...base.slice(pos));
  return { lines: out, conflicts };
}
`;

// 4. resolveConflicts: разобрать маркеры конфликта и выбрать сторону.
const RESOLVE_CODE = String.raw`
function resolveConflicts(text, side) {
  if (side !== 'ours' && side !== 'theirs' && side !== 'both') throw new Error('unknown side: ' + side);
  const isMarker = (line, ch) => line === ch.repeat(7) || line.startsWith(ch.repeat(7) + ' ');
  const out = [];
  let state = 'text';
  let openedAt = 0;
  let conflicts = 0;
  text.split('\n').forEach((line, i) => {
    const at = i + 1;
    if (isMarker(line, '<')) {
      if (state !== 'text') throw new Error('nested conflict at line ' + at);
      state = 'ours';
      openedAt = at;
      conflicts++;
    } else if (isMarker(line, '|')) {
      if (state !== 'ours') throw new Error('unexpected marker at line ' + at);
      state = 'base';
    } else if (line === '=======' && state !== 'text') {
      if (state === 'theirs') throw new Error('unexpected marker at line ' + at);
      state = 'theirs';
    } else if (isMarker(line, '>')) {
      if (state !== 'theirs') throw new Error('unexpected marker at line ' + at);
      state = 'text';
    } else {
      const keep = state === 'text' || (state === 'ours' && side !== 'theirs') || (state === 'theirs' && side !== 'ours');
      if (keep) out.push(line);
    }
  });
  if (state !== 'text') throw new Error('unclosed conflict at line ' + openedAt);
  return { text: out.join('\n'), conflicts };
}
`;

// ---------------------------------------------------------------------------
// 1. fileStatus (J)
// ---------------------------------------------------------------------------

export const fileStatusExercise = exercise({
  id: 'git-basics-file-status',
  title: 'fileStatus: что покажет git status --short',
  level: 'J',
  starter: String.raw`
// У каждого файла в git три версии: в последнем коммите (HEAD), в индексе (то, что попадёт в следующий коммит) и в рабочей папке.
// Содержимое — строка; null означает «файла в этом месте нет». Команда git status --short сравнивает версии попарно
// и печатает для файла две буквы XY:
//   X — индекс против HEAD:         ' ' одинаковы,  'A' в HEAD нет, а в индексе есть,  'D' в HEAD есть, а в индексе нет,  'M' оба есть, но разные
//   Y — рабочая папка против индекса: ' ' одинаковы,  'D' в индексе есть, а в папке нет,  'M' оба есть, но разные
// Если оба символа пробелы — файл «чистый», строки в статусе нет. Если файла нет в индексе, но он есть в папке, это
// «неотслеживаемый» файл: строка '??' (она бывает ОТДЕЛЬНОЙ строкой, см. примеры).
//
// fileStatus(head, index, work) → массив строк статуса: пустой, если вывести нечего; обычно одна строка.
//
// Примеры:
//   fileStatus('a', 'a', 'b')    → [' M']        изменили, но не добавили в индекс
//   fileStatus('a', 'b', 'b')    → ['M ']        изменили и добавили в индекс
//   fileStatus('a', 'b', 'c')    → ['MM']        добавили в индекс, потом изменили ещё раз
//   fileStatus(null, null, 'a')  → ['??']        новый файл, git о нём ещё не знает
//   fileStatus('a', null, 'a')   → ['D ', '??']  выполнили git rm --cached: из индекса удалён, а в папке остался
function fileStatus(head, index, work) {
  return [];
}
`,
  solution: FILE_STATUS_CODE,
  tests: String.raw`
it('чистый файл и файл, которого нигде нет, в статусе не показываются', () => {
  expect(fileStatus('a', 'a', 'a')).toEqual([]);
  expect(fileStatus(null, null, null)).toEqual([]);
  expect(fileStatus('', '', '')).toEqual([]);
});

it('новый файл: ?? до git add, A после, AM если после git add его ещё правили', () => {
  expect(fileStatus(null, null, 'a')).toEqual(['??']);
  expect(fileStatus(null, 'a', 'a')).toEqual(['A ']);
  expect(fileStatus(null, 'a', 'b')).toEqual(['AM']);
  expect(fileStatus(null, 'a', null)).toEqual(['AD']);
});

it('изменённый файл: M в левом столбце — добавлено в индекс, M в правом — нет', () => {
  expect(fileStatus('a', 'a', 'b')).toEqual([' M']);
  expect(fileStatus('a', 'b', 'b')).toEqual(['M ']);
  expect(fileStatus('a', 'b', 'c')).toEqual(['MM']);
});

it('MM бывает и тогда, когда рабочая папка совпала с HEAD: сравнение идёт попарно, а не с HEAD', () => {
  expect(fileStatus('a', 'b', 'a')).toEqual(['MM']);
});

it('удаление: пробел-D — удалили из папки, D-пробел — удалили и добавили удаление в индекс', () => {
  expect(fileStatus('a', 'a', null)).toEqual([' D']);
  expect(fileStatus('a', null, null)).toEqual(['D ']);
});

it('git rm --cached: из индекса удалён, но в папке остался — две строки', () => {
  expect(fileStatus('a', null, 'a')).toEqual(['D ', '??']);
  expect(fileStatus('a', null, 'b')).toEqual(['D ', '??']);
});

it('пустой файл — это файл (пустая строка), а не «нет файла»', () => {
  expect(fileStatus(null, null, '')).toEqual(['??']);
  expect(fileStatus('', '', 'a')).toEqual([' M']);
  expect(fileStatus('a', '', '')).toEqual(['M ']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Две независимые пары',
        text: 'Статус — это два отдельных сравнения. Левая буква: HEAD против индекса. Правая: индекс против рабочей папки. HEAD с рабочей папкой напрямую не сравниваются никогда, поэтому `fileStatus(\'a\', \'b\', \'a\')` — это `MM`, хотя содержимое в папке вернулось к версии из HEAD.',
        code: "let x = ' ';\nlet y = ' ';",
      },
      {
        title: 'Левая буква',
        text: 'Смотрим на `head` и `index`. Нет в HEAD, есть в индексе — `A`. Есть в HEAD, нет в индексе — `D`. Есть в обоих, но строки разные — `M`. Иначе пробел. Проверку на `null` делайте через `===`: пустая строка `\'\'` — это пустой файл, а не его отсутствие.',
        code: "if (head === null && index !== null) x = 'A';\nelse if (head !== null && index === null) x = 'D';\nelse if (head !== index) x = 'M';",
      },
      {
        title: 'Правая буква',
        text: 'Смотрим на `index` и `work`, но только если файл есть в индексе: `D`, если в папке его нет, `M`, если содержимое разное. Если файла в индексе нет, правая буква всегда пробел (а вот отсутствие в индексе при наличии в папке даёт отдельную строку `??`).',
      },
      {
        title: 'Сборка ответа',
        text: 'Если хотя бы одна буква не пробел — добавляем строку `x + y`. Отдельно: нет в индексе, есть в папке — добавляем `\'??\'`. Так для `git rm --cached` получаются две строки: `D ` (индекс против HEAD) и `??` (файл лежит в папке, а git его не отслеживает).',
      },
    ],
    mistakes: [
      'Сравнить рабочую папку сразу с HEAD: потеряется случай `MM`, когда папка совпала с HEAD, а индекс отличается.',
      'Проверять `if (!head)` вместо `head === null`: пустой файл `\'\'` будет считаться «файла нет», и пустой новый файл покажется как `??` вместо `A `.',
      'Забыть пробел в коде: ` M` и `M ` — разные статусы, а не опечатка; пробел означает «в этом столбце изменений нет».',
    ],
  },
  hints: [
    'Заведите две переменные: `let x = \' \'; let y = \' \';`. Левую заполняйте по паре `head`/`index`, правую — по паре `index`/`work`.',
    'Правая буква считается только когда `index !== null`: тогда `work === null` даёт `D`, а `work !== index` даёт `M`.',
    'Строка `??` не зависит от букв: она нужна ровно тогда, когда `index === null && work !== null`. Добавляйте её отдельным `push` после основной строки.',
  ],
});

// ---------------------------------------------------------------------------
// 2. mergePlan (M)
// ---------------------------------------------------------------------------

export const mergePlanExercise = exercise({
  id: 'git-basics-merge-plan',
  title: 'mergePlan: перемотка или настоящее слияние, и от какого предка',
  level: 'M',
  starter: String.raw`
// История git — граф: у каждого коммита есть список родителей (у первого — пустой, у слияния — два).
// Мы стоим на коммите current и вливаем коммит other (git merge other). Результат зависит только от графа.
//
// mergePlan(parents, current, other) → { kind, bases }
//   parents — объект «id коммита → массив id родителей» (например, { a: [], b: ['a'], m: ['b', 'c'] });
//   kind:
//     'up-to-date'   — other уже входит в историю current (other == current или его предок): вливать нечего;
//     'fast-forward' — current входит в историю other: достаточно сдвинуть метку вперёд, новый коммит не нужен;
//     'merge'        — истории разошлись: нужен коммит слияния с двумя родителями.
//   bases — «лучшие общие предки», отсортированные по id: коммиты, которые есть в истории обоих
//           (сам коммит тоже считается своим предком), но такие, что ни один из них не является предком другого общего.
//           Обычно предок один; бывает два и больше (перекрёстные слияния); у историй без общего корня — пустой массив.
//
// Примеры (граф: a ← b ← c, b ← d):
//   mergePlan({ a: [], b: ['a'], c: ['b'], d: ['b'] }, 'c', 'd') → { kind: 'merge', bases: ['b'] }
//   mergePlan(тот же граф, 'b', 'c')                            → { kind: 'fast-forward', bases: ['b'] }
//   mergePlan(тот же граф, 'c', 'b')                            → { kind: 'up-to-date', bases: ['b'] }
function mergePlan(parents, current, other) {
  return { kind: 'merge', bases: [] };
}
`,
  solution: MERGE_PLAN_CODE,
  tests: String.raw`
const G = { a: [], b: ['a'], c: ['b'], d: ['b'], e: ['c', 'd'], f: ['d'] };

it('тот же коммит: вливать нечего, предок — он сам', () => {
  expect(mergePlan(G, 'c', 'c')).toEqual({ kind: 'up-to-date', bases: ['c'] });
});

it('other уже в истории current — ничего не делаем', () => {
  expect(mergePlan(G, 'e', 'c')).toEqual({ kind: 'up-to-date', bases: ['c'] });
  expect(mergePlan(G, 'c', 'a')).toEqual({ kind: 'up-to-date', bases: ['a'] });
});

it('current в истории other — перемотка вперёд', () => {
  expect(mergePlan(G, 'c', 'e')).toEqual({ kind: 'fast-forward', bases: ['c'] });
  expect(mergePlan(G, 'a', 'f')).toEqual({ kind: 'fast-forward', bases: ['a'] });
});

it('расхождение: нужен коммит слияния, база — развилка', () => {
  expect(mergePlan(G, 'c', 'd')).toEqual({ kind: 'merge', bases: ['b'] });
  expect(mergePlan(G, 'd', 'c')).toEqual({ kind: 'merge', bases: ['b'] });
});

it('из общих предков берётся ближайший: после слияния старые развилки не нужны', () => {
  // у e и f общие предки: d, b, a; но b и a — предки d, поэтому база только d
  expect(mergePlan(G, 'e', 'f')).toEqual({ kind: 'merge', bases: ['d'] });
});

it('перекрёстное слияние: у двух коммитов две равноправные базы', () => {
  const X = { r: [], p: ['r'], q: ['r'], m1: ['p', 'q'], m2: ['q', 'p'] };
  expect(mergePlan(X, 'm1', 'm2')).toEqual({ kind: 'merge', bases: ['p', 'q'] });
});

it('истории без общего корня: база пуста', () => {
  const U = { a: [], b: ['a'], x: [], y: ['x'] };
  expect(mergePlan(U, 'b', 'y')).toEqual({ kind: 'merge', bases: [] });
});

it('граф не меняется', () => {
  const copy = JSON.stringify(G);
  mergePlan(G, 'c', 'd');
  expect(JSON.stringify(G)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Предки коммита',
        text: 'Нужна функция «все коммиты, достижимые от `id` через родителей, включая сам `id`». Это обход графа (стеком или рекурсией) с множеством уже посещённых: в истории со слияниями к одному коммиту ведут два пути, и без `seen` он посчитается дважды.',
        code: "const ancestors = (id) => {\n  const seen = new Set();\n  const stack = [id];\n  while (stack.length > 0) {\n    const next = stack.pop();\n    if (seen.has(next)) continue;\n    seen.add(next);\n    for (const parent of parents[next] || []) stack.push(parent);\n  }\n  return seen;\n};",
      },
      {
        title: 'Вид слияния',
        text: 'Если `other` среди предков `current` — `up-to-date`. Иначе, если `current` среди предков `other` — `fast-forward`. Иначе `merge`. Порядок проверок важен: для двух одинаковых коммитов верно и то и другое, и git говорит «Already up to date».',
      },
      {
        title: 'Общие предки',
        text: 'Пересечение двух множеств предков — все общие коммиты. Но нужны не все, а «лучшие»: те, которые не являются предком другого общего коммита. Если общие предки `d`, `b`, `a`, то `b` и `a` лежат в истории `d`, и остаётся один `d`.',
        code: "const common = [...fromCurrent].filter((id) => fromOther.has(id));\nconst bases = common.filter((id) => !common.some((x) => x !== id && ancestors(x).has(id)));",
      },
      {
        title: 'Несколько баз',
        text: 'При перекрёстных слияниях лучших предков бывает два (`p` и `q`: ни один не предок другого). Поэтому ответ — массив, отсортированный для стабильного результата. Когда общих предков нет, массив пуст: git откажется сливать такие истории без флага.',
      },
    ],
    mistakes: [
      'Искать общего предка как «первый общий в списке»: порядок множества случаен, а ближайший предок может оказаться вторым. Нужна именно проверка «не предок другого общего».',
      'Забыть, что коммит — предок самого себя: для `fast-forward` общий предок равен `current`, а для `up-to-date` — `other`.',
      'Обходить граф без множества `seen`: в ромбе из слияния один и тот же коммит посещается дважды, а в больших историях это превращается в экспоненциальный перебор.',
    ],
  },
  hints: [
    'Сначала напишите `ancestors(id)`: множество `Set` от `id` через `parents[id]`, включая сам `id`.',
    'Вид слияния выводится только из двух проверок: `ancestors(current).has(other)` и `ancestors(other).has(current)`.',
    'Базы: `common.filter(id => !common.some(x => x !== id && ancestors(x).has(id)))` — оставляем те общие коммиты, которых нет в истории других общих.',
  ],
});

// ---------------------------------------------------------------------------
// 3. merge3 (S)
// ---------------------------------------------------------------------------

export const merge3Exercise = exercise({
  id: 'git-basics-merge3',
  title: '🔧 merge3: трёхстороннее слияние с конфликтами',
  level: 'S',
  starter: String.raw`
${DIFF_HUNKS_CODE}

// Три версии файла: base — общий предок, ours — наша ветка, theirs — чужая. Это массивы СТРОК (без символа перевода строки).
// merge3(base, ours, theirs, options) → { lines, conflicts } — результат слияния:
//   — блок, изменённый только на одной стороне, берётся с этой стороны;
//   — блок, изменённый одинаково на обеих сторонах (тот же участок base и те же новые строки), берётся один раз;
//   — блоки, которые пересекаются ИЛИ ТОЛЬКО КАСАЮТСЯ (конец одного участка base совпадает с началом другого) и не одинаковы,
//     дают конфликт. Конфликтом покрывается весь участок от начала первого блока до конца последнего из цепочки
//     пересекающихся блоков, а строки base между блоками остаются внутри конфликта на обеих сторонах.
// Конфликт записывается так (conflicts — их количество):
//   <<<<<<< ours
//   …наши строки участка…
//   =======
//   …чужие строки участка…
//   >>>>>>> theirs
// При options.diff3 === true между нашими строками и '=======' добавляется секция:
//   ||||||| base
//   …строки base этого участка…
//
// Пример: base ['a','b','c'], ours ['a','B','c'], theirs ['a','b','C'] — строки 2 и 3 соседние, значит конфликт:
//   ['<<<<<<< ours','B','c','=======','b','C','>>>>>>> theirs']   (строка 'a' перед ним остаётся как есть)
// diffHunks использовать как есть. Входные массивы менять нельзя.
function merge3(base, ours, theirs, options) {
  return { lines: ours.slice(), conflicts: 0 };
}
`,
  solution: `${DIFF_HUNKS_CODE}\n${MERGE3_CODE}`,
  tests: String.raw`
const run = (b, o, t, opts) => merge3(b, o, t, opts);

it('никто ничего не менял — тот же файл', () => {
  expect(run(['a', 'b'], ['a', 'b'], ['a', 'b'])).toEqual({ lines: ['a', 'b'], conflicts: 0 });
});

it('изменила одна сторона — берётся её версия (даже если другая лежит «неизменной»)', () => {
  expect(run(['a', 'b', 'c'], ['a', 'B', 'c'], ['a', 'b', 'c']).lines).toEqual(['a', 'B', 'c']);
  expect(run(['a', 'b', 'c'], ['a', 'b', 'c'], ['a', 'b', 'C']).lines).toEqual(['a', 'b', 'C']);
});

it('правки в разных местах обе применяются, конфликта нет', () => {
  const r = run(['a', 'b', 'c', 'd', 'e'], ['A', 'b', 'c', 'd', 'e'], ['a', 'b', 'c', 'd', 'E']);
  expect(r).toEqual({ lines: ['A', 'b', 'c', 'd', 'E'], conflicts: 0 });
});

it('вставки и удаления в разных местах', () => {
  const r = run(['a', 'b', 'c', 'd'], ['a', 'x', 'b', 'c', 'd'], ['a', 'b', 'd']);
  expect(r).toEqual({ lines: ['a', 'x', 'b', 'd'], conflicts: 0 });
});

it('одинаковая правка с двух сторон — не конфликт', () => {
  expect(run(['a', 'b', 'c'], ['a', 'X', 'c'], ['a', 'X', 'c'])).toEqual({ lines: ['a', 'X', 'c'], conflicts: 0 });
  expect(run(['a', 'b', 'c'], ['a', 'c'], ['a', 'c'])).toEqual({ lines: ['a', 'c'], conflicts: 0 });
  expect(run([], ['x'], ['x'])).toEqual({ lines: ['x'], conflicts: 0 });
});

it('одну и ту же строку изменили по-разному — конфликт', () => {
  const r = run(['a', 'b', 'c'], ['a', 'B1', 'c'], ['a', 'B2', 'c']);
  expect(r).toEqual({ lines: ['a', '<<<<<<< ours', 'B1', '=======', 'B2', '>>>>>>> theirs', 'c'], conflicts: 1 });
});

it('соседние строки — тоже конфликт, внутрь попадают обе строки', () => {
  const r = run(['a', 'b', 'c', 'd'], ['a', 'B', 'c', 'd'], ['a', 'b', 'C', 'd']);
  expect(r).toEqual({ lines: ['a', '<<<<<<< ours', 'B', 'c', '=======', 'b', 'C', '>>>>>>> theirs', 'd'], conflicts: 1 });
});

it('через одну строку — уже не конфликт', () => {
  const r = run(['a', 'b', 'c', 'd'], ['A', 'b', 'c', 'd'], ['a', 'b', 'C', 'd']);
  expect(r).toEqual({ lines: ['A', 'b', 'C', 'd'], conflicts: 0 });
});

it('удалили строку, а другая сторона её изменила — конфликт с пустой стороной', () => {
  const r = run(['a', 'b', 'c'], ['a', 'c'], ['a', 'B', 'c']);
  expect(r).toEqual({ lines: ['a', '<<<<<<< ours', '=======', 'B', '>>>>>>> theirs', 'c'], conflicts: 1 });
});

it('в одно место вставили разное — конфликт; в конец файла — тоже', () => {
  expect(run(['a', 'b'], ['a', 'x', 'b'], ['a', 'y', 'b'])).toEqual({
    lines: ['a', '<<<<<<< ours', 'x', '=======', 'y', '>>>>>>> theirs', 'b'],
    conflicts: 1,
  });
  expect(run(['a'], ['a', 'x'], ['a', 'y'])).toEqual({
    lines: ['a', '<<<<<<< ours', 'x', '=======', 'y', '>>>>>>> theirs'],
    conflicts: 1,
  });
});

it('цепочка пересекающихся блоков склеивается в один конфликт вместе с серединой', () => {
  // ours меняет строки 1 и 3, theirs — строку 2: блоки соприкасаются цепочкой
  const r = run(['a', 'b', 'c'], ['A', 'b', 'C'], ['a', 'B', 'c']);
  expect(r).toEqual({ lines: ['<<<<<<< ours', 'A', 'b', 'C', '=======', 'a', 'B', 'c', '>>>>>>> theirs'], conflicts: 1 });
});

it('цепочка растёт поочерёдно то с нашей, то с чужой стороны — всё в одном конфликте до самого конца цепочки', () => {
  // base: a..j. Наши блоки: a, d, g (каждый — одна строка). Чужие: a,b,c (одним блоком), e,f, и отдельно j.
  // Участок растёт так: [0,3) → наш d касается (до 4) → чужой e,f касается (до 6) → наш g касается (до 7). Чужой j далеко — не входит.
  const base = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
  const ours = ['A', 'b', 'c', 'D', 'e', 'f', 'G', 'h', 'i', 'j'];
  const theirs = ['Y1', 'd', 'Y2', 'g', 'h', 'i', 'Y3'];
  expect(run(base, ours, theirs)).toEqual({
    lines: ['<<<<<<< ours', 'A', 'b', 'c', 'D', 'e', 'f', 'G', '=======', 'Y1', 'd', 'Y2', 'g', '>>>>>>> theirs', 'h', 'i', 'Y3'],
    conflicts: 1,
  });
  // то же с переставленными сторонами: теперь первым растёт чужой блок
  expect(run(base, theirs, ours)).toEqual({
    lines: ['<<<<<<< ours', 'Y1', 'd', 'Y2', 'g', '=======', 'A', 'b', 'c', 'D', 'e', 'f', 'G', '>>>>>>> theirs', 'h', 'i', 'Y3'],
    conflicts: 1,
  });
});

it('блоки внутри уже найденного участка его не сжимают: правка внутри длинной чужой правки не обрывает конфликт', () => {
  // чужой блок — строки b..f целиком (участок [1,6)); наши три мелкие правки лежат внутри него, последняя упирается в его конец
  const base = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];
  const ours = ['a', 'B', 'c', 'D', 'e', 'F', 'g'];
  const theirs = ['a', 'T', 'g'];
  expect(run(base, ours, theirs)).toEqual({
    lines: ['a', '<<<<<<< ours', 'B', 'c', 'D', 'e', 'F', '=======', 'T', '>>>>>>> theirs', 'g'],
    conflicts: 1,
  });
});

it('несколько конфликтов считаются и стоят на своих местах', () => {
  const r = run(['a', 'b', 'c', 'd', 'e'], ['a', 'X', 'c', 'd', 'Z'], ['a', 'Y', 'c', 'd', 'W']);
  expect(r.conflicts).toBe(2);
  expect(r.lines).toEqual(['a', '<<<<<<< ours', 'X', '=======', 'Y', '>>>>>>> theirs', 'c', 'd', '<<<<<<< ours', 'Z', '=======', 'W', '>>>>>>> theirs']);
});

it('стиль diff3 добавляет секцию с версией предка', () => {
  const r = run(['a', 'b', 'c'], ['a', 'B1', 'c'], ['a', 'B2', 'c'], { diff3: true });
  expect(r.lines).toEqual(['a', '<<<<<<< ours', 'B1', '||||||| base', 'b', '=======', 'B2', '>>>>>>> theirs', 'c']);
  const two = run(['a', 'b', 'c', 'd'], ['a', 'B', 'c', 'd'], ['a', 'b', 'C', 'd'], { diff3: true });
  expect(two.lines).toEqual(['a', '<<<<<<< ours', 'B', 'c', '||||||| base', 'b', 'c', '=======', 'b', 'C', '>>>>>>> theirs', 'd']);
});

it('входные массивы не изменяются', () => {
  const b = ['a', 'b', 'c'];
  const o = ['a', 'B', 'c'];
  const t = ['a', 'b', 'C'];
  run(b, o, t);
  expect(b).toEqual(['a', 'b', 'c']);
  expect(o).toEqual(['a', 'B', 'c']);
  expect(t).toEqual(['a', 'b', 'C']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что даёт diffHunks',
        text: 'Для каждой стороны вызываем `diffHunks(base, side)` и получаем список блоков `{ b0, b1, s0, s1 }`: строки `base[b0..b1)` заменены на `side[s0..s1)`. Вставка — блок с `b0 === b1`, удаление — с `s0 === s1`. Дальше слияние — это «слить два отсортированных списка блоков».',
        code: 'const mine = diffHunks(base, ours);\nconst their = diffHunks(base, theirs);',
      },
      {
        title: 'Кто идёт первым',
        text: 'Берём первый непринятый блок каждой стороны: `x` (наш) и `y` (чужой). Если `x` целиком раньше `y` (`x.b1 < y.b0`, СТРОГО меньше), он не мешает чужому: принимаем его, копируя перед ним нетронутые строки base. Симметрично для `y`. Строгое `<` и есть правило «соседние строки конфликтуют»: при `x.b1 === y.b0` участки касаются.',
        code: "if (!y || (x && x.b1 < y.b0)) { take(x, ours); a++; continue; }\nif (!x || y.b1 < x.b0) { take(y, theirs); b++; continue; }",
      },
      {
        title: 'Одинаковые блоки',
        text: 'Если блоки пересекаются, сначала проверяем, не одно и то же ли это: тот же участок base (`b0`, `b1`) и те же новые строки. Тогда это не конфликт: принимаем один раз и сдвигаем оба указателя.',
      },
      {
        title: 'Сбор конфликта',
        text: 'Иначе начинается конфликт. Участок `[start, end)` растягиваем: пока следующий блок любой стороны начинается не позже `end`, включаем его (и увеличиваем `end`). Получаем два списка блоков — `fromA` и `fromB`, которые целиком лежат в участке.',
        code: 'for (let grew = true; grew; ) {\n  grew = false;\n  if (a < mine.length && mine[a].b0 <= end) { /* включить */ grew = true; }\n  if (b < their.length && their[b].b0 <= end) { /* включить */ grew = true; }\n}',
      },
      {
        title: 'Текст сторон и маркеры',
        text: 'Текст стороны на участке = строки base между её блоками + строки, которыми блоки заменены. Это функция `apply(список, side)`: идём от `start`, на каждом блоке сначала копируем нетронутое, потом строки стороны, в конце дописываем хвост до `end`. Затем выводим маркеры; секция `base` — просто `base.slice(start, end)`.',
      },
    ],
    mistakes: [
      'Сравнить `x.b1 <= y.b0` вместо `<`: соседние строки перестанут конфликтовать, хотя настоящий git на них останавливается (в лабе вы это увидите).',
      'Начать конфликт только с двух блоков и не растягивать участок дальше: правка третьего блока, зацепившая тот же участок, окажется за маркерами и будет применена дважды.',
      'Положить в сторону конфликта только её блоки, без строк base между ними: на одной стороне пропадут нетронутые строки из середины участка.',
    ],
  },
  hints: [
    'План: два указателя `a`, `b` в списках блоков и счётчик `pos` — до какой строки base мы уже скопировали. Любой выход начинается с `out.push(...base.slice(pos, начало))`.',
    'Случаи по порядку: `x` строго раньше `y` → берём `x`; `y` строго раньше `x` → берём `y`; блоки одинаковые → берём один раз; иначе конфликт.',
    'Для конфликта: `start = min(x.b0, y.b0)`, `end = max(x.b1, y.b1)`, затем цикл «пока следующий блок начинается не позже end — включить и сдвинуть end». Текст стороны собирайте по её блокам от `start` до `end`.',
  ],
});

// ---------------------------------------------------------------------------
// 4. resolveConflicts (M)
// ---------------------------------------------------------------------------

export const resolveConflictsExercise = exercise({
  id: 'git-basics-resolve-conflicts',
  title: 'resolveConflicts: убрать маркеры конфликта',
  level: 'M',
  starter: String.raw`
// Файл с конфликтом выглядит так:
//   обычные строки
//   <<<<<<< HEAD          ← начало: «наши» строки (текущая ветка)
//   наши строки
//   ||||||| base          ← необязательно (стиль diff3): строки общего предка — при разрешении всегда выбрасываются
//   строки предка
//   =======               ← разделитель
//   чужие строки
//   >>>>>>> feature       ← конец: «чужие» строки (вливаемая ветка)
//   обычные строки
// Маркер — строка из РОВНО семи одинаковых символов (< или | или >), после которых либо конец строки, либо пробел и подпись.
// Разделитель — строка ровно из семи '='. Всё остальное (восемь символов, символ сразу после семи, '=' с хвостом) — обычный текст.
//
// resolveConflicts(text, side) → { text, conflicts }
//   side: 'ours' (оставить наши строки), 'theirs' (чужие), 'both' (сначала наши, потом чужие, как git merge-file --union).
//   Из результата убираются все маркеры и строки предка; conflicts — сколько конфликтов было разрешено.
//   Строка '=======' ВНЕ конфликта — обычный текст (так выглядит подчёркивание заголовка в Markdown): оставить как есть.
//   Ошибки (throw new Error(…)), номера строк с единицы:
//     неизвестная сторона                          → 'unknown side: ' + side
//     начало конфликта внутри другого конфликта    → 'nested conflict at line N'
//     маркер не на своём месте (|||||||, >>>>>>> вне конфликта или до =======; второй =======; ||||||| после =======)
//                                                  → 'unexpected marker at line N'
//     конфликт не закрыт до конца текста           → 'unclosed conflict at line N'  (N — строка с <<<<<<<)
// Текст — одна строка с символами '\n'; завершающий '\n' в результате сохраняется.
function resolveConflicts(text, side) {
  return { text, conflicts: 0 };
}
`,
  solution: RESOLVE_CODE,
  tests: String.raw`
const L = (...lines) => lines.join('\n');
const CONFLICT = L('a', '<<<<<<< HEAD', 'ours1', 'ours2', '=======', 'theirs1', '>>>>>>> feature', 'z');

it('ours оставляет наши строки', () => {
  expect(resolveConflicts(CONFLICT, 'ours')).toEqual({ text: L('a', 'ours1', 'ours2', 'z'), conflicts: 1 });
});

it('theirs оставляет чужие строки', () => {
  expect(resolveConflicts(CONFLICT, 'theirs')).toEqual({ text: L('a', 'theirs1', 'z'), conflicts: 1 });
});

it('both: сначала наши, потом чужие', () => {
  expect(resolveConflicts(CONFLICT, 'both')).toEqual({ text: L('a', 'ours1', 'ours2', 'theirs1', 'z'), conflicts: 1 });
});

it('секция предка (diff3) выбрасывается при любой стороне', () => {
  const t = L('<<<<<<< HEAD', 'o', '||||||| 1a2b3c', 'base', '=======', 't', '>>>>>>> feature');
  expect(resolveConflicts(t, 'ours').text).toBe('o');
  expect(resolveConflicts(t, 'theirs').text).toBe('t');
  expect(resolveConflicts(t, 'both').text).toBe(L('o', 't'));
});

it('маркеры без подписи тоже маркеры; пустая сторона допустима', () => {
  const t = L('<<<<<<<', '=======', 'x', '>>>>>>>');
  expect(resolveConflicts(t, 'ours')).toEqual({ text: '', conflicts: 1 });
  expect(resolveConflicts(t, 'theirs')).toEqual({ text: 'x', conflicts: 1 });
});

it('несколько конфликтов и завершающий перевод строки', () => {
  const t = L('<<<<<<< HEAD', '1', '=======', '2', '>>>>>>> f', 'mid', '<<<<<<< HEAD', '3', '=======', '4', '>>>>>>> f', '');
  expect(resolveConflicts(t, 'theirs')).toEqual({ text: L('2', 'mid', '4', ''), conflicts: 2 });
});

it('без конфликтов текст не меняется, конфликтов ноль', () => {
  const t = L('просто', 'текст', '');
  expect(resolveConflicts(t, 'ours')).toEqual({ text: t, conflicts: 0 });
});

it('=======  вне конфликта — подчёркивание заголовка Markdown, а не разделитель', () => {
  const t = L('Заголовок', '=======', 'текст');
  expect(resolveConflicts(t, 'ours')).toEqual({ text: t, conflicts: 0 });
});

it('восемь символов, хвост без пробела и хвост у разделителя — не маркеры', () => {
  const t = L('<<<<<<<< x', '<<<<<<<x', '>>>>>>>>', '||||||||', '======= x', '========');
  expect(resolveConflicts(t, 'ours')).toEqual({ text: t, conflicts: 0 });
});

it('ошибки: вложенный, лишний и незакрытый конфликт', () => {
  expect(() => resolveConflicts(L('a', '<<<<<<< x', 'b', '<<<<<<< y'), 'ours')).toThrow('nested conflict at line 4');
  expect(() => resolveConflicts(L('a', '>>>>>>> x'), 'ours')).toThrow('unexpected marker at line 2');
  expect(() => resolveConflicts(L('<<<<<<< x', 'a', '>>>>>>> y'), 'ours')).toThrow('unexpected marker at line 3');
  expect(() => resolveConflicts(L('<<<<<<< x', 'a', '=======', 'b', '=======', 'c', '>>>>>>> y'), 'ours')).toThrow('unexpected marker at line 5');
  expect(() => resolveConflicts(L('<<<<<<< x', 'a', '=======', 'b', '||||||| z', '>>>>>>> y'), 'ours')).toThrow('unexpected marker at line 5');
  expect(() => resolveConflicts(L('ok', '<<<<<<< x', 'a', '=======', 'b'), 'ours')).toThrow('unclosed conflict at line 2');
});

it('неизвестная сторона — ошибка', () => {
  expect(() => resolveConflicts('a', 'base')).toThrow('unknown side: base');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что считать маркером',
        text: 'Маркер — ровно семь одинаковых символов в начале строки, потом конец строки или пробел. Вспомогательная функция `isMarker(line, ch)` проверяет это за один раз: `line === ch.repeat(7) || line.startsWith(ch.repeat(7) + \' \')`. Восемь символов подряд даёт `startsWith` без пробела — не маркер, как и должно быть.',
        code: "const isMarker = (line, ch) => line === ch.repeat(7) || line.startsWith(ch.repeat(7) + ' ');",
      },
      {
        title: 'Состояния',
        text: 'Читаем строки по одной и помним, где мы: `text` (вне конфликта), `ours`, `base`, `theirs`. Маркер `<` переводит `text → ours`, `|` — `ours → base`, `=======` — `ours` или `base → theirs`, `>` — `theirs → text`. Любой другой переход — ошибка с номером строки.',
      },
      {
        title: 'Что оставить',
        text: 'Обычную строку оставляем, если мы вне конфликта, или внутри нашей части и выбрана не `theirs`, или внутри чужой части и выбрана не `ours`. Секция `base` не оставляется никогда. Так `both` получается сам собой: оставляются обе части подряд.',
        code: "const keep = state === 'text' || (state === 'ours' && side !== 'theirs') || (state === 'theirs' && side !== 'ours');",
      },
      {
        title: 'Хитрости',
        text: '`=======` вне конфликта — просто строка (в Markdown так подчёркивают заголовок), поэтому проверка разделителя требует `state !== \'text\'`. После цикла состояние должно вернуться в `text`, иначе конфликт не закрыт; номер строки для сообщения запоминаем при открытии.',
      },
    ],
    mistakes: [
      'Искать маркеры через `line.startsWith(\'<<<<<<<\')`: строка из восьми `<` или из семи с символом сразу после тоже подойдёт и будет вырезана из обычного текста.',
      'Считать любую строку `=======` разделителем: подчёркивание заголовка в Markdown пропадёт, а документ сломается без единого предупреждения.',
      'Молча принимать незакрытый конфликт: половина файла окажется выброшенной, а ошибки никто не увидит. Лучше упасть с номером строки.',
    ],
  },
  hints: [
    'Идите по строкам `text.split(\'\\n\')` с переменной `state` (`\'text\'`, `\'ours\'`, `\'base\'`, `\'theirs\'`) — это маленький конечный автомат.',
    'Маркер `=======` меняет состояние только когда `state !== \'text\'`; вне конфликта такая строка — обычный текст.',
    'Какие строки оставлять: `text` — всегда; `ours` — если `side !== \'theirs\'`; `theirs` — если `side !== \'ours\'`; `base` — никогда. Ошибки бросайте с `\'… at line \' + (i + 1)`.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const stagedQuiz = quiz({
  id: 'git-basics-staged-quiz',
  level: 'M',
  question: 'Вы создали файл notes.txt с одной строкой «1», выполнили git add notes.txt, затем дописали вторую строку «2» и выполнили git commit -m "notes" (без -a). Что попало в коммит и что покажет git status --short?',
  options: [
    { text: 'В коммит попала версия из одной строки «1»; status покажет «M notes.txt» с пробелом перед M: вторая строка осталась только в рабочей папке', correct: true, explain: 'git add копирует в индекс то содержимое файла, которое было в момент команды. Дописанная позже строка в индекс не попала, а git commit берёт только индекс. Значит, коммит содержит строку «1», а статус файла после коммита — « M» (индекс и HEAD одинаковы, рабочая папка отличается). Поэтому после правки файла надо повторить git add.' },
    { text: 'В коммит попали обе строки, status ничего не покажет', explain: 'Коммит собирается из индекса, а не из рабочей папки. Индекс запомнил файл на момент git add, и вторая строка в него не попала. Обе строки попали бы при git commit -a для отслеживаемого файла — но не здесь.' },
    { text: 'Коммит не создастся: git потребует снова выполнить git add', explain: 'Коммит создастся: в индексе лежит корректная версия. Ошибки не будет; просто в коммите не окажется того, что вы дописали после git add.' },
    { text: 'В коммит попала пустая версия файла, потому что вторая правка «затёрла» индекс', explain: 'Правка файла в папке индекс не трогает: он меняется только командами git (add, rm, restore --staged и т. п.).' },
  ],
});

export const fastForwardQuiz = quiz({
  id: 'git-basics-ff-quiz',
  level: 'M',
  question: 'Ветка main указывает на коммит B (история A ← B). От B отведена ветка feature с двумя новыми коммитами C и D (B ← C ← D); в main с тех пор ничего не добавляли. Вы переключились на main и выполнили git merge feature. Что получилось?',
  options: [
    { text: 'Метка main сдвинулась на коммит D, новых коммитов нет (fast-forward); история осталась прямой линией A ← B ← C ← D', correct: true, explain: 'История main целиком входит в историю feature (B — предок D), поэтому сливать нечего: достаточно переставить метку main вперёд. Новый коммит слияния не создаётся. Если нужен коммит слияния даже в этом случае (чтобы в истории осталась видна ветка), используют git merge --no-ff.' },
    { text: 'Создан коммит слияния M с родителями B и D', explain: 'Такой коммит нужен, когда обе ветки получили новые коммиты. Здесь main не менялась после развилки, поэтому git обходится перемоткой. Коммит слияния появился бы при флаге --no-ff.' },
    { text: 'Git остановится с конфликтом: ветки изменяли одни и те же файлы', explain: 'Конфликт возникает только при настоящем слиянии, когда нужно сложить изменения двух сторон. При перемотке складывать нечего: берётся состояние D целиком.' },
    { text: 'Ничего не изменится: Already up to date', explain: 'Это сообщение появляется, когда вливаемый коммит уже входит в историю текущей ветки. Здесь наоборот: feature впереди main.' },
  ],
});

export const adjacentQuiz = quiz({
  id: 'git-basics-adjacent-quiz',
  level: 'M',
  question: 'В общем предке файла две строки: «port=80» и «retries=3». В ветке ours изменили только вторую строку («retries=5»), в ветке theirs — только первую («port=8080»). Что сделает git merge?',
  code: `base:    port=80      ours:   port=80      theirs: port=8080
         retries=3            retries=5            retries=3`,
  options: [
    { text: 'Остановится с конфликтом: правки соседних строк git считает пересекающимися', correct: true, explain: 'Участки изменений касаются друг друга (конец одного — начало другого), и git не берётся решать, связаны ли строки по смыслу. Конфликт будет на обеих строках сразу. Если бы между изменёнными строками осталась хотя бы одна нетронутая строка, правки склеились бы сами.' },
    { text: 'Возьмёт обе правки без конфликта: изменены разные строки', explain: 'Это логично, но git работает осторожнее: у соседних строк нет «зазора», который показывал бы, что правки независимы. Проверьте на модели merge3: соседние блоки дают конфликт.' },
    { text: 'Возьмёт версию ours целиком: она новее', explain: 'Git никогда не выбирает сторону «по новизне». Автоматически стороны разбираются только когда изменила одна из них (или обе одинаково).' },
    { text: 'Спросит у пользователя, какую строку оставить, и продолжит без маркеров', explain: 'Интерактивных вопросов во время слияния нет. Git пишет маркеры в файл, останавливается и ждёт, пока вы вручную исправите файл и сделаете git add.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

const PLAN_SCRIPT = String.raw`
import { execSync } from 'node:child_process';
${MERGE_PLAN_CODE}

const git = (args) => execSync('git ' + args, { encoding: 'utf8' }).trim();
const parents = {};
git('log --all --format="%H %P"').split('\n').forEach((line) => {
  const [id, ...ps] = line.split(' ');
  parents[id] = ps.filter(Boolean);
});
const short = (id) => id.slice(0, 7);
for (const pair of process.argv.slice(2)) {
  const [into, other] = pair.split(':');
  const plan = mergePlan(parents, git('rev-parse ' + into), git('rev-parse ' + other));
  console.log('git merge ' + other + ' (в ' + into + '): ' + plan.kind + (plan.kind === 'merge' ? ', base ' + plan.bases.map(short).join(' ') : ''));
}
console.log('git merge-base main docs: ' + short(git('merge-base main docs')));
`;

const MERGE3_SCRIPT = String.raw`
import { readFileSync } from 'node:fs';
${DIFF_HUNKS_CODE}
${MERGE3_CODE}

const [baseFile, oursFile, theirsFile, ...flags] = process.argv.slice(2);
const lines = (file) => {
  const text = readFileSync(file, 'utf8');
  return text === '' ? [] : text.replace(/\n$/, '').split('\n');
};
const result = merge3(lines(baseFile), lines(oursFile), lines(theirsFile), { diff3: flags.includes('--diff3') });
process.stdout.write(result.lines.map((line) => line + '\n').join(''));
console.error('конфликтов: ' + result.conflicts);
`;

const RESOLVE_SCRIPT = String.raw`
import { readFileSync } from 'node:fs';
${RESOLVE_CODE}

const side = process.argv[2];
const result = resolveConflicts(readFileSync(0, 'utf8'), side);
process.stdout.write(result.text);
console.error('разрешено конфликтов: ' + result.conflicts);
`;

export const gitBasicsLab = lab({
  id: 'git-basics-lab',
  title: 'Три области, ветки, merge и конфликт — своими руками',
  level: 'M',
  goal: 'на настоящем git пройти весь путь: увидеть файл в трёх областях (`MM` в статусе), сделать коммит частью изменений, получить перемотку и настоящий merge-коммит, проверить свой `mergePlan`, вызвать конфликт, найти в индексе три версии файла, воспроизвести конфликтный файл своим `merge3` и разрешить его своим `resolveConflicts`. GitHub не нужен: всё происходит в одной папке.',
  requires: ['Git 2.30+', 'Node.js 20+', 'терминал bash или zsh'],
  steps: [
    {
      title: 'Репозиторий',
      text: 'Создаём папку, пустой репозиторий с главной веткой `main`, свои имя и почту (только для этой папки) и первый коммит: файл `config.js` из пяти строк и `README.md`. `git log --oneline` печатает историю по строке на коммит: короткий хеш и сообщение. Строка с `.git/info/exclude` добавляет личный список игнорируемых файлов (как `.gitignore`, но он не попадает в коммиты): скрипты `*.mjs`, которые мы создадим в лабе, не будут мешать читать статус.',
      commands: String.raw`
mkdir git-lab
cd git-lab
git init -q -b main
git config user.name "Lab User"
git config user.email "lab@example.com"
cat > config.js <<'EOF'
export const config = {
  port: 80,
  retries: 3,
  timeout: 30,
  debug: false,
};
EOF
printf "# Demo\n" > README.md
printf "*.mjs\n*.tmp\nmine.txt\n" >> .git/info/exclude
git add config.js README.md
git commit -q -m "init"
git log --oneline
`,
      expected: 'одна строка: короткий хеш и `init`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `git log --oneline`:',
        rules: [{ re: '^[0-9a-f]{7,} init$', fail: 'Нужна одна строка вида `abc1234 init`. Если коммит не создался, проверь, что команды `git config user.name` и `user.email` выполнены в папке git-lab.' }],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
4941c6a init
`,
      },
      hints: ['Если `git init -b main` не знает флаг `-b` (старый Git), выполни `git init` и затем `git branch -m main`.'],
    },
    {
      title: 'Три области: рабочая папка, индекс, репозиторий',
      text: 'Правим файл и после каждого шага смотрим `git status --short`. Первая правка меняет порт. Пока вы её не добавили, в статусе пробел и `M`: изменение есть только в рабочей папке. После `git add` оно в индексе, и буквы меняются местами. Вторая правка (повторы) делает файл «двойным»: в индексе — порт, в папке — порт и повторы. Команда `git diff` показывает разницу «папка против индекса», а `git diff --staged` — «индекс против HEAD».',
      commands: String.raw`
sed -i.bak 's/port: 80,/port: 8080,/' config.js && rm config.js.bak
echo "1) после правки:"; git status --short
git add config.js
echo "2) после git add:"; git status --short
sed -i.bak 's/retries: 3,/retries: 5,/' config.js && rm config.js.bak
echo "3) после второй правки:"; git status --short
echo "--- git diff (папка против индекса):"; git diff | grep '^[-+] '
echo "--- git diff --staged (индекс против HEAD):"; git diff --staged | grep '^[-+] '
`,
      expected: 'три статуса: пробел-M, M-пробел и MM; в двух diff — разные строки.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^1\\) после правки:\\n M config\\.js$', fail: 'После первой правки ожидается ` M config.js` — буква M во ВТОРОМ столбце и пробел в первом. Если у тебя `M ` в первом столбце, значит файл уже добавлен в индекс.' },
          { re: '^M  config\\.js$', fail: 'После `git add` ожидается `M  config.js` — буква M в ПЕРВОМ столбце.' },
          { re: '^MM config\\.js$', fail: 'После второй правки ожидается `MM config.js`: одна и та же строка статуса показывает, что есть изменения и в индексе, и в рабочей папке.' },
          { re: '^\\+ +retries: 5,$', fail: 'В `git diff` должна быть строка `+  retries: 5,`: рабочая папка отличается от индекса именно повторами.' },
          { re: '^\\+ +port: 8080,$', fail: 'В `git diff --staged` должна быть строка `+  port: 8080,`: в индексе лежит правка порта.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
1) после правки:
 M config.js
2) после git add:
M  config.js
3) после второй правки:
MM config.js
--- git diff (папка против индекса):
-  retries: 3,
+  retries: 5,
--- git diff --staged (индекс против HEAD):
-  port: 80,
+  port: 8080,
`,
      },
      hints: [
        'Пробел в начале строки ` M config.js` важен: он означает «в индексе изменений нет». Если при копировании он потерялся, правило не сработает — скопируй вывод целиком вместе с пробелами.',
        'На Linux и macOS команда `sed -i.bak` работает одинаково, а `rm config.js.bak` убирает резервную копию, которую sed создаёт.',
      ],
    },
    {
      title: 'Коммит берёт только индекс',
      text: 'Сейчас в индексе только порт, а повторы лежат в папке. `git commit` без `-a` берёт ровно индекс. После коммита статус вернётся к ` M`: останутся только повторы. Вторым коммитом возьмём всё, что отслеживается, флагом `-a`.',
      commands: String.raw`
git commit -q -m "port 8080"
echo "после первого коммита:"; git status --short
git commit -q -a -m "retries 5"
echo "после второго:"; git status --short
echo "история:"; git log --oneline
`,
      expected: 'после первого коммита ` M config.js`, после второго пусто, в истории три коммита.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^после первого коммита:\\n M config\\.js$', fail: 'После первого коммита в статусе должен остаться ` M config.js` — повторы не попали в коммит.' },
          { re: '^после второго:\\nистория:$', fail: 'После второго коммита статус должен быть пустым (сразу строка `история:`).' },
          { re: '^[0-9a-f]{7,} retries 5$', fail: 'В истории должен быть коммит `retries 5`.' },
          { re: '^[0-9a-f]{7,} port 8080$', fail: 'В истории должен быть коммит `port 8080`.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
после первого коммита:
 M config.js
после второго:
история:
91db8f7 retries 5
745853b port 8080
4941c6a init
`,
      },
    },
    {
      title: 'Ветка и перемотка вперёд',
      text: 'Ветка — всего лишь имя, указывающее на коммит. `git switch -c feature` создаёт её и переходит на неё. Делаем в ней коммит (файл `version.js`), возвращаемся на `main` и вливаем. Раз `main` с момента развилки не менялась, git не создаёт новый коммит, а двигает метку `main` вперёд: `Fast-forward`.',
      commands: String.raw`
git switch -q -c feature
printf "export const version = '1.1';\n" > version.js
git add version.js
git commit -q -m "add version"
git switch -q main
git merge feature
git log --oneline --graph --decorate
`,
      expected: 'в выводе `Fast-forward`; в графе четыре коммита одной линией, метки `main` и `feature` на одном коммите.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^Fast-forward$', fail: 'Ожидалась строка `Fast-forward`. Если её нет, возможно, `main` кто-то изменил после создания `feature`.' },
          { re: '^\\* [0-9a-f]{7,} \\(HEAD -> main, feature\\) add version$', fail: 'Верхняя строка графа должна показывать `(HEAD -> main, feature)`: обе метки на одном коммите. Это и есть перемотка.' },
        ],
        reject: [{ re: 'Merge made', fail: 'Был создан коммит слияния, а ожидалась перемотка. Проверь, что ты вернулся на `main` и что в `main` не было новых коммитов.' }],
        sample: `
Updating 91db8f7..d80881b
Fast-forward
 version.js | 1 +
 1 file changed, 1 insertion(+)
 create mode 100644 version.js
* d80881b (HEAD -> main, feature) add version
* 91db8f7 retries 5
* 745853b port 8080
* 4941c6a init
`,
      },
    },
    {
      title: 'Развилка: у каждой ветки свой коммит',
      text: 'Теперь расходим историю. В ветке `docs` добавим строку в README, а в `main` включим отладку в `config.js`. После этого ни одна из веток не содержит другую. `git log --all --graph` рисует все ветки сразу; общий корень — коммит, откуда обе ушли.',
      commands: String.raw`
git switch -q -c docs
printf "\nTimeouts are in seconds.\n" >> README.md
git commit -q -a -m "docs: units"
git switch -q main
sed -i.bak 's/debug: false,/debug: true,/' config.js && rm config.js.bak
git commit -q -a -m "enable debug"
git log --oneline --graph --decorate --all
`,
      expected: 'граф с развилкой: две верхние строки на параллельных линиях, внизу они сходятся в один коммит `add version`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `git log --oneline --graph --decorate --all`:',
        rules: [
          { re: '\\(HEAD -> main\\) enable debug$', fail: 'Должен быть коммит `enable debug` с меткой `HEAD -> main`.' },
          { re: '\\(docs\\) docs: units$', fail: 'Должен быть коммит `docs: units` с меткой `docs`.' },
          { re: '^\\|/', fail: 'В графе должна быть строка `|/` — линии сходятся в общий коммит.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
* 08d89a0 (docs) docs: units
| * 639fd05 (HEAD -> main) enable debug
|/  
* d80881b (feature) add version
* 91db8f7 retries 5
* 745853b port 8080
* 4941c6a init
`,
      },
      hints: ['Если `git commit -a` ничего не сделал, значит файл не менялся: проверь, что команда `sed` отработала (`git diff` покажет правку).'],
    },
    {
      title: 'Ваш mergePlan на настоящей истории',
      text: 'Скрипт `plan.mjs` читает граф родителей из `git log --all --format="%H %P"` (хеш коммита и хеши родителей) и вызывает ваш `mergePlan`. Мы спрашиваем: что произойдёт при `git merge feature` на `main` (ожидаем «уже влито») и при `git merge docs` на `main` (ожидаем настоящее слияние). Последняя строка — ответ самого git на тот же вопрос про базу: `git merge-base`. Хеши должны совпасть.',
      file: { path: 'plan.mjs', code: PLAN_SCRIPT },
      commands: String.raw`
node plan.mjs main:feature main:docs
`,
      expected: 'для feature — `up-to-date`, для docs — `merge` с базой; база совпадает с `git merge-base`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `node plan.mjs main:feature main:docs`:',
        rules: [
          { re: '^git merge feature \\(в main\\): up-to-date$', fail: 'Ветка `feature` уже влита в `main`: ожидается `up-to-date`.' },
          { re: '^git merge docs \\(в main\\): merge, base ([0-9a-f]{7})$', fail: 'Для `docs` ожидается `merge, base <хеш>`.' },
          { re: 'base ([0-9a-f]{7})\\n[\\s\\S]*merge-base main docs: \\1$', fail: 'Хеш базы из вашего `mergePlan` и из `git merge-base` должны совпасть.' },
        ],
        reject: [{ re: 'Error|error', fail: 'Скрипт упал — прочитай первое сообщение об ошибке.' }],
        sample: `
git merge feature (в main): up-to-date
git merge docs (в main): merge, base d80881b
git merge-base main docs: d80881b
`,
      },
    },
    {
      title: 'Настоящее слияние',
      text: 'Вливаем `docs` в `main`. Истории разошлись, поэтому git создаёт **коммит слияния**: у него два родителя. Сообщение по умолчанию (`Merge branch docs`) принимаем флагом `--no-edit`, иначе откроется редактор. Строка «ort» — название алгоритма слияния в современном git.',
      commands: String.raw`
git merge --no-edit docs
git show -s --format='parents: %p' HEAD
git log --oneline --graph --decorate -4
`,
      expected: '`Merge made by the ort strategy`, у HEAD два родителя, в графе видна развилка и слияние.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: "^Merge made by the 'ort' strategy\\.$", fail: 'Ожидалась строка про стратегию «ort». Если git пишет `Already up to date` или `Fast-forward`, проверь, что предыдущие шаги выполнены.' },
          { re: '^parents: [0-9a-f]{7,} [0-9a-f]{7,}$', fail: 'У коммита слияния два родителя: ожидается строка из двух хешей.' },
          { re: "^\\*   [0-9a-f]{7,} \\(HEAD -> main\\) Merge branch 'docs'$", fail: 'Верхняя строка графа должна быть коммитом слияния `Merge branch \'docs\'` (звёздочка и три пробела).' },
        ],
        reject: [{ re: 'CONFLICT', fail: 'Конфликт? Эти ветки меняли разные файлы. Проверь, что шаги 4 и 5 выполнены без изменений.' }],
        sample: `
Merge made by the 'ort' strategy.
 README.md | 2 ++
 1 file changed, 2 insertions(+)
parents: 639fd05 08d89a0
*   21889a2 (HEAD -> main) Merge branch 'docs'
|\\  
| * 08d89a0 (docs) docs: units
* | 639fd05 enable debug
|/  
* d80881b (feature) add version
`,
      },
    },
    {
      title: 'Конфликт: две ветки правят одну строку',
      text: 'Создаём ветку `fast` и меняем в ней `timeout: 30` на `10`. Возвращаемся на `main` и меняем ту же строку на `60`. При слиянии git не может выбрать между 10 и 60 и останавливается: файл получает маркеры конфликта, а в статусе появляется `UU` («с обеих сторон изменён»). Команда `git merge` завершается с ошибкой — это ожидаемо.',
      commands: String.raw`
git switch -q -c fast
sed -i.bak 's/timeout: 30,/timeout: 10,/' config.js && rm config.js.bak
git commit -q -a -m "timeout 10"
git switch -q main
sed -i.bak 's/timeout: 30,/timeout: 60,/' config.js && rm config.js.bak
git commit -q -a -m "timeout 60"
git merge fast
echo "--- статус:"; git status --short
echo "--- файл:"; cat config.js
`,
      expected: '`CONFLICT (content)`, статус `UU config.js`, в файле блок `<<<<<<< HEAD … ======= … >>>>>>> fast`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: 'CONFLICT \\(content\\): Merge conflict in config\\.js', fail: 'Ожидалось сообщение `CONFLICT (content)`. Если слияние прошло молча, обе ветки должны менять ТУ ЖЕ строку `timeout`.' },
          { re: '^UU config\\.js$', fail: 'В статусе должно быть `UU config.js`.' },
          { re: '^<<<<<<< HEAD$', fail: 'В файле должна быть строка `<<<<<<< HEAD`.' },
          { re: '^>>>>>>> fast$', fail: 'В файле должна быть строка `>>>>>>> fast`.' },
        ],
        sample: `
Auto-merging config.js
CONFLICT (content): Merge conflict in config.js
Automatic merge failed; fix conflicts and then commit the result.
--- статус:
UU config.js
--- файл:
export const config = {
  port: 8080,
  retries: 5,
<<<<<<< HEAD
  timeout: 60,
=======
  timeout: 10,
>>>>>>> fast
  debug: true,
};
`,
      },
      hints: ['Подпись после `<<<<<<<` — `HEAD` (то есть ваша текущая ветка, `main`), после `>>>>>>>` — имя вливаемой ветки.'],
    },
    {
      title: 'Три версии файла в индексе',
      text: 'Пока идёт слияние, индекс хранит для конфликтного файла не одну, а три версии, пронумерованные «стадиями»: 1 — общий предок, 2 — наша ветка (`ours`), 3 — чужая (`theirs`). Команда `git ls-files -u` («unmerged») перечисляет их, а запись `:N:путь` достаёт содержимое стадии N. Именно эти три файла получает алгоритм трёхстороннего слияния.',
      commands: String.raw`
git ls-files -u
echo "base:   $(git show :1:config.js | grep timeout)"
echo "ours:   $(git show :2:config.js | grep timeout)"
echo "theirs: $(git show :3:config.js | grep timeout)"
`,
      expected: 'три записи для config.js со стадиями 1, 2, 3; в предке `timeout: 30`, у нас 60, у них 10.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '\\s1\\s+config\\.js$', fail: 'Нет записи стадии 1 (общий предок).' },
          { re: '\\s2\\s+config\\.js$', fail: 'Нет записи стадии 2 (наша ветка).' },
          { re: '\\s3\\s+config\\.js$', fail: 'Нет записи стадии 3 (чужая ветка).' },
          { re: '^base:\\s+timeout: 30,$', fail: 'В общем предке было `timeout: 30,`.' },
          { re: '^ours:\\s+timeout: 60,$', fail: 'У нас (main) должно быть `timeout: 60,`.' },
          { re: '^theirs:\\s+timeout: 10,$', fail: 'У них (fast) должно быть `timeout: 10,`.' },
        ],
        sample: `
100644 02219249071403e820ba82400e86ef5d2afe43f3 1	config.js
100644 2773271bf7a461dacf21aa89fdb956e4bca064c8 2	config.js
100644 bd39d1189e4cba5c31daccef78a1a19bf9df2aff 3	config.js
base:     timeout: 30,
ours:     timeout: 60,
theirs:   timeout: 10,
`,
      },
    },
    {
      title: 'Ваш merge3 против настоящего',
      text: 'Достаём три стадии в файлы и скармливаем скрипту `merge3.mjs` (в нём ваш `merge3`). Затем просим сам git пересоздать файл со стилем `diff3` (`git checkout --conflict=diff3`) и сравниваем. Подписи после маркеров у вас и у git отличаются (`ours` против `HEAD`), поэтому перед сравнением мы заменяем подписи на пустые командой `sed`. Если вы видите `same`, ваша модель дала тот же конфликтный файл, что и git.',
      file: { path: 'merge3.mjs', code: MERGE3_SCRIPT },
      commands: String.raw`
git show :1:config.js > base.tmp
git show :2:config.js > ours.tmp
git show :3:config.js > theirs.tmp
node merge3.mjs base.tmp ours.tmp theirs.tmp --diff3 > mine.txt
git checkout --conflict=diff3 config.js
norm() { sed -E 's/^(<{7}|\|{7}|>{7}) .*/\1/' "$1"; }
if [ "$(norm mine.txt)" = "$(norm config.js)" ]; then echo "same"; else echo "DIFFERENT"; fi
echo "--- файл со стилем diff3:"; sed -n '1,14p' config.js
`,
      expected: 'сообщения `конфликтов: 1` и `Recreated 1 merge conflict`, затем `same`, затем файл с секцией `|||||||`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^same$', fail: 'Файлы различаются. Сначала проверь свой `merge3` на тестах урока; затем сравни `mine.txt` и `config.js` командой `diff`.' },
          { re: '^\\|{7} ', fail: 'В файле со стилем diff3 должна быть строка `||||||| …` — секция общего предка.' },
          { re: '^  timeout: 30,$', fail: 'В секции предка должна быть строка `  timeout: 30,`.' },
        ],
        reject: [{ re: 'DIFFERENT', fail: 'Файлы различаются. Сравни `mine.txt` и `config.js` командой `diff`.' }],
        sample: `
конфликтов: 1
Recreated 1 merge conflict
same
--- файл со стилем diff3:
export const config = {
  port: 8080,
  retries: 5,
<<<<<<< ours
  timeout: 60,
||||||| base
  timeout: 30,
=======
  timeout: 10,
>>>>>>> theirs
  debug: true,
};
`,
      },
      hints: ['Без `--conflict=diff3` в файле нет секции предка: git по умолчанию её не печатает (настройка `merge.conflictStyle`).'],
    },
    {
      title: 'Маркеры в коммите — частая беда',
      text: 'Самая обидная ошибка: забыли убрать маркеры и закоммитили. `git diff --check` ищет в изменениях то, что почти наверняка ошибка: оставленные маркеры конфликта и лишние пробелы в конце строк. Запустим его, пока конфликт не разрешён, и покажем, как ваш `resolve.mjs` считает конфликты.',
      file: { path: 'resolve.mjs', code: RESOLVE_SCRIPT },
      commands: String.raw`
git diff --check
echo "--- ваш resolve.mjs, считаем конфликты:"
node resolve.mjs ours < config.js > /dev/null
`,
      expected: 'git называет строки с `leftover conflict marker`; ваш скрипт сообщает `разрешено конфликтов: 1`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: 'config\\.js:\\d+: leftover conflict marker', fail: 'Ожидалась строка `config.js:N: leftover conflict marker`. Файл должен всё ещё содержать маркеры.' },
          { re: '^разрешено конфликтов: 1$', fail: 'Ваш `resolveConflicts` должен найти один конфликт.' },
        ],
        sample: `
config.js:4: leftover conflict marker
config.js:6: leftover conflict marker
config.js:8: leftover conflict marker
config.js:10: leftover conflict marker
--- ваш resolve.mjs, считаем конфликты:
разрешено конфликтов: 1
`,
      },
    },
    {
      title: 'Разрешить и закоммитить',
      text: 'Берём наш вариант (`timeout: 60`), но пропускаем файл через ваш `resolveConflicts`. Потом сообщаем git, что конфликт решён: `git add` на файле (он убирает три стадии из индекса), и `git commit --no-edit` завершает слияние. Проверим, что маркеров не осталось и что получился коммит слияния.',
      commands: String.raw`
node resolve.mjs ours < config.js > resolved.tmp 2>/dev/null
cp resolved.tmp config.js
rm -f base.tmp ours.tmp theirs.tmp mine.txt resolved.tmp
echo "маркеров в файле: $(grep -c '^<<<<<<<' config.js)"
git add config.js
git commit -q --no-edit
echo "--- статус:"; git status --short
grep timeout config.js
git log --oneline --graph --decorate -3
`,
      expected: 'маркеров 0, статус пуст, `timeout: 60`, наверху коммит слияния.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^маркеров в файле: 0$', fail: 'В файле остались маркеры. Проверь, что `resolve.mjs` отработал без ошибки.' },
          { re: '^  timeout: 60,$', fail: 'Мы выбирали `ours` — в файле должно остаться `timeout: 60,`.' },
          { re: "^\\*   [0-9a-f]{7,} \\(HEAD -> main\\) Merge branch 'fast'$", fail: 'Верхней строкой графа должен быть коммит слияния `Merge branch \'fast\'`.' },
        ],
        reject: [{ re: 'fatal|error', fail: 'Git сообщил об ошибке: найди первую строку с `fatal` или `error`.' }],
        sample: `
маркеров в файле: 0
--- статус:
  timeout: 60,
*   6f8e28d (HEAD -> main) Merge branch 'fast'
|\\  
| * 7f4727d (fast) timeout 10
* | 3cd672b timeout 60
|/  
`,
      },
      hints: ['Если `git commit` пишет, что у вас остались неразрешённые файлы, не забыл ли ты `git add config.js`?'],
    },
    {
      title: 'Отмена слияния',
      text: 'Если конфликт оказался сложнее, чем ожидали, слияние можно отменить целиком: `git merge --abort` возвращает всё, как было до `git merge`. Устроим второй конфликт (порт) и отменим его.',
      commands: String.raw`
git switch -q -c alt
sed -i.bak 's/port: 8080,/port: 3000,/' config.js && rm config.js.bak
git commit -q -a -m "port 3000"
git switch -q main
sed -i.bak 's/port: 8080,/port: 9000,/' config.js && rm config.js.bak
git commit -q -a -m "port 9000"
git merge alt > /dev/null
echo "во время слияния:"; git status --short
git merge --abort
echo "после abort:"; git status --short
git log --oneline -1
`,
      expected: 'во время слияния `UU config.js`, после abort статус пуст, верхний коммит — `port 9000`.',
      check: {
        type: 'output',
        prompt: 'Вставь весь вывод шага:',
        rules: [
          { re: '^во время слияния:\\nUU config\\.js$', fail: 'Во время слияния должен быть `UU config.js`.' },
          { re: '^после abort:\\n[0-9a-f]{7,} port 9000$', fail: 'После `git merge --abort` статус должен быть пустым (сразу строка с коммитом), а верхним коммитом — `port 9000`.' },
        ],
        sample: `
во время слияния:
UU config.js
после abort:
4fdbed1 port 9000
`,
      },
    },
    {
      title: 'Вопрос: что такое «ours» и «theirs»',
      text: 'Во время `git merge fast`, когда вы стояли на `main`, в файле было `<<<<<<< HEAD` и `>>>>>>> fast`. Подумайте и ответьте.',
      check: {
        type: 'question',
        question: 'Вы на ветке main и выполняете git merge fast. Чья версия «ours» и чья «theirs»?',
        options: [
          { text: 'ours — версия из main (текущая ветка, HEAD), theirs — версия из fast (вливаемая)', correct: true, explain: 'В git merge «ours» всегда текущая ветка, «theirs» — та, которую вливаете. Поэтому в нашей модели merge3 первый аргумент после base — ours. Осторожно: при rebase роли меняются местами (разберём в уроке про rebase).' },
          { text: 'ours — версия из fast, потому что она новее; theirs — из main', explain: 'Новизна ни при чём. «Наша» всегда та сторона, на которой вы стоите.' },
          { text: 'ours — версия общего предка, theirs — версия из fast', explain: 'Общий предок — третья, отдельная версия (base, стадия 1).' },
          { text: 'Это зависит от алфавитного порядка имён веток', explain: 'Имена веток не влияют: роли определяются тем, на какой ветке вы стоите.' },
        ],
      },
    },
  ],
  cleanup: 'cd .. && rm -rf git-lab',
});
