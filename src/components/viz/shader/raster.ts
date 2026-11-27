// Модель растеризации треугольника (как её делает GPU, без оптимизаций):
// для каждого центра пикселя считаются три «функции рёбер» — знаковые площади; пиксель покрыт, если все три
// одного знака с площадью треугольника. Те же числа, делённые на площадь, — барицентрические веса для varying.

export type P = [number, number];

/** Знаковая площадь параллелограмма на векторах AB и AP (удвоенная площадь треугольника ABP). > 0 — P слева от AB. */
export const edge = (a: P, b: P, p: P) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);

export interface Fragment {
  x: number;
  y: number;
  /** Центр пикселя. */
  c: P;
  /** Функции рёбер BC, CA, AB в центре (со знаком, приведённым к «внутри ≥ 0»). */
  w: [number, number, number];
  /** Барицентрические веса A, B, C: сумма 1. */
  l: [number, number, number];
  inside: boolean;
}

/** Все пиксели сетки w×h с результатом проверки покрытия. y растёт вверх, как gl_FragCoord. */
export function rasterize(tri: [P, P, P], w: number, h: number): { area: number; fragments: Fragment[] } {
  const [a, b, c] = tri;
  const area = edge(a, b, c);
  const sign = area < 0 ? -1 : 1;
  const fragments: Fragment[] = [];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p: P = [x + 0.5, y + 0.5];
      const ws: [number, number, number] = [sign * edge(b, c, p), sign * edge(c, a, p), sign * edge(a, b, p)];
      const inside = area !== 0 && ws.every((v) => v >= 0);
      const abs = Math.abs(area) || 1;
      fragments.push({ x, y, c: p, w: ws, l: [ws[0] / abs, ws[1] / abs, ws[2] / abs], inside });
    }
  return { area, fragments };
}

// ---------- Правило ребра (38/03) ----------
// Дальше — координаты экрана с осью y ВНИЗ (ряд 0 сверху, как в ImageData и в D3D). Треугольник приводится к
// площади > 0 (на экране это обход по часовой), тогда «внутри» = все функции рёбер > 0.

export type EdgeRule = 'ge' | 'gt' | 'topleft';

/**
 * Ребро a → b треугольника с площадью > 0 — верхнее или левое (y вниз)?
 * Верхнее: горизонтальное, внутренность под ним → идёт вправо (dy = 0, dx > 0).
 * Левое: не горизонтальное, внутренность справа → идёт вверх (dy < 0).
 */
export const isTopLeft = (a: P, b: P) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  return (dy === 0 && dx > 0) || dy < 0;
};

/** Центр с функцией ребра w — внутри по правилу? */
export const passes = (w: number, rule: EdgeRule, topLeft: boolean) =>
  rule === 'ge' ? w >= 0 : rule === 'gt' ? w > 0 : w > 0 || (w === 0 && topLeft);

/** Покрытие w×h (ряды сверху вниз): 1 — центр пикселя внутри по правилу. Обход вершин любой. */
export function coverage(tri: [P, P, P], w: number, h: number, rule: EdgeRule): Uint8Array {
  const out = new Uint8Array(w * h);
  let [a, b, c] = tri;
  const area = edge(a, b, c);
  if (area === 0) return out;
  if (area < 0) [b, c] = [c, b];
  const E: [P, P][] = [
    [b, c],
    [c, a],
    [a, b],
  ];
  const tl = E.map(([u, v]) => isTopLeft(u, v));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p: P = [x + 0.5, y + 0.5];
      if (E.every(([u, v], k) => passes(edge(u, v, p), rule, tl[k]))) out[y * w + x] = 1;
    }
  return out;
}

export interface SharedCell {
  x: number;
  y: number;
  /** Кто покрыл: 0 — никто, 1 — первый, 2 — второй, 3 — оба (двойной). */
  by: 0 | 1 | 2 | 3;
  /** Центр на общем ребре внутри отрезка, но не покрыт никем — дырка. */
  hole: boolean;
}

/**
 * Четырёхугольник q0..q3 = два треугольника (q0, q1, q2) и (q0, q2, q3) с общим ребром q0–q2.
 * Двойные — пиксели, покрытые обоими; дырки — центры строго внутри общего ребра, которые не взял никто.
 */
export function sharedEdge(q: [P, P, P, P], w: number, h: number, rule: EdgeRule) {
  const t1: [P, P, P] = [q[0], q[1], q[2]];
  const t2: [P, P, P] = [q[0], q[2], q[3]];
  const c1 = coverage(t1, w, h, rule);
  const c2 = coverage(t2, w, h, rule);
  const cells: SharedCell[] = [];
  let doubles = 0;
  let holes = 0;
  const [a, b] = [q[0], q[2]];
  const len2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2;
  // по разные стороны от общего ребра — иначе треугольники накладываются, и «дырок» нет по определению
  const opposite = edge(a, b, q[1]) * edge(a, b, q[3]) < 0;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const by = (c1[i] + 2 * c2[i]) as 0 | 1 | 2 | 3;
      const p: P = [x + 0.5, y + 0.5];
      const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (len2 || 1);
      const hole = opposite && by === 0 && len2 > 0 && edge(a, b, p) === 0 && t > 0 && t < 1;
      if (by === 3) doubles++;
      if (hole) holes++;
      cells.push({ x, y, by, hole });
    }
  return { cells, doubles, holes, area1: edge(...t1), area2: edge(...t2) };
}
