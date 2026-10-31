import { useState } from 'react';
import type { QuizDef } from '../data/types';
import { taskKey } from '../data/lessons';
import { progress, useProgress } from '../state/progress';
import { CodeEditor } from './CodeEditor';
import { Inline } from './Inline';
import { useLessonId } from './LessonContext';

export function Quiz({ data }: { data: QuizDef }) {
  const lessonId = useLessonId();
  const key = taskKey(lessonId, data.id);
  const { solved } = useProgress();
  const multiple = data.options.filter((o) => o.correct).length > 1;

  const [selected, setSelected] = useState<number[]>([]);
  const [submitted, setSubmitted] = useState(false);

  const correctSet = data.options.map((o, i) => (o.correct ? i : -1)).filter((i) => i >= 0);
  const isRight = submitted && selected.length === correctSet.length && correctSet.every((i) => selected.includes(i));

  const submit = (choice: number[]) => {
    setSubmitted(true);
    const right = choice.length === correctSet.length && correctSet.every((i) => choice.includes(i));
    if (right) progress.markSolved(key);
  };

  const toggle = (i: number) => {
    if (submitted && isRight) return;
    if (!multiple) {
      setSelected([i]);
      submit([i]);
      return;
    }
    setSubmitted(false);
    setSelected((s) => (s.includes(i) ? s.filter((x) => x !== i) : [...s, i]));
  };

  return (
    <section className={`block quiz ${solved[key] ? 'is-solved' : ''}`} id={`task-${data.id}`}>
      <header className="block-head">
        <span className="block-tag tag-quiz">Квиз</span>
        <span className="block-title">
          <Inline text={data.question} />
        </span>
        {solved[key] && <span className="solved-badge">✓ Решено</span>}
      </header>
      {data.code && <CodeEditor value={data.code.trim()} readOnly ariaLabel="Код к вопросу" />}
      {multiple && <div className="muted small quiz-hint">Несколько правильных ответов</div>}
      <ul className="quiz-options" role={multiple ? 'group' : 'radiogroup'}>
        {data.options.map((opt, i) => {
          const chosen = selected.includes(i);
          const state = submitted ? (opt.correct ? 'right' : chosen ? 'wrong' : '') : chosen ? 'chosen' : '';
          return (
            <li key={i}>
              <button
                className={`quiz-option ${state}`}
                onClick={() => toggle(i)}
                role={multiple ? 'checkbox' : 'radio'}
                aria-checked={chosen}
              >
                <span className="quiz-mark" aria-hidden>
                  {submitted && opt.correct ? '✓' : submitted && chosen ? '✕' : multiple ? (chosen ? '■' : '□') : chosen ? '●' : '○'}
                </span>
                <span>
                  <Inline text={opt.text} />
                  {submitted && opt.explain && (chosen || opt.correct) && (
                    <span className="quiz-explain">
                      <Inline text={opt.explain} />
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {multiple && (
        <div className="toolbar">
          <button className="btn btn-primary" onClick={() => submit(selected)} disabled={selected.length === 0}>
            Проверить
          </button>
        </div>
      )}
      {submitted && (
        <div className={`notice ${isRight ? 'notice-ok' : 'notice-fail'}`} aria-live="polite">
          {isRight ? 'Верно!' : multiple ? 'Не совсем. Прочитай пояснения и попробуй снова.' : 'Неверно — смотри пояснение.'}
        </div>
      )}
    </section>
  );
}
