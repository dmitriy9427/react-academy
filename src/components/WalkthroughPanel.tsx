import { useState } from 'react';
import type { Walkthrough } from '../data/types';
import { Inline } from './Inline';
import { StepNav } from './viz/testing/StepNav';

/** Разбор решения по шагам: что делаем → почему; в конце — типичные ошибки. */
export function WalkthroughPanel({ data }: { data: Walkthrough }) {
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const total = data.steps.length + (data.mistakes?.length ? 1 : 0);
  const onMistakes = i === data.steps.length;

  const step = (n: number) => {
    const s = data.steps[n];
    return (
      <div key={n} className="wt-step">
        <div className="wt-title">
          <span className="wt-num">{n + 1}</span>
          {s.title}
        </div>
        <p className="wt-text">
          <Inline text={s.text} />
        </p>
        {s.code && <pre className="wt-code">{s.code.trim()}</pre>}
      </div>
    );
  };

  const mistakes = (
    <div className="wt-step wt-mistakes">
      <div className="wt-title">Типичные ошибки</div>
      <ul>
        {data.mistakes?.map((m, n) => (
          <li key={n}>
            <Inline text={m} />
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="panel walkthrough">
      <div className="panel-head">
        <span>Разбор решения</span>
        <button className="link-btn" onClick={() => setAll((a) => !a)}>
          {all ? 'По шагам' : 'Показать всё'}
        </button>
      </div>
      <div className="wt-body" aria-live="polite">
        {all ? (
          <>
            {data.steps.map((_, n) => step(n))}
            {data.mistakes?.length ? mistakes : null}
          </>
        ) : onMistakes ? (
          mistakes
        ) : (
          step(i)
        )}
      </div>
      {!all && (
        <div className="wt-foot">
          <div className="wt-dots" aria-hidden>
            {Array.from({ length: total }, (_, n) => (
              <span key={n} className={n === i ? 'on' : n < i ? 'done' : ''} />
            ))}
          </div>
          <StepNav i={i} n={total} onChange={setI} />
        </div>
      )}
    </div>
  );
}
