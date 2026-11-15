// Тренажёр вопросов: самооценка по каждому вопросу и дата следующего повтора.
// Интервалы: «не знаю» — через 1 день, «плохо» — через 3, «знаю» — через 7. Слабые вопросы возвращаются чаще.
// Хранится в localStorage; доступ обёрнут в try/catch, как в progress.ts.

import { useSyncExternalStore } from 'react';

export type Grade = 'know' | 'shaky' | 'dont';

export interface Review {
  grade: Grade;
  /** Когда оценён, мс. */
  at: number;
  /** Когда показать снова, мс. */
  due: number;
}

export const GRADE_DAYS: Record<Grade, number> = { dont: 1, shaky: 3, know: 7 };
export const GRADE_LABEL: Record<Grade, string> = { know: 'Знаю', shaky: 'Плохо', dont: 'Не знаю' };

const DAY = 24 * 60 * 60 * 1000;

export const nextReview = (grade: Grade, now: number): Review => ({ grade, at: now, due: now + GRADE_DAYS[grade] * DAY });

/** Состояние вопроса на момент now. */
export function reviewStatus(review: Review | undefined, now: number): 'new' | 'due' | 'later' {
  if (!review) return 'new';
  return review.due <= now ? 'due' : 'later';
}

/**
 * Очередь повторения: сначала просроченные (раньше и хуже оценённые — первыми), затем новые в порядке уроков.
 * Вопросы, срок которых не наступил, в очередь не попадают.
 */
export function dueQueue<T extends { id: string }>(items: T[], reviews: Record<string, Review>, now: number): T[] {
  const rank: Record<Grade, number> = { dont: 0, shaky: 1, know: 2 };
  const due = items
    .filter((q) => reviewStatus(reviews[q.id], now) === 'due')
    .sort((a, b) => rank[reviews[a.id].grade] - rank[reviews[b.id].grade] || reviews[a.id].due - reviews[b.id].due);
  const fresh = items.filter((q) => !reviews[q.id]);
  return [...due, ...fresh];
}

/** n случайных без повторов (Фишер — Йейтс на копии). */
export function sample<T>(items: T[], n: number, random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, n);
}

const KEY = 'ra:trainer:v1';

function load(): Record<string, Review> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

let state = load();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useReviews = () => useSyncExternalStore(subscribe, () => state, () => state);

export const trainer = {
  grade(id: string, grade: Grade, now = Date.now()) {
    state = { ...state, [id]: nextReview(grade, now) };
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch {
      /* хранилище недоступно — оценки живут до перезагрузки */
    }
    listeners.forEach((l) => l());
  },
};
