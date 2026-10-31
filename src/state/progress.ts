// Прогресс ученика: решённые задачи, прочитанные уроки, черновики кода.
// Хранится в localStorage; доступ обёрнут в try/catch — в приватном режиме хранилище может быть недоступно.

import { useSyncExternalStore } from 'react';

interface ProgressState {
  solved: Record<string, true>;
  read: Record<string, true>;
  drafts: Record<string, string>;
  lastLesson?: string;
}

const KEY = 'ra:progress:v1';
const empty: ProgressState = { solved: {}, read: {}, drafts: {} };

function load(): ProgressState {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...empty, ...JSON.parse(raw) } : empty;
  } catch {
    return empty;
  }
}

let state = load();
const listeners = new Set<() => void>();

function update(patch: (s: ProgressState) => ProgressState) {
  state = patch(state);
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* хранилище недоступно — прогресс живёт до перезагрузки */
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useProgress(): ProgressState {
  return useSyncExternalStore(subscribe, () => state, () => state);
}

export const progress = {
  get: () => state,
  markSolved: (key: string) =>
    !state.solved[key] && update((s) => ({ ...s, solved: { ...s.solved, [key]: true } })),
  setRead: (lessonId: string, value: boolean) =>
    update((s) => {
      const read = { ...s.read };
      if (value) read[lessonId] = true;
      else delete read[lessonId];
      return { ...s, read };
    }),
  saveDraft: (key: string, code: string) => update((s) => ({ ...s, drafts: { ...s.drafts, [key]: code } })),
  clearDraft: (key: string) =>
    update((s) => {
      const drafts = { ...s.drafts };
      delete drafts[key];
      return { ...s, drafts };
    }),
  setLastLesson: (lessonId: string) =>
    state.lastLesson !== lessonId && update((s) => ({ ...s, lastLesson: lessonId })),
  reset: () => update(() => empty),
};
