import { exercise, quiz } from '../../src/data/types';

export const lazyInit = quiz({
  id: 'lazy-init',
  question: 'В чём разница между `useState(parse(raw))` и `useState(() => parse(raw))`?',
  options: [
    { text: 'Первый вызывает parse на **каждом** рендере (результат выбрасывается), второй — только при первом', correct: true, explain: 'Начальное значение используется один раз, но выражение-аргумент вычисляется при каждом вызове компонента. Ленивый инициализатор экономит дорогие вычисления: чтение localStorage, разбор больших данных.' },
    { text: 'Никакой разницы', explain: 'Разница в количестве вызовов parse.' },
    { text: 'Второй вариант сохранит функцию в state', explain: 'Чтобы сохранить функцию в state, её нужно обернуть ещё раз: `useState(() => myFn)`.' },
  ],
});

export const whenReducer = quiz({
  id: 'when-reducer',
  question: 'Когда `useReducer` лучше, чем несколько `useState`?',
  options: [
    { text: 'Когда следующее состояние зависит от нескольких полей сразу и обновления описываются событиями («добавили товар», «применили купон»)', correct: true, explain: 'Логика переходов собрана в одной чистой функции: её легко тестировать без React, а компонент только сообщает, «что случилось».' },
    { text: 'Всегда — useState устарел', explain: 'useState проще и подходит для независимых значений.' },
    { text: 'Когда нужно асинхронное обновление', explain: 'Редьюсер должен быть синхронным и чистым; асинхронность — в обработчиках или эффектах.' },
  ],
});

export const cartReducer = exercise({
  id: 'cart-reducer',
  title: 'Редьюсер корзины',
  level: 'M',
  starter: `
// cartReducer(state, action) — ЧИСТАЯ функция. state = { items: [{ id, title, price, qty }], coupon: null | number }
// Действия:
//   { type: 'add', item }        — добавить; если уже есть — увеличить qty на 1
//   { type: 'remove', id }       — удалить товар
//   { type: 'setQty', id, qty }  — изменить количество; qty <= 0 — удалить товар
//   { type: 'applyCoupon', percent } — запомнить скидку (0–50, иначе игнорировать)
//   { type: 'clear' }            — пустая корзина, купон сбрасывается
// Неизвестное действие — бросить Error.
// Плюс селектор getTotal(state) — сумма с учётом скидки, округлённая до целого.
function cartReducer(state, action) {
  return state;
}
function getTotal(state) {
  return 0;
}
`,
  solution: `
function cartReducer(state, action) {
  switch (action.type) {
    case 'add': {
      const exists = state.items.some((i) => i.id === action.item.id);
      return {
        ...state,
        items: exists
          ? state.items.map((i) => (i.id === action.item.id ? { ...i, qty: i.qty + 1 } : i))
          : [...state.items, { ...action.item, qty: 1 }],
      };
    }
    case 'remove':
      return { ...state, items: state.items.filter((i) => i.id !== action.id) };
    case 'setQty':
      return action.qty <= 0
        ? cartReducer(state, { type: 'remove', id: action.id })
        : { ...state, items: state.items.map((i) => (i.id === action.id ? { ...i, qty: action.qty } : i)) };
    case 'applyCoupon':
      return action.percent >= 0 && action.percent <= 50 ? { ...state, coupon: action.percent } : state;
    case 'clear':
      return { items: [], coupon: null };
    default:
      throw new Error('Неизвестное действие: ' + action.type);
  }
}

function getTotal(state) {
  const sum = state.items.reduce((s, i) => s + i.price * i.qty, 0);
  return Math.round(sum * (1 - (state.coupon ?? 0) / 100));
}
`,
  tests: `
const empty = { items: [], coupon: null };
const book = { id: 1, title: 'Книга', price: 500 };
const pen = { id: 2, title: 'Ручка', price: 50 };

it('add и повторный add', () => {
  let s = cartReducer(empty, { type: 'add', item: book });
  s = cartReducer(s, { type: 'add', item: book });
  expect(s.items).toEqual([{ ...book, qty: 2 }]);
});
it('чистота: исходный state не меняется', () => {
  const s1 = cartReducer(empty, { type: 'add', item: book });
  const frozen = structuredClone(s1);
  const s2 = cartReducer(s1, { type: 'add', item: book });
  expect(s1).toEqual(frozen);
  expect(s2).not.toBe(s1);
});
it('setQty и удаление при 0', () => {
  let s = cartReducer(empty, { type: 'add', item: book });
  s = cartReducer(s, { type: 'add', item: pen });
  s = cartReducer(s, { type: 'setQty', id: 1, qty: 3 });
  expect(s.items.find((i) => i.id === 1).qty).toBe(3);
  s = cartReducer(s, { type: 'setQty', id: 2, qty: 0 });
  expect(s.items.map((i) => i.id)).toEqual([1]);
});
it('купон и итог', () => {
  let s = cartReducer(empty, { type: 'add', item: book });
  s = cartReducer(s, { type: 'add', item: pen });
  expect(getTotal(s)).toBe(550);
  s = cartReducer(s, { type: 'applyCoupon', percent: 10 });
  expect(getTotal(s)).toBe(495);
  s = cartReducer(s, { type: 'applyCoupon', percent: 90 });
  expect(s.coupon).toBe(10);
});
it('clear', () => {
  let s = cartReducer(empty, { type: 'add', item: book });
  s = cartReducer(s, { type: 'applyCoupon', percent: 20 });
  expect(cartReducer(s, { type: 'clear' })).toEqual(empty);
});
it('неизвестное действие', () => {
  expect(() => cartReducer(empty, { type: 'oops' })).toThrow('Неизвестное действие');
});
`,
  hints: [
    '`switch (action.type)` и в каждой ветке — новый объект state через spread.',
    'Добавление: проверь `some`, затем `map` с увеличением qty или добавление в конец.',
    'Итог — не часть state, а **селектор**: функция, вычисляющая значение из state.',
  ],
});

export const reducerComponent = exercise({
  id: 'reducer-component',
  title: 'Подключи редьюсер к компоненту',
  env: 'react',
  level: 'M',
  starter: `
import { useReducer } from 'react';

const initial = { step: 'cart', address: '', paid: false };

// Мастер оформления заказа: шаги cart → address → payment → done.
// Кнопка «Далее» переходит дальше (на шаге address только если адрес не пустой).
// Кнопка «Назад» (кроме первого шага и done) возвращает назад.
// На шаге payment кнопка «Оплатить» ставит paid и переводит в done.
// Заголовок h2 показывает название шага: «Корзина», «Адрес», «Оплата», «Готово!»
function reducer(state, action) {
  return state;
}

export default function Checkout() {
  const [state, dispatch] = useReducer(reducer, initial);
  return <h2>Корзина</h2>;
}
`,
  solution: `
import { useReducer } from 'react';

const STEPS = ['cart', 'address', 'payment', 'done'];
const TITLES = { cart: 'Корзина', address: 'Адрес', payment: 'Оплата', done: 'Готово!' };
const initial = { step: 'cart', address: '', paid: false };

function reducer(state, action) {
  const index = STEPS.indexOf(state.step);
  switch (action.type) {
    case 'next':
      if (state.step === 'address' && !state.address.trim()) return state;
      if (state.step === 'payment' || state.step === 'done') return state;
      return { ...state, step: STEPS[index + 1] };
    case 'back':
      return index > 0 && state.step !== 'done' ? { ...state, step: STEPS[index - 1] } : state;
    case 'setAddress':
      return { ...state, address: action.value };
    case 'pay':
      return { ...state, paid: true, step: 'done' };
    default:
      throw new Error('Неизвестное действие: ' + action.type);
  }
}

export default function Checkout() {
  const [state, dispatch] = useReducer(reducer, initial);
  const { step } = state;
  return (
    <div>
      <h2>{TITLES[step]}</h2>
      {step === 'address' && (
        <label>
          Адрес <input value={state.address} onChange={(e) => dispatch({ type: 'setAddress', value: e.target.value })} />
        </label>
      )}
      {step !== 'cart' && step !== 'done' && <button onClick={() => dispatch({ type: 'back' })}>Назад</button>}
      {(step === 'cart' || step === 'address') && <button onClick={() => dispatch({ type: 'next' })}>Далее</button>}
      {step === 'payment' && <button onClick={() => dispatch({ type: 'pay' })}>Оплатить</button>}
    </div>
  );
}
`,
  tests: `
const title = () => screen.getByRole('heading').textContent;
const click = (user, name) => user.click(screen.getByRole('button', { name }));

it('полный путь', async () => {
  const user = userEvent.setup();
  render(<Checkout />);
  expect(title()).toBe('Корзина');
  await click(user, 'Далее');
  expect(title()).toBe('Адрес');
  await click(user, 'Далее');
  expect(title()).toBe('Адрес'); // пустой адрес — не пускаем
  await user.type(screen.getByLabelText('Адрес'), 'Казань');
  await click(user, 'Далее');
  expect(title()).toBe('Оплата');
  await click(user, 'Оплатить');
  expect(title()).toBe('Готово!');
  expect(screen.queryByRole('button')).toBeNull();
});
it('назад сохраняет адрес', async () => {
  const user = userEvent.setup();
  render(<Checkout />);
  await click(user, 'Далее');
  await user.type(screen.getByLabelText('Адрес'), 'Москва');
  await click(user, 'Далее');
  await click(user, 'Назад');
  expect(screen.getByLabelText('Адрес').value).toBe('Москва');
});
it('на первом шаге нет «Назад»', () => {
  render(<Checkout />);
  expect(screen.queryByRole('button', { name: 'Назад' })).toBeNull();
});
`,
  hints: [
    'Это конечный автомат: состояние — шаг, действия — next/back/pay/setAddress.',
    'Порядок шагов удобно держать в массиве и двигаться по индексу.',
    'Все правила («нельзя дальше без адреса») — внутри редьюсера, компонент только отправляет действия.',
  ],
});
