// Запуск кода. Три среды:
//  - js/ts  — новый Web Worker на каждый запуск: бесконечный цикл или забытый setInterval не повесят страницу;
//  - types  — отдельный воркер с компилятором TypeScript (тяжёлый, грузится только по требованию);
//  - react  — iframe с React и Testing Library (нужен настоящий DOM);
//  - glsl   — тот же воркер, тесты рисуют шейдер через OffscreenCanvas + WebGL2 (src/engine/glsl.ts);
//  - game   — тот же воркер, тестам доступна игровая среда с холстом-самописцем (src/engine/game.ts);
//  - webgl  — тот же воркер, код ученика получает настоящий WebGL2 на OffscreenCanvas с журналом вызовов (src/engine/webgl.ts).

import type { RunResult } from './harness';
import { runInFrame } from './frame';

export type Env = 'js' | 'react' | 'types' | 'glsl' | 'game' | 'webgl';
export type Lang = 'js' | 'ts';

export type WorkerRequest =
  | { kind: 'run'; code: string; lang?: Lang }
  | { kind: 'test'; code: string; tests: string; lang?: Lang; env?: Env; /** webgl: размер холста тестов. */ size?: [number, number] };

export type RunRequest = WorkerRequest & { env?: Env };

const HARD_TIMEOUT_MS = 8000;
const TYPECHECK_TIMEOUT_MS = 30000;

function timeoutResult(ms: number): RunResult {
  return {
    logs: [],
    error: `Код выполнялся дольше ${ms / 1000} секунд и был остановлен. Похоже на бесконечный цикл.`,
    durationMs: ms,
    timedOut: true,
  };
}

function inWorker(worker: Worker, message: unknown, timeoutMs: number): Promise<RunResult> {
  return new Promise((resolve) => {
    const finish = (result: RunResult) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    const timer = setTimeout(() => finish(timeoutResult(timeoutMs)), timeoutMs);
    worker.onmessage = (e: MessageEvent<RunResult>) => finish(e.data);
    worker.onerror = (e) => {
      e.preventDefault();
      finish({ logs: [], error: `Ошибка песочницы: ${e.message}`, durationMs: 0 });
    };
    worker.postMessage(message);
  });
}

export function execute(request: RunRequest): Promise<RunResult> {
  const { env = 'js', ...rest } = request;

  if (env === 'types') {
    const worker = new Worker(new URL('./typecheck.worker.ts', import.meta.url), { type: 'module' });
    return inWorker(worker, { code: rest.code, tests: rest.kind === 'test' ? rest.tests : '' }, TYPECHECK_TIMEOUT_MS);
  }

  if (env === 'react') {
    if (rest.kind !== 'test') throw new Error('Для живого превью React используй компонент ReactPreview');
    return runInFrame({ type: 'test', code: rest.code, tests: rest.tests });
  }

  const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  // glsl: шейдер рисуется в воркере (OffscreenCanvas + WebGL2) — зависший на GPU цикл не повесит страницу
  return inWorker(worker, (env === 'glsl' || env === 'game' || env === 'webgl') && rest.kind === 'test' ? { ...rest, env } : rest, HARD_TIMEOUT_MS);
}
