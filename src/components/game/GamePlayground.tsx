// Игровая песочница (модуль 43): редактор JS + живой холст. «Запустить» (⌘↵) перезапускает игру с текущим кодом.

import { useState } from 'react';
import { CodeEditor } from '../CodeEditor';
import { GameCanvas } from './GameCanvas';

type Props = { code: string; title?: string; size?: [number, number]; pixelated?: boolean; fps?: number };

export function GamePlayground({ code: initialCode, title, size, pixelated, fps }: Props) {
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
        <span className="block-tag tag-play">Игровая песочница</span>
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
        <GameCanvas code={running.code} runId={running.runId} size={size} pixelated={pixelated} fps={fps} />
      </div>
    </section>
  );
}
