import { exercise, playground, quiz } from '../../src/data/types';

// Общая модель (повторяется в заготовках, чтобы каждая задача читалась сама по себе):
//   товар:   { id, title, price, stock }        — цена в рублях, stock — сколько есть на складе
//   позиция: { id, title, price, stock, qty }   — товар + сколько штук в корзине
// Во всех задачах стор — класс с `makeAutoObservable(this)`; тесты в `env: 'react'`, но без React там, где его нет.

export const cartStore = exercise({
  id: 'mobx-practice-cart-store',
  title: 'Стор корзины на MobX: методы меняют объект на месте, итоги — геттеры',
  level: 'M',
  env: 'react',
  starter: `
import { makeAutoObservable } from 'mobx';

// Стор корзины. Данные лежат в самом объекте, методы меняют его НА МЕСТЕ (никаких копий массива и spread).
// Состояние: items — массив позиций { id, title, price, stock, qty }; promo — введённый промокод (строка).
//
// Методы (в MobX это «действия»):
//   add(product)       — позиции нет: добавить { id, title, price, stock, qty: 1 } в конец;
//                        есть: qty + 1, но не больше stock; stock < 1 — ничего не делать;
//   addMany(products)  — add для каждого товара; подписчики должны узнать об изменении ОДИН раз;
//   setQty(id, qty)    — qty <= 0 убирает позицию, больше stock режется до stock; неизвестный id — ничего;
//   remove(id), clear();
//   applyPromo(code)   — запомнить код без пробелов по краям и в ВЕРХНЕМ регистре; пустая строка снимает код.
//
// Вычисляемые значения (геттеры; в состоянии они НЕ хранятся):
//   count     — штук всего;            subtotal — сумма price * qty;
//   discount  — SAVE10: 10% от subtotal, округлить Math.round; MINUS500: 500 ₽, но только если subtotal >= 3000;
//               неизвестный код и пустой — 0;
//   total     — subtotal - discount;   isEmpty  — true, если позиций нет.
export class CartStore {
  items = [];
  promo = '';

  add(product) {}
  addMany(products) {}
  setQty(id, qty) {}
  remove(id) {}
  clear() {}
  applyPromo(code) {}

  get count() { return 0; }
  get subtotal() { return 0; }
  get discount() { return 0; }
  get total() { return 0; }
  get isEmpty() { return true; }
}
`,
  solution: `
import { makeAutoObservable } from 'mobx';

const PROMOS = {
  SAVE10: (subtotal) => Math.round(subtotal * 0.1),
  MINUS500: (subtotal) => (subtotal >= 3000 ? 500 : 0),
};

export class CartStore {
  items = [];
  promo = '';

  constructor() {
    makeAutoObservable(this);
  }

  add(product) {
    const found = this.items.find((i) => i.id === product.id);
    if (!found) {
      if (product.stock < 1) return;
      this.items.push({ id: product.id, title: product.title, price: product.price, stock: product.stock, qty: 1 });
    } else if (found.qty < found.stock) {
      found.qty++;
    }
  }

  addMany(products) {
    products.forEach((p) => this.add(p));
  }

  setQty(id, qty) {
    const found = this.items.find((i) => i.id === id);
    if (!found) return;
    if (qty <= 0) this.remove(id);
    else found.qty = Math.min(qty, found.stock);
  }

  remove(id) {
    const index = this.items.findIndex((i) => i.id === id);
    if (index >= 0) this.items.splice(index, 1);
  }

  clear() {
    this.items.clear();
  }

  applyPromo(code) {
    this.promo = code.trim().toUpperCase();
  }

  get count() {
    return this.items.reduce((n, i) => n + i.qty, 0);
  }

  get subtotal() {
    return this.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  }

  get discount() {
    const rule = PROMOS[this.promo];
    return rule ? rule(this.subtotal) : 0;
  }

  get total() {
    return this.subtotal - this.discount;
  }

  get isEmpty() {
    return this.items.length === 0;
  }
}
`,
  tests: `
import { autorun, reaction, isComputedProp, isAction } from 'mobx';

const TMOUSE = { id: 1, title: 'Мышь', price: 900, stock: 5 };
const TKEYS = { id: 2, title: 'Клавиатура', price: 2500, stock: 2 };
const TPAD = { id: 3, title: 'Коврик', price: 300, stock: 0 };

it('add: новая позиция в конец, повтор увеличивает qty, склад не превышается', () => {
  const s = new CartStore();
  s.add(TMOUSE);
  s.add(TKEYS);
  s.add(TMOUSE);
  expect(s.items.map((i) => [i.id, i.qty])).toEqual([[1, 2], [2, 1]]);
  s.add(TKEYS);
  s.add(TKEYS);
  expect(s.items[1].qty).toBe(2);
  s.add(TPAD);
  expect(s.items.length).toBe(2);
});

it('setQty: ноль убирает, лишнее режется до склада, неизвестный id — ничего', () => {
  const s = new CartStore();
  s.addMany([TMOUSE, TKEYS]);
  s.setQty(1, 4);
  expect(s.items[0].qty).toBe(4);
  s.setQty(1, 99);
  expect(s.items[0].qty).toBe(5);
  s.setQty(2, 0);
  expect(s.items.map((i) => i.id)).toEqual([1]);
  s.setQty(77, 3);
  expect(s.items.length).toBe(1);
});

it('remove и clear', () => {
  const s = new CartStore();
  s.addMany([TMOUSE, TKEYS]);
  s.remove(1);
  s.remove(77);
  expect(s.items.map((i) => i.id)).toEqual([2]);
  s.clear();
  expect(s.items.length).toBe(0);
  expect(s.isEmpty).toBe(true);
});

it('итоги: count, subtotal, total без промокода', () => {
  const s = new CartStore();
  s.addMany([TMOUSE, TMOUSE, TKEYS]);
  expect(s.count).toBe(3);
  expect(s.subtotal).toBe(4300);
  expect(s.discount).toBe(0);
  expect(s.total).toBe(4300);
  expect(s.isEmpty).toBe(false);
});

it('промокоды: SAVE10, MINUS500 с минимумом, неизвестный, снятие, регистр и пробелы', () => {
  const s = new CartStore();
  s.addMany([TMOUSE, TMOUSE, TKEYS]);
  s.applyPromo('  save10 ');
  expect(s.promo).toBe('SAVE10');
  expect([s.discount, s.total]).toEqual([430, 3870]);
  s.applyPromo('MINUS500');
  expect([s.discount, s.total]).toEqual([500, 3800]);
  s.remove(2);
  expect(s.subtotal).toBe(1800);
  expect(s.discount).toBe(0);
  s.applyPromo('FOO');
  expect(s.discount).toBe(0);
  s.applyPromo('SAVE10');
  expect(s.discount).toBe(180);
  s.applyPromo('');
  expect([s.promo, s.discount]).toEqual(['', 0]);
});

it('MINUS500: ровно 3000 ₽ уже хватает, 2999 — нет', () => {
  const s = new CartStore();
  s.addMany([TKEYS, { id: 4, title: 'Кабель', price: 500, stock: 1 }]);
  s.applyPromo('MINUS500');
  expect([s.subtotal, s.discount, s.total]).toEqual([3000, 500, 2500]);
  s.remove(4);
  s.add({ id: 5, title: 'Ремешок', price: 499, stock: 1 });
  expect([s.subtotal, s.discount]).toEqual([2999, 0]);
});

it('SAVE10 округляет: 10% от 995 ₽ — это 100 ₽ (99,5 округляется вверх)', () => {
  const s = new CartStore();
  s.add({ id: 6, title: 'Чехол', price: 995, stock: 1 });
  s.applyPromo('SAVE10');
  expect([s.discount, s.total]).toEqual([100, 895]);
});

it('состояние наблюдаемое: подписчик видит каждое изменение', () => {
  const s = new CartStore();
  const seen = [];
  const stop = autorun(() => seen.push(s.count));
  s.add(TMOUSE);
  s.add(TMOUSE);
  s.remove(1);
  stop();
  expect(seen).toEqual([0, 1, 2, 0]);
});

it('геттеры — computed, методы — действия', () => {
  const s = new CartStore();
  expect(isComputedProp(s, 'total')).toBe(true);
  expect(isComputedProp(s, 'count')).toBe(true);
  expect(isAction(s.add)).toBe(true);
  expect(isAction(s.applyPromo)).toBe(true);
});

it('addMany: подписчики узнают об изменении один раз', () => {
  const s = new CartStore();
  let runs = 0;
  const stop = reaction(() => s.count, () => runs++);
  s.addMany([TMOUSE, TKEYS, TMOUSE]);
  stop();
  expect(s.count).toBe(3);
  expect(runs).toBe(1);
});

it('массив не копируется: ссылка на items и на позицию остаётся прежней', () => {
  const s = new CartStore();
  s.add(TMOUSE);
  const list = s.items;
  const row = s.items[0];
  s.add(TMOUSE);
  s.add(TKEYS);
  s.setQty(1, 3);
  expect(s.items).toBe(list);
  expect(s.items[0]).toBe(row);
});

it('смена промокода не будит тех, кто смотрит только на subtotal', () => {
  const s = new CartStore();
  s.add(TMOUSE);
  let runs = 0;
  const stop = reaction(() => s.subtotal, () => runs++);
  s.applyPromo('SAVE10');
  s.applyPromo('MINUS500');
  stop();
  expect(runs).toBe(0);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Состояние и конструктор',
        text: 'Поля `items` и `promo` — обычные поля класса. Одна строка `makeAutoObservable(this)` в конструкторе превращает их в наблюдаемые, геттеры — в `computed`, методы — в действия. Без неё класс остаётся обычным: тесты про подписчиков упадут, хотя логика методов верна.',
        code: `constructor() {\n  makeAutoObservable(this);\n}`,
      },
      {
        title: 'Методы меняют на месте',
        text: 'Не нужны ни `[...items, x]`, ни `map`: `this.items.push(...)`, `found.qty++`, `this.items.splice(index, 1)`. MobX делает массив и объекты в нём наблюдаемыми (глубоко), поэтому каждое такое изменение он заметит и расскажет подписчикам. Замена ссылки (`this.items = this.items.filter(...)`) тоже работает, но тест «массив не копируется» её не пропустит: в проектах предпочитают менять на месте.',
        code: `const found = this.items.find((i) => i.id === product.id);\nif (found) found.qty++;`,
      },
      {
        title: 'addMany — один вызов действия',
        text: 'Метод класса — это действие: изменения внутри него собираются в пачку, подписчики получают одно уведомление в конце. `addMany` вызывает `this.add` в цикле — вложенные действия остаются в пачке внешнего. Если бы `addMany` был обычной функцией снаружи, снаружи же `store.add(...)` три раза дали бы три уведомления.',
      },
      {
        title: 'Итоги — геттеры',
        text: '`count`, `subtotal`, `discount`, `total` — чистые функции от `items` и `promo`. Их не хранят: стоит забыть пересчитать после `remove` — и цифра врёт. `computed` пересчитает сам и закеширует, пока подписчики на него есть.',
        code: `get total() {\n  return this.subtotal - this.discount;\n}`,
      },
    ],
    mistakes: [
      'Забыть `makeAutoObservable(this)` в конструкторе: код выглядит как у MobX-стора, но ничего не наблюдается.',
      'Писать `this.items = [...this.items, item]`: работает, но теряется ссылка на массив и позиции, а при одной ошибке в `map` можно потерять и обновления внутри строки.',
      'Хранить `total` полем и обновлять в каждом методе: рано или поздно один метод забудут.',
      'Вызвать `makeAutoObservable` до объявления полей (в базовом классе) — поля подкласса не станут наблюдаемыми; для наследования нужен `makeObservable` с явным списком.',
    ],
  },
  hints: [
    'Начни с `constructor() { makeAutoObservable(this); }` и `import`, потом пиши методы как обычный JavaScript.',
    'Для удаления из массива на месте — `this.items.splice(index, 1)`; для «очистить» у наблюдаемого массива есть `this.items.clear()` (или `this.items.length = 0`).',
    '`PROMOS` удобно сделать объектом «код → функция от subtotal»: тогда `discount` — одна строка и неизвестный код даёт `undefined`.',
  ],
});

export const profileComputed = exercise({
  id: 'mobx-practice-profile-computed',
  title: 'Стор профиля: ошибки, «изменено» и «можно сохранить» — вычисляемые значения',
  level: 'M',
  env: 'react',
  starter: `
import { makeAutoObservable } from 'mobx';

// Редактор профиля: saved — что хранится на сервере, draft — что сейчас в форме, touched — каких полей коснулись.
// Допиши ВЫЧИСЛЯЕМЫЕ значения (геттеры). Хранить их в полях нельзя: они должны сами следовать за draft и saved.
//
//   errors        — объект «поле → текст ошибки», только для неверных полей (верные в объекте отсутствуют):
//                     name:  меньше 2 символов после trim → 'Минимум 2 символа';
//                     email: не похож на адрес (не подходит /^\\S+@\\S+\\.\\S+$/) → 'Некорректный email';
//                     phone: пустой — можно; иначе цифр (остальные символы выбросить) не 10 и не 11 → 'Телефон: 10–11 цифр';
//   isValid       — ошибок нет;
//   isDirty       — хотя бы одно поле draft отличается от saved;
//   visibleErrors — подмножество errors только для полей из touched (чтобы не ругаться, пока человек не дошёл до поля);
//   canSave       — форма валидна И изменена.
export class ProfileStore {
  saved = { name: 'Анна Петрова', email: 'anna@shop.test', phone: '' };
  draft = { name: 'Анна Петрова', email: 'anna@shop.test', phone: '' };
  touched = {};

  constructor() {
    makeAutoObservable(this);
  }

  setField(key, value) {
    this.draft[key] = value;
  }
  touch(key) {
    this.touched[key] = true;
  }
  commit() {
    this.saved = { ...this.draft };
  }
  reset() {
    this.draft = { ...this.saved };
    this.touched = {};
  }

  get errors() { return {}; }
  get isValid() { return true; }
  get isDirty() { return false; }
  get visibleErrors() { return {}; }
  get canSave() { return false; }
}
`,
  solution: `
import { makeAutoObservable } from 'mobx';

export class ProfileStore {
  saved = { name: 'Анна Петрова', email: 'anna@shop.test', phone: '' };
  draft = { name: 'Анна Петрова', email: 'anna@shop.test', phone: '' };
  touched = {};

  constructor() {
    makeAutoObservable(this);
  }

  setField(key, value) {
    this.draft[key] = value;
  }
  touch(key) {
    this.touched[key] = true;
  }
  commit() {
    this.saved = { ...this.draft };
  }
  reset() {
    this.draft = { ...this.saved };
    this.touched = {};
  }

  get errors() {
    const errors = {};
    const { name, email, phone } = this.draft;
    if (name.trim().length < 2) errors.name = 'Минимум 2 символа';
    if (!/^\\S+@\\S+\\.\\S+$/.test(email)) errors.email = 'Некорректный email';
    const digits = phone.replace(/\\D/g, '').length;
    if (phone !== '' && digits !== 10 && digits !== 11) errors.phone = 'Телефон: 10–11 цифр';
    return errors;
  }

  get isValid() {
    return Object.keys(this.errors).length === 0;
  }

  get isDirty() {
    return ['name', 'email', 'phone'].some((key) => this.draft[key] !== this.saved[key]);
  }

  get visibleErrors() {
    const visible = {};
    for (const key of Object.keys(this.errors)) {
      if (this.touched[key]) visible[key] = this.errors[key];
    }
    return visible;
  }

  get canSave() {
    return this.isValid && this.isDirty;
  }
}
`,
  tests: `
import { autorun } from 'mobx';

it('исходное состояние: валидно, не изменено, сохранять нечего', () => {
  const s = new ProfileStore();
  expect(s.errors).toEqual({});
  expect(s.isValid).toBe(true);
  expect(s.isDirty).toBe(false);
  expect(s.canSave).toBe(false);
});

it('errors: имя, email, телефон', () => {
  const s = new ProfileStore();
  s.setField('name', ' А ');
  s.setField('email', 'anna@shop');
  s.setField('phone', '12345');
  expect(s.errors).toEqual({ name: 'Минимум 2 символа', email: 'Некорректный email', phone: 'Телефон: 10–11 цифр' });
  s.setField('phone', '+7 (900) 123-45-67');
  expect(s.errors.phone).toBeUndefined();
  s.setField('phone', '8 900 123 45 67');
  expect(s.errors.phone).toBeUndefined();
  s.setField('phone', '');
  expect(s.errors.phone).toBeUndefined();
  s.setField('phone', '123456789012');
  expect(s.errors.phone).toBe('Телефон: 10–11 цифр');
});

it('границы: имя из двух букв и телефон из десяти цифр — верные', () => {
  const s = new ProfileStore();
  s.setField('name', 'Ан');
  s.setField('phone', '9001234567');
  expect(s.errors).toEqual({});
  s.setField('phone', '900123456');
  expect(s.errors.phone).toBe('Телефон: 10–11 цифр');
});

it('isDirty замечает изменение каждого из трёх полей', () => {
  for (const [key, value] of [['name', 'Ира'], ['email', 'i@shop.test'], ['phone', '9001234567']]) {
    const s = new ProfileStore();
    s.setField(key, value);
    expect(s.isDirty).toBe(true);
  }
});

it('isValid и isDirty следуют за полями', () => {
  const s = new ProfileStore();
  s.setField('email', 'bad');
  expect(s.isValid).toBe(false);
  expect(s.isDirty).toBe(true);
  s.setField('email', 'anna@shop.test');
  expect(s.isValid).toBe(true);
  expect(s.isDirty).toBe(false);
});

it('canSave: нужны и «валидно», и «изменено»; после commit снова false', () => {
  const s = new ProfileStore();
  s.setField('name', 'Анна П.');
  expect(s.canSave).toBe(true);
  s.setField('email', 'oops');
  expect(s.canSave).toBe(false);
  s.setField('email', 'anna2@shop.test');
  expect(s.canSave).toBe(true);
  s.commit();
  expect(s.isDirty).toBe(false);
  expect(s.canSave).toBe(false);
});

it('visibleErrors: только для полей, которых коснулись', () => {
  const s = new ProfileStore();
  s.setField('name', '');
  s.setField('email', 'bad');
  expect(s.visibleErrors).toEqual({});
  s.touch('email');
  expect(s.visibleErrors).toEqual({ email: 'Некорректный email' });
  s.touch('name');
  expect(Object.keys(s.visibleErrors).sort()).toEqual(['email', 'name']);
  s.reset();
  expect(s.visibleErrors).toEqual({});
});

it('errors — computed: пока форма не менялась, возвращается тот же объект', () => {
  const s = new ProfileStore();
  s.setField('name', 'А');
  const stop = autorun(() => s.errors);
  const first = s.errors;
  s.touch('name');
  s.touch('email');
  expect(s.errors).toBe(first);
  s.setField('name', 'Аня');
  expect(s.errors).not.toBe(first);
  stop();
});

it('canSave не будит подписчика, пока ответ тот же', () => {
  const s = new ProfileStore();
  let runs = 0;
  const stop = autorun(() => {
    s.canSave;
    runs++;
  });
  s.setField('email', 'bad');
  s.setField('email', 'bad2');
  s.setField('name', '');
  expect(runs).toBe(1);
  s.setField('name', 'Анна П.');
  s.setField('email', 'a@b.cc');
  expect(runs).toBe(2);
  stop();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Геттер — вычисляемое значение',
        text: 'В классе под `makeAutoObservable` любой `get` становится `computed`: MobX запоминает, какие наблюдаемые он прочитал, и пересчитывает его, только если один из них изменился. Поэтому `errors` можно писать как обычную функцию от `draft` — без `useMemo`, без списка зависимостей.',
      },
      {
        title: 'errors собирает объект',
        text: 'Создаём пустой объект и добавляем ключ только для неверных полей: тогда `isValid` — это «ключей нет», а `visibleErrors` — фильтр по `touched`. Регулярное выражение `\\S+@\\S+\\.\\S+` проще некуда, и это нарочно: «что-то, собака, что-то, точка, что-то»; настоящую проверку адреса делают сервер и схема (модуль 11).',
        code: `const errors = {};\nif (name.trim().length < 2) errors.name = 'Минимум 2 символа';\nreturn errors;`,
      },
      {
        title: 'Телефон: считаем цифры',
        text: '`phone.replace(/\\D/g, \'\')` выбрасывает всё, кроме цифр (`\\D` — «не цифра»): из `+7 (900) 123-45-67` остаётся `79001234567` — 11 цифр. Пустая строка — допустима: поле необязательное, и её надо проверить отдельно, потому что у пустой строки 0 цифр.',
      },
      {
        title: 'Геттеры читают другие геттеры',
        text: '`isValid` читает `errors`, `canSave` читает `isValid` и `isDirty`. Это цепочка: MobX пересчитывает только то звено, у которого изменился вход, и не будит подписчика, если вычисленный ответ остался прежним (`canSave` был `false` и снова `false` — подписчик не просыпается).',
      },
    ],
    mistakes: [
      'Сделать `errors` методом `errors()` — тесты читают свойство, да и `computed` у метода нет: каждый вызов считает заново.',
      'Заполнять `isDirty` флагом в `setField` (`this.dirty = true`): вернули старое значение — флаг остался. Сравнение с `saved` — вычисляемое и всегда честное.',
      'Забыть про пустой телефон: «необязательное» поле тогда ругается на пустоту.',
      'Класть в `errors` ключи со значением `undefined`: `Object.keys` увидит ошибку там, где её нет.',
    ],
  },
  hints: [
    'Все пять — геттеры (`get errors() { … }`), которые ничего не меняют, а только читают `this.draft`, `this.saved`, `this.touched`.',
    '`isDirty`: `Object.keys(this.draft).some((k) => this.draft[k] !== this.saved[k])`.',
    '`visibleErrors`: пройти по ключам `this.errors` и оставить те, где `this.touched[key]` истинно.',
  ],
});

export const destructureBug = exercise({
  id: 'mobx-practice-destructure-bug',
  title: 'Шапка не обновляется, а список перерисовывается целиком',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';

// Жалобы из тикета: «число в шапке корзины и итог застыли на старых значениях, пока не обновишь страницу»
// и «когда меняешь количество одного товара, мигает вся таблица».
export class CartStore {
  items = [
    { id: 1, title: 'Мышь', price: 900, qty: 1 },
    { id: 2, title: 'Клавиатура', price: 2500, qty: 1 },
  ];
  constructor() {
    makeAutoObservable(this);
  }
  get count() {
    return this.items.reduce((n, i) => n + i.qty, 0);
  }
  get total() {
    return this.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  }
  inc(id) {
    this.items.find((i) => i.id === id).qty++;
  }
}

export const renders = { header: 0, list: 0, row1: 0, row2: 0 }; // не удаляй: тест считает перерисовки

function Header({ count, total }) {
  renders.header++;
  return (
    <header>
      Товаров: <b aria-label="в корзине">{count}</b>, итого <b aria-label="итого">{total}</b> ₽
    </header>
  );
}

function Row({ item, onInc }) {
  renders['row' + item.id]++;
  return (
    <li>
      {item.title} × {item.qty} <button onClick={() => onInc(item.id)}>+ {item.title}</button>
    </li>
  );
}

const List = observer(function List({ cart }) {
  renders.list++;
  return (
    <ul>
      {cart.items.map((item) => (
        <Row key={item.id} item={item} onInc={(id) => cart.inc(id)} />
      ))}
    </ul>
  );
});

export default function App({ cart }) {
  const { count, total } = cart;
  return (
    <>
      <Header count={count} total={total} />
      <List cart={cart} />
    </>
  );
}
`,
  solution: `
import { makeAutoObservable } from 'mobx';
import { observer } from 'mobx-react-lite';

export class CartStore {
  items = [
    { id: 1, title: 'Мышь', price: 900, qty: 1 },
    { id: 2, title: 'Клавиатура', price: 2500, qty: 1 },
  ];
  constructor() {
    makeAutoObservable(this);
  }
  get count() {
    return this.items.reduce((n, i) => n + i.qty, 0);
  }
  get total() {
    return this.items.reduce((sum, i) => sum + i.price * i.qty, 0);
  }
  inc(id) {
    this.items.find((i) => i.id === id).qty++;
  }
}

export const renders = { header: 0, list: 0, row1: 0, row2: 0 }; // не удаляй: тест считает перерисовки

const Header = observer(function Header({ cart }) {
  renders.header++;
  return (
    <header>
      Товаров: <b aria-label="в корзине">{cart.count}</b>, итого <b aria-label="итого">{cart.total}</b> ₽
    </header>
  );
});

const Row = observer(function Row({ item, onInc }) {
  renders['row' + item.id]++;
  return (
    <li>
      {item.title} × {item.qty} <button onClick={() => onInc(item.id)}>+ {item.title}</button>
    </li>
  );
});

const List = observer(function List({ cart }) {
  renders.list++;
  return (
    <ul>
      {cart.items.map((item) => (
        <Row key={item.id} item={item} onInc={(id) => cart.inc(id)} />
      ))}
    </ul>
  );
});

export default function App({ cart }) {
  return (
    <>
      <Header cart={cart} />
      <List cart={cart} />
    </>
  );
}
`,
  tests: `
beforeEach(() => {
  Object.keys(renders).forEach((k) => (renders[k] = 0));
});

it('исходный экран: товаров 2, итого 3400', () => {
  render(<App cart={new CartStore()} />);
  expect(screen.getByLabelText('в корзине')).toHaveTextContent('2');
  expect(screen.getByLabelText('итого')).toHaveTextContent('3400');
});

it('клик «+» обновляет число и итог в шапке', () => {
  render(<App cart={new CartStore()} />);
  fireEvent.click(screen.getByText('+ Мышь'));
  expect(screen.getByLabelText('в корзине')).toHaveTextContent('3');
  expect(screen.getByLabelText('итого')).toHaveTextContent('4300');
  fireEvent.click(screen.getByText('+ Клавиатура'));
  expect(screen.getByLabelText('в корзине')).toHaveTextContent('4');
  expect(screen.getByLabelText('итого')).toHaveTextContent('6800');
});

it('строка с новым количеством показывает его', () => {
  render(<App cart={new CartStore()} />);
  fireEvent.click(screen.getByText('+ Мышь'));
  expect(screen.getByText(/Мышь × 2/)).toBeInTheDocument();
});

it('шапка перерисовывается один раз на клик', () => {
  render(<App cart={new CartStore()} />);
  const before = renders.header;
  fireEvent.click(screen.getByText('+ Мышь'));
  expect(renders.header).toBe(before + 1);
});

it('количество одного товара не перерисовывает ни список, ни соседнюю строку', () => {
  render(<App cart={new CartStore()} />);
  const before = { ...renders };
  fireEvent.click(screen.getByText('+ Мышь'));
  expect(renders.row1).toBe(before.row1 + 1);
  expect(renders.row2).toBe(before.row2);
  expect(renders.list).toBe(before.list);
});

it('несколько кликов подряд не теряются', () => {
  const cart = new CartStore();
  render(<App cart={cart} />);
  fireEvent.click(screen.getByText('+ Мышь'));
  fireEvent.click(screen.getByText('+ Мышь'));
  fireEvent.click(screen.getByText('+ Клавиатура'));
  expect(cart.count).toBe(5);
  expect(screen.getByLabelText('в корзине')).toHaveTextContent('5');
  expect(screen.getByText(/Мышь × 3/)).toBeInTheDocument();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Кто и когда читает наблюдаемое',
        text: 'MobX отслеживает не «объект целиком», а **чтение конкретного свойства внутри `observer`-компонента** во время рендера. `App` — обычная функция: строка `const { count, total } = cart` читает свойства, но никто этого не отслеживает, и в `Header` улетают два числа — обычные, не наблюдаемые. Изменился стор — `App` не узнал, `Header` получил те же пропсы.',
      },
      {
        title: 'Чтение — туда, где значение показывают',
        text: 'Передай `Header` сам стор и читай `cart.count` и `cart.total` внутри `observer`-компонента `Header`. Теперь именно `Header` подписан на два вычисляемых значения, а `App` вообще не перерисовывается. Второй способ — сделать `App` `observer`: тогда он подписан на `count` и `total` сам, но каждый клик будет вызывать и `App`.',
        code: `const Header = observer(function Header({ cart }) {\n  return <b>{cart.count}</b>;\n});`,
      },
      {
        title: 'Строка без observer',
        text: '`Row` — обычная функция, но её вызывает `List` (`observer`). Чтение `item.qty` происходит во время рендера `List` — и считается его зависимостью. Любой клик «+» перерисовывает `List` и обе строки, хотя поменялось одно число. Оберни `Row` в `observer`: чтение `item.qty` перейдёт к нему, `List` останется подписанным только на состав массива.',
      },
      {
        title: 'Проверка',
        text: 'Тест считает вызовы функций: после клика «+ Мышь» должны вызваться `Header` (один раз) и `Row` с мышью, а `List` и `Row` с клавиатурой — нет. Это не микрооптимизация, а прямое следствие правила «читаем там, где показываем».',
      },
    ],
    mistakes: [
      'Сделать `observer` только у `App` и считать, что дети подхватят: дети, получившие числа пропсами, обновятся лишь когда перерисуется `App`; со списком `observer` не решает проблему «мигает вся таблица».',
      'Оборачивать в `observer` всё подряд, включая компоненты, которые ничего наблюдаемого не читают: лишней работы нет, но шум в коде и ложное чувство защиты.',
      'Передавать в `Row` не `item`, а `item.qty` числом: чтение произойдёт в `List`, и `Row` снова ничего не узнает.',
      'Вернуть `{ ...item }` копию в пропсах: копия — обычный объект без подписки.',
    ],
  },
  hints: [
    'Поставь вопрос: «в каком компоненте исполняется выражение `cart.count`?» Если не в `observer`, MobX его не видит.',
    '`Header` лучше получить `cart` пропсом и читать поля сам; `Row` — тоже обернуть в `observer`.',
    'Импорт `observer` уже есть. `observer(function Имя(props) {…})` оставляет имя компонента читаемым в DevTools.',
  ],
});

export const autosaveDraft = exercise({
  id: 'mobx-practice-autosave-reaction',
  title: 'Автосохранение черновика: reaction с задержкой и отпиской',
  level: 'M',
  env: 'react',
  starter: `
import { makeAutoObservable, reaction } from 'mobx';

export class ProfileDraft {
  name = '';
  email = '';
  phone = '';
  constructor() {
    makeAutoObservable(this);
  }
  setField(key, value) {
    this[key] = value;
  }
}

// Автосохранение черновика в хранилище (storage = { getItem(key), setItem(key, value) }, как у localStorage).
// Контракт autosaveDraft(draft, storage, { key = 'profile-draft', delay = 300 } = {}):
//   1. Сначала восстановить: если в storage под key лежит JSON с полями name/email/phone — подставить их в draft;
//      нет ключа или JSON битый — draft не трогать и не падать.
//   2. Дальше — при ЛЮБОМ изменении name, email или phone через delay мс записывать
//      storage.setItem(key, JSON.stringify({ name, email, phone })); серия правок внутри окна — ОДНА запись.
//   3. Если после правки значения те же, что уже в хранилище (набрали и стёрли), или это восстановление — не писать.
//   4. Вернуть функцию-отписку: после неё запись не происходит, даже отложенная.
export function autosaveDraft(draft, storage, { key = 'profile-draft', delay = 300 } = {}) {
  return () => {};
}
`,
  solution: `
import { makeAutoObservable, reaction, runInAction } from 'mobx';

export class ProfileDraft {
  name = '';
  email = '';
  phone = '';
  constructor() {
    makeAutoObservable(this);
  }
  setField(key, value) {
    this[key] = value;
  }
}

export function autosaveDraft(draft, storage, { key = 'profile-draft', delay = 300 } = {}) {
  try {
    const saved = JSON.parse(storage.getItem(key));
    if (saved && typeof saved === 'object') {
      runInAction(() => {
        for (const field of ['name', 'email', 'phone']) {
          if (typeof saved[field] === 'string') draft.setField(field, saved[field]);
        }
      });
    }
  } catch {
    // битый JSON — начинаем с пустого черновика
  }
  return reaction(
    () => JSON.stringify({ name: draft.name, email: draft.email, phone: draft.phone }),
    (json) => storage.setItem(key, json),
    { delay },
  );
}
`,
  tests: `
const TDELAY = 20;
const twait = (ms) => new Promise((r) => setTimeout(r, ms));
function tStorage(initial) {
  const data = { ...initial };
  const writes = [];
  return {
    data,
    writes,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => {
      data[k] = v;
      writes.push(v);
    },
  };
}

it('правка записывается не сразу, а через delay', async () => {
  const draft = new ProfileDraft();
  const st = tStorage({});
  const stop = autosaveDraft(draft, st, { delay: TDELAY });
  draft.setField('name', 'Анна');
  expect(st.writes.length).toBe(0);
  await twait(TDELAY * 3);
  stop();
  expect(st.writes).toEqual([JSON.stringify({ name: 'Анна', email: '', phone: '' })]);
});

it('серия правок подряд — одна запись с итоговыми значениями', async () => {
  const draft = new ProfileDraft();
  const st = tStorage({});
  const stop = autosaveDraft(draft, st, { delay: TDELAY });
  draft.setField('name', 'А');
  draft.setField('name', 'Ан');
  draft.setField('email', 'a@b.cc');
  await twait(TDELAY * 3);
  stop();
  expect(st.writes.length).toBe(1);
  expect(JSON.parse(st.writes[0])).toEqual({ name: 'Ан', email: 'a@b.cc', phone: '' });
});

it('сохраняется изменение любого из трёх полей', async () => {
  const draft = new ProfileDraft();
  const st = tStorage({});
  const stop = autosaveDraft(draft, st, { delay: TDELAY });
  draft.setField('phone', '900');
  await twait(TDELAY * 3);
  expect(JSON.parse(st.writes[0]).phone).toBe('900');
  draft.setField('email', 'x@y.zz');
  await twait(TDELAY * 3);
  stop();
  expect(JSON.parse(st.writes[1])).toEqual({ name: '', email: 'x@y.zz', phone: '900' });
});

it('восстановление из хранилища: поля подставлены, лишней записи нет', async () => {
  const draft = new ProfileDraft();
  const st = tStorage({ 'profile-draft': JSON.stringify({ name: 'Вера', email: 'v@shop.test', phone: '' }) });
  const stop = autosaveDraft(draft, st, { delay: TDELAY });
  expect([draft.name, draft.email]).toEqual(['Вера', 'v@shop.test']);
  await twait(TDELAY * 3);
  stop();
  expect(st.writes.length).toBe(0);
});

it('битый JSON и пустое хранилище не роняют и не меняют черновик', async () => {
  const draft = new ProfileDraft();
  const stop1 = autosaveDraft(draft, tStorage({ 'profile-draft': '{oops' }), { delay: TDELAY });
  stop1();
  const stop2 = autosaveDraft(draft, tStorage({ 'profile-draft': 'null' }), { delay: TDELAY });
  stop2();
  expect([draft.name, draft.email, draft.phone]).toEqual(['', '', '']);
});

it('набрали и стёрли за окно — записывать нечего', async () => {
  const draft = new ProfileDraft();
  const st = tStorage({});
  const stop = autosaveDraft(draft, st, { delay: TDELAY });
  draft.setField('name', 'А');
  draft.setField('name', '');
  await twait(TDELAY * 3);
  stop();
  expect(st.writes.length).toBe(0);
});

it('отписка отменяет и будущие, и ожидающие записи', async () => {
  const draft = new ProfileDraft();
  const st = tStorage({});
  const stop = autosaveDraft(draft, st, { delay: TDELAY });
  draft.setField('name', 'Борис');
  stop();
  await twait(TDELAY * 3);
  draft.setField('name', 'Глеб');
  await twait(TDELAY * 3);
  expect(st.writes.length).toBe(0);
});

it('свой ключ', async () => {
  const draft = new ProfileDraft();
  const st = tStorage({});
  const stop = autosaveDraft(draft, st, { key: 'custom', delay: TDELAY });
  draft.setField('name', 'Дарья');
  await twait(TDELAY * 3);
  stop();
  expect(Object.keys(st.data)).toEqual(['custom']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'reaction: что смотреть и что делать',
        text: '`reaction(данные, эффект, опции)` — две функции. Первая читает наблюдаемые и возвращает значение; MobX следит за тем, что она прочитала, и вызывает вторую, **когда возвращённое значение изменилось**. Вторая — побочный эффект (запись в хранилище). В отличие от `autorun`, первый запуск эффекта не делается: реакция ждёт первого изменения.',
      },
      {
        title: 'Данные должны прочитать все три поля',
        text: 'Если написать `reaction(() => draft, …)`, MobX увидит только чтение свойства `draft` у самого стора, а оно не меняется — реакция молчит вечно. Нужно прочитать поля внутри функции данных. Удобно вернуть строку `JSON.stringify({ name, email, phone })`: она же — то, что мы запишем, и сравнение «значение то же» получается бесплатно, потому что строки сравниваются по значению.',
        code: `reaction(\n  () => JSON.stringify({ name: draft.name, email: draft.email, phone: draft.phone }),\n  (json) => storage.setItem(key, json),\n  { delay },\n)`,
      },
      {
        title: 'delay',
        text: 'Опция `delay` откладывает эффект на `delay` мс; все изменения внутри окна объединяются, эффект получает последнее значение. Это не «классический debounce», который перезапускает таймер при каждой правке: окно начинается с первого изменения. Для автосохранения черновика этого достаточно.',
      },
      {
        title: 'Восстановление — до реакции и вне её',
        text: 'Читаем хранилище, подставляем поля и только потом создаём `reaction`: первое значение она запомнит уже с восстановленными полями и не станет записывать то, что только что прочитала. Подстановку оборачиваем в действие (метод стора `setField` — уже действие); `try/catch` вокруг `JSON.parse` спасает от битого JSON.',
      },
      {
        title: 'Отписка',
        text: '`reaction` возвращает функцию-отписку. Вернуть её наружу — обязанность функции: компонент вызовет её в `useEffect`-очистке. После отписки не срабатывают и уже запланированные записи — это проверено тестом.',
      },
    ],
    mistakes: [
      '`reaction(() => draft, save)` — читается только ссылка на стор, реакция не сработает ни разу.',
      'Использовать `autorun`: он запустится сразу и перезапишет хранилище пустым черновиком до восстановления.',
      'Создать реакцию до восстановления: после подстановки полей значение изменится, и придёт лишняя запись.',
      'Забыть вернуть disposer: после размонтирования формы реакция живёт вечно и держит стор в памяти.',
    ],
  },
  hints: [
    'Порядок: `try { восстановить } catch {}` → `return reaction(...)`.',
    'Функция данных должна возвращать то, что меняется (строку), а не сам объект стора.',
    'Опция `delay` — третий аргумент `reaction`: `{ delay }`.',
  ],
});

export const saveFlow = exercise({
  id: 'mobx-practice-save-flow',
  title: '🔧 Сохранение профиля: flow, статусы, ошибки полей и защита от двойного клика',
  level: 'S',
  env: 'react',
  starter: `
import { makeAutoObservable, flow } from 'mobx';
import { api } from '@academy/api';

// Стор формы «Новый сотрудник». Сервер: api.employees.create({ name, email, phone }) —
// при занятом email отвечает ошибкой 422 с data.fieldErrors = { email: 'Этот email уже занят' }.
// Допиши метод save как flow (генератор: await заменяется на yield, а запись после yield — действие).
//
// Контракт save():
//   - если уже идёт сохранение (status === 'saving') — ничего не делать, второй запрос не отправлять;
//   - перед запросом: status = 'saving', fieldErrors = {}, error = '';
//   - успех: status = 'saved', savedId = id созданного сотрудника;
//   - ошибка 422 с data.fieldErrors: status = 'error', fieldErrors = эти ошибки, error остаётся пустым;
//   - любая другая ошибка (сервер упал, сеть): status = 'error', error = e.data?.message ?? e.message;
//   - при любой ошибке введённые данные (draft) остаются как есть.
// setField(key, value) уже написан: он убирает ошибку именно этого поля (человек начал её исправлять).
// Предупреждений MobX «изменение вне действия» быть не должно.
export class EmployeeForm {
  draft = { name: '', email: '', phone: '' };
  status = 'idle'; // 'idle' | 'saving' | 'saved' | 'error'
  fieldErrors = {};
  error = '';
  savedId = null;

  constructor() {
    makeAutoObservable(this);
  }

  setField(key, value) {
    this.draft[key] = value;
    delete this.fieldErrors[key];
  }

  *save() {}
}
`,
  solution: `
import { makeAutoObservable, flow } from 'mobx';
import { api } from '@academy/api';

export class EmployeeForm {
  draft = { name: '', email: '', phone: '' };
  status = 'idle';
  fieldErrors = {};
  error = '';
  savedId = null;

  constructor() {
    makeAutoObservable(this);
  }

  setField(key, value) {
    this.draft[key] = value;
    delete this.fieldErrors[key];
  }

  *save() {
    if (this.status === 'saving') return;
    this.status = 'saving';
    this.fieldErrors = {};
    this.error = '';
    try {
      const employee = yield api.employees.create({ ...this.draft });
      this.savedId = employee.id;
      this.status = 'saved';
    } catch (e) {
      this.status = 'error';
      if (e.status === 422 && e.data?.fieldErrors) this.fieldErrors = e.data.fieldErrors;
      else this.error = e.data?.message ?? e.message;
    }
  }
}
`,
  tests: `
import { autorun } from 'mobx';

function tForm() {
  const form = new EmployeeForm();
  form.setField('name', 'Нина');
  form.setField('email', 'nina@shop.test');
  form.setField('phone', '9001234567');
  return form;
}

it('успех: saving → saved, сотрудник создан', async () => {
  api.delay = 30;
  const form = tForm();
  const seen = [];
  const stop = autorun(() => seen.push(form.status));
  const promise = form.save();
  expect(form.status).toBe('saving');
  await promise;
  stop();
  expect(seen).toEqual(['idle', 'saving', 'saved']);
  expect(form.savedId).toBe(1);
  expect(form.error).toBe('');
  expect(api.log.filter((r) => r.method === 'POST').length).toBe(1);
});

it('занятый email: ошибка у поля, общая ошибка пуста, данные целы', async () => {
  const form = tForm();
  form.setField('email', 'user1@shop.test');
  await form.save();
  expect(form.status).toBe('error');
  expect(form.fieldErrors).toEqual({ email: 'Этот email уже занят' });
  expect(form.error).toBe('');
  expect(form.draft).toEqual({ name: 'Нина', email: 'user1@shop.test', phone: '9001234567' });
});

it('правка поля снимает его ошибку, исправленная форма сохраняется', async () => {
  const form = tForm();
  form.setField('email', 'user1@shop.test');
  await form.save();
  form.setField('email', 'nina2@shop.test');
  expect(form.fieldErrors).toEqual({});
  await form.save();
  expect(form.status).toBe('saved');
  expect(form.fieldErrors).toEqual({});
});

it('повторное сохранение сразу очищает старые ошибки поля, не дожидаясь ответа', async () => {
  api.delay = 30;
  const form = tForm();
  form.setField('email', 'user1@shop.test');
  await form.save();
  expect(form.fieldErrors.email).toBeDefined();
  const promise = form.save();
  expect(form.status).toBe('saving');
  expect(form.fieldErrors).toEqual({});
  await promise;
  expect(form.fieldErrors.email).toBe('Этот email уже занят');
});

it('сервер упал: общая ошибка, поля без ошибок', async () => {
  const form = tForm();
  api.failNext(1, 500);
  await form.save();
  expect(form.status).toBe('error');
  expect(form.error).not.toBe('');
  expect(form.fieldErrors).toEqual({});
  expect(form.draft.name).toBe('Нина');
  await form.save();
  expect(form.status).toBe('saved');
  expect(form.error).toBe('');
});

it('двойной клик: второй вызов игнорируется, запрос один', async () => {
  api.delay = 40;
  const form = tForm();
  const first = form.save();
  const second = form.save();
  await Promise.all([first, second]);
  expect(api.log.filter((r) => r.method === 'POST').length).toBe(1);
  expect(form.status).toBe('saved');
});

it('изменения идут через действия: MobX не предупреждает', async () => {
  const original = console.warn;
  const warnings = [];
  console.warn = (...args) => warnings.push(args.join(' '));
  try {
    const form = tForm();
    const stop = autorun(() => [form.status, form.error, form.savedId, JSON.stringify(form.fieldErrors)]);
    await form.save();
    form.setField('email', 'user1@shop.test');
    await form.save();
    stop();
  } finally {
    console.warn = original;
  }
  expect(warnings).toEqual([]);
});

it('save можно отменить: flow возвращает промис с cancel()', async () => {
  api.delay = 40;
  const form = tForm();
  const promise = form.save();
  expect(typeof promise.cancel).toBe('function');
  promise.cancel();
  await promise.catch(() => {});
  await new Promise((r) => setTimeout(r, 60));
  expect(form.status).toBe('saving');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему flow, а не async',
        text: 'После `await` код продолжается уже не внутри действия MobX, и запись `this.status = …` — «изменение вне действия»: MobX предупреждает (в строгом режиме — для наблюдаемых). Лечения два: оборачивать каждую запись после `await` в `runInAction`, либо писать метод генератором `*save()` и `yield` вместо `await` — `flow` сам оборачивает каждый кусок между `yield` в действие. `makeAutoObservable` узнаёт генераторы и превращает их во `flow`.',
        code: `*save() {\n  const employee = yield api.employees.create({ ...this.draft });\n  this.savedId = employee.id;\n}`,
      },
      {
        title: 'Защита от двойного клика',
        text: 'Первая строка метода — `if (this.status === \'saving\') return;`. Пока первый вызов ждёт ответ, статус `saving`, и второй клик ничего не делает. Кнопку в интерфейсе тоже отключают по этому статусу, но защита в сторе — страховка.',
      },
      {
        title: 'try / catch вокруг yield',
        text: 'Ошибка запроса бросается в точку `yield` как обычное исключение. Разбираем её: `ApiError` с кодом 422 и `data.fieldErrors` — ошибки полей (кладём в `fieldErrors`), всё остальное — общая ошибка с текстом.',
        code: `} catch (e) {\n  this.status = 'error';\n  if (e.status === 422 && e.data?.fieldErrors) this.fieldErrors = e.data.fieldErrors;\n  else this.error = e.data?.message ?? e.message;\n}`,
      },
      {
        title: 'Отмена',
        text: 'Вызов `form.save()` возвращает **промис с методом `cancel()`**: он останавливает генератор в точке `yield`, выполняет `finally` и отклоняет промис ошибкой `FlowCancellationError`. В тесте статус остаётся `saving`, потому что ничего после `yield` не выполнилось. В реальном сторе в `finally` сбрасывают `saving` — тогда отмена не оставит форму «зависшей».',
      },
    ],
    mistakes: [
      '`async save()` и запись после `await` без `runInAction`: предупреждения MobX и (при `enforceActions: \'always\'`) нарушения правил.',
      'Забыть `try/catch`: ошибка запроса вылетает из `save()` и состояние остаётся `saving` навсегда.',
      'Ставить `status = \'error\'` только при 422: на других ошибках кнопка «Сохранить» остаётся заблокированной.',
      'Очищать `draft` при ошибке: человек потеряет всё, что вводил.',
    ],
  },
  hints: [
    '`*save() { … }` — генератор: вместо `await promise` пиши `const x = yield promise`.',
    'Ошибки сервера: `e.status`, `e.data.message`, `e.data.fieldErrors` (это `ApiError` из `@academy/api`).',
    'Двойной клик: `if (this.status === \'saving\') return;` первой строкой.',
  ],
});

export const mobxQuiz = quiz({
  id: 'mobx-practice-rerender-quiz',
  level: 'M',
  question: 'Все компоненты ниже уже показаны на экране. Что произойдёт после `store.inc(1)` (количество у первого товара вырастет с 1 до 2)? Отметь компоненты, чья функция будет вызвана заново.',
  code: `const List = observer(({ store }) => (
  <ul>{store.items.map((i) => <Row key={i.id} item={i} />)}</ul>
));
const Row = observer(({ item }) => <li>{item.title}: {item.qty}</li>);
const Total = observer(({ store }) => <b>{store.count}</b>);   // count — геттер: сумма qty
const Note = observer(({ store }) => <i>{store.note}</i>);
function Plain({ store }) { return <u>{store.count}</u>; }     // без observer`,
  options: [
    { text: '`Row` первого товара', correct: true, explain: 'Читает `item.qty` во время рендера — именно это свойство изменилось.' },
    { text: '`Total`', correct: true, explain: '`count` — сумма `qty`, зависит от изменившегося свойства; результат изменился (2 → 3).' },
    { text: '`List`', explain: 'Читает `store.items`, его длину и `i.id` (для `key`). Ни одно из них не менялось: `qty` читает `Row`.' },
    { text: '`Row` второго товара', explain: 'Читает свойства второго объекта, их никто не трогал.' },
    { text: '`Note`', explain: 'Читает `store.note`; оно не менялось.' },
    { text: '`Plain`', explain: 'Нет `observer` — MobX его чтений не отслеживает и не перерисует. На экране останется «2». Это и есть частая ошибка «числа застыли».' },
  ],
});

export const shopDemo = playground({
  id: 'mobx-practice-shop-demo',
  env: 'react',
  title: 'Магазин на MobX: RootStore, observer, flow и reaction с счётчиками перерисовок',
  code: `
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { autorun, flow, makeAutoObservable, reaction, runInAction } from 'mobx';
import { observer } from 'mobx-react-lite';
import { api } from '@academy/api';

// ── stores/CartStore.js ──────────────────────────────────────────────────────────────
class CartStore {
  items = [];
  constructor() {
    makeAutoObservable(this);
  }
  add(product) {
    const found = this.items.find((i) => i.id === product.id);
    if (!found) this.items.push({ id: product.id, title: product.title, price: product.price, stock: product.stock, qty: 1 });
    else if (found.qty < found.stock) found.qty++;
  }
  setQty(id, qty) {
    const found = this.items.find((i) => i.id === id);
    if (!found) return;
    if (qty <= 0) this.items.splice(this.items.indexOf(found), 1);
    else found.qty = Math.min(qty, found.stock);
  }
  get count() { return this.items.reduce((n, i) => n + i.qty, 0); }
  get total() { return this.items.reduce((s, i) => s + i.price * i.qty, 0); }
}

// ── stores/ProfileStore.js ───────────────────────────────────────────────────────────
class ProfileStore {
  draft = { name: '', email: '' };
  status = 'idle';
  fieldErrors = {};
  error = '';
  constructor() {
    makeAutoObservable(this);
  }
  setField(key, value) {
    this.draft[key] = value;
    delete this.fieldErrors[key];
  }
  get canSave() { return this.draft.name.trim().length >= 2 && /^\\S+@\\S+\\.\\S+$/.test(this.draft.email) && this.status !== 'saving'; }
  *save() {
    this.status = 'saving';
    this.error = '';
    try {
      yield api.employees.create({ ...this.draft });
      this.status = 'saved';
    } catch (e) {
      this.status = 'error';
      if (e.data?.fieldErrors) this.fieldErrors = e.data.fieldErrors;
      else this.error = e.data?.message ?? e.message;
    }
  }
}

// ── stores/RootStore.js — один корень, стор-соседи видят друг друга через this.root ───
class RootStore {
  constructor() {
    this.cart = new CartStore();
    this.profile = new ProfileStore();
    this.log = [];
  }
}
const StoreContext = createContext(null);
function useStore() {
  const root = useContext(StoreContext);
  if (!root) throw new Error('useStore вне StoreProvider');
  return root;
}

// ── счётчик перерисовок: сколько раз вызвали функцию компонента ────────────────────────
function useRenders() {
  const n = useRef(0);
  n.current++;
  return n.current;
}
const Badge = ({ n }) => <span style={{ background: '#fde', color: '#a05', borderRadius: 8, padding: '0 6px', fontSize: 11 }}>рендеров: {n}</span>;

// ── ui ───────────────────────────────────────────────────────────────────────────────
const CartBadge = observer(function CartBadge() {
  const renders = useRenders();
  const { cart } = useStore();
  return <div>🛒 штук: <b>{cart.count}</b>, итого <b>{cart.total}</b> ₽ <Badge n={renders} /></div>;
});

const ProductRow = observer(function ProductRow({ product }) {
  const renders = useRenders();
  const { cart } = useStore();
  const line = cart.items.find((i) => i.id === product.id);
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 3 }}>
      <span style={{ flex: 1 }}>{product.title} — {product.price} ₽</span>
      <button disabled={product.stock < 1} onClick={() => cart.add(product)}>В корзину{line ? ' (' + line.qty + ')' : ''}</button>
      <Badge n={renders} />
    </div>
  );
});

const CartLine = observer(function CartLine({ item }) {
  const renders = useRenders();
  const { cart } = useStore();
  return (
    <div>
      {item.title} × <input type="number" min={0} value={item.qty} style={{ width: 44 }} onChange={(e) => cart.setQty(item.id, Number(e.target.value))} /> = {item.price * item.qty} ₽ <Badge n={renders} />
    </div>
  );
});

const CartLines = observer(function CartLines() {
  const renders = useRenders();
  const { cart } = useStore();
  return (
    <div style={{ marginTop: 6 }}>
      <b>Корзина</b> <Badge n={renders} />
      {cart.items.length === 0 && <div style={{ color: '#889' }}>пока пусто</div>}
      {cart.items.map((item) => <CartLine key={item.id} item={item} />)}
    </div>
  );
});

const ProfileForm = observer(function ProfileForm() {
  const renders = useRenders();
  const { profile } = useStore();
  return (
    <div style={{ marginTop: 10 }}>
      <b>Новый сотрудник</b> <Badge n={renders} />
      <div>
        <input placeholder="Имя" value={profile.draft.name} onChange={(e) => profile.setField('name', e.target.value)} />{' '}
        <input placeholder="Email (user1@shop.test занят)" value={profile.draft.email} onChange={(e) => profile.setField('email', e.target.value)} style={{ width: 200 }} />{' '}
        <button disabled={!profile.canSave} onClick={() => profile.save()}>{profile.status === 'saving' ? 'Сохраняем…' : 'Сохранить'}</button>
      </div>
      {profile.fieldErrors.email && <div style={{ color: '#b00' }}>email: {profile.fieldErrors.email}</div>}
      {profile.error && <div style={{ color: '#b00' }}>Ошибка: {profile.error}</div>}
      {profile.status === 'saved' && <div style={{ color: '#080' }}>Сохранено</div>}
    </div>
  );
});

export default function App() {
  const [root] = useState(() => new RootStore());
  const [products, setProducts] = useState(null);
  const [error, setError] = useState(null);
  const load = () => {
    setError(null);
    api.products.list({ category: 'phones', pageSize: 4 }).then((p) => setProducts(p.items), (e) => setError(e.data?.message ?? e.message));
  };
  useEffect(load, []);
  // реакция живёт, пока живёт приложение; отписка — в очистке эффекта
  useEffect(() => reaction(() => root.cart.count, (c) => root.log.push('в корзине ' + c)), [root]);

  return (
    <StoreContext.Provider value={root}>
      <div style={{ padding: 8, fontFamily: 'system-ui, sans-serif', fontSize: 13 }}>
        <div style={{ marginBottom: 6 }}>
          <button onClick={() => api.failNext(1, 500)}>Сломать следующий запрос</button>{' '}
          <button onClick={load}>Перезагрузить товары</button>
        </div>
        {error && <div style={{ color: '#b00' }}>Ошибка: {error}</div>}
        {!products && !error && <div>Загрузка…</div>}
        <CartBadge />
        {products && products.map((p) => <ProductRow key={p.id} product={p} />)}
        <CartLines />
        <ProfileForm />
      </div>
    </StoreContext.Provider>
  );
}
`,
});
