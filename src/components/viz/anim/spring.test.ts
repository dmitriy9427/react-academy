import { describe, expect, it } from 'vitest';
import { dampingRatio, regime, settleTime, simulate, springExact, springStep, springToLinear } from './spring';

const soft = { stiffness: 100, damping: 10, mass: 1 };

describe('spring', () => {
  it('ζ и режимы', () => {
    expect(dampingRatio(soft)).toBeCloseTo(0.5);
    expect(regime(soft)).toBe('under');
    expect(regime({ stiffness: 100, damping: 20, mass: 1 })).toBe('critical');
    expect(regime({ stiffness: 100, damping: 40, mass: 1 })).toBe('over');
  });

  it('точное решение: старт, цель, начальная скорость', () => {
    for (const p of [soft, { stiffness: 100, damping: 20, mass: 1 }, { stiffness: 100, damping: 40, mass: 1 }]) {
      expect(springExact(p, 0, 0, 1, 0)).toBeCloseTo(0);
      expect(springExact(p, 0, 0, 1, 20)).toBeCloseTo(1);
      const h = 1e-5;
      expect((springExact(p, 0, 3, 1, h) - springExact(p, 0, 3, 1, 0)) / h).toBeCloseTo(3, 2);
    }
  });

  it('полунеявный Эйлер с мелким шагом совпадает с точным решением', () => {
    const xs = simulate(soft, 0, 1, 1 / 2000, 1);
    expect(xs[xs.length - 1]).toBeCloseTo(springExact(soft, 0, 0, 1, 1), 2);
  });

  it('явный Эйлер на крупном шаге раскачивается, полунеявный — нет', () => {
    const stiff = { stiffness: 900, damping: 4, mass: 1 };
    const amp = (xs: number[]) => Math.max(...xs.slice(-30).map((x) => Math.abs(x - 1)));
    expect(amp(simulate(stiff, 0, 1, 1 / 30, 4, 'explicit'))).toBeGreaterThan(1);
    expect(amp(simulate(stiff, 0, 1, 1 / 30, 4, 'semi'))).toBeLessThan(0.5);
  });

  it('springStep: порядок обновления', () => {
    expect(springStep({ x: 0, v: 0 }, soft, 1, 0.1, 'explicit')).toEqual({ x: 0, v: 10 });
    expect(springStep({ x: 0, v: 0 }, soft, 1, 0.1, 'semi')).toEqual({ x: 1, v: 10 });
  });

  it('время успокоения и linear()', () => {
    const t = settleTime(soft);
    expect(t).toBeGreaterThan(1);
    expect(t).toBeLessThan(1.6);
    const lin = springToLinear(soft, 20);
    expect(lin.easing.startsWith('linear(0, ')).toBe(true);
    expect(lin.easing.endsWith(', 1)')).toBe(true);
    expect(lin.duration).toBeGreaterThanOrEqual(t * 1000);
    expect(lin.points).toBe(lin.duration / 20 + 1);
  });
});
