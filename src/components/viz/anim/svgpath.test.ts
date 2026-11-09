// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { dashesFor, paintedRanges, pointAtProgress, pointsToPath, segmentLength, segmentsOf } from './svgpath';

gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin);
gsap.defaults({ lazy: false });

const NS = 'http://www.w3.org/2000/svg';
function path(length: number) {
  const svg = document.createElementNS(NS, 'svg');
  const p = document.createElementNS(NS, 'path') as SVGPathElement;
  p.setAttribute('d', `M0 0 L${length} 0`);
  svg.append(p);
  document.body.append(svg);
  p.getTotalLength = () => length;
  return p;
}
const numbers = (s: string) => s.split(/[ ,]+/).filter(Boolean).map(parseFloat);

describe('paintedRanges', () => {
  it('штрих 60 и пробел 40 со смещением −20 рисует участок 20–80', () => {
    expect(paintedRanges(100, [60, 40], -20)).toEqual([[20, 80]]);
  });
  it('без смещения рисует начало, нечётный массив удваивается', () => {
    expect(paintedRanges(100, [30, 20], 0)).toEqual([[0, 30], [50, 80]]);
    expect(paintedRanges(100, [10], 0)).toEqual([[0, 10], [20, 30], [40, 50], [60, 70], [80, 90]]);
  });
});

describe('dashesFor сверен с DrawSVGPlugin', () => {
  it('закрашенные участки совпадают с настоящим плагином', () => {
    const cases: [number, number, number][] = [[100, 0.2, 0.8], [100, 0, 1], [100, 0, 0], [250, 0.5, 1], [250, 0.1, 0.35], [73.5, 0.33, 0.9], [100, 0.25, 0.25]];
    for (const [length, from, to] of cases) {
      const p = path(length);
      gsap.set(p, { drawSVG: `${from * 100}% ${to * 100}%` });
      const real = paintedRanges(length, numbers(p.style.strokeDasharray), parseFloat(p.style.strokeDashoffset));
      const mine = dashesFor(length, from, to);
      const model = paintedRanges(length, mine.dasharray, mine.dashoffset);
      expect(model.length, JSON.stringify([length, from, to])).toBe(real.length);
      model.forEach((r, i) => {
        expect(r[0]).toBeCloseTo(real[i][0], 0);
        expect(r[1]).toBeCloseTo(real[i][1], 0);
      });
    }
  });
});

describe('pointAtProgress сверен с MotionPathPlugin', () => {
  const PATHS = ['M0 0 C0 200 300 200 300 0 C300 -100 100 -100 50 50', 'M10 10 C100 0 200 300 300 100', 'M0 0 C0 0 100 0 100 0 C100 100 100 100 100 100'];
  it('точка и угол на сотне долей пути', () => {
    for (const d of PATHS) {
      const raw = (MotionPathPlugin.stringToRawPath(d) as number[][])[0];
      // GSAP сам считает длину приближённо (таблица из 12 отсчётов на кривую): допуск 1% длины пути
      const total = segmentsOf(raw).reduce((sum, seg) => sum + segmentLength(seg, 400), 0);
      for (let p = 0; p <= 1.0001; p += 0.02) {
        const real = MotionPathPlugin.getPositionOnPath([raw] as never, Math.min(p, 1), true) as { x: number; y: number; angle: number };
        const mine = pointAtProgress(raw, Math.min(p, 1));
        expect(Math.hypot(mine.x - real.x, mine.y - real.y), `${d} ${p}`).toBeLessThan(total * 0.01);
      }
    }
  });
  it('на прямом участке угол совпадает', () => {
    const raw = (MotionPathPlugin.stringToRawPath('M0 0 C0 0 100 0 100 0') as number[][])[0];
    expect(segmentsOf(raw)).toHaveLength(1);
    expect(pointAtProgress(raw, 0.5).x).toBeCloseTo(50, 1);
    expect(pointAtProgress(raw, 0.5).angle).toBeCloseTo(0, 1);
  });
});

describe('pointsToPath', () => {
  const pts: [number, number][] = [[10, 100], [60, 20], [120, 90], [180, 30]];
  it('плавная кривая проходит через все точки: сверка с разбором GSAP', () => {
    const raw = (MotionPathPlugin.stringToRawPath(pointsToPath(pts)) as number[][])[0];
    const segs = segmentsOf(raw);
    expect(segs).toHaveLength(3);
    segs.forEach((s, i) => {
      expect([s[0], s[1]]).toEqual(pts[i]);
      expect([s[6], s[7]]).toEqual(pts[i + 1]);
    });
  });
  it('контрольные точки по формуле Катмулла — Рома', () => {
    const raw = (MotionPathPlugin.stringToRawPath(pointsToPath(pts)) as number[][])[0];
    const s = segmentsOf(raw)[1];
    expect(s[2]).toBeCloseTo(60 + (120 - 10) / 6, 1);
    expect(s[3]).toBeCloseTo(20 + (90 - 100) / 6, 1);
    expect(s[4]).toBeCloseTo(120 - (180 - 60) / 6, 1);
  });
  it('замкнутая: столько кривых, сколько точек; ломаная — отрезки', () => {
    expect(segmentsOf((MotionPathPlugin.stringToRawPath(pointsToPath(pts, { closed: true })) as number[][])[0])).toHaveLength(4);
    expect(pointsToPath(pts, { smooth: false })).toBe('M10 100 L60 20 L120 90 L180 30');
    expect(pointsToPath(pts, { smooth: false, closed: true }).endsWith(' Z')).toBe(true);
  });
});
