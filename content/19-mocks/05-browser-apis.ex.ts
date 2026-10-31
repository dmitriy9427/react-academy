import { exercise } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const matchMediaMock = exercise({
  id: 'match-media-mock',
  title: 'Управляемый мок matchMedia',
  level: 'M',
  starter: `
// createMatchMedia(width) → { matchMedia, setWidth }
//   matchMedia(query) — как window.matchMedia; поддержать '(min-width: Npx)' и '(max-width: Npx)'
//     → MediaQueryList: { media, matches, addEventListener('change', fn), removeEventListener('change', fn) }
//     matches — актуальное значение для текущей ширины (геттер)
//   setWidth(w) — меняет ширину; слушатели 'change' вызываются ТОЛЬКО у тех списков,
//     у которых matches изменился, с объектом события { matches, media }
//   неизвестный запрос → matches: false
function createMatchMedia(width) {
  return {
    matchMedia: (query) => ({ media: query, matches: false, addEventListener() {}, removeEventListener() {} }),
    setWidth(w) {
      width = w;
    },
  };
}
`,
  solution: `
function createMatchMedia(width) {
  const lists = [];

  const evaluate = (query) => {
    const match = /\\((min|max)-width:\\s*(\\d+)px\\)/.exec(query);
    if (!match) return false;
    const limit = Number(match[2]);
    return match[1] === 'min' ? width >= limit : width <= limit;
  };

  const matchMedia = (query) => {
    const listeners = new Set();
    const list = {
      media: query,
      get matches() {
        return evaluate(query);
      },
      addEventListener: (type, fn) => type === 'change' && listeners.add(fn),
      removeEventListener: (type, fn) => listeners.delete(fn),
      _last: evaluate(query),
      _listeners: listeners,
    };
    lists.push(list);
    return list;
  };

  return {
    matchMedia,
    setWidth(next) {
      width = next;
      for (const list of lists) {
        const now = evaluate(list.media);
        if (now === list._last) continue;
        list._last = now;
        for (const fn of list._listeners) fn({ matches: now, media: list.media });
      }
    },
  };
}
`,
  tests: `
it('min-width и max-width', () => {
  const { matchMedia } = createMatchMedia(1024);
  expect(matchMedia('(min-width: 768px)').matches).toBe(true);
  expect(matchMedia('(max-width: 768px)').matches).toBe(false);
  expect(matchMedia('(max-width: 1024px)').matches).toBe(true);
  expect(matchMedia('(prefers-color-scheme: dark)').matches).toBe(false);
  expect(matchMedia('(min-width: 768px)').media).toBe('(min-width: 768px)');
});
it('matches актуален после setWidth', () => {
  const mm = createMatchMedia(500);
  const list = mm.matchMedia('(min-width: 768px)');
  expect(list.matches).toBe(false);
  mm.setWidth(900);
  expect(list.matches).toBe(true);
});
it('change — только при смене состояния', () => {
  const mm = createMatchMedia(500);
  const list = mm.matchMedia('(min-width: 768px)');
  const other = mm.matchMedia('(max-width: 2000px)');
  const fn = vi.fn();
  const otherFn = vi.fn();
  list.addEventListener('change', fn);
  other.addEventListener('change', otherFn);
  mm.setWidth(600);
  expect(fn).not.toHaveBeenCalled();
  mm.setWidth(800);
  expect(fn).toHaveBeenCalledWith({ matches: true, media: '(min-width: 768px)' });
  mm.setWidth(300);
  expect(fn).toHaveBeenCalledTimes(2);
  expect(fn).toHaveBeenLastCalledWith({ matches: false, media: '(min-width: 768px)' });
  expect(otherFn).not.toHaveBeenCalled();
});
it('removeEventListener', () => {
  const mm = createMatchMedia(500);
  const list = mm.matchMedia('(min-width: 768px)');
  const fn = vi.fn();
  list.addEventListener('change', fn);
  list.removeEventListener('change', fn);
  mm.setWidth(1000);
  expect(fn).not.toHaveBeenCalled();
});
`,
  hints: [
    'Разбор запроса — регуляркой `/\\((min|max)-width:\\s*(\\d+)px\\)/`.',
    'matches — геттер, вычисляющий значение для текущей ширины.',
    'Каждый список помнит последнее значение; setWidth проходит по всем спискам и уведомляет только изменившиеся.',
  ],
});

export const intersectionMock = exercise({
  id: 'intersection-observer-mock',
  title: 'Мок IntersectionObserver с ручным управлением',
  level: 'S',
  starter: `
// В happy-dom и jsdom нет IntersectionObserver. Напиши подделку, которой управляет тест.
// class MockIntersectionObserver {
//   constructor(callback, options)
//   observe(el), unobserve(el), disconnect()
//   static instances — все созданные наблюдатели (для проверок)
//   static enter(el) / static leave(el) — для каждого наблюдателя, следящего за el,
//     вызвать callback([{ target: el, isIntersecting, intersectionRatio: 1 | 0 }], observer)
//   static reset() — забыть все экземпляры
// }
class MockIntersectionObserver {
  constructor(callback) {
    this.callback = callback;
  }
  observe() {}
  unobserve() {}
  disconnect() {}
}
`,
  solution: `
class MockIntersectionObserver {
  static instances = [];

  constructor(callback, options = {}) {
    this.callback = callback;
    this.options = options;
    this.targets = new Set();
    MockIntersectionObserver.instances.push(this);
  }
  observe(el) {
    this.targets.add(el);
  }
  unobserve(el) {
    this.targets.delete(el);
  }
  disconnect() {
    this.targets.clear();
  }

  static #emit(el, isIntersecting) {
    for (const observer of MockIntersectionObserver.instances) {
      if (!observer.targets.has(el)) continue;
      observer.callback([{ target: el, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }], observer);
    }
  }
  static enter(el) {
    MockIntersectionObserver.#emit(el, true);
  }
  static leave(el) {
    MockIntersectionObserver.#emit(el, false);
  }
  static reset() {
    MockIntersectionObserver.instances = [];
  }
}
`,
  tests: `
beforeEach(() => MockIntersectionObserver.reset?.());

it('регистрирует экземпляры и опции', () => {
  const io = new MockIntersectionObserver(() => {}, { rootMargin: '100px' });
  expect(MockIntersectionObserver.instances).toEqual([io]);
  expect(io.options).toEqual({ rootMargin: '100px' });
});
it('enter/leave вызывают колбэк с записью и наблюдателем', () => {
  const cb = vi.fn();
  const io = new MockIntersectionObserver(cb);
  const el = { id: 'img' };
  io.observe(el);
  MockIntersectionObserver.enter(el);
  expect(cb).toHaveBeenCalledWith([{ target: el, isIntersecting: true, intersectionRatio: 1 }], io);
  MockIntersectionObserver.leave(el);
  expect(cb).toHaveBeenLastCalledWith([{ target: el, isIntersecting: false, intersectionRatio: 0 }], io);
});
it('только наблюдатели этого элемента', () => {
  const a = vi.fn();
  const b = vi.fn();
  const el1 = {};
  const el2 = {};
  new MockIntersectionObserver(a).observe(el1);
  new MockIntersectionObserver(b).observe(el2);
  MockIntersectionObserver.enter(el1);
  expect(a).toHaveBeenCalledTimes(1);
  expect(b).not.toHaveBeenCalled();
});
it('unobserve и disconnect', () => {
  const cb = vi.fn();
  const io = new MockIntersectionObserver(cb);
  const el1 = {};
  const el2 = {};
  io.observe(el1);
  io.observe(el2);
  io.unobserve(el1);
  MockIntersectionObserver.enter(el1);
  expect(cb).not.toHaveBeenCalled();
  io.disconnect();
  MockIntersectionObserver.enter(el2);
  expect(cb).not.toHaveBeenCalled();
});
it('reset забывает экземпляры', () => {
  new MockIntersectionObserver(() => {});
  MockIntersectionObserver.reset();
  expect(MockIntersectionObserver.instances).toEqual([]);
});
`,
  hints: [
    'Статическое поле `static instances = []`, конструктор добавляет this.',
    'Каждый экземпляр хранит Set наблюдаемых элементов.',
    'enter/leave проходят по instances и вызывают callback только у тех, чей Set содержит элемент.',
  ],
});

export const onlineBadgeTests = exercise({
  id: 'online-badge-tests',
  title: 'Тест компонента на navigator.onLine',
  env: 'react',
  level: 'S',
  starter: `
// <OnlineBadge /> показывает «Онлайн» или «Офлайн» по navigator.onLine
// и обновляется по событиям window 'online' / 'offline'; при размонтировании отписывается.
// Напиши тест. Состояние сети подменяй шпионом на геттер:
//   vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
// События — act(() => window.dispatchEvent(new Event('offline'))).
// Не забудь вернуть всё как было (mockRestore).
async function testOnlineBadge(OnlineBadge) {
  render(<OnlineBadge />);
  expect(screen.getByText('Онлайн')).toBeInTheDocument();
}
`,
  solution: `
async function testOnlineBadge(OnlineBadge) {
  const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
  const remove = vi.spyOn(window, 'removeEventListener');
  try {
    const { unmount } = render(<OnlineBadge />);
    // начальное значение берётся из navigator.onLine
    expect(screen.getByText('Офлайн')).toBeInTheDocument();

    online.mockReturnValue(true);
    act(() => window.dispatchEvent(new Event('online')));
    expect(screen.getByText('Онлайн')).toBeInTheDocument();

    online.mockReturnValue(false);
    act(() => window.dispatchEvent(new Event('offline')));
    expect(screen.getByText('Офлайн')).toBeInTheDocument();

    unmount();
    const removed = remove.mock.calls.map(([type]) => type);
    expect(removed).toEqual(expect.arrayContaining(['online', 'offline']));
  } finally {
    online.mockRestore();
    remove.mockRestore();
  }
}
`,
  tests: mutationTests({
    react: true,
    fn: 'testOnlineBadge',
    setup: `
const { useEffect, useState, useSyncExternalStore } = require('react');

const makeBadge = (bug = '') =>
  function OnlineBadge() {
    const [online, setOnline] = useState(() => (bug === 'always-online' ? true : navigator.onLine));
    useEffect(() => {
      if (bug === 'no-events') return;
      const update = () => setOnline(navigator.onLine);
      window.addEventListener('online', update);
      if (bug !== 'only-online') window.addEventListener('offline', update);
      return () => {
        if (bug === 'no-cleanup') return;
        window.removeEventListener('online', update);
        window.removeEventListener('offline', update);
      };
    }, []);
    return <span>{(bug === 'inverted' ? !online : online) ? 'Онлайн' : 'Офлайн'}</span>;
  };

const subscribe = (cb) => {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
};
function StoreBadge() {
  const online = useSyncExternalStore(subscribe, () => navigator.onLine);
  return <strong>{online ? 'Онлайн' : 'Офлайн'}</strong>;
}
`,
    correct: [
      { name: 'useState и useEffect', impl: 'makeBadge()' },
      { name: 'useSyncExternalStore', impl: 'StoreBadge' },
    ],
    mutants: [
      { name: 'всегда начинает с онлайн', impl: "makeBadge('always-online')" },
      { name: 'не слушает события', impl: "makeBadge('no-events')" },
      { name: 'слушает только online', impl: "makeBadge('only-online')" },
      { name: 'перепутаны подписи', impl: "makeBadge('inverted')" },
      { name: 'не отписывается', impl: "makeBadge('no-cleanup')" },
    ],
  }),
  hints: [
    'Начни с офлайна: `vi.spyOn(navigator, "onLine", "get").mockReturnValue(false)` — так ловится «всегда начинает с онлайн».',
    'Поменяй значение шпиона и отправь событие в `act(...)`. Проверь оба события: online и offline.',
    'Отписку проверь шпионом на `window.removeEventListener` после `unmount()`.',
  ],
});
