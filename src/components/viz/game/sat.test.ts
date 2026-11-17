import { describe, expect, it } from 'vitest';
import { normals, project, sat, SCENES, SHAPES, worldPoints, type P } from './sat';

// Независимая проверка пересечения: вершина одной фигуры внутри другой или пересечение рёбер.
const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
const inside = (pt: P, poly: P[]) => {
  let sign = 0;
  for (let i = 0; i < poly.length; i++) {
    const c = cross(poly[i], poly[(i + 1) % poly.length], pt);
    if (Math.abs(c) < 1e-9) continue;
    if (sign === 0) sign = Math.sign(c);
    else if (Math.sign(c) !== sign) return false;
  }
  return true;
};
const segs = (a: P, b: P, c: P, d: P) => cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0;
const brute = (A: P[], B: P[]) =>
  A.some((p) => inside(p, B)) ||
  B.some((p) => inside(p, A)) ||
  A.some((a, i) => B.some((c, j) => segs(a, A[(i + 1) % A.length], c, B[(j + 1) % B.length])));

// Детерминированный генератор, чтобы тест не мигал.
function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

describe('sat', () => {
  it('нормали единичные и внешние', () => {
    const pts = worldPoints({ shape: SHAPES.box, at: [0, 0], angle: 0 });
    expect(normals(pts)).toEqual([
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]);
  });

  it('проекция прямоугольника на ось x', () => {
    const pts = worldPoints({ shape: SHAPES.box, at: [100, 0], angle: 0 });
    expect(project(pts, [1, 0])).toEqual([40, 160]);
  });

  it('у прямоугольников две оси на фигуру (параллельные рёбра склеены)', () => {
    const r = sat(worldPoints(SCENES[2].a), worldPoints(SCENES[2].b));
    expect(r.axes.map((a) => a.label)).toEqual(['A0 = A2 = B0 = B2', 'A1 = A3 = B1 = B3']);
  });

  it('два AABB: MTV по оси наименьшего перекрытия, от A к B', () => {
    // A: x 110..230, y 115..185; B: x 210..290, y 70..150 → перекрытие x 20, y 35.
    const r = sat(worldPoints(SCENES[2].a), worldPoints(SCENES[2].b));
    expect(r.separating).toBeNull();
    expect(r.mtv![0]).toBeCloseTo(20);
    expect(r.mtv![1]).toBeCloseTo(0);
  });

  it('пример из текста: AABB пересекаются, а диагональ треугольника разделяет с зазором 5/√2', () => {
    const s = SCENES.find((x) => x.id === 'text')!;
    const A = worldPoints(s.a);
    const B = worldPoints(s.b);
    expect(A).toEqual([[100, 100], [160, 100], [160, 160], [100, 160]]);
    expect(B).toEqual([[155, 170], [205, 120], [205, 170]]);
    const r = sat(A, B);
    expect(r.axes.map((a) => a.label)).toEqual(['A0 = A2 = B2', 'A1 = A3 = B1', 'B0']);
    expect(r.axes[0].overlap).toBeCloseTo(40);
    expect(r.axes[1].overlap).toBeCloseTo(5);
    expect(r.separating).toBe(2);
    expect(r.axes[2].overlap).toBeCloseTo(-5 / Math.SQRT2);
    // Сдвинем треугольник на 10 влево — MTV по диагонали (2,5; 2,5).
    const r2 = sat(A, worldPoints({ ...s.b, at: [170, 150] }));
    expect(r2.mtv![0]).toBeCloseTo(2.5);
    expect(r2.mtv![1]).toBeCloseTo(2.5);
  });

  it('касание (тени встык с погрешностью округления) — не пересечение', () => {
    const s = SCENES.find((x) => x.id === 'text')!;
    expect(sat(worldPoints(s.a), worldPoints({ ...s.b, at: [175, 150] })).separating).not.toBeNull();
  });

  it('совпадает с независимой проверкой на 2000 случайных парах', () => {
    const rand = rng(7);
    const names = Object.keys(SHAPES);
    for (let k = 0; k < 2000; k++) {
      const A = worldPoints({ shape: SHAPES[names[k % 4]], at: [200, 150], angle: rand() * 360 });
      const B = worldPoints({ shape: SHAPES[names[(k >> 2) % 4]], at: [100 + rand() * 200, 50 + rand() * 200], angle: rand() * 360 });
      const r = sat(A, B);
      expect(r.separating === null, `пара ${k}`).toBe(brute(A, B));
    }
  });

  it('сдвиг на MTV разводит фигуры, сдвиг на 99% — ещё нет', () => {
    const rand = rng(11);
    let checked = 0;
    for (let k = 0; k < 500; k++) {
      const A = worldPoints({ shape: SHAPES.penta, at: [200, 150], angle: rand() * 360 });
      const bBody = { shape: SHAPES.tri, at: [140 + rand() * 120, 90 + rand() * 120] as P, angle: rand() * 360 };
      const r = sat(A, worldPoints(bBody));
      if (!r.mtv) continue;
      checked++;
      const moved = (k: number) => worldPoints({ ...bBody, at: [bBody.at[0] + r.mtv![0] * k, bBody.at[1] + r.mtv![1] * k] });
      expect(sat(A, moved(1.001)).separating).not.toBeNull();
      expect(sat(A, moved(0.99)).separating).toBeNull();
    }
    expect(checked).toBeGreaterThan(100);
  });
});
