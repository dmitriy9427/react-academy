// Ядро песочницы: выполняет код пользователя и тесты. Не зависит от DOM —
// работает и в Web Worker (в приложении), и в Node (в тестах контента).

import { Clock, RealDate, createClockDate, realClearTimeout, realSetTimeout, sleepReal } from './clock';
import { AssertionError, createExpect } from './expect';
import { formatArgs, inspect } from './inspect';
import { createMockFn, isMockFn, spyOn, type MockFn } from './mock';

export type LogLevel = 'log' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  text: string;
}

export interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
  /** it.todo — запланированный, но не написанный тест. */
  todo?: boolean;
}

export interface RunResult {
  logs: LogEntry[];
  /** Ошибка, из-за которой код не выполнился (синтаксис, исключение на верхнем уровне). */
  error?: string;
  tests?: TestResult[];
  durationMs: number;
  timedOut?: boolean;
}

export interface RunOptions {
  /** Сколько ждать завершения таймеров после выполнения кода. */
  maxWaitMs?: number;
  /** Дополнительные «глобальные» имена для кода: require, exports, render, screen… */
  extraGlobals?: Record<string, unknown>;
  /** Живой поток логов — для превью, где компонент продолжает работать после запуска. */
  onLog?: (entry: LogEntry) => void;
}

export interface TestOptions {
  testTimeoutMs?: number;
  extraGlobals?: Record<string, unknown>;
  /** Выполняется после каждого теста (например, cleanup из Testing Library). */
  afterEachTest?: () => unknown;
}

type AnyAsyncFn = (...args: unknown[]) => Promise<unknown>;
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor as new (...src: string[]) => AnyAsyncFn;

export function formatError(error: unknown): string {
  if (error instanceof AssertionError) return error.message;
  if (error instanceof Error) return `${error.name}: ${error.message}`;
  return `Uncaught ${inspect(error)}`;
}

/** Куда складывать ошибки, которые всплыли вне нашего контроля (unhandledrejection в воркере). */
let activeLogs: LogEntry[] | null = null;
export function reportUnhandled(reason: unknown): void {
  activeLogs?.push({ level: 'error', text: `Uncaught (in promise) ${formatError(reason)}` });
}

function createConsole(logs: LogEntry[], onLog?: (entry: LogEntry) => void) {
  const push = (level: LogLevel) => (...args: unknown[]) => {
    const entry = { level, text: formatArgs(args) };
    logs.push(entry);
    onLog?.(entry);
  };
  return {
    log: push('log'),
    info: push('info'),
    debug: push('log'),
    warn: push('warn'),
    error: push('error'),
    dir: push('log'),
    table: push('log'),
  };
}

function createGlobals(clock: Clock, logs: LogEntry[], onLog?: (entry: LogEntry) => void) {
  return {
    console: createConsole(logs, onLog),
    setTimeout: (fn: unknown, ms?: unknown, ...args: unknown[]) => clock.schedule(fn, ms, args, false),
    setInterval: (fn: unknown, ms?: unknown, ...args: unknown[]) => clock.schedule(fn, ms, args, true),
    clearTimeout: (id: unknown) => clock.clear(id),
    clearInterval: (id: unknown) => clock.clear(id),
    Date: createClockDate(clock),
  };
}

function compile(names: string[], source: string): AnyAsyncFn {
  return new AsyncFunction(...names, `"use strict";\n${source}`);
}

/** Выполнить код как в песочнице «Запустить»: собрать вывод консоли, дождаться таймеров. */
export async function runCode(code: string, options: RunOptions = {}): Promise<RunResult> {
  const { maxWaitMs = 3000, extraGlobals = {}, onLog } = options;
  const started = RealDate.now();
  const logs: LogEntry[] = [];
  activeLogs = logs;
  const clock = new Clock((e) => {
    const entry: LogEntry = { level: 'error', text: `Uncaught ${formatError(e)}` };
    logs.push(entry);
    onLog?.(entry);
  });
  const globals = { ...extraGlobals, ...createGlobals(clock, logs, onLog) };
  let error: string | undefined;

  try {
    const fn = compile(Object.keys(globals), code);
    await fn(...Object.values(globals));
  } catch (e) {
    error = formatError(e);
    logs.push({ level: 'error', text: `Uncaught ${error}` });
  }

  // maxWaitMs = 0 — режим превью: код (компонент) продолжает жить, таймеры не трогаем
  if (maxWaitMs === 0) {
    activeLogs = null;
    return { logs, error, durationMs: RealDate.now() - started };
  }

  const deadline = started + maxWaitMs;
  await sleepReal(0);
  while (clock.pendingReal > 0 && RealDate.now() < deadline) await sleepReal(5);
  await sleepReal(0);

  let timedOut = false;
  if (clock.pendingReal > 0) {
    timedOut = true;
    logs.push({
      level: 'warn',
      text: `Выполнение остановлено через ${maxWaitMs / 1000} с: остались активные таймеры (не очищен setInterval?)`,
    });
  }
  clock.clearAll();
  activeLogs = null;
  return { logs, error, durationMs: RealDate.now() - started, timedOut };
}

// ---------- тесты ----------

type Hook = () => unknown;

interface Suite {
  name: string;
  parent: Suite | null;
  before: Hook[];
  after: Hook[];
  beforeAll: Hook[];
  afterAll: Hook[];
}

interface TestCase {
  name: string;
  fn: Hook;
  suite: Suite;
  mode: 'run' | 'skip' | 'only' | 'todo';
}

type EachRow = unknown[] | Record<string, unknown> | unknown;

/** Имя для test.each: %s %d %i %o %j %# и $поле. */
function formatEachName(template: string, row: EachRow, index: number): string {
  const args = Array.isArray(row) ? [...row] : [row];
  let name = template.replace(/%([sdiofjp#%])/g, (match, flag: string) => {
    if (flag === '%') return '%';
    if (flag === '#') return String(index);
    if (!args.length) return match;
    const value = args.shift();
    if (flag === 'd' || flag === 'i') return String(flag === 'i' ? Math.trunc(Number(value)) : Number(value));
    if (flag === 's') return typeof value === 'string' ? value : inspect(value);
    return inspect(value);
  });
  if (row && typeof row === 'object' && !Array.isArray(row)) {
    name = name.replace(/\$([\w.]+)/g, (match, path: string) => {
      let value: unknown = row;
      for (const part of path.split('.')) value = (value as Record<string, unknown> | undefined)?.[part];
      return value === undefined ? match : typeof value === 'string' ? value : inspect(value);
    });
  }
  return name;
}

const eachArgs = (row: EachRow) => (Array.isArray(row) ? row : [row]);

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let handle: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    handle = realSetTimeout(
      () =>
        reject(
          new Error(
            `Тест не завершился за ${ms} мс. Возможно, промис никогда не выполняется, ` +
              'или код ждёт таймер, а включены фейковые таймеры.',
          ),
        ),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => realClearTimeout(handle));
}

/** Выполнить решение и тесты к нему. Тесты пишутся в стиле Vitest: describe / it / expect / vi. */
export async function runTests(code: string, tests: string, options: TestOptions = {}): Promise<RunResult> {
  const { testTimeoutMs = 2000, extraGlobals = {}, afterEachTest } = options;
  const started = RealDate.now();
  const logs: LogEntry[] = [];
  activeLogs = logs;
  const clock = new Clock((e) => logs.push({ level: 'error', text: `Uncaught ${formatError(e)}` }));

  const root: Suite = { name: '', parent: null, before: [], after: [], beforeAll: [], afterAll: [] };
  let current = root;
  const cases: TestCase[] = [];

  const fullName = (suite: Suite, name: string) => {
    const parts = [name];
    for (let s: Suite | null = suite; s && s !== root; s = s.parent) parts.unshift(s.name);
    return parts.join(' › ');
  };
  const register = (mode: TestCase['mode']) => (name: string, fn: Hook) => {
    cases.push({ name: fullName(current, name), fn, suite: current, mode });
  };
  const each =
    (mode: TestCase['mode']) =>
    (table: EachRow[]) =>
    (name: string, fn: (...args: unknown[]) => unknown) =>
      table.forEach((row, i) => register(mode)(formatEachName(name, row, i), () => fn(...eachArgs(row))));
  const it = Object.assign(register('run'), {
    skip: register('skip'),
    only: register('only'),
    todo: (name: string) => register('todo')(name, () => {}),
    each: each('run'),
  });
  const addSuite = (name: string, fn: () => void, skip = false) => {
    const suite: Suite = { name, parent: current, before: [], after: [], beforeAll: [], afterAll: [] };
    current = suite;
    const before = cases.length;
    try {
      fn();
    } finally {
      current = suite.parent ?? root;
    }
    if (skip) for (const c of cases.slice(before)) c.mode = 'skip';
  };
  const describe = Object.assign((name: string, fn: () => void) => addSuite(name, fn), {
    skip: (name: string, fn: () => void) => addSuite(name, fn, true),
    each: (table: EachRow[]) => (name: string, fn: (...args: unknown[]) => void) =>
      table.forEach((row, i) => addSuite(formatEachName(name, row, i), () => fn(...eachArgs(row)))),
  });

  // Все моки этого запуска — для vi.clearAllMocks / resetAllMocks / restoreAllMocks
  const mocks: MockFn[] = [];
  const spies: MockFn[] = [];
  const stubs: { key: string; had: boolean; value: unknown }[] = [];
  const g = globalThis as Record<string, unknown>;
  const unstubAll = () => {
    for (const { key, had, value } of stubs.reverse()) {
      if (had) g[key] = value;
      else delete g[key];
    }
    stubs.length = 0;
  };

  const vi = {
    fn: (impl?: (...args: never[]) => unknown) => {
      const mock = createMockFn(impl as never);
      mocks.push(mock);
      return mock;
    },
    spyOn: (target: Record<string, unknown>, key: string, access?: 'get' | 'set') => {
      const spy = spyOn(target, key, access);
      mocks.push(spy);
      spies.push(spy);
      return spy;
    },
    isMockFunction: isMockFn,
    mocked: <T,>(value: T) => value,
    clearAllMocks: () => mocks.forEach((m) => m.mockClear()),
    resetAllMocks: () => mocks.forEach((m) => m.mockReset()),
    restoreAllMocks: () => spies.splice(0).forEach((m) => m.mockRestore()),
    stubGlobal: (key: string, value: unknown) => {
      stubs.push({ key, had: key in g, value: g[key] });
      g[key] = value;
    },
    unstubAllGlobals: unstubAll,
    useFakeTimers: () => clock.useFake(),
    useRealTimers: () => clock.useReal(),
    isFakeTimers: () => clock.fake,
    advanceTimersByTime: (ms: number) => clock.advance(ms),
    advanceTimersByTimeAsync: (ms: number) => clock.advanceAsync(ms),
    advanceTimersToNextTimer: () => clock.advanceToNext(),
    runAllTimers: () => clock.runAll(),
    runAllTimersAsync: () => clock.runAllAsync(),
    runOnlyPendingTimers: () => clock.runOnlyPending(),
    getTimerCount: () => clock.pendingFake,
    clearAllTimers: () => clock.clearFake(),
    setSystemTime: (t: number | Date) => clock.setSystemTime(t),
    getRealSystemTime: () => RealDate.now(),
    /** Повторять колбэк, пока он не перестанет бросать (реальное время). */
    waitFor: async <T,>(callback: () => T | Promise<T>, options: number | { timeout?: number; interval?: number } = {}) => {
      const { timeout = 1000, interval = 50 } = typeof options === 'number' ? { timeout: options } : options;
      const deadline = RealDate.now() + timeout;
      for (;;) {
        try {
          return await callback();
        } catch (error) {
          if (RealDate.now() >= deadline) throw error;
          await sleepReal(interval);
        }
      }
    },
  };

  const expect = createExpect();
  const globals = {
    ...extraGlobals,
    ...createGlobals(clock, logs),
    describe,
    it,
    test: it,
    expect,
    vi,
    beforeEach: (fn: Hook) => current.before.push(fn),
    afterEach: (fn: Hook) => current.after.push(fn),
    beforeAll: (fn: Hook) => current.beforeAll.push(fn),
    afterAll: (fn: Hook) => current.afterAll.push(fn),
  };

  try {
    const fn = compile(Object.keys(globals), `${code}\n;\n${tests}`);
    await fn(...Object.values(globals));
  } catch (e) {
    activeLogs = null;
    clock.clearAll();
    unstubAll();
    for (const spy of spies) spy.mockRestore();
    return {
      logs,
      error: formatError(e),
      tests: [{ name: 'Код выполняется без ошибок', passed: false, error: formatError(e) }],
      durationMs: RealDate.now() - started,
    };
  }

  const hasOnly = cases.some((c) => c.mode === 'only');
  const runnable = cases.filter((c) => c.mode !== 'skip' && c.mode !== 'todo' && (!hasOnly || c.mode === 'only'));
  const chainOf = (test: TestCase) => {
    const chain: Suite[] = [];
    for (let s: Suite | null = test.suite; s; s = s.parent) chain.unshift(s);
    return chain;
  };
  // последний тест каждого describe — после него выполняется afterAll
  const lastIndex = new Map<Suite, number>();
  runnable.forEach((test, i) => chainOf(test).forEach((s) => lastIndex.set(s, i)));
  const started_ = new Set<Suite>();
  const failedSetup = new Map<Suite, unknown>();

  const results: TestResult[] = [];
  for (const [index, test] of runnable.entries()) {
    const chain = chainOf(test);
    expect.resetAssertions();
    try {
      await withTimeout(
        (async () => {
          for (const s of chain) {
            if (failedSetup.has(s)) throw failedSetup.get(s);
            if (started_.has(s)) continue;
            started_.add(s);
            try {
              for (const h of s.beforeAll) await h();
            } catch (e) {
              failedSetup.set(s, e);
              throw e;
            }
          }
          try {
            for (const s of chain) for (const h of s.before) await h();
            await test.fn();
            expect.verifyAssertions();
          } finally {
            for (const s of [...chain].reverse()) for (const h of s.after) await h();
            await afterEachTest?.();
          }
        })(),
        testTimeoutMs,
      );
      results.push({ name: test.name, passed: true });
    } catch (e) {
      results.push({ name: test.name, passed: false, error: formatError(e) });
    } finally {
      clock.useReal();
    }
    for (const s of [...chain].reverse()) {
      if (lastIndex.get(s) !== index || !started_.has(s)) continue;
      try {
        for (const h of s.afterAll) await h();
      } catch (e) {
        results.push({ name: `afterAll${s.name ? ` (${s.name})` : ''}`, passed: false, error: formatError(e) });
      }
    }
  }
  for (const test of cases) if (test.mode === 'todo') results.push({ name: test.name, passed: true, todo: true });

  unstubAll();
  for (const spy of spies) spy.mockRestore();
  clock.clearAll();
  activeLogs = null;
  return { logs, tests: results, durationMs: RealDate.now() - started };
}
