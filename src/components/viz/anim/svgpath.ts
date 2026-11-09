/**
 * Модели для SVG-анимаций GSAP: рисование линии (DrawSVG) и движение по пути (MotionPath).
 * Сверены с настоящими плагинами GSAP 3.15 в `svgpath.test.ts`.
 */

/** Сегмент кубической кривой Безье: [x0, y0, c1x, c1y, c2x, c2y, x1, y1]. */
export type Segment = [number, number, number, number, number, number, number, number];

/** Путь в формате GSAP (rawPath): x0 y0, затем по шесть чисел на каждую кривую (c1, c2, конец). */
export function segmentsOf(raw: number[]): Segment[] {
  const out: Segment[] = [];
  for (let i = 0; i + 7 < raw.length; i += 6) out.push(raw.slice(i, i + 8) as Segment);
  return out;
}

export function bezierAt(s: Segment, t: number): { x: number; y: number } {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return { x: a * s[0] + b * s[2] + c * s[4] + d * s[6], y: a * s[1] + b * s[3] + c * s[5] + d * s[7] };
}

/** Длина кривой: сумма отрезков между `samples + 1` точками (тем точнее, чем больше samples). */
export function segmentLength(s: Segment, samples = 200): number {
  let length = 0;
  let prev = bezierAt(s, 0);
  for (let i = 1; i <= samples; i++) {
    const p = bezierAt(s, i / samples);
    length += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return length;
}

export interface PathPoint {
  x: number;
  y: number;
  /** Угол касательной в градусах: 0 — вправо, 90 — вниз (как у `rotation` в CSS). */
  angle: number;
}

/** Точка на пути при доле `progress` от **длины** пути (а не от параметра t кривой). */
export function pointAtProgress(raw: number[], progress: number, samples = 200): PathPoint {
  const segs = segmentsOf(raw);
  const lengths = segs.map((s) => segmentLength(s, samples));
  const total = lengths.reduce((a, b) => a + b, 0);
  let rest = Math.min(Math.max(progress, 0), 1) * total;
  let index = 0;
  while (index < segs.length - 1 && rest > lengths[index]) rest -= lengths[index++];
  const seg = segs[index];
  // внутри кривой ищем t, при котором пройденная длина равна rest: таблица накопленных длин и линейная интерполяция
  let t = 1;
  let walked = 0;
  let prev = bezierAt(seg, 0);
  for (let i = 1; i <= samples; i++) {
    const p = bezierAt(seg, i / samples);
    const step = Math.hypot(p.x - prev.x, p.y - prev.y);
    if (walked + step >= rest) {
      t = (i - 1 + (step ? (rest - walked) / step : 0)) / samples;
      break;
    }
    walked += step;
    prev = p;
  }
  const at = bezierAt(seg, t);
  const before = bezierAt(seg, Math.max(t - 0.001, 0));
  const after = bezierAt(seg, Math.min(t + 0.001, 1));
  const angle = (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI;
  return { x: at.x, y: at.y, angle };
}

/** Что нарисует SVG при `stroke-dasharray` и `stroke-dashoffset` на пути длиной `length`: закрашенные участки. */
export function paintedRanges(length: number, dasharray: number[], dashoffset: number): [number, number][] {
  const pattern = dasharray.length % 2 ? [...dasharray, ...dasharray] : dasharray;
  const period = pattern.reduce((a, b) => a + b, 0);
  if (!(period > 0)) return [[0, length]];
  const out: [number, number][] = [];
  const first = Math.floor((-dashoffset - length) / period) - 1;
  const last = Math.ceil((length - dashoffset) / period) + 1;
  for (let n = first; n <= last; n++) {
    let at = n * period - dashoffset;
    pattern.forEach((size, i) => {
      if (i % 2 === 0) {
        const a = Math.max(at, 0);
        const b = Math.min(at + size, length);
        if (b - a > 1e-9) out.push([a, b]);
      }
      at += size;
    });
  }
  out.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

/** Значения для рисования участка пути от доли `from` до доли `to` (0..1): [штрих, пробел] и смещение. */
export function dashesFor(length: number, from: number, to: number): { dasharray: [number, number]; dashoffset: number } {
  const a = Math.min(Math.max(from, 0), 1);
  const b = Math.min(Math.max(to, a), 1);
  const visible = (b - a) * length;
  // пробел чуть длиннее остатка: повторный штрих не попадёт на путь из-за погрешности чисел
  return { dasharray: [visible, length - visible + 0.1], dashoffset: -a * length };
}

export type Pt = [number, number];

const num = (n: number) => String(Math.round(n * 10) / 10);

/**
 * Строка `d` по точкам. Прямые отрезки (`smooth = false`) или плавная кривая, проходящая через все точки:
 * контрольные точки кубической кривой берутся по формуле Катмулла — Рома (шестая часть разности соседей).
 */
export function pointsToPath(points: Pt[], { closed = false, smooth = true }: { closed?: boolean; smooth?: boolean } = {}): string {
  if (points.length === 0) return '';
  const n = points.length;
  let d = `M${num(points[0][0])} ${num(points[0][1])}`;
  if (n === 1) return d;
  const at = (i: number): Pt => (closed ? points[(i + n) % n] : points[Math.min(Math.max(i, 0), n - 1)]);
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p1 = at(i);
    const p2 = at(i + 1);
    if (!smooth) {
      d += ` L${num(p2[0])} ${num(p2[1])}`;
      continue;
    }
    const p0 = at(i - 1);
    const p3 = at(i + 2);
    const c1: Pt = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2: Pt = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${num(c1[0])} ${num(c1[1])} ${num(c2[0])} ${num(c2[1])} ${num(p2[0])} ${num(p2[1])}`;
  }
  return closed ? d + ' Z' : d;
}
