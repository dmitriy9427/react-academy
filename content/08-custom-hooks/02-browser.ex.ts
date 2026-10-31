import { exercise } from '../../src/data/types';

export const useEventListener = exercise({
  id: 'use-event-listener',
  title: 'useEventListener со свежим обработчиком',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useRef } from 'react';

// useEventListener(type, handler, target = window)
// - подписывается на событие и отписывается при размонтировании
// - НЕ переподписывается, когда handler меняется (новая стрелка на каждом рендере),
//   но всегда вызывает самый свежий handler
// - переподписывается при смене type или target
function useEventListener(type, handler, target = window) {
  useEffect(() => {
    target.addEventListener(type, handler);
  }, [type, handler, target]);
}
`,
  solution: `
import { useEffect, useLayoutEffect, useRef } from 'react';

function useEventListener(type, handler, target = window) {
  const handlerRef = useRef(handler);
  // обновляем до того, как событие сможет прийти (до отрисовки)
  useLayoutEffect(() => {
    handlerRef.current = handler;
  });

  useEffect(() => {
    if (!target) return;
    const listener = (event) => handlerRef.current(event);
    target.addEventListener(type, listener);
    return () => target.removeEventListener(type, listener);
  }, [type, target]);
}
`,
  tests: `
it('вызывает обработчик', () => {
  const handler = vi.fn();
  renderHook(() => useEventListener('keydown', handler));
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
  expect(handler).toHaveBeenCalledTimes(1);
});
it('всегда свежий обработчик без переподписки', () => {
  const add = vi.spyOn(window, 'addEventListener');
  try {
    const calls = [];
    const { rerender } = renderHook(({ n }) => useEventListener('resize', () => calls.push(n)), { initialProps: { n: 1 } });
    rerender({ n: 2 });
    rerender({ n: 3 });
    window.dispatchEvent(new Event('resize'));
    expect(calls).toEqual([3]);
    expect(add.mock.calls.filter(([t]) => t === 'resize')).toHaveLength(1);
  } finally {
    add.mockRestore();
  }
});
it('отписывается', () => {
  const handler = vi.fn();
  const { unmount } = renderHook(() => useEventListener('click', handler, document));
  unmount();
  document.dispatchEvent(new Event('click'));
  expect(handler).not.toHaveBeenCalled();
});
`,
  hints: [
    'Храни handler в ref и обновляй его на каждом рендере. В подписке вызывай `handlerRef.current(event)`.',
    'Тогда handler можно убрать из зависимостей эффекта — подписка зависит только от type и target.',
    'Не забудь cleanup с `removeEventListener` той же функции-обёртки.',
  ],
});

export const useClickOutside = exercise({
  id: 'use-click-outside',
  title: 'useOnClickOutside для выпадающего меню',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useRef, useState } from 'react';

// useOnClickOutside(ref, handler) — вызвать handler при pointerdown вне элемента ref.current
function useOnClickOutside(ref, handler) {}

// Меню: кнопка «Меню» открывает список (role="menu"); клик вне — закрывает, клик внутри — нет.
export default function Dropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOnClickOutside(ref, () => setOpen(false));
  return (
    <div>
      <div ref={ref}>
        <button onClick={() => setOpen((o) => !o)}>Меню</button>
        {open && (
          <ul role="menu">
            <li role="menuitem">Профиль</li>
            <li role="menuitem">Выйти</li>
          </ul>
        )}
      </div>
      <p>Снаружи</p>
    </div>
  );
}
`,
  solution: `
import { useEffect, useRef, useState } from 'react';

function useOnClickOutside(ref, handler) {
  const handlerRef = useRef(handler);
  useEffect(() => {
    handlerRef.current = handler;
  });
  useEffect(() => {
    const listener = (event) => {
      const el = ref.current;
      if (!el || el.contains(event.target)) return;
      handlerRef.current(event);
    };
    document.addEventListener('pointerdown', listener);
    return () => document.removeEventListener('pointerdown', listener);
  }, [ref]);
}

export default function Dropdown() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useOnClickOutside(ref, () => setOpen(false));
  return (
    <div>
      <div ref={ref}>
        <button onClick={() => setOpen((o) => !o)}>Меню</button>
        {open && (
          <ul role="menu">
            <li role="menuitem">Профиль</li>
            <li role="menuitem">Выйти</li>
          </ul>
        )}
      </div>
      <p>Снаружи</p>
    </div>
  );
}
`,
  tests: `
it('закрывается кликом снаружи', async () => {
  const user = userEvent.setup();
  render(<Dropdown />);
  await user.click(screen.getByRole('button', { name: 'Меню' }));
  expect(screen.getByRole('menu')).toBeTruthy();
  await user.click(screen.getByText('Снаружи'));
  expect(screen.queryByRole('menu')).toBeNull();
});
it('клик внутри не закрывает', async () => {
  const user = userEvent.setup();
  render(<Dropdown />);
  await user.click(screen.getByRole('button', { name: 'Меню' }));
  await user.click(screen.getByText('Профиль'));
  expect(screen.getByRole('menu')).toBeTruthy();
});
`,
  hints: [
    'Слушай `pointerdown` на document и проверяй `ref.current.contains(event.target)`.',
    'Почему pointerdown, а не click: так меню закроется до того, как сработает клик по чему-то снаружи.',
  ],
});

export const useMediaQuery = exercise({
  id: 'use-media-query',
  title: 'useMediaQuery на useSyncExternalStore',
  env: 'react',
  level: 'S',
  starter: `
import { useSyncExternalStore } from 'react';

// useMediaQuery(query) → boolean: совпадает ли медиазапрос, и обновляется при изменении.
// Используй window.matchMedia и событие 'change'.
function useMediaQuery(query) {
  return window.matchMedia(query).matches;
}
`,
  solution: `
import { useCallback, useSyncExternalStore } from 'react';

function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false, // на сервере matchMedia нет
  );
}
`,
  tests: `
// управляемая подделка matchMedia
function mockMatchMedia(initial) {
  let matches = initial;
  const listeners = new Set();
  const spy = vi.spyOn(window, 'matchMedia').mockImplementation((query) => ({
    media: query,
    get matches() {
      return matches;
    },
    addEventListener: (_, l) => listeners.add(l),
    removeEventListener: (_, l) => listeners.delete(l),
  }));
  return {
    set(value) {
      matches = value;
      listeners.forEach((l) => l());
    },
    listeners,
    restore: () => spy.mockRestore(),
  };
}

it('начальное значение', () => {
  const mm = mockMatchMedia(true);
  try {
    const { result } = renderHook(() => useMediaQuery('(max-width: 600px)'));
    expect(result.current).toBe(true);
  } finally {
    mm.restore();
  }
});
it('реагирует на изменение', () => {
  const mm = mockMatchMedia(false);
  try {
    const { result } = renderHook(() => useMediaQuery('(prefers-color-scheme: dark)'));
    expect(result.current).toBe(false);
    act(() => mm.set(true));
    expect(result.current).toBe(true);
  } finally {
    mm.restore();
  }
});
it('отписывается', () => {
  const mm = mockMatchMedia(false);
  try {
    const { unmount } = renderHook(() => useMediaQuery('(min-width: 1px)'));
    expect(mm.listeners.size).toBe(1);
    unmount();
    expect(mm.listeners.size).toBe(0);
  } finally {
    mm.restore();
  }
});
`,
  hints: [
    'Браузерный API — это внешний стор. `useSyncExternalStore(subscribe, getSnapshot)`.',
    'subscribe создаёт `matchMedia(query)` и подписывается на `change`; оберни его в `useCallback` по `query`, иначе React будет переподписываться на каждом рендере.',
    'getSnapshot возвращает `matchMedia(query).matches` — булево значение, оно стабильно.',
  ],
});

export const useInterval = exercise({
  id: 'use-interval',
  title: 'useInterval (декларативный)',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useRef } from 'react';

// useInterval(callback, delay):
// - delay === null — интервал на паузе
// - смена callback не перезапускает интервал, но вызывается свежий callback
// - смена delay перезапускает интервал с новой задержкой
function useInterval(callback, delay) {
  useEffect(() => {
    const id = setInterval(callback, delay);
    return () => clearInterval(id);
  }, [callback, delay]);
}
`,
  solution: `
import { useEffect, useLayoutEffect, useRef } from 'react';

function useInterval(callback, delay) {
  const saved = useRef(callback);
  useLayoutEffect(() => {
    saved.current = callback;
  });

  useEffect(() => {
    if (delay === null) return;
    const id = setInterval(() => saved.current(), delay);
    return () => clearInterval(id);
  }, [delay]);
}
`,
  tests: `
it('вызывает свежий callback, не перезапуская таймер', () => {
  vi.useFakeTimers();
  const seen = [];
  const { rerender } = renderHook(({ n }) => useInterval(() => seen.push(n), 1000), { initialProps: { n: 1 } });
  act(() => vi.advanceTimersByTime(600));
  rerender({ n: 2 });
  act(() => vi.advanceTimersByTime(400));
  // если бы интервал перезапустился при смене callback, через 1000 мс от старта вызова бы не было
  expect(seen).toEqual([2]);
});
it('null — пауза', () => {
  vi.useFakeTimers();
  const cb = vi.fn();
  const { rerender } = renderHook(({ d }) => useInterval(cb, d), { initialProps: { d: 100 } });
  act(() => vi.advanceTimersByTime(300));
  expect(cb).toHaveBeenCalledTimes(3);
  rerender({ d: null });
  act(() => vi.advanceTimersByTime(1000));
  expect(cb).toHaveBeenCalledTimes(3);
});
it('смена задержки', () => {
  vi.useFakeTimers();
  const cb = vi.fn();
  const { rerender } = renderHook(({ d }) => useInterval(cb, d), { initialProps: { d: 1000 } });
  rerender({ d: 100 });
  act(() => vi.advanceTimersByTime(250));
  expect(cb).toHaveBeenCalledTimes(2);
});
`,
  hints: [
    'Тот же приём «свежий обработчик через ref», что и в useEventListener.',
    'Эффект зависит только от delay; при `null` — просто не создавай интервал.',
  ],
});
