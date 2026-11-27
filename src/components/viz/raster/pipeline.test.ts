import { describe, expect, it } from 'vitest';
import { DEFAULTS, FH, FW, helperPixels, runPipeline } from './pipeline';

describe('pipeline: конвейер одного треугольника', () => {
  const r = runPipeline(DEFAULTS);

  it('все вершины внутри объёма видимости; верхняя вершина в пикселях выше (y меньше) — y перевёрнут', () => {
    expect(r.a.every((v) => v.inside)).toBe(true);
    expect(r.a[2].screen![1]).toBeLessThan(r.a[0].screen![1]);
    expect(r.a[0].screen![0]).toBeLessThan(r.a[1].screen![0]);
    // камера прямо перед треугольником: середина основания — в середине кадра по x
    expect((r.a[0].screen![0] + r.a[1].screen![0]) / 2).toBeCloseTo(FW / 2, 6);
  });

  it('число покрытых пикселей ≈ площади треугольника в пикселях', () => {
    const area = Math.abs(r.area) / 2;
    expect(r.fragments.length).toBeGreaterThan(area - 20);
    expect(r.fragments.length).toBeLessThan(area + 20);
  });

  it('веса фрагмента в сумме 1, оба набора', () => {
    for (const f of r.fragments) {
      expect(f.bary[0] + f.bary[1] + f.bary[2]).toBeCloseTo(1, 9);
      expect(f.persp[0] + f.persp[1] + f.persp[2]).toBeCloseTo(1, 9);
    }
  });

  it('тест глубины: верх A прячется за B, низ — виден (художник так не умеет)', () => {
    const pass = r.depth.filter((f) => f.pass);
    const fail = r.depth.filter((f) => !f.pass);
    expect(pass.length).toBeGreaterThan(10);
    expect(fail.length).toBeGreaterThan(10);
    const avgY = (l: typeof pass) => l.reduce((s, f) => s + f.y, 0) / l.length;
    expect(avgY(fail)).toBeLessThan(avgY(pass));
  });

  it('непрозрачный A: в кадре цвет фрагмента; α = 0,6 — смесь с тем, что было', () => {
    const f = r.depth.find((d) => d.pass)!;
    const i = (f.y * FW + f.x) * 4;
    expect(Array.from(r.frame.slice(i, i + 3))).toEqual(f.color);
    const t = runPipeline({ ...DEFAULTS, alpha: 0.6 });
    const g = t.depth.find((d) => d.x === f.x && d.y === f.y)!;
    expect(g.after).toEqual([0, 1, 2].map((c) => Math.round(g.color[c] * 0.6 + g.before[c] * 0.4)));
  });

  it('треугольник ребром к камере (поворот 90°) — площадь 0, фрагментов нет', () => {
    const t = runPipeline({ ...DEFAULTS, spin: 90 });
    expect(t.fragments).toHaveLength(0);
  });

  it('помощники: не покрыты, но в квадрате 2×2 с покрытым пикселем', () => {
    const frags = [{ x: 3, y: 5 }];
    expect(helperPixels(frags).sort()).toEqual([[2, 4], [2, 5], [3, 4]].sort());
    const covered = new Set(r.fragments.map((f) => f.y * FW + f.x));
    for (const [x, y] of r.helpers) {
      expect(covered.has(y * FW + x)).toBe(false);
      expect(x < FW && y < FH).toBe(true);
    }
  });

  it('камера вбок — треугольник смещается в кадре, глубина остаётся в 0…1', () => {
    const t = runPipeline({ ...DEFAULTS, yaw: 40, pitch: 25 });
    expect(t.fragments.length).toBeGreaterThan(20);
    for (const f of t.fragments) expect(f.depth).toBeGreaterThan(0), expect(f.depth).toBeLessThan(1);
  });
});
