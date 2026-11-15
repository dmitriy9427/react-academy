import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from './helpers';

export const whyGenerics = quiz({
  id: 'why-generics',
  question: 'Чем `function first<T>(arr: T[]): T | undefined` лучше, чем `function first(arr: any[]): any`?',
  options: [
    { text: 'Тип результата связан с типом аргумента: для `string[]` вернётся `string | undefined`', correct: true, explain: 'Дженерик — это «переменная для типа». Связь между входом и выходом сохраняется, а `any` её теряет.' },
    { text: 'Дженерики быстрее в рантайме', explain: 'Типов в рантайме нет — генерируется один и тот же JS.' },
    { text: 'Ничем, это синтаксический сахар', explain: 'С any автодополнение и проверки после вызова пропадают.' },
  ],
});

export const genericUseless = quiz({
  id: 'generic-useless',
  level: 'M',
  question: 'Какие из этих сигнатур используют дженерик зря или обманывают читателя? (отметь все такие)',
  options: [
    { text: '`function log<T>(x: T): void`', correct: true, explain: '`T` встречается один раз и ничего не связывает. Честная запись — `function log(x: unknown): void`.' },
    { text: '`function parse<T>(text: string): T`', correct: true, explain: '`T` стоит только в результате: компилятор не может его проверить, это скрытое `as T`. Вызов `parse<User>(text)` выглядит безопасно, но ничего не гарантирует — лучше вернуть `unknown` и сузить.' },
    { text: '`function first<T>(items: T[]): T | undefined`', explain: '`T` связывает вход и выход: для `string[]` вернётся `string | undefined`. Дженерик нужен.' },
    { text: '`function getProperty<T, K extends keyof T>(obj: T, key: K): T[K]`', explain: '`K` и `T` связаны ограничением, а результат вычисляется из обоих. Каждый параметр типа работает.' },
  ],
});

export const getProperty = exercise({
  id: 'get-property',
  title: 'Типобезопасный доступ к свойству',
  env: 'types',
  level: 'M',
  starter: `
// getProperty(obj, key) должна:
// - принимать только существующие ключи объекта
// - возвращать тип именно этого свойства
function getProperty(obj: any, key: string): any {
  return obj[key];
}
`,
  solution: `
function getProperty<T, K extends keyof T>(obj: T, key: K): T[K] {
  return obj[key];
}
`,
  tests: `const user = { id: 1, name: 'Ann', tags: ['admin'] };

const id = getProperty(user, 'id');
const tags = getProperty(user, 'tags');
type cases = [
  Expect<Equal<typeof id, number>>,
  Expect<Equal<typeof tags, string[]>>,
];

// @ts-expect-error — такого ключа нет
getProperty(user, 'email');
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Чего хотим', text: 'Два требования: ключ только из ключей объекта, а тип результата — тип именно этого свойства. `any` и `string` не дают ни того ни другого.' },
      { title: 'Два параметра типа', text: '`T` — тип объекта, `K` — тип ключа. Они связаны ограничением: `K` может быть только одним из ключей `T`.', code: `function getProperty<T, K extends keyof T>(obj: T, key: K)` },
      { title: 'Результат', text: '`T[K]` — тип значения по ключу `K`. Для `getProperty(user, \'id\')` это `number`, для `\'tags\'` — `string[]`.', code: `: T[K] {\n  return obj[key];\n}` },
      { title: 'Проверка', text: 'Запись `@ts-expect-error` в тестах требует, чтобы `getProperty(user, \'email\')` была ошибкой компиляции: ключа `email` нет в `keyof typeof user`.' },
    ],
    mistakes: [
      'Написать `key: keyof T` без параметра `K`: тогда результат — объединение типов всех свойств, а не одного.',
      'Забыть ограничение `K extends keyof T`: `obj[key]` перестаёт компилироваться, а неверные ключи проходят.',
      'Вернуть `any` «для простоты»: тест `Equal<typeof id, number>` упадёт.',
    ],
  },
  hints: ['Два параметра типа: объект `T` и ключ `K`, ограниченный `keyof T`.', 'Тип результата — индексный доступ `T[K]`.'],
});

export const myPick = exercise({
  id: 'my-pick',
  title: 'Свой Pick',
  env: 'types',
  level: 'M',
  starter: `
// MyPick<T, K> — объект только с ключами K из T (как встроенный Pick).
// K должен быть ограничен ключами T.
type MyPick<T, K> = any;
`,
  solution: `
type MyPick<T, K extends keyof T> = {
  [P in K]: T[P];
};
`,
  tests: `interface Todo {
  title: string;
  description: string;
  done: boolean;
}

type cases = [
  Expect<Equal<MyPick<Todo, 'title'>, { title: string }>>,
  Expect<Equal<MyPick<Todo, 'title' | 'done'>, { title: string; done: boolean }>>,
];

// @ts-expect-error — ключа нет в Todo
type Invalid = MyPick<Todo, 'title' | 'author'>;
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Что такое Pick', text: 'Из объектного типа берём только перечисленные ключи: из `Todo` с тремя полями `MyPick<Todo, \'title\' | \'done\'>` оставляет два.' },
      { title: 'Ограничение', text: '`K extends keyof T` — нельзя выбрать ключ, которого нет. Тест с `@ts-expect-error` проверяет именно это.', code: `type MyPick<T, K extends keyof T> =` },
      { title: 'Обход ключей', text: '`[P in K]` — «для каждого ключа P из объединения K»; значение берём тем же индексным доступом `T[P]`.', code: `{ [P in K]: T[P] };` },
    ],
    mistakes: [
      'Пропустить ограничение: тип с лишним ключом соберётся без ошибки, а тест с `@ts-expect-error` упадёт.',
      'Написать `[P in keyof T]`: это обход всех ключей, получится копия `T`, а не выборка.',
    ],
  },
  hints: ['Ограничь `K extends keyof T`.', 'Mapped type: `{ [P in K]: T[P] }` — пройти по каждому ключу из K.'],
});

export const groupBy = exercise({
  id: 'group-by',
  title: 'Дженерик groupBy',
  lang: 'ts',
  level: 'M',
  starter: `
// groupBy(items, getKey) группирует элементы по ключу.
// Сигнатура должна быть дженериком: тип элементов сохраняется в результате.
function groupBy(items: any[], getKey: (item: any) => string): Record<string, any[]> {
  return {};
}
`,
  solution: `
function groupBy<T, K extends PropertyKey>(items: readonly T[], getKey: (item: T) => K): Record<K, T[]> {
  const result = {} as Record<K, T[]>;
  for (const item of items) {
    const key = getKey(item);
    (result[key] ??= []).push(item);
  }
  return result;
}
`,
  tests: `
const users = [
  { name: 'Ann', role: 'admin' },
  { name: 'Bob', role: 'user' },
  { name: 'Eve', role: 'admin' },
];
it('группирует', () => {
  expect(groupBy(users, (u) => u.role)).toEqual({
    admin: [users[0], users[2]],
    user: [users[1]],
  });
});
it('пустой массив', () => {
  expect(groupBy([], (x) => String(x))).toEqual({});
});
it('числовые ключи', () => {
  expect(groupBy([1, 2, 3, 4], (n) => n % 2)).toEqual({ 0: [2, 4], 1: [1, 3] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Что должно сохраняться', text: 'Элемент `T` входит и выходит тем же типом: из `User[]` получаем `Record<string, User[]>`, а не `any[]`.' },
      { title: 'Параметры типа', text: '`T` — элемент, `K extends PropertyKey` — тип ключа. `PropertyKey` — это `string`, `number` или `symbol`: всё, что может быть ключом объекта.', code: `function groupBy<T, K extends PropertyKey>(\n  items: readonly T[],\n  getKey: (item: T) => K,\n): Record<K, T[]>` },
      { title: 'Тело', text: 'Берём ключ, при первом появлении создаём пустой массив оператором `??=` и добавляем элемент. Пустой массив на входе даёт пустой объект.', code: `(result[key] ??= []).push(item);` },
    ],
    mistakes: [
      'Ограничить ключ только `string`: тест с числовыми ключами (`n % 2`) перестанет компилироваться.',
      'Начать с `{}` без приведения типа: компилятор не знает, что в нём будут массивы (`as Record<K, T[]>`).',
      'Мутировать входной массив `items`: тесты сравнивают результат, но так вести себя функция не должна.',
    ],
  },
  hints: [
    'Параметры типа: `T` — элемент, `K extends PropertyKey` — ключ (строка, число или symbol).',
    'Удобный приём: `(result[key] ??= []).push(item)`.',
  ],
});

export const inferBug = exercise({
  id: 'infer-bug',
  title: 'Вывод расширил литерал до string',
  env: 'types',
  kind: 'bug',
  level: 'M',
  starter: `
// Фабрика действий (как в Redux). Хотим, чтобы тип действия остался литералом:
//   action('add', 1)  →  { type: 'add'; payload: number }
// Сейчас вывод даёт { type: string; ... } — и union действий не различить.
// Тип первого аргумента должен быть только строкой.
function action<T, P>(type: T, payload: P): { type: T; payload: P } {
  return { type, payload };
}
`,
  solution: `
function action<T extends string, P>(type: T, payload: P): { type: T; payload: P } {
  return { type, payload };
}
`,
  tests: `const add = action('add', 1);
const remove = action('remove', { id: 1 });

type cases = [
  Expect<Equal<typeof add, { type: 'add'; payload: number }>>,
  Expect<Equal<typeof remove, { type: 'remove'; payload: { id: number } }>>,
];

// type обязан быть строкой
// @ts-expect-error
action(1, 2);
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Что происходит', text: 'Для `T` без ограничения TypeScript берёт тип аргумента и, раз `T` лежит внутри объекта `{ type: T }`, **расширяет** литерал `\'add\'` до `string`: считает, что поле может измениться. Так же `let x = \'add\'` получает тип `string`.' },
      { title: 'Что меняет extends', text: 'Если у параметра типа есть ограничение-примитив (`T extends string`), компилятор понимает: пользователю важен именно литерал, и сохраняет `\'add\'`.', code: `function action<T extends string, P>(` },
      { title: 'Бонус', text: 'Ограничение заодно запрещает передать число: `action(1, 2)` теперь ошибка. Второй параметр `P` ограничения не получает — его расширение нам не мешает: `payload: number`.' },
    ],
    mistakes: [
      'Написать вызов `action<\'add\', number>(...)`: работает, но это ручная работа на каждый вызов, а нужно починить сигнатуру.',
      'Ограничить `T extends any`: ограничение не примитив, расширение остаётся.',
      'Добавить `as const` в теле функции: на тип результата для вызывающего это не влияет.',
    ],
  },
  hints: [
    'Литерал сохраняется, если у параметра типа есть ограничение-примитив.',
    'Что должно стоять после `T`?',
  ],
});

export const typedList = exercise({
  id: 'typed-list',
  title: 'Дженерик-компонент List',
  env: 'types',
  level: 'M',
  starter: `
// В React компонент — это функция от props. Здесь React-типов нет, поэтому «рисуем» строками:
// List({ items, renderItem, keyOf }) возвращает массив строк.
// Требования: renderItem и keyOf получают элемент ТОГО ЖЕ типа, что лежит в items.
type ListProps<T> = any;

function List(props: any): string[] {
  return [];
}
`,
  solution: `
type ListProps<T> = {
  items: readonly T[];
  renderItem: (item: T, index: number) => string;
  keyOf: (item: T) => string | number;
};

function List<T>(props: ListProps<T>): string[] {
  return props.items.map((item, i) => props.keyOf(item) + ':' + props.renderItem(item, i));
}
`,
  tests: `const users = [
  { id: 1, name: 'Ann' },
  { id: 2, name: 'Bob' },
];

// T выводится из items, колбэки получают тип элемента
List({
  items: users,
  renderItem: (u, i) => {
    type check = [Expect<Equal<typeof u, { id: number; name: string }>>, Expect<Equal<typeof i, number>>];
    return u.name;
  },
  keyOf: (u) => u.id,
});

const out: string[] = List({ items: [1, 2], renderItem: (n) => String(n * 2), keyOf: (n) => n });

// у элемента нет поля age
// @ts-expect-error
List({ items: users, renderItem: (u) => u.age, keyOf: (u) => u.id });
// ключ должен быть строкой или числом
// @ts-expect-error
List({ items: users, renderItem: (u) => u.name, keyOf: (u) => ({}) });
// renderItem обязан вернуть строку
// @ts-expect-error
List({ items: users, renderItem: (u) => u.id, keyOf: (u) => u.id });
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Список не знает, что в нём лежит: пользователи, товары или числа. Но `renderItem` и `keyOf` обязаны получить элемент того же типа, что в `items` — это и есть связь, которую выражает `T`.' },
      { title: 'Тип props', text: 'Параметр типа `T` вынесен в `ListProps<T>`: `items` — массив `T`, а колбэки принимают `T`.', code: `type ListProps<T> = {\n  items: readonly T[];\n  renderItem: (item: T, index: number) => string;\n  keyOf: (item: T) => string | number;\n};` },
      { title: 'Функция', text: 'Параметр `T` у самой функции: `function List<T>(props: ListProps<T>)`. TypeScript выведет `T` из `items`, и в колбэках `u` получит нужный тип без аннотаций.', code: `function List<T>(props: ListProps<T>): string[]` },
      { title: 'Почему readonly', text: '`readonly T[]` принимает и обычные, и `as const`-массивы; сам список элементы не меняет.' },
    ],
    mistakes: [
      'Оставить в `ListProps` типы колбэков как `(item: any) => ...`: тест на `typeof u` упадёт.',
      'Дать дженерик только функции, но не типу props: `ListProps` останется без параметра, и ссылаться на `T` в нём нельзя.',
      'Написать `function List<T, U>(...)` с отдельным типом элемента для колбэков: связь с `items` потеряется.',
    ],
  },
  hints: [
    'Нужен параметр типа и у `ListProps<T>`, и у функции `List<T>`.',
    'В `renderItem` и `keyOf` первый параметр — `item: T`. `items` — `readonly T[]`.',
  ],
});

export const typedEmitter = exercise({
  id: 'typed-emitter',
  title: '🔧 Типизированный emitter',
  env: 'types',
  level: 'S',
  starter: `
// Шина событий с картой событий E: ключ — имя события, значение — тип данных события.
//   createEmitter<{ login: { user: string } }>() →
//   on('login', (p) => ...)   — p имеет тип { user: string }
//   emit('login', { user: 'Ann' })   — данные обязаны подходить к событию
// Имя события — только ключ карты. Реализация тоже должна работать.
function createEmitter<E>() {
  return {
    on(name: string, cb: (payload: any) => void): void {},
    emit(name: string, payload: any): void {},
  };
}
`,
  solution: `
type Handlers<E> = { [K in keyof E]?: Array<(payload: E[K]) => void> };

function createEmitter<E>() {
  const handlers: Handlers<E> = {};
  return {
    on<K extends keyof E>(name: K, cb: (payload: E[K]) => void): void {
      (handlers[name] ??= []).push(cb);
    },
    emit<K extends keyof E>(name: K, payload: E[K]): void {
      handlers[name]?.forEach((cb) => cb(payload));
    },
  };
}
`,
  tests: `type Events = {
  login: { user: string };
  logout: { reason: string };
  count: number;
};
const em = createEmitter<Events>();

em.on('login', (p) => {
  type check = [Expect<Equal<typeof p, { user: string }>>];
});
em.on('count', (p) => {
  type check = [Expect<Equal<typeof p, number>>];
});
em.emit('login', { user: 'Ann' });
em.emit('count', 3);

// такого события нет
// @ts-expect-error
em.emit('nope', 1);
// данные не подходят к событию
// @ts-expect-error
em.emit('count', 'x');
// @ts-expect-error
em.emit('login', { user: 1 });
// данные забыли
// @ts-expect-error
em.emit('login');
// подписаться на несуществующее событие
// @ts-expect-error
em.on('nope', () => {});
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Карта событий', text: 'Тип `E` — это объект вида `{ login: ...; count: number }`. Его ключи — имена событий, значения — данные. Дженерик у самой фабрики: `createEmitter<E>()`; значения для вывода нет, поэтому `E` пишет вызывающий.' },
      { title: 'Связь имени и данных', text: 'Каждый метод получает свой параметр `K extends keyof E`. Имя события — `K`, данные — `E[K]`. Так для `\'count\'` данные обязаны быть числом, а для `\'login\'` — объектом с `user`.', code: `on<K extends keyof E>(name: K, cb: (payload: E[K]) => void): void` },
      { title: 'Хранилище', text: 'Обработчики лежат в объекте `Handlers<E>`: для каждого ключа — массив функций, принимающих `E[K]`. Первый `on` создаёт массив через `??=`.', code: `type Handlers<E> = { [K in keyof E]?: Array<(payload: E[K]) => void> };` },
      { title: 'emit', text: 'Достаём массив по имени и вызываем все функции. Знак `?.` нужен: подписчиков может не быть.', code: `handlers[name]?.forEach((cb) => cb(payload));` },
    ],
    mistakes: [
      'Один общий параметр на оба метода (`createEmitter<E, K>()`): `K` фиксируется при создании, и имя события перестаёт быть любым ключом.',
      'Описать `payload: E[keyof E]`: данные станут объединением всех типов, и `emit(\'count\', \'x\')` проскочит.',
      'Событие без данных (`logout: void`): компилятор всё равно требует второй аргумент, поэтому у каждого события — объект данных.',
    ],
  },
  hints: [
    'Дженерик на функции `createEmitter<E>()`, а `K extends keyof E` — на каждом методе отдельно.',
    'Данные события — `E[K]`; обработчики храни в mapped type `{ [K in keyof E]?: Array<...> }`.',
    'Реализация: `(handlers[name] ??= []).push(cb)` и `handlers[name]?.forEach(...)`.',
  ],
});
