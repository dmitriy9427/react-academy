import { useState } from 'react';
import { Inline } from '../Inline';

export interface SequenceMessage {
  from: number;
  to: number;
  label: string;
  note?: string;
  kind?: 'req' | 'res' | 'fail';
}

const COL = 190;
const TOP = 50;
const ROW = 46;

/** Диаграмма последовательности (кто кому что отправляет) с пошаговым показом. */
export function Sequence({ title, actors, messages }: { title?: string; actors: string[]; messages: SequenceMessage[] }) {
  const [shown, setShown] = useState(messages.length);
  const width = COL * actors.length;
  const height = TOP + ROW * messages.length + 24;
  const x = (i: number) => COL / 2 + i * COL;
  const current = shown > 0 && shown <= messages.length ? messages[shown - 1] : null;

  return (
    <figure className="viz sequence">
      {title && <figcaption className="viz-title">{title}</figcaption>}
      <div className="viz-scroll">
        <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={title ?? 'Диаграмма последовательности'} style={{ minWidth: Math.min(width, 520) }}>
          <defs>
            {['req', 'res', 'fail'].map((k) => (
              <marker key={k} id={`arrow-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0 0L10 5L0 10z" className={`seq-head seq-${k}`} />
              </marker>
            ))}
          </defs>
          {actors.map((a, i) => (
            <g key={a}>
              <rect x={x(i) - 70} y={6} width={140} height={30} rx={8} className="seq-actor" />
              <text x={x(i)} y={26} textAnchor="middle" className="seq-actor-text">
                {a}
              </text>
              <line x1={x(i)} y1={36} x2={x(i)} y2={height - 6} className="seq-life" />
            </g>
          ))}
          {messages.map((m, i) => {
            if (i >= shown) return null;
            const y = TOP + ROW * i + 20;
            const kind = m.kind ?? (m.to >= m.from ? 'req' : 'res');
            const x1 = x(m.from);
            const x2 = x(m.to);
            const dir = Math.sign(x2 - x1);
            if (dir === 0) {
              // сообщение самому себе — петля справа от линии жизни
              return (
                <g key={i} className={`seq-msg ${i === shown - 1 ? 'latest' : ''}`}>
                  {/* у крайнего правого актора подпись слева, иначе её обрежет viewBox */}
                  <text
                    x={m.from === actors.length - 1 ? x1 - 8 : x1 + 10}
                    y={y - 14}
                    textAnchor={m.from === actors.length - 1 ? 'end' : 'start'}
                    className="seq-label"
                  >
                    {m.label}
                  </text>
                  <path
                    d={`M${x1 + 4} ${y - 8} h30 q6 0 6 6 v8 q0 6 -6 6 h-24`}
                    className={`seq-line seq-${kind}`}
                    markerEnd={`url(#arrow-${kind})`}
                  />
                </g>
              );
            }
            return (
              <g key={i} className={`seq-msg ${i === shown - 1 ? 'latest' : ''}`}>
                <text x={(x1 + x2) / 2} y={y - 8} textAnchor="middle" className="seq-label">
                  {m.label}
                </text>
                <line
                  x1={x1 + dir * 4}
                  y1={y}
                  x2={x2 - dir * 6}
                  y2={y}
                  className={`seq-line seq-${kind}`}
                  markerEnd={`url(#arrow-${kind})`}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="viz-foot">
        <div className="viz-note" aria-live="polite">
          {current?.note ? <Inline text={current.note} /> : <span className="muted">{shown === 0 ? 'Нажми «Дальше»' : ' '}</span>}
        </div>
        <div className="viz-controls">
          <button className="btn btn-ghost" onClick={() => setShown(0)} disabled={shown === 0}>
            ⏮
          </button>
          <button className="btn" onClick={() => setShown((s) => Math.max(0, s - 1))} disabled={shown === 0}>
            ←
          </button>
          <button className="btn btn-primary" onClick={() => setShown((s) => Math.min(messages.length, s + 1))} disabled={shown === messages.length}>
            Дальше →
          </button>
        </div>
      </div>
    </figure>
  );
}
