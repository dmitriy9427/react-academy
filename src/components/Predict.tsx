import { useState, type ReactNode } from 'react';
import { LEVEL_LABEL, type PredictDef } from '../data/types';
import { taskKey } from '../data/lessons';
import { normalizeOutputLine } from '../engine/diff';
import { progress, useProgress } from '../state/progress';
import { CodeEditor } from './CodeEditor';
import { useLessonId } from './LessonContext';

export function Predict({ data, children }: { data: PredictDef; children?: ReactNode }) {
  const lessonId = useLessonId();
  const key = taskKey(lessonId, data.id);
  const { solved } = useProgress();
  const isSolved = !!solved[key];

  const [answer, setAnswer] = useState('');
  const [checked, setChecked] = useState<null | boolean>(null);
  const [revealed, setRevealed] = useState(false);

  const lines = answer
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const check = () => {
    const ok =
      lines.length === data.expected.length &&
      lines.every((line, i) => normalizeOutputLine(line) === normalizeOutputLine(data.expected[i]));
    setChecked(ok);
    if (ok) {
      progress.markSolved(key);
      setRevealed(true);
    }
  };

  const showAnswer = revealed || isSolved;

  return (
    <section className={`block predict ${isSolved ? 'is-solved' : ''}`} id={`task-${data.id}`}>
      <header className="block-head">
        <span className="block-tag tag-predict">Предскажи вывод</span>
        <span className="block-title">{data.title ?? 'Что выведет консоль?'}</span>
        {data.level && <span className={`level level-${data.level.replace('+', 'p')}`}>{LEVEL_LABEL[data.level]}</span>}
        {isSolved && <span className="solved-badge">✓ Решено</span>}
      </header>
      <CodeEditor value={data.code.trim()} readOnly ariaLabel="Код задачи" />
      <label className="predict-label" htmlFor={`predict-${data.id}`}>
        Твой ответ — каждая строка вывода с новой строки:
      </label>
      <textarea
        id={`predict-${data.id}`}
        className="predict-input"
        rows={Math.max(3, data.expected.length + 1)}
        value={answer}
        spellCheck={false}
        onChange={(e) => {
          setAnswer(e.target.value);
          setChecked(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) check();
        }}
      />
      <div className="toolbar">
        <button className="btn btn-primary" onClick={check} disabled={lines.length === 0}>
          Проверить <kbd>⌘↵</kbd>
        </button>
        {!showAnswer && (
          <button className="btn btn-ghost" onClick={() => setRevealed(true)}>
            Показать ответ
          </button>
        )}
      </div>
      {checked !== null && (
        <div className={`notice ${checked ? 'notice-ok' : 'notice-fail'}`} aria-live="polite">
          {checked ? 'Верно! Ты правильно предсказал вывод.' : 'Не совпадает. Попробуй пройти код по шагам ещё раз.'}
        </div>
      )}
      {showAnswer && (
        <div className="predict-answer">
          <div className="predict-columns">
            {lines.length > 0 && (
              <div>
                <div className="muted small">Твой ответ</div>
                <pre className="output">
                  {lines.map((l, i) => (
                    <div
                      key={i}
                      className={
                        normalizeOutputLine(l) === normalizeOutputLine(data.expected[i] ?? '') ? 'line-ok' : 'line-bad'
                      }
                    >
                      {l}
                    </div>
                  ))}
                </pre>
              </div>
            )}
            <div>
              <div className="muted small">Реальный вывод</div>
              <pre className="output">
                {data.expected.map((l, i) => (
                  <div key={i}>{l}</div>
                ))}
              </pre>
            </div>
          </div>
          {children && <div className="block-body explanation">{children}</div>}
        </div>
      )}
    </section>
  );
}
