import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from './helpers';

export const utilities = quiz({
  id: 'utilities',
  question: 'Какой тип описывает форму редактирования пользователя, где все поля необязательны, а `id` нельзя менять?',
  code: `interface User { id: number; name: string; email: string }`,
  options: [
    { text: '`Partial<Omit<User, "id">>`', correct: true, explain: 'Сначала убрали id, потом сделали остальное необязательным. Утилиты комбинируются.' },
    { text: '`Partial<User>`', explain: 'id тоже станет необязательным, но останется изменяемым полем формы.' },
    { text: '`Readonly<User>`', explain: 'Все поля станут readonly, но обязательными.' },
  ],
});

export const myReadonly = exercise({
  id: 'my-readonly',
  title: 'DeepReadonly',
  env: 'types',
  level: 'S',
  starter: `
// DeepReadonly<T> делает readonly все поля на любой глубине (объекты и массивы).
// Функции оставляй как есть.
type DeepReadonly<T> = Readonly<T>;
`,
  solution: `
type DeepReadonly<T> = T extends (...args: any[]) => any
  ? T
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T;
`,
  tests: `type Config = {
  server: { port: number; hosts: string[] };
  debug: boolean;
  onReady: () => void;
};

type Expected = {
  readonly server: { readonly port: number; readonly hosts: readonly string[] };
  readonly debug: boolean;
  readonly onReady: () => void;
};

type cases = [Expect<Equal<DeepReadonly<Config>, Expected>>];

declare const cfg: DeepReadonly<Config>;
// @ts-expect-error
cfg.server.port = 80;
// @ts-expect-error
cfg.server.hosts.push('x');
${TYPE_HELPERS}`,
  hints: [
    'Рекурсия: для каждого ключа `readonly [K in keyof T]: DeepReadonly<T[K]>`.',
    'Остановиться нужно на примитивах и функциях — проверяй условными типами: `T extends object ? ... : T`, а функции проверь раньше.',
    'Mapped type над массивом сохраняет «массивность» и даёт `readonly string[]` — специально обрабатывать массивы не нужно.',
  ],
});

export const getters = exercise({
  id: 'getters',
  title: 'Геттеры через переименование ключей',
  env: 'types',
  level: 'S',
  starter: `
// Getters<T> превращает { name: string; age: number }
// в { getName: () => string; getAge: () => number }
type Getters<T> = T;
`,
  solution: `
type Getters<T> = {
  [K in keyof T as \`get\${Capitalize<string & K>}\`]: () => T[K];
};
`,
  tests: `type Person = { name: string; age: number; isAdmin: boolean };

type cases = [
  Expect<Equal<Getters<Person>, { getName: () => string; getAge: () => number; getIsAdmin: () => boolean }>>,
];
${TYPE_HELPERS}`,
  hints: [
    'Key remapping: `[K in keyof T as НовоеИмя]`.',
    'Новое имя — template literal type с `Capitalize`: `` `get${Capitalize<string & K>}` ``. `string & K` отбрасывает ключи-символы.',
  ],
});

export const omitByType = exercise({
  id: 'pick-by-type',
  title: 'PickByType',
  env: 'types',
  level: 'S',
  starter: `
// PickByType<T, U> оставляет только те поля, значения которых совместимы с U
type PickByType<T, U> = T;
`,
  solution: `
type PickByType<T, U> = {
  [K in keyof T as T[K] extends U ? K : never]: T[K];
};
`,
  tests: `type Model = { id: number; name: string; title: string; count: number; active: boolean };

type cases = [
  Expect<Equal<PickByType<Model, string>, { name: string; title: string }>>,
  Expect<Equal<PickByType<Model, number>, { id: number; count: number }>>,
  Expect<Equal<PickByType<Model, Date>, {}>>,
];
${TYPE_HELPERS}`,
  hints: ['Если в `as` получился `never`, ключ выбрасывается из результата.', '`as T[K] extends U ? K : never`.'],
});
