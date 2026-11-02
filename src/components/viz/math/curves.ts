// Кривые для CurveViz (37/07): де Кастельжо, разбиение Безье, Catmull-Rom с параметризацией alpha, B-сплайн,
// таблица длин дуги для равномерного движения.
import { length, sub, type V2 } from './math2d';

const lerp = (a: V2, b: V2, t: number): V2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/** Все уровни схемы де Кастельжо: levels[0] — контрольные точки, последний — одна точка кривой. */
export function casteljauLevels(pts: V2[], t: number): V2[][] {
  const levels = [pts];
  let cur = pts;
  while (cur.length > 1) {
    const next: V2[] = [];
    for (let i = 0; i < cur.length - 1; i++) next.push(lerp(cur[i], cur[i + 1], t));
    levels.push(next);
    cur = next;
  }
  return levels;
}

export const bezierAt = (pts: V2[], t: number): V2 => casteljauLevels(pts, t).at(-1)![0];

/** Производная кривой степени n: n · (разность двух точек предпоследнего уровня). */
export function bezierTangent(pts: V2[], t: number): V2 {
  const levels = casteljauLevels(pts, t);
  if (levels.length < 2) return [0, 0];
  const [a, b] = levels[levels.length - 2];
  const n = pts.length - 1;
  return [(b[0] - a[0]) * n, (b[1] - a[1]) * n];
}

/** Разбиение в t: левая часть — первые точки уровней, правая — последние (от конца к началу). */
export function splitBezier(pts: V2[], t: number): [V2[], V2[]] {
  const levels = casteljauLevels(pts, t);
  return [levels.map((l) => l[0]), levels.map((l) => l[l.length - 1]).reverse()];
}

export type SplineKind = 'uniform' | 'centripetal' | 'chordal' | 'bspline';
export const ALPHA: Record<Exclude<SplineKind, 'bspline'>, number> = { uniform: 0, centripetal: 0.5, chordal: 1 };

/**
 * Точка сегмента Catmull-Rom между p1 и p2 (t ∈ [0, 1]) по схеме Барри — Голдмана.
 * alpha: 0 — равномерная параметризация, 0.5 — центростремительная, 1 — хордовая.
 */
export function catmullRomAt(p0: V2, p1: V2, p2: V2, p3: V2, t: number, alpha: number): V2 {
  // шаг узла — расстояние в степени alpha; совпавшие точки не должны давать деление на ноль
  const knot = (a: V2, b: V2) => Math.max(length(sub(b, a)) ** alpha, 1e-6);
  const t0 = 0;
  const t1 = t0 + knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const mix = (a: V2, b: V2, ta: number, tb: number) => lerp(a, b, (u - ta) / (tb - ta));
  const a1 = mix(p0, p1, t0, t1);
  const a2 = mix(p1, p2, t1, t2);
  const a3 = mix(p2, p3, t2, t3);
  const b1 = mix(a1, a2, t0, t2);
  const b2 = mix(a2, a3, t1, t3);
  return mix(b1, b2, t1, t2);
}

/** Равномерный кубический B-сплайн, сегмент по четырём точкам. */
export function bsplineAt(p0: V2, p1: V2, p2: V2, p3: V2, t: number): V2 {
  const t2 = t * t;
  const t3 = t2 * t;
  const w = [(1 - t) ** 3, 3 * t3 - 6 * t2 + 4, -3 * t3 + 3 * t2 + 3 * t + 1, t3];
  return [0, 1].map((k) => (w[0] * p0[k] + w[1] * p1[k] + w[2] * p2[k] + w[3] * p3[k]) / 6) as V2;
}

/**
 * Сплайн по точкам как функция параметра 0…1 (равные доли параметра на сегмент).
 * Catmull-Rom: крайние соседи — отражения (2·p0 − p1), кривая проходит через все точки.
 * B-сплайн: концы повторены трижды, чтобы кривая начиналась и кончалась в крайних точках.
 */
export function splineFn(pts: V2[], kind: SplineKind): { at: (u: number) => V2; segments: number } {
  if (kind === 'bspline') {
    const p = [pts[0], pts[0], ...pts, pts.at(-1)!, pts.at(-1)!];
    const segments = p.length - 3;
    return {
      segments,
      at: (u) => {
        const x = Math.min(Math.max(u, 0), 1) * segments;
        const i = Math.min(Math.floor(x), segments - 1);
        return bsplineAt(p[i], p[i + 1], p[i + 2], p[i + 3], x - i);
      },
    };
  }
  const n = pts.length;
  const first: V2 = [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]];
  const last: V2 = [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]];
  const p = [first, ...pts, last];
  const segments = n - 1;
  return {
    segments,
    at: (u) => {
      const x = Math.min(Math.max(u, 0), 1) * segments;
      const i = Math.min(Math.floor(x), segments - 1);
      return catmullRomAt(p[i], p[i + 1], p[i + 2], p[i + 3], x - i, ALPHA[kind]);
    },
  };
}

export const sample = (f: (u: number) => V2, n: number): V2[] => Array.from({ length: n + 1 }, (_, i) => f(i / n));

/** Таблица длин дуги: lens[i] — длина ломаной от f(0) до f(i / n). */
export function arcTable(f: (u: number) => V2, n = 200) {
  const lens = [0];
  let prev = f(0);
  for (let i = 1; i <= n; i++) {
    const p = f(i / n);
    lens.push(lens[i - 1] + length(sub(p, prev)));
    prev = p;
  }
  return { n, lens, total: lens[n] };
}

/** Параметр u, на котором пройдено расстояние s: бинарный поиск по таблице и линейная интерполяция внутри шага. */
export function uAtLength(table: ReturnType<typeof arcTable>, s: number): number {
  const { lens, n, total } = table;
  if (total === 0) return 0;
  const target = Math.min(Math.max(s, 0), total);
  let lo = 0;
  let hi = n;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (lens[mid] < target) lo = mid;
    else hi = mid;
  }
  const span = lens[hi] - lens[lo];
  return (lo + (span === 0 ? 0 : (target - lens[lo]) / span)) / n;
}

/** Точки кривой → атрибут d для SVG (координаты уже экранные). */
export const polylineD = (pts: V2[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
