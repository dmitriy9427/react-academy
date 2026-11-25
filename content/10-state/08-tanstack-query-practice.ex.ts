import { exercise, playground, quiz } from '../../src/data/types';

// Общая модель каталога (повторяется в заготовках, чтобы каждая задача читалась сама по себе):
//   api.products.list({ page, pageSize, category }) → { items, total, page, pageSize, pageCount }
//   api.products.get(id), api.products.toggleFavorite(id, favorite)
//   api.reviews.list({ productId, cursor, limit })  → { items, nextCursor }  (nextCursor — null на последней странице)
// Во всех задачах: 48 товаров, 6 категорий по 8 штук; у товаров 1–6 по 10 отзывов.

export const keyFactory = exercise({
  id: 'tq-practice-key-factory',
  title: 'Фабрика ключей: от общего к частному и точечная инвалидация',
  level: 'M',
  env: 'react',
  starter: `
import { QueryClient } from '@tanstack/react-query';

// Фабрика ключей запросов товаров. Ключ — массив «от общего к частному»:
//   productKeys.all            → ['products']
//   productKeys.lists()        → ['products', 'list']
//   productKeys.list(filters)  → ['products', 'list', filters]          filters — объект вроде { page: 2, category: 'phones' }
//   productKeys.details()      → ['products', 'detail']
//   productKeys.detail(id)     → ['products', 'detail', id]
//   productKeys.reviews(id)    → ['products', 'detail', id, 'reviews']  отзывы лежат «внутри» своего товара
// Каждый следующий ключ строится из предыдущего (через ...), а не пишется заново.
export const productKeys = {
  all: ['products'],
  lists: () => [],
  list: (filters) => [],
  details: () => [],
  detail: (id) => [],
  reviews: (id) => [],
};

// После правки товара id: пометить устаревшими карточку этого товара (вместе с его отзывами) и ВСЕ списки.
// Карточки других товаров и чужие данные ('orders'…) не трогать. client — QueryClient.
// Вернуть промис, который закончится, когда все пометки сделаны.
export function invalidateAfterEdit(client, id) {}
`,
  solution: `
import { QueryClient } from '@tanstack/react-query';

export const productKeys = {
  all: ['products'],
  lists: () => [...productKeys.all, 'list'],
  list: (filters) => [...productKeys.lists(), filters],
  details: () => [...productKeys.all, 'detail'],
  detail: (id) => [...productKeys.details(), id],
  reviews: (id) => [...productKeys.detail(id), 'reviews'],
};

export function invalidateAfterEdit(client, id) {
  return Promise.all([
    client.invalidateQueries({ queryKey: productKeys.detail(id) }),
    client.invalidateQueries({ queryKey: productKeys.lists() }),
  ]);
}
`,
  tests: `
const filled = () => {
  const client = new QueryClient();
  const keys = {
    p1: productKeys.list({ page: 1 }),
    p2: productKeys.list({ page: 2, category: 'phones' }),
    d5: productKeys.detail(5),
    r5: productKeys.reviews(5),
    d6: productKeys.detail(6),
    r6: productKeys.reviews(6),
    orders: ['orders', 'list'],
  };
  for (const key of Object.values(keys)) client.setQueryData(key, 'данные');
  const stale = (key) => client.getQueryState(key).isInvalidated;
  return { client, keys, stale };
};

it('ключи строятся от общего к частному', () => {
  expect(productKeys.all).toEqual(['products']);
  expect(productKeys.lists()).toEqual(['products', 'list']);
  expect(productKeys.list({ page: 2 })).toEqual(['products', 'list', { page: 2 }]);
  expect(productKeys.details()).toEqual(['products', 'detail']);
  expect(productKeys.detail(5)).toEqual(['products', 'detail', 5]);
  expect(productKeys.reviews(5)).toEqual(['products', 'detail', 5, 'reviews']);
});

it('вызовы не портят productKeys.all', () => {
  productKeys.lists().push('мусор');
  productKeys.detail(1).push('мусор');
  expect(productKeys.all).toEqual(['products']);
  expect(productKeys.lists()).toEqual(['products', 'list']);
});

it('invalidateAfterEdit: карточка, её отзывы и все списки — устарели', async () => {
  const { client, keys, stale } = filled();
  await invalidateAfterEdit(client, 5);
  expect(stale(keys.d5)).toBe(true);
  expect(stale(keys.r5)).toBe(true);
  expect(stale(keys.p1)).toBe(true);
  expect(stale(keys.p2)).toBe(true);
});

it('invalidateAfterEdit: чужие карточки и чужие данные не тронуты', async () => {
  const { client, keys, stale } = filled();
  await invalidateAfterEdit(client, 5);
  expect(stale(keys.d6)).toBe(false);
  expect(stale(keys.r6)).toBe(false);
  expect(stale(keys.orders)).toBe(false);
});

it('порядок свойств в объекте фильтров не важен', () => {
  const client = new QueryClient();
  client.setQueryData(productKeys.list({ page: 1, category: 'phones' }), 'A');
  expect(client.getQueryData(productKeys.list({ category: 'phones', page: 1 }))).toBe('A');
  expect(client.getQueryData(productKeys.list({ category: 'phones', page: 2 }))).toBeUndefined();
});

it('id 5 и id "5" — разные записи, а списки и карточки не пересекаются', () => {
  const client = new QueryClient();
  client.setQueryData(productKeys.detail(5), 'число');
  expect(client.getQueryData(productKeys.detail('5'))).toBeUndefined();
  client.setQueryData(productKeys.list({ page: 1 }), 'список');
  expect(client.getQueryCache().findAll({ queryKey: productKeys.lists() }).length).toBe(1);
  expect(client.getQueryCache().findAll({ queryKey: productKeys.details() }).length).toBe(1);
  expect(client.getQueryCache().findAll({ queryKey: productKeys.all }).length).toBe(2);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Ключ — адрес записи в кэше',
        text: 'Кэш TanStack Query — словарь «ключ → данные». Ключ превращается в строку (хэш) с сортировкой свойств объектов, поэтому `{ page: 1, category: "phones" }` и `{ category: "phones", page: 1 }` — один и тот же ключ, а `5` и `"5"` — разные. Массив нужен ещё и для префиксов: ключ `["products"]` — «начало» всех остальных.',
        code: `client.setQueryData(['products', 'detail', 5], data)   // запись
client.getQueryData(['products', 'detail', 5])         // чтение — тот же ключ`,
      },
      {
        title: 'Каждый ключ строится из предыдущего',
        text: '`lists()` берёт `all` и добавляет `"list"`, `list(filters)` берёт `lists()` и добавляет фильтры. Так «родственные» ключи начинаются одинаково, и один префикс захватывает всю ветку. Спред `...` создаёт новый массив, поэтому `productKeys.all` никто не испортит.',
        code: `lists: () => [...productKeys.all, 'list'],
list: (filters) => [...productKeys.lists(), filters],`,
      },
      {
        title: 'Отзывы — внутри карточки',
        text: '`reviews(5)` начинается с `detail(5)`. Поэтому инвалидация `detail(5)` заденет и отзывы товара 5, но не отзывы товара 6: префикс `["products", "detail", 5]` у них другой.',
        code: `reviews: (id) => [...productKeys.detail(id), 'reviews'],`,
      },
      {
        title: 'invalidateQueries — по префиксу',
        text: '`invalidateQueries({ queryKey })` помечает устаревшими все запросы, чей ключ **начинается** с переданного (если не указан `exact: true`). После правки товара нужны две ветки: его карточка и все списки (в списке мог измениться заголовок или цена). Два вызова — в `Promise.all`, чтобы вернуть один промис.',
        code: `Promise.all([
  client.invalidateQueries({ queryKey: productKeys.detail(id) }),
  client.invalidateQueries({ queryKey: productKeys.lists() }),
])`,
      },
    ],
    mistakes: [
      'Писать ключи строками в каждом компоненте: в одном месте `["product", id]`, в другом `["products", id]` — инвалидация после мутации тихо ничего не находит.',
      'Строить `detail` из `lists()`: тогда инвалидация списков заденет карточки и наоборот.',
      'Инвалидировать `productKeys.all` «на всякий случай»: перезапрашивается весь каталог, включая то, что не менялось.',
      'Сделать `all` функцией и мутировать общий массив (`push`): ключи портятся у всех сразу.',
    ],
  },
  hints: [
    'Начни с `lists: () => [...productKeys.all, "list"]` — остальные ключи строятся так же, от предыдущего.',
    '`reviews(id)` — это `detail(id)` плюс одно слово в конце.',
    'Для двух веток — два вызова `client.invalidateQueries({ queryKey })` внутри `Promise.all([...])`.',
  ],
});

export const paginatedCatalog = exercise({
  id: 'tq-practice-paginated-catalog',
  title: 'Каталог со страницами: без «Загрузка…» между страницами',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from '@academy/api';

const CATEGORIES = [['', 'Все'], ['phones', 'Смартфоны'], ['laptops', 'Ноутбуки']];

// Каталог: 6 товаров на странице, фильтр по категории, кнопки «Назад» / «Вперёд», подпись «Страница N из M».
// Требования:
//  1. Ключ запроса содержит и страницу, и категорию: ['products', 'list', { page, category }].
//  2. queryFn передаёт signal в api (отмена устаревшего запроса) и не шлёт пустую категорию.
//  3. При переходе на другую страницу (или категорию) на экране остаётся прошлый список, пока не придёт новый:
//     «Загрузка…» показывается только при самой первой загрузке.
//  4. «Назад» выключена на странице 1. «Вперёд» выключена на последней странице
//     И пока новая страница ещё грузится (иначе можно «перескочить» через страницу).
function Catalog() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');

  const query = {}; // ← useQuery({ … })
  const { data, isPending, isError, isPlaceholderData } = query;

  if (isPending) return <p>Загрузка…</p>;
  if (isError) return <p role="alert">Не удалось загрузить каталог</p>;
  return (
    <div>
      <select
        aria-label="Категория"
        value={category}
        onChange={(e) => {
          setCategory(e.target.value);
          setPage(1);
        }}
      >
        {CATEGORIES.map(([id, title]) => (
          <option key={id} value={id}>{title}</option>
        ))}
      </select>
      <ul>
        {data.items.map((p) => (
          <li key={p.id}>{p.title}</li>
        ))}
      </ul>
      <p>Страница {data.page} из {data.pageCount}</p>
      <button disabled={false} onClick={() => setPage(page - 1)}>Назад</button>
      <button disabled={false} onClick={() => setPage(page + 1)}>Вперёд</button>
    </div>
  );
}

export default function App() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Catalog />
    </QueryClientProvider>
  );
}
`,
  solution: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, keepPreviousData } from '@tanstack/react-query';
import { api } from '@academy/api';

const CATEGORIES = [['', 'Все'], ['phones', 'Смартфоны'], ['laptops', 'Ноутбуки']];

function Catalog() {
  const [page, setPage] = useState(1);
  const [category, setCategory] = useState('');

  const query = useQuery({
    queryKey: ['products', 'list', { page, category }],
    queryFn: ({ signal }) => api.products.list({ page, pageSize: 6, category: category || undefined }, { signal }),
    placeholderData: keepPreviousData,
  });
  const { data, isPending, isError, isPlaceholderData } = query;

  if (isPending) return <p>Загрузка…</p>;
  if (isError) return <p role="alert">Не удалось загрузить каталог</p>;
  return (
    <div>
      <select
        aria-label="Категория"
        value={category}
        onChange={(e) => {
          setCategory(e.target.value);
          setPage(1);
        }}
      >
        {CATEGORIES.map(([id, title]) => (
          <option key={id} value={id}>{title}</option>
        ))}
      </select>
      <ul>
        {data.items.map((p) => (
          <li key={p.id}>{p.title}</li>
        ))}
      </ul>
      <p>Страница {data.page} из {data.pageCount}</p>
      <button disabled={page === 1} onClick={() => setPage(page - 1)}>Назад</button>
      <button disabled={isPlaceholderData || page >= data.pageCount} onClick={() => setPage(page + 1)}>Вперёд</button>
    </div>
  );
}

export default function App() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Catalog />
    </QueryClientProvider>
  );
}
`,
  tests: `
beforeEach(() => {
  api.delay = 80;
});
afterEach(() => waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 3000 }));
const titles = () => screen.getAllByRole('listitem').map((li) => li.textContent);

it('первая загрузка: «Загрузка…», потом 6 товаров', async () => {
  render(<App />);
  expect(screen.getByText('Загрузка…')).toBeInTheDocument();
  await screen.findByText('Страница 1 из 8');
  expect(titles()).toHaveLength(6);
  expect(screen.getByText('Назад')).toBeDisabled();
});

it('при переходе прошлая страница остаётся на экране, «Загрузка…» не мигает', async () => {
  render(<App />);
  await screen.findByText('Страница 1 из 8');
  const first = titles();
  fireEvent.click(screen.getByText('Вперёд'));
  expect(screen.queryByText('Загрузка…')).toBeNull();
  expect(titles()).toEqual(first);
  expect(screen.getByText('Вперёд')).toBeDisabled();
  await screen.findByText('Страница 2 из 8');
  expect(titles()).toHaveLength(6);
  expect(titles()).not.toEqual(first);
  expect(screen.getByText('Вперёд')).not.toBeDisabled();
  expect(screen.getByText('Назад')).not.toBeDisabled();
});

it('запрос уходит со страницей и размером, на каждую страницу — один', async () => {
  render(<App />);
  await screen.findByText('Страница 1 из 8');
  fireEvent.click(screen.getByText('Вперёд'));
  await screen.findByText('Страница 2 из 8');
  const urls = api.log.map((r) => r.url);
  expect(urls).toHaveLength(2);
  expect(urls[0]).toContain('page=1');
  expect(urls[0]).toContain('pageSize=6');
  expect(urls[1]).toContain('page=2');
  expect(urls[0]).not.toContain('category');
});

it('смена категории сбрасывает страницу на первую', async () => {
  render(<App />);
  await screen.findByText('Страница 1 из 8');
  fireEvent.click(screen.getByText('Вперёд'));
  await screen.findByText('Страница 2 из 8');
  fireEvent.change(screen.getByLabelText('Категория'), { target: { value: 'laptops' } });
  expect(screen.queryByText('Загрузка…')).toBeNull();
  await screen.findByText('Страница 1 из 2');
  const last = api.log.at(-1).url;
  expect(last).toContain('category=laptops');
  expect(last).toContain('page=1');
  expect(titles()).toHaveLength(6);
});

it('быстрая смена категории отменяет прошлый запрос', async () => {
  render(<App />);
  await screen.findByText('Страница 1 из 8');
  fireEvent.change(screen.getByLabelText('Категория'), { target: { value: 'laptops' } });
  await new Promise((r) => setTimeout(r, 20));
  fireEvent.change(screen.getByLabelText('Категория'), { target: { value: 'phones' } });
  await screen.findByText('Страница 1 из 2');
  expect(api.log.filter((r) => r.status === -1)).toHaveLength(1);
  expect(api.log.find((r) => r.status === -1).url).toContain('laptops');
});

it('на последней странице «Вперёд» выключена', async () => {
  render(<App />);
  await screen.findByText('Страница 1 из 8');
  fireEvent.change(screen.getByLabelText('Категория'), { target: { value: 'phones' } });
  await screen.findByText('Страница 1 из 2');
  fireEvent.click(screen.getByText('Вперёд'));
  await screen.findByText('Страница 2 из 2');
  expect(titles()).toHaveLength(2);
  expect(screen.getByText('Вперёд')).toBeDisabled();
});

it('возврат на страницу, которую уже видели, показывает её сразу', async () => {
  render(<App />);
  await screen.findByText('Страница 1 из 8');
  const first = titles();
  fireEvent.click(screen.getByText('Вперёд'));
  await screen.findByText('Страница 2 из 8');
  fireEvent.click(screen.getByText('Назад'));
  expect(screen.getByText('Страница 1 из 8')).toBeInTheDocument();
  expect(titles()).toEqual(first);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Всё, от чего зависят данные, — в ключе',
        text: 'Запрос зависит от страницы и категории, поэтому оба значения лежат в `queryKey`. Сменился ключ — это другая запись кэша: хук отдаёт её данные (или `undefined`, если записи нет) и запускает загрузку.',
        code: `queryKey: ['products', 'list', { page, category }]`,
      },
      {
        title: 'Без placeholderData страница «мигает»',
        text: 'Для нового ключа данных ещё нет: `status` снова `pending`, и компонент рисует «Загрузка…» вместо списка. Пользователь видит пустоту между страницами. `placeholderData: keepPreviousData` говорит: пока данных для нового ключа нет, показывай данные прошлого запроса.',
        code: `placeholderData: keepPreviousData,   // import { keepPreviousData } from '@tanstack/react-query'`,
      },
      {
        title: 'isPlaceholderData — «это не те данные»',
        text: 'Пока на экране прошлая страница, `isPlaceholderData` равно `true`, а `data.page` ещё старый. Кнопку «Вперёд» на это время выключаем: иначе быстрый двойной клик перескочит страницу.',
        code: `disabled={isPlaceholderData || page >= data.pageCount}`,
      },
      {
        title: 'signal и пустая категория',
        text: '`queryFn` получает `{ signal }`; передав его в `api`, мы даём библиотеке отменять запрос, когда он стал не нужен. Пустую категорию превращаем в `undefined`, тогда в адрес она не попадает.',
        code: `queryFn: ({ signal }) => api.products.list({ page, pageSize: 6, category: category || undefined }, { signal })`,
      },
    ],
    mistakes: [
      'Ключ `["products"]` без страницы: на всех страницах один и тот же список (разбор — в 🐞 ниже).',
      'Дублировать страницу в `useState` и в запросе по-разному: например, сбрасывать `page` в эффекте после смены категории — между ними один рендер идёт с новой категорией и старой страницей.',
      'Проверять `isLoading` вместо `isPending` и `isPlaceholderData`: `isLoading` — «первая загрузка идёт сейчас», про плейсхолдер он ничего не знает.',
      'Не выключить «Вперёд» на время плейсхолдера: пользователь листает вслепую.',
    ],
  },
  hints: [
    '`useQuery({ queryKey: [...], queryFn: ({ signal }) => api.products.list({...}, { signal }) })`. Страница и категория — в ключе.',
    'Чтобы прошлый список не исчезал: `placeholderData: keepPreviousData` (импорт из `@tanstack/react-query`).',
    'У кнопки «Вперёд» два условия: `isPlaceholderData` и `page >= data.pageCount`.',
  ],
});

export const infiniteReviews = exercise({
  id: 'tq-practice-infinite-reviews',
  title: 'Лента отзывов: «Показать ещё» на useInfiniteQuery',
  level: 'S',
  env: 'react',
  starter: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@academy/api';

// api.reviews.list({ productId, cursor, limit }) → { items: [{ id, author, text }], nextCursor }.
// cursor — «с какого отзыва читать» (первая страница — 0); nextCursor — число или null, если страниц больше нет.
// Требования:
//  1. Страницы по 4 отзыва, первая — cursor 0; следующая страница — cursor из nextCursor прошлой.
//  2. Ключ запроса зависит от productId (у каждого товара своя лента).
//  3. Показать все загруженные отзывы подряд: <li>#id автор: текст</li>.
//  4. Кнопка «Показать ещё» есть, пока страницы остались; пока грузится следующая — текст «Загружаем…»
//     и кнопка выключена (чтобы второй клик не отменил первый запрос); когда страниц нет — кнопки нет.
function Reviews({ productId }) {
  const query = {}; // ← useInfiniteQuery({ … })
  const { data, isPending, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  if (isPending) return <p>Загрузка…</p>;
  if (isError) return <p role="alert">Не удалось загрузить отзывы</p>;

  const reviews = []; // ← все отзывы всех страниц по порядку
  return (
    <div>
      <ul>
        {reviews.map((r) => (
          <li key={r.id}>#{r.id} {r.author}: {r.text}</li>
        ))}
      </ul>
      <button onClick={() => fetchNextPage()}>Показать ещё</button>
    </div>
  );
}

export default function App({ productId = 1 }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Reviews productId={productId} />
    </QueryClientProvider>
  );
}
`,
  solution: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@academy/api';

function Reviews({ productId }) {
  const query = useInfiniteQuery({
    queryKey: ['reviews', productId],
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.reviews.list({ productId, cursor: pageParam, limit: 4 }, { signal }),
    getNextPageParam: (lastPage) => lastPage.nextCursor,
  });
  const { data, isPending, isError, hasNextPage, isFetchingNextPage, fetchNextPage } = query;

  if (isPending) return <p>Загрузка…</p>;
  if (isError) return <p role="alert">Не удалось загрузить отзывы</p>;

  const reviews = data.pages.flatMap((page) => page.items);
  return (
    <div>
      <ul>
        {reviews.map((r) => (
          <li key={r.id}>#{r.id} {r.author}: {r.text}</li>
        ))}
      </ul>
      {hasNextPage && (
        <button disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>
          {isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </button>
      )}
    </div>
  );
}

export default function App({ productId = 1 }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Reviews productId={productId} />
    </QueryClientProvider>
  );
}
`,
  tests: `
beforeEach(() => {
  api.delay = 60;
});
afterEach(() => waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 3000 }));
const ids = () => screen.getAllByRole('listitem').map((li) => Number(li.textContent.match(/^#(\\d+) /)[1]));

it('первая страница — 4 отзыва и кнопка «Показать ещё»', async () => {
  render(<App />);
  expect(screen.getByText('Загрузка…')).toBeInTheDocument();
  await screen.findByText('Показать ещё');
  expect(ids()).toEqual([1, 7, 13, 19]);
});

it('«Показать ещё» дописывает страницу, старые отзывы остаются', async () => {
  render(<App />);
  await screen.findByText('Показать ещё');
  expect(ids()).toEqual([1, 7, 13, 19]);
  fireEvent.click(screen.getByText('Показать ещё'));
  expect(await screen.findByText('Загружаем…')).toBeDisabled();
  expect(ids()).toEqual([1, 7, 13, 19]);
  await waitFor(() => expect(ids()).toHaveLength(8));
  expect(ids()).toEqual([1, 7, 13, 19, 25, 31, 37, 43]);
});

it('на последней странице кнопки нет, дублей нет, порядок сохранён', async () => {
  render(<App />);
  await screen.findByText('Показать ещё');
  expect(ids()).toEqual([1, 7, 13, 19]);
  fireEvent.click(screen.getByText('Показать ещё'));
  await waitFor(() => expect(ids()).toHaveLength(8));
  fireEvent.click(await screen.findByText('Показать ещё'));
  await waitFor(() => expect(ids()).toHaveLength(10));
  expect(ids()).toEqual([1, 7, 13, 19, 25, 31, 37, 43, 49, 55]);
  expect(screen.queryByRole('button')).toBeNull();
});

it('запросы идут с курсорами 0, 4, 8 и размером страницы 4', async () => {
  render(<App />);
  await screen.findByText('Показать ещё');
  expect(ids()).toEqual([1, 7, 13, 19]);
  fireEvent.click(screen.getByText('Показать ещё'));
  await waitFor(() => expect(ids()).toHaveLength(8));
  fireEvent.click(await screen.findByText('Показать ещё'));
  await waitFor(() => expect(ids()).toHaveLength(10));
  const urls = api.log.map((r) => r.url);
  expect(urls).toHaveLength(3);
  expect(urls[0]).toContain('cursor=0');
  expect(urls[1]).toContain('cursor=4');
  expect(urls[2]).toContain('cursor=8');
  expect(urls.every((u) => u.includes('limit=4') && u.includes('productId=1'))).toBe(true);
});

it('двойной клик не шлёт второй запрос', async () => {
  render(<App />);
  await screen.findByText('Показать ещё');
  expect(ids()).toEqual([1, 7, 13, 19]);
  fireEvent.click(screen.getByText('Показать ещё'));
  fireEvent.click(await screen.findByText('Загружаем…'));
  await waitFor(() => expect(ids()).toHaveLength(8));
  expect(api.log.filter((r) => r.url.includes('cursor=4'))).toHaveLength(1);
});

it('у другого товара — своя лента', async () => {
  const { rerender } = render(<App productId={1} />);
  await screen.findByText('Показать ещё');
  expect(ids()).toEqual([1, 7, 13, 19]);
  rerender(<App productId={2} />);
  await waitFor(() => expect(ids()[0]).toBe(2));
  expect(ids()).toEqual([2, 8, 14, 20]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Как устроена бесконечная запись',
        text: '`useInfiniteQuery` хранит под одним ключом объект `{ pages, pageParams }`: массив страниц (каждая — ответ сервера) и массив параметров, которыми эти страницы загружены. Здесь после трёх запросов будет `pageParams: [0, 4, 8]`, а `pages` — три ответа по 4, 4 и 2 отзыва.',
        code: `data = { pages: [{ items: [4], nextCursor: 4 }, { items: [4], nextCursor: 8 }, { items: [2], nextCursor: null }],
         pageParams: [0, 4, 8] }`,
      },
      {
        title: 'initialPageParam и queryFn',
        text: 'Первая страница грузится с `initialPageParam` (обязателен в версии 5): для нас это курсор `0`. `queryFn` получает `pageParam` — параметр загружаемой страницы — и `signal` для отмены.',
        code: `initialPageParam: 0,
queryFn: ({ pageParam, signal }) => api.reviews.list({ productId, cursor: pageParam, limit: 4 }, { signal }),`,
      },
      {
        title: 'getNextPageParam решает, есть ли дальше',
        text: 'Функция получает последнюю загруженную страницу и возвращает параметр следующей. Вернула `undefined` или `null` — страниц больше нет: `hasNextPage` станет `false` (библиотека проверяет «параметр не равен null и не undefined»). Сервер отдаёт `nextCursor: null` на последней странице — то, что нужно, возвращаем как есть.',
        code: `getNextPageParam: (lastPage) => lastPage.nextCursor,   // число — есть следующая, null — конец`,
      },
      {
        title: 'Склеить страницы и защититься от двойного клика',
        text: '`data.pages.flatMap((page) => page.items)` собирает ленту. Пока идёт `isFetchingNextPage`, кнопку выключаем: по умолчанию `fetchNextPage` при повторном вызове отменяет идущий запрос и начинает заново, то есть двойной клик даёт два запроса.',
        code: `const reviews = data.pages.flatMap((page) => page.items);
<button disabled={isFetchingNextPage} onClick={() => fetchNextPage()}>`,
      },
    ],
    mistakes: [
      'Забыть `initialPageParam` — в версии 5 это ошибка (в 4 его не было, `pageParam` начинался с `undefined`).',
      'Писать в `getNextPageParam` проверку `if (!cursor)`: число `0` — настоящий параметр (первая страница), а «ложным» оно считается. Сравнивай с `null` / `undefined` явно.',
      'Ключ без `productId`: у второго товара покажется лента первого.',
      'Копировать отзывы из `data` в собственный `useState` «для удобства»: данные расходятся с кэшем при каждом обновлении.',
    ],
  },
  hints: [
    '`useInfiniteQuery({ queryKey, initialPageParam, queryFn, getNextPageParam })` — четыре обязательных поля.',
    '`getNextPageParam: (lastPage) => lastPage.nextCursor` — число значит «есть ещё страница», `null` или `undefined` — «конец».',
    'Все отзывы: `data.pages.flatMap((page) => page.items)`. Кнопка: `{hasNextPage && <button disabled={isFetchingNextPage} …>}`.',
  ],
});

export const optimisticFavorite = exercise({
  id: 'tq-practice-optimistic-favorite',
  title: '🔧 «В избранное» оптимистично: мгновенно, с откатом и перепроверкой',
  level: 'S',
  env: 'react',
  starter: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@academy/api';

// Кнопка «В избранное» на карточке товара. Ключ карточки в кэше — ['product', id].
// Требования к мутации:
//  1. Значок меняется сразу, не дожидаясь сервера (оптимистично): ☆ В избранное → ★ В избранном.
//  2. Перед правкой кэша отменить запросы этой карточки «в полёте» (иначе старый ответ затрёт правку).
//  3. Ошибка сервера → значок возвращается на прежний, под кнопкой <p role="alert">Не удалось сохранить</p>.
//  4. В любом исходе (успех или ошибка) карточку перезапросить: сервер — источник правды.
function FavoriteButton({ id }) {
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['product', id],
    queryFn: ({ signal }) => api.products.get(id, { signal }),
  });

  const mutation = useMutation({
    mutationFn: (favorite) => api.products.toggleFavorite(id, favorite),
    // ← onMutate, onError, onSettled
  });

  if (!data) return <p>Загрузка…</p>;
  return (
    <div>
      <button onClick={() => mutation.mutate(!data.favorite)}>
        {data.favorite ? '★ В избранном' : '☆ В избранное'}
      </button>
      {mutation.isError && <p role="alert">Не удалось сохранить</p>}
    </div>
  );
}

export default function App({ client: external }) {
  const [client] = useState(() => external ?? new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <FavoriteButton id={1} />
    </QueryClientProvider>
  );
}
`,
  solution: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@academy/api';

function FavoriteButton({ id }) {
  const queryClient = useQueryClient();
  const key = ['product', id];
  const { data } = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => api.products.get(id, { signal }),
  });

  const mutation = useMutation({
    mutationFn: (favorite) => api.products.toggleFavorite(id, favorite),
    onMutate: async (favorite) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData(key);
      queryClient.setQueryData(key, (old) => ({ ...old, favorite }));
      return { previous };
    },
    onError: (error, favorite, context) => {
      queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: key }),
  });

  if (!data) return <p>Загрузка…</p>;
  return (
    <div>
      <button onClick={() => mutation.mutate(!data.favorite)}>
        {data.favorite ? '★ В избранном' : '☆ В избранное'}
      </button>
      {mutation.isError && <p role="alert">Не удалось сохранить</p>}
    </div>
  );
}

export default function App({ client: external }) {
  const [client] = useState(() => external ?? new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <FavoriteButton id={1} />
    </QueryClientProvider>
  );
}
`,
  tests: `
beforeEach(() => {
  api.delay = 150;
});
afterEach(() => waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 3000 }));
const button = () => screen.getByRole('button');
const gets = () => api.log.filter((r) => r.method === 'GET' && r.status === 200).length;
const posts = () => api.log.filter((r) => r.method === 'POST').length;

it('кнопка показывает текущее состояние товара', async () => {
  render(<App />);
  expect(screen.getByText('Загрузка…')).toBeInTheDocument();
  await screen.findByText('☆ В избранное');
});

it('значок меняется сразу, раньше ответа сервера', async () => {
  render(<App />);
  await screen.findByText('☆ В избранное');
  fireEvent.click(button());
  await waitFor(() => expect(button()).toHaveTextContent('★ В избранном'), { timeout: 60 });
  expect(screen.queryByRole('alert')).toBeNull();
});

it('после ответа: значок остался, сервер запомнил, карточка перезапрошена', async () => {
  render(<App />);
  await screen.findByText('☆ В избранное');
  fireEvent.click(button());
  await waitFor(() => expect(button()).toHaveTextContent('★ В избранном'), { timeout: 60 });
  await waitFor(() => expect(gets()).toBe(2), { timeout: 2000 });
  expect(button()).toHaveTextContent('★ В избранном');
  expect(posts()).toBe(1);
  expect((await api.products.get(1)).favorite).toBe(true);
});

it('ошибка сервера: сначала оптимистично, потом откат и сообщение', async () => {
  render(<App />);
  await screen.findByText('☆ В избранное');
  api.failNext(1, 500);
  fireEvent.click(button());
  await waitFor(() => expect(button()).toHaveTextContent('★ В избранном'), { timeout: 60 });
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось сохранить');
  expect(button()).toHaveTextContent('☆ В избранное');
  expect((await api.products.get(1)).favorite).toBe(false);
});

it('сервер недоступен совсем: откат работает без помощи перезапроса', async () => {
  render(<App />);
  await screen.findByText('☆ В избранное');
  api.failNext(2, 500); // упадёт и сама мутация, и перезапрос карточки после неё
  fireEvent.click(button());
  await waitFor(() => expect(button()).toHaveTextContent('★ В избранном'), { timeout: 60 });
  expect(await screen.findByRole('alert')).toHaveTextContent('Не удалось сохранить');
  expect(button()).toHaveTextContent('☆ В избранное');
});

it('после ошибки карточка всё равно перезапрашивается', async () => {
  render(<App />);
  await screen.findByText('☆ В избранное');
  api.failNext(1, 500);
  fireEvent.click(button());
  await waitFor(() => expect(button()).toHaveTextContent('★ В избранном'), { timeout: 60 });
  await screen.findByRole('alert');
  await waitFor(() => expect(gets()).toBe(2), { timeout: 2000 });
});

it('запрос «в полёте» отменяется, чтобы старый ответ не затёр правку', async () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<App client={client} />);
  await screen.findByText('☆ В избранное');
  client.refetchQueries({ queryKey: ['product', 1] });
  await new Promise((r) => setTimeout(r, 20));
  fireEvent.click(button());
  await waitFor(() => expect(button()).toHaveTextContent('★ В избранном'), { timeout: 60 });
  await waitFor(() => expect(gets()).toBe(2), { timeout: 2000 });
  expect(api.log.filter((r) => r.method === 'GET' && r.status === -1)).toHaveLength(1);
  expect(button()).toHaveTextContent('★ В избранном');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея оптимистичного обновления',
        text: 'Сервер почти всегда отвечает «ок», поэтому ждать его перед сменой значка — лишняя задержка. Меняем кэш сразу, а если сервер всё-таки откажет — возвращаем как было. Пользователь видит мгновенный отклик, а в редком случае ошибки — откат и сообщение.',
      },
      {
        title: 'onMutate: отменить, запомнить, записать',
        text: 'Колбэк `onMutate` вызывается до отправки мутации. Сначала `cancelQueries` — иначе запрос карточки, начатый раньше, придёт позже и перезапишет нашу правку старыми данными. Потом снимок `previous` и `setQueryData` с новым значением. Возвращённый объект `{ previous }` библиотека передаст дальше как `context`.',
        code: `onMutate: async (favorite) => {
  await queryClient.cancelQueries({ queryKey: key });
  const previous = queryClient.getQueryData(key);
  queryClient.setQueryData(key, (old) => ({ ...old, favorite }));
  return { previous };
},`,
      },
      {
        title: 'onError: откат по снимку',
        text: 'Третьим аргументом `onError` приходит тот самый `context`. Кладём `context.previous` обратно в кэш. Благодаря неизменяемости снимок — просто ссылка на старый объект, копировать ничего не нужно.',
        code: `onError: (error, favorite, context) => {
  queryClient.setQueryData(key, context.previous);
},`,
      },
      {
        title: 'onSettled: сервер — источник правды',
        text: '`onSettled` выполняется и после успеха, и после ошибки. Перезапрос карточки гарантирует, что экран совпадает с сервером, даже если оптимистичная догадка была неточной (например, ответ сервера изменил другие поля).',
        code: `onSettled: () => queryClient.invalidateQueries({ queryKey: key }),`,
      },
    ],
    mistakes: [
      'Не вызвать `cancelQueries`: ответ запроса, начатого до клика, перезапишет правку, значок «моргнёт» назад и снова вперёд.',
      'Не сохранить `previous` и откатывать «обратным действием» (`!favorite`): при двух быстрых кликах откат разрушит чужую правку.',
      'Инвалидировать только в `onSuccess`: после ошибки экран остаётся «догадкой» без проверки.',
      'Мутировать объект из кэша (`old.favorite = favorite`): ссылка та же, подписчики не узнают об изменении.',
    ],
  },
  hints: [
    '`onMutate: async (favorite) => { … return { previous }; }` — внутри: `cancelQueries`, `getQueryData`, `setQueryData`.',
    '`onError: (error, favorite, context) => …` — третий аргумент содержит то, что вернул `onMutate`.',
    '`onSettled: () => queryClient.invalidateQueries({ queryKey: key })` — и после успеха, и после ошибки.',
  ],
});

export const queryKeyBug = exercise({
  id: 'tq-practice-query-key-bug',
  title: 'Фильтр не работает: «показываются старые товары»',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from '@academy/api';

// Баг из тикета: «в каталоге выбираю "Смартфоны" — список не меняется, остаются все товары.
// Если обновить страницу с выбранным фильтром — показывает правильно».
function Products() {
  const [category, setCategory] = useState('');
  const { data, isPending } = useQuery({
    queryKey: ['products'],
    queryFn: () => api.products.list({ category: category || undefined, pageSize: 6 }),
  });

  return (
    <div>
      <select aria-label="Категория" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">Все</option>
        <option value="phones">Смартфоны</option>
        <option value="laptops">Ноутбуки</option>
      </select>
      {isPending ? (
        <p>Загрузка…</p>
      ) : (
        <ul>
          {data.items.map((p) => (
            <li key={p.id}>{p.title} · {p.category}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function App() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Products />
    </QueryClientProvider>
  );
}
`,
  solution: `
import { useState } from 'react';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { api } from '@academy/api';

function Products() {
  const [category, setCategory] = useState('');
  const { data, isPending } = useQuery({
    queryKey: ['products', { category }],
    queryFn: ({ signal }) => api.products.list({ category: category || undefined, pageSize: 6 }, { signal }),
  });

  return (
    <div>
      <select aria-label="Категория" value={category} onChange={(e) => setCategory(e.target.value)}>
        <option value="">Все</option>
        <option value="phones">Смартфоны</option>
        <option value="laptops">Ноутбуки</option>
      </select>
      {isPending ? (
        <p>Загрузка…</p>
      ) : (
        <ul>
          {data.items.map((p) => (
            <li key={p.id}>{p.title} · {p.category}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default function App() {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));
  return (
    <QueryClientProvider client={client}>
      <Products />
    </QueryClientProvider>
  );
}
`,
  tests: `
beforeEach(() => {
  api.delay = 60;
});
afterEach(() => waitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true), { timeout: 3000 }));
const rows = () => screen.getAllByRole('listitem').map((li) => li.textContent);
const pick = (value) => fireEvent.change(screen.getByLabelText('Категория'), { target: { value } });

it('при открытии показаны товары разных категорий', async () => {
  render(<App />);
  await screen.findAllByRole('listitem');
  expect(rows()).toHaveLength(6);
  expect(rows().every((r) => r.endsWith('phones'))).toBe(true); // первые 6 товаров каталога — смартфоны
});

it('выбор категории меняет список', async () => {
  render(<App />);
  await screen.findAllByRole('listitem');
  pick('laptops');
  await waitFor(() => expect(rows().every((r) => r.endsWith('laptops'))).toBe(true));
  expect(rows()).toHaveLength(6);
});

it('каждая категория — отдельный запрос, повторный выбор берёт кэш', async () => {
  render(<App />);
  await screen.findAllByRole('listitem');
  pick('laptops');
  await waitFor(() => expect(rows().every((r) => r.endsWith('laptops'))).toBe(true));
  pick('');
  expect(screen.queryByText('Загрузка…')).toBeNull();
  await waitFor(() => expect(rows().every((r) => r.endsWith('phones'))).toBe(true));
  expect(api.log.map((r) => r.url).filter((u) => u.includes('laptops'))).toHaveLength(1);
});

it('запрос по смене фильтра уходит с нужной категорией', async () => {
  render(<App />);
  await screen.findAllByRole('listitem');
  pick('phones');
  await waitFor(() => expect(api.log.length).toBe(2));
  expect(api.log[1].url).toContain('category=phones');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что видно в симптоме',
        text: '«После обновления страницы правильно, при смене фильтра — нет» — классический признак ключа без зависимости. Состояние `category` менялось, компонент перерисовывался, но запись кэша осталась той же: `["products"]`. Для библиотеки ничего не изменилось, перезапрашивать нечего.',
      },
      {
        title: 'queryFn «видит» category, а ключ — нет',
        text: '`queryFn` — замыкание: она читает `category` из текущего рендера. Но библиотека вызывает её только когда решает загрузить данные, а решает она по ключу. Первый запрос ушёл с пустой категорией и лёг под ключ `["products"]`; на смену категории ключ не реагирует.',
        code: `queryKey: ['products'],                                   // ← нет category
queryFn: () => api.products.list({ category: category || undefined })`,
      },
      {
        title: 'Правило',
        text: 'Всё, что читает `queryFn` из окружения (состояние, пропсы, параметры маршрута), должно быть в `queryKey`. Это как массив зависимостей `useEffect`, только без возможности «забыть» — забытое тихо возвращает чужие данные. Для этого есть ESLint-правило `exhaustive-deps` из `@tanstack/eslint-plugin-query`.',
        code: `queryKey: ['products', { category }],`,
      },
      {
        title: 'Бонус: кэш по каждому значению',
        text: 'Теперь у каждой категории своя запись. Вернулись к «Все» — данные берутся из кэша мгновенно, а в фоне идёт перепроверка (так как `staleTime` по умолчанию 0). Лишних запросов на повторный выбор уже просмотренной категории нет.',
      },
    ],
    mistakes: [
      'Лечить баг `refetch()` в эффекте по `category`: получается ручной кэш поверх библиотеки, а старый ключ продолжает отдавать чужие данные.',
      'Класть в ключ весь объект состояния целиком: любое лишнее поле (открыта ли панель) порождает новую запись и запрос.',
      'Класть в ключ только часть зависимостей: например, страницу, но не категорию.',
      'Ставить `staleTime: 0` или `refetchOnMount` «чтобы обновлялось»: ключ остаётся неверным, симптом лишь прячется.',
    ],
  },
  hints: [
    'Что читает `queryFn` из окружения? `category`. Где она в `queryKey`?',
    'Ключ — «адрес» данных: `["products", { category }]`.',
  ],
});

export const statusQuiz = quiz({
  id: 'tq-practice-status-quiz',
  level: 'M',
  question: 'Запрос выключен (`enabled: false`), в кэше для этого ключа ничего нет. Какие утверждения о результате `useQuery` верны в версии 5?',
  code: `const q = useQuery({ queryKey: ['product', id], queryFn: () => api.products.get(id), enabled: false });`,
  options: [
    { text: '`q.status === "pending"`', correct: true, explain: '`status` описывает данные: данных нет, значит `pending`. Запрос не идёт, но данных от этого не прибавилось.' },
    { text: '`q.fetchStatus === "idle"`', correct: true, explain: '`fetchStatus` описывает сам запрос: он сейчас не выполняется и не ждёт сети — `idle`.' },
    { text: '`q.isPending === true`', correct: true, explain: '`isPending` — это `status === "pending"`: «данных пока нет».' },
    { text: '`q.isLoading === false`', correct: true, explain: '`isLoading` — это `isPending && isFetching`: «данных нет и запрос идёт прямо сейчас». Запроса нет, поэтому `false` — и экран «Загрузка…» по `isLoading` не покажется.' },
    { text: '`q.isFetching === true`', explain: 'Запрос не выполняется (`enabled: false`), `isFetching` — `false`.' },
    { text: '`q.data === null`', explain: 'Данных нет, поэтому `data` — `undefined`, а не `null`.' },
    { text: '`q.status === "success"`', explain: '`success` — это когда данные получены. Их нет.' },
  ],
});

export const shopDemo = playground({
  id: 'tq-practice-shop-demo',
  env: 'react',
  title: 'Каталог целиком: страницы, избранное, карточка, отзывы и окно в кэш',
  code: `
import { useEffect, useState, useSyncExternalStore } from 'react';
import {
  QueryClient, QueryClientProvider, useQuery, useInfiniteQuery, useMutation, useQueryClient,
  useIsFetching, keepPreviousData, queryOptions,
} from '@tanstack/react-query';
import { api } from '@academy/api';

// ── features/catalog/keys.js — фабрика ключей и queryOptions ──────────────────────────
const keys = {
  all: ['products'],
  lists: () => [...keys.all, 'list'],
  list: (filters) => [...keys.lists(), filters],
  detail: (id) => [...keys.all, 'detail', id],
  reviews: (id) => [...keys.detail(id), 'reviews'],
};
const listOptions = (filters) =>
  queryOptions({
    queryKey: keys.list(filters),
    queryFn: ({ signal }) => api.products.list({ ...filters, pageSize: 5 }, { signal }),
    placeholderData: keepPreviousData,        // при смене страницы прошлая остаётся на экране
  });
const productOptions = (id) =>
  queryOptions({
    queryKey: keys.detail(id),
    queryFn: ({ signal }) => api.products.get(id, { signal }),
    staleTime: 30000,                          // карточка свежа полминуты: повторное открытие без запроса
  });

// ── features/catalog/favorite.js — оптимистичная мутация, пишет и в списки, и в карточку ──
function useToggleFavorite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, favorite }) => api.products.toggleFavorite(id, favorite),
    onMutate: async ({ id, favorite }) => {
      await qc.cancelQueries({ queryKey: keys.all });
      const lists = qc.getQueriesData({ queryKey: keys.lists() });   // снимок всех кэшированных страниц
      const detail = qc.getQueryData(keys.detail(id));
      qc.setQueriesData({ queryKey: keys.lists() }, (old) =>
        old && { ...old, items: old.items.map((p) => (p.id === id ? { ...p, favorite } : p)) });
      qc.setQueryData(keys.detail(id), (old) => old && { ...old, favorite });
      return { lists, detail };
    },
    onError: (error, { id }, ctx) => {
      for (const [key, data] of ctx.lists) qc.setQueryData(key, data);
      qc.setQueryData(keys.detail(id), ctx.detail);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.all }),
  });
}

// ── features/catalog/ui/ProductList.jsx ───────────────────────────────────────────────
const CATEGORIES = [['', 'Все'], ['phones', 'Смартфоны'], ['laptops', 'Ноутбуки'], ['audio', 'Аудио']];

function ProductList({ filters, setFilters, selected, onOpen }) {
  const qc = useQueryClient();
  const { data, status, fetchStatus, isPlaceholderData, error } = useQuery(listOptions(filters));
  const toggle = useToggleFavorite();

  if (status === 'pending') return <p>Загрузка каталога…</p>;
  if (status === 'error') return <p style={{ color: '#c33' }}>Ошибка: {error.message}</p>;
  return (
    <div>
      <p style={{ margin: '4px 0', fontSize: 12, color: '#667' }}>
        status: <b>{status}</b> · fetchStatus: <b>{fetchStatus}</b> · placeholder: <b>{String(isPlaceholderData)}</b>
      </p>
      <ul style={{ listStyle: 'none', padding: 0, margin: 0, opacity: isPlaceholderData ? 0.5 : 1 }}>
        {data.items.map((p) => (
          <li
            key={p.id}
            onMouseEnter={() => qc.prefetchQuery(productOptions(p.id))}   // карточка грузится до клика
            style={{ display: 'flex', gap: 6, padding: '3px 0', background: p.id === selected ? '#eef' : 'none' }}
          >
            <button onClick={() => toggle.mutate({ id: p.id, favorite: !p.favorite })} aria-label="избранное">
              {p.favorite ? '★' : '☆'}
            </button>
            <a href="#" onClick={(e) => { e.preventDefault(); onOpen(p.id); }}>{p.title}</a>
            <span style={{ color: '#889' }}>{p.price} ₽</span>
          </li>
        ))}
      </ul>
      <button disabled={filters.page === 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>←</button>
      {' '}{data.page} / {data.pageCount}{' '}
      <button
        disabled={isPlaceholderData || filters.page >= data.pageCount}
        onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
      >→</button>
      {toggle.isError && <p style={{ color: '#c33' }}>Не удалось сохранить: значок вернулся</p>}
    </div>
  );
}

// ── features/catalog/ui/ProductDetail.jsx — зависимые запросы и бесконечная лента ────────
function ProductDetail({ id }) {
  const product = useQuery(productOptions(id));
  const reviews = useInfiniteQuery({
    queryKey: keys.reviews(id),
    enabled: product.isSuccess,                 // отзывы грузим, когда карточка уже есть
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => api.reviews.list({ productId: id, cursor: pageParam, limit: 3 }, { signal }),
    getNextPageParam: (last) => last.nextCursor,
  });

  if (product.isPending) return <p>Загрузка карточки…</p>;
  if (product.isError) return <p style={{ color: '#c33' }}>Ошибка: {product.error.message}</p>;
  const list = reviews.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div>
      <h4 style={{ margin: '4px 0' }}>{product.data.title} {product.data.favorite ? '★' : '☆'}</h4>
      <p style={{ margin: 0 }}>{product.data.description}</p>
      <p style={{ color: '#667' }}>
        Отзывы {product.isFetching ? '(карточка обновляется…)' : ''}
      </p>
      {reviews.isPending && <p>Загрузка отзывов…</p>}
      {reviews.isSuccess && list.length === 0 && <p>Отзывов пока нет (они есть у товаров 1–6)</p>}
      <ul style={{ paddingLeft: 16, margin: 0 }}>
        {list.map((r) => <li key={r.id}>{r.author}: {r.text}</li>)}
      </ul>
      {reviews.hasNextPage && (
        <button disabled={reviews.isFetchingNextPage} onClick={() => reviews.fetchNextPage()}>
          {reviews.isFetchingNextPage ? 'Загружаем…' : 'Показать ещё'}
        </button>
      )}
    </div>
  );
}

// ── окно в кэш и журнал запросов (для обучения, в проекте это DevTools) ───────────────
function useNow(ms) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), ms); return () => clearInterval(t); }, [ms]);
}
function CacheInspector() {
  const qc = useQueryClient();
  const cache = qc.getQueryCache();
  useNow(500);
  const snapshot = useSyncExternalStore(
    (cb) => cache.subscribe(cb),
    () => JSON.stringify(cache.getAll().map((q) => [
      JSON.stringify(q.queryKey),
      q.state.fetchStatus === 'fetching' ? 'грузится' : q.getObserversCount() === 0 ? 'неактивна' : q.isStale() ? 'устарела' : 'свежа',
    ])),
  );
  return (
    <div style={{ fontSize: 12 }}>
      <b>Кэш ({JSON.parse(snapshot).length})</b>
      <ul style={{ margin: 0, paddingLeft: 14, maxHeight: 120, overflow: 'auto' }}>
        {JSON.parse(snapshot).map(([key, state]) => <li key={key}><code>{key}</code> — {state}</li>)}
      </ul>
    </div>
  );
}
function RequestLog() {
  useNow(300);
  return (
    <div style={{ fontSize: 12 }}>
      <b>Журнал запросов</b>
      <ul style={{ margin: 0, paddingLeft: 14, maxHeight: 120, overflow: 'auto' }}>
        {api.log.slice(-8).reverse().map((r, i) => (
          <li key={i}>{r.method} {r.url} — {r.end === -1 ? 'идёт…' : r.status === -1 ? 'отменён' : r.status}</li>
        ))}
      </ul>
    </div>
  );
}

// ── app/providers.jsx и экран ──────────────────────────────────────────────────────────
const client = new QueryClient({ defaultOptions: { queries: { staleTime: 10000, retry: false } } });

function Shop() {
  const [filters, setFilters] = useState({ page: 1, category: '' });
  const [selected, setSelected] = useState(null);
  const fetching = useIsFetching();
  return (
    <div style={{ padding: 8, fontFamily: 'system-ui, sans-serif', fontSize: 14 }}>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
        <select
          aria-label="Категория"
          value={filters.category}
          onChange={(e) => setFilters({ page: 1, category: e.target.value })}
        >
          {CATEGORIES.map(([id, title]) => <option key={id} value={id}>{title}</option>)}
        </select>
        <button onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>
        <label>
          задержка{' '}
          <select defaultValue={String(api.delay)} onChange={(e) => { api.delay = Number(e.target.value); }}>
            <option value="0">0</option><option value="300">300</option><option value="1000">1000 мс</option>
          </select>
        </label>
        <span style={{ color: '#667' }}>запросов в полёте: {fetching}</span>
      </div>
      <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
        <div style={{ flex: 1 }}>
          <ProductList filters={filters} setFilters={setFilters} selected={selected} onOpen={setSelected} />
        </div>
        <div style={{ flex: 1 }}>
          {selected ? <ProductDetail id={selected} /> : <p style={{ color: '#889' }}>Нажми на товар: откроется карточка и отзывы.</p>}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 16, marginTop: 8 }}>
        <div style={{ flex: 1 }}><CacheInspector /></div>
        <div style={{ flex: 1 }}><RequestLog /></div>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={client}>
      <Shop />
    </QueryClientProvider>
  );
}
`,
});
