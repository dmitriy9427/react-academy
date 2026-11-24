// Песочница «голого» WebGL (модуль 39): редактор JS + живой холст с журналом вызовов. «Запустить» (⌘↵) перезапускает код.

import { useState } from 'react';
import { CodeEditor } from '../CodeEditor';
import { WebglCanvas } from './WebglCanvas';

type Props = { code: string; title?: string; size?: [number, number]; pixelated?: boolean };

export function WebglPlayground({ code: initialCode, title, size, pixelated }: Props) {
  const initial = initialCode.trim();
  const [code, setCode] = useState(initial);
  const [running, setRunning] = useState({ code: initial, runId: 0 });
  const run = () => setRunning((r) => ({ code, runId: r.runId + 1 }));
  const reset = () => {
    setCode(initial);
    setRunning((r) => ({ code: initial, runId: r.runId + 1 }));
  };

  return (
    <section className="block playground">
      <header className="block-head">
        <span className="block-tag tag-play">WebGL-песочница</span>
        <span className="block-title">{title ?? 'Попробуй сам'}</span>
      </header>
      <CodeEditor value={code} onChange={setCode} onRun={run} ariaLabel={`Код песочницы «${title ?? ''}»`} />
      <div className="toolbar">
        <button className="btn btn-primary" onClick={run}>
          Запустить <kbd>⌘↵</kbd>
        </button>
        <button className="btn btn-ghost" onClick={reset} disabled={code === initial && running.code === initial}>
          Сбросить
        </button>
      </div>
      <div className="game-play">
        <WebglCanvas code={running.code} runId={running.runId} size={size} pixelated={pixelated} />
      </div>
    </section>
  );
}
