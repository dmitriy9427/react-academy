// Модель визуализации NoiseViz (урок 42/10): хеш PCG, кривые сглаживания, value noise и gradient noise
// в 1D и 2D — ровно те формулы, что в шейдерах уроков 10 и 11 (хеш совпадает с GPU бит в бит).

export type V = [number, number];
export type Kind = 'value' | 'gradient';
export type Fade = 'step' | 'linear' | 'smooth' | 'quintic';

/** PCG-хеш 32-битного числа: как `uint pcg(uint v)` в шейдере (умножение по модулю 2³² — Math.imul). */
export function pcg(v: number): number {
  const s = (Math.imul(v >>> 0, 747796405) + 2891336453) >>> 0;
  const w = Math.imul(((s >>> ((s >>> 28) + 4)) ^ s) >>> 0, 277803737) >>> 0;
  return ((w >>> 22) ^ w) >>> 0;
}

/** hash21 для клетки с целыми номерами (x, y): как `float(pcg(q.x + pcg(q.y))) / 4294967295.0`. */
export function hashCell(x: number, y: number): number {
  return pcg(((x >>> 0) + pcg(y >>> 0)) >>> 0) / 4294967295;
}

/** Кривая сглаживания u(t), t — положение внутри клетки 0..1. */
export function fade(k: Fade, t: number): number {
  if (k === 'step') return 0; // внутри клетки [0, 1) берём левый узел; в f = 1 — предел слева
  if (k === 'linear') return t;
  if (k === 'smooth') return t * t * (3 - 2 * t);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** Первая производная u'(t). */
export function fadeD1(k: Fade, t: number): number {
  if (k === 'step') return 0;
  if (k === 'linear') return 1;
  if (k === 'smooth') return 6 * t - 6 * t * t;
  return 30 * t * t * (t - 1) * (t - 1);
}

/** Вторая производная u''(t). */
export function fadeD2(k: Fade, t: number): number {
  if (k === 'step' || k === 'linear') return 0;
  if (k === 'smooth') return 6 - 12 * t;
  return 60 * t - 180 * t * t + 120 * t * t * t;
}

export const FADE_FORMULA: Record<Fade, string> = {
  step: 'u = 0 (берём только левый узел)',
  linear: 'u = t',
  smooth: 'u = 3t² − 2t³',
  quintic: 'u = 6t⁵ − 15t⁴ + 10t³',
};

/** Наклон в узле i для 1D gradient noise: −1..1. */
export function grad1(i: number): number {
  return 2 * hashCell(i, 0) - 1;
}

/** Направление в узле (x, y) для 2D gradient noise: единичный вектор под случайным углом 2π·hash. */
export function grad2(x: number, y: number): V {
  const a = 6.2831853 * hashCell(x, y);
  return [Math.cos(a), Math.sin(a)];
}

export interface Noise1 {
  n: number;
  d1: number; // производная по x внутри клетки
  d2: number; // вторая производная
  i: number;
  f: number;
  u: number;
  /** value: значения a, b в узлах; gradient: наклоны g0, g1 */
  a: number;
  b: number;
  /** что смешиваем: value — a и b; gradient — g0·f и g1·(f − 1) */
  left: number;
  right: number;
}

/** 1D-шум в точке x (внутри клетки floor(x); в узле — значение правой клетки). */
export function noise1(kind: Kind, k: Fade, x: number): Noise1 {
  const i = Math.floor(x);
  const f = x - i;
  return noise1In(kind, k, i, f);
}

/** То же, но с явной клеткой: f может быть 1 (предел слева у узла i + 1). */
export function noise1In(kind: Kind, k: Fade, i: number, f: number): Noise1 {
  const u = fade(k, f);
  const u1 = fadeD1(k, f);
  const u2 = fadeD2(k, f);
  if (kind === 'value') {
    const a = hashCell(i, 0);
    const b = hashCell(i + 1, 0);
    return { n: a + (b - a) * u, d1: (b - a) * u1, d2: (b - a) * u2, i, f, u, a, b, left: a, right: b };
  }
  const g0 = grad1(i);
  const g1 = grad1(i + 1);
  const L = g0 * f; // прямая через узел i с наклоном g0
  const R = g1 * (f - 1); // прямая через узел i + 1 с наклоном g1
  const D = R - L;
  const dD = g1 - g0;
  return { n: L + D * u, d1: g0 + dD * u + D * u1, d2: 2 * dD * u1 + D * u2, i, f, u, a: g0, b: g1, left: L, right: R };
}

export interface Corner {
  /** смещение угла в клетке: (0,0) левый нижний, (1,0), (0,1), (1,1) */
  c: V;
  /** номер узла решётки */
  node: V;
  /** value: число в узле; gradient: dot(g, f − c) */
  value: number;
  /** gradient: направление в узле */
  g?: V;
  /** вектор от угла к точке: f − c */
  rel: V;
  /** вес угла: (1 − u.x или u.x)·(1 − u.y или u.y) */
  w: number;
  /** вклад: w·value */
  contrib: number;
}

export interface Noise2 {
  n: number;
  i: V;
  f: V;
  u: V;
  corners: Corner[];
  /** промежуточные mix по нижнему и верхнему краю (как в шейдере) */
  bottom: number;
  top: number;
}

const OFFS: V[] = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
];

/** 2D-шум: value — mix(mix(a, b, u.x), mix(c, d, u.x), u.y); gradient — то же для dot(g, f − c). */
export function noise2(kind: Kind, k: Fade, p: V): Noise2 {
  const i: V = [Math.floor(p[0]), Math.floor(p[1])];
  const f: V = [p[0] - i[0], p[1] - i[1]];
  const u: V = [fade(k, f[0]), fade(k, f[1])];
  const corners = OFFS.map((c): Corner => {
    const node: V = [i[0] + c[0], i[1] + c[1]];
    const rel: V = [f[0] - c[0], f[1] - c[1]];
    const w = (c[0] ? u[0] : 1 - u[0]) * (c[1] ? u[1] : 1 - u[1]);
    if (kind === 'value') {
      const value = hashCell(node[0], node[1]);
      return { c, node, value, rel, w, contrib: w * value };
    }
    const g = grad2(node[0], node[1]);
    const value = g[0] * rel[0] + g[1] * rel[1];
    return { c, node, value, g, rel, w, contrib: w * value };
  });
  const [a, b, c, d] = corners.map((q) => q.value);
  const bottom = a + (b - a) * u[0];
  const top = c + (d - c) * u[0];
  return { n: bottom + (top - bottom) * u[1], i, f, u, corners, bottom, top };
}

/** Вклад одного узла `node` в точке p (0, если p не в одной из четырёх клеток вокруг узла). */
export function nodeContribution(kind: Kind, k: Fade, node: V, p: V): number {
  const r = noise2(kind, k, p);
  const c = r.corners.find((q) => q.node[0] === node[0] && q.node[1] === node[1]);
  return c ? c.contrib : 0;
}

/** Яркость пикселя, как в песочницах урока: value — n, gradient — 0.5 + n (n примерно от −0.7 до 0.7). */
export function brightness(kind: Kind, n: number): number {
  return Math.min(1, Math.max(0, kind === 'value' ? n : 0.5 + n));
}
