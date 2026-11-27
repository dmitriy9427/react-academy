// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import gsap from 'gsap';
// Функция не экспортируется из пакета: берём ту, что строит раскладку внутри animate([...])
// @ts-expect-error у файла нет типов
import { createAnimationsFromSequence } from '../../../../node_modules/framer-motion/dist/es/animation/sequence/create.mjs';
import { AT_A, AT_B, AT_C, AT_MID, AT_SCALE, HABIT, SAME_IDEA, SAME_STRING, gsapLayout, motionLayout, type AtCase } from './at';
import type { Position } from './timeline';

/** Старт c в настоящем Motion: последний кадр со значением 0 у c — момент, когда он трогается. */
function realMotion(at: AtCase['motion']): number {
  const a = { v: 0 }, b = { v: 0 }, c = { v: 0 };
  const sequence = [
    [a, { v: [0, 1] }, { duration: AT_A }],
    { name: 'mid', at: AT_MID },
    [b, { v: [0, 1] }, { duration: AT_B.duration, at: AT_B.at }],
    [c, { v: [0, 1] }, { duration: AT_C, at }],
  ];
  const { keyframes, transition } = createAnimationsFromSequence(sequence, {}).get(c);
  const i = (keyframes.v as number[]).lastIndexOf(0);
  return transition.v.times[i] * transition.v.duration;
}

function realGsap(position: Position): number[] {
  const tl = gsap.timeline({ paused: true }).addLabel('mid', AT_MID);
  const add = (duration: number, position?: Position) => {
    tl.to({ v: 0 }, { v: 1, duration }, position);
    return tl.recent() as gsap.core.Tween;
  };
  const tweens = [add(AT_A), add(AT_B.duration, AT_B.at), add(AT_C, position)];
  tl.duration(); // здесь GSAP сдвигает детей с отрицательным стартом
  return tweens.map((t) => Math.round(t.startTime() * 1000) / 1000);
}

const motionC = (at: AtCase['motion']) => motionLayout(at)[2].start;

describe('AtViz: числа из урока 35/06', () => {
  it('Motion', () => {
    expect(motionC(undefined)).toBe(2);
    expect(motionC(1.5)).toBe(1.5);
    expect(motionC('+0.5')).toBe(2.5);
    expect(motionC('-0.5')).toBe(1.5);
    expect(motionC('<')).toBe(1);
    expect(motionC('<0.5')).toBe(1.5);
    expect(motionC('<-0.5')).toBe(0.5);
    expect(motionC('mid')).toBe(1.2);
    expect(motionC('mid+0.5')).toBeCloseTo(1.7, 9);
    expect(motionC('-=0.5')).toBeNaN();
    expect(motionC('<50%')).toBe(51);
    expect(motionC('>')).toBe(2);
  });

  it('GSAP', () => {
    expect(gsapLayout('-=0.5')[2].start).toBe(2.5);
    expect(gsapLayout('+=0.5')[2].start).toBe(3.5);
    expect(gsapLayout(undefined)[2].start).toBe(3);
    expect(gsapLayout('<50%')[2].start).toBe(1.5);
    expect(gsapLayout('-0.5').map((b) => b.start)).toEqual([0.5, 1.5, 0]);
  });

  it('«одна мысль» даёт одинаковый старт в обеих библиотеках', () => {
    for (const c of SAME_IDEA) expect(gsapLayout(c.gsap)[2].start, c.intent).toBeCloseTo(motionC(c.motion), 9);
  });

  it('«привычная запись» и «одна строка» везде расходятся', () => {
    for (const c of [...HABIT, ...SAME_STRING]) expect(gsapLayout(c.gsap)[2].start, c.intent).not.toBe(motionC(c.motion));
  });

  it('всё, кроме NaN и 51 с, помещается на шкалу', () => {
    for (const c of [...HABIT, ...SAME_IDEA, ...SAME_STRING]) {
      for (const bar of [...motionLayout(c.motion), ...gsapLayout(c.gsap)]) {
        if (Number.isNaN(bar.start) || bar.start > AT_SCALE) continue;
        expect(bar.start + bar.duration, c.intent).toBeLessThanOrEqual(AT_SCALE);
      }
    }
  });
});

describe('AtViz совпадает с настоящими библиотеками', () => {
  const cases = [...HABIT, ...SAME_IDEA, ...SAME_STRING];

  it('Motion: createAnimationsFromSequence', () => {
    for (const c of cases) {
      const real = realMotion(c.motion);
      if (Number.isNaN(motionC(c.motion))) expect(real, c.intent).toBeNaN();
      else expect(real, c.intent).toBeCloseTo(motionC(c.motion), 9);
    }
  });

  it('GSAP: timeline', () => {
    for (const c of cases) expect(realGsap(c.gsap), c.intent).toEqual(gsapLayout(c.gsap).map((b) => b.start));
  });
});
