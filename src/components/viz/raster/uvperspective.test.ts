import { describe, expect, it } from 'vitest';
import { isDark, lessonTriangle, maxError, sampleAt, sampleTri, surfaceVertex, tiltedSquare, FLOOR_SIZE } from './uvperspective';

const near = (got: number[], want: number[], digits = 4) => got.forEach((x, i) => expect(x).toBeCloseTo(want[i], digits));

describe('uvperspective: числа урока 38/04', () => {
  it('пиксель (2; 2), w = (1, 3, 1): веса, λ / w, аффинно и с поправкой', () => {
    const s = sampleAt(lessonTriangle(3), 2.5, 2.5)!;
    near(s.l, [0.375, 0.25, 0.375]);
    near(s.q, [0.375, 0.25 / 3, 0.375]);
    near([s.invW, 1 / s.invW], [0.8333, 1.2]);
    near([s.affine.u, s.affine.v], [0.25, 0.375]);
    near([s.correct.u, s.correct.v], [0.1, 0.45]);
  });

  it('одинаковые w — поправка ничего не меняет', () => {
    const s = sampleAt(lessonTriangle(1), 2.5, 2.5)!;
    near([s.correct.u, s.correct.v], [s.affine.u, s.affine.v], 12);
  });

  it('снаружи треугольника — null', () => {
    expect(sampleAt(lessonTriangle(3), 6.5, 4.5)).toBeNull();
  });

  it('ошибка по числу кусков — таблица урока (w от 1 до 3)', () => {
    expect([1, 2, 4, 8].map((n) => maxError(3, n).toFixed(3))).toEqual(['0.268', '0.086', '0.025', '0.007']);
    expect(maxError(1, 1)).toBe(0);
  });
});

describe('uvperspective: наклонный квадрат', () => {
  it('при дальнем w = 1 квадрат параллелен экрану', () => {
    expect(surfaceVertex(0, 0, 1)).toMatchObject({ x: 4, y: 85, w: 1 });
    expect(surfaceVertex(0, 1, 1)).toMatchObject({ x: 4, y: 5, w: 1 });
  });

  it('с поправкой uv не зависит от разрезания и возвращает точку поверхности', () => {
    for (const [u, v] of [[0.1, 0.1], [0.33, 0.71], [0.8, 0.45], [0.55, 0.9]]) {
      const p = surfaceVertex(u, v, 4);
      for (const split of [1, 2, 8]) {
        const s = sampleAt(tiltedSquare(4, split), p.x, p.y)!;
        near([s.correct.u, s.correct.v], [u, v], 9);
      }
    }
  });

  it('maxError — настоящий максимум по всем пикселям кадра, по обеим координатам', () => {
    for (const farW of [3, 6])
      for (const split of [1, 2, 4]) {
        const tris = tiltedSquare(farW, split);
        let worst = 0;
        for (const t of tris)
          for (let y = 0.5; y < FLOOR_SIZE.height; y += 0.25)
            for (let x = 0.5; x < FLOOR_SIZE.width; x += 0.25) {
              const s = sampleTri(t, x, y);
              if (s) worst = Math.max(worst, Math.abs(s.affine.u - s.correct.u), Math.abs(s.affine.v - s.correct.v));
            }
        expect(worst).toBeLessThanOrEqual(maxError(farW, split) + 1e-9);
        expect(worst).toBeGreaterThan(maxError(farW, split) * 0.93);
      }
  });

  it('клетки: соседние различаются', () => {
    expect(isDark({ u: 0.05, v: 0.05 })).toBe(false);
    expect(isDark({ u: 0.15, v: 0.05 })).toBe(true);
    expect(isDark({ u: 0.15, v: 0.15 })).toBe(false);
  });
});
