import { describe, expect, it } from 'vitest';
import gsap from 'gsap';
import { TL_NONE, TL_OPTIONS, TL_SCALE, advanceTime, layoutFromOptions, layoutTimeline, type Position } from './timeline';

const POSITIONS: Position[] = [
  undefined, 0, 0.75, 3, '1.5', '>', '<', '>0.25', '>-0.25', '<0.25', '<-0.1', '+=0.5', '-=0.25', '+=50%', '-=25%',
  '<50%', '>50%', '<25%', '>-50%', '<+=50%', '>-=25%', 'intro', 'intro+=0.5', 'intro-=0.25', 'intro+=50%',
];
const DURATIONS = [1, 0.5, 2, 0.8];

function real(items: { duration: number; position?: Position }[]) {
  const tl = gsap.timeline({ paused: true }).addLabel('intro', 1);
  const tweens = items.map(({ duration, position }) => {
    tl.to({ v: 0 }, { v: 1, duration }, position);
    return tl.recent() as gsap.core.Tween;
  });
  const total = tl.duration(); // именно здесь GSAP сдвигает детей с отрицательным стартом
  return { starts: tweens.map((t) => t.startTime()), duration: total };
}

describe('advanceTime', () => {
  it('нулевой шаг на старте не останавливает проигрывание', () => {
    expect(advanceTime(0, 0, 1, 3)).toEqual({ time: 0, done: false });
    expect(advanceTime(3, 0, -1, 3)).toEqual({ time: 3, done: false });
  });

  it('останавливается только на том краю, к которому едет', () => {
    expect(advanceTime(2.9, 0.5, 1, 3)).toEqual({ time: 3, done: true });
    expect(advanceTime(0.1, 0.5, -1, 3)).toEqual({ time: 0, done: true });
    expect(advanceTime(1, 0.5, 1, 3)).toEqual({ time: 1.5, done: false });
    expect(advanceTime(1, 0.5, -1, 3)).toEqual({ time: 0.5, done: false });
  });
});

describe('layoutTimeline совпадает с настоящим GSAP', () => {
  it('на всех парах позиций', () => {
    for (const a of POSITIONS) {
      for (const b of POSITIONS) {
        const items = [
          { name: 'a', duration: DURATIONS[0], position: 1.5 },
          { name: 'b', duration: DURATIONS[1], position: a },
          { name: 'c', duration: DURATIONS[2], position: b },
        ];
        const mine = layoutTimeline(items, { intro: 1 });
        const expected = real(items);
        mine.placed.forEach((p, i) => expect(p.start, `${String(a)}, ${String(b)}, элемент ${i}`).toBeCloseTo(expected.starts[i], 6));
        expect(mine.duration, `${String(a)}, ${String(b)}`).toBeCloseTo(expected.duration, 6);
      }
    }
  });

  it('последовательность, где последняя анимация заканчивается раньше конца таймлайна', () => {
    const items = [
      { name: 'long', duration: 3 },
      { name: 'short', duration: 0.5, position: 0 },
      { name: 'gt', duration: 1, position: '>' },
      { name: 'plain', duration: 1 },
      { name: 'plus', duration: 1, position: '+=1' },
    ];
    const mine = layoutTimeline(items);
    expect(mine.placed.map((p) => p.start)).toEqual([0, 0, 0.5, 3, 5]);
    expect(mine.placed.map((p) => p.start)).toEqual(real(items).starts);
  });

  it('постоянной шкалы TimelineViz хватает на все сочетания позиций', () => {
    for (const a of TL_OPTIONS) {
      for (const b of TL_OPTIONS) {
        for (const c of TL_OPTIONS) {
          const { placed, duration } = layoutFromOptions([TL_NONE, a, b, c]);
          expect(duration, `${a}, ${b}, ${c}`).toBeLessThanOrEqual(TL_SCALE);
          expect(Math.min(...placed.map((p) => p.start))).toBeGreaterThanOrEqual(0);
          // Конец должен быть достижим ползунком с шагом 0.01: иначе play доигрывает остаток и сразу заканчивает
          expect(Number((Math.round(duration * 100) / 100).toFixed(2)), `${a}, ${b}, ${c}`).toBe(duration);
        }
      }
    }
  });

  it('пустой таймлайн', () => {
    for (const position of ['>', '<', '+=0.5', undefined, 1]) {
      const items = [{ name: 'a', duration: 1, position }];
      expect(layoutTimeline(items).placed[0].start).toBeCloseTo(real(items).starts[0], 6);
    }
  });
});
