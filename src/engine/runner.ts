// Запуск кода в отдельном Web Worker. Новый воркер на каждый запуск: бесконечный цикл
// или забытый setInterval не повесят страницу — воркер просто уничтожается.

import type { RunResult } from './harness';

export type RunRequest = { kind: 'run'; code: string } | { kind: 'test'; code: string; tests: string };

const HARD_TIMEOUT_MS = 8000;

export function execute(request: RunRequest): Promise<RunResult> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    const finish = (result: RunResult) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    const timer = setTimeout(
      () =>
        finish({
          logs: [],
          error: `Код выполнялся дольше ${HARD_TIMEOUT_MS / 1000} секунд и был остановлен. Похоже на бесконечный цикл.`,
          durationMs: HARD_TIMEOUT_MS,
          timedOut: true,
        }),
      HARD_TIMEOUT_MS,
    );
    worker.onmessage = (e: MessageEvent<RunResult>) => finish(e.data);
    worker.onerror = (e) => {
      e.preventDefault();
      finish({ logs: [], error: `Ошибка песочницы: ${e.message}`, durationMs: 0 });
    };
    worker.postMessage(request);
  });
}
