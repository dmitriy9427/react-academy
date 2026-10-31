import { exercise, quiz } from '../../src/data/types';
import { TYPE_HELPERS } from '../02-ts/helpers';

export const instrument = exercise({
  id: 'istanbul-by-hand',
  title: 'Инструментировать функцию как Istanbul',
  level: 'S',
  starter: `
// Istanbul перед запуском тестов переписывает код: вставляет счётчики.
//   cov.f[0]  — функция grade вызвана
//   cov.s[i]  — выполнен оператор i:
//       s[0]: первый if         s[1]: throw
//       s[2]: второй if         s[3]: return 'A'
//       s[4]: return с тернарником
//   cov.b[i][j] — пошли по ветке j условия i:
//       b[0]: [первый if true, первый if false]
//       b[1]: [второй if true, второй if false]
//       b[2]: [тернарник 'B', тернарник 'C']
// Расставь счётчики так, как это сделал бы инструментатор. Логику функции не меняй.
const cov = { f: [0], s: [0, 0, 0, 0, 0], b: [[0, 0], [0, 0], [0, 0]] };

function grade(score) {
  if (score < 0 || score > 100) throw new RangeError('score');
  if (score >= 90) return 'A';
  return score >= 60 ? 'B' : 'C';
}
`,
  solution: `
const cov = { f: [0], s: [0, 0, 0, 0, 0], b: [[0, 0], [0, 0], [0, 0]] };

function grade(score) {
  cov.f[0]++;
  cov.s[0]++;
  if (score < 0 || score > 100) {
    cov.b[0][0]++;
    cov.s[1]++;
    throw new RangeError('score');
  } else {
    cov.b[0][1]++;
  }
  cov.s[2]++;
  if (score >= 90) {
    cov.b[1][0]++;
    cov.s[3]++;
    return 'A';
  } else {
    cov.b[1][1]++;
  }
  cov.s[4]++;
  // для тернарника счётчик ставится внутрь выражения через запятую
  return score >= 60 ? (cov.b[2][0]++, 'B') : (cov.b[2][1]++, 'C');
}
`,
  tests: `
const reset = () => {
  cov.f[0] = 0;
  cov.s.fill(0);
  cov.b.forEach((pair) => pair.fill(0));
};
beforeEach(reset);

it('логика не изменилась', () => {
  expect([grade(95), grade(70), grade(10)]).toEqual(['A', 'B', 'C']);
  expect(() => grade(-1)).toThrow(RangeError);
});
it('один вызов grade(95)', () => {
  grade(95);
  expect(cov).toEqual({ f: [1], s: [1, 0, 1, 1, 0], b: [[0, 1], [1, 0], [0, 0]] });
});
it('grade(70) и grade(10)', () => {
  grade(70);
  grade(10);
  expect(cov).toEqual({ f: [2], s: [2, 0, 2, 0, 2], b: [[0, 2], [0, 2], [1, 1]] });
});
it('ошибка тоже считается', () => {
  expect(() => grade(101)).toThrow();
  expect(cov).toEqual({ f: [1], s: [1, 1, 0, 0, 0], b: [[1, 0], [0, 0], [0, 0]] });
});
`,
  hints: [
    'Счётчик оператора ставится прямо перед оператором: `cov.s[0]++; if (…)`.',
    'Для ветки false у if без else инструментатор сам добавляет else-ветку со счётчиком.',
    'В тернарнике нет места для оператора — используй оператор запятая: `cond ? (cov.b[2][0]++, "B") : (cov.b[2][1]++, "C")`.',
  ],
});

export const coverageSummary = exercise({
  id: 'coverage-summary',
  title: 'Отчёт о покрытии из сырых счётчиков',
  level: 'S',
  starter: `
// Так выглядит покрытие одного файла в формате Istanbul (coverage-final.json):
//   s: { '0': 3, '1': 0, … }                 — счётчики операторов
//   statementMap: { '0': { start: { line } } } — где оператор
//   b: { '0': [2, 0], … }                    — счётчики веток по условиям
//   f: { '0': 1, … }                         — счётчики функций
//
// summarize(data) → {
//   statements: { covered, total, pct }, branches: { … }, functions: { … },
//   uncoveredLines: [номера строк с непокрытыми операторами, по возрастанию, без повторов]
// }
// pct — проценты с округлением до 2 знаков; если total = 0, pct = 100.
function summarize(data) {
  const s = Object.values(data.s);
  return {
    statements: { covered: s.filter(Boolean).length, total: s.length, pct: (s.filter(Boolean).length / s.length) * 100 },
  };
}
`,
  solution: `
function summarize(data) {
  const metric = (counts) => {
    const covered = counts.filter((n) => n > 0).length;
    const total = counts.length;
    return { covered, total, pct: total === 0 ? 100 : Math.round((covered / total) * 10000) / 100 };
  };
  const uncovered = new Set();
  for (const [id, count] of Object.entries(data.s)) {
    if (count === 0) uncovered.add(data.statementMap[id].start.line);
  }
  return {
    statements: metric(Object.values(data.s)),
    // каждая ветка каждого условия — отдельная единица
    branches: metric(Object.values(data.b).flat()),
    functions: metric(Object.values(data.f)),
    uncoveredLines: [...uncovered].sort((a, b) => a - b),
  };
}
`,
  tests: `
const line = (n) => ({ start: { line: n, column: 0 }, end: { line: n, column: 10 } });
const data = {
  s: { 0: 4, 1: 0, 2: 4, 3: 1, 4: 3, 5: 0 },
  statementMap: { 0: line(2), 1: line(3), 2: line(5), 3: line(6), 4: line(8), 5: line(3) },
  b: { 0: [0, 4], 1: [1, 3], 2: [3, 0] },
  f: { 0: 4, 1: 0, 2: 2 },
};

it('операторы', () => {
  expect(summarize(data).statements).toEqual({ covered: 4, total: 6, pct: 66.67 });
});
it('ветки считаются по отдельности', () => {
  expect(summarize(data).branches).toEqual({ covered: 4, total: 6, pct: 66.67 });
});
it('функции', () => {
  expect(summarize(data).functions).toEqual({ covered: 2, total: 3, pct: 66.67 });
});
it('непокрытые строки — без повторов и по порядку', () => {
  expect(summarize(data).uncoveredLines).toEqual([3]);
  const two = { ...data, s: { ...data.s, 4: 0 } };
  expect(summarize(two).uncoveredLines).toEqual([3, 8]);
});
it('пустой файл — 100%', () => {
  expect(summarize({ s: {}, statementMap: {}, b: {}, f: {} })).toEqual({
    statements: { covered: 0, total: 0, pct: 100 },
    branches: { covered: 0, total: 0, pct: 100 },
    functions: { covered: 0, total: 0, pct: 100 },
    uncoveredLines: [],
  });
});
`,
  hints: [
    'Одна функция `metric(counts)` для всех трёх метрик: covered — сколько счётчиков больше нуля.',
    'Ветки: `Object.values(data.b).flat()` — каждая ветка отдельно.',
    'Округление до 2 знаков: `Math.round(x * 100) / 100`, где x — процент.',
  ],
});

export const typeTests = exercise({
  id: 'mini-expect-type-of',
  title: '🔧 expectTypeOf на системе типов',
  env: 'types',
  level: 'S+',
  starter: `
// Тесты типов в Vitest: expectTypeOf(value).toEqualTypeOf<T>() — проверка во время компиляции.
// Сделай свою версию. Тип Equal<X, Y> уже объявлен в тестах.
//   toEqualTypeOf<U>()  — компилируется, только если тип значения В ТОЧНОСТИ равен U
//   toMatchTypeOf<U>()  — компилируется, если тип значения совместим с U (присваивается в U)
//   toBeString()        — только если тип значения — string
// Трюк: «запретить» вызов можно обязательным аргументом, который невозможно передать.
declare function expectTypeOf<T>(value: T): {
  toEqualTypeOf<U>(): void;
  toMatchTypeOf<U>(): void;
  toBeString(): void;
};
`,
  solution: `
type Fail<Message extends string> = [error: Message];

declare function expectTypeOf<T>(value: T): {
  // если типы равны — параметров нет; иначе нужен аргумент-сообщение, а тест его не передаёт → ошибка
  toEqualTypeOf<U>(...args: Equal<T, U> extends true ? [] : Fail<'Типы не равны'>): void;
  toMatchTypeOf<U>(...args: [T] extends [U] ? [] : Fail<'Тип не совместим'>): void;
  toBeString(...args: Equal<T, string> extends true ? [] : Fail<'Ожидалась строка'>): void;
};
`,
  tests: `
const user = { id: 1, name: 'Ann' };

expectTypeOf(user).toEqualTypeOf<{ id: number; name: string }>();
expectTypeOf(user).toMatchTypeOf<{ name: string }>();
expectTypeOf('x' as string).toBeString();
expectTypeOf([1, 2]).toEqualTypeOf<number[]>();

// @ts-expect-error — лишнее поле: не равны
expectTypeOf(user).toEqualTypeOf<{ id: number }>();
// @ts-expect-error — number ≠ string
expectTypeOf(user).toMatchTypeOf<{ id: string }>();
// @ts-expect-error — any не равен unknown
expectTypeOf(null as any).toEqualTypeOf<unknown>();
// @ts-expect-error — литерал 'x' — не ровно string
expectTypeOf('x' as const).toBeString();
// @ts-expect-error — number не строка
expectTypeOf(1).toBeString();
${TYPE_HELPERS}`,
  hints: [
    'Параметры-кортежи: `(...args: Условие extends true ? [] : [error: "сообщение"])`. При пустом кортеже вызов без аргументов компилируется, при непустом — нет.',
    'Для «совместим» используй `[T] extends [U]` — квадратные скобки отключают дистрибутивность по объединениям.',
    'Для строгого равенства — готовый `Equal<T, U>`: он отличает any от unknown и литерал от string.',
  ],
});

export const configQuiz = quiz({
  id: 'vitest-config',
  question: 'Нужно: перед каждым файлом тестов подключить матчеры jest-dom, запустить MSW-сервер и сбрасывать моки после каждого теста. Куда это положить?',
  options: [
    { text: 'В setup-файл (`test.setupFiles`): он выполняется перед каждым тестовым файлом в его воркере; там `beforeAll(server.listen)`, `afterEach(server.resetHandlers)`. Сброс моков — опцией `restoreMocks: true`', correct: true, explain: 'setupFiles — для того, что нужно в каждом файле. globalSetup — для того, что запускается ОДИН раз на весь прогон в главном процессе (поднять БД в Docker), и у него нет доступа к expect.' },
    { text: 'В globalSetup', explain: 'globalSetup выполняется один раз в главном процессе, а не в воркерах тестов — матчеры и MSW там не подействуют на тесты.' },
    { text: 'Копировать в начало каждого теста', explain: 'Работает, но это ровно то, для чего существуют setupFiles.' },
  ],
});
