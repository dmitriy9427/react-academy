import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  BLUR_SIZE, blurImage, blurPixel, blurSource, byteToLight, lightToByte, linearToSrgb, mixBoth, srgbToLinear, toneCurve,
  toneMap,
} from './colorspace';

describe('colorspace: кривая sRGB', () => {
  it('совпадает с ColorManagement three', () => {
    for (let i = 0; i <= 20; i++) {
      const c = i / 20;
      const col = new THREE.Color().setRGB(c, c, c, THREE.SRGBColorSpace);
      expect(srgbToLinear(c)).toBeCloseTo(col.r, 6);
      expect(linearToSrgb(col.r)).toBeCloseTo(c, 6);
    }
  });

  it('байт 128 — это 21,6 % света, половина света — байт 188', () => {
    expect(byteToLight(128)).toBeCloseTo(0.2159, 4);
    expect(lightToByte(0.5)).toBe(188);
  });

  it('туда и обратно возвращает каждый байт', () => {
    for (let b = 0; b <= 255; b++) expect(lightToByte(byteToLight(b))).toBe(b);
  });
});

describe('colorspace: градиент', () => {
  it('середина чёрный → белый: 128 в байтах, 188 в свете', () => {
    const m = mixBoth([0, 0, 0], [255, 255, 255], 0.5);
    expect(m.srgb).toEqual([128, 128, 128]);
    expect(m.linear).toEqual([188, 188, 188]);
  });

  it('середина красный → зелёный: тёмно-жёлтый (128, 128, 0) против (188, 188, 0)', () => {
    const m = mixBoth([255, 0, 0], [0, 255, 0], 0.5);
    expect(m.srgb).toEqual([128, 128, 0]);
    expect(m.linear).toEqual([188, 188, 0]);
  });

  it('концы совпадают', () => {
    expect(mixBoth([10, 200, 30], [250, 5, 99], 0).linear).toEqual([10, 200, 30]);
    expect(mixBoth([10, 200, 30], [250, 5, 99], 1).linear).toEqual([250, 5, 99]);
  });
});

describe('colorspace: размытие', () => {
  const img = blurSource();

  it('полосы через пиксель, окно 3 × 3: два белых из трёх в ряду', () => {
    // x = 10 (чёрный) между белыми 9 и 11: в окне 6 белых из 9
    const p = blurPixel(img, 10, 10, 1);
    expect(p.samples).toHaveLength(9);
    expect(p.srgb).toEqual([170, 170, 170]);
    expect(p.linear).toEqual([213, 213, 213]);
  });

  it('окно 5 × 5 у чёрной полосы: 10 белых из 25 → 102 против 170', () => {
    const p = blurPixel(img, 10, 10, 2);
    expect(p.srgb).toEqual([102, 102, 102]);
    expect(p.light[0]).toBeCloseTo(0.4, 6);
    expect(p.linear).toEqual([170, 170, 170]);
  });

  it('радиус 0 ничего не меняет', () => {
    expect(blurImage(img, 0, 'linear').data).toEqual(img.data);
    expect(blurImage(img, 0, 'srgb').data).toEqual(img.data);
  });

  it('размер и непрозрачность сохраняются', () => {
    const out = blurImage(img, 2, 'srgb');
    expect(out.width).toBe(BLUR_SIZE.width);
    expect(out.data[3]).toBe(255);
  });
});

describe('colorspace: HDR', () => {
  it('Рейнхард — числа 42/17', () => {
    expect([0.2, 0.5, 1, 6, 60].map((x) => +toneCurve('reinhard', x).toFixed(3))).toEqual([0.167, 0.333, 0.5, 0.857, 0.984]);
  });

  it('Рейнхард совпадает с ReinhardToneMapping three при экспозиции 1', () => {
    for (const x of [0, 0.3, 1, 4, 20]) expect(toneCurve('reinhard', x)).toBeCloseTo(Math.min(1, Math.max(0, x / (1 + x))), 12);
  });

  it('ACES-приближение: 1 → ≈ 0,8, 0 → 0, большие → 1', () => {
    expect(toneCurve('aces', 1)).toBeCloseTo(2.54 / 3.16, 6);
    expect(toneCurve('aces', 0)).toBe(0);
    expect(toneCurve('aces', 100)).toBe(1);
  });

  it('фонарь (6, 5, 2,5): обрезка — белый, Рейнхард — тёплый', () => {
    expect(toneMap([6, 5, 2.5], 'clamp', 0).bytes).toEqual([255, 255, 255]);
    const r = toneMap([6, 5, 2.5], 'reinhard', 0);
    expect(r.mapped.map((x) => +x.toFixed(3))).toEqual([0.857, 0.833, 0.714]);
    expect(r.bytes).toEqual([238, 235, 220]);
  });

  it('экспозиция +1 удваивает свет до кривой', () => {
    expect(toneMap([0.25, 0.5, 1], 'clamp', 1).exposed).toEqual([0.5, 1, 2]);
    expect(toneMap([0.25, 0.5, 1], 'clamp', 1).bytes).toEqual([188, 255, 255]);
  });
});
