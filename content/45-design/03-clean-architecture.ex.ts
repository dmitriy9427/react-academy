import { exercise, quiz } from '../../src/data/types';

export const layersQuiz = quiz({
  id: 'design-layers-quiz',
  level: 'M',
  question: 'Какая зависимость нарушает правило зависимостей чистой архитектуры (стрелки — внутрь, к домену)?',
  options: [
    { text: 'Модуль домена `Order.ts` импортирует `axios` для отправки заказа', correct: true, explain: 'Домен — самый внутренний слой и не должен знать о транспорте. Правильно: домен описывает порт `OrderGateway`, а `axios`-адаптер в инфраструктуре его реализует.' },
    { text: 'React-компонент вызывает сценарий `placeOrder` из слоя приложения', explain: 'Внешний слой (интерфейс) зависит от внутреннего (приложение) — направление верное.' },
    { text: 'Адаптер `HttpOrderGateway` реализует интерфейс `OrderGateway`, объявленный в слое приложения', explain: 'Инфраструктура зависит от абстракции, которая лежит внутри. Это инверсия зависимостей и есть суть правила.' },
    { text: 'Сценарий `placeOrder` принимает `OrderGateway` аргументом', explain: 'Сценарий зависит только от порта (интерфейса), а конкретный адаптер ему передают снаружи.' },
  ],
});

export const dddQuiz = quiz({
  id: 'design-ddd-quiz',
  level: 'M',
  question: 'Какие утверждения о сущностях и объектах-значениях верны? (несколько ответов)',
  options: [
    { text: 'Два объекта `Money(100, "RUB")` равны, если равны сумма и валюта: это value object', correct: true, explain: 'У объекта-значения нет идентичности; важно содержимое. Его делают неизменяемым и сравнивают по полям.' },
    { text: 'Два пользователя с одинаковыми именем и email, но разными `id` — разные сущности', correct: true, explain: 'У сущности есть идентичность, не зависящая от атрибутов: имя может поменяться, а это всё тот же пользователь.' },
    { text: 'Инварианты (например, «количество в корзине > 0») проверяются в доменной модели, а не в компоненте', correct: true, explain: 'Если правило живёт в форме, его обойдёт другой вход (импорт, API). Домен должен не позволять создать недопустимое состояние.' },
    { text: 'Value object лучше делать изменяемым, чтобы экономить память', explain: 'Изменяемость ломает смысл: значение «100 ₽» не должно меняться на месте. Новое значение — новый объект.' },
  ],
});

export const createContainer = exercise({
  id: 'design-create-container',
  title: '🔧 Контейнер зависимостей',
  level: 'S',
  starter: `
// createContainer() -> { register, resolve, has }
//   register(name, factory, { singleton = true } = {})
//       factory(container) вызывается при resolve и получает контейнер, чтобы запросить свои зависимости
//   resolve(name) -> значение
//       singleton: factory вызывается один раз, результат запоминается; иначе — при каждом resolve
//       неизвестное имя -> Error('Не зарегистрировано: <name>')
//       циклическая зависимость (a -> b -> a) -> Error('Цикл: a -> b -> a')
//   has(name) -> boolean
// Повторный register того же имени заменяет регистрацию и сбрасывает закэшированный singleton.
function createContainer() {
  return null;
}
`,
  solution: `
function createContainer() {
  const registry = new Map();
  const cache = new Map();
  const stack = [];
  const container = {
    register(name, factory, { singleton = true } = {}) {
      registry.set(name, { factory, singleton });
      cache.delete(name);
    },
    has: (name) => registry.has(name),
    resolve(name) {
      const entry = registry.get(name);
      if (!entry) throw new Error('Не зарегистрировано: ' + name);
      if (entry.singleton && cache.has(name)) return cache.get(name);
      if (stack.includes(name)) throw new Error('Цикл: ' + [...stack, name].join(' -> '));
      stack.push(name);
      try {
        const value = entry.factory(container);
        if (entry.singleton) cache.set(name, value);
        return value;
      } finally {
        stack.pop();
      }
    },
  };
  return container;
}
`,
  tests: `
it('resolve создаёт значение через фабрику', () => {
  const c = createContainer();
  c.register('answer', () => 42);
  expect(c.resolve('answer')).toBe(42);
  expect(c.has('answer')).toBe(true);
  expect(c.has('нет')).toBe(false);
});

it('по умолчанию singleton: фабрика вызывается один раз', () => {
  const c = createContainer();
  let n = 0;
  c.register('obj', () => ({ id: ++n }));
  expect(c.resolve('obj')).toBe(c.resolve('obj'));
  expect(n).toBe(1);
});

it('singleton: false создаёт новое значение каждый раз', () => {
  const c = createContainer();
  let n = 0;
  c.register('obj', () => ({ id: ++n }), { singleton: false });
  expect(c.resolve('obj')).not.toBe(c.resolve('obj'));
  expect(n).toBe(2);
});

it('фабрика получает контейнер и берёт зависимости', () => {
  const c = createContainer();
  c.register('http', () => ({ get: (u) => 'GET ' + u }));
  c.register('api', (k) => ({ users: () => k.resolve('http').get('/users') }));
  expect(c.resolve('api').users()).toBe('GET /users');
});

it('зависимости ленивые: фабрика не вызывается до resolve', () => {
  const c = createContainer();
  let n = 0;
  c.register('x', () => ++n);
  expect(n).toBe(0);
});

it('неизвестное имя -> понятная ошибка', () => {
  const c = createContainer();
  expect(() => c.resolve('нет')).toThrow('Не зарегистрировано: нет');
});

it('неизвестная зависимость внутри фабрики тоже сообщает имя', () => {
  const c = createContainer();
  c.register('a', (k) => k.resolve('b'));
  expect(() => c.resolve('a')).toThrow('Не зарегистрировано: b');
});

it('цикл обнаруживается и описывается', () => {
  const c = createContainer();
  c.register('a', (k) => k.resolve('b'));
  c.register('b', (k) => k.resolve('a'));
  expect(() => c.resolve('a')).toThrow('Цикл: a -> b -> a');
});

it('после ошибки цикла контейнер остаётся рабочим', () => {
  const c = createContainer();
  c.register('a', (k) => k.resolve('b'));
  c.register('b', (k) => k.resolve('a'));
  expect(() => c.resolve('a')).toThrow();
  c.register('b', () => 'ок');
  expect(c.resolve('a')).toBe('ок');
});

it('повторный register заменяет регистрацию и сбрасывает кэш', () => {
  const c = createContainer();
  c.register('x', () => 1);
  expect(c.resolve('x')).toBe(1);
  c.register('x', () => 2);
  expect(c.resolve('x')).toBe(2);
});

it('в тесте зависимость подменяется фейком', () => {
  const c = createContainer();
  c.register('clock', () => ({ now: () => Date.now() }));
  c.register('greeter', (k) => ({ hello: () => 't=' + k.resolve('clock').now() }));
  c.register('clock', () => ({ now: () => 0 }));
  expect(c.resolve('greeter').hello()).toBe('t=0');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем контейнер', text: 'Когда сервисов десять, «собрать» их вручную (`new A(new B(new C()))`) в одном месте утомительно. Контейнер хранит рецепты — **фабрики** — и собирает граф зависимостей по требованию. Приложению нужен «корень композиции» (composition root): единственное место, где знают о конкретных реализациях.' },
      { title: 'Фабрика получает контейнер', text: 'Так фабрика сама просит то, что ей нужно, и контейнеру не надо угадывать зависимости по именам параметров.', code: `c.register('api', (k) => makeApi(k.resolve('http')));` },
      { title: 'Singleton и кэш', text: 'Для большинства сервисов нужен один экземпляр. Кэшируем результат отдельно от регистрации. Повторный `register` обязан сбросить кэш, иначе подмена в тесте не сработает.', code: `if (entry.singleton && cache.has(name)) return cache.get(name);` },
      { title: 'Обнаружение цикла', text: 'Ведём стек имён, которые разрешаются прямо сейчас. Если имя уже в стеке — цикл. `finally` с `pop` гарантирует, что после ошибки стек не «протечёт» и контейнер останется рабочим.', code: `if (stack.includes(name)) throw new Error('Цикл: ' + [...stack, name].join(' -> '));` },
    ],
    mistakes: [
      'Не снимать имя со стека при исключении: после первой ошибки любой resolve сообщает ложный «цикл».',
      'Проверять кэш после стека: singleton, уже созданный, ошибочно попадёт в проверку цикла.',
      'Вызывать контейнер из доменного кода (service locator): зависимости становятся скрытыми. Контейнер — только в корне композиции.',
    ],
  },
  hints: [
    'Три структуры: `registry` (рецепты), `cache` (готовые singleton) и массив `stack` (что разрешаем сейчас).',
    'Порядок в `resolve`: проверить регистрацию → кэш → цикл → вызвать фабрику.',
    'Снимай имя со стека в `finally`.',
  ],
});

export const cartDomain = exercise({
  id: 'design-cart-domain',
  title: 'Доменная модель: Money и Cart',
  level: 'M',
  starter: `
// Value object Money(amount, currency): неизменяемый, amount — целое число минимальных единиц (копейки).
//   money(amount, currency) — создать; amount не целое или < 0 -> Error('Некорректная сумма')
//   add(a, b)               — сумма; разные валюты -> Error('Разные валюты')
//   times(m, n)             — умножение на целое n >= 0
//   equals(a, b)            — равенство по значению
//
// Cart — неизменяемая сущность: каждая операция возвращает НОВУЮ корзину, исходная не меняется.
//   emptyCart(currency)
//   addItem(cart, { sku, price: Money, qty })  — qty целое >= 1, иначе Error('Количество должно быть >= 1');
//                                               цена в чужой валюте -> Error('Разные валюты');
//                                               тот же sku — qty складывается (цена берётся новая)
//   removeItem(cart, sku)                      — убирает позицию; если её нет — вернуть ту же корзину
//   total(cart)                                — Money
//   itemCount(cart)                            — суммарное количество штук
function money(amount, currency) {
  return null;
}
function add(a, b) {
  return null;
}
function times(m, n) {
  return null;
}
function equals(a, b) {
  return null;
}
function emptyCart(currency) {
  return null;
}
function addItem(cart, item) {
  return null;
}
function removeItem(cart, sku) {
  return null;
}
function total(cart) {
  return null;
}
function itemCount(cart) {
  return null;
}
`,
  solution: `
function money(amount, currency) {
  if (!Number.isInteger(amount) || amount < 0) throw new Error('Некорректная сумма');
  return Object.freeze({ amount, currency });
}
function add(a, b) {
  if (a.currency !== b.currency) throw new Error('Разные валюты');
  return money(a.amount + b.amount, a.currency);
}
function times(m, n) {
  return money(m.amount * n, m.currency);
}
function equals(a, b) {
  return a.amount === b.amount && a.currency === b.currency;
}
function emptyCart(currency) {
  return Object.freeze({ currency, items: Object.freeze([]) });
}
function addItem(cart, { sku, price, qty }) {
  if (!Number.isInteger(qty) || qty < 1) throw new Error('Количество должно быть >= 1');
  if (price.currency !== cart.currency) throw new Error('Разные валюты');
  const existing = cart.items.find((i) => i.sku === sku);
  const items = existing
    ? cart.items.map((i) => (i.sku === sku ? { sku, price, qty: i.qty + qty } : i))
    : [...cart.items, { sku, price, qty }];
  return Object.freeze({ currency: cart.currency, items: Object.freeze(items) });
}
function removeItem(cart, sku) {
  if (!cart.items.some((i) => i.sku === sku)) return cart;
  return Object.freeze({ currency: cart.currency, items: Object.freeze(cart.items.filter((i) => i.sku !== sku)) });
}
function total(cart) {
  return cart.items.reduce((sum, i) => add(sum, times(i.price, i.qty)), money(0, cart.currency));
}
function itemCount(cart) {
  return cart.items.reduce((n, i) => n + i.qty, 0);
}
`,
  tests: `
const rub = (n) => money(n, 'RUB');

it('money проверяет сумму', () => {
  expect(() => money(1.5, 'RUB')).toThrow('Некорректная сумма');
  expect(() => money(-1, 'RUB')).toThrow('Некорректная сумма');
  expect(money(0, 'RUB').amount).toBe(0);
});

it('money неизменяем', () => {
  const m = rub(10);
  try { m.amount = 99; } catch {}
  expect(m.amount).toBe(10);
});

it('add, times, equals работают по значению', () => {
  expect(equals(add(rub(100), rub(50)), rub(150))).toBe(true);
  expect(equals(times(rub(30), 3), rub(90))).toBe(true);
  expect(equals(rub(1), money(1, 'USD'))).toBe(false);
});

it('add не складывает разные валюты', () => {
  expect(() => add(rub(1), money(1, 'USD'))).toThrow('Разные валюты');
});

it('пустая корзина: итог 0, штук 0', () => {
  const c = emptyCart('RUB');
  expect(total(c)).toEqual(rub(0));
  expect(itemCount(c)).toBe(0);
});

it('addItem возвращает новую корзину, исходная не меняется', () => {
  const c0 = emptyCart('RUB');
  const c1 = addItem(c0, { sku: 'a', price: rub(100), qty: 2 });
  expect(c1).not.toBe(c0);
  expect(itemCount(c0)).toBe(0);
  expect(itemCount(c1)).toBe(2);
  expect(total(c1)).toEqual(rub(200));
});

it('тот же sku складывает количество', () => {
  let c = emptyCart('RUB');
  c = addItem(c, { sku: 'a', price: rub(100), qty: 1 });
  c = addItem(c, { sku: 'b', price: rub(50), qty: 1 });
  c = addItem(c, { sku: 'a', price: rub(100), qty: 2 });
  expect(itemCount(c)).toBe(4);
  expect(c.items).toHaveLength(2);
  expect(total(c)).toEqual(rub(350));
});

it('инварианты: количество и валюта', () => {
  const c = emptyCart('RUB');
  expect(() => addItem(c, { sku: 'a', price: rub(1), qty: 0 })).toThrow('Количество должно быть >= 1');
  expect(() => addItem(c, { sku: 'a', price: rub(1), qty: 1.5 })).toThrow('Количество должно быть >= 1');
  expect(() => addItem(c, { sku: 'a', price: money(1, 'USD'), qty: 1 })).toThrow('Разные валюты');
});

it('removeItem убирает позицию, а для отсутствующей возвращает ту же корзину', () => {
  let c = addItem(emptyCart('RUB'), { sku: 'a', price: rub(10), qty: 1 });
  expect(removeItem(c, 'zzz')).toBe(c);
  const c2 = removeItem(c, 'a');
  expect(itemCount(c2)).toBe(0);
  expect(itemCount(c)).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем отдельная модель', text: 'Правила бизнеса («количество не меньше 1», «валюты не смешиваем») должны жить в одном месте, независимо от интерфейса. Тогда их соблюдают и форма, и импорт, и API, и тесты не требуют DOM.' },
      { title: 'Value object', text: '`Money` не имеет идентичности: 100 ₽ — это 100 ₽. Его делают неизменяемым и хранят целые копейки, чтобы избежать ошибок плавающей точки (`0.1 + 0.2`). Конструктор отвергает недопустимые значения — остальной код может им доверять.', code: `if (!Number.isInteger(amount) || amount < 0) throw new Error('Некорректная сумма');` },
      { title: 'Сущность без мутаций', text: 'Каждая операция над корзиной строит новый объект. Исходная корзина остаётся целой: проще отлаживать, нет скрытых связей между владельцами ссылки, подходит для React-состояния.' },
      { title: 'Инварианты на входе', text: 'Проверки — в доменных функциях, а не в компоненте. Если правила нарушены, выбрасываем ошибку сразу, до построения нового состояния.', code: `if (price.currency !== cart.currency) throw new Error('Разные валюты');` },
    ],
    mistakes: [
      'Хранить деньги как `number` с плавающей точкой: итог `0.30000000000000004` уходит клиенту.',
      'Менять `cart.items.push(...)` на месте: прежние ссылки видят чужие изменения.',
      'Проверять правила только в форме: другой путь в систему обходит их.',
      'Складывать позиции с разными ценами для одного `sku` молча: решение (цена новая или старая) должно быть явным и покрытым тестом.',
    ],
  },
  hints: [
    '`Object.freeze` защитит объект от изменения в простом виде.',
    'В `addItem`: сначала проверки, потом поиск позиции с тем же `sku`.',
    '`total` — свёртка через `add` и `times`, начальное значение `money(0, cart.currency)`.',
  ],
});

export const storagePort = exercise({
  id: 'design-storage-port',
  title: '🔧 Порт и два адаптера: хранилище задач',
  level: 'S',
  starter: `
// Порт TaskRepository — контракт (интерфейс):
//   all()        -> Task[]          (в порядке добавления)
//   add(task)    -> void
//   update(task) -> void            (заменяет задачу с тем же id, порядок не меняется)
//   remove(id)   -> boolean         (был ли удалён)
//
// Адаптеры:
//   createMemoryRepository()            — массив в памяти
//   createWebStorageRepository(storage) — хранит JSON в storage.getItem/setItem под ключом 'tasks'
//                                         (storage — как localStorage; повреждённый JSON трактовать как пустой список)
//
// Сценарий (слой приложения), знает ТОЛЬКО порт:
//   createTaskService({ repo, genId }) -> { addTask(title), complete(id), pending() }
//     addTask(title)  — title.trim() пуст -> Error('Название обязательно'); иначе добавляет { id: genId(), title, done: false } и возвращает задачу
//     complete(id)    — помечает done: true через repo.update (нет такой — Error('Не найдено'))
//     pending()       — невыполненные
function createMemoryRepository() {
  return null;
}
function createWebStorageRepository(storage) {
  return null;
}
function createTaskService(deps) {
  return null;
}
`,
  solution: `
function createMemoryRepository() {
  let tasks = [];
  return {
    all: () => tasks.map((t) => ({ ...t })),
    add: (task) => { tasks.push({ ...task }); },
    update: (task) => { tasks = tasks.map((t) => (t.id === task.id ? { ...task } : t)); },
    remove: (id) => {
      const before = tasks.length;
      tasks = tasks.filter((t) => t.id !== id);
      return tasks.length < before;
    },
  };
}

function createWebStorageRepository(storage) {
  const KEY = 'tasks';
  const read = () => {
    try {
      const data = JSON.parse(storage.getItem(KEY));
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  };
  const write = (tasks) => storage.setItem(KEY, JSON.stringify(tasks));
  return {
    all: () => read(),
    add: (task) => write([...read(), task]),
    update: (task) => write(read().map((t) => (t.id === task.id ? task : t))),
    remove: (id) => {
      const tasks = read();
      const next = tasks.filter((t) => t.id !== id);
      write(next);
      return next.length < tasks.length;
    },
  };
}

function createTaskService({ repo, genId }) {
  return {
    addTask(title) {
      if (!title.trim()) throw new Error('Название обязательно');
      const task = { id: genId(), title, done: false };
      repo.add(task);
      return task;
    },
    complete(id) {
      const task = repo.all().find((t) => t.id === id);
      if (!task) throw new Error('Не найдено');
      repo.update({ ...task, done: true });
    },
    pending: () => repo.all().filter((t) => !t.done),
  };
}
`,
  tests: `
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k) => (k in data ? data[k] : null),
    setItem: (k, v) => { data[k] = String(v); },
  };
}

const adapters = {
  память: () => createMemoryRepository(),
  'web-хранилище': () => createWebStorageRepository(fakeStorage()),
};

for (const [name, make] of Object.entries(adapters)) {
  describe('контракт порта: ' + name, () => {
    it('all возвращает добавленное по порядку', () => {
      const repo = make();
      repo.add({ id: '1', title: 'a', done: false });
      repo.add({ id: '2', title: 'b', done: false });
      expect(repo.all().map((t) => t.id)).toEqual(['1', '2']);
    });

    it('remove сообщает, был ли удалён элемент', () => {
      const repo = make();
      repo.add({ id: '1', title: 'a', done: false });
      expect(repo.remove('1')).toBe(true);
      expect(repo.remove('1')).toBe(false);
      expect(repo.all()).toEqual([]);
    });

    it('полученный список — копия: его изменение не влияет на хранилище', () => {
      const repo = make();
      repo.add({ id: '1', title: 'a', done: false });
      repo.all().push({ id: 'x' });
      repo.all()[0].title = 'взлом';
      expect(repo.all()).toEqual([{ id: '1', title: 'a', done: false }]);
    });
  });
}

it('web-адаптер хранит JSON под ключом tasks и читает его заново', () => {
  const storage = fakeStorage();
  const repo = createWebStorageRepository(storage);
  repo.add({ id: '1', title: 'a', done: false });
  expect(JSON.parse(storage.data.tasks)).toEqual([{ id: '1', title: 'a', done: false }]);
  expect(createWebStorageRepository(storage).all()).toHaveLength(1);
});

it('web-адаптер переживает повреждённый JSON', () => {
  const repo = createWebStorageRepository(fakeStorage({ tasks: '{не json' }));
  expect(repo.all()).toEqual([]);
  repo.add({ id: '1', title: 'a', done: false });
  expect(repo.all()).toHaveLength(1);
});

for (const [name, make] of Object.entries(adapters)) {
  describe('сценарий поверх адаптера: ' + name, () => {
    function setup() {
      let n = 0;
      return createTaskService({ repo: make(), genId: () => 'id' + ++n });
    }

    it('addTask создаёт задачу и валидирует название', () => {
      const s = setup();
      expect(s.addTask('купить хлеб')).toEqual({ id: 'id1', title: 'купить хлеб', done: false });
      expect(() => s.addTask('   ')).toThrow('Название обязательно');
    });

    it('complete помечает выполненной и не меняет порядок', () => {
      const s = setup();
      s.addTask('a');
      s.addTask('b');
      s.addTask('c');
      s.complete('id2');
      expect(s.pending().map((t) => t.title)).toEqual(['a', 'c']);
    });

    it('complete неизвестной задачи — ошибка', () => {
      expect(() => setup().complete('нет')).toThrow('Не найдено');
    });
  });
}

it('сценарий не знает адаптера: работает с любым объектом, соблюдающим порт', () => {
  const calls = [];
  const spy = {
    all: () => [{ id: 'q', title: 't', done: false }],
    add: (t) => calls.push(['add', t.id]),
    update: (t) => calls.push(['update', t.id, t.done]),
    remove: () => false,
  };
  const s = createTaskService({ repo: spy, genId: () => 'new' });
  s.addTask('x');
  s.complete('q');
  expect(calls).toEqual([['add', 'new'], ['update', 'q', true]]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Порт — контракт в терминах приложения', text: 'Сценарию нужно «получить все», «добавить», «обновить», «удалить». Как это хранится — его не касается. Этот список методов и есть **порт**. Заметь: `update` в порте нужен, чтобы сохранить порядок (`remove` + `add` переставил бы задачу в конец). Порт проектируется под нужды сценариев, а не под удобство хранилища.' },
      { title: 'Два адаптера', text: 'Память нужна для тестов и быстрых прототипов, web-хранилище — для настоящего браузера. Оба соблюдают один контракт. Поэтому набор тестов «контракт порта» запускается в цикле для каждого адаптера: так выявляется расхождение в поведении.', code: `for (const [name, make] of Object.entries(adapters)) { ... }` },
      { title: 'Копии на границе', text: 'Адаптер в памяти возвращает копии, как это неизбежно делает хранилище с JSON. Иначе вызывающий код мог бы изменить хранилище, минуя порт, и два адаптера вели бы себя по-разному.' },
      { title: 'Сценарий зависит от порта', text: 'Сервис получает `repo` и `genId` снаружи (внедрение зависимостей из 45/01). Теперь сценарий проверяется на любом объекте-шпионе, а при смене localStorage на IndexedDB или HTTP меняется только адаптер.', code: `createTaskService({ repo, genId })` },
    ],
    mistakes: [
      'Дать сценарию `localStorage` напрямую: тест сценария требует браузера, а смена хранилища — переписывания логики.',
      'Реализовать порт в адаптерах «примерно одинаково»: без общего набора тестов поведение расходится (копия против ссылки).',
      'Не обработать повреждённый JSON: приложение падает при старте у пользователя со старыми данными.',
      'Перемещать задачу в конец при обновлении (`remove` + `add`): незаметно ломает порядок.',
    ],
  },
  hints: [
    'Начни с адаптера в памяти и `createTaskService`, потом сделай web-адаптер.',
    '`complete`: найди задачу через `repo.all()`, затем `repo.update({ ...task, done: true })`.',
    'В web-адаптере читай и парси JSON при каждом вызове, `try/catch` вокруг `JSON.parse`.',
  ],
});
