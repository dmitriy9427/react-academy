// Урок 41/09: четыре способа «догнать цель» в кадре и как они зависят от частоты кадров.
// Модель для DampViz. Сверена в damp.test.ts: smoothDamp — с maath/easing.damp (бит в бит), expDamp — с
// THREE.MathUtils.damp, springAdvance — с настоящим @react-spring/three в renderR3F.

export type Method = 'lerp' | 'exp' | 'smooth' | 'spring';

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Доля пути на кадр — постоянная: зависит от частоты кадров. */
export const lerpFrame = (x: number, target: number, f: number) => lerp(x, target, f);

/** Доля пути на кадр из «доли на секунду»: 1 − e^(−λ·dt). То же считает THREE.MathUtils.damp. */
export const expDamp = (x: number, target: number, lambda: number, dt: number) => {
  const t = 1 - Math.exp(-lambda * dt);
  return (1 - t) * x + t * target; // запись как в THREE.MathUtils.lerp — совпадает до последнего бита
};

/** Полупериод (за сколько секунд проходится половина остатка) → λ. */
export const lambdaFromHalfLife = (halfLife: number) => Math.LN2 / halfLife;

/** Приближение e^(−x) из maath (`easing.exp`): 1 / (1 + x + 0.48x² + 0.235x³). */
export const maathExp = (t: number) => 1 / (1 + t + 0.48 * t * t + 0.235 * t * t * t);

export interface SmoothState {
  x: number;
  v: number;
}

/**
 * Порт `damp` из maath (Game Programming Gems 4, гл. 1.10 — тот же SmoothDamp, что в Unity): критически
 * задемпфированная пружина со скоростью. Возвращает true, пока движется (как maath).
 */
export function smoothDamp(s: SmoothState, target: number, smoothTime = 0.25, delta = 0.01, maxSpeed = Infinity, eps = 0.001): boolean {
  if (Math.abs(s.x - target) <= eps) {
    s.x = target;
    return false;
  }
  smoothTime = Math.max(0.0001, smoothTime);
  const omega = 2 / smoothTime;
  const t = maathExp(omega * delta);
  let change = s.x - target;
  const originalTo = target;
  const maxChange = maxSpeed * smoothTime;
  change = Math.min(Math.max(change, -maxChange), maxChange);
  target = s.x - change;
  const temp = (s.v + omega * change) * delta;
  s.v = (s.v - omega * temp) * t;
  let output = target + (change + temp) * t;
  // Не перелетать цель.
  if (originalTo - s.x > 0.0 === output > originalTo) {
    output = originalTo;
    s.v = (output - originalTo) / delta;
  }
  s.x = output;
  return true;
}

export interface SpringConfig {
  tension: number;
  friction: number;
  mass: number;
}

export const SPRING_PRESETS: Record<string, SpringConfig> = {
  default: { tension: 170, friction: 26, mass: 1 },
  gentle: { tension: 120, friction: 14, mass: 1 },
  wobbly: { tension: 180, friction: 12, mass: 1 },
  stiff: { tension: 210, friction: 20, mass: 1 },
  slow: { tension: 280, friction: 60, mass: 1 },
  molasses: { tension: 280, friction: 120, mass: 1 },
};

/** Коэффициент затухания ζ = c / (2·√(k·m)): 1 — критическое (без перелёта), меньше 1 — колебания. */
export const dampingRatio = (c: SpringConfig) => c.friction / (2 * Math.sqrt(c.tension * c.mass));

export interface SpringState {
  x: number;
  /** Скорость в единицах за миллисекунду — как у react-spring. */
  v: number;
  done: boolean;
}

/** Точность «пришли» у react-spring, когда from ≠ to: min(1, |to − from| · 0.001). */
export const springPrecision = (from: number, to: number) =>
  from === to ? 0.005 : Math.max(Math.max(Math.abs(to), Math.abs(from), 1) * Number.EPSILON, Math.min(1, Math.abs(to - from) * 0.001));

/**
 * Порт шага пружины @react-spring/core (`SpringValue.advance`): кадр длиной dtMs режется на ceil(dtMs) шагов по
 * 1 мс, полунеявный Эйлер: сначала скорость, потом положение. tension в 1e-6 на мс², friction — 1e-3 на мс.
 */
export function springAdvance(s: SpringState, to: number, c: SpringConfig, dtMs: number, precision: number): void {
  if (s.done) return;
  const restVelocity = precision / 10;
  const numSteps = Math.ceil(dtMs);
  let finished = false;
  for (let n = 0; n < numSteps; ++n) {
    const isMoving = Math.abs(s.v) > restVelocity;
    if (!isMoving) {
      finished = Math.abs(to - s.x) <= precision;
      if (finished) break;
    }
    const a = (-c.tension * 1e-6 * (s.x - to) + -c.friction * 0.001 * s.v) / c.mass;
    s.v = s.v + a;
    s.x = s.x + s.v;
  }
  if (finished) {
    s.done = true;
    s.x = to;
  }
}

/** Шаги rafz (часы пружин): первый кадр — 16.667 мс, дальше разность времён, но не больше 64 мс. */
export const rafzDt = (frameIndex: number, frameMs: number) => (frameIndex === 0 ? 16.667 : Math.min(64, frameMs));

export interface Params {
  /** lerp: доля на кадр. */
  f: number;
  /** exp: λ в 1/с. */
  lambda: number;
  /** smooth: smoothTime в секундах. */
  smoothTime: number;
  spring: SpringConfig;
}

export const DEFAULT_PARAMS: Params = { f: 0.1, lambda: 6, smoothTime: 0.25, spring: SPRING_PRESETS.default };

export interface Point {
  t: number;
  x: number;
  /** Скорость, единиц в секунду. */
  v: number;
}

/** Цель как функция времени: ступенька 0 → 1 в t = 0, при jump — смена цели в момент jump.at. */
export interface Target {
  to: number;
  jump?: { at: number; to: number };
}

export const targetAt = (tg: Target, t: number) => (tg.jump && t >= tg.jump.at - 1e-9 ? tg.jump.to : tg.to);

/**
 * Прогон метода: hz кадров в секунду, длительность duration. Точка 0 — старт (x = 0), дальше — после каждого кадра.
 * Цель читается в начале кадра по времени его начала (как в useFrame — по состоянию на момент кадра).
 */
export function simulate(method: Method, hz: number, duration: number, p: Params = DEFAULT_PARAMS, tg: Target = { to: 1 }): Point[] {
  const dt = 1 / hz;
  const frames = Math.round(duration * hz);
  const pts: Point[] = [{ t: 0, x: 0, v: 0 }];
  const sm: SmoothState = { x: 0, v: 0 };
  let sp: SpringState = { x: 0, v: 0, done: false };
  let spTo = targetAt(tg, 0);
  let spFrom = 0;
  let x = 0;
  for (let i = 0; i < frames; i++) {
    const t0 = i * dt;
    const goal = targetAt(tg, t0);
    const prev = method === 'smooth' ? sm.x : method === 'spring' ? sp.x : x;
    if (method === 'lerp') x = lerpFrame(x, goal, p.f);
    else if (method === 'exp') x = expDamp(x, goal, p.lambda, dt);
    else if (method === 'smooth') smoothDamp(sm, goal, p.smoothTime, dt);
    else {
      if (goal !== spTo) {
        // Новая цель: react-spring начинает новую анимацию с текущего положения и текущей скорости.
        spFrom = sp.x;
        spTo = goal;
        sp = { x: sp.x, v: sp.v, done: false };
      }
      springAdvance(sp, spTo, p.spring, rafzDt(i, dt * 1000), springPrecision(spFrom, spTo));
    }
    const nx = method === 'smooth' ? sm.x : method === 'spring' ? sp.x : x;
    pts.push({ t: (i + 1) * dt, x: nx, v: (nx - prev) / dt });
  }
  return pts;
}

/** Значение в момент t: последняя точка не позже t (кадры дискретны). */
export function valueAt(pts: Point[], t: number): number {
  let x = pts[0].x;
  for (const p of pts) {
    if (p.t <= t + 1e-9) x = p.x;
    else break;
  }
  return x;
}

/** Время, после которого |x − to| < tol навсегда (в пределах прогона); Infinity — не успокоилось. */
export function settleTime(pts: Point[], to: number, tol = 0.01): number {
  let last = -1;
  for (let i = 0; i < pts.length; i++) if (Math.abs(pts[i].x - to) >= tol) last = i;
  if (last === pts.length - 1) return Infinity;
  return pts[last + 1].t;
}

/** Максимальный перелёт цели в долях от расстояния (0 — без перелёта). */
export function overshoot(pts: Point[], from: number, to: number): number {
  const dir = Math.sign(to - from);
  let m = 0;
  for (const p of pts) m = Math.max(m, (p.x - to) * dir);
  return m / Math.abs(to - from);
}

/** Сколько «времени пружины» прошло за секунду кадров частоты hz: ceil(1000/hz) мс на кадр. */
export const springClockRatio = (hz: number) => Math.ceil(1000 / hz) / (1000 / hz);
