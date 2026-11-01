import { exercise, quiz } from '../../src/data/types';

export const structureQuiz = quiz({
  id: 'arch-structure-quiz',
  level: 'M',
  question: 'Проект с папками `components/`, `hooks/`, `utils/`, `api/` на 400 файлов. Какие симптомы подсказывают, что пора переходить к структуре «по фичам»? (несколько ответов)',
  options: [
    { text: 'Чтобы изменить «корзину», приходится править файлы в четырёх-пяти разных папках, а PR по одной функции трогает половину проекта', correct: true, explain: 'Код, который меняется вместе, лежит врозь: низкая локальность изменений — главный сигнал. Фича должна жить в одном месте.' },
    { text: 'Никто не знает, можно ли удалить компонент: непонятно, кто его использует, и в `components/` лежит всё подряд', correct: true, explain: 'Плоские папки по типу скрывают принадлежность. В структуре по фичам удаление фичи — удаление папки.' },
    { text: 'Две команды постоянно конфликтуют в одних и тех же общих папках `utils` и `hooks`', correct: true, explain: 'Общие свалки — точки конфликтов. Границы по фичам дают командам разные зоны владения.' },
    { text: 'В проекте больше 100 файлов — значит, нужна любая новая структура, количество файлов само по себе проблема', explain: 'Размер сам по себе не проблема: небольшой проект с понятной структурой «по типам» работает отлично. Важны связность и цена изменений, а не число файлов.' },
  ],
});

export const placementQuiz = quiz({
  id: 'arch-fsd-placement-quiz',
  level: 'S',
  question: 'В интернет-магазине нужна кнопка «Добавить в корзину»: она вызывает действие пользователя над товаром и использует данные товара. В какой слой FSD положить логику этого действия?',
  options: [
    { text: '`features/add-to-cart` — действие пользователя с бизнес-смыслом; данные товара берутся из `entities/product` через публичный API', correct: true, explain: 'Feature — это пользовательский сценарий (глагол): добавить, оформить, поставить лайк. Сущность (существительное) — `entities/product`, она про данные и их отображение.' },
    { text: '`entities/product` — кнопка относится к товару, значит, живёт рядом', explain: 'Тогда сущность узнает про корзину, а `entities/cart` и `entities/product` начнут импортировать друг друга. Сущности — это данные и их представление, а не действия над ними.' },
    { text: '`shared/ui` — это же просто кнопка', explain: 'Кнопка как компонент `Button` — да, в `shared/ui`. Но логика добавления в корзину — бизнес-сценарий; `shared` не знает о предметной области.' },
    { text: '`pages/catalog` — страница каталога и есть место, где нужна кнопка', explain: 'Страница *собирает* фичи и виджеты, но если логика окажется внутри страницы, другая страница (карточка товара) не сможет её переиспользовать, не импортируя соседнюю страницу.' },
  ],
});

export const parsePath = exercise({
  id: 'arch-parse-path',
  title: 'parsePath: слой, слайс и сегмент из пути',
  level: 'J',
  starter: `
// В Feature-Sliced Design путь внутри проекта читается как слой/слайс/сегмент/остальное:
//   features/auth/ui/LoginForm   ->  слой 'features', слайс 'auth', сегмент 'ui', остальное 'LoginForm'.
// Слои сверху вниз: app, pages, widgets, features, entities, shared.
// У слоёв app и shared слайсов нет: сразу сегменты ('shared/ui/Button' -> слой shared, слайс null, сегмент 'ui').
// parsePath(path) -> { layer, slice, segment, rest } или null, если это не путь внутри проекта.
//   Необязательный префикс '@/', 'src/' или '/' отбрасывается. Пустые части пропускаются.
//   Нет слайса / сегмента -> null, нет остального -> '' (пустая строка).
//   Внешние пакеты ('react', 'lodash/fp'), относительные пути ('./x', '../x'), мусор и не строки -> null.
function parsePath(path) {
  return null;
}
`,
  solution: `
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
const FLAT = ['app', 'shared'];

function parsePath(path) {
  if (typeof path !== 'string') return null;
  const cleaned = path.replace(/^(?:@\\/|src\\/|\\/)/, '');
  const parts = cleaned.split('/').filter(Boolean);
  if (!parts.length || !LAYERS.includes(parts[0])) return null;
  const layer = parts[0];
  if (FLAT.includes(layer)) {
    return { layer, slice: null, segment: parts[1] ?? null, rest: parts.slice(2).join('/') };
  }
  return { layer, slice: parts[1] ?? null, segment: parts[2] ?? null, rest: parts.slice(3).join('/') };
}
`,
  tests: `
it('слой, слайс, сегмент и остальное', () => {
  expect(parsePath('features/auth/ui/LoginForm')).toEqual({ layer: 'features', slice: 'auth', segment: 'ui', rest: 'LoginForm' });
  expect(parsePath('entities/user/model/store/selectors.ts')).toEqual({ layer: 'entities', slice: 'user', segment: 'model', rest: 'store/selectors.ts' });
});

it('публичный API слайса: только слой и слайс', () => {
  expect(parsePath('entities/user')).toEqual({ layer: 'entities', slice: 'user', segment: null, rest: '' });
  expect(parsePath('pages/')).toEqual({ layer: 'pages', slice: null, segment: null, rest: '' });
});

it('app и shared не имеют слайсов', () => {
  expect(parsePath('shared/ui/Button/Button.tsx')).toEqual({ layer: 'shared', slice: null, segment: 'ui', rest: 'Button/Button.tsx' });
  expect(parsePath('app/providers/Router')).toEqual({ layer: 'app', slice: null, segment: 'providers', rest: 'Router' });
  expect(parsePath('shared')).toEqual({ layer: 'shared', slice: null, segment: null, rest: '' });
});

it('префиксы @/, src/ и / отбрасываются', () => {
  expect(parsePath('@/widgets/header/ui')).toEqual({ layer: 'widgets', slice: 'header', segment: 'ui', rest: '' });
  expect(parsePath('src/shared/lib/format')).toEqual({ layer: 'shared', slice: null, segment: 'lib', rest: 'format' });
  expect(parsePath('/features/cart')).toEqual({ layer: 'features', slice: 'cart', segment: null, rest: '' });
});

it('не путь проекта — null', () => {
  for (const bad of ['react', 'lodash/fp', './utils', '../shared/ui', 'featuresX/a', 'features2', '', '/', undefined, null, 42, {}]) {
    expect(parsePath(bad)).toBeNull();
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Правила архитектуры («слой выше может импортировать слой ниже») проверяют инструменты. Любой такой инструмент начинает с разбора пути: из какого слоя и слайса файл, куда ведёт импорт. Это основа линтера, который мы построим дальше.' },
      { title: 'Слои без слайсов', text: 'В FSD `app` и `shared` — это сразу набор сегментов (`providers`, `ui`, `lib`, `api`): «слайсов» у них нет, потому что они не делятся по предметным областям. У `pages`, `widgets`, `features`, `entities` вторая часть пути — слайс (имя области: `auth`, `cart`, `user`), третья — сегмент (`ui`, `model`, `api`, `lib`).', code: `if (FLAT.includes(layer)) return { layer, slice: null, segment: parts[1] ?? null, ... };` },
      { title: 'Отсечь лишнее', text: 'Внешние пакеты (`react`) и относительные пути (`./x`) — не часть слоёв: возвращаем `null`. Заодно проверяем, что имя слоя совпало **целиком**: `featuresX/a` — не слой `features`.', code: `if (!parts.length || !LAYERS.includes(parts[0])) return null;` },
    ],
    mistakes: [
      'Проверять слой через `path.startsWith("features")`: подойдёт и `featuresX`.',
      'Искать слайс у `shared` и `app`.',
      'Забыть отбросить алиас `@/` или `src/` — всё превратится в «внешние пакеты».',
      'Возвращать `undefined` вместо `null`/`""` и ломать сравнение в тестах и дальнейший код.',
    ],
  },
  hints: [
    '`path.split("/").filter(Boolean)` — части пути без пустых.',
    'Префикс убирается регуляркой `/^(?:@\\/|src\\/|\\/)/`.',
    'Для `app` и `shared` сегмент — вторая часть, для остальных слоёв — третья.',
  ],
});

export const checkImport = exercise({
  id: 'arch-check-import',
  title: 'checkImport: правила импортов между слоями',
  level: 'M',
  starter: `
// Правила FSD для одного импорта. Слои сверху вниз: app > pages > widgets > features > entities > shared.
// checkImport(from, to) -> { ok: true } или { ok: false, rule }, где from — путь файла, to — путь, который он импортирует
// (оба разбираются так же, как в parsePath; готовая parsePath доступна — вставьте свою или используйте такую же логику).
//   Если from или to не путь проекта (внешний пакет, относительный путь) — { ok: true }.
//   Внутри своего слайса (тот же слой и тот же слайс) можно всё; внутри app и внутри shared — тоже всё.
//   Иначе по порядку:
//   1. импорт из слоя выше -> 'upward_import';
//   2. тот же слой, но другой слайс (features/cart -> features/auth) -> 'cross_slice';
//   3. импорт из слоя ниже должен идти через публичный API:
//      для слоёв со слайсами — путь вида 'слой/слайс' (без сегмента), иначе 'private_import';
//      для shared — путь до сегмента 'shared/ui' (без остального), иначе 'private_import'.
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];

function parsePath(path) {
  return null;
}

function checkImport(from, to) {
  return { ok: true };
}
`,
  solution: `
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
const FLAT = ['app', 'shared'];

function parsePath(path) {
  if (typeof path !== 'string') return null;
  const parts = path.replace(/^(?:@\\/|src\\/|\\/)/, '').split('/').filter(Boolean);
  if (!parts.length || !LAYERS.includes(parts[0])) return null;
  const layer = parts[0];
  if (FLAT.includes(layer)) return { layer, slice: null, segment: parts[1] ?? null, rest: parts.slice(2).join('/') };
  return { layer, slice: parts[1] ?? null, segment: parts[2] ?? null, rest: parts.slice(3).join('/') };
}

function checkImport(from, to) {
  const a = parsePath(from);
  const b = parsePath(to);
  if (!a || !b) return { ok: true };
  if (a.layer === b.layer) {
    if (FLAT.includes(a.layer) || a.slice === b.slice) return { ok: true };
    return { ok: false, rule: 'cross_slice' };
  }
  if (LAYERS.indexOf(b.layer) < LAYERS.indexOf(a.layer)) return { ok: false, rule: 'upward_import' };
  const isPublic = b.layer === 'shared' ? b.rest === '' : b.segment === null;
  return isPublic ? { ok: true } : { ok: false, rule: 'private_import' };
}
`,
  tests: `
it('вниз по слоям через публичный API — можно', () => {
  expect(checkImport('pages/cart/ui/CartPage', 'widgets/header')).toEqual({ ok: true });
  expect(checkImport('widgets/header/ui/Header', 'features/auth')).toEqual({ ok: true });
  expect(checkImport('features/add-to-cart/ui/Button', 'entities/product')).toEqual({ ok: true });
  expect(checkImport('entities/product/ui/Card', 'shared/ui')).toEqual({ ok: true });
  expect(checkImport('app/providers/Router', 'pages/home')).toEqual({ ok: true });
});

it('вверх по слоям — нельзя', () => {
  expect(checkImport('entities/user/model/store', 'features/auth')).toEqual({ ok: false, rule: 'upward_import' });
  expect(checkImport('shared/lib/format', 'entities/user')).toEqual({ ok: false, rule: 'upward_import' });
  expect(checkImport('pages/home/ui/Home', 'app/providers')).toEqual({ ok: false, rule: 'upward_import' });
});

it('соседние слайсы одного слоя не знают друг о друге', () => {
  expect(checkImport('features/cart/ui/Cart', 'features/auth')).toEqual({ ok: false, rule: 'cross_slice' });
  expect(checkImport('entities/order/model/types', 'entities/user')).toEqual({ ok: false, rule: 'cross_slice' });
  expect(checkImport('pages/home/ui/Home', 'pages/cart/ui/CartPage')).toEqual({ ok: false, rule: 'cross_slice' });
});

it('внутри своего слайса можно всё, в том числе приватные сегменты', () => {
  expect(checkImport('features/auth/ui/LoginForm', 'features/auth/model/store')).toEqual({ ok: true });
  expect(checkImport('features/auth/model/store', 'features/auth/api/login')).toEqual({ ok: true });
});

it('внутри app и shared — свободно', () => {
  expect(checkImport('shared/ui/Button/Button', 'shared/lib/classnames/cn')).toEqual({ ok: true });
  expect(checkImport('app/providers/Router', 'app/styles/global')).toEqual({ ok: true });
});

it('в обход публичного API — private_import', () => {
  expect(checkImport('pages/cart/ui/CartPage', 'features/auth/model/store')).toEqual({ ok: false, rule: 'private_import' });
  expect(checkImport('widgets/header/ui/Header', 'entities/user/ui/Avatar')).toEqual({ ok: false, rule: 'private_import' });
  expect(checkImport('features/cart/ui/Cart', 'shared/ui/Button/Button.tsx')).toEqual({ ok: false, rule: 'private_import' });
});

it('shared: публичный API — сегмент', () => {
  expect(checkImport('features/cart/ui/Cart', 'shared/ui')).toEqual({ ok: true });
  expect(checkImport('features/cart/ui/Cart', 'shared/lib')).toEqual({ ok: true });
});

it('приоритет правил: вверх раньше чужого слайса и приватности', () => {
  expect(checkImport('entities/user/ui/Card', 'features/auth/model/store').rule).toBe('upward_import');
  expect(checkImport('features/a/ui/X', 'features/b/model/y').rule).toBe('cross_slice');
});

it('внешние пакеты и относительные пути не проверяются', () => {
  expect(checkImport('features/auth/ui/LoginForm', 'react')).toEqual({ ok: true });
  expect(checkImport('features/auth/ui/LoginForm', './helpers')).toEqual({ ok: true });
  expect(checkImport('main.tsx', 'features/auth/model/store')).toEqual({ ok: true });
  expect(checkImport('@/pages/home/ui/Home', '@/features/auth')).toEqual({ ok: true });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем правила', text: 'FSD — это не названия папок, а **направление зависимостей**. Если нижний слой может импортировать верхний, а соседи ходят друг к другу, получается тот самый запутанный граф, из-за которого «поменяли корзину — сломался профиль». Правила закрепляют: зависимости идут только вниз.' },
      { title: 'Первое правило — вверх нельзя', text: 'Позиция слоя в массиве — его высота. Если слой цели стоит в списке *раньше* (выше), это импорт вверх. Например, `entities` не должен знать о `features`: сущность описывает данные, а не сценарии.', code: `if (LAYERS.indexOf(b.layer) < LAYERS.indexOf(a.layer)) return { ok: false, rule: 'upward_import' };` },
      { title: 'Второе правило — соседи изолированы', text: 'Слайсы одного слоя (`features/cart` и `features/auth`) не импортируют друг друга. Если им нужно общее, оно спускается ниже (в сущность или `shared`) либо склеивается выше (в виджете или странице). Внутри `app` и `shared` слайсов нет, поэтому там свободно.' },
      { title: 'Третье — только публичный API', text: 'Снаружи слайс — это `entities/user` (его `index.ts`): что экспортировано, то и контракт. Путь `entities/user/ui/Avatar` лезет внутрь: переименуете файл — сломаете чужой код. Для `shared` границей служит сегмент (`shared/ui`).', code: `const isPublic = b.layer === 'shared' ? b.rest === '' : b.segment === null;` },
    ],
    mistakes: [
      'Путать направление: «выше» значит ближе к `app`, а не к `shared`.',
      'Разрешать импорт соседнего слайса «потому что он нужен по смыслу» — вместо этого поднимайте общее вверх или вниз.',
      'Проверять публичный API у собственного слайса: внутри слайса можно всё.',
      'Считать `rule` порядко-независимым: при нескольких нарушениях сообщается первое (вверх → соседний слайс → приватность).',
    ],
  },
  hints: [
    'Возьмите готовую `parsePath` из прошлой задачи (или вставьте свою).',
    '`LAYERS.indexOf(layer)` — ранг слоя; меньше — выше.',
    'Для слоя `shared` публичный путь — без остального (`rest === ""`), для остальных — без сегмента.',
  ],
});

export const lintImports = exercise({
  id: 'arch-lint-imports',
  title: '🔧 Линтер границ: нарушения и граф слайсов',
  level: 'S',
  starter: `
// lintImports(project) -> { violations, graph }.
//   project: объект { 'путь/файла.tsx': ['импорт1', 'импорт2', ...] } — файлы проекта и то, что они импортируют.
//   violations: массив { file, import, rule } для каждого нарушающего импорта (правила — как в checkImport),
//     в порядке файлов (по алфавиту путей), внутри файла — в порядке импортов.
//   graph: объект «слайс -> отсортированный массив слайсов, от которых он зависит».
//     Идентификатор слайса: 'слой/слайс' для pages/widgets/features/entities, просто 'app' или 'shared' для плоских слоёв.
//     Ключи — все слайсы, у которых есть файлы в проекте (даже без зависимостей -> []).
//     В граф попадают все импорты проекта, в том числе нарушающие правила; самоссылки и внешние пакеты — нет.
//   Файлы, не относящиеся к слоям (main.tsx, vite-env.d.ts), игнорируются полностью.
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];

function parsePath(path) {
  return null;
}

function checkImport(from, to) {
  return { ok: true };
}

function lintImports(project) {
  return { violations: [], graph: {} };
}
`,
  solution: `
const LAYERS = ['app', 'pages', 'widgets', 'features', 'entities', 'shared'];
const FLAT = ['app', 'shared'];

function parsePath(path) {
  if (typeof path !== 'string') return null;
  const parts = path.replace(/^(?:@\\/|src\\/|\\/)/, '').split('/').filter(Boolean);
  if (!parts.length || !LAYERS.includes(parts[0])) return null;
  const layer = parts[0];
  if (FLAT.includes(layer)) return { layer, slice: null, segment: parts[1] ?? null, rest: parts.slice(2).join('/') };
  return { layer, slice: parts[1] ?? null, segment: parts[2] ?? null, rest: parts.slice(3).join('/') };
}

function checkImport(from, to) {
  const a = parsePath(from);
  const b = parsePath(to);
  if (!a || !b) return { ok: true };
  if (a.layer === b.layer) {
    if (FLAT.includes(a.layer) || a.slice === b.slice) return { ok: true };
    return { ok: false, rule: 'cross_slice' };
  }
  if (LAYERS.indexOf(b.layer) < LAYERS.indexOf(a.layer)) return { ok: false, rule: 'upward_import' };
  const isPublic = b.layer === 'shared' ? b.rest === '' : b.segment === null;
  return isPublic ? { ok: true } : { ok: false, rule: 'private_import' };
}

function sliceId(p) {
  return FLAT.includes(p.layer) ? p.layer : p.layer + '/' + p.slice;
}

function lintImports(project) {
  const violations = [];
  const sets = {};
  for (const file of Object.keys(project).sort()) {
    const from = parsePath(file);
    if (!from) continue;
    const id = sliceId(from);
    sets[id] ??= new Set();
    for (const imp of project[file]) {
      const to = parsePath(imp);
      if (!to) continue;
      const verdict = checkImport(file, imp);
      if (!verdict.ok) violations.push({ file, import: imp, rule: verdict.rule });
      const target = sliceId(to);
      if (target !== id) sets[id].add(target);
    }
  }
  const graph = {};
  for (const [id, set] of Object.entries(sets)) graph[id] = [...set].sort();
  return { violations, graph };
}
`,
  tests: `
const project = {
  'main.tsx': ['app/providers', 'react-dom'],
  'app/providers/Router.tsx': ['pages/home', 'pages/cart', 'react-router'],
  'pages/home/ui/Home.tsx': ['widgets/header', 'features/auth/model/store', 'react'],
  'pages/cart/ui/Cart.tsx': ['features/add-to-cart', 'entities/product', './helpers'],
  'widgets/header/ui/Header.tsx': ['features/auth', 'shared/ui'],
  'features/auth/ui/LoginForm.tsx': ['features/auth/model/store', 'entities/user', 'shared/ui'],
  'features/auth/model/store.ts': ['entities/user', 'features/cart'],
  'features/add-to-cart/ui/Button.tsx': ['entities/product', 'shared/ui/Button/Button.tsx'],
  'entities/product/ui/Card.tsx': ['shared/ui'],
  'entities/user/model/types.ts': ['features/auth'],
  'shared/ui/Button.tsx': ['shared/lib'],
};

it('находит нарушения в порядке файлов и импортов', () => {
  expect(lintImports(project).violations).toEqual([
    { file: 'entities/user/model/types.ts', import: 'features/auth', rule: 'upward_import' },
    { file: 'features/add-to-cart/ui/Button.tsx', import: 'shared/ui/Button/Button.tsx', rule: 'private_import' },
    { file: 'features/auth/model/store.ts', import: 'features/cart', rule: 'cross_slice' },
    { file: 'pages/home/ui/Home.tsx', import: 'features/auth/model/store', rule: 'private_import' },
  ]);
});

it('граф слайсов: зависимости отсортированы, самоссылки и внешние пакеты не учитываются', () => {
  const { graph } = lintImports(project);
  expect(graph['app']).toEqual(['pages/cart', 'pages/home']);
  expect(graph['pages/home']).toEqual(['features/auth', 'widgets/header']);
  expect(graph['pages/cart']).toEqual(['entities/product', 'features/add-to-cart']);
  expect(graph['widgets/header']).toEqual(['features/auth', 'shared']);
  expect(graph['features/auth']).toEqual(['entities/user', 'features/cart', 'shared']);
  expect(graph['entities/product']).toEqual(['shared']);
  expect(graph['entities/user']).toEqual(['features/auth']);
});

it('в графе есть все слайсы, даже без зависимостей, но нет файлов вне слоёв', () => {
  const { graph } = lintImports(project);
  expect(graph['shared']).toEqual([]);
  expect(Object.keys(graph).sort()).toEqual([
    'app', 'entities/product', 'entities/user', 'features/add-to-cart', 'features/auth', 'pages/cart', 'pages/home', 'shared', 'widgets/header',
  ]);
});

it('чистый проект — без нарушений', () => {
  const clean = {
    'pages/home/ui/Home.tsx': ['widgets/header'],
    'widgets/header/ui/Header.tsx': ['shared/ui'],
    'shared/ui/Button.tsx': [],
  };
  expect(lintImports(clean).violations).toEqual([]);
  expect(lintImports({})).toEqual({ violations: [], graph: {} });
});

it('порядок файлов — по алфавиту независимо от порядка ключей', () => {
  const p = {
    'widgets/b/ui/X.tsx': ['features/a/model/s'],
    'features/a/ui/Y.tsx': ['widgets/b'],
  };
  expect(lintImports(p).violations.map((v) => v.file)).toEqual(['features/a/ui/Y.tsx', 'widgets/b/ui/X.tsx']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Правила, которые держатся на договорённости, нарушаются первым же дедлайном. Правила, которые проверяет CI, работают. Так устроены `eslint-plugin-boundaries`, `steiger`, `dependency-cruiser`: берут список файлов и импортов, прогоняют через правила, возвращают нарушения. Мы строим то же самое в миниатюре.' },
      { title: 'Обход файлов', text: 'Идём по файлам в алфавитном порядке (предсказуемый отчёт, одинаковый на любой машине). Файлы вне слоёв (`main.tsx`) пропускаем. Для каждого импорта вызываем `checkImport`; нарушение записываем вместе с именем правила — так в отчёте видно, *что именно* не так.', code: `if (!verdict.ok) violations.push({ file, import: imp, rule: verdict.rule });` },
      { title: 'Граф слайсов', text: 'Параллельно собираем граф «слайс → от кого зависит». Идентификатор слайса — `слой/слайс`, а для `app`/`shared` — просто слой. `Set` убирает дубли (десять файлов `features/auth` импортируют `shared`, но в графе одно ребро), самоссылки пропускаем. Граф нужен следующему шагу: искать **циклы** и считать «насколько слайс притягивает к себе зависимости».', code: `if (target !== id) sets[id].add(target);` },
      { title: 'В граф попадают и нарушения', text: 'Намеренно: граф показывает **реальные** зависимости, а не желаемые. Нарушение — это ребро, которого быть не должно, и его надо видеть в графе, чтобы решить, как его разорвать.' },
    ],
    mistakes: [
      'Не сортировать файлы: отчёт «прыгает» между запусками и ломает diff в CI.',
      'Добавлять самоссылки в граф (слайс зависит сам от себя) — искусственные циклы.',
      'Складывать внешние пакеты в граф: он должен описывать архитектуру проекта.',
      'Останавливаться на первом нарушении: линтер обязан показать **все**, иначе исправления идут по одному на каждый запуск CI.',
    ],
  },
  hints: [
    'Идентификатор слайса: `FLAT.includes(layer) ? layer : layer + "/" + slice`.',
    'Для зависимостей слайса используйте `Set`, в конце превращайте в отсортированный массив.',
    '`Object.keys(project).sort()` даёт порядок файлов.',
  ],
});
