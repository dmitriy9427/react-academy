import { describe, expect, it } from 'vitest';
import { spring } from 'motion';
import { physicsToVisual, springPeak, springValue, visualToPhysics } from './motionSpring';

const real = (opts: object) => spring({ keyframes: [0, 100], ...opts });

describe('пружина Motion: visualDuration/bounce ↔ stiffness/damping', () => {
  for (const [T, b] of [
    [0.3, 0],
    [0.5, 0.25],
    [0.8, 0.5],
    [0.2, 0.7],
  ]) {
    it(`visualDuration ${T}, bounce ${b}: кривая совпадает с настоящим spring()`, () => {
      const p = visualToPhysics(T, b);
      const g = real({ visualDuration: T, bounce: b });
      const gp = real({ stiffness: p.stiffness, damping: p.damping, mass: 1 });
      // после done Motion ставит ровно цель (пороги покоя), поэтому сравниваем движение до остановки
      for (let ms = 0; ms <= 1500 && !g.next(ms).done; ms += 37) {
        expect(springValue(p, 0, 100, ms / 1000)).toBeCloseTo(g.next(ms).value, 2);
        expect(gp.next(ms).value).toBeCloseTo(g.next(ms).value, 2);
      }
    });
  }

  it('без множителя 1.2 (запись SwiftUI) кривая заметно другая', () => {
    const swift = visualToPhysics(0.5, 0.25, 1);
    const g = real({ visualDuration: 0.5, bounce: 0.25 });
    expect(Math.abs(springValue(swift, 0, 100, 0.1) - g.next(100).value)).toBeGreaterThan(5);
  });

  it('числа из урока: 0.5 с / 0.25 → k ≈ 109.66, c ≈ 15.71; при bounce 0 к visualDuration пройдено ≈ 96.7 %', () => {
    const p = visualToPhysics(0.5, 0.25);
    expect(p.stiffness).toBeCloseTo(109.66, 2);
    expect(p.damping).toBeCloseTo(15.71, 2);
    expect(real({ visualDuration: 0.3, bounce: 0 }).next(300).value).toBeCloseTo(96.68, 1);
    const peak = springPeak(p, 1);
    expect(peak.t).toBeCloseTo(0.453, 2);
    expect(peak.value).toBeCloseTo(1.0284, 3);
  });

  it('обратный перевод возвращает исходные числа', () => {
    const v = physicsToVisual(visualToPhysics(0.4, 0.3));
    expect(v.visualDuration).toBeCloseTo(0.4, 6);
    expect(v.bounce).toBeCloseTo(0.3, 6);
  });

  it('пружина Motion по умолчанию (type: "spring" без параметров) — k 100, c 10, m 1', () => {
    const g = real({});
    const gp = real({ stiffness: 100, damping: 10, mass: 1 });
    expect(g.next(300).value).toBeCloseTo(gp.next(300).value, 6);
    expect(springValue({ stiffness: 100, damping: 10, mass: 1 }, 0, 100, 0.3)).toBeCloseTo(g.next(300).value, 2);
  });
});
