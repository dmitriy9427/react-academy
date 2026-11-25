import { exercise, playground, quiz } from '../../src/data/types';

// Практикум по TanStack Router 1.170 (env 'react'): кабинет — проекты, проект по $projectId, задачи, настройки, вход.
// Данные — `@academy/api`, история — в памяти (`createMemoryHistory`), адресная строка — `AddressBar`.
// Код задач и тестов — одна область видимости: тестовые помощники называются `t…`.

const TSR = (names: string) => `import { useState } from 'react';
import { ${names} } from '@tanstack/react-router';
import { AddressBar } from '@academy/address-bar';
import { api } from '@academy/api';
`;

const APP = (path: string) => `
export default function App() {
  const [router] = useState(() => makeRouter('${path}'));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 1. routeTree: дерево маршрутов кодом
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TREE_PAGES = `
// ── pages.jsx ────────────────────────────────────────────────────────────────────────────────────
function Layout() {
  return (
    <div>
      <nav aria-label="Кабинет">
        <Link to="/">Кабинет</Link> <Link to="/projects">Проекты</Link> <Link to="/settings">Настройки</Link>
      </nav>
      <Outlet />
    </div>
  );
}
function Home() { return <h1>Кабинет</h1>; }
function ProjectsLayout() { return <section><h2>Проекты</h2><Outlet /></section>; }
function ProjectsIndex() { return <p>Выберите проект</p>; }
function ProjectPage() {
  const { projectId } = useParams({ from: '/projects/$projectId' });
  return <h3>Проект №{projectId}</h3>;
}
function SettingsPage() { return <h1>Настройки</h1>; }
function NotFound() { return <p>Страница не найдена</p>; }
`;

const TREE_MAKE = `
export function makeRouter(path) {
  return createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
}
`;

const TREE_STARTER =
  TSR('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link, useParams') +
  TREE_PAGES +
  `
// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
// Нужно собрать дерево (компоненты уже написаны выше):
//   /                 → Home                  (корень: Layout, notFoundComponent: NotFound)
//   /projects         → ProjectsLayout (рисует <Outlet />)
//     /projects/      → ProjectsIndex         («индекс»: показывается на самом /projects)
//     /projects/$projectId → ProjectPage
//   /settings         → SettingsPage
// У каждого дочернего маршрута: getParentRoute и path. Собери дерево через addChildren и положи в routeTree.
const rootRoute = createRootRoute({ component: Layout });

export const routeTree = rootRoute;
` +
  TREE_MAKE +
  APP('/projects/2');

const TREE_SOLUTION =
  TSR('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link, useParams') +
  TREE_PAGES +
  `
// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
const rootRoute = createRootRoute({ component: Layout, notFoundComponent: NotFound });

const indexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: Home });
const projectsRoute = createRoute({ getParentRoute: () => rootRoute, path: 'projects', component: ProjectsLayout });
const projectsIndexRoute = createRoute({ getParentRoute: () => projectsRoute, path: '/', component: ProjectsIndex });
const projectRoute = createRoute({ getParentRoute: () => projectsRoute, path: '$projectId', component: ProjectPage });
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: 'settings', component: SettingsPage });

export const routeTree = rootRoute.addChildren([
  indexRoute,
  projectsRoute.addChildren([projectsIndexRoute, projectRoute]),
  settingsRoute,
]);
` +
  TREE_MAKE +
  APP('/projects/2');

export const routeTree = exercise({
  id: 'tsr-basics-route-tree',
  title: 'Дерево маршрутов кабинета кодом',
  level: 'M',
  env: 'react',
  starter: TREE_STARTER,
  solution: TREE_SOLUTION,
  tests: `
const tOpen = async (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  await screen.findByRole('navigation', {}, { timeout: 500 });
  return router;
};
const tIds = (router) => router.state.matches.map((m) => m.routeId);

it('/ — «Кабинет», совпал только корень и индекс', async () => {
  const router = await tOpen('/');
  expect(await screen.findByRole('heading', { name: 'Кабинет' }, { timeout: 500 })).toBeTruthy();
  expect(tIds(router)).toEqual(['__root__', '/']);
});

it('/projects — слой «Проекты» и заглушка индекса', async () => {
  const router = await tOpen('/projects');
  expect(await screen.findByRole('heading', { name: 'Проекты' }, { timeout: 500 })).toBeTruthy();
  expect(screen.getByText('Выберите проект')).toBeTruthy();
  expect(tIds(router)).toEqual(['__root__', '/projects', '/projects/']);
});

it('/projects/2 — параметр из адреса, слой «Проекты» остаётся вокруг', async () => {
  const router = await tOpen('/projects/2');
  expect(await screen.findByRole('heading', { name: 'Проект №2' }, { timeout: 500 })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Проекты' })).toBeTruthy();
  expect(screen.queryByText('Выберите проект')).toBeNull();
  expect(tIds(router)).toEqual(['__root__', '/projects', '/projects/$projectId']);
  expect(router.state.matches.at(-1).params).toEqual({ projectId: '2' });
});

it('/settings — отдельная страница', async () => {
  await tOpen('/settings');
  expect(await screen.findByRole('heading', { name: 'Настройки' }, { timeout: 500 })).toBeTruthy();
});

it('несуществующий адрес — 404 внутри корневого layout (навигация на месте)', async () => {
  await tOpen('/projects/2/tasks/7');
  expect(await screen.findByText('Страница не найдена', {}, { timeout: 500 })).toBeTruthy();
  expect(screen.getByRole('navigation')).toBeTruthy();
});

it('ссылки навигации переключают страницы без перезагрузки', async () => {
  const router = await tOpen('/');
  fireEvent.click(screen.getByRole('link', { name: 'Проекты' }));
  expect(await screen.findByText('Выберите проект', {}, { timeout: 500 })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/projects');
  fireEvent.click(screen.getByRole('link', { name: 'Настройки' }));
  expect(await screen.findByRole('heading', { name: 'Настройки' }, { timeout: 500 })).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что за дерево',
        text: 'Роутер получает **одно** дерево маршрутов: корень, у корня дети, у детей свои дети. Каждый узел — объект, который делает `createRoute`. Тот, кто «папа», указывается в самом ребёнке: `getParentRoute: () => родитель`. А в родителе перечисляются дети методом `addChildren([...])`.',
      },
      {
        title: 'Пути пишем относительно родителя',
        text: 'У маршрута `projects` путь — `\'projects\'`, а не `\'/projects\'`. У ребёнка `$projectId` — просто `\'$projectId\'`: полный адрес `/projects/$projectId` библиотека склеит сама. Знак `$` перед именем — «параметр»: всё, что стоит на этом месте адреса.',
      },
      {
        title: 'Индекс слоя',
        text: 'Чтобы на самом `/projects` показывалась заглушка «Выберите проект», у слоя `projects` нужен ребёнок с путём `\'/\'`. Он и есть «индекс»: его компонент встаёт в `<Outlet />` слоя, когда дальше по адресу ничего нет.',
        code: `const projectsIndexRoute = createRoute({ getParentRoute: () => projectsRoute, path: '/', component: ProjectsIndex });`,
      },
      {
        title: 'addChildren возвращает маршрут',
        text: '`addChildren` не меняет родителя, а **возвращает** его же с готовыми детьми. Поэтому слой собирают вложенно: `projectsRoute.addChildren([...])` кладём в список корня, а результат корня — это `routeTree`.',
        code: `export const routeTree = rootRoute.addChildren([
  indexRoute,
  projectsRoute.addChildren([projectsIndexRoute, projectRoute]),
  settingsRoute,
]);`,
      },
    ],
    mistakes: [
      'Забыть положить вложенный слой в список корня: `projectsRoute.addChildren([...])` написан, но результат никуда не передан — и `/projects` выдаёт 404.',
      'Написать `path: \'/projects\'` у вложенного маршрута: с лишним слэшем путь склеится неверно. Пути детей — без начального слэша, кроме индекса `\'/\'`.',
      'Не дать корню `notFoundComponent`: неизвестный адрес покажет стандартную английскую заглушку.',
    ],
  },
  hints: [
    'Начни с корня: `createRootRoute({ component: Layout, notFoundComponent: NotFound })`, затем по маршруту на каждый узел схемы.',
    'У каждого `createRoute` три обязательных поля: `getParentRoute`, `path`, `component`. Индекс слоя — `path: \'/\'`.',
    'В конце: `rootRoute.addChildren([...])`, внутри — `projectsRoute.addChildren([...])` для слоя «Проекты».',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 2. typedLink: Link с params и search, активная ссылка
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NAV_TAIL = `
// ── routes.jsx ───────────────────────────────────────────────────────────────────────────────────
function ProjectLayout() {
  const { projectId } = projectRoute.useParams();
  return (
    <div>
      <h1>Проект {projectId}</h1>
      <ProjectNav projectId={projectId} />
      <Outlet />
    </div>
  );
}

const rootRoute = createRootRoute({ component: () => <Outlet /> });
const projectRoute = createRoute({ getParentRoute: () => rootRoute, path: 'projects/$projectId', component: ProjectLayout });
const tasksRoute = createRoute({
  getParentRoute: () => projectRoute,
  path: '/',
  validateSearch: (s) => ({ status: s.status === 'done' ? 'done' : 'todo' }),
  component: () => <p>Показаны задачи: {tasksRoute.useSearch().status}</p>,
});
const settingsRoute = createRoute({ getParentRoute: () => projectRoute, path: 'settings', component: () => <p>Настройки проекта</p> });
const routeTree = rootRoute.addChildren([projectRoute.addChildren([tasksRoute, settingsRoute])]);

export function makeRouter(path) {
  return createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
}
` + APP('/projects/2');

const NAV_IMPORTS = TSR('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link');

const NAV_STARTER = `
// ── features/project/ProjectNav.jsx ─────────────────────────────────────────────────────────────
// Меню проекта из трёх пунктов (projectId приходит строкой):
//   «Задачи»       → /projects/<id>?status=todo   (маршрут '/projects/$projectId')
//   «Выполненные»  → /projects/<id>?status=done
//   «Настройки»    → /projects/<id>/settings      (маршрут '/projects/$projectId/settings')
// Это должны быть ссылки роутера: клик не перезагружает страницу, а текущий пункт получает aria-current="page".
// Пункт, на странице которого мы сейчас, получает aria-current, остальные — нет (на странице настроек «Задачи» не горят).
export function ProjectNav({ projectId }) {
  return (
    <nav aria-label="Проект">
      <a href={'/projects/' + projectId + '?status=todo'}>Задачи</a>
      <a href={'/projects/' + projectId + '?status=done'}>Выполненные</a>
      <a href={'/projects/' + projectId + '/settings'}>Настройки</a>
    </nav>
  );
}
`;

const NAV_SOLUTION = `
// ── features/project/ProjectNav.jsx ─────────────────────────────────────────────────────────────
export function ProjectNav({ projectId }) {
  return (
    <nav aria-label="Проект">
      <Link to="/projects/$projectId" params={{ projectId }} search={{ status: 'todo' }}>
        Задачи
      </Link>
      <Link to="/projects/$projectId" params={{ projectId }} search={{ status: 'done' }}>
        Выполненные
      </Link>
      <Link to="/projects/$projectId/settings" params={{ projectId }}>
        Настройки
      </Link>
    </nav>
  );
}
`;

export const typedLink = exercise({
  id: 'tsr-basics-typed-link',
  title: 'Меню проекта на Link: params, search и активный пункт',
  level: 'M',
  env: 'react',
  starter: NAV_IMPORTS + NAV_STARTER + NAV_TAIL,
  solution: NAV_IMPORTS + NAV_SOLUTION + NAV_TAIL,
  tests: `
const tOpen = async (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  await screen.findByRole('navigation', { name: 'Проект' }, { timeout: 500 });
  return router;
};
const tCurrent = () => screen.getAllByRole('link').filter((a) => a.getAttribute('aria-current') === 'page').map((a) => a.textContent);

it('адреса ссылок собраны из params и search', async () => {
  await tOpen('/projects/2');
  expect(screen.getByText('Задачи').getAttribute('href')).toBe('/projects/2?status=todo');
  expect(screen.getByText('Выполненные').getAttribute('href')).toBe('/projects/2?status=done');
  expect(screen.getByText('Настройки').getAttribute('href')).toBe('/projects/2/settings');
});

it('клик по «Выполненные» — переход внутри приложения: search в адресе и в странице', async () => {
  const router = await tOpen('/projects/2');
  expect(await screen.findByText('Показаны задачи: todo', {}, { timeout: 500 })).toBeTruthy();
  fireEvent.click(screen.getByText('Выполненные'));
  expect(await screen.findByText('Показаны задачи: done', {}, { timeout: 500 })).toBeTruthy();
  expect(router.state.location.href).toBe('/projects/2?status=done');
});

it('активный пункт — один: «Задачи» на /projects/2', async () => {
  await tOpen('/projects/2');
  expect(tCurrent()).toEqual(['Задачи']);
});

it('«Выполненные» активен только при status=done', async () => {
  await tOpen('/projects/2?status=done');
  expect(tCurrent()).toEqual(['Выполненные']);
});

it('на странице настроек «Задачи» не подсвечен', async () => {
  await tOpen('/projects/2/settings');
  expect(await screen.findByText('Настройки проекта', {}, { timeout: 500 })).toBeTruthy();
  expect(tCurrent()).toEqual(['Настройки']);
});

it('для другого проекта адреса другие', async () => {
  await tOpen('/projects/4');
  expect(screen.getByText('Настройки').getAttribute('href')).toBe('/projects/4/settings');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему не обычный <a>',
        text: 'Обычная ссылка `<a href>` просит браузер загрузить страницу заново: приложение стартует с нуля, состояние пропадает. `Link` роутера перехватывает клик и просто меняет адрес и показ — страница остаётся живой. Он же сам знает, какой пункт «текущий».',
      },
      {
        title: 'to — шаблон, params — подстановка',
        text: 'В `to` пишем **шаблон** маршрута — `\'/projects/$projectId\'`, а значения параметров кладём в `params`. Роутер подставит их в адрес. Благодаря этому TypeScript проверяет и `to`, и `params`: опечатка в имени параметра не пройдёт компиляцию.',
        code: `<Link to="/projects/$projectId" params={{ projectId }} search={{ status: 'todo' }}>Задачи</Link>`,
      },
      {
        title: 'search — это объект, не строка',
        text: 'Фильтр `?status=done` пишем объектом `search={{ status: \'done\' }}`. Роутер сам превратит его в строку запроса и проверит через `validateSearch` маршрута.',
      },
      {
        title: 'Когда ссылка «активна»',
        text: 'Роутер сам сравнивает адрес ссылки с текущим: путь — «начинается с», а `search` ссылки должен **совпасть** с текущим. Поэтому «Задачи» (`?status=todo`) горят только на странице задач с `todo`, «Выполненные» — только при `done`, а на странице настроек, где `search` другой, не горит ни один из двух. Ничего считать самому не нужно: достаточно, чтобы это были `Link`, а не `<a>`.',
      },
      ],
    mistakes: [
      'Оставить обычный `<a href>`: страница перезагружается, `aria-current` не ставится.',
      'Склеить адрес строкой: `to={\'/projects/\' + projectId}` — компилятор больше не может проверить путь и параметры.',
      'Подсвечивать пункт вручную по `location.pathname.startsWith(...)`: роутер уже знает, какая ссылка активна, и учитывает `search`.',
    ],
  },
  hints: [
    'Импорт `Link` уже есть. Для «Задач»: `to="/projects/$projectId"`, `params={{ projectId }}`, `search={{ status: \'todo\' }}`.',
    'Настройки — другой маршрут: `to="/projects/$projectId/settings"` и тот же `params`.',
    'Подсвечивать ничего не нужно: активная ссылка получает `aria-current="page"` сама. Проверь адреса: для «Задач» и «Выполненных» разные `search`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 3. projectLoader: params.parse, loaderDeps, параллельность, notFound
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const LOADER_IMPORTS =
  TSR('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link, notFound') +
  `import { TASK_STATUS_LABELS } from '@academy/api';
`;

const LOADER_TAIL = (route: string) => `
// ── routes.jsx ───────────────────────────────────────────────────────────────────────────────────
const STATUSES = ['todo', 'doing', 'done'];

function ProjectPage() {
  const { project, tasks } = projectRoute.useLoaderData();
  return (
    <article>
      <h1>{project.title}</h1>
      <nav aria-label="Статус">
        {STATUSES.map((s) => (
          <Link key={s} to="/projects/$projectId" params={{ projectId: project.id }} search={{ status: s }}>
            {TASK_STATUS_LABELS[s]}
          </Link>
        ))}
      </nav>
      <p>Показано: {tasks.total}</p>
      <ul>{tasks.items.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
    </article>
  );
}

const rootRoute = createRootRoute({ component: () => <Outlet /> });
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <p>Список проектов</p> });
${route}
const routeTree = rootRoute.addChildren([homeRoute, projectRoute]);

export function makeRouter(path) {
  return createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
}
` + APP('/projects/2?status=doing');

const LOADER_STARTER_ROUTE = `
// Контракт loader (одна строка адреса → проект и его задачи с нужным статусом):
//   • params.projectId — уже ЧИСЛО (parse ниже); не целое число → throw notFound() без запросов к серверу;
//   • loader возвращает { project, tasks }: project — api.projects.get(id), tasks — api.tasks.list({ projectId, status, pageSize: 100 });
//   • два запроса идут ПАРАЛЛЕЛЬНО (Promise.all), оба получают сигнал отмены abortController.signal последним аргументом;
//   • сервер ответил 404 (ApiError со status 404) → throw notFound(), другие ошибки пробросить;
//   • смена ?status= в адресе должна заново запускать loader — подумай, что для этого нужно (loaderDeps).
const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'projects/$projectId',
  params: {
    parse: (raw) => ({ projectId: Number(raw.projectId) }),
    stringify: (p) => ({ projectId: String(p.projectId) }),
  },
  validateSearch: (s) => ({ status: STATUSES.includes(s.status) ? s.status : 'todo' }),
  loader: async ({ params }) => ({ project: await api.projects.get(params.projectId), tasks: { items: [], total: 0 } }),
  component: ProjectPage,
  notFoundComponent: () => <p role="alert">Проект не найден</p>,
});
`;

const LOADER_SOLUTION_ROUTE = `
const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'projects/$projectId',
  params: {
    parse: (raw) => ({ projectId: Number(raw.projectId) }),
    stringify: (p) => ({ projectId: String(p.projectId) }),
  },
  validateSearch: (s) => ({ status: STATUSES.includes(s.status) ? s.status : 'todo' }),
  // Всё, от чего зависят данные кроме params, нужно назвать явно: так роутер знает, когда загружать заново.
  loaderDeps: ({ search }) => ({ status: search.status }),
  loader: async ({ params, deps, abortController }) => {
    if (!Number.isInteger(params.projectId)) throw notFound();
    const opts = { signal: abortController.signal };
    try {
      const [project, tasks] = await Promise.all([
        api.projects.get(params.projectId, opts),
        api.tasks.list({ projectId: params.projectId, status: deps.status, pageSize: 100 }, opts),
      ]);
      return { project, tasks };
    } catch (e) {
      if (e && e.status === 404) throw notFound();
      throw e;
    }
  },
  component: ProjectPage,
  notFoundComponent: () => <p role="alert">Проект не найден</p>,
});
`;

export const projectLoader = exercise({
  id: 'tsr-basics-project-loader',
  title: 'loader проекта: числовой параметр, фильтр в адресе, два запроса сразу',
  level: 'M',
  env: 'react',
  starter: LOADER_IMPORTS + LOADER_TAIL(LOADER_STARTER_ROUTE),
  solution: LOADER_IMPORTS + LOADER_TAIL(LOADER_SOLUTION_ROUTE),
  tests: `
beforeEach(() => {
  api.delay = 40;
});
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};
const tIds = () => screen.getAllByRole('listitem').map((li) => Number(li.textContent.split('#')[1]));

it('проект и его задачи со статусом из адреса', async () => {
  tOpen('/projects/2?status=doing');
  expect(await screen.findByRole('heading', { name: 'Админка' }, { timeout: 800 })).toBeTruthy();
  expect(screen.getByText('Показано: 4')).toBeTruthy();
  const ids = tIds();
  expect(ids.length).toBe(4);
  expect(ids.every((id) => ((id - 1) % 4) + 1 === 2)).toBe(true);
});

it('без ?status= — «К работе» (todo)', async () => {
  tOpen('/projects/2');
  expect(await screen.findByText('Показано: 3', {}, { timeout: 800 })).toBeTruthy();
});

it('клик по фильтру меняет адрес и перезагружает список', async () => {
  const router = tOpen('/projects/2?status=doing');
  await screen.findByText('Показано: 4', {}, { timeout: 800 });
  fireEvent.click(screen.getByRole('link', { name: 'Готово' }));
  expect(await screen.findByText('Показано: 3', {}, { timeout: 800 })).toBeTruthy();
  expect(router.state.location.href).toBe('/projects/2?status=done');
  expect(screen.getAllByRole('listitem').length).toBe(3);
});

it('два запроса идут параллельно, а не друг за другом', async () => {
  tOpen('/projects/3');
  await screen.findByRole('heading', { name: 'Мобильное приложение' }, { timeout: 800 });
  expect(api.log.length).toBe(2);
  const [a, b] = api.log;
  expect(Math.max(a.start, b.start)).toBeLessThan(Math.min(a.end, b.end));
});

it('проекта 99 нет на сервере — «Проект не найден» от notFoundComponent', async () => {
  tOpen('/projects/99');
  expect((await screen.findByRole('alert', {}, { timeout: 800 })).textContent).toBe('Проект не найден');
});

it('id не число — тот же ответ и ни одного запроса', async () => {
  tOpen('/projects/abc');
  expect((await screen.findByRole('alert', {}, { timeout: 800 })).textContent).toBe('Проект не найден');
  expect(api.log.length).toBe(0);
});

it('сбой сервера (500) — это не «Проект не найден»', async () => {
  api.failNext(1, 500);
  tOpen('/projects/2');
  await new Promise((r) => setTimeout(r, 300));
  expect(screen.queryByText('Проект не найден')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Админка' })).toBeNull();
});

it('уход со страницы отменяет незавершённые запросы', async () => {
  api.delay = 120;
  const router = tOpen('/projects/2');
  await new Promise((r) => setTimeout(r, 20));
  await router.navigate({ to: '/' });
  expect(await screen.findByText('Список проектов', {}, { timeout: 800 })).toBeTruthy();
  await new Promise((r) => setTimeout(r, 200));
  expect(api.log.some((r) => r.status === -1)).toBe(true);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что делает loader',
        text: '`loader` — функция маршрута: роутер вызывает её **до** показа страницы, ждёт результат и кладёт его в `projectRoute.useLoaderData()`. Страница не рисуется «пустой, а потом заполняется»: данные уже на месте (или показан `pendingComponent`).',
      },
      {
        title: 'Откуда в loader параметры и «зависимости»',
        text: 'Из адреса loader видит только `params`. Search-параметры (`?status=…`) он **не видит напрямую**: их нужно передать явно через `loaderDeps`. Это не прихоть: по `params` + `deps` роутер понимает, «те же ли это данные», и решает, грузить ли заново.',
        code: `loaderDeps: ({ search }) => ({ status: search.status }),
loader: async ({ params, deps }) => { /* params.projectId, deps.status */ }`,
      },
      {
        title: 'Параллельно',
        text: 'Проект и задачи не зависят друг от друга, значит, и ждать их друг за другом незачем: `Promise.all([...])`. Иначе время загрузки сложится — «водопад». Сигнал `abortController.signal` отдаём в запросы: ушёл человек со страницы — роутер отменит ненужное.',
      },
      {
        title: '404 — это notFound()',
        text: 'Если проекта нет, нужно не «ошибка», а «не найдено». `throw notFound()` покажет `notFoundComponent` **этого** маршрута — внутри своих родителей, а не вместо всей страницы. Ошибки сети и 500 пробрасываем дальше: ими займётся `errorComponent`.',
      },
    ],
    mistakes: [
      'Забыть `loaderDeps`: смена фильтра меняет адрес, но данные остаются старыми (с точки зрения loader ничего не поменялось).',
      'Ждать запросы по очереди (`await` один за другим) — страница открывается вдвое дольше.',
      'Проглотить любую ошибку и показать «не найдено»: 500 и обрыв сети тоже превратятся в «проекта нет».',
      'Не передать `signal`: запрос уже ненужной страницы продолжает идти.',
    ],
  },
  hints: [
    'Сначала `loaderDeps: ({ search }) => ({ status: search.status })`, потом в `loader` бери `deps.status`.',
    '`const [project, tasks] = await Promise.all([ ... ])` — оба запроса стартуют сразу. `{ signal: abortController.signal }` — последний аргумент каждого.',
    'Проверка `Number.isInteger(params.projectId)` — до запросов. `catch (e)`: у `ApiError` есть `status`; для 404 — `throw notFound()`, иначе `throw e`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 4. authBeforeLoad: защита маршрутов и безопасный возврат
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const AUTH_IMPORTS =
  TSR('createRootRouteWithContext, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, redirect, useRouter');

const AUTH_COMMON = `
// ── routes.jsx ───────────────────────────────────────────────────────────────────────────────────
// В контексте роутера лежит auth = { user }. Сессию «держит» объект auth: вход пишет в auth.user.
const rootRoute = createRootRouteWithContext()({ component: () => <Outlet /> });

function LoginPage() {
  const { redirect: back } = loginRoute.useSearch();
  const { auth } = loginRoute.useRouteContext();
  const router = useRouter();
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    try {
      const { user } = await api.users.login(form.get('email'), form.get('password'));
      auth.user = user;
      router.history.push(safeRedirect(back));
    } catch (err) {
      setError(err.data?.message ?? 'Ошибка входа');
    }
  }
  return (
    <form onSubmit={submit}>
      <h1>Вход</h1>
      <input name="email" aria-label="Почта" />
      <input name="password" type="password" aria-label="Пароль" />
      <button>Войти</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <h1>Кабинет</h1> });
const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'login',
  validateSearch: (s) => ({ redirect: typeof s.redirect === 'string' ? s.redirect : undefined }),
  component: LoginPage,
});
const forbiddenRoute = createRoute({ getParentRoute: () => rootRoute, path: 'forbidden', component: () => <h1>Нет доступа</h1> });
`;

const AUTH_TAIL = `
const routeTree = rootRoute.addChildren([
  homeRoute,
  loginRoute,
  forbiddenRoute,
  authRoute.addChildren([settingsRoute, adminRoute]),
]);

export function makeRouter(path, user = null) {
  const auth = { user };
  return createRouter({ routeTree, context: { auth }, history: createMemoryHistory({ initialEntries: [path] }) });
}
` + APP('/settings');

const AUTH_STARTER = `
// ── features/auth/guards.js ──────────────────────────────────────────────────────────────────────
// 1) requireUser({ context, location }) — для beforeLoad слоя «только для вошедших»:
//    нет context.auth.user → throw redirect({ to: '/login', search: { redirect: location.href } });
//    есть → вернуть { user }: это добавится в контекст всех дочерних маршрутов.
// 2) requireAdmin({ context }) — для маршрута /admin: context.user.role не 'admin' → redirect на /forbidden.
// 3) safeRedirect(value) — куда вернуть после входа: только внутренний путь, начинающийся с одного '/'
//    ('/settings?tab=1' → как есть). Всё остальное (undefined, 'https://evil.com', '//evil.com', '/\\\\evil.com') → '/'.
export function requireUser({ context, location }) {}

export function requireAdmin({ context }) {}

export function safeRedirect(value) {
  return value;
}

// ── routes (продолжение) ─────────────────────────────────────────────────────────────────────────
// Подключи guards: authRoute — слой без пути (id), у которого beforeLoad = requireUser; у adminRoute — requireAdmin.
const authRoute = createRoute({ getParentRoute: () => rootRoute, id: '_auth', component: () => <Outlet /> });
const settingsRoute = createRoute({
  getParentRoute: () => authRoute,
  path: 'settings',
  component: () => <h1>Привет, {settingsRoute.useRouteContext().user?.name}</h1>,
});
const adminRoute = createRoute({ getParentRoute: () => authRoute, path: 'admin', component: () => <h1>Пользователи</h1> });
`;

const AUTH_SOLUTION = `
// ── features/auth/guards.js ──────────────────────────────────────────────────────────────────────
export function requireUser({ context, location }) {
  if (!context.auth.user) {
    // href — адрес целиком, вместе с ?search и #hash: вернёмся ровно туда, откуда выгнали.
    throw redirect({ to: '/login', search: { redirect: location.href } });
  }
  return { user: context.auth.user };
}

export function requireAdmin({ context }) {
  // Родитель (_auth) уже отработал: context.user есть.
  if (context.user.role !== 'admin') throw redirect({ to: '/forbidden' });
}

export function safeRedirect(value) {
  // Один слэш в начале — внутренний путь. '//host' и 'https://host' ведут на чужой сайт, '/\\\\host' браузер читает как '//host'.
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\\\')) return value;
  return '/';
}

// ── routes (продолжение) ─────────────────────────────────────────────────────────────────────────
const authRoute = createRoute({ getParentRoute: () => rootRoute, id: '_auth', beforeLoad: requireUser, component: () => <Outlet /> });
const settingsRoute = createRoute({
  getParentRoute: () => authRoute,
  path: 'settings',
  component: () => <h1>Привет, {settingsRoute.useRouteContext().user?.name}</h1>,
});
const adminRoute = createRoute({
  getParentRoute: () => authRoute,
  path: 'admin',
  beforeLoad: requireAdmin,
  component: () => <h1>Пользователи</h1>,
});
`;

export const authBeforeLoad = exercise({
  id: 'tsr-basics-auth-before-load',
  title: '🔧 Защита маршрутов: beforeLoad, возврат после входа, роль',
  level: 'S',
  env: 'react',
  starter: AUTH_IMPORTS + AUTH_COMMON + AUTH_STARTER + AUTH_TAIL,
  solution: AUTH_IMPORTS + AUTH_COMMON + AUTH_SOLUTION + AUTH_TAIL,
  tests: `
beforeEach(() => {
  api.delay = 20;
});
const user = userEvent.setup();
const tOpen = (path, who) => {
  const router = makeRouter(path, who);
  render(<RouterProvider router={router} />);
  return router;
};
const tWho = async (email) => (await api.users.login(email, 'secret')).user;
const tLogin = async (email, password = 'secret') => {
  await user.type(await screen.findByLabelText('Почта', {}, { timeout: 250 }), email);
  await user.type(screen.getByLabelText('Пароль'), password);
  await user.click(screen.getByRole('button', { name: 'Войти' }));
};

it('аноним на /settings уходит на вход с адресом возврата', async () => {
  const router = tOpen('/settings');
  expect(await screen.findByRole('heading', { name: 'Вход' }, { timeout: 250 })).toBeTruthy();
  expect(router.state.location.href).toBe('/login?redirect=%2Fsettings');
});

it('вошедший менеджер видит настройки со своим именем из контекста', async () => {
  const manager = await tWho('user2@shop.test');
  tOpen('/settings', manager);
  expect(await screen.findByRole('heading', { name: 'Привет, ' + manager.name }, { timeout: 250 })).toBeTruthy();
});

it('после входа возвращает на страницу, откуда выгнали, вместе с search', async () => {
  const router = tOpen('/settings?tab=profile');
  await tLogin('user2@shop.test');
  expect(await screen.findByRole('heading', { name: /^Привет/ }, { timeout: 600 })).toBeTruthy();
  expect(router.state.location.href).toBe('/settings?tab=profile');
});

it('неверный пароль — остаёмся на входе с сообщением', async () => {
  const router = tOpen('/settings');
  await tLogin('user2@shop.test', 'wrong');
  expect((await screen.findByRole('alert', {}, { timeout: 600 })).textContent).toBe('Неверный логин или пароль');
  expect(router.state.location.pathname).toBe('/login');
});

it('менеджеру /admin закрыт: уходит на /forbidden', async () => {
  const router = tOpen('/admin', await tWho('user2@shop.test'));
  expect(await screen.findByRole('heading', { name: 'Нет доступа' }, { timeout: 250 })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/forbidden');
});

it('админ видит /admin', async () => {
  tOpen('/admin', await tWho('user1@shop.test'));
  expect(await screen.findByRole('heading', { name: 'Пользователи' }, { timeout: 250 })).toBeTruthy();
});

it('аноним на /admin: сначала вход, потом (если админ) — страница', async () => {
  tOpen('/admin');
  await tLogin('user1@shop.test');
  expect(await screen.findByRole('heading', { name: 'Пользователи' }, { timeout: 600 })).toBeTruthy();
});

it('чужой адрес возврата не принимается', async () => {
  const router = tOpen('/login?redirect=https%3A%2F%2Fevil.example');
  await tLogin('user2@shop.test');
  expect(await screen.findByRole('heading', { name: 'Кабинет' }, { timeout: 600 })).toBeTruthy();
  expect(router.state.location.href).toBe('/');
});

it('safeRedirect: что пропускает, что нет', () => {
  expect(safeRedirect('/projects/2?status=done')).toBe('/projects/2?status=done');
  expect(safeRedirect('/')).toBe('/');
  expect(safeRedirect(undefined)).toBe('/');
  expect(safeRedirect('')).toBe('/');
  expect(safeRedirect('settings')).toBe('/');
  expect(safeRedirect('https://evil.example')).toBe('/');
  expect(safeRedirect('//evil.example')).toBe('/');
  expect(safeRedirect('/\\\\evil.example')).toBe('/');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Где ставить проверку',
        text: 'Не в каждом компоненте, а на **слое без пути** `_auth`: у него нет `path`, только `id`. Адреса дочерних маршрутов от него не меняются (`/settings`, а не `/_auth/settings`), но проверка `beforeLoad` слоя выполняется перед всеми детьми. Поставил один раз — закрыл весь раздел.',
      },
      {
        title: 'beforeLoad и redirect',
        text: '`beforeLoad` запускается до загрузки данных и до показа. Он получает `context` (то, что мы положили в `createRouter({ context })`) и `location` (куда идёт человек). `throw redirect(...)` останавливает переход и отправляет в другое место. В `search.redirect` кладём `location.href`: так после входа вернёмся ровно сюда.',
        code: `throw redirect({ to: '/login', search: { redirect: location.href } });`,
      },
      {
        title: 'Что вернул beforeLoad — попадает в контекст детей',
        text: '`return { user }` добавляет `user` в `context` всех дочерних маршрутов (их `beforeLoad`, `loader` и `useRouteContext()`). Поэтому `requireAdmin` уже читает `context.user` и не лезет в хранилище сам.',
      },
      {
        title: 'Возврат после входа — только на свой сайт',
        text: 'Адрес возврата приходит из адресной строки — его может подделать кто угодно. Ссылка `/login?redirect=https://evil.example` после входа отправила бы человека на чужой сайт. Правило простое: свой путь — это строка, которая начинается с `/` и **не** с `//` (две косые — «любой сайт») и не с `/\\\\` (браузер читает как `//`).',
      },
    ],
    mistakes: [
      'Проверять вход в компонентах: сначала мелькает закрытая страница, потом выкидывает; данные уже загружены.',
      'Сравнивать роль в `beforeLoad` ребёнка, но забыть, что без родительского слоя `context.user` не существует.',
      'Класть в `redirect` только `location.pathname`: теряется `?tab=profile`.',
      'Слепо верить `search.redirect` — «открытое перенаправление».',
    ],
  },
  hints: [
    '`requireUser`: `if (!context.auth.user) throw redirect({ to: \'/login\', search: { redirect: location.href } }); return { user: context.auth.user };`',
    '`requireAdmin` читает `context.user` — он появился из `beforeLoad` слоя `_auth`. Подключи функции полем `beforeLoad` у `authRoute` и `adminRoute`.',
    '`safeRedirect`: `typeof value === \'string\'`, начинается с `/`, но не с `//` и не с `/\\\\`; иначе `\'/\'`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 5. notFoundProject: notFound, errorComponent и повтор
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const NF_IMPORTS =
  TSR('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link, notFound, useRouter');

const NF_COMMON = `
// ── routes.jsx ───────────────────────────────────────────────────────────────────────────────────
function Shell() {
  return (
    <div>
      <nav aria-label="Кабинет"><Link to="/">Все проекты</Link></nav>
      <Outlet />
    </div>
  );
}
function ProjectPage() {
  const project = projectRoute.useLoaderData();
  return <h1>{project.title}</h1>;
}

const rootRoute = createRootRoute({ component: Shell, notFoundComponent: () => <p>Страница не найдена</p> });
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => <p>Выберите проект</p> });
`;

const NF_TAIL = `
const routeTree = rootRoute.addChildren([homeRoute, projectRoute]);

export function makeRouter(path) {
  return createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
}
` + APP('/projects/2');

const NF_STARTER = `
// Контракт маршрута проекта (параметр projectId остаётся СТРОКОЙ):
//   • loader: не целое положительное число или сервер ответил 404 (ApiError со status 404) → throw notFound();
//     другие ошибки (500, обрыв сети) пробросить как есть;
//   • notFoundComponent: <p role="alert"> «Проект №<projectId> не найден.» и ссылка «К списку» на «/»
//     (id берём из projectRoute.useParams(): в notFoundComponent данные loader недоступны);
//   • errorComponent: <div role="alert"> с текстом «Не удалось загрузить проект» и кнопкой «Повторить»,
//     которая заново запускает загрузку (router.invalidate()).
const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'projects/$projectId',
  loader: ({ params }) => api.projects.get(Number(params.projectId)),
  component: ProjectPage,
});
`;

const NF_SOLUTION = `
const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'projects/$projectId',
  loader: async ({ params }) => {
    const id = Number(params.projectId);
    if (!Number.isInteger(id) || id < 1) throw notFound();
    try {
      return await api.projects.get(id);
    } catch (e) {
      if (e && e.status === 404) throw notFound();
      throw e;
    }
  },
  component: ProjectPage,
  // notFound() ловит ближайший notFoundComponent вверх по дереву: этот — свой, поэтому Shell остаётся на месте.
  notFoundComponent: function ProjectNotFound() {
    const { projectId } = projectRoute.useParams();
    return (
      <p role="alert">
        Проект №{projectId} не найден. <Link to="/">К списку</Link>
      </p>
    );
  },
  errorComponent: function ProjectError() {
    const router = useRouter();
    return (
      <div role="alert">
        <p>Не удалось загрузить проект</p>
        <button onClick={() => router.invalidate()}>Повторить</button>
      </div>
    );
  },
});
`;

export const notFoundProject = exercise({
  id: 'tsr-basics-not-found-project',
  title: '404 проекта и сбой сети: notFound, errorComponent, «Повторить»',
  level: 'M',
  env: 'react',
  starter: NF_IMPORTS + NF_COMMON + NF_STARTER + NF_TAIL,
  solution: NF_IMPORTS + NF_COMMON + NF_SOLUTION + NF_TAIL,
  tests: `
beforeEach(() => {
  api.delay = 20;
});
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};

it('существующий проект — заголовок', async () => {
  tOpen('/projects/2');
  expect(await screen.findByRole('heading', { name: 'Админка' }, { timeout: 500 })).toBeTruthy();
});

it('проекта нет на сервере — сообщение с номером, навигация корня на месте', async () => {
  tOpen('/projects/99');
  const alert = await screen.findByRole('alert', {}, { timeout: 500 });
  expect(alert.textContent).toContain('Проект №99 не найден.');
  expect(screen.getByRole('navigation', { name: 'Кабинет' })).toBeTruthy();
  expect(screen.queryByText('Страница не найдена')).toBeNull();
});

it('в notFoundComponent есть рабочая ссылка «К списку»', async () => {
  const router = tOpen('/projects/99');
  await screen.findByRole('alert', {}, { timeout: 500 });
  fireEvent.click(screen.getByRole('link', { name: 'К списку' }));
  expect(await screen.findByText('Выберите проект', {}, { timeout: 500 })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/');
});

it('id не число и не положительный — тоже «не найден», без запросов к серверу', async () => {
  tOpen('/projects/abc');
  expect((await screen.findByRole('alert', {}, { timeout: 500 })).textContent).toContain('Проект №abc не найден.');
  expect(api.log.length).toBe(0);
  document.body.innerHTML = '';
  tOpen('/projects/0');
  expect((await screen.findByRole('alert', {}, { timeout: 500 })).textContent).toContain('Проект №0 не найден.');
  expect(api.log.length).toBe(0);
});

it('неизвестный адрес — 404 корня', async () => {
  tOpen('/nowhere');
  expect(await screen.findByText('Страница не найдена', {}, { timeout: 500 })).toBeTruthy();
});

it('сбой сервера — «Не удалось загрузить проект», это не «не найден»', async () => {
  api.failNext(1, 500);
  tOpen('/projects/2');
  const alert = await screen.findByRole('alert', {}, { timeout: 500 });
  expect(alert.textContent).toContain('Не удалось загрузить проект');
  expect(alert.textContent).not.toContain('не найден');
});

it('«Повторить» запускает загрузку заново и показывает проект', async () => {
  api.failNext(1, 500);
  tOpen('/projects/2');
  await screen.findByRole('alert', {}, { timeout: 500 });
  fireEvent.click(screen.getByRole('button', { name: 'Повторить' }));
  expect(await screen.findByRole('heading', { name: 'Админка' }, { timeout: 800 })).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два разных «плохо»',
        text: '«Проекта нет» (404) — штатная ситуация, пользователь просто попал не туда. «Сервер упал» (500, обрыв) — сбой, его можно повторить. Роутер различает их: для первого — `notFound()` и `notFoundComponent`, для второго — любое другое исключение и `errorComponent`.',
      },
      {
        title: 'notFound() изнутри loader',
        text: '`throw notFound()` — не ошибка, а сигнал роутеру: «не найдено». Он ищет **ближайший вверх по дереву** `notFoundComponent` и рисует его на месте этого маршрута. У нашего маршрута он свой — поэтому `Shell` (навигация) остаётся на экране, а не заменяется страницей-заглушкой всего сайта.',
        code: `if (!Number.isInteger(id) || id < 1) throw notFound();`,
      },
      {
        title: 'Что доступно в notFoundComponent',
        text: 'Данных loader там **нет** (он не вернулся). Зато адрес известен: `projectRoute.useParams()`. Поэтому «Проект №99 не найден» собираем из параметра.',
      },
      {
        title: 'Повторить',
        text: '`errorComponent` рисуется вместо страницы. Кнопка «Повторить» вызывает `router.invalidate()` — роутер считает все данные устаревшими и запускает загрузку заново. Если на этот раз всё хорошо, ошибка исчезает.',
        code: `<button onClick={() => router.invalidate()}>Повторить</button>`,
      },
    ],
    mistakes: [
      'Ловить любую ошибку и бросать `notFound()`: упавший сервер превращается в «проекта нет».',
      'Читать `useLoaderData()` в `notFoundComponent`: там `undefined`.',
      'Не дать маршруту свой `notFoundComponent`: «не найден» уйдёт наверх, и вместо вашей страницы появится заглушка корня.',
      'Считать, что `reset` из `errorComponent` перезапустит loader: он только сбрасывает границу ошибки; данные грузит `router.invalidate()`.',
    ],
  },
  hints: [
    'В `catch (e)` у `ApiError` есть `e.status`. `404` → `throw notFound()`, остальное → `throw e`.',
    '`notFoundComponent` и `errorComponent` — поля маршрута. Хуки внутри них (`useRouter`, `useParams`) работают как в обычном компоненте — дай функции имя.',
    'Кнопка «Повторить»: `useRouter()` и `router.invalidate()`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 6. stringParamBug: параметр — всегда строка
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const STR_BUG = `
// ── routes.jsx ───────────────────────────────────────────────────────────────────────────────────
const TASKS = [
  { id: 1, projectId: 1, title: 'Вёрстка каталога' },
  { id: 2, projectId: 2, title: 'Таблица заказов' },
  { id: 3, projectId: 2, title: 'Фильтры в адресе' },
  { id: 4, projectId: 3, title: 'Push-уведомления' },
];

function ProjectPage() {
  const { projectId } = projectRoute.useParams();
  const mine = TASKS.filter((t) => t.projectId === projectId);
  return (
    <section>
      <h1>Задач в проекте: {mine.length}</h1>
      <ul>{mine.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
    </section>
  );
}

const rootRoute = createRootRoute({ component: () => <Outlet /> });
const projectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'projects/$projectId',
  component: ProjectPage,
});
const routeTree = rootRoute.addChildren([projectRoute]);

export function makeRouter(path) {
  return createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
}
`;

const STR_SOLUTION = STR_BUG.replace(
  `  path: 'projects/$projectId',
  component: ProjectPage,`,
  `  path: 'projects/$projectId',
  // В адресе всё — текст. Превращаем в число один раз, на входе; дальше по приложению id уже число.
  params: {
    parse: (raw) => ({ projectId: Number(raw.projectId) }),
    stringify: (p) => ({ projectId: String(p.projectId) }),
  },
  component: ProjectPage,`,
);

const STR_IMPORTS = TSR('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet');
const STR_COMMENT = `// 🐞 Страница проекта 2 пишет «Задач в проекте: 0», хотя в TASKS их две. Найди причину и исправь —
// в одном месте, внутри описания маршрута (список TASKS и компонент менять не нужно).
`;

export const stringParamBug = exercise({
  id: 'tsr-basics-string-param-bug',
  title: '🐞 «Задач в проекте: 0» — параметр из адреса',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: STR_IMPORTS + STR_COMMENT + STR_BUG + APP('/projects/2'),
  solution: STR_IMPORTS + STR_SOLUTION + APP('/projects/2'),
  tests: `
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};

it('проект 2 — две задачи', async () => {
  tOpen('/projects/2');
  expect(await screen.findByRole('heading', { name: 'Задач в проекте: 2' }, { timeout: 500 })).toBeTruthy();
  expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Таблица заказов', 'Фильтры в адресе']);
});

it('проект 3 — одна задача', async () => {
  tOpen('/projects/3');
  expect(await screen.findByRole('heading', { name: 'Задач в проекте: 1' }, { timeout: 500 })).toBeTruthy();
});

it('проект без задач — ноль и пустой список', async () => {
  tOpen('/projects/4');
  expect(await screen.findByRole('heading', { name: 'Задач в проекте: 0' }, { timeout: 500 })).toBeTruthy();
  expect(screen.queryAllByRole('listitem').length).toBe(0);
});

it('router.state: параметр — число, адрес собирается обратно в строку', async () => {
  const router = tOpen('/projects/2');
  await screen.findByRole('heading', { name: 'Задач в проекте: 2' }, { timeout: 500 });
  expect(router.state.matches.at(-1).params).toEqual({ projectId: 2 });
  expect(router.buildLocation({ to: '/projects/$projectId', params: { projectId: 3 } }).href).toBe('/projects/3');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизведи',
        text: 'Открой `/projects/2`: «Задач: 0». В `TASKS` у проекта 2 две задачи, значит, фильтр `t.projectId === projectId` ничего не нашёл. Посмотри, что именно сравнивается.',
      },
      {
        title: 'Что лежит в projectId',
        text: 'Всё, что роутер достаёт из адреса, — **текст**. `projectId` равен строке `\'2\'`, а `t.projectId` — число `2`. Строгое сравнение `===` разных типов всегда ложно, ошибки при этом нет — просто пустой список.',
        code: `'2' === 2 // false`,
      },
      {
        title: 'Чинить один раз и на входе',
        text: 'Можно написать `Number(projectId)` в компоненте, но тогда его придётся повторять в каждом месте, где читается параметр. Правильнее задать в маршруте `params: { parse, stringify }`: `parse` превращает текст адреса в число, `stringify` — обратно (для `Link`). Дальше по приложению `projectId` — число.',
        code: `params: {
  parse: (raw) => ({ projectId: Number(raw.projectId) }),
  stringify: (p) => ({ projectId: String(p.projectId) }),
},`,
      },
    ],
    mistakes: [
      'Заменить `===` на `==` в компоненте: сравнение заработает, но привычка сравнивать строку с числом станет следующим багом.',
      'Написать `parse` и забыть, что адрес должен собираться обратно: для чисел умолчание справляется, а для дат или slug без `stringify` в ссылку попадёт не тот формат.',
      'Приводить тип в нескольких местах (`Number(...)` в компоненте, в loader, в ссылках) — одно из них потом забудут.',
    ],
  },
  hints: [
    'Выведи `typeof projectId` — увидишь `string`. А у `t.projectId` — число.',
    'Маршрут умеет преобразовывать параметры: поле `params` с функциями `parse` и `stringify`.',
    '`parse` получает объект со строками и возвращает объект с готовыми значениями: `{ projectId: Number(raw.projectId) }`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Квизы
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const typeQuiz = quiz({
  id: 'tsr-basics-type-quiz',
  level: 'M',
  question:
    'В проекте есть маршруты `/` и `/projects/$projectId` (у второго `validateSearch` разрешает `status`: `\'todo\' | \'doing\' | \'done\'`), и роутер зарегистрирован через `declare module … Register`. Сколько из пяти ссылок TypeScript отвергнет при проверке (`tsc`)?',
  code: `<Link to="/projects/$projectId" params={{ projectId: '1' }} search={{ status: 'done' }}>1</Link>
<Link to="/project/$projectId" params={{ projectId: '1' }} search={{ status: 'done' }}>2</Link>
<Link to="/projects/$projectId" search={{ status: 'done' }}>3</Link>
<Link to="/projects/$projectId" params={{ projectId: '1' }} search={{ status: 'finished' }}>4</Link>
<Link to="/projects/$projectId" params={{ id: '1' }} search={{ status: 'done' }}>5</Link>`,
  options: [
    { text: 'Ни одной: адреса — строки, их проверяют только в браузере', explain: 'Не так: с `Register` роутер знает все пути, имена параметров и допустимый `search` на этапе компиляции.' },
    { text: 'Одну — со второй ссылкой (опечатка в пути)', explain: 'Опечатка в пути — лишь одна из четырёх ошибок. Компилятор проверяет ещё и `params`, и `search`.' },
    {
      text: 'Четыре: со 2-й по 5-ю',
      correct: true,
      explain: 'Проверено компилятором. 2: путь `\'/project/$projectId\'` не из списка (в подсказке — «Did you mean "/projects/$projectId"?»); 3: нет обязательного `params`; 4: `\'finished\'` не входит в `\'todo\' | \'doing\' | \'done\'`; 5: в `params` нет поля `id` (есть `projectId`). Верна только первая.',
    },
    { text: 'Две: путь и параметры, а `search` не проверяется', explain: 'Проверяется: тип `search` берётся из `validateSearch` маршрута. Значение `\'finished\'` компилятор отвергнет.' },
  ],
});

export const staleQuiz = quiz({
  id: 'tsr-basics-stale-quiz',
  level: 'M',
  question:
    'У маршрута `/p/$id` есть `loaderDeps` от `search.status`, `loader` считает свои вызовы. Пользователь открывает `/p/1` (status todo), переходит на `?status=done`, затем возвращается на `?status=todo`. Сколько раз выполнится loader с настройками по умолчанию, и как изменится число, если задать `defaultStaleTime: 60_000`?',
  options: [
    { text: 'По умолчанию 2, со `staleTime` — 2', explain: 'При нулевом `staleTime` возврат на уже открытый адрес — это снова загрузка, поэтому будет не 2.' },
    { text: 'По умолчанию 3, со `staleTime` — 3', explain: '`staleTime` как раз для этого: пока данные «свежие», возвращаясь к тем же `params` и `deps`, роутер берёт их из кэша.' },
    {
      text: 'По умолчанию 3, со `staleTime` 60 с — 2',
      correct: true,
      explain: 'Проверено запуском. По умолчанию `staleTime` = 0: данные устаревают сразу, возврат на `?status=todo` запускает loader в третий раз. Со `staleTime` 60 с данные для `todo` ещё свежие (остались в кэше с первого захода), поэтому loader вызывался только для `todo` и `done`.',
    },
    { text: 'По умолчанию 2, со `staleTime` — 1', explain: 'Первый вход и `done` — разные данные (разные `deps`), их оба надо загрузить. Один вызов был бы только без `loaderDeps`.' },
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Песочница: весь кабинет
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const cabinetDemo = playground({
  id: 'tsr-basics-cabinet-demo',
  env: 'react',
  title: 'Кабинет на TanStack Router: проекты, задачи с фильтром, вход, 404 и сбои',
  code: `import { useState } from 'react';
import {
  createRootRouteWithContext, createRoute, createRouter, createMemoryHistory, RouterProvider,
  Outlet, Link, redirect, notFound, useRouter,
} from '@tanstack/react-router';
import { AddressBar } from '@academy/address-bar';
import { api, TASK_STATUS_LABELS } from '@academy/api';

api.delay = 500; // чтобы увидеть pendingComponent и сбои

// ── features/auth ────────────────────────────────────────────────────────────────────────────────
// Вход: user1@shop.test / secret (админ) или user2@shop.test / secret (менеджер).
const auth = { user: null };

function requireUser({ context, location }) {
  if (!context.auth.user) throw redirect({ to: '/login', search: { redirect: location.href } });
  return { user: context.auth.user };
}
function safeRedirect(v) {
  return typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : '/';
}

// ── routes ───────────────────────────────────────────────────────────────────────────────────────
const STATUSES = ['todo', 'doing', 'done'];

function Shell() {
  const router = useRouter();
  return (
    <div>
      <nav style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <Link to="/" activeOptions={{ exact: true }} activeProps={{ style: { fontWeight: 700 } }}>Проекты</Link>
        <Link to="/settings" activeProps={{ style: { fontWeight: 700 } }}>Настройки</Link>
        <span style={{ marginLeft: 'auto' }}>
          {auth.user ? auth.user.name + ' ' : 'гость '}
          <button onClick={() => { api.failNext(1, 500); router.invalidate(); }}>Сломать следующий запрос</button>
        </span>
      </nav>
      <Outlet />
    </div>
  );
}

const rootRoute = createRootRouteWithContext()({
  component: Shell,
  notFoundComponent: () => <p>Страница не найдена</p>,
  pendingComponent: () => <p>Грузим…</p>,
});

const authRoute = createRoute({ getParentRoute: () => rootRoute, id: '_auth', beforeLoad: requireUser, component: () => <Outlet /> });

const projectsRoute = createRoute({
  getParentRoute: () => authRoute,
  path: '/',
  loader: () => api.projects.list(),
  pendingMs: 0,
  component: function Projects() {
    const projects = projectsRoute.useLoaderData();
    return (
      <ul>
        {projects.map((p) => (
          <li key={p.id}>
            <Link to="/projects/$projectId" params={{ projectId: p.id }} search={{ status: 'todo' }} preload="intent">{p.title}</Link>
          </li>
        ))}
      </ul>
    );
  },
});

const projectRoute = createRoute({
  getParentRoute: () => authRoute,
  path: 'projects/$projectId',
  params: {
    parse: (raw) => ({ projectId: Number(raw.projectId) }),
    stringify: (p) => ({ projectId: String(p.projectId) }),
  },
  validateSearch: (s) => ({ status: STATUSES.includes(s.status) ? s.status : 'todo' }),
  loaderDeps: ({ search }) => ({ status: search.status }),
  pendingMs: 0,
  loader: async ({ params, deps, abortController }) => {
    if (!Number.isInteger(params.projectId)) throw notFound();
    const opts = { signal: abortController.signal };
    try {
      const [project, tasks] = await Promise.all([
        api.projects.get(params.projectId, opts),
        api.tasks.list({ projectId: params.projectId, status: deps.status, pageSize: 100 }, opts),
      ]);
      return { project, tasks };
    } catch (e) {
      if (e && e.status === 404) throw notFound();
      throw e;
    }
  },
  notFoundComponent: () => <p role="alert">Проект не найден. <Link to="/">К списку</Link></p>,
  errorComponent: function Err() {
    const router = useRouter();
    return <p role="alert">Не удалось загрузить. <button onClick={() => router.invalidate()}>Повторить</button></p>;
  },
  component: function Project() {
    const { project, tasks } = projectRoute.useLoaderData();
    return (
      <article>
        <h2 style={{ color: project.color }}>{project.title}</h2>
        <nav>
          {STATUSES.map((s) => (
            <Link key={s} to="/projects/$projectId" params={{ projectId: project.id }} search={{ status: s }}
              activeOptions={{ exact: true }} activeProps={{ style: { fontWeight: 700 } }} style={{ marginRight: 8 }}>
              {TASK_STATUS_LABELS[s]}
            </Link>
          ))}
        </nav>
        <p>Задач: {tasks.total}</p>
        <ul>{tasks.items.map((t) => <li key={t.id}>{t.title}</li>)}</ul>
      </article>
    );
  },
});

const settingsRoute = createRoute({
  getParentRoute: () => authRoute,
  path: 'settings',
  component: () => <p>Настройки пользователя {settingsRoute.useRouteContext().user.name}</p>,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'login',
  validateSearch: (s) => ({ redirect: typeof s.redirect === 'string' ? s.redirect : undefined }),
  component: function Login() {
    const { redirect: back } = loginRoute.useSearch();
    const router = useRouter();
    const [error, setError] = useState('');
    async function submit(e) {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      try {
        auth.user = (await api.users.login(f.get('email'), f.get('password'))).user;
        router.history.push(safeRedirect(back));
      } catch (err) {
        setError(err.data?.message ?? 'Ошибка входа');
      }
    }
    return (
      <form onSubmit={submit}>
        <h2>Вход</h2>
        <input name="email" aria-label="Почта" defaultValue="user2@shop.test" />
        <input name="password" type="password" aria-label="Пароль" defaultValue="secret" />
        <button>Войти</button>
        {error && <p role="alert">{error}</p>}
      </form>
    );
  },
});

const routeTree = rootRoute.addChildren([
  authRoute.addChildren([projectsRoute, projectRoute, settingsRoute]),
  loginRoute,
]);

const router = createRouter({
  routeTree,
  context: { auth },
  defaultPreload: false,
  history: createMemoryHistory({ initialEntries: ['/projects/2?status=doing'] }),
});

export default function App() {
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`,
});
