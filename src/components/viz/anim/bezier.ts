// cubic-bezier как в CSS: P0 = (0, 0), P3 = (1, 1); по x (доле времени) находим t кривой, возвращаем y.

const coord = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
const slope = (t: number, a: number, b: number) => 3 * (1 - t) * (1 - t) * a + 6 * (1 - t) * t * (b - a) + 3 * t * t * (1 - b);

export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const solveT = (x: number) => {
    // Ньютон сходится за пару шагов, если производная не близка к нулю
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = coord(t, x1, x2) - x;
      if (Math.abs(err) < 1e-7) return t;
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    // иначе — бисекция: x(t) монотонна, потому что x1, x2 ∈ [0, 1]
    let lo = 0;
    let hi = 1;
    t = x;
    for (let i = 0; i < 40; i++) {
      const v = coord(t, x1, x2);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = t;
      else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    return coord(solveT(x), y1, y2);
  };
}

export type Bezier = [number, number, number, number];

export const EASING_PRESETS: { name: string; css: string; pts: Bezier }[] = [
  { name: 'linear', css: 'linear', pts: [0, 0, 1, 1] },
  { name: 'ease', css: 'ease', pts: [0.25, 0.1, 0.25, 1] },
  { name: 'ease-in', css: 'ease-in', pts: [0.42, 0, 1, 1] },
  { name: 'ease-out', css: 'ease-out', pts: [0, 0, 0.58, 1] },
  { name: 'ease-in-out', css: 'ease-in-out', pts: [0.42, 0, 0.58, 1] },
  { name: 'back-out', css: 'cubic-bezier(0.34, 1.56, 0.64, 1)', pts: [0.34, 1.56, 0.64, 1] },
  { name: 'anticipate', css: 'cubic-bezier(0.68, -0.6, 0.32, 1.6)', pts: [0.68, -0.6, 0.32, 1.6] },
];

export const bezierCss = ([x1, y1, x2, y2]: Bezier) => {
  const preset = EASING_PRESETS.find((p) => p.pts.every((v, i) => v === [x1, y1, x2, y2][i]));
  return preset?.css ?? `cubic-bezier(${x1}, ${y1}, ${x2}, ${y2})`;
};
