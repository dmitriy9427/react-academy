// Модель броска InertiaPlugin (GSAP 3.15) для ThrowViz. Повторяет расчёт плагина для одного свойства:
// длительность, естественный конец, граница max, привязка к точкам (end-массив) и кривая движения.
// Сверка с настоящим плагином — в throw.test.ts.

/** Контрольная точка плагина: первые 5 % времени броска. */
export const CHECK = 0.05;
/** Доля пути кривой power3.out (1 − (1 − t)⁴) за первые 5 % времени: 1 − 0.95⁴ ≈ 0.18549. */
export const RATIO = 1 - 0.95 ** 4;
/** Путь = v · duration · K. */
export const K = CHECK / RATIO;

export type ThrowOpts = {
  /** Торможение, px/с². */
  resistance: number;
  /** Рамки длительности; 0 и undefined в min плагин превращает в 0.2, в max — в 10. */
  minDuration?: number;
  maxDuration?: number;
  /** Верхняя граница (bounds), px. */
  max?: number;
  /** Точки привязки (end: [...]). */
  snap?: number[];
  /** Допуск перелёта в секундах: у gsap.to по умолчанию 1. */
  overshoot?: number;
};

export type ThrowPlan = {
  /** Длительность без границ и привязки: |v| / resistance в рамках. */
  naturalDuration: number;
  /** Куда доехал бы шар без границ и привязки. */
  natural: number;
  /** Куда шар обязан приехать (граница или точка привязки), null — едет свободно. */
  target: number | null;
  duration: number;
  end: number;
  /** Положение = x + c1·r + c2·r², где r = 1 − (1 − t/duration)⁴. */
  c1: number;
  c2: number;
};

const BIG = 1e10;
const TINY = 1e-10;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Ближайшая точка внутри [min, max]; при равенстве — та, что дальше в массиве (плагин идёт с конца). */
export function closest(n: number, points: number[], min: number, max: number): number | undefined {
  let best: number | undefined;
  let dif = BIG;
  for (let i = points.length - 1; i >= 0; i--) {
    const d = Math.abs(points[i] - n);
    if (d < dif && points[i] >= min && points[i] <= max) {
      best = points[i];
      dif = d;
    }
  }
  return best;
}

export function power3out(t: number) {
  return 1 - (1 - t) ** 4;
}

export function planThrow(x: number, v: number, o: ThrowOpts): ThrowPlan {
  const minD = o.minDuration || 0.2;
  const maxD = o.maxDuration || 10;
  const overshoot = o.overshoot ?? 1;
  const naturalDuration = clamp(Math.abs(v / o.resistance), minD, maxD);
  const natural = x + v * naturalDuration * K;

  let hi = o.max ?? BIG;
  let lo = -BIG;
  if (o.snap?.length) {
    // привязка: точка становится и min, и max
    const p = clamp(closest(natural, o.snap, lo, hi) ?? natural, lo, hi);
    hi = lo = p;
  }

  // длительность: если естественный конец за границей — время, за которое шар доедет до неё
  let duration = 0;
  let clipped = BIG;
  let clippedDur: number | undefined;
  const lowSpeed = (a: number, b: number) => v > a && v < b;
  if (natural > hi + TINY) {
    clippedDur = (x > hi && lo !== hi) || lowSpeed(-15, 45) ? minD + (maxD - minD) * 0.1 : Math.abs(((hi - x) * RATIO) / v / CHECK);
  } else if (natural < lo - TINY) {
    clippedDur = (x < lo && lo !== hi) || lowSpeed(-45, 15) ? minD + (maxD - minD) * 0.1 : Math.abs(((lo - x) * RATIO) / v / CHECK);
  }
  if (clippedDur !== undefined) {
    clipped = Math.min(clipped, clippedDur + overshoot);
    duration = Math.max(duration, clippedDur);
  }
  duration = Math.max(duration, naturalDuration);
  duration = clamp(Math.min(duration, clipped), minD, maxD);

  // движение: c1 — путь по скорости за итоговое время, c2 — поправка, чтобы закончить ровно в цели
  // (overshoot: 0 — плагин просто заменяет c1 на путь до цели, без поправки)
  let c1 = v * duration * K;
  let c2 = 0;
  const free = x + c1;
  const target = hi < free ? hi : lo > free ? lo : hi === lo ? hi : null;
  if (target !== null && target !== free && (hi < free || lo > free)) {
    if (overshoot === 0) c1 = target - x;
    else c2 = target - x - c1;
  }
  return { naturalDuration, natural, target, duration, end: x + c1 + c2, c1, c2 };
}

/** Положение шара в момент t (секунды от отпускания). */
export function throwAt(x: number, plan: ThrowPlan, t: number) {
  const r = power3out(clamp(t / plan.duration, 0, 1));
  return x + plan.c1 * r + plan.c2 * r * r;
}

/** «Школьная физика»: равномерное торможение до остановки. */
export function physicsAt(x: number, v: number, resistance: number, t: number) {
  const stop = Math.abs(v) / resistance;
  const tt = Math.min(t, stop);
  return x + v * tt - (Math.sign(v) * resistance * tt * tt) / 2;
}
