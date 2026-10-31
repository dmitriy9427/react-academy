// Мок-функции в духе vi.fn / vi.spyOn. Этот же код потом разбирается в модуле про моки.

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyFn = (...args: any[]) => any;

export interface MockResult {
  type: 'return' | 'throw';
  value: unknown;
}

export interface MockFn extends AnyFn {
  _isMockFunction: true;
  mock: { calls: unknown[][]; results: MockResult[]; contexts: unknown[] };
  getMockName(): string;
  mockName(name: string): MockFn;
  mockImplementation(fn: AnyFn): MockFn;
  mockImplementationOnce(fn: AnyFn): MockFn;
  mockReturnValue(value: unknown): MockFn;
  mockReturnValueOnce(value: unknown): MockFn;
  mockResolvedValue(value: unknown): MockFn;
  mockResolvedValueOnce(value: unknown): MockFn;
  mockRejectedValue(error: unknown): MockFn;
  mockRejectedValueOnce(error: unknown): MockFn;
  mockClear(): MockFn;
  mockReset(): MockFn;
  mockRestore(): MockFn;
}

export function isMockFn(value: unknown): value is MockFn {
  return typeof value === 'function' && (value as Partial<MockFn>)._isMockFunction === true;
}

export function createMockFn(initial?: AnyFn): MockFn {
  let implementation: AnyFn | undefined = initial;
  const once: AnyFn[] = [];
  let name = 'vi.fn()';

  const mockFn = function (this: unknown, ...args: unknown[]) {
    mockFn.mock.calls.push(args);
    mockFn.mock.contexts.push(this);
    const impl = once.length ? once.shift() : implementation;
    try {
      const value = impl ? impl.apply(this, args) : undefined;
      mockFn.mock.results.push({ type: 'return', value });
      return value;
    } catch (error) {
      mockFn.mock.results.push({ type: 'throw', value: error });
      throw error;
    }
  } as MockFn;

  mockFn._isMockFunction = true;
  mockFn.mock = { calls: [], results: [], contexts: [] };
  mockFn.getMockName = () => name;
  mockFn.mockName = (n) => ((name = n), mockFn);
  mockFn.mockImplementation = (fn) => ((implementation = fn), mockFn);
  mockFn.mockImplementationOnce = (fn) => (once.push(fn), mockFn);
  mockFn.mockReturnValue = (v) => mockFn.mockImplementation(() => v);
  mockFn.mockReturnValueOnce = (v) => mockFn.mockImplementationOnce(() => v);
  mockFn.mockResolvedValue = (v) => mockFn.mockImplementation(() => Promise.resolve(v));
  mockFn.mockResolvedValueOnce = (v) => mockFn.mockImplementationOnce(() => Promise.resolve(v));
  mockFn.mockRejectedValue = (e) => mockFn.mockImplementation(() => Promise.reject(e));
  mockFn.mockRejectedValueOnce = (e) => mockFn.mockImplementationOnce(() => Promise.reject(e));
  mockFn.mockClear = () => {
    mockFn.mock.calls.length = 0;
    mockFn.mock.results.length = 0;
    mockFn.mock.contexts.length = 0;
    return mockFn;
  };
  mockFn.mockReset = () => {
    mockFn.mockClear();
    implementation = undefined;
    once.length = 0;
    return mockFn;
  };
  mockFn.mockRestore = () => mockFn.mockReset();
  return mockFn;
}

export function spyOn(target: Record<string, any>, key: string): MockFn {
  const original = target[key];
  if (typeof original !== 'function') {
    throw new TypeError(`vi.spyOn: свойство «${key}» не является функцией`);
  }
  const spy = createMockFn(function (this: unknown, ...args: unknown[]) {
    return original.apply(this, args);
  });
  spy.mockName(key);
  const reset = spy.mockReset;
  spy.mockReset = () => {
    reset();
    spy.mockImplementation(function (this: unknown, ...args: unknown[]) {
      return original.apply(this, args);
    });
    return spy;
  };
  spy.mockRestore = () => {
    reset();
    target[key] = original;
    return spy;
  };
  target[key] = spy;
  return spy;
}
