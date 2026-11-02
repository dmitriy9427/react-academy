import { useEffect, useMemo, useRef, useState } from 'react';
import { cubicBezier } from './bezier';
import {
  SPRING_PRESETS,
  dampingRatio,
  omega0,
  regime,
  settleTime,
  simulate,
  springExact,
  springStep,
  springToLinear,
  type Integrator,
  type SpringParams,
  type SpringState,
} from './spring';

const W = 320;
const H = 210;
const L = 34;
const R = 312;
const TOP = 10;
const BOT = 186;
const Y_MIN = -0.4;
const Y_MAX = 1.8;
const FPS = [120, 60, 30, 15];
const REGIME = { under: 'недозатухание: колебания', critical: 'критическое: быстрее всего без перелёта', over: 'перезатухание: медленно, без перелёта' };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const sy = (y: number) => BOT - ((clamp(y, Y_MIN, Y_MAX) - Y_MIN) / (Y_MAX - Y_MIN)) * (BOT - TOP);
const fmt = (v: number, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '∞');

function SpringParamsView() {
  const [p, setP] = useState<SpringParams>(SPRING_PRESETS[0].p);
  const [method, setMethod] = useState<Integrator>('semi');
  const [fps, setFps] = useState(60);
  const [run, setRun] = useState<{ t: number; x: number } | null>(null);
  const [end, setEnd] = useState(0); // где шарик остался после анимации
  const cssBall = useRef<HTMLDivElement>(null);
  const frame = useRef(0);

  const z = dampingRatio(p);
  const settle = useMemo(() => settleTime(p), [p]);
  const T = clamp(Number.isFinite(settle) ? settle * 1.15 : 5, 0.8, 5);
  const sx = (t: number) => L + (t / T) * (R - L);
  const lin = useMemo(() => springToLinear(p), [p]);

  const exact = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 200; i++) {
      const t = (i / 200) * T;
      pts.push(`${(L + (i / 200) * (R - L)).toFixed(1)},${sy(springExact(p, 0, 0, 1, t)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [p, T]);
  const sim = useMemo(() => simulate(p, 0, 1, 1 / fps, T, method), [p, fps, T, method]);
  const blown = sim.some((x) => !Number.isFinite(x) || x > Y_MAX || x < Y_MIN);
  const peak = Math.max(...sim.filter(Number.isFinite));
  const exactPeak = useMemo(() => {
    let m = 0;
    for (let i = 0; i <= 400; i++) m = Math.max(m, springExact(p, 0, 0, 1, (i / 400) * T));
    return m;
  }, [p, T]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const play = () => {
    cancelAnimationFrame(frame.current);
    const el = cssBall.current;
    if (el?.animate) {
      el.getAnimations().forEach((a) => a.cancel());
      try {
        el.animate([{ transform: 'translateX(0%)' }, { transform: 'translateX(100%)' }], { duration: lin.duration, easing: lin.easing, fill: 'forwards' });
      } catch {
        // браузер без linear() — дорожка CSS остаётся на месте
      }
    }
    // фиксированный шаг 1/fps: кадр монитора может быть любым, физика — нет
    const dt = 1 / fps;
    let s: SpringState = { x: 0, v: 0 };
    let t = 0;
    let acc = 0;
    let prev = performance.now();
    const loop = (now: number) => {
      acc += Math.min(0.1, Math.max(0, now - prev) / 1000);
      prev = now;
      while (acc >= dt) {
        s = springStep(s, p, 1, dt, method);
        t += dt;
        acc -= dt;
      }
      setRun({ t, x: s.x });
      const rest = Math.abs(s.x - 1) < 0.001 && Math.abs(s.v) < 0.01;
      if (!rest && t < T && Number.isFinite(s.x)) frame.current = requestAnimationFrame(loop);
      else {
        setRun(null);
        setEnd(Number.isFinite(s.x) ? s.x : 0);
      }
    };
    setRun({ t: 0, x: 0 });
    frame.current = requestAnimationFrame(loop);
  };

  const slider = (key: keyof SpringParams, label: string, min: number, max: number, step: number) => (
    <label className="sv-row">
      <span>
        {label} <b>{p[key]}</b>
      </span>
      <input type="range" min={min} max={max} step={step} value={p[key]} onChange={(e) => setP({ ...p, [key]: Number(e.target.value) })} />
    </label>
  );

  const shortLinear = lin.easing.split(', ').slice(0, 6).join(', ') + `, … ${lin.points} точек)`;

  return (
    <>
      <div className="sv-body">
        <svg viewBox={`0 0 ${W} ${H}`} className="sv-svg" role="img" aria-label={`Положение пружины во времени, ζ = ${fmt(z)}`}>
          <rect x={L} y={TOP} width={R - L} height={BOT - TOP} className="sv-box" />
          <line x1={L} x2={R} y1={sy(1)} y2={sy(1)} className="sv-target" />
          <line x1={L} x2={R} y1={sy(0)} y2={sy(0)} className="sv-zero" />
          <text x={L - 5} y={sy(1) + 4} textAnchor="end" className="sv-tick">1</text>
          <text x={L - 5} y={sy(0) + 4} textAnchor="end" className="sv-tick">0</text>
          {[0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].filter((t) => t <= T).map((t) => (
            <text key={t} x={sx(t)} y={BOT + 15} textAnchor="middle" className="sv-tick">
              {t}с
            </text>
          ))}
          {Number.isFinite(settle) && settle <= T && (
            <g>
              <line x1={sx(settle)} x2={sx(settle)} y1={TOP} y2={BOT} className="sv-settle" />
              <text x={sx(settle) - 4} y={TOP + 12} textAnchor="end" className="sv-tick">
                покой
              </text>
            </g>
          )}
          <polyline points={exact} className="sv-exact" />
          <polyline points={sim.map((x, i) => `${sx(i / fps).toFixed(1)},${sy(x).toFixed(1)}`).join(' ')} className={`sv-sim ${blown ? 'sv-blown' : ''}`} />
          {fps <= 30 && sim.map((x, i) => <circle key={i} cx={sx(i / fps)} cy={sy(x)} r={2} className={`sv-simdot ${blown ? 'sv-blown' : ''}`} />)}
          {run && <line x1={sx(run.t)} x2={sx(run.t)} y1={TOP} y2={BOT} className="sv-now" />}
        </svg>
        <div className="sv-side">
          <div className="sv-presets" role="group" aria-label="Пресеты">
            {SPRING_PRESETS.map((pr) => (
              <button
                key={pr.name}
                className={`btn btn-ghost ${pr.p.stiffness === p.stiffness && pr.p.damping === p.damping && pr.p.mass === p.mass ? 'active' : ''}`}
                onClick={() => setP(pr.p)}
              >
                {pr.name}
              </button>
            ))}
          </div>
          {slider('stiffness', 'жёсткость k', 10, 1000, 10)}
          {slider('damping', 'затухание c', 0, 100, 1)}
          {slider('mass', 'масса m', 0.2, 6, 0.1)}
          <div className="sv-stats">
            <span>
              ζ = <b>{fmt(z)}</b> — {REGIME[regime(p)]}
            </span>
            <span>
              ω₀ = <b>{fmt(omega0(p), 1)}</b> рад/с · перелёт <b>{Math.round(Math.max(0, exactPeak - 1) * 100)}%</b> · покой через <b>{fmt(settle)} с</b>
            </span>
          </div>
          <div className="sv-row2">
            <select value={method} onChange={(e) => setMethod(e.target.value as Integrator)} aria-label="Интегратор">
              <option value="semi">полунеявный Эйлер</option>
              <option value="explicit">явный Эйлер</option>
            </select>
            <select value={fps} onChange={(e) => setFps(Number(e.target.value))} aria-label="Шаг интегрирования">
              {FPS.map((f) => (
                <option key={f} value={f}>
                  шаг 1/{f} с
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <div className="ec-lanes">
        <div className="ec-lane">
          <span className="ec-lane-name">JS-шаги</span>
          <div className="ec-track">
            <div className="ec-run" style={{ transform: `translateX(${clamp(run?.x ?? end, -0.12, 1.12) * 100}%)` }}>
              <span className="ec-ball ec-eased" />
            </div>
          </div>
        </div>
        <div className="ec-lane">
          <span className="ec-lane-name">linear()</span>
          <div className="ec-track">
            <div className="ec-run" ref={cssBall}>
              <span className="ec-ball ec-css" />
            </div>
          </div>
        </div>
      </div>
      <div className="sv-actions">
        <button className="btn btn-primary" onClick={play} disabled={!!run}>
          ▶ Запустить
        </button>
        <code className="ec-code">
          transition: transform {lin.duration}ms {shortLinear};
        </code>
      </div>
      <div className="viz-note">
        {blown
          ? 'Явный Эйлер на крупном шаге раскачал пружину: каждый шаг добавляет энергию, и точки улетают за график. Полунеявный на том же шаге устойчив.'
          : method === 'explicit' && peak > exactPeak + 0.02
            ? `Явный Эйлер перелетает сильнее точного решения (${Math.round((peak - 1) * 100)}% против ${Math.round(Math.max(0, exactPeak - 1) * 100)}%): ошибка шага копится как лишняя энергия.`
            : 'Сплошная — точное решение, фиолетовая — то, что посчитает анимация шагами 1/fps. «JS-шаги» — интегратор в rAF, «linear()» — та же пружина, зашитая в CSS-кривую.'}
      </div>
    </>
  );
}

// ---------- прерывание: пружина против анимации с длительностью ----------

const TWEEN_MS = 600;
const tweenEase = cubicBezier(0.2, 0, 0, 1);
const INTERRUPT_SPRING: SpringParams = { stiffness: 170, damping: 20, mass: 1 };
const HISTORY = 3; // секунд на графике
type Sample = { t: number; spring: number; tween: number };

function SpringInterrupt() {
  const [target, setTarget] = useState(0);
  const [view, setView] = useState({ spring: 0, tween: 0, vs: 0, vt: 0 });
  const [hist, setHist] = useState<Sample[]>([]);
  const sim = useRef({
    spring: { x: 0, v: 0 } as SpringState,
    tween: { from: 0, to: 0, start: 0, x: 0 },
    t: 0,
    hist: [] as Sample[],
    prev: 0,
    moving: false,
  });
  const frame = useRef(0);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const loop = (now: number) => {
    const s = sim.current;
    const dt = Math.min(0.05, Math.max(0, now - s.prev) / 1000);
    s.prev = now;
    const steps = Math.max(1, Math.round(dt / (1 / 240)));
    const prevTween = s.tween.x;
    for (let i = 0; i < steps; i++) s.spring = springStep(s.spring, INTERRUPT_SPRING, s.tween.to, dt / steps);
    s.t += dt;
    const k = clamp((s.t - s.tween.start) / (TWEEN_MS / 1000), 0, 1);
    s.tween.x = s.tween.from + (s.tween.to - s.tween.from) * tweenEase(k);
    s.hist = [...s.hist.filter((h) => h.t > s.t - HISTORY), { t: s.t, spring: s.spring.x, tween: s.tween.x }];
    setHist(s.hist);
    setView({ spring: s.spring.x, tween: s.tween.x, vs: s.spring.v, vt: dt ? (s.tween.x - prevTween) / dt : 0 });
    const rest = Math.abs(s.spring.x - s.tween.to) < 0.001 && Math.abs(s.spring.v) < 0.01 && k >= 1;
    if (rest) s.moving = false;
    else frame.current = requestAnimationFrame(loop);
  };

  const retarget = (to: number) => {
    const s = sim.current;
    // длительность: старт заново из текущей точки с нулевой скоростью; пружина просто получает новую цель
    s.tween = { from: s.tween.x, to, start: s.t, x: s.tween.x };
    setTarget(to);
    if (!s.moving) {
      s.moving = true;
      s.prev = performance.now();
      frame.current = requestAnimationFrame(loop);
    }
  };

  const t1 = hist.length ? hist[hist.length - 1].t : 0;
  const hx = (t: number) => L + ((t - (t1 - HISTORY)) / HISTORY) * (R - L);
  const hy = (x: number) => BOT - (clamp(x, -0.15, 1.15) + 0.15) / 1.3 * (BOT - TOP);
  const line = (key: 'spring' | 'tween') => hist.map((h) => `${hx(h.t).toFixed(1)},${hy(h[key]).toFixed(1)}`).join(' ');
  const pct = (x: number) => `translateX(${clamp(x, -0.12, 1.12) * 100}%)`;

  return (
    <>
      <div className="sv-actions">
        <button className="btn btn-primary" onClick={() => retarget(target === 1 ? 0 : 1)}>
          {target === 1 ? '← Назад' : 'Вперёд →'}
        </button>
        <button className="btn btn-ghost" onClick={() => retarget(0.5)}>
          В середину
        </button>
        <span className="sv-hint">Жмите посреди движения — так пользователь «передумывает».</span>
      </div>
      <div className="ec-lanes">
        <div className="ec-lane">
          <span className="ec-lane-name">пружина</span>
          <div className="ec-track">
            <div className="ec-run" style={{ transform: pct(view.spring) }}>
              <span className="ec-ball ec-eased" />
            </div>
          </div>
        </div>
        <div className="ec-lane">
          <span className="ec-lane-name">{TWEEN_MS} мс</span>
          <div className="ec-track">
            <div className="ec-run" style={{ transform: pct(view.tween) }}>
              <span className="ec-ball ec-linear" />
            </div>
          </div>
        </div>
      </div>
      <svg viewBox={`0 0 ${W} ${H - 10}`} className="sv-svg sv-hist" role="img" aria-label="Положение за последние 3 секунды">
        <rect x={L} y={TOP} width={R - L} height={BOT - TOP} className="sv-box" />
        {[0, 0.5, 1].map((y) => (
          <g key={y}>
            <line x1={L} x2={R} y1={hy(y)} y2={hy(y)} className="sv-zero" />
            <text x={L - 5} y={hy(y) + 4} textAnchor="end" className="sv-tick">
              {y}
            </text>
          </g>
        ))}
        <polyline points={line('tween')} className="sv-tween" />
        <polyline points={line('spring')} className="sv-exact" />
        <text x={R - 4} y={BOT - 6} textAnchor="end" className="sv-tick">
          последние {HISTORY} с →
        </text>
      </svg>
      <div className="viz-note" aria-live="off">
        Скорость: пружина <b>{fmt(view.vs)}</b>, длительность <b>{fmt(view.vt)}</b> (доли пути в секунду). При смене цели
        серая линия ломается углом — анимация с длительностью стартует заново с нулевой скоростью. Синяя гнётся плавно:
        пружина сохраняет скорость и просто тянется к новой цели.
      </div>
    </>
  );
}

/**
 * Пружина вживую. «Параметры» — жёсткость, затухание, масса, режимы ζ, явный и полунеявный Эйлер на разном шаге,
 * та же пружина как CSS linear(). «Прерывание» — смена цели посреди движения: пружина против длительности.
 */
export function SpringViz({ mode: initialMode = 'params', title }: { mode?: 'params' | 'interrupt'; title?: string }) {
  const [mode, setMode] = useState(initialMode);
  return (
    <figure className="viz spring-viz">
      <figcaption className="viz-title">{title ?? 'Пружина: m·a = −k·x − c·v'}</figcaption>
      <div className="fv-top">
        <div className="fv-tabs" role="group" aria-label="Режим">
          <button className={`btn btn-ghost ${mode === 'params' ? 'active' : ''}`} onClick={() => setMode('params')}>
            Параметры
          </button>
          <button className={`btn btn-ghost ${mode === 'interrupt' ? 'active' : ''}`} onClick={() => setMode('interrupt')}>
            Прерывание
          </button>
        </div>
      </div>
      {mode === 'params' ? <SpringParamsView /> : <SpringInterrupt />}
    </figure>
  );
}
