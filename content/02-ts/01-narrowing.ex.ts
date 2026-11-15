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
  walkthrough: {
    steps: [
      { title: 'Что должен поймать компилятор', text: 'Если в `Shape` добавят четвёртый вариант, а `area` про него не знает, программа должна **не скомпилироваться**, а не вернуть `NaN` у пользователя. Для этого `default` обязан «не принимать» ни одного оставшегося варианта.' },
      { title: 'Как работает проверка', text: 'После `case \'circle\'` и `case \'square\'` в `shape` остаётся `{ kind: \'triangle\' ... }`. Это значение нельзя передать в параметр типа `never` (пустое множество) — и компилятор показывает ошибку именно на `assertNever(shape)`.', code: `default:\n  return assertNever(shape); // shape ещё triangle → ошибка` },
      { title: 'Исправь параметр', text: 'Поменяй `value: unknown` на `value: never`. Теперь ошибка видна: `triangle` не разобран.', code: `function assertNever(value: never): never {` },
      { title: 'Добавь забытый case', text: 'Площадь треугольника — `base * height / 2`. После этого `shape` в `default` становится `never`, и ошибка исчезает.', code: `case 'triangle':\n  return (shape.base * shape.height) / 2;` },
    ],
    mistakes: [
      'Оставить `value: unknown` — тогда `assertNever` принимает что угодно и ни от чего не защищает.',
      'Добавить `case \'triangle\'`, но не поменять параметр: код скомпилируется, а при следующем новом варианте защиты не будет.',
      'Писать `default: return 0` — молчаливое значение прячет забытый вариант.',
    ],
  },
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
  walkthrough: {
    steps: [
      { title: 'Зачем guard', text: 'Ответ приходит как `unknown`: TypeScript не знает его форму. Функция с типом возврата `value is ApiError` говорит компилятору: «если я вернула `true`, считай `value` типом `ApiError`». А вот **правдивость** проверки — целиком на тебе: компилятор тебе верит на слово.' },
      { title: 'Проверка по слоям', text: 'Сначала убедись, что это объект и не `null` (`typeof null === \'object\'` — старая ошибка языка), потом что есть ключ `error`.', code: `if (typeof value !== 'object' || value === null || !('error' in value)) return false;` },
      { title: 'Внутренний объект', text: 'Поле `error` тоже пришло извне, поэтому его проверяем так же: объект, не `null`, `code` — число, `message` — строка.' },
      { title: 'Используй guard', text: 'В `describeResponse` тернарник `isApiError(response) ? ... : ...` сужает `response`: в первой ветке это `ApiError`, во второй — `User`.', code: `return isApiError(response) ? 'Ошибка ' + response.error.code : response.name;` },
    ],
    mistakes: [
      'Проверить только `\'error\' in value` и вернуть `true`: `{ error: \'строка\' }` пройдёт проверку и упадёт позже.',
      'Забыть `value === null`: `typeof null` равен `\'object\'`, и `\'error\' in null` бросит TypeError.',
      'Написать guard, который врёт (всегда `true`): компилятор не проверит, а ошибка будет в продакшене.',
    ],
  },
  hints: [
    'Тип возврата `value is ApiError` — это предикат типа: после `if (isApiError(x))` TypeScript сузит `x`.',
    'Проверяй по шагам: объект и не null → есть ключ `error` → это объект → `code` число → `message` строка.',
  ],
});

export const assertsFn = exercise({
  id: 'asserts-fn',
  title: 'asserts: функция-проверка, которая сужает тип',
  env: 'types',
  level: 'M',
  starter: `
// Функция бросает ошибку, если значение не строка. Научи компилятор понимать,
// что ПОСЛЕ её вызова значение уже string.
function assertIsString(value: unknown) {
  if (typeof value !== 'string') throw new TypeError('Ожидалась строка');
}

// То же для null/undefined: после вызова значение точно есть.
function assertDefined<T>(value: T) {
  if (value === null || value === undefined) throw new Error('Значение не задано');
}

function shout(input: unknown): string {
  assertIsString(input);
  return input.toUpperCase();
}

function firstChar(text: string | null): string {
  assertDefined(text);
  return text.charAt(0);
}
`,
  solution: `
function assertIsString(value: unknown): asserts value is string {
  if (typeof value !== 'string') throw new TypeError('Ожидалась строка');
}

function assertDefined<T>(value: T): asserts value is NonNullable<T> {
  if (value === null || value === undefined) throw new Error('Значение не задано');
}

function shout(input: unknown): string {
  assertIsString(input);
  return input.toUpperCase();
}

function firstChar(text: string | null): string {
  assertDefined(text);
  return text.charAt(0);
}
`,
  tests: `declare const raw: unknown;
assertIsString(raw);
const checked: string = raw;

declare const maybe: number | undefined;
assertDefined(maybe);
type cases = [Expect<Equal<typeof maybe, number>>];
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Чем assert отличается от guard', text: 'Guard (`value is T`) возвращает `true`/`false`, и сужение работает **внутри `if`**. Assert-функция ничего не возвращает: она либо бросает ошибку, либо молча завершается. Значит, если выполнение пошло дальше, проверка прошла — и тип сужается **во всём коде ниже вызова**.' },
      { title: 'Запись', text: '`asserts value is string` вместо типа возврата читается: «если функция вернулась (не бросила ошибку), `value` — `string`».', code: `function assertIsString(value: unknown): asserts value is string {` },
      { title: 'Дженерик-версия', text: '`NonNullable<T>` — встроенный тип «`T` без `null` и `undefined`». Для `string | null` получится `string`.', code: `function assertDefined<T>(value: T): asserts value is NonNullable<T> {` },
      { title: 'Проверка', text: 'Тесты вызывают функции на `unknown` и на `number | undefined` и сверяют тип переменной **после** вызова.' },
    ],
    mistakes: [
      'Написать `: value is string` (guard) вместо `asserts`: функция тогда должна возвращать boolean, а вызов без `if` ничего не сужает.',
      'Объявить assert-функцию стрелкой без явного типа у переменной: TypeScript требует, чтобы вызываемая assert-функция имела явную аннотацию (ошибка TS2775). Обычное `function` объявление таких проблем не имеет.',
      'Написать assert, который не бросает ошибку при неудаче: компилятор поверит, а значение окажется чужим.',
    ],
  },
  hints: [
    'Синтаксис: `function f(x: unknown): asserts x is string { ... }`.',
    'Для `assertDefined` нужен тип, из которого убраны `null` и `undefined`: `NonNullable<T>`.',
  ],
});

export const narrowLostBug = exercise({
  id: 'narrow-lost-bug',
  title: '🐞 Сужение пропало внутри колбэка',
  env: 'types',
  kind: 'bug',
  level: 'M',
  starter: `
type User = { name: string; email: string | null };

// Возвращает по строке на каждый канал: "<канал>: <email в нижнем регистре>".
// Если email нет — пустой массив. Код выглядит правильно, но не компилируется. Почему? Исправь,
// не используя оператор ! и не меняя логику.
function lines(user: User, channels: string[]): string[] {
  if (user.email === null) return [];
  return channels.map((channel) => channel + ': ' + user.email.toLowerCase());
}
`,
  solution: `
type User = { name: string; email: string | null };

function lines(user: User, channels: string[]): string[] {
  const email = user.email;
  if (email === null) return [];
  return channels.map((channel) => channel + ': ' + email.toLowerCase());
}
`,
  tests: `type cases = [Expect<Equal<ReturnType<typeof lines>, string[]>>];
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Что пошло не так', text: 'Проверка `user.email === null` сузила **свойство объекта**. Но колбэк `map` вызовется позже, а за это время кто-нибудь мог записать `user.email = null`. TypeScript не может это исключить, поэтому внутри колбэка сужение свойства «забывается» — и `user.email` снова `string | null`.' },
      { title: 'Почему с переменной иначе', text: 'Локальная `const`-переменная не меняется никогда, поэтому её сужение внутри колбэка сохраняется. Достаточно вынести значение в `const`.', code: `const email = user.email;\nif (email === null) return [];` },
      { title: 'Используй переменную в колбэке', text: 'Теперь внутри колбэка `email` — `string`.', code: `channels.map((channel) => channel + ': ' + email.toLowerCase())` },
    ],
    mistakes: [
      'Поставить `user.email!` — это не исправление, а обещание компилятору «поверь мне»: при будущей правке получишь падение в рантайме.',
      'Повторить проверку `if (user.email)` внутри колбэка: работает, но дублирует код и не объясняет причину.',
      'Подумать, что виноват `map`: сужение теряется в любом колбэке (`forEach`, `setTimeout`, `then`), если сужен не `const`.',
    ],
  },
  hints: [
    'Сужается не `user`, а свойство `user.email` — а свойства объекта могут измениться между проверкой и вызовом колбэка.',
    'Скопируй значение в `const` до проверки.',
  ],
});

export const apiResult = exercise({
  id: 'api-result',
  title: '🔧 Состояние запроса: тип и функция-рендер',
  env: 'types',
  level: 'S',
  starter: `
// 1) Опиши RequestState<T> как discriminated union с полем status:
//    'idle' | 'loading' | 'success' (есть data: T) | 'error' (есть error: Error).
//    Невозможные состояния (data вместе с error, success без data) не должны компилироваться.
type RequestState<T> = unknown;

function assertNever(value: never): never {
  throw new Error('Необработанное состояние: ' + JSON.stringify(value));
}

// 2) Верни текст для экрана. Разбери ВСЕ состояния: добавь недостающие case,
//    а default оставь — он гарантирует полноту.
function render<T>(state: RequestState<T>, show: (data: T) => string): string {
  switch (state.status) {
    case 'idle':
      return 'Нажми «Загрузить»';
    case 'loading':
      return 'Загрузка…';
    default:
      return assertNever(state);
  }
}
`,
  solution: `
type RequestState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error };

function assertNever(value: never): never {
  throw new Error('Необработанное состояние: ' + JSON.stringify(value));
}

function render<T>(state: RequestState<T>, show: (data: T) => string): string {
  switch (state.status) {
    case 'idle':
      return 'Нажми «Загрузить»';
    case 'loading':
      return 'Загрузка…';
    case 'success':
      return show(state.data);
    case 'error':
      return 'Ошибка: ' + state.error.message;
    default:
      return assertNever(state);
  }
}
`,
  tests: `const idle: RequestState<number> = { status: 'idle' };
const ok: RequestState<number> = { status: 'success', data: 1 };
const fail: RequestState<number> = { status: 'error', error: new Error('x') };

// невозможные состояния
// @ts-expect-error
const both: RequestState<number> = { status: 'error', data: 1, error: new Error('x') };
// @ts-expect-error
const noData: RequestState<number> = { status: 'success' };
// @ts-expect-error
const unknownStatus: RequestState<number> = { status: 'pending' };

type Status = RequestState<unknown>['status'];
type cases = [
  Expect<Equal<Status, 'idle' | 'loading' | 'success' | 'error'>>,
  Expect<Equal<ReturnType<typeof render<number>>, string>>,
];

declare const st: RequestState<{ id: number }>;
if (st.status === 'success') {
  type data = [Expect<Equal<typeof st.data, { id: number }>>];
}
if (st.status === 'error') {
  type err = [Expect<Equal<typeof st.error, Error>>];
}
${TYPE_HELPERS}`,
  walkthrough: {
    steps: [
      { title: 'Зачем union вместо флагов', text: 'Набор `{ loading: boolean; data?: T; error?: Error }` допускает 8 комбинаций, из которых осмысленны только 4. Union с полем `status` описывает ровно 4 состояния — остальные не скомпилируются.' },
      { title: 'Тип', text: 'Четыре варианта, у каждого свой набор полей. Поле `status` — литерал (`\'idle\'`, а не `string`): по нему TypeScript определяет, какой вариант перед ним.', code: `type RequestState<T> =\n  | { status: 'idle' }\n  | { status: 'loading' }\n  | { status: 'success'; data: T }\n  | { status: 'error'; error: Error };` },
      { title: 'Сужение в switch', text: 'Внутри `case \'success\'` у `state` есть `data`, внутри `case \'error\'` — `error`. Дописывать проверки вроде `if (state.data)` не нужно.' },
      { title: 'Полнота', text: 'Пока в `default` остаётся неразобранный вариант, `assertNever(state)` не скомпилируется. Разобрал все четыре — `state` там `never`, ошибка исчезает. Добавишь пятое состояние — компилятор сам покажет все `switch`, которые надо дополнить.' },
    ],
    mistakes: [
      'Описать `status: string`: тогда сужение по полю не работает и `state.data` недоступен.',
      'Сделать `data?: T` во всех вариантах: невозможные состояния снова допустимы.',
      'Убрать `default` с `assertNever`: код скомпилируется, но при новом состоянии полноту никто не проверит.',
    ],
  },
  hints: [
    'Каждый вариант union — отдельный объектный тип с литералом `status` и только теми полями, которые ему нужны.',
    'Недостающие case — `success` (используй `show(state.data)`) и `error` (текст из `state.error.message`).',
  ],
});
