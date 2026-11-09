import { describe, expect, it } from 'vitest';
import { edge, rasterize, type P } from './raster';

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
