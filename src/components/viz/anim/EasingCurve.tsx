import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { EASING_PRESETS, bezierCss, cubicBezier, type Bezier } from './bezier';

const S = 220; // сторона единичного квадрата в координатах SVG
const LEFT = 40;
const BASE = 310; // y-координата линии «значение 0»
const W = 300;
const Y_MIN = -0.4;
const Y_MAX = 1.4;

const px = (x: number) => LEFT + x * S;
const py = (y: number) => BASE - y * S;
const round = (v: number) => Math.round(v * 100) / 100;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Редактор cubic-bezier: тяни ручки P1 и P2, крути шкалу времени или жми ▶.
 * Шарик с кривой бежит рядом с линейным и с настоящим CSS-переходом на той же функции.
 */
export function EasingCurve({ initial = 'ease', title }: { initial?: string | Bezier; title?: string }) {
  const start = typeof initial === 'string' ? (EASING_PRESETS.find((p) => p.name === initial)?.pts ?? EASING_PRESETS[1].pts) : initial;
  const [pts, setPts] = useState<Bezier>(start);
  const [p, setP] = useState(0.5); // доля времени
  const [duration, setDuration] = useState(1200);
  const [playing, setPlaying] = useState(false);
  const svgRef = useRef<SVGSVGElement>(null);
  const cssBall = useRef<HTMLDivElement>(null);
  const drag = useRef<0 | 1 | null>(null);

  const ease = useMemo(() => cubicBezier(...pts), [pts]);
  const css = bezierCss(pts);
  const value = ease(p);
  const [x1, y1, x2, y2] = pts;
  const overshoot = y1 > 1 || y1 < 0 || y2 > 1 || y2 < 0;

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      // отметка кадра rAF может быть раньше performance.now() в момент запуска — без нижней границы p < 0
      const k = clamp((now - t0) / duration, 0, 1);
      setP(k);
      if (k < 1) frame = requestAnimationFrame(loop);
      else setPlaying(false);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing, duration]);

  const play = () => {
    const el = cssBall.current;
    if (el) {
      // сброс без перехода, принудительный reflow, затем переход — иначе браузер склеит два изменения в одно
      el.style.transition = 'none';
      el.style.transform = 'translateX(0%)';
      el.getBoundingClientRect();
      el.style.transition = `transform ${duration}ms ${css}`;
      el.style.transform = 'translateX(100%)';
    }
    setP(0);
    setPlaying(true);
  };

  // move получает текущие координаты ручки: при быстрых нажатиях стрелок замыкание видело бы устаревшие pts
  const setHandle = (i: 0 | 1, move: (x: number, y: number) => [number, number]) =>
    setPts((old) => {
      const [x, y] = move(old[i * 2], old[i * 2 + 1]);
      const next = [...old] as Bezier;
      next[i * 2] = round(clamp(x, 0, 1));
      next[i * 2 + 1] = round(clamp(y, Y_MIN, Y_MAX));
      return next;
    });

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    if (drag.current === null || !svgRef.current) return;
    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    setHandle(drag.current, () => [(pt.x - LEFT) / S, (BASE - pt.y) / S]);
  };

  const onKey = (i: 0 | 1) => (e: KeyboardEvent) => {
    const step = e.shiftKey ? 0.1 : 0.01;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] }[e.key];
    if (!d) return;
    e.preventDefault();
    setHandle(i, (x, y) => [x + d[0], y + d[1]]);
  };

  const handle = (i: 0 | 1, hx: number, hy: number, ax: number, ay: number) => (
    <g>
      <line x1={px(ax)} y1={py(ay)} x2={px(hx)} y2={py(hy)} className="ec-arm" />
      <circle
        cx={px(hx)}
        cy={py(hy)}
        r={9}
        className={`ec-handle ec-h${i + 1}`}
        tabIndex={0}
        role="slider"
        aria-label={`Ручка P${i + 1}: x ${hx}, y ${hy}. Стрелки двигают, Shift — шаг 0.1`}
        aria-valuenow={hy}
        onPointerDown={(e) => {
          drag.current = i;
          svgRef.current?.setPointerCapture(e.pointerId);
        }}
        onKeyDown={onKey(i)}
      />
      <text x={px(hx) + 12} y={py(hy) - 10} className="ec-hlabel">
        P{i + 1}
      </text>
    </g>
  );

  const lane = (name: string, v: number, kind: string) => (
    <div className="ec-lane">
      <span className="ec-lane-name">{name}</span>
      <div className="ec-track">
        <div className="ec-run" style={{ transform: `translateX(${v * 100}%)` }}>
          <span className={`ec-ball ec-${kind}`} />
        </div>
      </div>
    </div>
  );

  return (
    <figure className="viz easing-curve">
      <figcaption className="viz-title">{title ?? 'Кривая easing: тяни ручки P1 и P2'}</figcaption>
      <div className="ec-body">
        <svg
          ref={svgRef}
          viewBox={`0 ${py(Y_MAX) - 6} ${W} ${py(Y_MIN) - py(Y_MAX) + 30}`}
          className="ec-svg"
          onPointerMove={onMove}
          onPointerUp={() => (drag.current = null)}
          onPointerCancel={() => (drag.current = null)}
          role="group"
          aria-label={`График ${css}`}
        >
          <rect x={px(0)} y={py(1)} width={S} height={S} className="ec-box" />
          <line x1={px(0)} y1={py(0)} x2={px(1)} y2={py(1)} className="ec-linear" />
          <text x={px(0.5)} y={py(0) + 22} textAnchor="middle" className="ec-axis">
            время →
          </text>
          <text x={px(0) - 8} y={py(0.5)} textAnchor="middle" className="ec-axis" transform={`rotate(-90 ${px(0) - 8} ${py(0.5)})`}>
            значение →
          </text>
          <text x={px(0) - 6} y={py(1) + 4} textAnchor="end" className="ec-tick">1</text>
          <text x={px(0) - 6} y={py(0) + 4} textAnchor="end" className="ec-tick">0</text>
          <line x1={px(p)} y1={py(Y_MIN)} x2={px(p)} y2={py(Y_MAX)} className="ec-now" />
          <path d={`M${px(0)} ${py(0)} C${px(x1)} ${py(y1)} ${px(x2)} ${py(y2)} ${px(1)} ${py(1)}`} className="ec-curve" />
          {handle(0, x1, y1, 0, 0)}
          {handle(1, x2, y2, 1, 1)}
          <circle cx={px(p)} cy={py(value)} r={5} className="ec-dot" />
        </svg>
        <div className="ec-side">
          <div className="ec-presets" role="group" aria-label="Пресеты">
            {EASING_PRESETS.map((pr) => (
              <button key={pr.name} className={`btn btn-ghost ${css === pr.css ? 'active' : ''}`} onClick={() => setPts(pr.pts)}>
                {pr.name}
              </button>
            ))}
          </div>
          <code className="ec-code">transition: transform {duration}ms {css};</code>
          <label className="ec-row">
            <span>время {Math.round(p * 100)}%</span>
            <input type="range" min={0} max={1} step={0.01} value={p} onChange={(e) => setP(Number(e.target.value))} disabled={playing} />
          </label>
          <div className="ec-row">
            <span>значение</span>
            <strong className={value > 1 || value < 0 ? 'ec-over' : undefined}>{value.toFixed(3)}</strong>
          </div>
          <label className="ec-row">
            <span>длительность</span>
            <select value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
              {[300, 600, 1200, 2400].map((d) => (
                <option key={d} value={d}>
                  {d} мс
                </option>
              ))}
            </select>
          </label>
          <button className="btn btn-primary" onClick={play} disabled={playing}>
            ▶ Запустить
          </button>
        </div>
      </div>
      <div className="ec-lanes">
        {lane('linear', p, 'linear')}
        {lane('кривая', value, 'eased')}
        <div className="ec-lane">
          <span className="ec-lane-name">CSS</span>
          <div className="ec-track">
            <div className="ec-run" ref={cssBall}>
              <span className="ec-ball ec-css" />
            </div>
          </div>
        </div>
      </div>
      <div className="viz-note">
        {overshoot
          ? 'y ручки вне [0, 1] — значение выходит за пределы: шарик проскакивает цель (или откатывается назад) и возвращается.'
          : 'По горизонтали — доля времени, по вертикали — доля пути. Круче кривая — быстрее движение; полого — медленно. Строка «CSS» — настоящий transition браузера на той же функции.'}
      </div>
    </figure>
  );
}
