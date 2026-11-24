// Воркер песочницы «голого» WebGL (модуль 39): код ученика получает OffscreenCanvas, сам создаёт контекст и рисует.
// Страница только показывает холст и журнал вызовов. Бесконечный цикл повесит воркер, а не страницу: страница ждёт
// «пульс» и при тишине завершает воркер.
//
// Журнал: настройка (код верхнего уровня, кадр 0) и первые два кадра записываются с проверкой gl.getError() после
// каждого вызова; дальше проверка выключается (getError — синхронный запрос к GPU-процессу, в каждом кадре дорого),
// а вызовы и draw call только считаются для строки статистики.

import { formatError } from './harness';
import { createJournal, createWebglRuntime, type GlCall } from './webgl';

export type WebglWorkerIn =
  | { type: 'start'; code: string; canvas: OffscreenCanvas; width: number; height: number }
  | { type: 'control'; paused: boolean }
  | { type: 'step' };

export type WebglWorkerOut =
  | { type: 'log'; level: 'log' | 'warn' | 'error'; text: string }
  | { type: 'error'; text: string }
  | { type: 'journal'; calls: GlCall[]; errors: GlCall[]; dropped: number; frames: number; context: boolean }
  | { type: 'stats'; frame: number; time: number; fps: number; calls: number; draws: number; paused: boolean; animated: boolean }
  | { type: 'beat' };

const scope = self as unknown as {
  onmessage: ((e: MessageEvent<WebglWorkerIn>) => void) | null;
  postMessage(message: WebglWorkerOut): void;
  requestAnimationFrame?: (cb: (t: number) => void) => number;
};
const raf = (cb: (t: number) => void) =>
  scope.requestAnimationFrame ? scope.requestAnimationFrame(cb) : setTimeout(() => cb(performance.now()), 16);

const JOURNAL_FRAMES = 2;
const MAX_LOGS = 200;
const STEP_MS = 1000 / 60;

let runtime: ReturnType<typeof createWebglRuntime> | null = null;
let crashed = false;
let paused = false;
let time = 0;
let lastReal: number | null = null;
let logs = 0;
let shown: number[] = [];
let lastStats = 0;
let journalSent = -1;

function stringify(value: unknown): string {
  if (typeof value === 'string') return value;
  try {
    return typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value);
  } catch {
    return String(value);
  }
}

const console_ = {
  log: (...a: unknown[]) => log('log', a),
  info: (...a: unknown[]) => log('log', a),
  warn: (...a: unknown[]) => log('warn', a),
  error: (...a: unknown[]) => log('error', a),
};
function log(level: 'log' | 'warn' | 'error', args: unknown[]) {
  if (++logs > MAX_LOGS) return;
  scope.postMessage({ type: 'log', level, text: args.map(stringify).join(' ') });
}

function crash(error: unknown) {
  crashed = true;
  sendJournal(true);
  scope.postMessage({ type: 'error', text: formatError(error) });
}

function sendJournal(force = false) {
  const rt = runtime;
  if (!rt) return;
  const j = rt.journal;
  if (!force && journalSent === j.frame) return;
  journalSent = j.frame;
  scope.postMessage({ type: 'journal', calls: j.calls, errors: j.errors, dropped: j.dropped, frames: j.frame, context: rt.raw() !== null });
}

function runFrame() {
  const rt = runtime;
  if (!rt || crashed) return;
  try {
    rt.frame(time);
  } catch (error) {
    crash(error);
    return;
  }
  if (rt.journal.frame <= JOURNAL_FRAMES) sendJournal();
  if (rt.journal.frame >= JOURNAL_FRAMES && rt.journal.checkErrors) {
    rt.journal.checkErrors = false;
    rt.journal.limit = 0;
  }
  if (rt.pending() === 0) sendJournal();
}

function tick(now: number) {
  scope.postMessage({ type: 'beat' });
  const rt = runtime;
  if (!rt) return;
  const real = lastReal === null ? 0 : Math.min(now - lastReal, 250);
  lastReal = now;
  if (!paused && !crashed && rt.pending() > 0) {
    time += real;
    runFrame();
    shown.push(now);
  }
  shown = shown.filter((t) => now - t < 1000);
  if (now - lastStats > 200) {
    lastStats = now;
    scope.postMessage({
      type: 'stats',
      frame: rt.journal.frame,
      time,
      fps: shown.length,
      calls: rt.journal.frameCalls,
      draws: rt.journal.frameDraws,
      paused,
      animated: rt.pending() > 0,
    });
  }
  raf(tick);
}

scope.onmessage = ({ data }) => {
  if (data.type === 'start') {
    runtime = createWebglRuntime(data.canvas, createJournal(600, true));
    const g = runtime.globals;
    try {
      const fn = new Function('canvas', 'requestAnimationFrame', 'cancelAnimationFrame', 'console', `"use strict";\n${data.code}`);
      fn(g.canvas, g.requestAnimationFrame, g.cancelAnimationFrame, console_);
    } catch (error) {
      crash(error);
    }
    if (!crashed) sendJournal();
    raf(tick);
  } else if (data.type === 'control') {
    paused = data.paused;
  } else if (data.type === 'step') {
    if (paused && runtime && runtime.pending() > 0) {
      time += STEP_MS;
      runFrame();
    }
  }
};
