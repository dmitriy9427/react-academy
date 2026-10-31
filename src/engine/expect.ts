// Мини-реализация expect с основными матчерами Vitest/Jest. Сообщения об ошибках — по-русски.

/* eslint-disable @typescript-eslint/no-explicit-any */
import { ASYMMETRIC, inspect } from './inspect';
import { isMockFn, type MockFn } from './mock';

export class AssertionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AssertionError';
  }
}

// ---------- асимметричные матчеры: expect.any(Number), expect.objectContaining(...) ----------

interface Asymmetric {
  asymmetricMatch(other: unknown): boolean;
  [ASYMMETRIC]: () => string;
}

function asymmetric(describe: string, match: (other: unknown) => boolean): Asymmetric {
  return { asymmetricMatch: match, [ASYMMETRIC]: () => describe };
}

function isAsymmetric(value: unknown): value is Asymmetric {
  return typeof value === 'object' && value !== null && typeof (value as Asymmetric).asymmetricMatch === 'function';
}

function matchesType(ctor: unknown, value: unknown): boolean {
  if (ctor === Number) return typeof value === 'number' || value instanceof Number;
  if (ctor === String) return typeof value === 'string' || value instanceof String;
  if (ctor === Boolean) return typeof value === 'boolean' || value instanceof Boolean;
  if (ctor === BigInt) return typeof value === 'bigint';
  if (ctor === Symbol) return typeof value === 'symbol';
  if (ctor === Function) return typeof value === 'function';
  if (ctor === Object) return typeof value === 'object' && value !== null;
  return typeof ctor === 'function' && value instanceof (ctor as new () => unknown);
}

// ---------- глубокое сравнение ----------

const hasOwn = (obj: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(obj, key);

export function equals(a: unknown, b: unknown, strict = false, seen = new Map<object, object>()): boolean {
  if (isAsymmetric(b)) return b.asymmetricMatch(a);
  if (isAsymmetric(a)) return a.asymmetricMatch(b);
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;

  if (strict && Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  if (a instanceof Date || b instanceof Date) {
    return a instanceof Date && b instanceof Date && a.getTime() === b.getTime();
  }
  if (a instanceof RegExp || b instanceof RegExp) return String(a) === String(b);
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Error && b instanceof Error && a.message !== b.message) return false;

  if (seen.get(a) === b) return true;
  seen.set(a, b);

  if (a instanceof Map || b instanceof Map) {
    if (!(a instanceof Map && b instanceof Map) || a.size !== b.size) return false;
    for (const [key, value] of a) {
      if (!b.has(key) || !equals(value, b.get(key), strict, seen)) return false;
    }
    return true;
  }
  if (a instanceof Set || b instanceof Set) {
    if (!(a instanceof Set && b instanceof Set) || a.size !== b.size) return false;
    const rest = [...b];
    return [...a].every((item) => {
      const idx = rest.findIndex((other) => equals(item, other, strict, seen));
      if (idx === -1) return false;
      rest.splice(idx, 1);
      return true;
    });
  }

  if (Array.isArray(a) && a.length !== (b as unknown[]).length) return false;

  const recA = a as Record<string, unknown>;
  const recB = b as Record<string, unknown>;
  const keysOf = (rec: Record<string, unknown>) => Object.keys(rec).filter((k) => strict || rec[k] !== undefined);
  const keysA = keysOf(recA);
  const keysB = keysOf(recB);
  if (keysA.length !== keysB.length) return false;
  return keysA.every((k) => hasOwn(recB, k) && equals(recA[k], recB[k], strict, seen));
}

function subsetEquals(actual: unknown, expected: unknown): boolean {
  if (isAsymmetric(expected)) return expected.asymmetricMatch(actual);
  if (typeof expected !== 'object' || expected === null || typeof actual !== 'object' || actual === null) {
    return equals(actual, expected);
  }
  if (Array.isArray(expected)) {
    return (
      Array.isArray(actual) &&
      actual.length === expected.length &&
      expected.every((item, i) => subsetEquals(actual[i], item))
    );
  }
  return Object.keys(expected).every(
    (k) => k in (actual as object) && subsetEquals((actual as any)[k], (expected as any)[k]),
  );
}

// ---------- матчеры ----------

interface Outcome {
  pass: boolean;
  /** Что ожидали — показывается в сообщении. */
  expected?: string;
  received?: string;
  hint?: string;
}

const show = (v: unknown) => inspect(v);

function assertMock(received: unknown, matcher: string): MockFn {
  if (!isMockFn(received)) {
    throw new AssertionError(`${matcher}: ожидалась мок-функция (vi.fn() или vi.spyOn), получено ${show(received)}`);
  }
  return received;
}

function callsText(mock: MockFn): string {
  const { calls } = mock.mock;
  if (calls.length === 0) return 'ни одного вызова';
  return calls.map((args, i) => `#${i + 1}: (${args.map(show).join(', ')})`).join('; ');
}

function thrownOutcome(thrown: { error: unknown } | null, expected: unknown): Outcome {
  if (!thrown) return { pass: false, expected: 'функция бросит ошибку', received: 'ошибки не было' };
  const err = thrown.error;
  const message = err instanceof Error ? err.message : String(err);
  if (expected === undefined) return { pass: true, expected: 'ошибку', received: show(err) };
  if (typeof expected === 'string') {
    return { pass: message.includes(expected), expected: `ошибку с текстом ${show(expected)}`, received: show(err) };
  }
  if (expected instanceof RegExp) {
    return { pass: expected.test(message), expected: `ошибку, подходящую под ${expected}`, received: show(err) };
  }
  if (typeof expected === 'function') {
    return {
      pass: err instanceof (expected as new () => unknown),
      expected: `ошибку типа ${(expected as Function).name}`,
      received: show(err),
    };
  }
  if (expected instanceof Error) {
    return { pass: message === expected.message, expected: show(expected), received: show(err) };
  }
  return { pass: false, expected: show(expected), received: show(err) };
}

type Matchers = Record<string, (...expected: any[]) => Outcome>;

function createMatchers(actual: any, mode: 'value' | 'rejects'): Matchers {
  const callThrown = (): { error: unknown } | null => {
    if (mode === 'rejects') return { error: actual };
    if (typeof actual !== 'function') {
      throw new AssertionError(`toThrow: ожидалась функция, получено ${show(actual)}. Оберни вызов: expect(() => fn()).toThrow()`);
    }
    try {
      actual();
      return null;
    } catch (error) {
      return { error };
    }
  };

  return {
    toBe: (e) => ({
      pass: Object.is(actual, e),
      expected: show(e),
      received: show(actual),
      hint:
        typeof e === 'object' && e !== null && equals(actual, e)
          ? 'Структура совпадает, но это разные объекты (toBe сравнивает ссылки). Для сравнения содержимого используй toEqual.'
          : undefined,
    }),
    toEqual: (e) => ({ pass: equals(actual, e), expected: show(e), received: show(actual) }),
    toStrictEqual: (e) => ({ pass: equals(actual, e, true), expected: show(e), received: show(actual) }),
    toMatchObject: (e) => ({ pass: subsetEquals(actual, e), expected: show(e), received: show(actual) }),
    toBeTruthy: () => ({ pass: !!actual, expected: 'truthy-значение', received: show(actual) }),
    toBeFalsy: () => ({ pass: !actual, expected: 'falsy-значение', received: show(actual) }),
    toBeNull: () => ({ pass: actual === null, expected: 'null', received: show(actual) }),
    toBeUndefined: () => ({ pass: actual === undefined, expected: 'undefined', received: show(actual) }),
    toBeDefined: () => ({ pass: actual !== undefined, expected: 'значение, отличное от undefined', received: show(actual) }),
    toBeNaN: () => ({ pass: Number.isNaN(actual), expected: 'NaN', received: show(actual) }),
    toBeTypeOf: (t) => ({ pass: typeof actual === t, expected: `typeof === '${t}'`, received: `typeof === '${typeof actual}'` }),
    toBeInstanceOf: (C) => ({
      pass: actual instanceof C,
      expected: `экземпляр ${C?.name}`,
      received: show(actual),
    }),
    toBeGreaterThan: (n) => ({ pass: actual > n, expected: `> ${show(n)}`, received: show(actual) }),
    toBeGreaterThanOrEqual: (n) => ({ pass: actual >= n, expected: `>= ${show(n)}`, received: show(actual) }),
    toBeLessThan: (n) => ({ pass: actual < n, expected: `< ${show(n)}`, received: show(actual) }),
    toBeLessThanOrEqual: (n) => ({ pass: actual <= n, expected: `<= ${show(n)}`, received: show(actual) }),
    toBeCloseTo: (n, digits = 2) => ({
      pass: Math.abs(actual - n) < 10 ** -digits / 2,
      expected: `≈ ${n} (точность ${digits} знака)`,
      received: show(actual),
    }),
    toContain: (item) => ({
      pass: (typeof actual === 'string' || Array.isArray(actual)) && actual.includes(item),
      expected: `содержит ${show(item)}`,
      received: show(actual),
    }),
    toContainEqual: (item) => ({
      pass: Array.isArray(actual) && actual.some((x) => equals(x, item)),
      expected: `содержит элемент, равный ${show(item)}`,
      received: show(actual),
    }),
    toHaveLength: (n) => ({
      pass: actual != null && actual.length === n,
      expected: `length = ${n}`,
      received: actual == null ? show(actual) : `length = ${actual.length}`,
    }),
    toHaveProperty: (path: string | string[], ...value: unknown[]) => {
      const parts = Array.isArray(path) ? path : path.split('.');
      let cur = actual;
      let found = true;
      for (const p of parts) {
        if (cur != null && p in Object(cur)) cur = cur[p];
        else {
          found = false;
          break;
        }
      }
      const pass = found && (value.length === 0 || equals(cur, value[0]));
      return {
        pass,
        expected: value.length ? `свойство ${parts.join('.')} = ${show(value[0])}` : `свойство ${parts.join('.')}`,
        received: found ? show(cur) : 'свойства нет',
      };
    },
    toMatch: (re) => ({
      pass: typeof actual === 'string' && (typeof re === 'string' ? actual.includes(re) : re.test(actual)),
      expected: `строку, подходящую под ${typeof re === 'string' ? show(re) : re}`,
      received: show(actual),
    }),
    toThrow: (e) => thrownOutcome(callThrown(), e),
    toThrowError: (e) => thrownOutcome(callThrown(), e),
    toHaveBeenCalled: () => {
      const mock = assertMock(actual, 'toHaveBeenCalled');
      return { pass: mock.mock.calls.length > 0, expected: 'хотя бы один вызов', received: callsText(mock) };
    },
    toHaveBeenCalledTimes: (n) => {
      const mock = assertMock(actual, 'toHaveBeenCalledTimes');
      return { pass: mock.mock.calls.length === n, expected: `${n} вызов(а/ов)`, received: `${mock.mock.calls.length}` };
    },
    toHaveBeenCalledWith: (...args) => {
      const mock = assertMock(actual, 'toHaveBeenCalledWith');
      return {
        pass: mock.mock.calls.some((call) => equals(call, args)),
        expected: `вызов с (${args.map(show).join(', ')})`,
        received: callsText(mock),
      };
    },
    toHaveBeenLastCalledWith: (...args) => {
      const mock = assertMock(actual, 'toHaveBeenLastCalledWith');
      const last = mock.mock.calls.at(-1);
      return {
        pass: !!last && equals(last, args),
        expected: `последний вызов с (${args.map(show).join(', ')})`,
        received: callsText(mock),
      };
    },
    toHaveBeenNthCalledWith: (n, ...args) => {
      const mock = assertMock(actual, 'toHaveBeenNthCalledWith');
      const call = mock.mock.calls[n - 1];
      return {
        pass: !!call && equals(call, args),
        expected: `вызов №${n} с (${args.map(show).join(', ')})`,
        received: callsText(mock),
      };
    },
    toHaveReturnedWith: (value) => {
      const mock = assertMock(actual, 'toHaveReturnedWith');
      return {
        pass: mock.mock.results.some((r) => r.type === 'return' && equals(r.value, value)),
        expected: `возврат ${show(value)}`,
        received: show(mock.mock.results.map((r) => r.value)),
      };
    },
  };
}

function report(name: string, negated: boolean, outcome: Outcome): void {
  if (outcome.pass !== negated) return;
  const lines = [`expect(…)${negated ? '.not' : ''}.${name}(…)`, ''];
  if (outcome.expected !== undefined) lines.push(`Ожидалось: ${negated ? 'НЕ ' : ''}${outcome.expected}`);
  if (outcome.received !== undefined) lines.push(`Получено:  ${outcome.received}`);
  if (outcome.hint && !negated) lines.push('', `Подсказка: ${outcome.hint}`);
  throw new AssertionError(lines.join('\n'));
}

function wrapSync(actual: unknown, negated: boolean, mode: 'value' | 'rejects' = 'value') {
  const matchers = createMatchers(actual, mode);
  const api: Record<string, (...args: unknown[]) => void> = {};
  for (const [name, fn] of Object.entries(matchers)) {
    api[name] = (...args) => report(name, negated, fn(...args));
  }
  return api;
}

function wrapAsync(promise: unknown, negated: boolean, kind: 'resolves' | 'rejects') {
  const names = Object.keys(createMatchers(undefined, 'value'));
  const api: Record<string, (...args: unknown[]) => Promise<void>> = {};
  for (const name of names) {
    api[name] = async (...args) => {
      if (!(promise instanceof Promise) && typeof (promise as any)?.then !== 'function') {
        throw new AssertionError(`.${kind}: ожидался промис, получено ${show(promise)}`);
      }
      let value: unknown;
      try {
        value = await promise;
      } catch (error) {
        if (kind === 'resolves') {
          throw new AssertionError(`.resolves: промис отклонён с ${show(error)}, а ожидалось выполнение`);
        }
        wrapSync(error, negated, 'rejects')[name](...args);
        return;
      }
      if (kind === 'rejects') {
        throw new AssertionError(`.rejects: промис выполнился со значением ${show(value)}, а ожидалось отклонение`);
      }
      wrapSync(value, negated)[name](...args);
    };
  }
  return api;
}

export function createExpect() {
  const expect = (actual: unknown) => {
    const api: any = wrapSync(actual, false);
    api.not = wrapSync(actual, true);
    api.resolves = wrapAsync(actual, false, 'resolves');
    api.rejects = wrapAsync(actual, false, 'rejects');
    api.resolves.not = wrapAsync(actual, true, 'resolves');
    api.rejects.not = wrapAsync(actual, true, 'rejects');
    return api;
  };
  expect.any = (ctor: any) => asymmetric(`Any<${ctor?.name}>`, (v) => matchesType(ctor, v));
  expect.anything = () => asymmetric('Anything', (v) => v !== null && v !== undefined);
  expect.stringContaining = (s: string) =>
    asymmetric(`StringContaining ${show(s)}`, (v) => typeof v === 'string' && v.includes(s));
  expect.stringMatching = (re: RegExp | string) =>
    asymmetric(`StringMatching ${re}`, (v) => typeof v === 'string' && new RegExp(re).test(v));
  expect.arrayContaining = (items: unknown[]) =>
    asymmetric(`ArrayContaining ${show(items)}`, (v) => Array.isArray(v) && items.every((i) => v.some((x) => equals(x, i))));
  expect.objectContaining = (obj: object) =>
    asymmetric(`ObjectContaining ${show(obj)}`, (v) => subsetEquals(v, obj));
  return expect;
}
