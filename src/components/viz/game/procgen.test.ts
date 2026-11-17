import { describe, expect, it } from 'vitest';
import * as ex from '../../../../content/43-gamedev/12-procgen.ex';
import { bsp, carve, cave, caveNoise, caveStep, createRng, fbm, hash2, keepLargest, mulberry32, popcount, regions, shuffle, TILESETS, valueNoise, wallsAround, wfc, wfc1d, DIRS } from './procgen';

// Решения задач урока — тот же код, что видит ученик. Достаём функции и сверяем с моделью визуализации.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const load = (code: string, names: string[]): any => new Function(`${code}\nreturn { ${names.join(', ')} };`)();
const sol = {
  rng: load(ex.rngTask.solution, ['createRng', 'shuffle']),
  bsp: load(ex.bspTask.solution, ['bsp', 'carve', 'createRng']),
  cave: load(ex.caveTask.solution, ['caveNoise', 'caveStep', 'wallsAround', 'createRng']),
  regions: load(ex.regionsTask.solution, ['regions', 'keepLargest']),
  noise: load(ex.noiseTask.solution, ['hash2', 'valueNoise', 'fbm']),
  wfc: load(ex.wfcTask.solution, ['wfc1d', 'createRng']),
};

describe('ГПСЧ', () => {
  it('mulberry32(42) — числа из текста урока', () => {
    const r = mulberry32(42);
    expect([r(), r(), r(), r()].map((v) => v.toFixed(6))).toEqual(['0.601104', '0.448291', '0.852466', '0.669734']);
    const g = createRng(42);
    expect(Array.from({ length: 10 }, () => g.int(1, 6))).toEqual([4, 3, 6, 5, 2, 4, 2, 4, 6, 3]);
  });
  it('решение задачи — то же, что модель', () => {
    for (const seed of [0, 1, 7, 42, 123456]) {
      const a = createRng(seed);
      const b = sol.rng.createRng(seed);
      for (let i = 0; i < 20; i++) expect(b.int(-3, 9)).toBe(a.int(-3, 9));
      expect(sol.rng.shuffle([1, 2, 3, 4, 5, 6, 7], b)).toEqual(shuffle([1, 2, 3, 4, 5, 6, 7], a));
    }
  });
  it('hash2: среднее ≈ ½, дисперсия ≈ 1/12, соседи не похожи', () => {
    let s = 0;
    let s2 = 0;
    const N = 50000;
    for (let i = 0; i < N; i++) {
      const v = hash2(i % 223, Math.floor(i / 223), 5);
      s += v;
      s2 += v * v;
    }
    expect(s / N).toBeCloseTo(0.5, 2);
    expect(s2 / N - (s / N) ** 2).toBeCloseTo(1 / 12, 2);
    expect(hash2(3, 5, 1).toFixed(4)).toBe('0.4302');
    expect(hash2(3, 6, 1).toFixed(4)).toBe('0.0634');
  });
});

describe('BSP', () => {
  it('пример урока 30×16, зерно 3, minLeaf 7', () => {
    const b = bsp(30, 16, createRng(3), { minLeaf: 7 });
    const splits = b.events.filter((e) => e.kind === 'split');
    expect(splits.map((e) => (e.kind === 'split' ? `${e.dir}${e.at}` : ''))).toEqual(['x19', 'x7', 'y8', 'y7', 'y9']);
    expect(b.leaves.length).toBe(6);
    expect(b.corridors.length).toBe(5);
  });
  it('модель = решение задачи; листья покрывают карту; всё связано', () => {
    for (let seed = 0; seed < 40; seed++) {
      const minLeaf = 6 + (seed % 6);
      const m = bsp(48, 30, createRng(seed), { minLeaf });
      const s = sol.bsp.bsp(48, 30, sol.bsp.createRng(seed), { minLeaf });
      expect(s.rooms).toEqual(m.rooms);
      expect(s.corridors).toEqual(m.corridors);
      const area = m.leaves.reduce((a, l) => a + l.w * l.h, 0);
      expect(area).toBe(48 * 30);
      const map = carve(48, 30, m.rooms, m.corridors);
      expect(sol.bsp.carve(48, 30, s.rooms, s.corridors)).toEqual(map);
      expect(regions(map).sizes.length).toBe(1);
    }
  });
});

describe('пещера', () => {
  it('модель = решение задачи', () => {
    for (const seed of [1, 2, 3, 9]) {
      const g0 = caveNoise(40, 25, createRng(seed), 0.46);
      expect(sol.cave.caveNoise(40, 25, sol.cave.createRng(seed), 0.46)).toEqual(g0);
      expect(sol.cave.caveStep(g0)).toEqual(caveStep(g0));
      expect(sol.cave.wallsAround(g0, 5, 5)).toBe(wallsAround(g0, 5, 5));
      const r = regions(caveStep(caveStep(g0)));
      expect(sol.regions.regions(caveStep(caveStep(g0)))).toEqual(r);
      expect(sol.regions.keepLargest(caveStep(caveStep(g0)))).toEqual(keepLargest(caveStep(caveStep(g0))));
    }
  });
  it('числа урока: 48×30, зерно 2 — стены 722 → … → 670, области 9, 712, 5, 44', () => {
    const c = cave(48, 30, 2);
    expect(c.frames.map((f) => f.join('').split('#').length - 1)).toEqual([722, 689, 680, 671, 670]);
    expect(c.regions.sizes).toEqual([9, 712, 5, 44]);
    expect(regions(c.cleaned).sizes).toEqual([712]);
  });
  it('правило 4–5: одиночный камень исчезает, дырка зарастает', () => {
    const g = ['#######', '#.....#', '#..#..#', '#.....#', '#######'];
    expect(caveStep(g)[2][3]).toBe('.');
    const h = ['#####', '#####', '##.##', '#####', '#####'];
    expect(caveStep(h)[2][2]).toBe('#');
  });
});

describe('шум', () => {
  it('модель = решение задачи; пример урока', () => {
    for (let i = 0; i < 200; i++) {
      const x = i * 0.137 - 5;
      const y = i * 0.091 - 2;
      expect(sol.noise.valueNoise(x, y, 42)).toBeCloseTo(valueNoise(x, y, 42), 12);
      expect(sol.noise.fbm(x, y, 42, 1 + (i % 6))).toBeCloseTo(fbm(x, y, 42, 1 + (i % 6)), 12);
      expect(sol.noise.hash2(i, -i, 3)).toBe(hash2(i, -i, 3));
    }
    expect(valueNoise(1.25, 0.5, 42).toFixed(3)).toBe('0.780');
    expect(fbm(37 / 16, 21 / 16, 42, 4).toFixed(3)).toBe('0.544');
  });
});

describe('WFC', () => {
  const T = [
    { name: 'вода', weight: 3 },
    { name: 'песок', weight: 1 },
    { name: 'трава', weight: 2 },
    { name: 'лес', weight: 2 },
  ];
  const lvl = (n: string) => T.findIndex((t) => t.name === n);
  const near = (a: string, b: string) => Math.abs(lvl(a) - lvl(b)) <= 1;
  it('полоска: модель = решение задачи; пример урока', () => {
    expect(wfc1d(8, T, near, createRng(5)).result).toEqual(['вода', 'песок', 'трава', 'лес', 'лес', 'лес', 'трава', 'лес']);
    for (let seed = 0; seed < 50; seed++) expect(sol.wfc.wfc1d(20, T, near, sol.wfc.createRng(seed))).toEqual(wfc1d(20, T, near, createRng(seed)).result);
  });
  it('2D: каждый результат согласован с правилами, у края трубы не выходят наружу', () => {
    for (const set of TILESETS)
      for (let seed = 1; seed <= 30; seed++) {
        const r = wfc(14, 9, set, seed);
        expect(r.result).not.toBeNull();
        const res = r.result!;
        for (let i = 0; i < res.length; i++) {
          const x = i % 14;
          const y = Math.floor(i / 14);
          for (let d = 0; d < 4; d++) {
            const nx = x + DIRS[d][0];
            const ny = y + DIRS[d][1];
            if (nx < 0 || ny < 0 || nx >= 14 || ny >= 9) {
              if (set.border) expect(set.border(res[i], d)).toBe(true);
              continue;
            }
            expect(set.fits(res[i], res[ny * 14 + nx], d)).toBe(true);
          }
        }
        // последний шаг: все клетки решены
        expect(r.steps[r.steps.length - 1].domains.every((m) => popcount(m) === 1)).toBe(true);
      }
  });
  it('трубы, зерно 181: противоречие на первой попытке, вторая — успех', () => {
    const r = wfc(14, 9, TILESETS[1], 181);
    expect(r.attempts).toBe(2);
    const bad = r.steps.find((s) => s.contradiction >= 0)!;
    expect(bad.attempt).toBe(1);
    expect(r.steps.filter((s) => s.attempt === 1 && s.cell >= 0).length).toBe(117);
  });
});
