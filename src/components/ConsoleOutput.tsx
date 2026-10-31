import type { LogEntry } from '../engine/harness';

export function ConsoleOutput({ logs, empty = 'Консоль пуста' }: { logs: LogEntry[]; empty?: string }) {
  return (
    <div className="console" role="log" aria-label="Вывод консоли">
      {logs.length === 0 ? (
        <div className="console-empty">{empty}</div>
      ) : (
        logs.map((log, i) => (
          <div key={i} className={`console-line console-${log.level}`}>
            <span className="console-marker" aria-hidden>
              {log.level === 'error' ? '✕' : log.level === 'warn' ? '!' : '›'}
            </span>
            <pre>{log.text}</pre>
          </div>
        ))
      )}
    </div>
  );
}
