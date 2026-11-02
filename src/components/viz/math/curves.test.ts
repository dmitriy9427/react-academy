import { describe, expect, it } from 'vitest';
import { arcTable, bezierAt, bezierTangent, casteljauLevels, catmullRomAt, splineFn, splitBezier, uAtLength } from './curves';
import type { V2 } from './math2d';

const C: V2[] = [[0, 0], [1, 2], [3, 2], [4, 0]];
const bernstein = (t: number): V2 => {
  const w = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3];
  return [0, 1].map((k) => w.reduce((s, wi, i) => s + wi * C[i][k], 0)) as V2;
};
const near = (a: V2, b: V2, d = 6) => {
  expect(a[0]).toBeCloseTo(b[0], d);
  expect(a[1]).toBeCloseTo(b[1], d);
};

describe('curves', () => {
  it('де Кастельжо совпадает с формой Бернштейна, уровни уменьшаются на 1', () => {
    for (const t of [0, 0.2, 0.5, 0.9, 1]) near(bezierAt(C, t), bernstein(t));
    expect(casteljauLevels(C, 0.3).map((l) => l.length)).toEqual([4, 3, 2, 1]);
  });

  it('касательная на концах — 3·(P1 − P0) и 3·(P3 − P2)', () => {
    near(bezierTangent(C, 0), [3, 6]);
    near(bezierTangent(C, 1), [3, -6]);
  });

  it('разбиение: половинки повторяют исходную кривую', () => {
    const [l, r] = splitBezier(C, 0.3);
    near(l[3], bezierAt(C, 0.3));
    near(r[0], bezierAt(C, 0.3));
    for (const u of [0.25, 0.7]) {
      near(bezierAt(l, u), bezierAt(C, u * 0.3));
      near(bezierAt(r, u), bezierAt(C, 0.3 + u * 0.7));
    }
  });

  it('Catmull-Rom проходит через p1 и p2 при любом alpha', () => {
    const P: V2[] = [[0, 0], [1, 2], [3, 1], [4, 4]];
    for (const a of [0, 0.5, 1]) {
      near(catmullRomAt(P[0], P[1], P[2], P[3], 0, a), P[1]);
      near(catmullRomAt(P[0], P[1], P[2], P[3], 1, a), P[2]);
    }
  });

  it('равномерный Catmull-Rom выбрасывает за короткий сегмент, центростремительный — нет', () => {
    const P: V2[] = [[0, 0], [10, 0], [10.5, 0], [20, 0]];
    const maxX = (a: number) => Math.max(...Array.from({ length: 101 }, (_, i) => catmullRomAt(P[0], P[1], P[2], P[3], i / 100, a)[0]));
    expect(maxX(0)).toBeGreaterThan(10.55);
    expect(maxX(0.5)).toBeLessThan(10.5 + 1e-9);
  });

  it('совпавшие точки не дают NaN', () => {
    const p = catmullRomAt([0, 0], [1, 1], [1, 1], [2, 0], 0.5, 0.5);
    expect(Number.isFinite(p[0]) && Number.isFinite(p[1])).toBe(true);
  });

  it('сплайны начинаются и кончаются в крайних точках; Catmull-Rom проходит через все', () => {
    const P: V2[] = [[-3, 0], [-1, 2], [1, -1], [3, 1]];
    for (const kind of ['uniform', 'centripetal', 'chordal', 'bspline'] as const) {
      const s = splineFn(P, kind);
      near(s.at(0), P[0]);
      near(s.at(1), P[3]);
    }
    const cr = splineFn(P, 'centripetal');
    near(cr.at(1 / 3), P[1]);
    near(cr.at(2 / 3), P[2]);
  });

  it('таблица длин дуги: прямая — точная длина и равномерный параметр', () => {
    const t = arcTable((u) => [u * u * 4, 0], 400);
    expect(t.total).toBeCloseTo(4);
    // x = 4u², пройдено 1 из 4 при u = 0.5
    expect(uAtLength(t, 1)).toBeCloseTo(0.5, 3);
    expect(uAtLength(t, -1)).toBe(0);
    expect(uAtLength(t, 99)).toBe(1);
  });
});
