import { exercise, quiz } from '../../src/data/types';

export const createStoreEx = exercise({
  id: 'mini-create-store',
  title: 'createStore своими руками',
  level: 'S',
  starter: `
// createStore(reducer, preloadedState?, enhancer?) → { getState, dispatch, subscribe }
// - при создании — dispatch({ type: '@@redux/INIT' }), чтобы редьюсеры заполнили начальный state
// - dispatch(action): action — объект с полем type, иначе Error; возвращает action
// - dispatch внутри редьюсера → Error (редьюсер должен быть чистым)
// - subscribe(listener) → unsubscribe; слушатели вызываются после каждого dispatch
// - подписка/отписка во время рассылки влияет только на СЛЕДУЮЩИЙ dispatch
// - enhancer: если передан — return enhancer(createStore)(reducer, preloadedState)
function createStore(reducer, preloadedState, enhancer) {
  let state = preloadedState;
  const listeners = [];
  return {
    getState: () => state,
    dispatch(action) {
      state = reducer(state, action);
      listeners.forEach((l) => l());
      return action;
    },
    subscribe(listener) {
      listeners.push(listener);
      return () => {};
    },
  };
}
`,
  solution: `
function createStore(reducer, preloadedState, enhancer) {
  if (enhancer) return enhancer(createStore)(reducer, preloadedState);

  let state = preloadedState;
  // Неизменяемый массив: рассылка идёт по снимку, подписки во время неё не мешают
  let listeners = [];
  let isDispatching = false;

  function getState() {
    return state;
  }

  function dispatch(action) {
    if (typeof action !== 'object' || action === null || typeof action.type !== 'string') {
      throw new Error('Действие должно быть объектом с полем type');
    }
    if (isDispatching) throw new Error('Редьюсер не может вызывать dispatch');
    try {
      isDispatching = true;
      state = reducer(state, action);
    } finally {
      isDispatching = false;
    }
    const snapshot = listeners;
    for (const listener of snapshot) listener();
    return action;
  }

  function subscribe(listener) {
    listeners = [...listeners, listener];
    let active = true;
    return () => {
      if (!active) return;
      active = false;
      listeners = listeners.filter((l) => l !== listener);
    };
  }

  dispatch({ type: '@@redux/INIT' });
  return { getState, dispatch, subscribe };
}
`,
  tests: `
const counter = (state = 0, action) => (action.type === 'inc' ? state + 1 : state);

it('начальный state от редьюсера', () => {
  expect(createStore(counter).getState()).toBe(0);
  expect(createStore(counter, 10).getState()).toBe(10);
});
it('dispatch меняет state и возвращает action', () => {
  const store = createStore(counter);
  const action = { type: 'inc' };
  expect(store.dispatch(action)).toBe(action);
  expect(store.getState()).toBe(1);
});
it('проверка действия', () => {
  const store = createStore(counter);
  expect(() => store.dispatch('inc')).toThrow();
  expect(() => store.dispatch({})).toThrow();
});
it('подписка и отписка', () => {
  const store = createStore(counter);
  const listener = vi.fn();
  const unsubscribe = store.subscribe(listener);
  store.dispatch({ type: 'inc' });
  unsubscribe();
  store.dispatch({ type: 'inc' });
  expect(listener).toHaveBeenCalledTimes(1);
});
it('подписка во время рассылки — со следующего dispatch', () => {
  const store = createStore(counter);
  const late = vi.fn();
  const b = vi.fn();
  let unsubB;
  store.subscribe(() => {
    store.subscribe(late);
    unsubB();
  });
  unsubB = store.subscribe(b);
  store.dispatch({ type: 'inc' });
  expect(late).not.toHaveBeenCalled();
  expect(b).toHaveBeenCalledTimes(1);
  store.dispatch({ type: 'inc' });
  expect(late).toHaveBeenCalledTimes(1);
  expect(b).toHaveBeenCalledTimes(1);
});
it('dispatch внутри редьюсера запрещён', () => {
  let store;
  const evil = (state = 0, action) => {
    if (action.type === 'evil') store.dispatch({ type: 'inc' });
    return state;
  };
  store = createStore(evil);
  expect(() => store.dispatch({ type: 'evil' })).toThrow();
  // стор не завис в состоянии «идёт dispatch»
  expect(() => store.dispatch({ type: 'inc' })).not.toThrow();
});
it('enhancer получает createStore', () => {
  const enhancer = (next) => (reducer, preloaded) => {
    const store = next(reducer, preloaded);
    return { ...store, enhanced: true };
  };
  const store = createStore(counter, 5, enhancer);
  expect(store.enhanced).toBe(true);
  expect(store.getState()).toBe(5);
});
`,
  hints: [
    'В конце createStore вызови `dispatch({ type: "@@redux/INIT" })` — тогда `state = 0` по умолчанию в редьюсере заполнит начальное значение.',
    'Флаг `isDispatching` ставь в try/finally: если редьюсер упадёт, стор не должен остаться заблокированным.',
    'Снимок слушателей без копирования на каждом dispatch: храни массив неизменяемым и в subscribe/unsubscribe создавай новый.',
  ],
});

export const combine = exercise({
  id: 'mini-combine-reducers',
  title: 'combineReducers и неизменность ссылок',
  level: 'M',
  starter: `
// combineReducers({ a: reducerA, b: reducerB }) → редьюсер для { a, b }
// - каждый кусок state обрабатывает свой редьюсер
// - если ни один кусок не изменился (===) — вернуть ТОТ ЖЕ объект state
// - редьюсер вернул undefined → Error с именем ключа
function combineReducers(reducers) {
  return (state = {}, action) => {
    const next = {};
    for (const key in reducers) next[key] = reducers[key](state[key], action);
    return next;
  };
}
`,
  solution: `
function combineReducers(reducers) {
  const keys = Object.keys(reducers);
  return (state = {}, action) => {
    let changed = false;
    const next = {};
    for (const key of keys) {
      const prev = state[key];
      const value = reducers[key](prev, action);
      if (value === undefined) throw new Error(\`Редьюсер «\${key}» вернул undefined\`);
      next[key] = value;
      changed = changed || value !== prev;
    }
    // ключи, которых нет в reducers, тоже считаются изменением формы
    changed = changed || Object.keys(state).length !== keys.length;
    return changed ? next : state;
  };
}
`,
  tests: `
const todos = (state = [], action) => (action.type === 'add' ? [...state, action.text] : state);
const filter = (state = 'all', action) => (action.type === 'filter' ? action.value : state);

it('собирает state из кусков', () => {
  const root = combineReducers({ todos, filter });
  const s = root(undefined, { type: '@@INIT' });
  expect(s).toEqual({ todos: [], filter: 'all' });
  expect(root(s, { type: 'add', text: 'молоко' })).toEqual({ todos: ['молоко'], filter: 'all' });
});
it('неизменившийся кусок сохраняет ссылку', () => {
  const root = combineReducers({ todos, filter });
  const s1 = root(undefined, { type: '@@INIT' });
  const s2 = root(s1, { type: 'filter', value: 'done' });
  expect(s2).not.toBe(s1);
  expect(s2.todos).toBe(s1.todos);
});
it('ничего не изменилось — тот же объект', () => {
  const root = combineReducers({ todos, filter });
  const s1 = root(undefined, { type: '@@INIT' });
  expect(root(s1, { type: 'unknown' })).toBe(s1);
});
it('undefined из редьюсера — ошибка с именем ключа', () => {
  const broken = (state, action) => (action.type === 'boom' ? undefined : state ?? 0);
  const root = combineReducers({ broken });
  const s = root(undefined, { type: '@@INIT' });
  expect(() => root(s, { type: 'boom' })).toThrow(/broken/);
});
`,
  hints: [
    'Следи за флагом `changed`: стал ли хоть один кусок другим по ссылке.',
    'Если не изменилось ничего — верни исходный `state`. От этого зависят все `useSelector`: тот же объект — никто не проснётся.',
  ],
});

export const middleware = exercise({
  id: 'mini-apply-middleware',
  title: 'applyMiddleware и thunk',
  level: 'S+',
  starter: `
// Готовый createStore с поддержкой enhancer:
function createStore(reducer, preloadedState, enhancer) {
  if (enhancer) return enhancer(createStore)(reducer, preloadedState);
  let state = preloadedState;
  let listeners = [];
  const store = {
    getState: () => state,
    dispatch(action) {
      if (typeof action?.type !== 'string') throw new Error('Действие должно быть объектом с полем type');
      state = reducer(state, action);
      listeners.forEach((l) => l());
      return action;
    },
    subscribe(l) {
      listeners = [...listeners, l];
      return () => (listeners = listeners.filter((x) => x !== l));
    },
  };
  store.dispatch({ type: '@@redux/INIT' });
  return store;
}

// Middleware: ({ getState, dispatch }) => next => action => …
// applyMiddleware(...middlewares) — enhancer:
// - store.dispatch проходит через все middleware по порядку, последний next — исходный dispatch
// - dispatch, который получает middleware в api, тоже идёт через ВСЮ цепочку
// - вызвать dispatch во время сборки цепочки (в теле m(api)) → Error
// thunk: если action — функция, вызвать action(dispatch, getState) и вернуть результат
function applyMiddleware(...middlewares) {
  return (createStore) => (reducer, preloadedState) => createStore(reducer, preloadedState);
}

const thunk = (api) => (next) => (action) => next(action);
`,
  solution: `
function createStore(reducer, preloadedState, enhancer) {
  if (enhancer) return enhancer(createStore)(reducer, preloadedState);
  let state = preloadedState;
  let listeners = [];
  const store = {
    getState: () => state,
    dispatch(action) {
      if (typeof action?.type !== 'string') throw new Error('Действие должно быть объектом с полем type');
      state = reducer(state, action);
      listeners.forEach((l) => l());
      return action;
    },
    subscribe(l) {
      listeners = [...listeners, l];
      return () => (listeners = listeners.filter((x) => x !== l));
    },
  };
  store.dispatch({ type: '@@redux/INIT' });
  return store;
}

function applyMiddleware(...middlewares) {
  return (createStore) => (reducer, preloadedState) => {
    const store = createStore(reducer, preloadedState);
    let dispatch = () => {
      throw new Error('Нельзя вызывать dispatch, пока строится цепочка middleware');
    };
    // Замыкание на переменную dispatch: после сборки она указывает на всю цепочку
    const api = { getState: store.getState, dispatch: (action, ...rest) => dispatch(action, ...rest) };
    const chain = middlewares.map((m) => m(api));
    dispatch = chain.reduceRight((next, link) => link(next), store.dispatch);
    return { ...store, dispatch };
  };
}

const thunk = ({ dispatch, getState }) => (next) => (action) =>
  typeof action === 'function' ? action(dispatch, getState) : next(action);
`,
  tests: `
const counter = (state = 0, action) => (action.type === 'inc' ? state + (action.by ?? 1) : state);

it('порядок: луковица', () => {
  const log = [];
  const mw = (name) => () => (next) => (action) => {
    log.push(name + ' до');
    const result = next(action);
    log.push(name + ' после');
    return result;
  };
  const store = createStore(counter, undefined, applyMiddleware(mw('A'), mw('B')));
  store.dispatch({ type: 'inc' });
  expect(log).toEqual(['A до', 'B до', 'B после', 'A после']);
  expect(store.getState()).toBe(1);
});
it('thunk: функция получает dispatch и getState', async () => {
  const store = createStore(counter, undefined, applyMiddleware(thunk));
  const incAsync = (by) => async (dispatch, getState) => {
    await Promise.resolve();
    dispatch({ type: 'inc', by });
    return getState();
  };
  await expect(store.dispatch(incAsync(5))).resolves.toBe(5);
});
it('dispatch из middleware проходит всю цепочку', () => {
  const seen = [];
  const logger = () => (next) => (action) => {
    seen.push(typeof action === 'function' ? 'функция' : action.type);
    return next(action);
  };
  const store = createStore(counter, undefined, applyMiddleware(thunk, logger));
  store.dispatch((dispatch) => dispatch({ type: 'inc' }));
  expect(seen).toEqual(['inc']);
  expect(store.getState()).toBe(1);
});
it('getState в middleware — актуальный', () => {
  const states = [];
  const spy = ({ getState }) => (next) => (action) => {
    const result = next(action);
    states.push(getState());
    return result;
  };
  const store = createStore(counter, undefined, applyMiddleware(spy));
  store.dispatch({ type: 'inc' });
  store.dispatch({ type: 'inc' });
  expect(states).toEqual([1, 2]);
});
it('dispatch во время сборки цепочки — ошибка', () => {
  const eager = ({ dispatch }) => {
    dispatch({ type: 'inc' });
    return (next) => (action) => next(action);
  };
  expect(() => createStore(counter, undefined, applyMiddleware(eager))).toThrow();
});
`,
  hints: [
    'Цепочка собирается справа налево: `chain.reduceRight((next, link) => link(next), store.dispatch)`.',
    'В api клади не store.dispatch, а стрелку `(action) => dispatch(action)`, где dispatch — переменная, которую ты перезапишешь после сборки.',
    'До сборки переменная dispatch — функция, которая бросает ошибку.',
  ],
});

export const selectorQuiz = quiz({
  id: 'use-selector-filter',
  level: 'S',
  question: 'Компонент перерисовывается при любом действии в сторе, даже не связанном с todos. Почему?',
  code: `const done = useSelector((s) => s.todos.filter((t) => t.done));`,
  options: [
    {
      text: 'filter каждый раз возвращает новый массив, а useSelector сравнивает результат через ===',
      correct: true,
      explain: 'После каждого dispatch useSelector заново вызывает селектор и сравнивает ссылки. Новый массив означает «изменилось». Лечение: мемоизированный селектор `createSelector(s => s.todos, todos => todos.filter(...))` пересчитывает, только если изменился s.todos. Или `shallowEqual` вторым аргументом.',
    },
    { text: 'useSelector всегда перерисовывает на каждый dispatch', explain: 'Нет: он перерисовывает, только если результат селектора изменился по ===.' },
    { text: 'Нужно обернуть компонент в memo', explain: 'memo проверяет props, а перерисовку запускает подписка на стор.' },
  ],
});
