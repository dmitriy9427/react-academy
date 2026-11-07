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

// ---------- сериализация снапшотов (упрощённый pretty-format, как в Vitest) ----------

export function serialize(value: unknown, indent = '', seen = new Set<object>()): string {
  const inner = indent + '  ';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'bigint') return `${value}n`;
  if (typeof value === 'symbol' || typeof value === 'number' || typeof value === 'boolean' || value == null) {
    return Object.is(value, -0) ? '-0' : String(value);
  }
  if (typeof value === 'function') return `[Function ${value.name || 'anonymous'}]`;
  const obj = value as object;
  if (isAsymmetric(obj)) return obj[ASYMMETRIC]();
  if (typeof (obj as Element).outerHTML === 'string') return (obj as Element).outerHTML;
  if (seen.has(obj)) return '[Circular]';
  if (obj instanceof Date) return obj.toISOString();
  if (obj instanceof RegExp) return String(obj);
  if (obj instanceof Error) return `[${obj.name}: ${obj.message}]`;
  seen.add(obj);
  try {
    const block = (open: string, items: string[], close: string) =>
      items.length ? `${open}\n${items.map((i) => `${inner}${i},\n`).join('')}${indent}${close}` : `${open}${close}`;
    if (Array.isArray(obj)) return block('[', obj.map((v) => serialize(v, inner, seen)), ']');
    if (obj instanceof Map) {
      return block('Map {', [...obj].map(([k, v]) => `${serialize(k, inner, seen)} => ${serialize(v, inner, seen)}`), '}');
    }
    if (obj instanceof Set) return block('Set {', [...obj].map((v) => serialize(v, inner, seen)), '}');
    const proto = Object.getPrototypeOf(obj);
    const name = proto === null ? 'Object' : proto === Object.prototype ? 'Object' : (proto.constructor?.name ?? 'Object');
    const keys = Object.keys(obj).sort();
    const items = keys.map((k) => `${JSON.stringify(k)}: ${serialize((obj as any)[k], inner, seen)}`);
    return block(`${name === 'Object' ? '' : `${name} `}{`, items, '}');
  } finally {
    seen.delete(obj);
  }
}

/** Убрать общий отступ и крайние пустые строки — как Vitest делает с inline-снапшотами. */
function dedent(text: string): string {
  const lines = text.replace(/^\n/, '').replace(/\n\s*$/, '').split('\n');
  const pad = Math.min(...lines.filter((l) => l.trim()).map((l) => l.match(/^ */)![0].length));
  return lines.map((l) => l.slice(Number.isFinite(pad) ? pad : 0)).join('\n');
}

// ---------- DOM (как в @testing-library/jest-dom) ----------

interface DomNode {
  nodeType: number;
  isConnected?: boolean;
  textContent: string | null;
  ownerDocument?: { activeElement: unknown; defaultView?: { getComputedStyle(el: unknown): { display: string; visibility: string; opacity: string } } };
  parentElement?: DomNode | null;
  hasAttribute?(name: string): boolean;
  getAttribute?(name: string): string | null;
  outerHTML?: string;
  [key: string]: any;
}

function assertElement(received: unknown, matcher: string): DomNode {
  const el = received as DomNode | null;
  if (!el || typeof el !== 'object' || el.nodeType !== 1) {
    throw new AssertionError(`${matcher}: ожидался DOM-элемент, получено ${show(received)}. Найди его через screen.getBy…`);
  }
  return el;
}

const shortHtml = (el: DomNode) => {
  const html = el.outerHTML ?? '';
  return html.length > 120 ? `${html.slice(0, 117)}…` : html;
};

function isVisible(el: DomNode | null | undefined): boolean {
  for (let node = el; node; node = node.parentElement) {
    if (node.hasAttribute?.('hidden')) return false;
    const style = node.ownerDocument?.defaultView?.getComputedStyle(node);
    if (style && (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0')) return false;
  }
  return !!el?.isConnected;
}

const normalizeText = (text: string | null) => (text ?? '').replace(/\s+/g, ' ').trim();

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
      pass: typeof actual === 'number' && Math.abs(actual - n) < 10 ** -digits / 2,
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
    toHaveBeenCalledOnce: () => {
      const mock = assertMock(actual, 'toHaveBeenCalledOnce');
      return { pass: mock.mock.calls.length === 1, expected: 'ровно один вызов', received: callsText(mock) };
    },
    toHaveBeenCalledBefore: (other) => {
      const mock = assertMock(actual, 'toHaveBeenCalledBefore');
      const next = assertMock(other, 'toHaveBeenCalledBefore');
      const a = mock.mock.invocationCallOrder[0];
      const b = next.mock.invocationCallOrder[0];
      return {
        pass: a !== undefined && (b === undefined || a < b),
        expected: `первый вызов ${mock.getMockName()} раньше первого вызова ${next.getMockName()}`,
        received: `порядок вызовов: ${a ?? '—'} и ${b ?? '—'}`,
      };
    },
    toHaveReturned: () => {
      const mock = assertMock(actual, 'toHaveReturned');
      return { pass: mock.mock.results.some((r) => r.type === 'return'), expected: 'хотя бы один возврат без исключения', received: show(mock.mock.results) };
    },
    toHaveReturnedTimes: (n) => {
      const mock = assertMock(actual, 'toHaveReturnedTimes');
      const count = mock.mock.results.filter((r) => r.type === 'return').length;
      return { pass: count === n, expected: `${n} возврат(ов)`, received: String(count) };
    },
    toSatisfy: (predicate) => ({ pass: !!predicate(actual), expected: 'значение, удовлетворяющее предикату', received: show(actual) }),
    toMatchInlineSnapshot: (snapshot?: string) => {
      const received = serialize(actual);
      if (snapshot === undefined) {
        return {
          pass: false,
          expected: 'inline-снапшот',
          received,
          hint: 'В настоящем Vitest снапшот записался бы в код сам. Здесь скопируй вывод выше в toMatchInlineSnapshot(`…`).',
        };
      }
      return { pass: dedent(snapshot) === received, expected: dedent(snapshot), received, hint: 'Если изменение намеренное — обнови снапшот (vitest -u).' };
    },
    // --- DOM-матчеры jest-dom ---
    toBeInTheDocument: () => {
      if (actual === null || actual === undefined) {
        return { pass: false, expected: 'элемент в документе', received: show(actual), hint: 'queryBy… вернул null: элемента нет.' };
      }
      const el = assertElement(actual, 'toBeInTheDocument');
      return { pass: !!el.isConnected, expected: 'элемент в документе', received: el.isConnected ? shortHtml(el) : 'элемент отсоединён от документа' };
    },
    toBeVisible: () => {
      const el = assertElement(actual, 'toBeVisible');
      return { pass: isVisible(el), expected: 'видимый элемент', received: shortHtml(el) };
    },
    toHaveTextContent: (text: string | RegExp) => {
      const el = assertElement(actual, 'toHaveTextContent');
      const content = normalizeText(el.textContent);
      return {
        pass: typeof text === 'string' ? content.includes(text) : text.test(content),
        expected: `текст ${typeof text === 'string' ? show(text) : text}`,
        received: show(content),
      };
    },
    toBeDisabled: () => {
      const el = assertElement(actual, 'toBeDisabled');
      return { pass: !!el.disabled || el.getAttribute?.('aria-disabled') === 'true', expected: 'disabled', received: shortHtml(el) };
    },
    toBeEnabled: () => {
      const el = assertElement(actual, 'toBeEnabled');
      return { pass: !el.disabled && el.getAttribute?.('aria-disabled') !== 'true', expected: 'активный элемент', received: shortHtml(el) };
    },
    toBeChecked: () => {
      const el = assertElement(actual, 'toBeChecked');
      const checked = 'checked' in el ? !!el.checked : el.getAttribute?.('aria-checked') === 'true';
      return { pass: checked, expected: 'отмеченный элемент', received: shortHtml(el) };
    },
    toHaveValue: (value) => {
      const el = assertElement(actual, 'toHaveValue');
      const current = el.type === 'number' ? (el.value === '' ? null : Number(el.value)) : el.value;
      return { pass: equals(current, value), expected: show(value), received: show(current) };
    },
    toHaveAttribute: (name: string, ...value: unknown[]) => {
      const el = assertElement(actual, 'toHaveAttribute');
      const has = !!el.hasAttribute?.(name);
      const current = el.getAttribute?.(name);
      return {
        pass: has && (value.length === 0 || equals(current, value[0])),
        expected: value.length ? `${name}=${show(value[0])}` : `атрибут ${name}`,
        received: has ? `${name}=${show(current)}` : 'атрибута нет',
      };
    },
    toHaveClass: (...names: string[]) => {
      const el = assertElement(actual, 'toHaveClass');
      const list = String(el.className ?? '').split(/\s+/);
      return { pass: names.every((n) => list.includes(n)), expected: `классы ${names.join(' ')}`, received: show(el.className) };
    },
    toHaveFocus: () => {
      const el = assertElement(actual, 'toHaveFocus');
      return { pass: el.ownerDocument?.activeElement === el, expected: 'элемент в фокусе', received: 'фокус на другом элементе' };
    },
    toBeEmptyDOMElement: () => {
      const el = assertElement(actual, 'toBeEmptyDOMElement');
      return { pass: el.childNodes?.length === 0, expected: 'пустой элемент', received: shortHtml(el) };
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

interface AssertState {
  count: number;
}

function report(name: string, negated: boolean, outcome: Outcome, state?: AssertState): void {
  if (state) state.count++;
  if (outcome.pass !== negated) return;
  const lines = [`expect(…)${negated ? '.not' : ''}.${name}(…)`, ''];
  if (outcome.expected !== undefined) lines.push(`Ожидалось: ${negated ? 'НЕ ' : ''}${outcome.expected}`);
  if (outcome.received !== undefined) lines.push(`Получено:  ${outcome.received}`);
  if (outcome.hint && !negated) lines.push('', `Подсказка: ${outcome.hint}`);
  throw new AssertionError(lines.join('\n'));
}

function wrapSync(actual: unknown, negated: boolean, mode: 'value' | 'rejects' = 'value', state?: AssertState) {
  const matchers = createMatchers(actual, mode);
  const api: Record<string, (...args: unknown[]) => void> = {};
  for (const [name, fn] of Object.entries(matchers)) {
    api[name] = (...args) => report(name, negated, fn(...args), state);
  }
  return api;
}

function wrapAsync(promise: unknown, negated: boolean, kind: 'resolves' | 'rejects', state: AssertState) {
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
        wrapSync(error, negated, 'rejects', state)[name](...args);
        return;
      }
      if (kind === 'rejects') {
        throw new AssertionError(`.rejects: промис выполнился со значением ${show(value)}, а ожидалось отклонение`);
      }
      wrapSync(value, negated, 'value', state)[name](...args);
    };
  }
  return api;
}

export function createExpect() {
  const state: AssertState = { count: 0 };
  let expectedCount: number | null = null;
  let needsAny = false;
  const expect = (actual: unknown) => {
    const api: any = wrapSync(actual, false, 'value', state);
    api.not = wrapSync(actual, true, 'value', state);
    api.resolves = wrapAsync(actual, false, 'resolves', state);
    api.rejects = wrapAsync(actual, false, 'rejects', state);
    api.resolves.not = wrapAsync(actual, true, 'resolves', state);
    api.rejects.not = wrapAsync(actual, true, 'rejects', state);
    return api;
  };
  /** Сколько проверок обязано выполниться в тесте — ловит забытые await и непройденные catch-ветки. */
  expect.assertions = (n: number) => {
    expectedCount = n;
  };
  expect.hasAssertions = () => {
    needsAny = true;
  };
  expect.resetAssertions = () => {
    state.count = 0;
    expectedCount = null;
    needsAny = false;
  };
  expect.verifyAssertions = () => {
    if (expectedCount !== null && state.count !== expectedCount) {
      throw new AssertionError(`expect.assertions(${expectedCount}): выполнено проверок — ${state.count}`);
    }
    if (needsAny && state.count === 0) throw new AssertionError('expect.hasAssertions(): в тесте не выполнилось ни одной проверки');
  };
  expect.any = (ctor: any) => asymmetric(`Any<${ctor?.name}>`, (v) => matchesType(ctor, v));
  expect.closeTo = (n: number, digits = 2) =>
    asymmetric(`NumberCloseTo ${n} (${digits} знака)`, (v) => typeof v === 'number' && Math.abs(v - n) < 10 ** -digits / 2);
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
