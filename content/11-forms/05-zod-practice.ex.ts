import { exercise, playground, quiz } from '../../src/data/types';

// Задачи 11/05 идут в среде `react`: только в ней есть настоящий zod (`import { z } from 'zod'`).
// Большинство задач — чистые схемы без компонентов: тест вызывает safeParse и смотрит ошибки по путям.

export const coerceQuiz = quiz({
  id: 'zod-coerce-quiz',
  level: 'M',
  question: 'Что вернёт `z.coerce.number().min(18).safeParse(\'\')` — то, что приходит из пустого поля `<input>`?',
  options: [
    { text: 'Ошибка «ожидалось число»: пустая строка — не число', explain: 'Так бы ответил `z.number()` без `coerce`. А `coerce` сначала делает `Number(\'\')`, и это не `NaN`, а `0`.' },
    { text: 'Ошибка «минимум 18»: пустая строка превратилась в `0`', correct: true, explain: '`z.coerce.number()` вызывает `Number(значение)`, а `Number(\'\')` равно `0`. Поэтому ошибка пришла от `min(18)`, а не от «обязательности». Без `min` пустое поле вообще прошло бы как `0`.' },
    { text: 'Успех со значением `undefined`', explain: '`coerce` ничего не превращает в `undefined`: строка уходит в `Number(…)` и получается число.' },
    { text: 'Успех со значением `0`', explain: 'Так было бы без `.min(18)`. Здесь граница `0` не пропускает.' },
  ],
});

export const refineRunQuiz = quiz({
  id: 'zod-refine-run-quiz',
  level: 'M',
  question: 'Сколько ошибок вернёт `safeParse({ a: "x", b: "x" })` и где они лежат?',
  code: `const S = z.object({
  a: z.string().min(3, 'a короткое'),
  b: z.string(),
}).refine((d) => d.a !== d.b, { message: 'a и b одинаковы' });`,
  options: [
    { text: 'Одна: `a короткое`, потому что `refine` не запускается, пока есть другие ошибки', explain: 'В zod 4 запускается: «слишком короткая строка» — обычная проверка, она не мешает дальнейшим. `refine` пропускается только если пришло значение **не того типа** (`invalid_type`).' },
    { text: 'Две: `a короткое` по пути `a` и `a и b одинаковы` по пути `[]` (корень объекта)', correct: true, explain: 'Обе проверки выполнились. У `refine` без `path` путь пустой — ошибка принадлежит объекту целиком, поэтому форма не покажет её ни под одним полем. Нужен `path`.' },
    { text: 'Одна: `a и b одинаковы`, потому что `refine` проверяет весь объект сразу', explain: 'Проверки поля `a` выполняются раньше и их ошибка сохраняется.' },
    { text: 'Две, обе по пути `a`', explain: 'Без `path` ошибка `refine` лежит на корне объекта, а не на `a`.' },
  ],
});

export const inOutQuiz = quiz({
  id: 'zod-input-output-quiz',
  level: 'M',
  question: 'Для этой схемы TypeScript выдал два разных типа. Какие утверждения верны?',
  code: `const S = z.object({
  age: z.coerce.number(),
  price: z.string().transform(Number),
  tag: z.string().default('x'),
});
type In = z.input<typeof S>;
type Out = z.output<typeof S>; // он же z.infer<typeof S>`,
  options: [
    { text: '`In.price` — `string`, `Out.price` — `number`', correct: true, explain: 'Вход — то, что схема принимает, выход — то, что отдаёт после `transform`.' },
    { text: '`In.tag` — необязательное поле (`tag?: string`), `Out.tag` — всегда `string`', correct: true, explain: '`default` подставляет значение, когда поля нет: на входе его можно не давать, на выходе оно есть.' },
    { text: '`In.age` — `unknown`, `Out.age` — `number`', correct: true, explain: 'В zod 4 `z.coerce.number()` на входе принимает что угодно (`unknown`), на выходе гарантирует число. Проверено компилятором TypeScript.' },
    { text: '`z.infer` — это `z.input`', explain: '`z.infer` — это `z.output`, то есть тип **после** схемы. Именно поэтому `z.infer` от схемы с `transform` не годится для `defaultValues` формы.' },
  ],
});

export const employeeSchemaTask = exercise({
  id: 'zod-employee-schema',
  title: 'Схема анкеты сотрудника',
  level: 'M',
  env: 'react',
  starter: `
import { z } from 'zod';

// Схема анкеты из 11/04. Данные приходят из формы, поэтому всё — строки.
// Контракт (сообщения — дословно):
//   name   — строка, пробелы по краям срезать, минимум 2 символа: 'Имя — минимум 2 буквы'
//   email  — настоящий email: 'Нужен email'
//   age    — число из строки (coerce), целое ('Возраст — целое число'), от 18 ('Только с 18 лет')
//            до 99 ('Не больше 99'); не число вовсе: 'Возраст — число'
//   phones — массив строк: минимум 1 ('Нужен хотя бы один телефон'), максимум 3 ('Не больше трёх телефонов'),
//            каждая — 10–12 цифр, можно с «+» в начале: 'Телефон: 10–12 цифр, можно с «+»'
export const employeeSchema = z.object({
  name: z.string(),
});
`,
  solution: `
import { z } from 'zod';

export const employeeSchema = z.object({
  name: z.string().trim().min(2, 'Имя — минимум 2 буквы'),
  email: z.email('Нужен email'),
  age: z.coerce
    .number({ error: 'Возраст — число' })
    .int('Возраст — целое число')
    .min(18, 'Только с 18 лет')
    .max(99, 'Не больше 99'),
  phones: z
    .array(z.string().regex(/^\\+?\\d{10,12}$/, 'Телефон: 10–12 цифр, можно с «+»'))
    .min(1, 'Нужен хотя бы один телефон')
    .max(3, 'Не больше трёх телефонов'),
});
`,
  tests: `
import { z } from 'zod';

const ok = { name: '  Анна  ', email: 'anna@shop.test', age: '25', phones: ['+79991234567'] };
const fields = (patch) => {
  const r = employeeSchema.safeParse({ ...ok, ...patch });
  return r.success ? {} : z.flattenError(r.error).fieldErrors;
};

it('верная анкета: имя без пробелов, возраст — число', () => {
  expect(employeeSchema.parse(ok)).toEqual({ name: 'Анна', email: 'anna@shop.test', age: 25, phones: ['+79991234567'] });
});
it('лишние поля отбрасываются', () => {
  expect(employeeSchema.parse({ ...ok, role: 'admin' })).not.toHaveProperty('role');
});
it('имя: минимум 2 символа после обрезки пробелов', () => {
  expect(fields({ name: '' }).name).toEqual(['Имя — минимум 2 буквы']);
  expect(fields({ name: '  А ' }).name).toEqual(['Имя — минимум 2 буквы']);
  expect(fields({ name: 'Ян' })).toEqual({});
});
it('email', () => {
  expect(fields({ email: 'anna' }).email).toEqual(['Нужен email']);
  expect(fields({ email: '' }).email).toEqual(['Нужен email']);
});
it('возраст: границы 18 и 99', () => {
  expect(fields({ age: '17' }).age).toEqual(['Только с 18 лет']);
  expect(fields({ age: '18' })).toEqual({});
  expect(fields({ age: '99' })).toEqual({});
  expect(fields({ age: '100' }).age).toEqual(['Не больше 99']);
});
it('возраст: пустое поле — ошибка, а не 0 без ошибки', () => {
  expect(fields({ age: '' }).age).toEqual(['Только с 18 лет']);
});
it('возраст: дробь и не число', () => {
  expect(fields({ age: '25.5' }).age).toEqual(['Возраст — целое число']);
  expect(fields({ age: 'abc' }).age).toEqual(['Возраст — число']);
});
it('телефоны: количество', () => {
  expect(fields({ phones: [] }).phones).toEqual(['Нужен хотя бы один телефон']);
  expect(fields({ phones: ['1234567890', '1234567890', '1234567890', '1234567890'] }).phones).toEqual(['Не больше трёх телефонов']);
});
it('телефоны: формат каждого, путь ведёт к плохому элементу', () => {
  const r = employeeSchema.safeParse({ ...ok, phones: ['+79991234567', '12345'] });
  expect(r.success).toBe(false);
  expect(r.error.issues.map((i) => [i.path, i.message])).toEqual([[['phones', 1], 'Телефон: 10–12 цифр, можно с «+»']]);
  expect(fields({ phones: ['123456789'] }).phones).toEqual(['Телефон: 10–12 цифр, можно с «+»']);
  expect(fields({ phones: ['1234567890123'] }).phones).toEqual(['Телефон: 10–12 цифр, можно с «+»']);
  expect(fields({ phones: ['+1234567890', '123456789012'] })).toEqual({});
});
`,
  walkthrough: {
    steps: [
      { title: 'Объект и его поля', text: '`z.object({ … })` описывает форму данных: ключ — имя поля, значение — схема поля. Лишние ключи на входе молча отбрасываются (поведение по умолчанию).' },
      { title: 'Строки: цепочка проверок', text: '`z.string().trim().min(2, \'сообщение\')`. `trim` — это **преобразование**: он срезает пробелы и только потом работает `min`. Сообщение — второй аргумент проверки.', code: 'name: z.string().trim().min(2, \'Имя — минимум 2 буквы\')' },
      { title: 'Число из строки', text: '`z.coerce.number()` делает `Number(значение)`. Сообщение для «это вообще не число» задаётся в самом `number({ error })`, сообщение для целого — в `.int(…)`, границы — в `.min`/`.max`. Пустое поле даёт `0`, а `0` не проходит `min(18)` — поэтому граница обязательна.', code: 'age: z.coerce.number({ error: \'Возраст — число\' }).int(\'…\').min(18, \'…\').max(99, \'…\')' },
      { title: 'Массив строк', text: '`z.array(схемаЭлемента)` проверяет каждый элемент (путь ошибки — `[\'phones\', 1]`), а `.min(1)` и `.max(3)` — количество. Формат номера — `regex`.', code: 'phones: z.array(z.string().regex(/^\\+?\\d{10,12}$/, \'…\')).min(1, \'…\').max(3, \'…\')' },
    ],
    mistakes: [
      '`z.coerce.number()` без `.min` — пустое поле превращается в `0` и проходит как «обязательное число».',
      '`z.string().email()` вместо `z.email()` — работает, но помечено устаревшим (deprecated) в zod 4.',
      'Сообщение пишут вторым аргументом `z.string(\'…\')` — это сообщение «не строка», а не «слишком короткая»; для границ сообщение пишут в самой проверке.',
      'Забыли `trim` и пропускают имя из одних пробелов.',
    ],
  },
  hints: [
    'Сообщение «не число» задай через `z.coerce.number({ error: \'…\' })`, а сообщения границ — в `.min(18, \'…\')`.',
    'Для телефона: `z.string().regex(/^\\+?\\d{10,12}$/, \'…\')` — `\\+?` значит «плюс можно, а можно без него».',
    '`z.email(\'Нужен email\')` — строка внутри скобок и есть сообщение об ошибке.',
  ],
});

export const passwordConfirmTask = exercise({
  id: 'zod-password-confirm',
  title: 'Пароль и подтверждение: refine с путём',
  level: 'M',
  env: 'react',
  starter: `
import { z } from 'zod';

// Контракт:
//   password — минимум 8 символов ('Пароль — минимум 8 символов') и хотя бы одна цифра ('Нужна хотя бы одна цифра');
//              обе ошибки могут прийти вместе, в таком порядке
//   confirm  — строка; должна совпадать с password; если нет — ошибка 'Пароли не совпадают' именно у поля confirm
export const passwordSchema = z.object({
  password: z.string(),
  confirm: z.string(),
});
`,
  solution: `
import { z } from 'zod';

export const passwordSchema = z
  .object({
    password: z
      .string()
      .min(8, 'Пароль — минимум 8 символов')
      .regex(/\\d/, 'Нужна хотя бы одна цифра'),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: 'Пароли не совпадают',
    path: ['confirm'],
  });
`,
  tests: `
import { z } from 'zod';

const issues = (v) => {
  const r = passwordSchema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => [i.path.join('.'), i.message]);
};

it('верная пара проходит и возвращается как есть', () => {
  expect(passwordSchema.parse({ password: 'abcdefg1', confirm: 'abcdefg1' })).toEqual({ password: 'abcdefg1', confirm: 'abcdefg1' });
});
it('несовпадение — одна ошибка у поля confirm', () => {
  expect(issues({ password: 'abcdefg1', confirm: 'abcdefg2' })).toEqual([['confirm', 'Пароли не совпадают']]);
});
it('слишком короткий пароль: граница 8 символов', () => {
  expect(issues({ password: 'abc1', confirm: 'abc1' })).toEqual([['password', 'Пароль — минимум 8 символов']]);
  expect(issues({ password: 'abcdef1', confirm: 'abcdef1' })).toEqual([['password', 'Пароль — минимум 8 символов']]);
  expect(issues({ password: 'abcdefg1', confirm: 'abcdefg1' })).toEqual([]);
});
it('пароль без цифры', () => {
  expect(issues({ password: 'abcdefgh', confirm: 'abcdefgh' })).toEqual([['password', 'Нужна хотя бы одна цифра']]);
});
it('обе ошибки пароля приходят вместе, в порядке правил', () => {
  expect(issues({ password: 'abc', confirm: 'abc' })).toEqual([
    ['password', 'Пароль — минимум 8 символов'],
    ['password', 'Нужна хотя бы одна цифра'],
  ]);
});
it('ошибка пароля и несовпадение показываются одновременно', () => {
  expect(issues({ password: 'abc1', confirm: 'zzz' })).toEqual([
    ['password', 'Пароль — минимум 8 символов'],
    ['confirm', 'Пароли не совпадают'],
  ]);
});
it('поле confirm не прислали — ошибка типа, а сообщение про несовпадение не добавляется', () => {
  const r = passwordSchema.safeParse({ password: 'abcdefg1' });
  expect(r.success).toBe(false);
  expect(r.error.issues.length).toBe(1);
  expect(r.error.issues[0].path).toEqual(['confirm']);
  expect(r.error.issues[0].code).toBe('invalid_type');
});
`,
  walkthrough: {
    steps: [
      { title: 'Правила одного поля — в самом поле', text: 'Длина и цифра касаются только `password`, поэтому цепочка проверок — на `z.string()`. Каждая проверка хранит своё сообщение и выполняется независимо: короткий пароль без цифры получит обе ошибки.' },
      { title: 'Правило «двух полей» — на объекте', text: '«`confirm` равно `password`» нельзя проверить внутри одного поля — нужен весь объект. Поэтому `.refine` вешают на `z.object(…)`: функция получает объект целиком и возвращает `true` (всё хорошо) или `false`.', code: '.refine((d) => d.password === d.confirm, { … })' },
      { title: 'Путь ошибки', text: 'Без `path` ошибка `refine` принадлежит корню объекта: форма (например, React Hook Form) не покажет её ни под одним полем. `path: [\'confirm\']` привязывает её к нужному полю.', code: '{ message: \'Пароли не совпадают\', path: [\'confirm\'] }' },
      { title: 'Когда `refine` не запускается', text: 'Если пришло значение неверного **типа** (нет `confirm` вовсе), `refine` пропускается: сравнивать нечего. Короткий пароль — не ошибка типа, поэтому `refine` всё равно сработает, и обе ошибки покажутся сразу.' },
    ],
    mistakes: [
      '`refine` без `path` — ошибка на корне объекта, под полями её не видно.',
      'Сравнение в `.refine` на отдельном поле `confirm` — оно не видит `password`.',
      'Ждать, что `refine` молчит, пока поля невалидны: короткий пароль и несовпадение приходят вместе.',
    ],
  },
  hints: [
    '`.refine(функция, { message, path })` вешается на `z.object({ … })` — после закрывающей скобки объекта.',
    'Две проверки у `password` — это цепочка: `.min(8, \'…\').regex(/\\d/, \'…\')`.',
  ],
});

export const apiResponseTask = exercise({
  id: 'zod-api-response',
  title: 'Ответ сервера: discriminatedUnion',
  level: 'M',
  env: 'react',
  starter: `
import { z } from 'zod';

// Сервер отвечает JSON одного из двух видов (поле status — «метка вида»):
//   { status: 'ok', order: { id: целое, number: строка, total: число >= 0,
//                            items: [{ title: строка, qty: целое >= 1 }] } }
//   { status: 'error', code: 'not_found' | 'forbidden' | 'server', message: строка }
// orderResponse — схема обоих видов. Выбирать вид нужно по status (а не пробовать все подряд).
export const orderResponse = z.object({ status: z.string() });

// readOrder(json) — «разворачивает» ответ:
//   status 'ok' → вернуть order;
//   status 'error' → throw new Error(message сервера);
//   ответ не подходит ни под один вид → throw new Error('Сервер вернул неожиданный ответ')
export function readOrder(json) {
  return json;
}
`,
  solution: `
import { z } from 'zod';

export const orderResponse = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('ok'),
    order: z.object({
      id: z.number().int(),
      number: z.string(),
      total: z.number().min(0),
      items: z.array(z.object({ title: z.string(), qty: z.number().int().min(1) })),
    }),
  }),
  z.object({
    status: z.literal('error'),
    code: z.enum(['not_found', 'forbidden', 'server']),
    message: z.string(),
  }),
]);

export function readOrder(json) {
  const parsed = orderResponse.safeParse(json);
  if (!parsed.success) throw new Error('Сервер вернул неожиданный ответ');
  if (parsed.data.status === 'error') throw new Error(parsed.data.message);
  return parsed.data.order;
}
`,
  tests: `
const order = { id: 7, number: 'A-1007', total: 1290.5, items: [{ title: 'Чай', qty: 2 }] };

it('успешный ответ: вернуть заказ', () => {
  expect(readOrder({ status: 'ok', order })).toEqual(order);
});
it('ответ-ошибка: бросить сообщение сервера', () => {
  expect(() => readOrder({ status: 'error', code: 'not_found', message: 'Заказ не найден' })).toThrow('Заказ не найден');
});
it('мусор вместо JSON и неизвестный status', () => {
  expect(() => readOrder(null)).toThrow('Сервер вернул неожиданный ответ');
  expect(() => readOrder('ok')).toThrow('Сервер вернул неожиданный ответ');
  expect(() => readOrder({ status: 'maybe' })).toThrow('Сервер вернул неожиданный ответ');
});
it('поле другого типа внутри заказа — «неожиданный ответ»', () => {
  expect(() => readOrder({ status: 'ok', order: { ...order, id: '7' } })).toThrow('Сервер вернул неожиданный ответ');
  expect(() => readOrder({ status: 'ok', order: { ...order, id: 7.5 } })).toThrow('Сервер вернул неожиданный ответ');
  expect(() => readOrder({ status: 'ok', order: { ...order, total: -1 } })).toThrow('Сервер вернул неожиданный ответ');
  expect(() => readOrder({ status: 'ok', order: { ...order, items: [{ title: 'Чай', qty: 0 }] } })).toThrow('Сервер вернул неожиданный ответ');
});
it('status ok без order и error с неизвестным кодом', () => {
  expect(() => readOrder({ status: 'ok' })).toThrow('Сервер вернул неожиданный ответ');
  expect(() => readOrder({ status: 'error', code: 'boom', message: 'x' })).toThrow('Сервер вернул неожиданный ответ');
});
it('лишние поля сервера отбрасываются', () => {
  const got = readOrder({ status: 'ok', order: { ...order, internalNote: 'секрет' }, debug: true });
  expect(got).toEqual(order);
  expect(got).not.toHaveProperty('internalNote');
  expect(orderResponse.parse({ status: 'ok', order, debug: true })).toEqual({ status: 'ok', order });
});
it('схема сразу показывает, где именно не совпало (путь ведёт внутрь вида)', () => {
  const r = orderResponse.safeParse({ status: 'ok', order: { ...order, id: 'x' } });
  expect(r.success).toBe(false);
  expect(r.error.issues[0].path).toEqual(['order', 'id']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Два вида ответа — два объекта', text: 'Каждый вид — свой `z.object`. Метка вида (`status`) — `z.literal(\'ok\')` или `z.literal(\'error\')`: «ровно это значение».' },
      { title: 'Объединение по метке', text: '`z.discriminatedUnion(\'status\', [вид1, вид2])` сначала читает `status`, выбирает **один** вид и проверяет только его. Поэтому ошибка указывает точно (`order.id`), а не «не подошёл ни один вариант». Обычный `z.union` пробует все варианты подряд и в конце сообщает «ни один не подошёл» — отлаживать такое мучительно.' },
      { title: 'Разбор результата', text: '`safeParse` возвращает `{ success, data }` или `{ success, error }`. В ветке успеха `data.status` сужает тип: в `\'error\'` есть `message`, в `\'ok\'` — `order`.', code: 'if (parsed.data.status === \'error\') throw new Error(parsed.data.message);' },
      { title: 'Зачем проверять ответ сервера', text: 'TypeScript проверяет типы только при сборке: что сервер реально прислал JSON такой формы, он не знает. Если бэкенд изменит поле, без схемы приложение упадёт в случайном месте; со схемой — сразу на границе, с понятным сообщением.' },
    ],
    mistakes: [
      '`z.union` вместо `z.discriminatedUnion` — ошибки превращаются в «не подошёл ни один вариант» без пути.',
      'Забыли `z.literal` у метки: `status: z.string()` не позволяет выбрать вид.',
      'Использовать `parse` без `try/catch`: бросает исключение с ошибкой zod, а не с понятным текстом для пользователя.',
    ],
  },
  hints: [
    '`z.discriminatedUnion(\'status\', [objOk, objError])` — первый аргумент это **имя** поля-метки.',
    'Метка в каждом виде — `z.literal(\'ok\')` / `z.literal(\'error\')`.',
    'После `safeParse` проверь `success`, потом ветвись по `data.status`.',
  ],
});

export const envSchemaTask = exercise({
  id: 'zod-env-schema',
  title: 'Переменные окружения: coerce и default',
  level: 'M',
  env: 'react',
  starter: `
import { z } from 'zod';

// Переменные окружения — всегда строки (process.env). Схема должна превратить их в нужные типы.
//   PORT         — число 1…65535 из строки, целое; нет переменной → 3000
//   NODE_ENV     — 'development' | 'production' | 'test'; нет → 'development'
//   DATABASE_URL — обязательный адрес (URL)
//   DEBUG        — флаг из строки ('true', '1', 'yes' … → true; 'false', '0' … → false); нет → false
//   ORIGINS      — строка через запятую 'https://a.com, https://b.com' → массив без пробелов и пустых элементов; нет → []
export const envSchema = z.object({});

// loadEnv(raw) — разобрать raw схемой. Если что-то не так — один Error:
//   'Неверные переменные окружения: PORT, DATABASE_URL' (имена в порядке схемы, через запятую и пробел)
export function loadEnv(raw) {
  return envSchema.parse(raw);
}
`,
  solution: `
import { z } from 'zod';

export const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  DATABASE_URL: z.url(),
  DEBUG: z.stringbool().default(false),
  ORIGINS: z
    .string()
    .transform((s) => s.split(',').map((x) => x.trim()).filter(Boolean))
    .default([]),
});

export function loadEnv(raw) {
  const parsed = envSchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  const names = Object.keys(z.flattenError(parsed.error).fieldErrors);
  throw new Error('Неверные переменные окружения: ' + names.join(', '));
}
`,
  tests: `
const DB = 'postgres://user:pass@db:5432/app';
const bad = (raw) => {
  try {
    loadEnv(raw);
    return 'ok';
  } catch (e) {
    return e.message;
  }
};

it('только обязательное: остальное берётся по умолчанию', () => {
  expect(loadEnv({ DATABASE_URL: DB })).toEqual({
    PORT: 3000, NODE_ENV: 'development', DATABASE_URL: DB, DEBUG: false, ORIGINS: [],
  });
});
it('строки превращаются в типы', () => {
  const env = loadEnv({ DATABASE_URL: DB, PORT: '8080', NODE_ENV: 'production', DEBUG: 'true', ORIGINS: 'https://a.com, https://b.com ,' });
  expect(env.PORT).toBe(8080);
  expect(env.NODE_ENV).toBe('production');
  expect(env.DEBUG).toBe(true);
  expect(env.ORIGINS).toEqual(['https://a.com', 'https://b.com']);
});
it('флаг: 1 и 0', () => {
  expect(loadEnv({ DATABASE_URL: DB, DEBUG: '1' }).DEBUG).toBe(true);
  expect(loadEnv({ DATABASE_URL: DB, DEBUG: '0' }).DEBUG).toBe(false);
  expect(bad({ DATABASE_URL: DB, DEBUG: 'maybe' })).toBe('Неверные переменные окружения: DEBUG');
});
it('порт: границы, дробь, не число', () => {
  expect(loadEnv({ DATABASE_URL: DB, PORT: '65535' }).PORT).toBe(65535);
  expect(bad({ DATABASE_URL: DB, PORT: '65536' })).toBe('Неверные переменные окружения: PORT');
  expect(bad({ DATABASE_URL: DB, PORT: '0' })).toBe('Неверные переменные окружения: PORT');
  expect(bad({ DATABASE_URL: DB, PORT: '80.5' })).toBe('Неверные переменные окружения: PORT');
  expect(bad({ DATABASE_URL: DB, PORT: 'abc' })).toBe('Неверные переменные окружения: PORT');
});
it('пустая строка — это не «переменной нет»: порт 0 не проходит', () => {
  expect(bad({ DATABASE_URL: DB, PORT: '' })).toBe('Неверные переменные окружения: PORT');
});
it('адрес базы обязателен и должен быть адресом', () => {
  expect(bad({})).toBe('Неверные переменные окружения: DATABASE_URL');
  expect(bad({ DATABASE_URL: 'не адрес' })).toBe('Неверные переменные окружения: DATABASE_URL');
});
it('NODE_ENV только из списка', () => {
  expect(bad({ DATABASE_URL: DB, NODE_ENV: 'prod' })).toBe('Неверные переменные окружения: NODE_ENV');
});
it('несколько ошибок — все имена, в порядке схемы', () => {
  expect(bad({ PORT: 'x', NODE_ENV: 'y' })).toBe('Неверные переменные окружения: PORT, NODE_ENV, DATABASE_URL');
});
`,
  walkthrough: {
    steps: [
      { title: 'Все значения — строки', text: '`process.env.PORT` — строка `\'8080\'`, а не число. `z.coerce.number()` делает `Number(…)`; к нему добавляем `.int()`, `.min(1)`, `.max(65535)`.' },
      { title: 'default', text: '`.default(3000)` подставляет значение, **когда переменной нет** (`undefined`). Пустая строка `\'\'` — не «нет»: `Number(\'\')` это `0`, и `min(1)` её отклонит. `null` `default` тоже не заменяет.', code: 'PORT: z.coerce.number().int().min(1).max(65535).default(3000)' },
      { title: 'Флаг и список', text: '`z.stringbool()` понимает `\'true\'`, `\'1\'`, `\'yes\'`, `\'false\'`, `\'0\'` и другие. Список — `z.string().transform(…)`: разбить по запятым, обрезать пробелы, выбросить пустое. В zod 4 `default` у схемы с `transform` задаётся значением **результата** (`[]`).' },
      { title: 'Один понятный Error', text: '`safeParse` не бросает. При ошибке `z.flattenError(error).fieldErrors` — объект «имя поля → список сообщений»; его ключи — это имена плохих переменных, в порядке схемы.', code: 'Object.keys(z.flattenError(parsed.error).fieldErrors)' },
    ],
    mistakes: [
      '`z.boolean()` для флага: из строки `\'false\'` ничего хорошего не выйдет, а `z.coerce.boolean()` даёт `true` для любой непустой строки, включая `\'false\'`.',
      'Читать `process.env.PORT` прямо в коде вместо одного `loadEnv()` на старте — ошибка конфигурации вылезает глубоко в работе, а не при запуске.',
      '`z.coerce.number()` без границ: пустая переменная превращается в порт `0`.',
    ],
  },
  hints: [
    'Числа из строк — `z.coerce.number()`, флаг — `z.stringbool()`, адрес — `z.url()`, список значений — `z.enum([…])`.',
    '`default` ставят **последним** в цепочке: `….max(65535).default(3000)`.',
    'Имена ошибочных полей: `Object.keys(z.flattenError(error).fieldErrors)`.',
  ],
});

export const transformBug = exercise({
  id: 'zod-transform-bug',
  title: '🐞 «Не удалось проверить цену»: вход и выход схемы',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

// Цена вводится строкой «12,5» (рубли), а схема переводит её в копейки (число 1250).
const schema = z.object({
  title: z.string().min(2, 'Название — минимум 2 буквы'),
  price: z
    .string()
    .min(1, 'Укажите цену')
    .transform((s) => Math.round(parseFloat(s.replace(',', '.')) * 100)),
});

export default function PriceForm() {
  const [note, setNote] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', price: '' },
  });

  const onSubmit = (data) => {
    const checked = schema.safeParse(data); // «на всякий случай проверим ещё раз»
    if (!checked.success) {
      setNote('Не удалось проверить цену');
      return;
    }
    setNote('Цена в копейках: ' + checked.data.price);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <label>Название <input {...register('title')} /></label>
      {errors.title && <p>{errors.title.message}</p>}
      <label>Цена, ₽ <input {...register('price')} /></label>
      {errors.price && <p>{errors.price.message}</p>}
      <button>Сохранить</button>
      <p>{note}</p>
    </form>
  );
}
`,
  solution: `
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const schema = z.object({
  title: z.string().min(2, 'Название — минимум 2 буквы'),
  price: z
    .string()
    .min(1, 'Укажите цену')
    .transform((s) => Math.round(parseFloat(s.replace(',', '.')) * 100)),
});

export default function PriceForm() {
  const [note, setNote] = useState('');
  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: '', price: '' },
  });

  // data уже прошёл схему: price здесь — число (выход), второй разбор не нужен
  const onSubmit = (data) => {
    setNote('Цена в копейках: ' + data.price);
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <label>Название <input {...register('title')} /></label>
      {errors.title && <p>{errors.title.message}</p>}
      <label>Цена, ₽ <input {...register('price')} /></label>
      {errors.price && <p>{errors.price.message}</p>}
      <button>Сохранить</button>
      <p>{note}</p>
    </form>
  );
}
`,
  tests: `
const fill = async (user, title, price) => {
  if (title) await user.type(screen.getByLabelText(/Название/), title);
  if (price) await user.type(screen.getByLabelText(/Цена/), price);
  await user.click(screen.getByText('Сохранить'));
};

it('пустая форма: ошибки полей, цены нет', async () => {
  const user = userEvent.setup();
  render(<PriceForm />);
  await fill(user, '', '');
  await screen.findByText('Укажите цену', {}, { timeout: 500 });
  expect(screen.getByText('Название — минимум 2 буквы')).toBeTruthy();
});
it('12,5 рубля — 1250 копеек', async () => {
  const user = userEvent.setup();
  render(<PriceForm />);
  await fill(user, 'Чай', '12,5');
  await screen.findByText('Цена в копейках: 1250', {}, { timeout: 500 });
  expect(screen.queryByText(/Не удалось/)).toBeNull();
});
it('другая цена — другой результат (не зашито)', async () => {
  const user = userEvent.setup();
  render(<PriceForm />);
  await fill(user, 'Кофе', '0,99');
  await screen.findByText('Цена в копейках: 99', {}, { timeout: 500 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизвести', text: 'Введи «Чай» и «12,5», нажми «Сохранить» — вместо результата «Не удалось проверить цену», хотя резолвер ошибок не нашёл.' },
      { title: 'Что получает `onSubmit`', text: 'Резолвер уже разобрал значения схемой. В `onSubmit(data)` приходит **выход** схемы: `price` там число `1250`, а не строка `\'12,5\'`.' },
      { title: 'Почему второй разбор падает', text: 'Схема принимает **вход**: `price` должен быть строкой. Число `1250` ей не подходит — `safeParse(data)` вернёт ошибку «ожидалась строка». Схему нельзя применять к её собственному результату.', code: 'schema.safeParse({ title: \'Чай\', price: 1250 }) // ошибка: price — не строка' },
      { title: 'Исправление', text: 'Убрать повторный разбор: форма уже проверена резолвером, а `data` — готовый выход. Нужен именно «вход → выход» ровно один раз.' },
    ],
    mistakes: [
      'Разбирать схемой данные, которые уже прошли схему (результат `transform` не вернуть обратно во вход).',
      'Описывать `defaultValues` типом `z.infer` (это выход): для формы нужен вход, `z.input`.',
      'Считать, что `transform` меняет значение в поле формы: в самом поле остаётся то, что набрал человек.',
    ],
  },
  hints: [
    'Что лежит в `data.price` внутри `onSubmit` — строка или число? Выведи `typeof data.price`.',
    'Резолвер уже разобрал значения схемой. Нужна ли ещё одна проверка?',
  ],
});

export const dateRangeTask = exercise({
  id: 'zod-date-range',
  title: '🔧 Диапазон дат: superRefine с несколькими ошибками',
  level: 'S',
  env: 'react',
  starter: `
import { z } from 'zod';

// makeTripSchema(today) — схема поездки. today — строка 'ГГГГ-ММ-ДД' («сегодня», приходит снаружи, чтобы схему можно было тестировать).
// Поля from и to — строки-даты 'ГГГГ-ММ-ДД'. Контракт (сообщения — дословно):
//   формат даты нарушен (в том числе '2025-02-30') — 'Дата в формате ГГГГ-ММ-ДД' у этого поля, и тогда
//     правила ниже НЕ проверяются совсем (сравнивать нечего);
//   from раньше today — 'Начало в прошлом', у поля from;
//   to раньше from — 'Конец раньше начала', у поля to;
//   от from до to больше 30 дней (ровно 30 — можно) — 'Не дольше 30 дней', у поля to.
// Если нарушено несколько правил — показать ВСЕ сразу, в порядке: from, to.
export function makeTripSchema(today) {
  return z.object({
    from: z.string(),
    to: z.string(),
  });
}
`,
  solution: `
import { z } from 'zod';

const DAY = 24 * 60 * 60 * 1000;

export function makeTripSchema(today) {
  const FORMAT = 'Дата в формате ГГГГ-ММ-ДД';
  return z
    .object({ from: z.iso.date(FORMAT), to: z.iso.date(FORMAT) })
    .superRefine((trip, ctx) => {
      // формат уже сообщён полями; Date.parse('2025-02-30') не отвергает, а сдвигает на 2 марта — поэтому проверяем схемой
      const isDate = (s) => z.iso.date().safeParse(s).success;
      if (!isDate(trip.from) || !isDate(trip.to)) return;
      const from = Date.parse(trip.from + 'T00:00:00Z');
      const to = Date.parse(trip.to + 'T00:00:00Z');
      if (from < Date.parse(today + 'T00:00:00Z')) {
        ctx.addIssue({ code: 'custom', path: ['from'], message: 'Начало в прошлом' });
      }
      if (to < from) {
        ctx.addIssue({ code: 'custom', path: ['to'], message: 'Конец раньше начала' });
      } else if ((to - from) / DAY > 30) {
        ctx.addIssue({ code: 'custom', path: ['to'], message: 'Не дольше 30 дней' });
      }
    });
}
`,
  tests: `
const schema = makeTripSchema('2025-06-01');
const issues = (v) => {
  const r = schema.safeParse(v);
  return r.success ? [] : r.error.issues.map((i) => [i.path.join('.'), i.message]);
};

it('верная поездка проходит', () => {
  expect(schema.parse({ from: '2025-06-01', to: '2025-06-10' })).toEqual({ from: '2025-06-01', to: '2025-06-10' });
});
it('один день: from = to — можно', () => {
  expect(issues({ from: '2025-06-05', to: '2025-06-05' })).toEqual([]);
});
it('конец раньше начала', () => {
  expect(issues({ from: '2025-06-10', to: '2025-06-05' })).toEqual([['to', 'Конец раньше начала']]);
});
it('начало в прошлом (сегодня — ещё можно)', () => {
  expect(issues({ from: '2025-05-31', to: '2025-06-05' })).toEqual([['from', 'Начало в прошлом']]);
});
it('длина: ровно 30 дней можно, 31 нельзя', () => {
  expect(issues({ from: '2025-06-01', to: '2025-07-01' })).toEqual([]);
  expect(issues({ from: '2025-06-01', to: '2025-07-02' })).toEqual([['to', 'Не дольше 30 дней']]);
});
it('несколько ошибок сразу: начало в прошлом и конец раньше начала', () => {
  expect(issues({ from: '2025-05-01', to: '2025-04-01' })).toEqual([
    ['from', 'Начало в прошлом'],
    ['to', 'Конец раньше начала'],
  ]);
});
it('несколько ошибок сразу: начало в прошлом и слишком долго', () => {
  expect(issues({ from: '2025-01-01', to: '2025-06-10' })).toEqual([
    ['from', 'Начало в прошлом'],
    ['to', 'Не дольше 30 дней'],
  ]);
});
it('плохой формат: одна ошибка формата, правил сравнения нет', () => {
  expect(issues({ from: 'вчера', to: '2025-06-10' })).toEqual([['from', 'Дата в формате ГГГГ-ММ-ДД']]);
  expect(issues({ from: '2025-02-30', to: '2025-06-10' })).toEqual([['from', 'Дата в формате ГГГГ-ММ-ДД']]);
  expect(issues({ from: '2025-06-10', to: '10.06.2025' })).toEqual([['to', 'Дата в формате ГГГГ-ММ-ДД']]);
});
it('обе даты плохие — две ошибки формата', () => {
  expect(issues({ from: 'a', to: 'b' })).toEqual([
    ['from', 'Дата в формате ГГГГ-ММ-ДД'],
    ['to', 'Дата в формате ГГГГ-ММ-ДД'],
  ]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Формат — на самих полях', text: '`z.iso.date(\'сообщение\')` принимает только настоящую дату `ГГГГ-ММ-ДД` (даже `2025-02-30` отвергнет). Эти проверки живут в схемах полей и работают первыми.' },
      { title: 'Правила «между полями» — в `superRefine`', text: 'Несколько правил с разными путями и сообщениями нельзя выразить одним `refine` (он выдаёт одну ошибку). `superRefine((значение, ctx) => …)` даёт `ctx.addIssue({ code: \'custom\', path, message })` — вызывай сколько нужно.' },
      { title: 'Подвох: проверки формата не останавливают `superRefine`', text: 'Строка `\'вчера\'` даёт ошибку формата, но `superRefine` всё равно запустится (ошибка формата — не ошибка типа). Поэтому внутри сначала проверяем обе строки той же `z.iso.date()` и выходим, если хоть одна плохая: сравнивать с мусором нечего. Проверять именно схемой, а не по `Date.parse`: он «чинит» несуществующую дату (`2025-02-30` превращается во 2 марта) и `NaN` не даёт.', code: 'if (!isDate(trip.from) || !isDate(trip.to)) return;' },
      { title: 'Дни между датами', text: 'Разница `to - from` — миллисекунды. Делим на `24 * 60 * 60 * 1000` — получаем дни. Читаем даты как UTC (`+ \'T00:00:00Z\'`), иначе переход на летнее время даст лишний час и дробные дни.', code: '(to - from) / DAY > 30' },
      { title: 'Что значит «показать все сразу»', text: 'Правило «конец раньше начала» и «слишком долго» исключают друг друга (отрицательная длина), поэтому второе — через `else if`; а «начало в прошлом» независимо от них и выводится всегда.' },
    ],
    mistakes: [
      'Один `.refine` на всё: показывает только одну ошибку и без пути, форма не знает, у какого поля её рисовать.',
      'Не выйти из `superRefine` при плохом формате: сравнение со строкой `\'вчера\'` даёт случайные лишние ошибки.',
      'Проверять дату через `Date.parse` / `new Date(…)`: несуществующее `2025-02-30` они молча сдвигают на 2 марта.',
      'Читать `\'2025-06-01\'` через `new Date(…)` без `Z` в одних окружениях — как локальное время, в других — как UTC: расхождение на день.',
      'Брать «сегодня» внутри схемы (`new Date()`): схему нельзя проверить стабильно; «сегодня» передают параметром.',
    ],
  },
  hints: [
    'Поля: `z.iso.date(\'Дата в формате ГГГГ-ММ-ДД\')`. Правила между полями — `.superRefine((trip, ctx) => { … })` на объекте.',
    'Внутри: `ctx.addIssue({ code: \'custom\', path: [\'to\'], message: \'…\' })` — столько раз, сколько нарушено правил.',
    'Сначала проверь обе строки `z.iso.date().safeParse(строка).success` — если плохая, `return`; потом в миллисекунды: `Date.parse(строка + \'T00:00:00Z\')`.',
  ],
});

export const schemaLabDemo = playground({
  id: 'zod-schema-lab',
  env: 'react',
  title: 'Лаборатория схемы: что zod делает с вводом, ошибками и типами',
  code: `
import { useMemo, useState } from 'react';
import { z } from 'zod';

// ── features/employee/model/schema.js — схема анкеты (та же, что на клиенте и на сервере) ──────
const employee = z.object({
  name: z.string().trim().min(2, 'Имя — минимум 2 буквы'),
  email: z.email('Нужен email'),
  age: z.coerce.number({ error: 'Возраст — число' }).int('Целое число').min(18, 'Только с 18 лет').max(99, 'Не больше 99'),
  phones: z.array(z.string().regex(/^\\+?\\d{10,12}$/, 'Телефон: 10–12 цифр')).min(1, 'Нужен телефон').max(3, 'Не больше трёх'),
  role: z.enum(['dev', 'qa', 'pm']).default('dev'),
});

const SAMPLES = {
  'верный ввод': { name: '  Анна ', email: 'anna@shop.test', age: '25', phones: ['+79991234567'] },
  'пустая форма': { name: '', email: '', age: '', phones: [] },
  'плохой телефон': { name: 'Иван', email: 'ivan@shop.test', age: '31', phones: ['+79991234567', '12345'] },
  'не тот тип': { name: 42, email: null, age: 'abc', phones: 'нет' },
  'лишнее поле': { name: 'Олег', email: 'oleg@shop.test', age: '40', phones: ['1234567890'], admin: true },
};

// ── ui/SchemaLab.jsx ──────────────────────────────────────────────────────────────────────────
export default function SchemaLab() {
  const [sample, setSample] = useState('пустая форма');
  const [text, setText] = useState(JSON.stringify(SAMPLES['пустая форма'], null, 2));

  const view = useMemo(() => {
    let value;
    try { value = JSON.parse(text); } catch (e) { return { json: 'Неверный JSON: ' + e.message }; }
    const r = employee.safeParse(value);
    if (r.success) return { ok: r.data };
    return {
      issues: r.error.issues.map((i) => ({ path: i.path.join('.') || '(корень)', code: i.code, message: i.message })),
      flat: z.flattenError(r.error),
      tree: z.treeifyError(r.error),
    };
  }, [text]);

  const pick = (name) => { setSample(name); setText(JSON.stringify(SAMPLES[name], null, 2)); };

  return (
    <div style={{ display: 'grid', gap: 10, padding: 10, fontFamily: 'system-ui, sans-serif', fontSize: 13 }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {Object.keys(SAMPLES).map((name) => (
          <button key={name} onClick={() => pick(name)} style={{ fontWeight: name === sample ? 700 : 400 }}>{name}</button>
        ))}
      </div>
      <textarea aria-label="Ввод (JSON)" value={text} onChange={(e) => setText(e.target.value)} rows={8} style={{ fontFamily: 'monospace' }} />
      {view.json && <p style={{ color: 'crimson' }}>{view.json}</p>}
      {view.ok && (
        <section>
          <b>✓ success: true — результат (выход схемы)</b>
          <pre>{JSON.stringify(view.ok, null, 2)}</pre>
          <small>Обрати внимание: age стал числом, имя — без пробелов, role подставлен по умолчанию, лишнее поле исчезло.</small>
        </section>
      )}
      {view.issues && (
        <section>
          <b>✗ success: false — error.issues ({view.issues.length})</b>
          <table style={{ borderCollapse: 'collapse' }}>
            <tbody>
              {view.issues.map((i, k) => (
                <tr key={k}><td style={{ paddingRight: 8 }}><code>{i.path}</code></td><td style={{ paddingRight: 8 }}>{i.code}</td><td>{i.message}</td></tr>
              ))}
            </tbody>
          </table>
          <b>z.flattenError(error).fieldErrors</b>
          <pre>{JSON.stringify(view.flat.fieldErrors, null, 2)}</pre>
          <b>z.treeifyError(error)</b>
          <pre>{JSON.stringify(view.tree, null, 2)}</pre>
        </section>
      )}
    </div>
  );
}
`,
});
