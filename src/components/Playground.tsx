import { useCallback, useState } from 'react';
import type { PlaygroundDef } from '../data/types';
import { execute } from '../engine/runner';
import type { LogEntry } from '../engine/harness';
import { CodeEditor } from './CodeEditor';
import { ConsoleOutput } from './ConsoleOutput';

export function Playground({ data, code: codeProp, title }: { data?: PlaygroundDef; code?: string; title?: string }) {
  const initial = (data?.code ?? codeProp ?? '').trim();
  const [code, setCode] = useState(initial);
  const [logs, setLogs] = useState<LogEntry[] | null>(null);
  const [running, setRunning] = useState(false);

  const run = useCallback(async () => {
    setRunning(true);
    const result = await execute({ kind: 'run', code });
    setLogs(result.logs.length || !result.error ? result.logs : [{ level: 'error', text: result.error }]);
    setRunning(false);
  }, [code]);

  return (
    <section className="block playground">
      <header className="block-head">
        <span className="block-tag tag-play">Песочница</span>
        <span className="block-title">{data?.title ?? title ?? 'Попробуй сам'}</span>
      </header>
      <CodeEditor value={code} onChange={setCode} onRun={run} />
      <div className="toolbar">
        <button className="btn btn-primary" onClick={run} disabled={running}>
          {running ? 'Выполняется…' : 'Запустить'} <kbd>⌘↵</kbd>
        </button>
        <button className="btn btn-ghost" onClick={() => (setCode(initial), setLogs(null))} disabled={code === initial && !logs}>
          Сбросить
        </button>
      </div>
      {logs && <ConsoleOutput logs={logs} empty="Код выполнен, но ничего не вывел" />}
    </section>
  );
}
