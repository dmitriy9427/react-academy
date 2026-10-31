import { exercise, quiz } from '../../src/data/types';

export const machine = exercise({
  id: 'mini-state-machine',
  title: 'Конечный автомат со стражами и контекстом',
  level: 'S',
  starter: `
// createMachine(config) → { initialState, transition(state, event) }
// config: { initial, context, states: { [имя]: { on: { [СОБЫТИЕ]: переход } } } }
// переход — строка-цель или { target?, guard?(context, event), actions?: [(context, event) => частичный context] }
// - нет перехода для события или guard вернул false → вернуть ТОТ ЖЕ state (changed: false)
// - actions по очереди сливают свои результаты в context (новый объект)
// - без target — остаёмся в том же состоянии, но context может измениться
// state: { value, context, changed }
// interpret(machine) → { getState(), send(event | 'ТИП'), subscribe(listener) → unsubscribe }
//   слушатели вызываются только при changed
function createMachine(config) {
  return {
    initialState: { value: config.initial, context: config.context, changed: false },
    transition(state, event) {
      const target = config.states[state.value].on[event.type];
      return { value: target, context: state.context, changed: true };
    },
  };
}

function interpret(machine) {
  let state = machine.initialState;
  return {
    getState: () => state,
    send(event) {
      state = machine.transition(state, event);
    },
    subscribe: () => () => {},
  };
}
`,
  solution: `
function createMachine(config) {
  const initialState = { value: config.initial, context: config.context, changed: false };

  function transition(state, event) {
    const raw = config.states[state.value]?.on?.[event.type];
    if (!raw) return { ...state, changed: false };
    const t = typeof raw === 'string' ? { target: raw } : raw;
    if (t.guard && !t.guard(state.context, event)) return { ...state, changed: false };
    let context = state.context;
    for (const action of t.actions ?? []) context = { ...context, ...action(context, event) };
    return { value: t.target ?? state.value, context, changed: true };
  }

  return { initialState, transition };
}

function interpret(machine) {
  let state = machine.initialState;
  const listeners = new Set();
  return {
    getState: () => state,
    send(event) {
      const e = typeof event === 'string' ? { type: event } : event;
      const next = machine.transition(state, e);
      if (!next.changed) return;
      state = next;
      listeners.forEach((l) => l(state));
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
`,
  tests: `
const fetchMachine = createMachine({
  initial: 'idle',
  context: { data: null, error: null, retries: 0 },
  states: {
    idle: { on: { FETCH: 'loading' } },
    loading: {
      on: {
        RESOLVE: { target: 'success', actions: [(ctx, e) => ({ data: e.data, error: null })] },
        REJECT: { target: 'failure', actions: [(ctx, e) => ({ error: e.error })] },
      },
    },
    success: { on: { FETCH: 'loading' } },
    failure: {
      on: {
        RETRY: {
          target: 'loading',
          guard: (ctx) => ctx.retries < 2,
          actions: [(ctx) => ({ retries: ctx.retries + 1 })],
        },
      },
    },
  },
});

it('переходы по событиям', () => {
  let s = fetchMachine.initialState;
  s = fetchMachine.transition(s, { type: 'FETCH' });
  expect(s.value).toBe('loading');
  s = fetchMachine.transition(s, { type: 'RESOLVE', data: [1, 2] });
  expect(s).toEqual({ value: 'success', context: { data: [1, 2], error: null, retries: 0 }, changed: true });
});
it('неподходящее событие игнорируется', () => {
  const s = fetchMachine.initialState;
  const next = fetchMachine.transition(s, { type: 'RESOLVE', data: 1 });
  expect(next.value).toBe('idle');
  expect(next.changed).toBe(false);
  expect(next.context).toBe(s.context);
});
it('guard ограничивает повторы', () => {
  const service = interpret(fetchMachine);
  service.send('FETCH');
  for (let i = 0; i < 5; i++) {
    service.send({ type: 'REJECT', error: 'сеть' });
    service.send('RETRY');
  }
  expect(service.getState().value).toBe('failure');
  expect(service.getState().context.retries).toBe(2);
});
it('context не мутируется', () => {
  const s0 = fetchMachine.transition(fetchMachine.initialState, { type: 'FETCH' });
  const ctx = s0.context;
  fetchMachine.transition(s0, { type: 'REJECT', error: 'x' });
  expect(ctx.error).toBe(null);
});
it('переход без target меняет только context', () => {
  const counter = createMachine({
    initial: 'active',
    context: { n: 0 },
    states: { active: { on: { INC: { actions: [(c) => ({ n: c.n + 1 })] } } } },
  });
  const s = counter.transition(counter.initialState, { type: 'INC' });
  expect(s).toEqual({ value: 'active', context: { n: 1 }, changed: true });
});
it('interpret уведомляет только об изменениях', () => {
  const service = interpret(fetchMachine);
  const listener = vi.fn();
  service.subscribe(listener);
  service.send('RESOLVE');
  expect(listener).not.toHaveBeenCalled();
  service.send('FETCH');
  expect(listener).toHaveBeenCalledWith(expect.objectContaining({ value: 'loading' }));
});
`,
  walkthrough: {
    steps: [
      { title: "Находим переход", text: "Смотрим в таблицу: текущее состояние → событие. Нет записи — событие игнорируется, state тот же.", code: `const raw = config.states[state.value]?.on?.[event.type];
if (!raw) return { ...state, changed: false };` },
      { title: "Одна форма для всех переходов", text: "Переход может быть строкой или объектом. Приводим строку к `{ target }` — дальше один путь кода.", code: `const t = typeof raw === 'string' ? { target: raw } : raw;` },
      { title: "Страж", text: "guard — условие перехода. Вернул false — переход не происходит, как будто его нет.", code: `if (t.guard && !t.guard(state.context, event)) return { ...state, changed: false };` },
      { title: "Actions обновляют context", text: "Каждое action возвращает часть context. Сливаем по очереди в **новый** объект — старый context не трогаем.", code: `let context = state.context;
for (const action of t.actions ?? []) context = { ...context, ...action(context, event) };` },
      { title: "Интерпретатор", text: "Сам автомат — чистая функция. Интерпретатор хранит текущее состояние, принимает события и будит слушателей только при реальном переходе.", code: `const next = machine.transition(state, e);
if (!next.changed) return;
state = next;
listeners.forEach((l) => l(state));` },
    ],
    mistakes: [
      "Мутировать `state.context` в actions — ломается сравнение и история состояний.",
      "Бросать ошибку на неизвестное событие — автомат должен его спокойно игнорировать: в этом его защита от двойных кликов.",
    ],
  },
  hints: [
    'Переход-строку приведи к объекту `{ target }` — дальше один путь кода.',
    'Нет перехода или guard вернул false → `{ ...state, changed: false }`: value и context прежние.',
    'Context: `for (const action of actions) context = { ...context, ...action(context, event) }`.',
  ],
});

export const urlState = exercise({
  id: 'use-search-param',
  title: 'Состояние в URL: useSearchParam',
  env: 'react',
  level: 'S',
  starter: `
import { useCallback, useState, useSyncExternalStore } from 'react';

// const [q, setQ] = useSearchParam('q', '')
// - значение читается из location.search; если параметра нет — defaultValue
// - setQ(v) → history.pushState с новым URL; остальные параметры сохраняются;
//   v === defaultValue → параметр удаляется из URL
// - кнопка «назад» (событие popstate) обновляет значение
// - все компоненты с одним параметром синхронны (pushState не вызывает popstate — нужно своё уведомление)
function useSearchParam(name, defaultValue) {
  const [value, setValue] = useState(defaultValue);
  return [value, setValue];
}
`,
  solution: `
import { useCallback, useState, useSyncExternalStore } from 'react';

const URL_EVENT = 'searchparamchange';

function subscribe(callback) {
  window.addEventListener('popstate', callback);
  window.addEventListener(URL_EVENT, callback);
  return () => {
    window.removeEventListener('popstate', callback);
    window.removeEventListener(URL_EVENT, callback);
  };
}

function useSearchParam(name, defaultValue) {
  // Снимок — строка (примитив), поэтому стабилен между вызовами
  const value = useSyncExternalStore(
    subscribe,
    () => new URLSearchParams(window.location.search).get(name) ?? defaultValue,
    () => defaultValue,
  );

  const setValue = useCallback(
    (next) => {
      const params = new URLSearchParams(window.location.search);
      if (next === defaultValue) params.delete(name);
      else params.set(name, next);
      const search = params.toString();
      window.history.pushState(null, '', window.location.pathname + (search ? '?' + search : '') + window.location.hash);
      window.dispatchEvent(new Event(URL_EVENT));
    },
    [name, defaultValue],
  );

  return [value, setValue];
}
`,
  tests: `
beforeEach(() => window.history.replaceState(null, '', window.location.pathname));
afterEach(() => window.history.replaceState(null, '', window.location.pathname));

function Search() {
  const [q, setQ] = useSearchParam('q', '');
  return <input aria-label="Поиск" value={q} onChange={(e) => setQ(e.target.value)} />;
}
function Title() {
  const [q] = useSearchParam('q', '');
  return <h1>{q ? 'Результаты: ' + q : 'Каталог'}</h1>;
}

it('читает начальное значение из URL', () => {
  window.history.replaceState(null, '', '?q=react&page=2');
  render(<Search />);
  expect(screen.getByRole('textbox', { name: 'Поиск' })).toHaveValue('react');
});
it('пишет в URL, сохраняя другие параметры', async () => {
  window.history.replaceState(null, '', '?page=2');
  render(<Search />);
  await userEvent.setup().type(screen.getByRole('textbox', { name: 'Поиск' }), 'ts');
  const params = new URLSearchParams(window.location.search);
  expect(params.get('q')).toBe('ts');
  expect(params.get('page')).toBe('2');
});
it('значение по умолчанию убирает параметр', async () => {
  window.history.replaceState(null, '', '?q=a');
  render(<Search />);
  await userEvent.setup().clear(screen.getByRole('textbox', { name: 'Поиск' }));
  expect(window.location.search).toBe('');
});
it('компоненты синхронны', async () => {
  render(<><Search /><Title /></>);
  await userEvent.setup().type(screen.getByRole('textbox', { name: 'Поиск' }), 'go');
  expect(screen.getByRole('heading')).toHaveTextContent('Результаты: go');
});
it('popstate («назад») обновляет значение', () => {
  render(<Title />);
  act(() => {
    window.history.pushState(null, '', '?q=vue');
    window.dispatchEvent(new PopStateEvent('popstate'));
  });
  expect(screen.getByRole('heading')).toHaveTextContent('Результаты: vue');
});
`,
  walkthrough: {
    steps: [
      { title: "URL — внешний стор", text: "Источник правды — `location.search`, он живёт вне React. Значит, подписываемся через `useSyncExternalStore`. Снимок — строка: примитив стабилен, цикла не будет.", code: `useSyncExternalStore(
  subscribe,
  () => new URLSearchParams(window.location.search).get(name) ?? defaultValue,
  () => defaultValue,
)` },
      { title: "Пишем в URL", text: "Берём текущие параметры, меняем один, остальные сохраняем. Значение по умолчанию не пишем — URL остаётся чистым.", code: `const params = new URLSearchParams(window.location.search);
if (next === defaultValue) params.delete(name);
else params.set(name, next);
window.history.pushState(null, '', window.location.pathname + (search ? '?' + search : ''));` },
      { title: "Ловушка pushState", text: "`pushState` меняет адрес, но **не вызывает** `popstate`. Другие компоненты с тем же параметром ничего не узнают. Поэтому после записи отправляем своё событие.", code: `window.dispatchEvent(new Event('searchparamchange'));` },
      { title: "Подписка на оба события", text: "`popstate` приходит при «назад/вперёд», наше событие — при записи из кода. subscribe — функция вне компонента, поэтому стабильна.", code: `window.addEventListener('popstate', callback);
window.addEventListener('searchparamchange', callback);` },
    ],
    mistakes: [
      "useState + чтение URL один раз — кнопка «назад» и соседние компоненты рассинхронизируются.",
      "pushState на каждую букву — история забивается; для ввода лучше replaceState.",
      "Терять остальные параметры, собирая URL заново только из своего.",
    ],
  },
  hints: [
    'URL — внешний стор. Подписка — `useSyncExternalStore`, снимок — `new URLSearchParams(location.search).get(name) ?? defaultValue`.',
    'subscribe слушает `popstate` (назад/вперёд) и своё событие, которое ты отправляешь после pushState.',
    'Новый URL: `URLSearchParams` без параметра или с ним, плюс pathname и hash.',
  ],
});

export const machineQuiz = quiz({
  id: 'when-machine',
  level: 'M',
  question: 'Когда конечный автомат (или XState) оправдан, а когда хватит useReducer?',
  options: [
    {
      text: 'Автомат — когда важны допустимые переходы: многошаговые процессы, оплата, загрузка файлов, медиаплеер, сложные виджеты',
      correct: true,
      explain: 'useReducer тоже может быть автоматом, если ветвиться по текущему состоянию, а не только по типу действия. XState добавляет иерархию и параллельные состояния, отложенные события, акторов и визуализацию графа. Для формы из трёх полей это перебор.',
    },
    { text: 'XState нужен в каждом проекте вместо useState', explain: 'Цена — новый язык описания. Для простого переключателя это лишнее.' },
    { text: 'Автоматы — только для бэкенда', explain: 'UI — это и есть набор состояний и переходов.' },
  ],
});
