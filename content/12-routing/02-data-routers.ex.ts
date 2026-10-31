import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from '../02-ts/helpers';

export const loaders = exercise({
  id: 'router-parallel-loaders',
  title: '🔧 Загрузчики совпавших маршрутов: параллельно, с ошибками и редиректом',
  level: 'S',
  starter: `
function redirect(to) {
  return { type: 'redirect', to };
}

// loadRouteData(matches, { signal }) → Promise<результат>
// matches: [{ route: { id, loader?, hasErrorBoundary? }, params }] — от корня к листу
// - loader вызывается как loader({ params, signal }); маршруты без loader пропускаются
// - ВСЕ загрузчики стартуют сразу, параллельно (никаких водопадов)
// - результат: { loaderData: { [route.id]: значение }, errors: null | { [id границы]: ошибка } }
// - ошибка поднимается к ближайшему маршруту с hasErrorBoundary НА этом уровне или выше;
//   если таких нет — к корню (matches[0]). Данные остальных загрузчиков сохраняются.
// - если какой-то loader бросил redirect(...) → результат { redirect: to } (важнее данных и ошибок)
// - если signal отменён к моменту, когда всё завершилось → { aborted: true }
async function loadRouteData(matches, { signal }) {
  const loaderData = {};
  for (const m of matches) {
    if (m.route.loader) loaderData[m.route.id] = await m.route.loader({ params: m.params, signal });
  }
  return { loaderData, errors: null };
}
`,
  solution: `
function redirect(to) {
  return { type: 'redirect', to };
}

const isRedirect = (value) => value != null && value.type === 'redirect';

function findBoundary(matches, index) {
  for (let i = index; i >= 0; i--) {
    if (matches[i].route.hasErrorBoundary) return matches[i].route.id;
  }
  return matches[0].route.id;
}

async function loadRouteData(matches, { signal }) {
  // Все промисы создаются в одном синхронном проходе — загрузчики стартуют одновременно
  const results = await Promise.allSettled(
    matches.map((m) => (m.route.loader ? m.route.loader({ params: m.params, signal }) : undefined)),
  );

  if (signal.aborted) return { aborted: true };

  const thrownRedirect = results.find((r) => r.status === 'rejected' && isRedirect(r.reason));
  if (thrownRedirect) return { redirect: thrownRedirect.reason.to };

  const loaderData = {};
  let errors = null;
  results.forEach((r, i) => {
    const { route } = matches[i];
    if (!route.loader) return;
    if (r.status === 'fulfilled') {
      loaderData[route.id] = r.value;
    } else {
      const boundary = findBoundary(matches, i);
      errors = errors ?? {};
      // ошибка ближе к корню важнее (её граница закроет и дочерние)
      if (!(boundary in errors)) errors[boundary] = r.reason;
    }
  });

  return { loaderData, errors };
}
`,
  tests: `
function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}
const signal = () => new AbortController().signal;

it('все загрузчики стартуют сразу', async () => {
  const d = [deferred(), deferred(), deferred()];
  const loader = (i) => vi.fn(() => d[i].promise);
  const matches = [
    { route: { id: 'root', loader: loader(0) }, params: {} },
    { route: { id: 'project', loader: loader(1) }, params: { pid: '1' } },
    { route: { id: 'task', loader: loader(2) }, params: { pid: '1', tid: '2' } },
  ];
  const p = loadRouteData(matches, { signal: signal() });
  const started = matches.filter((m) => m.route.loader.mock.calls.length === 1).length;
  d.forEach((x, i) => x.resolve('data' + i));
  await p;
  expect(started).toBe(3);
});
it('loaderData по id, маршруты без loader пропускаются', async () => {
  const res = await loadRouteData(
    [
      { route: { id: 'root', loader: async () => ({ user: 'Ann' }) }, params: {} },
      { route: { id: 'layout' }, params: {} },
      { route: { id: 'task', loader: async ({ params }) => 'task ' + params.tid }, params: { tid: '7' } },
    ],
    { signal: signal() },
  );
  expect(res).toEqual({ loaderData: { root: { user: 'Ann' }, task: 'task 7' }, errors: null });
});
it('loader получает params и signal', async () => {
  const loader = vi.fn(async () => 1);
  const s = signal();
  await loadRouteData([{ route: { id: 'a', loader }, params: { id: '5' } }], { signal: s });
  expect(loader).toHaveBeenCalledWith({ params: { id: '5' }, signal: s });
});
it('ошибка поднимается к ближайшей границе, остальные данные целы', async () => {
  const boom = new Error('404');
  const res = await loadRouteData(
    [
      { route: { id: 'root', hasErrorBoundary: true, loader: async () => 'root' }, params: {} },
      { route: { id: 'project', hasErrorBoundary: true, loader: async () => 'project' }, params: {} },
      { route: { id: 'task', loader: async () => { throw boom; } }, params: {} },
    ],
    { signal: signal() },
  );
  expect(res.loaderData).toEqual({ root: 'root', project: 'project' });
  expect(res.errors).toEqual({ project: boom });
});
it('без границ ошибка уходит в корень', async () => {
  const boom = new Error('x');
  const res = await loadRouteData(
    [
      { route: { id: 'root' }, params: {} },
      { route: { id: 'leaf', loader: async () => { throw boom; } }, params: {} },
    ],
    { signal: signal() },
  );
  expect(res.errors).toEqual({ root: boom });
});
it('redirect важнее всего', async () => {
  const res = await loadRouteData(
    [
      { route: { id: 'root', loader: async () => { throw redirect('/login'); } }, params: {} },
      { route: { id: 'page', loader: async () => { throw new Error('и это тоже'); } }, params: {} },
    ],
    { signal: signal() },
  );
  expect(res).toEqual({ redirect: '/login' });
});
it('отменённая навигация не возвращает данные', async () => {
  const controller = new AbortController();
  const d = deferred();
  const p = loadRouteData([{ route: { id: 'a', loader: () => d.promise }, params: {} }], { signal: controller.signal });
  controller.abort();
  d.resolve('поздно');
  expect(await p).toEqual({ aborted: true });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему параллельно',
        text: 'Роутер знает **все** совпавшие маршруты ещё до рендера. Значит, данные для корня, проекта и задачи можно запросить одновременно — время загрузки равно самому медленному запросу, а не сумме.',
      },
      {
        title: 'Стартуем всё одним проходом',
        text: '`map` вызывает каждый loader синхронно, подряд — все запросы уже ушли. `Promise.allSettled` ждёт всех, **не падая** на первой ошибке: нам нужны и данные, и ошибки.',
        code: `const results = await Promise.allSettled(
  matches.map((m) => (m.route.loader ? m.route.loader({ params: m.params, signal }) : undefined)),
);`,
      },
      {
        title: 'Навигацию отменили — молчим',
        text: 'Пока шли запросы, пользователь мог кликнуть другую ссылку. Тогда роутер отменил signal, и эти данные уже никому не нужны.',
        code: `if (signal.aborted) return { aborted: true };`,
      },
      {
        title: 'Редирект — не ошибка',
        text: 'В React Router `throw redirect("/login")` — способ прервать загрузку и уйти на другой адрес (например, нет авторизации). Он важнее данных: рендерить страницу не нужно.',
        code: `const thrownRedirect = results.find((r) => r.status === 'rejected' && isRedirect(r.reason));
if (thrownRedirect) return { redirect: thrownRedirect.reason.to };`,
      },
      {
        title: 'Ошибка всплывает к границе',
        text: 'Как Error Boundary в React: ищем ближайший маршрут с `errorElement` на этом уровне или выше. Если нет — корень. Layout выше границы продолжает работать со своими данными.',
        code: `function findBoundary(matches, index) {
  for (let i = index; i >= 0; i--) {
    if (matches[i].route.hasErrorBoundary) return matches[i].route.id;
  }
  return matches[0].route.id;
}`,
      },
    ],
    mistakes: [
      '`await` внутри `for` — классический водопад: каждый запрос ждёт предыдущего.',
      '`Promise.all` — первая ошибка выбрасывает и данные остальных загрузчиков, и информацию о том, где граница.',
      'Не передавать `signal` в loader — отменённые запросы продолжают грузить сеть и могут записать устаревшие данные.',
    ],
  },
  hints: [
    'Создай все промисы в одном `map` и дождись их через `Promise.allSettled`.',
    'Сначала проверь `signal.aborted`, потом редирект, потом раскладывай fulfilled/rejected.',
    'Граница: иди от индекса упавшего маршрута к корню, ищи `hasErrorBoundary`.',
  ],
});

export const navigator = exercise({
  id: 'router-navigation-race',
  title: '🔧 Навигация с отменой: состояние pending и гонки',
  level: 'S',
  starter: `
// createNavigator({ initial, load }) → { navigate(to), getState(), subscribe(fn) → unsubscribe }
// state: { location, navigation: 'idle' | 'loading', data }
// navigate(to):
//   - отменяет предыдущую незавершённую навигацию (её AbortController.abort())
//   - сразу: navigation = 'loading' (location пока СТАРЫЙ — пользователь видит прежнюю страницу), уведомить
//   - вызывает load(to, signal); когда данные пришли И это всё ещё последняя навигация:
//     location = to, data = результат, navigation = 'idle', уведомить
//   - результат (или ошибка) устаревшей навигации игнорируется
//   - возвращает промис, который завершается после фиксации (или игнорирования)
// state — новый объект при каждом изменении
function createNavigator({ initial, load }) {
  let state = { location: initial, navigation: 'idle', data: null };
  const listeners = new Set();
  const emit = () => listeners.forEach((l) => l(state));
  return {
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    async navigate(to) {
      const data = await load(to, new AbortController().signal);
      state = { location: to, navigation: 'idle', data };
      emit();
    },
  };
}
`,
  solution: `
function createNavigator({ initial, load }) {
  let state = { location: initial, navigation: 'idle', data: null };
  let current = null; // AbortController последней навигации
  const listeners = new Set();

  function setState(patch) {
    state = { ...state, ...patch };
    listeners.forEach((l) => l(state));
  }

  async function navigate(to) {
    current?.abort();
    const controller = new AbortController();
    current = controller;
    setState({ navigation: 'loading' });

    let data;
    try {
      data = await load(to, controller.signal);
    } catch (error) {
      if (current === controller) {
        current = null;
        setState({ navigation: 'idle' });
      }
      return;
    }

    // пока ждали, могла начаться новая навигация — тогда молчим
    if (current !== controller) return;
    current = null;
    setState({ location: to, navigation: 'idle', data });
  }

  return {
    navigate,
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
`,
  tests: `
function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return { promise, resolve, reject };
}

it('pending: location старый, navigation = loading', async () => {
  const d = deferred();
  const nav = createNavigator({ initial: '/', load: () => d.promise });
  const p = nav.navigate('/projects');
  expect(nav.getState()).toEqual({ location: '/', navigation: 'loading', data: null });
  d.resolve(['p1']);
  await p;
  expect(nav.getState()).toEqual({ location: '/projects', navigation: 'idle', data: ['p1'] });
});
it('подписчики получают оба изменения', async () => {
  const nav = createNavigator({ initial: '/', load: async (to) => to.toUpperCase() });
  const seen = [];
  nav.subscribe((s) => seen.push(s.navigation + ' ' + s.location));
  await nav.navigate('/a');
  expect(seen).toEqual(['loading /', 'idle /a']);
});
it('новая навигация отменяет старую', async () => {
  const signals = [];
  const pending = {};
  const nav = createNavigator({
    initial: '/',
    load: (to, signal) => {
      signals.push(signal);
      pending[to] = deferred();
      return pending[to].promise;
    },
  });
  const slow = nav.navigate('/slow');
  const fast = nav.navigate('/fast');
  expect(signals[0].aborted).toBe(true);
  expect(signals[1].aborted).toBe(false);
  pending['/fast'].resolve('fast data');
  await fast;
  pending['/slow'].resolve('slow data');
  await slow;
  expect(nav.getState()).toEqual({ location: '/fast', navigation: 'idle', data: 'fast data' });
});
it('устаревший ответ не сбрасывает pending новой навигации', async () => {
  const pending = {};
  const nav = createNavigator({
    initial: '/',
    load: (to) => (pending[to] = deferred()).promise,
  });
  const a = nav.navigate('/a');
  nav.navigate('/b');
  pending['/a'].resolve('a');
  await a;
  expect(nav.getState().navigation).toBe('loading');
  expect(nav.getState().location).toBe('/');
});
it('ошибка последней навигации возвращает idle', async () => {
  const nav = createNavigator({ initial: '/', load: async () => { throw new Error('сеть'); } });
  await nav.navigate('/x');
  expect(nav.getState()).toEqual({ location: '/', navigation: 'idle', data: null });
});
it('state — новый объект при изменении', async () => {
  const nav = createNavigator({ initial: '/', load: async () => 1 });
  const s0 = nav.getState();
  await nav.navigate('/a');
  expect(nav.getState()).not.toBe(s0);
  expect(s0.location).toBe('/');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Гонка навигаций',
        text: 'Пользователь кликает «Проекты» (медленно), потом сразу «Настройки» (быстро). Ответ «Проектов» приходит последним. Если просто записывать каждый ответ, пользователь окажется на странице, на которую уже передумал идти.',
      },
      {
        title: 'Отменяем предыдущую',
        text: 'Храним `AbortController` текущей навигации. Новая навигация первым делом вызывает `abort()` у старой: fetch внутри загрузчика прервётся, сеть освободится.',
        code: `current?.abort();
const controller = new AbortController();
current = controller;`,
      },
      {
        title: 'Pending UI',
        text: 'Сразу ставим `navigation: "loading"`, но **location не меняем** — пользователь видит старую страницу с индикатором. Это то, что возвращает `useNavigation()` в React Router.',
        code: `setState({ navigation: 'loading' });`,
      },
      {
        title: 'Фиксируем только свою навигацию',
        text: 'После `await` проверяем: я всё ещё последняя? Если `current` уже другой — молча выходим. abort() не всегда успевает (данные уже пришли), поэтому проверка идентичности обязательна.',
        code: `if (current !== controller) return;
current = null;
setState({ location: to, navigation: 'idle', data });`,
      },
      {
        title: 'Ошибки',
        text: 'Отменённый fetch бросает `AbortError` — это не ошибка для пользователя. Реагируем, только если упала последняя навигация.',
        code: `} catch (error) {
  if (current === controller) {
    current = null;
    setState({ navigation: 'idle' });
  }
  return;
}`,
      },
    ],
    mistakes: [
      'Полагаться только на `abort()`: если промис уже разрешился, отмена ничего не даст — нужна проверка «я последний?».',
      'Менять location сразу при клике — пользователь видит пустую новую страницу вместо старой с индикатором.',
      'Мутировать state — подписчики (и `useSyncExternalStore`) не заметят изменения.',
    ],
  },
  hints: [
    'Храни `current` — контроллер последней навигации. В начале navigate: `current?.abort()` и новый контроллер.',
    'После `await load(...)` сравни `current === controller`; если нет — выйди без изменений.',
    'Ошибку загрузки лови try/catch и сбрасывай в idle только для последней навигации.',
  ],
});

export const preload = exercise({
  id: 'router-preload-intent',
  title: '🔧 Предзагрузка по намерению: наведение, задержка, кэш',
  level: 'S',
  starter: `
// createPreloader({ load, delay = 50, staleTime = 30000, now = Date.now })
// preload(href) → Promise:
//   - если в кэше есть запись младше staleTime — вернуть ТОТ ЖЕ промис (без нового load)
//   - иначе load(href), запомнить { promise, at: now() }
//   - если промис отклонён — убрать запись из кэша (следующий preload попробует снова)
// onIntent(href) — наведение/фокус: через delay мс вызвать preload(href);
//   повторный onIntent той же ссылки до срабатывания не создаёт второй таймер
// cancelIntent(href) — курсор ушёл раньше delay: отменить таймер
function createPreloader({ load, delay = 50, staleTime = 30000, now = Date.now }) {
  return {
    preload: (href) => load(href),
    onIntent: (href) => {
      load(href);
    },
    cancelIntent: () => {},
  };
}
`,
  solution: `
function createPreloader({ load, delay = 50, staleTime = 30000, now = Date.now }) {
  const cache = new Map(); // href → { promise, at }
  const timers = new Map(); // href → id таймера

  function preload(href) {
    const hit = cache.get(href);
    if (hit && now() - hit.at < staleTime) return hit.promise;

    const promise = load(href);
    const entry = { promise, at: now() };
    cache.set(href, entry);
    promise.catch(() => {
      // удаляем только свою запись: за это время её мог заменить новый запрос
      if (cache.get(href) === entry) cache.delete(href);
    });
    return promise;
  }

  function onIntent(href) {
    if (timers.has(href)) return;
    timers.set(
      href,
      setTimeout(() => {
        timers.delete(href);
        preload(href);
      }, delay),
    );
  }

  function cancelIntent(href) {
    clearTimeout(timers.get(href));
    timers.delete(href);
  }

  return { preload, onIntent, cancelIntent };
}
`,
  tests: `
let t;
const now = () => t;
beforeEach(() => {
  t = 0;
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

it('мимолётное наведение не грузит', () => {
  const load = vi.fn(async () => 'data');
  const p = createPreloader({ load, now });
  p.onIntent('/a');
  vi.advanceTimersByTime(30);
  p.cancelIntent('/a');
  vi.advanceTimersByTime(100);
  expect(load).not.toHaveBeenCalled();
});
it('наведение дольше delay запускает загрузку', () => {
  const load = vi.fn(async () => 'data');
  const p = createPreloader({ load, now });
  p.onIntent('/a');
  vi.advanceTimersByTime(49);
  expect(load).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(load).toHaveBeenCalledWith('/a');
});
it('повторный onIntent не дублирует таймер', () => {
  const load = vi.fn(async () => 'data');
  const p = createPreloader({ load, now });
  p.onIntent('/a');
  p.onIntent('/a');
  vi.advanceTimersByTime(100);
  expect(load).toHaveBeenCalledTimes(1);
});
it('клик после наведения берёт данные из кэша', async () => {
  const load = vi.fn(async (href) => 'data ' + href);
  const p = createPreloader({ load, now });
  p.onIntent('/a');
  vi.advanceTimersByTime(50);
  t = 1000;
  expect(await p.preload('/a')).toBe('data /a');
  expect(load).toHaveBeenCalledTimes(1);
});
it('одновременные preload — один запрос и тот же промис', () => {
  const load = vi.fn(() => new Promise(() => {}));
  const p = createPreloader({ load, now });
  expect(p.preload('/a')).toBe(p.preload('/a'));
  expect(load).toHaveBeenCalledTimes(1);
});
it('после staleTime — новый запрос', () => {
  const load = vi.fn(async () => 'data');
  const p = createPreloader({ load, now, staleTime: 5000 });
  p.preload('/a');
  t = 4999;
  p.preload('/a');
  expect(load).toHaveBeenCalledTimes(1);
  t = 5000;
  p.preload('/a');
  expect(load).toHaveBeenCalledTimes(2);
});
it('ошибка не застревает в кэше', async () => {
  let fail = true;
  const load = vi.fn(async () => {
    if (fail) throw new Error('сеть');
    return 'ok';
  });
  const p = createPreloader({ load, now });
  await expect(p.preload('/a')).rejects.toThrow('сеть');
  fail = false;
  expect(await p.preload('/a')).toBe('ok');
  expect(load).toHaveBeenCalledTimes(2);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем намерение, а не клик',
        text: 'Между наведением курсора и кликом проходит 100–300 мс. Если начать загрузку при наведении, к клику данные (и код маршрута) уже частично или полностью готовы. Это `preload="intent"` в TanStack Router и `prefetch="intent"` у `<Link>` в React Router.',
      },
      {
        title: 'Задержка отсекает случайные наведения',
        text: 'Курсор, пролетающий над меню, не должен запускать десять запросов. Ставим таймер на `delay` мс и отменяем его, если курсор ушёл.',
        code: `function onIntent(href) {
  if (timers.has(href)) return;
  timers.set(href, setTimeout(() => {
    timers.delete(href);
    preload(href);
  }, delay));
}`,
      },
      {
        title: 'Кэш промисов',
        text: 'Храним **промис**, а не данные: если клик случился, пока запрос ещё летит, навигация подхватит тот же промис — второй запрос не нужен (дедупликация).',
        code: `const hit = cache.get(href);
if (hit && now() - hit.at < staleTime) return hit.promise;
const promise = load(href);
cache.set(href, { promise, at: now() });`,
      },
      {
        title: 'Ошибки не кэшируем',
        text: 'Если запрос упал, запись нужно убрать, иначе следующий клик получит тот же отклонённый промис. Удаляем только свою запись — её мог уже заменить новый запрос.',
        code: `promise.catch(() => {
  if (cache.get(href) === entry) cache.delete(href);
});`,
      },
    ],
    mistakes: [
      'Кэшировать результат, а не промис: два быстрых вызова до ответа сделают два запроса.',
      'Не отменять таймер на mouseleave — предзагрузка всего, над чем пролетел курсор.',
      'Кэшировать отклонённый промис навсегда — ошибка сети «залипает» до перезагрузки.',
      'Бесконечный кэш без staleTime — пользователь видит данные часовой давности.',
    ],
  },
  hints: [
    'Две Map: `cache` (href → { promise, at }) и `timers` (href → id таймера).',
    'В preload сравни `now() - at < staleTime`; на `promise.catch` удаляй запись, если она всё ещё твоя.',
    'onIntent: если таймер для href уже есть — выйти; cancelIntent: `clearTimeout` и удалить из Map.',
  ],
});

export const typedParams = exercise({
  id: 'router-typed-params',
  title: '🔧 Типобезопасные params из строки пути',
  env: 'types',
  level: 'S+',
  starter: `
// RouteParams<'/users/:userId/posts/:postId'> → { userId: string; postId: string }
// ':lang?' — необязательный параметр → { lang?: string }
// '*' в конце → { '*': string }
// без параметров → {}
type RouteParams<P extends string> = Record<string, string>;
`,
  solution: `
// '/a/:b/c' → 'a' | ':b' | 'c'
type Segments<P extends string> = P extends \`\${infer Head}/\${infer Tail}\` ? Head | Segments<Tail> : P;

type RequiredName<S> = S extends \`:\${infer N}?\` ? never : S extends \`:\${infer N}\` ? N : S extends '*' ? '*' : never;
type OptionalName<S> = S extends \`:\${infer N}?\` ? N : never;

// Склеиваем пересечение в один объект, чтобы Equal и подсказки IDE видели плоский тип
type Flatten<T> = { [K in keyof T]: T[K] };

type RouteParams<P extends string> = Flatten<
  { [K in RequiredName<Segments<P>>]: string } & { [K in OptionalName<Segments<P>>]?: string }
>;
`,
  tests: `type cases = [
  Expect<Equal<RouteParams<'/users/:id'>, { id: string }>>,
  Expect<Equal<RouteParams<'/users/:userId/posts/:postId'>, { userId: string; postId: string }>>,
  Expect<Equal<RouteParams<'/:lang?/about'>, { lang?: string }>>,
  Expect<Equal<RouteParams<'/files/*'>, { '*': string }>>,
  Expect<Equal<RouteParams<'/about'>, {}>>,
];

// Так типизирован href() в React Router 7 и Link в TanStack Router
declare function href<P extends string>(path: P, params: RouteParams<P>): string;
href('/users/:id', { id: '1' });
// @ts-expect-error — забыли параметр
href('/users/:id', {});
// @ts-expect-error — опечатка в имени
href('/users/:id', { userId: '1' });
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      {
        title: 'Строку пути можно разобрать типами',
        text: 'Template literal types умеют «откусывать» части строки через `infer`. Значит, компилятор может вытащить имена параметров прямо из `"/users/:id"` — без кодогенерации.',
      },
      {
        title: 'Делим на сегменты',
        text: 'Рекурсивно режем по первому `/`: голова идёт в объединение, хвост обрабатываем дальше. На выходе — union всех сегментов.',
        code: `type Segments<P extends string> =
  P extends \`\${infer Head}/\${infer Tail}\` ? Head | Segments<Tail> : P;
// Segments<'/users/:id'> = '' | 'users' | ':id'`,
      },
      {
        title: 'Достаём имена',
        text: 'Условный тип распределяется по union: каждый сегмент проверяется отдельно. Сначала отсеиваем необязательные (`:x?`), иначе `infer N` захватит имя вместе с вопросом.',
        code: `type RequiredName<S> = S extends \`:\${infer N}?\` ? never
  : S extends \`:\${infer N}\` ? N
  : S extends '*' ? '*' : never;
type OptionalName<S> = S extends \`:\${infer N}?\` ? N : never;`,
      },
      {
        title: 'Собираем объект',
        text: 'Два mapped type — обязательные и необязательные ключи — и пересечение. `Flatten` превращает `A & B` в один плоский объект: так `Equal` совпадёт, а IDE покажет понятную подсказку.',
        code: `type Flatten<T> = { [K in keyof T]: T[K] };
type RouteParams<P extends string> = Flatten<
  { [K in RequiredName<Segments<P>>]: string } & { [K in OptionalName<Segments<P>>]?: string }
>;`,
      },
    ],
    mistakes: [
      'Проверять `:${infer N}` раньше `:${infer N}?` — у необязательного параметра имя получится `"lang?"`.',
      'Оставить пересечение без Flatten — `Equal` считает `{a: string} & {}` и `{a: string}` разными типами.',
      'Типизировать params как `Record<string, string>` — опечатка в имени параметра всплывёт только в рантайме.',
    ],
  },
  hints: [
    'Начни с `Segments<P>`: `P extends `${infer H}/${infer T}` ? H | Segments<T> : P`.',
    'Из каждого сегмента достань имя условным типом; необязательные (`:x?`) проверь первыми.',
    'Собери `{ [K in Обязательные]: string } & { [K in Необязательные]?: string }` и «сплющь» mapped type по keyof.',
  ],
});

export const navigationQuiz = quiz({
  id: 'router-use-navigation',
  level: 'M',
  question: 'Пользователь отправил <Form method="post"> в React Router. Какие состояния пройдёт useNavigation().state?',
  options: [
    {
      text: 'idle → submitting → loading → idle',
      correct: true,
      explain: 'submitting — работает action; loading — после action роутер заново вызывает загрузчики совпавших маршрутов (revalidation) или переходит по redirect; idle — новые данные отрисованы.',
    },
    { text: 'idle → loading → idle', explain: 'Так выглядит обычный переход по ссылке (GET). У POST есть отдельная фаза submitting.' },
    { text: 'idle → submitting → idle', explain: 'Пропущена ревалидация: после мутации данные на странице устарели, и роутер перезапрашивает их сам.' },
    { text: 'useNavigation отслеживает только переходы по Link', explain: 'Отправки форм — тоже навигации. А вот useFetcher — нет: у фетчера своё состояние, и URL не меняется.' },
  ],
});

export const splittingQuiz = quiz({
  id: 'router-lazy-waterfall',
  level: 'S',
  question: 'Маршрут объявлен как lazy: () => import("./project") — и компонент, и loader лежат в этом чанке. Что происходит при переходе?',
  options: [
    {
      text: 'Сначала скачивается чанк, только потом вызывается loader — водопад «код → данные»',
      correct: true,
      explain: 'Роутер не может вызвать loader, которого ещё нет. Решения: держать loader в основном бандле, а лениво грузить только Component (в React Router 7 — lazy-объект с отдельными свойствами); предзагружать чанк по намерению; в TanStack Router — разделение на .tsx и .lazy.tsx.',
    },
    { text: 'Чанк и данные грузятся параллельно автоматически', explain: 'Только если loader доступен без чанка. Иначе код загрузчика сначала надо скачать.' },
    { text: 'React.lazy внутри элемента маршрута грузит быстрее, чем route.lazy', explain: 'Наоборот: React.lazy узнаёт о чанке только при рендере — ещё позже, после загрузчиков. route.lazy хотя бы стартует в начале навигации.' },
  ],
});
