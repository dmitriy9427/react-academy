import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from './helpers';

export const satisfiesQuiz = quiz({
  id: 'satisfies',
  question: 'Чем `const routes = {...} satisfies Record<string, Route>` лучше аннотации `const routes: Record<string, Route> = {...}`?',
  options: [
    {
      text: 'Объект проверяется на соответствие типу, но переменная сохраняет свой точный выведенный тип (конкретные ключи и литералы)',
      correct: true,
      explain: 'С аннотацией `routes.home` имеет тип `Route`, а ключи «размываются» до string — опечатка `routes.hmoe` не будет ошибкой. С satisfies ключи остаются точными.',
    },
    { text: 'satisfies выполняет проверку в рантайме', explain: 'Нет, это чисто проверка компилятора.' },
    { text: 'Это одно и то же', explain: 'Различается тип, который получает переменная.' },
  ],
});

export const varianceQuiz = quiz({
  id: 'variance',
  question: 'Можно ли передать `(e: MouseEvent) => void` туда, где ждут `(e: Event) => void`?',
  options: [
    {
      text: 'Нет: вызывающий может передать любой Event, а функция рассчитывает на MouseEvent',
      correct: true,
      explain: 'Параметры функций **контравариантны**: безопасно передать функцию, принимающую более широкий тип, а не более узкий. При `strictFunctionTypes` это ошибка. Методы (`method(e: Event): void`) проверяются бивариантно — это известная лазейка.',
    },
    { text: 'Да, ведь MouseEvent — это Event', explain: 'Это верно для значений (ковариантность), но для параметров функций направление обратное.' },
  ],
});

export const eventHandlers = exercise({
  id: 'event-handlers',
  title: 'Обработчики событий из названий',
  env: 'types',
  level: 'S',
  starter: `
// Handlers<Events> для { click: { x: number }; close: void }
// даёт { onClick: (payload: { x: number }) => void; onClose: (payload: void) => void }
type Handlers<Events> = Events;
`,
  solution: `
type Handlers<Events> = {
  [K in keyof Events & string as \`on\${Capitalize<K>}\`]: (payload: Events[K]) => void;
};
`,
  tests: `type ModalEvents = { open: { id: string }; close: void; resize: { width: number; height: number } };

type cases = [
  Expect<
    Equal<
      Handlers<ModalEvents>,
      {
        onOpen: (payload: { id: string }) => void;
        onClose: (payload: void) => void;
        onResize: (payload: { width: number; height: number }) => void;
      }
    >
  >,
];
${TYPE_HELPERS}`,
  hints: ['Template literal type в переименовании ключа: `` as `on${Capitalize<K>}` ``.', '`keyof Events & string` оставит только строковые ключи.'],
});

export const paths = exercise({
  id: 'paths',
  title: 'Пути к полям через точку',
  env: 'types',
  level: 'S+',
  starter: `
// Path<T> — объединение всех путей к полям объекта: 'user' | 'user.name' | 'user.address.city' ...
// Массивы не разворачивай — путь к массиву заканчивается на нём.
type Path<T> = keyof T;

// PathValue<T, P> — тип значения по пути
type PathValue<T, P extends string> = unknown;

declare function get<T, P extends Path<T>>(obj: T, path: P): PathValue<T, P & string>;
`,
  solution: `
type Path<T> = T extends readonly unknown[]
  ? never
  : T extends object
    ? { [K in keyof T & string]: K | \`\${K}.\${Path<T[K]>}\` }[keyof T & string]
    : never;

type PathValue<T, P extends string> = P extends \`\${infer Head}.\${infer Rest}\`
  ? Head extends keyof T
    ? PathValue<T[Head], Rest>
    : never
  : P extends keyof T
    ? T[P]
    : never;

declare function get<T, P extends Path<T>>(obj: T, path: P): PathValue<T, P & string>;
`,
  tests: `type Form = {
  user: { name: string; address: { city: string; zip: number } };
  tags: string[];
};

type cases = [
  Expect<Equal<Path<Form>, 'user' | 'user.name' | 'user.address' | 'user.address.city' | 'user.address.zip' | 'tags'>>,
  Expect<Equal<PathValue<Form, 'user.address.zip'>, number>>,
];

declare const form: Form;
const city = get(form, 'user.address.city');
type check = Expect<Equal<typeof city, string>>;

// @ts-expect-error — такого пути нет
get(form, 'user.phone');
${TYPE_HELPERS}`,
  hints: [
    'Для каждого строкового ключа K: путь — это `K` или `` `${K}.${Path<T[K]>}` ``. Собери через mapped type и индекс `[keyof T & string]`.',
    'Остановись на примитивах и массивах (`never`): тогда шаблон с never исчезнет, останется только `K`.',
    'PathValue разбирает строку: `` P extends `${infer Head}.${infer Rest}` `` и рекурсивно спускается.',
  ],
});

export const branded = exercise({
  id: 'branded',
  title: 'Branded types: не перепутать id',
  env: 'types',
  level: 'S',
  starter: `
// Сейчас UserId и OrderId — просто number, и их легко перепутать.
// Сделай их несовместимыми «брендированными» типами и функции-конструкторы.
type UserId = number;
type OrderId = number;

function userId(id: number): UserId {
  return id;
}
function orderId(id: number): OrderId {
  return id;
}
function loadOrder(id: OrderId): void {}
`,
  solution: `
type Brand<T, B extends string> = T & { readonly __brand: B };
type UserId = Brand<number, 'UserId'>;
type OrderId = Brand<number, 'OrderId'>;

function userId(id: number): UserId {
  return id as UserId;
}
function orderId(id: number): OrderId {
  return id as OrderId;
}
function loadOrder(id: OrderId): void {}
`,
  tests: `loadOrder(orderId(7));

// @ts-expect-error — UserId вместо OrderId
loadOrder(userId(7));

// @ts-expect-error — «сырое» число тоже нельзя
loadOrder(7);

// но с брендированным числом можно считать
const next: number = orderId(1) + 1;
${TYPE_HELPERS}`,
  hints: ['Пересечение с уникальным «меткой»-полем: `number & { readonly __brand: "OrderId" }`.', 'В конструкторе приведи тип через `as` — это единственное место, где допустим каст.'],
});
