import { useState } from 'react';
import { initTabs, runOp, type Area, type Op, type OpResult, type StorageEventRec } from './storage-tabs';

const TABS = ['A', 'B'];

const QUICK: { label: string; op: Op }[] = [
  { label: "A: войти — setItem('auth', 'u42')", op: { tab: 0, area: 'local', kind: 'set', key: 'auth', value: 'u42' } },
  { label: "B: setItem('theme', 'dark')", op: { tab: 1, area: 'local', kind: 'set', key: 'theme', value: 'dark' } },
  { label: "B: ещё раз setItem('theme', 'dark')", op: { tab: 1, area: 'local', kind: 'set', key: 'theme', value: 'dark' } },
  { label: "A: выйти — removeItem('auth')", op: { tab: 0, area: 'local', kind: 'remove', key: 'auth' } },
  { label: "A: sessionStorage.setItem('filter', 'new')", op: { tab: 0, area: 'session', kind: 'set', key: 'filter', value: 'new' } },
  { label: 'B: localStorage.clear()', op: { tab: 1, area: 'local', kind: 'clear' } },
];

const q = (v: string | null) => (v === null ? 'null' : `'${v}'`);
const AREA = (a: Area) => (a === 'local' ? 'localStorage' : 'sessionStorage');

function call(op: Op) {
  const args = op.kind === 'set' ? `'${op.key}', '${op.value}'` : op.kind === 'remove' ? `'${op.key}'` : '';
  const name = op.kind === 'set' ? 'setItem' : op.kind === 'remove' ? 'removeItem' : 'clear';
  return `${AREA(op.area)}.${name}(${args})`;
}

/** Реакция слушателя из урока: другая вкладка вышла — уходим на /login. */
const reaction = (e: StorageEventRec) => (e.key === 'auth' && e.newValue === null) || e.key === null;

function Table({ rows, empty }: { rows: [string, string][]; empty: string }) {
  if (rows.length === 0) return <p className="sx-empty">{empty}</p>;
  return (
    <table className="sx-table">
      <tbody>
        {rows.map(([k, v]) => (
          <tr key={k}>
            <td>
              <code>{k}</code>
            </td>
            <td>
              <code>"{v}"</code>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** Две вкладки одного сайта: общий localStorage, свой sessionStorage и журнал событий storage. */
export function StorageTabsViz() {
  const [state, setState] = useState(() => initTabs(TABS.length));
  const [last, setLast] = useState<{ op: Op; r: OpResult } | null>(null);
  const [form, setForm] = useState<Op>({ tab: 0, area: 'local', kind: 'set', key: 'lang', value: 'ru' });

  const run = (op: Op) => {
    const r = runOp(state, op);
    setState(r.state);
    setLast({ op, r });
  };
  const reset = () => {
    setState(initTabs(TABS.length));
    setLast(null);
  };

  const panel = (i: number) => (
    <section className={`sx-tab ${last?.op.tab === i ? 'sx-author' : ''} ${last?.r.receivers.includes(i) ? 'sx-got' : ''}`}>
      <h4>
        Вкладка {TABS[i]}
        {last?.op.tab === i && <span className="sx-badge">автор</span>}
        {last?.r.receivers.includes(i) && <span className="sx-badge ok">получила storage</span>}
      </h4>
      <div className="sx-sub">sessionStorage (только этой вкладки)</div>
      <Table rows={state.session[i]} empty="пусто" />
      <div className="sx-sub">журнал событий storage</div>
      {state.logs[i].length === 0 ? (
        <p className="sx-empty">событий не было</p>
      ) : (
        <ol className="sx-log">
          {state.logs[i].map((e, j) => (
            <li key={j} className={j === state.logs[i].length - 1 && last?.r.receivers.includes(i) ? 'sx-new' : ''}>
              <code>
                key {e.key === null ? 'null' : `'${e.key}'`}: {q(e.oldValue)} → {q(e.newValue)}
              </code>
              {reaction(e) && <span className="sx-react">→ location.href = '/login'</span>}
            </li>
          ))}
        </ol>
      )}
    </section>
  );

  return (
    <figure className="viz sx">
      <figcaption className="viz-title">Две вкладки одного сайта: общий localStorage и событие storage</figcaption>
      <div className="cj-buttons" role="group" aria-label="Готовые действия">
        {QUICK.map((b) => (
          <button key={b.label} type="button" className="chip" onClick={() => run(b.op)}>
            {b.label}
          </button>
        ))}
        <button type="button" className="chip" onClick={reset}>
          Сбросить
        </button>
      </div>

      <fieldset className="cs-panel sx-form">
        <legend>Своё действие</legend>
        <select value={form.tab} onChange={(e) => setForm({ ...form, tab: Number(e.target.value) })} aria-label="Вкладка">
          {TABS.map((t, i) => (
            <option key={t} value={i}>
              во вкладке {t}
            </option>
          ))}
        </select>
        <select value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value as Area })} aria-label="Хранилище">
          <option value="local">localStorage</option>
          <option value="session">sessionStorage</option>
        </select>
        <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as Op['kind'] })} aria-label="Метод">
          <option value="set">setItem</option>
          <option value="remove">removeItem</option>
          <option value="clear">clear</option>
        </select>
        {form.kind !== 'clear' && (
          <input className="cj-input" value={form.key} spellCheck={false} aria-label="Ключ" onChange={(e) => setForm({ ...form, key: e.target.value })} />
        )}
        {form.kind === 'set' && (
          <input className="cj-input" value={form.value} spellCheck={false} aria-label="Значение" onChange={(e) => setForm({ ...form, value: e.target.value })} />
        )}
        <button type="button" className="chip active" onClick={() => run(form)}>
          Выполнить
        </button>
      </fieldset>

      <div className="sx-grid">
        {panel(0)}
        <section className="sx-shared">
          <h4>localStorage сайта (один на все вкладки)</h4>
          <Table rows={state.local} empty="пусто" />
        </section>
        {panel(1)}
      </div>

      <div className={`cs-verdict ${last ? (last.r.receivers.length ? 'cs-ok' : 'cs-fail') : ''}`} aria-live="polite">
        {last ? (
          <>
            <div>
              <span className="cs-k">вызов</span>
              <code>
                вкладка {TABS[last.op.tab]}: {call(last.op)}
              </code>
            </div>
            <div>
              <span className="cs-k">событие storage</span>
              <span>
                {last.r.receivers.length
                  ? `получила вкладка ${last.r.receivers.map((i) => TABS[i]).join(', ')}; вкладке ${TABS[last.op.tab]} не приходит — она автор изменения`
                  : `никто: ${last.r.silentReason}`}
              </span>
            </div>
          </>
        ) : (
          <div>
            <span className="cs-k">подсказка</span>
            <span>Нажми «войти» во вкладке A, затем «выйти» — и посмотри, что попадёт в журнал вкладки B.</span>
          </div>
        )}
      </div>
      <p className="viz-note">
        Схема, а не настоящий браузер: событие приходит сразу (в браузере — отдельной задачей чуть позже), а слушатель во
        вкладках — тот, что в уроке: при удалении ключа auth или после clear() уводит на /login.
      </p>
    </figure>
  );
}
