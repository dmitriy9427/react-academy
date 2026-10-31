import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from './helpers';

export const distributive = quiz({
  id: 'distributive',
  question: 'Чему равен `ToArray<string | number>`?',
  code: `type ToArray<T> = T extends unknown ? T[] : never;`,
  options: [
    { text: '`string[] | number[]`', correct: true, explain: 'Условный тип над «голым» параметром T **распределяется** по объединению: условие применяется к каждому члену отдельно.' },
    { text: '`(string | number)[]`', explain: 'Так было бы без распределения. Чтобы его отключить, оберни: `[T] extends [unknown] ? T[] : never`.' },
    { text: '`never`', explain: 'Каждый член объединения подходит под unknown.' },
  ],
});

export const myReturnType = exercise({
  id: 'my-return-type',
  title: 'ReturnType и Parameters своими руками',
  env: 'types',
  level: 'S',
  starter: `
type MyReturnType<F> = unknown;
type MyParameters<F> = unknown;
`,
  solution: `
type MyReturnType<F> = F extends (...args: any[]) => infer R ? R : never;
type MyParameters<F> = F extends (...args: infer P) => any ? P : never;
`,
  tests: `const fetchUser = (id: number, withPosts?: boolean) => ({ id, name: 'Ann', posts: withPosts ? [] : null });

type cases = [
  Expect<Equal<MyReturnType<() => string>, string>>,
  Expect<Equal<MyReturnType<typeof fetchUser>, { id: number; name: string; posts: never[] | null }>>,
  Expect<Equal<MyParameters<typeof fetchUser>, [id: number, withPosts?: boolean | undefined]>>,
  Expect<Equal<MyReturnType<string>, never>>,
];
${TYPE_HELPERS}`,
  hints: [
    '`infer` объявляет переменную типа внутри условия: `F extends (...args: any[]) => infer R ? R : never`.',
    'Для аргументов: `(...args: infer P) => any`.',
  ],
});

export const myAwaited = exercise({
  id: 'my-awaited',
  title: 'Awaited — развернуть вложенные промисы',
  env: 'types',
  level: 'S',
  starter: `
type MyAwaited<T> = T;
`,
  solution: `
type MyAwaited<T> = T extends PromiseLike<infer V> ? MyAwaited<V> : T;
`,
  tests: `type cases = [
  Expect<Equal<MyAwaited<Promise<string>>, string>>,
  Expect<Equal<MyAwaited<Promise<Promise<number>>>, number>>,
  Expect<Equal<MyAwaited<boolean>, boolean>>,
  Expect<Equal<MyAwaited<Promise<string | Promise<number>>>, string | number>>,
];
${TYPE_HELPERS}`,
  hints: ['`T extends PromiseLike<infer V>` достаёт тип значения.', 'Промисы бывают вложенными — вызови тип рекурсивно для `V`.'],
});

export const elementType = exercise({
  id: 'element-type',
  title: 'Тип элемента и первый элемент кортежа',
  env: 'types',
  level: 'M',
  starter: `
// ElementOf<T> — тип элемента массива (или never, если это не массив)
// First<T> — тип первого элемента кортежа (never для пустого)
type ElementOf<T> = unknown;
type First<T extends readonly unknown[]> = unknown;
`,
  solution: `
type ElementOf<T> = T extends readonly (infer E)[] ? E : never;
type First<T extends readonly unknown[]> = T extends readonly [infer F, ...unknown[]] ? F : never;
`,
  tests: `const roles = ['admin', 'user'] as const;

type cases = [
  Expect<Equal<ElementOf<number[]>, number>>,
  Expect<Equal<ElementOf<typeof roles>, 'admin' | 'user'>>,
  Expect<Equal<ElementOf<string>, never>>,
  Expect<Equal<First<[1, 2, 3]>, 1>>,
  Expect<Equal<First<[]>, never>>,
  Expect<Equal<First<typeof roles>, 'admin'>>,
];
${TYPE_HELPERS}`,
  hints: ['`T extends readonly (infer E)[]` — сработает и для обычных, и для readonly-массивов.', 'Для кортежа: `T extends readonly [infer F, ...unknown[]]`.'],
});
