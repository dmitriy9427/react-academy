import { useEffect, useMemo, useRef, useState } from 'react';
import { CHECK, K, RATIO, physicsAt, planThrow, throwAt, type ThrowOpts } from './throw';

const W = 340;
const H = 220;
const L = 44;
const R = 330;
const TOP = 10;
const BOT = 190;

const LIMITS = [
  { id: 'table', label: 'рамки 0.2–2 с, допуск 1 с (таблица урока)', min: 0.2, max: 2, overshoot: 1 },
  { id: 'drag', label: 'рамки 0.5–2 с, допуск 0.2 с (Draggable)', min: 0.5, max: 2, overshoot: 0.2 },
  { id: 'tween', label: 'рамки 0.2–10 с, допуск 1 с (gsap.to)', min: 0.2, max: 10, overshoot: 1 },
] as const;

const fmt = (v: number, d = 2) => (Number.isFinite(v) ? Number(v.toFixed(d)).toString() : '∞');

/**
 * Бросок InertiaPlugin: скорость и торможение → длительность, путь, кривая 1 − (1 − t)⁴ с контрольной точкой 5 %,
 * сравнение с равномерным торможением, граница и привязка к сетке. Числа — из модели throw.ts, сверенной
 * с настоящим плагином (throw.test.ts).
 */
export function ThrowViz() {
  const [v, setV] = useState(1000);
  const [res, setRes] = useState(1000);
  const [limitId, setLimitId] = useState<(typeof LIMITS)[number]['id']>('table');
  const [boundOn, setBoundOn] = useState(false);
  const [bound, setBound] = useState(400);
  const [snapOn, setSnapOn] = useState(false);
  const [step, setStep] = useState(300);
  const [now, setNow] = useState<number | null>(null);
  const frame = useRef(0);

  const lim = LIMITS.find((l) => l.id === limitId)!;
  const opts: ThrowOpts = {
    resistance: res,
    minDuration: lim.min,
    maxDuration: lim.max,
    overshoot: lim.overshoot,
    ...(boundOn ? { max: bound } : {}),
    ...(snapOn ? { snap: Array.from({ length: 30 }, (_, i) => i * step) } : {}),
  };
  const plan = planThrow(0, v, opts);
  const physStop = v / res;
  const physPath = (v * v) / (2 * res);

  // масштаб — по броску плагина; равномерное торможение может уехать в десятки раз дальше, тогда оно обрезается краем
  const T = Math.max(plan.duration, Math.min(physStop, plan.duration * 2), 0.3) * 1.05;
  const yMax = Math.max(plan.natural, plan.end, Math.min(physPath, plan.natural * 2.2), boundOn ? bound : 0, 50) * 1.1;
  const sx = (t: number) => L + (t / T) * (R - L);
  const sy = (x: number) => BOT - (Math.min(x, yMax * 1.05) / yMax) * (BOT - TOP);

  const curve = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 120; i++) {
      const t = (i / 120) * plan.duration;
      pts.push(`${sx(t).toFixed(1)},${sy(throwAt(0, plan, t)).toFixed(1)}`);
    }
    pts.push(`${sx(T).toFixed(1)},${sy(plan.end).toFixed(1)}`);
    return pts.join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.duration, plan.c1, plan.c2, T, yMax]);

  const phys = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const t = (i / 80) * T;
      pts.push(`${sx(t).toFixed(1)},${sy(physicsAt(0, v, res, t)).toFixed(1)}`);
    }
    return pts.join(' ');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, res, T, yMax]);

  // линия «скорость руки»: x = v·t, пока не выйдет за график
  const handT = Math.min(T, (yMax * 1.05) / Math.max(v, 1));
  const tCheck = CHECK * plan.duration;
  const xCheck = throwAt(0, plan, tCheck);

  const timeTicks = [0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10].filter((t) => t <= T && (T < 4 || t % 1 === 0));
  const posStep = yMax > 2400 ? 1000 : yMax > 1200 ? 500 : yMax > 500 ? 200 : yMax > 200 ? 100 : 20;
  const posTicks = Array.from({ length: Math.floor(yMax / posStep) + 1 }, (_, i) => i * posStep);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    cancelAnimationFrame(frame.current);
    setNow(null);
  }, [v, res, limitId, boundOn, bound, snapOn, step]);

  const play = () => {
    cancelAnimationFrame(frame.current);
    const start = performance.now();
    const loop = (ms: number) => {
      const t = (ms - start) / 1000;
      if (t >= plan.duration) {
        setNow(plan.duration);
        return;
      }
      setNow(t);
      frame.current = requestAnimationFrame(loop);
    };
    setNow(0);
    frame.current = requestAnimationFrame(loop);
  };

  const ballX = now === null ? 0 : throwAt(0, plan, now);
  const pct = (x: number) => `${Math.min(100, Math.max(0, (x / yMax) * 100))}%`;
  const raw = v / res;
  const clampedBy = raw < lim.min ? 'нижняя рамка' : raw > lim.max ? 'верхняя рамка' : null;
  // перелёт: при c2 < 0 кривая c1·r + c2·r² может подняться выше цели и вернуться
  const peak = plan.c2 < 0 && plan.c1 / (-2 * plan.c2) < 1 ? (plan.c1 * plan.c1) / (-4 * plan.c2) : plan.end;
  const reason = plan.target === null ? null : snapOn && plan.target !== bound ? 'точка привязки' : 'граница';

  return (
    <figure className="viz throw-viz">
      <figcaption className="viz-title">Бросок InertiaPlugin: скорость → длительность и путь</figcaption>
      <div className="sv-body">
        <svg viewBox={`0 0 ${W} ${H}`} className="sv-svg" role="img" aria-label={`Положение шара во времени: ${fmt(plan.duration)} с, ${fmt(plan.end)} px`}>
          <rect x={L} y={TOP} width={R - L} height={BOT - TOP} className="sv-box" />
          {posTicks.map((x) => (
            <g key={x}>
              <line x1={L} x2={R} y1={sy(x)} y2={sy(x)} className="tw-grid" />
              <text x={L - 5} y={sy(x) + 3} textAnchor="end" className="sv-tick">
                {x}
              </text>
            </g>
          ))}
          {timeTicks.map((t) => (
            <text key={t} x={sx(t)} y={BOT + 14} textAnchor="middle" className="sv-tick">
              {t}с
            </text>
          ))}
          <text x={L + 2} y={H - 2} className="sv-tick">
            ↑ px, → время
          </text>
          {boundOn && (
            <g>
              <line x1={L} x2={R} y1={sy(bound)} y2={sy(bound)} className="tw-bound" />
              <text x={R - 3} y={sy(bound) - 3} textAnchor="end" className="sv-tick tw-bound-t">
                граница {bound}
              </text>
            </g>
          )}
          {plan.target !== null && Math.abs(plan.natural - plan.end) > 0.5 && (
            <g>
              <line x1={L} x2={R} y1={sy(plan.natural)} y2={sy(plan.natural)} className="tw-ghost" />
              <text x={R - 3} y={sy(plan.natural) - 3} textAnchor="end" className="sv-tick">
                без {reason === 'граница' ? 'границы' : 'привязки'}: {fmt(plan.natural, 0)}
              </text>
            </g>
          )}
          <line x1={sx(plan.duration)} x2={sx(plan.duration)} y1={TOP} y2={BOT} className="tw-mark" />
          <line x1={sx(tCheck)} x2={sx(tCheck)} y1={TOP} y2={BOT} className="tw-mark" />
          <text x={sx(tCheck) + 3} y={TOP + 11} className="sv-tick">
            5 %
          </text>
          <polyline points={phys} className="sv-tween tw-phys" />
          <line x1={sx(0)} y1={sy(0)} x2={sx(handT)} y2={sy(v * handT)} className="tw-hand" />
          <polyline points={curve} className="sv-exact" />
          <circle cx={sx(tCheck)} cy={sy(xCheck)} r={3.5} className="tw-dot" />
          {now !== null && <circle cx={sx(now)} cy={sy(ballX)} r={4} className="tw-now" />}
        </svg>
        <div className="sv-side">
          <label className="sv-row">
            <span>
              скорость v <b>{v}</b> px/с
            </span>
            <input type="range" min={0} max={6000} step={50} value={v} onChange={(e) => setV(Number(e.target.value))} />
          </label>
          <label className="sv-row">
            <span>
              resistance <b>{res}</b>
            </span>
            <input type="range" min={100} max={3000} step={50} value={res} onChange={(e) => setRes(Number(e.target.value))} />
          </label>
          <select value={limitId} onChange={(e) => setLimitId(e.target.value as typeof limitId)} aria-label="Рамки длительности">
            {LIMITS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
          <label className="sv-row">
            <span>
              <input type="checkbox" checked={boundOn} onChange={(e) => setBoundOn(e.target.checked)} /> граница <b>{bound}</b>
            </span>
            <input type="range" min={50} max={3000} step={50} value={bound} disabled={!boundOn} onChange={(e) => setBound(Number(e.target.value))} aria-label="Граница max" />
          </label>
          <label className="sv-row">
            <span>
              <input type="checkbox" checked={snapOn} onChange={(e) => setSnapOn(e.target.checked)} /> сетка <b>{step}</b>
            </span>
            <input type="range" min={100} max={800} step={50} value={step} disabled={!snapOn} onChange={(e) => setStep(Number(e.target.value))} aria-label="Шаг сетки" />
          </label>
          <div className="sv-stats">
            <span>
              длительность: {v} / {res} = <b>{fmt(raw, 3)}</b>
              {clampedBy ? (
                <>
                  {' '}
                  → {clampedBy} <b>{clampedBy === 'нижняя рамка' ? lim.min : lim.max} с</b>
                </>
              ) : (
                ' с'
              )}
            </span>
            <span>
              путь: {v} · {fmt(plan.naturalDuration, 3)} · {K.toFixed(5)} = <b>{fmt(plan.natural)} px</b>
            </span>
            {plan.target !== null && (
              <span>
                {reason}: конец <b>{fmt(plan.end)} px</b>, время <b>{fmt(plan.duration, 3)} с</b>
              </span>
            )}
            {peak > plan.end + 0.5 && (
              <span className="tw-warn">
                перелёт до <b>{fmt(peak, 0)} px</b> и возврат (допуск перелёта {lim.overshoot} с)
              </span>
            )}
            <span>
              равномерное торможение: v² / (2·resistance) = <b>{fmt(physPath)} px</b> за <b>{fmt(physStop)} с</b>
            </span>
          </div>
        </div>
      </div>
      <div className="tw-track" aria-hidden="true">
        {snapOn &&
          (opts.snap ?? [])
            .filter((p) => p <= yMax && (!boundOn || p <= bound))
            .map((p) => <span key={p} className="tw-snap" style={{ left: pct(p) }} />)}
        {boundOn && <span className="tw-wall" style={{ left: pct(bound) }} />}
        {plan.target !== null && Math.abs(plan.natural - plan.end) > 0.5 && <span className="tw-ghostball" style={{ left: pct(plan.natural) }} />}
        <span className="tw-ball" style={{ left: pct(ballX) }} />
      </div>
      <div className="sv-actions">
        <button className="btn btn-primary" onClick={play} disabled={v === 0}>
          ▶ Бросить
        </button>
        <span className="sv-hint">
          {now === null ? 'Шар полетит с той скоростью и тем временем, что на графике.' : `t = ${fmt(now)} с, x = ${fmt(ballX, 0)} px`}
        </span>
      </div>
      <div className="viz-note">
        Синяя — бросок плагина: <code>1 − (1 − t)⁴</code>. Пунктир от нуля — скорость руки <code>x = v·t</code>: за первые 5 %
        времени (точка) кривая проходит ровно столько же, это доля <code>{RATIO.toFixed(5)}</code> всего пути. Серая — равномерное
        торможение «из учебника»: при тех же числах шар уезжает дальше. С границей или сеткой плагин считает время до цели и
        добавляет поправку <code>c₂·r²</code> (r — значение кривой), чтобы закончить ровно в ней: начало меняется мало, конец — сильно. Допуск перелёта ограничивает время: с допуском 1 с шар может проскочить границу и вернуться, с 0.2 с (Draggable) время короче и перелёт меньше или его нет.
      </div>
    </figure>
  );
}
