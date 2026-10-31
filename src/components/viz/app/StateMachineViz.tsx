import { useState } from 'react';

type S = 'idle' | 'loading' | 'success' | 'failure';

const MACHINE: Record<S, Partial<Record<string, S>>> = {
  idle: { FETCH: 'loading' },
  loading: { RESOLVE: 'success', REJECT: 'failure', CANCEL: 'idle' },
  success: { FETCH: 'loading', RESET: 'idle' },
  failure: { RETRY: 'loading', RESET: 'idle' },
};
const EVENTS = ['FETCH', 'RESOLVE', 'REJECT', 'RETRY', 'CANCEL', 'RESET'];
const STATES: S[] = ['idle', 'loading', 'success', 'failure'];

const FLAGS = ['isLoading', 'isError', 'hasData'] as const;
// какие комбинации флагов соответствуют реальному состоянию
const VALID: Record<string, string> = {
  '000': 'idle',
  '100': 'loading',
  '001': 'success',
  '010': 'failure',
  '101': 'loading (фоновое обновление со старыми данными)',
};

/** Конечный автомат загрузки против набора булевых флагов. */
export function StateMachineViz() {
  const [state, setState] = useState<S>('idle');
  const [history, setHistory] = useState<string[]>([]);
  const [flags, setFlags] = useState([false, false, false]);

  function send(event: string) {
    const target = MACHINE[state][event];
    setHistory((h) => [...h, target ? `${state} —${event}→ ${target}` : `${state}: ${event} игнорируется — перехода нет`].slice(-5));
    if (target) setState(target);
  }

  const key = flags.map((f) => (f ? 1 : 0)).join('');
  const meaning = VALID[key];

  return (
    <figure className="viz state-machine">
      <figcaption className="viz-title">Автомат загрузки против флагов</figcaption>
      <div className="smv-grid">
        <div>
          <div className="ma-h">конечный автомат</div>
          <div className="smv-states">
            {STATES.map((s) => (
              <div key={s} className={`smv-state ${s === state ? 'on' : ''}`}>
                <code>{s}</code>
                <div className="smv-out">
                  {Object.entries(MACHINE[s]).map(([e, t]) => (
                    <span key={e}>
                      {e} → {t}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <div className="viz-controls smv-events">
            {EVENTS.map((e) => (
              <button key={e} className={`chip ${MACHINE[state][e] ? '' : 'smv-dead'}`} onClick={() => send(e)}>
                {e}
              </button>
            ))}
          </div>
          <div className="cm-log">
            {history.length === 0 ? <span className="muted">Отправляй события. Неподходящие автомат просто игнорирует.</span> : history.map((h, i) => <div key={i}>{h}</div>)}
          </div>
        </div>
        <div>
          <div className="ma-h">три булевых флага</div>
          <div className="smv-flags">
            {FLAGS.map((f, i) => (
              <label key={f} className="cm-check">
                <input type="checkbox" checked={flags[i]} onChange={() => setFlags(flags.map((x, j) => (j === i ? !x : x)))} />{' '}
                <code>{f}</code>
              </label>
            ))}
          </div>
          <div className={`smv-verdict ${meaning ? 'ok' : 'bad'}`}>
            {meaning ? `= ${meaning}` : 'невозможное состояние: что показывать — спиннер, ошибку или данные?'}
          </div>
          <p className="muted small">
            2³ = 8 комбинаций, осмысленных — {Object.keys(VALID).length}. Остальные возникают от одного забытого{' '}
            <code>setIsError(false)</code>. В автомате невозможные состояния непредставимы.
          </p>
        </div>
      </div>
    </figure>
  );
}
