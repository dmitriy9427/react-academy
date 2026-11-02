/** Пружина m·a = −k·(x − target) − c·v: шаг интегратора, точное решение и время успокоения. */

export type SpringParams = { stiffness: number; damping: number; mass: number };
export type SpringState = { x: number; v: number };
export type Integrator = 'semi' | 'explicit';

export const SPRING_PRESETS: { name: string; p: SpringParams }[] = [
  { name: 'мягкая', p: { stiffness: 100, damping: 10, mass: 1 } },
  { name: 'упругая', p: { stiffness: 300, damping: 12, mass: 1 } },
  { name: 'критическая', p: { stiffness: 170, damping: 26.08, mass: 1 } },
  { name: 'вязкая', p: { stiffness: 120, damping: 60, mass: 1 } },
  { name: 'тяжёлая', p: { stiffness: 120, damping: 14, mass: 4 } },
];

/** Собственная частота ω₀ = √(k/m) и коэффициент затухания ζ = c / (2√(km)). */
export const omega0 = ({ stiffness, mass }: SpringParams) => Math.sqrt(stiffness / mass);
export const dampingRatio = ({ stiffness, damping, mass }: SpringParams) => damping / (2 * Math.sqrt(stiffness * mass));

export function regime(p: SpringParams): 'under' | 'critical' | 'over' {
  const z = dampingRatio(p);
  if (Math.abs(z - 1) < 0.01) return 'critical';
  return z < 1 ? 'under' : 'over';
}

/** Один шаг dt (секунды). semi — полунеявный Эйлер (сначала скорость), explicit — явный. */
export function springStep(s: SpringState, p: SpringParams, target: number, dt: number, method: Integrator = 'semi'): SpringState {
  const a = (-p.stiffness * (s.x - target) - p.damping * s.v) / p.mass;
  if (method === 'explicit') return { x: s.x + s.v * dt, v: s.v + a * dt };
  const v = s.v + a * dt;
  return { x: s.x + v * dt, v };
}

/** Точное положение в момент t для старта x0, v0 и цели target. */
export function springExact(p: SpringParams, x0: number, v0: number, target: number, t: number): number {
  const w = omega0(p);
  const z = dampingRatio(p);
  const d = x0 - target;
  if (Math.abs(z - 1) < 1e-6) return target + Math.exp(-w * t) * (d + (v0 + w * d) * t);
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z);
    return target + Math.exp(-z * w * t) * (d * Math.cos(wd * t) + ((v0 + z * w * d) / wd) * Math.sin(wd * t));
  }
  const s = Math.sqrt(z * z - 1);
  const r1 = -w * (z - s);
  const r2 = -w * (z + s);
  const c2 = (v0 - r1 * d) / (r2 - r1);
  return target + (d - c2) * Math.exp(r1 * t) + c2 * Math.exp(r2 * t);
}

/** Траектория интегратора с шагом dt до времени tMax (секунды); первая точка — старт. */
export function simulate(p: SpringParams, from: number, to: number, dt: number, tMax: number, method: Integrator = 'semi') {
  const out: number[] = [from];
  let s: SpringState = { x: from, v: 0 };
  for (let t = dt; t <= tMax + 1e-9; t += dt) {
    s = springStep(s, p, to, dt, method);
    out.push(s.x);
  }
  return out;
}

/**
 * Время успокоения (секунды): первый момент, когда |x − to| < restDelta и |v| < restSpeed
 * (в долях пути from → to). Интегрируем мелким шагом; больше maxTime — Infinity.
 */
export function settleTime(p: SpringParams, { restDelta = 0.001, restSpeed = 0.01, maxTime = 10, dt = 1 / 1000 } = {}) {
  let s: SpringState = { x: 0, v: 0 };
  for (let t = 0; t <= maxTime; t += dt) {
    if (Math.abs(s.x - 1) < restDelta && Math.abs(s.v) < restSpeed) return t;
    s = springStep(s, p, 1, dt);
  }
  return Infinity;
}

/** Пружина 0 → 1 как CSS linear(): точки через sampleMs до успокоения, последняя — ровно 1. */
export function springToLinear(p: SpringParams, sampleMs = 16) {
  const settle = settleTime(p);
  const total = Number.isFinite(settle) ? settle : 10;
  const n = Math.max(1, Math.ceil((total * 1000) / sampleMs));
  const values: number[] = [];
  for (let i = 0; i < n; i++) values.push(Math.round(springExact(p, 0, 0, 1, (i * sampleMs) / 1000) * 1000) / 1000);
  values.push(1);
  return { easing: `linear(${values.join(', ')})`, duration: Math.round(n * sampleMs), points: values.length };
}
