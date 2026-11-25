import { exercise, playground, quiz } from '../../src/data/types';

// Практикум по TanStack Router 1.170 (env 'react'): таблица задач — фильтры, сортировка и страница в адресе,
// карточка задачи в модальном окне поверх списка (mask), связка с TanStack Query. Данные — `@academy/api`
// (40 задач: «К работе» 13, «В работе» 13, «Готово» 14), история — в памяти, адресная строка — `AddressBar`.
// Код задач и тестов — одна область видимости: тестовые помощники называются `t…`.

const SEARCH_SCHEMA = `z.object({
    q: z.coerce.string().catch('').default(''),
    status: z.enum(['all', 'todo', 'doing', 'done']).catch('all').default('all'),
    sort: z.enum(['-createdAt', 'priority', 'title']).catch('-createdAt').default('-createdAt'),
    page: z.number().int().min(1).catch(1).default(1),
  })`;

const STRIP = `{ middlewares: [stripSearchParams({ q: '', status: 'all', sort: '-createdAt', page: 1 })] }`;

const IMPORTS = (names: string, extra = '') => `import { useState } from 'react';
import { z } from 'zod';
${extra}import { ${names} } from '@tanstack/react-router';
import { AddressBar } from '@academy/address-bar';
import { api, TASK_STATUS_LABELS } from '@academy/api';
`;

const APP = (path: string, queryClient = false) =>
  queryClient
    ? `
export default function App() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } }));
  const [router] = useState(() => makeRouter('${path}', queryClient));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`
    : `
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

const MAKE_ROUTER = `
export function makeRouter(path) {
  return createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [path] }) });
}
`;

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 1. tableSearch: validateSearch с дефолтами и «чистый» адрес
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const TS_IMPORTS = IMPORTS('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, stripSearchParams');

const TS_PAGE = `
// ── pages.jsx ────────────────────────────────────────────────────────────────────────────────────
const STATUS_TITLES = { all: 'Все', todo: 'К работе', doing: 'В работе', done: 'Готово' };
const SORT_TITLES = { '-createdAt': 'Сначала новые', priority: 'По приоритету', title: 'По названию' };

function TasksPage() {
  const { q, status, sort, page } = tasksRoute.useSearch();
  return (
    <section>
      <h1>Задачи</h1>
      <dl>
        <dt>Поиск</dt><dd>{q === '' ? '—' : q}</dd>
        <dt>Статус</dt><dd>{STATUS_TITLES[status]}</dd>
        <dt>Сортировка</dt><dd>{SORT_TITLES[sort]}</dd>
        <dt>Страница</dt><dd>{page}</dd>
      </dl>
    </section>
  );
}
`;

const TS_ROUTES = (body: string) => `
// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
const rootRoute = createRootRoute({ component: () => <Outlet /> });

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks',
${body}
  component: TasksPage,
});

const routeTree = rootRoute.addChildren([tasksRoute]);
`;

const TS_STARTER =
  TS_IMPORTS +
  TS_PAGE +
  `
// Адрес таблицы — её состояние: /tasks?status=done&sort=priority&page=2&q=ошибка
// Контракт search (в адресе всё необязательно, а у страницы значения есть всегда):
//   q      — строка поиска, по умолчанию ''
//   status — 'all' | 'todo' | 'doing' | 'done', по умолчанию 'all'
//   sort   — '-createdAt' | 'priority' | 'title', по умолчанию '-createdAt'
//   page   — целое число от 1, по умолчанию 1
// Мусор в адресе (?page=abc, ?page=0, ?page=2.5, ?status=bogus) не ломает страницу: берётся значение по умолчанию.
// Значения по умолчанию в адресе не пишутся: /tasks?page=abc превращается в /tasks.
` +
  TS_ROUTES(`  validateSearch: (search) => search, // сейчас: что пришло, то и есть`) +
  MAKE_ROUTER +
  APP('/tasks?status=done&page=2');

const TS_SOLUTION =
  TS_IMPORTS +
  TS_PAGE +
  TS_ROUTES(`  validateSearch: ${SEARCH_SCHEMA},
  // Убираем из адреса то, что равно значению по умолчанию: адрес остаётся коротким.
  search: ${STRIP},`) +
  MAKE_ROUTER +
  APP('/tasks?status=done&page=2');

export const tableSearch = exercise({
  id: 'tsr-practice-table-search',
  title: 'Search таблицы: схема с дефолтами и чистый адрес',
  level: 'M',
  env: 'react',
  starter: TS_STARTER,
  solution: TS_SOLUTION,
  tests: `
const tOpen = async (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  await screen.findByRole('heading', { name: 'Задачи' }, { timeout: 500 });
  return router;
};
const tSearch = (router) => router.state.matches.at(-1).search;
const tQuery = (router) => Object.fromEntries(new URLSearchParams(router.state.location.searchStr));
const DEFAULTS = { q: '', status: 'all', sort: '-createdAt', page: 1 };

it('пустой адрес: всё по умолчанию, адрес остаётся чистым', async () => {
  const router = await tOpen('/tasks');
  expect(tSearch(router)).toEqual(DEFAULTS);
  expect(router.state.location.href).toBe('/tasks');
  expect(screen.getByText('Сначала новые')).toBeTruthy();
});

it('полный адрес читается как есть: число — числом, текст — текстом', async () => {
  const router = await tOpen('/tasks?status=done&sort=priority&page=2&q=ошибка');
  expect(tSearch(router)).toEqual({ q: 'ошибка', status: 'done', sort: 'priority', page: 2 });
  expect(screen.getByText('Готово')).toBeTruthy();
  expect(screen.getByText('По приоритету')).toBeTruthy();
  expect(screen.getByText('ошибка')).toBeTruthy();
  expect(tQuery(router)).toEqual({ status: 'done', sort: 'priority', page: '2', q: 'ошибка' });
});

for (const bad of ['?page=abc', '?page=0', '?page=-3', '?page=2.5', '?status=bogus', '?sort=price']) {
  it('мусор «' + bad + '» не ломает страницу: значения по умолчанию, адрес чистый', async () => {
    const router = await tOpen('/tasks' + bad);
    expect(tSearch(router)).toEqual(DEFAULTS);
    expect(router.state.location.href).toBe('/tasks');
  });
}

it('мусор в одном поле не трогает остальные', async () => {
  const router = await tOpen('/tasks?status=done&page=abc');
  expect(tSearch(router)).toEqual({ ...DEFAULTS, status: 'done' });
  expect(router.state.location.href).toBe('/tasks?status=done');
});

it('поиск «123» остаётся строкой (адрес разбирается как JSON, число превращаем обратно)', async () => {
  const router = await tOpen('/tasks?q=123');
  expect(tSearch(router).q).toBe('123');
  expect(screen.getByText('123')).toBeTruthy();
});

it('значения по умолчанию, написанные в адресе явно, убираются', async () => {
  const router = await tOpen('/tasks?page=1&status=all&sort=-createdAt');
  expect(tSearch(router)).toEqual(DEFAULTS);
  expect(router.state.location.href).toBe('/tasks');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Адрес — это состояние страницы',
        text: 'Фильтр, сортировка и номер страницы лежат в адресе: ссылку `/tasks?status=done&page=2` можно отправить коллеге, она откроет то же самое, а «Назад» вернёт предыдущий фильтр. Но человек может написать в адресе что угодно: `?page=abc`. За порядок отвечает `validateSearch` маршрута: он получает «сырой» объект из адреса и возвращает чистый.',
      },
      {
        title: 'Схема zod вместо ручных проверок',
        text: 'В 1.170 в `validateSearch` можно передать схему zod напрямую. У каждого поля два защитных слоя: `.catch(значение)` подставляет значение, когда разбор не удался (`page=abc`), а `.default(значение)` — когда поля в адресе нет вообще. Для `page` добавляем `.int().min(1)`: дробное и нулевое тоже «мусор».',
        code: `validateSearch: z.object({
  status: z.enum(['all', 'todo', 'doing', 'done']).catch('all').default('all'),
  page: z.number().int().min(1).catch(1).default(1),
  // …q и sort — так же
}),`,
      },
      {
        title: 'Почему у поиска `z.coerce.string()`',
        text: 'Роутер разбирает значения адреса как JSON: `?page=2` даёт число `2`, а `?q=123` — тоже число `123`, не строку. Схема `z.string()` отвергла бы его, и поиск «123» молча превратился бы в пустой. `z.coerce.string()` приводит любое значение к тексту, поэтому `?q=123` остаётся поиском «123».',
      },
      {
        title: 'Чистый адрес: `stripSearchParams`',
        text: 'Схема с `default` делает адрес «толстым»: роутер дописывает `?q=&status=all&sort=-createdAt&page=1` в каждый адрес. Middleware `stripSearchParams` убирает из адреса те поля, что равны значению по умолчанию. Ему передают объект тех же значений по умолчанию. Страница по-прежнему видит полный набор — убирается только запись в адрес.',
        code: `search: { middlewares: [stripSearchParams({ q: '', status: 'all', sort: '-createdAt', page: 1 })] },`,
      },
    ],
    mistakes: [
      'Оставить `.default()` без `.catch()`: `?page=abc` не «мусор по умолчанию», а ошибка разбора — страница покажет страницу ошибки роутера, а не первую страницу.',
      'Взять `z.string()` для поиска: `?q=123` придёт числом, схема откажет, и «123» превратится в пустой запрос.',
      'Забыть `stripSearchParams`: всё работает, но каждая ссылка и адресная строка обрастают `?q=&status=all&sort=-createdAt&page=1`.',
    ],
  },
  hints: [
    '`validateSearch` принимает схему zod: `validateSearch: z.object({ … })`. Для каждого поля — `.catch(значение)` (мусор) и `.default(значение)` (поля нет).',
    'Номер страницы: `z.number().int().min(1)`. Статус и сортировка: `z.enum([...])`. Поиск: `z.coerce.string()`.',
    'Чтобы значения по умолчанию не писались в адрес, добавь маршруту `search: { middlewares: [stripSearchParams({ …те же значения… })] }` — функция уже импортирована.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 2. searchNavigate: панель фильтров переписывает адрес
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const SN_IMPORTS = IMPORTS('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link, useNavigate, stripSearchParams');

const SN_HEAD = `
// ── pages.jsx ────────────────────────────────────────────────────────────────────────────────────
const STATUS_TITLES = { all: 'Все', todo: 'К работе', doing: 'В работе', done: 'Готово' };
const SORT_TITLES = { '-createdAt': 'Сначала новые', priority: 'По приоритету', title: 'По названию' };
const PAGES = 4; // страниц в таблице (в живом примере число приходит с сервера)

function TasksPage() {
  return (
    <section>
      <h1>Задачи</h1>
      <Toolbar />
    </section>
  );
}
`;

const SN_TAIL = `
// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
const rootRoute = createRootRoute({ component: () => <Outlet /> });

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks',
  validateSearch: ${SEARCH_SCHEMA},
  search: ${STRIP},
  component: TasksPage,
});

const routeTree = rootRoute.addChildren([tasksRoute]);
${MAKE_ROUTER}${APP('/tasks?status=done&page=2')}`;

const SN_STARTER_TOOLBAR = `
// ── features/tasks/Toolbar.jsx ───────────────────────────────────────────────────────────────────
// Панель над таблицей. Состояние фильтров должно жить в АДРЕСЕ (search маршрута /tasks), а не в useState:
//   • кнопки статуса и список сортировки: новая запись в истории («Назад» возвращает прошлый фильтр),
//     страница сбрасывается на 1, остальные параметры сохраняются;
//   • поле поиска: адрес переписывается на месте (replace), чтобы каждая буква не засоряла историю;
//     страница тоже сбрасывается на 1;
//   • «← Назад» / «Далее →»: ссылки (Link) на соседние страницы с сохранением остальных параметров;
//     на первой странице «← Назад» нет, на последней нет «Далее →»;
//   • «Сбросить» — ссылка на /tasks без параметров.
// Сейчас всё лежит в локальном состоянии: страница не знает про адрес, а адрес — про страницу.
function Toolbar() {
  const search = tasksRoute.useSearch();
  const [local, setLocal] = useState(search);
  const set = (patch) => setLocal((s) => ({ ...s, ...patch }));
  const go = (e, patch) => { e.preventDefault(); set(patch); };
  return (
    <div>
      <input aria-label="Поиск" value={local.q} onChange={(e) => set({ q: e.target.value, page: 1 })} />
      <div role="group" aria-label="Статус">
        {Object.entries(STATUS_TITLES).map(([value, title]) => (
          <button key={value} aria-pressed={local.status === value} onClick={() => set({ status: value, page: 1 })}>
            {title}
          </button>
        ))}
      </div>
      <select aria-label="Сортировка" value={local.sort} onChange={(e) => set({ sort: e.target.value, page: 1 })}>
        {Object.entries(SORT_TITLES).map(([value, title]) => (
          <option key={value} value={value}>{title}</option>
        ))}
      </select>
      <p>Страница {local.page} из {PAGES}</p>
      {local.page > 1 && <a href="#" onClick={(e) => go(e, { page: local.page - 1 })}>← Назад</a>}
      {local.page < PAGES && <a href="#" onClick={(e) => go(e, { page: local.page + 1 })}>Далее →</a>}
      <a href="#" onClick={(e) => { e.preventDefault(); setLocal({ q: '', status: 'all', sort: '-createdAt', page: 1 }); }}>Сбросить</a>
    </div>
  );
}
`;

const SN_SOLUTION_TOOLBAR = `
// ── features/tasks/Toolbar.jsx ───────────────────────────────────────────────────────────────────
function Toolbar() {
  const { q, status, sort, page } = tasksRoute.useSearch();
  const navigate = useNavigate({ from: '/tasks' });
  // Любое изменение фильтра возвращает на первую страницу; остальные параметры остаются (prev).
  const change = (patch, options) => navigate({ search: (prev) => ({ ...prev, ...patch, page: 1 }), ...options });
  return (
    <div>
      <input aria-label="Поиск" value={q} onChange={(e) => change({ q: e.target.value }, { replace: true })} />
      <div role="group" aria-label="Статус">
        {Object.entries(STATUS_TITLES).map(([value, title]) => (
          <button key={value} aria-pressed={status === value} onClick={() => change({ status: value })}>
            {title}
          </button>
        ))}
      </div>
      <select aria-label="Сортировка" value={sort} onChange={(e) => change({ sort: e.target.value })}>
        {Object.entries(SORT_TITLES).map(([value, title]) => (
          <option key={value} value={value}>{title}</option>
        ))}
      </select>
      <p>Страница {page} из {PAGES}</p>
      {page > 1 && (
        <Link from="/tasks" search={(prev) => ({ ...prev, page: prev.page - 1 })}>← Назад</Link>
      )}
      {page < PAGES && (
        <Link from="/tasks" search={(prev) => ({ ...prev, page: prev.page + 1 })}>Далее →</Link>
      )}
      <Link to="/tasks" search={{}}>Сбросить</Link>
    </div>
  );
}
`;

export const searchNavigate = exercise({
  id: 'tsr-practice-search-navigate',
  title: 'Панель фильтров: navigate, replace и Link с функцией в search',
  level: 'M',
  env: 'react',
  starter: SN_IMPORTS + SN_HEAD + SN_STARTER_TOOLBAR + SN_TAIL,
  solution: SN_IMPORTS + SN_HEAD + SN_SOLUTION_TOOLBAR + SN_TAIL,
  tests: `
const tOpen = async (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  await screen.findByLabelText('Поиск', {}, { timeout: 500 });
  return { router, len: router.history.length };
};
const tQuery = (router) => Object.fromEntries(new URLSearchParams(router.state.location.searchStr));
const tWait = (fn) => waitFor(fn, { timeout: 400 });
const tHrefQuery = (el) => Object.fromEntries(new URLSearchParams(el.getAttribute('href').split('?')[1] ?? ''));

it('статус: новая запись истории, страница сбрасывается, остальное остаётся; «Назад» возвращает', async () => {
  const { router, len } = await tOpen('/tasks?q=ab&page=3');
  fireEvent.click(screen.getByRole('button', { name: 'Готово' }));
  await tWait(() => expect(tQuery(router)).toEqual({ q: 'ab', status: 'done' }));
  expect(router.history.length - len).toBe(1);
  expect(screen.getByRole('button', { name: 'Готово' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByRole('button', { name: 'Все' }).getAttribute('aria-pressed')).toBe('false');
  router.history.back();
  await tWait(() => expect(tQuery(router)).toEqual({ q: 'ab', page: '3' }));
  expect(screen.getByText('Страница 3 из 4')).toBeTruthy();
});

it('сортировка: меняет sort, сбрасывает страницу, не стирает поиск и статус', async () => {
  const { router, len } = await tOpen('/tasks?q=ab&status=done&page=2');
  fireEvent.change(screen.getByLabelText('Сортировка'), { target: { value: 'priority' } });
  await tWait(() => expect(tQuery(router)).toEqual({ q: 'ab', status: 'done', sort: 'priority' }));
  expect(router.history.length - len).toBe(1);
  expect(screen.getByLabelText('Сортировка').value).toBe('priority');
});

it('поиск: адрес меняется на месте — буквы не засоряют историю, страница сбрасывается', async () => {
  const { router, len } = await tOpen('/tasks?status=done&page=3');
  const input = screen.getByLabelText('Поиск');
  await userEvent.setup().type(input, 'abc');
  await tWait(() => expect(tQuery(router)).toEqual({ status: 'done', q: 'abc' }));
  expect(input.value).toBe('abc');
  expect(router.history.length - len).toBe(0);
});

it('«Далее →» и «← Назад» — ссылки с сохранением параметров', async () => {
  const { router, len } = await tOpen('/tasks?status=done&page=2');
  expect(tHrefQuery(screen.getByText('Далее →'))).toEqual({ status: 'done', page: '3' });
  expect(tHrefQuery(screen.getByText('← Назад'))).toEqual({ status: 'done' });
  fireEvent.click(screen.getByText('Далее →'));
  await screen.findByText('Страница 3 из 4', {}, { timeout: 500 });
  expect(tQuery(router)).toEqual({ status: 'done', page: '3' });
  expect(router.history.length - len).toBe(1);
  fireEvent.click(screen.getByText('← Назад'));
  await screen.findByText('Страница 2 из 4', {}, { timeout: 500 });
});

it('на первой странице нет «← Назад», на последней — «Далее →»', async () => {
  await tOpen('/tasks');
  expect(screen.queryByText('← Назад')).toBeNull();
  expect(screen.getByText('Далее →')).toBeTruthy();
  cleanup();
  await tOpen('/tasks?page=4');
  expect(screen.queryByText('Далее →')).toBeNull();
  expect(screen.getByText('← Назад')).toBeTruthy();
});

it('«Сбросить» ведёт на чистый /tasks и очищает поле', async () => {
  const { router } = await tOpen('/tasks?status=done&q=x&page=2');
  expect(screen.getByLabelText('Поиск').value).toBe('x');
  fireEvent.click(screen.getByText('Сбросить'));
  await tWait(() => expect(router.state.location.href).toBe('/tasks'));
  expect(screen.getByLabelText('Поиск').value).toBe('');
  expect(screen.getByRole('button', { name: 'Все' }).getAttribute('aria-pressed')).toBe('true');
});

it('состояние живёт в адресе: чужой переход меняет панель', async () => {
  const { router } = await tOpen('/tasks');
  await act(async () => { await router.navigate({ to: '/tasks', search: { status: 'doing', page: 2 } }); });
  expect(screen.getByRole('button', { name: 'В работе' }).getAttribute('aria-pressed')).toBe('true');
  expect(screen.getByText('Страница 2 из 4')).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Источник правды — адрес',
        text: 'Сейчас панель хранит фильтры в `useState`: обновили страницу — всё сбросилось, отправили ссылку — коллега видит другое. Исправление в одной идее: читаем значения из `tasksRoute.useSearch()`, а меняем — переходом, который переписывает адрес. Тогда «Назад», ссылка и обновление страницы работают сами.',
      },
      {
        title: 'navigate со `search`-функцией',
        text: '`useNavigate({ from: \'/tasks\' })` возвращает функцию перехода, где `from` подсказывает, чей `search` менять. В `search` можно передать функцию: она получает текущий `search` (`prev`) и возвращает новый. Так остальные параметры не теряются: `{ ...prev, status: \'done\', page: 1 }`. Если передать обычный объект, он **заменит** весь `search`.',
        code: `const change = (patch, options) =>
  navigate({ search: (prev) => ({ ...prev, ...patch, page: 1 }), ...options });`,
      },
      {
        title: 'Новая запись или замена: `replace`',
        text: 'По умолчанию переход добавляет запись в историю: кнопка «Назад» вернёт прошлый фильтр. Для статуса и сортировки это правильно. Для поля поиска — нет: набрали «ошибка» — шесть записей, и «Назад» шесть раз стирает по букве. Поэтому у поиска `replace: true`: адрес переписывается на месте.',
        code: `onChange={(e) => change({ q: e.target.value }, { replace: true })}`,
      },
      {
        title: 'Страницы — ссылки',
        text: '«Далее» — это `Link`, а не кнопка: у ссылки есть настоящий адрес (её можно открыть в новой вкладке) и она не нужна в обработчике. `search={(prev) => ({ ...prev, page: prev.page + 1 })}` — то же самое, что в `navigate`, только в виде ссылки. «Сбросить» — `search={{}}`: пустой объект заменяет всё, остаются значения по умолчанию, и адрес становится `/tasks`.',
      },
    ],
    mistakes: [
      'Передать объект `search={{ status: \'done\' }}` вместо функции: поиск и сортировка пропадут из адреса, потому что объект заменяет `search` целиком.',
      'Не сбрасывать `page` при смене фильтра: на странице 3 выбрали «Готово» (там всего 14 задач = 3 страницы по 5), а пользователь остаётся на 3-й; для другого фильтра третьей страницы может не быть совсем.',
      'Поле поиска без `replace`: каждая буква — запись в истории, «Назад» превращается в пытку.',
      'Держать копию фильтра в `useState` «для скорости»: через неделю адрес и состояние разойдутся.',
    ],
  },
  hints: [
    'Значения читай из `tasksRoute.useSearch()`: `{ q, status, sort, page }`. Переход — `const navigate = useNavigate({ from: \'/tasks\' })`.',
    '`navigate({ search: (prev) => ({ ...prev, status: value, page: 1 }) })`. Для поиска добавь вторым полем `replace: true`.',
    'Страницы и «Сбросить» — `<Link from="/tasks" search={(prev) => ({ ...prev, page: prev.page + 1 })}>` и `<Link to="/tasks" search={{}}>`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 3. queryLoader: ensureQueryData в loader + useSuspenseQuery
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const QL_IMPORTS = IMPORTS(
  'createRootRouteWithContext, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link, stripSearchParams',
  "import { QueryClient, QueryClientProvider, queryOptions, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';\n",
);

const QL_HEAD = `
// ── features/tasks/queries.js ────────────────────────────────────────────────────────────────────
const tasksQuery = (deps) =>
  queryOptions({
    queryKey: ['tasks', deps],
    queryFn: ({ signal }) =>
      api.tasks.list({ page: deps.page, status: deps.status === 'all' ? undefined : deps.status, pageSize: 5 }, { signal }),
  });

// Закрыть задачу: записать на сервер и сказать кэшу Query, что все списки задач устарели.
async function closeTask(queryClient, id) {
  await api.tasks.update(id, { status: 'done' });
  await queryClient.invalidateQueries({ queryKey: ['tasks'] });
}
`;

const QL_PAGE = (data: string) => `
// ── routes/tasks.jsx (компонент) ─────────────────────────────────────────────────────────────────
function TasksPage() {
  const queryClient = useQueryClient();
  const search = tasksRoute.useSearch();
${data}
  return (
    <section>
      <h1>Задачи: {data.total}</h1>
      <nav aria-label="Статус">
        <Link from="/tasks" search={(prev) => ({ ...prev, status: 'all', page: 1 })}>Все</Link>{' '}
        <Link from="/tasks" search={(prev) => ({ ...prev, status: 'done', page: 1 })}>Готово</Link>
      </nav>
      <ul>
        {data.items.map((t) => (
          <li key={t.id}>
            <span>{t.title}</span> <b>{TASK_STATUS_LABELS[t.status]}</b>{' '}
            {t.status !== 'done' && (
              <button aria-label={'Закрыть ' + t.title} onClick={() => closeTask(queryClient, t.id)}>Закрыть</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
`;

const QL_ROUTES = (loader: string) => `
// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
// queryClient приходит в контексте роутера: его создаёт приложение, loader берёт из context.
const rootRoute = createRootRouteWithContext()({ component: () => <Outlet /> });

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks',
  validateSearch: z.object({
    status: z.enum(['all', 'todo', 'doing', 'done']).catch('all').default('all'),
    page: z.number().int().min(1).catch(1).default(1),
  }),
  search: { middlewares: [stripSearchParams({ status: 'all', page: 1 })] },
  loaderDeps: ({ search }) => search,
${loader}
  component: TasksPage,
});

const routeTree = rootRoute.addChildren([tasksRoute]);

export function makeRouter(path, queryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreloadStaleTime: 0, // доверяем свежесть кэшу Query, а не кэшу роутера
    Wrap: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
    history: createMemoryHistory({ initialEntries: [path] }),
  });
}
`;

const QL_COMMENT = `
// Таблица задач на роутере БЕЗ кэша Query: loader отдаёт данные прямо компоненту. Из-за этого
//   • возврат на уже открытый фильтр снова ходит на сервер;
//   • после «Закрыть» список не обновляется: invalidateQueries не знает про эти данные.
// Перенеси данные в кэш Query: loader прогревает его через context.queryClient.ensureQueryData(tasksQuery(deps)),
// а страница читает те же данные через useSuspenseQuery(tasksQuery(search)).
// Менять нужно только loader и первую строку данных в TasksPage (tasksQuery и closeTask — готовы).
`;

export const queryLoader = exercise({
  id: 'tsr-practice-query-loader',
  title: 'Роутер + TanStack Query: ensureQueryData в loader и useSuspenseQuery',
  level: 'S',
  env: 'react',
  starter:
    QL_IMPORTS +
    QL_COMMENT +
    QL_HEAD +
    QL_PAGE(`  const data = tasksRoute.useLoaderData();`) +
    QL_ROUTES(`  loader: ({ deps }) =>
    api.tasks.list({ page: deps.page, status: deps.status === 'all' ? undefined : deps.status, pageSize: 5 }),`) +
    APP('/tasks', true),
  solution:
    QL_IMPORTS +
    QL_HEAD +
    QL_PAGE(`  const { data } = useSuspenseQuery(tasksQuery(search));`) +
    QL_ROUTES(`  // Loader не хранит данные сам: он прогревает кэш Query. Если данные уже там, запроса не будет.
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(tasksQuery(deps)),`) +
    APP('/tasks', true),
  tests: `
const tClient = () => new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: false } } });
const tOpen = (path, queryClient = tClient()) => {
  const router = makeRouter(path, queryClient);
  render(<RouterProvider router={router} />);
  return { router, queryClient };
};
const tGets = () => api.log.filter((r) => r.method === 'GET' && r.url.includes('/tasks')).length;
const tTotal = (n) => screen.findByRole('heading', { name: 'Задачи: ' + n }, { timeout: 400 });

it('данные страницы лежат в кэше Query под ключом tasksQuery', async () => {
  const { queryClient } = tOpen('/tasks');
  await tTotal(40);
  const cached = queryClient.getQueryData(tasksQuery({ status: 'all', page: 1 }).queryKey);
  expect(cached?.total).toBe(40);
  expect(tGets()).toBe(1);
});

it('loader прогревает кэш: данные лежат в Query ещё до первого рисования', async () => {
  const queryClient = tClient();
  const router = makeRouter('/tasks?status=done&page=2', queryClient);
  await router.load();
  expect(queryClient.getQueryData(tasksQuery({ status: 'done', page: 2 }).queryKey)?.total).toBe(14);
  expect(tGets()).toBe(1);
});

it('страница 2 — другие задачи, у каждой страницы своя запись кэша', async () => {
  const second = (await api.tasks.list({ page: 2, pageSize: 5 })).items[0].title;
  const { queryClient } = tOpen('/tasks?page=2');
  expect(await screen.findByText(second, {}, { timeout: 500 })).toBeTruthy();
  expect(queryClient.getQueryData(tasksQuery({ status: 'all', page: 2 }).queryKey)?.page).toBe(2);
});

it('кэш общий: данные, положенные в Query заранее, открываются без запроса', async () => {
  const queryClient = tClient();
  queryClient.setQueryData(tasksQuery({ status: 'all', page: 1 }).queryKey, {
    items: [{ id: 999, projectId: 1, title: 'Из кэша', status: 'todo', priority: 1, assigneeId: 1, createdAt: '' }],
    total: 1, page: 1, pageSize: 5, pageCount: 1,
  });
  tOpen('/tasks', queryClient);
  expect(await screen.findByText('Из кэша', {}, { timeout: 400 })).toBeTruthy();
  expect(tGets()).toBe(0);
});

it('возврат на уже открытый фильтр — без нового запроса', async () => {
  tOpen('/tasks');
  await tTotal(40);
  fireEvent.click(screen.getByRole('link', { name: 'Готово' }));
  await tTotal(14);
  expect(tGets()).toBe(2);
  fireEvent.click(screen.getByRole('link', { name: 'Все' }));
  await tTotal(40);
  expect(tGets()).toBe(2);
});

it('«Закрыть»: список обновляется без перехода (invalidateQueries перезапрашивает видимые данные)', async () => {
  tOpen('/tasks');
  await tTotal(40);
  const button = screen.getAllByRole('button', { name: /^Закрыть / })[0];
  const row = button.closest('li');
  const title = row.querySelector('span').textContent;
  fireEvent.click(button);
  await waitFor(() => expect(row.querySelector('b').textContent).toBe('Готово'), { timeout: 400 });
  expect(row.querySelector('span').textContent).toBe(title);
  expect(screen.queryByRole('button', { name: 'Закрыть ' + title })).toBeNull();
});

it('после закрытия задачи фильтр «Готово» показывает на одну больше', async () => {
  tOpen('/tasks');
  await tTotal(40);
  fireEvent.click(screen.getByRole('link', { name: 'Готово' }));
  await tTotal(14);
  fireEvent.click(screen.getByRole('link', { name: 'Все' }));
  await tTotal(40);
  fireEvent.click(screen.getAllByRole('button', { name: /^Закрыть / })[0]);
  await waitFor(() => expect(tGets()).toBeGreaterThanOrEqual(3), { timeout: 400 });
  fireEvent.click(screen.getByRole('link', { name: 'Готово' }));
  await tTotal(15);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Две системы кэша — зачем договариваться',
        text: 'У роутера есть свой кэш данных loader, а у TanStack Query — свой, куда умнее (ключи, устаревание, повторные запросы, `invalidateQueries`). Если данные из loader лежат только в роутере, Query о них не знает: `invalidateQueries` «ничего не находит», и список после мутации не обновляется. Правило: **данные живут в Query**, а роутер только вовремя просит их загрузить.',
      },
      {
        title: 'Loader прогревает кэш',
        text: '`queryClient` положили в контекст роутера (`createRouter({ context: { queryClient } })`), поэтому в loader он есть как `context.queryClient`. `ensureQueryData(options)` означает: «если данные по этому ключу уже в кэше, верни их, а если нет — загрузи и положи». Loader возвращает этот промис, и страница не рисуется, пока данные не готовы: без мигания «загрузка».',
        code: `loader: ({ context, deps }) => context.queryClient.ensureQueryData(tasksQuery(deps)),`,
      },
      {
        title: 'Компонент читает тот же кэш',
        text: '`useSuspenseQuery(tasksQuery(search))` берёт данные из того же кэша по тому же ключу — они там уже лежат, поэтому компонент не «приостанавливается». А главное — компонент **подписан** на кэш: когда `closeTask` вызывает `invalidateQueries`, Query перезапрашивает видимый список, и страница обновляется сама. `loaderDeps` отдаёт тот же объект, что `useSearch`, поэтому ключ у loader и у компонента совпадает.',
        code: `const { data } = useSuspenseQuery(tasksQuery(search));`,
      },
      {
        title: 'Что даёт одна опция',
        text: 'Если открыть фильтр, который уже был (в тестах — «Все» после «Готово»), `ensureQueryData` отдаст данные из кэша и запроса не будет: его свежесть задаёт `staleTime` клиента Query. `defaultPreloadStaleTime: 0` в `createRouter` нужен, чтобы кэш предзагрузки роутера (30 секунд по умолчанию) не мешал Query самому решать, свежие ли данные.',
      },
    ],
    mistakes: [
      'Оставить `useLoaderData()` и надеяться, что `invalidateQueries` обновит список: данные не в кэше Query, ему нечего обновлять.',
      'Вызвать `queryClient.fetchQuery` в loader вместо `ensureQueryData`: `fetchQuery` проверяет свежесть и может лишний раз сходить на сервер; для «положи, если нет» подходит `ensureQueryData`.',
      'Ключ запроса в loader и в компоненте строить по-разному (`deps` и `search` с другим набором полей): в loader данные кладутся под одним ключом, компонент читает другой и идёт на сервер второй раз.',
      'Создать `QueryClient` в модуле и использовать на сервере (SSR): данные разных пользователей смешаются; клиент создают на каждый запрос.',
    ],
  },
  hints: [
    'Loader: `({ context, deps }) => context.queryClient.ensureQueryData(tasksQuery(deps))`.',
    'Компонент: `const { data } = useSuspenseQuery(tasksQuery(search));` — `search` уже есть строкой выше.',
    'Если тест про «возврат без запроса» не проходит, проверь, что ключ в loader и в компоненте одинаковый (`deps` и `search` — один и тот же набор полей).',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 4. modalRoute: карточка задачи поверх списка (mask)
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const MR_IMPORTS = IMPORTS('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link, useLoaderData, useParams');

const MR_UI = (row: string) => `
// ── ui.jsx ───────────────────────────────────────────────────────────────────────────────────────
// Список задач. <Outlet /> — место, куда роутер вставит модальное окно.
function TaskList() {
  const page = useLoaderData({ from: '/tasks' });
  return (
    <section>
      <h1>Задачи</h1>
      <ul>
        {page.items.map((t) => (
          <li key={t.id}>
            ${row}
          </li>
        ))}
      </ul>
      <Outlet />
    </section>
  );
}

// Модальное окно с карточкой. «Закрыть» — ссылка обратно на список с теми же фильтрами.
function TaskModal() {
  const task = useLoaderData({ from: '/tasks/$taskId/modal' });
  return (
    <div role="dialog" aria-label={'Задача ' + task.id}>
      <h2>{task.title}</h2>
      <p>Статус: {TASK_STATUS_LABELS[task.status]}</p>
      <Link to="/tasks" search={(prev) => prev}>Закрыть</Link>
    </div>
  );
}

// Та же карточка как отдельная страница — её видит тот, кто открыл ссылку /tasks/7 напрямую.
function TaskPage() {
  const task = useLoaderData({ from: '/tasks/$taskId' });
  const { taskId } = useParams({ from: '/tasks/$taskId' });
  return (
    <article>
      <h1>Задача #{taskId}</h1>
      <p>{task.title}</p>
      <Link to="/tasks">К списку</Link>
    </article>
  );
}
`;

const MR_ROUTES_HEAD = `
// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
const rootRoute = createRootRoute({ component: () => <Outlet /> });

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks',
  validateSearch: z.object({
    status: z.enum(['all', 'todo', 'doing', 'done']).catch('all').default('all'),
  }),
  loaderDeps: ({ search }) => ({ status: search.status }),
  loader: ({ deps }) => api.tasks.list({ status: deps.status === 'all' ? undefined : deps.status, pageSize: 5 }),
  component: TaskList,
});
`;

const MR_ROUTES_TAIL = (tree: string) => `
const routeTree = ${tree};
${MAKE_ROUTER}${APP('/tasks?status=done')}`;

const MR_STARTER =
  MR_IMPORTS +
  `
// Карточка задачи — модальное окно ПОВЕРХ списка (список остаётся на месте), а в адресной строке при этом
// красивый адрес страницы: /tasks/5. Для этого нужны два маршрута и «маска»:
//   • маршрут окна: путь /tasks/$taskId/modal, потомок tasksRoute (его <Outlet /> уже есть в TaskList);
//   • маршрут страницы: путь /tasks/$taskId, соседний с tasksRoute (его видит тот, кто открыл ссылку напрямую);
//   • ссылка в строке списка ведёт на маршрут окна, а в адресе показывает адрес страницы (mask),
//     при этом фильтры списка (?status=done) сохраняются.
// Оба loader берут задачу: api.tasks.get(Number(params.taskId)). Компоненты (TaskModal, TaskPage) готовы.
` +
  MR_UI(`<a href={'/tasks/' + t.id}>{t.title}</a>`) +
  MR_ROUTES_HEAD +
  MR_ROUTES_TAIL(`rootRoute.addChildren([tasksRoute])`);

const MR_SOLUTION =
  MR_IMPORTS +
  MR_UI(`<Link
              to="/tasks/$taskId/modal"
              params={{ taskId: String(t.id) }}
              search={(prev) => prev}
              mask={{ to: '/tasks/$taskId', params: { taskId: String(t.id) } }}
            >
              {t.title}
            </Link>`) +
  MR_ROUTES_HEAD +
  `
// Окно: настоящий маршрут-потомок списка. Рисуется в <Outlet /> списка, поэтому список остаётся на месте.
const modalRoute = createRoute({
  getParentRoute: () => tasksRoute,
  path: '$taskId/modal',
  loader: ({ params }) => api.tasks.get(Number(params.taskId)),
  component: TaskModal,
});

// Страница: тот же контент отдельным маршрутом — для прямой ссылки /tasks/7.
const taskPage = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks/$taskId',
  loader: ({ params }) => api.tasks.get(Number(params.taskId)),
  component: TaskPage,
});
` +
  MR_ROUTES_TAIL(`rootRoute.addChildren([tasksRoute.addChildren([modalRoute]), taskPage])`);

export const modalRoute = exercise({
  id: 'tsr-practice-modal-route',
  title: '🔧 Карточка задачи в модальном окне: маршрут окна, маршрут страницы и mask',
  level: 'S',
  env: 'react',
  starter: MR_STARTER,
  solution: MR_SOLUTION,
  tests: `
const tOpen = async (path) => {
  const router = makeRouter(path);
  render(<><AddressBar router={router} /><RouterProvider router={router} /></>);
  return router;
};
const tFirst = async (status) => (await api.tasks.list({ status, pageSize: 5 })).items[0];
const tWait = (fn) => waitFor(fn, { timeout: 400 });
const tAddress = () => screen.getByLabelText('Адрес').value;

it('клик по задаче открывает окно поверх списка; в адресной строке — адрес страницы', async () => {
  const task = await tFirst('done');
  const router = await tOpen('/tasks?status=done');
  fireEvent.click(await screen.findByRole('link', { name: task.title }, { timeout: 350 }));
  const dialog = await screen.findByRole('dialog', {}, { timeout: 350 });
  expect(dialog.textContent).toContain(task.title);
  expect(screen.getByRole('heading', { name: 'Задачи' })).toBeTruthy();
  expect(tAddress()).toBe('/tasks/' + task.id);
  expect(router.state.location.pathname).toBe('/tasks/' + task.id + '/modal');
  expect(router.state.location.maskedLocation?.pathname).toBe('/tasks/' + task.id);
});

it('окно — потомок списка: в дереве совпадений корень, список и окно', async () => {
  const task = await tFirst('done');
  const router = await tOpen('/tasks?status=done');
  fireEvent.click(await screen.findByRole('link', { name: task.title }, { timeout: 350 }));
  await screen.findByRole('dialog', {}, { timeout: 350 });
  expect(router.state.matches.map((m) => m.routeId)).toEqual(['__root__', '/tasks', '/tasks/$taskId/modal']);
});

it('«Закрыть» возвращает на список с тем же фильтром', async () => {
  const task = await tFirst('done');
  const router = await tOpen('/tasks?status=done');
  fireEvent.click(await screen.findByRole('link', { name: task.title }, { timeout: 350 }));
  await screen.findByRole('dialog', {}, { timeout: 350 });
  fireEvent.click(screen.getByRole('link', { name: 'Закрыть' }));
  await tWait(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(router.state.location.href).toBe('/tasks?status=done');
  expect(tAddress()).toBe('/tasks?status=done');
});

it('«Назад» браузера закрывает окно (маска — запись истории)', async () => {
  const task = await tFirst('done');
  const router = await tOpen('/tasks?status=done');
  fireEvent.click(await screen.findByRole('link', { name: task.title }, { timeout: 350 }));
  await screen.findByRole('dialog', {}, { timeout: 350 });
  router.history.back();
  await tWait(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(router.state.location.pathname).toBe('/tasks');
});

it('другая задача — другое окно', async () => {
  const items = (await api.tasks.list({ status: 'done', pageSize: 5 })).items;
  await tOpen('/tasks?status=done');
  fireEvent.click(await screen.findByRole('link', { name: items[0].title }, { timeout: 350 }));
  await screen.findByRole('dialog', { name: 'Задача ' + items[0].id }, { timeout: 350 });
  fireEvent.click(screen.getByRole('link', { name: 'Закрыть' }));
  await tWait(() => expect(screen.queryByRole('dialog')).toBeNull());
  fireEvent.click(screen.getByRole('link', { name: items[1].title }));
  const dialog = await screen.findByRole('dialog', { name: 'Задача ' + items[1].id }, { timeout: 350 });
  expect(dialog.textContent).toContain(items[1].title);
});

it('прямая ссылка /tasks/7 — отдельная страница без списка и без окна', async () => {
  const task = (await api.tasks.get(7));
  const router = await tOpen('/tasks/7');
  expect(await screen.findByRole('heading', { name: 'Задача #7' }, { timeout: 350 })).toBeTruthy();
  expect(screen.getByText(task.title)).toBeTruthy();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Задачи' })).toBeNull();
  expect(router.state.matches.map((m) => m.routeId)).toEqual(['__root__', '/tasks/$taskId']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Чего хотим',
        text: 'Нажали на задачу в списке — поверх списка открылось окно с карточкой, а в адресной строке стоит красивый `/tasks/5`. Если эту ссылку отправить коллеге, он откроет **полную страницу** задачи, а не окно: у него нет списка, над которым оно открывалось. Один адрес — два вида. Решение: два маршрута и «маска».',
      },
      {
        title: 'Два маршрута',
        text: '**Маршрут страницы** — обычный `tasks/$taskId`, соседний со списком: `/tasks/7` целиком заменяет экран. **Маршрут окна** — `$taskId/modal`, потомок списка: он рисуется в `<Outlet />` списка, поэтому список остаётся на месте. Оба берут задачу в `loader`.',
        code: `const modalRoute = createRoute({
  getParentRoute: () => tasksRoute,
  path: '$taskId/modal',
  loader: ({ params }) => api.tasks.get(Number(params.taskId)),
  component: TaskModal,
});`,
      },
      {
        title: '`mask`: показываем один адрес, а идём на другой',
        text: 'У `Link` есть поле `mask`: ссылка ведёт на маршрут окна (`to`), а в адресной строке показывает адрес из `mask`. Роутер хранит настоящий адрес в `history.state` — поэтому «Назад» закрывает окно, а обновление страницы в этой же вкладке его сохраняет. `search={(prev) => prev}` переносит фильтры списка в окно, иначе список за окном сбросил бы `?status=done`.',
        code: `<Link
  to="/tasks/$taskId/modal"
  params={{ taskId: String(t.id) }}
  search={(prev) => prev}
  mask={{ to: '/tasks/$taskId', params: { taskId: String(t.id) } }}
>`,
      },
      {
        title: 'Дерево',
        text: 'Не забудь вложить окно в список: `tasksRoute.addChildren([modalRoute])`, а страницу положить рядом: `taskPage` — ребёнок корня. Тогда `/tasks/5/modal` совпадёт со списком и окном, а `/tasks/5` — со страницей.',
        code: `const routeTree = rootRoute.addChildren([tasksRoute.addChildren([modalRoute]), taskPage]);`,
      },
    ],
    mistakes: [
      'Сделать окно соседом списка, а не потомком: тогда список исчезает, и окно «открывается на белом фоне». Окно должно рисоваться в `<Outlet />` списка.',
      'Забыть маршрут страницы: ссылка `/tasks/5` из адресной строки (отправленная коллеге) ведёт на «не найдено».',
      'Забыть `search={(prev) => prev}`: открывая окно, пользователь теряет фильтр, и «Закрыть» ведёт на список без `?status=done`.',
      'Считать маску защитой или секретом: это только красивый адрес; настоящий адрес лежит в состоянии истории и пропадает, если ссылкой поделились.',
    ],
  },
  hints: [
    'Маршруту окна нужен путь `$taskId/modal` и `getParentRoute: () => tasksRoute`; странице — путь `tasks/$taskId` и `getParentRoute: () => rootRoute`.',
    'Дерево: `rootRoute.addChildren([tasksRoute.addChildren([modalRoute]), taskPage])`.',
    'Вместо `<a href>` в строке списка — `<Link to="/tasks/$taskId/modal" params={{ taskId: String(t.id) }} search={(prev) => prev} mask={{ to: \'/tasks/$taskId\', params: { taskId: String(t.id) } }}>`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 5. searchDepsBug: фильтр в адресе меняется, список — нет
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const SB_IMPORTS = IMPORTS('createRootRoute, createRoute, createRouter, createMemoryHistory, RouterProvider, Outlet, Link');

const SB_PAGE = `
// ── pages.jsx ────────────────────────────────────────────────────────────────────────────────────
const STATUS_TITLES = { all: 'Все', todo: 'К работе', doing: 'В работе', done: 'Готово' };

function TasksPage() {
  const { status, page } = tasksRoute.useSearch();
  const data = tasksRoute.useLoaderData();
  return (
    <section>
      <h1>Задачи: {data.total}</h1>
      <p>Фильтр: {STATUS_TITLES[status]}, страница {page}</p>
      <nav aria-label="Статус">
        {Object.entries(STATUS_TITLES).map(([value, title]) => (
          <Link key={value} from="/tasks" search={(prev) => ({ ...prev, status: value, page: 1 })}>{title}</Link>
        ))}
      </nav>
      <ul>
        {data.items.map((t) => (
          <li key={t.id}>{t.title} — {TASK_STATUS_LABELS[t.status]}</li>
        ))}
      </ul>
    </section>
  );
}
`;

const SB_ROUTES = (deps: string, loader: string) => `
// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
const apiStatus = (status) => (status && status !== 'all' ? status : undefined);

const rootRoute = createRootRoute({ component: () => <Outlet /> });

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks',
  validateSearch: z.object({
    status: z.enum(['all', 'todo', 'doing', 'done']).catch('all').default('all'),
    page: z.number().int().min(1).catch(1).default(1),
  }),
  staleTime: 30_000, // «чтобы список не мигал, когда возвращаешься на уже открытый фильтр»
${deps}
${loader}
  component: TasksPage,
});

const routeTree = rootRoute.addChildren([tasksRoute]);
${MAKE_ROUTER}${APP('/tasks')}`;

export const searchDepsBug = exercise({
  id: 'tsr-practice-search-deps-bug',
  title: '🐞 Фильтр в адресе меняется, а список остаётся прежним',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter:
    SB_IMPORTS +
    `// 🐞 Нажимаешь «Готово»: в адресе появляется ?status=done, подпись «Фильтр: Готово», а в списке по-прежнему
// все 40 задач. Найди причину и исправь — только в описании маршрута tasksRoute (страницу и staleTime не трогай:
// возврат на открытый фильтр должен по-прежнему идти из кэша, без запроса).
` +
    SB_PAGE +
    SB_ROUTES(
      `  loaderDeps: ({ search }) => ({ page: search.page }),`,
      `  loader: ({ deps, location }) =>
    api.tasks.list({ page: deps.page, status: apiStatus(location.search.status), pageSize: 5 }),`,
    ),
  solution:
    SB_IMPORTS +
    SB_PAGE +
    SB_ROUTES(
      `  // Всё, от чего зависят данные, — в deps: из них роутер строит ключ кэша и решает, что загружать заново.
  loaderDeps: ({ search }) => ({ page: search.page, status: search.status }),`,
      `  loader: ({ deps }) => api.tasks.list({ page: deps.page, status: apiStatus(deps.status), pageSize: 5 }),`,
    ),
  tests: `
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};
const tGets = () => api.log.filter((r) => r.method === 'GET' && r.url.includes('/tasks')).length;
const tTotal = (n) => screen.findByRole('heading', { name: 'Задачи: ' + n }, { timeout: 400 });

it('«Готово» показывает 14 задач, и все — готовые', async () => {
  tOpen('/tasks');
  await tTotal(40);
  fireEvent.click(screen.getByRole('link', { name: 'Готово' }));
  await tTotal(14);
  const rows = screen.getAllByRole('listitem').map((li) => li.textContent);
  expect(rows).toHaveLength(5);
  expect(rows.every((r) => r.endsWith('— Готово'))).toBe(true);
});

it('фильтры меняются по очереди: К работе → В работе → Все', async () => {
  tOpen('/tasks');
  await tTotal(40);
  fireEvent.click(screen.getByRole('link', { name: 'К работе' }));
  await tTotal(13);
  fireEvent.click(screen.getByRole('link', { name: 'В работе' }));
  await waitFor(() => expect(screen.getAllByRole('listitem').every((li) => li.textContent.endsWith('— В работе'))).toBe(true), { timeout: 400 });
  expect(screen.getByRole('heading', { name: 'Задачи: 13' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Все' }));
  await tTotal(40);
});

it('адрес /tasks?status=done&page=3 открывается сразу на нужных данных', async () => {
  tOpen('/tasks?status=done&page=3');
  await tTotal(14);
  expect(screen.getAllByRole('listitem')).toHaveLength(4);
  expect(screen.getByText('Фильтр: Готово, страница 3')).toBeTruthy();
});

it('возврат на уже открытый фильтр — из кэша, без запроса', async () => {
  tOpen('/tasks');
  await tTotal(40);
  fireEvent.click(screen.getByRole('link', { name: 'Готово' }));
  await tTotal(14);
  expect(tGets()).toBe(2);
  fireEvent.click(screen.getByRole('link', { name: 'Все' }));
  await tTotal(40);
  expect(tGets()).toBe(2);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизведи',
        text: 'Открой «Готово»: в адресе `?status=done`, подпись «Фильтр: Готово» (она читает `useSearch`), но число задач — 40. Значит, `search` обновился, а данные нет. Подпись и список берутся из разных источников — смотри, чем питается список.',
      },
      {
        title: 'Как роутер решает, пора ли загружать',
        text: 'Для каждого совпавшего маршрута роутер строит **ключ кэша**: путь + параметры + `loaderDeps`. Пока ключ тот же и данные «свежие» (`staleTime`), loader не вызывается. Сейчас `loaderDeps` отдаёт только `page`, поэтому при смене `status` ключ не меняется — роутер считает: «это те же данные», и 30 секунд (`staleTime`) берёт их из кэша.',
      },
      {
        title: 'Почему «работало» в первый раз',
        text: 'Loader достаёт статус из `location.search` — мимо `deps`. Первый заход проходит: loader вызван и прочитал правильный статус. Баг проявляется только при смене фильтра внутри маршрута, поэтому его не замечают, пока не нажмут кнопку. Правило: **всё, от чего зависит результат loader, должно быть в `loaderDeps`**, а читать это нужно из `deps`.',
      },
      {
        title: 'Исправление',
        text: 'Добавь `status` в `loaderDeps` и читай его в loader из `deps`. Теперь каждая пара «статус + страница» — отдельная запись кэша: «Все» → «Готово» → «Все» делает два запроса, а не три. Убирать `staleTime`, чтобы «починить», не нужно — это лечит симптом и ломает возврат из кэша.',
        code: `loaderDeps: ({ search }) => ({ page: search.page, status: search.status }),
loader: ({ deps }) => api.tasks.list({ page: deps.page, status: apiStatus(deps.status), pageSize: 5 }),`,
      },
    ],
    mistakes: [
      'Убрать `staleTime: 30_000`: данные начнут обновляться (устаревшие показываются, а новые догружаются), но список снова мигает и возврат на открытый фильтр опять идёт на сервер.',
      'Вернуть из `loaderDeps` весь `search` (`loaderDeps: ({ search }) => search`) в маршруте, где в `search` есть поля, не влияющие на данные: любое из них будет перезагружать данные. Перечисляй только нужные.',
      'Читать `search` в loader из глобального состояния или `window.location`: роутер не знает про эту зависимость и не пересчитывает кэш.',
    ],
  },
  hints: [
    'Сравни, что читает подпись «Фильтр: …» (`useSearch`) и что читает loader. Подпись обновляется, loader — нет.',
    'Роутер вызывает loader заново, когда меняются `params`, `loaderDeps` или данные устарели. Здесь `staleTime` 30 секунд, а `status` в `loaderDeps` нет.',
    'Добавь `status` в `loaderDeps` и читай его в loader из `deps.status`, а не из `location`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Квизы
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const numberQuiz = quiz({
  id: 'tsr-practice-number-quiz',
  level: 'M',
  question:
    'Схема search маршрута: `z.object({ q: z.string().catch(\'\').default(\'\') })`. Пользователь ищет «123» и переходит по адресу `/tasks?q=123`. Что окажется в `search.q`?',
  options: [
    { text: '`\'123\'` — строка, ведь поле объявлено строкой', explain: 'Роутер сначала разбирает значения адреса как JSON: `123` в адресе — это число. Схема получает число, а не строку.' },
    { text: '`123` — число, схема ничего не меняет', explain: 'Схема `z.string()` числа не пропускает, так что число в `search.q` не попадёт.' },
    {
      text: '`\'\'` — пустая строка: число не прошло `z.string()`, сработал `.catch(\'\')`',
      correct: true,
      explain: 'Проверено запуском. Адрес разобран как JSON → число 123 → `z.string()` отказал → `.catch(\'\')` подставил пустую строку. Поиск «123» молча потерян. Лечится `z.coerce.string()`: приводит число обратно к тексту (проверено: `search.q === \'123\'`). Обратная сторона: когда сам роутер строит адрес из строки `\'123\'`, он ставит кавычки: `?q=%22123%22`.',
    },
    { text: 'Страница покажет страницу ошибки роутера', explain: '`.catch` как раз для этого: ошибка разбора превращается в значение по умолчанию. Ошибка была бы без `.catch`.' },
  ],
});

export const maskQuiz = quiz({
  id: 'tsr-practice-mask-quiz',
  level: 'M',
  question:
    'Пользователь нажал на задачу: поверх списка открылось окно (маршрут `/tasks/5/modal`), в адресной строке — `/tasks/5` (это `mask`). Он скопировал адрес из строки и отправил коллеге. Что увидит коллега, открыв ссылку?',
  options: [
    { text: 'Тот же список с открытым окном: маска сохраняется в адресе', explain: 'Маска хранится не в адресе, а в состоянии истории (`history.state`) вкладки. В ссылку она не попадает.' },
    {
      text: 'Полную страницу задачи 5 (маршрут `/tasks/$taskId`) — без списка и без окна',
      correct: true,
      explain: 'Проверено запуском: открытие `/tasks/5` напрямую совпадает с маршрутом страницы (`routeId` `/tasks/$taskId`). Поэтому маршрут страницы обязателен: это то, что видит каждый, кто пришёл по ссылке, из поисковика или после обновления «в чужой вкладке».',
    },
    { text: 'Страницу «не найдено»: адреса `/tasks/5` в дереве нет', explain: 'Есть, если ты добавил маршрут страницы. Если его забыть, вот тогда будет 404 — именно эту ошибку и ловит тест в задаче.' },
    { text: 'Окно с задачей без списка под ним', explain: 'Окно — потомок списка, без списка оно не рисуется. Прямая ссылка ведёт на отдельную страницу.' },
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Песочница: вся таблица
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const tasksDemo = playground({
  id: 'tsr-practice-tasks-demo',
  env: 'react',
  title: 'Таблица задач на TanStack Router + Query: фильтры в адресе, окно поверх списка, крошки, сбои',
  code: `import { Suspense, useState } from 'react';
import { z } from 'zod';
import { QueryClient, QueryClientProvider, queryOptions, useSuspenseQuery, useQueryClient } from '@tanstack/react-query';
import {
  createRootRouteWithContext, createRoute, createRouter, createMemoryHistory, RouterProvider,
  Outlet, Link, useNavigate, useMatches, useRouterState, useRouter, stripSearchParams,
} from '@tanstack/react-router';
import { AddressBar } from '@academy/address-bar';
import { api, TASK_STATUS_LABELS } from '@academy/api';

api.delay = 500; // чтобы увидеть индикатор загрузки и сбои

// ── features/tasks/queries.js ────────────────────────────────────────────────────────────────────
const tasksQuery = (deps) =>
  queryOptions({
    queryKey: ['tasks', deps],
    queryFn: ({ signal }) =>
      api.tasks.list(
        { q: deps.q || undefined, status: deps.status === 'all' ? undefined : deps.status, sort: deps.sort, page: deps.page, pageSize: 5 },
        { signal },
      ),
  });
const taskQuery = (id) => queryOptions({ queryKey: ['task', id], queryFn: ({ signal }) => api.tasks.get(id, { signal }) });

async function closeTask(queryClient, id) {
  await api.tasks.update(id, { status: 'done' });
  await queryClient.invalidateQueries({ queryKey: ['tasks'] });
  await queryClient.invalidateQueries({ queryKey: ['task', id] });
}

// ── routes ───────────────────────────────────────────────────────────────────────────────────────
const STATUS_TITLES = { all: 'Все', todo: 'К работе', doing: 'В работе', done: 'Готово' };
const SORT_TITLES = { '-createdAt': 'Сначала новые', priority: 'По приоритету', title: 'По названию' };

const rootRoute = createRootRouteWithContext()({
  staticData: { crumb: 'Кабинет' },
  component: Shell,
});

const tasksRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks',
  staticData: { crumb: 'Задачи' },
  validateSearch: z.object({
    q: z.coerce.string().catch('').default(''),
    status: z.enum(['all', 'todo', 'doing', 'done']).catch('all').default('all'),
    sort: z.enum(['-createdAt', 'priority', 'title']).catch('-createdAt').default('-createdAt'),
    page: z.number().int().min(1).catch(1).default(1),
  }),
  search: { middlewares: [stripSearchParams({ q: '', status: 'all', sort: '-createdAt', page: 1 })] },
  loaderDeps: ({ search }) => search,
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(tasksQuery(deps)),
  pendingMs: 150,
  pendingComponent: () => <p>Загружаем задачи…</p>,
  errorComponent: TasksError,
  component: TasksPage,
});

const modalRoute = createRoute({
  getParentRoute: () => tasksRoute,
  path: '$taskId/modal',
  staticData: { crumb: (m) => 'Задача #' + m.params.taskId },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(taskQuery(Number(params.taskId))),
  component: TaskModal,
});

const taskPage = createRoute({
  getParentRoute: () => rootRoute,
  path: 'tasks/$taskId',
  staticData: { crumb: (m) => 'Задача #' + m.params.taskId },
  loader: ({ context, params }) => context.queryClient.ensureQueryData(taskQuery(Number(params.taskId))),
  component: TaskPage,
});

const routeTree = rootRoute.addChildren([tasksRoute.addChildren([modalRoute]), taskPage]);

function makeRouter(queryClient) {
  return createRouter({
    routeTree,
    context: { queryClient },
    defaultPreload: 'intent',      // подгружаем данные, когда пользователь навёл на ссылку
    defaultPreloadStaleTime: 0,    // свежесть решает Query
    Wrap: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
    history: createMemoryHistory({ initialEntries: ['/tasks?status=doing'] }),
  });
}

// ── ui ───────────────────────────────────────────────────────────────────────────────────────────
function Shell() {
  const matches = useMatches();
  const loading = useRouterState({ select: (s) => s.isLoading });
  const crumbs = matches
    .filter((m) => m.staticData?.crumb)
    .map((m) => (typeof m.staticData.crumb === 'function' ? m.staticData.crumb(m) : m.staticData.crumb));
  return (
    <div>
      <header style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <nav aria-label="Крошки">{crumbs.join(' / ')}</nav>
        <span style={{ opacity: loading ? 1 : 0.2 }}>● идёт загрузка</span>
        <button onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>
      </header>
      <Outlet />
    </div>
  );
}

function Toolbar() {
  const { q, status, sort } = tasksRoute.useSearch();
  const navigate = useNavigate({ from: '/tasks' });
  const change = (patch, options) => navigate({ search: (prev) => ({ ...prev, ...patch, page: 1 }), ...options });
  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '8px 0' }}>
      <input aria-label="Поиск" placeholder="Поиск" value={q} onChange={(e) => change({ q: e.target.value }, { replace: true })} />
      {Object.entries(STATUS_TITLES).map(([value, title]) => (
        <button key={value} aria-pressed={status === value} onClick={() => change({ status: value })}>{title}</button>
      ))}
      <select aria-label="Сортировка" value={sort} onChange={(e) => change({ sort: e.target.value })}>
        {Object.entries(SORT_TITLES).map(([value, title]) => <option key={value} value={value}>{title}</option>)}
      </select>
      <Link to="/tasks" search={{}}>Сбросить</Link>
    </div>
  );
}

function Table() {
  const search = tasksRoute.useSearch();
  const queryClient = useQueryClient();
  const { data } = useSuspenseQuery(tasksQuery(search));
  return (
    <>
      <p>Найдено: {data.total}. Страница {data.page} из {data.pageCount}</p>
      <ul>
        {data.items.map((t) => (
          <li key={t.id}>
            <Link
              to="/tasks/$taskId/modal"
              params={{ taskId: String(t.id) }}
              search={(prev) => prev}
              mask={{ to: '/tasks/$taskId', params: { taskId: String(t.id) } }}
            >{t.title}</Link>{' '}
            — {TASK_STATUS_LABELS[t.status]}, приоритет {t.priority}{' '}
            {t.status !== 'done' && <button onClick={() => closeTask(queryClient, t.id)}>Завершить</button>}
          </li>
        ))}
      </ul>
      {data.page > 1 && <Link from="/tasks" search={(prev) => ({ ...prev, page: prev.page - 1 })}>← Назад</Link>}{' '}
      {data.page < data.pageCount && <Link from="/tasks" search={(prev) => ({ ...prev, page: prev.page + 1 })}>Далее →</Link>}
    </>
  );
}

function TasksPage() {
  return (
    <section>
      <h2>Задачи</h2>
      <Toolbar />
      <Table />
      <Outlet />
    </section>
  );
}

function TasksError({ error }) {
  const router = useRouter();
  return (
    <div role="alert">
      <p>Не удалось загрузить: {error.message}</p>
      <button onClick={() => router.invalidate()}>Повторить</button>
    </div>
  );
}

function TaskModal() {
  const id = Number(modalRoute.useParams().taskId);
  const { data: task } = useSuspenseQuery(taskQuery(id));
  return (
    <div role="dialog" aria-label={'Задача ' + id} style={{ border: '2px solid #888', padding: 12, marginTop: 12 }}>
      <h3>{task.title}</h3>
      <p>Статус: {TASK_STATUS_LABELS[task.status]}, приоритет {task.priority}</p>
      <Link to="/tasks" search={(prev) => prev}>Закрыть</Link>
    </div>
  );
}

function TaskPage() {
  const { taskId } = taskPage.useParams();
  const { data: task } = useSuspenseQuery(taskQuery(Number(taskId)));
  return (
    <article>
      <h2>Задача #{taskId}</h2>
      <p>{task.title} — {TASK_STATUS_LABELS[task.status]}</p>
      <Link to="/tasks">К списку</Link>
    </article>
  );
}

export default function App() {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: false } } }));
  const [router] = useState(() => makeRouter(queryClient));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`,
});
