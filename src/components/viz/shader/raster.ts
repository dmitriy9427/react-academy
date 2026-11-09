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
