// Ядро песочницы: выполняет код пользователя и тесты. Не зависит от DOM —
// работает и в Web Worker (в приложении), и в Node (в тестах контента).

import { Clock, RealDate, createClockDate, realClearTimeout, realSetTimeout, sleepReal } from './clock';
import { AssertionError, createExpect } from './expect';
import { formatArgs, inspect } from './inspect';
import { createMockFn, spyOn } from './mock';

export type LogLevel = 'log' | 'info' | 'warn' | 'error';

export interface LogEntry {
  level: LogLevel;
  text: string;
}

export interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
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
}

interface TestCase {
  name: string;
  fn: Hook;
  suite: Suite;
  mode: 'run' | 'skip' | 'only';
}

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

  const root: Suite = { name: '', parent: null, before: [], after: [] };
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
  const it = Object.assign(register('run'), { skip: register('skip'), only: register('only') });
  const describe = Object.assign(
    (name: string, fn: () => void) => {
      const suite: Suite = { name, parent: current, before: [], after: [] };
      current = suite;
      try {
        fn();
      } finally {
        current = suite.parent ?? root;
      }
    },
    { skip: () => {} },
  );

  const vi = {
    fn: createMockFn,
    spyOn,
    useFakeTimers: () => clock.useFake(),
    useRealTimers: () => clock.useReal(),
    advanceTimersByTime: (ms: number) => clock.advance(ms),
    advanceTimersByTimeAsync: (ms: number) => clock.advanceAsync(ms),
    runAllTimers: () => clock.runAll(),
    runOnlyPendingTimers: () => clock.runOnlyPending(),
    getTimerCount: () => clock.pendingFake,
    setSystemTime: (t: number | Date) => clock.setSystemTime(t),
  };

  const globals = {
    ...extraGlobals,
    ...createGlobals(clock, logs),
    describe,
    it,
    test: it,
    expect: createExpect(),
    vi,
    beforeEach: (fn: Hook) => current.before.push(fn),
    afterEach: (fn: Hook) => current.after.push(fn),
  };

  try {
    const fn = compile(Object.keys(globals), `${code}\n;\n${tests}`);
    await fn(...Object.values(globals));
  } catch (e) {
    activeLogs = null;
    clock.clearAll();
    return {
      logs,
      error: formatError(e),
      tests: [{ name: 'Код выполняется без ошибок', passed: false, error: formatError(e) }],
      durationMs: RealDate.now() - started,
    };
  }

  const hasOnly = cases.some((c) => c.mode === 'only');
  const results: TestResult[] = [];
  for (const test of cases) {
    if (test.mode === 'skip' || (hasOnly && test.mode !== 'only')) continue;
    const chain: Suite[] = [];
    for (let s: Suite | null = test.suite; s; s = s.parent) chain.unshift(s);
    try {
      await withTimeout(
        (async () => {
          for (const s of chain) for (const h of s.before) await h();
          try {
            await test.fn();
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
  }

  clock.clearAll();
  activeLogs = null;
  return { logs, tests: results, durationMs: RealDate.now() - started };
}
