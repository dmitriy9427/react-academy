/**
 * Перетаскивание Motion (14.10.1) для DragViz: резинка за границей, скорость в момент отпускания и бросок.
 * Формулы — из исходника motion-dom: gestures/drag/utils/constraints.mjs (applyConstraints),
 * gestures/pan/PanSession.mjs (getVelocity), gestures/drag/VisualElementDragControls.mjs (startAnimation).
 * Сам бросок считает настоящий генератор `inertia` из Motion. Сверка — drag.test.ts.
 */
import { inertia } from 'motion';

export type Bounds = { min: number; max: number };
export type Sample = { t: number; x: number };

/** Окно скорости Motion: берётся запись старше последней больше чем на 100 мс. */
export const VELOCITY_WINDOW = 100;
/** power у броска: цель = x + 0.8 · v. */
export const POWER = 0.8;
/** timeConstant у drag (у обычной inertia — 325). */
export const TIME_CONSTANT = 750;

/** Где элемент, если палец ушёл в point: за границей проходит только долю elastic лишнего пути. */
export function elastic(point: number, b: Bounds | null, e: number) {
  if (!b) return point;
  if (point < b.min) return b.min + (point - b.min) * e;
  if (point > b.max) return b.max + (point - b.max) * e;
  return point;
}

export type Velocity = { v: number; last: number; sample: number; reason: 'window' | 'first' | 'second' | 'none' };

/**
 * Скорость в момент отпускания (px/с), как getVelocity в PanSession: от последней записи назад до первой,
 * что старше её больше чем на 100 мс; нет такой — первая. Если это первая запись (нажатие), записей больше двух,
 * а разрыв больше 200 мс («подержал и метнул») — берётся вторая.
 */
export function releaseVelocity(history: Sample[]): Velocity {
  const n = history.length;
  if (n < 2) return { v: 0, last: n - 1, sample: n - 1, reason: 'none' };
  const lastI = n - 1;
  const last = history[lastI];
  let i = lastI;
  while (i > 0 && last.t - history[i].t <= VELOCITY_WINDOW) i--;
  let reason: Velocity['reason'] = last.t - history[i].t > VELOCITY_WINDOW ? 'window' : 'first';
  if (i === 0 && n > 2 && last.t - history[0].t > VELOCITY_WINDOW * 2) {
    i = 1;
    reason = 'second';
  }
  const dt = (last.t - history[i].t) / 1000;
  const v = dt === 0 ? 0 : (last.x - history[i].x) / dt;
  return { v: Number.isFinite(v) ? v : 0, last: lastI, sample: i, reason };
}

export type ThrowSettings = {
  bounds: Bounds | null;
  elastic: number;
  momentum: boolean;
  /** Шаг привязки modifyTarget: Math.round(v / snap) * snap; 0 — без привязки. */
  snap: number;
};

export type ThrowCurve = {
  /** Скорость, с которой стартует бросок: 0 при dragMomentum={false}. */
  velocity: number;
  /** x + 0.8 · v — куда покатится без привязки и границ. */
  ideal: number;
  /** После modifyTarget. */
  target: number;
  /** Где остановится (граница, если цель за ней или старт за ней). */
  end: number;
  /** Время касания границы (мс) — дальше ведёт пружина; null — не коснулся. */
  hitAt: number | null;
  /** Точки кривой: t в мс. */
  points: Sample[];
  duration: number;
};

/** Настройки, которые startAnimation передаёт в inertia. */
export function inertiaOptions(x: number, v: number, s: ThrowSettings) {
  return {
    keyframes: [x],
    velocity: s.momentum ? v : 0,
    power: POWER,
    timeConstant: TIME_CONSTANT,
    // при dragElastic 0 граница — «стенка»: пружина сверхжёсткая
    bounceStiffness: s.elastic ? 200 : 1_000_000,
    bounceDamping: s.elastic ? 40 : 10_000_000,
    restDelta: 1,
    restSpeed: 10,
    ...(s.snap ? { modifyTarget: (t: number) => Math.round(t / s.snap) * s.snap } : {}),
    ...(s.bounds ?? {}),
  };
}

/** Бросок из x со скоростью v: кривая настоящего генератора Motion с шагом step мс (по умолчанию кадр 60 Гц). */
export function throwCurve(x: number, v: number, s: ThrowSettings, step = 1000 / 60, maxMs = 6000): ThrowCurve {
  const o = inertiaOptions(x, v, s);
  const gen = inertia(o);
  const ideal = x + POWER * o.velocity;
  const target = s.snap ? Math.round(ideal / s.snap) * s.snap : ideal;
  const out = (p: number) => !!s.bounds && (p < s.bounds.min || p > s.bounds.max);
  const points: Sample[] = [];
  let hitAt: number | null = out(x) ? 0 : null;
  let t = 0;
  for (; t <= maxMs; t += step) {
    const st = gen.next(t);
    points.push({ t, x: st.value });
    if (hitAt === null && out(st.value)) hitAt = t;
    if (st.done) break;
  }
  const end = points.at(-1)!.x;
  return { velocity: o.velocity, ideal, target, end, hitAt, points, duration: points.at(-1)!.t };
}

/** Затухание без границ: x(t) = цель − (цель − старт) · e^(−t / τ). */
export function decayAt(x: number, target: number, tMs: number) {
  return target - (target - x) * Math.exp(-tMs / TIME_CONSTANT);
}
