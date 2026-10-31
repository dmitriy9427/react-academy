import { useState } from 'react';

type Mode = 'uncontrolled' | 'controlled' | 'controllable';

const MODES: { id: Mode; title: string }[] = [
  { id: 'uncontrolled', title: 'Неконтролируемый' },
  { id: 'controlled', title: 'Контролируемый' },
  { id: 'controllable', title: 'useControllableState' },
];

/** Где живёт значение поля: внутри компонента или у родителя. Живое поле ввода + журнал событий. */
export function ControlModes() {
  const [mode, setMode] = useState<Mode>('uncontrolled');
  const [parent, setParent] = useState('');
  const [child, setChild] = useState('');
  const [seen, setSeen] = useState('');
  const [rejectDigits, setRejectDigits] = useState(true);
  const [passValue, setPassValue] = useState(true);
  const [log, setLog] = useState<string[]>([]);

  const parentOwns = mode === 'controlled' || (mode === 'controllable' && passValue);
  const value = parentOwns ? parent : child;

  const push = (...lines: string[]) => setLog((l) => [...l, ...lines].slice(-6));

  function change(next: string) {
    setSeen(next);
    if (!parentOwns) {
      setChild(next);
      push(`input: setState("${next}") внутри компонента`, `onChange("${next}") — родитель только узнал`);
      return;
    }
    push(`onChange("${next}") → родитель решает`);
    if (rejectDigits && /\d/.test(next)) {
      push('родитель отклонил цифру: value не изменился → React вернул старое значение в DOM');
      return;
    }
    setParent(next);
    push(`родитель: setState → value="${next}" → input`);
  }

  function clear() {
    if (parentOwns) {
      setParent('');
      push('родитель: value="" — поле очищено');
    } else {
      push('родитель не владеет значением: очистить можно только сменой key (перемонтированием)');
    }
  }

  function pick(m: Mode) {
    setMode(m);
    setLog([]);
  }

  return (
    <figure className="viz control-modes">
      <figcaption className="viz-title">Кто владеет значением поля</figcaption>
      <div className="viz-controls cm-tabs">
        {MODES.map((m) => (
          <button key={m.id} className={`chip ${m.id === mode ? 'active' : ''}`} onClick={() => pick(m.id)}>
            {m.title}
          </button>
        ))}
      </div>
      <div className="cm-grid">
        <div className={`cm-box ${parentOwns ? 'owner' : ''}`}>
          <div className="ma-h">родитель {parentOwns && '· источник правды'}</div>
          <code>
            {parentOwns ? `const [value, setValue] = useState("${parent}")` : `// последний onChange: "${seen}"`}
          </code>
          <div className="cm-actions">
            <button className="btn" onClick={clear}>
              Очистить из родителя
            </button>
            {mode === 'controlled' && (
              <label className="cm-check">
                <input type="checkbox" checked={rejectDigits} onChange={(e) => setRejectDigits(e.target.checked)} /> отклонять
                цифры
              </label>
            )}
            {mode === 'controllable' && (
              <label className="cm-check">
                <input type="checkbox" checked={passValue} onChange={(e) => setPassValue(e.target.checked)} /> передавать
                value
              </label>
            )}
          </div>
        </div>
        <div className="cm-arrow" aria-hidden>
          <span>{parentOwns ? 'value ↓' : ''}</span>
          <span>onChange ↑</span>
        </div>
        <div className={`cm-box ${parentOwns ? '' : 'owner'}`}>
          <div className="ma-h">&lt;Input&gt; {!parentOwns && '· источник правды'}</div>
          <code>
            {mode === 'controllable'
              ? `isControlled = value !== undefined // ${parentOwns}`
              : parentOwns
                ? '// своего state нет'
                : `const [value, setValue] = useState("${child}")`}
          </code>
          <input className="viz-input" value={value} onChange={(e) => change(e.target.value)} placeholder="печатай здесь" />
        </div>
      </div>
      <div className="cm-log" aria-live="polite">
        {log.length === 0 ? <span className="muted">Напечатай что-нибудь в поле.</span> : log.map((l, i) => <div key={i}>{l}</div>)}
      </div>
    </figure>
  );
}
