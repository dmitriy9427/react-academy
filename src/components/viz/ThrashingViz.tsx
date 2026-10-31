import { useState } from 'react';

type Op = { kind: 'read' | 'write' | 'layout'; text: string };

function simulate(order: ('read' | 'write')[]): Op[] {
  const ops: Op[] = [];
  let dirty = true;
  let i = 0;
  for (const kind of order) {
    const n = Math.floor(i / 2) + 1;
    if (kind === 'read') {
      if (dirty) {
        ops.push({ kind: 'layout', text: 'Принудительный layout' });
        dirty = false;
      }
      ops.push({ kind: 'read', text: `el${n}.offsetWidth` });
    } else {
      ops.push({ kind: 'write', text: `el${n}.style.height = …` });
      dirty = true;
    }
    i++;
  }
  return ops;
}

const BAD = simulate(['read', 'write', 'read', 'write', 'read', 'write', 'read', 'write']);
const GOOD: Op[] = [
  { kind: 'layout', text: 'Принудительный layout' },
  ...[1, 2, 3, 4].map((n): Op => ({ kind: 'read', text: `el${n}.offsetWidth` })),
  ...[1, 2, 3, 4].map((n): Op => ({ kind: 'write', text: `el${n}.style.height = …` })),
];

/** Сравнение чередования чтений/записей DOM (layout thrashing) и пакетной обработки. */
export function ThrashingViz() {
  const [mode, setMode] = useState<'bad' | 'good'>('bad');
  const ops = mode === 'bad' ? BAD : GOOD;
  const layouts = ops.filter((o) => o.kind === 'layout').length;

  return (
    <figure className="viz thrashing">
      <figcaption className="viz-title">Layout thrashing: 4 элемента</figcaption>
      <div className="rp-props">
        <button className={`chip ${mode === 'bad' ? 'active' : ''}`} onClick={() => setMode('bad')}>
          Чтение/запись вперемешку
        </button>
        <button className={`chip ${mode === 'good' ? 'active' : ''}`} onClick={() => setMode('good')}>
          Сначала все чтения, потом записи
        </button>
      </div>
      <ol className="th-ops">
        {ops.map((op, i) => (
          <li key={`${mode}-${i}`} className={`th-op th-${op.kind}`} style={{ animationDelay: `${i * 60}ms` }}>
            <span className="th-kind">{op.kind === 'layout' ? 'LAYOUT' : op.kind === 'read' ? 'чтение' : 'запись'}</span>
            <code>{op.text}</code>
          </li>
        ))}
      </ol>
      <div className={`ct-verdict ${layouts > 1 ? 'ct-v-stale' : 'ct-v-fresh'}`}>
        Синхронных пересчётов layout: <strong>{layouts}</strong>
        {layouts > 1 ? ' — каждый может стоить миллисекунды, на 1000 элементов страница «встанет».' : ' — браузер посчитал геометрию один раз.'}
      </div>
    </figure>
  );
}
