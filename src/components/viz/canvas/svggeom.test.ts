import { describe, expect, it } from 'vitest';
import { arcCenter, arcPoint, fitViewBox, parsePath, toAbsolute, toScreen } from './svggeom';

// Сверка с настоящим Chrome (getScreenCTM, getPointAtLength): npx tsx scripts/svggeom-vs-chrome.mts — 77/77.
describe('svggeom: viewBox', () => {
  it('300×150, viewBox 0 0 100 100: meet → s = 1,5 и сдвиг 75; slice → s = 3 и сдвиг −75 по y', () => {
    expect(fitViewBox({ x: 0, y: 0, w: 100, h: 100 }, 300, 150)).toEqual({ sx: 1.5, sy: 1.5, tx: 75, ty: 0 });
    expect(fitViewBox({ x: 0, y: 0, w: 100, h: 100 }, 300, 150, 'xMidYMid', true)).toEqual({ sx: 3, sy: 3, tx: 0, ty: -75 });
    expect(fitViewBox({ x: 0, y: 0, w: 100, h: 100 }, 300, 150, 'none')).toEqual({ sx: 3, sy: 1.5, tx: 0, ty: 0 });
    expect(toScreen(fitViewBox({ x: 10, y: 0, w: 100, h: 100 }, 300, 150, 'xMaxYMin'), 10, 0)).toEqual([150, 0]);
  });
});

describe('svggeom: пути', () => {
  it('разбор: слипшиеся числа, неявные повторы, флаги без пробелов', () => {
    expect(parsePath('M1.5.5-2e1 3a5 5 0 1010 10')).toEqual([
      { cmd: 'M', args: [1.5, 0.5] },
      { cmd: 'L', args: [-20, 3] },
      { cmd: 'a', args: [5, 5, 0, 1, 0, 10, 10] },
    ]);
  });
  it('в абсолютные: h и z, у дуги сдвигается только конец', () => {
    expect(toAbsolute(parsePath('m10 10 l5 0 5 5h-10z l1 1 a5 5 0 0 1 10 0'))).toEqual([
      { cmd: 'M', args: [10, 10] },
      { cmd: 'L', args: [15, 10] },
      { cmd: 'L', args: [20, 15] },
      { cmd: 'H', args: [10] },
      { cmd: 'Z', args: [] },
      { cmd: 'L', args: [11, 11] },
      { cmd: 'A', args: [5, 5, 0, 0, 1, 21, 11] },
    ]);
  });
});

describe('svggeom: центр дуги', () => {
  it('полуокружность радиуса 40 из (10, 50) в (90, 50): центр (50, 50); sweep 1 — по часовой на экране, через верх (y < 50)', () => {
    const c = arcCenter(10, 50, 40, 40, 0, 0, 1, 90, 50)!;
    expect(c.cx).toBeCloseTo(50, 6);
    expect(c.cy).toBeCloseTo(50, 6);
    expect(c.dtheta).toBeCloseTo(Math.PI, 6);
    expect(arcPoint(c, 0, 0.5)[1]).toBeCloseTo(10, 6);
  });
  it('малые радиусы увеличиваются до половины хорды', () => {
    const c = arcCenter(0, 0, 5, 5, 0, 0, 1, 100, 0)!;
    expect(c.rx).toBeCloseTo(50, 6);
    expect(c.cx).toBeCloseTo(50, 6);
  });
  it('четыре флага — два центра, концы лежат на дуге', () => {
    const cs = [0, 1].flatMap((L) => [0, 1].map((S) => arcCenter(60, 70, 50, 35, 0, L, S, 140, 70)!));
    expect(new Set(cs.map((c) => c.cy.toFixed(3))).size).toBe(2);
    for (const c of cs) {
      const end = arcPoint(c, 0, 1);
      expect(end[0]).toBeCloseTo(140, 6);
      expect(end[1]).toBeCloseTo(70, 6);
    }
  });
});
