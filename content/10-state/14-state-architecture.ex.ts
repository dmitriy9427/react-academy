import { exercise, playground, quiz } from '../../src/data/types';

// Приложение урока — магазин SHOP-900: каталог (сервер), корзина (клиент), фильтры (адрес), форма и мелочи интерфейса.
// Данные — из учебного API `@academy/api`: 48 товаров, 6 категорий; первые товары: 1 «Nova S1» (32989 ₽),
// 2 «Orbit S2 Pro» (35988 ₽), 3 «Pixelon Mini» (38987 ₽).

export const classifyApp = quiz({
  id: 'state-arch-classify-app',
  level: 'M',
  question:
    'В магазине SHOP-900 команда решает, где хранить данные. Какие из размещений правильные? (Отметь все верные.)',
  options: [
    {
      text: 'Список товаров, который пришёл с сервера, — в кэше запросов (TanStack Query)',
      correct: true,
      explain:
        'Эти данные принадлежат серверу: они устаревают, их нужно перезапрашивать, дедуплицировать и кэшировать. Всё это кэш запросов умеет, а `useState` или Zustand — нет.',
    },
    {
      text: 'Фильтры каталога (категория, сортировка, страница) — в адресе страницы',
      correct: true,
      explain:
        'Так отфильтрованный каталог можно отправить ссылкой, он переживает перезагрузку и работает кнопка «назад». Состояние, которое должно быть «в ссылке», живёт в адресе, а не рядом с ним.',
    },
    {
      text: 'Корзину — в Zustand, но только как «id товара → количество»',
      correct: true,
      explain:
        'Корзина — клиентское состояние: ей владеет пользователь, сервера пока нет. А вот названия и цены в неё копировать не надо — их владелец сервер, они берутся из кэша запросов.',
    },
    {
      text: 'Выбранный товар — в Zustand целиком, как объект, «чтобы не искать по списку»',
      explain:
        'Это копия серверных данных. Нажмёшь «★» в списке — кэш обновится, а копия в сторе останется старой. В сторе хранят `selectedId`, а сам товар читают из кэша.',
    },
    {
      text: 'Открыто ли выпадающее меню шапки — в Zustand, «вдруг пригодится в другом месте»',
      explain:
        'Пока этим состоянием пользуется один компонент, его место — `useState` рядом с ним. «Вдруг пригодится» — не причина делать состояние общим: общее состояние дороже в чтении и тестах.',
    },
    {
      text: 'Текст в полях формы оформления заказа — в Redux, чтобы все экраны его видели',
      explain:
        'Состояние формы живёт, пока форма открыта, и нужно только ей. Это зона библиотеки форм (React Hook Form, модуль 11) или локального `useState`.',
    },
  ],
});

export const urlOrStoreQuiz = quiz({
  id: 'state-arch-url-or-store',
  level: 'M',
  question:
    'Менеджер хочет отправить коллеге ссылку: «Открой ноутбуки, дороже всего сверху, вторая страница». Что обязательно должно быть в этой ссылке, чтобы у коллеги открылось то же самое?',
  options: [
    {
      text: 'Категория, сортировка и номер страницы: `?category=laptops&sort=-price&page=2`',
      correct: true,
      explain:
        'Это то состояние, которое определяет «что видно на экране» и которым хочется делиться. Остальное (открытое меню, содержимое корзины) у коллеги своё.',
    },
    {
      text: 'Только `?page=2`: категорию и сортировку страница «вспомнит» из Zustand',
      explain:
        'Zustand живёт в памяти вкладки отправителя. У коллеги стор пустой, и страница 2 покажет все товары в порядке по умолчанию.',
    },
    {
      text: 'Ничего, ссылка не нужна: хватит сохранить фильтры в `localStorage`',
      explain:
        '`localStorage` — отдельный у каждого браузера: коллега его не увидит. Ссылкой делятся только через адрес.',
    },
    {
      text: 'Всё состояние приложения целиком, закодированное в `?state=…`',
      explain:
        'Так в адрес попадут корзина, открытые окна и черновики формы. Ссылка станет длинной, а коллега получит чужую корзину. В адрес кладут только то, чем осмысленно делиться.',
    },
  ],
});

export const filtersToUrl = exercise({
  id: 'state-arch-filters-to-url',
  title: 'Фильтры ⇄ адрес: parseFilters, toSearch, patchFilters',
  level: 'M',
  starter: `
// Фильтры каталога: { category, q, sort, page }.
//   category — id категории, '' = все;      q — поисковая строка, '' = без поиска;
//   sort — 'popular' | 'price' | '-price';   page — целое число от 1.
// Значения по умолчанию: category '', q '', sort 'popular', page 1.
const DEFAULTS = { category: '', q: '', sort: 'popular', page: 1 };
const SORTS = ['popular', 'price', '-price'];

// parseFilters(search) — разобрать строку адреса ('?category=phones&page=2' или то же без '?') в полные фильтры.
//   Чего нет в адресе — берётся по умолчанию. Неизвестные параметры игнорируются.
//   page, который не целое число от 1 ('abc', '0', '-2', '2.5', ''), считается 1; неизвестный sort — 'popular'.
//   Если параметр повторён ('?page=2&page=3'), берётся первый.
function parseFilters(search) {
  return null;
}

// toSearch(filters) — собрать строку адреса. filters может быть частичным (недостающее = по умолчанию).
//   Значения по умолчанию в адрес НЕ попадают (адрес короткий и чистый). Порядок параметров: category, q, sort, page.
//   Нет ни одного — вернуть '' (без '?'). Иначе '?' + параметры. Кодирование — как у URLSearchParams.
function toSearch(filters) {
  return null;
}

// patchFilters(current, patch) — новые фильтры после действия пользователя (current не менять).
//   Смена category, q или sort возвращает на первую страницу — если в patch нет своего page.
//   Если в patch есть page — он и выигрывает.
function patchFilters(current, patch) {
  return null;
}
`,
  solution: `
const DEFAULTS = { category: '', q: '', sort: 'popular', page: 1 };
const SORTS = ['popular', 'price', '-price'];

function parseFilters(search) {
  const params = new URLSearchParams(search);
  const rawPage = params.get('page');
  const page = rawPage !== null && /^[0-9]+$/.test(rawPage) && Number(rawPage) >= 1 ? Number(rawPage) : DEFAULTS.page;
  const sort = SORTS.includes(params.get('sort')) ? params.get('sort') : DEFAULTS.sort;
  return {
    category: params.get('category') ?? DEFAULTS.category,
    q: params.get('q') ?? DEFAULTS.q,
    sort,
    page,
  };
}

function toSearch(filters) {
  const full = { ...DEFAULTS, ...filters };
  const params = new URLSearchParams();
  for (const key of ['category', 'q', 'sort', 'page']) {
    if (full[key] !== DEFAULTS[key]) params.set(key, String(full[key]));
  }
  const text = params.toString();
  return text ? '?' + text : '';
}

function patchFilters(current, patch) {
  const next = { ...current, ...patch };
  const changed = 'category' in patch || 'q' in patch || 'sort' in patch;
  if (changed && !('page' in patch)) next.page = 1;
  return next;
}
`,
  tests: `
it('пустой адрес — фильтры по умолчанию', () => {
  expect(parseFilters('')).toEqual({ category: '', q: '', sort: 'popular', page: 1 });
  expect(parseFilters('?')).toEqual({ category: '', q: '', sort: 'popular', page: 1 });
});

it('parseFilters разбирает адрес с «?» и без него', () => {
  const want = { category: 'phones', q: 'nova', sort: 'price', page: 3 };
  expect(parseFilters('?category=phones&q=nova&sort=price&page=3')).toEqual(want);
  expect(parseFilters('category=phones&q=nova&sort=price&page=3')).toEqual(want);
});

it('parseFilters: плюс в адресе — пробел, русские буквы раскодируются', () => {
  expect(parseFilters('?q=a+b').q).toBe('a b');
  expect(parseFilters('?q=%D1%83%D0%BC%D0%BD%D1%8B%D0%B9+%D0%B4%D0%BE%D0%BC').q).toBe('умный дом');
});

it('parseFilters: плохая страница — первая', () => {
  for (const bad of ['abc', '0', '-2', '2.5', '', '1e3', ' 4']) {
    expect(parseFilters('?page=' + bad).page).toBe(1);
  }
  expect(parseFilters('?page=12').page).toBe(12);
});

it('parseFilters: неизвестная сортировка и лишние параметры', () => {
  expect(parseFilters('?sort=hack&utm=ad')).toEqual({ category: '', q: '', sort: 'popular', page: 1 });
  expect(parseFilters('?sort=-price').sort).toBe('-price');
});

it('parseFilters: повторённый параметр — первый', () => {
  expect(parseFilters('?page=2&page=3').page).toBe(2);
  expect(parseFilters('?category=phones&category=laptops').category).toBe('phones');
});

it('toSearch: значения по умолчанию не попадают в адрес', () => {
  expect(toSearch({})).toBe('');
  expect(toSearch({ category: '', q: '', sort: 'popular', page: 1 })).toBe('');
  expect(toSearch({ category: 'phones' })).toBe('?category=phones');
  expect(toSearch({ page: 2 })).toBe('?page=2');
});

it('toSearch: порядок параметров category, q, sort, page', () => {
  expect(toSearch({ page: 4, sort: '-price', q: 'nova', category: 'laptops' })).toBe('?category=laptops&q=nova&sort=-price&page=4');
});

it('toSearch: кодирует пробелы и кириллицу', () => {
  expect(toSearch({ q: 'умный дом' })).toBe('?q=%D1%83%D0%BC%D0%BD%D1%8B%D0%B9+%D0%B4%D0%BE%D0%BC');
  expect(toSearch({ q: 'a&b=c' })).toBe('?q=a%26b%3Dc');
});

it('parse(toSearch(f)) возвращает те же фильтры', () => {
  const samples = [
    { category: 'phones', q: '', sort: 'popular', page: 1 },
    { category: '', q: 'умный дом', sort: 'price', page: 7 },
    { category: 'audio', q: 'a&b', sort: '-price', page: 2 },
    { category: '', q: '', sort: 'popular', page: 1 },
  ];
  for (const f of samples) expect(parseFilters(toSearch(f))).toEqual(f);
});

it('patchFilters: смена category, q или sort сбрасывает страницу', () => {
  const cur = { category: 'phones', q: '', sort: 'popular', page: 5 };
  expect(patchFilters(cur, { category: 'laptops' })).toEqual({ category: 'laptops', q: '', sort: 'popular', page: 1 });
  expect(patchFilters(cur, { q: 'nova' }).page).toBe(1);
  expect(patchFilters(cur, { sort: 'price' }).page).toBe(1);
});

it('patchFilters: смена страницы страницу не сбрасывает, свой page выигрывает', () => {
  const cur = { category: 'phones', q: '', sort: 'popular', page: 5 };
  expect(patchFilters(cur, { page: 6 })).toEqual({ category: 'phones', q: '', sort: 'popular', page: 6 });
  expect(patchFilters(cur, { category: 'audio', page: 3 }).page).toBe(3);
});

it('patchFilters не меняет исходный объект', () => {
  const cur = { category: 'phones', q: '', sort: 'popular', page: 5 };
  const copy = { ...cur };
  const next = patchFilters(cur, { category: 'audio' });
  expect(cur).toEqual(copy);
  expect(next).not.toBe(cur);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем отдельные функции',
        text: 'Адрес — единственный источник правды для фильтров. Поэтому «адрес → фильтры» и «фильтры → адрес» — две маленькие чистые функции в одном месте. Компоненты читают `parseFilters(location.search)` и пишут `navigate(toSearch(...))`; остальной код про устройство адреса не знает. Чистые функции легко проверять: в них нет ни роутера, ни React.',
      },
      {
        title: 'parseFilters: адрес приходит от пользователя',
        text: 'Адрес могут набрать руками, испортить расширением или принести из старой закладки. Поэтому каждое значение проверяется и при ошибке заменяется на значение по умолчанию: страница — только целое число от 1 (проверяем регулярным выражением `^[0-9]+$`, потому что `Number(\'2.5\')` и `Number(\'1e3\')` — «числа», а `Number(\'\')` — 0), сортировка — только из списка.',
        code: `const rawPage = params.get('page');
const page = rawPage !== null && /^[0-9]+$/.test(rawPage) && Number(rawPage) >= 1 ? Number(rawPage) : 1;`,
      },
      {
        title: 'toSearch: короткий и стабильный адрес',
        text: 'Значения по умолчанию в адрес не пишем: `?page=1&sort=popular` и пустой адрес должны означать одно и то же, а ссылка — быть короткой. Порядок параметров фиксируем, иначе один и тот же экран получит две разные ссылки (`?a=1&b=2` и `?b=2&a=1`), и кэш запросов построит два ключа. Кодирование (пробел → `+`, кириллица → `%D1…`, `&` → `%26`) делает `URLSearchParams`.',
        code: `for (const key of ['category', 'q', 'sort', 'page']) {
  if (full[key] !== DEFAULTS[key]) params.set(key, String(full[key]));
}`,
      },
      {
        title: 'patchFilters: смена фильтра — на первую страницу',
        text: 'Ты на странице 5 категории «Смартфоны», переключаешь категорию на «Часы» — в «Часах» может быть всего 2 страницы. Если оставить `page=5`, пользователь увидит пустой список. Поэтому любое изменение условий выборки (`category`, `q`, `sort`) возвращает на страницу 1, а изменение самой страницы — нет. Проверка `\'page\' in patch` нужна, чтобы явный `page` (например, из «назад») выигрывал.',
        code: `const changed = 'category' in patch || 'q' in patch || 'sort' in patch;
if (changed && !('page' in patch)) next.page = 1;`,
      },
    ],
    mistakes: [
      'Верить адресу: `Number(params.get(\'page\'))` на `?page=abc` даёт `NaN`, и запрос уходит с `page=NaN`.',
      'Записывать значения по умолчанию в адрес: ссылки получаются разные для одного и того же экрана.',
      'Оставлять `page` при смене фильтра: пользователь попадает на несуществующую страницу.',
      'Хранить те же фильтры ещё и в `useState` «для удобства»: через неделю адрес и состояние разойдутся.',
    ],
  },
  hints: [
    '`new URLSearchParams(search)` понимает строку и с «?», и без него; `params.get(имя)` возвращает `null`, если параметра нет.',
    'В `toSearch` сначала склей `{ ...DEFAULTS, ...filters }`, потом пройди по ключам в нужном порядке и пропускай те, что равны значению по умолчанию.',
    '`patchFilters`: `const next = { ...current, ...patch }` и один `if` про сброс страницы.',
  ],
});

export const duplicateServerStateBug = exercise({
  id: 'state-arch-duplicate-server-state',
  title: 'Тикет: «поставил ★ в списке, а в карточке товара пусто»',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useState } from 'react';
import { create } from 'zustand';
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@academy/api';

// Баг из тикета SHOP-931: «нажимаю ★ в списке — в списке звезда загорается, а в карточке справа
// товар по-прежнему "☆ не в избранном". Цена в карточке тоже иногда старая».
// Контракт после исправления: стор useSelection не хранит данных с сервера (никаких объектов товаров).

export const useSelection = create((set) => ({
  selected: null, // ← товар целиком
  select: (product) => set({ selected: product }),
}));

function List() {
  const qc = useQueryClient();
  const select = useSelection((s) => s.select);
  const { data } = useQuery({
    queryKey: ['products', 'list'],
    queryFn: () => api.products.list({ pageSize: 3 }),
  });
  const toggle = useMutation({
    mutationFn: (p) => api.products.toggleFavorite(p.id, !p.favorite),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
  if (!data) return <p>Загрузка…</p>;
  return (
    <ul aria-label="Товары">
      {data.items.map((p) => (
        <li key={p.id}>
          <button onClick={() => select(p)}>{p.title}</button>
          <button aria-label={'В избранное: ' + p.title} onClick={() => toggle.mutate(p)}>
            {p.favorite ? '★' : '☆'}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Card() {
  const selected = useSelection((s) => s.selected);
  if (!selected) return <p>Выбери товар</p>;
  return (
    <section aria-label="Карточка">
      <h3>{selected.title}</h3>
      <p>{selected.favorite ? '★ в избранном' : '☆ не в избранном'}</p>
      <p>Цена: {selected.price} ₽</p>
    </section>
  );
}

export default function App() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <List />
      <Card />
    </QueryClientProvider>
  );
}
`,
  solution: `
import { useState } from 'react';
import { create } from 'zustand';
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@academy/api';

export const useSelection = create((set) => ({
  selectedId: null, // в сторе — только id
  select: (id) => set({ selectedId: id }),
}));

function List() {
  const qc = useQueryClient();
  const select = useSelection((s) => s.select);
  const { data } = useQuery({
    queryKey: ['products', 'list'],
    queryFn: () => api.products.list({ pageSize: 3 }),
  });
  const toggle = useMutation({
    mutationFn: (p) => api.products.toggleFavorite(p.id, !p.favorite),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] }),
  });
  if (!data) return <p>Загрузка…</p>;
  return (
    <ul aria-label="Товары">
      {data.items.map((p) => (
        <li key={p.id}>
          <button onClick={() => select(p.id)}>{p.title}</button>
          <button aria-label={'В избранное: ' + p.title} onClick={() => toggle.mutate(p)}>
            {p.favorite ? '★' : '☆'}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Card() {
  const selectedId = useSelection((s) => s.selectedId);
  const { data: product } = useQuery({
    queryKey: ['products', 'detail', selectedId],
    queryFn: ({ signal }) => api.products.get(selectedId, { signal }),
    enabled: selectedId !== null,
  });
  if (selectedId === null) return <p>Выбери товар</p>;
  if (!product) return <p>Загрузка карточки…</p>;
  return (
    <section aria-label="Карточка">
      <h3>{product.title}</h3>
      <p>{product.favorite ? '★ в избранном' : '☆ не в избранном'}</p>
      <p>Цена: {product.price} ₽</p>
    </section>
  );
}

export default function App() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <List />
      <Card />
    </QueryClientProvider>
  );
}
`,
  tests: `
beforeEach(() => {
  api.delay = 30;
  useSelection.setState(useSelection.getInitialState(), true);
});
afterEach(() => waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 3000 }));

const openCard = async (title) => {
  render(<App />);
  fireEvent.click(await screen.findByRole('button', { name: title }));
  return screen.findByLabelText('Карточка');
};

it('клик по товару открывает карточку с названием и ценой', async () => {
  const card = await openCard('Nova S1');
  expect(card).toHaveTextContent('Nova S1');
  expect(card).toHaveTextContent('Цена: 32989 ₽');
  expect(card).toHaveTextContent('☆ не в избранном');
});

it('★ в списке сразу доходит до карточки', async () => {
  await openCard('Nova S1');
  fireEvent.click(screen.getByRole('button', { name: 'В избранное: Nova S1' }));
  await waitFor(() => expect(screen.getByLabelText('Карточка')).toHaveTextContent('★ в избранном'));
});

it('цена, изменённая на сервере, видна в карточке после обновления данных', async () => {
  await openCard('Nova S1');
  await api.products.update(1, { price: 1000 });
  fireEvent.click(screen.getByRole('button', { name: 'В избранное: Nova S1' }));
  await waitFor(() => expect(screen.getByLabelText('Карточка')).toHaveTextContent('Цена: 1000 ₽'));
  expect(screen.getByLabelText('Карточка')).toHaveTextContent('★ в избранном');
});

it('карточка переключается между товарами', async () => {
  await openCard('Nova S1');
  fireEvent.click(screen.getByRole('button', { name: 'Orbit S2 Pro' }));
  await waitFor(() => expect(screen.getByLabelText('Карточка')).toHaveTextContent('Orbit S2 Pro'));
  expect(screen.getByLabelText('Карточка')).toHaveTextContent('Цена: 35988 ₽');
});

it('пока ничего не выбрано, запрос карточки не уходит', async () => {
  render(<App />);
  await screen.findByRole('list', { name: 'Товары' });
  expect(screen.getByText('Выбери товар')).toBeTruthy();
  expect(api.log.map((r) => r.url)).toEqual(['/products?pageSize=3']);
});

it('в сторе нет копий данных сервера: только числа, строки и функции', async () => {
  await openCard('Nova S1');
  const objects = Object.values(useSelection.getState()).filter((v) => v !== null && typeof v === 'object');
  expect(objects).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Откуда берётся «старая звезда»',
        text: 'При клике на товар в стор кладётся объект `p` — снимок товара в тот момент. Дальше «★» меняет данные на сервере и обновляет кэш запросов, но у снимка в сторе ни ссылки на кэш, ни подписки. Карточка читает снимок и показывает прошлое. Одни и те же данные теперь живут в двух местах и расходятся.',
        code: `select: (product) => set({ selected: product }),   // копия
const selected = useSelection((s) => s.selected);     // карточка читает копию`,
      },
      {
        title: 'Правило границы: у каждого данного один владелец',
        text: 'Товар принадлежит серверу, значит, его хозяин — кэш запросов. Стору принадлежит только то, чего у сервера нет: «какой товар пользователь сейчас смотрит». Это число (`id`). Сам товар читают по этому числу из кэша, а не копируют.',
        code: `select: (id) => set({ selectedId: id }),`,
      },
      {
        title: 'Карточка читает товар из кэша по id',
        text: 'Ключ `[\'products\', \'detail\', selectedId]` начинается с `[\'products\']`, поэтому `invalidateQueries({ queryKey: [\'products\'] })` после «★» перезапрашивает и список, и открытую карточку. `enabled: selectedId !== null` — пока ничего не выбрано, запрос не уходит.',
        code: `const { data: product } = useQuery({
  queryKey: ['products', 'detail', selectedId],
  queryFn: ({ signal }) => api.products.get(selectedId, { signal }),
  enabled: selectedId !== null,
});`,
      },
      {
        title: 'Побочный эффект исправления',
        text: 'В кэше список и карточка — разные записи, но они обновляются вместе благодаря общему префиксу ключа. А стор после исправления почти ничего не весит: одно число. Его легко сбросить, сохранить в адрес и проверить в тесте.',
      },
    ],
    mistakes: [
      'Лечить баг вторым `set` в `onSuccess` мутации («обновим копию в сторе»): копий станет две — в кэше и в сторе, и расхождение придёт с другой стороны (например, из `refetch` по фокусу окна).',
      'Класть в стор объект «на всякий случай» и читать из него «только название»: через месяц кто-то прочитает оттуда цену.',
      'Делать карточку по `find` из списка в кэше: карточка товара, которого нет на текущей странице списка, не откроется.',
      'Запускать запрос карточки без `enabled`: он уходит с `id = null`.',
    ],
  },
  hints: [
    'Что в сторе должно остаться от «выбранного товара», если товар — чужие (серверные) данные? Подумай про `id`.',
    'Карточка берёт товар через `useQuery` по `selectedId`. Какой префикс у ключа должен быть, чтобы `invalidateQueries({ queryKey: [\'products\'] })` его задел?',
    'Не забудь `enabled: selectedId !== null`, пока ничего не выбрано.',
  ],
});

export const cartLayers = exercise({
  id: 'state-arch-cart-layers',
  title: '🔧 Корзина без копий: стор хранит id и количество, цены читаются из кэша',
  level: 'S',
  env: 'react',
  starter: `
import { useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from '@academy/api';

// Корзина магазина. Правило границ: стор хранит ТОЛЬКО то, что принадлежит пользователю —
// сколько штук какого товара: lines = { [id товара]: количество }. Название и цену владеет сервер.
//
// 1) Допиши действия стора:
//    add(id)         — +1 к количеству товара;
//    setQty(id, qty) — записать количество; qty <= 0 убирает позицию из lines совсем;
//    remove(id)      — убрать позицию;
//    clear()         — очистить корзину.
//    Состояние не изменять на месте: каждый раз новый объект lines.
export const useCart = create(
  persist(
    (set) => ({
      lines: {},
    }),
    { name: 'cart', partialize: (state) => ({ lines: state.lines }) },
  ),
);

// 2) cartView(lines, products) — чистая функция для показа корзины.
//    products — массив товаров с сервера (у каждого id, title, price).
//    Возвращает { rows, total, missing }:
//      rows    — [{ id, title, price, qty, sum }] по возрастанию id; sum = price * qty;
//      total   — сумма всех sum;
//      missing — id позиций, которых нет среди products (товар сняли с продажи); в total они не входят.
export function cartView(lines, products) {
  return { rows: [], total: 0, missing: [] };
}

// Каталог: готов. Товары берутся запросом с ключом ['products', 'all'].
function Catalog() {
  const add = useCart((s) => s.add);
  const { data } = useQuery({
    queryKey: ['products', 'all'],
    queryFn: ({ signal }) => api.products.list({ pageSize: 48 }, { signal }),
  });
  if (!data) return <p>Загрузка каталога…</p>;
  return (
    <ul aria-label="Каталог">
      {data.items.slice(0, 4).map((p) => (
        <li key={p.id}>
          <button onClick={() => add(p.id)}>{'Добавить: ' + p.title}</button>
        </li>
      ))}
    </ul>
  );
}

// 3) Cart — допиши. Товары берёт ТЕМ ЖЕ запросом, что и каталог (ключ ['products', 'all']): один запрос на двоих.
//    Пока товары не загрузились — <p>Загрузка корзины…</p>. Потом:
//    <section aria-label="Корзина"> со списком <li>, в каждом тексте «Название × количество = сумма ₽»
//    (например «Nova S1 × 2 = 65978 ₽») и кнопками aria-label «Меньше: Название» (qty − 1; на нуле позиция уходит)
//    и «Убрать: Название»; пустая корзина — <p>Корзина пуста</p>; ниже <p>Итого: N ₽</p>;
//    если missing не пуст — <p>Недоступно позиций: K</p>.
function Cart() {
  return null;
}

export default function App({ client: given }) {
  const [client] = useState(() => given ?? new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Catalog />
      <Cart />
    </QueryClientProvider>
  );
}
`,
  solution: `
import { useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from '@academy/api';

export const useCart = create(
  persist(
    (set) => ({
      lines: {},
      add: (id) => set((s) => ({ lines: { ...s.lines, [id]: (s.lines[id] ?? 0) + 1 } })),
      setQty: (id, qty) =>
        set((s) => {
          const { [id]: _removed, ...rest } = s.lines;
          return { lines: qty > 0 ? { ...rest, [id]: qty } : rest };
        }),
      remove: (id) =>
        set((s) => {
          const { [id]: _removed, ...rest } = s.lines;
          return { lines: rest };
        }),
      clear: () => set({ lines: {} }),
    }),
    { name: 'cart', partialize: (state) => ({ lines: state.lines }) },
  ),
);

export function cartView(lines, products) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = [];
  const missing = [];
  const ids = Object.keys(lines).map(Number).sort((a, b) => a - b);
  for (const id of ids) {
    const p = byId.get(id);
    if (!p) {
      missing.push(id);
      continue;
    }
    rows.push({ id, title: p.title, price: p.price, qty: lines[id], sum: p.price * lines[id] });
  }
  return { rows, total: rows.reduce((acc, r) => acc + r.sum, 0), missing };
}

function Catalog() {
  const add = useCart((s) => s.add);
  const { data } = useQuery({
    queryKey: ['products', 'all'],
    queryFn: ({ signal }) => api.products.list({ pageSize: 48 }, { signal }),
  });
  if (!data) return <p>Загрузка каталога…</p>;
  return (
    <ul aria-label="Каталог">
      {data.items.slice(0, 4).map((p) => (
        <li key={p.id}>
          <button onClick={() => add(p.id)}>{'Добавить: ' + p.title}</button>
        </li>
      ))}
    </ul>
  );
}

function Cart() {
  const lines = useCart((s) => s.lines);
  const setQty = useCart((s) => s.setQty);
  const remove = useCart((s) => s.remove);
  const { data } = useQuery({
    queryKey: ['products', 'all'],
    queryFn: ({ signal }) => api.products.list({ pageSize: 48 }, { signal }),
  });
  if (!data) return <p>Загрузка корзины…</p>;
  const { rows, total, missing } = cartView(lines, data.items);
  return (
    <section aria-label="Корзина">
      {rows.length === 0 && <p>Корзина пуста</p>}
      <ul>
        {rows.map((r) => (
          <li key={r.id}>
            {r.title} × {r.qty} = {r.sum} ₽
            <button aria-label={'Меньше: ' + r.title} onClick={() => setQty(r.id, r.qty - 1)}>−</button>
            <button aria-label={'Убрать: ' + r.title} onClick={() => remove(r.id)}>✕</button>
          </li>
        ))}
      </ul>
      <p>Итого: {total} ₽</p>
      {missing.length > 0 && <p>Недоступно позиций: {missing.length}</p>}
    </section>
  );
}

export default function App({ client: given }) {
  const [client] = useState(() => given ?? new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Catalog />
      <Cart />
    </QueryClientProvider>
  );
}
`,
  tests: `
import { QueryClient } from '@tanstack/react-query';

beforeEach(() => {
  useCart.setState({ lines: {} });
  localStorage.clear();
  api.delay = 20;
});
afterEach(() => waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 3000 }));

const add = (name) => fireEvent.click(screen.getByRole('button', { name: 'Добавить: ' + name }));
const cart = () => screen.getByLabelText('Корзина');

it('действия стора: add, setQty, remove, clear', () => {
  const s = () => useCart.getState();
  s().add(1);
  s().add(1);
  s().add(2);
  expect(s().lines).toEqual({ 1: 2, 2: 1 });
  s().setQty(1, 5);
  expect(s().lines[1]).toBe(5);
  s().setQty(2, 0);
  expect(s().lines).toEqual({ 1: 5 });
  s().setQty(3, -4);
  expect(s().lines).toEqual({ 1: 5 });
  s().remove(1);
  expect(s().lines).toEqual({});
  s().add(7);
  s().clear();
  expect(s().lines).toEqual({});
});

it('действия стора не изменяют старый объект lines', () => {
  useCart.getState().add(1);
  const before = useCart.getState().lines;
  useCart.getState().add(1);
  useCart.getState().setQty(1, 9);
  expect(before).toEqual({ 1: 1 });
  expect(useCart.getState().lines).not.toBe(before);
});

it('cartView: строки по возрастанию id, сумма, отсутствующие позиции', () => {
  const products = [
    { id: 1, title: 'A', price: 100 },
    { id: 2, title: 'B', price: 250 },
  ];
  const view = cartView({ 2: 1, 9: 3, 1: 3 }, products);
  expect(view.rows).toEqual([
    { id: 1, title: 'A', price: 100, qty: 3, sum: 300 },
    { id: 2, title: 'B', price: 250, qty: 1, sum: 250 },
  ]);
  expect(view.total).toBe(550);
  expect(view.missing).toEqual([9]);
  expect(cartView({}, products)).toEqual({ rows: [], total: 0, missing: [] });
});

it('корзина показывает позиции и итог из цен каталога', async () => {
  render(<App />);
  await screen.findByRole('list', { name: 'Каталог' });
  expect(cart()).toHaveTextContent('Корзина пуста');
  add('Nova S1');
  add('Nova S1');
  add('Orbit S2 Pro');
  expect(cart()).toHaveTextContent('Nova S1 × 2 = 65978 ₽');
  expect(cart()).toHaveTextContent('Orbit S2 Pro × 1 = 35988 ₽');
  expect(cart()).toHaveTextContent('Итого: 101966 ₽');
});

it('«Меньше» убирает позицию на нуле, «Убрать» — сразу', async () => {
  render(<App />);
  await screen.findByRole('list', { name: 'Каталог' });
  add('Nova S1');
  add('Nova S1');
  add('Orbit S2 Pro');
  fireEvent.click(screen.getByRole('button', { name: 'Меньше: Nova S1' }));
  expect(cart()).toHaveTextContent('Nova S1 × 1 = 32989 ₽');
  fireEvent.click(screen.getByRole('button', { name: 'Меньше: Nova S1' }));
  expect(cart()).not.toHaveTextContent('Nova S1');
  fireEvent.click(screen.getByRole('button', { name: 'Убрать: Orbit S2 Pro' }));
  expect(cart()).toHaveTextContent('Корзина пуста');
  expect(cart()).toHaveTextContent('Итого: 0 ₽');
});

it('«Убрать» удаляет позицию целиком, сколько бы штук ни было', async () => {
  render(<App />);
  await screen.findByRole('list', { name: 'Каталог' });
  add('Nova S1');
  add('Nova S1');
  add('Nova S1');
  fireEvent.click(screen.getByRole('button', { name: 'Убрать: Nova S1' }));
  expect(cart()).toHaveTextContent('Корзина пуста');
  expect(useCart.getState().lines).toEqual({});
});

it('позиция, которой нет в каталоге, считается «недоступной» и в итог не входит', async () => {
  useCart.setState({ lines: { 1: 1, 999: 2 } });
  render(<App />);
  await screen.findByRole('list', { name: 'Каталог' });
  await waitFor(() => expect(cart()).toHaveTextContent('Недоступно позиций: 1'));
  expect(cart()).toHaveTextContent('Итого: 32989 ₽');
  expect(cart()).toHaveTextContent('Nova S1 × 1 = 32989 ₽');
});

it('в localStorage лежат только id и количество — без названий и цен', async () => {
  render(<App />);
  await screen.findByRole('list', { name: 'Каталог' });
  add('Nova S1');
  add('Nova S1');
  expect(JSON.parse(localStorage.getItem('cart')).state).toEqual({ lines: { 1: 2 } });
});

it('каталог и корзина — один запрос товаров', async () => {
  render(<App />);
  await screen.findByRole('list', { name: 'Каталог' });
  add('Nova S1');
  expect(api.log.filter((r) => r.url.startsWith('/products'))).toHaveLength(1);
});

it('цена изменилась на сервере — после обновления данных итог другой, а в сторе ничего не менялось', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<App client={client} />);
  await screen.findByRole('list', { name: 'Каталог' });
  add('Nova S1');
  expect(cart()).toHaveTextContent('Итого: 32989 ₽');
  await api.products.update(1, { price: 1000 });
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['products'] });
  });
  await waitFor(() => expect(cart()).toHaveTextContent('Итого: 1000 ₽'));
  expect(useCart.getState().lines).toEqual({ 1: 1 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что владеет пользователь, а что сервер',
        text: 'Пользователь решил: «две штуки Nova S1». Это его данные, сервера пока нет — значит, они в клиентском сторе: `{ 1: 2 }`. А «Nova S1 стоит 32989 ₽» решает сервер, и завтра цена может стать другой. Если положить в корзину цену, корзина будет врать. Поэтому в `lines` — только id и количество.',
        code: `lines: { 1: 2, 2: 1 }   // id → количество, и всё`,
      },
      {
        title: 'Действия стора: без мутаций, qty ≤ 0 удаляет',
        text: '`add` читает текущее количество (`?? 0` — если позиции ещё нет) и пишет новый объект `lines`. `setQty` и `remove` убирают ключ через деструктуризацию `{ [id]: _removed, ...rest }` — так `lines` остаётся новым объектом, и подписчики перерисовываются.',
        code: `add: (id) => set((s) => ({ lines: { ...s.lines, [id]: (s.lines[id] ?? 0) + 1 } })),`,
      },
      {
        title: 'cartView: смешать два слоя в одном месте',
        text: 'Чистая функция берёт то, что принадлежит пользователю (`lines`), и то, что принадлежит серверу (`products`), и считает строки, итог и «пропавшие» позиции. Ею пользуется компонент; ею же удобно проверять логику без React. Товара, снятого с продажи, в `products` нет — он попадает в `missing`, а не ломает итог (`undefined.price`).',
        code: `const byId = new Map(products.map((p) => [p.id, p]));
const p = byId.get(id);
if (!p) { missing.push(id); continue; }`,
      },
      {
        title: 'Cart читает товары тем же запросом, что и каталог',
        text: 'Ключ `[\'products\', \'all\']` одинаковый, поэтому запрос один на двоих (кэш дедуплицирует), а когда цена на сервере изменилась и кэш обновился, пересчитается и корзина — стор для этого не трогается. Пока товары не загрузились, показываем «Загрузка корзины…» — иначе все позиции на миг окажутся «недоступными».',
      },
    ],
    mistakes: [
      'Сохранять в `lines` объекты `{ id, title, price, qty }`: цена в корзине устаревает, а в `localStorage` она переживёт месяц.',
      'Считать итог внутри стора и хранить его как поле: любое изменение цены в кэше его не затронет — снова два источника правды. Итог — производное значение, его вычисляют при чтении.',
      'Использовать другой ключ запроса в `Cart` («чтобы не зависеть от каталога»): уйдёт второй запрос, а цены в двух местах могут отличаться.',
      'Забыть про `partialize`: пока в сторе одно поле `lines`, разницы не видно, но как только появится поле вроде «открыта ли панель корзины», оно тоже попадёт в `localStorage` и вернётся после перезагрузки.',
    ],
  },
  hints: [
    'Стор: `add: (id) => set((s) => ({ lines: { ...s.lines, [id]: (s.lines[id] ?? 0) + 1 } }))`. Остальные действия — по образцу.',
    'Убрать ключ из объекта, не меняя его: `const { [id]: _removed, ...rest } = s.lines`.',
    '`cartView`: сделай `Map` из `products` по `id`, пройди по `Object.keys(lines).map(Number)` в порядке возрастания и разложи позиции по `rows` и `missing`.',
    '`Cart`: тот же `useQuery`, что в `Catalog`; до загрузки — «Загрузка корзины…», потом `cartView(lines, data.items)`.',
  ],
});

export const shopArchitectureDemo = playground({
  id: 'state-arch-shop-demo',
  env: 'react',
  title: 'Магазин целиком: пять мест для состояния и панель «что где лежит»',
  code: `
import { useEffect, useState, useSyncExternalStore } from 'react';
import { createMemoryRouter, RouterProvider, useSearchParams } from 'react-router';
import { AddressBar } from '@academy/address-bar';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { create } from 'zustand';
import { api } from '@academy/api';

// ── shared/lib/filters.js — адрес ⇄ фильтры (задача filtersToUrl) ───────────────────────
const DEFAULTS = { category: '', q: '', sort: 'popular', page: 1 };
const SORTS = ['popular', 'price', '-price'];
function parseFilters(search) {
  const p = new URLSearchParams(search);
  const raw = p.get('page');
  return {
    category: p.get('category') ?? '',
    q: p.get('q') ?? '',
    sort: SORTS.includes(p.get('sort')) ? p.get('sort') : 'popular',
    page: raw !== null && /^[0-9]+$/.test(raw) && Number(raw) >= 1 ? Number(raw) : 1,
  };
}
function toSearch(f) {
  const full = { ...DEFAULTS, ...f };
  const p = new URLSearchParams();
  for (const k of ['category', 'q', 'sort', 'page']) if (full[k] !== DEFAULTS[k]) p.set(k, String(full[k]));
  return p.toString() ? '?' + p.toString() : '';
}
function patchFilters(cur, patch) {
  const next = { ...cur, ...patch };
  if (('category' in patch || 'q' in patch || 'sort' in patch) && !('page' in patch)) next.page = 1;
  return next;
}

// ── 1. СЕРВЕР → кэш запросов (entities/product/api.js) ─────────────────────────────────
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 5_000, retry: false } } });
const productKeys = {
  all: ['products'],
  list: (f) => ['products', 'list', f],
  detail: (id) => ['products', 'detail', id],
};
const useProducts = (f) =>
  useQuery({
    queryKey: productKeys.list(f),
    queryFn: ({ signal }) =>
      api.products.list({ category: f.category || undefined, q: f.q || undefined, sort: f.sort === 'popular' ? undefined : f.sort, page: f.page, pageSize: 4 }, { signal }),
    placeholderData: keepPreviousData,
  });
const useProduct = (id) =>
  useQuery({ queryKey: productKeys.detail(id), queryFn: ({ signal }) => api.products.get(id, { signal }), enabled: id !== null });

// ── 2. КЛИЕНТ, общее → Zustand (entities/cart/model.js): только id и количество ─────────
const useCart = create((set) => ({
  lines: {},
  add: (id) => set((s) => ({ lines: { ...s.lines, [id]: (s.lines[id] ?? 0) + 1 } })),
  remove: (id) => set((s) => { const { [id]: _x, ...rest } = s.lines; return { lines: rest }; }),
}));
// и выбранный товар — тоже только id
const useSelection = create((set) => ({ selectedId: null, select: (id) => set({ selectedId: id }) }));

// ── features/catalog/ui.jsx ──────────────────────────────────────────────────────────────
function Filters() {
  // 3. АДРЕС: фильтры. Читаем из адреса, пишем в адрес. Копии в useState нет.
  const [params, setParams] = useSearchParams();
  const filters = parseFilters(params.toString());
  const go = (patch) => setParams(new URLSearchParams(toSearch(patchFilters(filters, patch))));

  // 5. ЛОКАЛЬНОЕ: текст в поле — useState; в адрес уходит, когда пользователь замолчал на 400 мс
  const [draft, setDraft] = useState(filters.q);
  useEffect(() => {
    if (draft === filters.q) return;
    const t = setTimeout(() => setParams(new URLSearchParams(toSearch(patchFilters(filters, { q: draft }))), { replace: true }), 400);
    return () => clearTimeout(t);
  }, [draft]);

  return (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
      <select aria-label="Категория" value={filters.category} onChange={(e) => go({ category: e.target.value })}>
        <option value="">Все</option><option value="phones">Смартфоны</option><option value="laptops">Ноутбуки</option><option value="audio">Наушники</option>
      </select>
      <select aria-label="Сортировка" value={filters.sort} onChange={(e) => go({ sort: e.target.value })}>
        <option value="popular">Популярные</option><option value="price">Дешевле</option><option value="-price">Дороже</option>
      </select>
      <input aria-label="Поиск" placeholder="Поиск" value={draft} onChange={(e) => setDraft(e.target.value)} />
    </div>
  );
}

function ProductList() {
  const [params, setParams] = useSearchParams();
  const filters = parseFilters(params.toString());
  const { data, isFetching, isError } = useProducts(filters);
  const select = useSelection((s) => s.select);
  const add = useCart((s) => s.add);
  if (isError) return <p style={{ color: '#c33' }}>Не удалось загрузить</p>;
  if (!data) return <p>Загрузка…</p>;
  return (
    <div style={{ opacity: isFetching ? 0.6 : 1 }}>
      <ul style={{ paddingLeft: 16 }}>
        {data.items.map((p) => (
          <li key={p.id}>
            <button onClick={() => select(p.id)}>{p.title}</button> {p.price} ₽ <button onClick={() => add(p.id)}>в корзину</button>
          </li>
        ))}
        {data.items.length === 0 && <li>Ничего не найдено</li>}
      </ul>
      <button aria-label="Предыдущая страница" disabled={filters.page <= 1} onClick={() => setParams(new URLSearchParams(toSearch(patchFilters(filters, { page: filters.page - 1 }))))}>←</button>
      {' '}{filters.page} / {data.pageCount}{' '}
      <button aria-label="Следующая страница" disabled={filters.page >= data.pageCount} onClick={() => setParams(new URLSearchParams(toSearch(patchFilters(filters, { page: filters.page + 1 }))))}>→</button>
    </div>
  );
}

function Card() {
  const id = useSelection((s) => s.selectedId);
  const { data } = useProduct(id);
  const qc = useQueryClient();
  if (id === null) return <p style={{ color: '#889' }}>Нажми на товар.</p>;
  if (!data) return <p>Загрузка карточки…</p>;
  return (
    <div>
      <b>{data.title}</b> · {data.price} ₽ · {data.favorite ? '★' : '☆'}{' '}
      <button onClick={async () => { await api.products.toggleFavorite(data.id, !data.favorite); qc.invalidateQueries({ queryKey: productKeys.all }); }}>★ / ☆</button>
    </div>
  );
}

function CartView() {
  const lines = useCart((s) => s.lines);
  const remove = useCart((s) => s.remove);
  // цены — из кэша запросов, а не из стора
  const { data } = useQuery({ queryKey: ['products', 'all'], queryFn: ({ signal }) => api.products.list({ pageSize: 48 }, { signal }) });
  const byId = new Map((data?.items ?? []).map((p) => [p.id, p]));
  const ids = Object.keys(lines).map(Number);
  const total = ids.reduce((s, id) => s + (byId.get(id)?.price ?? 0) * lines[id], 0);
  return (
    <div>
      {ids.length === 0 && <span style={{ color: '#889' }}>Корзина пуста</span>}
      {ids.map((id) => (
        <div key={id}>{byId.get(id)?.title ?? '…'} × {lines[id]} <button onClick={() => remove(id)}>✕</button></div>
      ))}
      <div>Итого: {total} ₽</div>
    </div>
  );
}

// ── панель «что где лежит» ───────────────────────────────────────────────────────────────
function WhereTable() {
  const [params] = useSearchParams();
  const keys = useSyncExternalStore(
    (cb) => client.getQueryCache().subscribe(cb),
    () => JSON.stringify(client.getQueryCache().getAll().map((q) => q.queryKey)),
  );
  const cart = useCart((s) => s.lines);
  const sel = useSelection((s) => s.selectedId);
  const row = { display: 'grid', gridTemplateColumns: '110px 1fr', gap: 8, fontFamily: 'monospace', fontSize: 12 };
  return (
    <div style={{ borderTop: '1px solid #ccd', marginTop: 8, paddingTop: 8 }}>
      <div style={row}><b>адрес</b><span>{params.toString() || '(пусто = всё по умолчанию)'}</span></div>
      <div style={row}><b>кэш запросов</b><span style={{ wordBreak: 'break-all' }}>{keys}</span></div>
      <div style={row}><b>Zustand</b><span>lines={JSON.stringify(cart)} selectedId={String(sel)}</span></div>
      <div style={row}><b>useState</b><span>текст в поле поиска (пока не ушёл в адрес)</span></div>
    </div>
  );
}

function Shop() {
  return (
    <div style={{ padding: 8, fontFamily: 'system-ui', fontSize: 14 }}>
      <Filters />
      <div style={{ display: 'flex', gap: 24, marginTop: 8 }}>
        <div style={{ flex: 1 }}><ProductList /></div>
        <div style={{ flex: 1 }}><Card /><hr /><CartView /></div>
      </div>
      <WhereTable />
    </div>
  );
}

const router = createMemoryRouter([{ path: '/', element: <Shop /> }]);

export default function App() {
  return (
    <QueryClientProvider client={client}>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}
`,
});
