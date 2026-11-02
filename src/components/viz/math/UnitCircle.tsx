import { useEffect, useRef, useState } from 'react';
import { Arrow, Plane, planeGeom } from './Plane';
import { fmt, type V2 } from './math2d';

type Mode = 'wave' | 'polar';

const TAU = Math.PI * 2;
const deg = (rad: number) => `${fmt((rad * 180) / Math.PI, 1)}°`;
const WAVE_W = 300;
const WAVE_H = 150;

/**
 * Тригонометрия как движение по кругу: точка на единичной окружности, её тени на осях — cos и sin,
 * и те же числа как волны во времени. Режим «полярные» — atan2 и (r, θ) для любой точки.
 */
export function UnitCircle({ initial = 'wave', title }: { initial?: Mode; title?: string }) {
  const [mode, setMode] = useState<Mode>(initial);
  const [theta, setTheta] = useState(Math.PI / 6);
  const [playing, setPlaying] = useState(false);
  const [p, setP] = useState<V2>([-2, 1.5]);
  const geom = planeGeom(mode === 'wave' ? 1.5 : 4);
  const last = useRef(0);

  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    last.current = performance.now();
    const loop = (now: number) => {
      // угол растёт от времени, а не от числа кадров: скорость одинакова на 60 и 120 Гц
      const dt = Math.min(0.1, Math.max(0, (now - last.current) / 1000));
      last.current = now;
      setTheta((t) => (t + dt * 1.2) % TAU);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [playing]);

  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const unit = geom.size / (2 * geom.range);

  // волны: по x — угол 0…2π, по y — значение −1…1
  const wx = (t: number) => 24 + (t / TAU) * (WAVE_W - 34);
  const wy = (v: number) => WAVE_H / 2 - v * (WAVE_H / 2 - 14);
  const wave = (f: (t: number) => number) =>
    Array.from({ length: 121 }, (_, i) => {
      const t = (i / 120) * TAU;
      return `${i ? 'L' : 'M'}${wx(t).toFixed(1)} ${wy(f(t)).toFixed(1)}`;
    }).join(' ');

  const r = Math.hypot(p[0], p[1]);
  const a2 = Math.atan2(p[1], p[0]);
  const naive = p[0] === 0 ? NaN : Math.atan(p[1] / p[0]);

  return (
    <figure className="viz unit-circle">
      <figcaption className="viz-title">{title ?? 'Единичная окружность: sin и cos как круг и как волна'}</figcaption>
      <div className="mp-tabs" role="tablist">
        {(
          [
            ['wave', 'круг и волна'],
            ['polar', 'atan2 и полярные'],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={mode === id} className={`btn btn-ghost ${mode === id ? 'active' : ''}`} onClick={() => setMode(id)}>
            {label}
          </button>
        ))}
      </div>
      {mode === 'wave' ? (
        <div className="mp-body">
          <Plane
            geom={geom}
            label="Единичная окружность"
            handles={[
              {
                id: 'p',
                at: [c, s],
                label: 'θ',
                className: 'mp-tone-a',
                // тянем точку — берём только её угол, радиус всегда 1
                onChange: (update) => {
                  setPlaying(false);
                  setTheta((t) => {
                    const [x, y] = update([Math.cos(t), Math.sin(t)]);
                    return (Math.atan2(y, x) + TAU) % TAU;
                  });
                },
              },
            ]}
          >
            <circle cx={geom.x(0)} cy={geom.y(0)} r={unit} className="mp-unit" />
            <path
              d={`M${geom.x(0.35)} ${geom.y(0)} A${0.35 * unit} ${0.35 * unit} 0 ${theta > Math.PI ? 1 : 0} 0 ${geom.x(0.35 * c)} ${geom.y(0.35 * s)}`}
              className="mp-arc"
            />
            <line x1={geom.x(c)} y1={geom.y(0)} x2={geom.x(c)} y2={geom.y(s)} className="mp-proj mp-tone-b" />
            <line x1={geom.x(0)} y1={geom.y(s)} x2={geom.x(c)} y2={geom.y(s)} className="mp-proj mp-tone-c" />
            <line x1={geom.x(0)} y1={geom.y(0)} x2={geom.x(c)} y2={geom.y(0)} className="mp-shadow mp-tone-c" />
            <line x1={geom.x(0)} y1={geom.y(0)} x2={geom.x(0)} y2={geom.y(s)} className="mp-shadow mp-tone-b" />
            <Arrow geom={geom} to={[c, s]} tone="a" />
          </Plane>
          <div className="mp-side">
            <svg viewBox={`0 0 ${WAVE_W} ${WAVE_H}`} className="mp-wave" aria-label={`Волны: sin θ = ${fmt(s)}, cos θ = ${fmt(c)}`}>
              <line x1={wx(0)} y1={wy(0)} x2={wx(TAU)} y2={wy(0)} className="mp-axis" />
              <line x1={wx(0)} y1={wy(1)} x2={wx(0)} y2={wy(-1)} className="mp-axis" />
              {[Math.PI / 2, Math.PI, (3 * Math.PI) / 2, TAU].map((t, i) => (
                <text key={t} x={wx(t)} y={WAVE_H - 2} textAnchor="middle" className="mp-tick">
                  {['π/2', 'π', '3π/2', '2π'][i]}
                </text>
              ))}
              <path d={wave(Math.cos)} className="mp-curve mp-tone-c" />
              <path d={wave(Math.sin)} className="mp-curve mp-tone-b" />
              <line x1={wx(theta)} y1={wy(1.1)} x2={wx(theta)} y2={wy(-1.1)} className="mp-guide" />
              <circle cx={wx(theta)} cy={wy(s)} r={4} className="mp-dot mp-tone-b" />
              <circle cx={wx(theta)} cy={wy(c)} r={4} className="mp-dot mp-tone-c" />
            </svg>
            <dl className="mp-readout">
              <div>
                <dt>θ</dt>
                <dd>
                  {fmt(theta)} рад = {deg(theta)}
                </dd>
              </div>
              <div>
                <dt className="mp-tone-c">cos θ (x точки)</dt>
                <dd>{fmt(c, 3)}</dd>
              </div>
              <div>
                <dt className="mp-tone-b">sin θ (y точки)</dt>
                <dd>{fmt(s, 3)}</dd>
              </div>
              <div>
                <dt>cos² + sin²</dt>
                <dd>{fmt(c * c + s * s, 3)}</dd>
              </div>
            </dl>
            <label className="mp-row">
              <span>угол</span>
              <input
                type="range"
                min={0}
                max={TAU}
                step={0.01}
                value={theta}
                onChange={(e) => {
                  setPlaying(false);
                  setTheta(Number(e.target.value));
                }}
              />
            </label>
            <button className="btn btn-primary" onClick={() => setPlaying((v) => !v)}>
              {playing ? '❚❚ Пауза' : '▶ Вращать'}
            </button>
          </div>
        </div>
      ) : (
        <div className="mp-body">
          <Plane geom={geom} label="Точка и её полярные координаты" handles={[{ id: 'p', at: p, label: 'P', className: 'mp-tone-a', onChange: setP }]}>
            {r > 0 && (
              <path
                d={`M${geom.x(0.6)} ${geom.y(0)} A${0.6 * unit} ${0.6 * unit} 0 0 ${a2 >= 0 ? 0 : 1} ${geom.x((0.6 * p[0]) / r)} ${geom.y((0.6 * p[1]) / r)}`}
                className="mp-arc"
              />
            )}
            {!Number.isNaN(naive) && Math.abs(naive - a2) > 1e-6 && (
              <Arrow geom={geom} to={[Math.cos(naive) * r, Math.sin(naive) * r]} tone="d" dashed />
            )}
            <Arrow geom={geom} to={p} tone="a" />
          </Plane>
          <div className="mp-side">
            <dl className="mp-readout">
              <div>
                <dt>P</dt>
                <dd>
                  ({fmt(p[0], 1)}, {fmt(p[1], 1)})
                </dd>
              </div>
              <div>
                <dt>r = √(x² + y²)</dt>
                <dd>{fmt(r)}</dd>
              </div>
              <div>
                <dt>atan2(y, x)</dt>
                <dd>
                  {fmt(a2)} рад = {deg(a2)}
                </dd>
              </div>
              <div>
                <dt className="mp-tone-d">atan(y / x)</dt>
                <dd>{Number.isNaN(naive) ? 'деление на 0' : `${fmt(naive)} рад = ${deg(naive)}`}</dd>
              </div>
              <div>
                <dt>обратно: (r·cos θ, r·sin θ)</dt>
                <dd>
                  ({fmt(r * Math.cos(a2), 1)}, {fmt(r * Math.sin(a2), 1)})
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
      <div className="viz-note">
        {mode === 'wave'
          ? 'Точка бежит по кругу с постоянной скоростью — её тень на оси x (cos) и на оси y (sin) качается туда-сюда. Развёрнутые во времени, эти тени — волны. Синус — тот же косинус, сдвинутый на π/2.'
          : 'atan2(y, x) знает знаки обеих координат и возвращает угол во всех четырёх четвертях (−π…π). atan(y/x) видит только отношение: для левой полуплоскости ошибается на π (красный пунктир), а при x = 0 делит на ноль.'}
      </div>
    </figure>
  );
}
