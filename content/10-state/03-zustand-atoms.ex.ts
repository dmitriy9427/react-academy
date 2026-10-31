import { exercise, quiz } from '../../src/data/types';

export const miniZustand = exercise({
  id: 'mini-zustand',
  title: 'Zustand за 40 строк',
  env: 'react',
  level: 'S+',
  starter: `
import { useRef, useSyncExternalStore } from 'react';

// const useStore = create((set, get) => ({ count: 0, inc: () => set((s) => ({ count: s.count + 1 })) }))
// API стора (и свойства хука): getState(), setState(partial | (state) => partial, replace?), subscribe(listener)
// - setState сливает partial в state (поверхностно); replace = true — заменяет целиком
// - если новый state === старый (Object.is) — слушатели не вызываются
// - listener(state, prevState)
// useStore(selector = (s) => s) — компонент перерисуется, только если изменился результат селектора
//
// useShallow(selector) — для селекторов, возвращающих новый объект или массив:
// возвращает селектор, который отдаёт ПРЕЖНИЙ результат, если новый поверхностно равен ему
function create(initializer) {
  let state;
  const setState = (partial) => {
    state = { ...state, ...partial };
  };
  const getState = () => state;
  state = initializer(setState, getState);
  const useStore = (selector = (s) => s) => selector(state);
  return Object.assign(useStore, { getState, setState, subscribe: () => () => {} });
}

function useShallow(selector) {
  return selector;
}
`,
  solution: `
import { useRef, useSyncExternalStore } from 'react';

function create(initializer) {
  let state;
  const listeners = new Set();

  const setState = (partial, replace = false) => {
    const next = typeof partial === 'function' ? partial(state) : partial;
    if (Object.is(next, state)) return;
    const prev = state;
    state = replace || typeof next !== 'object' || next === null ? next : { ...state, ...next };
    listeners.forEach((listener) => listener(state, prev));
  };
  const getState = () => state;
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  const api = { getState, setState, subscribe };
  state = initializer(setState, getState, api);
  const initial = state;

  // getSnapshot обязан возвращать одно и то же, пока стор не изменился — иначе бесконечный цикл
  const useStore = (selector = (s) => s) =>
    useSyncExternalStore(subscribe, () => selector(getState()), () => selector(initial));

  return Object.assign(useStore, api);
}

function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const keys = Object.keys(a);
  if (keys.length !== Object.keys(b).length) return false;
  return keys.every((key) => Object.hasOwn(b, key) && Object.is(a[key], b[key]));
}

function useShallow(selector) {
  const prev = useRef(undefined);
  return (state) => {
    const next = selector(state);
    return shallowEqual(prev.current, next) ? prev.current : (prev.current = next);
  };
}
`,
  tests: `
const makeStore = () =>
  create((set, get) => ({
    count: 0,
    user: 'Анна',
    inc: () => set((s) => ({ count: s.count + 1 })),
    rename: (user) => set({ user }),
    double: () => set({ count: get().count * 2 }),
  }));

it('vanilla API: getState, setState, слияние', () => {
  const store = makeStore();
  store.getState().inc();
  store.getState().inc();
  store.getState().double();
  expect(store.getState().count).toBe(4);
  expect(store.getState().user).toBe('Анна');
  store.setState({ count: 0 }, true);
  expect(store.getState()).toEqual({ count: 0 });
});
it('subscribe получает state и prevState; тот же объект — без уведомления', () => {
  const store = makeStore();
  const listener = vi.fn();
  const unsub = store.subscribe(listener);
  const before = store.getState();
  store.getState().inc();
  expect(listener).toHaveBeenCalledWith(store.getState(), before);
  store.setState((s) => s);
  expect(listener).toHaveBeenCalledTimes(1);
  unsub();
  store.getState().inc();
  expect(listener).toHaveBeenCalledTimes(1);
});
it('компонент перерисовывается только от своего куска', async () => {
  const useStore = makeStore();
  let counterRenders = 0;
  let nameRenders = 0;
  function Counter() {
    const count = useStore((s) => s.count);
    const inc = useStore((s) => s.inc);
    counterRenders++;
    return <button onClick={inc}>Счёт: {count}</button>;
  }
  function Name() {
    const user = useStore((s) => s.user);
    nameRenders++;
    return <p>{user}</p>;
  }
  render(<><Counter /><Name /></>);
  await userEvent.setup().click(screen.getByRole('button'));
  expect(screen.getByRole('button')).toHaveTextContent('Счёт: 1');
  expect(counterRenders).toBe(2);
  expect(nameRenders).toBe(1);
  act(() => useStore.getState().rename('Борис'));
  expect(screen.getByText('Борис')).toBeInTheDocument();
  expect(counterRenders).toBe(2);
});
it('useShallow: объект из селектора без лишних рендеров и без цикла', () => {
  const useStore = makeStore();
  let renders = 0;
  function Summary() {
    const { count, user } = useStore(useShallow((s) => ({ count: s.count, user: s.user })));
    renders++;
    return <p>{user}: {count}</p>;
  }
  render(<Summary />);
  expect(screen.getByText('Анна: 0')).toBeInTheDocument();
  act(() => useStore.setState({ other: 1 }));
  expect(renders).toBe(1);
  act(() => useStore.getState().inc());
  expect(screen.getByText('Анна: 1')).toBeInTheDocument();
  expect(renders).toBe(2);
});
`,
  hints: [
    'Стор — обычное замыкание: state, Set слушателей, setState/getState/subscribe. React он не нужен.',
    'Хук — одна строка: `useSyncExternalStore(subscribe, () => selector(getState()))`. React сам сравнит снимки через Object.is.',
    'useShallow хранит прошлый результат в useRef и возвращает его, если новый поверхностно равен: тогда снимок стабилен, и цикла нет.',
  ],
});

export const signals = exercise({
  id: 'mini-signals',
  title: 'Сигналы: автоматическое отслеживание зависимостей',
  level: 'S+',
  starter: `
// signal(v) → { value (геттер/сеттер), peek() }
// computed(fn) → { value } — ленивый и кэшированный: fn вызывается при чтении, и только если зависимости изменились
// effect(fn) → dispose; fn выполняется сразу и заново при изменении прочитанных сигналов
// - зависимости собираются автоматически при каждом запуске (условные ветки меняют набор)
// - запись того же значения (Object.is) никого не будит
// - peek() читает без подписки
// - «ромб» a → b, c → effect(b + c): одна запись в a — один запуск эффекта, без промежуточных значений
function signal(initial) {
  let value = initial;
  return {
    get value() {
      return value;
    },
    set value(next) {
      value = next;
    },
    peek: () => value,
  };
}

function computed(fn) {
  return {
    get value() {
      return fn();
    },
  };
}

function effect(fn) {
  fn();
  return () => {};
}
`,
  solution: `
let currentObserver = null;

function track(observers) {
  if (!currentObserver) return;
  observers.add(currentObserver);
  currentObserver.sources.add(observers);
}

function notify(observers) {
  const effects = new Set();
  for (const observer of [...observers]) observer.markDirty(effects);
  for (const e of effects) e.run();
}

// Отписаться от старых источников и выполнить fn, собирая новые
function runTracked(observer, fn) {
  for (const source of observer.sources) source.delete(observer);
  observer.sources.clear();
  const prev = currentObserver;
  currentObserver = observer;
  try {
    return fn();
  } finally {
    currentObserver = prev;
  }
}

function signal(initial) {
  let value = initial;
  const observers = new Set();
  return {
    get value() {
      track(observers);
      return value;
    },
    set value(next) {
      if (Object.is(next, value)) return;
      value = next;
      notify(observers);
    },
    peek: () => value,
  };
}

function computed(fn) {
  let value;
  let dirty = true;
  const observers = new Set();
  const self = {
    sources: new Set(),
    // push: только пометить «грязным» и передать пометку дальше; pull: пересчёт при чтении
    markDirty(effects) {
      if (dirty) return;
      dirty = true;
      for (const observer of [...observers]) observer.markDirty(effects);
    },
  };
  return {
    get value() {
      track(observers);
      if (dirty) {
        value = runTracked(self, fn);
        dirty = false;
      }
      return value;
    },
  };
}

function effect(fn) {
  let disposed = false;
  const self = {
    sources: new Set(),
    markDirty(effects) {
      effects.add(self);
    },
    run() {
      if (!disposed) runTracked(self, fn);
    },
  };
  self.run();
  return () => {
    disposed = true;
    for (const source of self.sources) source.delete(self);
    self.sources.clear();
  };
}
`,
  tests: `
it('signal и effect', () => {
  const count = signal(1);
  const seen = [];
  effect(() => seen.push(count.value));
  count.value = 2;
  count.value = 2;
  count.value = 3;
  expect(seen).toEqual([1, 2, 3]);
});
it('computed ленивый и кэшированный', () => {
  const a = signal(2);
  const fn = vi.fn(() => a.value * 10);
  const c = computed(fn);
  expect(fn).not.toHaveBeenCalled();
  expect(c.value).toBe(20);
  expect(c.value).toBe(20);
  expect(fn).toHaveBeenCalledTimes(1);
  a.value = 3;
  expect(fn).toHaveBeenCalledTimes(1);
  expect(c.value).toBe(30);
  expect(fn).toHaveBeenCalledTimes(2);
});
it('динамические зависимости', () => {
  const flag = signal(true);
  const a = signal('a');
  const b = signal('b');
  const run = vi.fn(() => (flag.value ? a.value : b.value));
  effect(run);
  flag.value = false;
  expect(run).toHaveBeenCalledTimes(2);
  a.value = 'a2';
  expect(run).toHaveBeenCalledTimes(2);
  b.value = 'b2';
  expect(run).toHaveBeenCalledTimes(3);
});
it('ромб без промежуточных значений', () => {
  const a = signal(1);
  const b = computed(() => a.value * 2);
  const c = computed(() => a.value * 3);
  const seen = [];
  effect(() => seen.push(b.value + c.value));
  a.value = 2;
  expect(seen).toEqual([5, 10]);
});
it('peek не подписывает, dispose останавливает', () => {
  const a = signal(1);
  const b = signal(1);
  const run = vi.fn(() => a.value + b.peek());
  const dispose = effect(run);
  b.value = 2;
  expect(run).toHaveBeenCalledTimes(1);
  a.value = 2;
  expect(run).toHaveBeenCalledTimes(2);
  dispose();
  a.value = 3;
  expect(run).toHaveBeenCalledTimes(2);
});
`,
  hints: [
    'Глобальная переменная `currentObserver`: эффект или computed ставит себя туда перед запуском fn. Геттер сигнала, увидев её, добавляет наблюдателя в свой Set.',
    'Перед каждым запуском наблюдатель отписывается от всех старых источников — так зависимости пересобираются и условные ветки работают.',
    'Ромб: запись в сигнал не запускает эффекты сразу. Сначала пометь всё «грязным» (computed передаёт пометку дальше), собери эффекты в Set, потом запусти каждый один раз. computed пересчитывается лениво, при чтении.',
  ],
});

export const atomsQuiz = quiz({
  id: 'atoms-vs-store',
  level: 'S',
  question: 'Чем атомы (Jotai, Recoil) отличаются от одного стора (Zustand, Redux)?',
  options: [
    {
      text: 'Состояние собирается снизу вверх из мелких атомов, производные атомы знают свои зависимости, и подписка точечная без селекторов',
      correct: true,
      explain: 'В сторе ты начинаешь с большого объекта и вырезаешь куски селекторами. С атомами начинаешь с кусков, а производные значения (`atom(get => get(a) + get(b))`) пересчитываются только при изменении своих зависимостей. Это та же модель зависимостей, что у сигналов.',
    },
    { text: 'Атомы хранят состояние в DOM', explain: 'Нет, в обычных объектах (у Jotai — в WeakMap внутри store/Provider).' },
    { text: 'Атомы работают только с серверными компонентами', explain: 'Это клиентское состояние.' },
  ],
});
