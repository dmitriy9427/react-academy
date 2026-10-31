import { useState } from 'react';
import { Inline } from '../Inline';

export interface HookCell {
  kind: string;
  value: string;
}

export interface HookStep {
  /** Подсвеченная строка кода (с 1). */
  line?: number;
  /** Номер рендера / фаза. */
  phase: string;
  hooks: HookCell[];
  /** Индекс текущего хука (курсор). */
  cursor?: number;
  note: string;
  error?: boolean;
}

/** Хуки как связный список на Fiber: курсор идёт по списку при каждом рендере. */
export function HookList({ code, steps }: { code: string; steps: HookStep[] }) {
  const [i, setI] = useState(0);
  const s = steps[i];
  const lines = code.trim().split('\n');

  return (
    <figure className="viz hook-list">
      <figcaption className="viz-title">memoizedState: список хуков компонента</figcaption>
      <div className="el-grid">
        <pre className="el-code" aria-label="Код компонента">
          {lines.map((line, n) => (
            <div key={n} className={s.line === n + 1 ? 'el-line active' : 'el-line'}>
              <span className="el-ln">{n + 1}</span>
              {line || ' '}
            </div>
          ))}
        </pre>
        <div className="hl-state">
          <div className="hl-phase">{s.phase}</div>
          <div className="hl-chain">
            <span className="hl-fiber">Fiber.memoizedState</span>
            {s.hooks.map((h, n) => (
              <span key={n} className="hl-item">
                <span className="hl-arrow">→</span>
                <span className={`hl-cell ${s.cursor === n ? (s.error ? 'error' : 'active') : ''}`}>
                  <span className="hl-kind">
                    #{n} {h.kind}
                  </span>
                  <code>{h.value}</code>
                </span>
              </span>
            ))}
            <span className="hl-arrow">→ null</span>
          </div>
        </div>
      </div>
      <div className="viz-foot">
        <div className={`viz-note ${s.error ? 'notice-fail' : ''}`} aria-live="polite">
          <Inline text={s.note} />
        </div>
        <div className="viz-controls">
          <button className="btn" onClick={() => setI((n) => Math.max(0, n - 1))} disabled={i === 0}>
            ←
          </button>
          <span className="muted small">
            {i + 1}/{steps.length}
          </span>
          <button className="btn btn-primary" onClick={() => setI((n) => Math.min(steps.length - 1, n + 1))} disabled={i === steps.length - 1}>
            Дальше →
          </button>
        </div>
      </div>
    </figure>
  );
}
