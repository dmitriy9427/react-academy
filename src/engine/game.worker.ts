// Воркер игровой песочницы (модуль 43): код ученика рисует на OffscreenCanvas, страница только показывает холст.
// Бесконечный цикл в update повесит воркер, а не страницу: страница ждёт «пульс» и при тишине завершает воркер.
//
// Время: настоящий requestAnimationFrame воркера (или setTimeout 16 мс, если его нет) говорит, сколько прошло,
// а коду ученика достаётся виртуальное время среды (src/engine/game.ts) с учётом паузы, скорости, частоты экрана и рывка.

import { formatError } from './harness';
import { createGameRuntime, type GameInputEvent } from './game';

export type GameWorkerIn =
  | { type: 'start'; code: string; canvas: OffscreenCanvas; width: number; height: number }
  | { type: 'input'; event: GameInputEvent }
  /** paused — стоп-кадр; speed — множитель времени; fps — частота «экрана» (0 — как у монитора). */
  | { type: 'control'; paused?: boolean; speed?: number; fps?: number }
  /** Один кадр длиной ms виртуальных миллисекунд (на паузе — «шаг»; иначе — рывок, добавленный к следующему кадру). */
  | { type: 'step'; ms: number }
  | { type: 'spike'; ms: number };

export type GameWorkerOut =
  | { type: 'log'; level: 'log' | 'warn' | 'error'; text: string }
  | { type: 'error'; text: string }
  | { type: 'stats'; frame: number; time: number; updates: number; autoplay?: boolean; fps: number; lastDt: number; paused: boolean }
  | { type: 'beat' };

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<GameWorkerIn>) => void) | null;
  postMessage(message: GameWorkerOut): void;
  requestAnimationFrame?: (cb: (t: number) => void) => number;
};

const raf = (cb: (t: number) => void) =>
  scope.requestAnimationFrame ? scope.requestAnimationFrame(cb) : setTimeout(() => cb(performance.now()), 16);

const MAX_LOGS = 200;
let runtime: ReturnType<typeof createGameRuntime> | null = null;
let crashed = false;
let paused = false;
let speed = 1;
let fps = 0;
let spike = 0;
let logs = 0;
// Учёт кадров «экрана»
let lastReal: number | null = null;
let realAcc = 0;
let lastDt = 0;
let shownFrames: number[] = [];
let lastStats = 0;

function stringify(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
  } catch {
    return String(value);
  }
}

function log(level: 'log' | 'warn' | 'error', args: unknown[]) {
  logs++;
  if (logs > MAX_LOGS) return;
  const text = logs === MAX_LOGS ? `… вывод обрезан: больше ${MAX_LOGS} строк (console.log в каждом кадре — 60 строк в секунду)` : args.map(stringify).join(' ');
  scope.postMessage({ type: 'log', level: logs === MAX_LOGS ? 'warn' : level, text });
}

const studentConsole = {
  log: (...a: unknown[]) => log('log', a),
  info: (...a: unknown[]) => log('log', a),
  debug: (...a: unknown[]) => log('log', a),
  warn: (...a: unknown[]) => log('warn', a),
  error: (...a: unknown[]) => log('error', a),
};

function crash(error: unknown) {
  crashed = true;
  scope.postMessage({ type: 'error', text: formatError(error) });
}

function runFrame(dtMs: number) {
  if (!runtime || crashed) return;
  lastDt = dtMs;
  try {
    runtime.frame(dtMs);
  } catch (error) {
    crash(error);
  }
}

function sendStats(now: number) {
  if (!runtime) return;
  shownFrames = shownFrames.filter((t) => now - t < 1000);
  scope.postMessage({ type: 'stats', ...runtime.stats(), fps: shownFrames.length, lastDt, paused });
}

function loop(t: number) {
  if (lastReal === null) lastReal = t;
  const real = Math.min(t - lastReal, 1000);
  lastReal = t;
  if (!paused && !crashed) {
    realAcc += real;
    const interval = fps > 0 ? 1000 / fps : 0;
    if (realAcc >= interval - 0.5) {
      const dt = realAcc * speed + spike;
      realAcc = fps > 0 ? Math.max(0, realAcc - interval) % interval : 0;
      spike = 0;
      shownFrames.push(t);
      runFrame(dt);
    }
  }
  if (t - lastStats > 200) {
    lastStats = t;
    sendStats(t);
  }
  scope.postMessage({ type: 'beat' });
  raf(loop);
}

scope.onmessage = ({ data }) => {
  if (data.type === 'start') {
    const ctx = data.canvas.getContext('2d');
    if (!ctx) return crash(new Error('Не удалось получить контекст 2D'));
    runtime = createGameRuntime({ ctx, width: data.width, height: data.height });
    const globals = { ...runtime.globals, console: studentConsole };
    try {
      new Function(...Object.keys(globals), `"use strict";\n${data.code}`)(...Object.values(globals));
    } catch (error) {
      crash(error);
    }
    raf(loop);
    return;
  }
  if (!runtime) return;
  if (data.type === 'input') {
    if (crashed) return;
    try {
      runtime.dispatch(data.event);
    } catch (error) {
      crash(error);
    }
  } else if (data.type === 'control') {
    if (data.paused !== undefined) paused = data.paused;
    if (data.speed !== undefined) speed = data.speed;
    if (data.fps !== undefined) {
      fps = data.fps;
      realAcc = 0;
    }
    sendStats(performance.now());
  } else if (data.type === 'step') {
    runFrame(data.ms);
    sendStats(performance.now());
  } else if (data.type === 'spike') {
    spike += data.ms;
  }
};
