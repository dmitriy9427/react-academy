import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const cartTests = exercise({
  id: 'cart-behavior-tests',
  title: 'Переписать хрупкий тест корзины',
  kind: 'bug',
  level: 'M',
  starter: `
// Публичный API корзины:
//   cart.add(id, price)      — добавить одну штуку (повторный add того же id увеличивает количество)
//   cart.remove(id)          — убрать одну штуку; при 0 товар исчезает
//   cart.count(id)           — сколько штук товара (0, если нет)
//   cart.total()             — сумма с учётом количества и скидки
//   cart.applyCoupon(pct)    — скидка в процентах на всю корзину (повторный вызов заменяет скидку)
//
// Этот тест лезет во внутренности: массив _items и приватный _recalc.
// Корзину переписали на Map — тест упал, хотя корзина работает правильно.
// Перепиши его через публичный API так, чтобы он ловил настоящие баги.
function testCart(createCart) {
  const cart = createCart();
  const recalc = vi.spyOn(cart, '_recalc');
  cart.add('apple', 100);
  cart.add('apple', 100);
  expect(cart._items).toEqual([{ id: 'apple', price: 100, qty: 2 }]);
  expect(recalc).toHaveBeenCalledTimes(2);
}
`,
  solution: `
function testCart(createCart) {
  const cart = createCart();
  expect(cart.total()).toBe(0);
  expect(cart.count('apple')).toBe(0);

  cart.add('apple', 100);
  cart.add('apple', 100);
  cart.add('pear', 50);
  expect(cart.count('apple')).toBe(2);
  expect(cart.total()).toBe(250);

  cart.remove('apple');
  expect(cart.count('apple')).toBe(1);
  expect(cart.count('pear')).toBe(1);
  expect(cart.total()).toBe(150);

  cart.remove('pear');
  expect(cart.count('pear')).toBe(0);
  expect(cart.total()).toBe(100);

  cart.applyCoupon(10);
  expect(cart.total()).toBe(90);
  cart.applyCoupon(20);
  expect(cart.total()).toBe(80);
}
`,
  tests: mutationTests({
    fn: 'testCart',
    setup: `
function arrayCart(bug = '') {
  return {
    _items: [],
    _discount: 0,
    _sum: 0,
    _recalc() {
      const raw = this._items.reduce((s, i) => s + i.price * (bug === 'no-qty' ? 1 : i.qty), 0);
      this._sum = raw * (1 - this._discount / 100);
    },
    add(id, price) {
      const item = this._items.find((i) => i.id === id);
      if (item && bug !== 'add-noop') item.qty++;
      else if (!item) this._items.push({ id, price, qty: 1 });
      this._recalc();
    },
    remove(id) {
      const item = this._items.find((i) => i.id === id);
      if (!item) return;
      if (bug === 'remove-all') item.qty = 0;
      else item.qty--;
      if (item.qty === 0 && bug !== 'zombie') this._items = this._items.filter((i) => i !== item);
      this._recalc();
    },
    count(id) {
      return this._items.find((i) => i.id === id)?.qty ?? 0;
    },
    total() {
      return bug === 'double' ? this._sum * (1 - this._discount / 100) : this._sum;
    },
    applyCoupon(pct) {
      this._discount = bug === 'stack' ? this._discount + pct : pct;
      this._recalc();
    },
  };
}
function mapCart() {
  const items = new Map();
  let discount = 0;
  return {
    add(id, price) {
      const prev = items.get(id);
      items.set(id, { price, qty: (prev?.qty ?? 0) + 1 });
    },
    remove(id) {
      const prev = items.get(id);
      if (!prev) return;
      if (prev.qty <= 1) items.delete(id);
      else items.set(id, { ...prev, qty: prev.qty - 1 });
    },
    count: (id) => items.get(id)?.qty ?? 0,
    total() {
      let sum = 0;
      for (const { price, qty } of items.values()) sum += price * qty;
      return sum * (1 - discount / 100);
    },
    applyCoupon(pct) {
      discount = pct;
    },
  };
}
`,
    correct: [
      { name: 'на массиве', impl: '() => arrayCart()' },
      { name: 'на Map без _items и _recalc', impl: 'mapCart' },
    ],
    mutants: [
      { name: 'повторный add не увеличивает количество', impl: "() => arrayCart('add-noop')" },
      { name: 'total игнорирует количество', impl: "() => arrayCart('no-qty')" },
      { name: 'remove удаляет все штуки', impl: "() => arrayCart('remove-all')" },
      { name: 'скидка применяется дважды', impl: "() => arrayCart('double')" },
      { name: 'купоны складываются', impl: "() => arrayCart('stack')" },
    ],
  }),
  hints: [
    'Забудь про `_items` и `_recalc`: у правильной реализации на Map их нет. Проверяй только count и total.',
    'Сценарий: два одинаковых товара и один другой → remove одного → скидка → вторая скидка.',
    'Чтобы поймать «купоны складываются», вызови applyCoupon дважды с разными процентами.',
  ],
});

export const whatToTestQuiz = quiz({
  id: 'what-to-test',
  question: 'Что стоит проверять в тестах компонента формы регистрации? (несколько ответов)',
  options: [
    { text: 'При пустом email и клике «Зарегистрироваться» видно сообщение об ошибке', correct: true, explain: 'Наблюдаемое поведение для пользователя.' },
    { text: 'После успешной отправки вызван onSuccess с данными пользователя', correct: true, explain: 'Контракт компонента с родителем — его публичный выход.' },
    { text: 'Внутренний state `errors` равен `{ email: "required" }`', explain: 'Деталь реализации: перенесут валидацию в react-hook-form — тест упадёт, хотя всё работает.' },
    { text: 'У кнопки CSS-класс `btn-primary`', explain: 'Стиль — не поведение. Внешний вид проверяют визуальные тесты.' },
    { text: 'Кнопка недоступна (disabled), пока идёт отправка', correct: true, explain: 'Пользователь это видит, а скринридер — объявляет. Поведение.' },
    { text: 'React вызвал useState три раза', explain: 'Это проверка React, а не твоего кода.' },
  ],
});
