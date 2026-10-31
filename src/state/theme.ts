import { useEffect, useSyncExternalStore } from 'react';

export type ThemeChoice = 'light' | 'dark' | 'system';

const KEY = 'ra:theme';
const listeners = new Set<() => void>();
const media = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

function readChoice(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

let choice = readChoice();

function subscribe(cb: () => void) {
  listeners.add(cb);
  media?.addEventListener('change', cb);
  return () => {
    listeners.delete(cb);
    media?.removeEventListener('change', cb);
  };
}

export function setTheme(next: ThemeChoice) {
  choice = next;
  try {
    if (next === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** Возвращает выбор пользователя и фактическую тему с учётом системной. */
export function useTheme() {
  const current = useSyncExternalStore(subscribe, () => choice);
  const systemDark = useSyncExternalStore(subscribe, () => media?.matches ?? false);
  const resolved: 'light' | 'dark' = current === 'system' ? (systemDark ? 'dark' : 'light') : current;

  useEffect(() => {
    const root = document.documentElement;
    if (current === 'system') delete root.dataset.theme;
    else root.dataset.theme = current;
  }, [current]);

  return { choice: current, resolved };
}
