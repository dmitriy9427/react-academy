import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { elastic, POWER, releaseVelocity, throwCurve, VELOCITY_WINDOW, type Sample, type ThrowCurve } from './drag';

// Дорожка: мировые координаты Motion (x элемента), граница 0…400.
const WMIN = -160;
const WMAX = 560;
const BOUNDS = { min: 0, max: 400 };
const SNAP = 150;
const TW = 360;
const TH = 84;
const PAD = 10;
const LANE = 52; // ось дорожки
const BOX = 36; // сторона квадрата в мировых px
const tx = (x: number) => PAD + ((x - WMIN) / (WMAX - WMIN)) * (TW - 2 * PAD);
// за краем дорожки квадрат прижимается к краю (без границ бросок улетает далеко)
const onTrack = (x: number) => Math.min(WMAX - BOX / 2, Math.max(WMIN + BOX / 2, x));
const ELASTICS = [0, 0.35, 0.5, 1];

// Окно скорости: последние 400 мс жеста.
const VW = 360;
const VH = 130;
const VL = 40;
const VR = 350;
const VT = 12;
const VB = 96;
const SPAN = 400;

// График броска.
const GW = 360;
const GH = 170;
const GL = 40;
const GR = 350;
const GT = 10;
const GB = 146;

const fmt = (v: number, d = 0) => (Number.isFinite(v) ? Number(v.toFixed(d)).toString() : '—');

// Пример урока: x 0…80 за 160 мс; «с паузой» — тот же жест и 150 мс неподвижно.
const LESSON: Sample[] = [0, 20, 40, 60, 80, 100, 120, 140, 160].map((t, i) => ({ t, x: [0, 2, 4, 6, 8, 20, 35, 55, 80][i] }));
const PAUSED: Sample[] = [...LESSON, { t: 210, x: 80 }, { t: 260, x: 80 }, { t: 310, x: 80 }];

type Phase = 'idle' | 'drag' | 'throw';

/**
 * Перетаскивание Motion: палец и элемент на дорожке с границами (резинка dragElastic), окно скорости 100 мс
 * в момент отпускания и бросок к цели x + 0.8·v (настоящий генератор inertia, как в drag: τ = 750 мс,
 * у границы — пружина). Переключатели dragElastic, dragMomentum, привязка modifyTarget, границы.
 */
export function DragViz() {
  const [e, setE] = useState(0.35);
  const [momentum, setMomentum] = useState(true);
  const [snapOn, setSnapOn] = useState(false);
  const [boundsOn, setBoundsOn] = useState(true);
  const [x, setX] = useState(0); // элемент
  const [finger, setFinger] = useState<number | null>(null); // палец (x без границ)
  const [phase, setPhase] = useState<Phase>('idle');
  const [samples, setSamples] = useState<Sample[]>([]);
  const [release, setRelease] = useState<{ x: number; v: ReturnType<typeof releaseVelocity>; curve: ThrowCurve } | null>(null);
  const [now, setNow] = useState<number | null>(null); // мс от отпускания
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<{ id: number; origin: number; start: number; t0: number } | null>(null);
  const raf = useRef(0);
  const live = useRef<Sample[]>([]);
  const xRef = useRef(0);
  const fingerRef = useRef(0);
  xRef.current = x;

  const bounds = boundsOn ? BOUNDS : null;
  const settings = { bounds, elastic: e, momentum, snap: snapOn ? SNAP : 0 };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const stop = () => {
    cancelAnimationFrame(raf.current);
    drag.current = null;
  };

  const play = (from: number, hist: Sample[]) => {
    const v = releaseVelocity(hist);
    const curve = throwCurve(from, v.v, settings);
    setRelease({ x: from, v, curve });
    setFinger(null);
    setPhase('throw');
    const pts = curve.points;
    const t0 = performance.now();
    const tick = (ms: number) => {
      const t = Math.max(0, ms - t0);
      const i = Math.min(pts.length - 1, Math.floor(t / (pts[1]?.t ?? 1)));
      const a = pts[i];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const k = b.t > a.t ? Math.min(1, (t - a.t) / (b.t - a.t)) : 0;
      setX(a.x + (b.x - a.x) * k);
      setNow(Math.min(t, curve.duration));
      if (t < curve.duration) raf.current = requestAnimationFrame(tick);
      else {
        setX(curve.end);
        setPhase('idle');
      }
    };
    raf.current = requestAnimationFrame(tick);
  };

  const toWorld = (clientX: number) => {
    const r = svg.current!.getBoundingClientRect();
    const sx = ((clientX - r.left) / r.width) * TW;
    return WMIN + ((sx - PAD) / (TW - 2 * PAD)) * (WMAX - WMIN);
  };

  // Motion пишет точку пальца каждый кадр, пока жест идёт (frame.update(updatePoint, true)), даже без движения.
  const record = (ms: number) => {
    const d = drag.current;
    if (!d) return;
    live.current = [...live.current, { t: Math.max(live.current.at(-1)!.t, ms - d.t0), x: fingerRef.current }];
    setSamples(live.current);
    raf.current = requestAnimationFrame(record);
  };

  const onDown = (ev: PointerEvent<SVGGElement>) => {
    if (ev.button !== 0) return;
    stop();
    ev.currentTarget.setPointerCapture(ev.pointerId);
    const origin = xRef.current;
    const t0 = performance.now();
    drag.current = { id: ev.pointerId, origin, start: toWorld(ev.clientX), t0 };
    fingerRef.current = origin;
    live.current = [{ t: 0, x: origin }];
    setSamples(live.current);
    setFinger(origin);
    setRelease(null);
    setNow(null);
    setPhase('drag');
    raf.current = requestAnimationFrame(record);
  };
  const onMove = (ev: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d || ev.pointerId !== d.id) return;
    const f = d.origin + toWorld(ev.clientX) - d.start;
    fingerRef.current = f;
    setFinger(f);
    setX(elastic(f, bounds, e));
  };
  const onUp = (ev: PointerEvent<SVGGElement>) => {
    const d = drag.current;
    if (!d || ev.pointerId !== d.id) return;
    cancelAnimationFrame(raf.current);
    drag.current = null;
    // точку отпускания Motion отдельно не пишет: скорость — по записям кадров
    play(xRef.current, live.current);
  };

  const preset = (hist: Sample[]) => {
    stop();
    setSamples(hist);
    const f = hist.at(-1)!.x;
    setX(elastic(f, bounds, e));
    play(elastic(f, bounds, e), hist);
  };
  const reset = () => {
    stop();
    setX(0);
    setFinger(null);
    setSamples([]);
    setRelease(null);
    setNow(null);
    setPhase('idle');
  };

  // ---------- окно скорости ----------
  const vel = release?.v ?? releaseVelocity(samples);
  const lastT = samples.at(-1)?.t ?? 0;
  const shown = samples.filter((s) => s.t >= lastT - SPAN);
  const xs = shown.map((s) => s.x);
  const vMin = Math.min(...xs, 0);
  const vMax = Math.max(...xs, vMin + 40);
  const vx = (t: number) => VL + ((t - (lastT - SPAN)) / SPAN) * (VR - VL);
  const vy = (v: number) => VB - ((v - vMin) / (vMax - vMin)) * (VB - VT);
  const sample = samples[vel.sample];
  const last = samples.at(-1);

  // ---------- график броска ----------
  const c = release?.curve;
  const gT = Math.max(c?.duration ?? 0, 1200);
  // шкала — по самой кривой и границам; далёкая цель (бросок в стенку) не сплющивает кривую, а подписывается у края
  const core = c ? [...c.points.map((p) => p.x), ...(bounds ? [bounds.min, bounds.max] : [])] : [0, 400];
  const span = Math.max(...core) - Math.min(...core);
  const near = (v: number) => v >= Math.min(...core) - span - 100 && v <= Math.max(...core) + span + 100;
  const gVals = c ? [...core, ...[c.ideal, c.target].filter(near)] : core;
  const gMin = Math.min(...gVals) - 20;
  const gMax = Math.max(...gVals) + 20;
  const clampY = (v: number) => Math.min(gMax, Math.max(gMin, v));
  const gx = (t: number) => GL + (t / gT) * (GR - GL);
  const gy = (v: number) => GB - ((v - gMin) / (gMax - gMin)) * (GB - GT);
  const gStep = gMax - gMin > 1500 ? 500 : gMax - gMin > 600 ? 200 : 100;
  const gTicks: number[] = [];
  for (let v = Math.ceil(gMin / gStep) * gStep; v <= gMax; v += gStep) gTicks.push(v);
  const tTicks = [0, 500, 1000, 1500, 2000, 3000, 4000, 5000, 6000].filter((t) => t <= gT);

  const outside = bounds && finger !== null && (finger < bounds.min || finger > bounds.max);
  const extra = outside ? (finger! > bounds!.max ? finger! - bounds!.max : finger! - bounds!.min) : 0;
  const wall = outside ? (finger! > bounds!.max ? bounds!.max : bounds!.min) : 0;
  const snapTicks = snapOn ? Array.from({ length: 9 }, (_, i) => (i - 1) * SNAP).filter((p) => p >= WMIN && p <= WMAX) : [];
  const reasonText =
    vel.reason === 'window'
      ? `самая поздняя запись старше последней больше чем на ${VELOCITY_WINDOW} мс`
      : vel.reason === 'first'
        ? `жест короче ${VELOCITY_WINDOW} мс — берётся первая запись`
        : vel.reason === 'second'
          ? 'подержал и метнул: первая запись старше на 200+ мс — берётся вторая'
          : 'записей меньше двух';

  return (
    <figure className="viz drag-viz">
      <figcaption className="viz-title">Перетаскивание Motion: резинка, скорость при отпускании, бросок</figcaption>

      <svg
        ref={svg}
        viewBox={`0 0 ${TW} ${TH}`}
        className="dv-track"
        role="img"
        aria-label={`Дорожка: элемент в x = ${fmt(x)}${bounds ? ', границы 0 и 400' : ', без границ'}`}
      >
        {bounds && <rect x={tx(bounds.min) - 3} y={LANE - 26} width={tx(bounds.max) - tx(bounds.min) + 6} height={40} rx={6} className="dv-area" />}
        <line x1={tx(WMIN)} x2={tx(WMAX)} y1={LANE} y2={LANE} className="dv-lane" />
        {[-100, 0, 100, 200, 300, 400, 500].map((p) => (
          <text key={p} x={tx(p)} y={TH - 4} textAnchor="middle" className="sv-tick">
            {p}
          </text>
        ))}
        {snapTicks.map((p) => (
          <line key={p} x1={tx(p)} x2={tx(p)} y1={LANE - 4} y2={LANE + 4} className="dv-snap" />
        ))}
        {bounds && (
          <>
            <line x1={tx(bounds.min)} x2={tx(bounds.min)} y1={LANE - 30} y2={LANE + 16} className="tw-bound" />
            <line x1={tx(bounds.max)} x2={tx(bounds.max)} y1={LANE - 30} y2={LANE + 16} className="tw-bound" />
          </>
        )}
        {c && phase !== 'drag' && (
          <>
            <line x1={tx(onTrack(c.ideal))} x2={tx(onTrack(c.ideal))} y1={LANE - 22} y2={LANE + 10} className="tw-ghost" />
            <text x={Math.min(TW - 30, Math.max(30, tx(onTrack(c.ideal))))} y={10} textAnchor="middle" className="sv-tick">
              x + 0.8·v
            </text>
          </>
        )}
        {finger !== null && Math.abs(finger - x) > 0.5 && (
          <line x1={tx(onTrack(x))} x2={tx(onTrack(finger))} y1={LANE - 8} y2={LANE - 8} className="dv-pull" />
        )}
        <g
          className={`dv-handle${phase === 'drag' ? ' dv-dragging' : ''}`}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          data-testid="drag-box"
        >
          <rect x={tx(onTrack(x) - BOX / 2)} y={LANE - 22} width={tx(BOX) - tx(0)} height={tx(BOX) - tx(0)} rx={4} className="dv-box" />
          <rect x={tx(onTrack(x) - BOX / 2) - 12} y={LANE - 36} width={tx(BOX) - tx(0) + 24} height={52} fill="transparent" />
        </g>
        {finger !== null && <circle cx={tx(onTrack(finger))} cy={LANE - 8} r={5} className="dv-finger" />}
      </svg>

      <div className="sv-presets dv-controls">
        <span className="dv-label">dragElastic</span>
        {ELASTICS.map((v) => (
          <button key={v} className={`btn${e === v ? ' active' : ''}`} onClick={() => setE(v)}>
            {v}
          </button>
        ))}
        <label>
          <input type="checkbox" checked={momentum} onChange={(ev) => setMomentum(ev.target.checked)} /> dragMomentum
        </label>
        <label>
          <input type="checkbox" checked={snapOn} onChange={(ev) => setSnapOn(ev.target.checked)} /> привязка к {SNAP}
        </label>
        <label>
          <input type="checkbox" checked={boundsOn} onChange={(ev) => setBoundsOn(ev.target.checked)} /> границы 0…400
        </label>
      </div>
      <div className="sv-actions">
        <button className="btn" onClick={() => preset(LESSON)}>
          ▶ Пример урока: 0 → 80 за 160 мс
        </button>
        <button className="btn" onClick={() => preset(PAUSED)}>
          ▶ То же + пауза 150 мс
        </button>
        <button className="btn" onClick={reset}>
          ↺ В ноль
        </button>
      </div>
      <p className="sv-hint dv-status" aria-live="polite">
        {phase === 'drag'
          ? outside
            ? `Палец за границей на ${fmt(Math.abs(extra))} px → элемент ${fmt(wall)} + ${fmt(extra)} · ${e} = ${fmt(x)}`
            : `Тащим: палец и элемент вместе, x = ${fmt(x)}`
          : phase === 'throw' && now !== null
            ? `Бросок: t = ${fmt(now)} мс, x = ${fmt(x)}`
            : release
              ? `Остановился в x = ${fmt(x)}`
              : 'Тяните фиолетовый квадрат за край зоны и отпускайте — или запустите пример.'}
      </p>

      <div className="dv-panels">
        <div>
          <div className="dv-sub">Окно скорости {VELOCITY_WINDOW} мс{phase === 'drag' ? ' (если отпустить сейчас)' : ''}</div>
          <svg viewBox={`0 0 ${VW} ${VH}`} className="sv-svg" role="img" aria-label={`Скорость при отпускании: ${fmt(vel.v)} px/с`}>
            <rect x={VL} y={VT} width={VR - VL} height={VB - VT} className="sv-box" />
            {last && <rect x={vx(lastT - VELOCITY_WINDOW)} y={VT} width={vx(lastT) - vx(lastT - VELOCITY_WINDOW)} height={VB - VT} className="dv-window" />}
            {[-400, -300, -200, -100, 0].map((d) => (
              <text key={d} x={vx(lastT + d)} y={VB + 12} textAnchor="middle" className="sv-tick">
                {d}
              </text>
            ))}
            <text x={VL} y={VH - 2} className="sv-tick">
              мс до отпускания; ↑ x пальца
            </text>
            <text x={VL - 4} y={vy(vMax) + 3} textAnchor="end" className="sv-tick">
              {fmt(vMax)}
            </text>
            <text x={VL - 4} y={vy(vMin) + 3} textAnchor="end" className="sv-tick">
              {fmt(vMin)}
            </text>
            {shown.length > 1 && <polyline points={shown.map((s) => `${vx(s.t)},${vy(s.x)}`).join(' ')} className="dv-path" />}
            {shown.map((s, i) => (
              <circle key={i} cx={vx(s.t)} cy={vy(s.x)} r={2} className="dv-pt" />
            ))}
            {sample && last && sample !== last && sample.t >= lastT - SPAN && (
              <>
                <line x1={vx(sample.t)} y1={vy(sample.x)} x2={vx(last.t)} y2={vy(last.x)} className="dv-slope" />
                <circle cx={vx(sample.t)} cy={vy(sample.x)} r={4} className="dv-sample" />
                <text x={vx(sample.t)} y={vy(sample.x) - 7} textAnchor="middle" className="sv-tick">
                  sample
                </text>
              </>
            )}
            {last && (
              <>
                <circle cx={vx(last.t)} cy={vy(last.x)} r={4} className="dv-last" />
                <text x={vx(last.t) - 4} y={vy(last.x) - 7} textAnchor="end" className="sv-tick">
                  last
                </text>
              </>
            )}
          </svg>
          <div className="sv-stats">
            {sample && last ? (
              <>
                <span>
                  v = ({fmt(last.x)} − {fmt(sample.x)}) / {fmt((last.t - sample.t) / 1000, 3)} с = <b>{fmt(vel.v)} px/с</b>
                </span>
                <span>{reasonText}</span>
              </>
            ) : (
              <span>Записей пока нет: здесь появятся точки пальца по времени.</span>
            )}
          </div>
        </div>

        <div>
          <div className="dv-sub">Бросок после отпускания: x(t)</div>
          <svg viewBox={`0 0 ${GW} ${GH}`} className="sv-svg" role="img" aria-label={c ? `Бросок из ${fmt(release!.x)} в ${fmt(c.end)}` : 'Броска ещё не было'}>
            <rect x={GL} y={GT} width={GR - GL} height={GB - GT} className="sv-box" />
            {gTicks.map((v) => (
              <g key={v}>
                <line x1={GL} x2={GR} y1={gy(v)} y2={gy(v)} className="tw-grid" />
                <text x={GL - 4} y={gy(v) + 3} textAnchor="end" className="sv-tick">
                  {v}
                </text>
              </g>
            ))}
            {tTicks.map((t) => (
              <text key={t} x={gx(t)} y={GB + 12} textAnchor="middle" className="sv-tick">
                {t / 1000}с
              </text>
            ))}
            {bounds &&
              [bounds.min, bounds.max].map((b) => (
                <line key={b} x1={GL} x2={GR} y1={gy(b)} y2={gy(b)} className="tw-bound" />
              ))}
            {c && (
              <>
                <line x1={GL} x2={GR} y1={gy(clampY(c.ideal))} y2={gy(clampY(c.ideal))} className="tw-ghost" />
                <text x={GR - 3} y={c.ideal < gMin ? gy(gMin) - 3 : gy(clampY(c.ideal)) + (c.ideal > gMax ? 10 : -3)} textAnchor="end" className="sv-tick">
                  {c.ideal > gMax ? '↑ ' : c.ideal < gMin ? '↓ ' : ''}x + {POWER}·v = {fmt(c.ideal)}
                </text>
                {c.target !== c.ideal && (
                  <>
                    <line x1={GL} x2={GR} y1={gy(clampY(c.target))} y2={gy(clampY(c.target))} className="dv-target" />
                    <text x={GR - 3} y={gy(clampY(c.target)) + 10} textAnchor="end" className="sv-tick dv-target-t">
                      привязка: {fmt(c.target)}
                    </text>
                  </>
                )}
                {c.hitAt !== null && c.hitAt > 0 && <line x1={gx(c.hitAt)} x2={gx(c.hitAt)} y1={GT} y2={GB} className="tw-mark" />}
                {c.hitAt !== null && c.hitAt > 0 && (
                  <text x={gx(c.hitAt) + 3} y={GB - 4} className="sv-tick">
                    граница → пружина
                  </text>
                )}
                <polyline points={c.points.map((p) => `${gx(p.t)},${gy(p.x)}`).join(' ')} className="sv-exact" />
                {now !== null && <circle cx={gx(now)} cy={gy(x)} r={4} className="tw-now" />}
              </>
            )}
            {!c && (
              <text x={(GL + GR) / 2} y={(GT + GB) / 2} textAnchor="middle" className="sv-tick">
                отпустите квадрат — здесь будет кривая
              </text>
            )}
          </svg>
          <div className="sv-stats">
            {c ? (
              <>
                <span>
                  цель: {fmt(release!.x)} + {POWER} · {fmt(c.velocity)} = <b>{fmt(c.ideal)}</b>
                  {!momentum && ' (dragMomentum выключен — скорость 0)'}
                </span>
                {c.target !== c.ideal && (
                  <span>
                    modifyTarget: round({fmt(c.ideal)} / {SNAP}) · {SNAP} = <b>{fmt(c.target)}</b>
                  </span>
                )}
                <span>
                  остановился в <b>{fmt(c.end)}</b> через <b>{fmt(c.duration)} мс</b>
                  {c.hitAt === 0 ? ' — отпустили за границей: сразу пружина к ней' : c.hitAt !== null ? `, граница на ${fmt(c.hitAt)} мс` : ''}
                </span>
              </>
            ) : (
              <span>τ = 750 мс: каждые 750 мс остаётся ≈ 37 % пути до цели.</span>
            )}
          </div>
        </div>
      </div>

      <div className="viz-note">
        Сиреневая точка — палец, квадрат — элемент. Внутри зоны они вместе; за границей элемент проходит только долю{' '}
        <code>dragElastic</code> лишнего пути. Точку пальца Motion записывает каждый кадр, пока жест идёт, даже если палец стоит, — поэтому пауза
        гасит бросок. Скорость считается по пальцу, а не по элементу: последняя запись и самая поздняя из тех, что старше
        неё больше чем на {VELOCITY_WINDOW} мс (полоса окна). Бросок — настоящий генератор{' '}
        <code>inertia</code> из Motion с настройками <code>drag</code>: цель <code>x + 0.8·v</code>, экспонента с τ = 750 мс,
        у границы — пружина (при <code>dragElastic 0</code> — сверхжёсткая, «стенка»). Как и <code>drag="x"</code>, дорожка
        ставит <code>touch-action: pan-y</code>: пальцем вверх-вниз страница прокручивается, вбок — тянется квадрат.
      </div>
    </figure>
  );
}
