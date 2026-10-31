import { useEffect, useState } from 'react';
import { Inline } from '../Inline';

export interface FlowStep {
  label: string;
  sub?: string;
  note?: string;
  /** Цвет-группа шага: сеть, браузер, GPU и т.п. */
  tone?: 'net' | 'cpu' | 'gpu' | 'js' | 'muted' | 'fail';
}

/** Горизонтальная цепочка шагов. Клик по шагу показывает пояснение, есть пошаговое проигрывание. */
export function Flow({ title, steps }: { title?: string; steps: FlowStep[] }) {
  const [active, setActive] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      setActive((a) => {
        const next = a === null ? 0 : a + 1;
        if (next >= steps.length) {
          setPlaying(false);
          return a;
        }
        return next;
      });
    }, active === null ? 0 : 1600);
    return () => clearTimeout(t);
  }, [playing, active, steps.length]);

  const current = active !== null ? steps[active] : null;

  return (
    <figure className="viz flow">
      {title && <figcaption className="viz-title">{title}</figcaption>}
      <ol className="flow-steps">
        {steps.map((s, i) => (
          <li key={i} className="flow-item">
            <button
              className={`flow-step tone-${s.tone ?? 'cpu'} ${active === i ? 'active' : ''} ${active !== null && i < active ? 'passed' : ''}`}
              onClick={() => {
                setPlaying(false);
                setActive(active === i ? null : i);
              }}
              aria-pressed={active === i}
            >
              <span className="flow-num">{i + 1}</span>
              <span className="flow-label">{s.label}</span>
              {s.sub && <span className="flow-sub">{s.sub}</span>}
            </button>
            {i < steps.length - 1 && (
              <span className="flow-arrow" aria-hidden>
                →
              </span>
            )}
          </li>
        ))}
      </ol>
      <div className="viz-foot">
        <div className="viz-note" aria-live="polite">
          {current?.note ? <Inline text={current.note} /> : <span className="muted">Нажми на шаг, чтобы увидеть пояснение</span>}
        </div>
        <button
          className="btn btn-ghost"
          onClick={() => {
            setActive(null);
            setPlaying(true);
          }}
        >
          ▶ По шагам
        </button>
      </div>
    </figure>
  );
}
