import { useId, useState, type PointerEvent } from 'react';
import { defaults, derivative, FNS, fmt, GROUPS, sample, undefinedSpans, type FnId, type P } from './fplot';

// Урок 42/03: встроенная функция GLSL как график y = f(x) с ползунками параметров и та же функция полосой яркости —
// так её увидит шейдер, если записать результат в цвет (значения обрезаются до 0..1). Под курсором — расчёт по шагам.

const W = 640;
const PH = 280; // высота области графика
const BAND_Y = PH + 18;
const BAND_H = 34;
const H = BAND_Y + BAND_H + 10;
const L = 34; // левое поле под подписи оси y
const R = 10;
const COLS = 160;

// Точка, на которой расчёт показан, пока курсора нет: выбраны «интересные» места (отрицательные x, край, разрыв).
const PROBE: Record<FnId, number> = {
  step: 0.3,
  smoothstep: 0.35,
  fract: -0.25,
  mod: -0.5,
  floor: -1.5,
  ceil: -1.5,
  clamp: 1.4,
  mix: 1.25,
  min: 1,
  max: -0.5,
  abs: -0.5,
  sign: 0,
  pow: -0.5,
  exp: 1,
  log: 0.5,
  sqrt: 2,
  sin: 0.125,
};

const gray = (v: number) => {
  const c = Math.round(Math.min(Math.max(v, 0), 1) * 255);
  return `rgb(${c},${c},${c})`;
};

function ticks(a: number, b: number) {
  const step = b - a > 3.5 ? 1 : 0.5;
  const out: number[] = [];
  for (let t = Math.ceil(a / step) * step; t <= b + 1e-9; t += step) out.push(Math.round(t * 100) / 100);
  return out;
}

export function FunctionPlot({ initial = 'smoothstep', fns, title }: { initial?: FnId; fns?: FnId[]; title?: string }) {
  const [id, setId] = useState<FnId>(initial);
  const [params, setParams] = useState<Partial<Record<FnId, P>>>({});
  const [showD, setShowD] = useState(false);
  const [showGhost, setShowGhost] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const uid = useId().replace(/:/g, '');

  const def = FNS[id];
  const p = params[id] ?? defaults(def);
  const [x0, x1] = def.domain;
  const [y0, y1] = def.range;
  const sx = (x: number) => L + ((x - x0) / (x1 - x0)) * (W - L - R);
  const sy = (y: number) => PH - ((y - y0) / (y1 - y0)) * PH;
  const f = (x: number) => def.f(x, p);
  const jump = (y1 - y0) * 0.25;
  const path = (pts: [number, number][][]) =>
    pts
      .filter((s) => s.length > 1)
      .map((s) => 'M' + s.map(([x, y]) => `${sx(x).toFixed(1)},${sy(y).toFixed(1)}`).join('L'))
      .join('');

  const curve = path(sample(f, def.domain, 600, jump));
  const ghost = def.ghost && showGhost ? path(sample((x) => def.ghost!.f(x, p), def.domain, 600, jump)) : '';
  const dCurve = showD ? path(sample(derivative(f, (x1 - x0) / 4000), def.domain, 600, jump)) : '';
  const bad = undefinedSpans(f, def.domain, 600);
  const whole = def.undefinedWhen?.(p) ?? null;

  const x = hover ?? PROBE[id];
  const y = f(x);
  const groups = GROUPS.map((g) => ({ ...g, fns: g.fns.filter((n) => !fns || fns.includes(n)) })).filter((g) => g.fns.length);

  const setParam = (key: string, v: number) => setParams((s) => ({ ...s, [id]: { ...p, [key]: v } }));
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    if (px < L || px > W - R) return;
    setHover(Math.round((x0 + ((px - L) / (W - L - R)) * (x1 - x0)) * 1000) / 1000);
  };

  return (
    <figure className="viz sh-fplot">
      <figcaption className="viz-title">{title ?? 'Встроенные функции GLSL: график и полоса яркости'}</figcaption>
      <div className="sh-fplot-groups">
        {groups.map((g) => (
          <div key={g.label} className="sh-fplot-group">
            {groups.length > 1 && <span className="sh-fplot-group-label">{g.label}</span>}
            <div className="mp-tabs" role="tablist" aria-label={g.label}>
              {g.fns.map((n) => (
                <button
                  key={n}
                  role="tab"
                  aria-selected={id === n}
                  className={`btn btn-ghost ${id === n ? 'active' : ''}`}
                  onClick={() => {
                    setId(n);
                    setHover(null);
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="sh-rm-controls">
        {def.params.map((q) => (
          <label key={q.key} className="shader-control">
            <span>{q.label}</span>
            <input type="range" min={q.min} max={q.max} step={q.step} value={p[q.key]} onChange={(e) => setParam(q.key, Number(e.target.value))} />
            <code className="shader-control-value">{fmt(p[q.key], 2)}</code>
          </label>
        ))}
        <div className="sh-fplot-toggles">
          <label>
            <input type="checkbox" checked={showD} onChange={(e) => setShowD(e.target.checked)} /> производная (наклон)
          </label>
          {def.ghost && (
            <label>
              <input type="checkbox" checked={showGhost} onChange={(e) => setShowGhost(e.target.checked)} /> сравнить: {def.ghost.label}
            </label>
          )}
        </div>
      </div>

      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="sh-fplot-svg"
        role="img"
        aria-label={`График ${def.call(p)} при x от ${x0} до ${x1} и полоса яркости`}
        onPointerMove={onMove}
        onPointerDown={onMove}
        onPointerLeave={() => setHover(null)}
      >
        <defs>
          <pattern id={`h${uid}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="8" className="sh-fplot-hatch-line" />
          </pattern>
          <clipPath id={`c${uid}`}>
            <rect x={L} y={0} width={W - L - R} height={PH} />
          </clipPath>
        </defs>

        {ticks(x0, x1).map((t) => (
          <g key={`x${t}`}>
            <line x1={sx(t)} x2={sx(t)} y1={0} y2={PH} className={t === 0 ? 'sh-fplot-axis' : 'sh-fplot-grid'} />
            <text x={sx(t)} y={PH + 13} textAnchor="middle" className="sh-fplot-tick">
              {fmt(t)}
            </text>
          </g>
        ))}
        {ticks(y0, y1).map((t) => (
          <g key={`y${t}`}>
            <line x1={L} x2={W - R} y1={sy(t)} y2={sy(t)} className={t === 0 ? 'sh-fplot-axis' : t === 1 ? 'sh-fplot-one' : 'sh-fplot-grid'} />
            <text x={L - 5} y={sy(t) + 4} textAnchor="end" className="sh-fplot-tick">
              {fmt(t)}
            </text>
          </g>
        ))}

        <g clipPath={`url(#c${uid})`}>
          {bad.map(([a, b]) => (
            <rect key={a} x={sx(a)} y={0} width={sx(b) - sx(a)} height={PH} fill={`url(#h${uid})`} />
          ))}
          {ghost && <path d={ghost} className="sh-fplot-ghost" />}
          {dCurve && <path d={dCurve} className="sh-fplot-deriv" />}
          <path d={curve} className="sh-fplot-curve" />
          <line x1={sx(x)} x2={sx(x)} y1={0} y2={PH} className="sh-fplot-probe" />
          {Number.isFinite(y) && <circle cx={sx(x)} cy={sy(y)} r={5} className="sh-fplot-dot" />}
        </g>

        {Array.from({ length: COLS }, (_, i) => {
          const xc = x0 + ((i + 0.5) / COLS) * (x1 - x0);
          const v = f(xc);
          const w = (W - L - R) / COLS;
          return <rect key={i} x={L + i * w} y={BAND_Y} width={w + 0.5} height={BAND_H} fill={Number.isNaN(v) ? '#ff00ff' : gray(v)} />;
        })}
        {Array.from({ length: COLS }, (_, i) => {
          const xc = x0 + ((i + 0.5) / COLS) * (x1 - x0);
          const v = f(xc);
          if (!(v > 1 || v < 0)) return null;
          const w = (W - L - R) / COLS;
          return <rect key={`o${i}`} x={L + i * w} y={BAND_Y + BAND_H} width={w + 0.5} height={4} className={v > 1 ? 'sh-fplot-over' : 'sh-fplot-under'} />;
        })}
        <rect x={L} y={BAND_Y} width={W - L - R} height={BAND_H} className="sh-fplot-band-frame" />
        <line x1={sx(x)} x2={sx(x)} y1={BAND_Y - 3} y2={BAND_Y + BAND_H + 4} className="sh-fplot-probe sh-fplot-probe-band" />
      </svg>

      <div className="sh-raster-info">
        <div>
          <code>float v = {def.call(p)};</code> → при <code>x = {fmt(x)}</code>: <b>{fmt(y)}</b>
          {Number.isNaN(y) ? ' — не определено (штриховка на графике, пурпурный в полосе; настоящий GPU обычно даёт NaN)' : y > 1 || y < 0 ? `, на экране яркость обрежется до ${fmt(Math.min(Math.max(y, 0), 1))}` : ''}
        </div>
        {def.steps(x, p).map((s) => (
          <div key={s}>
            <code>{s}</code>
          </div>
        ))}
        {whole && <div className="sh-fplot-warn">{whole}</div>}
      </div>
      <div className="viz-note">
        {def.note} Полоса внизу — та же функция, записанная в яркость: <code>fragColor = vec4(vec3(v), 1.0)</code> при <code>x = mix({fmt(x0)}, {fmt(x1)}, uv.x)</code>;
        под полосой оранжевым отмечено, где v &gt; 1, синим — где v &lt; 0 (на экране это просто белый и чёрный). Наведи на график — расчёт для этого x.
      </div>
    </figure>
  );
}
