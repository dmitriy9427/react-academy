// Модель UvPerspectiveViz (урок 38/04): наклонный квадрат и треугольник из таблицы урока, смешивание uv
// экранными весами и с поправкой на w. Координаты — в пикселях кадра, ось y вниз, центр пикселя — (x + 0,5; y + 0,5).

export type Vtx = { x: number; y: number; w: number; u: number; v: number };
export type Tri = [Vtx, Vtx, Vtx];
export type Uv = { u: number; v: number };

export type Sample = {
  tri: number;
  /** экранные веса */
  l: [number, number, number];
  /** λ / w */
  q: [number, number, number];
  /** сумма λ / w, то есть 1 / w точки поверхности */
  invW: number;
  affine: Uv;
  correct: Uv;
};

export const SQUARES = 8;
export const FLOOR_SIZE = { width: 120, height: 90 };
export const TRI_SIZE = { width: 8, height: 6 };

/** Точка наклонного квадрата: u — поперёк (0…1), v — от ближнего края (0) к дальнему (1). */
export function surfaceVertex(u: number, v: number, farW: number): Vtx {
  const w = 1 + (farW - 1) * v;
  // X и Y на поверхности линейны по u и v, на экране — делятся на w
  return { x: 60 + ((u - 0.5) * 112) / w, y: 45 + (40 - 80 * v) / w, w, u, v };
}

/** Квадрат, разрезанный на split × split кусков по поверхности, каждый кусок — два треугольника. */
export function tiltedSquare(farW: number, split: number): Tri[] {
  const out: Tri[] = [];
  for (let i = 0; i < split; i++)
    for (let j = 0; j < split; j++) {
      const q = (du: number, dv: number) => surfaceVertex((i + du) / split, (j + dv) / split, farW);
      out.push([q(0, 1), q(1, 1), q(1, 0)], [q(0, 1), q(1, 0), q(0, 0)]);
    }
  return out;
}

/** Треугольник из таблиц урока: A(1; 1), B(7; 1), C(1; 5), дальняя только вершина B. */
export function lessonTriangle(wb: number): Tri[] {
  return [
    [
      { x: 1, y: 1, w: 1, u: 0, v: 0 },
      { x: 7, y: 1, w: wb, u: 1, v: 0 },
      { x: 1, y: 5, w: 1, u: 0, v: 1 },
    ],
  ];
}

const edge = (a: Vtx, b: Vtx, px: number, py: number) => (b.x - a.x) * (py - a.y) - (b.y - a.y) * (px - a.x);

/** Расчёт точки (px, py) в треугольнике; null — точка снаружи. */
export function sampleTri(t: Tri, px: number, py: number, tri = 0): Sample | null {
  const [a, b, c] = t;
  const area = edge(a, b, c.x, c.y);
  if (area === 0) return null;
  const l: [number, number, number] = [edge(b, c, px, py) / area, edge(c, a, px, py) / area, edge(a, b, px, py) / area];
  if (l.some((x) => x < -1e-9)) return null;
  const q: [number, number, number] = [l[0] / a.w, l[1] / b.w, l[2] / c.w];
  const invW = q[0] + q[1] + q[2];
  const mix = (k: [number, number, number], key: 'u' | 'v') => k[0] * a[key] + k[1] * b[key] + k[2] * c[key];
  return {
    tri,
    l,
    q,
    invW,
    affine: { u: mix(l, 'u'), v: mix(l, 'v') },
    correct: { u: mix(q, 'u') / invW, v: mix(q, 'v') / invW },
  };
}

/** Первый треугольник, накрывающий точку: на общих сторонах значения у соседей совпадают. */
export function sampleAt(tris: Tri[], px: number, py: number): Sample | null {
  for (let i = 0; i < tris.length; i++) {
    const s = sampleTri(tris[i], px, py, i);
    if (s) return s;
  }
  return null;
}

export const isDark = ({ u, v }: Uv) => (Math.floor(u * SQUARES + 1e-9) + Math.floor(v * SQUARES + 1e-9)) % 2 !== 0;

/**
 * Наибольшая разница «аффинно − правильно» по v у квадрата, разрезанного на split кусков.
 * Для куска длиной Δv с расстояниями w0 → w1 максимум равен Δv · (√w1 − √w0) / (√w1 + √w0).
 */
export function maxError(farW: number, split: number): number {
  let worst = 0;
  for (let j = 0; j < split; j++) {
    const s0 = Math.sqrt(1 + ((farW - 1) * j) / split);
    const s1 = Math.sqrt(1 + ((farW - 1) * (j + 1)) / split);
    worst = Math.max(worst, (s1 - s0) / (s1 + s0) / split);
  }
  return worst;
}
