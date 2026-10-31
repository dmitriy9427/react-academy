import { useEffect, useRef, useState } from 'react';
import type { LogEntry } from '../engine/harness';
import { PREVIEW_URL, isFrameMessage } from '../engine/frame';
import { useTheme } from '../state/theme';
import { ConsoleOutput } from './ConsoleOutput';

/**
 * Живое превью React-кода в iframe. Каждый запуск (смена runId) пересоздаёт iframe —
 * состояние компонента и таймеры начинаются с чистого листа.
 */
export function ReactPreview({ code, runId }: { code: string; runId: number }) {
  const { resolved } = useTheme();
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(120);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const codeRef = useRef(code);
  codeRef.current = code;

  useEffect(() => {
    setLogs([]);
    const onMessage = (e: MessageEvent) => {
      if (e.source !== iframeRef.current?.contentWindow || !isFrameMessage(e.data)) return;
      const msg = e.data;
      if (msg.type === 'ready') {
        iframeRef.current?.contentWindow?.postMessage({ type: 'preview', code: codeRef.current, theme: resolved }, '*');
      } else if (msg.type === 'height') {
        setHeight(Math.min(Math.max(msg.height, 60), 640));
      } else if (msg.type === 'log') {
        setLogs((l) => [...l.slice(-199), msg.entry]);
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [runId, resolved]);

  return (
    <div className="react-preview">
      <div className="react-preview-label">Результат</div>
      <iframe
        key={`${runId}-${resolved}`}
        ref={iframeRef}
        src={PREVIEW_URL}
        title="Превью React-компонента"
        style={{ height }}
        className="react-preview-frame"
      />
      {logs.length > 0 && <ConsoleOutput logs={logs} />}
    </div>
  );
}
