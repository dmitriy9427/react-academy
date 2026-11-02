// Математика визуализаций модуля 37: векторы на плоскости и аффинные матрицы 3×3.

export type V2 = [number, number];
/** Матрица 3×3 по строкам: [a, c, tx, b, d, ty, 0, 0, 1] — столбцы a,b и c,d — образы базисных векторов. */
export type M3 = [number, number, number, number, number, number, number, number, number];

export const add = (a: V2, b: V2): V2 => [a[0] + b[0], a[1] + b[1]];
export const sub = (a: V2, b: V2): V2 => [a[0] - b[0], a[1] - b[1]];
export const scale = (a: V2, k: number): V2 => [a[0] * k, a[1] * k];
export const dot = (a: V2, b: V2) => a[0] * b[0] + a[1] * b[1];
/** z-компонента векторного произведения (a.x, a.y, 0) × (b.x, b.y, 0): площадь параллелограмма со знаком. */
export const cross = (a: V2, b: V2) => a[0] * b[1] - a[1] * b[0];
export const length = (a: V2) => Math.hypot(a[0], a[1]);
export const normalize = (a: V2): V2 => {
  const l = length(a);
  return l === 0 ? [0, 0] : [a[0] / l, a[1] / l];
};
/** Угол между векторами, 0…π. */
export const angleBetween = (a: V2, b: V2) => {
  const l = length(a) * length(b);
  return l === 0 ? 0 : Math.acos(Math.min(1, Math.max(-1, dot(a, b) / l)));
};
/** Проекция a на направление b. */
export const project = (a: V2, b: V2): V2 => {
  const bb = dot(b, b);
  return bb === 0 ? [0, 0] : scale(b, dot(a, b) / bb);
};

export const IDENTITY: M3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const translation = (tx: number, ty: number): M3 => [1, 0, tx, 0, 1, ty, 0, 0, 1];
export const rotation = (rad: number): M3 => {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return [c, -s, 0, s, c, 0, 0, 0, 1];
};
export const scaling = (sx: number, sy: number): M3 => [sx, 0, 0, 0, sy, 0, 0, 0, 1];
export const shear = (kx: number, ky: number): M3 => [1, kx, 0, ky, 1, 0, 0, 0, 1];

/** Произведение A·B: сначала применяется B, потом A. */
export function multiply(a: M3, b: M3): M3 {
  const out = new Array(9).fill(0) as M3;
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) for (let k = 0; k < 3; k++) out[r * 3 + c] += a[r * 3 + k] * b[k * 3 + c];
  return out;
}

/** Применить матрицу к точке (w = 1: перенос действует). */
export const apply = (m: M3, [x, y]: V2): V2 => [m[0] * x + m[1] * y + m[2], m[3] * x + m[4] * y + m[5]];

/** Определитель линейной части: во сколько раз меняется площадь; знак минус — зеркало. */
export const det2 = (m: M3) => m[0] * m[4] - m[1] * m[3];

/** Число для подписи: без «-0» и хвостов вроде 0.30000000000000004. */
export const fmt = (v: number, digits = 2) => {
  const r = Number(v.toFixed(digits));
  return Object.is(r, -0) ? '0' : String(r);
};
