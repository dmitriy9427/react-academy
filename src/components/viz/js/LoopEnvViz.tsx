import { useState } from 'react';
import { loopCode, loopSteps, type LoopMode } from './loopenv';

const MODES: { id: LoopMode; label: string }[] = [
  { id: 'var', label: 'for (var i …)' },
  { id: 'let', label: 'for (let i …)' },
  { id: 'outer', label: 'let i; for (i = …)' },
];

/** Цикл с таймерами по шагам: какие окружения создаются и на какое смотрит каждый колбэк. */
export function LoopEnvViz({ mode = 'var' }: { mode?: LoopMode }) {
  const [m, setM] = useState<LoopMode>(mode);
  const [n, setN] = useState(3);
  const [pos, setPos] = useState(0);
  const steps = loopSteps(m, n);
  const k = Math.min(pos, steps.length - 1);
  const st = steps[k];
  const last = k === steps.length - 1;

  return (
    <figure className="viz lv">
      <figcaption className="viz-title">Окружения цикла и колбэки таймеров</figcaption>
      <div className="cj-buttons" role="group" aria-label="Вариант цикла">
        {MODES.map((o) => (
          <button
            key={o.id}
            type="button"
            className={`chip ${m === o.id ? 'active' : ''}`}
            onClick={() => {
              setM(o.id);
              setPos(0);
            }}
          >
            {o.label}
          </button>
        ))}
        <label className="lv-n">
          итераций
          <select
            value={n}
            onChange={(e) => {
              setN(Number(e.target.value));
              setPos(0);
            }}
          >
            {[2, 3, 4, 5].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
      </div>

      <pre className="sp-code lv-code" aria-label="код">
        {loopCode(m, n)}
      </pre>

      <div className="lv-envs">
        {st.envs.map((e) => {
          const cbs = st.callbacks.map((c, idx) => ({ c, idx })).filter((x) => x.c === e.id);
          return (
            <div key={e.id} className={`lv-env ${st.current === e.id ? 'lv-cur' : ''}`}>
              <div className="lv-env-name">{e.id}</div>
              <div className="lv-i">
                <code>i</code>
                <b>{e.i}</b>
              </div>
              <div className="lv-cbs">
                {cbs.length === 0 ? <span className="muted small">никто не смотрит</span> : cbs.map((x) => <span key={x.idx} className="lv-cb">ƒ{x.idx}</span>)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="sp-out">
        <span className="cs-k">вывод таймеров</span>
        {st.out.length ? st.out.map((o, i) => <code key={i}>{o}</code>) : <span className="muted small">таймеры ещё не сработали</span>}
      </div>

      <div className="sp-ctrl">
        <button type="button" className="chip" disabled={k === 0} onClick={() => setPos(k - 1)} aria-label="Шаг назад">
          ←
        </button>
        <input type="range" min={0} max={steps.length - 1} value={k} onChange={(e) => setPos(Number(e.target.value))} aria-label="Шаг" />
        <button type="button" className="chip" disabled={last} onClick={() => setPos(k + 1)} aria-label="Шаг вперёд">
          →
        </button>
        <span className="sp-phase">
          шаг {k + 1}/{steps.length}
        </span>
      </div>

      <div className={`cs-verdict ${st.tone === 'fail' ? 'cs-fail' : 'cs-ok'}`} aria-live="polite">
        <div>
          <span className="cs-k">что происходит</span>
          <span>{st.note.replace(/`/g, '')}</span>
        </div>
      </div>
      <p className="viz-note">
        ƒ0, ƒ1, … — колбэки по порядку создания. Карточка — одно окружение; под ней те колбэки, что на него ссылаются. Схема работы
        правил из спецификации; результаты сверены в тестах с настоящим запуском.
      </p>
    </figure>
  );
}
