import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  anisoPlan,
  idealAverage,
  lambdaOf,
  linearToSrgb,
  mipLevels,
  sampleBilinear,
  sampleNearest,
  sampleTrilinear,
  SIZE,
  srgbToLinear,
  texel,
} from './texsampling';

/** Среднее уровня 0 под прямоугольником перебором (сетка 1/8 текселя). */
function bruteAverage(x: number, y: number, du: number, dv: number) {
  const step = 1 / 8;
  let sum = 0;
  let n = 0;
  for (let a = x - du / 2 + step / 2; a < x + du / 2; a += step)
    for (let b = y - dv / 2 + step / 2; b < y + dv / 2; b += step) {
      sum += sampleNearest(0, a, b);
      n++;
    }
  return sum / n;
}

describe('texsampling', () => {
  it('каждый уровень мипмапа — среднее 2 × 2 предыдущего', () => {
    for (let L = 1; L < 11; L++) {
      const n = SIZE >> L;
      for (const [i, j] of [
        [0, 0],
        [1, 0],
        [n - 1, n - 1],
        [3, 5],
      ]) {
        const avg = (texel(L - 1, 2 * i, 2 * j) + texel(L - 1, 2 * i + 1, 2 * j) + texel(L - 1, 2 * i, 2 * j + 1) + texel(L - 1, 2 * i + 1, 2 * j + 1)) / 4;
        expect(texel(L, i, j)).toBeCloseTo(avg, 12);
      }
    }
    expect(texel(6, 0, 0)).toBe(1); // 16 × 16 текселей = клетки
    expect(texel(7, 0, 0)).toBe(0.5); // клетки усреднились
  });

  it('честное среднее под следом совпадает с перебором', () => {
    for (const [x, y, du, dv] of [
      [100, 37, 10, 10],
      [5, 70, 3, 40],
      [500.3, 129.7, 90, 170],
      [64, 64, 128, 128],
    ])
      expect(idealAverage(x, y, du, dv)).toBeCloseTo(bruteAverage(x, y, du, dv), 2);
  });

  it('билинейная выборка в центре текселя — сам тексель, на стыке клеток — половина', () => {
    expect(sampleBilinear(0, 10.5, 10.5)).toBe(1);
    expect(sampleBilinear(0, 64, 10.5)).toBeCloseTo(0.5, 12);
  });

  it('λ и уровни: 10 текселей на пиксель → λ ≈ 3.32, уровни 3 и 4', () => {
    const l = lambdaOf(10, 10);
    expect(l).toBeCloseTo(3.3219, 4);
    expect(mipLevels(l)).toMatchObject({ lo: 3, hi: 4, magnify: false });
    expect(mipLevels(-1).magnify).toBe(true);
    expect(mipLevels(20)).toMatchObject({ lo: 10, hi: 10, w: 0 });
  });

  it('анизотропия: след 2 × 30, предел 16 → 15 проб и λ = 1', () => {
    expect(anisoPlan(2, 30, 16)).toMatchObject({ n: 15, lambda: 1, alongV: true });
    expect(anisoPlan(2, 64, 16)).toMatchObject({ n: 16, lambda: 2 });
    expect(anisoPlan(8, 8, 16).n).toBe(1);
  });

  it('при сильном уменьшении трилинейная даёт серое, а Nearest — чистый чёрный или белый', () => {
    // 200 текселей на пиксель: честное среднее около 0.5
    expect(idealAverage(300, 300, 200, 200)).toBeCloseTo(0.5, 1);
    expect(sampleTrilinear(300, 300, lambdaOf(200, 200))).toBeCloseTo(0.5, 6);
    expect([0, 1]).toContain(sampleNearest(0, 300, 300));
  });

  it('sRGB ↔ linear совпадает с ColorManagement three', () => {
    for (const c of [0, 0.02, 0.04045, 0.1, 0.5, 0.735, 1]) {
      const col = new THREE.Color().setRGB(c, c, c, THREE.SRGBColorSpace);
      expect(srgbToLinear(c)).toBeCloseTo(col.r, 6);
      expect(linearToSrgb(col.r)).toBeCloseTo(c, 6);
    }
    expect(srgbToLinear(0.5)).toBeCloseTo(0.214, 3);
    expect(linearToSrgb(0.5)).toBeCloseTo(0.7354, 4);
  });
});
