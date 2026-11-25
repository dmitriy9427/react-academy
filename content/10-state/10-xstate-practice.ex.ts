import { exercise, playground, quiz } from '../../src/data/types';

// XState 5 (пакеты `xstate` 5.33 и `@xstate/react` 6.1). Автомат оформления заказа во всех задачах один и тот же,
// события везде одни: NEXT, BACK, SET_ADDRESS { field, value }, PAY, RETRY, CANCEL.

// Корзина → доставка → готово: общая часть заготовки и решения второй задачи.
const CART_SHIPPING = `
    cart: { on: { NEXT: { target: 'shipping', guard: 'hasItems' } } },
    shipping: {
      on: {
        BACK: 'cart',
        SET_ADDRESS: { actions: 'setAddress' },
        NEXT: { target: 'payment', guard: 'addressOk' },
      },
    },`;

export const checkoutMachine = exercise({
  id: 'xstate-practice-checkout-machine',
  title: 'Автомат оформления заказа: шаги, guards и assign',
  level: 'M',
  env: 'react',
  starter: `
import { setup, assign } from 'xstate';

// Экран оформления: корзина → доставка → оплата → готово.
// События: NEXT (дальше), BACK (назад), SET_ADDRESS { field: 'city' | 'street', value } (ввод в поле), PAY (оплатить).
//
// Контекст: items (приходит из input при создании актора) и address { city, street } (сначала пустые строки).
//
// Правила:
// 1. cart: NEXT ведёт в shipping, но только если в корзине есть товары (guard hasItems).
// 2. shipping: BACK → cart; SET_ADDRESS меняет одно поле адреса, остальное не трогает (action setAddress, состояние то же);
//    NEXT → payment, только если город и улица непустые после trim (guard addressOk).
// 3. payment: BACK → shipping (адрес сохранён); PAY → done.
// 4. done — финальное состояние: после него автомат ничего не принимает.
export const checkoutMachine = setup({
  actions: {
    setAddress: assign({}),
  },
  guards: {
    hasItems: () => true,
    addressOk: () => true,
  },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({ items: input?.items ?? [], address: { city: '', street: '' } }),
  states: {
    cart: {},
    shipping: {},
    payment: {},
    done: {},
  },
});
`,
  solution: `
import { setup, assign } from 'xstate';

export const checkoutMachine = setup({
  actions: {
    setAddress: assign({
      address: ({ context, event }) => ({ ...context.address, [event.field]: event.value }),
    }),
  },
  guards: {
    hasItems: ({ context }) => context.items.length > 0,
    addressOk: ({ context }) => context.address.city.trim() !== '' && context.address.street.trim() !== '',
  },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({ items: input?.items ?? [], address: { city: '', street: '' } }),
  states: {
    cart: { on: { NEXT: { target: 'shipping', guard: 'hasItems' } } },
    shipping: {
      on: {
        BACK: 'cart',
        SET_ADDRESS: { actions: 'setAddress' },
        NEXT: { target: 'payment', guard: 'addressOk' },
      },
    },
    payment: { on: { BACK: 'shipping', PAY: 'done' } },
    done: { type: 'final' },
  },
});
`,
  tests: `
import { createActor } from 'xstate';

const tItems = [{ productId: 6, title: 'Wave Buds', price: 5000, qty: 2 }];
function tStart(items = tItems) {
  return createActor(checkoutMachine, { input: { items } }).start();
}
function tAddress(actor, city, street) {
  actor.send({ type: 'SET_ADDRESS', field: 'city', value: city });
  actor.send({ type: 'SET_ADDRESS', field: 'street', value: street });
}

it('начинает с корзины и переходит дальше, если в ней есть товары', () => {
  const actor = tStart();
  expect(actor.getSnapshot().value).toBe('cart');
  actor.send({ type: 'NEXT' });
  expect(actor.getSnapshot().value).toBe('shipping');
});

it('пустая корзина: NEXT игнорируется, snapshot.can() это знает', () => {
  const actor = tStart([]);
  expect(actor.getSnapshot().can({ type: 'NEXT' })).toBe(false);
  actor.send({ type: 'NEXT' });
  expect(actor.getSnapshot().value).toBe('cart');
  expect(tStart().getSnapshot().can({ type: 'NEXT' })).toBe(true);
});

it('SET_ADDRESS меняет одно поле и не меняет шаг', () => {
  const actor = tStart();
  actor.send({ type: 'NEXT' });
  actor.send({ type: 'SET_ADDRESS', field: 'city', value: 'Казань' });
  expect(actor.getSnapshot().value).toBe('shipping');
  expect(actor.getSnapshot().context.address).toEqual({ city: 'Казань', street: '' });
  actor.send({ type: 'SET_ADDRESS', field: 'street', value: 'Баумана 1' });
  expect(actor.getSnapshot().context.address).toEqual({ city: 'Казань', street: 'Баумана 1' });
});

it('в payment нельзя уйти с пустым городом, пустой улицей или одними пробелами', () => {
  const actor = tStart();
  actor.send({ type: 'NEXT' });
  actor.send({ type: 'NEXT' });
  expect(actor.getSnapshot().value).toBe('shipping');
  tAddress(actor, 'Казань', '');
  actor.send({ type: 'NEXT' });
  expect(actor.getSnapshot().value).toBe('shipping');
  tAddress(actor, '   ', 'Баумана 1');
  actor.send({ type: 'NEXT' });
  expect(actor.getSnapshot().value).toBe('shipping');
  expect(actor.getSnapshot().can({ type: 'NEXT' })).toBe(false);
  tAddress(actor, 'Казань', '   ');
  expect(actor.getSnapshot().can({ type: 'NEXT' })).toBe(false);
  tAddress(actor, 'Казань', 'Баумана 1');
  expect(actor.getSnapshot().can({ type: 'NEXT' })).toBe(true);
  actor.send({ type: 'NEXT' });
  expect(actor.getSnapshot().value).toBe('payment');
});

it('назад адрес не теряется', () => {
  const actor = tStart();
  actor.send({ type: 'NEXT' });
  tAddress(actor, 'Казань', 'Баумана 1');
  actor.send({ type: 'NEXT' });
  actor.send({ type: 'BACK' });
  expect(actor.getSnapshot().value).toBe('shipping');
  expect(actor.getSnapshot().context.address).toEqual({ city: 'Казань', street: 'Баумана 1' });
  actor.send({ type: 'BACK' });
  expect(actor.getSnapshot().value).toBe('cart');
  expect(actor.getSnapshot().context.address.city).toBe('Казань');
});

it('чужие события в шаге игнорируются', () => {
  const actor = tStart();
  actor.send({ type: 'PAY' });
  actor.send({ type: 'BACK' });
  expect(actor.getSnapshot().value).toBe('cart');
  actor.send({ type: 'SET_ADDRESS', field: 'city', value: 'Уфа' });
  expect(actor.getSnapshot().context.address.city).toBe('');
  actor.send({ type: 'NEXT' });
  actor.send({ type: 'PAY' });
  expect(actor.getSnapshot().value).toBe('shipping');
});

it('PAY завершает автомат: done — финальное состояние', () => {
  const actor = tStart();
  actor.send({ type: 'NEXT' });
  tAddress(actor, 'Казань', 'Баумана 1');
  actor.send({ type: 'NEXT' });
  expect(actor.getSnapshot().status).toBe('active');
  actor.send({ type: 'PAY' });
  expect(actor.getSnapshot().value).toBe('done');
  expect(actor.getSnapshot().status).toBe('done');
  actor.send({ type: 'BACK' });
  expect(actor.getSnapshot().value).toBe('done');
});

it('input попадает в контекст, и контексты разных акторов независимы', () => {
  const a = tStart();
  const b = tStart([]);
  expect(a.getSnapshot().context.items).toEqual(tItems);
  expect(b.getSnapshot().context.items).toEqual([]);
  a.send({ type: 'NEXT' });
  a.send({ type: 'SET_ADDRESS', field: 'city', value: 'Уфа' });
  expect(b.getSnapshot().context.address.city).toBe('');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Состояния — это шаги, события — это «что произошло»',
        text: 'Автомат всегда находится ровно в одном шаге: `cart`, `shipping`, `payment` или `done`. Событие — объект с полем `type`: «нажали Далее», «ввели город». В каждом состоянии в `on` перечислено, на какие события оно отвечает; на остальные не отвечает никак — это не ошибка, событие просто игнорируется.',
        code: `cart: { on: { NEXT: 'shipping' } },
shipping: { on: { BACK: 'cart' } },`,
      },
      {
        title: 'Guard — условие перехода',
        text: 'Переход можно закрыть условием: `{ target: \'shipping\', guard: \'hasItems\' }`. Имя ссылается на функцию из `setup({ guards })`. Она получает `{ context, event }` и возвращает `true` или `false`. При `false` автомат остаётся где был. Благодаря этому `snapshot.can({ type: \'NEXT\' })` честно отвечает «а можно ли сейчас» — кнопку в интерфейсе выключают этим же вызовом, второй раз условие не пишут.',
        code: `guards: {
  hasItems: ({ context }) => context.items.length > 0,
}`,
      },
      {
        title: 'assign без target — меняем данные, остаёмся на месте',
        text: '`SET_ADDRESS: { actions: \'setAddress\' }` — переход без `target`: шаг не меняется, а action обновляет контекст. `assign` принимает функции от `{ context, event }` и возвращает новые значения полей. Адрес копируем, а не мутируем: `{ ...context.address, [event.field]: event.value }`; квадратные скобки — «ключ берём из переменной».',
        code: `setAddress: assign({
  address: ({ context, event }) => ({ ...context.address, [event.field]: event.value }),
})`,
      },
      {
        title: 'Guard читает уже сохранённый адрес',
        text: 'Guard `addressOk` смотрит в `context.address`, а не в событие: адрес вводят по буквам, событие `NEXT` его не несёт. `trim()` отрезает пробелы по краям — строка из одних пробелов превращается в пустую.',
        code: `addressOk: ({ context }) => context.address.city.trim() !== '' && …`,
      },
      {
        title: 'Финальное состояние',
        text: '`done: { type: \'final\' }` закрывает автомат: статус становится `\'done\'`, актор перестаёт принимать события. Начальный контекст берём из `input`: `context: ({ input }) => …` — функция вместо объекта, чтобы у каждого актора были свои данные.',
        code: `done: { type: 'final' }`,
      },
    ],
    mistakes: [
      'Написать guard и забыть подписать его в переходе: `NEXT: \'shipping\'` вместо `{ target, guard }` — проверка не вызывается никогда.',
      'Мутировать контекст: `context.address[event.field] = event.value` — снимок «тот же», подписчики ничего не узнают. Только `assign`.',
      'Класть `context: { items: [] }` объектом: он общий для всех акторов, данные утекают между экранами. Функция от `input` создаёт контекст на актор.',
      'Проверять `event.address` в guard, когда адрес приходит по буквам через `SET_ADDRESS`: в событии `NEXT` его нет.',
    ],
  },
  hints: [
    'Переход с условием: `NEXT: { target: \'shipping\', guard: \'hasItems\' }`; сами функции условий — в `setup({ guards: { … } })`.',
    'Поле адреса по имени из события: `{ ...context.address, [event.field]: event.value }`.',
    'Финальное состояние: `done: { type: \'final\' }`; переход без смены шага — `{ actions: \'setAddress\' }` без `target`.',
  ],
});

export const paymentRetry = exercise({
  id: 'xstate-practice-payment-retry',
  title: 'Оплата: запрос, таймаут, повтор и «попытки кончились»',
  level: 'S',
  env: 'react',
  starter: `
import { setup, assign, fromPromise } from 'xstate';
import { api } from '@academy/api';

// Шаги cart и shipping готовы. Допиши состояние payment (и exhausted внутри него).
//
// Вход в payment (из shipping): attempts = 0, error = null.
// payment.paying:
//   - при входе attempts + 1 (action countAttempt);
//   - invoke актора pay с input { items: context.items };
//   - успех → вне payment, в done; в context.orderNumber — номер заказа (event.output.number), error = null (action saveOrder);
//   - ошибка → payment.failed; в context.error — event.error.message (action saveError);
//   - если за время payTimeout (имя задержки из setup) ответа нет → payment.failed, error = 'Таймаут'.
//     Запрос при этом отменяется сам (invoke останавливается при выходе из состояния).
// payment.failed:
//   - RETRY → paying;
//   - если attempts уже 3 (guard noAttemptsLeft) — сразу payment.exhausted (always): RETRY там не принимается.
// На всё payment: CANCEL → shipping (запрос отменяется).
export const checkoutMachine = setup({
  actions: {
    setAddress: assign({
      address: ({ context, event }) => ({ ...context.address, [event.field]: event.value }),
    }),
    countAttempt: assign({ attempts: ({ context }) => context.attempts + 1 }),
    saveOrder: assign({ orderNumber: ({ event }) => event.output.number, error: null }),
    saveError: assign({ error: ({ event }) => event.error.message }),
  },
  guards: {
    hasItems: ({ context }) => context.items.length > 0,
    addressOk: ({ context }) => context.address.city.trim() !== '' && context.address.street.trim() !== '',
    noAttemptsLeft: ({ context }) => context.attempts >= 3,
  },
  actors: {
    pay: fromPromise(({ input, signal }) => api.orders.create({ customer: 'Гость', items: input.items }, { signal })),
  },
  delays: { payTimeout: 3000 },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({
    items: input?.items ?? [],
    address: { city: '', street: '' },
    attempts: 0,
    orderNumber: null,
    error: null,
  }),
  states: {${CART_SHIPPING}
    payment: {},
    done: { type: 'final' },
  },
});
`,
  solution: `
import { setup, assign, fromPromise } from 'xstate';
import { api } from '@academy/api';

export const checkoutMachine = setup({
  actions: {
    setAddress: assign({
      address: ({ context, event }) => ({ ...context.address, [event.field]: event.value }),
    }),
    countAttempt: assign({ attempts: ({ context }) => context.attempts + 1 }),
    saveOrder: assign({ orderNumber: ({ event }) => event.output.number, error: null }),
    saveError: assign({ error: ({ event }) => event.error.message }),
  },
  guards: {
    hasItems: ({ context }) => context.items.length > 0,
    addressOk: ({ context }) => context.address.city.trim() !== '' && context.address.street.trim() !== '',
    noAttemptsLeft: ({ context }) => context.attempts >= 3,
  },
  actors: {
    pay: fromPromise(({ input, signal }) => api.orders.create({ customer: 'Гость', items: input.items }, { signal })),
  },
  delays: { payTimeout: 3000 },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({
    items: input?.items ?? [],
    address: { city: '', street: '' },
    attempts: 0,
    orderNumber: null,
    error: null,
  }),
  states: {${CART_SHIPPING}
    payment: {
      initial: 'paying',
      entry: assign({ attempts: 0, error: null }),
      on: { CANCEL: 'shipping' },
      states: {
        paying: {
          entry: 'countAttempt',
          invoke: {
            src: 'pay',
            input: ({ context }) => ({ items: context.items }),
            onDone: { target: '#checkout.done', actions: 'saveOrder' },
            onError: { target: 'failed', actions: 'saveError' },
          },
          after: {
            payTimeout: { target: 'failed', actions: assign({ error: 'Таймаут' }) },
          },
        },
        failed: {
          always: { guard: 'noAttemptsLeft', target: 'exhausted' },
          on: { RETRY: 'paying' },
        },
        exhausted: {},
      },
    },
    done: { type: 'final' },
  },
});
`,
  tests: `
import { createActor, fromPromise } from 'xstate';

const tItems = [{ productId: 6, title: 'Wave Buds', price: 5000, qty: 2 }];
const tSleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Доводит автомат до оплаты с поддельным актором pay: настоящий API не нужен, время подконтрольно.
function tStart(pay, timeout = 40) {
  const machine = checkoutMachine.provide({ actors: { pay: fromPromise(pay) }, delays: { payTimeout: timeout } });
  const actor = createActor(machine, { input: { items: tItems } }).start();
  actor.send({ type: 'NEXT' });
  actor.send({ type: 'SET_ADDRESS', field: 'city', value: 'Казань' });
  actor.send({ type: 'SET_ADDRESS', field: 'street', value: 'Баумана 1' });
  actor.send({ type: 'NEXT' });
  return actor;
}
const tSnap = (actor) => actor.getSnapshot();

it('вход в оплату запускает запрос и считает попытку', () => {
  const inputs = [];
  const actor = tStart(async ({ input }) => { inputs.push(input); await tSleep(30); return { number: 'A-1' }; });
  expect(tSnap(actor).matches({ payment: 'paying' })).toBe(true);
  expect(tSnap(actor).context.attempts).toBe(1);
  expect(inputs).toEqual([{ items: tItems }]);
});

it('успех: done, номер заказа сохранён, ошибки нет', async () => {
  const actor = tStart(async () => ({ number: 'A-1031' }));
  await tSleep(20);
  expect(tSnap(actor).value).toBe('done');
  expect(tSnap(actor).status).toBe('done');
  expect(tSnap(actor).context.orderNumber).toBe('A-1031');
  expect(tSnap(actor).context.error).toBeNull();
});

it('ошибка запроса: payment.failed и текст ошибки в контексте', async () => {
  const actor = tStart(async () => { throw new Error('Карта отклонена'); });
  await tSleep(20);
  expect(tSnap(actor).value).toEqual({ payment: 'failed' });
  expect(tSnap(actor).context.error).toBe('Карта отклонена');
  expect(tSnap(actor).context.attempts).toBe(1);
});

it('RETRY из failed: новая попытка, потом успех сбрасывает ошибку', async () => {
  let calls = 0;
  const actor = tStart(async () => {
    calls++;
    if (calls === 1) throw new Error('Сбой сети');
    return { number: 'A-1032' };
  });
  await tSleep(20);
  expect(tSnap(actor).matches({ payment: 'failed' })).toBe(true);
  actor.send({ type: 'RETRY' });
  expect(tSnap(actor).matches({ payment: 'paying' })).toBe(true);
  expect(tSnap(actor).context.attempts).toBe(2);
  await tSleep(20);
  expect(tSnap(actor).value).toBe('done');
  expect(tSnap(actor).context.orderNumber).toBe('A-1032');
  expect(tSnap(actor).context.error).toBeNull();
  expect(calls).toBe(2);
});

it('RETRY посреди запроса игнорируется: второго запроса нет', async () => {
  let calls = 0;
  const actor = tStart(async () => { calls++; await tSleep(25); return { number: 'A-1' }; });
  actor.send({ type: 'RETRY' });
  actor.send({ type: 'RETRY' });
  expect(tSnap(actor).context.attempts).toBe(1);
  await tSleep(60);
  expect(calls).toBe(1);
  expect(tSnap(actor).value).toBe('done');
});

it('после трёх неудач — exhausted, и RETRY больше не работает', async () => {
  let calls = 0;
  const actor = tStart(async () => { calls++; throw new Error('Отказ ' + calls); });
  for (let i = 0; i < 2; i++) {
    await tSleep(20);
    expect(tSnap(actor).value).toEqual({ payment: 'failed' });
    actor.send({ type: 'RETRY' });
  }
  await tSleep(20);
  expect(tSnap(actor).value).toEqual({ payment: 'exhausted' });
  expect(tSnap(actor).context.attempts).toBe(3);
  expect(tSnap(actor).context.error).toBe('Отказ 3');
  actor.send({ type: 'RETRY' });
  await tSleep(20);
  expect(tSnap(actor).value).toEqual({ payment: 'exhausted' });
  expect(calls).toBe(3);
});

it('таймаут: failed с текстом «Таймаут», запрос отменён, поздний ответ ничего не меняет', async () => {
  let aborted = false;
  const actor = tStart(({ signal }) => new Promise((resolve) => {
    signal.addEventListener('abort', () => { aborted = true; });
    setTimeout(() => resolve({ number: 'A-LATE' }), 120);
  }), 40);
  expect(tSnap(actor).matches({ payment: 'paying' })).toBe(true);
  await tSleep(80);
  expect(tSnap(actor).value).toEqual({ payment: 'failed' });
  expect(tSnap(actor).context.error).toBe('Таймаут');
  expect(aborted).toBe(true);
  await tSleep(120);
  expect(tSnap(actor).value).toEqual({ payment: 'failed' });
  expect(tSnap(actor).context.orderNumber).toBeNull();
});

it('успех до таймаута: таймер снят, done не превращается в failed', async () => {
  const actor = tStart(async () => { await tSleep(10); return { number: 'A-7' }; }, 50);
  await tSleep(120);
  expect(tSnap(actor).value).toBe('done');
});

it('CANCEL отменяет запрос и возвращает в shipping; повторный вход обнуляет счётчик', async () => {
  let aborted = 0;
  let calls = 0;
  const actor = tStart(({ signal }) => new Promise((resolve) => {
    calls++;
    signal.addEventListener('abort', () => { aborted++; });
    setTimeout(() => resolve({ number: 'A-9' }), 100);
  }), 500);
  actor.send({ type: 'CANCEL' });
  expect(tSnap(actor).value).toBe('shipping');
  expect(aborted).toBe(1);
  await tSleep(130);
  expect(tSnap(actor).value).toBe('shipping');
  expect(tSnap(actor).context.orderNumber).toBeNull();
  actor.send({ type: 'NEXT' });
  expect(tSnap(actor).matches({ payment: 'paying' })).toBe(true);
  expect(tSnap(actor).context.attempts).toBe(1);
  expect(calls).toBe(2);
});

it('после CANCEL адрес остаётся в контексте', async () => {
  const actor = tStart(() => new Promise(() => {}), 500);
  actor.send({ type: 'CANCEL' });
  expect(tSnap(actor).context.address).toEqual({ city: 'Казань', street: 'Баумана 1' });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Вложенные состояния: payment — «папка» из paying, failed, exhausted',
        text: 'У `payment` есть свои `states` и `initial: \'paying\'`. Значение автомата станет объектом `{ payment: \'paying\' }`. Проверка — `snapshot.matches({ payment: \'paying\' })` или `matches(\'payment\')` (подойдёт любой вложенный шаг). Главное удобство: событие, которое обрабатывает сама «папка», работает во всех её шагах — `CANCEL: \'shipping\'` написан один раз на `payment`, а действует и в `paying`, и в `failed`.',
        code: `payment: {
  initial: 'paying',
  on: { CANCEL: 'shipping' },
  states: { paying: {…}, failed: {…}, exhausted: {} },
}`,
      },
      {
        title: 'invoke: запуск запроса на время пребывания в состоянии',
        text: '`invoke: { src: \'pay\' }` запускает актор из `setup({ actors })` при входе в `paying` и останавливает при выходе. `fromPromise` превращает функцию-промис в актор: успех приходит как событие `onDone` (результат в `event.output`), ошибка — как `onError` (в `event.error`). Вторая половина «автомат сам убирает за собой»: функция получает `signal`, и при выходе из `paying` он срабатывает, запрос отменяется, а поздний ответ автомат не увидит.',
        code: `invoke: {
  src: 'pay',
  input: ({ context }) => ({ items: context.items }),
  onDone: { target: '#checkout.done', actions: 'saveOrder' },
  onError: { target: 'failed', actions: 'saveError' },
}`,
      },
      {
        title: 'after: таймер, который сам снимается',
        text: '`after: { payTimeout: … }` — отложенный переход: через время из `setup({ delays })` автомат, если всё ещё в `paying`, уйдёт в `failed`. Если ответ пришёл раньше, состояние покинуто и таймер снят — отдельного `clearTimeout` писать не нужно. Поэтому `payTimeout` в тестах подменён на 40 мс через `machine.provide({ delays })`.',
        code: `after: { payTimeout: { target: 'failed', actions: assign({ error: 'Таймаут' }) } }`,
      },
      {
        title: 'always: мгновенный переход по условию',
        text: 'После перехода в `failed` автомат сразу проверяет `always`: если попытки кончились (`attempts >= 3`) — уходит в `exhausted` без всякого события. Поэтому в `exhausted` нет `RETRY`, и кнопка «Повторить» через `snapshot.can` сама гаснет. Счётчик не нужно проверять в каждом месте: условие записано один раз.',
        code: `failed: {
  always: { guard: 'noAttemptsLeft', target: 'exhausted' },
  on: { RETRY: 'paying' },
}`,
      },
      {
        title: 'Счётчик: entry в «папке» и в шаге',
        text: '`entry` родителя `payment` срабатывает один раз при входе в «папку» (из `shipping`) и обнуляет попытки; `entry` шага `paying` — при каждом входе в него, в том числе из `failed` по `RETRY`, и прибавляет единицу. Переход `failed → paying` внутри «папки» её `entry` не запускает: родитель не покидался.',
        code: `payment: { entry: assign({ attempts: 0, error: null }), … paying: { entry: 'countAttempt' } }`,
      },
    ],
    mistakes: [
      'Цель успешного перехода написать как `\'done\'` внутри `payment`: ищется `payment.done`, которого нет, и автомат падает при создании («Child state … does not exist»). Выход на верхний уровень — `\'#checkout.done\'` (по `id` автомата).',
      'Класть счётчик в `entry` самого `payment` — тогда он не растёт при повторе; класть обнуление в `paying` — тогда счётчик всегда 1 и «попытки кончились» не наступит.',
      'Сделать `RETRY` в `exhausted` с guard, а `always` убрать: кнопка «Повторить» остаётся активной, и приходится проверять число попыток в компоненте.',
      'Писать таймаут через `setTimeout` в action: при выходе из состояния таймер не снимается, и «Таймаут» прилетает в чужое состояние. `after` делает это сам.',
    ],
  },
  hints: [
    'Структура: `payment: { initial: \'paying\', entry: …, on: { CANCEL: \'shipping\' }, states: { paying, failed, exhausted } }`.',
    'Выйти из «папки» на верхний уровень: `target: \'#checkout.done\'` (у автомата `id: \'checkout\'`).',
    'Мгновенный переход по условию: `always: { guard: \'noAttemptsLeft\', target: \'exhausted\' }` внутри `failed`.',
  ],
});

export const impossibleStateBug = exercise({
  id: 'xstate-practice-impossible-state-bug',
  title: 'Двойная оплата: невозможные сочетания флагов',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useState } from 'react';
import { api } from '@academy/api';

const ITEMS = [{ productId: 6, title: 'Wave Buds', price: 5000, qty: 1 }];

// Жалобы с продакшена: «заказ создался дважды» и «написано и "Оплачен", и "Ошибка"».
// Три флага дают 8 сочетаний, осмысленных из них четыре. Замени флаги автоматом payMachine:
//   idle   — PAY → paying;
//   paying — запрос (invoke pay), успех → paid, ошибка → failed; событие PAY здесь НЕ принимается;
//   failed — PAY → paying (повторить);
//   paid   — финальное состояние.
// Контекст: number (номер заказа) и error (текст ошибки; после успешной оплаты — null).
// Экран: «Платим…» (кнопка выключена) · «Оплачен: A-1031» · «Ошибка: …» с кнопкой «Повторить» · иначе кнопка «Оплатить».
export const payMachine = null;

export default function Pay() {
  const [isLoading, setLoading] = useState(false);
  const [isPaid, setPaid] = useState(false);
  const [error, setError] = useState(null);
  const [number, setNumber] = useState(null);

  async function pay() {
    setLoading(true);
    try {
      const order = await api.orders.create({ customer: 'Гость', items: ITEMS });
      setNumber(order.number);
      setPaid(true);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  }

  return (
    <div>
      {isLoading && <p>Платим…</p>}
      {isPaid && <p>Оплачен: {number}</p>}
      {error && <p>Ошибка: {error}</p>}
      <button onClick={pay} disabled={isPaid}>{error ? 'Повторить' : 'Оплатить'}</button>
    </div>
  );
}
`,
  solution: `
import { setup, assign, fromPromise } from 'xstate';
import { useMachine } from '@xstate/react';
import { api } from '@academy/api';

const ITEMS = [{ productId: 6, title: 'Wave Buds', price: 5000, qty: 1 }];

export const payMachine = setup({
  actors: {
    pay: fromPromise(({ signal }) => api.orders.create({ customer: 'Гость', items: ITEMS }, { signal })),
  },
}).createMachine({
  id: 'pay',
  initial: 'idle',
  context: { number: null, error: null },
  states: {
    idle: { on: { PAY: 'paying' } },
    paying: {
      invoke: {
        src: 'pay',
        onDone: { target: 'paid', actions: assign({ number: ({ event }) => event.output.number, error: null }) },
        onError: { target: 'failed', actions: assign({ error: ({ event }) => event.error.message }) },
      },
    },
    failed: { on: { PAY: 'paying' } },
    paid: { type: 'final' },
  },
});

export default function Pay() {
  const [state, send] = useMachine(payMachine);
  return (
    <div>
      {state.matches('paying') && <p>Платим…</p>}
      {state.matches('paid') && <p>Оплачен: {state.context.number}</p>}
      {state.matches('failed') && <p>Ошибка: {state.context.error}</p>}
      <button onClick={() => send({ type: 'PAY' })} disabled={!state.can({ type: 'PAY' })}>
        {state.matches('failed') ? 'Повторить' : 'Оплатить'}
      </button>
    </div>
  );
}
`,
  tests: `
import { createActor, fromPromise } from 'xstate';
import { waitFor as tWaitFor } from '@testing-library/react';

afterEach(async () => {
  await tWaitFor(() => expect(api.log.every((r) => r.end !== -1)).toBe(true));
});

const tPosts = () => api.log.filter((r) => r.method === 'POST').length;

it('payMachine: в paying событие PAY игнорируется, запрос один', async () => {
  expect(payMachine).not.toBeNull();
  let calls = 0;
  const machine = payMachine.provide({
    actors: { pay: fromPromise(async () => { calls++; await new Promise((r) => setTimeout(r, 20)); return { number: 'A-5' }; }) },
  });
  const actor = createActor(machine).start();
  expect(actor.getSnapshot().value).toBe('idle');
  actor.send({ type: 'PAY' });
  actor.send({ type: 'PAY' });
  actor.send({ type: 'PAY' });
  expect(actor.getSnapshot().value).toBe('paying');
  expect(actor.getSnapshot().can({ type: 'PAY' })).toBe(false);
  await tWaitFor(() => expect(actor.getSnapshot().value).toBe('paid'));
  expect(actor.getSnapshot().status).toBe('done');
  expect(calls).toBe(1);
  expect(actor.getSnapshot().context).toEqual({ number: 'A-5', error: null });
});

it('payMachine: ошибка → failed, повтор → paid, ошибка из контекста исчезает', async () => {
  let calls = 0;
  const machine = payMachine.provide({
    actors: { pay: fromPromise(async () => { calls++; if (calls === 1) throw new Error('Карта отклонена'); return { number: 'A-6' }; }) },
  });
  const actor = createActor(machine).start();
  actor.send({ type: 'PAY' });
  await tWaitFor(() => expect(actor.getSnapshot().value).toBe('failed'));
  expect(actor.getSnapshot().context.error).toBe('Карта отклонена');
  expect(actor.getSnapshot().can({ type: 'PAY' })).toBe(true);
  actor.send({ type: 'PAY' });
  await tWaitFor(() => expect(actor.getSnapshot().value).toBe('paid'));
  expect(actor.getSnapshot().context.error).toBeNull();
  expect(actor.getSnapshot().context.number).toBe('A-6');
});

it('кнопка во время запроса выключена, а двойной щелчок даёт один заказ', async () => {
  api.delay = 80;
  render(<Pay />);
  const button = screen.getByRole('button');
  fireEvent.click(button);
  fireEvent.click(button);
  expect(screen.getByText('Платим…')).toBeTruthy();
  expect(screen.getByRole('button').disabled).toBe(true);
  await screen.findByText('Оплачен: A-1031', {}, { timeout: 1500 });
  expect(tPosts()).toBe(1);
  expect(screen.getByRole('button').disabled).toBe(true);
});

it('ошибка и успех не показываются вместе', async () => {
  api.delay = 30;
  api.failNext(1, 500);
  render(<Pay />);
  fireEvent.click(screen.getByRole('button'));
  await screen.findByText(/Ошибка/, {}, { timeout: 1500 });
  expect(screen.queryByText(/Оплачен/)).toBeNull();
  expect(screen.queryByText('Платим…')).toBeNull();
  const retry = screen.getByRole('button');
  expect(retry.textContent).toBe('Повторить');
  fireEvent.click(retry);
  await screen.findByText('Оплачен: A-1031', {}, { timeout: 1500 });
  expect(screen.queryByText(/Ошибка/)).toBeNull();
  expect(tPosts()).toBe(2);
});

it('до нажатия — только кнопка «Оплатить»', () => {
  render(<Pay />);
  expect(screen.getByRole('button').textContent).toBe('Оплатить');
  expect(screen.queryByText(/Платим|Оплачен|Ошибка/)).toBeNull();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Сколько на самом деле состояний',
        text: 'Три булевых флага (`isLoading`, `isPaid`, `error`) дают 2 × 2 × 2 = 8 сочетаний. Осмысленных четыре: ничего не было, идёт запрос, оплачено, ошибка. Остальные четыре — «невозможные», и баги живут именно в них: «идёт запрос и уже оплачено», «оплачено и ошибка» (после повтора старая ошибка осталась в `error`). Код каждый раз должен помнить, какие флаги надо сбросить.',
        code: `isLoading  isPaid  error
false      false   null    ← idle
true       false   null    ← paying
false      true    null    ← paid
false      false   'Сбой'  ← failed
true       true    …       ← невозможно, но возможно в коде`,
      },
      {
        title: 'Автомат: состояние одно, остальное следует из него',
        text: 'Вместо трёх флагов — одно значение `idle | paying | failed | paid`. «Идёт запрос и оплачено» теперь невозможно по построению: состояние одно. Ошибку и номер заказа держим в контексте и обновляем при переходе: при успехе `error` обнуляется там же, где пишется `number`.',
        code: `states: { idle, paying, failed, paid }`,
      },
      {
        title: 'Почему не будет двойной оплаты',
        text: 'Главное: в `paying` нет перехода на `PAY`. Второй щелчок — событие, на которое состояние не отвечает, и оно исчезает без следствий. Запрос запускает вход в `paying`, а войти туда можно из `idle` и `failed`, но не из самого `paying`. Защита в самой модели, а не в «не забыл ли я выключить кнопку».',
        code: `paying: { invoke: {…} },        // PAY не обрабатывается
failed: { on: { PAY: 'paying' } },`,
      },
      {
        title: 'Кнопка выключается тем же знанием: snapshot.can',
        text: '`disabled={!state.can({ type: \'PAY\' })}` — кнопка активна ровно тогда, когда автомат принимает событие. Условие не дублируется в компоненте, и если завтра в `paying` разрешат что-то ещё, интерфейс подстроится.',
        code: `<button disabled={!state.can({ type: 'PAY' })}>`,
      },
    ],
    mistakes: [
      '«Защитить» двойной щелчок флагом `if (isLoading) return`: это ещё одна проверка, которую надо помнить во всех местах, где можно начать оплату (кнопка, клавиша Enter, повтор). В автомате защита одна, в самой структуре.',
      'В `onDone` забыть обнулить `error`: после повтора на экране «Оплачен» и «Ошибка» рядом, как раньше.',
      'Написать `paying: { on: { PAY: \'paying\' } }` «для надёжности»: каждое такое нажатие перезапускает запрос — получилась двойная оплата, только через автомат.',
      'Хранить `isLoading` отдельно от автомата «для удобства»: снова два источника правды, и они расходятся.',
    ],
  },
  hints: [
    'Состояний четыре: `idle`, `paying`, `failed`, `paid`. Запрос — `invoke: { src: \'pay\', onDone, onError }` в `paying`.',
    'Контекст обновляет `assign` в `onDone` (номер, `error: null`) и в `onError` (`event.error.message`).',
    'В компоненте: `const [state, send] = useMachine(payMachine)`; кнопка — `disabled={!state.can({ type: \'PAY\' })}`.',
  ],
});

export const machineInReact = exercise({
  id: 'xstate-practice-machine-in-react',
  title: 'Автомат в React: createActorContext и useSelector',
  level: 'M',
  env: 'react',
  starter: `
import { setup, assign } from 'xstate';
import { createActorContext } from '@xstate/react';

// Автомат готов (это решение первой задачи).
const checkoutMachine = setup({
  actions: {
    setAddress: assign({
      address: ({ context, event }) => ({ ...context.address, [event.field]: event.value }),
    }),
  },
  guards: {
    hasItems: ({ context }) => context.items.length > 0,
    addressOk: ({ context }) => context.address.city.trim() !== '' && context.address.street.trim() !== '',
  },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({ items: input?.items ?? [], address: { city: '', street: '' } }),
  states: {
    cart: { on: { NEXT: { target: 'shipping', guard: 'hasItems' } } },
    shipping: {
      on: {
        BACK: 'cart',
        SET_ADDRESS: { actions: 'setAddress' },
        NEXT: { target: 'payment', guard: 'addressOk' },
      },
    },
    payment: { on: { BACK: 'shipping', PAY: 'done' } },
    done: { type: 'final' },
  },
});

// Задача — подключить его к экрану так, чтобы каждый компонент слушал только своё:
//  - Header: «Шаг: Корзина» (по значению автомата). Не перерисовывается при вводе адреса.
//  - Body: корзина (список «Название × кол-во») / AddressForm / «Доставка: город, улица» / «Заказ оформлен».
//    Перерисовывается только при смене шага.
//  - AddressForm: два поля с подписями «Город» и «Улица»; ввод — событие SET_ADDRESS.
//  - Controls: «Назад» (выключена, если BACK сейчас невозможно — snapshot.can) и «Далее» (на шаге payment — «Оплатить»,
//    событие PAY). Выключена, если событие невозможно. Перерисовывается, только когда меняется что-то из этого.
// Всё берётся из контекста: Ctx.useSelector (чтение) и Ctx.useActorRef (отправка событий; сам по себе не вызывает перерисовок).
const Ctx = createActorContext(checkoutMachine);

const renders = { header: 0, body: 0, form: 0, controls: 0 };
globalThis.__renders = renders;
const TITLES = { cart: 'Корзина', shipping: 'Доставка', payment: 'Оплата', done: 'Готово' };

function Header() {
  renders.header++;
  const step = 'cart';
  return <h2>Шаг: {TITLES[step]}</h2>;
}

function AddressForm() {
  renders.form++;
  return (
    <div>
      <label>Город <input /></label>
      <label>Улица <input /></label>
    </div>
  );
}

function Body() {
  renders.body++;
  return <p>…</p>;
}

function Controls() {
  renders.controls++;
  return (
    <div>
      <button>Назад</button>
      <button>Далее</button>
    </div>
  );
}

export default function App({ items }) {
  return (
    <Ctx.Provider options={{ input: { items } }}>
      <Header />
      <Body />
      <Controls />
    </Ctx.Provider>
  );
}
`,
  solution: `
import { setup, assign } from 'xstate';
import { createActorContext } from '@xstate/react';

const checkoutMachine = setup({
  actions: {
    setAddress: assign({
      address: ({ context, event }) => ({ ...context.address, [event.field]: event.value }),
    }),
  },
  guards: {
    hasItems: ({ context }) => context.items.length > 0,
    addressOk: ({ context }) => context.address.city.trim() !== '' && context.address.street.trim() !== '',
  },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({ items: input?.items ?? [], address: { city: '', street: '' } }),
  states: {
    cart: { on: { NEXT: { target: 'shipping', guard: 'hasItems' } } },
    shipping: {
      on: {
        BACK: 'cart',
        SET_ADDRESS: { actions: 'setAddress' },
        NEXT: { target: 'payment', guard: 'addressOk' },
      },
    },
    payment: { on: { BACK: 'shipping', PAY: 'done' } },
    done: { type: 'final' },
  },
});

const Ctx = createActorContext(checkoutMachine);

const renders = { header: 0, body: 0, form: 0, controls: 0 };
globalThis.__renders = renders;
const TITLES = { cart: 'Корзина', shipping: 'Доставка', payment: 'Оплата', done: 'Готово' };

function Header() {
  renders.header++;
  const step = Ctx.useSelector((s) => s.value);
  return <h2>Шаг: {TITLES[step]}</h2>;
}

function AddressForm() {
  renders.form++;
  const ref = Ctx.useActorRef();
  const address = Ctx.useSelector((s) => s.context.address);
  const set = (field) => (e) => ref.send({ type: 'SET_ADDRESS', field, value: e.target.value });
  return (
    <div>
      <label>Город <input value={address.city} onChange={set('city')} /></label>
      <label>Улица <input value={address.street} onChange={set('street')} /></label>
    </div>
  );
}

function Summary() {
  const address = Ctx.useSelector((s) => s.context.address);
  return <p>Доставка: {address.city}, {address.street}</p>;
}

function Body() {
  renders.body++;
  const step = Ctx.useSelector((s) => s.value);
  const items = Ctx.useSelector((s) => s.context.items);
  if (step === 'cart') {
    return <ul>{items.map((i) => <li key={i.productId}>{i.title} × {i.qty}</li>)}</ul>;
  }
  if (step === 'shipping') return <AddressForm />;
  if (step === 'payment') return <Summary />;
  return <p>Заказ оформлен</p>;
}

function Controls() {
  renders.controls++;
  const ref = Ctx.useActorRef();
  const step = Ctx.useSelector((s) => s.value);
  const next = step === 'payment' ? 'PAY' : 'NEXT';
  const canBack = Ctx.useSelector((s) => s.can({ type: 'BACK' }));
  const canNext = Ctx.useSelector((s) => s.can({ type: next }));
  return (
    <div>
      <button disabled={!canBack} onClick={() => ref.send({ type: 'BACK' })}>Назад</button>
      <button disabled={!canNext} onClick={() => ref.send({ type: next })}>
        {step === 'payment' ? 'Оплатить' : 'Далее'}
      </button>
    </div>
  );
}

export default function App({ items }) {
  return (
    <Ctx.Provider options={{ input: { items } }}>
      <Header />
      <Body />
      <Controls />
    </Ctx.Provider>
  );
}
`,
  tests: `
const tItems = [
  { productId: 6, title: 'Wave Buds', price: 5000, qty: 2 },
  { productId: 8, title: 'Orbit Watch', price: 15000, qty: 1 },
];
const tType = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tNext = () => screen.getByRole('button', { name: /Далее|Оплатить/ });
const tBack = () => screen.getByRole('button', { name: 'Назад' });

it('корзина: заголовок, товары, «Назад» выключена', () => {
  render(<App items={tItems} />);
  expect(screen.getByRole('heading').textContent).toBe('Шаг: Корзина');
  expect(screen.getByText('Wave Buds × 2')).toBeTruthy();
  expect(screen.getByText('Orbit Watch × 1')).toBeTruthy();
  expect(tBack().disabled).toBe(true);
  expect(tNext().disabled).toBe(false);
});

it('пустая корзина: «Далее» выключена', () => {
  render(<App items={[]} />);
  expect(tNext().disabled).toBe(true);
  fireEvent.click(tNext());
  expect(screen.getByRole('heading').textContent).toBe('Шаг: Корзина');
});

it('доставка: «Далее» включается, когда заполнены оба поля', () => {
  render(<App items={tItems} />);
  fireEvent.click(tNext());
  expect(screen.getByRole('heading').textContent).toBe('Шаг: Доставка');
  expect(tBack().disabled).toBe(false);
  expect(tNext().disabled).toBe(true);
  tType('Город', 'Казань');
  expect(screen.getByLabelText('Город').value).toBe('Казань');
  expect(tNext().disabled).toBe(true);
  tType('Улица', '   ');
  expect(tNext().disabled).toBe(true);
  tType('Улица', 'Баумана 1');
  expect(tNext().disabled).toBe(false);
});

it('весь путь: оплата показывает адрес, кнопка называется «Оплатить», в конце — «Заказ оформлен»', () => {
  render(<App items={tItems} />);
  fireEvent.click(tNext());
  tType('Город', 'Казань');
  tType('Улица', 'Баумана 1');
  fireEvent.click(tNext());
  expect(screen.getByRole('heading').textContent).toBe('Шаг: Оплата');
  expect(screen.getByText('Доставка: Казань, Баумана 1')).toBeTruthy();
  expect(tNext().textContent).toBe('Оплатить');
  fireEvent.click(tNext());
  expect(screen.getByRole('heading').textContent).toBe('Шаг: Готово');
  expect(screen.getByText('Заказ оформлен')).toBeTruthy();
  expect(tBack().disabled).toBe(true);
  expect(tNext().disabled).toBe(true);
});

it('«Назад» возвращает на шаг, и поля помнят адрес', () => {
  render(<App items={tItems} />);
  fireEvent.click(tNext());
  tType('Город', 'Казань');
  tType('Улица', 'Баумана 1');
  fireEvent.click(tNext());
  fireEvent.click(tBack());
  expect(screen.getByRole('heading').textContent).toBe('Шаг: Доставка');
  expect(screen.getByLabelText('Город').value).toBe('Казань');
  expect(screen.getByLabelText('Улица').value).toBe('Баумана 1');
});

it('при вводе адреса перерисовывается только форма, а заголовок и тело — нет', () => {
  render(<App items={tItems} />);
  fireEvent.click(tNext());
  const r = globalThis.__renders;
  const before = { ...r };
  tType('Город', 'К');
  tType('Город', 'Ка');
  tType('Город', 'Каз');
  expect(r.header).toBe(before.header);
  expect(r.body).toBe(before.body);
  expect(r.controls).toBe(before.controls);
  expect(r.form).toBeGreaterThan(before.form);
});

it('кнопки перерисовываются, только когда «можно / нельзя» меняется', () => {
  render(<App items={tItems} />);
  fireEvent.click(tNext());
  tType('Город', 'Казань');
  const r = globalThis.__renders;
  const before = r.controls;
  tType('Город', 'Казань1');
  tType('Город', 'Казань12');
  expect(r.controls).toBe(before);
  tType('Улица', 'Баумана');
  expect(r.controls).toBeGreaterThan(before);
});

it('два экземпляра не делят автомат', () => {
  render(<><App items={tItems} /><App items={[]} /></>);
  const buttons = screen.getAllByRole('button', { name: 'Далее' });
  expect(buttons[0].disabled).toBe(false);
  expect(buttons[1].disabled).toBe(true);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Один актор на экран, доступный через контекст',
        text: '`createActorContext(machine)` возвращает объект с `Provider` и хуками `useSelector`, `useActorRef`. Провайдер при монтировании создаёт актор (запускает автомат), а любой компонент ниже по дереву достаёт его из контекста React. Начальные данные автомата передаются так: `<Ctx.Provider options={{ input }}>`. Два провайдера — два независимых автомата.',
        code: `const Ctx = createActorContext(checkoutMachine);
<Ctx.Provider options={{ input: { items } }}>…</Ctx.Provider>`,
      },
      {
        title: 'useSelector: подписка на кусочек',
        text: '`Ctx.useSelector((s) => s.value)` читает из снимка (snapshot) только то, что нужно, и перерисовывает компонент, **только когда результат селектора изменился** (сравнение по `===`). Заголовку нужен шаг — он подписан на `s.value`, и ввод адреса (который меняет только `context`) ему не интересен. Селектор не должен возвращать каждый раз новый объект: он сработает как «изменилось» всегда.',
        code: `const step = Ctx.useSelector((s) => s.value);`,
      },
      {
        title: 'useActorRef: отправка без подписки',
        text: '`Ctx.useActorRef()` возвращает ссылку на актор: у неё есть `send`. Сама ссылка не меняется, поэтому компонент, которому нужно только отправлять события, не перерисовывается от состояния. В отличие от `useMachine`/`useActor`, которые возвращают снимок и перерисовывают на любой его сдвиг.',
        code: `const ref = Ctx.useActorRef();
ref.send({ type: 'SET_ADDRESS', field: 'city', value })`,
      },
      {
        title: 'can() как селектор: кнопка знает, можно ли',
        text: '`Ctx.useSelector((s) => s.can({ type: \'NEXT\' }))` возвращает булево. Кнопка перерисуется один раз, когда ответ сменится с «нельзя» на «можно» (адрес заполнен), и не будет дёргаться на каждую набранную букву. Условие «можно ли» не копируется в компонент: оно уже записано в guard автомата.',
        code: `const canNext = Ctx.useSelector((s) => s.can({ type: next }));`,
      },
    ],
    mistakes: [
      'Взять `useActor` / `useMachine` в каждом компоненте «на всякий случай»: все они перерисовываются на любое изменение, включая каждую букву адреса.',
      'Селектор `(s) => ({ step: s.value, address: s.context.address })` возвращает новый объект на каждое изменение — подписка срабатывает всегда. Либо два селектора, либо второй аргумент — функция сравнения (`shallowEqual` из `@xstate/react`).',
      'Создать актор в теле компонента (`createActor(machine).start()`) — он будет создаваться заново при каждой перерисовке. Для этого есть `useActorRef`/`useMachine`/Provider.',
      'Вызывать `send` во время рендера: «событие» — реакция на действие, а не на перерисовку.',
    ],
  },
  hints: [
    'Шаг и адрес читать селекторами: `Ctx.useSelector((s) => s.value)`, `Ctx.useSelector((s) => s.context.address)`.',
    'Отправлять события — через `const ref = Ctx.useActorRef(); ref.send({ type: \'BACK\' })`.',
    'Выключать кнопки: `Ctx.useSelector((s) => s.can({ type: \'BACK\' }))` и такой же для NEXT или PAY (по шагу).',
  ],
});

export const xstateQuiz = quiz({
  id: 'xstate-practice-quiz',
  level: 'M',
  question: 'Автомат стоит в `shipping`, адрес пуст. Приходит последовательность событий: `NEXT`, `SET_ADDRESS` (город «Уфа»), `NEXT`, `SET_ADDRESS` (улица «Ленина 3»), `NEXT`, `PAY`, `BACK`. Какое значение у автомата в конце? (Автомат из задачи 1: guard `addressOk` проверяет контекст, `done` — финальное.)',
  code: `shipping: { on: { BACK: 'cart', SET_ADDRESS: { actions: 'setAddress' }, NEXT: { target: 'payment', guard: 'addressOk' } } },
payment: { on: { BACK: 'shipping', PAY: 'done' } },
done: { type: 'final' }`,
  options: [
    { text: '`shipping`', explain: 'Это состояние из условия, с него начинали. Первые два `NEXT` действительно оставляют автомат в `shipping`, но третий (адрес уже заполнен) переводит в `payment`, а `PAY` — в `done`.' },
    { text: '`payment`', explain: 'Это значение было до `PAY`. `PAY` ведёт в `done`, а там автомат уже остановлен.' },
    { text: '`done`', correct: true, explain: 'Первый `NEXT` — guard `false` (город пуст), остаёмся. Второй `NEXT` — улица пуста, остаёмся. Третий — оба поля заполнены, переходим в `payment`. `PAY` → `done` (финальное, статус `done`). `BACK` в финальном состоянии игнорируется.' },
    { text: 'Ошибка: событие `BACK` нельзя отправить в завершённый автомат', explain: 'Отправка события в остановленный актор ничего не делает и не бросает ошибку (в v5 игнорируется).' },
  ],
});

export const checkoutDemo = playground({
  id: 'xstate-practice-checkout-demo',
  env: 'react',
  title: 'Оформление заказа целиком: автомат, актор и журнал переходов',
  code: `
import { useEffect, useState } from 'react';
import { setup, assign, fromPromise } from 'xstate';
import { createActorContext } from '@xstate/react';
import { api } from '@academy/api';

// ── features/checkout/machine.js ─────────────────────────────────────────────────────
const checkoutMachine = setup({
  actions: {
    setAddress: assign({ address: ({ context, event }) => ({ ...context.address, [event.field]: event.value }) }),
    countAttempt: assign({ attempts: ({ context }) => context.attempts + 1 }),
    saveOrder: assign({ orderNumber: ({ event }) => event.output.number, error: null }),
    saveError: assign({ error: ({ event }) => event.error.message }),
  },
  guards: {
    hasItems: ({ context }) => context.items.length > 0,
    addressOk: ({ context }) => context.address.city.trim() !== '' && context.address.street.trim() !== '',
    noAttemptsLeft: ({ context }) => context.attempts >= 3,
  },
  actors: {
    pay: fromPromise(({ input, signal }) => api.orders.create({ customer: 'Гость', items: input.items }, { signal })),
  },
  delays: { payTimeout: 3000 },
}).createMachine({
  id: 'checkout',
  initial: 'cart',
  context: ({ input }) => ({ items: input.items, address: { city: '', street: '' }, attempts: 0, orderNumber: null, error: null }),
  states: {
    cart: { on: { NEXT: { target: 'shipping', guard: 'hasItems' } } },
    shipping: { on: { BACK: 'cart', SET_ADDRESS: { actions: 'setAddress' }, NEXT: { target: 'payment', guard: 'addressOk' } } },
    payment: {
      initial: 'paying',
      entry: assign({ attempts: 0, error: null }),
      on: { CANCEL: 'shipping' },
      states: {
        paying: {
          entry: 'countAttempt',
          invoke: {
            src: 'pay',
            input: ({ context }) => ({ items: context.items }),
            onDone: { target: '#checkout.done', actions: 'saveOrder' },
            onError: { target: 'failed', actions: 'saveError' },
          },
          after: { payTimeout: { target: 'failed', actions: assign({ error: 'Таймаут' }) } },
        },
        failed: {
          always: { guard: 'noAttemptsLeft', target: 'exhausted' },
          on: { RETRY: 'paying' },
        },
        exhausted: {},
      },
    },
    done: { type: 'final' },
  },
});

// ── features/checkout/context.js ─────────────────────────────────────────────────────
const Checkout = createActorContext(checkoutMachine);
const ITEMS = [
  { productId: 6, title: 'Wave Buds', price: 5000, qty: 2 },
  { productId: 8, title: 'Orbit Watch', price: 15000, qty: 1 },
];
const TITLES = { cart: 'Корзина', shipping: 'Доставка', payment: 'Оплата', done: 'Готово' };
const money = (n) => n.toLocaleString('ru-RU') + ' ₽';

// ── features/checkout/ui ─────────────────────────────────────────────────────────────
function Steps() {
  const value = Checkout.useSelector((s) => s.value);
  const top = typeof value === 'string' ? value : Object.keys(value)[0];
  return (
    <p style={{ margin: '0 0 8px' }}>
      {Object.keys(TITLES).map((k) => (
        <span key={k} style={{ marginRight: 10, fontWeight: k === top ? 700 : 400, opacity: k === top ? 1 : 0.5 }}>{TITLES[k]}</span>
      ))}
    </p>
  );
}

function Cart() {
  const items = Checkout.useSelector((s) => s.context.items);
  const total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
  return (
    <div>
      {items.map((i) => <div key={i.productId}>{i.title} × {i.qty} — {money(i.price * i.qty)}</div>)}
      <b>Итого: {money(total)}</b>
    </div>
  );
}

function Address() {
  const ref = Checkout.useActorRef();
  const address = Checkout.useSelector((s) => s.context.address);
  const set = (field) => (e) => ref.send({ type: 'SET_ADDRESS', field, value: e.target.value });
  return (
    <div>
      <label>Город <input value={address.city} onChange={set('city')} /></label>{' '}
      <label>Улица <input value={address.street} onChange={set('street')} /></label>
    </div>
  );
}

function Payment() {
  const ref = Checkout.useActorRef();
  const snap = Checkout.useSelector((s) => s);
  const { attempts, error, address } = snap.context;
  return (
    <div>
      <p>Доставка: {address.city}, {address.street}</p>
      {snap.matches({ payment: 'paying' }) && <p>Платим… (попытка {attempts} из 3, таймаут 3 с)</p>}
      {snap.matches({ payment: 'failed' }) && (
        <p style={{ color: 'crimson' }}>Не вышло: {error}. <button onClick={() => ref.send({ type: 'RETRY' })}>Повторить</button></p>
      )}
      {snap.matches({ payment: 'exhausted' }) && <p style={{ color: 'crimson' }}>Попытки кончились: {error}. Вернитесь назад.</p>}
    </div>
  );
}

function Screen() {
  const ref = Checkout.useActorRef();
  const top = Checkout.useSelector((s) => (typeof s.value === 'string' ? s.value : Object.keys(s.value)[0]));
  const number = Checkout.useSelector((s) => s.context.orderNumber);
  const canBack = Checkout.useSelector((s) => s.can({ type: 'BACK' }) || s.can({ type: 'CANCEL' }));
  const canNext = Checkout.useSelector((s) => s.can({ type: 'NEXT' }));
  const back = () => ref.send({ type: ref.getSnapshot().matches('payment') ? 'CANCEL' : 'BACK' });
  return (
    <div>
      <Steps />
      {top === 'cart' && <Cart />}
      {top === 'shipping' && <Address />}
      {top === 'payment' && <Payment />}
      {top === 'done' && <p>Заказ оформлен: <b>{number}</b></p>}
      <p>
        <button disabled={!canBack} onClick={back}>Назад</button>{' '}
        {top !== 'payment' && top !== 'done' && <button disabled={!canNext} onClick={() => ref.send({ type: 'NEXT' })}>Далее</button>}
      </p>
    </div>
  );
}

// ── Журнал переходов: подписка на актор снаружи React ────────────────────────────────
function Log() {
  const ref = Checkout.useActorRef();
  const [rows, setRows] = useState([]);
  useEffect(() => {
    const sub = ref.subscribe((s) => {
      setRows((r) => [...r.slice(-5), JSON.stringify(s.value) + ' · попыток ' + s.context.attempts + (s.status === 'done' ? ' · завершён' : '')]);
    });
    return () => sub.unsubscribe();
  }, [ref]);
  return <pre style={{ fontSize: 12, margin: 0 }}>{rows.length ? rows.join('\\n') : 'переходов пока нет'}</pre>;
}

// ── Стенд: ломаем сеть, чтобы увидеть failed, повтор, exhausted, таймаут ─────────────
function Bench() {
  return (
    <p style={{ fontSize: 13 }}>
      <button onClick={() => { api.delay = 300; api.failNext(1, 500); }}>Сломать следующую оплату</button>{' '}
      <button onClick={() => { api.delay = 300; api.failNext(3, 500); }}>Сломать три подряд</button>{' '}
      <button onClick={() => { api.delay = 4000; }}>Сделать оплату медленной (4 с)</button>{' '}
      <button onClick={() => { api.delay = 300; }}>Всё починить</button>
    </p>
  );
}

export default function App() {
  return (
    <Checkout.Provider options={{ input: { items: ITEMS } }}>
      <Screen />
      <Bench />
      <Log />
    </Checkout.Provider>
  );
}
`,
});
