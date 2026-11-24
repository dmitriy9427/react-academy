import { useCallback, useState } from 'react';
import type { PlaygroundDef } from '../data/types';
import { execute } from '../engine/runner';
import type { LogEntry } from '../engine/harness';
import { CodeEditor } from './CodeEditor';
import { ConsoleOutput } from './ConsoleOutput';
import { ReactPreview } from './ReactPreview';
import { ShaderPlayground } from './shader/ShaderPlayground';
import { GamePlayground } from './game/GamePlayground';
import { WebglPlayground } from './webgl/WebglPlayground';

type Props = { data?: PlaygroundDef; code?: string; title?: string };

export function Playground(props: Props) {
  const { data } = props;
  if (data?.env === 'glsl')
    return <ShaderPlayground code={data.code} title={data.title ?? props.title} pixels={data.pixels} aspect={data.aspect} state={data.state} display={data.display} steps={data.steps} scene={data.scene} passes={data.passes} textures={data.textures} mesh={data.mesh} fragment={data.fragment} wireframe={data.wireframe} />;
  if (data?.env === 'game')
    return <GamePlayground code={data.code} title={data.title ?? props.title} size={data.size} pixelated={data.pixelated} fps={data.fps} />;
  if (data?.env === 'webgl') return <WebglPlayground code={data.code} title={data.title ?? props.title} size={data.size} pixelated={data.pixelated} />;
  return <CodePlayground {...props} />;
}

function CodePlayground({ data, code: codeProp, title }: Props) {
  const initial = (data?.code ?? codeProp ?? '').trim();
  const isReact = data?.env === 'react';
  const [code, setCode] = useState(initial);
  const [logs, setLogs] = useState<LogEntry[] | null>(null);
  const [running, setRunning] = useState(false);
  // React-превью: код, который сейчас отрисован, и счётчик запусков
  const [rendered, setRendered] = useState({ code: initial, runId: 0 });

  const run = useCallback(async () => {
    if (isReact) {
      setRendered((r) => ({ code, runId: r.runId + 1 }));
      return;
    }
    setRunning(true);
    const result = await execute({ kind: 'run', code, lang: data?.lang });
    setLogs(result.logs.length || !result.error ? result.logs : [{ level: 'error', text: result.error }]);
    setRunning(false);
  }, [code, isReact, data?.lang]);

  const reset = () => {
    setCode(initial);
    setLogs(null);
    if (isReact) setRendered((r) => ({ code: initial, runId: r.runId + 1 }));
  };

  return (
    <section className="block playground">
      <header className="block-head">
        <span className="block-tag tag-play">{isReact ? 'React-песочница' : 'Песочница'}</span>
        <span className="block-title">{data?.title ?? title ?? 'Попробуй сам'}</span>
      </header>
      <CodeEditor value={code} onChange={setCode} onRun={run} />
      <div className="toolbar">
        <button className="btn btn-primary" onClick={run} disabled={running}>
          {running ? 'Выполняется…' : isReact ? 'Обновить превью' : 'Запустить'} <kbd>⌘↵</kbd>
        </button>
        <button className="btn btn-ghost" onClick={reset} disabled={code === initial && !logs}>
          Сбросить
        </button>
      </div>
      {isReact && <ReactPreview code={rendered.code} runId={rendered.runId} />}
      {logs && <ConsoleOutput logs={logs} empty="Код выполнен, но ничего не вывел" />}
    </section>
  );
}
