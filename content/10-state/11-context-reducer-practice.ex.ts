import { exercise, playground, quiz } from '../../src/data/types';

// Общая модель корзины (повторяется в заготовках, чтобы каждая задача читалась сама по себе):
//   товар:   { id, title, price, stock }            — цена в рублях, stock — сколько есть на складе
//   позиция: { id, title, price, stock, qty }       — товар + сколько штук в корзине
//   items:   массив позиций в порядке добавления

export const cartReducer = exercise({
  id: 'context-reducer-practice-cart-reducer',
  title: 'Редьюсер корзины: добавить, количество, удалить, очистить',
  level: 'M',
  starter: `
// Корзина — массив позиций: { id, title, price, stock, qty }.
// Действия (объекты с полем type):
//   { type: 'add', product }       product = { id, title, price, stock }
//       — товара ещё нет в корзине: новая позиция { id, title, price, stock, qty: 1 } в КОНЕЦ массива;
//       — товар уже есть: qty + 1, но не больше stock;
//       — на складе нет (stock < 1) или уже набрали stock штук: ничего не менять;
//   { type: 'setQty', id, qty }    — поставить количество: qty <= 0 убирает позицию, qty больше stock режется до stock;
//   { type: 'remove', id }         — убрать позицию;
//   { type: 'clear' }              — очистить корзину;
//   любое другое type              — бросить Error('Неизвестное действие: ' + type).
// Правила редьюсера: НЕ менять старый массив и объекты в нём (тест их замораживает);
// если действие ничего не изменило (неизвестный id, лимит склада, пустая корзина и clear) — вернуть ТОТ ЖЕ массив
// (тогда React пропустит перерисовку).
function cartReducer(items, action) {
  return items;
}

// Итоги, вычисляемые из items (в состоянии они НЕ хранятся):
//   count    — сколько штук всего (сумма qty);
//   subtotal — сумма price * qty.
function cartTotals(items) {
  return { count: 0, subtotal: 0 };
}
`,
  solution: `
function cartReducer(items, action) {
  switch (action.type) {
    case 'add': {
      const { product } = action;
      const found = items.find((i) => i.id === product.id);
      if (!found) {
        if (product.stock < 1) return items;
        const { id, title, price, stock } = product;
        return [...items, { id, title, price, stock, qty: 1 }];
      }
      if (found.qty >= found.stock) return items;
      return items.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i));
    }
    case 'setQty': {
      const found = items.find((i) => i.id === action.id);
      if (!found) return items;
      if (action.qty <= 0) return items.filter((i) => i !== found);
      const qty = Math.min(action.qty, found.stock);
      if (qty === found.qty) return items;
      return items.map((i) => (i === found ? { ...i, qty } : i));
    }
    case 'remove':
      return items.some((i) => i.id === action.id) ? items.filter((i) => i.id !== action.id) : items;
    case 'clear':
      return items.length ? [] : items;
    default:
      throw new Error('Неизвестное действие: ' + action.type);
  }
}

function cartTotals(items) {
  return {
    count: items.reduce((n, i) => n + i.qty, 0),
    subtotal: items.reduce((sum, i) => sum + i.price * i.qty, 0),
  };
}
`,
  tests: `
const deepFreeze = (items) => {
  items.forEach((i) => Object.freeze(i));
  return Object.freeze(items);
};
const PHONE = { id: 1, title: 'Телефон', price: 1000, stock: 3, description: 'лишнее поле' };
const WATCH = { id: 2, title: 'Часы', price: 250, stock: 1 };

it('add: новая позиция в конце, лишние поля товара не попадают в корзину', () => {
  const one = cartReducer(deepFreeze([]), { type: 'add', product: PHONE });
  expect(one).toEqual([{ id: 1, title: 'Телефон', price: 1000, stock: 3, qty: 1 }]);
  const two = cartReducer(deepFreeze(one), { type: 'add', product: WATCH });
  expect(two.map((i) => i.id)).toEqual([1, 2]);
});

it('add: тот же товар увеличивает qty, но не выше stock', () => {
  let items = deepFreeze([]);
  for (let k = 0; k < 5; k++) items = deepFreeze(cartReducer(items, { type: 'add', product: PHONE }));
  expect(items).toHaveLength(1);
  expect(items[0].qty).toBe(3);
});

it('add: нет на складе — корзина та же (та же ссылка)', () => {
  const items = deepFreeze([]);
  expect(cartReducer(items, { type: 'add', product: { id: 9, title: 'Пусто', price: 5, stock: 0 } })).toBe(items);
  const full = deepFreeze([{ ...WATCH, qty: 1 }]);
  expect(cartReducer(full, { type: 'add', product: WATCH })).toBe(full);
});

it('setQty: ставит количество, режет до stock, ноль и минус убирают', () => {
  const items = deepFreeze([{ ...PHONE, description: undefined, qty: 1 }, { ...WATCH, qty: 1 }]);
  expect(cartReducer(items, { type: 'setQty', id: 1, qty: 2 })[0].qty).toBe(2);
  expect(cartReducer(items, { type: 'setQty', id: 1, qty: 99 })[0].qty).toBe(3);
  expect(cartReducer(items, { type: 'setQty', id: 1, qty: 0 }).map((i) => i.id)).toEqual([2]);
  expect(cartReducer(items, { type: 'setQty', id: 2, qty: -4 }).map((i) => i.id)).toEqual([1]);
});

it('setQty: чужой id и то же количество — та же ссылка', () => {
  const items = deepFreeze([{ ...PHONE, description: undefined, qty: 2 }]);
  expect(cartReducer(items, { type: 'setQty', id: 77, qty: 1 })).toBe(items);
  expect(cartReducer(items, { type: 'setQty', id: 1, qty: 2 })).toBe(items);
  expect(cartReducer(items, { type: 'setQty', id: 1, qty: 50 })[0].qty).toBe(3);
});

it('remove и clear', () => {
  const items = deepFreeze([{ ...PHONE, description: undefined, qty: 1 }, { ...WATCH, qty: 1 }]);
  expect(cartReducer(items, { type: 'remove', id: 1 }).map((i) => i.id)).toEqual([2]);
  expect(cartReducer(items, { type: 'remove', id: 55 })).toBe(items);
  expect(cartReducer(items, { type: 'clear' })).toEqual([]);
  const empty = deepFreeze([]);
  expect(cartReducer(empty, { type: 'clear' })).toBe(empty);
});

it('неизвестное действие — исключение с понятным текстом', () => {
  expect(() => cartReducer([], { type: 'bogus' })).toThrow('Неизвестное действие: bogus');
});

it('cartTotals считает штуки и сумму', () => {
  expect(cartTotals([])).toEqual({ count: 0, subtotal: 0 });
  const items = [{ ...PHONE, qty: 2 }, { ...WATCH, qty: 1 }];
  expect(cartTotals(items)).toEqual({ count: 3, subtotal: 2250 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Редьюсер — чистая функция «было + событие = стало»',
        text: 'Он получает старый массив и объект-действие, возвращает новый массив. Ничего не читает снаружи, ничего не пишет, не меняет аргументы. Поэтому его проверяют обычным `expect(cartReducer(items, action))` без React.',
        code: `function cartReducer(items, action) {
  switch (action.type) { … }
}`,
      },
      {
        title: 'Поиск позиции и ветка «нет в корзине»',
        text: 'Сначала найди позицию по `id`. Нет — новая в конец, но только если на складе есть хоть одна штука. Поля копируй явно (`{ id, title, price, stock, qty: 1 }`): `...product` утащил бы в корзину и `description`, и всё, что добавят в товар завтра.',
        code: `const found = items.find((i) => i.id === product.id);
if (!found) { if (product.stock < 1) return items; … }`,
      },
      {
        title: 'Новая позиция — через map, а не через мутацию',
        text: '`items.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i))` создаёт новый массив и новый объект только для изменённой позиции; остальные остаются теми же ссылками. Тест замораживает данные: `found.qty++` бросит ошибку.',
      },
      {
        title: '«Ничего не изменилось» = вернуть то же',
        text: 'Лимит склада, неизвестный id, `clear` пустой корзины — всё это `return items`. `useReducer` сравнивает старое и новое состояние через `Object.is` и при той же ссылке пропускает перерисовку. Если вернуть копию `[...items]`, перерисуются все потребители контекста впустую.',
      },
      {
        title: 'Неизвестное действие — исключение',
        text: 'В `default` бросай `Error`. Редьюсер, который молча возвращает `items`, скрывает опечатку (`"ad"` вместо `"add"`): кнопка «не работает», а ошибки нет.',
        code: `default: throw new Error('Неизвестное действие: ' + action.type);`,
      },
    ],
    mistakes: [
      '`found.qty++` или `items.push(...)`: меняется старый массив — `useReducer` увидит ту же ссылку и не перерисует, а в StrictMode редьюсер вызовут дважды, и количество вырастет на 2.',
      'Хранить `count` и `subtotal` в состоянии рядом с `items`: любое действие должно обновлять три поля, и однажды одно забудут. Производное считают функцией `cartTotals(items)`.',
      '`...product` при создании позиции: в корзину попадают лишние поля, а позже из-за этого ломается сохранение и сравнение.',
      'Забыть ограничение `stock` в `setQty`: поле ввода количества позволит заказать 50 штук при остатке 3.',
    ],
  },
  hints: [
    'Разбери по `action.type` через `switch`. В каждой ветке сначала найди позицию: `items.find((i) => i.id === …)`.',
    'Новая позиция — `[...items, { id, title, price, stock, qty: 1 }]`; изменить одну — `items.map((i) => (i === found ? { ...i, qty } : i))`.',
    'Для «та же ссылка» проверяй условия ДО построения нового массива: `if (qty === found.qty) return items;`.',
    '`reduce`: `items.reduce((n, i) => n + i.qty, 0)` для штук и `… + i.price * i.qty` для суммы.',
  ],
});

export const promoCode = exercise({
  id: 'context-reducer-practice-promo-code',
  title: 'Промокод: храним код, а скидку считаем',
  level: 'M',
  starter: `
// Таблица промокодов (код — в верхнем регистре):
const PROMOS = {
  SAVE10: { type: 'percent', value: 10 },                                          // −10 %
  MINUS500: { type: 'fixed', value: 500, minSubtotal: 3000 },                      // −500 ₽, если в корзине от 3000 ₽
  BIGSALE: { type: 'percent', value: 30, minSubtotal: 10000, maxDiscount: 2000 },  // −30 %, но не больше 2000 ₽, от 10000 ₽
  GIFT1500: { type: 'fixed', value: 1500 },                                        // подарочный сертификат: −1500 ₽ без минимума
};

// priceCart(items, code) — итоги заказа. items — позиции { price, qty, … }, code — то, что ввёл пользователь
// (строка, может быть с пробелами и в любом регистре, а может быть пустой или null).
// Возвращает { subtotal, discount, total, status, need }:
//   subtotal — сумма price * qty;
//   status   — 'none' (кода нет или он пустой после trim), 'unknown' (кода нет в таблице),
//              'min' (корзина дешевле minSubtotal; need = сколько рублей не хватает), 'ok' (скидка применена);
//   discount — 0 для всех статусов, кроме 'ok'. Процент: Math.round(subtotal * value / 100), затем не больше maxDiscount
//              (если он есть). Фиксированная сумма — value. Скидка не может быть больше subtotal;
//   total    — subtotal - discount;
//   need     — 0 для всех статусов, кроме 'min'.
// Важно: функция чистая и вызывается на каждом рендере — в состоянии хранится только строка code, а не скидка.
function priceCart(items, code) {
  return { subtotal: 0, discount: 0, total: 0, status: 'none', need: 0 };
}
`,
  solution: `
const PROMOS = {
  SAVE10: { type: 'percent', value: 10 },
  MINUS500: { type: 'fixed', value: 500, minSubtotal: 3000 },
  BIGSALE: { type: 'percent', value: 30, minSubtotal: 10000, maxDiscount: 2000 },
  GIFT1500: { type: 'fixed', value: 1500 },
};

function priceCart(items, code) {
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  const result = (status, discount = 0, need = 0) => ({ subtotal, discount, total: subtotal - discount, status, need });
  const key = (code ?? '').trim().toUpperCase();
  if (!key) return result('none');
  const promo = PROMOS[key];
  if (!promo) return result('unknown');
  if (promo.minSubtotal && subtotal < promo.minSubtotal) return result('min', 0, promo.minSubtotal - subtotal);
  let discount = promo.type === 'percent' ? Math.round((subtotal * promo.value) / 100) : promo.value;
  if (promo.maxDiscount !== undefined) discount = Math.min(discount, promo.maxDiscount);
  return result('ok', Math.min(discount, subtotal));
}
`,
  tests: `
const cart = (...prices) => prices.map((price, id) => ({ id, price, qty: 1 }));

it('без кода и с пустым кодом — скидки нет', () => {
  expect(priceCart(cart(1000, 500), null)).toEqual({ subtotal: 1500, discount: 0, total: 1500, status: 'none', need: 0 });
  expect(priceCart(cart(1000), '   ').status).toBe('none');
  expect(priceCart(cart(1000), undefined).status).toBe('none');
});

it('сумма учитывает количество', () => {
  const items = [{ id: 1, price: 300, qty: 3 }, { id: 2, price: 50, qty: 2 }];
  expect(priceCart(items, null).subtotal).toBe(1000);
});

it('процентная скидка округляется до рубля', () => {
  expect(priceCart(cart(999), 'SAVE10')).toEqual({ subtotal: 999, discount: 100, total: 899, status: 'ok', need: 0 });
  expect(priceCart(cart(1000, 2000), 'SAVE10').discount).toBe(300);
});

it('код нечувствителен к регистру и пробелам', () => {
  expect(priceCart(cart(1000), '  save10 ').status).toBe('ok');
  expect(priceCart(cart(1000), '  save10 ').discount).toBe(100);
});

it('неизвестный код', () => {
  expect(priceCart(cart(1000), 'WRONG')).toEqual({ subtotal: 1000, discount: 0, total: 1000, status: 'unknown', need: 0 });
});

it('минимальная сумма: скидки нет, need — сколько не хватает; ровно минимум проходит', () => {
  expect(priceCart(cart(2500), 'MINUS500')).toEqual({ subtotal: 2500, discount: 0, total: 2500, status: 'min', need: 500 });
  expect(priceCart(cart(3000), 'MINUS500')).toEqual({ subtotal: 3000, discount: 500, total: 2500, status: 'ok', need: 0 });
});

it('потолок скидки maxDiscount', () => {
  expect(priceCart(cart(10000), 'BIGSALE').discount).toBe(2000);
  expect(priceCart(cart(50000), 'BIGSALE')).toMatchObject({ discount: 2000, total: 48000 });
  expect(priceCart(cart(9000), 'BIGSALE')).toMatchObject({ status: 'min', need: 1000, discount: 0 });
});

it('скидка не больше суммы корзины, пустая корзина не уходит в минус', () => {
  expect(priceCart([], 'SAVE10')).toEqual({ subtotal: 0, discount: 0, total: 0, status: 'ok', need: 0 });
  expect(priceCart(cart(100), 'SAVE10').total).toBe(90);
  expect(priceCart(cart(1000), 'GIFT1500')).toEqual({ subtotal: 1000, discount: 1000, total: 0, status: 'ok', need: 0 });
  expect(priceCart(cart(2000), 'GIFT1500')).toMatchObject({ discount: 1500, total: 500 });
});

it('цена корзины меняется — тот же код пересчитывается сам (код — состояние, скидка — производное)', () => {
  const code = 'MINUS500';
  expect(priceCart(cart(3500), code).total).toBe(3000);
  expect(priceCart(cart(2000), code).status).toBe('min');
  expect(priceCart(cart(2000, 1500), code).total).toBe(3000);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранить: код, а не скидку',
        text: 'Пользователь ввёл `MINUS500` при корзине на 3500 ₽. Если сохранить «скидка 500», то после удаления товара (корзина 2000 ₽) скидка останется — промокод вроде бы не должен работать. Хранят **введённое пользователем** (строку), а всё, что вытекает из него и из `items`, считают функцией на каждом рендере.',
      },
      {
        title: 'Нормализация ввода',
        text: '`(code ?? "").trim().toUpperCase()` — `null`, пробелы и регистр сводятся к одному ключу. Пустая строка после `trim` — статус `none`, это не «неизвестный код»: пока человек ничего не ввёл, ругаться нельзя.',
        code: `const key = (code ?? '').trim().toUpperCase();
if (!key) return result('none');`,
      },
      {
        title: 'Порядок проверок',
        text: 'Сначала «есть ли такой код» (`unknown`), потом «хватает ли суммы» (`min`), потом сама скидка. Каждая проверка отсекает случай до расчёта, так что в расчёте остаются только корректные данные.',
      },
      {
        title: 'Проценты и потолки',
        text: 'Скидка 10 % от 999 ₽ = 99,9 ₽ → `Math.round` → 100 ₽. Потом `Math.min(discount, maxDiscount)`: 30 % от 50000 = 15000, но потолок 2000. Последняя защита — `Math.min(discount, subtotal)`: фиксированная скидка не должна увести заказ в минус.',
        code: `let discount = promo.type === 'percent' ? Math.round((subtotal * promo.value) / 100) : promo.value;
if (promo.maxDiscount !== undefined) discount = Math.min(discount, promo.maxDiscount);
return result('ok', Math.min(discount, subtotal));`,
      },
    ],
    mistakes: [
      'Сохранить скидку в состоянии корзины: она устареет при любом изменении `items` и придётся вручную пересчитывать в каждом редьюсере.',
      'Сравнивать `code === "SAVE10"` без `trim` и `toUpperCase`: пользователь вставил код с пробелом из письма — «неизвестный промокод».',
      'Проверять потолок как `if (promo.maxDiscount)`: потолок `0` (скидка запрещена) посчитается как «потолка нет». Надёжнее `!== undefined`.',
      'Не обработать пустую корзину: `Math.round(0 * 10 / 100)` даёт 0, а фиксированный код дал бы отрицательный итог.',
    ],
  },
  hints: [
    'Сначала посчитай `subtotal`, потом разбирай код: нет кода → нет в таблице → мало денег → считаем.',
    'Помощник `result(status, discount = 0, need = 0)` избавит от пяти одинаковых литералов.',
    'Потолки применяются по очереди: проценты → `Math.min(…, maxDiscount)` → `Math.min(…, subtotal)`.',
  ],
});

export const splitProviders = exercise({
  id: 'context-reducer-practice-split-providers',
  title: 'Два контекста: данные отдельно, dispatch отдельно',
  level: 'M',
  env: 'react',
  starter: `
import { createContext, useContext, useReducer } from 'react';

// Корзина из двух полей: { id, qty }. Редьюсер уже готов.
function reducer(items, action) {
  switch (action.type) {
    case 'add':
      return items.some((i) => i.id === action.id)
        ? items.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i))
        : [...items, { id: action.id, qty: 1 }];
    case 'remove':
      return items.filter((i) => i.id !== action.id);
    default:
      return items;
  }
}

// Сейчас в одном контексте лежат и данные, и dispatch: объект { items, dispatch } новый на каждый рендер провайдера.
const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(reducer, []);
  return <CartContext value={{ items, dispatch }}>{children}</CartContext>;
}

// Задание:
// 1. Раздели контекст на ДВА: ItemsContext (значение — массив items) и DispatchContext (значение — dispatch).
//    Компонент, который читает только dispatch, не должен перерисовываться при изменении корзины.
// 2. useCartItems() и useCartDispatch() вне <CartProvider> бросают
//    Error('useCartItems нужен внутри <CartProvider>') / Error('useCartDispatch нужен внутри <CartProvider>').
export const useCartItems = () => useContext(CartContext).items;
export const useCartDispatch = () => useContext(CartContext).dispatch;
`,
  solution: `
import { createContext, useContext, useReducer } from 'react';

function reducer(items, action) {
  switch (action.type) {
    case 'add':
      return items.some((i) => i.id === action.id)
        ? items.map((i) => (i.id === action.id ? { ...i, qty: i.qty + 1 } : i))
        : [...items, { id: action.id, qty: 1 }];
    case 'remove':
      return items.filter((i) => i.id !== action.id);
    default:
      return items;
  }
}

const ItemsContext = createContext(null);
const DispatchContext = createContext(null);

export function CartProvider({ children }) {
  const [items, dispatch] = useReducer(reducer, []);
  return (
    <DispatchContext value={dispatch}>
      <ItemsContext value={items}>{children}</ItemsContext>
    </DispatchContext>
  );
}

export function useCartItems() {
  const items = useContext(ItemsContext);
  if (items === null) throw new Error('useCartItems нужен внутри <CartProvider>');
  return items;
}

export function useCartDispatch() {
  const dispatch = useContext(DispatchContext);
  if (dispatch === null) throw new Error('useCartDispatch нужен внутри <CartProvider>');
  return dispatch;
}
`,
  tests: `
let tBadgeRenders = 0;
let tButtonRenders = 0;

function TBadge() {
  tBadgeRenders++;
  const items = useCartItems();
  return <output aria-label="штук">{items.reduce((n, i) => n + i.qty, 0)}</output>;
}

function TAddButton({ id }) {
  tButtonRenders++;
  const dispatch = useCartDispatch();
  return <button onClick={() => dispatch({ type: 'add', id })}>Добавить {id}</button>;
}

function TApp() {
  return (
    <CartProvider>
      <TBadge />
      <TAddButton id={1} />
      <TAddButton id={2} />
    </CartProvider>
  );
}

beforeEach(() => {
  tBadgeRenders = 0;
  tButtonRenders = 0;
});

it('корзина работает: кнопки меняют счётчик', () => {
  render(<TApp />);
  expect(screen.getByLabelText('штук')).toHaveTextContent('0');
  fireEvent.click(screen.getByText('Добавить 1'));
  fireEvent.click(screen.getByText('Добавить 1'));
  fireEvent.click(screen.getByText('Добавить 2'));
  expect(screen.getByLabelText('штук')).toHaveTextContent('3');
});

it('кнопки, читающие только dispatch, НЕ перерисовываются при изменении корзины', () => {
  render(<TApp />);
  const badgeBefore = tBadgeRenders;
  const buttonsBefore = tButtonRenders;
  fireEvent.click(screen.getByText('Добавить 1'));
  fireEvent.click(screen.getByText('Добавить 2'));
  expect(tBadgeRenders).toBeGreaterThan(badgeBefore);
  expect(tButtonRenders).toBe(buttonsBefore);
});

it('dispatch — одна и та же функция между рендерами', () => {
  const seen = [];
  function Spy() {
    seen.push(useCartDispatch());
    useCartItems();
    return null;
  }
  function Add() {
    const dispatch = useCartDispatch();
    return <button onClick={() => dispatch({ type: 'add', id: 5 })}>go</button>;
  }
  render(<CartProvider><Spy /><Add /></CartProvider>);
  fireEvent.click(screen.getByText('go'));
  fireEvent.click(screen.getByText('go'));
  expect(seen.length).toBeGreaterThan(2);
  expect(new Set(seen).size).toBe(1);
});

it('вне провайдера хуки бросают понятные ошибки', () => {
  const original = console.error;
  console.error = () => {};
  try {
    expect(() => renderHook(() => useCartItems())).toThrow('useCartItems нужен внутри <CartProvider>');
    expect(() => renderHook(() => useCartDispatch())).toThrow('useCartDispatch нужен внутри <CartProvider>');
  } finally {
    console.error = original;
  }
});

it('пустая корзина — это [], а не «нет провайдера» (проверка null, а не !items)', () => {
  const { result } = renderHook(() => useCartItems(), { wrapper: CartProvider });
  expect(result.current).toEqual([]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему один контекст перерисовывает лишних',
        text: 'Провайдер вызывается заново при каждом изменении корзины и создаёт `{ items, dispatch }` — новый объект. React сравнивает `value` по ссылке (`Object.is`): ссылка другая — все, кто читает контекст через `useContext`, перерисовываются. Кнопке «Добавить» нужен только `dispatch`, но подписана она на весь объект.',
      },
      {
        title: 'Два канала — две подписки',
        text: '`ItemsContext` содержит массив, `DispatchContext` — функцию. `dispatch` из `useReducer` React гарантирует неизменным на всё время жизни компонента, значит значение `DispatchContext` не меняется никогда, и подписчики на него не просыпаются.',
        code: `<DispatchContext value={dispatch}>
  <ItemsContext value={items}>{children}</ItemsContext>
</DispatchContext>`,
      },
      {
        title: 'Хуки с проверкой',
        text: 'Значение по умолчанию у обоих контекстов — `null`. Хук проверяет `=== null` (не `!items`: пустой массив — нормальная корзина) и бросает ошибку с именем хука. Без проверки `useContext` молча вернул бы `null`, а упало бы позже и в другом месте: «Cannot read properties of null».',
        code: `if (items === null) throw new Error('useCartItems нужен внутри <CartProvider>');`,
      },
      {
        title: 'Порядок вложенности не важен',
        text: 'Какой провайдер снаружи — без разницы: потребитель берёт значение ближайшего провайдера **своего** контекста. А вот `children` из пропсов провайдера React перерисовывает только если они сами читают контекст: `children` — те же элементы, что передал родитель, и без подписки их функции не вызываются.',
      },
    ],
    mistakes: [
      'Оставить объект `{ items, dispatch }` и «просто обернуть его в `useMemo`»: он всё равно меняется вместе с `items`, и кнопки перерисовываются.',
      'Проверка `if (!items) throw …`: пустой массив — не `null`, но если бы корзина была `0` или `""`, проверка бы ложно сработала. Для «контекст не задан» сравнивай именно с `null`.',
      'Класть `useReducer` не в провайдер, а выше по дереву и передавать `items` и `dispatch` пропсами: провайдер теряет смысл, а родитель перерисовывается на каждое действие.',
      'Считать, что `memo` на кнопке спасёт: `memo` не останавливает перерисовку от контекста, подписка живёт внутри компонента.',
    ],
  },
  hints: [
    'Нужны два вызова `createContext(null)` и два вложенных провайдера в `CartProvider`.',
    '`<DispatchContext value={dispatch}>` — в React 19 провайдером служит сам контекст.',
    'Хук: `const x = useContext(Ctx); if (x === null) throw new Error(…); return x;`.',
  ],
});

export const valueMemoBug = exercise({
  id: 'context-reducer-practice-value-memo-bug',
  title: 'Корзина тормозит: счётчик перерисовывается при открытии панели',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { createContext, useCallback, useContext, useMemo, useState } from 'react';

// Баг из тикета: «когда открываешь и закрываешь мини-корзину, перерисовывается ВЕСЬ интерфейс, где есть счётчик корзины».
// Провайдер держит и корзину, и флаг «панель открыта» — а value собирается заново на каждый рендер.
const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const add = (product) => setItems([...items, product]);
  const remove = (id) => setItems(items.filter((i) => i.id !== id));

  return (
    <CartContext value={{ items, add, remove }}>
      <button onClick={() => setDrawerOpen(!drawerOpen)}>{drawerOpen ? 'Закрыть корзину' : 'Открыть корзину'}</button>
      {drawerOpen && <aside>Мини-корзина: {items.length} шт.</aside>}
      {children}
    </CartContext>
  );
}

export const useCart = () => useContext(CartContext);

export let renders = 0; // не удаляй: тест считает перерисовки счётчика

export function CartCount() {
  renders++;
  const { items } = useCart();
  return <output aria-label="в корзине">{items.length}</output>;
}

export default function Page() {
  const { add } = useCart();
  return <button onClick={() => add({ id: Math.random() })}>Купить</button>;
}
`,
  solution: `
import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const add = useCallback((product) => setItems((prev) => [...prev, product]), []);
  const remove = useCallback((id) => setItems((prev) => prev.filter((i) => i.id !== id)), []);
  const value = useMemo(() => ({ items, add, remove }), [items, add, remove]);

  return (
    <CartContext value={value}>
      <button onClick={() => setDrawerOpen(!drawerOpen)}>{drawerOpen ? 'Закрыть корзину' : 'Открыть корзину'}</button>
      {drawerOpen && <aside>Мини-корзина: {items.length} шт.</aside>}
      {children}
    </CartContext>
  );
}

export const useCart = () => useContext(CartContext);

export let renders = 0; // не удаляй: тест считает перерисовки счётчика

export function CartCount() {
  renders++;
  const { items } = useCart();
  return <output aria-label="в корзине">{items.length}</output>;
}

export default function Page() {
  const { add } = useCart();
  return <button onClick={() => add({ id: Math.random() })}>Купить</button>;
}
`,
  tests: `
function TApp() {
  return (
    <CartProvider>
      <CartCount />
      <Page />
    </CartProvider>
  );
}

beforeEach(() => {
  renders = 0;
});

it('корзина работает: покупка меняет счётчик', () => {
  render(<TApp />);
  fireEvent.click(screen.getByText('Купить'));
  fireEvent.click(screen.getByText('Купить'));
  expect(screen.getByLabelText('в корзине')).toHaveTextContent('2');
});

it('открытие и закрытие панели НЕ перерисовывает счётчик', () => {
  render(<TApp />);
  const before = renders;
  fireEvent.click(screen.getByText('Открыть корзину'));
  expect(screen.getByText(/Мини-корзина: 0 шт/)).toBeInTheDocument();
  fireEvent.click(screen.getByText('Закрыть корзину'));
  fireEvent.click(screen.getByText('Открыть корзину'));
  expect(renders).toBe(before);
});

it('добавление перерисовывает счётчик ровно один раз', () => {
  render(<TApp />);
  const before = renders;
  fireEvent.click(screen.getByText('Купить'));
  expect(renders).toBe(before + 1);
});

it('несколько добавлений подряд после открытия панели не теряются (нет «устаревшего» add)', () => {
  render(<TApp />);
  fireEvent.click(screen.getByText('Открыть корзину'));
  fireEvent.click(screen.getByText('Купить'));
  fireEvent.click(screen.getByText('Купить'));
  fireEvent.click(screen.getByText('Купить'));
  expect(screen.getByLabelText('в корзине')).toHaveTextContent('3');
  expect(screen.getByText(/Мини-корзина: 3 шт/)).toBeInTheDocument();
});

it('add и remove — стабильные функции', () => {
  const adds = [];
  function Spy() {
    adds.push(useCart().add);
    return null;
  }
  render(<CartProvider><Spy /><Page /></CartProvider>);
  fireEvent.click(screen.getByText('Купить'));
  fireEvent.click(screen.getByText('Купить'));
  expect(adds.length).toBeGreaterThan(2);
  expect(new Set(adds).size).toBe(1);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что происходит при клике «Открыть корзину»',
        text: 'Клик меняет `drawerOpen` — состояние провайдера. Провайдер перерисовывается, и строка `value={{ items, add, remove }}` создаёт **новый объект**. Содержимое то же самое, но ссылка другая; React сравнивает по ссылке и считает значение изменившимся. Все потребители контекста перерисовываются, хотя корзина не менялась.',
      },
      {
        title: 'Лечение первое: useMemo для value',
        text: '`useMemo(() => ({ items, add, remove }), [items, add, remove])` возвращает прежний объект, пока `items`, `add` и `remove` те же. Переключение `drawerOpen` их не трогает — ссылка сохраняется, потребители спят.',
        code: `const value = useMemo(() => ({ items, add, remove }), [items, add, remove]);`,
      },
      {
        title: 'Лечение второе: стабильные функции',
        text: '`add` и `remove` — тоже новые функции на каждый рендер. Если они в зависимостях `useMemo`, объект пересоздастся всё равно. Оберни их в `useCallback`. А чтобы `[]` в зависимостях был честным, внутри используй функциональное обновление: `setItems((prev) => […prev, product])`, а не `setItems([...items, product])` — иначе функция запомнит устаревший `items`.',
        code: `const add = useCallback((product) => setItems((prev) => [...prev, product]), []);`,
      },
      {
        title: 'Альтернатива: вынести лишнее состояние',
        text: 'Флаг `drawerOpen` вообще не нужен провайдеру. Вынеси кнопку и панель в отдельный компонент `MiniCart` со своим `useState` — провайдер перестанет перерисовываться из-за него. Это часто лучше, чем `useMemo`: убираем причину, а не лечим следствие. В этой задаче оставь панель в провайдере и вылечи мемоизацией, чтобы увидеть механику.',
      },
    ],
    mistakes: [
      '`useMemo(() => ({ items, add, remove }), [])` с пустым массивом: значение застрянет на пустой корзине — счётчик никогда не обновится.',
      'Мемоизировать `value`, но оставить `add` без `useCallback`: функция новая на каждый рендер, зависимость меняется, `useMemo` бесполезен.',
      '`useCallback(…, [items])` и внутри `setItems([...items, product])`: работает, но `add` новая после каждого добавления. Пока всё в одном контексте, разницы не видно (`items` всё равно меняется); а когда разнесёте данные и действия по двум контекстам (задача выше), такой `add` будет будить всех, кто только покупает.',
      'Решать `memo(CartCount)`: пропсов у счётчика нет, перерисовывает его контекст, а `memo` от контекста не защищает.',
    ],
  },
  hints: [
    'Ищи в провайдере всё, что создаётся заново на каждый рендер и попадает в `value`.',
    '`const value = useMemo(() => ({ … }), [зависимости])`, а функции — через `useCallback`.',
    'Внутри `add` бери предыдущее состояние из аргумента: `setItems((prev) => …)`.',
  ],
});

export const cartProvider = exercise({
  id: 'context-reducer-practice-cart-provider',
  title: '🔧 Провайдер корзины целиком: сохранение, два контекста, хук useCart',
  level: 'S',
  env: 'react',
  starter: `
import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';

// Редьюсер готов (из первой задачи урока): позиции { id, title, price, stock, qty }.
function cartReducer(items, action) {
  switch (action.type) {
    case 'add': {
      const { product } = action;
      const found = items.find((i) => i.id === product.id);
      if (!found) {
        if (product.stock < 1) return items;
        const { id, title, price, stock } = product;
        return [...items, { id, title, price, stock, qty: 1 }];
      }
      if (found.qty >= found.stock) return items;
      return items.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i));
    }
    case 'setQty': {
      const found = items.find((i) => i.id === action.id);
      if (!found) return items;
      if (action.qty <= 0) return items.filter((i) => i !== found);
      const qty = Math.min(action.qty, found.stock);
      if (qty === found.qty) return items;
      return items.map((i) => (i === found ? { ...i, qty } : i));
    }
    case 'remove':
      return items.some((i) => i.id === action.id) ? items.filter((i) => i.id !== action.id) : items;
    case 'clear':
      return items.length ? [] : items;
    default:
      throw new Error('Неизвестное действие: ' + action.type);
  }
}

// Допиши фичу:
//
// 1. readCart(storage) — прочитать корзину из storage.getItem('cart'): JSON-массив позиций.
//    Нет записи, битый JSON или не массив — вернуть []. Исключений наружу не бросать.
// 2. <CartProvider storage={…}> — storage по умолчанию window.localStorage. Корзина через useReducer(cartReducer, storage, readCart)
//    (ленивая инициализация: читаем хранилище ОДИН раз, а не на каждом рендере). Каждое изменение items записывается
//    в storage.setItem('cart', JSON.stringify(items)); если setItem бросил исключение (память переполнена) — приложение живёт дальше.
// 3. ДВА контекста: данные и dispatch (как в задаче «Два контекста»).
// 4. Хуки:
//      useCartItems()    → items            (вне провайдера — Error('useCartItems нужен внутри <CartProvider>'))
//      useCartDispatch() → dispatch         (вне провайдера — Error('useCartDispatch нужен внутри <CartProvider>'))
//      useCart()         → { items, count, subtotal, add(product), setQty(id, qty), remove(id), clear() }
//    count и subtotal — сумма qty и сумма price * qty; функции add/setQty/remove/clear обязаны быть ОДНИМИ И ТЕМИ ЖЕ
//    между рендерами (их кладут в зависимости эффектов и в memo-компоненты).
function readCart(storage) {
  return [];
}

export function CartProvider({ children, storage = window.localStorage }) {
  return children;
}

export function useCartItems() {
  return [];
}

export function useCartDispatch() {
  return () => {};
}

export function useCart() {
  return { items: [], count: 0, subtotal: 0, add() {}, setQty() {}, remove() {}, clear() {} };
}
`,
  solution: `
import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';

function cartReducer(items, action) {
  switch (action.type) {
    case 'add': {
      const { product } = action;
      const found = items.find((i) => i.id === product.id);
      if (!found) {
        if (product.stock < 1) return items;
        const { id, title, price, stock } = product;
        return [...items, { id, title, price, stock, qty: 1 }];
      }
      if (found.qty >= found.stock) return items;
      return items.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i));
    }
    case 'setQty': {
      const found = items.find((i) => i.id === action.id);
      if (!found) return items;
      if (action.qty <= 0) return items.filter((i) => i !== found);
      const qty = Math.min(action.qty, found.stock);
      if (qty === found.qty) return items;
      return items.map((i) => (i === found ? { ...i, qty } : i));
    }
    case 'remove':
      return items.some((i) => i.id === action.id) ? items.filter((i) => i.id !== action.id) : items;
    case 'clear':
      return items.length ? [] : items;
    default:
      throw new Error('Неизвестное действие: ' + action.type);
  }
}

function readCart(storage) {
  try {
    const parsed = JSON.parse(storage.getItem('cart'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const ItemsContext = createContext(null);
const DispatchContext = createContext(null);

export function CartProvider({ children, storage = window.localStorage }) {
  const [items, dispatch] = useReducer(cartReducer, storage, readCart);

  useEffect(() => {
    try {
      storage.setItem('cart', JSON.stringify(items));
    } catch {
      // память переполнена или хранилище запрещено — корзина живёт в памяти
    }
  }, [items, storage]);

  return (
    <DispatchContext value={dispatch}>
      <ItemsContext value={items}>{children}</ItemsContext>
    </DispatchContext>
  );
}

export function useCartItems() {
  const items = useContext(ItemsContext);
  if (items === null) throw new Error('useCartItems нужен внутри <CartProvider>');
  return items;
}

export function useCartDispatch() {
  const dispatch = useContext(DispatchContext);
  if (dispatch === null) throw new Error('useCartDispatch нужен внутри <CartProvider>');
  return dispatch;
}

export function useCart() {
  const items = useCartItems();
  const dispatch = useCartDispatch();
  const actions = useMemo(
    () => ({
      add: (product) => dispatch({ type: 'add', product }),
      setQty: (id, qty) => dispatch({ type: 'setQty', id, qty }),
      remove: (id) => dispatch({ type: 'remove', id }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [dispatch],
  );
  const count = items.reduce((n, i) => n + i.qty, 0);
  const subtotal = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return { items, count, subtotal, ...actions };
}
`,
  tests: `
const TPHONE = { id: 1, title: 'Телефон', price: 1000, stock: 3 };
const TWATCH = { id: 2, title: 'Часы', price: 250, stock: 5 };

const makeStorage = (initial = {}) => {
  const data = { ...initial };
  const calls = { get: 0, set: 0 };
  return {
    data,
    calls,
    getItem: (k) => { calls.get++; return k in data ? data[k] : null; },
    setItem: (k, v) => { calls.set++; data[k] = String(v); },
  };
};

function TCart() {
  const { items, count, subtotal, add, setQty, remove, clear } = useCart();
  return (
    <div>
      <output aria-label="штук">{count}</output>
      <output aria-label="сумма">{subtotal}</output>
      <output aria-label="позиций">{items.length}</output>
      <button onClick={() => add(TPHONE)}>+телефон</button>
      <button onClick={() => add(TWATCH)}>+часы</button>
      <button onClick={() => setQty(1, 2)}>телефон×2</button>
      <button onClick={() => remove(2)}>−часы</button>
      <button onClick={clear}>очистить</button>
    </div>
  );
}

it('корзина работает через useCart: итоги и действия', () => {
  render(<CartProvider storage={makeStorage()}><TCart /></CartProvider>);
  fireEvent.click(screen.getByText('+телефон'));
  fireEvent.click(screen.getByText('+часы'));
  fireEvent.click(screen.getByText('телефон×2'));
  expect(screen.getByLabelText('штук')).toHaveTextContent('3');
  expect(screen.getByLabelText('сумма')).toHaveTextContent('2250');
  fireEvent.click(screen.getByText('−часы'));
  expect(screen.getByLabelText('сумма')).toHaveTextContent('2000');
  fireEvent.click(screen.getByText('очистить'));
  expect(screen.getByLabelText('позиций')).toHaveTextContent('0');
});

it('при старте корзина восстанавливается из хранилища', () => {
  const stored = JSON.stringify([{ ...TPHONE, qty: 2 }]);
  render(<CartProvider storage={makeStorage({ cart: stored })}><TCart /></CartProvider>);
  expect(screen.getByLabelText('штук')).toHaveTextContent('2');
  expect(screen.getByLabelText('сумма')).toHaveTextContent('2000');
});

it('битый JSON и не-массив дают пустую корзину, а не падение', () => {
  render(<CartProvider storage={makeStorage({ cart: '{oops' })}><TCart /></CartProvider>);
  expect(screen.getByLabelText('позиций')).toHaveTextContent('0');
  cleanup();
  render(<CartProvider storage={makeStorage({ cart: '{"a":1}' })}><TCart /></CartProvider>);
  expect(screen.getByLabelText('позиций')).toHaveTextContent('0');
  cleanup();
  render(<CartProvider storage={makeStorage({ cart: 'null' })}><TCart /></CartProvider>);
  expect(screen.getByLabelText('позиций')).toHaveTextContent('0');
});

it('каждое изменение записывается в хранилище', () => {
  const storage = makeStorage();
  render(<CartProvider storage={storage}><TCart /></CartProvider>);
  fireEvent.click(screen.getByText('+телефон'));
  expect(JSON.parse(storage.data.cart)).toEqual([{ ...TPHONE, qty: 1 }]);
  fireEvent.click(screen.getByText('очистить'));
  expect(storage.data.cart).toBe('[]');
});

it('хранилище читается один раз (ленивая инициализация), а не на каждом рендере', () => {
  const storage = makeStorage();
  render(<CartProvider storage={storage}><TCart /></CartProvider>);
  fireEvent.click(screen.getByText('+телефон'));
  fireEvent.click(screen.getByText('+часы'));
  fireEvent.click(screen.getByText('телефон×2'));
  expect(storage.calls.get).toBe(1);
});

it('ошибка записи (память переполнена) не роняет приложение', () => {
  const storage = makeStorage();
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  render(<CartProvider storage={storage}><TCart /></CartProvider>);
  fireEvent.click(screen.getByText('+телефон'));
  expect(screen.getByLabelText('штук')).toHaveTextContent('1');
});

it('add, setQty, remove, clear — одни и те же функции между рендерами', () => {
  const seen = [];
  function Spy() {
    const c = useCart();
    seen.push([c.add, c.setQty, c.remove, c.clear]);
    return <button onClick={() => c.add(TPHONE)}>go</button>;
  }
  render(<CartProvider storage={makeStorage()}><Spy /></CartProvider>);
  fireEvent.click(screen.getByText('go'));
  fireEvent.click(screen.getByText('go'));
  expect(seen.length).toBeGreaterThan(2);
  for (let k = 0; k < 4; k++) expect(new Set(seen.map((s) => s[k])).size).toBe(1);
});

it('компонент, читающий только dispatch, не перерисовывается при изменении корзины', () => {
  let renders = 0;
  function OnlyAdd() {
    renders++;
    const dispatch = useCartDispatch();
    return <button onClick={() => dispatch({ type: 'add', product: TPHONE })}>только dispatch</button>;
  }
  render(<CartProvider storage={makeStorage()}><OnlyAdd /><TCart /></CartProvider>);
  const before = renders;
  fireEvent.click(screen.getByText('только dispatch'));
  fireEvent.click(screen.getByText('+часы'));
  expect(screen.getByLabelText('штук')).toHaveTextContent('2');
  expect(renders).toBe(before);
});

it('вне провайдера — понятные ошибки', () => {
  const original = console.error;
  console.error = () => {};
  try {
    expect(() => renderHook(() => useCart())).toThrow('useCartItems нужен внутри <CartProvider>');
    expect(() => renderHook(() => useCartDispatch())).toThrow('useCartDispatch нужен внутри <CartProvider>');
  } finally {
    console.error = original;
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Ленивая инициализация: читаем хранилище один раз',
        text: 'Третий аргумент `useReducer(reducer, начальный_аргумент, init)` — функция, которую React вызовет **один раз** при монтировании, передав ей второй аргумент. Здесь это `storage`, а `init` — `readCart`. Если написать `useReducer(cartReducer, readCart(storage))`, чтение и разбор JSON выполнялись бы на каждом рендере, хотя результат нужен только первый раз.',
        code: `const [items, dispatch] = useReducer(cartReducer, storage, readCart);`,
      },
      {
        title: 'readCart: любая порча данных — пустая корзина',
        text: 'В `localStorage` лежит то, что туда записали давным-давно: другая версия формата, обрезанный JSON, чужие данные. `JSON.parse` на плохой строке бросает исключение, а `JSON.parse("null")` возвращает `null`. Оборачиваем в `try/catch` и проверяем `Array.isArray`.',
        code: `try { const parsed = JSON.parse(storage.getItem('cart')); return Array.isArray(parsed) ? parsed : []; } catch { return []; }`,
      },
      {
        title: 'Запись — эффект на изменение items',
        text: 'Сохранение — побочное действие, ему место в `useEffect(…, [items, storage])`, а не в редьюсере (редьюсер чистый). Вызов в `try/catch`: при переполнении `setItem` бросает `QuotaExceededError`, и падать из-за этого корзине нельзя — пусть живёт в памяти.',
      },
      {
        title: 'Два контекста и составной хук',
        text: 'Данные и `dispatch` — в разных контекстах, как в предыдущей задаче. `useCart` — удобный «фасад» для компонентов, которым нужно всё: читает оба контекста, считает `count` и `subtotal` (производные, в состоянии их нет) и отдаёт готовые функции-обёртки над `dispatch`.',
      },
      {
        title: 'Стабильные функции — через useMemo от dispatch',
        text: 'Обёртки `add`, `setQty`, … создаются внутри `useMemo(() => ({ … }), [dispatch])`. `dispatch` не меняется, значит и обёртки остаются теми же. Потребитель смело кладёт `add` в зависимости эффекта или передаёт в `memo`-компонент: перерисовок и перезапусков эффектов не будет.',
        code: `const actions = useMemo(() => ({ add: (product) => dispatch({ type: 'add', product }), … }), [dispatch]);`,
      },
    ],
    mistakes: [
      '`useReducer(cartReducer, readCart(storage))`: чтение и парсинг на каждом рендере — тест «читается один раз» упадёт.',
      'Писать в `localStorage` прямо в редьюсере: побочное действие в чистой функции; в StrictMode редьюсер вызывается дважды, запись выполнится дважды.',
      'Забыть `try/catch` вокруг `JSON.parse` — битая запись роняет всё приложение белым экраном при старте.',
      'Возвращать из `useCart` новые функции на каждый рендер (`add: (p) => dispatch(…)` прямо в return): потребитель с `useEffect(…, [add])` будет перезапускаться на каждое изменение корзины.',
      'Положить в `useMemo` зависимость `items`: действия начнут пересоздаваться при каждом добавлении, хотя зависят только от `dispatch`.',
    ],
  },
  hints: [
    '`useReducer(cartReducer, storage, readCart)` — третий аргумент это функция «как получить начальное состояние из второго аргумента».',
    'Запись — `useEffect(() => { try { storage.setItem(\'cart\', JSON.stringify(items)); } catch {} }, [items, storage])`.',
    'Два контекста + хуки с проверкой `=== null` сделай так же, как в задаче «Два контекста».',
    'В `useCart` обёртки над `dispatch` собери в `useMemo(…, [dispatch])` и разверни в возвращаемый объект.',
  ],
});

export const contextQuiz = quiz({
  id: 'context-reducer-practice-context-quiz',
  level: 'M',
  question: 'Пользователь нажал «Купить». Какие из компонентов перерисуются (вызовутся заново)?',
  code: `const CartContext = createContext(null);

function CartProvider({ children }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  return (
    <CartContext value={{ items, dispatch }}>
      <Footer />
      {children}
    </CartContext>
  );
}

function Badge()     { const { items } = useContext(CartContext);    /* … */ }
function BuyButton() { const { dispatch } = useContext(CartContext); /* … */ }
function Header()    { /* не читает контекст */ }
function Footer()    { /* не читает контекст */ }

<CartProvider>
  <Header />
  <Badge />
  <BuyButton />
</CartProvider>`,
  options: [
    { text: '`Badge`', correct: true, explain: 'Читает контекст, значение (новый объект) изменилось.' },
    { text: '`BuyButton`', correct: true, explain: 'Нужен только `dispatch`, но подписан на весь объект `{ items, dispatch }`, а он новый — перерисуется.' },
    { text: '`Footer`', correct: true, explain: 'Он написан внутри `CartProvider`. Провайдер перерисовался, и его JSX создал новый элемент `<Footer />` — функция вызывается заново, хотя контекст Footer не читает.' },
    { text: '`Header`', explain: 'Он передан провайдеру как `children` снаружи: этот элемент создан в родителе, который не перерисовывался, ссылка на него та же, React его пропускает. Контекст Header не читает.' },
    { text: '`CartProvider` целиком не перерисуется — меняется только контекст', explain: 'Провайдер владеет состоянием `useReducer`; `dispatch` меняет именно его состояние — перерисовывается сам провайдер.' },
  ],
});

export const cartDemo = playground({
  id: 'context-reducer-practice-cart-demo',
  env: 'react',
  title: 'Магазин: корзина на Context + useReducer, счётчики перерисовок',
  code: `
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { api } from '@academy/api';

// ── features/cart/model.js — редьюсер и производные ───────────────────────────────────
function cartReducer(items, action) {
  switch (action.type) {
    case 'add': {
      const p = action.product;
      const found = items.find((i) => i.id === p.id);
      if (!found) return p.stock < 1 ? items : [...items, { id: p.id, title: p.title, price: p.price, stock: p.stock, qty: 1 }];
      if (found.qty >= found.stock) return items;
      return items.map((i) => (i === found ? { ...i, qty: i.qty + 1 } : i));
    }
    case 'setQty': {
      const found = items.find((i) => i.id === action.id);
      if (!found) return items;
      if (action.qty <= 0) return items.filter((i) => i !== found);
      const qty = Math.min(action.qty, found.stock);
      return qty === found.qty ? items : items.map((i) => (i === found ? { ...i, qty } : i));
    }
    case 'remove': return items.filter((i) => i.id !== action.id);
    case 'clear': return items.length ? [] : items;
    default: throw new Error('Неизвестное действие: ' + action.type);
  }
}
const PROMOS = { SAVE10: { type: 'percent', value: 10 }, MINUS500: { type: 'fixed', value: 500, minSubtotal: 3000 } };
function priceCart(items, code) {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const promo = PROMOS[(code ?? '').trim().toUpperCase()];
  if (!code?.trim()) return { subtotal, discount: 0, total: subtotal, note: '' };
  if (!promo) return { subtotal, discount: 0, total: subtotal, note: 'Такого промокода нет' };
  if (promo.minSubtotal && subtotal < promo.minSubtotal)
    return { subtotal, discount: 0, total: subtotal, note: 'Не хватает ' + (promo.minSubtotal - subtotal) + ' ₽ до скидки' };
  const d = Math.min(promo.type === 'percent' ? Math.round((subtotal * promo.value) / 100) : promo.value, subtotal);
  return { subtotal, discount: d, total: subtotal - d, note: 'Промокод применён' };
}

// ── счётчик перерисовок: показываем «сколько раз вызвали функцию компонента» ─────────────
function useRenders() {
  const n = useRef(0);
  n.current++;
  return n.current;
}
const Badge = ({ n }) => <span style={{ background: '#fde', color: '#a05', borderRadius: 8, padding: '0 6px', fontSize: 11 }}>рендеров: {n}</span>;

// ── features/cart/CartContext.js — ДВА варианта провайдера, чтобы сравнить ─────────────────
// «single»: один контекст { items, dispatch, promo, setPromo } — объект новый на каждый рендер провайдера
const SingleContext = createContext(null);
function SingleProvider({ children }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  const [promo, setPromo] = useState('');
  return <SingleContext value={{ items, dispatch, promo, setPromo }}>{children}</SingleContext>;
}
const singleKit = {
  Provider: SingleProvider,
  useItems: () => useContext(SingleContext).items,
  useDispatch: () => useContext(SingleContext).dispatch,
  usePromo: () => { const c = useContext(SingleContext); return [c.promo, c.setPromo]; },
};

// «split»: три контекста — данные, dispatch, промокод; значения стабильны, пока не изменились сами
const ItemsContext = createContext(null);
const DispatchContext = createContext(null);
const PromoContext = createContext(null);
function SplitProvider({ children }) {
  const [items, dispatch] = useReducer(cartReducer, []);
  const [promo, setPromo] = useState('');
  const promoValue = useMemo(() => [promo, setPromo], [promo]);
  return (
    <DispatchContext value={dispatch}>
      <ItemsContext value={items}>
        <PromoContext value={promoValue}>{children}</PromoContext>
      </ItemsContext>
    </DispatchContext>
  );
}
const splitKit = {
  Provider: SplitProvider,
  useItems: () => useContext(ItemsContext),
  useDispatch: () => useContext(DispatchContext),
  usePromo: () => useContext(PromoContext),
};

// ── features/cart/ui — компоненты (kit передаётся пропсом, чтобы переключать режим) ──────────
function ProductRow({ kit, product }) {
  const renders = useRenders();
  const dispatch = kit.useDispatch();   // читает ТОЛЬКО dispatch
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginBottom: 4, fontSize: 13 }}>
      <span style={{ flex: 1 }}>{product.title} — {product.price} ₽ (на складе {product.stock})</span>
      <button disabled={product.stock < 1} onClick={() => dispatch({ type: 'add', product })}>В корзину</button>
      <Badge n={renders} />
    </div>
  );
}

function CartLines({ kit }) {
  const renders = useRenders();
  const items = kit.useItems();
  const dispatch = kit.useDispatch();
  return (
    <div style={{ fontSize: 13 }}>
      <b>Корзина</b> <Badge n={renders} />
      {items.length === 0 && <div style={{ color: '#889' }}>пока пусто</div>}
      {items.map((i) => (
        <div key={i.id}>
          {i.title} × <input type="number" value={i.qty} min={0} style={{ width: 44 }}
            onChange={(e) => dispatch({ type: 'setQty', id: i.id, qty: Number(e.target.value) })} /> = {i.price * i.qty} ₽{' '}
          <button onClick={() => dispatch({ type: 'remove', id: i.id })}>✕</button>
        </div>
      ))}
      {items.length > 0 && <button onClick={() => dispatch({ type: 'clear' })}>Очистить</button>}
    </div>
  );
}

function HeaderCount({ kit }) {
  const renders = useRenders();
  const items = kit.useItems();
  return <div style={{ fontSize: 13 }}>🛒 штук: <b>{items.reduce((n, i) => n + i.qty, 0)}</b> <Badge n={renders} /></div>;
}

function PromoBox({ kit }) {
  const renders = useRenders();
  const items = kit.useItems();
  const [promo, setPromo] = kit.usePromo();
  const { subtotal, discount, total, note } = priceCart(items, promo);   // производное: считаем, не храним
  return (
    <div style={{ fontSize: 13, marginTop: 6 }}>
      Промокод (SAVE10, MINUS500): <input value={promo} onChange={(e) => setPromo(e.target.value)} style={{ width: 90 }} /> <Badge n={renders} />
      <div>Сумма {subtotal} ₽ · скидка {discount} ₽ · <b>итого {total} ₽</b> {note && <i style={{ color: '#667' }}>({note})</i>}</div>
    </div>
  );
}

function Shop({ kit, products }) {
  const renders = useRenders();
  return (
    <kit.Provider>
      <div style={{ marginBottom: 6 }}>Витрина <Badge n={renders} /></div>
      <HeaderCount kit={kit} />
      {products.map((p) => <ProductRow key={p.id} kit={kit} product={p} />)}
      <CartLines kit={kit} />
      <PromoBox kit={kit} />
    </kit.Provider>
  );
}

export default function App() {
  const [mode, setMode] = useState('split');
  const [products, setProducts] = useState(null);
  const [error, setError] = useState(null);
  const load = useCallback(() => {
    setError(null);
    api.products.list({ category: 'phones', pageSize: 4 }).then((page) => setProducts(page.items), (e) => setError(e.data?.message ?? e.message));
  }, []);
  useEffect(load, [load]);

  return (
    <div style={{ padding: 8, fontFamily: 'system-ui, sans-serif' }}>
      <div style={{ marginBottom: 8, fontSize: 13 }}>
        Режим:{' '}
        <label><input type="radio" checked={mode === 'single'} onChange={() => setMode('single')} /> один контекст</label>{' '}
        <label><input type="radio" checked={mode === 'split'} onChange={() => setMode('split')} /> три контекста</label>{' '}
        <button onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>{' '}
        <button onClick={load}>Перезагрузить товары</button>
      </div>
      {error && <div style={{ color: '#b00' }}>Ошибка: {error}</div>}
      {!products && !error && <div>Загрузка…</div>}
      {products && <Shop key={mode} kit={mode === 'single' ? singleKit : splitKit} products={products} />}
    </div>
  );
}
`,
});
