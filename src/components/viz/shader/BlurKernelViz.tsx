import { useState } from 'react';
import { linearTaps, samplesPerPixel, weights1D, weights2D, type BlurMode, type KernelKind } from './blur';

// Урок 42/17: ядро размытия. Сетка — веса 2D-ядра (это же «отклик на одну яркую точку»: размытие одного белого
// пикселя рисует само ядро), столбики — веса строки. Режимы: 2D за проход, разделимо (строка, потом столбец),
// разделимо с линейной выборкой (пара texel — одна выборка texture()).

const MODES: [BlurMode, string][] = [
  ['2d', '2D за один проход'],
  ['separable', 'Разделимо: 2 прохода'],
  ['linear', '+ линейная выборка'],
];
const GRID = 300;
const BW = 380;
const BH = 210;
const f3 = (n: number) => n.toFixed(3);
const f4 = (n: number) => (n < 0.0005 ? n.toExponential(1) : n.toFixed(4));
const HD = 1920 * 1080;

export function BlurKernelViz({ title }: { title?: string }) {
  const [kind, setKind] = useState<KernelKind>('gauss');
  const [mode, setMode] = useState<BlurMode>('separable');
  const [radius, setRadius] = useState(4);
  const [sigma, setSigma] = useState(2);
  const [hover, setHover] = useState<[number, number] | null>(null);

  const w = weights1D(kind, radius, sigma);
  const k2 = weights2D(w);
  const n = w.length;
  const cell = GRID / n;
  const max = Math.max(...w) ** 2;
  const taps = linearTaps(w);
  const samples = samplesPerPixel(radius, mode);
  const sum1 = w.reduce((a, b) => a + b, 0);
  const sum2 = k2.flat().reduce((a, b) => a + b, 0);
  const tail = kind === 'gauss' ? Math.exp(-(radius * radius) / (2 * sigma * sigma)) : 1;

  // столбики: ось x — смещение от −radius до +radius
  const bx = (o: number) => 20 + ((o + radius + 0.5) / n) * (BW - 40);
  const barW = ((BW - 40) / n) * 0.7;
  const wMax = Math.max(...w, ...(mode === 'linear' ? taps.map((t) => t.weight) : []));
  const by = (v: number) => BH - 24 - (v / wMax) * (BH - 54);

  const hx = hover ? hover[0] - radius : 0;
  const hy = hover ? radius - hover[1] : 0;

  return (
    <figure className="viz sh-blur">
      <figcaption className="viz-title">{title ?? 'Ядро размытия: веса соседей и сколько выборок это стоит'}</figcaption>
      <div className="sh-blur-tabs">
        <div className="mp-tabs" role="tablist" aria-label="Форма ядра">
          {(['box', 'gauss'] as KernelKind[]).map((k) => (
            <button key={k} role="tab" aria-selected={kind === k} className={`btn btn-ghost ${kind === k ? 'active' : ''}`} onClick={() => setKind(k)}>
              {k === 'box' ? 'Box (поровну)' : 'Гаусс'}
            </button>
          ))}
        </div>
        <div className="mp-tabs" role="tablist" aria-label="Как считать">
          {MODES.map(([m, label]) => (
            <button key={m} role="tab" aria-selected={mode === m} className={`btn btn-ghost ${mode === m ? 'active' : ''}`} onClick={() => setMode(m)}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="sh-rm-controls">
        <label className="shader-control">
          <span>Радиус r</span>
          <input type="range" min={1} max={8} value={radius} onChange={(e) => setRadius(Number(e.target.value))} />
          <code className="shader-control-value">
            {radius} → ядро {n}×{n}
          </code>
        </label>
        {kind === 'gauss' && (
          <label className="shader-control">
            <span>σ (ширина колокола)</span>
            <input type="range" min={0.5} max={6} step={0.1} value={sigma} onChange={(e) => setSigma(Number(e.target.value))} />
            <code className="shader-control-value">{sigma.toFixed(1)}</code>
          </label>
        )}
      </div>
      <div className="sh-blur-pics">
        <svg viewBox={`0 0 ${GRID} ${GRID}`} className="sh-blur-grid" role="img" aria-label={`Веса 2D-ядра ${n}×${n}`} onPointerLeave={() => setHover(null)}>
          {k2.map((row, j) =>
            row.map((v, i) => (
              <g key={`${i}-${j}`} onPointerEnter={() => setHover([i, j])} onPointerDown={() => setHover([i, j])}>
                <rect x={i * cell} y={j * cell} width={cell} height={cell} className="sh-blur-cell" fillOpacity={0.08 + 0.92 * (v / max)} />
                {n <= 7 && (
                  <text x={(i + 0.5) * cell} y={(j + 0.5) * cell + 4} textAnchor="middle" className="sh-blur-num">
                    {f3(v)}
                  </text>
                )}
              </g>
            )),
          )}
          {mode !== '2d' && (
            <>
              <rect x={0} y={radius * cell} width={GRID} height={cell} className="sh-blur-pass1" />
              <rect x={radius * cell} y={0} width={cell} height={GRID} className="sh-blur-pass2" />
            </>
          )}
          <rect x={radius * cell} y={radius * cell} width={cell} height={cell} className="sh-blur-center" />
          {hover && <rect x={hover[0] * cell} y={hover[1] * cell} width={cell} height={cell} className="sh-blur-hover" />}
        </svg>
        <svg viewBox={`0 0 ${BW} ${BH}`} className="sh-blur-bars" role="img" aria-label="Веса одной строки ядра">
          <line x1={10} x2={BW - 10} y1={BH - 24} y2={BH - 24} className="sh-blur-axis" />
          {w.map((v, i) => {
            const o = i - radius;
            return (
              <g key={i}>
                <rect x={bx(o) - barW / 2} y={by(v)} width={barW} height={BH - 24 - by(v)} className={mode === 'linear' ? 'sh-blur-bar sh-blur-bar-dim' : 'sh-blur-bar'} />
                <text x={bx(o)} y={BH - 8} textAnchor="middle" className="sh-blur-tick">
                  {o}
                </text>
                {n <= 9 && mode !== 'linear' && (
                  <text x={bx(o)} y={by(v) - 4} textAnchor="middle" className="sh-blur-tick">
                    {f3(v)}
                  </text>
                )}
              </g>
            );
          })}
          {mode === 'linear' &&
            taps.map((t, i) => (
              <g key={i}>
                <line x1={bx(t.offset)} x2={bx(t.offset)} y1={BH - 24} y2={by(t.weight)} className="sh-blur-tap" />
                <circle cx={bx(t.offset)} cy={by(t.weight)} r={4.5} className="sh-blur-tap-dot" />
                {taps.length <= 7 && (
                  <text x={bx(t.offset)} y={by(t.weight) - 8} textAnchor="middle" className="sh-blur-tick">
                    {t.offset === 0 ? '0' : t.offset.toFixed(2)}
                  </text>
                )}
              </g>
            ))}
        </svg>
      </div>
      <div className="sh-raster-info">
        {hover ? (
          <div>
            Клетка (dx = {hx}, dy = {hy}): вес <code>w({hx})·w({hy}) = {f4(w[hx + radius])} · {f4(w[hy + radius])} = {f4(k2[hover[1]][hover[0]])}</code> —
            такую долю цвета этого соседа получит центральный пиксель.
          </div>
        ) : (
          <div className="viz-note">Наведи на клетку сетки: увидишь, как её вес складывается из весов строки и столбца.</div>
        )}
        <div>
          Сумма весов строки <code>{f3(sum1)}</code>, всего ядра <code>{f3(sum2)}</code> — при сумме 1 размытие не меняет среднюю яркость.
          {kind === 'gauss' && (
            <>
              {' '}
              Вес на краю (|dx| = r) до деления — <code>{f4(tail)}</code>
              {tail > 0.2
                ? ': колокол обрезан, края ядра ещё весомые — увеличь r или уменьши σ (без потерь — r ≈ 3σ).'
                : tail > 0.05
                  ? ': край ещё заметен. r ≈ 2σ — дешёвый компромисс (так в задачах урока), без потерь — r ≈ 3σ.'
                  : '.'}
            </>
          )}
        </div>
        <div>
          {mode === '2d' && (
            <>
              Один проход читает все {n}×{n} = <b>{samples}</b> соседей.
            </>
          )}
          {mode === 'separable' && (
            <>
              Проход 1 размывает по строке (оранжевая полоса), проход 2 — результат по столбцу (синяя): {n} + {n} = <b>{samples}</b> выборок вместо{' '}
              {n * n}. Работает, потому что вес клетки — произведение w(dx)·w(dy).
            </>
          )}
          {mode === 'linear' && (
            <>
              Точки — выборки texture() между центрами texel: билинейный фильтр сам смешивает пару соседей в нужной пропорции. На строку —{' '}
              {taps.length} выборок вместо {n}, за два прохода <b>{samples}</b>.
            </>
          )}{' '}
          На кадр 1920×1080 это {((samples * HD) / 1e6).toFixed(0)} млн выборок.
        </div>
      </div>
      <div className="viz-note">
        Сетка — это и «картинка размытия одной яркой точки»: свёртка белого пикселя на чёрном фоне рисует само ядро.
      </div>
    </figure>
  );
}
