// Игровая среда (модуль 43): холст 2D, виртуальное время, ввод с клавиатуры и мыши, готовый игровой цикл runGame.
// Одна и та же среда работает в воркере песочницы (настоящий OffscreenCanvas, src/engine/game.worker.ts)
// и в тестах (холст-самописец: вместо картинки — список вызовов ctx).
//
// Время виртуальное: requestAnimationFrame и performance.now ученика идут от «часов» среды. Хозяин (воркер или тест)
// сам решает, сколько прошло между кадрами: так песочница умеет паузу, шаг по кадру, замедление, «медленный экран»
// и рывок, а тесты — точные кадры по 16,67 мс без реального ожидания.

export type GameInputEvent =
  | { type: 'keydown' | 'keyup'; code: string; key: string; repeat?: boolean }
  | { type: 'mousedown' | 'mouseup' | 'mousemove'; x: number; y: number; button?: number }
  | { type: 'blur' };

type Listener = (event: Record<string, unknown>) => void;

export interface RunGameOptions {
  /** Шаг симуляции в секундах (по умолчанию 1/60). */
  step?: number;
  /** Самый длинный кадр, который учитывается, в секундах (по умолчанию 0.25): защита от «спирали смерти». */
  maxFrame?: number;
  /** Обновить мир на step секунд. Вызывается 0, 1 или несколько раз за кадр. */
  update(dt: number): void;
  /** Нарисовать мир; alpha (0..1) — доля шага, прошедшая после последнего update, для интерполяции. */
  draw?(alpha: number): void;
}

export interface GameStats {
  /** Сколько кадров (вызовов requestAnimationFrame) прошло. */
  frame: number;
  /** Виртуальное время, мс. */
  time: number;
  /** Сколько раз runGame вызвал update. */
  updates: number;
}

export interface GameRuntime {
  /** Имена, которые видит код ученика. */
  globals: Record<string, unknown>;
  /** Прошло dtMs миллисекунд: продвинуть часы и вызвать колбэки requestAnimationFrame. Ошибка кода ученика — бросается. */
  frame(dtMs: number): void;
  /** Событие ввода от хозяина (координаты мыши — в пикселях холста). */
  dispatch(event: GameInputEvent): void;
  stats(): GameStats;
  /** Сколько колбэков ждут следующего кадра (0 — код ученика больше ничего не рисует). */
  pending(): number;
}

/** Погрешность сравнения времени в runGame: 1/60 в двоичной дроби неточна, и аккумулятор 0.016666…6 не должен терять шаг. */
const EPS = 1e-9;

export function createGameRuntime({ ctx, width, height }: { ctx: unknown; width: number; height: number }): GameRuntime {
  let now = 0;
  let frameIndex = 0;
  let updates = 0;
  let nextId = 1;
  let callbacks = new Map<number, (t: number) => void>();
  const listeners = new Map<string, Set<Listener>>();
  const keys = new Set<string>();
  const mouse = { x: 0, y: 0, down: false };

  const requestAnimationFrame = (cb: (t: number) => void) => {
    if (typeof cb !== 'function') throw new TypeError('requestAnimationFrame: нужна функция');
    const id = nextId++;
    callbacks.set(id, cb);
    return id;
  };
  const cancelAnimationFrame = (id: number) => void callbacks.delete(id);

  const addEventListener = (type: string, fn: Listener) => {
    if (!listeners.has(type)) listeners.set(type, new Set());
    listeners.get(type)!.add(fn);
  };
  const removeEventListener = (type: string, fn: Listener) => void listeners.get(type)?.delete(fn);

  const emit = (type: string, event: Record<string, unknown>) => {
    for (const fn of [...(listeners.get(type) ?? [])]) fn(event);
  };

  function runGame(options: RunGameOptions) {
    const { step = 1 / 60, maxFrame = 0.25, update, draw } = options ?? ({} as RunGameOptions);
    if (typeof update !== 'function') throw new TypeError('runGame: нужна функция update(dt)');
    let accumulator = 0;
    let last: number | null = null;
    let stopped = false;
    const tick = (t: number) => {
      if (stopped) return;
      let frame = last === null ? 0 : (t - last) / 1000;
      last = t;
      if (frame > maxFrame) frame = maxFrame;
      accumulator += frame;
      while (accumulator >= step - EPS) {
        update(step);
        updates++;
        accumulator -= step;
      }
      draw?.(Math.max(0, accumulator) / step);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    return {
      stop() {
        stopped = true;
      },
    };
  }

  const canvas = { width, height, addEventListener, removeEventListener, getContext: () => ctx };

  return {
    globals: {
      canvas,
      ctx,
      width,
      height,
      keys,
      mouse,
      addEventListener,
      removeEventListener,
      requestAnimationFrame,
      cancelAnimationFrame,
      performance: { now: () => now },
      runGame,
    },
    frame(dtMs) {
      now += dtMs;
      frameIndex++;
      const due = callbacks;
      callbacks = new Map();
      for (const cb of due.values()) cb(now);
    },
    dispatch(event) {
      const base = { ...event, preventDefault() {} };
      if (event.type === 'keydown' || event.type === 'keyup') {
        if (event.type === 'keydown') keys.add(event.code);
        else keys.delete(event.code);
        emit(event.type, { repeat: false, ...base });
      } else if (event.type === 'blur') {
        // Окно потеряло фокус: отпускания клавиш не придёт — считаем, что отпущено всё
        for (const code of [...keys]) {
          keys.delete(code);
          emit('keyup', { type: 'keyup', code, key: '', repeat: false, preventDefault() {} });
        }
        mouse.down = false;
        emit('blur', base);
      } else {
        const pointer = event as Extract<GameInputEvent, { x: number }>;
        mouse.x = pointer.x;
        mouse.y = pointer.y;
        if (event.type === 'mousedown') mouse.down = true;
        if (event.type === 'mouseup') mouse.down = false;
        emit(event.type, { button: 0, ...base });
      }
    },
    stats: () => ({ frame: frameIndex, time: now, updates }),
    pending: () => callbacks.size,
  };
}

// ---------- Холст-самописец для тестов ----------

export interface RecordedCall {
  /** Имя метода: fillRect, arc, fillText… */
  name: string;
  args: unknown[];
  /** Состояние кисти в момент вызова. */
  fillStyle: string;
  strokeStyle: string;
  lineWidth: number;
  globalAlpha: number;
}

const STATE_DEFAULTS = {
  fillStyle: '#000000',
  strokeStyle: '#000000',
  lineWidth: 1,
  globalAlpha: 1,
  font: '10px sans-serif',
  textAlign: 'start',
  textBaseline: 'alphabetic',
  lineCap: 'butt',
  lineJoin: 'miter',
  globalCompositeOperation: 'source-over',
  imageSmoothingEnabled: true,
};

/**
 * Контекст 2D, который ничего не рисует, а записывает вызовы: `ctx.calls` — массив { name, args, fillStyle, … }.
 * Любой метод, которого нет в настоящем CanvasRenderingContext2D, тоже запишется — тест проверяет нужные имена.
 * `ctx.callsOf('fillRect')` — вызовы одного метода; `ctx.reset()` — очистить запись.
 */
export function createRecorder(width = 480, height = 270) {
  const calls: RecordedCall[] = [];
  let state = { ...STATE_DEFAULTS };
  const stack: (typeof state)[] = [];
  const canvas = { width, height };

  const own: Record<string, unknown> = {
    canvas,
    calls,
    callsOf: (name: string) => calls.filter((c) => c.name === name),
    reset: () => void (calls.length = 0),
    save: () => {
      stack.push({ ...state });
      record('save', []);
    },
    restore: () => {
      state = stack.pop() ?? state;
      record('restore', []);
    },
    measureText: (text: string) => ({ width: String(text).length * 6 }),
  };

  function record(name: string, args: unknown[]) {
    calls.push({ name, args, fillStyle: state.fillStyle, strokeStyle: state.strokeStyle, lineWidth: state.lineWidth, globalAlpha: state.globalAlpha });
  }

  return new Proxy(own, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop in target) return target[prop];
      if (prop in state) return state[prop as keyof typeof state];
      return (...args: unknown[]) => record(prop, args);
    },
    set(target, prop, value) {
      if (typeof prop !== 'string') return false;
      if (prop in state) (state as Record<string, unknown>)[prop] = value;
      else target[prop] = value;
      return true;
    },
  }) as Record<string, unknown> & { calls: RecordedCall[]; callsOf(name: string): RecordedCall[]; reset(): void };
}

/**
 * Прогнать сцену без браузера (тест контента): 180 кадров по 16,67 мс, в середине — рывок 300 мс,
 * нажатия стрелок, пробела и щелчок мыши. Возвращает первую ошибку и число вызовов рисования.
 */
export function runGameHeadless(code: string, { size = [480, 270] as [number, number], frames = 180 } = {}) {
  const [width, height] = size;
  const ctx = createRecorder(width, height);
  const runtime = createGameRuntime({ ctx, width, height });
  const logs: string[] = [];
  const console = { log: (...a: unknown[]) => logs.push(a.map(String).join(' ')), warn: () => {}, error: () => {}, info: () => {}, debug: () => {} };
  const globals = { ...runtime.globals, console };
  const script: Record<number, GameInputEvent[]> = {
    30: [{ type: 'keydown', code: 'ArrowRight', key: 'ArrowRight' }, { type: 'keydown', code: 'Space', key: ' ' }],
    40: [{ type: 'keyup', code: 'Space', key: ' ' }, { type: 'mousemove', x: width / 2, y: height / 2 }, { type: 'mousedown', x: width / 2, y: height / 2 }],
    45: [{ type: 'mouseup', x: width / 2, y: height / 2 }],
    90: [{ type: 'keyup', code: 'ArrowRight', key: 'ArrowRight' }, { type: 'keydown', code: 'ArrowLeft', key: 'ArrowLeft' }],
    120: [{ type: 'blur' }],
  };
  try {
    new Function(...Object.keys(globals), `"use strict";\n${code}`)(...Object.values(globals));
    for (let i = 0; i < frames; i++) {
      for (const e of script[i] ?? []) runtime.dispatch(e);
      runtime.frame(i === 100 ? 300 : 1000 / 60);
    }
  } catch (error) {
    return { error: error instanceof Error ? `${error.name}: ${error.message}` : String(error), drawCalls: ctx.calls.length, logs };
  }
  return { error: undefined, drawCalls: ctx.calls.length, logs, stats: runtime.stats() };
}

/**
 * Глобалы тестов env 'game': среда с холстом-самописцем 480×270 плюс помощники.
 *  - `advance(ms, frames = 1)` — прошло `frames` кадров по `ms` миллисекунд (массив — длительности кадров по очереди);
 *  - `press(code)`, `release(code)` — нажать и отпустить клавишу (`'ArrowLeft'`, `'Space'`, `'KeyA'`);
 *  - `pointer(type, x, y)` — событие мыши; `stats()` — { frame, time, updates };
 *  - `createRecorder(w, h)` — отдельный холст-самописец; `createGameRuntime` — отдельная среда.
 */
export function gameTestGlobals(width = 480, height = 270): Record<string, unknown> {
  const ctx = createRecorder(width, height);
  const runtime = createGameRuntime({ ctx, width, height });
  const advance = (ms: number | number[], frames = 1) => {
    const list = Array.isArray(ms) ? ms : Array.from({ length: frames }, () => ms);
    for (const dt of list) runtime.frame(dt);
  };
  return {
    ...runtime.globals,
    advance,
    press: (code: string) => runtime.dispatch({ type: 'keydown', code, key: code }),
    release: (code: string) => runtime.dispatch({ type: 'keyup', code, key: code }),
    pointer: (type: 'mousedown' | 'mouseup' | 'mousemove', x: number, y: number) => runtime.dispatch({ type, x, y }),
    stats: runtime.stats,
    createRecorder,
    createGameRuntime,
  };
}
