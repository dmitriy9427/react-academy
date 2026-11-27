/**
 * Две записи пружины Motion: «для людей» (visualDuration + bounce) и физическая (stiffness, damping, mass).
 * Формулы — из исходника motion-dom 14.10.1 (animation/generators/spring.mjs, getSpringOptions), для bounce ≥ 0.
 * Сверка с настоящим spring() — motionSpring.test.ts.
 */
import { springExact, type SpringParams } from './spring';

/** Во сколько раз период колебаний длиннее visualDuration (константа Motion; у SwiftUI её нет — там 1). */
export const PERIOD_FACTOR = 1.2;
const MIN_DAMPING_RATIO = 0.05;

/** visualDuration (с) и bounce (0…1) → stiffness, damping, mass = 1. factor = 1 — запись SwiftUI. */
export function visualToPhysics(visualDuration: number, bounce: number, factor = PERIOD_FACTOR): SpringParams {
  const zeta = Math.max(1 - bounce, MIN_DAMPING_RATIO);
  const w0 = (2 * Math.PI) / (factor * visualDuration);
  const stiffness = w0 * w0;
  return { stiffness, damping: 2 * zeta * Math.sqrt(stiffness), mass: 1 };
}

/** Обратно: физическая запись → visualDuration и bounce. При ζ > 1 bounce отрицательный (у Motion это «вязкие» пружины). */
export function physicsToVisual({ stiffness, damping, mass }: SpringParams) {
  const w0 = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  return { visualDuration: (2 * Math.PI) / (PERIOD_FACTOR * w0), bounce: 1 - zeta, zeta };
}

/** Положение пружины from → to в момент t (с), старт с нулевой скоростью. */
export const springValue = (p: SpringParams, from: number, to: number, t: number) => springExact(p, from, 0, to, t);

/** Наибольший перелёт за время tMax: момент (с) и значение (в долях пути 0 → 1). */
export function springPeak(p: SpringParams, tMax: number, steps = 600) {
  let best = { t: 0, value: 0 };
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * tMax;
    const value = springExact(p, 0, 0, 1, t);
    if (value > best.value) best = { t, value };
  }
  return best;
}
