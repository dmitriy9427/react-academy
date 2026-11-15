import { describe, expect, it } from 'vitest';
import { boundary, boxRegion, DEFAULT_PARAMS, explain, nearestOnBoundary, polygonInfo, sdBox, sdf, sdPolygon, sdStar, type ShapeId, type V } from './sdf';

// Псевдослучайные точки (детерминированно) в окне визуализации.
function points(count: number): V[] {
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  return Array.from({ length: count }, () => [rnd() * 3.2 - 1.6, rnd() * 2.2 - 1.1] as V);
}

const SHAPES: ShapeId[] = ['circle', 'box', 'roundBox', 'segment', 'polygon', 'star'];

describe('формулы SDF совпадают с настоящим расстоянием до контура', () => {
  for (const id of SHAPES)
    it(id, () => {
      const poly = boundary(id, DEFAULT_PARAMS);
      for (const p of points(400)) {
        const d = sdf(id, DEFAULT_PARAMS, p);
        expect(Math.abs(Math.abs(d) - nearestOnBoundary(p, poly).dist)).toBeLessThan(2e-3);
      }
    });

  it('многоугольник и звезда при других n и остроте', () => {
    for (const n of [3, 4, 6, 8]) {
      const s = { ...DEFAULT_PARAMS, n, inner: 0.25 };
      for (const id of ['polygon', 'star'] as const) {
        const poly = boundary(id, s);
        for (const p of points(150)) expect(Math.abs(Math.abs(sdf(id, s, p)) - nearestOnBoundary(p, poly).dist)).toBeLessThan(2e-3);
      }
    }
  });
});

describe('знак и числа из урока', () => {
  it('прямоугольник: таблица урока', () => {
    const b: V = [0.5, 0.3];
    expect(sdBox([0.8, 0.5], b)).toBeCloseTo(Math.sqrt(0.13), 6);
    expect(sdBox([0.8, 0.1], b)).toBeCloseTo(0.3, 6);
    expect(sdBox([0.2, 0.1], b)).toBeCloseTo(-0.2, 6);
    expect(boxRegion([0.8, 0.5], b)).toBe('corner');
    expect(boxRegion([0.8, 0.1], b)).toBe('side-x');
    expect(boxRegion([0.2, 0.1], b)).toBe('inside');
  });

  it('многоугольник — звезда с впадиной на r·cos(π/n)', () => {
    for (const n of [3, 5, 7]) {
      const ri = 0.6 * Math.cos(Math.PI / n);
      for (const p of points(100)) expect(sdStar(p, 0.6, ri, n)).toBeCloseTo(sdPolygon(p, 0.6, n), 5);
    }
  });

  it('приближённые формулы сохраняют знак, а box/polygon снаружи только занижают', () => {
    for (const id of ['circle', 'box', 'polygon'] as const)
      for (const p of points(300)) {
        const exact = sdf(id, DEFAULT_PARAMS, p);
        const cheap = sdf(id, DEFAULT_PARAMS, p, true);
        expect(Math.sign(cheap)).toBe(Math.sign(exact));
        if (id !== 'circle') expect(cheap).toBeLessThanOrEqual(exact + 1e-9);
      }
  });

  it('шестиугольник: точка напротив стороны и напротив вершины', () => {
    const side = polygonInfo([0, -0.8], 0.6, 6); // низ шестиугольника с вершиной вверху — вершина
    expect(side.d).toBeCloseTo(0.2, 6);
    const flat = polygonInfo([0.8, 0], 0.6, 6); // справа — сторона, апофема 0.6·cos 30°
    expect(flat.d).toBeCloseTo(0.8 - 0.6 * Math.cos(Math.PI / 6), 6);
  });

  it('explain даёт итог, равный формуле', () => {
    const p: V = [0.9, 0.6];
    for (const id of SHAPES) {
      const lines = explain(id, DEFAULT_PARAMS, p);
      const last = lines[lines.length - 1].code;
      const num = Number(last.slice(last.lastIndexOf(' ') + 1).replace('−', '-'));
      expect(num).toBeCloseTo(sdf(id, DEFAULT_PARAMS, p), 2);
    }
  });
});
