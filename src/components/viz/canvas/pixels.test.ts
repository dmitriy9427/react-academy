import { describe, expect, it } from 'vitest';
import { createRecorder } from '../../../engine/recorder';
import { GRID_W, SHAPES, lineCoverage, partialCount, rayCrossings, winding } from './pixels';

const col = (cov: Float64Array, x: number, y = 5) => Math.round(cov[y * GRID_W + x] * 100) / 100;

describe('PixelLineViz: покрытие', () => {
  it('вертикальная линия толщиной 1 на x = 8 делит два столбца пополам, на x = 8,5 — один столбец целиком', () => {
    const a = lineCoverage(8, 1, 8, 9, 1);
    expect([col(a, 7), col(a, 8)]).toEqual([0.5, 0.5]);
    const b = lineCoverage(8.5, 1, 8.5, 9, 1);
    expect([col(b, 7), col(b, 8), col(b, 9)]).toEqual([0, 1, 0]);
    expect(partialCount(b)).toBe(0);
  });
  it('толщина 2: чётко на целой координате, размыто на половинной', () => {
    expect(partialCount(lineCoverage(8, 1, 8, 9, 2))).toBe(0);
    expect(partialCount(lineCoverage(8.5, 1, 8.5, 9, 2))).toBeGreaterThan(0);
  });
});

describe('PixelLineViz: обходы — та же арифметика, что у isPointInPath', () => {
  it('звезда: в центре 2, в луче 1; встречные квадраты дают 0 в середине', () => {
    const [starShape, same, opposite] = SHAPES;
    expect(winding(starShape.contours as never, 8, 5.3)).toBe(2);
    expect(rayCrossings(starShape.contours as never, 8, 5.3).map((h) => h.sign)).toEqual([1, 1]);
    expect(winding(same.contours as never, 8, 5)).toBe(2);
    expect(winding(opposite.contours as never, 8, 5)).toBe(0);
    expect(winding(opposite.contours as never, 4, 5)).toBe(1);
  });
  it('совпадает с самописцем на сетке точек', () => {
    for (const shape of SHAPES) {
      const ctx = createRecorder(16, 10) as unknown as CanvasRenderingContext2D;
      ctx.beginPath();
      for (const c of shape.contours) {
        c.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.closePath();
      }
      for (let y = 0.25; y < 10; y += 0.7) {
        for (let x = 0.3; x < 16; x += 0.7) {
          const w = winding(shape.contours as never, x, y);
          expect([shape.id, x, y, w !== 0, w % 2 !== 0]).toEqual([shape.id, x, y, ctx.isPointInPath(x, y), ctx.isPointInPath(x, y, 'evenodd')]);
        }
      }
    }
  });
});
