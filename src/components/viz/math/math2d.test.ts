import { describe, expect, it } from 'vitest';
import { angleBetween, apply, cross, det2, dot, fmt, multiply, project, rotation, scaling, translation } from './math2d';

describe('math2d', () => {
  it('скалярное и векторное произведения', () => {
    expect(dot([1, 2], [3, 4])).toBe(11);
    expect(cross([1, 0], [0, 1])).toBe(1);
    expect(cross([0, 1], [1, 0])).toBe(-1);
    expect(angleBetween([1, 0], [0, 2])).toBeCloseTo(Math.PI / 2);
    expect(project([3, 4], [2, 0])).toEqual([3, 0]);
  });

  it('порядок умножения: T·R поворачивает, потом переносит', () => {
    const tr = multiply(translation(2, 0), rotation(Math.PI / 2));
    const rt = multiply(rotation(Math.PI / 2), translation(2, 0));
    const [x1, y1] = apply(tr, [1, 0]);
    const [x2, y2] = apply(rt, [1, 0]);
    expect([x1, y1].map((v) => fmt(v))).toEqual(['2', '1']);
    expect([x2, y2].map((v) => fmt(v))).toEqual(['0', '3']);
  });

  it('определитель — множитель площади', () => {
    expect(det2(scaling(2, 3))).toBe(6);
    expect(det2(scaling(-1, 1))).toBe(-1);
    expect(det2(rotation(1))).toBeCloseTo(1);
  });
});
