// Мок-функции в духе vi.fn / vi.spyOn (семантика Vitest 3+). Этот же код разбирается в модуле про моки.

/* eslint-disable @typescript-eslint/no-explicit-any */
type AnyFn = (...args: any[]) => any;

export interface MockResult {
  type: 'return' | 'throw';
  value: unknown;
}

export interface MockFn extends AnyFn {
  _isMockFunction: true;
  mock: {
    calls: unknown[][];
    results: MockResult[];
    contexts: unknown[];
    /** Глобальный порядковый номер каждого вызова — для «кто кого раньше». */
    invocationCallOrder: number[];
    readonly lastCall: unknown[] | undefined;
  };
  getMockName(): string;
  mockName(name: string): MockFn;
  getMockImplementation(): AnyFn | undefined;
  mockImplementation(fn: AnyFn): MockFn;
  mockImplementationOnce(fn: AnyFn): MockFn;
  mockReturnValue(value: unknown): MockFn;
  mockReturnValueOnce(value: unknown): MockFn;
  mockResolvedValue(value: unknown): MockFn;
  mockResolvedValueOnce(value: unknown): MockFn;
  mockRejectedValue(error: unknown): MockFn;
  mockRejectedValueOnce(error: unknown): MockFn;
  /** Стереть историю вызовов. Реализация остаётся. */
  mockClear(): MockFn;
  /** История + реализация возвращаются к исходной (той, что передали в vi.fn / оригинальному методу). */
  mockReset(): MockFn;
  /** Как mockReset, а шпион vi.spyOn ещё и возвращает объекту оригинальный метод. */
  mockRestore(): MockFn;
}

export function isMockFn(value: unknown): value is MockFn {
  return typeof value === 'function' && (value as Partial<MockFn>)._isMockFunction === true;
}

let callOrder = 0;

export function createMockFn(initial?: AnyFn): MockFn {
  let implementation: AnyFn | undefined = initial;
  const once: AnyFn[] = [];
  let name = 'vi.fn()';

  const mockFn = function (this: unknown, ...args: unknown[]) {
    mockFn.mock.calls.push(args);
    mockFn.mock.contexts.push(this);
    mockFn.mock.invocationCallOrder.push(++callOrder);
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
  mockFn.mock = {
    calls: [],
    results: [],
    contexts: [],
    invocationCallOrder: [],
    get lastCall() {
      return this.calls[this.calls.length - 1];
    },
  };
  mockFn.getMockName = () => name;
  mockFn.mockName = (n) => ((name = n), mockFn);
  mockFn.getMockImplementation = () => implementation;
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
    mockFn.mock.invocationCallOrder.length = 0;
    return mockFn;
  };
  mockFn.mockReset = () => {
    mockFn.mockClear();
    implementation = initial;
    once.length = 0;
    return mockFn;
  };
  mockFn.mockRestore = () => mockFn.mockReset();
  return mockFn;
}

/** vi.spyOn(obj, 'method') или vi.spyOn(obj, 'prop', 'get' | 'set'). */
export function spyOn(target: Record<string, any>, key: string, access?: 'get' | 'set'): MockFn {
  if (target === null || (typeof target !== 'object' && typeof target !== 'function')) {
    throw new TypeError(`vi.spyOn: первым аргументом нужен объект, получено ${String(target)}`);
  }
  // свойство может жить в прототипе (window.addEventListener, Storage.prototype.getItem)
  let owner: object | null = target;
  let descriptor: PropertyDescriptor | undefined;
  while (owner && !(descriptor = Object.getOwnPropertyDescriptor(owner, key))) owner = Object.getPrototypeOf(owner);
  if (!descriptor) throw new TypeError(`vi.spyOn: у объекта нет свойства «${key}»`);
  const ownDescriptor = Object.getOwnPropertyDescriptor(target, key);

  let original: AnyFn;
  if (access) {
    const accessor = descriptor[access];
    if (typeof accessor !== 'function') throw new TypeError(`vi.spyOn: у свойства «${key}» нет ${access}-аксессора`);
    original = accessor;
  } else {
    original = descriptor.value ?? descriptor.get?.call(target);
    if (typeof original !== 'function') {
      throw new TypeError(`vi.spyOn: свойство «${key}» не является функцией. Для геттера: vi.spyOn(obj, '${key}', 'get')`);
    }
  }

  const spy = createMockFn(function (this: unknown, ...args: unknown[]) {
    return original.apply(this, args);
  });
  spy.mockName(key);
  const reset = spy.mockReset;
  spy.mockRestore = () => {
    reset();
    if (ownDescriptor) Object.defineProperty(target, key, ownDescriptor);
    else delete target[key];
    return spy;
  };
  Object.defineProperty(target, key, {
    configurable: true,
    enumerable: descriptor.enumerable,
    ...(access
      ? { get: access === 'get' ? spy : descriptor.get, set: access === 'set' ? spy : descriptor.set }
      : { value: spy, writable: true }),
  });
  return spy;
}
