import { describe, expect, it } from 'vitest';
import { coverage, edge, isTopLeft, rasterize, sharedEdge, type P } from './raster';

describe('rasterize', () => {
  it('edge: знак говорит, с какой стороны точка', () => {
    expect(edge([0, 0], [4, 0], [1, 1])).toBe(4); // слева от направления AB — плюс
    expect(edge([0, 0], [4, 0], [1, -1])).toBe(-4);
  });

  it('покрыты только пиксели, чей центр внутри; веса в сумме 1 и совпадают с вершинами', () => {
    const tri: [P, P, P] = [[0, 0], [4, 0], [0, 4]];
    const { area, fragments } = rasterize(tri, 4, 4);
    expect(area).toBe(16);
    const inside = fragments.filter((f) => f.inside).map((f) => `${f.x},${f.y}`);
    // центры (x+.5, y+.5) с x + y + 1 ≤ 4
    expect(inside).toEqual(['0,0', '1,0', '2,0', '3,0', '0,1', '1,1', '2,1', '0,2', '1,2', '0,3']);
    for (const f of fragments.filter((f) => f.inside)) expect(f.l[0] + f.l[1] + f.l[2]).toBeCloseTo(1);
    const f00 = fragments[0];
    expect(f00.l).toEqual([0.75, 0.125, 0.125]); // центр (0.5, 0.5) ближе всего к A = (0,0)
  });

  it('обход по часовой стрелке покрывает те же пиксели', () => {
    const ccw = rasterize([[0, 0], [4, 0], [0, 4]], 4, 4).fragments.map((f) => f.inside);
    const cw = rasterize([[0, 0], [0, 4], [4, 0]], 4, 4).fragments.map((f) => f.inside);
    expect(cw).toEqual(ccw);
  });

  it('вырожденный треугольник не покрывает ничего', () => {
    expect(rasterize([[0, 0], [2, 2], [4, 4]], 4, 4).fragments.some((f) => f.inside)).toBe(false);
  });
});

describe('правило ребра (38/03, y вниз)', () => {
  const count = (a: Uint8Array) => a.reduce((s, v) => s + v, 0);
  it('isTopLeft: у треугольника с площадью > 0 верхнее ребро идёт вправо, левое — вверх', () => {
    const [a, b, c]: P[] = [[0, 0], [4, 0], [0, 4]]; // на экране y вниз: a — левый верхний, обход по часовой
    expect(edge(a, b, c)).toBeGreaterThan(0);
    expect(isTopLeft(a, b)).toBe(true); // верхнее
    expect(isTopLeft(b, c)).toBe(false); // правое (идёт вниз-влево)
    expect(isTopLeft(c, a)).toBe(true); // левое (идёт вверх)
  });

  it('прямоугольник 12 × 6 из двух треугольников: ≥ 0 — двойные, > 0 — дырки, правило — ровно 72', () => {
    const q: [P, P, P, P] = [[1.5, 1.5], [13.5, 1.5], [13.5, 7.5], [1.5, 7.5]];
    const ge = sharedEdge(q, 16, 10, 'ge');
    const gt = sharedEdge(q, 16, 10, 'gt');
    const tl = sharedEdge(q, 16, 10, 'topleft');
    expect([ge.doubles, ge.holes]).toEqual([7, 0]); // центры на диагонали, включая концы
    expect([gt.doubles, gt.holes]).toEqual([0, 5]); // внутри отрезка (3,5; 2,5) … (11,5; 6,5)
    expect([tl.doubles, tl.holes]).toEqual([0, 0]);
    expect(tl.cells.filter((c) => c.by > 0).length).toBe(12 * 6);
  });

  it('обход не важен: обе ориентации покрывают одно и то же', () => {
    const a = coverage([[1.5, 1.5], [9.5, 3.5], [3.5, 8.5]], 12, 10, 'topleft');
    const b = coverage([[1.5, 1.5], [3.5, 8.5], [9.5, 3.5]], 12, 10, 'topleft');
    expect(b).toEqual(a);
    expect(count(a)).toBeGreaterThan(0);
  });

  it('веер из шести треугольников вокруг центра пикселя: каждый пиксель ровно один раз', () => {
    const c: P = [7.5, 7.5];
    const ring: P[] = [[1.5, 7.5], [4.5, 1.5], [10.5, 1.5], [13.5, 7.5], [10.5, 13.5], [4.5, 13.5]];
    const sum = new Uint8Array(256);
    for (let i = 0; i < 6; i++) coverage([c, ring[i], ring[(i + 1) % 6]], 16, 16, 'topleft').forEach((v, k) => (sum[k] += v));
    expect(Math.max(...sum)).toBe(1);
    expect(count(sum)).toBe(108); // столько же насчитал WebGL в Chrome (Metal и SwiftShader)
  });
});
