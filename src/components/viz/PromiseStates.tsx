import { useState } from 'react';

type State = 'pending' | 'fulfilled' | 'rejected';

/** Состояния промиса: можно «разрешить» или «отклонить» и увидеть, какие колбэки сработают. */
export function PromiseStates() {
  const [state, setState] = useState<State>('pending');
  const [log, setLog] = useState<string[]>([]);

  const settle = (next: Exclude<State, 'pending'>) => {
    if (state !== 'pending') {
      setLog((l) => [...l, `${next === 'fulfilled' ? 'resolve' : 'reject'}() проигнорирован — промис уже ${state}`]);
      return;
    }
    setState(next);
    setLog((l) =>
      next === 'fulfilled'
        ? [...l, "resolve('данные')", "→ .then(value => …) получил 'данные'", '→ .finally() вызван']
        : [...l, "reject(new Error('сеть'))", '→ .catch(err => …) получил Error: сеть', '→ .finally() вызван'],
    );
  };

  return (
    <figure className="viz promise-states">
      <figcaption className="viz-title">Жизненный цикл промиса</figcaption>
      <svg viewBox="0 0 520 150" role="img" aria-label="pending переходит в fulfilled или rejected" className="ps-svg">
        <defs>
          <marker id="ps-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
            <path d="M0 0L10 5L0 10z" className="mem-head" />
          </marker>
        </defs>
        <g className={`ps-node ${state === 'pending' ? 'on' : ''}`}>
          <rect x={10} y={55} width={130} height={40} rx={20} />
          <text x={75} y={80} textAnchor="middle">
            pending
          </text>
        </g>
        <path d="M140 70 C220 70, 250 30, 340 30" className="mem-arrow" markerEnd="url(#ps-head)" />
        <path d="M140 80 C220 80, 250 120, 340 120" className="mem-arrow" markerEnd="url(#ps-head)" />
        <text x={235} y={38} className="ps-edge">
          resolve(value)
        </text>
        <text x={235} y={128} className="ps-edge">
          reject(reason)
        </text>
        <g className={`ps-node ps-ok ${state === 'fulfilled' ? 'on' : ''}`}>
          <rect x={345} y={10} width={160} height={40} rx={20} />
          <text x={425} y={35} textAnchor="middle">
            fulfilled
          </text>
        </g>
        <g className={`ps-node ps-fail ${state === 'rejected' ? 'on' : ''}`}>
          <rect x={345} y={100} width={160} height={40} rx={20} />
          <text x={425} y={125} textAnchor="middle">
            rejected
          </text>
        </g>
      </svg>
      <div className="toolbar">
        <button className="btn" onClick={() => settle('fulfilled')}>
          resolve()
        </button>
        <button className="btn" onClick={() => settle('rejected')}>
          reject()
        </button>
        <button className="btn btn-ghost" onClick={() => (setState('pending'), setLog([]))}>
          Новый промис
        </button>
      </div>
      <div className="viz-note">
        {log.length === 0 ? (
          <span className="muted">Промис ждёт. Состояние меняется только один раз — попробуй вызвать resolve и reject подряд.</span>
        ) : (
          log.map((l, i) => (
            <div key={i}>
              <code>{l}</code>
            </div>
          ))
        )}
      </div>
    </figure>
  );
}
