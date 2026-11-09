import { describe, expect, it } from 'vitest';
import { frameTimeline, shownAt } from './frames';

const base = { hz: 60, taskStart: 100, taskLen: 80 } as const;

describe('frameTimeline', () => {
  it('300 мс на 60 Гц — 18 кадров, на 120 Гц — 36', () => {
    expect(frameTimeline({ ...base, prop: 'left' }).frames).toHaveLength(18);
    expect(frameTimeline({ ...base, hz: 120, prop: 'left' }).frames).toHaveLength(36);
  });
  it('left: задача 80 мс с 100-й мс съедает 4 кадра на 60 Гц и 9 на 120 Гц (как в frameBudget)', () => {
    expect(frameTimeline({ ...base, prop: 'left' }).dropped).toBe(4);
    expect(frameTimeline({ ...base, hz: 120, prop: 'left' }).dropped).toBe(9);
  });
  it('transform: композитор не ждёт главный поток — ни одного пропуска', () => {
    const r = frameTimeline({ ...base, prop: 'transform' });
    expect(r.dropped).toBe(0);
    expect(r.mainWork).toHaveLength(0);
  });
  it('left: после блокировки элемент прыгает на 5 шагов сразу', () => {
    const step = 240 / 18;
    const r = frameTimeline({ ...base, prop: 'left' });
    expect(r.maxJump).toBeCloseTo(step * 5, 0);
    expect(frameTimeline({ ...base, prop: 'transform' }).maxJump).toBeCloseTo(step, 0);
  });
  it('без задачи left тоже плавный, в главном потоке работа на каждый кадр', () => {
    const r = frameTimeline({ ...base, taskLen: 0, prop: 'left' });
    expect(r.dropped).toBe(0);
    expect(r.mainWork).toHaveLength(18);
  });
  it('shownAt: до первого vsync — 0, в конце — вся дистанция', () => {
    const { frames } = frameTimeline({ ...base, prop: 'left' });
    expect(shownAt(frames, 10)).toBe(0);
    expect(shownAt(frames, 150)).toBe(shownAt(frames, 100));
    expect(shownAt(frames, 400)).toBe(240);
  });
});
