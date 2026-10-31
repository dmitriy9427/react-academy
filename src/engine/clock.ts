// Таймеры песочницы. Пользовательский код получает наши setTimeout/setInterval:
// так мы знаем, когда код «закончил работу», и умеем подменять время (фейковые таймеры).

/* eslint-disable @typescript-eslint/no-explicit-any */
type Callback = (...args: any[]) => unknown;

interface FakeTimer {
  id: number;
  at: number;
  fn: Callback;
  args: unknown[];
  interval: number | null;
}

export const realSetTimeout = globalThis.setTimeout.bind(globalThis);
export const realClearTimeout = globalThis.clearTimeout.bind(globalThis);
export const RealDate = Date;

export const sleepReal = (ms: number) => new Promise<void>((resolve) => realSetTimeout(resolve, ms));

const LOOP_LIMIT = 10_000;

export class Clock {
  fake = false;
  now = 0;
  private nextId = 1;
  private fakeTimers = new Map<number, FakeTimer>();
  private realTimers = new Map<number, ReturnType<typeof setTimeout>>();
  private onError: (error: unknown) => void;

  constructor(onError: (error: unknown) => void) {
    this.onError = onError;
  }

  get pendingReal(): number {
    return this.realTimers.size;
  }

  get pendingFake(): number {
    return this.fakeTimers.size;
  }

  schedule(fn: unknown, ms: unknown, args: unknown[], repeat: boolean): number {
    if (typeof fn !== 'function') throw new TypeError('Первым аргументом таймера должна быть функция');
    const id = this.nextId++;
    const delay = Math.max(0, Number(ms) || 0);
    const callback = fn as Callback;

    if (this.fake) {
      this.fakeTimers.set(id, {
        id,
        at: this.now + delay,
        fn: callback,
        args,
        interval: repeat ? Math.max(1, delay) : null,
      });
      return id;
    }

    const tick = () => {
      if (repeat) this.realTimers.set(id, realSetTimeout(tick, delay));
      else this.realTimers.delete(id);
      this.invoke(callback, args);
    };
    this.realTimers.set(id, realSetTimeout(tick, delay));
    return id;
  }

  clear(id: unknown): void {
    const key = Number(id);
    this.fakeTimers.delete(key);
    const handle = this.realTimers.get(key);
    if (handle !== undefined) {
      realClearTimeout(handle);
      this.realTimers.delete(key);
    }
  }

  clearAll(): void {
    for (const handle of this.realTimers.values()) realClearTimeout(handle);
    this.realTimers.clear();
    this.fakeTimers.clear();
  }

  useFake(): void {
    this.fake = true;
    this.now = RealDate.now();
  }

  useReal(): void {
    this.fake = false;
    this.fakeTimers.clear();
  }

  setSystemTime(time: number | Date): void {
    this.now = typeof time === 'number' ? time : time.getTime();
  }

  private invoke(fn: Callback, args: unknown[]): void {
    try {
      fn(...args);
    } catch (error) {
      this.onError(error);
    }
  }

  private next(limit: number): FakeTimer | undefined {
    let best: FakeTimer | undefined;
    for (const t of this.fakeTimers.values()) {
      if (t.at > limit) continue;
      if (!best || t.at < best.at || (t.at === best.at && t.id < best.id)) best = t;
    }
    return best;
  }

  private fire(timer: FakeTimer): void {
    this.now = Math.max(this.now, timer.at);
    if (timer.interval === null) this.fakeTimers.delete(timer.id);
    else timer.at += timer.interval;
    this.invoke(timer.fn, timer.args);
  }

  private assertFake(method: string): void {
    if (!this.fake) throw new Error(`${method}: сначала включи фейковые таймеры через vi.useFakeTimers()`);
  }

  advance(ms: number): void {
    this.assertFake('vi.advanceTimersByTime');
    const target = this.now + ms;
    for (let i = 0; i < LOOP_LIMIT; i++) {
      const timer = this.next(target);
      if (!timer) break;
      this.fire(timer);
    }
    this.now = target;
  }

  async advanceAsync(ms: number): Promise<void> {
    this.assertFake('vi.advanceTimersByTimeAsync');
    const target = this.now + ms;
    await sleepReal(0);
    for (let i = 0; i < LOOP_LIMIT; i++) {
      const timer = this.next(target);
      if (!timer) break;
      this.fire(timer);
      await sleepReal(0);
    }
    this.now = target;
  }

  runAll(): void {
    this.assertFake('vi.runAllTimers');
    for (let i = 0; i < LOOP_LIMIT; i++) {
      const timer = this.next(Infinity);
      if (!timer) return;
      this.fire(timer);
    }
    throw new Error(`vi.runAllTimers: выполнено ${LOOP_LIMIT} таймеров, похоже на бесконечный setInterval`);
  }

  async runAllAsync(): Promise<void> {
    this.assertFake('vi.runAllTimersAsync');
    await sleepReal(0);
    for (let i = 0; i < LOOP_LIMIT; i++) {
      const timer = this.next(Infinity);
      if (!timer) return;
      this.fire(timer);
      await sleepReal(0);
    }
    throw new Error(`vi.runAllTimersAsync: выполнено ${LOOP_LIMIT} таймеров, похоже на бесконечный setInterval`);
  }

  advanceToNext(): void {
    this.assertFake('vi.advanceTimersToNextTimer');
    const timer = this.next(Infinity);
    if (timer) this.fire(timer);
  }

  clearFake(): void {
    this.fakeTimers.clear();
  }

  runOnlyPending(): void {
    this.assertFake('vi.runOnlyPendingTimers');
    const pending = [...this.fakeTimers.values()].sort((a, b) => a.at - b.at || a.id - b.id);
    for (const t of pending) if (this.fakeTimers.has(t.id)) this.fire(t);
  }
}

/** Date, который видит пользовательский код: при фейковых таймерах «сейчас» берётся из Clock. */
export function createClockDate(clock: Clock): DateConstructor {
  class ClockDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0 && clock.fake) super(clock.now);
      else super(...(args as []));
    }
    static now(): number {
      return clock.fake ? clock.now : RealDate.now();
    }
  }
  Object.defineProperty(ClockDate, 'name', { value: 'Date' });
  return ClockDate as unknown as DateConstructor;
}
