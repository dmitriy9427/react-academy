import { describe, expect, it } from 'vitest';
import { bresenhamLine, ddaLine, hasGaps, naiveLine, rasterLine, shortAxisError, wuLine, type Pt } from './lineraster';

const A: Pt = [1, 1];
const B: Pt = [9, 4];
const xy = (r: { pixels: { x: number; y: number }[] }) => r.pixels.map((p) => `${p.x},${p.y}`).join(' ');
const PICTURE = '1,1 2,1 3,2 4,2 5,3 6,3 7,3 8,4 9,4';

describe('lineraster: числа урока 38/02', () => {
  it('(1, 1) → (9, 4): наивная, DDA и Брезенхэм дают картинку урока', () => {
    expect(xy(naiveLine(A, B))).toBe(PICTURE);
    expect(xy(ddaLine(A, B))).toBe(PICTURE);
    expect(xy(bresenhamLine(A, B))).toBe(PICTURE);
  });

  it('Брезенхэм: d −2 → 4 → −6 → 0 → −10 → −4 → 2 → −8 → −2 → 4', () => {
    const s = bresenhamLine(A, B).bres!;
    expect([s.M, s.m]).toEqual([8, 3]);
    expect([s.steps[0].d, ...s.steps.map((t) => t.next)]).toEqual([-2, 4, -6, 0, -10, -4, 2, -8, -2, 4]);
  });

  it('крутой (1, 1) → (4, 9): наивно 4 пикселя с дырками, Брезенхэм — пиксели из урока', () => {
    const n = naiveLine(A, [4, 9]);
    expect(xy(n)).toBe('1,1 2,4 3,6 4,9');
    expect(hasGaps(n.pixels)).toBe(true);
    expect(xy(bresenhamLine(A, [4, 9]))).toBe('1,1 1,2 2,3 2,4 3,5 3,6 3,7 4,8 4,9');
  });

  it('наивная: вертикаль — NaN и угол (0, 0), справа налево — пусто', () => {
    const v = naiveLine([5, 1], [5, 9]);
    expect(v.pixels).toEqual([]);
    expect(v.nanCorner).toBe(true);
    expect(naiveLine(B, A).pixels).toEqual([]);
  });

  it('ровно посередине: d >= 0 выбирает пиксель ближе к концу', () => {
    expect(xy(bresenhamLine([0, 0], [2, 1]))).toBe('0,0 1,1 2,1');
    expect(xy(bresenhamLine([2, 1], [0, 0]))).toBe('2,1 1,0 0,0');
  });

  it('Ву: доли столбцов из таблицы урока, сумма 1', () => {
    const w = wuLine(A, B).wu!;
    expect(w.map((s) => Math.round(255 * s.a.a))).toEqual([255, 159, 64, 223, 128, 32, 191, 96, 255]);
    expect(w.map((s) => Math.round(255 * s.b.a))).toEqual([0, 96, 191, 32, 128, 223, 64, 159, 0]);
    expect(w[3].a).toMatchObject({ x: 4, y: 2 });
    expect(w[3].b).toMatchObject({ x: 4, y: 3 });
  });

  it('все направления: DDA и Брезенхэм без дырок и не дальше полпикселя от идеала', () => {
    for (let dx = -6; dx <= 6; dx++)
      for (let dy = -6; dy <= 6; dy++) {
        const p0: Pt = [7, 7];
        const p1: Pt = [7 + dx, 7 + dy];
        for (const mode of ['dda', 'bresenham'] as const) {
          const r = rasterLine(mode, p0, p1);
          expect(hasGaps(r.pixels)).toBe(false);
          expect(r.pixels.length).toBe(Math.max(Math.abs(dx), Math.abs(dy)) + 1);
          for (const p of r.pixels) expect(shortAxisError(p, p0, p1)).toBeLessThanOrEqual(0.5 + 1e-9);
          expect(r.pixels.at(-1)).toMatchObject({ x: p1[0], y: p1[1] });
        }
      }
  });
});
