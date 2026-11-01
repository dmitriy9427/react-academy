import { exercise, quiz } from '../../src/data/types';

export const frameworkQuiz = quiz({
  id: 'sd-framework-order-quiz',
  level: 'J',
  question: 'Вам дали задачу «спроектируйте ленту новостей». С чего правильно начать ответ на интервью?',
  options: [
    { text: 'Уточнить требования: какие платформы, сколько пользователей, нужны ли офлайн, лайки, реалтайм', correct: true, explain: 'Задача намеренно расплывчата. Требования определяют всё остальное: лента на 100 постов и лента на миллионы проектируются по-разному.' },
    { text: 'Сразу нарисовать компоненты и выбрать Redux или Zustand', explain: 'Выбор инструментов до понимания задачи — типичная ошибка. Может оказаться, что стейт-менеджер вообще не нужен.' },
    { text: 'Назвать самую сложную оптимизацию — виртуализацию списка — и описать её подробно', explain: 'Оптимизации — последний шаг. Без требований непонятно, нужна ли она и какой ценой.' },
    { text: 'Спросить, на каком фреймворке писать, и ждать ответа', explain: 'Фреймворк почти всегда не важен: интервьюер оценивает способ мыслить, а не выбор библиотеки.' },
  ],
});

export const paginationQuiz = quiz({
  id: 'sd-cursor-pagination-quiz',
  level: 'M',
  question: 'Почему в ленте, куда постоянно добавляются новые посты, курсорная пагинация надёжнее, чем `?page=2&limit=20`? (несколько ответов)',
  options: [
    { text: 'При вставке новых постов сверху «смещение» сдвигается: на второй странице снова появится последний пост первой (дубликат)', correct: true, explain: 'Смещение считается от начала, а начало меняется. Курсор указывает на конкретный элемент («после поста X») и не зависит от вставок.' },
    { text: 'Курсор не требует `OFFSET` в базе: запрос по индексу «id < cursor» остаётся быстрым на любой глубине', correct: true, explain: '`OFFSET 100000` заставляет БД прочитать и выбросить сто тысяч строк; поиск по индексу от курсора — нет (см. [31/03](/learn/31-databases/03-indexes)).' },
    { text: 'Курсор позволяет перейти сразу на страницу 50', explain: 'Наоборот: по курсору можно идти только вперёд/назад. Прыжок на произвольную страницу — сильная сторона offset, но для бесконечной ленты он не нужен.' },
    { text: 'Курсор шифруют, поэтому клиент не может подделать запрос', explain: 'Курсор часто делают непрозрачной строкой, но это не защита, а свобода менять формат на сервере, не ломая клиентов.' },
  ],
});

export const visibleRangeExercise = exercise({
  id: 'sd-visible-range',
  title: 'visibleRange: какие строки рисовать',
  level: 'J',
  starter: `
// Виртуализация: в DOM только то, что видно, остальное — пустое место нужной высоты.
// visibleRange({ scrollTop, viewport, itemHeight, count, overscan = 0 })
//   scrollTop  — на сколько прокручен список (px), viewport — высота окна (px),
//   itemHeight — высота одной строки (px, все одинаковые), count — всего строк,
//   overscan   — запас строк сверху и снизу (чтобы не мелькали пустоты при быстрой прокрутке).
// Возвращает { start, end, offsetTop, totalHeight }:
//   start — индекс первой рисуемой строки, end — индекс ПОСЛЕ последней (диапазон [start, end)),
//   offsetTop — на сколько сдвинуть блок строк вниз (start * itemHeight),
//   totalHeight — высота всего списка (count * itemHeight).
// start не меньше 0, end не больше count. Строка, видимая хоть на пиксель, считается видимой.
function visibleRange({ scrollTop, viewport, itemHeight, count, overscan = 0 }) {
  return { start: 0, end: 0, offsetTop: 0, totalHeight: 0 };
}
`,
  solution: `
function visibleRange({ scrollTop, viewport, itemHeight, count, overscan = 0 }) {
  const first = Math.floor(scrollTop / itemHeight);
  const last = Math.ceil((scrollTop + viewport) / itemHeight);
  const start = Math.max(0, first - overscan);
  const end = Math.min(count, last + overscan);
  return { start, end, offsetTop: start * itemHeight, totalHeight: count * itemHeight };
}
`,
  tests: `
it('начало списка', () => {
  expect(visibleRange({ scrollTop: 0, viewport: 100, itemHeight: 20, count: 1000 })).toEqual({
    start: 0, end: 5, offsetTop: 0, totalHeight: 20000,
  });
});

it('прокрутка: частично видимые строки включаются', () => {
  // видно пиксели 50..150: строки 2 (40–60) ... 7 (140–160)
  const r = visibleRange({ scrollTop: 50, viewport: 100, itemHeight: 20, count: 1000 });
  expect(r.start).toBe(2);
  expect(r.end).toBe(8);
  expect(r.offsetTop).toBe(40);
});

it('overscan расширяет диапазон в обе стороны', () => {
  const r = visibleRange({ scrollTop: 400, viewport: 100, itemHeight: 20, count: 1000, overscan: 3 });
  expect(r.start).toBe(17);
  expect(r.end).toBe(28);
  expect(r.offsetTop).toBe(340);
});

it('границы: не уходим за 0 и за count', () => {
  const top = visibleRange({ scrollTop: 0, viewport: 100, itemHeight: 20, count: 1000, overscan: 5 });
  expect(top.start).toBe(0);
  const bottom = visibleRange({ scrollTop: 19900, viewport: 100, itemHeight: 20, count: 1000, overscan: 5 });
  expect(bottom.end).toBe(1000);
});

it('короткий список целиком влезает', () => {
  expect(visibleRange({ scrollTop: 0, viewport: 500, itemHeight: 20, count: 3 })).toEqual({
    start: 0, end: 3, offsetTop: 0, totalHeight: 60,
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Лента из 10 000 постов в DOM — это сотни тысяч узлов: тормозит и вёрстка, и память. Виртуализация рисует только строки в окне, а общую высоту сохраняет пустым блоком, чтобы полоса прокрутки вела себя как обычно.' },
      { title: 'Границы видимого', text: 'Первая видимая строка — целая часть от `scrollTop / itemHeight`, последняя — округление вверх от нижнего края окна. `ceil` нужен, чтобы частично видимая строка не пропала.', code: `const first = Math.floor(scrollTop / itemHeight);\nconst last = Math.ceil((scrollTop + viewport) / itemHeight);` },
      { title: 'Запас и обрезка', text: 'Прибавляем `overscan` с обеих сторон и обрезаем по `[0, count]`. `offsetTop = start * itemHeight` — на столько надо сдвинуть блок строк, чтобы они встали на своё место.', code: `const start = Math.max(0, first - overscan);\nconst end = Math.min(count, last + overscan);` },
    ],
    mistakes: [
      'Использовать `floor` для нижней границы: частично видимая строка исчезает, внизу появляется «дыра».',
      'Забыть обрезать `end` по `count`: возвращаются индексы несуществующих строк.',
      'Не учесть, что `end` — исключающая граница: путаница на единицу при `slice(start, end)`.',
    ],
  },
  hints: [
    'Индекс строки, начинающейся на высоте y, — `Math.floor(y / itemHeight)`.',
    'Нижний край окна — `scrollTop + viewport`; его строку берите через `Math.ceil`, чтобы диапазон был исключающим.',
    'После overscan не забудьте `Math.max(0, …)` и `Math.min(count, …)`.',
  ],
});

export const feedExercise = exercise({
  id: 'sd-create-feed',
  title: '🔧 createFeed: бесконечная лента с курсором',
  level: 'S',
  starter: `
// Ядро ленты: подгрузка страниц по курсору без дублей, гонок и потерянных ошибок.
// createFeed(fetchPage) -> { getState(), loadMore(), prepend(items) }
//   fetchPage(cursor) -> Promise<{ items: [{ id, ... }], nextCursor: string | null }>
//     первый запрос идёт с cursor === null; nextCursor === null означает «страниц больше нет».
//   getState() -> { items, loading, error, hasMore }
//     начальное: { items: [], loading: false, error: null, hasMore: true }; error — строка (message) или null.
//   loadMore() -> Promise (никогда не отклоняется):
//     • если запрос уже идёт — вернуть ТОТ ЖЕ промис, второй fetchPage не вызывать
//       (скролл-обработчик дёргает loadMore десятки раз);
//     • если hasMore === false — ничего не делать;
//     • loading = true сразу (синхронно); успех: добавить в конец только элементы, id которых ещё нет
//       (страницы могут перекрываться), запомнить nextCursor, hasMore = nextCursor !== null;
//     • ошибка: error = err.message, items и курсор НЕ меняются, loading = false;
//       следующий loadMore() повторяет тот же курсор и сбрасывает error.
//   prepend(items) -> вставить в НАЧАЛО новые посты (порядок как в массиве), пропуская уже имеющиеся id.
//     Курсор подгрузки не меняется.
function createFeed(fetchPage) {
  return {
    getState: () => ({ items: [], loading: false, error: null, hasMore: true }),
    loadMore: async () => {},
    prepend: () => {},
  };
}
`,
  solution: `
function createFeed(fetchPage) {
  let state = { items: [], loading: false, error: null, hasMore: true };
  let cursor = null;
  let inflight = null;

  const known = () => new Set(state.items.map((i) => i.id));

  function loadMore() {
    if (inflight) return inflight;
    if (!state.hasMore) return Promise.resolve();
    state = { ...state, loading: true, error: null };
    inflight = fetchPage(cursor)
      .then(
        (page) => {
          const seen = known();
          const fresh = [];
          for (const item of page.items) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              fresh.push(item);
            }
          }
          cursor = page.nextCursor;
          state = {
            items: [...state.items, ...fresh],
            loading: false,
            error: null,
            hasMore: page.nextCursor !== null,
          };
        },
        (err) => {
          state = { ...state, loading: false, error: err.message };
        },
      )
      .then(() => {
        inflight = null;
      });
    return inflight;
  }

  function prepend(items) {
    const seen = known();
    const fresh = [];
    for (const item of items) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        fresh.push(item);
      }
    }
    state = { ...state, items: [...fresh, ...state.items] };
  }

  return { getState: () => state, loadMore, prepend };
}
`,
  tests: `
const PAGES = {
  start: { items: [{ id: 1 }, { id: 2 }], nextCursor: 'c1' },
  c1: { items: [{ id: 3 }, { id: 2 }], nextCursor: 'c2' },
  c2: { items: [{ id: 4 }], nextCursor: null },
};
function makeApi() {
  const calls = [];
  const fetchPage = async (cursor) => {
    calls.push(cursor);
    return PAGES[cursor === null ? 'start' : cursor];
  };
  return { calls, fetchPage };
}
const ids = (feed) => feed.getState().items.map((i) => i.id);

it('начальное состояние и загрузка помечается синхронно', async () => {
  const api = makeApi();
  const feed = createFeed(api.fetchPage);
  expect(feed.getState()).toEqual({ items: [], loading: false, error: null, hasMore: true });
  const p = feed.loadMore();
  expect(feed.getState().loading).toBe(true);
  await p;
  expect(feed.getState().loading).toBe(false);
});

it('страницы идут по курсору, первый запрос — с null', async () => {
  const api = makeApi();
  const feed = createFeed(api.fetchPage);
  await feed.loadMore();
  await feed.loadMore();
  expect(api.calls).toEqual([null, 'c1']);
  expect(ids(feed)).toEqual([1, 2, 3]);
});

it('дубли между страницами отбрасываются', async () => {
  const api = makeApi();
  const feed = createFeed(api.fetchPage);
  await feed.loadMore();
  await feed.loadMore();
  await feed.loadMore();
  expect(ids(feed)).toEqual([1, 2, 3, 4]);
});

it('параллельные loadMore делают один запрос', async () => {
  const api = makeApi();
  const feed = createFeed(api.fetchPage);
  const a = feed.loadMore();
  const b = feed.loadMore();
  expect(a).toBe(b);
  await Promise.all([a, b]);
  expect(api.calls).toEqual([null]);
  expect(ids(feed)).toEqual([1, 2]);
});

it('после последней страницы запросов больше нет', async () => {
  const api = makeApi();
  const feed = createFeed(api.fetchPage);
  await feed.loadMore();
  await feed.loadMore();
  await feed.loadMore();
  expect(feed.getState().hasMore).toBe(false);
  await feed.loadMore();
  expect(api.calls).toEqual([null, 'c1', 'c2']);
});

it('ошибка не теряет данные; повтор берёт тот же курсор', async () => {
  const calls = [];
  let fail = true;
  const fetchPage = async (cursor) => {
    calls.push(cursor);
    if (cursor === 'c1' && fail) throw new Error('сеть пропала');
    return PAGES[cursor === null ? 'start' : cursor];
  };
  const feed = createFeed(fetchPage);
  await feed.loadMore();
  await feed.loadMore();
  expect(feed.getState().error).toBe('сеть пропала');
  expect(feed.getState().loading).toBe(false);
  expect(feed.getState().hasMore).toBe(true);
  expect(ids(feed)).toEqual([1, 2]);
  fail = false;
  await feed.loadMore();
  expect(calls).toEqual([null, 'c1', 'c1']);
  expect(feed.getState().error).toBe(null);
  expect(ids(feed)).toEqual([1, 2, 3]);
});

it('prepend вставляет новые посты сверху без дублей и не трогает курсор', async () => {
  const api = makeApi();
  const feed = createFeed(api.fetchPage);
  await feed.loadMore();
  feed.prepend([{ id: 10 }, { id: 2 }, { id: 9 }]);
  expect(ids(feed)).toEqual([10, 9, 1, 2]);
  await feed.loadMore();
  expect(api.calls).toEqual([null, 'c1']);
  expect(ids(feed)).toEqual([10, 9, 1, 2, 3]);
});

it('состояние неизменяемо: старый снимок не меняется', async () => {
  const api = makeApi();
  const feed = createFeed(api.fetchPage);
  await feed.loadMore();
  const before = feed.getState();
  await feed.loadMore();
  expect(before.items.map((i) => i.id)).toEqual([1, 2]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем столько защиты', text: 'Обработчик скролла вызывает `loadMore` десятки раз в секунду. Без защиты уйдёт десяток одинаковых запросов, ответы придут вперемешку и в списке появятся дубли. Поэтому храним `inflight` — промис текущего запроса.', code: 'if (inflight) return inflight;\nif (!state.hasMore) return Promise.resolve();' },
      { title: 'Успех', text: 'Новые элементы фильтруем по `id` — страницы по курсору могут перекрываться, если пост добавили или удалили между запросами. Курсор берём из ответа и сразу выводим `hasMore`.', code: 'cursor = page.nextCursor;\nhasMore: page.nextCursor !== null' },
      { title: 'Ошибка', text: 'Ошибку превращаем в состояние, а не пробрасываем: UI покажет «Повторить». Курсор не меняем — повтор запросит ту же страницу. Данные остаются на экране.' },
      { title: 'Сброс inflight и prepend', text: '`inflight` обнуляем и после успеха, и после ошибки — иначе лента «залипнет». `prepend` — те же правила дедупликации, но вставка в начало и без изменения курсора: он относится к хвосту ленты.' },
    ],
    mistakes: [
      'Не сбросить `inflight` в ветке ошибки: после первой же ошибки `loadMore` навсегда возвращает старый промис.',
      'Сдвинуть курсор до получения ответа: при ошибке страница будет пропущена.',
      'Перезаписать `items` ответом страницы вместо добавления — или, наоборот, не убрать дубли на стыке страниц.',
      'Мутировать массив `items` на месте: React не увидит изменения, а старые снимки состояния изменятся задним числом.',
    ],
  },
  hints: [
    'Нужны три переменные: `state`, `cursor` и `inflight` (промис или `null`).',
    'Дубли ищите по множеству id, собранному из уже имеющихся элементов; добавляйте в него и по ходу фильтрации страницы.',
    'Обработчик ошибки в `.then(onOk, onErr)` не должен бросать дальше — тогда `loadMore` не отклоняется.',
  ],
});
