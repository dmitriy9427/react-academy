import { describe, expect, it } from 'vitest';
import { dueQueue, nextReview, reviewStatus, sample, type Review } from './trainer';

const DAY = 24 * 60 * 60 * 1000;
const now = 100 * DAY;

describe('интервальные повторы тренажёра', () => {
  it('«не знаю» — через 1 день, «плохо» — через 3, «знаю» — через 7', () => {
    expect(nextReview('dont', now).due).toBe(now + DAY);
    expect(nextReview('shaky', now).due).toBe(now + 3 * DAY);
    expect(nextReview('know', now).due).toBe(now + 7 * DAY);
  });

  it('статус: новый, пора, позже', () => {
    expect(reviewStatus(undefined, now)).toBe('new');
    expect(reviewStatus(nextReview('dont', now - DAY), now)).toBe('due');
    expect(reviewStatus(nextReview('dont', now - DAY + 1), now)).toBe('later');
  });

  it('очередь: просроченные (слабые первыми), затем новые; несрочные пропускаются', () => {
    const items = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
    const reviews: Record<string, Review> = {
      a: nextReview('know', now - 10 * DAY), // просрочен
      b: nextReview('dont', now - 2 * DAY), // просрочен, слабый
      c: nextReview('know', now), // ещё рано
      d: nextReview('shaky', now - 5 * DAY), // просрочен
    };
    expect(dueQueue(items, reviews, now).map((q) => q.id)).toEqual(['b', 'd', 'a', 'e']);
  });

  it('sample: без повторов и не больше, чем есть', () => {
    const items = Array.from({ length: 30 }, (_, i) => i);
    const ten = sample(items, 10);
    expect(new Set(ten).size).toBe(10);
    expect(sample([1, 2], 10).sort()).toEqual([1, 2]);
  });
});
