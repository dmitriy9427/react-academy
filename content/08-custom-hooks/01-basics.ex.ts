import { exercise, quiz } from '../../src/data/types';

export const whenHook = quiz({
  id: 'when-hook',
  question: 'Когда стоит выносить логику в кастомный хук?',
  options: [
    { text: 'Когда одна и та же связка хуков (state + эффекты) повторяется в нескольких компонентах или когда она заслоняет основную задачу компонента', correct: true, explain: 'Хук прячет «как» (подписки, таймеры, очистку) и оставляет в компоненте «что». Имя `useOnlineStatus` читается лучше двадцати строк эффекта.' },
    { text: 'Для любой функции внутри компонента', explain: 'Если функция не вызывает хуки — это обычная утилита, и префикс `use` ей не нужен (он даже вводит в заблуждение линтер).' },
    { text: 'Чтобы разделить состояние между компонентами', explain: 'Хук разделяет логику, а не состояние.' },
  ],
});

export const useToggle = exercise({
  id: 'use-toggle',
  title: 'useToggle',
  env: 'react',
  level: 'J',
  starter: `
import { useCallback, useState } from 'react';

// useToggle(initial = false) → [value, toggle, setValue]
// toggle() переключает значение; функция toggle стабильна между рендерами.
function useToggle(initial = false) {
  const [value, setValue] = useState(initial);
  return [value, () => setValue(!value), setValue];
}
`,
  solution: `
import { useCallback, useState } from 'react';

function useToggle(initial = false) {
  const [value, setValue] = useState(initial);
  const toggle = useCallback(() => setValue((v) => !v), []);
  return [value, toggle, setValue];
}
`,
  tests: `
it('переключает', () => {
  const { result } = renderHook(() => useToggle());
  act(() => result.current[1]());
  expect(result.current[0]).toBe(true);
  act(() => result.current[1]());
  expect(result.current[0]).toBe(false);
});
it('начальное значение и setValue', () => {
  const { result } = renderHook(() => useToggle(true));
  expect(result.current[0]).toBe(true);
  act(() => result.current[2](false));
  expect(result.current[0]).toBe(false);
});
it('toggle стабилен', () => {
  const { result } = renderHook(() => useToggle());
  const first = result.current[1];
  act(() => first());
  expect(result.current[1]).toBe(first);
});
it('двойной toggle в одном событии', () => {
  const { result } = renderHook(() => useToggle());
  act(() => {
    result.current[1]();
    result.current[1]();
  });
  expect(result.current[0]).toBe(false);
});
`,
  hints: ['Стабильность — `useCallback` с пустыми зависимостями, а для этого обновление должно быть функциональным: `setValue(v => !v)`.'],
});

export const useDebounced = exercise({
  id: 'use-debounced-value',
  title: 'useDebouncedValue',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

// useDebouncedValue(value, delay) возвращает value, которое «догоняет»
// исходное через delay мс после последнего изменения.
function useDebouncedValue(value, delay) {
  return value;
}
`,
  solution: `
import { useEffect, useState } from 'react';

function useDebouncedValue(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id); // новое значение до истечения таймера — отменяем старый
  }, [value, delay]);
  return debounced;
}
`,
  tests: `
it('сначала возвращает исходное значение', () => {
  const { result } = renderHook(() => useDebouncedValue('a', 300));
  expect(result.current).toBe('a');
});
it('обновляется после паузы', () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 300), { initialProps: { v: 'r' } });
  rerender({ v: 're' });
  rerender({ v: 'rea' });
  act(() => vi.advanceTimersByTime(299));
  expect(result.current).toBe('r');
  act(() => vi.advanceTimersByTime(1));
  expect(result.current).toBe('rea');
});
it('каждое изменение сбрасывает таймер', () => {
  vi.useFakeTimers();
  const { result, rerender } = renderHook(({ v }) => useDebouncedValue(v, 100), { initialProps: { v: 1 } });
  rerender({ v: 2 });
  act(() => vi.advanceTimersByTime(80));
  rerender({ v: 3 });
  act(() => vi.advanceTimersByTime(80));
  expect(result.current).toBe(1);
  act(() => vi.advanceTimersByTime(20));
  expect(result.current).toBe(3);
});
`,
  hints: ['State для отложенного значения + эффект с таймером на `[value, delay]`.', 'Cleanup эффекта очищает таймер — это и есть debounce.'],
});

export const usePrevious = exercise({
  id: 'use-previous',
  title: 'usePrevious',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// usePrevious(value) — значение из ПРЕДЫДУЩЕГО рендера (undefined на первом).
function usePrevious(value) {
  return undefined;
}
`,
  solution: `
import { useState } from 'react';

// Вариант без ref: храним пару «текущее/предыдущее» и обновляем её во время рендера,
// когда значение изменилось (официально допустимый паттерн «state из предыдущего рендера»)
function usePrevious(value) {
  const [state, setState] = useState({ current: value, previous: undefined });
  if (!Object.is(state.current, value)) {
    setState({ current: value, previous: state.current });
  }
  return Object.is(state.current, value) ? state.previous : state.current;
}
`,
  tests: `
it('undefined на первом рендере', () => {
  const { result } = renderHook(() => usePrevious(1));
  expect(result.current).toBeUndefined();
});
it('предыдущее значение', () => {
  const { result, rerender } = renderHook(({ v }) => usePrevious(v), { initialProps: { v: 'a' } });
  rerender({ v: 'b' });
  expect(result.current).toBe('a');
  rerender({ v: 'c' });
  expect(result.current).toBe('b');
});
it('ре-рендер с тем же значением не сдвигает историю', () => {
  const { result, rerender } = renderHook(({ v }) => usePrevious(v), { initialProps: { v: 'a' } });
  rerender({ v: 'b' });
  rerender({ v: 'b' });
  expect(result.current).toBe('a');
});
`,
  hints: [
    'Классический вариант — ref, обновляемый в эффекте. Но он «сдвигает» историю на любом ре-рендере, даже без изменения значения.',
    'Надёжнее хранить пару `{ current, previous }` в state и обновлять её прямо в рендере, когда `value` изменилось (React разрешает setState во время рендера своего же компонента).',
  ],
});

export const useLocalStorage = exercise({
  id: 'use-local-storage',
  title: 'useLocalStorage',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useState } from 'react';

// useLocalStorage(key, initial) → [value, setValue] как у useState, но:
// - начальное значение читается из localStorage (JSON), если там есть
// - каждое изменение сохраняется в localStorage
// - setValue принимает и функцию
// - битый JSON в хранилище не роняет компонент — используется initial
// - изменения из другой вкладки (событие 'storage' с этим key) подхватываются
function useLocalStorage(key, initial) {
  return useState(initial);
}
`,
  solution: `
import { useCallback, useEffect, useState } from 'react';

function read(key, initial) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? initial : JSON.parse(raw);
  } catch {
    return initial;
  }
}

function useLocalStorage(key, initial) {
  const [value, setValue] = useState(() => read(key, initial));

  const set = useCallback(
    (update) => {
      setValue((prev) => {
        const next = typeof update === 'function' ? update(prev) : update;
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // хранилище недоступно или переполнено — state всё равно обновится
        }
        return next;
      });
    },
    [key],
  );

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === key) setValue(e.newValue === null ? initial : read(key, initial));
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, initial]);

  return [value, set];
}
`,
  tests: `
beforeEach(() => localStorage.clear());

it('читает сохранённое значение', () => {
  localStorage.setItem('theme', JSON.stringify('dark'));
  const { result } = renderHook(() => useLocalStorage('theme', 'light'));
  expect(result.current[0]).toBe('dark');
});
it('сохраняет изменения, в том числе функциональные', () => {
  const { result } = renderHook(() => useLocalStorage('count', 0));
  act(() => result.current[1](5));
  act(() => result.current[1]((c) => c + 1));
  expect(result.current[0]).toBe(6);
  expect(JSON.parse(localStorage.getItem('count'))).toBe(6);
});
it('битый JSON не роняет', () => {
  localStorage.setItem('broken', '{не json');
  const { result } = renderHook(() => useLocalStorage('broken', 'ok'));
  expect(result.current[0]).toBe('ok');
});
it('синхронизация между вкладками', () => {
  const { result } = renderHook(() => useLocalStorage('lang', 'ru'));
  act(() => {
    localStorage.setItem('lang', JSON.stringify('en'));
    window.dispatchEvent(new StorageEvent('storage', { key: 'lang', newValue: JSON.stringify('en') }));
  });
  expect(result.current[0]).toBe('en');
});
`,
  hints: [
    'Ленивая инициализация: `useState(() => прочитать из localStorage)` — чтение один раз.',
    'Сохраняй внутри функционального обновления, чтобы корректно работал `setValue(prev => …)`.',
    'Всё обращение к localStorage — в try/catch. Для синхронизации подпишись на событие `storage` у window.',
  ],
});
