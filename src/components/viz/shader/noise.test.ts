import { describe, expect, it } from 'vitest';
import { fade, fadeD1, fadeD2, grad1, hashCell, noise1, noise1In, noise2, nodeContribution, pcg, type Fade, type V } from './noise';

const FADES: Fade[] = ['linear', 'smooth', 'quintic'];

function points(count: number, w = 6, h = 4): V[] {
  let s = 777;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  return Array.from({ length: count }, () => [rnd() * w - 1, rnd() * h - 1] as V);
}

describe('хеш', () => {
  it('таблица урока 11: 0.190, 0.369, 0.911, 0.694', () => {
    expect(hashCell(0, 0)).toBeCloseTo(0.19, 3);
    expect(hashCell(1, 0)).toBeCloseTo(0.369, 3);
    expect(hashCell(0, 1)).toBeCloseTo(0.911, 3);
    expect(hashCell(1, 1)).toBeCloseTo(0.694, 3);
  });
  it('pcg — 32-битное беззнаковое, отрицательные номера клеток заворачиваются', () => {
    for (const v of [0, 1, 123456, 4294967295]) {
      const h = pcg(v);
      expect(Number.isInteger(h) && h >= 0 && h < 2 ** 32).toBe(true);
    }
    expect(hashCell(-1, 0)).toBe(hashCell(4294967295, 0));
  });
  it('равномерность: 16 корзин по 4096 клеткам — каждая 256 ± 60', () => {
    const bins = new Array(16).fill(0);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) bins[Math.min(15, Math.floor(hashCell(x, y) * 16))]++;
    for (const b of bins) expect(Math.abs(b - 256)).toBeLessThan(60);
  });
});

describe('кривые сглаживания', () => {
  it('u(0) = 0, u(1) = 1, симметрия u(1 − t) = 1 − u(t)', () => {
    for (const k of FADES) {
      expect(fade(k, 0)).toBe(0);
      expect(fade(k, 1)).toBe(1);
      for (const t of [0.1, 0.25, 0.4]) expect(fade(k, 1 - t)).toBeCloseTo(1 - fade(k, t), 12);
    }
  });
  it('производные совпадают с численными', () => {
    const h = 1e-5;
    for (const k of FADES)
      for (const t of [0.13, 0.5, 0.77]) {
        expect(fadeD1(k, t)).toBeCloseTo((fade(k, t + h) - fade(k, t - h)) / (2 * h), 6);
        expect(fadeD2(k, t)).toBeCloseTo((fadeD1(k, t + h) - fadeD1(k, t - h)) / (2 * h), 5);
      }
  });
  it('на концах: smooth обнуляет u′, quintic — u′ и u″', () => {
    expect(fadeD1('linear', 0)).toBe(1);
    for (const t of [0, 1]) {
      expect(fadeD1('smooth', t)).toBe(0);
      expect(Math.abs(fadeD2('smooth', t))).toBe(6);
      expect(fadeD1('quintic', t)).toBe(0);
      expect(fadeD2('quintic', t)).toBe(0);
    }
  });
});

describe('1D шум: непрерывность в узлах', () => {
  // предел слева у узла i+1 (f = 1 в клетке i) против предела справа (f = 0 в клетке i+1)
  const jump = (kind: 'value' | 'gradient', k: Fade, i: number) => {
    const L = noise1In(kind, k, i, 1);
    const R = noise1In(kind, k, i + 1, 0);
    return { n: Math.abs(L.n - R.n), d1: Math.abs(L.d1 - R.d1), d2: Math.abs(L.d2 - R.d2) };
  };
  it('значение непрерывно у всех кривых, кроме ступенек', () => {
    for (const kind of ['value', 'gradient'] as const)
      for (const k of FADES) for (let i = 0; i < 8; i++) expect(jump(kind, k, i).n).toBeLessThan(1e-12);
    expect(Math.max(...[0, 1, 2, 3].map((i) => jump('value', 'step', i).n))).toBeGreaterThan(0.05);
  });
  it('линейная: излом (скачок производной); smooth: производная непрерывна, вторая — скачет; quintic — обе непрерывны', () => {
    for (const kind of ['value', 'gradient'] as const) {
      const max = (k: Fade, key: 'd1' | 'd2') => Math.max(...[0, 1, 2, 3, 4, 5].map((i) => jump(kind, k, i)[key]));
      expect(max('linear', 'd1')).toBeGreaterThan(0.1);
      expect(max('smooth', 'd1')).toBeLessThan(1e-12);
      expect(max('smooth', 'd2')).toBeGreaterThan(0.1);
      expect(max('quintic', 'd1')).toBeLessThan(1e-12);
      expect(max('quintic', 'd2')).toBeLessThan(1e-12);
    }
  });
  it('gradient: в узле значение 0, а наклон равен g узла (при сглаживании)', () => {
    for (const k of ['smooth', 'quintic'] as const)
      for (let i = 0; i < 6; i++) {
        const r = noise1('gradient', k, i);
        expect(Math.abs(r.n)).toBe(0);
        expect(r.d1).toBeCloseTo(grad1(i), 12);
      }
  });
  it('value: в узле значение равно хешу узла, а 2D value noise на y = 0 совпадает с 1D', () => {
    for (let i = 0; i < 6; i++) expect(noise1('value', 'smooth', i).n).toBe(hashCell(i, 0));
    for (const x of [0.3, 1.7, 4.45]) expect(noise2('value', 'quintic', [x, 0]).n).toBeCloseTo(noise1('value', 'quintic', x).n, 12);
  });
});

describe('2D шум', () => {
  it('сумма вкладов углов равна шуму, веса в сумме дают 1', () => {
    for (const kind of ['value', 'gradient'] as const)
      for (const k of [...FADES, 'step'] as Fade[])
        for (const p of points(200)) {
          const r = noise2(kind, k, p);
          expect(r.corners.reduce((s, c) => s + c.w, 0)).toBeCloseTo(1, 12);
          expect(r.corners.reduce((s, c) => s + c.contrib, 0)).toBeCloseTo(r.n, 12);
        }
  });
  it('value noise независимым расчётом: билинейная интерполяция по явной формуле', () => {
    for (const p of points(200)) {
      const ix = Math.floor(p[0]);
      const iy = Math.floor(p[1]);
      const tx = p[0] - ix;
      const ty = p[1] - iy;
      const sx = tx * tx * (3 - 2 * tx);
      const sy = ty * ty * (3 - 2 * ty);
      const want =
        hashCell(ix, iy) * (1 - sx) * (1 - sy) + hashCell(ix + 1, iy) * sx * (1 - sy) + hashCell(ix, iy + 1) * (1 - sx) * sy + hashCell(ix + 1, iy + 1) * sx * sy;
      expect(noise2('value', 'smooth', p).n).toBeCloseTo(want, 12);
    }
  });
  it('gradient: в узлах 0, значения в пределах ±√2/2', () => {
    for (let y = -1; y < 4; y++) for (let x = -1; x < 6; x++) expect(Math.abs(noise2('gradient', 'quintic', [x, y]).n)).toBe(0);
    for (const p of points(2000)) expect(Math.abs(noise2('gradient', 'quintic', p).n)).toBeLessThanOrEqual(Math.SQRT1_2 + 1e-9);
  });
  it('вклад одного узла: сумма вкладов четырёх узлов клетки равна шуму, вне соседних клеток — 0', () => {
    const p: V = [2.3, 1.6];
    for (const kind of ['value', 'gradient'] as const) {
      const r = noise2(kind, 'quintic', p);
      const s = r.corners.reduce((acc, c) => acc + nodeContribution(kind, 'quintic', c.node, p), 0);
      expect(s).toBeCloseTo(r.n, 12);
      expect(nodeContribution(kind, 'quintic', [5, 3], p)).toBe(0);
    }
  });
});
