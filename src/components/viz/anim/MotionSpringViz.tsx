import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import type { SpringParams } from './spring';
import { PERIOD_FACTOR, physicsToVisual, springPeak, springValue, visualToPhysics } from './motionSpring';

// Две записи пружины Motion на одном графике. Вертикальная линия visualDuration перетаскивается мышью.
const W = 340;
const H = 210;
const L = 34;
const R = 330;
const TOP = 10;
const BOT = 186;
const Y_MIN = -0.2;
const Y_MAX = 1.6;
const T_MAX = 2.5;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const sy = (y: number) => BOT - ((clamp(y, Y_MIN, Y_MAX) - Y_MIN) / (Y_MAX - Y_MIN)) * (BOT - TOP);
const fmt = (v: number, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toString();

type Mode = 'visual' | 'physics';

/** Меняем visualDuration, сохраняя затухание ζ и массу. */
function withVisualDuration(p: SpringParams, T: number): SpringParams {
  const zeta = p.damping / (2 * Math.sqrt(p.stiffness * p.mass));
  const w0 = (2 * Math.PI) / (PERIOD_FACTOR * T);
  const stiffness = p.mass * w0 * w0;
  return { stiffness, damping: 2 * zeta * Math.sqrt(stiffness * p.mass), mass: p.mass };
}

export function MotionSpringViz() {
  const [mode, setMode] = useState<Mode>('visual');
  const [p, setP] = useState<SpringParams>(() => visualToPhysics(0.5, 0.25));
  const [swift, setSwift] = useState(false);
  const [ball, setBall] = useState<{ t: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const dragging = useRef(false);
  const raf = useRef(0);

  const v = physicsToVisual(p);
  const T = v.visualDuration;
  const tMax = T_MAX; // ось не зависит от T: иначе при перетаскивании линия уезжает вместе с осью
  const sx = (t: number) => L + (t / tMax) * (R - L);
  const curve = (q: SpringParams) => {
    const pts: string[] = [];
    for (let i = 0; i <= 220; i++) {
      const t = (i / 220) * tMax;
      pts.push(`${sx(t).toFixed(1)},${sy(springValue(q, 0, 1, t)).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  const main = useMemo(() => curve(p), [p, tMax]); // eslint-disable-line react-hooks/exhaustive-deps
  const swiftP = visualToPhysics(T, Math.max(0, v.bounce), 1);
  const swiftCurve = useMemo(() => curve(swiftP), [swiftP.stiffness, swiftP.damping, tMax]); // eslint-disable-line react-hooks/exhaustive-deps
  const peak = useMemo(() => springPeak(p, tMax), [p, tMax]);
  const atT = springValue(p, 0, 1, T);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const play = () => {
    cancelAnimationFrame(raf.current);
    const start = performance.now();
    const loop = (now: number) => {
      const t = Math.max(0, now - start) / 1000;
      setBall({ t });
      if (t < tMax) raf.current = requestAnimationFrame(loop);
      else setBall(null);
    };
    setBall({ t: 0 });
    raf.current = requestAnimationFrame(loop);
  };

  const dragTo = (e: PointerEvent<SVGSVGElement>) => {
    const box = svg.current?.getBoundingClientRect();
    if (!box || box.width === 0) return;
    const x = ((e.clientX - box.left) / box.width) * W;
    setP(withVisualDuration(p, clamp(((x - L) / (R - L)) * tMax, 0.1, 1.5)));
  };

  const setVisual = (nextT: number, nextB: number) => setP(visualToPhysics(nextT, nextB));
  const slider = (label: string, value: number, min: number, max: number, step: number, on: (x: number) => void, digits = 2) => (
    <label className="sv-row">
      <span>
        {label} <b>{fmt(value, digits)}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => on(Number(e.target.value))} />
    </label>
  );

  const overdamped = v.zeta > 1.0001;
  const ballX = ball ? springValue(p, 0, 1, ball.t) : 1;

  return (
    <figure className="viz spring-viz msv">
      <figcaption className="viz-title">Пружина Motion: две записи одной кривой</figcaption>
      <div className="fv-top">
        <div className="fv-tabs" role="group" aria-label="Запись параметров">
          <button className={`btn btn-ghost ${mode === 'visual' ? 'active' : ''}`} onClick={() => setMode('visual')}>
            visualDuration + bounce
          </button>
          <button className={`btn btn-ghost ${mode === 'physics' ? 'active' : ''}`} onClick={() => setMode('physics')}>
            stiffness + damping + mass
          </button>
        </div>
      </div>
      <div className="sv-body">
        <svg
          ref={svg}
          viewBox={`0 0 ${W} ${H}`}
          className="sv-svg msv-svg"
          role="img"
          aria-label={`Пружина: visualDuration ${fmt(T)} с, bounce ${fmt(v.bounce)}`}
          onPointerDown={(e) => {
            dragging.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            dragTo(e);
          }}
          onPointerMove={(e) => dragging.current && dragTo(e)}
          onPointerUp={() => (dragging.current = false)}
          onPointerCancel={() => (dragging.current = false)}
        >
          <rect x={L} y={TOP} width={R - L} height={BOT - TOP} className="sv-box" />
          <line x1={L} x2={R} y1={sy(1)} y2={sy(1)} className="sv-target" />
          <line x1={L} x2={R} y1={sy(0)} y2={sy(0)} className="sv-zero" />
          <text x={L - 5} y={sy(1) + 4} textAnchor="end" className="sv-tick">1</text>
          <text x={L - 5} y={sy(0) + 4} textAnchor="end" className="sv-tick">0</text>
          {[0, 0.5, 1, 1.5, 2, 2.5].map((t) => (
            <text key={t} x={sx(t)} y={BOT + 15} textAnchor="middle" className="sv-tick">
              {t}с
            </text>
          ))}
          {swift && <polyline points={swiftCurve} className="sv-tween msv-swift" />}
          <polyline points={main} className="sv-exact" />
          <line x1={sx(T)} x2={sx(T)} y1={TOP} y2={BOT} className="msv-handle" />
          <rect x={sx(T) - 7} y={TOP} width={14} height={BOT - TOP} className="msv-grip" />
          <text x={sx(T) + 4} y={TOP + 12} className="sv-tick">visualDuration ⇄</text>
          <circle cx={sx(T)} cy={sy(atT)} r={3.5} className="msv-dot" />
          {peak.value > 1.001 && (
            <g>
              <circle cx={sx(peak.t)} cy={sy(peak.value)} r={3.5} className="msv-peak" />
              <text x={sx(peak.t)} y={sy(peak.value) - 7} textAnchor="middle" className="sv-tick">
                +{Math.round((peak.value - 1) * 100)}%
              </text>
            </g>
          )}
          {ball && <line x1={sx(ball.t)} x2={sx(ball.t)} y1={TOP} y2={BOT} className="sv-now" />}
        </svg>
        <div className="sv-side">
          {mode === 'visual' ? (
            <>
              {slider('visualDuration, с', T, 0.1, 1.5, 0.01, (x) => setVisual(x, Math.max(0, v.bounce)))}
              {slider('bounce', Math.max(0, v.bounce), 0, 0.9, 0.01, (x) => setVisual(T, x))}
            </>
          ) : (
            <>
              {slider('stiffness k', p.stiffness, 10, 1000, 1, (x) => setP({ ...p, stiffness: x }), 1)}
              {slider('damping c', p.damping, 0, 80, 0.1, (x) => setP({ ...p, damping: x }), 1)}
              {slider('mass m', p.mass, 0.2, 5, 0.1, (x) => setP({ ...p, mass: x }), 1)}
            </>
          )}
          <code className="ec-code msv-code">
            {mode === 'visual'
              ? `{ type: 'spring', visualDuration: ${fmt(T)}, bounce: ${fmt(Math.max(0, v.bounce))} }`
              : `{ type: 'spring', stiffness: ${fmt(p.stiffness, 1)}, damping: ${fmt(p.damping, 1)}, mass: ${fmt(p.mass, 1)} }`}
          </code>
          <div className="sv-stats">
            <span>
              {mode === 'visual' ? (
                <>
                  то же самое: stiffness <b>{fmt(p.stiffness, 1)}</b>, damping <b>{fmt(p.damping, 1)}</b>, mass <b>1</b>
                </>
              ) : overdamped ? (
                <>
                  ζ = <b>{fmt(v.zeta)}</b> &gt; 1: вязкая пружина, у Motion это bounce &lt; 0 (простой формулы обратно нет)
                </>
              ) : (
                <>
                  то же самое: visualDuration <b>{fmt(T)}</b> с, bounce <b>{fmt(v.bounce)}</b>
                </>
              )}
            </span>
            <span>
              ω₀ = 2π / (1.2 · {fmt(T)}) = <b>{fmt(Math.sqrt(p.stiffness / p.mass), 1)}</b> рад/с · ζ = 1 − bounce = <b>{fmt(v.zeta)}</b>
            </span>
            <span>
              в момент visualDuration: <b>{Math.round(atT * 1000) / 10}%</b> пути
            </span>
          </div>
          <label className="sv-row msv-check">
            <input type="checkbox" checked={swift} onChange={(e) => setSwift(e.target.checked)} />
            <span>показать формулу SwiftUI (период = visualDuration, без 1.2)</span>
          </label>
        </div>
      </div>
      <div className="ec-lanes">
        <div className="ec-lane">
          <span className="ec-lane-name">шарик</span>
          <div className="ec-track">
            <div className="ec-run" style={{ transform: `translateX(${clamp(ballX, -0.1, 1.15) * 100}%)` }}>
              <span className="ec-ball ec-eased" />
            </div>
          </div>
        </div>
      </div>
      <div className="sv-actions">
        <button className="btn btn-primary" onClick={play}>
          ▶ Запустить
        </button>
      </div>
      <div className="viz-note">
        Синяя кривая — путь значения 0 → 1. Тяните вертикальную линию: меняется visualDuration, упругость остаётся той же.
        Во второй вкладке те же числа в физической записи — кривая не меняется, меняется только способ её задать.
      </div>
    </figure>
  );
}
