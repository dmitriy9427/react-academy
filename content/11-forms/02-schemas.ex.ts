import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from '../02-ts/helpers';

export const miniZod = exercise({
  id: 'mini-zod',
  title: 'Мини-zod: схемы, пути ошибок, преобразования',
  level: 'S',
  starter: `
// z.string(), z.number(), z.boolean(), z.object(shape), z.array(schema)
// у каждой схемы: .min(n, message?) (длина строки/массива или значение числа), .optional(),
//   .refine(fn, message), .transform(fn), .safeParse(value), .parse(value)
// safeParse → { success: true, data } | { success: false, issues: [{ path: [...], message }] }
//   - собирает ВСЕ ошибки, path — массив ключей и индексов: ['tags', 1]
//   - неверный тип: message 'Ожидалось string' (number, boolean, object, array)
//   - min без своего сообщения: 'Минимум N'
//   - object отбрасывает неизвестные ключи; отсутствующее поле — undefined (ошибка, если не optional)
//   - refine и transform выполняются, только если базовые проверки прошли
// parse → data или throw Error, у которого есть поле issues
const z = {
  string: () => ({ safeParse: (v) => ({ success: true, data: v }) }),
  number: () => ({ safeParse: (v) => ({ success: true, data: v }) }),
  boolean: () => ({ safeParse: (v) => ({ success: true, data: v }) }),
  object: (shape) => ({ safeParse: (v) => ({ success: true, data: v }) }),
  array: (item) => ({ safeParse: (v) => ({ success: true, data: v }) }),
};
`,
  solution: `
class Schema {
  constructor(check) {
    this.check = check; // (value, path, issues) => value; при ошибке кладёт issue и возвращает INVALID
    this.isOptional = false;
  }

  // Каждый метод возвращает НОВУЮ схему — исходная не меняется
  pipe(next) {
    const prev = this.check;
    const s = new Schema((v, path, issues) => {
      const r = prev(v, path, issues);
      return r === INVALID ? INVALID : next(r, path, issues);
    });
    s.isOptional = this.isOptional;
    return s;
  }

  min(n, message = \`Минимум \${n}\`) {
    return this.pipe((v, path, issues) => {
      const size = typeof v === 'number' ? v : v.length;
      if (size < n) {
        issues.push({ path, message });
        return INVALID;
      }
      return v;
    });
  }

  refine(fn, message) {
    return this.pipe((v, path, issues) => {
      if (fn(v)) return v;
      issues.push({ path, message });
      return INVALID;
    });
  }

  transform(fn) {
    return this.pipe((v) => fn(v));
  }

  optional() {
    const inner = this.check;
    const s = new Schema((v, path, issues) => (v === undefined ? undefined : inner(v, path, issues)));
    s.isOptional = true;
    return s;
  }

  safeParse(value) {
    const issues = [];
    const data = this.check(value, [], issues);
    return issues.length ? { success: false, issues } : { success: true, data };
  }

  parse(value) {
    const result = this.safeParse(value);
    if (result.success) return result.data;
    const error = new Error(result.issues.map((i) => \`\${i.path.join('.') || '(корень)'}: \${i.message}\`).join('; '));
    error.issues = result.issues;
    throw error;
  }
}

const INVALID = Symbol('invalid');

const primitive = (type) =>
  new Schema((v, path, issues) => {
    if (typeof v === type && !(type === 'number' && Number.isNaN(v))) return v;
    issues.push({ path, message: \`Ожидалось \${type}\` });
    return INVALID;
  });

const z = {
  string: () => primitive('string'),
  number: () => primitive('number'),
  boolean: () => primitive('boolean'),
  object: (shape) =>
    new Schema((v, path, issues) => {
      if (typeof v !== 'object' || v === null || Array.isArray(v)) {
        issues.push({ path, message: 'Ожидалось object' });
        return INVALID;
      }
      const out = {};
      let ok = true;
      for (const [key, schema] of Object.entries(shape)) {
        const r = schema.check(v[key], [...path, key], issues);
        if (r === INVALID) ok = false;
        else if (r !== undefined || key in v) out[key] = r;
      }
      return ok ? out : INVALID;
    }),
  array: (item) =>
    new Schema((v, path, issues) => {
      if (!Array.isArray(v)) {
        issues.push({ path, message: 'Ожидалось array' });
        return INVALID;
      }
      let ok = true;
      const out = v.map((x, i) => {
        const r = item.check(x, [...path, i], issues);
        if (r === INVALID) ok = false;
        return r;
      });
      return ok ? out : INVALID;
    }),
};
`,
  tests: `
const User = z.object({
  name: z.string().min(2, 'Имя короче 2 букв').transform((s) => s.trim()),
  age: z.number().min(18).optional(),
  tags: z.array(z.string().min(1)),
  password: z.string().refine((s) => /\\d/.test(s), 'Нужна цифра'),
});

it('успешный разбор, лишние ключи отброшены, transform применён', () => {
  const r = User.safeParse({ name: '  Анна ', tags: ['react'], password: 'abc1', admin: true });
  expect(r).toEqual({ success: true, data: { name: 'Анна', tags: ['react'], password: 'abc1' } });
});
it('все ошибки сразу, с путями', () => {
  const r = User.safeParse({ name: 'А', age: 16, tags: ['ok', ''], password: 'abc' });
  expect(r.success).toBe(false);
  expect(r.issues).toEqual([
    { path: ['name'], message: 'Имя короче 2 букв' },
    { path: ['age'], message: 'Минимум 18' },
    { path: ['tags', 1], message: 'Минимум 1' },
    { path: ['password'], message: 'Нужна цифра' },
  ]);
});
it('неверные типы и отсутствующие поля', () => {
  const r = User.safeParse({ name: 42, tags: 'react' });
  expect(r.issues).toEqual([
    { path: ['name'], message: 'Ожидалось string' },
    { path: ['tags'], message: 'Ожидалось array' },
    { path: ['password'], message: 'Ожидалось string' },
  ]);
  expect(z.object({}).safeParse(null).issues).toEqual([{ path: [], message: 'Ожидалось object' }]);
});
it('refine не вызывается, если тип неверный', () => {
  const fn = vi.fn(() => true);
  z.string().refine(fn, 'x').safeParse(1);
  expect(fn).not.toHaveBeenCalled();
});
it('схемы неизменяемы', () => {
  const base = z.string();
  base.min(5);
  expect(base.safeParse('ab').success).toBe(true);
});
it('parse бросает ошибку с issues', () => {
  expect(z.number().parse(3)).toBe(3);
  try {
    z.number().parse('3');
    throw new Error('не бросил');
  } catch (e) {
    expect(e.issues).toEqual([{ path: [], message: 'Ожидалось number' }]);
  }
});
`,
  hints: [
    'Схема — объект с функцией `check(value, path, issues)`. Ошибку кладёт в общий массив issues, а наружу возвращает особый маркер «невалидно».',
    'Методы min/refine/transform не меняют схему, а создают новую: старый check, потом новая проверка — только если старый прошёл.',
    'object и array вызывают check детей с путём `[...path, key]`, `[...path, i]` и продолжают даже после ошибки — чтобы собрать все.',
  ],
  walkthrough: {
    steps: [
      { title: 'Схема — это функция проверки', text: 'У каждой схемы одна главная функция: получает значение, путь до него и общий массив ошибок. Возвращает очищенное значение или маркер INVALID.', code: 'class Schema {\n  constructor(check) { this.check = check; }\n}\nconst INVALID = Symbol(\'invalid\');' },
      { title: 'Примитивы', text: 'Проверка типа через typeof. Отдельно отсекаем NaN: typeof NaN === "number", но числом в форме он не является.', code: "if (typeof v === type && !(type === 'number' && Number.isNaN(v))) return v;\nissues.push({ path, message: `Ожидалось ${type}` });\nreturn INVALID;" },
      { title: 'Цепочка без мутаций', text: '`pipe` создаёт новую схему: сначала старая проверка, затем новая — только если старая прошла. Поэтому `z.string().min(2)` не портит `z.string()`, а refine не вызывается для неверного типа.', code: 'pipe(next) {\n  const prev = this.check;\n  return new Schema((v, path, issues) => {\n    const r = prev(v, path, issues);\n    return r === INVALID ? INVALID : next(r, path, issues);\n  });\n}' },
      { title: 'Объект: путь и все ошибки', text: 'Идём по ключам **схемы** (не данных) — лишние ключи пропадают сами. Каждому полю передаём путь с ключом и продолжаем после ошибки, чтобы пользователь увидел все проблемы сразу.', code: 'for (const [key, schema] of Object.entries(shape)) {\n  const r = schema.check(v[key], [...path, key], issues);\n  if (r === INVALID) ok = false;\n  else if (r !== undefined || key in v) out[key] = r;\n}' },
      { title: 'safeParse и parse', text: 'safeParse запускает проверку с пустым путём и смотрит, накопились ли ошибки. parse — то же, но бросает исключение, а issues прикрепляет к ошибке.', code: "const issues = [];\nconst data = this.check(value, [], issues);\nreturn issues.length ? { success: false, issues } : { success: true, data };" },
    ],
    mistakes: [
      'Останавливаться на первой ошибке — пользователь будет исправлять форму по одному полю.',
      'Мутировать схему в min() — общая базовая схема изменится во всех местах, где используется.',
      'Хранить путь строкой "tags.1" — потеряется разница между ключом "1" и индексом 1; zod хранит массив.',
    ],
  },
});

export const inferType = exercise({
  id: 'infer-schema-type',
  title: 'z.infer: тип из схемы',
  env: 'types',
  level: 'S+',
  starter: `// Схема хранит тип результата в фантомном поле _output (в рантайме его нет)
interface Schema<T> {
  readonly _output: T;
}
declare const z: {
  string(): Schema<string>;
  number(): Schema<number>;
  boolean(): Schema<boolean>;
  array<T>(item: Schema<T>): Schema<T[]>;
  optional<T>(s: Schema<T>): Schema<T | undefined>;
  object<S extends Record<string, Schema<unknown>>>(shape: S): Schema<ObjectOutput<S>>;
};

// 1) Infer<S> — тип результата схемы
type Infer<S> = unknown;

// 2) ObjectOutput<Shape> — объект: ключи, чей тип допускает undefined, — необязательные (key?: …)
type ObjectOutput<Shape> = unknown;
`,
  solution: `interface Schema<T> {
  readonly _output: T;
}
declare const z: {
  string(): Schema<string>;
  number(): Schema<number>;
  boolean(): Schema<boolean>;
  array<T>(item: Schema<T>): Schema<T[]>;
  optional<T>(s: Schema<T>): Schema<T | undefined>;
  object<S extends Record<string, Schema<unknown>>>(shape: S): Schema<ObjectOutput<S>>;
};

type Infer<S> = S extends Schema<infer T> ? T : never;

// «Склеить» пересечение в один объект — для читаемых подсказок в редакторе
type Prettify<T> = { [K in keyof T]: T[K] } & {};

type OptionalKeys<Shape> = {
  [K in keyof Shape]: undefined extends Infer<Shape[K]> ? K : never;
}[keyof Shape];

type ObjectOutput<Shape> = Prettify<
  { [K in Exclude<keyof Shape, OptionalKeys<Shape>>]: Infer<Shape[K]> } & {
    [K in OptionalKeys<Shape>]?: Infer<Shape[K]>;
  }
>;
`,
  tests: `const User = z.object({
  name: z.string(),
  age: z.optional(z.number()),
  tags: z.array(z.string()),
  address: z.object({ city: z.string(), zip: z.optional(z.string()) }),
});

type User = Infer<typeof User>;

type cases = [
  Expect<Equal<Infer<ReturnType<typeof z.string>>, string>>,
  Expect<Equal<Infer<Schema<number[]>>, number[]>>,
  Expect<Equal<User['name'], string>>,
  Expect<Equal<User['tags'], string[]>>,
  Expect<Equal<User['address']['city'], string>>,
];

// age и zip — необязательные ключи
const ok: User = { name: 'Анна', tags: [], address: { city: 'Казань' } };
// @ts-expect-error — name обязателен
const noName: User = { tags: [], address: { city: 'Казань' } };
// @ts-expect-error — age должен быть числом
const badAge: User = { name: 'А', age: '18', tags: [], address: { city: 'К' } };
${TYPE_HELPERS}`,
  hints: [
    'Infer: достань T из `Schema<T>` через `infer` в условном типе.',
    'Необязательные ключи: пройди по ключам Shape и оставь те, где `undefined extends Infer<Shape[K]>`; затем `[keyof Shape]` превратит объект в объединение ключей.',
    'Итог — пересечение двух mapped-типов: обязательные ключи и `?:`-ключи. Prettify склеит их в один объект.',
  ],
  walkthrough: {
    steps: [
      { title: 'Фантомный тип', text: 'В рантайме схема ничего не знает о TypeScript. Но её тип несёт параметр T — тип результата. Поле `_output` нужно только компилятору: так zod «прячет» тип в схеме.', code: 'interface Schema<T> { readonly _output: T }' },
      { title: 'Достаём тип: infer', text: 'Условный тип с `infer` — это сопоставление с образцом: «если S похож на Schema<что-то>, назови это что-то T и верни его».', code: 'type Infer<S> = S extends Schema<infer T> ? T : never;' },
      { title: 'Какие ключи необязательные', text: 'Mapped-тип отображает каждый ключ в себя или в never. Индекс `[keyof Shape]` собирает значения в объединение, и never исчезает. Остаются только ключи, чей тип допускает undefined.', code: 'type OptionalKeys<Shape> = {\n  [K in keyof Shape]: undefined extends Infer<Shape[K]> ? K : never;\n}[keyof Shape];' },
      { title: 'Собираем объект', text: 'Два mapped-типа: обязательные ключи (все, кроме optional) и необязательные с `?`. Пересечение даёт нужный объект, а Prettify делает подсказку в редакторе читаемой.', code: 'Prettify<\n  { [K in Exclude<keyof Shape, OptionalKeys<Shape>>]: Infer<Shape[K]> } &\n  { [K in OptionalKeys<Shape>]?: Infer<Shape[K]> }\n>' },
    ],
    mistakes: [
      '`Infer<S> = S["_output"]` — работает, но не отсекает не-схемы (вернёт any или ошибку вместо never).',
      'Оставить `age: number | undefined` обязательным ключом — тогда объект без age не пройдёт проверку.',
      '`Infer<Shape[K]> extends undefined` вместо `undefined extends …` — проверка перевёрнута, и optional не найдётся.',
    ],
  },
});

export const schemaQuiz = quiz({
  id: 'schema-where',
  level: 'M',
  question: 'Зачем проверять те же данные схемой и на клиенте, и на сервере?',
  options: [
    { text: 'Клиент — ради удобства (мгновенные ошибки), сервер — ради безопасности: запрос можно отправить в обход формы', correct: true, explain: 'Проверке на клиенте нельзя доверять: curl, DevTools и чужой скрипт её не выполняют. Одна схема в общем модуле даёт одинаковые правила с обеих сторон и общий тип.' },
    { text: 'Хватит проверки на клиенте — сервер получит уже правильные данные', explain: 'Сервер получит то, что ему пришлют. Это классическая уязвимость.' },
    { text: 'Хватит сервера, клиентская проверка не нужна', explain: 'Безопасно, но пользователь узнаёт об ошибке только после запроса.' },
  ],
});
