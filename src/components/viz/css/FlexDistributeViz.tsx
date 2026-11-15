import { useLayoutEffect, useRef, useState } from 'react';
import { distributeFlex, type FlexItem } from './flex';

type State = { container: number; items: Required<Omit<FlexItem, 'max'>>[] };

const PRESETS: { label: string; s: State }[] = [
  {
    label: 'рост 1 : 2 : 1',
    s: { container: 600, items: [{ basis: 100, grow: 1, shrink: 1, min: 0 }, { basis: 200, grow: 2, shrink: 1, min: 0 }, { basis: 100, grow: 1, shrink: 1, min: 0 }] },
  },
  {
    label: 'flex: 1 у всех',
    s: { container: 600, items: [{ basis: 0, grow: 1, shrink: 1, min: 0 }, { basis: 0, grow: 1, shrink: 1, min: 0 }, { basis: 0, grow: 1, shrink: 1, min: 0 }] },
  },
  {
    label: 'сжатие 1 : 1 : 2',
    s: { container: 300, items: [{ basis: 200, grow: 0, shrink: 1, min: 0 }, { basis: 200, grow: 0, shrink: 1, min: 0 }, { basis: 200, grow: 0, shrink: 2, min: 0 }] },
  },
  {
    label: 'min-width мешает',
    s: { container: 300, items: [{ basis: 200, grow: 0, shrink: 1, min: 0 }, { basis: 200, grow: 0, shrink: 1, min: 0 }, { basis: 200, grow: 0, shrink: 2, min: 100 }] },
  },
  {
    label: 'сумма grow < 1',
    s: { container: 600, items: [{ basis: 100, grow: 0.25, shrink: 1, min: 0 }, { basis: 100, grow: 0.25, shrink: 1, min: 0 }, { basis: 100, grow: 0, shrink: 1, min: 0 }] },
  },
];

const STAGE = 720; // логическая ширина сцены в px
const FACTORS = [0, 0.25, 0.5, 1, 2, 3];
const r1 = (v: number) => String(Math.round(v * 10) / 10);
const sign = (v: number) => (v > 0 ? `+${r1(v)}` : r1(v));

/** Распределение свободного места во flex: ползунки → расчёт по формуле и настоящий display:flex рядом. */
export function FlexDistributeViz() {
  const [s, setS] = useState<State>(PRESETS[0].s);
  const [real, setReal] = useState<number[]>([]);
  const [scale, setScale] = useState(1);
  const boxRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const res = distributeFlex(s.container, s.items);
  const grow = res.mode === 'grow';
  const sumBasis = s.items.reduce((a, it) => a + it.basis, 0);
  const first = res.rounds[0];
  const weight = (i: number) => (grow ? s.items[i].grow : s.items[i].shrink * s.items[i].basis);
  const sumW = first ? first.active.reduce((a, i) => a + weight(i), 0) : 0;

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (box) setReal([...box.children].map((el) => (el as HTMLElement).getBoundingClientRect().width / scale));
  }, [s, scale]);

  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, wrap.clientWidth / STAGE)));
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  const set = (i: number, key: keyof State['items'][number], v: number) =>
    setS((p) => ({ ...p, items: p.items.map((it, j) => (j === i ? { ...it, [key]: v } : it)) }));

  const same = real.length === 3 && res.sizes.every((m, i) => Math.abs(m - real[i]) < 0.1);
  const offsets = res.sizes.map((_, i) => res.sizes.slice(0, i).reduce((a, b) => a + b, 0));

  return (
    <figure className="viz flex-dist">
      <figcaption className="viz-title">Как flex делит свободное место</figcaption>

      <div className="fd-presets">
        {PRESETS.map((p) => (
          <button key={p.label} className="chip" onClick={() => setS(p.s)}>
            {p.label}
          </button>
        ))}
      </div>

      <label className="fd-container">
        <span>
          ширина контейнера: <b>{s.container}px</b>
        </span>
        <input
          type="range"
          min={150}
          max={700}
          step={10}
          value={s.container}
          onChange={(e) => setS((p) => ({ ...p, container: Number(e.target.value) }))}
        />
      </label>

      <div className="fd-items">
        {s.items.map((it, i) => (
          <fieldset key={i} className={`fd-item fd-c${i}`}>
            <legend>элемент {i + 1}</legend>
            <label>
              <span>
                flex-basis <b>{it.basis}px</b>
              </span>
              <input type="range" min={0} max={400} step={10} value={it.basis} onChange={(e) => set(i, 'basis', Number(e.target.value))} />
            </label>
            <label>
              <span>
                min-width <b>{it.min}px</b>
              </span>
              <input type="range" min={0} max={200} step={10} value={it.min} onChange={(e) => set(i, 'min', Number(e.target.value))} />
            </label>
            <div className="fd-selects">
              <label>
                <span>grow</span>
                <select value={it.grow} onChange={(e) => set(i, 'grow', Number(e.target.value))}>
                  {FACTORS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
              <label>
                <span>shrink</span>
                <select value={it.shrink} onChange={(e) => set(i, 'shrink', Number(e.target.value))}>
                  {FACTORS.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
              </label>
            </div>
            <code className="fd-css">
              flex: {it.grow} {it.shrink} {it.basis}px;{it.min ? ` min-width: ${it.min}px;` : ''}
            </code>
          </fieldset>
        ))}
      </div>

      <p className="fd-sum">
        свободно = {s.container} − ({s.items.map((it) => it.basis).join(' + ')}) ={' '}
        <b className={res.free >= 0 ? 'fd-pos' : 'fd-neg'}>{sign(res.free)}px</b> →{' '}
        {grow ? (
          <>
            место <b>лишнее</b>: делим по <code>flex-grow</code>
          </>
        ) : (
          <>
            места <b>не хватает</b>: отнимаем по <code>flex-shrink × flex-basis</code>
          </>
        )}
        {sumBasis === s.container && ' (ровно — никто не меняется)'}
      </p>

      <div className="fd-table-wrap">
        <table className="fd-table">
          <thead>
            <tr>
              <th>элемент</th>
              <th>basis</th>
              <th>{grow ? 'grow' : 'shrink × basis'}</th>
              <th>доля</th>
              <th>{grow ? 'прибавка' : 'вычет'}</th>
              <th>по формуле</th>
              <th>итог</th>
            </tr>
          </thead>
          <tbody>
            {s.items.map((it, i) => {
              const active = first?.active.includes(i);
              const w = weight(i);
              return (
                <tr key={i}>
                  <td>
                    <span className={`fd-dot fd-c${i}`} /> {i + 1}
                  </td>
                  <td>{it.basis}</td>
                  <td>{active ? (grow ? r1(w) : `${it.shrink} × ${it.basis} = ${r1(w)}`) : '— (0)'}</td>
                  <td>{active && sumW > 0 ? `${r1(w)} / ${r1(sumW)}` : '0'}</td>
                  <td>{active && first ? sign(first.raw[i] - it.basis) : '0'}</td>
                  <td>{active && first ? r1(first.raw[i]) : it.basis}</td>
                  <td className={first && Math.abs((active ? first.raw[i] : it.basis) - res.sizes[i]) > 0.01 ? 'fd-changed' : ''}>
                    <b>{r1(res.sizes[i])}</b>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {res.rounds.length > 1 && (
        <ol className="fd-rounds">
          {res.rounds.slice(0, -1).map((r, k) => (
            <li key={k}>
              Раунд {k + 1}: элемент {r.violated.map((i) => i + 1).join(', ')} получил бы{' '}
              {r.violated.map((i) => r1(r.raw[i])).join(', ')}px, но упёрся в{' '}
              {r.violated.map((i) => (r.raw[i] < res.sizes[i] ? `min-width ${s.items[i].min}px` : 'ограничение')).join(', ')} —
              его замораживают, а остаток ({sign(res.rounds[k + 1].free)}px) делят заново между остальными.
            </li>
          ))}
        </ol>
      )}
      {sumW > 0 && sumW < 1 && grow && (
        <p className="fd-note">
          Сумма grow = {r1(sumW)} &lt; 1: раздаётся только {r1(sumW)} от свободного места ({r1(first!.free)}px), остальное
          остаётся пустым.
        </p>
      )}

      <div className="fd-stage-wrap" ref={wrapRef} style={{ height: 2 * 46 * scale + 36 }}>
        <div className="fd-row-label">по формуле</div>
        <div className="fd-stage" style={{ transform: `scale(${scale})` }}>
          <div className="fd-frame" style={{ width: s.container }} />
          {res.sizes.map((w, i) => (
            <div key={i} className={`fd-bar fd-c${i}`} style={{ left: offsets[i], width: w }}>
              {w >= 34 ? r1(w) : ''}
            </div>
          ))}
        </div>
        <div className="fd-row-label" style={{ top: 46 * scale + 18 }}>
          настоящий <code>display: flex</code> {real.length === 3 && (same ? <span className="fd-pos">✓ совпадает</span> : <span className="fd-neg">≠</span>)}
        </div>
        <div className="fd-stage" style={{ transform: `scale(${scale})`, top: 46 * scale + 36 }}>
          <div className="fd-real" ref={boxRef} style={{ width: s.container }}>
            {s.items.map((it, i) => (
              <div
                key={i}
                className={`fd-bar-real fd-c${i}`}
                style={{ flex: `${it.grow} ${it.shrink} ${it.basis}px`, minWidth: it.min }}
              >
                {real[i] !== undefined && real[i] >= 34 ? r1(real[i]) : ''}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="viz-note">
        Пунктир — граница контейнера. Если элементы не влезают (shrink = 0 или min-width), они вылезают за пунктир, как и в
        настоящей вёрстке. Нижний ряд — не рисунок, а настоящие div с этими стилями: браузер считает сам.
      </p>
    </figure>
  );
}
