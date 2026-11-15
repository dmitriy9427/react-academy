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
it('границы купона: 0 и 50 можно, 51 нельзя', () => {
  const s = cartReducer(empty, { type: 'add', item: book });
  expect(cartReducer(s, { type: 'applyCoupon', percent: 0 }).coupon).toBe(0);
  expect(cartReducer(s, { type: 'applyCoupon', percent: 50 }).coupon).toBe(50);
  expect(cartReducer(s, { type: 'applyCoupon', percent: 51 }).coupon).toBeNull();
});
it('итог учитывает количество', () => {
  let s = cartReducer(empty, { type: 'add', item: book });
  s = cartReducer(s, { type: 'setQty', id: 1, qty: 3 });
  expect(getTotal(s)).toBe(1500);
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
  walkthrough: {
    steps: [
      { title: 'Редьюсер — это «старый state + событие → новый state»', text: 'Функция принимает два аргумента и **возвращает** новый объект. Ничего не меняет на месте: ни `state.items.push(...)`, ни `item.qty++`. Так React видит, что ссылка стала другой, и перерисовывает компонент.' },
      { title: 'Ветка на каждый `type`', text: 'Внутри `switch (action.type)` пиши по одному `case` на действие. В каждом — `return { ...state, поле: новое значение }`: spread копирует остальные поля, нужное поле перезаписывается.', code: "case 'remove':\n  return { ...state, items: state.items.filter((i) => i.id !== action.id) };" },
      { title: 'Добавление: либо +1, либо новая строка', text: 'Сначала узнай, есть ли товар (`some`). Если есть — `map`: у нужного товара копия `{ ...i, qty: i.qty + 1 }`, остальные остаются теми же объектами. Если нет — `[...state.items, { ...action.item, qty: 1 }]`.' },
      { title: 'Итог — селектор, а не поле state', text: '`getTotal` считает сумму из `items` и `coupon`. Хранить итог в state нельзя: его пришлось бы синхронизировать с `items` в каждой ветке, и однажды он разойдётся. Всё, что вычисляется из state, вычисляй при чтении.', code: 'Math.round(sum * (1 - (state.coupon ?? 0) / 100))' },
      { title: 'Неизвестное действие — ошибка', text: '`default: throw new Error(...)` ловит опечатку в `type` сразу, а не превращает её в «ничего не происходит».' },
    ],
    mistakes: [
      'Мутировать state (`state.items.push(item); return state;`): ссылка та же, React не перерисует, а в StrictMode действие применится дважды.',
      'Класть итог в state: два источника правды рано или поздно разойдутся.',
      'Забыть, что `setQty` с `qty <= 0` — это удаление, а не товар с количеством 0.',
    ],
  },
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
  walkthrough: {
    steps: [
      { title: 'Что в state', text: 'Три поля: `step` (какой шаг сейчас), `address` (что ввели) и `paid`. Заголовок и набор кнопок вычисляются из `step`, отдельно их хранить не нужно.' },
      { title: 'Порядок шагов — массив', text: '`STEPS = [\'cart\', \'address\', \'payment\', \'done\']`: «следующий» шаг — это `STEPS[index + 1]`, «предыдущий» — `STEPS[index - 1]`. Так не нужен `if` на каждую пару шагов.' },
      { title: 'Правила — в редьюсере', text: 'Условие «без адреса дальше нельзя» пишем в ветке `next`: если проверка не прошла, возвращаем **тот же** `state` — React поймёт, что ничего не изменилось, и пропустит рендер.', code: "if (state.step === 'address' && !state.address.trim()) return state;" },
      { title: 'Компонент только рисует', text: '`dispatch({ type: \'next\' })` в обработчике, заголовок — `TITLES[step]`, кнопки показываются условиями по `step`. Ни одного `if` про правила переходов в JSX.' },
    ],
    mistakes: [
      'Проверять адрес в обработчике кнопки: правило окажется в компоненте, а редьюсер можно будет вызвать в обход проверки.',
      'Хранить заголовок в state: он вычисляется из `step`.',
      'Забыть `setAddress`: поле ввода без своего действия не обновит `state.address`, и «Назад» потеряет адрес.',
    ],
  },
});

export const initPredict = quiz({
  id: 'init-predict',
  level: 'J',
  question: 'Компонент один раз показали, затем пользователь ввёл три символа (три перерисовки), StrictMode выключен. Чему равен `calls`?',
  code: `let calls = 0;

function loadDraft() {
  calls++;
  return localStorage.getItem('draft') ?? '';
}

function Editor() {
  const [text, setText] = useState(loadDraft());
  return <input value={text} onChange={(e) => setText(e.target.value)} />;
}`,
  options: [
    { text: '1', explain: 'Так было бы с ленивой формой `useState(loadDraft)`. Здесь же `loadDraft()` написан с круглыми скобками: это обычный вызов внутри тела компонента, он выполняется на каждом рендере.' },
    { text: '3', explain: 'Три перерисовки — да, но был ещё и первый рендер (показ компонента).' },
    { text: '4', correct: true, explain: 'Тело компонента выполняется при каждом рендере: 1 (первый показ) + 3 (по одному на символ) = 4. React использует результат `loadDraft()` только в первый раз, остальные три раза значение вычислено зря и выброшено. `useState(loadDraft)` или `useState(() => loadDraft())` дали бы 1.' },
    { text: '0', explain: 'Аргумент `useState` вычисляется до вызова хука, то есть всегда.' },
  ],
});

export const bailoutQuiz = quiz({
  id: 'bailout-mutate',
  level: 'M',
  question: 'Пользователь нажимает «Переименовать». Что произойдёт?',
  code: `function Profile() {
  const [user, setUser] = useState({ name: 'Аня' });

  function rename() {
    user.name = 'Вера';
    setUser(user);
  }

  return (
    <>
      <p>{user.name}</p>
      <button onClick={rename}>Переименовать</button>
    </>
  );
}`,
  options: [
    { text: 'На экране останется «Аня»', correct: true, explain: '`setUser(user)` передаёт ту же ссылку, что уже лежит в state. `Object.is(старый, новый)` даёт `true`, и React пропускает перерисовку. Объект в памяти уже изменён, но компонент об этом не узнал. Хуже всего, что при любой другой перерисовке (например, от соседнего state) внезапно появится «Вера».' },
    { text: 'На экране станет «Вера»', explain: 'Для перерисовки нужна **новая** ссылка: `setUser({ ...user, name: \'Вера\' })`.' },
    { text: 'React выбросит ошибку о мутации state', explain: 'React не следит за мутациями: он только сравнивает ссылки через `Object.is`. Ошибки не будет, и это опаснее.' },
  ],
});

export const reducerMutationBug = exercise({
  id: 'reducer-mutation-bug',
  title: '🐞 Редьюсер портит state',
  level: 'M',
  kind: 'bug',
  starter: `
// Редьюсер списка дел «вроде работает», но мутирует state.
// В StrictMode React вызывает редьюсер дважды с одним и тем же state:
// задача добавляется дважды, а после toggle флаги прыгают туда-обратно.
// Исправь: НИ ОДИН вызов не должен менять переданный state и его вложенные объекты.
// state = { items: [{ id, text, done }], filter: 'all' | 'done' }
function todoReducer(state, action) {
  switch (action.type) {
    case 'add':
      state.items.push({ id: action.id, text: action.text, done: false });
      return { ...state };
    case 'toggle': {
      const item = state.items.find((i) => i.id === action.id);
      item.done = !item.done;
      return { ...state };
    }
    case 'sortByText':
      state.items.sort((a, b) => a.text.localeCompare(b.text));
      return { ...state };
    case 'setFilter':
      return { ...state, filter: action.filter };
    default:
      return state;
  }
}
`,
  solution: `
function todoReducer(state, action) {
  switch (action.type) {
    case 'add':
      return { ...state, items: [...state.items, { id: action.id, text: action.text, done: false }] };
    case 'toggle':
      return {
        ...state,
        items: state.items.map((i) => (i.id === action.id ? { ...i, done: !i.done } : i)),
      };
    case 'sortByText':
      return { ...state, items: [...state.items].sort((a, b) => a.text.localeCompare(b.text)) };
    case 'setFilter':
      return { ...state, filter: action.filter };
    default:
      return state;
  }
}
`,
  tests: `
const make = () => ({
  items: [
    { id: 1, text: 'Молоко', done: false },
    { id: 2, text: 'Арбуз', done: false },
  ],
  filter: 'all',
});

it('add не меняет исходный state и создаёт новый массив', () => {
  const s0 = make();
  const before = structuredClone(s0);
  const s1 = todoReducer(s0, { type: 'add', id: 3, text: 'Хлеб' });
  expect(s0).toEqual(before);
  expect(s1.items.map((i) => i.id)).toEqual([1, 2, 3]);
  expect(s1.items[2]).toEqual({ id: 3, text: 'Хлеб', done: false });
  expect(s1.items).not.toBe(s0.items);
});

it('toggle меняет только нужную задачу, остальные остаются теми же объектами', () => {
  const s0 = make();
  const before = structuredClone(s0);
  const s1 = todoReducer(s0, { type: 'toggle', id: 1 });
  expect(s0).toEqual(before);
  expect(s1.items[0]).toEqual({ id: 1, text: 'Молоко', done: true });
  expect(s1.items[0]).not.toBe(s0.items[0]);
  expect(s1.items[1]).toBe(s0.items[1]);
});

it('sortByText сортирует копию', () => {
  const s0 = make();
  const s1 = todoReducer(s0, { type: 'sortByText' });
  expect(s0.items.map((i) => i.id)).toEqual([1, 2]);
  expect(s1.items.map((i) => i.id)).toEqual([2, 1]);
});

it('setFilter не копирует список без нужды', () => {
  const s0 = make();
  const s1 = todoReducer(s0, { type: 'setFilter', filter: 'done' });
  expect(s1.filter).toBe('done');
  expect(s1.items).toBe(s0.items);
});

it('чистота: два вызова с одним state дают равные результаты (как в StrictMode)', () => {
  const s0 = make();
  const action = { type: 'toggle', id: 2 };
  expect(todoReducer(s0, action)).toEqual(todoReducer(s0, action));
  const a = { type: 'add', id: 9, text: 'Сыр' };
  expect(todoReducer(s0, a)).toEqual(todoReducer(s0, a));
});

it('toggle несуществующей задачи ничего не ломает', () => {
  const s0 = make();
  expect(todoReducer(s0, { type: 'toggle', id: 99 }).items).toEqual(s0.items);
});

it('неизвестное действие возвращает тот же state', () => {
  const s0 = make();
  expect(todoReducer(s0, { type: 'oops' })).toBe(s0);
});
`,
  hints: [
    'Мутации три: `push`, присваивание `item.done = …` и `sort` (он меняет массив на месте).',
    'Вместо `push` — `[...state.items, новая]`; вместо присваивания — `map`, который для нужной задачи возвращает `{ ...i, done: !i.done }`.',
    '`sort` сортирует тот массив, у которого вызван. Сначала сделай копию: `[...state.items].sort(...)`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему «вроде работает»', text: 'Каждая ветка возвращает `{ ...state }`, то есть **новый** внешний объект, и React честно перерисовывает компонент. Но `items` внутри остаётся тем же массивом и теми же объектами: их мутировали.' },
      { title: 'Почему это ломается в StrictMode', text: 'В разработке React вызывает редьюсер дважды с одним и тем же state, чтобы поймать нечистоту. Если первый вызов сделал `push`, второй получит уже изменённый массив и добавит ещё один элемент. Чистый редьюсер дал бы один и тот же результат оба раза.' },
      { title: 'Добавление без push', text: 'Новый массив из старых элементов и нового: `[...state.items, item]`.', code: "return { ...state, items: [...state.items, { id: action.id, text: action.text, done: false }] };" },
      { title: 'Изменение одного элемента через map', text: '`map` создаёт новый массив. Для нужного `id` возвращаем копию объекта с изменённым флагом, для остальных — **тот же** объект (так мемоизированные дочерние компоненты не перерисуются зря).', code: 'items: state.items.map((i) => (i.id === action.id ? { ...i, done: !i.done } : i))' },
      { title: 'Сортировка — на копии', text: '`sort` меняет массив на месте, поэтому сначала копия: `[...state.items].sort(...)`. Новичкам кажется, что `sort` возвращает новый массив, но он возвращает тот же, отсортированный.' },
    ],
    mistakes: [
      'Исправить `push` и забыть про `sort`: он мутирует тоже.',
      'Скопировать только внешний объект (`{ ...state }`) и считать работу законченной: вложенные объекты и массивы остаются общими.',
      'Копировать всё подряд через `structuredClone(state)`: чисто, но все вложенные объекты становятся новыми, и мемоизация дочерних компонентов перестаёт работать.',
    ],
  },
});

export const undoReducer = exercise({
  id: 'undo-reducer',
  title: '🔧 undo/redo поверх любого редьюсера',
  level: 'S',
  starter: `
// undoable(reducer, limit) возвращает НОВЫЙ редьюсер, который хранит историю:
//   history = { past: [...], present, future: [...] }
// createHistory(initial) — стартовая история: { past: [], present: initial, future: [] }
//
// Действия нового редьюсера:
//   { type: 'undo' } — present уходит в начало future, present = последний из past.
//                      Если past пуст — вернуть history без изменений (ту же ссылку).
//   { type: 'redo' } — зеркально: present уходит в конец past, present = первый из future.
//                      Если future пуст — вернуть history без изменений.
//   любое другое — передать в reducer(present, action).
//       Если результат совпал с present по Object.is — вернуть history как есть.
//       Иначе: past = [...past, старый present], present = результат, future = [].
// limit (≥ 1) — сколько шагов хранить в past; лишние старые отбрасываются. По умолчанию — без ограничения.
// Ничего не мутировать.
function createHistory(initial) {
  return null;
}

function undoable(reducer, limit = Infinity) {
  return function (history, action) {
    return history;
  };
}
`,
  solution: `
function createHistory(initial) {
  return { past: [], present: initial, future: [] };
}

function undoable(reducer, limit = Infinity) {
  return function (history, action) {
    const { past, present, future } = history;
    if (action.type === 'undo') {
      if (past.length === 0) return history;
      return { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] };
    }
    if (action.type === 'redo') {
      if (future.length === 0) return history;
      return { past: [...past, present], present: future[0], future: future.slice(1) };
    }
    const next = reducer(present, action);
    if (Object.is(next, present)) return history;
    return { past: [...past, present].slice(-limit), present: next, future: [] };
  };
}
`,
  tests: `
const counter = (n, action) => {
  if (action.type === 'inc') return n + 1;
  if (action.type === 'add') return n + action.by;
  return n;
};
const run = (reducer, h, ...actions) => actions.reduce(reducer, h);

it('обычные действия копят past', () => {
  const r = undoable(counter);
  const h = run(r, createHistory(0), { type: 'inc' }, { type: 'inc' }, { type: 'inc' });
  expect(h).toEqual({ past: [0, 1, 2], present: 3, future: [] });
});

it('undo и redo', () => {
  const r = undoable(counter);
  let h = run(r, createHistory(0), { type: 'inc' }, { type: 'inc' }, { type: 'inc' });
  h = run(r, h, { type: 'undo' }, { type: 'undo' });
  expect(h).toEqual({ past: [0], present: 1, future: [2, 3] });
  h = run(r, h, { type: 'redo' });
  expect(h).toEqual({ past: [0, 1], present: 2, future: [3] });
});

it('новое действие после undo стирает future', () => {
  const r = undoable(counter);
  let h = run(r, createHistory(0), { type: 'inc' }, { type: 'inc' }, { type: 'undo' });
  h = r(h, { type: 'add', by: 10 });
  expect(h).toEqual({ past: [0, 1], present: 11, future: [] });
});

it('undo и redo на краях возвращают ту же ссылку', () => {
  const r = undoable(counter);
  const h0 = createHistory(5);
  expect(r(h0, { type: 'undo' })).toBe(h0);
  expect(r(h0, { type: 'redo' })).toBe(h0);
});

it('действие, не менявшее present, не попадает в историю', () => {
  const r = undoable(counter);
  const h0 = run(r, createHistory(0), { type: 'inc' });
  expect(r(h0, { type: 'nothing' })).toBe(h0);
  expect(r(h0, { type: 'add', by: 0 }).past).toEqual([0]); // 1 + 0 = 1, то же значение
});

it('limit ограничивает past', () => {
  const r = undoable(counter, 2);
  const h = run(r, createHistory(0), { type: 'inc' }, { type: 'inc' }, { type: 'inc' }, { type: 'inc' });
  expect(h.past).toEqual([2, 3]);
  expect(h.present).toBe(4);
});

it('работает с объектами и не мутирует историю', () => {
  const items = (s, a) => (a.type === 'push' ? [...s, a.v] : s);
  const r = undoable(items);
  const h1 = r(createHistory([]), { type: 'push', v: 'a' });
  const snapshot = structuredClone(h1);
  r(h1, { type: 'push', v: 'b' });
  r(h1, { type: 'undo' });
  expect(h1).toEqual(snapshot);
});
`,
  hints: [
    'Три случая в начале функции: `undo`, `redo`, всё остальное. Для остального сначала вызови `reducer(present, action)`.',
    'Проверка «ничего не изменилось» — `Object.is(next, present)`: если да, верни `history`, а не новую обёртку.',
    'Ограничение истории: `[...past, present].slice(-limit)` оставляет последние `limit` элементов (при `Infinity` — все).',
  ],
  walkthrough: {
    steps: [
      { title: 'Три списка вместо одного значения', text: '`past` — прошлые состояния (последнее — самое свежее), `present` — текущее, `future` — то, что можно вернуть через redo. Весь «undo» — перекладывание значения между этими списками.' },
      { title: 'undo: шаг назад', text: 'Текущее `present` уходит в **начало** `future`, а новым `present` становится последний элемент `past`; из `past` он убирается. Если `past` пуст — возвращаем ту же `history`, чтобы React пропустил рендер.', code: 'return { past: past.slice(0, -1), present: past[past.length - 1], future: [present, ...future] };' },
      { title: 'redo: зеркально', text: '`present` уходит в **конец** `past`, а новым `present` становится первый элемент `future`.' },
      { title: 'Любое другое действие — делегируем', text: 'Считаем `next = reducer(present, action)`. Если `Object.is(next, present)`, действие ничего не изменило — возвращаем `history` как есть. Иначе кладём старый `present` в `past`, а `future` обнуляем: после нового действия «будущее» уже не имеет смысла.' },
      { title: 'limit', text: 'Без ограничения история растёт бесконечно. `slice(-limit)` оставляет последние `limit` записей: самые старые забываются.', code: 'past: [...past, present].slice(-limit)' },
    ],
    mistakes: [
      'Не очистить `future` после нового действия: redo «воскресит» состояние из несуществующей ветки.',
      'Всегда создавать новую обёртку, даже когда ничего не изменилось: React будет перерисовывать компонент зря, а в истории появятся пустые шаги.',
      'Мутировать массивы (`past.push(present)`): история ломается при повторном вызове редьюсера в StrictMode.',
    ],
  },
});
