import { describe, expect, it } from 'vitest';
import { bezierCss, cubicBezier } from './bezier';

describe('cubicBezier', () => {
  it('linear — тождество, края закреплены', () => {
    const f = cubicBezier(0, 0, 1, 1);
    for (const x of [0, 0.1, 0.5, 0.93, 1]) expect(f(x)).toBeCloseTo(x, 5);
    expect(f(-1)).toBe(0);
    expect(f(2)).toBe(1);
  });

  it('ease совпадает с эталоном браузера', () => {
    const ease = cubicBezier(0.25, 0.1, 0.25, 1);
    expect(ease(0.25)).toBeCloseTo(0.4085, 3);
    expect(ease(0.5)).toBeCloseTo(0.8024, 3);
  });

  it('ease-in-out симметричен, back-out перелетает за 1', () => {
    const io = cubicBezier(0.42, 0, 0.58, 1);
    expect(io(0.5)).toBeCloseTo(0.5, 5);
    expect(io(0.3) + io(0.7)).toBeCloseTo(1, 5);
    const back = cubicBezier(0.34, 1.56, 0.64, 1);
    expect(Math.max(...Array.from({ length: 99 }, (_, i) => back((i + 1) / 100)))).toBeGreaterThan(1.05);
  });

  it('пологий участок (производная x ≈ 0) решается бисекцией', () => {
    const f = cubicBezier(1, 0, 0, 1);
    expect(f(0.5)).toBeCloseTo(0.5, 4);
    expect(f(0.49)).toBeLessThan(f(0.51));
  });
});

it('bezierCss: ключевое слово для пресета, иначе функция', () => {
  expect(bezierCss([0.25, 0.1, 0.25, 1])).toBe('ease');
  expect(bezierCss([0.2, 0, 0, 1])).toBe('cubic-bezier(0.2, 0, 0, 1)');
});
