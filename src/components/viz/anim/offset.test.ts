// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { MotionGlobalConfig, processFrame, scroll } from 'motion';
import { ENTRIES, PRESETS, meet, progressAt, type Entry, type Layout } from './offset';

const LAYOUT: Layout = { targetTop: 1000, targetHeight: 200, viewport: 400 };

describe('offset: числа из урока 35/07', () => {
  it('встречи', () => {
    expect(meet('start end', LAYOUT).scroll).toBe(600);
    expect(meet('start 80%', LAYOUT).scroll).toBe(680);
    expect(meet('center center', LAYOUT).scroll).toBe(900);
    expect(meet('end end', LAYOUT).scroll).toBe(800);
    expect(meet('start start', LAYOUT).scroll).toBe(1000);
    expect(meet('end start', LAYOUT).scroll).toBe(1200);
    expect(meet('end', LAYOUT).scroll).toBe(800);
    expect(meet('100px', LAYOUT).scroll).toBe(1100);
  });

  it('по умолчанию цель ниже окна: обратный ход 800 → 1000, от 1 к 0', () => {
    const def = ['start start', 'end end'];
    expect(progressAt(def, LAYOUT, 700)).toBe(1);
    expect(progressAt(def, LAYOUT, 800)).toBe(1);
    expect(progressAt(def, LAYOUT, 900)).toBeCloseTo(0.5, 9);
    expect(progressAt(def, LAYOUT, 1000)).toBe(0);
    expect(progressAt(def, LAYOUT, 1300)).toBe(0);
  });

  it('три точки делят прогресс поровну', () => {
    const three = ['start end', 'start center', 'end start'];
    expect(progressAt(three, LAYOUT, 800)).toBeCloseTo(0.5, 9);
    expect(progressAt(three, LAYOUT, 1000)).toBeCloseTo(0.75, 9);
  });
});

// Настоящий scroll() на блоке с подменённой раскладкой (happy-dom её не считает).
const define = (el: Element, props: Record<string, unknown>) => {
  for (const [name, value] of Object.entries(props)) {
    Object.defineProperty(el, name, { configurable: true, get: typeof value === 'function' ? (value as () => unknown) : () => value });
  }
};

describe('offset: совпадает с настоящим scroll() из Motion', () => {
  it('все пары из визуализации и крайние случаи', () => {
    const cases: Entry[][] = PRESETS.map((p) => p.offsets);

    for (const a of ENTRIES) for (const b of ENTRIES) cases.push([a, b]);
    cases.push(['start end', 'start end'], ['end', 0.5], ['100px', '-50px end']);

    MotionGlobalConfig.useManualTiming = true;
    let now = 0;
    processFrame(now);
    try {
      const box = document.createElement('div');
      box.style.position = 'relative';
      const target = document.createElement('div');
      box.appendChild(target);
      document.body.appendChild(box);
      let top = 0;
      define(box, { scrollTop: () => top, scrollLeft: 0, clientHeight: LAYOUT.viewport, scrollHeight: 2000, clientWidth: 300, scrollWidth: 300 });
      define(target, { offsetTop: LAYOUT.targetTop, offsetLeft: 0, offsetParent: box, clientHeight: LAYOUT.targetHeight, clientWidth: 300 });
      const real: number[] = cases.map(() => NaN);
      const stops = cases.map((offset, i) =>
        scroll((p: number) => { real[i] = p; }, { container: box, target, offset: offset as never }),
      );
      for (const y of [0, 550, 600, 650, 680, 750, 800, 850, 900, 950, 1000, 1100, 1120, 1200, 1250, 1600]) {
        top = y;
        box.dispatchEvent(new Event('scroll'));
        for (let k = 0; k < 3; k++) processFrame((now += 50));
        cases.forEach((offset, i) => {
          expect(progressAt(offset, LAYOUT, y), `${JSON.stringify(offset)} при ${y}`).toBeCloseTo(real[i], 9);
        });
      }
      stops.forEach((s) => s());
      box.remove();
    } finally {
      MotionGlobalConfig.useManualTiming = false;
    }
  });
});
