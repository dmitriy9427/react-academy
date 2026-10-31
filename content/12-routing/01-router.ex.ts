import { exercise, quiz } from '../../src/data/types';

export const matchPath = exercise({
  id: 'router-match-path',
  title: '🔧 matchPath: шаблон пути против адреса',
  level: 'M',
  starter: `
// matchPath(pattern, pathname) → { params } или null
// - сегменты делим по '/', пустые (двойной или замыкающий слэш) игнорируем
// - ':name' захватывает ровно один сегмент → params.name (раскодированный, decodeURIComponent)
// - '*' (только в конце шаблона) захватывает весь остаток → params['*'] (может быть пустой строкой)
// - статические сегменты сравниваются без учёта регистра (как в React Router по умолчанию)
// - число сегментов должно совпасть (если нет '*')
// - битая кодировка (%E0%A4%A) не должна ронять матчер — оставь сегмент как есть
function matchPath(pattern, pathname) {
  return pattern === pathname ? { params: {} } : null;
}
`,
  solution: `
function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function matchPath(pattern, pathname) {
  const pat = pattern.split('/').filter(Boolean);
  const segs = pathname.split('/').filter(Boolean);
  const params = {};

  for (let i = 0; i < pat.length; i++) {
    const p = pat[i];
    if (p === '*') {
      params['*'] = segs.slice(i).map(safeDecode).join('/');
      return { params };
    }
    const s = segs[i];
    if (s === undefined) return null;
    if (p.startsWith(':')) params[p.slice(1)] = safeDecode(s);
    else if (p.toLowerCase() !== s.toLowerCase()) return null;
  }

  return segs.length === pat.length ? { params } : null;
}
`,
  tests: `
it('статический путь', () => {
  expect(matchPath('/about', '/about')).toEqual({ params: {} });
  expect(matchPath('/about', '/contacts')).toBe(null);
});
it('замыкающий и двойной слэш не мешают', () => {
  expect(matchPath('/about', '/about/')).toEqual({ params: {} });
  expect(matchPath('/users/:id', '//users//7/')).toEqual({ params: { id: '7' } });
});
it('параметр захватывает один сегмент', () => {
  expect(matchPath('/users/:id', '/users/42')).toEqual({ params: { id: '42' } });
  expect(matchPath('/users/:id', '/users')).toBe(null);
  expect(matchPath('/users/:id', '/users/42/edit')).toBe(null);
});
it('несколько параметров', () => {
  expect(matchPath('/users/:userId/posts/:postId', '/users/1/posts/99')).toEqual({
    params: { userId: '1', postId: '99' },
  });
});
it('параметры раскодируются', () => {
  expect(matchPath('/search/:q', '/search/%D0%BA%D0%BE%D1%82')).toEqual({ params: { q: 'кот' } });
});
it('битая кодировка не роняет матчер', () => {
  expect(matchPath('/x/:v', '/x/%E0%A4%A')).toEqual({ params: { v: '%E0%A4%A' } });
});
it('splat * забирает остаток', () => {
  expect(matchPath('/files/*', '/files/a/b/c.txt')).toEqual({ params: { '*': 'a/b/c.txt' } });
  expect(matchPath('/files/*', '/files')).toEqual({ params: { '*': '' } });
  expect(matchPath('/files/*', '/docs/a')).toBe(null);
});
it('регистр статических сегментов не важен', () => {
  expect(matchPath('/about', '/About')).toEqual({ params: {} });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Режем на сегменты',
        text: 'И шаблон, и адрес делим по `/`. `filter(Boolean)` выбрасывает пустые строки — так `/about/` и `//about` превращаются в тот же `["about"]`, что и `/about`.',
        code: `const pat = pattern.split('/').filter(Boolean);
const segs = pathname.split('/').filter(Boolean);`,
      },
      {
        title: 'Идём по шаблону сегмент за сегментом',
        text: 'Для каждого сегмента шаблона берём сегмент адреса с тем же индексом. Если адрес кончился раньше — совпадения нет.',
        code: `for (let i = 0; i < pat.length; i++) {
  const p = pat[i];
  const s = segs[i];
  if (s === undefined) return null;
  // ...
}`,
      },
      {
        title: 'Параметр или статика',
        text: 'Сегмент с `:` — переменная: записываем значение в `params`. Иначе сравниваем строки (без учёта регистра). В адресе символы закодированы (`%D0%BA`), поэтому параметр раскодируем.',
        code: `if (p.startsWith(':')) params[p.slice(1)] = safeDecode(s);
else if (p.toLowerCase() !== s.toLowerCase()) return null;`,
      },
      {
        title: 'Splat * забирает хвост',
        text: 'Звёздочка в конце шаблона совпадает с любым остатком, даже пустым. Склеиваем оставшиеся сегменты обратно через `/` и сразу возвращаем результат.',
        code: `if (p === '*') {
  params['*'] = segs.slice(i).map(safeDecode).join('/');
  return { params };
}`,
      },
      {
        title: 'Длина должна совпасть',
        text: 'После цикла проверяем, что в адресе не осталось лишних сегментов: `/users/:id` не должен совпасть с `/users/42/edit`.',
        code: `return segs.length === pat.length ? { params } : null;`,
      },
      {
        title: 'Безопасное раскодирование',
        text: '`decodeURIComponent` бросает `URIError` на битой последовательности. Адрес вводит пользователь — падать из-за него роутер не должен.',
        code: `function safeDecode(segment) {
  try { return decodeURIComponent(segment); } catch { return segment; }
}`,
      },
    ],
    mistakes: [
      'Сравнивать `pathname.startsWith(pattern)` — `/users/:id` тогда «совпадёт» с `/users/42/edit`, а `/user` — с `/users`.',
      'Забыть про длину: без последней проверки лишние сегменты молча игнорируются.',
      'Регулярка из шаблона без экранирования: точка в `/file.txt` станет «любым символом».',
    ],
  },
  hints: [
    'Сделай `split("/").filter(Boolean)` для обеих строк — пустые сегменты исчезнут.',
    'В цикле по шаблону: `*` → вернуть остаток; `:имя` → записать параметр; иначе сравнить в нижнем регистре.',
    'В конце сравни длины массивов сегментов.',
  ],
});

export const matchRoutes = exercise({
  id: 'router-match-routes',
  title: '🔧 matchRoutes: вложенные маршруты и ранжирование',
  level: 'S',
  starter: `
// Готовый matchPath из прошлой задачи
function matchPath(pattern, pathname) {
  const pat = pattern.split('/').filter(Boolean);
  const segs = pathname.split('/').filter(Boolean);
  const params = {};
  for (let i = 0; i < pat.length; i++) {
    if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); return { params }; }
    if (segs[i] === undefined) return null;
    if (pat[i].startsWith(':')) params[pat[i].slice(1)] = decodeURIComponent(segs[i]);
    else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) return null;
  }
  return segs.length === pat.length ? { params } : null;
}

// matchRoutes(routes, pathname) → [{ route, params }, ...] от корня к листу или null
// route: { id, path?, index?, children? }
// - путь ребёнка относительный: '/' + 'users' + ':id' → '/users/:id'
// - index-маршрут имеет путь родителя; маршрут без path (layout) не добавляет сегментов
// - кандидаты («ветки»): каждый маршрут с path или index вместе со всеми предками
//   (маршрут без path сам по себе кандидатом не является — только через детей)
// - ранжирование: score = число сегментов + 2 (если index)
//   + за каждый сегмент: статический 10, ':param' 3, '*' −2
// - ветки сортируются по убыванию score (при равенстве — порядок объявления), побеждает первая совпавшая
// - params — общие для всех элементов результата
function matchRoutes(routes, pathname) {
  return null;
}
`,
  solution: `
function matchPath(pattern, pathname) {
  const pat = pattern.split('/').filter(Boolean);
  const segs = pathname.split('/').filter(Boolean);
  const params = {};
  for (let i = 0; i < pat.length; i++) {
    if (pat[i] === '*') { params['*'] = segs.slice(i).join('/'); return { params }; }
    if (segs[i] === undefined) return null;
    if (pat[i].startsWith(':')) params[pat[i].slice(1)] = decodeURIComponent(segs[i]);
    else if (pat[i].toLowerCase() !== segs[i].toLowerCase()) return null;
  }
  return segs.length === pat.length ? { params } : null;
}

function joinPaths(parent, child) {
  if (child.startsWith('/')) return child;
  return parent.replace(/\\/+$/, '') + '/' + child;
}

function computeScore(path, index) {
  const segs = path.split('/').filter(Boolean);
  let score = segs.length + (index ? 2 : 0);
  for (const s of segs) score += s === '*' ? -2 : s.startsWith(':') ? 3 : 10;
  return score;
}

function flatten(routes, parentPath = '', parents = [], out = []) {
  for (const route of routes) {
    const path = route.index || route.path == null ? parentPath : joinPaths(parentPath, route.path);
    const branch = [...parents, route];
    if (route.children) flatten(route.children, path, branch, out);
    if (route.path != null || route.index) {
      out.push({ path: path || '/', routes: branch, score: computeScore(path, route.index) });
    }
  }
  return out;
}

function matchRoutes(routes, pathname) {
  const branches = flatten(routes).sort((a, b) => b.score - a.score);
  for (const branch of branches) {
    const match = matchPath(branch.path, pathname);
    if (match) return branch.routes.map((route) => ({ route, params: match.params }));
  }
  return null;
}
`,
  tests: `
const routes = [
  {
    id: 'root',
    path: '/',
    children: [
      { id: 'home', index: true },
      {
        id: 'users',
        path: 'users',
        children: [
          { id: 'usersIndex', index: true },
          { id: 'user', path: ':id', children: [{ id: 'editUser', path: 'edit' }] },
          { id: 'newUser', path: 'new' },
        ],
      },
      { id: 'auth', children: [{ id: 'login', path: 'login' }] },
      { id: 'notFound', path: '*' },
    ],
  },
];
const ids = (pathname) => matchRoutes(routes, pathname)?.map((m) => m.route.id) ?? null;

it('корень → index-маршрут', () => {
  expect(ids('/')).toEqual(['root', 'home']);
});
it('/users → layout и его index', () => {
  expect(ids('/users')).toEqual(['root', 'users', 'usersIndex']);
});
it('параметр и общие params на всех уровнях', () => {
  const m = matchRoutes(routes, '/users/42');
  expect(m.map((x) => x.route.id)).toEqual(['root', 'users', 'user']);
  expect(m[0].params).toEqual({ id: '42' });
  expect(m[2].params).toEqual({ id: '42' });
});
it('статика побеждает параметр, даже если объявлена позже', () => {
  expect(ids('/users/new')).toEqual(['root', 'users', 'newUser']);
});
it('глубокая вложенность', () => {
  expect(ids('/users/7/edit')).toEqual(['root', 'users', 'user', 'editUser']);
});
it('layout без path участвует в цепочке', () => {
  expect(ids('/login')).toEqual(['root', 'auth', 'login']);
});
it('splat ловит всё остальное', () => {
  const m = matchRoutes(routes, '/docs/a/b');
  expect(m.map((x) => x.route.id)).toEqual(['root', 'notFound']);
  expect(m[1].params).toEqual({ '*': 'docs/a/b' });
});
it('нет совпадений → null', () => {
  expect(matchRoutes([{ id: 'a', path: '/a' }], '/b')).toBe(null);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея: сначала все ветки, потом выбор',
        text: 'Обходить дерево «в глубину до первого совпадения» нельзя: `:id` объявлен раньше `new`, и `/users/new` достался бы ему. Поэтому сначала **разворачиваем** дерево в плоский список веток (путь + цепочка маршрутов), потом сортируем по «точности» и берём первую совпавшую. Так работает React Router.',
      },
      {
        title: 'Склеиваем пути',
        text: 'Путь ребёнка относителен родителю. Index-маршрут и маршрут без `path` не добавляют сегментов — у них путь родителя.',
        code: `function joinPaths(parent, child) {
  if (child.startsWith('/')) return child;
  return parent.replace(/\\/+$/, '') + '/' + child;
}
const path = route.index || route.path == null ? parentPath : joinPaths(parentPath, route.path);`,
      },
      {
        title: 'Разворачиваем дерево',
        text: 'Рекурсивно идём по детям, передавая накопленный путь и цепочку предков. Ветку добавляем для каждого маршрута с `path` или `index`. Детей добавляем **раньше** родителя — при равном счёте выиграет ребёнок.',
        code: `const branch = [...parents, route];
if (route.children) flatten(route.children, path, branch, out);
if (route.path != null || route.index) out.push({ path, routes: branch, score: computeScore(path, route.index) });`,
      },
      {
        title: 'Счёт точности',
        text: 'Статический сегмент — самый точный (10), параметр — средний (3), `*` — штраф. Index-маршрут получает +2, поэтому `/users` + index обгоняет голый layout `/users`.',
        code: `let score = segs.length + (index ? 2 : 0);
for (const s of segs) score += s === '*' ? -2 : s.startsWith(':') ? 3 : 10;`,
      },
      {
        title: 'Сортировка и поиск',
        text: '`Array.prototype.sort` стабилен, поэтому при равном счёте сохраняется порядок объявления. Первая совпавшая ветка — ответ; params совпадения раздаём всем уровням.',
        code: `const branches = flatten(routes).sort((a, b) => b.score - a.score);
for (const branch of branches) {
  const match = matchPath(branch.path, pathname);
  if (match) return branch.routes.map((route) => ({ route, params: match.params }));
}
return null;`,
      },
    ],
    mistakes: [
      'Поиск в глубину до первого совпадения — порядок объявления начинает решать, какая страница откроется.',
      'Добавлять кандидатом layout без `path` — он «совпадёт» с любым адресом своего родителя.',
      'Забыть, что index-маршрут наследует путь родителя, а не пустую строку.',
    ],
  },
  hints: [
    'Напиши `flatten(routes, parentPath, parents, out)`, который собирает `{ path, routes, score }` для каждого маршрута с path или index.',
    'Счёт: `segs.length + (index ? 2 : 0)` плюс 10 / 3 / −2 за каждый сегмент.',
    'Отсортируй по убыванию счёта и пройди matchPath по веткам; результат — `branch.routes.map(route => ({ route, params }))`.',
  ],
});

export const outlet = exercise({
  id: 'router-outlet',
  title: '🔧 Outlet и useParams через контекст',
  env: 'react',
  level: 'S',
  starter: `
import { createContext, useContext } from 'react';

// Готовый упрощённый matchRoutes: [{ route, params }] от корня к листу или null
function matchRoutes(routes, pathname, parentPath = '', parents = []) {
  for (const route of routes) {
    const path = route.path == null ? parentPath : (parentPath.replace(/\\/+$/, '') + '/' + route.path).replace(/^\\/\\//, '/');
    const chain = [...parents, route];
    if (route.children) {
      const found = matchRoutes(route.children, pathname, path, chain);
      if (found) return found;
    }
    if (route.path == null && !route.index) continue;
    const pat = path.split('/').filter(Boolean);
    const segs = pathname.split('/').filter(Boolean);
    if (pat.length !== segs.length) continue;
    const params = {};
    if (pat.every((p, i) => (p.startsWith(':') ? ((params[p.slice(1)] = segs[i]), true) : p === segs[i]))) {
      return chain.map((r) => ({ route: r, params }));
    }
  }
  return null;
}

// <Routes routes={routes} pathname="/users/42" /> рендерит ВСЮ цепочку совпадений:
//   элемент родителя, а внутри него на месте <Outlet /> — элемент ребёнка, и так далее.
// - <Outlet /> рендерит следующий уровень (у листа — null)
// - маршрут без element ведёт себя как <Outlet /> (просто пропускает ребёнка)
// - useParams() возвращает params текущего совпадения
// - нет совпадений → null
function Outlet() {
  return null;
}

function useParams() {
  return {};
}

function Routes({ routes, pathname }) {
  const matches = matchRoutes(routes, pathname);
  if (!matches) return null;
  return matches[matches.length - 1].route.element;
}
`,
  solution: `
import { createContext, useContext } from 'react';

function matchRoutes(routes, pathname, parentPath = '', parents = []) {
  for (const route of routes) {
    const path = route.path == null ? parentPath : (parentPath.replace(/\\/+$/, '') + '/' + route.path).replace(/^\\/\\//, '/');
    const chain = [...parents, route];
    if (route.children) {
      const found = matchRoutes(route.children, pathname, path, chain);
      if (found) return found;
    }
    if (route.path == null && !route.index) continue;
    const pat = path.split('/').filter(Boolean);
    const segs = pathname.split('/').filter(Boolean);
    if (pat.length !== segs.length) continue;
    const params = {};
    if (pat.every((p, i) => (p.startsWith(':') ? ((params[p.slice(1)] = segs[i]), true) : p === segs[i]))) {
      return chain.map((r) => ({ route: r, params }));
    }
  }
  return null;
}

// В контексте — то, что должен отрисовать <Outlet /> на этом уровне, и params
const RouteContext = createContext({ outlet: null, params: {} });

function Outlet() {
  return useContext(RouteContext).outlet;
}

function useParams() {
  return useContext(RouteContext).params;
}

function renderMatches(matches) {
  // Собираем с конца: outlet листа — null, outlet родителя — уже собранный ребёнок
  return matches.reduceRight(
    (outlet, match) => (
      <RouteContext.Provider value={{ outlet, params: match.params }}>
        {match.route.element !== undefined ? match.route.element : outlet}
      </RouteContext.Provider>
    ),
    null,
  );
}

function Routes({ routes, pathname }) {
  const matches = matchRoutes(routes, pathname);
  return matches ? renderMatches(matches) : null;
}
`,
  tests: `
function Layout() {
  return (
    <div data-testid="layout">
      <nav>Меню</nav>
      <main><Outlet /></main>
    </div>
  );
}
function UsersLayout() {
  return <section><h2>Пользователи</h2><Outlet /></section>;
}
function User() {
  const { id } = useParams();
  return <p>Профиль {id}<Outlet /></p>;
}
function Edit() {
  const { id } = useParams();
  return <em>Правка {id}</em>;
}
const routes = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <h1>Главная</h1> },
      {
        path: 'users',
        element: <UsersLayout />,
        children: [
          { index: true, element: <p>Список</p> },
          { path: ':id', element: <User />, children: [{ path: 'edit', element: <Edit /> }] },
        ],
      },
      { path: 'settings', children: [{ path: 'profile', element: <p>Настройки профиля</p> }] },
    ],
  },
];

it('layout + index', () => {
  render(<Routes routes={routes} pathname="/" />);
  expect(screen.getByText('Меню')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Главная' })).toBeInTheDocument();
});
it('три уровня вложенности', () => {
  render(<Routes routes={routes} pathname="/users" />);
  expect(screen.getByText('Меню')).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'Пользователи' })).toBeInTheDocument();
  expect(screen.getByText('Список')).toBeInTheDocument();
});
it('useParams на каждом уровне', () => {
  render(<Routes routes={routes} pathname="/users/42/edit" />);
  expect(screen.getByText(/Профиль 42/)).toBeInTheDocument();
  expect(screen.getByText('Правка 42')).toBeInTheDocument();
});
it('Outlet у листа пустой', () => {
  render(<Routes routes={routes} pathname="/users/7" />);
  expect(screen.getByText('Профиль 7')).toBeInTheDocument();
  expect(screen.queryByText(/Правка/)).toBe(null);
});
it('маршрут без element пропускает ребёнка', () => {
  render(<Routes routes={routes} pathname="/settings/profile" />);
  expect(screen.getByText('Меню')).toBeInTheDocument();
  expect(screen.getByText('Настройки профиля')).toBeInTheDocument();
});
it('нет совпадений → ничего', () => {
  const { container } = render(<Routes routes={routes} pathname="/nope" />);
  expect(container).toBeEmptyDOMElement();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что должен знать Outlet',
        text: 'Родитель не знает, кто его ребёнок: `<Layout>` просто ставит `<Outlet />`. Значит, «что рисовать на месте Outlet» должно прийти сверху — через **контекст**. Кладём туда готовый элемент следующего уровня и params.',
        code: `const RouteContext = createContext({ outlet: null, params: {} });
function Outlet() {
  return useContext(RouteContext).outlet;
}`,
      },
      {
        title: 'Собираем цепочку с конца',
        text: 'Начинаем с листа: его outlet — `null`. Оборачиваем его элемент в провайдер. Получившийся узел становится outlet для родителя, и так до корня. Это ровно `reduceRight`.',
        code: `matches.reduceRight(
  (outlet, match) => (
    <RouteContext.Provider value={{ outlet, params: match.params }}>
      {match.route.element}
    </RouteContext.Provider>
  ),
  null,
);`,
      },
      {
        title: 'Маршрут без element',
        text: 'Группирующий маршрут (`settings` без своего экрана) должен просто пропустить ребёнка насквозь — рендерим вместо элемента его outlet.',
        code: `{match.route.element !== undefined ? match.route.element : outlet}`,
      },
      {
        title: 'useParams',
        text: 'Читает params из ближайшего провайдера. Провайдер есть на каждом уровне, поэтому хук работает и в layout, и в листе.',
        code: `function useParams() {
  return useContext(RouteContext).params;
}`,
      },
    ],
    mistakes: [
      'Рендерить только последний элемент — пропадают все layout-обёртки (меню, шапка).',
      'Передавать дочерний элемент через props — тогда каждый layout должен знать о роутере; контекст избавляет от этого.',
      'Один общий провайдер на всё дерево: все Outlet получат одно и то же значение и отрисуют себя бесконечно вложенными.',
    ],
  },
  hints: [
    'Нужен контекст `{ outlet, params }`; `Outlet` возвращает `useContext(...).outlet`.',
    'Пройди совпадения с конца (`reduceRight`): аккумулятор — уже собранный дочерний элемент.',
    'Если у маршрута нет element — отрисуй на его месте outlet.',
  ],
});

export const link = exercise({
  id: 'router-link',
  title: '🔧 Link, navigate и useLocation на History API',
  env: 'react',
  level: 'S',
  starter: `
import { useState, useSyncExternalStore } from 'react';

// navigate(to, { replace }) — pushState (или replaceState) и уведомить всех подписчиков
// useLocation() → { pathname, search } — перерисовывается после navigate И после «назад» (popstate)
// <Link to="/x" {...props}> — обычный <a href>, но «простой» клик перехватывается:
//   перехватываем, только если: левая кнопка (button === 0), без Ctrl/Cmd/Shift/Alt,
//   нет target (или target="_self"), событие ещё не отменено (onClick пользователя мог вызвать preventDefault),
//   ссылка ведёт на тот же origin. Иначе — браузер делает своё (новая вкладка, внешняя ссылка…).
//   Свой onClick из props тоже нужно вызвать.
function navigate(to, options = {}) {
  window.history.pushState(null, '', to);
}

function useLocation() {
  const [loc] = useState(() => ({ pathname: window.location.pathname, search: window.location.search }));
  return loc;
}

function Link({ to, ...props }) {
  return <a href={to} {...props} />;
}
`,
  solution: `
import { useSyncExternalStore } from 'react';

const NAVIGATE_EVENT = 'mini-router:navigate';

function subscribe(callback) {
  window.addEventListener('popstate', callback);
  window.addEventListener(NAVIGATE_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(NAVIGATE_EVENT, callback);
  };
}

function navigate(to, { replace = false } = {}) {
  if (replace) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  // pushState не вызывает popstate — сообщаем подписчикам сами
  window.dispatchEvent(new Event(NAVIGATE_EVENT));
}

function useLocation() {
  // снимки — строки, поэтому стабильны для Object.is
  const pathname = useSyncExternalStore(subscribe, () => window.location.pathname);
  const search = useSyncExternalStore(subscribe, () => window.location.search);
  return { pathname, search };
}

function shouldIntercept(event, target) {
  if (event.defaultPrevented) return false;
  if (event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (target && target !== '_self') return false;
  return true;
}

function Link({ to, replace = false, target, onClick, ...props }) {
  function handleClick(event) {
    onClick?.(event);
    if (!shouldIntercept(event, target)) return;
    const url = new URL(to, window.location.href);
    if (url.origin !== window.location.origin) return;
    event.preventDefault();
    navigate(url.pathname + url.search + url.hash, { replace });
  }
  return <a {...props} href={to} target={target} onClick={handleClick} />;
}
`,
  tests: `
const START = window.location.pathname;
let prevented = [];
// Слушатель на window срабатывает ПОСЛЕ обработчика React: запоминаем, отменил ли Link переход,
// и отменяем сами, чтобы песочница никуда не ушла по-настоящему.
const guard = (e) => {
  if (e.target.closest && e.target.closest('a')) {
    prevented.push(e.defaultPrevented);
    e.preventDefault();
  }
};
beforeEach(() => {
  prevented = [];
  window.history.replaceState(null, '', START);
  window.addEventListener('click', guard);
});
afterEach(() => {
  window.removeEventListener('click', guard);
  window.history.replaceState(null, '', START);
});

function App() {
  const { pathname, search } = useLocation();
  return (
    <>
      <nav>
        <Link to="/about">О нас</Link>
        <Link to="/search?q=react">Поиск</Link>
        <Link to="/new-tab" target="_blank">В новой вкладке</Link>
        <Link to="https://example.com/x">Внешняя</Link>
        <Link to="/custom" onClick={(e) => e.preventDefault()}>Своя логика</Link>
      </nav>
      <output>{pathname + search}</output>
    </>
  );
}

it('простой клик: pushState без перезагрузки и перерисовка', async () => {
  const user = userEvent.setup();
  render(<App />);
  const before = window.history.length;
  await user.click(screen.getByRole('link', { name: 'О нас' }));
  expect(prevented).toEqual([true]);
  expect(window.location.pathname).toBe('/about');
  expect(window.history.length).toBe(before + 1);
  expect(screen.getByRole('status')).toHaveTextContent('/about');
});
it('search попадает в location', async () => {
  render(<App />);
  await userEvent.setup().click(screen.getByRole('link', { name: 'Поиск' }));
  expect(screen.getByRole('status')).toHaveTextContent('/search?q=react');
});
it('Ctrl/Cmd/Shift-клик и средняя кнопка не перехватываются', () => {
  render(<App />);
  const a = screen.getByRole('link', { name: 'О нас' });
  fireEvent.click(a, { ctrlKey: true });
  fireEvent.click(a, { metaKey: true });
  fireEvent.click(a, { shiftKey: true });
  fireEvent.click(a, { button: 1 });
  expect(prevented).toEqual([false, false, false, false]);
  expect(window.location.pathname).toBe(START);
});
it('target="_blank" и внешние ссылки — браузеру', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'В новой вкладке' }));
  fireEvent.click(screen.getByRole('link', { name: 'Внешняя' }));
  expect(prevented).toEqual([false, false]);
  expect(window.location.pathname).toBe(START);
});
it('onClick с preventDefault отменяет навигацию', () => {
  render(<App />);
  fireEvent.click(screen.getByRole('link', { name: 'Своя логика' }));
  expect(window.location.pathname).toBe(START);
});
it('href остаётся настоящим', () => {
  render(<App />);
  expect(screen.getByRole('link', { name: 'О нас' })).toHaveAttribute('href', '/about');
});
it('navigate с replace не добавляет запись', () => {
  render(<App />);
  const before = window.history.length;
  act(() => navigate('/replaced', { replace: true }));
  expect(window.history.length).toBe(before);
  expect(screen.getByRole('status')).toHaveTextContent('/replaced');
});
it('«назад» (popstate) обновляет location', () => {
  render(<App />);
  act(() => {
    window.history.pushState(null, '', '/back-target');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(screen.getByRole('status')).toHaveTextContent('/back-target');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Адрес — внешний стор',
        text: 'Текущий путь живёт в `window.location`, вне React. Подписываемся через `useSyncExternalStore`: снимок — строка, она стабильна, лишних рендеров нет.',
        code: `const pathname = useSyncExternalStore(subscribe, () => window.location.pathname);
const search = useSyncExternalStore(subscribe, () => window.location.search);`,
      },
      {
        title: 'Два источника изменений',
        text: '`popstate` приходит только на «назад/вперёд». `pushState` **не** вызывает событий — после него отправляем своё. subscribe слушает оба.',
        code: `function navigate(to, { replace = false } = {}) {
  if (replace) window.history.replaceState(null, '', to);
  else window.history.pushState(null, '', to);
  window.dispatchEvent(new Event('mini-router:navigate'));
}`,
      },
      {
        title: 'Link — это настоящая ссылка',
        text: 'Рендерим `<a href>`: работают «открыть в новой вкладке», копирование адреса, индексация, доступность. Мы лишь **перехватываем** обычный клик.',
        code: `return <a {...props} href={to} target={target} onClick={handleClick} />;`,
      },
      {
        title: 'Какие клики не трогать',
        text: 'Ctrl/Cmd/Shift/Alt-клик и средняя кнопка — пользователь хочет новую вкладку или окно. `target="_blank"` — то же. Если чужой onClick уже вызвал `preventDefault` — он взял управление на себя.',
        code: `if (event.defaultPrevented) return false;
if (event.button !== 0) return false;
if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
if (target && target !== '_self') return false;`,
      },
      {
        title: 'Чужой origin — браузеру',
        text: 'pushState на другой домен бросит `SecurityError`, да и SPA туда не ведёт. Разбираем адрес через `URL` и сравниваем origin.',
        code: `const url = new URL(to, window.location.href);
if (url.origin !== window.location.origin) return;
event.preventDefault();
navigate(url.pathname + url.search + url.hash, { replace });`,
      },
    ],
    mistakes: [
      'Рендерить `<span onClick>` или `<button>` вместо `<a href>` — ломаются средняя кнопка, контекстное меню и скринридеры.',
      'Перехватывать все клики подряд — Ctrl+клик перестаёт открывать вкладку.',
      'Ждать `popstate` после `pushState` — его не будет, интерфейс не обновится.',
      'Спред `{...props}` после `onClick` — пользовательский onClick затирает перехватчик.',
    ],
  },
  hints: [
    'useLocation — `useSyncExternalStore` с подпиской на `popstate` и своё событие, которое отправляет `navigate`.',
    'В Link сначала вызови пользовательский onClick, затем проверь: `defaultPrevented`, `button`, модификаторы, `target`, origin.',
    'Только если всё «чисто» — `preventDefault()` и `navigate(...)`.',
  ],
});

export const linkQuiz = quiz({
  id: 'router-link-quiz',
  level: 'M',
  question: 'Какие клики по <Link to="/about"> роутер НЕ должен перехватывать?',
  options: [
    { text: 'Cmd/Ctrl + клик', correct: true, explain: 'Пользователь хочет открыть ссылку в новой вкладке — это поведение браузера.' },
    { text: 'Клик средней кнопкой (button === 1)', correct: true, explain: 'Тоже «открыть в новой вкладке». Кстати, средняя кнопка обычно вызывает `auxclick`, а не `click` — но проверять `button` всё равно нужно.' },
    { text: 'Клик по ссылке с target="_blank"', correct: true, explain: 'Ссылка явно просит новое окно.' },
    { text: 'Обычный клик левой кнопкой', explain: 'Это как раз тот случай, который перехватывают: preventDefault + pushState.' },
    { text: 'Клик, после которого onClick пользователя вызвал preventDefault', correct: true, explain: 'Пользователь взял управление на себя (например, подтверждение «уйти без сохранения?»). Проверяйте `event.defaultPrevented`.' },
  ],
});

export const historyQuiz = quiz({
  id: 'router-history-quiz',
  level: 'S',
  question: 'Пользователь нажал «назад». Что из этого правда?',
  options: [
    {
      text: 'Браузер поменяет URL и отправит popstate; перерисовать страницу должен сам роутер',
      correct: true,
      explain: 'Запроса к серверу нет: документ тот же. В `event.state` придёт объект, переданный в pushState, — туда удобно класть ключ записи для восстановления прокрутки.',
    },
    { text: 'popstate сработает и при history.pushState из кода', explain: 'Нет. pushState и replaceState событий не вызывают — поэтому роутеры уведомляют подписчиков сами.' },
    {
      text: 'При history.scrollRestoration = "auto" браузер всегда вернёт прокрутку правильно',
      explain: 'Браузер восстанавливает прокрутку сразу, а SPA рисует контент позже (после загрузки данных) — страница ещё короткая, и прокрутка «съезжает». Роутеры ставят "manual" и восстанавливают сами после рендера.',
    },
    { text: 'Роутер должен перезагрузить страницу через location.reload()', explain: 'Это убьёт весь смысл SPA: состояние, кэш и скорость.' },
  ],
});
