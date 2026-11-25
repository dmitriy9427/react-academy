import { exercise, playground, quiz } from '../../src/data/types';

// Практикум по React Router 8.5 (режим data, env 'react'): админка магазина — loader, action, fetcher, защита маршрута,
// хлебные крошки. Данные — из `@academy/api`; история — в памяти (`createMemoryRouter`), адресная строка — `AddressBar`.

const RR_IMPORTS = (names: string) => `
import { ${names} } from 'react-router';
import { api } from '@academy/api';
`;

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 1. productLoader: параметры, 404, отмена
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const PRODUCT_TAIL = `
export function ProductPage() {
  const product = useLoaderData();
  return (
    <article>
      <h1>{product.title}</h1>
      <p>Цена: {product.price} ₽</p>
    </article>
  );
}

// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
export function makeRouter(path) {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <Outlet />,
        children: [
          { index: true, element: <p>Каталог</p> },
          { path: 'products/:id', loader: productLoader, Component: ProductPage, ErrorBoundary: ProductError },
        ],
      },
    ],
    { initialEntries: [path] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter('/products/3'));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

const PRODUCT_IMPORTS =
  `import { useState } from 'react';
import { AddressBar } from '@academy/address-bar';` +
  RR_IMPORTS('createMemoryRouter, RouterProvider, Outlet, useLoaderData, useRouteError, isRouteErrorResponse, data');

const PRODUCT_STARTER = `
// ── routes/product.jsx ───────────────────────────────────────────────────────────────────────────
// Контракт productLoader({ params, request }) — возвращает товар (объект) для useLoaderData:
//   • params.id — строка из адреса; не целое число ≥ 1 → throw data('Товар не найден', { status: 404 }) БЕЗ запроса к серверу;
//   • сервер ответил 404 (ApiError со status 404) → тот же throw data(...); другие ошибки пробросить как есть;
//   • запрос отменяется, если пользователь ушёл на другой адрес: передай request.signal последним аргументом.
// ProductError показывает ошибку: для ответа с кодом — «404 · Товар не найден», для обычной ошибки —
//   «Что-то сломалось: <message>». Оба варианта — в <p role="alert">.
export async function productLoader({ params }) {
  return api.products.get(params.id);
}

export function ProductError() {
  return <p>Ошибка</p>;
}
`;

const PRODUCT_SOLUTION = `
// ── routes/product.jsx ───────────────────────────────────────────────────────────────────────────
export async function productLoader({ params, request }) {
  const id = Number(params.id);
  // 1. Адрес вида /products/abc или /products/0 — товара точно нет, сервер спрашивать незачем.
  if (!Number.isInteger(id) || id < 1) throw data('Товар не найден', { status: 404 });
  try {
    // 2. signal: уйдёт пользователь на другой адрес — React Router отменит запрос.
    return await api.products.get(id, { signal: request.signal });
  } catch (error) {
    // 3. 404 сервера превращаем в ответ с кодом; всё остальное — настоящая поломка, её бросаем дальше.
    if (error.status === 404) throw data('Товар не найден', { status: 404 });
    throw error;
  }
}

export function ProductError() {
  const error = useRouteError();
  if (isRouteErrorResponse(error)) {
    return <p role="alert">{error.status} · {error.data}</p>;
  }
  return <p role="alert">Что-то сломалось: {error.message}</p>;
}
`;

export const productLoader = exercise({
  id: 'rr-practice-product-loader',
  title: 'Загрузчик карточки товара: параметры, 404 и отмена',
  level: 'M',
  env: 'react',
  starter: PRODUCT_IMPORTS + PRODUCT_STARTER + PRODUCT_TAIL,
  solution: PRODUCT_IMPORTS + PRODUCT_SOLUTION + PRODUCT_TAIL,
  tests: `
beforeEach(() => {
  api.delay = 20; // задержка задана явно: «по умолчанию» зависит от того, внутри ли ожидания тест
});
const tWait = (ms) => new Promise((r) => setTimeout(r, ms));
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};

it('показывает товар из адреса', async () => {
  tOpen('/products/3');
  expect(await screen.findByRole('heading', { name: 'Pixelon Mini' }, { timeout: 500 })).toBeTruthy();
  expect(document.body.textContent).toContain('38987');
});

it('товара нет на сервере — «404 · Товар не найден»', async () => {
  tOpen('/products/999');
  const alert = await screen.findByRole('alert', {}, { timeout: 500 });
  expect(alert.textContent).toBe('404 · Товар не найден');
});

it('id не число — тот же 404, и к серверу не обращались', async () => {
  tOpen('/products/abc');
  const alert = await screen.findByRole('alert', {}, { timeout: 500 });
  expect(alert.textContent).toBe('404 · Товар не найден');
  expect(api.log.length).toBe(0);
});

it('нулевой и дробный id — тоже 404 без запроса', async () => {
  for (const path of ['/products/0', '/products/1.5']) {
    const view = render(<RouterProvider router={makeRouter(path)} />);
    const alert = await screen.findByRole('alert', {}, { timeout: 500 });
    expect(alert.textContent).toBe('404 · Товар не найден');
    view.unmount();
  }
  expect(api.log.length).toBe(0);
});

it('сбой сервера — «Что-то сломалось», а не 404', async () => {
  api.failNext(1, 500);
  tOpen('/products/3');
  const alert = await screen.findByRole('alert', {}, { timeout: 500 });
  expect(alert.textContent).toBe('Что-то сломалось: Сервер недоступен, попробуйте ещё раз');
});

it('переход на другой адрес отменяет прошлый запрос', async () => {
  api.delay = 120;
  const router = tOpen('/');
  await screen.findByText('Каталог');
  await act(async () => {
    router.navigate('/products/1');
    await tWait(30);
  });
  await act(async () => {
    await router.navigate('/products/2');
  });
  expect(await screen.findByRole('heading', { name: 'Orbit S2 Pro' }, { timeout: 500 })).toBeTruthy();
  await act(async () => {
    await tWait(150);
  });
  const statuses = api.log.filter((r) => r.url.startsWith('/products/')).map((r) => r.status);
  expect(statuses).toEqual([-1, 200]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что получает loader',
        text: 'React Router вызывает `loader` с одним объектом: `params` (части адреса, например `{ id: "3" }` — **всегда строки**), `request` (настоящий объект `Request`: `request.url`, `request.signal`) и `context`. Возвращаемое значение попадает в `useLoaderData()`.',
      },
      {
        title: 'Проверить id до запроса',
        text: '`Number("abc")` — `NaN`, `Number.isInteger(NaN)` — `false`. Такой адрес не может вести на товар, поэтому бросаем 404 сразу. `data(тело, { status })` создаёт ответ с кодом; `throw` отправляет его в `ErrorBoundary` маршрута.',
        code: `if (!Number.isInteger(id) || id < 1) throw data('Товар не найден', { status: 404 });`,
      },
      {
        title: 'Передать signal',
        text: 'Когда пользователь уходит на другой адрес, пока loader ещё работает, роутер вызывает `abort()` у `request.signal`. Если передать сигнал в запрос, браузер (и наш фейковый API) отменит его — устаревший ответ не придёт и не займёт сеть.',
        code: `return await api.products.get(id, { signal: request.signal });`,
      },
      {
        title: 'Отличить 404 от поломки',
        text: 'Ошибка `ApiError` со `status === 404` — «товара нет», это ожидаемая ситуация: превращаем её в ответ с кодом. Остальное (500, обрыв сети) — настоящая поломка: `throw error` оставляет её обычным исключением, и `isRouteErrorResponse` в `ProductError` вернёт `false`.',
      },
    ],
    mistakes: [
      'Передать в `api.products.get` строку `params.id`: работает «случайно», пока адрес правильный, а `/products/abc` уходит на сервер.',
      'Забыть `await` внутри `try`: `return api.products.get(...)` без `await` — ошибка пролетит мимо `catch`, и 404 не превратится в ответ с кодом.',
      'Не пробросить чужие ошибки: пустой `catch` превращает любой сбой в «товар не найден».',
      'Не передать `request.signal`: запросы продолжают идти, а при быстрых переходах медленный старый ответ занимает сеть.',
    ],
  },
  hints: [
    '`data(\'Товар не найден\', { status: 404 })` нужно бросать (`throw`), а не возвращать — тогда сработает `ErrorBoundary`.',
    'Ошибка сервера — объект с полем `status`: `error.status === 404`.',
    'В `ProductError`: `useRouteError()` → `isRouteErrorResponse(error)` → у ответа есть `status` и `data` (то, что передали первым аргументом `data()`).',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 2. editAction: Form + validation + redirect
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const EDIT_IMPORTS =
  `import { useState } from 'react';
import { AddressBar } from '@academy/address-bar';` +
  RR_IMPORTS(
    'createMemoryRouter, RouterProvider, Outlet, Form, redirect, useLoaderData, useActionData, useNavigation',
  );

const EDIT_COMMON = `
// ── routes/product.jsx (готово) ──────────────────────────────────────────────────────────────────
export function productLoader({ params, request }) {
  return api.products.get(Number(params.id), { signal: request.signal });
}

export function ProductPage() {
  const product = useLoaderData();
  return (
    <article>
      <h1>{product.title}</h1>
      <p>Цена: {product.price} ₽</p>
    </article>
  );
}

// ── router.jsx (готово) ──────────────────────────────────────────────────────────────────────────
export function makeRouter(path) {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <Outlet />,
        children: [
          { path: 'products/:id', loader: productLoader, Component: ProductPage },
          { path: 'products/:id/edit', loader: productLoader, Component: EditProduct, action: editAction },
        ],
      },
    ],
    { initialEntries: [path] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter('/products/3/edit'));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

const EDIT_STARTER = `
// ── routes/edit.jsx ──────────────────────────────────────────────────────────────────────────────
// Контракт editAction({ params, request }): данные формы — полями title и price.
//   • title (после trim) короче 3 символов → errors.title = 'Название не короче 3 символов';
//   • price — не целое число или ≤ 0 → errors.price = 'Цена — целое число больше нуля';
//   • есть ошибки → вернуть { errors } и НЕ отправлять запрос;
//   • иначе api.products.update(id, { title, price }, { signal }) и redirect на /products/<id>;
//   • сервер упал (ApiError) → вернуть { errors: { form: error.data.message } }, остаться на странице.
// EditProduct: поля с подписями «Название» и «Цена» (defaultValue из loader), ошибки в <p role="alert">,
//   кнопка «Сохранить»; пока форма отправляется — надпись «Сохраняем…» и кнопка выключена (useNavigation).
export async function editAction({ params, request }) {
  return null;
}

export function EditProduct() {
  const product = useLoaderData();
  return (
    <Form method="post">
      <label>
        Название
        <input name="title" defaultValue={product.title} />
      </label>
      <label>
        Цена
        <input name="price" defaultValue={product.price} />
      </label>
      <button>Сохранить</button>
    </Form>
  );
}
`;

const EDIT_SOLUTION = `
// ── routes/edit.jsx ──────────────────────────────────────────────────────────────────────────────
export async function editAction({ params, request }) {
  const form = await request.formData(); // тело формы — FormData; значения всегда строки
  const title = String(form.get('title') ?? '').trim();
  const price = Number(form.get('price'));

  const errors = {};
  if (title.length < 3) errors.title = 'Название не короче 3 символов';
  if (!Number.isInteger(price) || price <= 0) errors.price = 'Цена — целое число больше нуля';
  if (Object.keys(errors).length > 0) return { errors };

  try {
    await api.products.update(Number(params.id), { title, price }, { signal: request.signal });
  } catch (error) {
    if (error.name === 'ApiError') return { errors: { form: error.data.message } };
    throw error;
  }
  return redirect('/products/' + params.id);
}

export function EditProduct() {
  const product = useLoaderData();
  const result = useActionData(); // то, что вернул action: { errors } или undefined
  const navigation = useNavigation();
  const saving = navigation.state === 'submitting';
  const errors = result?.errors ?? {};

  return (
    <Form method="post">
      {errors.form && <p role="alert">{errors.form}</p>}
      <label>
        Название
        <input name="title" defaultValue={product.title} />
      </label>
      {errors.title && <p role="alert">{errors.title}</p>}
      <label>
        Цена
        <input name="price" defaultValue={product.price} />
      </label>
      {errors.price && <p role="alert">{errors.price}</p>}
      <button disabled={saving}>{saving ? 'Сохраняем…' : 'Сохранить'}</button>
    </Form>
  );
}
`;

export const editAction = exercise({
  id: 'rr-practice-edit-action',
  title: 'Редактирование товара: action, Form, ошибки и перенаправление',
  level: 'M',
  env: 'react',
  starter: EDIT_IMPORTS + EDIT_STARTER + EDIT_COMMON,
  solution: EDIT_IMPORTS + EDIT_SOLUTION + EDIT_COMMON,
  tests: `
beforeEach(() => {
  api.delay = 20; // задержка задана явно: «по умолчанию» зависит от того, внутри ли ожидания тест
});
const user = userEvent.setup();
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};
const tPatches = () => api.log.filter((r) => r.method === 'PATCH');
const tFill = async (label, value) => {
  const input = await screen.findByLabelText(label, {}, { timeout: 500 });
  await user.clear(input);
  if (value) await user.type(input, value);
};

it('форма открывается со значениями товара', async () => {
  tOpen('/products/3/edit');
  expect((await screen.findByLabelText('Название', {}, { timeout: 500 })).value).toBe('Pixelon Mini');
  expect(screen.getByLabelText('Цена').value).toBe('38987');
});

it('неверные поля — ошибки у обоих полей, запрос не уходит', async () => {
  const router = tOpen('/products/3/edit');
  await tFill('Название', 'ab');
  await tFill('Цена', '-5');
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByText('Название не короче 3 символов', {}, { timeout: 500 });
  expect(screen.getByText('Цена — целое число больше нуля')).toBeTruthy();
  expect(tPatches().length).toBe(0);
  expect(router.state.location.pathname).toBe('/products/3/edit');
  expect(screen.getByLabelText('Название').value).toBe('ab'); // введённое не пропало
});

it('дробная цена и ноль — тоже ошибка', async () => {
  tOpen('/products/3/edit');
  await tFill('Цена', '99.5');
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByText('Цена — целое число больше нуля', {}, { timeout: 500 });
  await tFill('Цена', '0');
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByText('Цена — целое число больше нуля', {}, { timeout: 500 });
  expect(tPatches().length).toBe(0);
});

it('успех — один PATCH, «Сохраняем…» и переход на страницу товара с новым названием', async () => {
  api.delay = 100;
  const router = tOpen('/products/3/edit');
  await tFill('Название', '  Pixelon Mini 2  ');
  await tFill('Цена', '39990');
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  const busy = await screen.findByRole('button', { name: 'Сохраняем…' }, { timeout: 80 });
  expect(busy.disabled).toBe(true);
  expect(await screen.findByRole('heading', { name: 'Pixelon Mini 2' }, { timeout: 800 })).toBeTruthy();
  expect(router.state.location.pathname).toBe('/products/3');
  expect(document.body.textContent).toContain('39990');
  expect(tPatches().length).toBe(1);
  const saved = await api.products.get(3);
  expect(saved.title).toBe('Pixelon Mini 2'); // пробелы по краям обрезаны
  expect(saved.price).toBe(39990); // число, а не строка
});

it('сервер упал — сообщение на месте, остаёмся на форме', async () => {
  const router = tOpen('/products/3/edit');
  await tFill('Название', 'Новое имя');
  api.failNext(1, 500);
  await user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByText('Сервер недоступен, попробуйте ещё раз', {}, { timeout: 500 });
  expect(router.state.location.pathname).toBe('/products/3/edit');
  expect(screen.getByLabelText('Название').value).toBe('Новое имя');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Как данные формы попадают в action',
        text: '`<Form method="post">` не перезагружает страницу: роутер перехватывает отправку, собирает поля в `FormData` и вызывает `action` маршрута с `request`. Прочитать тело — `await request.formData()`. Значения полей — всегда строки, поэтому число нужно превращать самому: `Number(form.get(\'price\'))`.',
        code: `const form = await request.formData();
const price = Number(form.get('price'));`,
      },
      {
        title: 'Ошибки — возвращаем, а не бросаем',
        text: 'Неверные поля — не поломка, а обычный исход. Такой результат action **возвращает** (`return { errors }`): он появится в `useActionData()`, страница остаётся, введённое в полях не пропадает. `throw` отправил бы всё в `ErrorBoundary` и убрал форму с экрана.',
        code: `if (Object.keys(errors).length > 0) return { errors };`,
      },
      {
        title: 'Успех — redirect',
        text: 'После удачного сохранения возвращаем `redirect(\'/products/3\')`. Роутер переходит на этот адрес и **заново запускает loaders** страницы, поэтому там уже новое название. Вручную обновлять данные не нужно.',
      },
      {
        title: 'Состояние отправки',
        text: '`useNavigation().state` — `\'idle\'`, `\'submitting\'` (идёт action) или `\'loading\'` (идут loaders после action или обычного перехода). По `submitting` выключаем кнопку и меняем надпись.',
        code: `const saving = useNavigation().state === 'submitting';`,
      },
    ],
    mistakes: [
      'Бросить `throw` для ошибки валидации: форма пропадает, пользователь видит страницу ошибки вместо подсказки у поля.',
      'Не превратить цену в число: `"39990" > 0` в JS работает, но `Number.isInteger("39990")` — `false`.',
      'Не обрезать пробелы у названия: `"  ab "` длиннее двух символов, хотя пользователь ввёл два.',
      'Перехватить `catch` без проверки типа: проглотится и программная ошибка в коде action.',
    ],
  },
  hints: [
    '`const form = await request.formData(); form.get(\'title\')`.',
    'Ошибки складывай в объект `errors`, и если в нём есть ключи — `return { errors }`.',
    'Ошибка сервера — `ApiError` (`error.name === \'ApiError\'`), текст — `error.data.message`.',
    '`useActionData()` до отправки — `undefined`, поэтому `result?.errors ?? {}`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 3. likeFetcher: useFetcher, оптимистичное обновление
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const LIKE_IMPORTS =
  `import { useState } from 'react';
import { AddressBar } from '@academy/address-bar';` +
  RR_IMPORTS('createMemoryRouter, RouterProvider, Outlet, Form, useFetcher, useLoaderData');

const LIKE_COMMON = `
// ── routes/product.jsx (готово) ──────────────────────────────────────────────────────────────────
export function productLoader({ params, request }) {
  return api.products.get(Number(params.id), { signal: request.signal });
}

export function ProductPage() {
  const product = useLoaderData();
  return (
    <article>
      <h1>{product.title}</h1>
      <LikeButton product={product} />
    </article>
  );
}

// ── router.jsx (готово) ──────────────────────────────────────────────────────────────────────────
export function makeRouter(path) {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <Outlet />,
        children: [
          { path: 'products/:id', loader: productLoader, Component: ProductPage },
          { path: 'products/:id/like', action: likeAction },
        ],
      },
    ],
    { initialEntries: [path] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter('/products/3'));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

const LIKE_STARTER = `
// ── routes/like.jsx ──────────────────────────────────────────────────────────────────────────────
// Кнопка «в избранное» не должна менять адрес страницы и ждать ответа сервера.
// Контракт likeAction({ params, request }): поле формы favorite = 'true' | 'false' (желаемое значение);
//   • вызвать api.products.toggleFavorite(id, favorite, { signal });
//   • успех → вернуть { ok: true }; ошибка сервера (ApiError) → вернуть { ok: false, message: error.data.message };
//   • action без результата принято завершать так: return null (undefined в клиентском data-режиме тоже пропускается).
// LikeButton: через useFetcher (не Form!), текст «♡ В избранное» / «♥ В избранном», aria-pressed;
//   пока запрос идёт, показывать ЖЕЛАЕМОЕ значение (оптимистично) — из fetcher.formData;
//   при ошибке — <p role="alert">Не получилось: <message></p>, а кнопка возвращается к прежнему виду.
export async function likeAction({ params, request }) {
  return null;
}

export function LikeButton({ product }) {
  return (
    <Form method="post" action={'/products/' + product.id + '/like'}>
      <input type="hidden" name="favorite" value={String(!product.favorite)} />
      <button>{product.favorite ? '♥ В избранном' : '♡ В избранное'}</button>
    </Form>
  );
}
`;

const LIKE_SOLUTION = `
// ── routes/like.jsx ──────────────────────────────────────────────────────────────────────────────
export async function likeAction({ params, request }) {
  const form = await request.formData();
  const favorite = form.get('favorite') === 'true';
  try {
    await api.products.toggleFavorite(Number(params.id), favorite, { signal: request.signal });
    return { ok: true };
  } catch (error) {
    if (error.name === 'ApiError') return { ok: false, message: error.data.message };
    throw error;
  }
}

export function LikeButton({ product }) {
  const fetcher = useFetcher(); // свой «мини-переход»: адрес не меняется, navigation остаётся 'idle'
  // Пока запрос идёт, fetcher.formData хранит то, что отправили: берём желаемое значение оттуда.
  const favorite = fetcher.formData ? fetcher.formData.get('favorite') === 'true' : product.favorite;

  return (
    <fetcher.Form method="post" action={'/products/' + product.id + '/like'}>
      <input type="hidden" name="favorite" value={String(!favorite)} />
      <button aria-pressed={favorite}>{favorite ? '♥ В избранном' : '♡ В избранное'}</button>
      {fetcher.data?.ok === false && <p role="alert">Не получилось: {fetcher.data.message}</p>}
    </fetcher.Form>
  );
}
`;

export const likeFetcher = exercise({
  id: 'rr-practice-like-fetcher',
  title: 'Лайк без перехода: useFetcher и оптимистичная кнопка',
  level: 'M',
  env: 'react',
  starter: LIKE_IMPORTS + LIKE_STARTER + LIKE_COMMON,
  solution: LIKE_IMPORTS + LIKE_SOLUTION + LIKE_COMMON,
  tests: `
beforeEach(() => {
  api.delay = 20; // задержка задана явно: «по умолчанию» зависит от того, внутри ли ожидания тест
});
const tWait = (ms) => new Promise((r) => setTimeout(r, ms));
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};

it('кнопка показывает текущее значение товара', async () => {
  tOpen('/products/3');
  const button = await screen.findByRole('button', { name: '♡ В избранное' }, { timeout: 500 });
  expect(button.getAttribute('aria-pressed')).toBe('false');
});

it('клик: кнопка меняется сразу, адрес и navigation не трогаем', async () => {
  api.delay = 120;
  const router = tOpen('/products/3');
  fireEvent.click(await screen.findByRole('button', { name: '♡ В избранное' }, { timeout: 500 }));
  // ответа сервера ещё нет (120 мс), а кнопка уже «♥»
  const liked = await screen.findByRole('button', { name: '♥ В избранном' }, { timeout: 60 });
  expect(liked.getAttribute('aria-pressed')).toBe('true');
  expect(router.state.location.pathname).toBe('/products/3');
  expect(router.state.navigation.state).toBe('idle'); // это не переход
  await act(async () => {
    await tWait(300);
  });
  expect(screen.getByRole('button', { name: '♥ В избранном' })).toBeTruthy();
  expect((await api.products.get(3)).favorite).toBe(true);
});

it('после ответа страница перечитала товар с сервера', async () => {
  tOpen('/products/3');
  fireEvent.click(await screen.findByRole('button', { name: '♡ В избранное' }, { timeout: 500 }));
  await screen.findByRole('button', { name: '♥ В избранном' }, { timeout: 500 });
  await act(async () => {
    await tWait(150);
  });
  const reads = api.log.filter((r) => r.method === 'GET' && r.url === '/products/3').length;
  expect(reads).toBe(2); // первая загрузка + перезапрос loader после action
  fireEvent.click(screen.getByRole('button', { name: '♥ В избранном' }));
  await screen.findByRole('button', { name: '♡ В избранное' }, { timeout: 500 });
  await act(async () => {
    await tWait(150);
  });
  expect((await api.products.get(3)).favorite).toBe(false);
});

it('ошибка сервера — кнопка возвращается, сообщение показано', async () => {
  api.delay = 60;
  tOpen('/products/3');
  const button = await screen.findByRole('button', { name: '♡ В избранное' }, { timeout: 500 });
  api.failNext(1, 500);
  fireEvent.click(button);
  await screen.findByRole('button', { name: '♥ В избранном' }, { timeout: 50 }); // оптимистично
  const alert = await screen.findByRole('alert', {}, { timeout: 500 });
  expect(alert.textContent).toBe('Не получилось: Сервер недоступен, попробуйте ещё раз');
  // откат: formData живёт до конца перезапроса loader (fetcher.state === 'loading'), потом кнопка берёт значение товара
  expect(await screen.findByRole('button', { name: '♡ В избранное' }, { timeout: 500 })).toBeTruthy();
  expect((await api.products.get(3)).favorite).toBe(false);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему не обычная Form',
        text: '`<Form>` — это **переход**: пока он идёт, `useNavigation().state` не `idle`, а в адрес может вернуться что-то новое. Лайк — мелкое действие внутри страницы, ради него нельзя перекрашивать всю страницу в «загрузка». Для таких случаев есть `useFetcher`: отправка формы без перехода, у каждого fetcher своё состояние.',
      },
      {
        title: 'Свой маршрут для action',
        text: 'У fetcher-формы `action` указывает на маршрут с `action`-функцией (тут `/products/:id/like`). У этого маршрута нет компонента — он только принимает отправки. Страница при этом не уходит с `/products/3`.',
      },
      {
        title: 'Оптимистичное значение',
        text: 'Пока запрос идёт, `fetcher.formData` содержит отправленные поля, а после завершения становится `undefined`. Поэтому «желаемое значение, если отправка идёт, иначе значение из loader» — это и показ, и **автоматический откат**: упал запрос — `formData` пропал, кнопка снова берёт значение товара.',
        code: `const favorite = fetcher.formData
  ? fetcher.formData.get('favorite') === 'true'
  : product.favorite;`,
      },
      {
        title: 'Ошибка и ревалидация',
        text: 'Ошибку сервера action **возвращает** (`{ ok: false, message }`) — она придёт в `fetcher.data`. А после любого action роутер перезапускает loaders активных маршрутов, поэтому `product.favorite` обновится сам.',
      },
    ],
    mistakes: [
      'Использовать `<Form>` для лайка: каждый клик — переход, кнопки блокируются, адрес «дёргается».',
      'Хранить оптимистичное значение в `useState`: после ошибки его придётся откатывать вручную, и об этом забывают.',
      'Бросить ошибку из action fetcher: она попадёт в `ErrorBoundary` и заменит всю страницу из-за одного лайка.',
      'Забыть вернуть результат: без `return { ok: true }` в `fetcher.data` ничего не окажется, и кнопка не узнает об ошибке. Для действий без результата принято `return null`.',
    ],
  },
  hints: [
    '`const fetcher = useFetcher();` и форма `<fetcher.Form method="post" action="…">`.',
    '`fetcher.formData` — это `FormData` отправки (или `undefined`): `fetcher.formData.get(\'favorite\')`.',
    'Результат action у fetcher лежит в `fetcher.data`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 4. adminGuard: redirect с возвратом и 403
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const GUARD_IMPORTS =
  `import { useState } from 'react';
import { AddressBar } from '@academy/address-bar';` +
  RR_IMPORTS(
    'createMemoryRouter, RouterProvider, Outlet, Form, Link, redirect, data, isRouteErrorResponse, useRouteError, useActionData, useLoaderData',
  );

const GUARD_COMMON = `
// ── session.js (готово: «кто вошёл» — в модуле, как в учебном примере) ──────────────────────────────
export const session = { user: null };

// ── ui (готово) ──────────────────────────────────────────────────────────────────────────────────
export function Login() {
  const result = useActionData();
  return (
    <Form method="post">
      <h1>Вход</h1>
      {result?.error && <p role="alert">{result.error}</p>}
      <label>
        Email
        <input name="email" />
      </label>
      <label>
        Пароль
        <input name="password" type="password" />
      </label>
      <button>Войти</button>
    </Form>
  );
}

function AdminLayout() {
  const user = useLoaderData();
  return (
    <section>
      <p>Вы вошли как {user.name}</p>
      <Outlet />
    </section>
  );
}

function AdminError() {
  const error = useRouteError();
  return <p role="alert">{isRouteErrorResponse(error) ? error.status + ' · ' + error.data : error.message}</p>;
}

// ── router.jsx (готово) ──────────────────────────────────────────────────────────────────────────
export function makeRouter(path) {
  return createMemoryRouter(
    [
      {
        path: '/',
        element: <Outlet />,
        children: [
          { index: true, element: <p>Главная</p> },
          { path: 'login', Component: Login, action: loginAction },
          {
            path: 'admin',
            loader: ({ request }) => requireAdmin(request),
            Component: AdminLayout,
            ErrorBoundary: AdminError,
            children: [
              { index: true, element: <h2>Обзор</h2> },
              { path: 'users', element: <h2>Пользователи</h2> },
            ],
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter('/admin/users?role=manager'));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

const GUARD_STARTER = `
// ── guard.js ─────────────────────────────────────────────────────────────────────────────────────
// requireAdmin(request) — зовётся из loader раздела /admin; возвращает пользователя, если он админ.
//   • никто не вошёл (session.user === null) → throw redirect('/login?from=' + encodeURIComponent(путь + search));
//   • вошёл, но роль не 'admin' → throw data('Только для администраторов', { status: 403 });
// safeFrom(from) — куда вести после входа: строка, начинающаяся с одного '/', иначе '/'.
//   ('/admin/users' → как есть; '//evil.example', 'https://evil.example', null → '/')
// loginAction({ request }) — поля email и password; api.users.login(email, password) → session.user = user,
//   затем redirect(safeFrom(параметр from из адреса запроса)); неверный пароль (ApiError 401) → { error: сообщение }.
export function requireAdmin(request) {
  return session.user;
}

export function safeFrom(from) {
  return from;
}

export async function loginAction({ request }) {
  return null;
}
`;

const GUARD_SOLUTION = `
// ── guard.js ─────────────────────────────────────────────────────────────────────────────────────
export function requireAdmin(request) {
  const user = session.user;
  if (!user) {
    const url = new URL(request.url);
    // Запоминаем, куда человек шёл, — после входа вернём его туда.
    throw redirect('/login?from=' + encodeURIComponent(url.pathname + url.search));
  }
  if (user.role !== 'admin') throw data('Только для администраторов', { status: 403 });
  return user;
}

export function safeFrom(from) {
  // Только путь внутри сайта: один «/» в начале. «//evil.example» браузер понимает как другой сайт.
  if (typeof from === 'string' && from.startsWith('/') && !from.startsWith('//') && !from.startsWith('/\\\\')) return from;
  return '/';
}

export async function loginAction({ request }) {
  const form = await request.formData();
  try {
    const { user } = await api.users.login(String(form.get('email')), String(form.get('password')), { signal: request.signal });
    session.user = user;
  } catch (error) {
    if (error.name === 'ApiError') return { error: error.data.message };
    throw error;
  }
  return redirect(safeFrom(new URL(request.url).searchParams.get('from')));
}
`;

export const adminGuard = exercise({
  id: 'rr-practice-admin-guard',
  title: 'Раздел только для админа: redirect с возвратом, 403 и безопасный «from»',
  level: 'M',
  env: 'react',
  starter: GUARD_IMPORTS + GUARD_STARTER + GUARD_COMMON,
  solution: GUARD_IMPORTS + GUARD_SOLUTION + GUARD_COMMON,
  tests: `
beforeEach(() => {
  api.delay = 20; // задержка задана явно: «по умолчанию» зависит от того, внутри ли ожидания тест
});
const user = userEvent.setup();
beforeEach(() => {
  session.user = null;
});
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};
const tAt = (router) => router.state.location.pathname + router.state.location.search;
const tLogin = async (email, password) => {
  await user.type(await screen.findByLabelText('Email', {}, { timeout: 500 }), email);
  await user.type(screen.getByLabelText('Пароль'), password);
  await user.click(screen.getByRole('button', { name: 'Войти' }));
};

it('безопасный from: только путь внутри сайта', () => {
  expect(safeFrom('/admin/users?role=manager')).toBe('/admin/users?role=manager');
  expect(safeFrom('//evil.example')).toBe('/');
  expect(safeFrom('/\\\\evil.example')).toBe('/');
  expect(safeFrom('https://evil.example')).toBe('/');
  expect(safeFrom(null)).toBe('/');
  expect(safeFrom('')).toBe('/');
});

it('без входа — на /login, адрес назначения запомнен', async () => {
  const router = tOpen('/admin/users?role=manager');
  await screen.findByRole('heading', { name: 'Вход' }, { timeout: 500 });
  expect(tAt(router)).toBe('/login?from=%2Fadmin%2Fusers%3Frole%3Dmanager');
});

it('неверный пароль — сообщение, остаёмся на входе', async () => {
  const router = tOpen('/login?from=%2Fadmin');
  await tLogin('user1@shop.test', 'wrong');
  const alert = await screen.findByRole('alert', {}, { timeout: 500 });
  expect(alert.textContent).toBe('Неверный логин или пароль'); // именно подсказка формы, а не страница ошибки роутера
  expect(screen.getByLabelText('Email')).toBeTruthy(); // форма на месте
  expect(router.state.location.pathname).toBe('/login');
  expect(session.user).toBeNull();
});

it('админ входит и попадает туда, куда шёл', async () => {
  const router = tOpen('/admin/users?role=manager');
  await tLogin('user1@shop.test', 'secret');
  await screen.findByRole('heading', { name: 'Пользователи' }, { timeout: 800 });
  expect(tAt(router)).toBe('/admin/users?role=manager');
  expect(screen.getByText('Вы вошли как Анна Смирнова')).toBeTruthy();
});

it('менеджер входит, но раздел закрыт: 403', async () => {
  tOpen('/admin');
  await tLogin('user2@shop.test', 'secret');
  const alert = await screen.findByRole('alert', {}, { timeout: 800 });
  expect(alert.textContent).toBe('403 · Только для администраторов');
});

it('уже вошедший админ открывает раздел сразу', async () => {
  session.user = { id: 1, name: 'Анна Смирнова', role: 'admin' };
  const router = tOpen('/admin');
  await screen.findByRole('heading', { name: 'Обзор' }, { timeout: 500 });
  expect(tAt(router)).toBe('/admin');
});

it('чужой адрес в from не работает — идём на главную', async () => {
  const router = tOpen('/login?from=%2F%2Fevil.example');
  await tLogin('user1@shop.test', 'secret');
  await screen.findByText('Главная', {}, { timeout: 800 });
  expect(tAt(router)).toBe('/');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему проверка в loader, а не в компоненте',
        text: 'Если проверять внутри компонента (`if (!user) return <Navigate to="/login" />`), страница сначала рисуется, а потом уходит — кадр с закрытыми данными успевает мелькнуть, а запросы данных уже отправлены. `throw redirect(...)` в loader срабатывает **до** рендера: пользователь не увидит закрытое даже на кадр.',
      },
      {
        title: 'Запомнить, куда шёл',
        text: '`request.url` — полный адрес. Берём `pathname` и `search` и кладём в параметр `from`. `encodeURIComponent` нужен, потому что внутри значения есть `?` и `=`, а они разделяют части адреса.',
        code: `throw redirect('/login?from=' + encodeURIComponent(url.pathname + url.search));`,
      },
      {
        title: '401 против 403',
        text: '«Ты кто?» — 401: вход не выполнен, отправляем на форму входа. «Я знаю, кто ты, но тебе нельзя» — 403: форма входа не поможет, показываем ошибку. Для второго случая `throw data(..., { status: 403 })` уходит в `ErrorBoundary` раздела.',
      },
      {
        title: 'Безопасный возврат (open redirect)',
        text: 'Параметр `from` может написать кто угодно: ссылка `/login?from=//evil.example` после входа увела бы человека на чужой сайт. Браузер читает `//evil.example` как «тот же протокол, другой сайт». Поэтому принимаем только путь, начинающийся ровно с одного `/`.',
      },
    ],
    mistakes: [
      'Редиректить на `from` без проверки: «открытое перенаправление» — известная уязвимость, на неё жалуются сканеры безопасности.',
      'Не кодировать `from`: адрес `/admin/users?role=manager` без `encodeURIComponent` разваливается на два параметра.',
      'Написать `requireAdmin(request);` без `return` и без `throw` внутри: если вспомогательная функция только **возвращает** `redirect(...)`, а loader результат не отдаёт, проверка ничего не делает. `throw` срабатывает из любой глубины вызовов.',
      'Путать 401 и 403: менеджера отправили на вход, он входит и снова попадает на вход — бесконечный круг.',
    ],
  },
  hints: [
    '`new URL(request.url)` даёт `pathname` и `search`.',
    '`redirect` и `data` нужно бросать: `throw redirect(...)`, `throw data(...)`, чтобы остановить loader.',
    'Параметр адреса: `new URL(request.url).searchParams.get(\'from\')`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 5. breadcrumbs: handle + useMatches
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const CRUMB_IMPORTS =
  `import { useState } from 'react';
import { AddressBar } from '@academy/address-bar';` +
  RR_IMPORTS('createMemoryRouter, RouterProvider, Outlet, Link, useMatches, useLoaderData');

const CRUMB_STARTER = `
// ── ui/Breadcrumbs.jsx и router.jsx ─────────────────────────────────────────────────────────────
// Хлебные крошки строятся из ЦЕПОЧКИ СОВПАВШИХ МАРШРУТОВ — useMatches() — по полю handle.crumb:
//   • handle: { crumb: 'Товары' } — готовая подпись; handle: { crumb: (loaderData, params) => loaderData.title } — по данным loader;
//   • в маршруты ниже (router) добавь handle: главная — «Главная», products — «Товары», :id — название товара,
//     edit — «Редактирование»; у index-маршрутов крошки нет.
// Разметка: <nav aria-label="Хлебные крошки"><ol><li>…</li></ol></nav>; все крошки, кроме последней, — Link на
//   pathname совпавшего маршрута; последняя — <span aria-current="page">.
function Breadcrumbs() {
  return null;
}

function Layout() {
  return (
    <div>
      <Breadcrumbs />
      <Outlet />
    </div>
  );
}

function Product() {
  const product = useLoaderData();
  return (
    <div>
      <h1>{product.title}</h1>
      <Outlet />
    </div>
  );
}

export function makeRouter(path) {
  return createMemoryRouter(
    [
      {
        path: '/',
        Component: Layout,
        children: [
          { index: true, element: <p>Старт</p> },
          {
            path: 'products',
            children: [
              { index: true, element: <p>Список</p> },
              {
                path: ':id',
                loader: ({ params }) => api.products.get(Number(params.id)),
                Component: Product,
                children: [
                  { index: true, element: <p>Описание</p> },
                  { path: 'edit', element: <p>Форма</p> },
                ],
              },
            ],
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter('/products/3/edit'));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

const CRUMB_SOLUTION = `
// ── ui/Breadcrumbs.jsx и router.jsx ─────────────────────────────────────────────────────────────
function Breadcrumbs() {
  const matches = useMatches(); // [{ id, pathname, params, loaderData, handle }, …] — от корня к самому глубокому
  const crumbs = matches
    .filter((match) => match.handle?.crumb)
    .map((match) => {
      const { crumb } = match.handle;
      return { path: match.pathname, label: typeof crumb === 'function' ? crumb(match.loaderData, match.params) : crumb };
    });

  return (
    <nav aria-label="Хлебные крошки">
      <ol>
        {crumbs.map((item, index) => (
          <li key={item.path}>
            {index < crumbs.length - 1 ? <Link to={item.path}>{item.label}</Link> : <span aria-current="page">{item.label}</span>}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Layout() {
  return (
    <div>
      <Breadcrumbs />
      <Outlet />
    </div>
  );
}

function Product() {
  const product = useLoaderData();
  return (
    <div>
      <h1>{product.title}</h1>
      <Outlet />
    </div>
  );
}

export function makeRouter(path) {
  return createMemoryRouter(
    [
      {
        path: '/',
        Component: Layout,
        handle: { crumb: 'Главная' },
        children: [
          { index: true, element: <p>Старт</p> },
          {
            path: 'products',
            handle: { crumb: 'Товары' },
            children: [
              { index: true, element: <p>Список</p> },
              {
                path: ':id',
                loader: ({ params }) => api.products.get(Number(params.id)),
                Component: Product,
                handle: { crumb: (product) => product.title },
                children: [
                  { index: true, element: <p>Описание</p> },
                  { path: 'edit', element: <p>Форма</p>, handle: { crumb: 'Редактирование' } },
                ],
              },
            ],
          },
        ],
      },
    ],
    { initialEntries: [path] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter('/products/3/edit'));
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

export const breadcrumbs = exercise({
  id: 'rr-practice-breadcrumbs',
  title: '🔧 Хлебные крошки из совпавших маршрутов: handle и useMatches',
  level: 'S',
  env: 'react',
  starter: CRUMB_IMPORTS + CRUMB_STARTER,
  solution: CRUMB_IMPORTS + CRUMB_SOLUTION,
  tests: `
beforeEach(() => {
  api.delay = 20; // задержка задана явно: «по умолчанию» зависит от того, внутри ли ожидания тест
});
const user = userEvent.setup();
const tOpen = (path) => {
  const router = makeRouter(path);
  render(<RouterProvider router={router} />);
  return router;
};
const tCrumbs = async () => {
  const nav = await screen.findByRole('navigation', { name: 'Хлебные крошки' }, { timeout: 500 });
  return Array.from(nav.querySelectorAll('li')).map((li) => li.textContent);
};

it('главная — одна крошка, не ссылка', async () => {
  tOpen('/');
  expect(await tCrumbs()).toEqual(['Главная']);
  const nav = screen.getByRole('navigation', { name: 'Хлебные крошки' });
  expect(nav.querySelector('a')).toBeNull();
  expect(nav.querySelector('[aria-current="page"]').textContent).toBe('Главная');
});

it('список товаров', async () => {
  tOpen('/products');
  expect(await tCrumbs()).toEqual(['Главная', 'Товары']);
});

it('карточка — название берётся из данных loader', async () => {
  tOpen('/products/3');
  await screen.findByRole('heading', { name: 'Pixelon Mini' }, { timeout: 500 });
  expect(await tCrumbs()).toEqual(['Главная', 'Товары', 'Pixelon Mini']);
});

it('редактирование — четыре крошки, у промежуточных верные адреса', async () => {
  tOpen('/products/3/edit');
  await screen.findByRole('heading', { name: 'Pixelon Mini' }, { timeout: 500 });
  expect(await tCrumbs()).toEqual(['Главная', 'Товары', 'Pixelon Mini', 'Редактирование']);
  const nav = screen.getByRole('navigation', { name: 'Хлебные крошки' });
  expect(Array.from(nav.querySelectorAll('a')).map((a) => a.getAttribute('href'))).toEqual(['/', '/products', '/products/3']);
  expect(nav.querySelector('[aria-current="page"]').textContent).toBe('Редактирование');
});

it('щелчок по крошке ведёт на этот уровень и крошки укорачиваются', async () => {
  tOpen('/products/3/edit');
  await screen.findByRole('heading', { name: 'Pixelon Mini' }, { timeout: 500 });
  await tCrumbs();
  await user.click(screen.getByRole('link', { name: 'Товары' }));
  await screen.findByText('Список', {}, { timeout: 500 });
  expect(await tCrumbs()).toEqual(['Главная', 'Товары']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что такое «совпавшие маршруты»',
        text: 'Адрес `/products/3/edit` совпадает сразу с цепочкой маршрутов: корень `/` → `products` → `:id` → `edit`. `useMatches()` возвращает эту цепочку массивом. В каждом элементе: `pathname` (адрес **этого уровня**: `/`, `/products`, `/products/3`, `/products/3/edit`), `params`, `loaderData` (что вернул loader этого уровня; в старых статьях поле называлось `data`, в 8.x его нет) и `handle`.',
      },
      {
        title: '`handle` — произвольные данные маршрута',
        text: 'Поле `handle` роутер не читает и никак не использует: оно просто лежит в маршруте, а мы достаём его через `useMatches`. Кладём туда `crumb`: строку или функцию, которой передают `loaderData` и `params`. Для карточки товара подпись — название из loader, так что нужна функция.',
        code: `handle: { crumb: (product) => product.title }`,
      },
      {
        title: 'Сбор цепочки',
        text: 'Фильтруем совпадения, у которых есть `handle.crumb` (индексные маршруты его не имеют), и превращаем в пары «адрес + подпись». Если `crumb` — функция, вызываем её с `loaderData` и `params`.',
      },
      {
        title: 'Последняя крошка — не ссылка',
        text: 'Ссылка на страницу, на которой ты уже находишься, бесполезна, а скринридеру нужна пометка «вы здесь» — `aria-current="page"`.',
      },
    ],
    mistakes: [
      'Склеивать адрес вручную из имён маршрутов: ломается при параметрах. У каждого совпадения уже есть готовый `pathname`.',
      'Забыть фильтр по `handle?.crumb`: у маршрутов без `handle` получится `Cannot read properties of undefined`.',
      'Класть `key={index}`: при щелчке по крошке цепочка укорачивается, ключ по номеру переиспользует не те элементы. Адрес — стабильный ключ.',
      'Вызывать `crumb(...)` для строки: `typeof crumb === \'function\'` проверять обязательно.',
      'Написать `match.data`: в React Router 8 поле называется `loaderData`, а `match.data` — `undefined` (ошибка «Cannot read properties of undefined»).',
    ],
  },
  hints: [
    '`const matches = useMatches();` — массив; у каждого элемента есть `handle`, `loaderData`, `params`, `pathname`.',
    'Цепочка: `matches.filter((m) => m.handle?.crumb).map(...)`.',
    'Последний элемент: `index === crumbs.length - 1`.',
    'Маршрут `:id` загружает товар — его `match.loaderData` и есть товар.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// 6. Баг: водопад запросов
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const WATERFALL_BUG = `
import { useState, useEffect } from 'react';
import { createMemoryRouter, RouterProvider, Outlet } from 'react-router';
import { AddressBar } from '@academy/address-bar';
import { api } from '@academy/api';

// БАГ: страница товара открывается вдвое дольше, чем должна. Сервер отвечает 300 мс, а страница ждёт 600:
// сначала грузится товар, и только потом, когда отрисуется <Reviews>, — отзывы. Исправь так, чтобы оба запроса
// уходили одновременно, а данные приходили из loader маршрута (никаких запросов из useEffect в компонентах).
function ProductPage() {
  const [product, setProduct] = useState(null);
  useEffect(() => {
    api.products.get(1).then(setProduct);
  }, []);
  if (!product) return <p>Загрузка товара…</p>;
  return (
    <article>
      <h1>{product.title}</h1>
      <Reviews productId={product.id} />
    </article>
  );
}

function Reviews({ productId }) {
  const [page, setPage] = useState(null);
  useEffect(() => {
    api.reviews.list({ productId }).then(setPage);
  }, [productId]);
  if (!page) return <p>Загрузка отзывов…</p>;
  return (
    <section>
      <h2>Отзывы: {page.items.length}</h2>
      <ul>
        {page.items.map((review) => (
          <li key={review.id}>{review.author}: {review.text}</li>
        ))}
      </ul>
    </section>
  );
}

export function makeRouter() {
  return createMemoryRouter(
    [{ path: '/', element: <Outlet />, children: [{ path: 'products/1', Component: ProductPage }] }],
    { initialEntries: ['/products/1'] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter());
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

const WATERFALL_SOLUTION = `
import { useState } from 'react';
import { createMemoryRouter, RouterProvider, Outlet, useLoaderData } from 'react-router';
import { AddressBar } from '@academy/address-bar';
import { api } from '@academy/api';

// Данные — забота маршрута: loader запускает оба запроса сразу и ждёт оба.
// Promise.all стартует их одновременно, поэтому ждать придётся дольше одного запроса, а не двух.
async function productLoader({ request }) {
  const [product, reviews] = await Promise.all([
    api.products.get(1, { signal: request.signal }),
    api.reviews.list({ productId: 1 }, { signal: request.signal }),
  ]);
  return { product, reviews };
}

function ProductPage() {
  const { product, reviews } = useLoaderData();
  return (
    <article>
      <h1>{product.title}</h1>
      <Reviews page={reviews} />
    </article>
  );
}

function Reviews({ page }) {
  return (
    <section>
      <h2>Отзывы: {page.items.length}</h2>
      <ul>
        {page.items.map((review) => (
          <li key={review.id}>{review.author}: {review.text}</li>
        ))}
      </ul>
    </section>
  );
}

export function makeRouter() {
  return createMemoryRouter(
    [{ path: '/', element: <Outlet />, children: [{ path: 'products/1', loader: productLoader, Component: ProductPage }] }],
    { initialEntries: ['/products/1'] },
  );
}

export default function App() {
  const [router] = useState(() => makeRouter());
  return (
    <>
      <AddressBar router={router} />
      <RouterProvider router={router} />
    </>
  );
}
`;

export const waterfallBug = exercise({
  id: 'rr-practice-waterfall-bug',
  title: '🐞 Водопад запросов: товар, а потом отзывы',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: WATERFALL_BUG,
  solution: WATERFALL_SOLUTION,
  tests: `
beforeEach(() => {
  api.delay = 20; // задержка задана явно: «по умолчанию» зависит от того, внутри ли ожидания тест
});
const tWait = (ms) => new Promise((r) => setTimeout(r, ms));

it('страница показывает товар и отзывы', async () => {
  render(<App />);
  expect(await screen.findByRole('heading', { name: 'Nova S1' }, { timeout: 800 })).toBeTruthy();
  expect(await screen.findByRole('heading', { name: 'Отзывы: 5' }, { timeout: 800 })).toBeTruthy();
});

it('запросы товара и отзывов стартуют одновременно', async () => {
  api.delay = 120;
  render(<App />);
  await screen.findByRole('heading', { name: 'Отзывы: 5' }, { timeout: 1000 });
  const product = api.log.find((r) => r.url === '/products/1');
  const reviews = api.log.find((r) => r.url.startsWith('/reviews'));
  expect(product).toBeTruthy();
  expect(reviews).toBeTruthy();
  expect(Math.abs(reviews.start - product.start)).toBeLessThan(60);
});

it('страница появляется целиком — без промежуточной «Загрузка отзывов…»', async () => {
  api.delay = 100;
  render(<App />);
  await screen.findByRole('heading', { name: 'Nova S1' }, { timeout: 1000 });
  expect(screen.queryByText('Загрузка отзывов…')).toBeNull();
  expect(screen.getByRole('heading', { name: 'Отзывы: 5' })).toBeTruthy();
});

it('быстрый уход со страницы отменяет оба запроса', async () => {
  api.delay = 150;
  const router = makeRouter();
  render(<RouterProvider router={router} />);
  await act(async () => {
    await tWait(30);
    await router.navigate('/nowhere');
    await tWait(200);
  });
  const statuses = api.log.map((r) => r.status);
  expect(statuses.length).toBe(2);
  expect(statuses).toEqual([-1, -1]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему это «водопад»',
        text: 'Компонент `Reviews` рисуется только после того, как пришёл товар, и **только тогда** его `useEffect` отправляет второй запрос. Запросы идут цепочкой: 300 мс + 300 мс. Каждая ступенька ждёт предыдущую, хотя отзывам совершенно не нужен ответ про товар: id известен из адреса.',
      },
      {
        title: 'Данные — забота маршрута',
        text: 'Когда запросы лежат в `loader`, роутер знает о них до рендера и запускает все loaders **одновременно** (родительский и дочерний — тоже). Внутри одного loader одновременность даёт `Promise.all`: оба промиса созданы сразу, `await` ждёт самый медленный.',
        code: `const [product, reviews] = await Promise.all([
  api.products.get(1, { signal: request.signal }),
  api.reviews.list({ productId: 1 }, { signal: request.signal }),
]);`,
      },
      {
        title: 'Компоненты становятся простыми',
        text: 'Из компонентов исчезают `useState`, `useEffect` и ветки «Загрузка». `useLoaderData()` возвращает готовые данные, `Reviews` получает страницу отзывов пропсом. Пока loader работает, роутер остаётся на прошлой странице (а при первой загрузке не показывает ничего) — никаких кадров с половиной данных.',
      },
      {
        title: 'Отмена в подарок',
        text: 'Передав `request.signal`, получаем отмену обоих запросов, когда пользователь ушёл на другой адрес. В версии с `useEffect` нужно самому писать `AbortController` в каждом эффекте.',
      },
    ],
    mistakes: [
      'Два `await` подряд вместо `Promise.all`: `const a = await f(); const b = await g();` — тот же водопад, только внутри loader.',
      'Оставить запрос отзывов в компоненте `Reviews` «потому что он вложенный»: вложенность компонентов не причина, чтобы грузить данные цепочкой.',
      'Забыть, что `Promise.all` падает при первой ошибке: если отзывы необязательны, их оборачивают отдельно (см. ⚒ про отложенные данные).',
    ],
  },
  hints: [
    'Перенеси оба запроса в `loader` маршрута `products/1` и запусти их через `Promise.all`.',
    'В компонентах вместо `useState`/`useEffect` — `useLoaderData()`.',
    'Не забудь `loader: productLoader` в объекте маршрута внутри `makeRouter`.',
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Квизы
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const revalidateQuiz = quiz({
  id: 'rr-practice-revalidate-quiz',
  level: 'M',
  question:
    'Маршруты: корень `/` с loader «текущий пользователь», вложенный `products` с loader списка и вложенный в него `:id` с loader карточки. Пользователь стоит на `/products/3` и нажимает ссылку на `/products/4` (только id другой). Какие loaders выполнятся заново? А если бы он нажал ссылку на `/products/3?tab=reviews`?',
  options: [
    { text: 'Оба раза — все три loader', explain: 'Нет. Так бывает только во втором случае. Для смены параметра роутер умнее.' },
    {
      text: 'На `/products/4` — только loader карточки (`:id`); на `?tab=reviews` — все три',
      correct: true,
      explain:
        'Да, проверено запуском. Loader маршрута перезапускается, если изменились **его собственные** параметры. Пользователь и список от `id` не зависят — не трогаем. Но смена строки запроса (`?…`) считается изменением «для всех»: все активные loaders перезапускаются. Поэтому loader «текущий пользователь» часто снабжают `shouldRevalidate`, чтобы он не бегал на каждую смену фильтра.',
    },
    { text: 'Оба раза — только loader карточки', explain: 'Нет: при смене search-параметров перезапускаются все активные loaders, не только самый глубокий.' },
    { text: 'Ни разу: данные берутся из кэша', explain: 'Нет, у роутера нет кэша между переходами (кэш — у TanStack Query). Каждый переход запускает нужные loaders заново.' },
  ],
});

export const fetcherQuiz = quiz({
  id: 'rr-practice-fetcher-quiz',
  level: 'M',
  question:
    'На странице карточки есть кнопка лайка через `fetcher.Form` и форма поиска через обычный `Form method="get"`. Пользователь нажал лайк, запрос идёт. Что покажут `useNavigation().state` и `fetcher.state`?',
  options: [
    { text: '`navigation.state` — `submitting`, `fetcher.state` — `submitting`', explain: 'Нет: fetcher — это независимая отправка, она в состояние навигации страницы не попадает.' },
    {
      text: '`navigation.state` — `idle`, `fetcher.state` — `submitting`',
      correct: true,
      explain:
        'Да, проверено запуском: у fetcher своё состояние (`idle` → `submitting` → `loading` → `idle`), а переход страницы не начинался, поэтому `navigation.state` остаётся `idle`. Именно поэтому лайк не включает общий индикатор загрузки.',
    },
    { text: '`navigation.state` — `loading`, `fetcher.state` — `idle`', explain: 'Нет: наоборот. Страница ни на какой переход не ушла.' },
    { text: 'Оба `idle`: лайк мгновенный', explain: 'Нет: пока запрос идёт, `fetcher.state` — `submitting`. Мгновенным его делает оптимистичное значение из `fetcher.formData`.' },
  ],
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// Песочница: вся админка
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const adminDemo = playground({
  id: 'rr-practice-admin-demo',
  env: 'react',
  title: 'Админка магазина: фильтры в адресе, карточка, редактирование, лайк, вход, крошки',
  code: `import { useState } from 'react';
import {
  createMemoryRouter, RouterProvider, Outlet, Link, NavLink, Form, redirect, data,
  useLoaderData, useRouteLoaderData, useActionData, useNavigation, useFetcher, useSearchParams, useMatches,
  useRouteError, isRouteErrorResponse,
} from 'react-router';
import { AddressBar } from '@academy/address-bar';
import { api } from '@academy/api';

api.delay = 500; // чтобы увидеть «загрузка» и оптимистичный лайк

// ── features/auth/session.js ─────────────────────────────────────────────────────────────────────
// Админ: user1@shop.test / secret. Менеджер: user2@shop.test / secret (получит 403 в разделе «Пользователи»).
const session = { user: null };

function requireUser(request, role) {
  if (!session.user) {
    const url = new URL(request.url);
    throw redirect('/login?from=' + encodeURIComponent(url.pathname + url.search));
  }
  if (role && session.user.role !== role) throw data('Только для администраторов', { status: 403 });
  return session.user;
}

// ── features/products/loaders.js ─────────────────────────────────────────────────────────────────
// Фильтры живут в адресе: ?q=Nova&category=phones&page=2 — страницу можно сохранить в закладки и отправить ссылкой.
async function listLoader({ request }) {
  const params = new URL(request.url).searchParams;
  const [page, categories] = await Promise.all([
    api.products.list({
      q: params.get('q') ?? '',
      category: params.get('category') ?? '',
      page: Number(params.get('page') ?? 1),
      pageSize: 6,
    }, { signal: request.signal }),
    api.categories({ signal: request.signal }),
  ]);
  return { page, categories };
}

async function productLoader({ params, request }) {
  try {
    return await api.products.get(Number(params.id), { signal: request.signal });
  } catch (error) {
    if (error.status === 404) throw data('Товар не найден', { status: 404 });
    throw error;
  }
}

async function editAction({ params, request }) {
  const form = await request.formData();
  const title = String(form.get('title')).trim();
  const price = Number(form.get('price'));
  const errors = {};
  if (title.length < 3) errors.title = 'Название не короче 3 символов';
  if (!Number.isInteger(price) || price <= 0) errors.price = 'Цена — целое число больше нуля';
  if (Object.keys(errors).length) return { errors };
  try {
    await api.products.update(Number(params.id), { title, price }, { signal: request.signal });
  } catch (error) {
    return { errors: { form: error.data?.message ?? 'Не удалось сохранить' } };
  }
  return redirect('/products/' + params.id);
}

async function likeAction({ params, request }) {
  const form = await request.formData();
  try {
    await api.products.toggleFavorite(Number(params.id), form.get('favorite') === 'true', { signal: request.signal });
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error.data?.message ?? 'Нет связи' };
  }
}

async function loginAction({ request }) {
  const form = await request.formData();
  try {
    const { user } = await api.users.login(String(form.get('email')), String(form.get('password')));
    session.user = user;
  } catch (error) {
    return { error: error.data?.message ?? 'Нет связи' };
  }
  const from = new URL(request.url).searchParams.get('from');
  return redirect(from && from.startsWith('/') && !from.startsWith('//') ? from : '/');
}

// ── ui ────────────────────────────────────────────────────────────────────────────────────────────
function Breadcrumbs() {
  const crumbs = useMatches().filter((m) => m.handle?.crumb).map((m) => ({
    path: m.pathname,
    label: typeof m.handle.crumb === 'function' ? m.handle.crumb(m.loaderData, m.params) : m.handle.crumb,
  }));
  return (
    <nav aria-label="Хлебные крошки" style={{ fontSize: 13, color: '#666' }}>
      {crumbs.map((c, i) => (
        <span key={c.path}>
          {i > 0 && ' / '}
          {i < crumbs.length - 1 ? <Link to={c.path}>{c.label}</Link> : <b aria-current="page">{c.label}</b>}
        </span>
      ))}
    </nav>
  );
}

function Layout() {
  const navigation = useNavigation();
  const link = ({ isActive }) => ({ fontWeight: isActive ? 700 : 400, marginRight: 12 });
  return (
    <div>
      <header style={{ display: 'flex', gap: 12, alignItems: 'baseline', borderBottom: '1px solid #ccc', paddingBottom: 6 }}>
        <NavLink to="/products" style={link}>Товары</NavLink>
        <NavLink to="/admin/users" style={link}>Пользователи</NavLink>
        <span style={{ marginLeft: 'auto', fontSize: 13 }}>
          {navigation.state !== 'idle' ? 'Загрузка…' : session.user ? session.user.name : 'гость'}
        </span>
      </header>
      <Breadcrumbs />
      {/* Пока идёт переход, старая страница остаётся на экране — слегка бледнеет */}
      <main style={{ opacity: navigation.state === 'loading' ? 0.5 : 1, transition: 'opacity 0.2s' }}>
        <Outlet />
      </main>
    </div>
  );
}

function Products() {
  const { page, categories } = useLoaderData();
  const [params] = useSearchParams();
  const go = (n) => '?' + new URLSearchParams({ ...Object.fromEntries(params), page: String(n) });
  return (
    <section>
      {/* Form method="get" не вызывает action: он просто переходит на адрес с новым ?q=… */}
      <Form method="get" style={{ display: 'flex', gap: 8, margin: '8px 0' }}>
        <input name="q" defaultValue={params.get('q') ?? ''} placeholder="Поиск" />
        <select name="category" defaultValue={params.get('category') ?? ''}>
          <option value="">Все категории</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
        <button>Найти</button>
      </Form>
      <p style={{ fontSize: 13 }}>Найдено: {page.total}</p>
      <ul>
        {page.items.map((p) => (
          <li key={p.id}><Link to={'/products/' + p.id}>{p.title}</Link> — {p.price} ₽ {p.favorite && '♥'}</li>
        ))}
      </ul>
      <p>
        {page.page > 1 && <Link to={go(page.page - 1)}>← назад</Link>}{' '}
        страница {page.page} из {page.pageCount}{' '}
        {page.page < page.pageCount && <Link to={go(page.page + 1)}>вперёд →</Link>}
      </p>
    </section>
  );
}

function LikeButton({ product }) {
  const fetcher = useFetcher();
  const favorite = fetcher.formData ? fetcher.formData.get('favorite') === 'true' : product.favorite;
  return (
    <fetcher.Form method="post" action={'/products/' + product.id + '/like'}>
      <input type="hidden" name="favorite" value={String(!favorite)} />
      <button aria-pressed={favorite}>{favorite ? '♥ В избранном' : '♡ В избранное'}</button>
      {fetcher.data?.ok === false && <small style={{ color: 'crimson' }}> Не получилось: {fetcher.data.message}</small>}
    </fetcher.Form>
  );
}

// Товар загружает маршрут ':id' (id: 'product'), а показывают его вложенные маршруты — они берут данные родителя
// через useRouteLoaderData('product'). useLoaderData() вернул бы данные СВОЕГО маршрута (у индекса их нет).
function Product() {
  const product = useRouteLoaderData('product');
  return (
    <article>
      <h1>{product.title}</h1>
      <p>Цена: {product.price} ₽ · <Link to="edit">Редактировать</Link></p>
      <LikeButton product={product} />
    </article>
  );
}

function EditProduct() {
  const product = useRouteLoaderData('product');
  const result = useActionData();
  const saving = useNavigation().state === 'submitting';
  const errors = result?.errors ?? {};
  return (
    <Form method="post" style={{ display: 'grid', gap: 6, maxWidth: 280 }}>
      {errors.form && <p role="alert" style={{ color: 'crimson' }}>{errors.form}</p>}
      <label>Название <input name="title" defaultValue={product.title} /></label>
      {errors.title && <small style={{ color: 'crimson' }}>{errors.title}</small>}
      <label>Цена <input name="price" defaultValue={product.price} /></label>
      {errors.price && <small style={{ color: 'crimson' }}>{errors.price}</small>}
      <button disabled={saving}>{saving ? 'Сохраняем…' : 'Сохранить'}</button>
    </Form>
  );
}

function Login() {
  const result = useActionData();
  return (
    <Form method="post" style={{ display: 'grid', gap: 6, maxWidth: 280 }}>
      <h1>Вход</h1>
      {result?.error && <p role="alert" style={{ color: 'crimson' }}>{result.error}</p>}
      <label>Email <input name="email" defaultValue="user1@shop.test" /></label>
      <label>Пароль <input name="password" type="password" defaultValue="secret" /></label>
      <button>Войти</button>
    </Form>
  );
}

function RouteProblem() {
  const error = useRouteError();
  return (
    <p role="alert" style={{ color: 'crimson' }}>
      {isRouteErrorResponse(error) ? error.status + ' · ' + error.data : 'Что-то сломалось: ' + error.message}
    </p>
  );
}

// ── router.jsx ───────────────────────────────────────────────────────────────────────────────────
const router = createMemoryRouter([
  {
    path: '/',
    Component: Layout,
    handle: { crumb: 'Главная' },
    ErrorBoundary: RouteProblem,
    children: [
      { index: true, loader: () => redirect('/products') },
      { path: 'login', Component: Login, action: loginAction },
      {
        path: 'products',
        handle: { crumb: 'Товары' },
        children: [
          { index: true, loader: listLoader, Component: Products },
          {
            path: ':id',
            id: 'product',
            loader: productLoader,
            handle: { crumb: (product) => product.title },
            children: [
              { index: true, Component: Product },
              { path: 'edit', loader: ({ request }) => requireUser(request), Component: EditProduct, action: editAction, handle: { crumb: 'Редактирование' } },
              { path: 'like', action: likeAction },
            ],
          },
        ],
      },
      {
        path: 'admin',
        handle: { crumb: 'Админка' },
        loader: ({ request }) => requireUser(request, 'admin'),
        children: [{ path: 'users', handle: { crumb: 'Пользователи' }, element: <h1>Пользователи</h1> }],
      },
    ],
  },
], { initialEntries: ['/products'] });

// ── Журнал запросов и кнопка «сломать» (только для обучения) ──────────────────────────────────────
export default function App() {
  const [, tick] = useState(0);
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <AddressBar router={router} />
      <RouterProvider router={router} />
      <div style={{ fontSize: 12 }}>
        <button onClick={() => { api.failNext(1, 500); tick((n) => n + 1); }}>Сломать следующий запрос</button>{' '}
        <button onClick={() => tick((n) => n + 1)}>Обновить журнал</button>
        <ol style={{ margin: '6px 0 0', paddingLeft: 18 }}>
          {api.log.slice(-6).map((r, i) => (
            <li key={i}>{r.method} {r.url} → {r.end === -1 ? '…' : r.status === -1 ? 'отменён' : r.status}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
`,
});
