import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { LEVEL_LABEL, type ExerciseDef } from '../data/types';
import { taskKey } from '../data/lessons';
import { execute } from '../engine/runner';
import type { RunResult } from '../engine/harness';
import { progress, useProgress } from '../state/progress';
import { CodeEditor } from './CodeEditor';
import { ConsoleOutput } from './ConsoleOutput';
import { DiffView } from './DiffView';
import { Inline } from './Inline';
import { WalkthroughPanel } from './WalkthroughPanel';
import { ReactPreview } from './ReactPreview';
import { useLessonId } from './LessonContext';
import { ShaderExercisePreview, useShaderEditor } from './shader/ShaderExercisePreview';
import { GameExercisePreview } from './game/GameExercisePreview';
import { WebglExercisePreview } from './webgl/WebglExercisePreview';

type Panel = 'none' | 'solution' | 'diff' | 'tests' | 'preview' | 'walkthrough';

export function Exercise({ data, children }: { data: ExerciseDef; children?: ReactNode }) {
  const lessonId = useLessonId();
  const key = taskKey(lessonId, data.id);
  const { solved, drafts } = useProgress();
  const isSolved = !!solved[key];
  const starter = data.starter.trim();

  const [code, setCode] = useState(() => drafts[key] ?? starter);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [hintsShown, setHintsShown] = useState(0);
  const [panel, setPanel] = useState<Panel>('none');
  const [confirmSolution, setConfirmSolution] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [previewRun, setPreviewRun] = useState(0);

  const shader = useShaderEditor(data.env === 'glsl' ? code : null);

  const saveTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(saveTimer.current), []);

  const onChange = (value: string) => {
    setCode(value);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      if (value.trim() === starter) progress.clearDraft(key);
      else progress.saveDraft(key, value);
    }, 400);
  };

  const check = useCallback(async () => {
    setRunning(true);
    const res = await execute({ kind: 'test', code, tests: data.tests, env: data.env, lang: data.lang, size: data.size });
    setResult(res);
    setRunning(false);
    setAttempts((n) => n + 1);
    if (res.tests?.length && res.tests.every((t) => t.passed)) progress.markSolved(key);
  }, [code, data.tests, data.env, data.lang, key]);

  const reset = () => {
    setCode(starter);
    progress.clearDraft(key);
    setResult(null);
  };

  // Решение и разбор до первой попытки — только после предупреждения
  const [pending, setPending] = useState<Panel>('solution');
  const open = (target: Panel) => {
    if (!isSolved && attempts === 0 && !confirmSolution) {
      setPending(target);
      setConfirmSolution(true);
      return;
    }
    setConfirmSolution(false);
    setPanel(panel === target ? 'none' : target);
  };
  const showSolution = () => open('solution');

  const tests = result?.tests ?? [];
  const passed = tests.filter((t) => t.passed).length;
  const allPassed = tests.length > 0 && passed === tests.length;
  const hints = data.hints ?? [];
  const isBug = data.kind === 'bug';

  return (
    <section className={`block exercise ${isSolved ? 'is-solved' : ''}`} id={`task-${data.id}`}>
      <header className="block-head">
        <span className={`block-tag ${isBug ? 'tag-bug' : 'tag-code'}`}>{isBug ? 'Найди баг' : 'Задача'}</span>
        <span className="block-title">{data.title}</span>
        {data.level && <span className={`level level-${data.level.replace('+', 'p')}`}>{LEVEL_LABEL[data.level]}</span>}
        {isSolved && <span className="solved-badge">✓ Решено</span>}
      </header>
      {children && <div className="block-body">{children}</div>}

      <CodeEditor
        value={code}
        onChange={onChange}
        onRun={check}
        ariaLabel={`Решение задачи «${data.title}»`}
        lang={data.env === 'glsl' ? 'glsl' : 'js'}
        diagnostics={shader.diagnostics}
      />
      {data.env === 'glsl' && <ShaderExercisePreview data={data} editor={shader} />}
      {data.env === 'game' && <GameExercisePreview data={data} code={code} />}
      {data.env === 'webgl' && <WebglExercisePreview data={data} code={code} />}

      <div className="toolbar">
        <button className="btn btn-primary" onClick={check} disabled={running}>
          {running ? (data.env === 'types' ? 'Компилирую…' : 'Проверяю…') : 'Проверить'} <kbd>⌘↵</kbd>
        </button>
        {hints.length > 0 && (
          <button
            className="btn"
            onClick={() => setHintsShown((n) => Math.min(n + 1, hints.length))}
            disabled={hintsShown >= hints.length}
          >
            Подсказка {hintsShown}/{hints.length}
          </button>
        )}
        {data.walkthrough && (
          <button className="btn" onClick={() => open('walkthrough')}>
            {panel === 'walkthrough' ? 'Скрыть разбор' : 'Разбор'}
          </button>
        )}
        <button className="btn" onClick={showSolution}>
          {panel === 'solution' ? 'Скрыть решение' : 'Решение'}
        </button>
        {data.env === 'react' && (
          <button
            className="btn btn-ghost"
            onClick={() => {
              setPreviewRun((n) => n + 1);
              setPanel('preview');
            }}
          >
            Превью
          </button>
        )}
        <button className="btn btn-ghost" onClick={() => setPanel(panel === 'tests' ? 'none' : 'tests')}>
          Тесты
        </button>
        <button className="btn btn-ghost" onClick={reset} disabled={code.trim() === starter}>
          Сбросить
        </button>
      </div>

      {confirmSolution && (
        <div className="notice notice-warn">
          Ты ещё не пробовал решить. Готовое решение учит гораздо хуже, чем своя попытка — даже неудачная.{' '}
          <button className="link-btn" onClick={() => open(pending)}>
            Всё равно показать
          </button>
        </div>
      )}

      {hintsShown > 0 && (
        <ol className="hints">
          {hints.slice(0, hintsShown).map((h, i) => (
            <li key={i}>
              <Inline text={h} />
            </li>
          ))}
        </ol>
      )}

      {result && (
        <div className={`results ${allPassed ? 'results-ok' : 'results-fail'}`} aria-live="polite">
          <div className="results-summary">
            {allPassed ? '🎉 Все тесты пройдены' : `Пройдено ${passed} из ${tests.length}`}
            <span className="muted"> · {result.durationMs} мс</span>
          </div>
          {result.timedOut && result.error && <div className="test-error">{result.error}</div>}
          <ul className="test-list">
            {tests.map((t, i) => (
              <li key={i} className={t.passed ? 'test-pass' : 'test-fail'}>
                <span aria-hidden>{t.passed ? '✓' : '✕'}</span> {t.name}
                {t.error && <pre className="test-error">{t.error}</pre>}
              </li>
            ))}
          </ul>
          {result.logs.length > 0 && (
            <details className="results-logs">
              <summary>Консоль ({result.logs.length})</summary>
              <ConsoleOutput logs={result.logs} />
            </details>
          )}
        </div>
      )}

      {panel === 'solution' && (
        <div className="panel">
          <div className="panel-head">
            <span>Эталонное решение</span>
            <button className="link-btn" onClick={() => setPanel('diff')}>
              Сравнить с моим кодом
            </button>
          </div>
          <CodeEditor value={data.solution.trim()} readOnly ariaLabel="Эталонное решение" lang={data.env === 'glsl' ? 'glsl' : 'js'} />
        </div>
      )}
      {panel === 'walkthrough' && data.walkthrough && <WalkthroughPanel data={data.walkthrough} />}
      {panel === 'diff' && (
        <div className="panel">
          <div className="panel-head">
            <span>
              <span className="diff-legend diff-del">− твой код</span> <span className="diff-legend diff-add">+ решение</span>
            </span>
            <button className="link-btn" onClick={() => setPanel('solution')}>
              Только решение
            </button>
          </div>
          <DiffView before={code} after={data.solution.trim()} />
        </div>
      )}
      {panel === 'preview' && (
        <div className="panel">
          <div className="panel-head">
            <span>Превью твоего кода (export default)</span>
            <button className="link-btn" onClick={() => setPanel('none')}>
              Закрыть
            </button>
          </div>
          <ReactPreview code={code} runId={previewRun} />
        </div>
      )}
      {panel === 'tests' && (
        <div className="panel">
          <div className="panel-head">
            <span>Что проверяют тесты</span>
          </div>
          <CodeEditor value={data.tests.trim()} readOnly ariaLabel="Тесты задачи" />
        </div>
      )}
    </section>
  );
}
