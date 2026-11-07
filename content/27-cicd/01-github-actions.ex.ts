import { exercise, lab, quiz } from '../../src/data/types';

// Модели урока. Код решений — в String.raw-константах (внутри нельзя обратные кавычки и «доллар-фигурная скобка»).
// Выражения GitHub Actions («доллар, две фигурные скобки») в этом файле пишем через «@@» и заменяем функцией GH.

const GH = (s: string) => s.split('@@').join('$');

// ---------------------------------------------------------------------------
// 1. maskSecrets (J)
// ---------------------------------------------------------------------------

const MASK_CODE = String.raw`
function maskSecrets(text, secrets) {
  const list = secrets.filter((s) => s !== '').sort((a, b) => b.length - a.length);
  let out = text;
  for (const s of list) out = out.split(s).join('***');
  return out;
}
`;

export const maskSecretsExercise = exercise({
  id: 'gha-mask-secrets',
  title: 'maskSecrets: спрятать секреты в логе',
  level: 'J',
  starter: String.raw`
// GitHub Actions не даёт напечатать секрет в лог: перед показом он заменяет значение на три звёздочки.
// maskSecrets(text, secrets) -> текст, в котором каждое значение из массива secrets заменено на "***".
// Правила:
//   - заменяются ВСЕ вхождения каждого значения (не только первое);
//   - пустая строка в secrets игнорируется (иначе «замена пустоты» испортит весь текст);
//   - если одно значение содержит другое («abcdef» и «abc»), сначала заменяется более длинное,
//     иначе от длинного останется хвост «***def»;
//   - значения ищутся как обычный текст, точки и плюсы в них — не регулярка.
function maskSecrets(text, secrets) {
  return text;
}
`,
  solution: MASK_CODE,
  tests: String.raw`
it('заменяет значение секрета', () => {
  expect(maskSecrets('token=hunter2 done', ['hunter2'])).toBe('token=*** done');
});

it('заменяет все вхождения', () => {
  expect(maskSecrets('abc abc abc', ['abc'])).toBe('*** *** ***');
});

it('несколько секретов', () => {
  expect(maskSecrets('user=root pass=s3cret', ['root', 's3cret'])).toBe('user=*** pass=***');
});

it('пустой секрет игнорируется', () => {
  expect(maskSecrets('hello', [''])).toBe('hello');
  expect(maskSecrets('hello', ['', 'ell'])).toBe('h***o');
});

it('нет секретов — текст без изменений', () => {
  expect(maskSecrets('hello', [])).toBe('hello');
  expect(maskSecrets('hello', ['xyz'])).toBe('hello');
});

it('длинное значение маскируется раньше короткого, в любом порядке', () => {
  expect(maskSecrets('key=abcdef', ['abc', 'abcdef'])).toBe('key=***');
  expect(maskSecrets('key=abcdef', ['abcdef', 'abc'])).toBe('key=***');
  expect(maskSecrets('xaby', ['b', 'ab'])).toBe('x***y');
});

it('спецсимволы — обычный текст', () => {
  expect(maskSecrets('p=a.b+c and aXbbc', ['a.b+c'])).toBe('p=*** and aXbbc');
  expect(maskSecrets('(x) [y]', ['(x)', '[y]'])).toBe('*** ***');
});

it('массив секретов не меняется', () => {
  const s = ['a', 'abc'];
  maskSecrets('abc', s);
  expect(s).toEqual(['a', 'abc']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'В логе CI видят все, у кого есть доступ к репозиторию, а иногда он публичный. Секрет, случайно напечатанный командой `echo` или упавшим скриптом, утёк бы. Поэтому раннер заранее знает значения секретов и прячет их в каждой строке лога.' },
      { title: 'Заменить все вхождения', text: 'Метод `replace` со строкой заменит только первое вхождение. Приём `text.split(secret).join("***")` режет текст по секрету и склеивает кусочки через `***`: заменяются все вхождения, и секрет не воспринимается как регулярное выражение.', code: "out = out.split(s).join('***');" },
      { title: 'Порядок: длинные первыми', text: 'Секреты `abc` и `abcdef`: если сначала заменить `abc`, в тексте `abcdef` останется `***def`, и хвост выдаст часть значения. Поэтому сортируем по убыванию длины.', code: 'secrets.filter((s) => s !== "").sort((a, b) => b.length - a.length)' },
      { title: 'Пустой секрет', text: '`"abc".split("")` режет текст на буквы, и `join("***")` вставит звёздочки между каждой. Пустые значения нужно отбросить заранее.' },
    ],
    mistakes: [
      'Использовать `text.replace(secret, "***")`: заменится только первое вхождение.',
      'Сортировать прямо массив `secrets`: `sort` меняет его на месте, а входной массив трогать нельзя (сначала `filter` создаст копию).',
    ],
  },
  hints: ['`split(разделитель).join(замена)` — замена всех вхождений без регулярок.', 'Сначала отфильтруйте пустые строки, потом отсортируйте по длине по убыванию.'],
});

// ---------------------------------------------------------------------------
// 2. matrixJobs (M)
// ---------------------------------------------------------------------------

const MATRIX_CODE = String.raw`
function matrixJobs(matrix) {
  const include = matrix.include || [];
  const exclude = matrix.exclude || [];
  const axes = Object.keys(matrix).filter((k) => k !== 'include' && k !== 'exclude');
  let combos = axes.length ? [{}] : [];
  for (const axis of axes) {
    const next = [];
    for (const c of combos) for (const v of matrix[axis]) next.push({ ...c, [axis]: v });
    combos = next;
  }
  combos = combos.filter((c) => !exclude.some((e) => Object.keys(e).every((k) => c[k] === e[k])));
  const extra = [];
  for (const inc of include) {
    let matched = false;
    for (const c of combos) {
      if (axes.every((a) => !(a in inc) || inc[a] === c[a])) {
        Object.assign(c, inc);
        matched = true;
      }
    }
    if (!matched) extra.push({ ...inc });
  }
  return combos.concat(extra);
}
`;

export const matrixJobsExercise = exercise({
  id: 'gha-matrix-jobs',
  title: 'matrixJobs: раскрыть matrix в список наборов',
  level: 'M',
  starter: String.raw`
// В workflow матрица описывает оси: { os: ['ubuntu', 'windows'], node: [20, 22] }.
// matrixJobs(matrix) -> массив наборов, по одному на job. Правила GitHub Actions:
//   1) Оси — все ключи, кроме "include" и "exclude". Наборы — декартово произведение осей:
//      первая ось «медленная», последняя «быстрая»: для os и node получим
//      (ubuntu,20), (ubuntu,22), (windows,20), (windows,22). Если осей нет — наборов из осей нет.
//   2) exclude: список «шаблонов». Набор удаляется, если ВСЕ ключи шаблона совпадают с его значениями
//      (шаблон может называть не все оси: { os: 'windows' } убирает все наборы с windows).
//   3) include (после exclude): для каждой записи
//        - она «подходит» набору, если все её ключи, которые являются ОСЯМИ, равны значениям набора
//          (ключи, не являющиеся осями, не сравниваются);
//        - ко всем подходящим наборам её ключи ДОБАВЛЯЮТСЯ (позднее значение перекрывает более раннее добавленное);
//        - если не подошла ни одному из наборов осей — создаётся НОВЫЙ набор, равный записи.
//          Подходящими считаются только наборы, полученные из осей (после exclude), а не созданные include-ом.
//   Входной объект не изменять. Порядок: наборы осей, затем новые наборы include в порядке записей.
function matrixJobs(matrix) {
  return [];
}
`,
  solution: MATRIX_CODE,
  tests: String.raw`
const sorted = (arr) => arr.map((o) => JSON.stringify(Object.entries(o).sort())).sort();

it('произведение осей в порядке: первая ось медленная', () => {
  expect(matrixJobs({ os: ['u', 'w'], node: [20, 22] })).toEqual([
    { os: 'u', node: 20 },
    { os: 'u', node: 22 },
    { os: 'w', node: 20 },
    { os: 'w', node: 22 },
  ]);
});

it('одна ось и три оси', () => {
  expect(matrixJobs({ node: [18, 20, 22] })).toEqual([{ node: 18 }, { node: 20 }, { node: 22 }]);
  expect(matrixJobs({ a: [1, 2], b: ['x'], c: [true, false] })).toHaveLength(4);
});

it('пустая ось даёт ноль наборов', () => {
  expect(matrixJobs({ os: ['u'], node: [] })).toEqual([]);
});

it('exclude по части осей', () => {
  const r = matrixJobs({ os: ['u', 'w'], node: [20, 22], exclude: [{ os: 'w' }] });
  expect(r).toEqual([{ os: 'u', node: 20 }, { os: 'u', node: 22 }]);
});

it('exclude по точному набору и несколько шаблонов', () => {
  const r = matrixJobs({
    os: ['u', 'w'],
    node: [20, 22],
    exclude: [{ os: 'w', node: 20 }, { os: 'u', node: 22 }],
  });
  expect(r).toEqual([{ os: 'u', node: 20 }, { os: 'w', node: 22 }]);
});

it('exclude, которому ничего не соответствует, не вредит', () => {
  const r = matrixJobs({ os: ['u'], node: [20], exclude: [{ os: 'mac' }, { node: 99 }] });
  expect(r).toEqual([{ os: 'u', node: 20 }]);
});

it('include без осевых ключей добавляется ко всем', () => {
  const r = matrixJobs({ os: ['u', 'w'], include: [{ experimental: true }] });
  expect(r).toEqual([
    { os: 'u', experimental: true },
    { os: 'w', experimental: true },
  ]);
});

it('include с осевым ключом — только подходящим', () => {
  const r = matrixJobs({ os: ['u', 'w'], node: [20, 22], include: [{ os: 'u', shell: 'bash' }] });
  expect(r).toEqual([
    { os: 'u', node: 20, shell: 'bash' },
    { os: 'u', node: 22, shell: 'bash' },
    { os: 'w', node: 20 },
    { os: 'w', node: 22 },
  ]);
});

it('include, не подошедший никому, — новый набор', () => {
  const r = matrixJobs({ os: ['u'], node: [20], include: [{ os: 'w', node: 18 }] });
  expect(r).toEqual([{ os: 'u', node: 20 }, { os: 'w', node: 18 }]);
});

it('include не перезаписывает значения осей: значение вне оси — новый набор', () => {
  const r = matrixJobs({ os: ['u', 'w'], node: [20], include: [{ os: 'u', node: 16 }] });
  expect(r).toEqual([{ os: 'u', node: 20 }, { os: 'w', node: 20 }, { os: 'u', node: 16 }]);
});

it('пример из документации GitHub (яблоки, коты, цвета)', () => {
  const r = matrixJobs({
    fruit: ['apple', 'pear'],
    animal: ['cat', 'dog'],
    include: [
      { color: 'green' },
      { color: 'pink', animal: 'cat' },
      { fruit: 'apple', shape: 'circle' },
      { fruit: 'banana' },
      { fruit: 'banana', animal: 'cat' },
    ],
  });
  expect(sorted(r)).toEqual(
    sorted([
      { fruit: 'apple', animal: 'cat', color: 'pink', shape: 'circle' },
      { fruit: 'apple', animal: 'dog', color: 'green', shape: 'circle' },
      { fruit: 'pear', animal: 'cat', color: 'pink' },
      { fruit: 'pear', animal: 'dog', color: 'green' },
      { fruit: 'banana' },
      { fruit: 'banana', animal: 'cat' },
    ])
  );
  expect(r).toHaveLength(6);
});

it('include возвращает исключённый набор, если подходит только ему', () => {
  const r = matrixJobs({ os: ['u', 'w'], exclude: [{ os: 'w' }], include: [{ os: 'w', extra: 1 }] });
  expect(r).toEqual([{ os: 'u' }, { os: 'w', extra: 1 }]);
});

it('только include — каждая запись отдельный набор', () => {
  expect(matrixJobs({ include: [{ a: 1 }, { a: 2 }] })).toEqual([{ a: 1 }, { a: 2 }]);
});

it('входной объект не меняется', () => {
  const m = { os: ['u'], include: [{ os: 'u', x: 1 }, { os: 'z' }], exclude: [] };
  const copy = JSON.parse(JSON.stringify(m));
  const r = matrixJobs(m);
  expect(m).toEqual(copy);
  r[0].os = 'changed';
  expect(m.include[0].os).toBe('u');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Матрица позволяет описать job один раз и прогнать его на нескольких версиях Node и системах. Раннер раскрывает её в список независимых наборов, и каждому набору соответствует отдельный job. Ошибка в раскрытии означает лишние (дорогие) или пропущенные запуски.' },
      { title: 'Произведение осей', text: 'Начните с одного пустого набора `[{}]` и для каждой оси замените список наборов на «каждый набор × каждое значение оси». Так получается порядок, в котором первая ось меняется медленнее всех.', code: 'for (const c of combos) for (const v of matrix[axis]) next.push({ ...c, [axis]: v });' },
      { title: 'exclude', text: 'Шаблон исключения совпадает с набором, если все его ключи равны значениям набора (`Object.keys(e).every(...)`). Шаблон из одного ключа убирает целую группу.' },
      { title: 'include', text: 'Для каждой записи пройдите по наборам осей. Подходящим считается набор, у которого равны все осевые ключи записи; в него добавляются все ключи записи (`Object.assign`). Если записи не подошёл ни один набор, она становится новым набором. Новые наборы складывайте отдельно: следующие записи не должны к ним «прилипать».' },
    ],
    mistakes: [
      'Применять `include` до `exclude`: тогда исключение удалит и добавленные наборы.',
      'Сравнивать с записью `include` все её ключи, а не только осевые: добавленный ключ `shell` не осью, и из-за него запись не подойдёт ни одному набору.',
      'Приклеивать следующие записи `include` к наборам, созданным предыдущими записями: в документации `{fruit: banana}` и `{fruit: banana, animal: cat}` остаются двумя разными наборами.',
    ],
  },
  hints: ['Сначала постройте декартово произведение осей, потом отфильтруйте `exclude`, потом обработайте `include`.', 'Осевые ключи — те, что есть в `axes`: `axes.every((a) => !(a in inc) || inc[a] === c[a])`.', 'Запись `include`, не подошедшую ни одному набору, кладите в отдельный массив и добавляйте в конце.'],
});

// ---------------------------------------------------------------------------
// 3. jobWaves (M)
// ---------------------------------------------------------------------------

const WAVES_CODE = String.raw`
function jobWaves(jobs) {
  const ids = Object.keys(jobs);
  const needs = {};
  for (const id of ids) {
    needs[id] = [].concat(jobs[id].needs || []);
    for (const n of needs[id]) {
      if (!ids.includes(n)) throw new Error('unknown job: ' + n + ' (needed by ' + id + ')');
    }
  }
  const waves = [];
  const done = new Set();
  while (done.size < ids.length) {
    const wave = ids.filter((id) => !done.has(id) && needs[id].every((n) => done.has(n)));
    if (wave.length === 0) {
      throw new Error('cycle between jobs: ' + ids.filter((id) => !done.has(id)).join(', '));
    }
    wave.forEach((id) => done.add(id));
    waves.push(wave);
  }
  return waves;
}
`;

export const jobWavesExercise = exercise({
  id: 'gha-job-waves',
  title: 'jobWaves: порядок jobs по needs',
  level: 'M',
  starter: String.raw`
// Jobs одного workflow по умолчанию идут параллельно. Ключ needs («нужны») задаёт порядок: job стартует,
// когда завершены все перечисленные в needs. needs — строка ('build') или массив (['lint', 'test']).
// jobWaves(jobs) -> массив волн: wave 0 — jobs без зависимостей, wave 1 — те, чьи зависимости целиком в wave 0, и т. д.
// Внутри волны — в порядке объявления. jobs — объект { имя: { needs?, ... } }.
//   - needs названного job нет в jobs -> throw new Error(...), в сообщении слово "unknown" и имя;
//   - зависимость по кругу (в том числе job нужен сам себе) -> throw new Error(...), в сообщении слово "cycle";
//   - неизвестная зависимость сообщается раньше цикла.
function jobWaves(jobs) {
  return [];
}
`,
  solution: WAVES_CODE,
  tests: String.raw`
it('без needs — одна волна в порядке объявления', () => {
  expect(jobWaves({ lint: {}, test: {}, build: {} })).toEqual([['lint', 'test', 'build']]);
});

it('цепочка', () => {
  expect(jobWaves({ a: {}, b: { needs: 'a' }, c: { needs: 'b' } })).toEqual([['a'], ['b'], ['c']]);
});

it('ромб: параллельные проверки между сборкой и выкладкой', () => {
  const jobs = {
    build: {},
    lint: { needs: 'build' },
    test: { needs: ['build'] },
    deploy: { needs: ['lint', 'test'] },
  };
  expect(jobWaves(jobs)).toEqual([['build'], ['lint', 'test'], ['deploy']]);
});

it('job идёт в волне после самой поздней из своих зависимостей', () => {
  const jobs = { a: {}, b: { needs: 'a' }, c: { needs: 'a' }, d: { needs: ['b'] }, e: { needs: ['c', 'd'] } };
  expect(jobWaves(jobs)).toEqual([['a'], ['b', 'c'], ['d'], ['e']]);
});

it('порядок объявления не важен для зависимостей', () => {
  expect(jobWaves({ deploy: { needs: 'build' }, build: {} })).toEqual([['build'], ['deploy']]);
});

it('в волне — порядок объявления', () => {
  expect(jobWaves({ z: {}, deploy: { needs: ['z', 'a'] }, a: {}, m: {} })).toEqual([['z', 'a', 'm'], ['deploy']]);
});

it('неизвестная зависимость', () => {
  expect(() => jobWaves({ deploy: { needs: 'build' } })).toThrow(/unknown/);
  expect(() => jobWaves({ deploy: { needs: 'build' } })).toThrow(/build/);
  expect(() => jobWaves({ a: {}, b: { needs: ['a', 'toString'] } })).toThrow(/unknown/);
});

it('цикл и зависимость от самого себя', () => {
  expect(() => jobWaves({ a: { needs: 'b' }, b: { needs: 'a' } })).toThrow(/cycle/);
  expect(() => jobWaves({ a: { needs: 'a' } })).toThrow(/cycle/);
  expect(() => jobWaves({ ok: {}, a: { needs: 'b' }, b: { needs: 'c' }, c: { needs: 'a' } })).toThrow(/cycle/);
});

it('неизвестная зависимость раньше цикла', () => {
  expect(() => jobWaves({ a: { needs: 'b' }, b: { needs: 'a' }, c: { needs: 'nope' } })).toThrow(/unknown/);
});

it('пустой набор', () => {
  expect(jobWaves({})).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Волны показывают, что можно делать одновременно: проверки `lint` и `test` не зависят друг от друга и идут вместе, а `deploy` ждёт обе. Чем меньше волн и чем равномернее нагрузка, тем быстрее пайплайн.' },
      { title: 'Привести needs к массиву', text: '`needs` бывает строкой или массивом, а может отсутствовать. `[].concat(jobs[id].needs || [])` даёт массив во всех трёх случаях. Сразу проверьте, что каждая зависимость существует.' },
      { title: 'Волна за волной', text: 'Пока не все jobs выданы: возьмите тех, кто ещё не выдан и у кого все зависимости уже выданы. Это очередная волна.', code: 'const wave = ids.filter((id) => !done.has(id) && needs[id].every((n) => done.has(n)));' },
      { title: 'Цикл', text: 'Если очередная волна пуста, а выданы не все jobs, остались только те, кто ждёт друг друга, и это цикл: сообщите об ошибке.' },
    ],
    mistakes: [
      'Проверять существование зависимости через `n in jobs`: имена вроде `toString` «существуют» у любого объекта.',
      'Класть job в волну сразу после первой зависимости, а не после последней.',
    ],
  },
  hints: ['Приведите needs к массиву: `[].concat(needs || [])`.', 'Волна — все ещё не выданные jobs, у которых все зависимости выданы.', 'Пустая волна при невыданных jobs — цикл.'],
});

// ---------------------------------------------------------------------------
// 4. restoreCache (M)
// ---------------------------------------------------------------------------

export const restoreCacheExercise = exercise({
  id: 'gha-restore-cache',
  title: 'restoreCache: какой кэш получит job',
  level: 'M',
  starter: String.raw`
// Кэш зависимостей хранит записи { key, createdAt } (createdAt — число, у разных записей разное, больше = новее).
// Шаг кэша получает key (например "npm-" + хеш lock-файла) и список restoreKeys (например ["npm-"]).
// restoreCache(caches, key, restoreKeys) -> { matchedKey, exact, save }:
//   1) есть запись с key, ТОЧНО равным ключу -> { matchedKey: key, exact: true, save: false };
//   2) иначе по очереди для каждого restoreKey: среди записей, чей ключ НАЧИНАЕТСЯ с restoreKey,
//      берётся самая новая (большее createdAt). Первый restoreKey, у которого нашлись записи, побеждает
//      -> { matchedKey: ключ той записи, exact: false, save: true };
//   3) ничего не нашлось -> { matchedKey: null, exact: false, save: true }.
// save — «сохранить кэш в конце job под ключом key»: так делается при любом промахе точного ключа.
// restoreKeys можно не передавать (undefined). Точное совпадение ищется только по key, а не по restoreKeys.
function restoreCache(caches, key, restoreKeys) {
  return null;
}
`,
  solution: String.raw`
function restoreCache(caches, key, restoreKeys) {
  const exact = caches.find((c) => c.key === key);
  if (exact) return { matchedKey: exact.key, exact: true, save: false };
  for (const prefix of restoreKeys || []) {
    const found = caches.filter((c) => c.key.startsWith(prefix));
    if (found.length > 0) {
      const newest = found.reduce((a, b) => (b.createdAt > a.createdAt ? b : a));
      return { matchedKey: newest.key, exact: false, save: true };
    }
  }
  return { matchedKey: null, exact: false, save: true };
}
`,
  tests: String.raw`
const C = (key, createdAt) => ({ key, createdAt });

it('точное совпадение: кэш найден, сохранять не нужно', () => {
  const caches = [C('npm-aaa', 1), C('npm-bbb', 2)];
  expect(restoreCache(caches, 'npm-aaa', ['npm-'])).toEqual({ matchedKey: 'npm-aaa', exact: true, save: false });
});

it('точное совпадение сильнее более новой записи по префиксу', () => {
  const caches = [C('npm-old', 1), C('npm-new', 9)];
  expect(restoreCache(caches, 'npm-old', ['npm-']).matchedKey).toBe('npm-old');
});

it('нет точного — берётся самая новая запись по restore-ключу', () => {
  const caches = [C('npm-aaa', 5), C('npm-bbb', 9), C('npm-ccc', 7)];
  expect(restoreCache(caches, 'npm-zzz', ['npm-'])).toEqual({ matchedKey: 'npm-bbb', exact: false, save: true });
});

it('самая новая выбирается независимо от порядка в списке', () => {
  expect(restoreCache([C('p-1', 9), C('p-2', 3)], 'x', ['p-']).matchedKey).toBe('p-1');
  expect(restoreCache([C('p-2', 3), C('p-1', 9)], 'x', ['p-']).matchedKey).toBe('p-1');
});

it('restore-ключи проверяются по очереди: первый с находкой побеждает, даже если у второго запись новее', () => {
  const caches = [C('npm-linux-a', 1), C('npm-b', 99)];
  expect(restoreCache(caches, 'npm-linux-zzz', ['npm-linux-', 'npm-']).matchedKey).toBe('npm-linux-a');
});

it('если у первого restore-ключа записей нет, пробуется следующий', () => {
  const caches = [C('npm-b', 4)];
  expect(restoreCache(caches, 'npm-linux-zzz', ['npm-linux-', 'npm-']).matchedKey).toBe('npm-b');
});

it('префикс — это начало ключа, а не любое вхождение', () => {
  const caches = [C('old-npm-a', 1)];
  expect(restoreCache(caches, 'npm-x', ['npm-'])).toEqual({ matchedKey: null, exact: false, save: true });
});

it('ничего не найдено', () => {
  expect(restoreCache([], 'k', ['p-'])).toEqual({ matchedKey: null, exact: false, save: true });
  expect(restoreCache([C('other', 1)], 'k')).toEqual({ matchedKey: null, exact: false, save: true });
});

it('точное совпадение ищется только по key, а не по restoreKeys', () => {
  expect(restoreCache([C('npm-', 1)], 'npm-abc', ['npm-'])).toEqual({ matchedKey: 'npm-', exact: false, save: true });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Установка зависимостей — самая долгая часть многих пайплайнов. Кэш хранит папку между запусками. Ключ включает хеш lock-файла: пока зависимости те же, ключ тот же, кэш подхватывается целиком; когда lock-файл изменился, ключа в кэше нет, но можно взять «почти подходящий» кэш по префиксу и дозагрузить только разницу.' },
      { title: 'Точное совпадение', text: 'Сначала ищем запись, ключ которой равен `key`. Нашли — это попадание: сохранять в конце job ничего не нужно (записи кэша неизменяемы, перезаписать нельзя).' },
      { title: 'Запасные ключи', text: 'Дальше `restoreKeys` по очереди. Для каждого берём записи, ключ которых начинается с него (`startsWith`), и из них самую новую. Первый запасной ключ, у которого нашлось хоть что-то, и определяет результат.' },
      { title: 'Промах', text: 'Если не нашлось ничего (или нашёлся только запасной вариант), в конце job кэш сохранится под точным ключом: `save: true`.' },
    ],
    mistakes: [
      'Искать точное совпадение и среди `restoreKeys`: запасной ключ — только префикс, «ровно такая запись» — всегда про `key`.',
      'Брать самую новую запись среди всех подходящих запасных ключей, а не по первому ключу, у которого они есть.',
    ],
  },
  hints: ['Сначала `caches.find(c => c.key === key)`.', 'Для каждого префикса: `filter` с `startsWith`, потом выбрать максимум по `createdAt`.', '`restoreKeys` может быть `undefined`: `restoreKeys || []`.'],
});

// ---------------------------------------------------------------------------
// 5. runWorkflow (S)
// ---------------------------------------------------------------------------

const RUN_CONTRACT = [
  '// runWorkflow(workflow, execStep) -> { result, jobs }.',
  '// workflow = { jobs: { id: { needs?, if?, strategy?: { matrix?, "fail-fast"? }, steps: [{ name?, run?, uses?, if? }] } } }.',
  '// execStep(step, { job, matrix }) -> true (успех) или false (шаг упал); вызывается только для шагов, которые реально запускаются.',
  '//   matrix — набор этого экземпляра ({} у job без матрицы).',
  '//',
  '// 1) Порядок: jobWaves; в волне — в порядке объявления; экземпляры матрицы — в порядке matrixJobs.',
  '//    Каждый экземпляр обрабатывается целиком (все его шаги) до следующего.',
  '// 2) Решение «запускать ли job» (одно на все экземпляры), по job.if (по умолчанию "success()"):',
  '//      "success()": все прямые needs завершились "success" (job без needs запускается);',
  '//      "failure()": у job упал любой его ПРЕДОК (needs, needs у needs и т. д.): result "failure";',
  '//      "always()": запускается всегда.',
  '//    Не запускается -> каждый его экземпляр result "skipped", steps [].',
  '// 3) Шаги экземпляра (по step.if, по умолчанию "success()"): пока ни один шаг не упал, запускаются "success()" и "always()";',
  '//    после первого упавшего — "failure()" и "always()". Остальные получают result "skipped" (в списке steps они остаются).',
  '//    Имя шага: step.name, иначе step.run, иначе step.uses. Результат шага "success" или "failure".',
  '//    Экземпляр: "failure", если упал хотя бы один шаг, иначе "success".',
  '// 4) fail-fast (по умолчанию true; strategy["fail-fast"] === false выключает): после первого упавшего экземпляра',
  '//    следующие ещё не запущенные экземпляры этого job получают result "cancelled", steps [], execStep не вызывается.',
  '// 5) Результат job для его зависимых: "skipped", если не запускался; "failure", если упал хотя бы один экземпляр; иначе "success".',
  '// 6) Результат: { result: "failure" если упал хотя бы один job, иначе "success", jobs: [...] }, где экземпляр —',
  '//    { id, name, matrix, result, steps: [{ name, result }] }. Имя без матрицы — id, с матрицей — "id (значения набора через запятую)".',
].join('\n');

export const runWorkflowExercise = exercise({
  id: 'gha-run-workflow',
  title: '🔧 runWorkflow: мини-раннер GitHub Actions',
  level: 'S',
  starter: `
${RUN_CONTRACT}
//
// Готовы (написаны в предыдущих задачах): matrixJobs(matrix) и jobWaves(jobs).
${MATRIX_CODE}
${WAVES_CODE}
function runWorkflow(workflow, execStep) {
  return { result: 'success', jobs: [] };
}
`,
  solution: `
${MATRIX_CODE}
${WAVES_CODE}
function runWorkflow(workflow, execStep) {
  const jobs = workflow.jobs;
  const waves = jobWaves(jobs);
  const results = {};
  const out = [];
  const needsOf = (id) => [].concat(jobs[id].needs || []);
  const ancestors = (id, seen = new Set()) => {
    for (const n of needsOf(id)) {
      if (!seen.has(n)) {
        seen.add(n);
        ancestors(n, seen);
      }
    }
    return seen;
  };
  for (const wave of waves) {
    for (const id of wave) {
      const job = jobs[id];
      const cond = job.if || 'success()';
      let run;
      if (cond === 'always()') run = true;
      else if (cond === 'failure()') run = [...ancestors(id)].some((a) => results[a] === 'failure');
      else run = needsOf(id).every((n) => results[n] === 'success');
      const strategy = job.strategy;
      const combos = strategy && strategy.matrix ? matrixJobs(strategy.matrix) : [null];
      const failFast = !strategy || strategy['fail-fast'] !== false;
      let anyFailure = false;
      for (const combo of combos) {
        const name = combo ? id + ' (' + Object.values(combo).join(', ') + ')' : id;
        const inst = { id, name, matrix: combo || {}, result: 'skipped', steps: [] };
        out.push(inst);
        if (!run) continue;
        if (anyFailure && failFast) {
          inst.result = 'cancelled';
          continue;
        }
        let failed = false;
        for (const step of job.steps) {
          const sc = step.if || 'success()';
          const should = sc === 'always()' ? true : sc === 'failure()' ? failed : !failed;
          const sname = step.name || step.run || step.uses;
          if (!should) {
            inst.steps.push({ name: sname, result: 'skipped' });
            continue;
          }
          const ok = execStep(step, { job: id, matrix: inst.matrix });
          inst.steps.push({ name: sname, result: ok ? 'success' : 'failure' });
          if (!ok) failed = true;
        }
        inst.result = failed ? 'failure' : 'success';
        if (failed) anyFailure = true;
      }
      results[id] = !run ? 'skipped' : anyFailure ? 'failure' : 'success';
    }
  }
  const failedJob = Object.values(results).some((r) => r === 'failure');
  return { result: failedJob ? 'failure' : 'success', jobs: out };
}
`,
  tests: String.raw`
// execStep: падает на шагах, чьё имя (run) входит в список fails; для матрицы — fails может быть функцией
function go(workflow, fails = []) {
  const calls = [];
  const exec = (step, ctx) => {
    const label = ctx.job + ':' + (step.name || step.run || step.uses);
    calls.push(label);
    const bad = typeof fails === 'function' ? fails(step, ctx) : fails.includes(step.run);
    return !bad;
  };
  return { res: runWorkflow(workflow, exec), calls };
}
const R = (r) => r.jobs.map((j) => j.name + '=' + j.result);
const S = (j) => j.steps.map((s) => s.name + '=' + s.result);

it('успешная цепочка: порядок вызовов и результаты', () => {
  const wf = {
    jobs: {
      build: { steps: [{ uses: 'checkout' }, { run: 'npm ci' }, { name: 'Сборка', run: 'npm run build' }] },
      deploy: { needs: 'build', steps: [{ run: 'upload' }] },
    },
  };
  const { res, calls } = go(wf);
  expect(res.result).toBe('success');
  expect(calls).toEqual(['build:checkout', 'build:npm ci', 'build:Сборка', 'deploy:upload']);
  expect(R(res)).toEqual(['build=success', 'deploy=success']);
  expect(S(res.jobs[0])).toEqual(['checkout=success', 'npm ci=success', 'Сборка=success']);
  expect(res.jobs[0]).toMatchObject({ id: 'build', name: 'build', matrix: {} });
});

it('упавший шаг: следующие пропускаются, job и workflow — failure', () => {
  const wf = { jobs: { t: { steps: [{ run: 'a' }, { run: 'b' }, { run: 'c' }] } } };
  const { res, calls } = go(wf, ['b']);
  expect(calls).toEqual(['t:a', 't:b']);
  expect(S(res.jobs[0])).toEqual(['a=success', 'b=failure', 'c=skipped']);
  expect(res.jobs[0].result).toBe('failure');
  expect(res.result).toBe('failure');
});

it('if: always() запускается и после падения, if: failure() — только после падения', () => {
  const steps = [
    { run: 'test' },
    { name: 'logs', run: 'upload-logs', if: 'always()' },
    { name: 'alert', run: 'notify', if: 'failure()' },
    { name: 'ok', run: 'after' },
  ];
  const bad = go({ jobs: { t: { steps } } }, ['test']);
  expect(S(bad.res.jobs[0])).toEqual(['test=failure', 'logs=success', 'alert=success', 'ok=skipped']);
  const good = go({ jobs: { t: { steps } } });
  expect(S(good.res.jobs[0])).toEqual(['test=success', 'logs=success', 'alert=skipped', 'ok=success']);
  expect(good.res.result).toBe('success');
});

it('шаг always() после упавшего тоже может упасть, следующий failure() всё равно запустится', () => {
  const steps = [{ run: 'a' }, { run: 'b', if: 'always()' }, { run: 'c', if: 'failure()' }];
  const { res } = go({ jobs: { t: { steps } } }, ['a', 'b']);
  expect(S(res.jobs[0])).toEqual(['a=failure', 'b=failure', 'c=success']);
});

it('шаги берут имя из name, затем run, затем uses', () => {
  const wf = { jobs: { t: { steps: [{ name: 'N', run: 'r' }, { run: 'r2' }, { uses: 'u@1' }] } } };
  expect(S(go(wf).res.jobs[0])).toEqual(['N=success', 'r2=success', 'u@1=success']);
});

it('упал job — зависимые пропускаются и не запускаются', () => {
  const wf = {
    jobs: {
      test: { steps: [{ run: 'npm test' }] },
      deploy: { needs: 'test', steps: [{ run: 'upload' }] },
    },
  };
  const { res, calls } = go(wf, ['npm test']);
  expect(R(res)).toEqual(['test=failure', 'deploy=skipped']);
  expect(res.jobs[1].steps).toEqual([]);
  expect(calls).toEqual(['test:npm test']);
  expect(res.result).toBe('failure');
});

it('волны: ромб идёт в порядке волн и объявления', () => {
  const st = [{ run: 'x' }];
  const wf = {
    jobs: {
      deploy: { needs: ['lint', 'test'], steps: st },
      lint: { needs: 'build', steps: st },
      test: { needs: 'build', steps: st },
      build: { steps: st },
    },
  };
  const { res } = go(wf);
  expect(R(res)).toEqual(['build=success', 'lint=success', 'test=success', 'deploy=success']);
});

it('job с if: always() запускается после падения зависимости, но workflow остаётся failure', () => {
  const wf = {
    jobs: {
      test: { steps: [{ run: 't' }] },
      report: { needs: 'test', if: 'always()', steps: [{ run: 'r' }] },
    },
  };
  const { res, calls } = go(wf, ['t']);
  expect(R(res)).toEqual(['test=failure', 'report=success']);
  expect(calls).toEqual(['test:t', 'report:r']);
  expect(res.result).toBe('failure');
});

it('job с if: failure() — только когда упал предок, включая предков предков', () => {
  const st = [{ run: 's' }];
  const jobs = {
    a: { steps: [{ run: 'a' }] },
    b: { needs: 'a', steps: st },
    c: { needs: 'b', if: 'failure()', steps: [{ run: 'alert' }] },
  };
  const bad = go({ jobs }, ['a']);
  expect(R(bad.res)).toEqual(['a=failure', 'b=skipped', 'c=success']);
  const good = go({ jobs });
  expect(R(good.res)).toEqual(['a=success', 'b=success', 'c=skipped']);
  expect(good.res.result).toBe('success');
});

it('failure() не считает пропущенных: у job без упавших предков он пропускается', () => {
  const jobs = { a: { steps: [{ run: 'x' }] }, c: { if: 'failure()', steps: [{ run: 'y' }] } };
  expect(R(go({ jobs }, []).res)).toEqual(['a=success', 'c=skipped']);
});

it('job после пропущенного (not always) тоже пропускается', () => {
  const jobs = {
    a: { steps: [{ run: 'a' }] },
    b: { needs: 'a', steps: [{ run: 'b' }] },
    c: { needs: 'b', steps: [{ run: 'c' }] },
  };
  expect(R(go({ jobs }, ['a']).res)).toEqual(['a=failure', 'b=skipped', 'c=skipped']);
});

it('матрица: имена, наборы и контекст шага', () => {
  const wf = { jobs: { test: { strategy: { matrix: { os: ['u', 'w'], node: [20, 22] } }, steps: [{ run: 'npm test' }] } } };
  const seen = [];
  const res = runWorkflow(wf, (step, ctx) => {
    seen.push(ctx);
    return true;
  });
  expect(res.jobs.map((j) => j.name)).toEqual(['test (u, 20)', 'test (u, 22)', 'test (w, 20)', 'test (w, 22)']);
  expect(res.jobs[1].matrix).toEqual({ os: 'u', node: 22 });
  expect(seen[2]).toEqual({ job: 'test', matrix: { os: 'w', node: 20 } });
  expect(res.result).toBe('success');
});

it('у job без матрицы контекст: пустая матрица', () => {
  const seen = [];
  runWorkflow({ jobs: { a: { steps: [{ run: 'x' }] } } }, (s, ctx) => {
    seen.push(ctx);
    return true;
  });
  expect(seen).toEqual([{ job: 'a', matrix: {} }]);
});

it('матрица: ключи из include попадают в имя и контекст', () => {
  const wf = { jobs: { t: { strategy: { matrix: { os: ['u'], include: [{ os: 'u', shell: 'bash' }, { os: 'w', shell: 'pwsh' }] } }, steps: [{ run: 'x' }] } } };
  const { res } = go(wf);
  expect(res.jobs.map((j) => j.name)).toEqual(['t (u, bash)', 't (w, pwsh)']);
});

it('fail-fast по умолчанию: после упавшего экземпляра остальные отменяются', () => {
  const wf = { jobs: { t: { strategy: { matrix: { node: [18, 20, 22] } }, steps: [{ run: 'test' }, { run: 'after' }] } } };
  const { res, calls } = go(wf, (step, ctx) => step.run === 'test' && ctx.matrix.node === 20);
  expect(R(res)).toEqual(['t (18)=success', 't (20)=failure', 't (22)=cancelled']);
  expect(res.jobs[2].steps).toEqual([]);
  expect(S(res.jobs[1])).toEqual(['test=failure', 'after=skipped']);
  expect(calls).toEqual(['t:test', 't:after', 't:test']);
  expect(res.result).toBe('failure');
});

it('fail-fast: false — экземпляры продолжают работать, job всё равно failure', () => {
  const wf = { jobs: { t: { strategy: { 'fail-fast': false, matrix: { node: [18, 20, 22] } }, steps: [{ run: 'test' }] } } };
  const { res, calls } = go(wf, (step, ctx) => ctx.matrix.node === 18);
  expect(R(res)).toEqual(['t (18)=failure', 't (20)=success', 't (22)=success']);
  expect(calls).toHaveLength(3);
  expect(res.result).toBe('failure');
});

it('fail-fast работает на уровне одного job, не всего workflow', () => {
  const wf = {
    jobs: {
      a: { strategy: { matrix: { n: [1, 2] } }, steps: [{ run: 'x' }] },
      b: { strategy: { matrix: { n: [1, 2] } }, steps: [{ run: 'x' }] },
    },
  };
  const { res } = go(wf, (s, ctx) => ctx.job === 'a' && ctx.matrix.n === 1);
  expect(R(res)).toEqual(['a (1)=failure', 'a (2)=cancelled', 'b (1)=success', 'b (2)=success']);
});

it('зависимый от матричного job: один упавший экземпляр блокирует, все успешные — пропускают дальше', () => {
  const jobs = {
    test: { strategy: { 'fail-fast': false, matrix: { n: [1, 2] } }, steps: [{ run: 't' }] },
    deploy: { needs: 'test', steps: [{ run: 'd' }] },
  };
  const bad = go({ jobs }, (s, ctx) => ctx.matrix.n === 2);
  expect(R(bad.res)).toEqual(['test (1)=success', 'test (2)=failure', 'deploy=skipped']);
  const good = go({ jobs });
  expect(R(good.res)).toEqual(['test (1)=success', 'test (2)=success', 'deploy=success']);
});

it('пропущенный матричный job: каждый экземпляр skipped', () => {
  const jobs = {
    a: { steps: [{ run: 'a' }] },
    m: { needs: 'a', strategy: { matrix: { n: [1, 2] } }, steps: [{ run: 'm' }] },
  };
  const { res, calls } = go({ jobs }, ['a']);
  expect(R(res)).toEqual(['a=failure', 'm (1)=skipped', 'm (2)=skipped']);
  expect(calls).toEqual(['a:a']);
});

it('шаги внутри экземпляров независимы: падение в одном не влияет на шаги другого', () => {
  const wf = { jobs: { t: { strategy: { 'fail-fast': false, matrix: { n: [1, 2] } }, steps: [{ run: 'a' }, { run: 'b' }] } } };
  const { res } = go(wf, (s, ctx) => s.run === 'a' && ctx.matrix.n === 1);
  expect(S(res.jobs[0])).toEqual(['a=failure', 'b=skipped']);
  expect(S(res.jobs[1])).toEqual(['a=success', 'b=success']);
});

it('ошибки порядка пробрасываются', () => {
  expect(() => runWorkflow({ jobs: { a: { needs: 'zzz', steps: [] } } }, () => true)).toThrow(/unknown/);
  expect(() => runWorkflow({ jobs: { a: { needs: 'b', steps: [] }, b: { needs: 'a', steps: [] } } }, () => true)).toThrow(/cycle/);
});

it('пустой workflow', () => {
  expect(runWorkflow({ jobs: {} }, () => true)).toEqual({ result: 'success', jobs: [] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что собираем', text: 'Раннер делает то же, что GitHub: берёт описание jobs, раскладывает их по волнам, раскрывает матрицы и по очереди исполняет шаги. Самих команд он не запускает: за них отвечает переданная функция `execStep`, возвращающая «получилось» или «нет».' },
      { title: 'Шаг 1: порядок и результаты jobs', text: 'Идём по волнам из `jobWaves` и по jobs в волне. Результат каждого job кладём в словарь `results`: он нужен зависимым. Для job без запуска результат `skipped`.' },
      { title: 'Шаг 2: запускать ли job', text: '`success()` — все прямые `needs` дали `success` (пропущенный предок тоже блокирует!). `failure()` — упал любой предок, а не только прямой: для этого нужен обход `needs` вглубь. `always()` — всегда.', code: "run = [...ancestors(id)].some((a) => results[a] === 'failure');" },
      { title: 'Шаг 3: шаги экземпляра', text: 'Заведите флаг `failed`. Шаг по умолчанию (`success()`) выполняется, пока `failed` ложен; `failure()` — когда истинен; `always()` — всегда. Невыполненные шаги записывайте как `skipped`, а не выбрасывайте из списка.' },
      { title: 'Шаг 4: матрица и fail-fast', text: 'Для каждого набора `matrixJobs` создайте экземпляр с именем `id (значения)`. После первого упавшего экземпляра при включённом `fail-fast` следующие помечаются `cancelled` без вызова `execStep`. Результат job — `failure`, если упал хотя бы один экземпляр.' },
    ],
    mistakes: [
      'Считать `failure()` на уровне job только по прямым зависимостям: в цепочке a → b → c, где a упал, b пропущен, job c с `failure()` всё равно должен запуститься.',
      'Выбрасывать пропущенные шаги из списка `steps` вместо записи `skipped`.',
      'Запускать зависимый job после пропущенного: `success()` требует `success` у всех прямых зависимостей, а `skipped` — не успех.',
    ],
  },
  hints: ['Результаты jobs храните в объекте `results[id]` и смотрите в него при решении «запускать ли».', 'Для `failure()` у job нужен обход предков: рекурсивная функция со множеством `seen`.', 'Матричный job — это цикл по `matrixJobs(...)` вокруг цикла по шагам; без матрицы — цикл по `[null]`.'],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const freshVmQuiz = quiz({
  id: 'gha-fresh-vm-quiz',
  level: 'M',
  question: 'В workflow два job: `build` (шаги: `checkout`, `npm ci`, `npm run build`) и `test` с `needs: build` (шаги: `checkout`, `npm test`). Тесты падают с ошибкой «jest: command not found». Почему?',
  options: [
    { text: 'Каждый job выполняется на новой чистой виртуальной машине: `node_modules`, установленные в `build`, в `test` не существуют. Нужно установить зависимости в самом `test` (с кэшем, чтобы было быстро) или передать файлы через артефакты.', correct: true, explain: '`needs` задаёт только порядок, а не общую файловую систему. Общими могут быть лишь кэш, артефакты и выходные значения jobs.' },
    { text: '`needs: build` работает только для jobs в разных workflow.', explain: 'Нет: `needs` — именно про jobs одного workflow.' },
    { text: 'Шаги `checkout` в двух jobs конфликтуют между собой.', explain: 'Конфликта нет: у каждого job своя машина и свой checkout.' },
    { text: 'Нужно запускать тесты в том же шаге, что и сборку: разные шаги тоже не видят файлов друг друга.', explain: 'Шаги одного job работают на одной машине и видят файлы друг друга. Изолированы именно jobs.' },
  ],
});

export const needsQuiz = quiz({
  id: 'gha-needs-quiz',
  level: 'M',
  question: 'В workflow три job: `lint`, `test` и `deploy`. У `deploy` нет ключа `needs`. Что произойдёт при push в `main`?',
  options: [
    { text: 'Все три job стартуют одновременно, и `deploy` выложит код, даже если `lint` или `test` упадут: он их не ждёт. Нужно `needs: [lint, test]`.', correct: true, explain: 'Без `needs` jobs независимы и параллельны. Условие «выкладываем только после зелёных проверок» нужно выразить зависимостью.' },
    { text: 'Jobs выполнятся по очереди, в порядке записи в файле.', explain: 'Порядок записи ничего не значит: по умолчанию jobs запускаются параллельно.' },
    { text: '`deploy` не запустится: без `needs` GitHub считает job неполным.', explain: '`needs` необязателен.' },
    { text: 'GitHub сам поймёт по названию, что `deploy` должен идти последним.', explain: 'Имена job для раннера — просто строки.' },
  ],
});

export const forkSecretsQuiz = quiz({
  id: 'gha-fork-secrets-quiz',
  level: 'M',
  question: 'Посторонний человек делает форк вашего публичного репозитория и открывает pull request, в котором в workflow-файле добавлена строка `run: echo "$DEPLOY_KEY"`, а в `env` стоит секрет репозитория `DEPLOY_KEY`. Workflow запускается по событию `pull_request`. Что он увидит в логе?',
  options: [
    { text: 'Пустую строку: для pull request из форка секреты репозитория не передаются, а `GITHUB_TOKEN` получает права только на чтение. Именно поэтому запуск на чужих PR безопасен, а событие `pull_request_target` (с секретами) нужно использовать с большой осторожностью.', correct: true, explain: 'Это защита по умолчанию: код из PR пишет посторонний, и если бы ему отдали секреты, достаточно было бы напечатать их или отправить на свой сервер.' },
    { text: 'Значение секрета: на то он и секрет репозитория, что доступен всем workflow.', explain: 'Для PR из форков это не так.' },
    { text: 'Значение секрета, замаскированное как `***`.', explain: 'Маскирование защищает от случайной печати, но не от злого умысла (секрет можно закодировать и вывести по частям), поэтому GitHub вообще не отдаёт секреты таким запускам.' },
    { text: 'Запуск не начнётся, пока владелец не сменит все секреты.', explain: 'Запуск начнётся (иногда после ручного одобрения владельцем), просто без секретов.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

const LAST_RUN = `gh run view $(gh run list --limit 1 --json databaseId --jq '.[0].databaseId')`;

export const actionsLab = lab({
  id: 'gha-first-workflow-lab',
  title: 'Первый workflow: матрица, красный тест, секрет',
  level: 'M',
  goal: 'Создать репозиторий на GitHub, добавить workflow, который запускает тест на двух версиях Node. Увидеть красный запуск и починить его, увидеть, что значение секрета в логе заменено на `***`.',
  requires: ['Git', 'Node 20+ и npm', 'Аккаунт GitHub и утилита gh (GitHub CLI), выполнен `gh auth login`'],
  steps: [
    {
      title: 'Проект с одним тестом',
      text: 'Создаём папку, `package.json` с командой `npm test` и тест на встроенном в Node раннере (`node:test`). `"type": "module"` позволяет использовать `import`. Файл `package-lock.json` нужен, чтобы `npm ci` и кэш зависимостей работали, даже если зависимостей нет.',
      file: { path: 'package.json', code: `{\n  "name": "ci-lab",\n  "version": "1.0.0",\n  "type": "module",\n  "scripts": { "test": "node --test" }\n}` },
      commands: `
mkdir ci-lab && cd ci-lab
git init -b main
# создай package.json с содержимым выше, затем:
cat > sum.test.js <<'EOF'
import test from 'node:test';
import assert from 'node:assert';
test('сложение', () => assert.equal(1 + 1, 2));
EOF
npm install --package-lock-only
npm test
`,
      expected: 'Тест проходит: в выводе `pass 1` и `fail 0`.',
    },
    {
      title: 'Workflow',
      text: 'Файл должен лежать именно в `.github/workflows/`. Он срабатывает на push и pull request, запускает job `test` дважды (матрица из двух версий Node), а шаги: взять код, поставить Node (с кэшем npm), установить зависимости, запустить тесты. Секрет `DEMO` пока не нужен: он понадобится в последнем шаге.',
      file: {
        path: '.github/workflows/ci.yml',
        code: GH(`name: CI
on:
  push:
    branches: [main]
  pull_request:
jobs:
  test:
    runs-on: ubuntu-latest
    strategy:
      matrix:
        node: [20, 22]
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: @@{{ matrix.node }}
          cache: npm
      - run: npm ci
      - run: npm test`),
      },
    },
    {
      title: 'Отправь на GitHub и дождись зелёного',
      text: '`gh repo create` создаёт репозиторий на GitHub и подключает его как `origin`. Запуск начнётся сам. Через полминуты узнайте его итог: пустой ответ означает «ещё идёт», повторите команду.',
      commands: `
git add -A
git commit -m "Add CI"
gh repo create ci-lab --private --source=. --push
# подожди ~30 секунд
gh run list --limit 1 --json conclusion --jq '.[0].conclusion'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [{ re: '^success\\s*$', fail: 'Ожидалось слово success. Пустой вывод — запуск ещё идёт, повтори через несколько секунд; failure — открой `gh run view --log-failed` и найди первую ошибку.' }],
        reject: [{ re: '^failure', fail: 'Запуск красный. Посмотри причину: `gh run view --log-failed`. Частая причина — нет package-lock.json (шаг `npm install --package-lock-only` и коммит файла).' }],
        sample: 'success',
      },
      hints: ['Если `npm ci` жалуется на отсутствие lock-файла, выполни `npm install --package-lock-only`, закоммить `package-lock.json` и запушь.', 'Если `gh` пишет, что не авторизован: `gh auth login`.'],
    },
    {
      title: 'Матрица: сколько job запущено',
      text: 'В матрице два значения, значит, job `test` раскрылся в два job. Посмотрим их имена в последнем запуске.',
      commands: `
${LAST_RUN} --json jobs --jq '.jobs[].name'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: 'test \\(20\\)', fail: 'Нет job «test (20)». Проверь `node: [20, 22]` в matrix.' },
          { re: 'test \\(22\\)', fail: 'Нет job «test (22)». Проверь `node: [20, 22]` в matrix.' },
        ],
        sample: `test (22)
test (20)`,
      },
    },
    {
      title: 'Красный тест и починка',
      text: 'Ломаем тест (ожидаем 3 вместо 2), отправляем и смотрим, как `failure` останавливает pull request-проверки. Потом чиним и отправляем снова.',
      commands: `
sed -i.bak 's/, 2)/, 3)/' sum.test.js && rm sum.test.js.bak
git commit -am "Break test" && git push
# подожди ~30 секунд
gh run list --limit 1 --json conclusion --jq '.[0].conclusion'
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды (ожидаем красный запуск):',
        rules: [{ re: '^failure\\s*$', fail: 'Ожидалось failure. Пустой вывод — запуск ещё идёт; success — тест не сломан (проверь, что в sum.test.js теперь `3`).' }],
        sample: 'failure',
      },
      hints: ['На macOS и Linux `sed -i.bak` работает одинаково; если `sed` не подходит, просто поправь число в файле руками.'],
    },
    {
      title: 'Секрет в логе',
      text: 'Исправим тест (вернём 2) и заодно покажем маскирование. Добавьте секрет репозитория, передайте его в шаг через `env` и напечатайте. В файл `ci.yml` в конец списка шагов (после `npm test`, с тем же отступом) добавьте строки ниже; секрет в `run` напрямую не подставляется, а передаётся через переменную окружения: так значение не попадает в текст команды.',
      file: {
        path: '.github/workflows/ci.yml',
        code: GH(`      - run: |
          echo "value: $DEMO"
        env:
          DEMO: @@{{ secrets.DEMO }}`),
      },
      commands: `
sed -i.bak 's/, 3)/, 2)/' sum.test.js && rm sum.test.js.bak
gh secret set DEMO --body demo-secret-value-12345
git commit -am "Fix test, print secret" && git push
# подожди ~30 секунд
${LAST_RUN} --log | grep "value:"
`,
      check: {
        type: 'output',
        prompt: 'Вставь вывод последней команды:',
        rules: [{ re: 'value: \\*\\*\\*', fail: 'Нужна строка «value: ***». Если пусто — запуск ещё идёт или шаг не добавлен в workflow.' }],
        reject: [{ re: 'demo-secret-value', fail: 'Секрет виден в логе! Значит, он не был зарегистрирован как секрет: проверь `gh secret set DEMO` и что в env стоит secrets.DEMO.' }],
        sample: `test (22)	Run echo "value: $DEMO"	2026-11-07T14:15:14.5827164Z echo "value: $DEMO"
test (22)	Run echo "value: $DEMO"	2026-11-07T14:15:14.5882170Z value: ***
test (20)	Run echo "value: $DEMO"	2026-11-07T14:15:18.7607764Z echo "value: $DEMO"
test (20)	Run echo "value: $DEMO"	2026-11-07T14:15:18.7674316Z value: ***`,
      },
      hints: ['Если выводится пусто и `gh` ругается на `--log`, дождись окончания запуска: логи доступны только у завершённых.', 'Запуск сразу `failure`, а `gh` пишет `log not found`: файл workflow не разобрался, и шаги даже не стартовали. Проверь `gh run view`: там будет `workflow file issue`. Частая причина — двоеточие с пробелом в команде без `|`: `- run: echo "value: $DEMO"`. YAML читает такую строку как пару «ключ: значение». Поэтому команда здесь записана блоком: `run: |`, а сама команда на следующей строке.'],
    },
    {
      title: 'Что защитило секрет',
      text: 'Вспомните, как маскирование работает, и подумайте, что оно НЕ защищает.',
      check: {
        type: 'question',
        question: 'Строка `echo "$DEMO"` напечатала `***`. Значит ли это, что секрет надёжно защищён от того, кто может изменять workflow?',
        options: [
          { text: 'Нет: маскирование — это замена точного значения в логе. Тот, кто может менять workflow, способен напечатать секрет по частям, закодировать его (например, base64) или отправить на свой сервер; поэтому права на запись в репозиторий и в ветку `main` нужно защищать.', correct: true, explain: 'Маскирование страхует от случайной печати, но не от злого умысла.' },
          { text: 'Да: GitHub гарантирует, что значение секрета не окажется в логе ни в каком виде.', explain: 'Гарантия только для точного совпадения значения; любое преобразование (разбить на символы, закодировать) обходит маску.' },
          { text: 'Да, пока репозиторий приватный.', explain: 'Приватность ограничивает круг читателей, но не защищает от тех, кто имеет право менять workflow.' },
        ],
      },
    },
  ],
  cleanup: `# Удаление требует отдельного разрешения, gh один раз спросит подтверждение в браузере
gh auth refresh -s delete_repo
gh repo delete ci-lab --yes
cd .. && rm -rf ci-lab`,
});
