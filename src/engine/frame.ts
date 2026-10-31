// Связь с iframe-рантаймом (preview.html): React-тесты выполняются в настоящем DOM.
// iframe того же origin, поэтому бесконечный синхронный цикл в коде всё-таки повесит вкладку —
// для React-задач это осознанный компромисс (React сам ловит бесконечные ре-рендеры).

import type { LogEntry, RunResult } from './harness';

export type FrameRequest = { type: 'test'; code: string; tests: string } | { type: 'preview'; code: string; theme?: 'light' | 'dark' };

export type FramePayload =
  | { type: 'ready' }
  | { type: 'result'; result: RunResult }
  | { type: 'log'; entry: LogEntry }
  | { type: 'height'; height: number };

export type FrameMessage = FramePayload & { source: 'ra-preview' };

export const PREVIEW_URL = `${import.meta.env.BASE_URL}preview.html`;
const TIMEOUT_MS = 10000;

export function isFrameMessage(data: unknown): data is FrameMessage {
  return typeof data === 'object' && data !== null && (data as { source?: string }).source === 'ra-preview';
}

/** Запустить тесты в одноразовом скрытом iframe. */
export function runInFrame(request: FrameRequest): Promise<RunResult> {
  return new Promise((resolve) => {
    const iframe = document.createElement('iframe');
    iframe.src = PREVIEW_URL;
    iframe.setAttribute('aria-hidden', 'true');
    iframe.tabIndex = -1;
    iframe.style.cssText = 'position:fixed;width:800px;height:600px;left:-10000px;top:0;border:0;visibility:hidden';

    const finish = (result: RunResult) => {
      clearTimeout(timer);
      window.removeEventListener('message', onMessage);
      iframe.remove();
      resolve(result);
    };
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframe.contentWindow || !isFrameMessage(e.data)) return;
      if (e.data.type === 'ready') iframe.contentWindow?.postMessage(request, '*');
      if (e.data.type === 'result') finish(e.data.result);
    };
    const timer = setTimeout(
      () => finish({ logs: [], error: `Тесты не завершились за ${TIMEOUT_MS / 1000} с`, durationMs: TIMEOUT_MS, timedOut: true }),
      TIMEOUT_MS,
    );

    window.addEventListener('message', onMessage);
    document.body.appendChild(iframe);
  });
}
