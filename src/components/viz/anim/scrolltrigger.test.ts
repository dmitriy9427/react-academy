// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CALLBACKS, parsePosition, pinAt, progressAt, resolveRange, snapProgress, step, type Layout } from './scrolltrigger';

gsap.registerPlugin(ScrollTrigger);

/** Настоящий ScrollTrigger в happy-dom: раскладки там нет, поэтому размеры и прокрутку подставляем. */
function lab(layout: Layout, pageHeight = 4000) {
  const scroller = document.createElement('div');
  const trigger = document.createElement('div');
  scroller.append(trigger);
  document.body.append(scroller);
  let top = 0;
  const rect = (t: number, h: number, w: number): DOMRect => ({ top: t, bottom: t + h, left: 0, right: w, width: w, height: h, x: 0, y: t, toJSON() {} });
  Object.defineProperty(scroller, 'clientHeight', { value: layout.viewport, configurable: true });
  Object.defineProperty(scroller, 'scrollHeight', { value: pageHeight, configurable: true });
  Object.defineProperty(scroller, 'scrollTop', { get: () => top, set: (v: number) => (top = v), configurable: true });
  scroller.getBoundingClientRect = () => rect(0, layout.viewport, 300);
  trigger.getBoundingClientRect = () => rect(layout.triggerTop - top, layout.triggerHeight, 100);
  return { scroller, trigger, scrollTo: (y: number) => { top = y; ScrollTrigger.update(); } };
}

afterEach(() => {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  document.body.innerHTML = '';
});

const LAYOUTS: Layout[] = [
  { triggerTop: 1000, triggerHeight: 200, viewport: 400 },
  { triggerTop: 1500, triggerHeight: 333, viewport: 720 },
  { triggerTop: 800, triggerHeight: 90, viewport: 600 },
];
const STARTS = [
  'top bottom', 'top center', 'top top', 'center center', 'bottom top', 'top 80%', 'top 20%', 'bottom 50%', 'center 75%',
  'top+=50 center', 'top bottom-=100', 'top 100px', 'top top+=30', 'bottom-=40 top+=20', '80% 50%', '20px 10px', 'center bottom',
  'top -50', 'top 0%', 'bottom+=10% top+=5%', 'top', 'center', 120,
];
const ENDS = [undefined, '+=300', '+=100%', '+=50%', '+=33%', '+=12.5', 'bottom top', 'bottom center', 'center center', 'top top', '+=0', 'bottom 80%', 'top+=20 bottom', 900];

describe('resolveRange сверен с настоящим ScrollTrigger', () => {
  it('start и end для всех сочетаний строк и раскладок', () => {
    let checked = 0;
    for (const layout of LAYOUTS) {
      for (const start of STARTS) {
        for (const end of ENDS) {
          const { scroller, trigger } = lab(layout);
          const st = ScrollTrigger.create({ trigger, scroller, start, ...(end === undefined ? {} : { end }) } as ScrollTrigger.Vars);
          const mine = resolveRange(start, end, layout);
          // Если конец раньше начала, настоящий ScrollTrigger сдвигает начало на 0.01 назад: сверяем с точностью до этого
          expect(st.start, `start ${start} ${layout.viewport}`).toBeCloseTo(mine.start, 1);
          expect(st.end, `end ${String(start)} → ${String(end)}`).toBeCloseTo(mine.end, 1);
          st.kill();
          checked++;
        }
      }
    }
    expect(checked).toBe(LAYOUTS.length * STARTS.length * ENDS.length);
  });

  it('числа из урока', () => {
    const layout = LAYOUTS[0];
    expect(parsePosition('top 80%', layout)).toBe(680);
    expect(parsePosition('center center', layout)).toBe(900);
    expect(parsePosition('bottom top', layout)).toBe(1200);
    expect(resolveRange('top 80%', '+=300', layout)).toEqual({ start: 680, end: 980 });
    expect(resolveRange('top 80%', '+=100%', layout)).toEqual({ start: 680, end: 1080 });
    expect(resolveRange('top bottom', undefined, layout)).toEqual({ start: 600, end: 1200 });
  });
});

describe('step сверен с настоящим ScrollTrigger', () => {
  const ACTIONS = ['play none none none', 'play pause resume reverse', 'restart none none reset', 'play none none reverse', 'none play none none'];

  it('колбэки, progress, направление и действия на 300 случайных прокрутках', () => {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let run = 0; run < 60; run++) {
      const layout = LAYOUTS[run % 3];
      const toggleActions = ACTIONS[run % ACTIONS.length];
      const { scroller, trigger, scrollTo } = lab(layout);
      const tween = gsap.to({ v: 0 }, { v: 1, paused: true });
      const real: string[] = [];
      for (const name of ['play', 'pause', 'resume', 'reverse', 'restart'] as const) {
        (tween as unknown as Record<string, () => unknown>)[name] = () => (real.push('action:' + name), tween);
      }
      const st = ScrollTrigger.create({
        trigger, scroller, start: 'top 80%', end: '+=300', animation: tween, toggleActions,
        onEnter: () => real.push('onEnter'), onLeave: () => real.push('onLeave'),
        onEnterBack: () => real.push('onEnterBack'), onLeaveBack: () => real.push('onLeaveBack'),
      });
      const range = { start: st.start, end: st.end };
      let progress = progressAt(0, range);
      const mine: string[] = [];
      for (let i = 0; i < 8; i++) {
        const y = Math.round(random() * 3000);
        real.length = 0;
        mine.length = 0;
        scrollTo(y);
        const s = step(progress, y, range, toggleActions);
        if (s) {
          // настоящий ScrollTrigger вызывает действие раньше колбэков
          if (s.action === 'reset') mine.push('action:restart', 'action:pause'); // reset = restart(true).pause()
          else if (s.action && s.action !== 'none') mine.push('action:' + s.action);
          mine.push(...s.callbacks);
          expect(s.progress).toBeCloseTo(st.progress, 6);
          expect(s.direction).toBe(st.direction);
          expect(s.isActive).toBe(st.isActive);
          progress = s.progress;
        }
        expect(mine, `${toggleActions} → ${y}`).toEqual(real);
      }
    }
  });

  it('проскочили начало и конец за один шаг: сработают вход и выход', () => {
    const range = { start: 680, end: 980 };
    expect(step(0, 1500, range)?.callbacks).toEqual(['onEnter', 'onLeave']);
    expect(step(1, 0, range)?.callbacks).toEqual(['onEnterBack', 'onLeaveBack']);
    expect(step(0, 800, range)?.callbacks).toEqual(['onEnter']);
    expect(step(0, 500, range)).toBeUndefined();
    expect(CALLBACKS).toHaveLength(4);
  });
});

describe('snapProgress сверен с ScrollTrigger.snapDirectional', () => {
  it('число и массив, все направления', () => {
    const snaps: (number | number[])[] = [0.25, 0.1, 1 / 3, [0, 0.4, 1], [0.2, 0.5, 0.9], [0, 1]];
    for (const snap of snaps) {
      const real = ScrollTrigger.snapDirectional(snap as number);
      for (let value = 0; value <= 1.0001; value += 0.0125) {
        for (const direction of [0, 1, -1]) {
          expect(snapProgress(value, snap, direction), `${JSON.stringify(snap)} ${value} ${direction}`).toBeCloseTo(real(value, direction), 9);
        }
      }
    }
  });
});

describe('progressAt и pinAt', () => {
  it('прогресс зажат и устойчив к нулевой длине', () => {
    expect(progressAt(830, { start: 680, end: 980 })).toBeCloseTo(0.5, 9);
    expect(progressAt(0, { start: 680, end: 980 })).toBe(0);
    expect(progressAt(5000, { start: 680, end: 980 })).toBe(1);
    expect(progressAt(10, { start: 10, end: 10 })).toBe(0);
  });

  it('закрепление: числа сняты с настоящего ScrollTrigger в Chrome (start 900, end 1400, элемент 200 px)', () => {
    const range = { start: 900, end: 1400 };
    // scroll → translateY закреплённого элемента; spacer всегда 700 px
    for (const [scroll, offset] of [[800, 0], [900, 0], [1100, 200], [1400, 500], [1500, 500], [1700, 500]]) {
      const pin = pinAt(scroll, range, 200);
      expect(pin.offset).toBe(offset);
      expect(pin.spacerHeight).toBe(700);
    }
  });
});
