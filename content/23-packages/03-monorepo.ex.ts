import { exercise, lab, quiz } from '../../src/data/types';

// Общие помощники. Через String.raw. Внутрь нельзя: обратные кавычки и ${.

// Готовые функции для задачи createTaskRunner (topoWaves — упрощённая topoOrder из предыдущей задачи).
const TASK_HELPERS = String.raw`
// ---- ГОТОВО, менять не нужно ----
// hashOf(text) — короткий отпечаток строки (8 символов 0-9a-f). Одинаковый текст — одинаковый отпечаток,
// любое изменение текста почти наверняка меняет отпечаток. Настоящие инструменты берут SHA-256 или xxHash,
// принцип тот же.
function hashOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

// topoWaves(packages) — «волны» сборки: [['utils'], ['ui'], ['web']]. Пакет попадает в волну, когда все его
// зависимости уже в прошлых волнах. Зависимости, которых нет среди packages (react и т. п.), игнорируются.
// Цикл — ошибка с текстом, начинающимся на 'Cycle'.
function topoWaves(packages) {
  const names = new Set(packages.map((p) => p.name));
  const done = new Set();
  let left = packages.slice();
  const waves = [];
  while (left.length > 0) {
    const wave = left
      .filter((p) => p.deps.every((d) => !names.has(d) || done.has(d)))
      .map((p) => p.name)
      .sort();
    if (wave.length === 0) throw new Error('Cycle among: ' + left.map((p) => p.name).join(', '));
    for (const n of wave) done.add(n);
    left = left.filter((p) => !done.has(p.name));
    waves.push(wave);
  }
  return waves;
}
// ---- конец готового ----
`;

// ---------------------------------------------------------------------------
// 1. resolveWorkspaceSpec (J)
// ---------------------------------------------------------------------------

export const workspaceSpecExercise = exercise({
  id: 'packages-workspace-spec',
  title: 'resolveWorkspaceSpec: что pnpm запишет вместо workspace:*',
  level: 'J',
  starter: String.raw`
// resolveWorkspaceSpec(spec, version) — во что pnpm превращает запись зависимости в package.json,
// когда пакет упаковывают (pnpm pack / pnpm publish).
//   spec    — строка из dependencies: 'workspace:*', 'workspace:^', 'workspace:~', 'workspace:^1.5.0', '^4.17.0' ...
//   version — версия соседнего пакета в монорепозитории, например '1.2.0'
// Правила:
//   'workspace:*'  → просто версия:      '1.2.0'
//   'workspace:^'  → '^' + версия:       '^1.2.0'
//   'workspace:~'  → '~' + версия:       '~1.2.0'
//   'workspace:' + любой диапазон ('^1.5.0', '>=1.0.0', '1.0.0') → этот диапазон без приставки 'workspace:'
//   запись без 'workspace:' (обычная '^4.17.0', 'latest') → без изменений
function resolveWorkspaceSpec(spec, version) {
  return spec;
}
`,
  solution: String.raw`
function resolveWorkspaceSpec(spec, version) {
  if (!spec.startsWith('workspace:')) return spec;
  const rest = spec.slice('workspace:'.length);
  if (rest === '*') return version;
  if (rest === '^' || rest === '~') return rest + version;
  return rest;
}
`,
  tests: String.raw`
it('workspace:* становится точной версией', () => {
  expect(resolveWorkspaceSpec('workspace:*', '1.2.0')).toBe('1.2.0');
});

it('workspace:^ и workspace:~ добавляют знак к версии', () => {
  expect(resolveWorkspaceSpec('workspace:^', '1.2.0')).toBe('^1.2.0');
  expect(resolveWorkspaceSpec('workspace:~', '1.2.0')).toBe('~1.2.0');
});

it('явный диапазон остаётся как есть, пропадает только приставка', () => {
  expect(resolveWorkspaceSpec('workspace:^1.5.0', '1.2.0')).toBe('^1.5.0');
  expect(resolveWorkspaceSpec('workspace:>=1.0.0', '3.0.0')).toBe('>=1.0.0');
  expect(resolveWorkspaceSpec('workspace:1.0.0', '1.2.0')).toBe('1.0.0');
});

it('обычные записи не трогаем', () => {
  expect(resolveWorkspaceSpec('^4.17.0', '1.2.0')).toBe('^4.17.0');
  expect(resolveWorkspaceSpec('latest', '1.2.0')).toBe('latest');
  expect(resolveWorkspaceSpec('*', '1.2.0')).toBe('*');
});

it('версия с пререлизом подставляется целиком', () => {
  expect(resolveWorkspaceSpec('workspace:^', '2.0.0-beta.1')).toBe('^2.0.0-beta.1');
  expect(resolveWorkspaceSpec('workspace:*', '2.0.0-beta.1')).toBe('2.0.0-beta.1');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'В репозитории пакеты ссылаются друг на друга записью `workspace:*` — «возьми соседа из этой папки». Но в реестр npm такая запись попасть не может: пользователь, скачавший `@acme/ui`, не знает, что такое `workspace:`. Поэтому при `pnpm pack` и `pnpm publish` pnpm подставляет настоящие версии. Вы повторяете эту подстановку.' },
      { title: 'Что не относится к workspace', text: 'Если запись не начинается с `workspace:` — это обычная зависимость из реестра, её возвращаем без изменений.', code: "if (!spec.startsWith('workspace:')) return spec;" },
      { title: 'Отрезаем приставку', text: 'Всё, что после `workspace:`, — это «хвост». Три особых хвоста: `*` (даёт версию), `^` и `~` (дают знак + версию). Любой другой хвост — готовый диапазон, возвращаем его как есть.', code: "const rest = spec.slice('workspace:'.length);" },
    ],
    mistakes: [
      'Для `workspace:*` вернуть `*`: в реестр попал бы «любая версия», а не точная соседняя.',
      'Подставить версию в явный диапазон: `workspace:^1.5.0` должен остаться `^1.5.0`.',
      'Забыть, что запись без `workspace:` нужно вернуть нетронутой.',
    ],
  },
  hints: [
    'Первым делом: `spec.startsWith("workspace:")`. Нет — вернуть как есть.',
    'Отрежьте приставку методом `slice`; дальше три случая: `*`, `^`/`~`, всё остальное.',
    'Для `^` и `~` результат — это сам знак, склеенный с версией: `rest + version`.',
  ],
});

// ---------------------------------------------------------------------------
// 2. topoOrder (M)
// ---------------------------------------------------------------------------

const TOPO_ORDER = String.raw`
function topoOrder(packages) {
  const names = new Set(packages.map((p) => p.name));
  const deps = new Map();
  for (const p of packages) {
    const all = new Set();
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
      for (const d of Object.keys(p[field] || {})) if (names.has(d)) all.add(d);
    }
    deps.set(p.name, [...all].sort());
  }

  const done = new Set();
  let left = packages.map((p) => p.name);
  const waves = [];
  while (left.length > 0) {
    const wave = left.filter((n) => deps.get(n).every((d) => done.has(d))).sort();
    if (wave.length === 0) {
      const rest = new Set(left);
      const path = [left.slice().sort()[0]];
      for (;;) {
        const next = deps.get(path[path.length - 1]).filter((d) => rest.has(d))[0];
        const at = path.indexOf(next);
        if (at !== -1) {
          throw new Error('Cycle: ' + path.slice(at).concat(next).join(' -> '));
        }
        path.push(next);
      }
    }
    for (const n of wave) done.add(n);
    left = left.filter((n) => !done.has(n));
    waves.push(wave);
  }
  return waves;
}
`;

export const topoOrderExercise = exercise({
  id: 'packages-topo-order',
  title: 'topoOrder: в каком порядке собирать пакеты',
  level: 'M',
  starter: String.raw`
// topoOrder(packages) — порядок сборки пакетов монорепозитория «волнами».
//   packages — массив в форме package.json:
//     { name: 'ui', dependencies: { utils: 'workspace:*', react: '^18' }, devDependencies: {...},
//       optionalDependencies: {...}, peerDependencies: {...} }   (любое из полей может отсутствовать)
// Что считать зависимостью: имена из четырёх полей (dependencies, devDependencies, optionalDependencies,
// peerDependencies), которые являются именами ДРУГИХ пакетов из этого же массива. Всё остальное (react и т. п.) — внешнее, игнорируем.
// Результат — массив волн, каждая волна — отсортированный по алфавиту массив имён:
//   волна 0: пакеты без внутренних зависимостей;
//   волна k: пакеты, у которых ВСЕ внутренние зависимости уже в волнах 0…k-1.
//   Пакеты одной волны не зависят друг от друга — их можно собирать одновременно.
// Цикл (a зависит от b, b от a, или пакет сам от себя) — невозможно упорядочить:
//   throw new Error('Cycle: a -> b -> a') — «x -> y» значит «x зависит от y»; в сообщении сам цикл, без пакетов,
//   которые на него только опираются. Если в цикле у пакета несколько зависимостей — идите по первой в алфавите.
//   Начинайте поиск с первого по алфавиту из пакетов, которые не удалось разместить.
function topoOrder(packages) {
  return [];
}
`,
  solution: TOPO_ORDER,
  tests: String.raw`
const p = (name, deps = {}, extra = {}) => ({ name, dependencies: deps, ...extra });

it('цепочка: каждый пакет в своей волне', () => {
  const pk = [p('web', { ui: 'workspace:*' }), p('ui', { utils: 'workspace:*' }), p('utils')];
  expect(topoOrder(pk)).toEqual([['utils'], ['ui'], ['web']]);
});

it('независимые пакеты — в одной волне, по алфавиту', () => {
  expect(topoOrder([p('zeta'), p('alpha'), p('mid')])).toEqual([['alpha', 'mid', 'zeta']]);
});

it('ромб: общий пакет, два средних, одно приложение', () => {
  const pk = [
    p('app', { a: 'workspace:*', b: 'workspace:*' }),
    p('b', { core: 'workspace:*' }),
    p('a', { core: 'workspace:*' }),
    p('core'),
  ];
  expect(topoOrder(pk)).toEqual([['core'], ['a', 'b'], ['app']]);
});

it('волну определяет самая длинная цепочка', () => {
  const pk = [
    p('app', { core: 'workspace:*', mid: 'workspace:*' }),
    p('mid', { core: 'workspace:*' }),
    p('core'),
    p('solo'),
  ];
  expect(topoOrder(pk)).toEqual([['core', 'solo'], ['mid'], ['app']]);
});

it('внешние зависимости не считаются', () => {
  const pk = [p('ui', { react: '^18', lodash: '^4' }), p('web', { ui: 'workspace:*', react: '^18' })];
  expect(topoOrder(pk)).toEqual([['ui'], ['web']]);
});

it('devDependencies, optionalDependencies и peerDependencies тоже считаются', () => {
  const pk = [
    p('core'),
    p('a', {}, { devDependencies: { core: 'workspace:*' } }),
    p('b', {}, { optionalDependencies: { core: 'workspace:*' } }),
    p('c', {}, { peerDependencies: { core: 'workspace:*' } }),
  ];
  expect(topoOrder(pk)).toEqual([['core'], ['a', 'b', 'c']]);
});

it('пустой список — пустой результат, вход не меняется', () => {
  expect(topoOrder([])).toEqual([]);
  const pk = [p('b', { a: '1' }), p('a')];
  const copy = JSON.stringify(pk);
  topoOrder(pk);
  expect(JSON.stringify(pk)).toBe(copy);
});

it('цикл из двух пакетов', () => {
  expect(() => topoOrder([p('a', { b: '1' }), p('b', { a: '1' })])).toThrow('Cycle: a -> b -> a');
});

it('в сообщении только цикл, а не пакеты, которые на него опираются', () => {
  const pk = [p('a', { b: '1' }), p('b', { c: '1' }), p('c', { b: '1' }), p('ok')];
  expect(() => topoOrder(pk)).toThrow('Cycle: b -> c -> b');
});

it('пакет, зависящий сам от себя, — тоже цикл', () => {
  expect(() => topoOrder([p('a', { a: 'workspace:*' })])).toThrow('Cycle: a -> a');
});

it('цикл не мешает исключению быть ошибкой, а не зависанием', () => {
  const pk = [p('x', { y: '1', z: '1' }), p('y', { x: '1' }), p('z', { x: '1' })];
  expect(() => topoOrder(pk)).toThrow(/^Cycle: x -> y -> x$/);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Если собирать `web` раньше `ui`, сборка упадёт: `ui` ещё не собран и нужных файлов нет. Порядок «зависимость раньше зависимого» называется **топологической сортировкой**. Каждая «волна» — набор пакетов, которые можно собирать одновременно: так `pnpm -r` и Turborepo используют все ядра процессора.' },
      { title: 'Соберите граф', text: 'Для каждого пакета выпишите внутренние зависимости: имена из четырёх полей, которые есть среди `packages`. Дубликаты (одно имя в двух полях) уберите `Set`-ом, внешние пакеты отбросьте.', code: "for (const d of Object.keys(p[field] || {})) if (names.has(d)) all.add(d);" },
      { title: 'Волна за волной', text: 'Пока остались неразмещённые пакеты: возьмите все, у которых все зависимости уже в `done`, — это очередная волна. Добавьте их в `done`, уберите из остатка, сохраните волну.' },
      { title: 'Пустая волна — цикл', text: 'Если пакеты остались, а ни один не готов, значит каждый из оставшихся ждёт кого-то из оставшихся. У каждого из них есть зависимость среди оставшихся — идя по ней, вы обязательно придёте к пакету, который уже видели. Это и есть цикл: срежьте «хвост» перед ним и выведите.', code: "const at = path.indexOf(next);\nif (at !== -1) throw new Error('Cycle: ' + path.slice(at).concat(next).join(' -> '));" },
    ],
    mistakes: [
      'Класть пакет в волну по числу зависимостей, а не по самой длинной цепочке: `app` из теста с `mid` должен попасть в третью волну.',
      'Считать внешние зависимости (`react`) — они никогда не будут «готовы», и всё зависнет в вечном цикле.',
      'Не отсортировать пакеты внутри волны: результат станет зависеть от порядка во входном массиве.',
      'Выводить в сообщении об ошибке все оставшиеся пакеты, а не только цикл: `a`, зависящий от цикла `b`–`c`, в него не входит.',
    ],
  },
  hints: [
    'Заведите `done = new Set()`; волна — это `left.filter(n => deps.get(n).every(d => done.has(d)))`.',
    'Если волна пустая, а `left` не пуст — это цикл. Не забывайте выйти из цикла `while`, иначе тест зависнет.',
    'Для сообщения: начните с первого по алфавиту из `left`, идите по зависимостям внутри `left`, пока не встретите уже пройденное имя.',
  ],
});

// ---------------------------------------------------------------------------
// 3. affected (M)
// ---------------------------------------------------------------------------

const AFFECTED = String.raw`
function affected(packages, changedFiles, globalFiles = []) {
  if (changedFiles.some((f) => globalFiles.includes(f))) return packages.map((p) => p.name).sort();

  const names = new Set(packages.map((p) => p.name));
  const dependents = new Map(packages.map((p) => [p.name, new Set()]));
  for (const p of packages) {
    for (const field of ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies']) {
      for (const d of Object.keys(p[field] || {})) {
        if (names.has(d)) dependents.get(d).add(p.name);
      }
    }
  }

  const dirs = packages.slice().sort((a, b) => b.dir.length - a.dir.length);
  const queue = [];
  const result = new Set();
  for (const file of changedFiles) {
    const owner = dirs.find((p) => file.startsWith(p.dir + '/'));
    if (owner && !result.has(owner.name)) {
      result.add(owner.name);
      queue.push(owner.name);
    }
  }
  while (queue.length > 0) {
    const name = queue.shift();
    for (const user of dependents.get(name)) {
      if (!result.has(user)) {
        result.add(user);
        queue.push(user);
      }
    }
  }
  return [...result].sort();
}
`;

export const affectedExercise = exercise({
  id: 'packages-affected',
  title: 'affected: что пересобирать после изменения',
  level: 'M',
  starter: String.raw`
// affected(packages, changedFiles, globalFiles = []) — имена пакетов, которые нужно пересобрать/перепроверить.
//   packages     — [{ name, dir, dependencies?, devDependencies?, optionalDependencies?, peerDependencies? }]
//                  dir — папка пакета от корня репозитория без слэша на конце: 'packages/ui'
//   changedFiles — пути изменённых файлов от корня (то, что покажет git diff --name-only): ['packages/ui/src/a.ts']
//   globalFiles  — пути файлов, от которых зависит ВСЁ (lock-файл, общий tsconfig): ['pnpm-lock.yaml']
// Правила:
//   1. Если среди changedFiles есть хоть один файл из globalFiles — затронуты все пакеты.
//   2. Иначе каждый изменённый файл принадлежит пакету, чья dir — его папка-предок. Если подходят
//      несколько (вложенные пакеты 'packages/ui' и 'packages/ui/icons') — владелец самый глубокий.
//      Папка должна совпадать целиком по границе '/': файл 'packages/utils-extra/a.js' НЕ принадлежит 'packages/utils'.
//      Файлы вне всех пакетов (README.md в корне) и не из globalFiles — игнорируются.
//   3. Добавьте всех, кто зависит от затронутого пакета — прямо или через цепочку. Зависимость — имя другого
//      пакета в любом из четырёх полей.
// Вернуть отсортированный массив имён без повторов. Циклы в зависимостях не должны вешать функцию.
function affected(packages, changedFiles, globalFiles = []) {
  return [];
}
`,
  solution: AFFECTED,
  tests: String.raw`
const ws = [
  { name: '@acme/utils', dir: 'packages/utils' },
  { name: '@acme/ui', dir: 'packages/ui', dependencies: { '@acme/utils': 'workspace:*', react: '^18' } },
  { name: 'web', dir: 'apps/web', dependencies: { '@acme/ui': 'workspace:^' } },
  { name: 'docs', dir: 'apps/docs', devDependencies: { '@acme/utils': 'workspace:*' } },
  { name: 'tools', dir: 'tools' },
];

it('изменение в самом нижнем пакете затрагивает всех, кто от него зависит', () => {
  expect(affected(ws, ['packages/utils/src/format.ts'])).toEqual(['@acme/ui', '@acme/utils', 'docs', 'web']);
});

it('изменение в середине: сам пакет и верхние', () => {
  expect(affected(ws, ['packages/ui/src/Button.tsx'])).toEqual(['@acme/ui', 'web']);
});

it('изменение в листе затрагивает только его', () => {
  expect(affected(ws, ['apps/web/src/main.tsx'])).toEqual(['web']);
});

it('несколько файлов в одном пакете не дублируют имена; несколько пакетов объединяются', () => {
  expect(affected(ws, ['apps/web/a.ts', 'apps/web/b.ts', 'tools/x.js'])).toEqual(['tools', 'web']);
});

it('файлы вне пакетов игнорируются', () => {
  expect(affected(ws, ['README.md', 'scripts/release.js'])).toEqual([]);
  expect(affected(ws, [])).toEqual([]);
});

it('глобальный файл затрагивает всё', () => {
  expect(affected(ws, ['pnpm-lock.yaml'], ['pnpm-lock.yaml'])).toEqual(['@acme/ui', '@acme/utils', 'docs', 'tools', 'web']);
  expect(affected(ws, ['pnpm-lock.yaml'], [])).toEqual([]);
});

it('папка совпадает по границе слэша, а не по префиксу строки', () => {
  expect(affected(ws, ['packages/utils-extra/a.js'])).toEqual([]);
  expect(affected(ws, ['packages/uiX/a.js'])).toEqual([]);
});

it('вложенный пакет: владелец — самый глубокий', () => {
  const nested = [
    { name: 'ui', dir: 'packages/ui' },
    { name: 'icons', dir: 'packages/ui/icons' },
    { name: 'app', dir: 'apps/app', dependencies: { icons: '1' } },
  ];
  expect(affected(nested, ['packages/ui/icons/arrow.svg'])).toEqual(['app', 'icons']);
  expect(affected(nested, ['packages/ui/src/a.ts'])).toEqual(['ui']);
});

it('цикл в зависимостях не вешает функцию', () => {
  const cyc = [
    { name: 'a', dir: 'a', dependencies: { b: '1' } },
    { name: 'b', dir: 'b', dependencies: { a: '1' } },
  ];
  expect(affected(cyc, ['a/x.js'])).toEqual(['a', 'b']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Монорепозиторий из 50 пакетов нельзя целиком собирать и тестировать на каждый коммит — это часы. `affected` отвечает на вопрос «что реально могло сломаться от этих изменений?». Так работают `pnpm --filter "...[origin/main]"`, `nx affected` и фильтры Turborepo.' },
      { title: 'Файл → владелец', text: 'Для каждого файла ищем пакет, чья папка — предок файла. Сравниваем с `dir + "/"`, а не просто `startsWith(dir)`: иначе `packages/utils-extra` ошибочно «принадлежал бы» `packages/utils`. Список пакетов предварительно сортируем по длине папки, чтобы первым нашёлся самый глубокий.', code: "const dirs = packages.slice().sort((a, b) => b.dir.length - a.dir.length);\nconst owner = dirs.find((p) => file.startsWith(p.dir + '/'));" },
      { title: 'Обратные рёбра', text: 'Для распространения вверх нужна карта «кто зависит от X». Постройте её один раз: для каждого пакета p и каждой его зависимости d добавьте p в `dependents[d]`.' },
      { title: 'Обход вверх', text: 'Очередь из затронутых пакетов; достаём пакет, добавляем всех его «пользователей», которых ещё не было. Проверка `result.has` защищает от повторов и бесконечного цикла при циклических зависимостях.' },
      { title: 'Глобальные файлы', text: 'Lock-файл или общий tsconfig влияют на каждого: если такой файл в списке, возвращаем всех сразу, не разбирая остальное.' },
    ],
    mistakes: [
      'Идти только вниз по зависимостям («что нужно изменённому пакету») вместо вверх («кто использует изменённый пакет»).',
      'Сравнивать `startsWith(dir)` без `/`: соседние пакеты с общим началом имени перемешаются.',
      'Не защититься от повторного посещения: с циклом в графе функция зависнет.',
      'Забыть `devDependencies`: документация, использующая пакет в разработке, тоже ломается от его изменения.',
    ],
  },
  hints: [
    'Сначала постройте `dependents`: Map «имя → Set имён тех, кто от него зависит».',
    'Владельца файла ищите так: `file.startsWith(p.dir + "/")` среди пакетов, отсортированных по убыванию длины `dir`.',
    'Обход вверх — обычная очередь + `Set` посещённых.',
  ],
});

// ---------------------------------------------------------------------------
// 4. createTaskRunner (S)
// ---------------------------------------------------------------------------

export const createTaskRunnerExercise = exercise({
  id: 'packages-task-runner',
  title: 'createTaskRunner: мини-Turborepo с кешем по хешу',
  level: 'S',
  starter: String.raw`${TASK_HELPERS}
// createTaskRunner(run) — запуск задачи (например, сборки) по всем пакетам с кешем.
//   run(name, files) — «настоящая» работа: получает имя пакета и его файлы, возвращает строку-результат.
//                     Может бросить исключение (сборка упала).
// Возвращает объект { execute }, где
//   execute(packages, globalInput = '') принимает
//     packages    — [{ name, deps: ['utils'], files: { 'src/a.js': 'содержимое' } }]
//                   deps — имена внутренних зависимостей (внешних здесь нет)
//     globalInput — строка, влияющая на ВСЕ пакеты (содержимое lock-файла, версия Node)
//   и возвращает объект результатов { [имя пакета]: { status, hash, output? , error? } }.
//
// Порядок: по волнам из topoWaves(packages); внутри волны — как в ней. Зависимость всегда раньше зависимого.
//
// Для каждого пакета:
//   1. Если какая-нибудь его зависимость имеет статус 'failed' или 'skipped' — статус 'skipped', ничего не запускаем,
//      результат { status: 'skipped' } (без hash).
//   2. Иначе вычислить hash = hashOf(JSON.stringify([globalInput, name, пары [путь, содержимое] файлов,
//      отсортированные по пути, пары [имя зависимости, hash зависимости], отсортированные по имени])).
//      В хеш входят хеши зависимостей — так изменение внизу «просачивается» наверх.
//   3. Если такой hash уже в кеше — статус 'hit', output берётся из кеша, run НЕ вызывается.
//   4. Иначе вызвать run(name, files): успех → статус 'miss', результат кладётся в кеш;
//      исключение → статус 'failed', error — это e.message, в кеш НЕ кладём.
//   Результат всегда содержит hash (кроме 'skipped'); для 'hit' и 'miss' — ещё output.
// Кеш живёт в замыкании createTaskRunner и сохраняется между вызовами execute.
function createTaskRunner(run) {
  return {
    execute(packages, globalInput = '') {
      return {};
    },
  };
}
`,
  solution: String.raw`${TASK_HELPERS}
function createTaskRunner(run) {
  const cache = new Map();

  function execute(packages, globalInput = '') {
    const byName = new Map(packages.map((p) => [p.name, p]));
    const results = {};

    for (const wave of topoWaves(packages)) {
      for (const name of wave) {
        const pkg = byName.get(name);
        const internal = pkg.deps.filter((d) => byName.has(d));

        const blocked = internal.some((d) => results[d].status === 'failed' || results[d].status === 'skipped');
        if (blocked) {
          results[name] = { status: 'skipped' };
          continue;
        }

        const files = Object.keys(pkg.files).sort().map((path) => [path, pkg.files[path]]);
        const deps = internal.slice().sort().map((d) => [d, results[d].hash]);
        const hash = hashOf(JSON.stringify([globalInput, name, files, deps]));

        if (cache.has(hash)) {
          results[name] = { status: 'hit', hash, output: cache.get(hash) };
          continue;
        }

        try {
          const output = run(name, pkg.files);
          cache.set(hash, output);
          results[name] = { status: 'miss', hash, output };
        } catch (e) {
          results[name] = { status: 'failed', hash, error: e.message };
        }
      }
    }
    return results;
  }

  return { execute };
}
`,
  tests: String.raw`
function setup() {
  const calls = [];
  const state = { failOn: null };
  const run = (name, files) => {
    calls.push(name);
    if (name === state.failOn) throw new Error('boom ' + name);
    return name + ':' + Object.keys(files).sort().join(',');
  };
  return { calls, state, runner: createTaskRunner(run) };
}

const base = () => [
  { name: 'web', deps: ['ui', 'utils'], files: { 'src/c.js': 'c1' } },
  { name: 'ui', deps: ['utils'], files: { 'src/b.js': 'b1' } },
  { name: 'utils', deps: [], files: { 'src/a.js': 'a1' } },
  { name: 'docs', deps: [], files: { 'README.md': 'x' } },
];
const statuses = (res) => Object.fromEntries(Object.entries(res).map(([k, v]) => [k, v.status]));

it('первый запуск: все miss, зависимости строятся раньше зависимых', () => {
  const { calls, runner } = setup();
  const res = runner.execute(base());
  expect(statuses(res)).toEqual({ utils: 'miss', docs: 'miss', ui: 'miss', web: 'miss' });
  expect(calls.indexOf('utils')).toBeLessThan(calls.indexOf('ui'));
  expect(calls.indexOf('ui')).toBeLessThan(calls.indexOf('web'));
  expect(res.ui.output).toBe('ui:src/b.js');
  expect(typeof res.ui.hash).toBe('string');
});

it('повторный запуск без изменений: все hit, run не вызывается, output из кеша', () => {
  const { calls, runner } = setup();
  const first = runner.execute(base());
  calls.length = 0;
  const second = runner.execute(base());
  expect(calls).toEqual([]);
  expect(statuses(second)).toEqual({ utils: 'hit', docs: 'hit', ui: 'hit', web: 'hit' });
  expect(second.web.output).toBe(first.web.output);
  expect(second.web.hash).toBe(first.web.hash);
});

it('изменили нижний пакет: он и все зависимые пересобираются, посторонний — из кеша', () => {
  const { calls, runner } = setup();
  runner.execute(base());
  calls.length = 0;
  const changed = base();
  changed[2].files['src/a.js'] = 'a2';
  const res = runner.execute(changed);
  expect(statuses(res)).toEqual({ utils: 'miss', docs: 'hit', ui: 'miss', web: 'miss' });
  expect(calls.sort()).toEqual(['ui', 'utils', 'web']);
});

it('изменили верхний пакет: нижние остаются hit', () => {
  const { runner } = setup();
  runner.execute(base());
  const changed = base();
  changed[0].files['src/c.js'] = 'c2';
  expect(statuses(runner.execute(changed))).toEqual({ utils: 'hit', docs: 'hit', ui: 'hit', web: 'miss' });
});

it('хеш ui меняется, хотя файлы ui те же: в него входит хеш зависимости', () => {
  const { runner } = setup();
  const before = runner.execute(base());
  const changed = base();
  changed[2].files['src/a.js'] = 'a2';
  const after = runner.execute(changed);
  expect(after.ui.hash).not.toBe(before.ui.hash);
  expect(after.docs.hash).toBe(before.docs.hash);
});

it('хеш не зависит от порядка ключей files и порядка пакетов', () => {
  const { runner, calls } = setup();
  const one = [{ name: 'p', deps: [], files: { 'a.js': '1', 'b.js': '2' } }];
  const two = [{ name: 'p', deps: [], files: { 'b.js': '2', 'a.js': '1' } }];
  runner.execute(one);
  calls.length = 0;
  expect(runner.execute(two).p.status).toBe('hit');
  expect(calls).toEqual([]);
});

it('в хеш входят имя пакета и пути файлов; границы строк не склеиваются', () => {
  const { runner, calls } = setup();
  runner.execute([
    { name: 'a', deps: [], files: { 'x.js': 'same' } },
    { name: 'b', deps: [], files: { 'x.js': 'same' } },
  ]);
  expect(calls.sort()).toEqual(['a', 'b']);

  const r2 = setup();
  const h1 = r2.runner.execute([{ name: 'p', deps: [], files: { a: 'bc' } }]).p.hash;
  const h2 = r2.runner.execute([{ name: 'p', deps: [], files: { ab: 'c' } }]).p.hash;
  expect(h1).not.toBe(h2);

  const h3 = r2.runner.execute([{ name: 'p', deps: [], files: { 'b.js': 'bc' } }]).p.hash;
  expect(h3).not.toBe(h1);
});

it('globalInput влияет на все пакеты', () => {
  const { runner } = setup();
  runner.execute(base(), 'lock-1');
  expect(statuses(runner.execute(base(), 'lock-1'))).toEqual({ utils: 'hit', docs: 'hit', ui: 'hit', web: 'hit' });
  expect(statuses(runner.execute(base(), 'lock-2'))).toEqual({ utils: 'miss', docs: 'miss', ui: 'miss', web: 'miss' });
});

it('упавшая задача: failed с текстом ошибки, зависимые skipped, остальные работают', () => {
  const { calls, state, runner } = setup();
  state.failOn = 'ui';
  const res = runner.execute(base());
  expect(res.ui).toMatchObject({ status: 'failed', error: 'boom ui' });
  expect(res.web).toEqual({ status: 'skipped' });
  expect(res.utils.status).toBe('miss');
  expect(res.docs.status).toBe('miss');
  expect(calls).not.toContain('web');
});

it('провал не кешируется: после починки ui и web собираются, а utils берётся из кеша', () => {
  const { calls, state, runner } = setup();
  state.failOn = 'ui';
  runner.execute(base());
  state.failOn = null;
  calls.length = 0;
  const res = runner.execute(base());
  expect(statuses(res)).toEqual({ utils: 'hit', docs: 'hit', ui: 'miss', web: 'miss' });
  expect(calls.sort()).toEqual(['ui', 'web']);
});

it('зависимость от пропущенного пакета тоже пропускается (цепочка)', () => {
  const { state, runner } = setup();
  state.failOn = 'utils';
  const res = runner.execute(base());
  expect(statuses(res)).toEqual({ utils: 'failed', docs: 'miss', ui: 'skipped', web: 'skipped' });
});

it('цикл — ошибка', () => {
  const { runner } = setup();
  const cyc = [
    { name: 'a', deps: ['b'], files: {} },
    { name: 'b', deps: ['a'], files: {} },
  ];
  expect(() => runner.execute(cyc)).toThrow(/cycle/i);
});

it('кеши разных раннеров независимы, а хеши одинаковых входов совпадают', () => {
  const one = setup();
  const two = setup();
  const r1 = one.runner.execute(base());
  const r2 = two.runner.execute(base());
  expect(r2.web.status).toBe('miss');
  expect(r2.web.hash).toBe(r1.web.hash);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем это знать', text: 'Сборка — «чистая» функция: одинаковые входные файлы дают одинаковый результат. Значит, второй раз её запускать незачем: достаточно запомнить результат под «отпечатком» входов. Так устроен кеш Turborepo и Nx; из-за него вторая сборка занимает миллисекунды вместо минут. Вся тонкость — что считать входом.' },
      { title: 'Что входит в хеш', text: 'Для пакета: имя, все его файлы (путь и содержимое, отсортированно), общие входы (lock-файл) и **хеши его зависимостей**. Последнее — ключевое: если `utils` изменился, его хеш изменился, а значит, изменится и хеш `ui`, хотя файлы `ui` те же. Так устаревший кеш наверху невозможен.', code: "const hash = hashOf(JSON.stringify([globalInput, name, files, deps]));" },
      { title: 'Порядок: по волнам', text: 'Хеш пакета зависит от хешей зависимостей, поэтому считать его можно только когда зависимости обработаны. Идите по `topoWaves`, а результаты кладите в объект `results` — из него же берите `hash` зависимостей.' },
      { title: 'Четыре исхода', text: '`skipped` — зависимость упала или была пропущена, запускать нет смысла. `hit` — хеш уже в кеше. `miss` — запустили, положили в кеш. `failed` — `run` бросил исключение, в кеш не кладём: иначе ошибка «застрянет» навсегда.' },
      { title: 'Почему JSON.stringify, а не склейка', text: 'Пара файлов `{ a: "bc" }` и `{ ab: "c" }` при склейке строкой дают одно и то же `abc`. `JSON.stringify` ставит кавычки и запятые, поэтому границы сохраняются, и хеши разные.' },
    ],
    mistakes: [
      'Хешировать только файлы самого пакета: изменение в `utils` не затронет `ui`, и в кеше останется устаревшая сборка.',
      'Класть в кеш упавшую задачу: следующий запуск «вспомнит» ошибку, даже когда её уже починили.',
      'Не отсортировать файлы и зависимости перед хешированием: хеш начнёт зависеть от порядка ключей объекта.',
      'Склеивать части хеша без разделителей: разные входы дают одинаковый отпечаток.',
      'Вызывать `run` для пакета, чья зависимость упала: сборка заведомо бессмысленна.',
    ],
  },
  hints: [
    'Сначала сделайте только `miss`/`hit` без обработки ошибок; тесты про `failed` и `skipped` добавьте вторым шагом.',
    'Хеш зависимости берите из `results[имя].hash` — она уже посчитана, потому что идёте по волнам.',
    'Файлы: `Object.keys(files).sort().map((p) => [p, files[p]])`; зависимости — так же, отсортировав имена.',
  ],
});

// ---------------------------------------------------------------------------
// Квизы
// ---------------------------------------------------------------------------

export const strictRangeQuiz = quiz({
  id: 'packages-workspace-range-quiz',
  level: 'M',
  question: 'В монорепозитории на pnpm 10 пакет `@acme/ui` объявляет зависимость от соседа `@acme/utils` (локальная версия 1.2.0). Какая запись приведёт к тому, что `pnpm install` попытается скачать `@acme/utils` из реестра, а не слинкует папку?',
  options: [
    { text: '`"@acme/utils": "^5.0.0"` — диапазон не подходит и вообще не помечен как `workspace:`.', correct: true, explain: 'Верно. pnpm 10 по умолчанию линкует соседа только когда записано `workspace:…`. Запись `^5.0.0` — обычная зависимость из реестра; в нашей лабе она дала «`@acme/utils` is not in the npm registry». Поэтому внутренние пакеты принято писать с `workspace:`: опечатка в версии тогда не превратится в тихую загрузку чужого пакета с тем же именем.' },
    { text: '`"@acme/utils": "workspace:*"`.', explain: 'Нет: это как раз команда «возьми соседа из рабочего пространства». pnpm сделает символическую ссылку на папку `packages/utils`.' },
    { text: '`"@acme/utils": "workspace:^"`.', explain: 'Тоже ссылка на соседа. Разница только в том, что при публикации вместо `workspace:^` запишется `^1.2.0`.' },
    { text: 'Любая запись: pnpm всегда качает пакеты из реестра, а `workspace:` нужен только для красоты.', explain: 'Нет: `workspace:` — это явная инструкция «ищи в рабочем пространстве», она меняет поведение установки.' },
  ],
});

export const hashPropagationQuiz = quiz({
  id: 'packages-hash-propagation-quiz',
  level: 'M',
  question: 'Граф: `web` зависит от `ui`, `ui` зависит от `utils`. Вы поменяли один файл в `utils` и запустили `turbo run build` (в `turbo.json`: `"dependsOn": ["^build"]`). Какие из задач `build` Turborepo выполнит заново, а какие возьмёт из кеша?',
  options: [
    { text: 'Заново все три: `utils`, `ui` и `web`. Файлы `ui` и `web` не менялись, но в их хеш входят хеши зависимостей, а хеш `utils` изменился.', correct: true, explain: 'Верно, мы это видели в лабе: «Cached: 0 cached, 3 total». Хеш задачи включает хеши задач из `dependsOn`, поэтому изменение просачивается вверх по графу.' },
    { text: 'Только `utils`: Turborepo пересобирает только то, что менялось физически.', explain: 'Тогда `ui` остался бы собранным со старой версией `utils`, и ошибка бы осталась незаметной. Хеш задач-зависимостей входит в хеш, чтобы так не было.' },
    { text: 'Только `utils` и `ui`: `web` — приложение, оно в графе последнее.', explain: 'Позиция в графе ничего не меняет: `web` зависит от `ui` и `utils` (в лабе — напрямую), их хеши изменились, значит и хеш `web` другой.' },
    { text: 'Ни одну: `build` кешируется навсегда, пока не выполнить `turbo prune`.', explain: 'Кеш привязан к хешу входов, а не к времени. Изменили вход — хеш другой — промах кеша.' },
  ],
});

export const cycleQuiz = quiz({
  id: 'packages-cycle-quiz',
  level: 'M',
  question: 'В монорепозитории `utils` зависит от `ui`, а `ui` от `utils`. Что покажут настоящие инструменты (мы это проверяли)?',
  options: [
    { text: 'pnpm только предупредит `WARN There are cyclic workspace dependencies` и запустит оба пакета в произвольном порядке; Turborepo остановится с ошибкой `Cyclic dependency detected`.', correct: true, explain: 'Верно. Для pnpm цикл — предупреждение: упорядочить нельзя, поэтому порядок случайный, и сборка может сломаться «через раз». Turborepo строит граф задач и не может его вычислить, поэтому отказывает сразу. Лучше цикл не копить: вынесите общее в третий пакет.' },
    { text: 'Оба инструмента молча соберут пакеты в алфавитном порядке.', explain: 'Нет: pnpm печатает предупреждение, а Turborepo падает с ошибкой.' },
    { text: 'Оба остановятся с ошибкой, пока цикл не исправят.', explain: 'Остановится только Turborepo. pnpm выдаёт WARN и продолжает, не гарантируя порядок.' },
    { text: 'pnpm сам разорвёт цикл, убрав зависимость у пакета с меньшей версией.', explain: 'pnpm ничего не меняет в ваших файлах.' },
  ],
});

// ---------------------------------------------------------------------------
// Лаба
// ---------------------------------------------------------------------------

export const monorepoLab = lab({
  id: 'packages-monorepo-lab',
  title: 'Свой монорепозиторий: pnpm workspaces, фильтры, workspace:*, Turborepo и кеш',
  level: 'M',
  goal: 'создать рабочее пространство из трёх пакетов, увидеть символические ссылки вместо копий, порядок сборки и фильтры pnpm, подстановку `workspace:*` при упаковке, поведение при неверном диапазоне и цикле, затем подключить Turborepo и проследить, как хеши и кеш реагируют на изменения.',
  requires: ['Node.js 20+', 'npm', 'git', 'macOS/Linux/WSL (в скриптах сборки есть `mkdir -p`)', 'доступ в интернет'],
  steps: [
    {
      title: 'Рабочее пространство из трёх пакетов',
      text: 'Три пакета: `@acme/utils` (ничего не использует), `@acme/ui` (использует `utils`), `web` (приложение, использует `ui` и `utils`). Файл `pnpm-workspace.yaml` объявляет, где искать пакеты. Каждый пакет умеет «собираться»: создаёт `dist/out.txt` и печатает строку. В `.gitignore` — `node_modules`, `dist`, `.turbo` (папка кеша Turborepo). Все файлы создаются командами ниже, поэтому весь шаг — одна вставка в терминал.',
      commands: `
mkdir mono-lab
cd mono-lab
mkdir -p packages/utils packages/ui apps/web
cat > pnpm-workspace.yaml <<'EOF'
packages:
  - "packages/*"
  - "apps/*"
EOF
cat > package.json <<'EOF'
{
  "name": "mono-lab",
  "private": true,
  "packageManager": "pnpm@10.34.9"
}
EOF
cat > packages/utils/package.json <<'EOF'
{
  "name": "@acme/utils",
  "version": "1.2.0",
  "scripts": { "build": "mkdir -p dist && echo built > dist/out.txt && echo BUILD utils" }
}
EOF
cat > packages/ui/package.json <<'EOF'
{
  "name": "@acme/ui",
  "version": "2.0.0",
  "scripts": { "build": "mkdir -p dist && echo built > dist/out.txt && echo BUILD ui" },
  "dependencies": { "@acme/utils": "workspace:*" }
}
EOF
cat > apps/web/package.json <<'EOF'
{
  "name": "web",
  "version": "0.0.1",
  "private": true,
  "scripts": { "build": "mkdir -p dist && echo built > dist/out.txt && echo BUILD web" },
  "dependencies": { "@acme/ui": "workspace:^", "@acme/utils": "workspace:~" }
}
EOF
echo 'export const hello = () => "hi";' > packages/utils/index.js
printf 'node_modules\\ndist\\n.turbo\\n' > .gitignore
git init -q .
git add -A
git commit -qm init
ls
`,
      expected: 'в `ls` видны `apps`, `package.json`, `packages`, `pnpm-workspace.yaml`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `ls`:',
        rules: [
          { re: 'apps', fail: 'Нет папки `apps`: проверь команду `mkdir -p`.' },
          { re: 'pnpm-workspace\\.yaml', fail: 'Нет `pnpm-workspace.yaml` — без него pnpm не знает, что это рабочее пространство.' },
        ],
        sample: `
apps
package.json
packages
pnpm-workspace.yaml
`,
      },
    },
    {
      title: 'Установка: ссылки вместо копий',
      text: '`npx -y pnpm@10` запускает pnpm без глобальной установки. В `Scope` pnpm пишет, сколько проектов видит: три пакета и корень — 4. Главное — результат: `web` не получил копию `utils`, а получил **символическую ссылку** (ярлык, ведущий на другую папку) на `packages/utils`. Правка файла в `utils` мгновенно видна в `web`, публикация не нужна.',
      commands: `
npx -y pnpm@10 install
ls -l apps/web/node_modules/@acme
git add -A
git commit -qm lock
`,
      expected: 'строка `Scope: all 4 workspace projects`; в `ls -l` две записи со стрелками: `ui -> …/packages/ui` и `utils -> …/packages/utils`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обеих команд:',
        rules: [
          { re: 'all 4 workspace projects', fail: 'Ожидается `Scope: all 4 workspace projects`. Если проектов меньше — проверь glob-шаблоны в `pnpm-workspace.yaml` и что в каждом пакете есть `package.json`.' },
          { re: 'utils\\s*->', fail: 'Нет ссылки `utils -> …`: это должна быть символическая ссылка, а не папка.' },
        ],
        reject: [{ re: 'ERR_PNPM', fail: 'pnpm выдал ошибку — прочитай первую строку (чаще всего опечатка в package.json).' }],
        sample: `
Scope: all 4 workspace projects
Already up to date

Done in 166ms using pnpm v10.34.9
lrwxr-xr-x@ 1 you  staff  23 Nov  2 16:31 ui -> ../../../../packages/ui
lrwxr-xr-x@ 1 you  staff  26 Nov  2 16:31 utils -> ../../../../packages/utils
`,
      },
    },
    {
      title: 'Собрать всё: порядок',
      text: '`-r` (recursive) запускает скрипт во всех пакетах. Порядок — по графу зависимостей: `utils`, потом `ui`, потом `web` (то, что вы считали в `topoOrder`). Корень в набор не входит — отсюда «3 of 4».',
      commands: `
npx -y pnpm@10 -r build
`,
      expected: '`Scope: 3 of 4 workspace projects`, затем `BUILD utils`, `BUILD ui`, `BUILD web` — именно в таком порядке.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: 'BUILD utils[\\s\\S]*BUILD ui[\\s\\S]*BUILD web', fail: 'Порядок должен быть utils → ui → web. Проверь `dependencies` в package.json: `ui` зависит от `utils`, `web` — от `ui`.' }],
        sample: `
Scope: 3 of 4 workspace projects
packages/utils build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD utils
packages/utils build: BUILD utils
packages/utils build: Done
packages/ui build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD ui
packages/ui build: BUILD ui
packages/ui build: Done
apps/web build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD web
apps/web build: BUILD web
apps/web build: Done
`,
      },
    },
    {
      title: 'Фильтры: собрать часть графа',
      text: '`--filter` выбирает пакеты. Три записи: `web...` — `web` и всё, **от чего он зависит**; `...@acme/utils` — `utils` и всё, **что от него зависит**; `@acme/ui^...` — зависимости `ui`, **но не сам `ui`** (`^` убирает его). Выполните последнюю и ответьте на вопрос.',
      commands: `
npx -y pnpm@10 --filter '@acme/ui^...' build
`,
      check: {
        type: 'question',
        question: 'Какие пакеты соберёт `--filter \'@acme/ui^...\' build`?',
        options: [
          { text: 'Только `@acme/utils` — зависимость `ui` без самого `ui`.', correct: true, explain: 'Верно, в выводе одна строка `BUILD utils`. Сравните: `web...` собрал бы все три (веб и его зависимости), `...@acme/utils` — тоже все три (utils и его «потребители»).' },
          { text: '`@acme/ui` и `web`: всё, что выше `ui`.', explain: 'Это было бы `...@acme/ui` (с тремя точками перед именем). Точки после имени идут вниз, по зависимостям.' },
          { text: 'Все три пакета.', explain: '`^` исключает сам `ui`, а `web` не зависимость `ui` — он наоборот использует его.' },
          { text: 'Ничего: фильтр записан неверно.', explain: 'Запись корректна; в выводе вы увидели `BUILD utils`.' },
        ],
      },
      hints: ['Точки после имени (`name...`) — вниз по зависимостям; точки перед именем (`...name`) — вверх, к зависимым; `^` — «без самого пакета».'],
    },
    {
      title: 'Что затронуто изменением (affected)',
      text: 'Фильтр `...[HEAD]` — это `affected`: «изменённые относительно коммита `HEAD` пакеты и все их зависимые». Меняем файл только в `utils` и смотрим, что соберётся. (В CI вместо `HEAD` пишут `origin/main`: «изменено относительно основной ветки».)',
      commands: `
echo '// change' >> packages/utils/index.js
npx -y pnpm@10 --filter '...[HEAD]' build
git checkout -- .
`,
      expected: 'собрались все три: `utils` изменён, `ui` и `web` его используют.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: 'BUILD utils[\\s\\S]*BUILD ui[\\s\\S]*BUILD web', fail: 'Ожидаются все три пакета. Проверь, что файл `packages/utils/index.js` действительно изменён и репозиторий закоммичен (шаг 1).' }],
        sample: `
Scope: 3 of 4 workspace projects
packages/utils build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD utils
packages/utils build: BUILD utils
packages/ui build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD ui
packages/ui build: BUILD ui
apps/web build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD web
apps/web build: BUILD web
`,
      },
    },
    {
      title: 'workspace:* при упаковке',
      text: 'Упаковываем `ui` и смотрим на `package.json` внутри архива. В репозитории там `workspace:*`; в архиве, который уйдёт в реестр, — настоящая версия соседа (это вы реализовали в `resolveWorkspaceSpec`).',
      commands: `
cd packages/ui
npx -y pnpm@10 pack
tar -xzOf acme-ui-2.0.0.tgz package/package.json
rm acme-ui-2.0.0.tgz
cd ../..
`,
      expected: 'в блоке `dependencies` внутри архива: `"@acme/utils": "1.2.0"`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [{ re: '"@acme/utils":\\s*"1\\.2\\.0"', fail: 'Ожидается `"@acme/utils": "1.2.0"` — подставленная версия.' }],
        reject: [{ re: 'workspace:', fail: '`workspace:` остался в архиве — значит, пакет упаковал не pnpm. Используй `pnpm pack`, а не `npm pack`.' }],
        sample: `
acme-ui-2.0.0.tgz
{
  "name": "@acme/ui",
  "version": "2.0.0",
  "scripts": {
    "build": "mkdir -p dist && echo built > dist/out.txt && echo BUILD ui"
  },
  "dependencies": {
    "@acme/utils": "1.2.0"
  }
}
`,
      },
    },
    {
      title: 'Неверный диапазон и цикл',
      text: 'Две поломки подряд. (1) В `ui` меняем `workspace:*` на `^5.0.0` — версии 5 нет у соседа, и запись больше не `workspace:`: pnpm пойдёт в реестр за пакетом с таким именем. (2) Возвращаем файл и создаём цикл: `utils` теперь зависит от `ui`. Читайте предупреждение.',
      commands: `
sed -i.bak 's#"@acme/utils": "workspace:\\*"#"@acme/utils": "^5.0.0"#' packages/ui/package.json
grep utils packages/ui/package.json
npx -y pnpm@10 install
git checkout -- .
rm -f packages/ui/package.json.bak
sed -i.bak 's#"version": "1.2.0",#"version": "1.2.0", "dependencies": { "@acme/ui": "workspace:*" },#' packages/utils/package.json
npx -y pnpm@10 install
npx -y pnpm@10 -r build
git checkout -- .
rm -f packages/utils/package.json.bak
`,
      expected: '(1) ошибка «`@acme/utils` is not in the npm registry»; (2) `WARN  There are cyclic workspace dependencies`, и сборка всё равно идёт — порядок `ui` и `utils` не гарантирован.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод всех команд:',
        rules: [
          { re: 'not in the npm registry', fail: 'Ожидается ошибка про реестр. Проверь, что `sed` заменил запись в `ui` (команда `grep` покажет `^5.0.0`).' },
          { re: 'cyclic workspace dependencies', fail: 'Ожидается предупреждение о цикле. Проверь, что в `utils` появилась зависимость от `@acme/ui`.' },
        ],
        sample: `
  "dependencies": { "@acme/utils": "^5.0.0" }

This error happened while installing a direct dependency of /…/mono-lab/packages/ui

@acme/utils is not in the npm registry, or you have no permission to fetch it.

No authorization header was set for the request.
 WARN  There are cyclic workspace dependencies: /…/mono-lab/packages/ui, /…/mono-lab/packages/utils
Scope: 3 of 4 workspace projects
packages/ui build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD ui
packages/utils build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD utils
packages/utils build: BUILD utils
packages/ui build: BUILD ui
apps/web build$ mkdir -p dist && echo built > dist/out.txt && echo BUILD web
apps/web build: BUILD web
`,
      },
      hints: ['На Linux `sed -i.bak` работает так же, как на macOS; файл `.bak` команда сама удаляет в конце.'],
    },
    {
      title: 'Подключаем Turborepo',
      text: 'Turborepo — оркестратор задач: знает граф, запускает задачи параллельно и кеширует результаты. Файл `turbo.json` описывает задачу `build`: `"dependsOn": ["^build"]` — «сначала `build` у моих зависимостей» (`^` — «у зависимостей», как точки в фильтрах pnpm), `"outputs": ["dist/**"]` — «что сохранять в кеш». Turborepo сам вызывает `pnpm`, поэтому ставим его рядом с `turbo` как dev-зависимость корня (`-w` — «в корень рабочего пространства»).',
      file: {
        path: 'turbo.json',
        code: `{
  "$schema": "https://turborepo.dev/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**"] }
  }
}
`,
      },
      commands: `
npx -y pnpm@10 add -D -w turbo pnpm@10
git add -A
git commit -qm turbo
`,
      expected: 'в выводе `+ turbo ^2…` и `+ pnpm ^10…`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод `pnpm add`:',
        rules: [{ re: '\\+ turbo', fail: 'Ожидается строка `+ turbo …`. Проверь, что команда выполнена в корне `mono-lab`.' }],
        reject: [{ re: 'ERR_PNPM|ERR!', fail: 'Установка упала — прочитай первую строку ошибки.' }],
        sample: `
devDependencies:
+ pnpm ^10.34.9
+ turbo ^2.11.10

Packages: +3
+++
Done in 2.5s using pnpm v10.34.9
`,
      },
    },
    {
      title: 'Первый запуск и FULL TURBO',
      text: 'Запустим `build` дважды. (`TURBO_TELEMETRY_DISABLED=1` отключает отправку статистики.) В первый раз кеша нет — `cache miss`, задачи выполняются, каждой присваивается хеш (длинная строка из шестнадцатеричных цифр — «отпечаток» входов). Во второй раз хеши те же — `cache hit`: Turborepo не запускает сборку, а воспроизводит сохранённый вывод и возвращает файлы из `outputs`. Метка `FULL TURBO` означает «всё из кеша».',
      commands: `
export TURBO_TELEMETRY_DISABLED=1
npx turbo run build
npx turbo run build
`,
      expected: 'первый запуск: `Cached: 0 cached, 3 total`; второй: `Cached: 3 cached, 3 total` и `FULL TURBO`, время — миллисекунды.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод обоих запусков (достаточно строк «cache …» и «Cached»):',
        rules: [
          { re: 'cache miss', fail: 'В первом запуске должен быть `cache miss`. Если кеш уже есть — удали папку `.turbo` и `node_modules/.cache`.' },
          { re: 'cache hit', fail: 'Во втором запуске должен быть `cache hit`.' },
          { re: 'FULL TURBO', fail: 'Нет `FULL TURBO`: во втором запуске что-то выполнилось заново. Проверь, что между запусками вы не меняли файлы.' },
        ],
        sample: `
@acme/utils:build: cache miss, executing 6831181ea6a33405
@acme/utils:build: BUILD utils
@acme/ui:build: cache miss, executing aac4d413eb2413e6
@acme/ui:build: BUILD ui
web:build: cache miss, executing 5675d097910c3a67
web:build: BUILD web
 Tasks:    3 successful, 3 total
Cached:    0 cached, 3 total
  Time:    966ms
@acme/utils:build: cache hit, replaying logs 6831181ea6a33405
@acme/utils:build: BUILD utils
@acme/ui:build: cache hit, replaying logs aac4d413eb2413e6
@acme/ui:build: BUILD ui
web:build: cache hit, replaying logs 5675d097910c3a67
web:build: BUILD web
 Tasks:    3 successful, 3 total
Cached:    3 cached, 3 total
  Time:    3ms >>> FULL TURBO
`,
      },
    },
    {
      title: 'Как хеш реагирует на изменения',
      text: 'Меняем файл в самом нижнем пакете и запускаем сборку. Затем возвращаем файл, но меняем только приложение `web` — сравниваем.',
      commands: `
echo '// change' >> packages/utils/index.js
npx turbo run build | grep -E "cache|Cached"
git checkout -- .
echo '// change' > apps/web/index.js
npx turbo run build | grep -E "cache|Cached"
rm apps/web/index.js
`,
      expected: 'после изменения `utils`: три `cache miss`, `0 cached`; после изменения `web`: два `cache hit` и один `cache miss` (у `web`), `2 cached`.',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: 'Cached:\\s+0 cached, 3 total', fail: 'После правки `utils` ожидается `0 cached, 3 total`. Убедитесь, что файл изменён после последнего запуска.' },
          { re: 'Cached:\\s+2 cached, 3 total', fail: 'После правки `web` ожидается `2 cached, 3 total`.' },
        ],
        sample: `
@acme/utils:build: cache miss, executing 4dba0e0035e18ae0
@acme/ui:build: cache miss, executing 8720544c62ade960
web:build: cache miss, executing 022bd77f3095ba61
Cached:    0 cached, 3 total
@acme/utils:build: cache hit, replaying logs 6831181ea6a33405
@acme/ui:build: cache hit, replaying logs aac4d413eb2413e6
web:build: cache miss, executing 0175e026bea71e27
Cached:    2 cached, 3 total
`,
      },
    },
    {
      title: 'Почему web пересобрался?',
      text: 'Подумайте над первым запуском предыдущего шага.',
      check: {
        type: 'question',
        question: 'Файлы `web` и `ui` не менялись — менялся только `utils`. Почему Turborepo выполнил `build` у всех трёх?',
        options: [
          { text: 'В хеш задачи входят хеши задач-зависимостей (`dependsOn: ["^build"]`). У `utils` хеш изменился, поэтому изменились хеши `ui` и `web`.', correct: true, explain: 'Верно. Это то, что вы реализовали в `createTaskRunner`: хеш пакета = его файлы + хеши зависимостей. Так кеш не может отдать сборку `ui` со старым `utils`.' },
          { text: 'Turborepo не умеет кешировать приложения.', explain: 'Умеет: при изменении только `web` два других пакета взялись из кеша.' },
          { text: 'При любом изменении Turborepo сбрасывает весь кеш.', explain: 'Нет: при изменении `web` два пакета остались `cache hit`.' },
          { text: 'Файлы `ui` и `web` изменились сами, пока шла сборка.', explain: 'Нет, это не причина: хеш зависит от входов, а не от времени.' },
        ],
      },
    },
    {
      title: 'Файлы из кеша и забытые outputs',
      text: 'Кеш хранит не только лог, но и **файлы** из `outputs`. Удалим `dist` во всех пакетах и запустим сборку: она не выполнится, а `dist` вернётся из кеша. Затем уберём `outputs` из `turbo.json` и повторим: кеш «сработает», но `dist` не восстановится — типичная ошибка настройки.',
      commands: `
rm -rf packages/*/dist apps/*/dist
npx turbo run build | tail -3
ls packages/utils/dist
cp turbo.json turbo.json.bak
printf '{ "tasks": { "build": { "dependsOn": ["^build"] } } }' > turbo.json
npx turbo run build | tail -3
rm -rf packages/*/dist apps/*/dist
npx turbo run build | tail -3
ls packages/utils/dist
mv turbo.json.bak turbo.json
`,
      expected: 'с `outputs` `ls` показывает `out.txt`; без `outputs` после второго `rm` команда `ls` отвечает `No such file or directory`, хотя сборка была «из кеша».',
      check: {
        type: 'output',
        prompt: 'Вставь вывод:',
        rules: [
          { re: 'out\\.txt', fail: 'С `outputs` в первой части `dist` должен восстановиться, `ls` покажет `out.txt`.' },
          { re: 'No such file or directory', fail: 'Во второй части (без `outputs`) `dist` не должен восстановиться. Проверь, что команда `printf` действительно переписала `turbo.json`.' },
        ],
        sample: `
 Tasks:    3 successful, 3 total
Cached:    3 cached, 3 total
  Time:    5ms >>> FULL TURBO
out.txt
 Tasks:    3 successful, 3 total
Cached:    0 cached, 3 total
  Time:    548ms
 Tasks:    3 successful, 3 total
Cached:    3 cached, 3 total
  Time:    4ms >>> FULL TURBO
ls: packages/utils/dist: No such file or directory
`,
      },
      hints: ['В реальном проекте после «успешного» кеша, но без `dist`, следующие шаги (деплой, тесты) падают с «файл не найден». Всегда перечисляйте `outputs`.'],
    },
  ],
  cleanup: `
cd ..
rm -rf mono-lab
`,
});
