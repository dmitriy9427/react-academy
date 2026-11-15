import { describe, expect, it } from 'vitest';
import { defaults, derivative, FNS, fmt, glslFract, glslMod, glslSmoothstep, GROUPS, jsRem, lit, sample, undefinedSpans } from './fplot';

describe('fplot — встроенные функции GLSL', () => {
  it('mod и fract — через floor, в отличие от % в JS', () => {
    expect(glslMod(-0.5, 1)).toBe(0.5);
    expect(jsRem(-0.5, 1)).toBe(-0.5);
    expect(glslMod(-2.5, 2)).toBe(1.5);
    expect(glslFract(-0.25)).toBe(0.75);
    expect(glslFract(3.75)).toBe(0.75);
  });

  it('smoothstep: 3t² − 2t³ после приведения к 0..1', () => {
    expect(glslSmoothstep(0, 1, 0.25)).toBeCloseTo(0.15625, 10);
    expect(glslSmoothstep(0, 1, 0.75)).toBeCloseTo(0.84375, 10);
    expect(glslSmoothstep(0.2, 0.8, 0.5)).toBeCloseTo(0.5, 10);
    expect(glslSmoothstep(0.2, 0.8, -3)).toBe(0);
    expect(glslSmoothstep(0.2, 0.8, 3)).toBe(1);
  });

  it('pow, log и sqrt от отрицательного — NaN (не определено), mix не ограничивает t', () => {
    expect(FNS.pow.f(-2, { k: 2 })).toBeNaN();
    expect(FNS.pow.f(0.5, { k: 2 })).toBe(0.25);
    expect(FNS.log.f(0, {})).toBeNaN();
    expect(FNS.sqrt.f(-1, {})).toBeNaN();
    expect(FNS.mix.f(1.5, { a: 0, b: 1 })).toBe(1.5);
    expect(FNS.sign.f(0, {})).toBe(0);
    expect(FNS.step.f(0.5, { edge: 0.5 })).toBe(1);
  });

  it('floor против int(): ghost у floor отбрасывает дробь к нулю', () => {
    expect(FNS.floor.f(-1.5, {})).toBe(-2);
    expect(FNS.floor.ghost!.f(-1.5, {})).toBe(-1);
  });

  it('недопустимые параметры отмечены', () => {
    expect(FNS.smoothstep.undefinedWhen!({ e0: 0.8, e1: 0.2 })).toMatch(/не определён/);
    expect(FNS.smoothstep.undefinedWhen!({ e0: 0.2, e1: 0.8 })).toBeNull();
    expect(FNS.clamp.undefinedWhen!({ lo: 1, hi: 0 })).toMatch(/не определён/);
  });

  it('sample рвёт кривую на разрыве и на NaN', () => {
    const steps = sample((x) => FNS.step.f(x, { edge: 0.5 }), [-1, 2], 300, 0.5);
    expect(steps).toHaveLength(2);
    const fr = sample((x) => glslFract(x), [-2, 2], 400, 0.5);
    expect(fr.length).toBe(5); // скачки в −1, 0, 1 и 2 (в x = 2 кусок из одной точки: fract(2) = 0)
    const pw = sample((x) => FNS.pow.f(x, { k: 2 }), [-1, 2], 300, 0.5);
    expect(pw).toHaveLength(1);
    expect(pw[0][0][0]).toBeGreaterThanOrEqual(0);
  });

  it('производная smoothstep — 0 на концах и 1.5 в середине (0..1); у разрыва — NaN', () => {
    const d = derivative((x) => glslSmoothstep(0, 1, x), 1e-3);
    expect(d(0.5)).toBeCloseTo(1.5, 4);
    expect(d(0.001)).toBeCloseTo(0.006, 3);
    expect(d(-0.5)).toBe(0);
    const ds = derivative((x) => FNS.step.f(x, { edge: 0 }), 1e-3);
    expect(ds(0)).toBeNaN();
    expect(ds(0.5)).toBe(0);
  });

  it('undefinedSpans: у pow — всё слева от нуля', () => {
    const s = undefinedSpans((x) => FNS.pow.f(x, { k: 2 }), [-1, 2], 300);
    expect(s).toHaveLength(1);
    expect(s[0][0]).toBe(-1);
    expect(s[0][1]).toBeCloseTo(0, 6);
  });

  it('подписи: литералы GLSL с точкой, вызовы и шаги на числах', () => {
    expect(lit(2)).toBe('2.0');
    expect(lit(-0.5)).toBe('-0.5');
    expect(fmt(-0.5)).toBe('−0.5');
    expect(FNS.smoothstep.call({ e0: 0.2, e1: 0.8 })).toBe('smoothstep(0.2, 0.8, x)');
    expect(FNS.mod.steps(-0.5, { y: 1 }).join(' ')).toMatch(/= 0\.5.*% 1 = −0\.5/);
    for (const g of GROUPS) for (const id of g.fns) {
      const def = FNS[id];
      expect(def.id).toBe(id);
      const p = defaults(def);
      expect(def.steps(0.3, p).length).toBeGreaterThan(0);
      expect(def.call(p)).toMatch(/x/);
    }
  });
});
