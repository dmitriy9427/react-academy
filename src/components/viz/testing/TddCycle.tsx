import { useState } from 'react';
import { Inline } from '../../Inline';
import { StepNav } from './StepNav';

export interface TddStep {
  phase: 'red' | 'green' | 'refactor';
  test: string;
  code: string;
  note: string;
}

const PHASES = [
  { key: 'red', label: 'Red', sub: 'падающий тест' },
  { key: 'green', label: 'Green', sub: 'минимум кода' },
  { key: 'refactor', label: 'Refactor', sub: 'чистим под защитой' },
] as const;

/** Цикл TDD по шагам: какая фаза, какой тест добавили, как изменился код. */
export function TddCycle({ steps }: { steps: TddStep[] }) {
  const [i, setI] = useState(0);
  const s = steps[i];

  return (
    <figure className="viz tdd-cycle">
      <figcaption className="viz-title">Red → Green → Refactor</figcaption>
      <div className="tdd-ring" aria-label={`Фаза: ${s.phase}`}>
        {PHASES.map((p, n) => (
          <div key={p.key} className={`tdd-phase tdd-${p.key} ${s.phase === p.key ? 'active' : ''}`}>
            <strong>{p.label}</strong>
            <span>{p.sub}</span>
            {n < 2 && <span className="tdd-arrow">→</span>}
          </div>
        ))}
        <div className="tdd-loop muted small">↺ и снова Red</div>
      </div>
      <div className="tdd-panes">
        <div>
          <div className="tdd-pane-title">Тесты</div>
          <pre className={`tdd-pane ${s.phase === 'red' ? 'is-red' : 'is-green'}`}>{s.test}</pre>
        </div>
        <div>
          <div className="tdd-pane-title">Код</div>
          <pre className="tdd-pane">{s.code}</pre>
        </div>
      </div>
      <div className="viz-foot">
        <div className={`viz-note ${s.phase === 'red' ? 'notice-fail' : ''}`}>
          <Inline text={s.note} />
        </div>
        <StepNav i={i} n={steps.length} onChange={setI} />
      </div>
    </figure>
  );
}
