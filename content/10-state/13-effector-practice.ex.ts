import { exercise, playground, quiz } from '../../src/data/types';

// Общая модель каталога (повторяется в заготовках, чтобы каждая задача читалась сама по себе):
//   товар: { id, title, category, price, stock }; поиск по названию: api.products.list({ q, category, page, pageSize: 6 })
//   ответ: { items, total, page, pageSize, pageCount }. Данные детерминированные: «nova» — 6 товаров, «no» — 8, категория phones — 8.
// Во всех задачах — настоящий Effector 23; React нужен только там, где есть компонент.

export const searchModel = exercise({
  id: 'effector-practice-search-model',
  title: 'Модель фильтров каталога: события, хранилища, сброс страницы, combine',
  level: 'M',
  env: 'react',
  starter: `
import { createEvent, createStore, combine } from 'effector';

// Модель фильтров каталога (файл model.js фичи). Четыре события-«команды» и три хранилища.
//   queryChanged(строка)  — человек печатает в поле поиска;    $query    — текст поиска, по умолчанию '';
//   categoryChanged(id)   — выбрал категорию ('' — «все»);     $category — по умолчанию '';
//   pageChanged(число)    — перешёл на страницу;               $page     — по умолчанию 1;
//   filtersReset()        — «Сбросить всё»: все три хранилища возвращаются к начальным значениям.
// Правила:
//   • смена поиска или категории возвращает страницу на 1 (иначе окажешься на странице 5 из 1);
//   • pageChanged(n) с n < 1 ставит страницу 1.
// Производные (в состоянии они НЕ хранятся — их собирают из других хранилищ):
//   $filters     — { q, category, page } одним объектом, обновляется ОДИН раз за событие;
//   $activeCount — сколько фильтров включено: поиск не пуст (пробелы по краям не считаются) — это 1, категория выбрана — ещё 1;
//                  страница не считается;
//   $isPristine  — true, когда $activeCount равен 0 и страница 1.
export const queryChanged = createEvent();
export const categoryChanged = createEvent();
export const pageChanged = createEvent();
export const filtersReset = createEvent();

export const $query = createStore('');
export const $category = createStore('');
export const $page = createStore(1);

export const $filters = createStore({ q: '', category: '', page: 1 });
export const $activeCount = createStore(0);
export const $isPristine = createStore(true);
`,
  solution: `
import { createEvent, createStore, combine } from 'effector';

export const queryChanged = createEvent();
export const categoryChanged = createEvent();
export const pageChanged = createEvent();
export const filtersReset = createEvent();

export const $query = createStore('')
  .on(queryChanged, (_, q) => q)
  .reset(filtersReset);

export const $category = createStore('')
  .on(categoryChanged, (_, id) => id)
  .reset(filtersReset);

export const $page = createStore(1)
  .on(pageChanged, (_, n) => Math.max(1, n))
  .reset([queryChanged, categoryChanged, filtersReset]);

export const $filters = combine({ q: $query, category: $category, page: $page });

export const $activeCount = combine(
  $query,
  $category,
  (q, category) => (q.trim() ? 1 : 0) + (category ? 1 : 0),
);

export const $isPristine = combine($activeCount, $page, (count, page) => count === 0 && page === 1);
`,
  tests: `
beforeEach(() => {
  filtersReset();
});

it('начальные значения', () => {
  expect($query.getState()).toBe('');
  expect($category.getState()).toBe('');
  expect($page.getState()).toBe(1);
  expect($filters.getState()).toEqual({ q: '', category: '', page: 1 });
});

it('события записываются в свои хранилища', () => {
  queryChanged('nova');
  categoryChanged('phones');
  pageChanged(2);
  expect($query.getState()).toBe('nova');
  expect($category.getState()).toBe('phones');
  expect($page.getState()).toBe(2);
});

it('смена поиска возвращает страницу на 1', () => {
  pageChanged(3);
  queryChanged('nova');
  expect($page.getState()).toBe(1);
  expect($query.getState()).toBe('nova');
});

it('смена категории возвращает страницу на 1, а страница после этого снова меняется', () => {
  pageChanged(4);
  categoryChanged('audio');
  expect($page.getState()).toBe(1);
  pageChanged(2);
  expect($page.getState()).toBe(2);
  expect($category.getState()).toBe('audio');
});

it('страница меньше 1 превращается в 1', () => {
  pageChanged(3);
  pageChanged(0);
  expect($page.getState()).toBe(1);
  pageChanged(-5);
  expect($page.getState()).toBe(1);
});

it('filtersReset возвращает всё к начальным значениям', () => {
  queryChanged('nova');
  categoryChanged('phones');
  pageChanged(3);
  filtersReset();
  expect($filters.getState()).toEqual({ q: '', category: '', page: 1 });
});

it('$filters обновляется один раз за событие, даже если поменялись две части', () => {
  pageChanged(3);
  let TCount = 0;
  const off = $filters.updates.watch(() => TCount++);
  queryChanged('nova');
  off();
  expect(TCount).toBe(1);
  expect($filters.getState()).toEqual({ q: 'nova', category: '', page: 1 });
});

it('то же значение не считается изменением', () => {
  queryChanged('nova');
  let TCount = 0;
  const off = $filters.updates.watch(() => TCount++);
  queryChanged('nova');
  categoryChanged('');
  off();
  expect(TCount).toBe(0);
});

it('$activeCount: считает только поиск и категорию, пробелы не в счёт', () => {
  expect($activeCount.getState()).toBe(0);
  queryChanged('   ');
  expect($activeCount.getState()).toBe(0);
  queryChanged(' nova ');
  expect($activeCount.getState()).toBe(1);
  categoryChanged('phones');
  expect($activeCount.getState()).toBe(2);
  pageChanged(3);
  expect($activeCount.getState()).toBe(2);
  queryChanged('');
  expect($activeCount.getState()).toBe(1);
});

it('$isPristine: true только в самом начале и после сброса', () => {
  expect($isPristine.getState()).toBe(true);
  pageChanged(2);
  expect($isPristine.getState()).toBe(false);
  filtersReset();
  expect($isPristine.getState()).toBe(true);
  categoryChanged('audio');
  expect($isPristine.getState()).toBe(false);
  categoryChanged('');
  expect($isPristine.getState()).toBe(true);
});

it('производные нельзя записать напрямую: они зависят только от исходных хранилищ', () => {
  queryChanged('nova');
  categoryChanged('phones');
  expect([$activeCount.getState(), $isPristine.getState()]).toEqual([2, false]);
  filtersReset();
  expect([$activeCount.getState(), $isPristine.getState()]).toEqual([0, true]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Событие, хранилище, связь «.on»',
        text: 'Событие `createEvent()` — «кнопка»: вызвали с данными, и все подписчики узнали. Хранилище `createStore(начальное)` держит значение. Связь `.on(событие, (было, данные) => стало)` говорит: когда событие случилось, посчитай новое значение. Возвращённое значение становится состоянием; тот же результат (`===`) — не изменение, подписчики не будятся.',
        code: `export const $query = createStore('')\n  .on(queryChanged, (_, q) => q);`,
      },
      {
        title: '.reset — вернуть начальное',
        text: '`.reset(событие)` или `.reset([событие1, событие2])` возвращает хранилище к значению, с которым оно создано. Поэтому `$query` и `$category` сбрасываются на `filtersReset`, а `$page` — ещё и на смену поиска или категории: одна строка вместо отдельного `.on(..., () => 1)`.',
        code: `export const $page = createStore(1)\n  .on(pageChanged, (_, n) => Math.max(1, n))\n  .reset([queryChanged, categoryChanged, filtersReset]);`,
      },
      {
        title: 'combine — производные значения',
        text: '`combine({ q: $query, category: $category, page: $page })` собирает объект из хранилищ и обновляется, когда меняется любое из них. Если одно событие поменяло сразу два (поиск и страницу), `combine` обновится один раз — иначе подписчик увидел бы промежуточный объект. Форма с функцией `combine($a, $b, (a, b) => …)` считает значение из двух хранилищ.',
        code: `export const $activeCount = combine(\n  $query,\n  $category,\n  (q, category) => (q.trim() ? 1 : 0) + (category ? 1 : 0),\n);`,
      },
      {
        title: 'Производное из производного',
        text: '`$isPristine` берёт `$activeCount` и `$page`: `combine` можно строить из любых хранилищ, в том числе вычисляемых. Хранить «чистые ли фильтры» отдельным полем нельзя — оно разойдётся с остальным, как `total` в корзине в предыдущих уроках.',
      },
    ],
    mistakes: [
      'Завести `$filters` через `createStore` и обновлять его вручную в каждом `.on`: однажды одно из мест забудут, и объект разойдётся с отдельными хранилищами. Производное собирают `combine`.',
      'Забыть `.reset(...)` у `$page`: после смены поиска вы остаётесь на странице 5, а результатов на ней нет.',
      'Вернуть из `.on` `undefined`, чтобы «ничего не делать»: Effector считает это пропуском обновления и печатает ошибку в консоль. Чтобы оставить значение, возвращай прежнее состояние (первый аргумент).',
      'Считать `$activeCount` без `trim()`: строка из пробелов окажется «включённым фильтром».',
    ],
  },
  hints: [
    'Начни с хранилищ: `createStore(\'\').on(queryChanged, (_, q) => q).reset(filtersReset)`. Второй аргумент `.on` — функция «что было → что стало».',
    '`.reset` принимает массив событий: `.reset([queryChanged, categoryChanged, filtersReset])`.',
    '`Math.max(1, n)` решает «страница не меньше 1» одной строкой; `combine` с функцией — `combine($a, $b, (a, b) => …)`.',
  ],
});

export const searchView = exercise({
  id: 'effector-practice-search-view',
  title: 'Экран поиска: useUnit, события из компонента, загрузка, ошибка и пагинация',
  level: 'M',
  env: 'react',
  starter: `
import { useEffect } from 'react';
import { createEvent, createStore, createEffect, sample, combine } from 'effector';
import { useUnit } from 'effector-react';
import { api } from '@academy/api';

// ── model.js — готовая модель, её не менять ─────────────────────────────────────────────
export function createSearchModel() {
  const appStarted = createEvent();
  const queryChanged = createEvent();
  const categoryChanged = createEvent();
  const pageChanged = createEvent();

  const $query = createStore('').on(queryChanged, (_, q) => q);
  const $category = createStore('').on(categoryChanged, (_, id) => id);
  const $page = createStore(1).on(pageChanged, (_, n) => n).reset([queryChanged, categoryChanged]);
  const $filters = combine({ q: $query, category: $category, page: $page });

  const searchFx = createEffect((filters) => api.products.list({ ...filters, pageSize: 6 }));
  const $result = createStore({ items: [], total: 0, pageCount: 1 }).on(searchFx.doneData, (_, r) => r);
  const $error = createStore('')
    .on(searchFx.failData, (_, e) => e.message)
    .reset(searchFx);

  // любое изменение фильтров и «приложение запустилось» — запрос с актуальными фильтрами
  sample({ clock: [appStarted, queryChanged, categoryChanged, pageChanged], source: $filters, target: searchFx });

  return { appStarted, queryChanged, categoryChanged, pageChanged, $query, $category, $page, $result, $pending: searchFx.pending, $error };
}

// ── ui.jsx — это написать ───────────────────────────────────────────────────────────────
// Компонент получает model (из createSearchModel) и categories — массив { id, title }.
// Разметка и подписи (по ним ищут тесты):
//   • при показе компонента — model.appStarted() (иначе ничего не загрузится);
//   • поле ввода aria-label="Поиск": value — из $query, при вводе — queryChanged(текст);
//   • <select aria-label="Категория"> с пунктом value="" «Все» и пунктами из categories; значение из $category, выбор — categoryChanged(id);
//   • строка «Найдено: N» (N — total); список <ul> из <li>«название — цена ₽»; пока идёт запрос — строка «Загрузка…» (список остаётся);
//   • ошибка — <p role="alert"> с текстом из $error; запрос закончился без ошибки и ничего нет — «Ничего не найдено»;
//   • «Стр. X из Y» и кнопки «Назад» (disabled при первой странице), «Вперёд» (disabled при последней) → pageChanged(page ∓ 1).
// Читай всё одним вызовом useUnit({ ... }) — и сторы, и события.
export function SearchView({ model, categories }) {
  return null;
}
`,
  solution: `
import { useEffect } from 'react';
import { createEvent, createStore, createEffect, sample, combine } from 'effector';
import { useUnit } from 'effector-react';
import { api } from '@academy/api';

export function createSearchModel() {
  const appStarted = createEvent();
  const queryChanged = createEvent();
  const categoryChanged = createEvent();
  const pageChanged = createEvent();

  const $query = createStore('').on(queryChanged, (_, q) => q);
  const $category = createStore('').on(categoryChanged, (_, id) => id);
  const $page = createStore(1).on(pageChanged, (_, n) => n).reset([queryChanged, categoryChanged]);
  const $filters = combine({ q: $query, category: $category, page: $page });

  const searchFx = createEffect((filters) => api.products.list({ ...filters, pageSize: 6 }));
  const $result = createStore({ items: [], total: 0, pageCount: 1 }).on(searchFx.doneData, (_, r) => r);
  const $error = createStore('')
    .on(searchFx.failData, (_, e) => e.message)
    .reset(searchFx);

  sample({ clock: [appStarted, queryChanged, categoryChanged, pageChanged], source: $filters, target: searchFx });

  return { appStarted, queryChanged, categoryChanged, pageChanged, $query, $category, $page, $result, $pending: searchFx.pending, $error };
}

export function SearchView({ model, categories }) {
  const { query, category, page, result, pending, error, start, onQuery, onCategory, onPage } = useUnit({
    query: model.$query,
    category: model.$category,
    page: model.$page,
    result: model.$result,
    pending: model.$pending,
    error: model.$error,
    start: model.appStarted,
    onQuery: model.queryChanged,
    onCategory: model.categoryChanged,
    onPage: model.pageChanged,
  });

  useEffect(() => {
    start();
  }, [start]);

  const idle = !pending && !error;
  return (
    <div>
      <input aria-label="Поиск" value={query} onChange={(e) => onQuery(e.target.value)} />
      <select aria-label="Категория" value={category} onChange={(e) => onCategory(e.target.value)}>
        <option value="">Все</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>{c.title}</option>
        ))}
      </select>
      <p>Найдено: {result.total}</p>
      {pending && <p>Загрузка…</p>}
      {error && <p role="alert">{error}</p>}
      {idle && result.items.length === 0 && <p>Ничего не найдено</p>}
      <ul>
        {result.items.map((p) => (
          <li key={p.id}>{p.title} — {p.price} ₽</li>
        ))}
      </ul>
      <button disabled={page <= 1} onClick={() => onPage(page - 1)}>Назад</button>
      <span>Стр. {page} из {result.pageCount}</span>
      <button disabled={page >= result.pageCount} onClick={() => onPage(page + 1)}>Вперёд</button>
    </div>
  );
}
`,
  tests: `
const TCATS = [
  { id: 'phones', title: 'Смартфоны' },
  { id: 'audio', title: 'Наушники и колонки' },
];
const tShow = () => render(<SearchView model={createSearchModel()} categories={TCATS} />);

it('при показе список загружается сам: 6 товаров, «Найдено: 48», «Стр. 1 из 8»', async () => {
  tShow();
  expect(screen.getByLabelText('Поиск')).toBeTruthy();
  expect(await screen.findByText('Найдено: 48')).toBeTruthy();
  expect(screen.getAllByRole('listitem').length).toBe(6);
  expect(screen.getByText('Nova S1 — 32989 ₽')).toBeTruthy();
  expect(screen.getByText('Стр. 1 из 8')).toBeTruthy();
  expect(screen.getByText('Назад').disabled).toBe(true);
  expect(screen.getByText('Вперёд').disabled).toBe(false);
});

it('ввод в поле меняет фильтр и перезапрашивает список', async () => {
  tShow();
  expect(screen.getByLabelText('Поиск')).toBeTruthy();
  await screen.findByText('Найдено: 48');
  fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: 'nova' } });
  expect(screen.getByLabelText('Поиск').value).toBe('nova');
  expect(await screen.findByText('Найдено: 6')).toBeTruthy();
  expect(screen.getAllByRole('listitem').length).toBe(6);
  expect(screen.getByText('Стр. 1 из 1')).toBeTruthy();
  expect(screen.getByText('Вперёд').disabled).toBe(true);
});

it('категория: «Смартфоны» — 8 товаров на двух страницах', async () => {
  tShow();
  expect(screen.getByLabelText('Категория')).toBeTruthy();
  await screen.findByText('Найдено: 48');
  fireEvent.change(screen.getByLabelText('Категория'), { target: { value: 'phones' } });
  expect(await screen.findByText('Найдено: 8')).toBeTruthy();
  expect(screen.getByText('Стр. 1 из 2')).toBeTruthy();
  expect(screen.getByLabelText('Категория').value).toBe('phones');
});

it('пагинация: «Вперёд» и «Назад» листают, кнопки блокируются на краях', async () => {
  tShow();
  expect(screen.getByText('Вперёд')).toBeTruthy();
  await screen.findByText('Nova S1 — 32989 ₽');
  fireEvent.click(screen.getByText('Вперёд'));
  expect(await screen.findByText('Стр. 2 из 8')).toBeTruthy();
  await waitFor(() => expect(screen.queryByText('Nova S1 — 32989 ₽')).toBeNull());
  expect(screen.getByText('Назад').disabled).toBe(false);
  fireEvent.click(screen.getByText('Назад'));
  expect(await screen.findByText('Nova S1 — 32989 ₽')).toBeTruthy();
  expect(screen.getByText('Стр. 1 из 8')).toBeTruthy();
});

it('новый поиск возвращает на первую страницу', async () => {
  tShow();
  expect(screen.getByText('Вперёд')).toBeTruthy();
  await screen.findByText('Найдено: 48');
  fireEvent.click(screen.getByText('Вперёд'));
  await screen.findByText('Стр. 2 из 8');
  fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: 'a' } });
  expect(await screen.findByText('Найдено: 34')).toBeTruthy();
  expect(screen.getByText('Стр. 1 из 6')).toBeTruthy();
});

it('пока идёт запрос — «Загрузка…», потом пропадает', async () => {
  api.delay = 80;
  tShow();
  expect(await screen.findByText('Загрузка…')).toBeTruthy();
  expect(screen.queryByText('Ничего не найдено')).toBeNull();
  await screen.findByText('Найдено: 48', {}, { timeout: 1000 });
  await waitFor(() => expect(screen.queryByText('Загрузка…')).toBeNull());
});

it('ошибка сервера показывается в role="alert", следующий успешный запрос её убирает', async () => {
  api.failNext(1, 500);
  tShow();
  const alert = await screen.findByRole('alert');
  expect(alert.textContent).toBe('Сервер недоступен, попробуйте ещё раз');
  expect(screen.queryByText('Ничего не найдено')).toBeNull();
  fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: 'nova' } });
  expect(await screen.findByText('Найдено: 6')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('ничего не найдено', async () => {
  tShow();
  expect(screen.getByLabelText('Поиск')).toBeTruthy();
  await screen.findByText('Найдено: 48');
  expect(screen.queryByText('Ничего не найдено')).toBeNull();
  fireEvent.change(screen.getByLabelText('Поиск'), { target: { value: 'zzz' } });
  expect(await screen.findByText('Ничего не найдено')).toBeTruthy();
  expect(screen.getByText('Найдено: 0')).toBeTruthy();
});

it('две модели независимы: каждая создана в своей функции', async () => {
  const TA = createSearchModel();
  const TB = createSearchModel();
  TA.queryChanged('nova');
  expect(TA.$query.getState()).toBe('nova');
  expect(TB.$query.getState()).toBe('');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один useUnit — и сторы, и события',
        text: '`useUnit({ query: model.$query, onQuery: model.queryChanged, … })` возвращает объект: для хранилища — его текущее значение (компонент перерисуется при изменении), для события — функцию, которую можно звать в обработчике. Компонент не знает, откуда берутся данные: он читает модель.',
        code: `const { query, onQuery } = useUnit({\n  query: model.$query,\n  onQuery: model.queryChanged,\n});`,
      },
      {
        title: 'Запуск при показе',
        text: 'Эффект ничего не запрашивает, пока его не позовут. Модель ждёт событие `appStarted`; компонент зовёт его один раз в `useEffect`. Забыл — экран пустой, а в журнале ни одного запроса: самая частая причина «не грузится».',
        code: `useEffect(() => {\n  start();\n}, [start]);`,
      },
      {
        title: 'Состояния: загрузка, ошибка, пусто',
        text: '`pending` — хранилище `searchFx.pending`: `true` с момента вызова эффекта и до конца. «Пусто» — только когда не грузим и нет ошибки; иначе во время загрузки мигало бы «Ничего не найдено». Ошибка в `role="alert"` — так её читают и тесты, и программы экранного чтения.',
      },
      {
        title: 'Пагинация из данных, а не из головы',
        text: '«Стр. X из Y» берёт `page` из `$page`, а `Y` — из ответа сервера (`pageCount`). Кнопки блокируются сравнением: `page <= 1` и `page >= pageCount`. Клик зовёт `pageChanged(page ± 1)` — а запрос уйдёт сам, потому что модель подписана на событие.',
      },
    ],
    mistakes: [
      'Не позвать `appStarted`: модель создана, компонент нарисован, запроса нет.',
      'Положить `useUnit` внутрь условия или цикла: это хук, у него те же правила, что у остальных.',
      'Показывать «Ничего не найдено» по пустому списку, не глядя на `pending`: на время загрузки вспыхивает ложное сообщение.',
      'Передавать в `onChange` само событие (`onChange={onQuery}`): в него попадёт объект события, а не строка. Нужна обёртка `(e) => onQuery(e.target.value)`.',
    ],
  },
  hints: [
    'Все хранилища и события — в один `useUnit({ ... })`; имена ключей — свои (`query`, `onQuery`).',
    'Вызови `start()` в `useEffect(() => { start(); }, [start])` — функция из `useUnit` стабильна, повторных запусков не будет.',
    '«Пусто» — `!pending && !error && result.items.length === 0`. Число страниц — `result.pageCount`.',
  ],
});

export const raceBug = exercise({
  id: 'effector-practice-race-bug',
  title: 'Старый ответ затирает новый: гонка запросов',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { createEvent, createStore, createEffect, sample, combine } from 'effector';
import { api } from '@academy/api';

// Тикет: «ввожу "no", сразу дописываю "nova" — в списке остаются 8 товаров вместо 6, хотя в поле "nova"».
// Сервер отвечает с разной скоростью. Чтобы ошибка воспроизводилась всегда, медленные запросы заданы явно:
// запрос «no» без категории и любой запрос страницы 2 идут 80 мс, остальные — 10 мс.
const lag = ({ q, category, page }) => ((q === 'no' && !category) || page === 2 ? 80 : 10);

export function createSearchModel() {
  const queryChanged = createEvent();
  const categoryChanged = createEvent();
  const pageChanged = createEvent();

  const $query = createStore('').on(queryChanged, (_, q) => q);
  const $category = createStore('').on(categoryChanged, (_, id) => id);
  const $page = createStore(1).on(pageChanged, (_, n) => n).reset([queryChanged, categoryChanged]);
  const $filters = combine({ q: $query, category: $category, page: $page });

  const searchFx = createEffect((filters) => api.products.list({ ...filters, pageSize: 6 }, { delay: lag(filters) }));

  const $result = createStore({ items: [], total: 0, pageCount: 1 }).on(searchFx.doneData, (_, r) => r);
  const $error = createStore('')
    .on(searchFx.failData, (_, e) => e.message)
    .reset(searchFx);

  sample({ clock: [queryChanged, categoryChanged, pageChanged], source: $filters, target: searchFx });

  return { queryChanged, categoryChanged, pageChanged, $query, $result, $error, $pending: searchFx.pending };
}
`,
  solution: `
import { createEvent, createStore, createEffect, sample, combine } from 'effector';
import { api } from '@academy/api';

const lag = ({ q, category, page }) => ((q === 'no' && !category) || page === 2 ? 80 : 10);

export function createSearchModel() {
  const queryChanged = createEvent();
  const categoryChanged = createEvent();
  const pageChanged = createEvent();

  const $query = createStore('').on(queryChanged, (_, q) => q);
  const $category = createStore('').on(categoryChanged, (_, id) => id);
  const $page = createStore(1).on(pageChanged, (_, n) => n).reset([queryChanged, categoryChanged]);
  const $filters = combine({ q: $query, category: $category, page: $page });

  const searchFx = createEffect((filters) => api.products.list({ ...filters, pageSize: 6 }, { delay: lag(filters) }));

  const $result = createStore({ items: [], total: 0, pageCount: 1 });
  const $error = createStore('').reset(searchFx);

  // ответ годится, только если он на ТЕ ЖЕ фильтры, что стоят сейчас
  const isLatest = (now, { params }) =>
    now.q === params.q && now.category === params.category && now.page === params.page;

  sample({
    clock: searchFx.done,
    source: $filters,
    filter: isLatest,
    fn: (_, { result }) => result,
    target: $result,
  });
  sample({
    clock: searchFx.fail,
    source: $filters,
    filter: isLatest,
    fn: (_, { error }) => error.message,
    target: $error,
  });

  sample({ clock: [queryChanged, categoryChanged, pageChanged], source: $filters, target: searchFx });

  return { queryChanged, categoryChanged, pageChanged, $query, $result, $error, $pending: searchFx.pending };
}
`,
  tests: `
const tWait = (ms) => new Promise((r) => setTimeout(r, ms));
const tTitles = (m) => m.$result.getState().items.map((i) => i.title);
const TNOVA = ['Nova S1', 'Nova Pro 14', 'Nova Bass', 'Nova Kids', 'Nova Tab 8', 'Nova Зарядка 65 Вт'];

it('медленный старый ответ не затирает новый: после «no» → «nova» остаётся 6 товаров Nova', async () => {
  const m = createSearchModel();
  m.queryChanged('no');
  m.queryChanged('nova');
  await tWait(40);
  expect(tTitles(m)).toEqual(TNOVA);
  await tWait(100);
  expect(tTitles(m)).toEqual(TNOVA);
  expect(m.$result.getState().total).toBe(6);
});

it('то же с категорией: поздний ответ «no» без категории не ломает «no» + «phones»', async () => {
  const m = createSearchModel();
  m.queryChanged('no');
  m.categoryChanged('phones');
  await tWait(140);
  expect(tTitles(m)).toEqual(['Nova S1']);
  expect(m.$result.getState().total).toBe(1);
});

it('когда ответы приходят по порядку, всё работает как раньше', async () => {
  const m = createSearchModel();
  m.queryChanged('nova');
  await tWait(40);
  expect(tTitles(m)).toEqual(TNOVA);
  m.queryChanged('orb');
  await tWait(40);
  expect(m.$result.getState().total).toBe(6);
  expect(tTitles(m)[0]).toBe('Orbit S2 Pro');
});

it('страница: ответ на «стр. 2» не приходит, если уже нажали «стр. 3»', async () => {
  const m = createSearchModel();
  m.pageChanged(2);
  m.pageChanged(3);
  await tWait(40);
  expect(m.$result.getState().items.map((i) => i.id)).toEqual([13, 14, 15, 16, 17, 18]);
  await tWait(100);
  expect(m.$result.getState().items.map((i) => i.id)).toEqual([13, 14, 15, 16, 17, 18]);
});

it('«загрузка» длится, пока не завершился последний из запросов', async () => {
  const m = createSearchModel();
  m.queryChanged('no');
  m.queryChanged('nova');
  expect(m.$pending.getState()).toBe(true);
  await tWait(40);
  expect(m.$pending.getState()).toBe(true);
  await tWait(100);
  expect(m.$pending.getState()).toBe(false);
});

it('ошибка старого запроса не показывается, если новый запрос удался', async () => {
  api.failNext(1, 500);
  const m = createSearchModel();
  m.queryChanged('no');
  m.queryChanged('nova');
  await tWait(140);
  expect(m.$error.getState()).toBe('');
  expect(tTitles(m)).toEqual(TNOVA);
});

it('новый запрос сбрасывает показанную ошибку', async () => {
  api.failNext(1, 500);
  const m = createSearchModel();
  m.queryChanged('nova');
  await tWait(40);
  expect(m.$error.getState()).toBe('Сервер недоступен, попробуйте ещё раз');
  m.queryChanged('orb');
  expect(m.$error.getState()).toBe('');
  await tWait(40);
});

it('ошибка последнего запроса по-прежнему показывается', async () => {
  const m = createSearchModel();
  m.queryChanged('nova');
  await tWait(40);
  api.failNext(1, 500);
  m.queryChanged('orb');
  await tWait(40);
  expect(m.$error.getState()).toBe('Сервер недоступен, попробуйте ещё раз');
  expect(tTitles(m)).toEqual(TNOVA);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизвести',
        text: 'Два вызова подряд: `queryChanged(\'no\')` и `queryChanged(\'nova\')`. Запросы ушли оба; быстрый («nova», 10 мс) вернулся первым и записал 6 товаров, медленный («no», 80 мс) вернулся последним и записал 8. Каждый ответ в заготовке пишется в `$result` безусловно — побеждает не тот запрос, который нужен, а тот, кто **пришёл последним**.',
      },
      {
        title: 'Что известно в момент ответа',
        text: 'У события `searchFx.done` есть `params` — фильтры, с которыми запрос уходил. А в `$filters` — фильтры, которые стоят сейчас. Если они не совпали, человек уже просит другое, и ответ нужно выбросить. Для этого у `sample` есть `filter`: функция `(source, clock) => boolean`; при `false` цепочка просто обрывается.',
        code: `sample({\n  clock: searchFx.done,\n  source: $filters,\n  filter: (now, { params }) => now.q === params.q && now.page === params.page,\n  fn: (_, { result }) => result,\n  target: $result,\n});`,
      },
      {
        title: 'То же для ошибок',
        text: 'Гонка бывает и у неудач: старый запрос упал позже нового успешного и показал красную полосу поверх правильного списка. Ту же проверку ставим на `searchFx.fail`. Общее условие — в функцию `isLatest`, чтобы не писать его дважды.',
      },
      {
        title: 'Убрать старые подписки',
        text: 'Из `$result` и `$error` убираем `.on(searchFx.doneData, …)` и `.on(searchFx.failData, …)` — иначе они продолжат писать ответы напрямую и обойдут фильтр. Значение `$pending` не трогаем: пока в полёте хотя бы один запрос, `searchFx.pending` остаётся `true`.',
      },
    ],
    mistakes: [
      'Сравнивать только `q` и забыть `category` и `page`: гонка «страница 2 против страницы 3» останется.',
      'Оставить старый `.on(searchFx.doneData, …)` рядом с новым `sample`: ответ запишется дважды, фильтр не сработает.',
      'Решать гонку таймером («подождём 100 мс»): медленный запрос бывает и медленнее таймера. Нужна проверка по данным, а не по времени.',
      'Чинить только успех и забыть ошибку: старая неудача появляется поверх нового списка.',
    ],
  },
  hints: [
    'Нужно, чтобы запись в `$result` шла через `sample` с `filter`, а не через `.on(searchFx.doneData, …)`.',
    'У `searchFx.done` в `params` лежат фильтры запроса; `source: $filters` даёт текущие. Сравни три поля: `q`, `category`, `page`.',
    'Ту же проверку нужно поставить на `searchFx.fail` (там вместо `result` — `error`).',
  ],
});

export const debouncedSearch = exercise({
  id: 'effector-practice-debounced-search',
  title: 'Поиск с паузой после ввода: debounce на sample и эффекте',
  level: 'S',
  env: 'react',
  starter: `
import { createEvent, createStore, createEffect, sample, combine } from 'effector';
import { api } from '@academy/api';

// Часть 1. debounce({ source, timeout }) — фабрика: возвращает НОВОЕ событие, которое срабатывает
// через timeout мс после ПОСЛЕДНЕГО вызова source, с последним переданным значением.
// Три вызова подряд с паузой меньше timeout → одно срабатывание.
// В Effector нет debounce «из коробки» (его даёт пакет patronum), поэтому пишем сами: эффект-таймер и sample.
export function debounce({ source, timeout }) {
  const tick = createEvent();
  return tick;
}

// Часть 2. Модель поиска. delay — пауза после ввода (по умолчанию 300 мс).
//   queryChanged(текст)   — печать: $query меняется СРАЗУ (поле ввода не должно отставать), страница → 1,
//                           а запрос уходит только через delay мс после последнего символа;
//   categoryChanged(id), pageChanged(n) — запрос уходит сразу (в эту же миллисекунду);
//   запрос — searchFx(фильтры) = api.products.list({ q, category, page, pageSize: 6 });
//   $result — последний успешный ответ { items, total, pageCount } (при ошибке остаётся прежним);
//   $pending — идёт ли запрос; $error — текст ошибки ('' если нет), сбрасывается в момент нового запроса.
export function createSearchModel({ delay = 300 } = {}) {
  const queryChanged = createEvent();
  const categoryChanged = createEvent();
  const pageChanged = createEvent();

  const $query = createStore('');
  const $category = createStore('');
  const $page = createStore(1);
  const $filters = combine({ q: $query, category: $category, page: $page });

  const searchFx = createEffect((filters) => api.products.list({ ...filters, pageSize: 6 }));
  const $result = createStore({ items: [], total: 0, pageCount: 1 });
  const $error = createStore('');

  return { queryChanged, categoryChanged, pageChanged, $query, $category, $page, $result, $error, $pending: searchFx.pending };
}
`,
  solution: `
import { createEvent, createStore, createEffect, sample, combine } from 'effector';
import { api } from '@academy/api';

export function debounce({ source, timeout }) {
  const tick = createEvent();
  let last = 0; // номер последнего вызова: «свежий» тот, у кого он совпал

  const waitFx = createEffect(async (payload) => {
    const mine = ++last;
    await new Promise((resolve) => setTimeout(resolve, timeout));
    return { payload, fresh: mine === last };
  });

  sample({ clock: source, target: waitFx });
  sample({
    clock: waitFx.doneData,
    filter: ({ fresh }) => fresh,
    fn: ({ payload }) => payload,
    target: tick,
  });
  return tick;
}

export function createSearchModel({ delay = 300 } = {}) {
  const queryChanged = createEvent();
  const categoryChanged = createEvent();
  const pageChanged = createEvent();

  const $query = createStore('').on(queryChanged, (_, q) => q);
  const $category = createStore('').on(categoryChanged, (_, id) => id);
  const $page = createStore(1).on(pageChanged, (_, n) => n).reset([queryChanged, categoryChanged]);
  const $filters = combine({ q: $query, category: $category, page: $page });

  const searchFx = createEffect((filters) => api.products.list({ ...filters, pageSize: 6 }));
  const $result = createStore({ items: [], total: 0, pageCount: 1 }).on(searchFx.doneData, (_, r) => r);
  const $error = createStore('')
    .on(searchFx.failData, (_, e) => e.message)
    .reset(searchFx);

  const queryPaused = debounce({ source: queryChanged, timeout: delay });

  sample({
    clock: [queryPaused, categoryChanged, pageChanged],
    source: $filters,
    target: searchFx,
  });

  return { queryChanged, categoryChanged, pageChanged, $query, $category, $page, $result, $error, $pending: searchFx.pending };
}
`,
  tests: `
const tWait = (ms) => new Promise((r) => setTimeout(r, ms));
const tReqs = () => api.log.filter((r) => r.url.startsWith('/products'));
const TNOVA = ['Nova S1', 'Nova Pro 14', 'Nova Bass', 'Nova Kids', 'Nova Tab 8', 'Nova Зарядка 65 Вт'];

it('debounce: серия быстрых вызовов — одно срабатывание с последним значением', async () => {
  const src = createEvent();
  const out = debounce({ source: src, timeout: 30 });
  const got = [];
  out.watch((v) => got.push(v));
  src('a');
  await tWait(10);
  src('b');
  await tWait(10);
  src('c');
  expect(got).toEqual([]);
  await tWait(70);
  expect(got).toEqual(['c']);
});

it('debounce: после паузы следующий вызов даёт новое срабатывание', async () => {
  const src = createEvent();
  const out = debounce({ source: src, timeout: 20 });
  const got = [];
  out.watch((v) => got.push(v));
  src(1);
  await tWait(60);
  src(2);
  await tWait(60);
  expect(got).toEqual([1, 2]);
});

it('debounce: два независимых debounce не мешают друг другу', async () => {
  const a = createEvent();
  const b = createEvent();
  const outA = debounce({ source: a, timeout: 20 });
  const outB = debounce({ source: b, timeout: 20 });
  const got = [];
  outA.watch((v) => got.push('a' + v));
  outB.watch((v) => got.push('b' + v));
  a(1);
  b(2);
  await tWait(60);
  expect(got.sort()).toEqual(['a1', 'b2']);
});

it('печать: $query меняется сразу, страница возвращается на 1', async () => {
  const m = createSearchModel({ delay: 25 });
  m.pageChanged(3);
  await tWait(30);
  m.queryChanged('n');
  expect(m.$query.getState()).toBe('n');
  expect(m.$page.getState()).toBe(1);
  await tWait(80);
});

it('категория тоже возвращает страницу на 1', async () => {
  const m = createSearchModel({ delay: 25 });
  m.pageChanged(2);
  await tWait(30);
  m.categoryChanged('audio');
  expect(m.$page.getState()).toBe(1);
  await tWait(40);
});

it('быстрая печать — один запрос с последним текстом', async () => {
  const m = createSearchModel({ delay: 25 });
  m.queryChanged('n');
  await tWait(5);
  m.queryChanged('no');
  await tWait(5);
  m.queryChanged('nov');
  await tWait(5);
  m.queryChanged('nova');
  expect(tReqs().length).toBe(0);
  await tWait(100);
  expect(tReqs().length).toBe(1);
  expect(tReqs()[0].url).toContain('q=nova');
  expect(m.$result.getState().items.map((i) => i.title)).toEqual(TNOVA);
  expect(m.$result.getState().total).toBe(6);
});

it('пауза между словами — два запроса', async () => {
  const m = createSearchModel({ delay: 20 });
  m.queryChanged('nova');
  await tWait(70);
  expect(tReqs().length).toBe(1);
  m.queryChanged('orb');
  await tWait(70);
  expect(tReqs().length).toBe(2);
  expect(tReqs()[1].url).toContain('q=orb');
});

it('категория и страница — без задержки', async () => {
  const m = createSearchModel({ delay: 200 });
  m.categoryChanged('phones');
  await tWait(5);
  expect(tReqs().length).toBe(1);
  expect(tReqs()[0].url).toContain('category=phones');
  await tWait(30);
  expect(m.$result.getState().total).toBe(8);
  expect(m.$result.getState().items.length).toBe(6);
  m.pageChanged(2);
  await tWait(30);
  expect(tReqs().length).toBe(2);
  expect(tReqs()[1].url).toContain('page=2');
  expect(m.$result.getState().items.length).toBe(2);
});

it('$pending: true сразу после запроса и false после ответа', async () => {
  api.delay = 40;
  const m = createSearchModel({ delay: 10 });
  expect(m.$pending.getState()).toBe(false);
  m.categoryChanged('audio');
  expect(m.$pending.getState()).toBe(true);
  await tWait(90);
  expect(m.$pending.getState()).toBe(false);
});

it('ошибка: текст в $error, прежний список остаётся, следующий запрос ошибку сбрасывает', async () => {
  const m = createSearchModel({ delay: 10 });
  m.categoryChanged('phones');
  await tWait(30);
  const before = m.$result.getState().items.map((i) => i.id);
  expect(before.length).toBe(6);
  api.failNext(1, 500);
  m.categoryChanged('audio');
  await tWait(30);
  expect(m.$error.getState()).toBe('Сервер недоступен, попробуйте ещё раз');
  expect(m.$result.getState().items.map((i) => i.id)).toEqual(before);
  m.categoryChanged('');
  expect(m.$error.getState()).toBe('');
  await tWait(30);
  expect(m.$result.getState().total).toBe(48);
});

it('ожидающий debounce не теряется, если между вводом сменили категорию', async () => {
  const m = createSearchModel({ delay: 30 });
  m.queryChanged('nova');
  m.categoryChanged('phones');
  await tWait(5);
  expect(tReqs().length).toBe(1);
  await tWait(80);
  const last = tReqs().at(-1).url;
  expect(last).toContain('q=nova');
  expect(last).toContain('category=phones');
  expect(m.$result.getState().items.map((i) => i.title)).toEqual(['Nova S1']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея debounce',
        text: 'Debounce («погасить дребезг») — ждать тишины: каждый новый вызов отменяет предыдущее ожидание и запускает своё. Сработает только последнее, и только если после него `timeout` мс никто не вызвал. В Effector нет `setTimeout` в чистых связях, поэтому ожидание делают эффектом: `createEffect(async () => { await sleep(timeout); … })`.',
      },
      {
        title: 'Как отличить «свежий» вызов от устаревшего',
        text: 'Отменять таймер внутри эффекта неудобно, проще дать каждому вызову номер: `const mine = ++last`. После ожидания сравниваем: если `mine === last`, больше никто не вызывал — вызов свежий. Эффект возвращает `{ payload, fresh }`. Устаревшие вызовы тоже завершаются, но с `fresh: false`.',
        code: `const waitFx = createEffect(async (payload) => {\n  const mine = ++last;\n  await new Promise((r) => setTimeout(r, timeout));\n  return { payload, fresh: mine === last };\n});`,
      },
      {
        title: 'sample с filter и fn — выпускаем только свежие',
        text: '`sample({ clock: waitFx.doneData, filter: ({ fresh }) => fresh, fn: ({ payload }) => payload, target: tick })`: из результата эффекта берём только свежий, достаём из него исходное значение и запускаем событие `tick`. Первый `sample` просто передаёт каждое срабатывание `source` в эффект.',
      },
      {
        title: 'Собрать модель: что с задержкой, что без',
        text: 'Поле ввода не должно отставать, поэтому `$query` меняется на `queryChanged` сразу, а запрос — на `debounce`-событие. Категория и страница — по клику, задерживать нечего. Один `sample` с массивом `clock: [queryPaused, categoryChanged, pageChanged]` и `source: $filters` собирает запрос из актуальных фильтров. Ошибка сбрасывается `.reset(searchFx)` — в момент вызова эффекта.',
        code: `sample({\n  clock: [queryPaused, categoryChanged, pageChanged],\n  source: $filters,\n  target: searchFx,\n});`,
      },
    ],
    mistakes: [
      'Вызывать `searchFx` прямо из `queryChanged`: на каждую букву — запрос, сервер получает пять запросов вместо одного.',
      'Задерживать и обновление `$query`: поле ввода начинает «залипать», буквы появляются с опозданием.',
      'Хранить номер последнего вызова в глобальной переменной модуля: два экземпляра `debounce` мешают друг другу. Номер — внутри фабрики (замыкание), у каждого вызова фабрики свой.',
      'Забыть `fresh`: сработают все устаревшие вызовы, просто с опозданием, и запросов будет столько же.',
    ],
  },
  hints: [
    'Внутри `debounce` нужны: эффект-таймер (`createEffect(async …)`), счётчик вызовов в замыкании и два `sample`: источник → эффект, результат эффекта (с `filter`) → `tick`.',
    'Эффект вернёт `{ payload, fresh: mine === last }`; во втором `sample` — `filter: ({ fresh }) => fresh` и `fn: ({ payload }) => payload`.',
    'В модели подключи `.on(queryChanged, …)` для `$query` сразу, а в `clock` для запроса поставь `debounce`-событие вместо `queryChanged`.',
  ],
});

export const effectorQuiz = quiz({
  id: 'effector-practice-sample-quiz',
  level: 'M',
  question: 'Что окажется в массиве `log` после этих вызовов? Подумай: когда `sample` читает `source` и что считается срабатыванием `clock`.',
  code: `const typed = createEvent();
const $q = createStore('').on(typed, (_, v) => v);
const log = [];

sample({ clock: typed, source: $q, fn: (q, p) => q + '/' + p }).watch((s) => log.push(s));

typed('ab');
typed('ab');`,
  options: [
    { text: "['ab/ab', 'ab/ab']", correct: true, explain: '`sample` срабатывает на каждый вызов `clock`, а то, что хранилище второй раз не изменилось, значения не имеет: `clock` — событие, а не хранилище. И `source` читается уже после `.on` того же события — поэтому `q` равно `ab`, а не `\'\'`.' },
    { text: "['/ab', 'ab/ab']", explain: 'Так было бы, если бы `sample` прочитал хранилище до того, как сработал `.on`. В Effector порядок другой: сначала обновляются хранилища, потом читают `source` (проверено запуском).' },
    { text: "['ab/ab']", explain: 'Один раз сработало бы, если бы `clock` был хранилищем `$q`: хранилище не сообщает об «изменении» на то же значение. Здесь `clock` — событие `typed`, оно срабатывает на каждый вызов.' },
    { text: "['/ab']", explain: 'Оба предположения неверны: и порядок чтения (хранилище уже обновлено), и число срабатываний (их два).' },
  ],
});

export const searchDemo = playground({
  id: 'effector-practice-search-demo',
  env: 'react',
  title: 'Поиск на Effector: модель в одном файле, debounce, защита от гонки и журнал событий',
  code: `
import { useEffect, useState } from 'react';
import { createEvent, createStore, createEffect, sample, combine } from 'effector';
import { useUnit } from 'effector-react';
import { api } from '@academy/api';

// ── features/search/debounce.js ──────────────────────────────────────────────────────────
function debounce({ source, timeout }) {
  const tick = createEvent();
  let last = 0;
  const waitFx = createEffect(async (payload) => {
    const mine = ++last;
    await new Promise((resolve) => setTimeout(resolve, timeout));
    return { payload, fresh: mine === last };
  });
  sample({ clock: source, target: waitFx });
  sample({ clock: waitFx.doneData, filter: ({ fresh }) => fresh, fn: ({ payload }) => payload, target: tick });
  return tick;
}

// ── features/search/model.js ─────────────────────────────────────────────────────────────
// Модель — не компонент: её можно создать, вызвать события и прочитать хранилища без React.
function createSearchModel() {
  const appStarted = createEvent();
  const queryChanged = createEvent();
  const categoryChanged = createEvent();
  const pageChanged = createEvent();
  const filtersReset = createEvent();
  const logged = createEvent(); // запись в журнал на экране

  const $query = createStore('').on(queryChanged, (_, q) => q).reset(filtersReset);
  const $category = createStore('').on(categoryChanged, (_, id) => id).reset(filtersReset);
  const $page = createStore(1).on(pageChanged, (_, n) => Math.max(1, n)).reset([queryChanged, categoryChanged, filtersReset]);
  const $filters = combine({ q: $query, category: $category, page: $page });

  const searchFx = createEffect((filters) => api.products.list({ ...filters, pageSize: 6 }));
  const $result = createStore({ items: [], total: 0, pageCount: 1 });
  const $error = createStore('').reset(searchFx);
  const $log = createStore([]).on(logged, (list, line) => [line, ...list].slice(0, 8));

  const isLatest = (now, { params }) => now.q === params.q && now.category === params.category && now.page === params.page;
  sample({ clock: searchFx.done, source: $filters, filter: isLatest, fn: (_, { result }) => result, target: $result });
  sample({ clock: searchFx.fail, source: $filters, filter: isLatest, fn: (_, { error }) => error.message, target: $error });

  const queryPaused = debounce({ source: queryChanged, timeout: 300 });
  sample({ clock: [appStarted, queryPaused, categoryChanged, pageChanged, filtersReset], source: $filters, target: searchFx });

  // журнал: что ушло, что пришло, что выброшено как устаревшее
  sample({ clock: searchFx, fn: (f) => '→ запрос: «' + f.q + '», ' + (f.category || 'все') + ', стр. ' + f.page, target: logged });
  sample({ clock: searchFx.done, source: $filters, fn: (now, { params, result }) => (isLatest(now, { params }) ? '← ответ: найдено ' + result.total : '← ответ на «' + params.q + '» выброшен: устарел'), target: logged });

  return { appStarted, queryChanged, categoryChanged, pageChanged, filtersReset, $query, $category, $page, $result, $error, $log, $pending: searchFx.pending };
}

// ── features/search/ui.jsx ───────────────────────────────────────────────────────────────
const CATEGORIES = [['phones', 'Смартфоны'], ['laptops', 'Ноутбуки'], ['audio', 'Аудио']];
let renders = 0;

function SearchView({ model }) {
  renders++;
  const m = useUnit({
    query: model.$query, category: model.$category, page: model.$page, result: model.$result,
    pending: model.$pending, error: model.$error, log: model.$log,
    start: model.appStarted, onQuery: model.queryChanged, onCategory: model.categoryChanged, onPage: model.pageChanged, reset: model.filtersReset,
  });
  useEffect(() => { m.start(); }, [m.start]);

  return (
    <div style={{ padding: 8, fontFamily: 'system-ui, sans-serif', fontSize: 13 }}>
      <div style={{ marginBottom: 6 }}>
        <input aria-label="Поиск" placeholder="Поиск…" value={m.query} onChange={(e) => m.onQuery(e.target.value)} />{' '}
        <select aria-label="Категория" value={m.category} onChange={(e) => m.onCategory(e.target.value)}>
          <option value="">Все</option>
          {CATEGORIES.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>{' '}
        <button onClick={m.reset}>Сбросить</button>{' '}
        <button onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>
      </div>
      <div>Найдено: {m.result.total} {m.pending && <i>· загрузка…</i>} · перерисовок экрана: {renders}</div>
      {m.error && <div style={{ color: '#b00' }}>Ошибка: {m.error}</div>}
      <ul>{m.result.items.map((p) => <li key={p.id}>{p.title} — {p.price} ₽</li>)}</ul>
      <div>
        <button disabled={m.page <= 1} onClick={() => m.onPage(m.page - 1)}>Назад</button>{' '}
        Стр. {m.page} из {m.result.pageCount}{' '}
        <button disabled={m.page >= m.result.pageCount} onClick={() => m.onPage(m.page + 1)}>Вперёд</button>
      </div>
      <pre style={{ background: '#f4f4f4', padding: 6, minHeight: 60 }}>{m.log.join('\\n') || 'журнал пуст'}</pre>
    </div>
  );
}

export default function App() {
  const [model] = useState(createSearchModel);
  return <SearchView model={model} />;
}
`,
});
