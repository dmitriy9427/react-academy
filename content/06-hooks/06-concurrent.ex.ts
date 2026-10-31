import { exercise, playground, quiz } from '../../src/data/types';

export const transitionDemo = playground({
  id: 'transition-demo',
  env: 'react',
  title: 'useTransition: поле ввода не тормозит',
  code: `
import { memo, useState, useTransition } from 'react';

// искусственно медленный список: каждый элемент «рендерится» 0.3 мс
const SlowList = memo(function SlowList({ query }) {
  const items = [];
  for (let i = 0; i < 400; i++) {
    const start = performance.now();
    while (performance.now() - start < 0.3) {}
    items.push(<li key={i}>{query} — результат {i}</li>);
  }
  return <ul style={{ maxHeight: 160, overflow: 'auto' }}>{items}</ul>;
});

export default function App() {
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [useT, setUseT] = useState(true);
  const [isPending, startTransition] = useTransition();

  function onChange(e) {
    setText(e.target.value); // срочно: поле ввода
    if (useT) startTransition(() => setQuery(e.target.value)); // можно отложить
    else setQuery(e.target.value);
  }

  return (
    <div>
      <label>
        <input type="checkbox" checked={useT} onChange={(e) => setUseT(e.target.checked)} /> использовать transition
      </label>
      <div>
        <input value={text} onChange={onChange} placeholder="печатай быстро" />
        {isPending && <span> обновляю…</span>}
      </div>
      <SlowList query={query} />
    </div>
  );
}
`,
});

export const transitionQuiz = quiz({
  id: 'transition-vs-deferred',
  question: 'Чем `useDeferredValue(value)` отличается от `useTransition`?',
  options: [
    {
      text: 'useTransition оборачивает **обновление** (вызов set), а useDeferredValue — **значение**, которое пришло извне (например, prop), и возвращает его «отстающую» версию',
      correct: true,
      explain: 'Если у тебя есть доступ к set — useTransition. Если значение пришло сверху и ты не контролируешь его обновление — useDeferredValue. Оба помечают работу как низкоприоритетную и прерываемую.',
    },
    { text: 'Это одно и то же', explain: 'Механизм тот же (низкий приоритет), но точки применения разные.' },
    { text: 'useDeferredValue — это debounce', explain: 'Нет фиксированной задержки: отложенный рендер начинается сразу и прерывается, если пришло новое срочное обновление.' },
  ],
});

export const onlineStatus = exercise({
  id: 'online-status',
  title: 'useSyncExternalStore: подписка на внешний стор',
  env: 'react',
  level: 'S',
  starter: `
import { useSyncExternalStore } from 'react';

// Мини-стор вне React. Допиши хук useStore(selector),
// который подписывается на store и возвращает selector(state).
// Компонент должен перерендериваться ТОЛЬКО когда изменилась выбранная часть.
function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    getState: () => state,
    setState: (patch) => {
      state = { ...state, ...patch };
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore({ count: 0, user: 'Анна' });

function useStore(selector) {
  return selector(store.getState());
}
`,
  solution: `
import { useSyncExternalStore } from 'react';

function createStore(initial) {
  let state = initial;
  const listeners = new Set();
  return {
    getState: () => state,
    setState: (patch) => {
      state = { ...state, ...patch };
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

const store = createStore({ count: 0, user: 'Анна' });

function useStore(selector) {
  // getSnapshot возвращает выбранную часть: если она не изменилась (Object.is) — ре-рендера нет
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()));
}
`,
  tests: `
let userRenders = 0;
function UserName() {
  userRenders++;
  return <p>{useStore((s) => s.user)}</p>;
}
function Count() {
  return <output>{useStore((s) => s.count)}</output>;
}

it('обновляется при изменении стора', () => {
  store.setState({ count: 0 });
  render(<Count />);
  act(() => store.setState({ count: 5 }));
  expect(document.querySelector('output').textContent).toBe('5');
});
it('не перерендеривает тех, чья часть не изменилась', () => {
  render(<UserName />);
  userRenders = 0;
  act(() => store.setState({ count: 42 }));
  expect(userRenders).toBe(0);
  act(() => store.setState({ user: 'Борис' }));
  expect(screen.getByText('Борис')).toBeTruthy();
});
it('отписывается при размонтировании', () => {
  const sub = vi.spyOn(store, 'subscribe');
  try {
    const { unmount } = render(<Count />);
    expect(sub).toHaveBeenCalled();
    unmount();
  } finally {
    sub.mockRestore();
  }
});
`,
  hints: [
    '`useSyncExternalStore(subscribe, getSnapshot)`: React сам подпишется и отпишется.',
    'getSnapshot должен возвращать **выбранную часть** — тогда React сравнит её через Object.is и пропустит лишние рендеры.',
    'Внимание: селектор не должен создавать новые объекты (`s => ({ a: s.a })`) — иначе снимок «всегда новый» и будет бесконечный цикл.',
  ],
});
