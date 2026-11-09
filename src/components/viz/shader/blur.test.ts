import { describe, expect, it } from 'vitest';
import { convolve, linearTaps, sampleLinear, samplesPerPixel, weights1D, weights2D } from './blur';

describe('ядра размытия', () => {
  it('веса нормированы, box — поровну, Гаусс — симметричен и убывает', () => {
    const box = weights1D('box', 2, 1);
    expect(box).toEqual([0.2, 0.2, 0.2, 0.2, 0.2]);
    const g = weights1D('gauss', 4, 2);
    expect(g.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(g[0]).toBeCloseTo(g[8], 12);
    expect(g[4]).toBeGreaterThan(g[3]);
    // σ = 2: exp(−1/8) / сумма; сумма = 1 + 2(e^−⅛ + e^−½ + e^−⁹⁄₈ + e^−2)
    const sum = 1 + 2 * (Math.exp(-1 / 8) + Math.exp(-0.5) + Math.exp(-9 / 8) + Math.exp(-2));
    expect(g[5]).toBeCloseTo(Math.exp(-1 / 8) / sum, 12);
  });
  it('2D-ядро — произведение строк, сумма 1', () => {
    const k = weights2D(weights1D('gauss', 2, 1));
    expect(k.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 12);
    expect(k[0][2]).toBeCloseTo(k[2][0], 12);
  });
  it('разделимость: два 1D-прохода дают то же, что 2D-свёртка', () => {
    const w = weights1D('gauss', 2, 1.2);
    const img = [
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 1, 0, 0],
      [0, 0, 0, 0, 0],
      [0, 0, 0, 0, 0],
    ];
    const rows = img.map((r) => convolve(r, w));
    const cols = rows[0].map((_, x) => convolve(rows.map((r) => r[x]), w));
    const k = weights2D(w);
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) expect(cols[x][y]).toBeCloseTo(k[y][x], 12);
  });
  it('линейная выборка даёт ту же свёртку меньшим числом выборок', () => {
    const w = weights1D('gauss', 4, 2);
    const taps = linearTaps(w);
    expect(taps.length).toBe(5);
    expect(taps.reduce((s, t) => s + t.weight, 0)).toBeCloseTo(1, 12);
    const row = [0, 3, 1, 0, 0, 2, 0, 5, 1, 0, 0, 4, 0, 0, 1, 0, 0];
    const exact = convolve(row, w);
    for (let x = 4; x < row.length - 4; x++) {
      const fast = taps.reduce((s, t) => s + t.weight * sampleLinear(row, x + t.offset), 0);
      expect(fast).toBeCloseTo(exact[x], 12);
    }
    expect(samplesPerPixel(4, '2d')).toBe(81);
    expect(samplesPerPixel(4, 'separable')).toBe(18);
    expect(samplesPerPixel(4, 'linear')).toBe(10);
    expect(samplesPerPixel(3, 'linear')).toBe(10); // 1 + пары (1,2) и одиночный 3 с каждой стороны
  });
});
