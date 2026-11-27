// Игровая среда (модуль 43): холст 2D, виртуальное время, ввод с клавиатуры и мыши, готовый игровой цикл runGame.
// Одна и та же среда работает в воркере песочницы (настоящий OffscreenCanvas, src/engine/game.worker.ts)
// и в тестах (холст-самописец: вместо картинки — список вызовов ctx).
//
// Время виртуальное: requestAnimationFrame и performance.now ученика идут от «часов» среды. Хозяин (воркер или тест)
// сам решает, сколько прошло между кадрами: так песочница умеет паузу, шаг по кадру, замедление, «медленный экран»
// и рывок, а тесты — точные кадры по 16,67 мс без реального ожидания.

import { canvasGlobals, createRecorder } from './recorder';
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
  /** Работает автопилот демо (autoplay): ввод идёт по сценарию, пока человек не возьмёт управление. */
  autoplay?: boolean;
}

/**
 * Шаг сценария автопилота: [секунда, действие, …]. Действия: 'down' / 'up' / 'tap' + code клавиши ('ArrowRight',
 * 'Space', 'KeyP'); 'move' / 'press' / 'release' / 'click' + x, y (мышь, пиксели холста).
 */
export type AutoStep =
  | [number, 'down' | 'up' | 'tap', string]
  | [number, 'move' | 'press' | 'release' | 'click', number, number];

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

  // ── Автопилот демо: превью само показывает, что делает функция, пока человек не нажмёт клавишу или не шевельнёт мышью
  let auto: { steps: AutoStep[]; period: number; start: number; next: number; held: Set<string>; on: boolean; reset?: () => void } | null = null;
  const keyOf = (code: string) =>
    code === 'Space' ? ' ' : /^Key[A-Z]$/.test(code) ? code.slice(3).toLowerCase() : /^Digit\d$/.test(code) ? code.slice(5) : code;
  const keyEvent = (type: 'keydown' | 'keyup', code: string): GameInputEvent => ({ type, code, key: keyOf(code) });
  function releaseHeld() {
    if (!auto) return;
    for (const code of [...auto.held]) deliver(keyEvent('keyup', code));
    auto.held.clear();
    if (mouse.down) deliver({ type: 'mouseup', x: mouse.x, y: mouse.y });
  }
  function stopAuto() {
    releaseHeld();
    if (auto) auto.on = false;
  }
  /** Шаг, добавленный самим автопилотом (отпускание после tap/click): вставить по времени, на новом круге убрать. */
  function later(step: AutoStep) {
    const a = auto!;
    let i = a.next;
    while (i < a.steps.length && a.steps[i][0] <= step[0]) i++;
    a.steps.splice(i, 0, Object.assign(step, { added: true }));
  }
  function applyStep(step: AutoStep) {
    const a = auto!;
    switch (step[1]) {
      case 'down':
        if (!a.held.has(step[2])) deliver(keyEvent('keydown', step[2]));
        a.held.add(step[2]);
        break;
      case 'up':
        if (a.held.delete(step[2])) deliver(keyEvent('keyup', step[2]));
        break;
      case 'tap':
        deliver(keyEvent('keydown', step[2]));
        a.held.add(step[2]);
        // отпустить через кадр: иначе «нажал и отпустил» в одном кадре не увидит опрос keys
        later([step[0] + 0.05, 'up', step[2]]);
        break;
      case 'move':
        deliver({ type: 'mousemove', x: step[2], y: step[3] });
        break;
      case 'press':
        deliver({ type: 'mousedown', x: step[2], y: step[3] });
        break;
      case 'release':
        deliver({ type: 'mouseup', x: step[2], y: step[3] });
        break;
      case 'click':
        deliver({ type: 'mousemove', x: step[2], y: step[3] });
        deliver({ type: 'mousedown', x: step[2], y: step[3] });
        later([step[0] + 0.05, 'release', step[2], step[3]]);
        break;
    }
  }
  function runAuto() {
    if (!auto?.on) return;
    for (;;) {
      const t = (now - auto.start) / 1000;
      const step = auto.steps[auto.next];
      if (step && step[0] <= t) {
        auto.next++;
        applyStep(step);
        continue;
      }
      if (!step && auto.period > 0 && t >= auto.period) {
        // круг сценария закончен: отпустить всё и начать сначала (tap/click добавили шаги — убрать их)
        releaseHeld();
        auto.steps = auto.steps.filter((s) => !('added' in s));
        auto.start += auto.period * 1000;
        auto.next = 0;
        auto.reset?.();
        continue;
      }
      break;
    }
  }
  /**
   * autoplay(steps, { loop }) — сценарий ввода для демо: steps — [секунда, действие, …] по возрастанию времени,
   * loop — длина круга в секундах (по умолчанию последний шаг + 1 с; 0 — не повторять). Первое настоящее нажатие
   * клавиши или щелчок выключает автопилот. reset() вызывается в начале каждого нового круга — вернуть сцену в
   * исходное состояние, чтобы сценарий не «уплывал».
   */
  function autoplay(steps: AutoStep[], options: { loop?: number; reset?: () => void } = {}) {
    if (!Array.isArray(steps)) throw new TypeError('autoplay: нужен массив шагов [секунда, действие, …]');
    const sorted = [...steps].sort((a, b) => a[0] - b[0]);
    const last = sorted.length ? sorted[sorted.length - 1][0] : 0;
    auto = { steps: sorted, period: options.loop ?? last + 1, start: now, next: 0, held: new Set(), on: true, reset: options.reset };
  }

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
      autoplay,
    },
    frame(dtMs) {
      now += dtMs;
      frameIndex++;
      runAuto();
      const due = callbacks;
      callbacks = new Map();
      for (const cb of due.values()) cb(now);
    },
    dispatch(event) {
      // Человек взял управление (клавиша или щелчок; простое движение мыши над холстом — нет) — автопилот
      // отпускает свои клавиши и замолкает навсегда
      if (auto?.on && (event.type === 'keydown' || event.type === 'mousedown')) stopAuto();
      deliver(event);
    },
    stats: () => ({ frame: frameIndex, time: now, updates, autoplay: auto?.on ?? false }),
    pending: () => callbacks.size,
  };

  function deliver(event: GameInputEvent) {
    {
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
    }
  }
}

// ---------- Холст-самописец для тестов ----------
// Сам самописец — src/engine/recorder.ts (матрица, поля состояния, путь, пиксели).

export { createRecorder, type RecordedCall } from './recorder';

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
  // В браузере и воркере у ученика есть Path2D, DOMMatrix, OffscreenCanvas…, в Node — нет: подставить 2D-версии
  const globals = { ...canvasGlobals(), ...runtime.globals, console };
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

/** Кадр растеризатора (модуль 38): RGBA построчно сверху вниз, как ImageData. */
export interface FrameLike {
  width: number;
  height: number;
  data: ArrayLike<number>;
}

/**
 * Сравнение двух кадров по пикселям: `count` — сколько пикселей отличается хотя бы одним каналом (RGBA),
 * `first` — первый из них [x, y] при обходе по рядам сверху вниз (или null). Разные размеры — исключение с размерами
 * в тексте: сравнивать такие кадры бессмысленно, а тест должен сказать почему.
 */
export function diffImage(a: FrameLike, b: FrameLike): { count: number; first: [number, number] | null } {
  if (!a || !b || !a.data || !b.data) throw new Error('diffImage: нужны два кадра { width, height, data }');
  if (a.width !== b.width || a.height !== b.height) {
    throw new Error(`diffImage: размеры не совпадают — ${a.width}×${a.height} и ${b.width}×${b.height}`);
  }
  const n = a.width * a.height;
  if (a.data.length !== n * 4 || b.data.length !== n * 4) {
    throw new Error(`diffImage: в data должно быть width · height · 4 = ${n * 4} байт, а их ${a.data.length} и ${b.data.length}`);
  }
  let count = 0;
  let first: [number, number] | null = null;
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2] || a.data[i + 3] !== b.data[i + 3]) {
      if (count === 0) first = [p % a.width, Math.floor(p / a.width)];
      count++;
    }
  }
  return { count, first };
}

/**
 * Глобалы тестов env 'game': среда с холстом-самописцем 480×270 плюс помощники.
 *  - `advance(ms, frames = 1)` — прошло `frames` кадров по `ms` миллисекунд (массив — длительности кадров по очереди);
 *  - `press(code)`, `release(code)` — нажать и отпустить клавишу (`'ArrowLeft'`, `'Space'`, `'KeyA'`);
 *  - `pointer(type, x, y)` — событие мыши; `stats()` — { frame, time, updates };
 *  - `createRecorder(w, h)` — отдельный холст-самописец; `createGameRuntime` — отдельная среда;
 *  - `diffImage(a, b)` — { count, first: [x, y] | null }: сколько пикселей двух кадров отличается и первый из них;
 *  - `Path2D`, `DOMMatrix`, `ImageData`, `OffscreenCanvas`, `ImageBitmap`, `createImageBitmap` — 2D-версии из
 *    recorder.ts (`canvasGlobals`; в Node настоящих нет).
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
    diffImage,
    // В Node этих классов нет; в браузере у ученика настоящие — тестовые повторяют их 2D-часть
    ...canvasGlobals(),
  };
}
