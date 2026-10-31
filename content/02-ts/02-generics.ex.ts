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
  hints: [
    'Параметры типа: `T` — элемент, `K extends PropertyKey` — ключ (строка, число или symbol).',
    'Удобный приём: `(result[key] ??= []).push(item)`.',
  ],
});
