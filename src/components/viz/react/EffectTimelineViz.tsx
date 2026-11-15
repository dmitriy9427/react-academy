import { useEffect, useMemo, useRef, useState } from 'react';
import { NAMES, SCENARIOS, aliveAfter, buildSteps, present, type NodeId, type Phase, type ScenarioId } from './effects';

const PHASES: { id: Phase; label: string; sub: string }[] = [
  { id: 'render', label: 'Render', sub: 'вызов функций' },
  { id: 'commit', label: 'Commit', sub: 'правки DOM' },
  { id: 'layout', label: 'useLayoutEffect', sub: 'до отрисовки' },
  { id: 'paint', label: 'Отрисовка', sub: 'браузер' },
  { id: 'effect', label: 'useEffect', sub: 'после отрисовки' },
];

function md(text: string) {
  return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).map((p, i) =>
    p.startsWith('`') ? <code key={i}>{p.slice(1, -1)}</code> : p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p,
  );
}

/** Пошаговая шкала «render → commit → отрисовка → эффекты» для дерева Parent > A, B. */
export function EffectTimelineViz() {
  const [id, setId] = useState<ScenarioId>('mount');
  const [layout, setLayout] = useState(false);
  const [pos, setPos] = useState(0); // сколько шагов показано
  const steps = useMemo(() => buildSteps(id, layout), [id, layout]);
  const sc = SCENARIOS.find((s) => s.id === id)!;
  const cur = pos > 0 ? steps[pos - 1] : undefined;
  const alive = aliveAfter(id, steps, pos);
  const done = pos === steps.length;
  const logRef = useRef<HTMLOListElement>(null);

  // журнал фиксированной высоты: держим последнюю строку в поле зрения
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [pos]);

  const choose = (next: ScenarioId) => {
    setId(next);
    setPos(0);
  };

  const nodeCls = (n: NodeId) =>
    [
      'etv-node',
      cur?.node === n ? `etv-cur etv-${cur.kind}` : '',
      done && !present(id, n) ? 'etv-gone' : '',
    ].join(' ');

  const node = (n: NodeId) => (
    <div className={nodeCls(n)}>
      <span className="etv-name">{`<${NAMES[n]}>`}</span>
      <span className={`etv-conn ${alive[n] ? 'on' : ''}`} title="Подключён ли эффект (между setup и cleanup)">
        {alive[n] ? 'эффект активен' : 'эффект не активен'}
      </span>
    </div>
  );

  return (
    <figure className="viz etv">
      <figcaption className="viz-title">Когда запускаются эффекты: дерево Parent → A, B</figcaption>
      <div className="cj-buttons etv-scen" role="group" aria-label="Сценарий">
        {SCENARIOS.map((s) => (
          <button key={s.id} type="button" className={`chip ${s.id === id ? 'active' : ''}`} onClick={() => choose(s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <label className="etv-toggle">
        <input
          type="checkbox"
          checked={layout}
          onChange={(e) => {
            setLayout(e.target.checked);
            setPos(0);
          }}
        />{' '}
        у каждого компонента ещё и <code>useLayoutEffect</code>
      </label>

      <ol className="etv-phases" aria-label="Фазы">
        {PHASES.filter((p) => layout || p.id !== 'layout').map((p) => (
          <li key={p.id} className={`etv-phase etv-ph-${p.id} ${cur?.phase === p.id ? 'active' : ''}`}>
            <b>{p.label}</b>
            <span>{p.sub}</span>
          </li>
        ))}
      </ol>

    <div className="viz-controls etv-controls">
        <button type="button" className="btn" disabled={pos === 0} onClick={() => setPos(pos - 1)}>
          ← Назад
        </button>
        <button type="button" className="btn btn-primary" disabled={done} onClick={() => setPos(pos + 1)}>
          Шаг →
        </button>
        <button type="button" className="btn" onClick={() => setPos(done ? 0 : steps.length)}>
          {done ? 'Сначала' : 'Всё сразу'}
        </button>
        <span className="etv-count">
          {pos} / {steps.length}
        </span>
      </div>
      <div className="etv-cols">
        <div className="etv-tree" aria-label="Дерево компонентов">
          {node('P')}
          <div className="etv-kids">
            {node('A')}
            {node('B')}
          </div>
        </div>
        <ol className="etv-log" aria-label="Журнал" ref={logRef}>
          {steps.slice(0, pos).map((s, i) => (
            <li key={i} className={`etv-line etv-ph-${s.phase} ${i === pos - 1 ? 'last' : ''}`}>
              <span className="etv-n">{i + 1}</span>
              {s.text}
            </li>
          ))}
          {pos === 0 && <li className="etv-empty">Нажми «Шаг →».</li>}
        </ol>
      </div>

      <div className="viz-note etv-note" aria-live="polite">
        {md(cur ? cur.note : sc.intro)}
      </div>
      <p className="rcv-caption">
        Схема, а не снимок DevTools. Порядок шагов — настоящий журнал React 19 для такого дерева: у каждого компонента
        эффект с зависимостью <code>[roomId]</code>.
      </p>
    </figure>
  );
}
