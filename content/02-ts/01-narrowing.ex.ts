import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from './helpers';

export const typeVsInterface = quiz({
  id: 'type-vs-interface',
  question: 'Чем `interface` отличается от `type`?',
  options: [
    {
      text: '`interface` можно дополнять повторным объявлением (declaration merging) и расширять через `extends`; `type` умеет объединения, условные и mapped-типы',
      correct: true,
      explain: 'Для форм объектов и публичных API библиотек часто выбирают interface (их можно расширять). Для объединений и вычисляемых типов нужен type. В остальном — дело стиля команды.',
    },
    { text: '`interface` быстрее работает в рантайме', explain: 'Типы полностью стираются при компиляции — в рантайме их нет вообще.' },
    { text: '`type` нельзя использовать для объектов', explain: 'Можно: `type User = { name: string }`.' },
  ],
});

export const anyUnknown = quiz({
  id: 'any-unknown',
  question: 'Ответ API пришёл как `JSON.parse(text)`. Какой тип ему дать до проверки?',
  options: [
    { text: '`any`', explain: '`any` выключает проверку: `data.user.name.toUpperCase()` скомпилируется и упадёт в рантайме.' },
    { text: '`unknown`', correct: true, explain: '`unknown` заставляет сначала сузить тип (type guard или валидация схемой — Zod), и только потом использовать.' },
    { text: '`object`', explain: 'Лучше any, но не даёт обращаться к полям и не защищает от `null` в JSON.' },
  ],
});

const SHAPES = `
type Shape =
  | { kind: 'circle'; radius: number }
  | { kind: 'square'; size: number }
  | { kind: 'triangle'; base: number; height: number };
`;

export const exhaustive = exercise({
  id: 'exhaustive',
  title: 'Исчерпывающая проверка через never',
  env: 'types',
  level: 'M',
  starter: `${SHAPES}
// 1) assertNever должна принимать ТОЛЬКО never — тогда компилятор поймает забытый case
function assertNever(value: unknown): never {
  throw new Error('Неизвестное значение: ' + JSON.stringify(value));
}

// 2) Посчитай площадь для всех вариантов Shape
function area(shape: Shape): number {
  switch (shape.kind) {
    case 'circle':
      return Math.PI * shape.radius ** 2;
    case 'square':
      return shape.size ** 2;
    default:
      return assertNever(shape);
  }
}
`,
  solution: `${SHAPES}
function assertNever(value: never): never {
  throw new Error('Неизвестное значение: ' + JSON.stringify(value));
}

function area(shape: Shape): number {
  switch (shape.kind) {
    case 'circle':
      return Math.PI * shape.radius ** 2;
    case 'square':
      return shape.size ** 2;
    case 'triangle':
      return (shape.base * shape.height) / 2;
    default:
      return assertNever(shape);
  }
}
`,
  tests: `const a: number = area({ kind: 'triangle', base: 2, height: 3 });

// assertNever не должна принимать обычные значения
// @ts-expect-error
assertNever('строка');
${TYPE_HELPERS}`,
  hints: [
    'Если тип параметра `never`, то вызов `assertNever(shape)` скомпилируется, только когда все варианты разобраны и `shape` сузился до `never`.',
    'Поменяй тип параметра на `never` — и компилятор покажет, какой case забыт.',
  ],
});

export const typeGuard = exercise({
  id: 'type-guard',
  title: 'Type guard для ответа API',
  lang: 'ts',
  level: 'M',
  starter: `
interface ApiError {
  error: { code: number; message: string };
}
interface User {
  id: number;
  name: string;
}

// Напиши type guard: true, если value — объект с полем error,
// где code — число, а message — строка.
function isApiError(value: unknown): boolean {
  return false;
}

// Верни имя пользователя или текст ошибки
function describeResponse(response: User | ApiError): string {
  return '';
}
`,
  solution: `
interface ApiError {
  error: { code: number; message: string };
}
interface User {
  id: number;
  name: string;
}

function isApiError(value: unknown): value is ApiError {
  if (typeof value !== 'object' || value === null || !('error' in value)) return false;
  const error = (value as { error: unknown }).error;
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as { code?: unknown }).code === 'number' &&
    typeof (error as { message?: unknown }).message === 'string'
  );
}

function describeResponse(response: User | ApiError): string {
  return isApiError(response) ? 'Ошибка ' + response.error.code + ': ' + response.error.message : response.name;
}
`,
  tests: `
it('распознаёт ошибку', () => {
  expect(isApiError({ error: { code: 404, message: 'Не найдено' } })).toBe(true);
});
it('отбрасывает похожее, но неправильное', () => {
  expect(isApiError({ error: 'строка' })).toBe(false);
  expect(isApiError({ error: { code: '404', message: 'x' } })).toBe(false);
  expect(isApiError(null)).toBe(false);
  expect(isApiError('error')).toBe(false);
  expect(isApiError({ id: 1, name: 'Ann' })).toBe(false);
});
it('describeResponse', () => {
  expect(describeResponse({ id: 1, name: 'Ann' })).toBe('Ann');
  expect(describeResponse({ error: { code: 500, message: 'Упал сервер' } })).toBe('Ошибка 500: Упал сервер');
});
`,
  hints: [
    'Тип возврата `value is ApiError` — это предикат типа: после `if (isApiError(x))` TypeScript сузит `x`.',
    'Проверяй по шагам: объект и не null → есть ключ `error` → это объект → `code` число → `message` строка.',
  ],
});
