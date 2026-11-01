import { exercise, quiz } from '../../src/data/types';

export const boundaryQuiz = quiz({
  id: 'arch-boundary-quiz',
  level: 'M',
  question: 'Какие ошибки перехватит `ErrorBoundary` в React? (несколько ответов)',
  options: [
    { text: 'Исключение, брошенное во время рендера дочернего компонента', correct: true, explain: 'Это его основная задача: ошибка при рендере, в методах жизненного цикла и конструкторах поддерева.' },
    { text: 'Исключение в `useEffect`, если оно брошено синхронно во время выполнения эффекта', correct: true, explain: 'Синхронные ошибки в эффектах React ловит так же, как ошибки рендера, — граница сработает.' },
    { text: 'Ошибка в обработчике клика (`onClick`)', explain: 'Нет. Обработчики событий выполняются вне рендера, граница их не видит. Нужен собственный `try/catch` или передача ошибки в состояние.' },
    { text: 'Отклонённый промис из `fetch` в `.then()` или после `await`', explain: 'Нет. Асинхронные ошибки вне рендера границей не ловятся. Их кладут в состояние (и показывают из него) либо пробрасывают в рендер: `setState(() => { throw err; })`; библиотеки данных делают это через опцию `throwOnError`.' },
  ],
});

export const loadingQuiz = quiz({
  id: 'arch-loading-quiz',
  level: 'S',
  question: 'Список товаров в каталоге грузится 0,5–2 секунды, структура карточек известна заранее. Что показать, пока данных нет? (несколько ответов)',
  options: [
    { text: 'Скелетон: серые блоки в форме карточек, чтобы страница не «прыгала» при появлении данных', correct: true, explain: 'Для содержимого известной формы скелетон снижает сдвиги layout (CLS) и воспринимается быстрее, чем пустота или центральный спиннер.' },
    { text: 'Полноэкранный спиннер, скрывающий всю страницу', explain: 'Прячет и то, что уже можно показать (шапку, фильтры), и не даёт понять, что именно загружается. Годится для коротких действий, не для загрузки страницы.' },
    { text: 'Ничего, пока всё не загрузится', explain: 'Пустой экран выглядит как зависание. Для загрузки дольше ~300 мс нужна обратная связь.' },
    { text: 'Показать скелетон, но только если загрузка длится дольше короткой паузы (~200–300 мс), чтобы быстрый ответ не мигал', correct: true, explain: 'Верно: мерцание на быстрых ответах раздражает. Показ откладывают на задержку и держат минимум пару сотен миллисекунд, пока он уже появился.' },
  ],
});

export const requestMachine = exercise({
  id: 'arch-request-machine',
  title: 'requestReducer: состояния запроса',
  level: 'M',
  starter: `
// Состояние данных с сервера — не «isLoading + data + error» в куче флагов, а автомат с пятью состояниями:
//   idle (ещё не просили), loading (первая загрузка), success, error, stale (данные уже есть, идёт фоновое обновление).
// Состояние: { status, data, error }; начальное: { status: 'idle', data: null, error: null }.
// requestReducer(state, event) -> новое состояние. События: { type: 'fetch' }, { type: 'resolve', data },
//   { type: 'reject', error }, { type: 'reset' }.
//   fetch:   idle -> loading; error -> loading (данные и ошибка сбрасываются);
//            success -> stale (данные остаются, ошибка null); loading и stale остаются как есть;
//   resolve: loading или stale -> success { data, error: null };
//   reject:  loading -> error { data: null, error };
//            stale -> error, но СТАРЫЕ ДАННЫЕ ОСТАЮТСЯ (их можно показать с плашкой «не удалось обновить»);
//   reset:   из любого состояния -> idle (данные и ошибка null);
//   всё остальное (resolve в idle, reject в success…) — невозможный переход: вернуть ТОТ ЖЕ объект состояния.
// Не мутируйте state.
const initial = { status: 'idle', data: null, error: null };

function requestReducer(state, event) {
  return state;
}
`,
  solution: `
const initial = { status: 'idle', data: null, error: null };

function requestReducer(state, event) {
  switch (event.type) {
    case 'reset':
      return { status: 'idle', data: null, error: null };
    case 'fetch':
      if (state.status === 'idle' || state.status === 'error') return { status: 'loading', data: null, error: null };
      if (state.status === 'success') return { status: 'stale', data: state.data, error: null };
      return state;
    case 'resolve':
      if (state.status === 'loading' || state.status === 'stale') return { status: 'success', data: event.data, error: null };
      return state;
    case 'reject':
      if (state.status === 'loading') return { status: 'error', data: null, error: event.error };
      if (state.status === 'stale') return { status: 'error', data: state.data, error: event.error };
      return state;
    default:
      return state;
  }
}
`,
  tests: `
const run = (events, start = initial) => events.reduce(requestReducer, start);

it('первая загрузка: idle -> loading -> success', () => {
  const loading = run([{ type: 'fetch' }]);
  expect(loading).toEqual({ status: 'loading', data: null, error: null });
  expect(run([{ type: 'fetch' }, { type: 'resolve', data: [1, 2] }])).toEqual({ status: 'success', data: [1, 2], error: null });
});

it('ошибка первой загрузки и повтор', () => {
  const err = run([{ type: 'fetch' }, { type: 'reject', error: 'boom' }]);
  expect(err).toEqual({ status: 'error', data: null, error: 'boom' });
  expect(run([{ type: 'fetch' }], err)).toEqual({ status: 'loading', data: null, error: null });
});

it('обновление успешных данных идёт в stale: данные не пропадают', () => {
  const ok = run([{ type: 'fetch' }, { type: 'resolve', data: 'A' }]);
  const stale = run([{ type: 'fetch' }], ok);
  expect(stale).toEqual({ status: 'stale', data: 'A', error: null });
  expect(run([{ type: 'resolve', data: 'B' }], stale)).toEqual({ status: 'success', data: 'B', error: null });
});

it('ошибка при фоновом обновлении сохраняет старые данные', () => {
  const stale = { status: 'stale', data: 'A', error: null };
  expect(run([{ type: 'reject', error: 'net' }], stale)).toEqual({ status: 'error', data: 'A', error: 'net' });
});

it('после ошибки с данными новая загрузка снова чистая', () => {
  const err = { status: 'error', data: 'A', error: 'net' };
  expect(run([{ type: 'fetch' }], err)).toEqual({ status: 'loading', data: null, error: null });
});

it('невозможные переходы возвращают тот же объект', () => {
  const idle = initial;
  expect(requestReducer(idle, { type: 'resolve', data: 1 })).toBe(idle);
  expect(requestReducer(idle, { type: 'reject', error: 'x' })).toBe(idle);
  const loading = { status: 'loading', data: null, error: null };
  expect(requestReducer(loading, { type: 'fetch' })).toBe(loading);
  const success = { status: 'success', data: 1, error: null };
  expect(requestReducer(success, { type: 'reject', error: 'late' })).toBe(success);
  expect(requestReducer(success, { type: 'unknown' })).toBe(success);
});

it('reset возвращает в idle из любого состояния', () => {
  for (const s of [
    { status: 'success', data: 1, error: null },
    { status: 'error', data: null, error: 'x' },
    { status: 'stale', data: 1, error: null },
  ]) expect(requestReducer(s, { type: 'reset' })).toEqual(initial);
});

it('не мутирует состояние', () => {
  const s = Object.freeze({ status: 'success', data: 1, error: null });
  expect(() => requestReducer(s, { type: 'fetch' })).not.toThrow();
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем автомат', text: 'Три булевых флага `isLoading`, `isError`, `hasData` дают восемь комбинаций, из которых осмысленны четыре. Остальные («загрузка и ошибка одновременно») — баги, которые компилятор не поймает. Одно поле `status` делает невозможные состояния непредставимыми ([10/05](/learn/10-state/05-machines-url)).' },
      { title: 'Сильная сторона stale', text: 'Когда данные уже есть и мы их обновляем, нельзя возвращаться в `loading` и показывать скелетон поверх готового списка. `stale` хранит старые данные и означает «показываем, но обновляем». Здесь же прячется тонкость: если обновление не удалось, ошибка не должна стирать данные.', code: `case 'fetch': if (state.status === 'success') return { status: 'stale', data: state.data, error: null };` },
      { title: 'Невозможные переходы', text: 'Запоздавший `resolve` в состоянии `idle` или `reject` после успеха не должны ломать состояние: возвращаем **тот же объект**. Это бонус для React: `useReducer` не вызовет лишний рендер, если состояние не изменилось по ссылке.', code: `default: return state;` },
    ],
    mistakes: [
      'Хранить `isLoading` и `error` отдельными флагами — появляются невозможные комбинации.',
      'При обновлении сбрасывать данные: список мигает скелетоном при каждом фокусе окна.',
      'При ошибке фонового обновления стирать данные — пользователь теряет то, что уже видел.',
      'Мутировать состояние в редьюсере.',
    ],
  },
  hints: [
    'Сначала `reset` и `default: return state`, затем разберите `fetch`, `resolve`, `reject` по текущему `status`.',
    '`success` + `fetch` -> `stale` с теми же данными; `error` + `fetch` -> `loading` с чистыми данными.',
    '`reject` в `stale` сохраняет `data: state.data`.',
  ],
});

export const errorPolicy = exercise({
  id: 'arch-error-policy',
  title: 'presentError: где и как показать ошибку',
  level: 'M',
  starter: `
// Решает, как показать нормализованную ошибку (см. урок 02: { kind, status?, message, retryable }).
// presentError(error, { trigger, hasData }) -> { where, retry, message } (+ to для redirect).
//   trigger: 'load' (загрузка данных для экрана) или 'action' (пользователь нажал кнопку: сохранить, удалить).
//   hasData: на экране уже есть данные.
// Правила по порядку, первое подошедшее:
//   1. kind === 'aborted'                      -> { where: 'silent', retry: false, message: '' }
//   2. status 401                              -> { where: 'redirect', to: '/login', retry: false, message: '' }
//   3. status 403                              -> { where: 'page', retry: false, message: 'Нет доступа' }
//   4. status 404, trigger 'load', нет данных  -> { where: 'page', retry: false, message: 'Не найдено' }
//   5. status 422                              -> { where: 'inline', retry: false, message: error.message }
//   6. trigger 'action'                        -> { where: 'toast', retry: false, message: error.message }
//   7. trigger 'load', есть данные             -> { where: 'banner', retry: error.retryable, message: error.message }
//   8. trigger 'load', данных нет              -> { where: 'inline', retry: error.retryable, message: error.message }
// Для kind 'network' вместо message сервера всегда пишем 'Нет соединения. Проверьте интернет' (в правилах 5–8).
function presentError(error, ctx) {
  return null;
}
`,
  solution: `
function presentError(error, { trigger, hasData }) {
  if (error.kind === 'aborted') return { where: 'silent', retry: false, message: '' };
  if (error.status === 401) return { where: 'redirect', to: '/login', retry: false, message: '' };
  if (error.status === 403) return { where: 'page', retry: false, message: 'Нет доступа' };
  if (error.status === 404 && trigger === 'load' && !hasData) return { where: 'page', retry: false, message: 'Не найдено' };
  const message = error.kind === 'network' ? 'Нет соединения. Проверьте интернет' : error.message;
  if (error.status === 422) return { where: 'inline', retry: false, message };
  if (trigger === 'action') return { where: 'toast', retry: false, message };
  if (hasData) return { where: 'banner', retry: !!error.retryable, message };
  return { where: 'inline', retry: !!error.retryable, message };
}
`,
  tests: `
const load = { trigger: 'load', hasData: false };
const http = (status, message = 'Ошибка сервера', retryable = status >= 500) => ({ kind: 'http', status, message, retryable });

it('отмена молчит', () => {
  expect(presentError({ kind: 'aborted', retryable: false, message: 'x' }, load)).toEqual({ where: 'silent', retry: false, message: '' });
});

it('401 — на страницу входа', () => {
  expect(presentError(http(401), { trigger: 'action', hasData: true }))
    .toEqual({ where: 'redirect', to: '/login', retry: false, message: '' });
});

it('403 — страница «нет доступа», без повтора', () => {
  expect(presentError(http(403), load)).toEqual({ where: 'page', retry: false, message: 'Нет доступа' });
});

it('404: страница только при загрузке экрана без данных', () => {
  expect(presentError(http(404), load)).toEqual({ where: 'page', retry: false, message: 'Не найдено' });
  expect(presentError(http(404, 'Нет такого'), { trigger: 'action', hasData: true }))
    .toEqual({ where: 'toast', retry: false, message: 'Нет такого' });
  expect(presentError(http(404, 'Нет такого'), { trigger: 'load', hasData: true }))
    .toEqual({ where: 'banner', retry: false, message: 'Нет такого' });
});

it('422 — под полем формы, независимо от контекста', () => {
  expect(presentError(http(422, 'Неверный email'), { trigger: 'action', hasData: true }))
    .toEqual({ where: 'inline', retry: false, message: 'Неверный email' });
});

it('ошибка действия — тост без повтора', () => {
  expect(presentError(http(500), { trigger: 'action', hasData: true })).toEqual({ where: 'toast', retry: false, message: 'Ошибка сервера' });
});

it('загрузка с данными — баннер, без данных — блок на месте контента; повтор по retryable', () => {
  expect(presentError(http(503), { trigger: 'load', hasData: true })).toEqual({ where: 'banner', retry: true, message: 'Ошибка сервера' });
  expect(presentError(http(503), load)).toEqual({ where: 'inline', retry: true, message: 'Ошибка сервера' });
  expect(presentError(http(400, 'Плохой запрос'), load)).toEqual({ where: 'inline', retry: false, message: 'Плохой запрос' });
});

it('сетевая ошибка получает понятное сообщение', () => {
  const net = { kind: 'network', message: 'Failed to fetch', retryable: true };
  expect(presentError(net, load)).toEqual({ where: 'inline', retry: true, message: 'Нет соединения. Проверьте интернет' });
  expect(presentError(net, { trigger: 'action', hasData: true }).message).toBe('Нет соединения. Проверьте интернет');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем политика', text: 'Если каждый компонент сам решает, показать ли тост, баннер или страницу, приложение ведёт себя непредсказуемо: на одном экране 401 уводит на вход, на другом висит красный текст. Политика — одна чистая функция «ошибка + контекст → способ показа». Её легко тестировать и менять в одном месте.' },
      { title: 'Порядок правил', text: 'Правила идут от самых специфичных к общим: отмена и 401 действуют везде, 403/404 — про страницу, 422 — про поле, затем по контексту. Порядок важен: если поставить «ошибка действия — тост» выше, 422 из формы окажется в тосте, а не под полем.', code: `if (error.status === 422) return { where: 'inline', ... };\nif (trigger === 'action') return { where: 'toast', ... };` },
      { title: 'Контекст решает', text: 'Один и тот же 503 на экране со списком даёт баннер «не удалось обновить» над старыми данными, а при первой загрузке — блок с кнопкой «Повторить» на месте контента. Ошибка действия — тост, потому что экран и данные никуда не делись.' },
    ],
    mistakes: [
      'Заменять весь экран ошибкой, когда данные у пользователя уже есть.',
      'Показывать тост на ошибку валидации формы вместо подсказки у поля.',
      'Показывать «Повторить» для 4xx: повтор того же запроса даст тот же отказ.',
      'Выводить `Failed to fetch` как есть вместо понятного текста.',
    ],
  },
  hints: [
    'Идите сверху вниз по правилам: специфичные (отмена, 401, 403, 404, 422) раньше общих (`action`, `load`).',
    'Сообщение для `network` вычислите один раз и используйте в правилах 5–8.',
    '`retry` берите из `error.retryable` и приводите к булеву `!!`.',
  ],
});

export const optimisticList = exercise({
  id: 'arch-optimistic-list',
  title: '🔧 Оптимистичный список с откатом',
  level: 'S',
  starter: `
// createList({ items, api }) -> { getState(), add(text), remove(id) }
//   items — начальный массив { id, text }; api.add(text) -> Promise<{ id, text }> (сервер присваивает id);
//   api.remove(id) -> Promise. getState() -> { items, error } (items — актуальный массив, error — null или строка).
// Оптимистично: интерфейс меняется СРАЗУ, не дожидаясь сервера.
//   add(text):    сразу добавить в конец { id: 'tmp-N', text, pending: true } (N — счётчик с 1);
//                 успех  -> заменить временный элемент на ответ сервера { ...ответ, pending: false } на ТОМ ЖЕ месте;
//                 ошибка -> убрать временный элемент и записать error = 'Не удалось добавить';
//   remove(id):   сразу убрать элемент; ошибка -> вернуть его на прежний индекс (но не дальше конца списка)
//                 и записать error = 'Не удалось удалить'. Неизвестный id — ничего не делать, вернуть false.
//   Каждая операция при старте очищает error. Возвращают Promise<boolean> (успех), НИКОГДА не реджектятся.
// Важно: откат не должен затирать изменения, сделанные другими операциями, пока шёл запрос
// (нельзя просто вернуть «снимок» списка, сделанный до операции).
function createList({ items, api }) {
  let state = { items: items.slice(), error: null };
  return {
    getState: () => state,
    async add(text) { return false; },
    async remove(id) { return false; },
  };
}
`,
  solution: `
function createList({ items, api }) {
  let state = { items: items.slice(), error: null };
  let tmp = 0;
  const set = (patch) => { state = { ...state, ...patch }; };

  return {
    getState: () => state,
    async add(text) {
      const id = 'tmp-' + ++tmp;
      set({ items: [...state.items, { id, text, pending: true }], error: null });
      try {
        const saved = await api.add(text);
        set({ items: state.items.map((it) => (it.id === id ? { ...saved, pending: false } : it)) });
        return true;
      } catch {
        set({ items: state.items.filter((it) => it.id !== id), error: 'Не удалось добавить' });
        return false;
      }
    },
    async remove(id) {
      const index = state.items.findIndex((it) => it.id === id);
      if (index === -1) return false;
      const item = state.items[index];
      set({ items: state.items.filter((it) => it.id !== id), error: null });
      try {
        await api.remove(id);
        return true;
      } catch {
        const next = state.items.slice();
        next.splice(Math.min(index, next.length), 0, item);
        set({ items: next, error: 'Не удалось удалить' });
        return false;
      }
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

function setup(items = [{ id: 1, text: 'a' }, { id: 2, text: 'b' }, { id: 3, text: 'c' }]) {
  const calls = [];
  const api = {
    add(text) { const d = deferred(); calls.push({ op: 'add', text, d }); return d.promise; },
    remove(id) { const d = deferred(); calls.push({ op: 'remove', id, d }); return d.promise; },
  };
  return { list: createList({ items, api }), calls };
}
const ids = (list) => list.getState().items.map((i) => i.id);

it('add: элемент появляется сразу как pending, затем подменяется ответом сервера', async () => {
  const { list, calls } = setup();
  const p = list.add('d');
  expect(list.getState().items[3]).toEqual({ id: 'tmp-1', text: 'd', pending: true });
  calls[0].d.resolve({ id: 10, text: 'd' });
  expect(await p).toBe(true);
  expect(list.getState().items[3]).toEqual({ id: 10, text: 'd', pending: false });
  expect(list.getState().error).toBeNull();
});

it('add: при ошибке временный элемент исчезает, ошибка записана', async () => {
  const { list, calls } = setup();
  const p = list.add('d');
  calls[0].d.reject(new Error('500'));
  expect(await p).toBe(false);
  expect(ids(list)).toEqual([1, 2, 3]);
  expect(list.getState().error).toBe('Не удалось добавить');
});

it('remove: элемент пропадает сразу; при успехе остаётся удалённым', async () => {
  const { list, calls } = setup();
  const p = list.remove(2);
  expect(ids(list)).toEqual([1, 3]);
  calls[0].d.resolve();
  expect(await p).toBe(true);
  expect(ids(list)).toEqual([1, 3]);
});

it('remove: при ошибке элемент возвращается на своё место', async () => {
  const { list, calls } = setup();
  const p = list.remove(2);
  calls[0].d.reject(new Error('500'));
  expect(await p).toBe(false);
  expect(ids(list)).toEqual([1, 2, 3]);
  expect(list.getState().error).toBe('Не удалось удалить');
});

it('откат remove не затирает add, сделанный пока шёл запрос', async () => {
  const { list, calls } = setup();
  const rm = list.remove(1);
  const add = list.add('d');
  calls[1].d.resolve({ id: 10, text: 'd' });
  await add;
  calls[0].d.reject(new Error('500'));
  await rm;
  expect(ids(list)).toEqual([1, 2, 3, 10]);
});

it('откат add не затирает успешный remove', async () => {
  const { list, calls } = setup();
  const add = list.add('d');
  const rm = list.remove(2);
  calls[1].d.resolve();
  await rm;
  calls[0].d.reject(new Error('500'));
  await add;
  expect(ids(list)).toEqual([1, 3]);
});

it('возврат на индекс не выходит за конец списка', async () => {
  const { list, calls } = setup();
  const rmLast = list.remove(3);
  const rmOther = list.remove(1);
  calls[1].d.resolve();
  await rmOther;
  calls[0].d.reject(new Error('500'));
  await rmLast;
  expect(ids(list)).toEqual([2, 3]);
});

it('новая операция очищает прежнюю ошибку', async () => {
  const { list, calls } = setup();
  const p = list.add('x');
  calls[0].d.reject(new Error('500'));
  await p;
  expect(list.getState().error).not.toBeNull();
  const q = list.add('y');
  expect(list.getState().error).toBeNull();
  calls[1].d.resolve({ id: 5, text: 'y' });
  await q;
});

it('неизвестный id: запроса нет, возвращается false', async () => {
  const { list, calls } = setup();
  expect(await list.remove(999)).toBe(false);
  expect(calls.length).toBe(0);
});

it('временные id уникальны', () => {
  const { list } = setup([]);
  list.add('a');
  list.add('b');
  expect(ids(list)).toEqual(['tmp-1', 'tmp-2']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея оптимизма', text: 'Большинство запросов успешны, поэтому интерфейс меняют сразу, а сервер «догоняет». Пользователь не ждёт 300 мс после каждого клика. Цена — нужно уметь **откатывать**, если сервер отказал, и объяснить это пользователю (тост/ошибка).' },
      { title: 'Откат точечный, а не снимком', text: 'Наивный откат: «сохранил `prev = state.items`, при ошибке вернул `prev`». Он стирает всё, что изменилось за время запроса: добавленные элементы, успешные удаления. Правильно откатывать **только свою операцию**: при ошибке `add` — убрать свой временный элемент по `id`, при ошибке `remove` — вставить удалённый элемент обратно.', code: `set({ items: state.items.filter((it) => it.id !== id), error: 'Не удалось добавить' });` },
      { title: 'Индекс и границы', text: 'Элемент возвращают на прежний индекс, но за время запроса список мог стать короче, поэтому `Math.min(index, next.length)`. Идеальное восстановление позиции в общем случае невозможно (порядок мог поменяться) — достаточно «примерно там же».', code: `next.splice(Math.min(index, next.length), 0, item);` },
      { title: 'Операции не реджектятся', text: 'Функции возвращают `Promise<boolean>`: у UI один путь обработки, нет неперехваченных промисов. Подробности ошибки лежат в состоянии.' },
    ],
    mistakes: [
      'Откатывать снимком всего списка — затираются параллельные изменения.',
      'Не показывать пользователю, что откат произошёл: элемент тихо «воскресает».',
      'Брать `state` в замыкании до `await` и после него считать актуальным.',
      'Не отличать временный id от серверного: следующая операция над `tmp-1` уходит на сервер.',
    ],
  },
  hints: [
    'Читайте `state` заново после `await` — он мог измениться; обновляйте через `set` (копии, не мутация).',
    'Для `add` откат — `filter` по временному id; для `remove` — запомните `index` и `item` до запроса.',
    'Вставка обратно: `next.splice(Math.min(index, next.length), 0, item)`.',
  ],
});
