import { useState } from 'react';
import { SCENARIOS, runScenario, type Cell } from './scopes';

function cellView(c: Cell) {
  if (c.state === 'undefined') return <span className="sp-val sp-undef">undefined</span>;
  if (c.state === 'tdz') return <span className="sp-val sp-tdz">‹TDZ›</span>;
  return <span className="sp-val">{c.text}</span>;
}

/** Таблица переменных функции по строкам кода: фаза создания, фаза выполнения и TDZ. */
export function ScopePhases({ scenario = 'hoisting' }: { scenario?: string }) {
  const [id, setId] = useState(SCENARIOS.some((s) => s.id === scenario) ? scenario : SCENARIOS[0].id);
  const [pos, setPos] = useState(0);
  const sc = SCENARIOS.find((s) => s.id === id)!;
  const steps = runScenario(sc);
  const k = Math.min(pos, steps.length - 1);
  const st = steps[k];
  const lines = sc.code.split('\n');
  const outer = Object.entries(sc.outer);
  const bad = Boolean(st.fatal || st.caught || st.hit?.status === 'tdz');

  return (
    <figure className="viz sp">
      <figcaption className="viz-title">{sc.title}</figcaption>
      <div className="cj-buttons" role="group" aria-label="Пример">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            type="button"
            className={`chip ${id === s.id ? 'active' : ''}`}
            onClick={() => {
              setId(s.id);
              setPos(0);
            }}
          >
            {s.label}
          </button>
        ))}
      </div>

      <div className="sp-grid">
        <pre className="sp-code" aria-label="код">
          {lines.map((l, i) => (
            <span key={i} className={`sp-line ${st.lines.includes(i + 1) ? (bad ? 'sp-line-bad' : 'sp-line-on') : ''}`}>
              <i>{i + 1}</i>
              {l}
            </span>
          ))}
        </pre>

        <div className="sp-envs">
          <div className="sp-env">
            <div className="sp-env-name">окружение функции</div>
            {st.env.length === 0 ? (
              <div className="muted small">пусто</div>
            ) : (
              st.env.map((e) => (
                <div
                  key={e.name}
                  className={`sp-row ${st.hit && st.hit.where === 'inner' && st.hit.name === e.name ? (st.hit.status === 'tdz' ? 'sp-hit-bad' : 'sp-hit') : ''}`}
                >
                  <code>
                    <em>{e.kind}</em> {e.name}
                  </code>
                  {cellView(e.cell)}
                </div>
              ))
            )}
            <div className="sp-outer">
              <div className="sp-env-name">↑ внешнее (глобальное)</div>
              {outer.length === 0 ? (
                <div className="muted small">нужных имён нет</div>
              ) : (
                outer.map(([n, v]) => (
                  <div key={n} className={`sp-row ${st.hit?.where === 'outer' && st.hit.name === n ? 'sp-hit' : ''}`}>
                    <code>
                      <em>let</em> {n}
                    </code>
                    <span className="sp-val">{v}</span>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="sp-out">
            <span className="cs-k">вывод</span>
            {st.out.length ? st.out.map((o, i) => <code key={i}>{o}</code>) : <span className="muted small">пока пусто</span>}
          </div>
        </div>
      </div>

      <div className="sp-ctrl">
        <button type="button" className="chip" disabled={k === 0} onClick={() => setPos(k - 1)} aria-label="Шаг назад">
          ←
        </button>
        <input type="range" min={0} max={steps.length - 1} value={k} onChange={(e) => setPos(Number(e.target.value))} aria-label="Шаг" />
        <button type="button" className="chip" disabled={k === steps.length - 1} onClick={() => setPos(k + 1)} aria-label="Шаг вперёд">
          →
        </button>
        <span className="sp-phase" data-phase={st.phase}>
          {st.phase} · {k + 1}/{steps.length}
        </span>
      </div>

      <div className={`cs-verdict ${bad ? 'cs-fail' : 'cs-ok'}`} aria-live="polite">
        <div>
          <span className="cs-k">что происходит</span>
          <span>{st.note}</span>
        </div>
      </div>
      <p className="viz-note">
        Передвигай ползунок: фаза «создание» заводит все записи ещё до первой строки. Красным подсвечивается обращение к имени,
        которое уже есть, но ещё не готово. Это схема работы правил, а не снимок отладчика; вывод сверен в тестах с настоящим запуском.
      </p>
    </figure>
  );
}
