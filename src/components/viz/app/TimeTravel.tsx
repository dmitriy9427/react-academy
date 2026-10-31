import { useState } from 'react';

interface Todo {
  id: number;
  text: string;
  done: boolean;
}
interface State {
  todos: { ids: number[]; entities: Record<number, Todo> };
  filter: 'all' | 'done';
}
type Action =
  | { type: '@@INIT' }
  | { type: 'todos/added'; payload: { id: number; text: string } }
  | { type: 'todos/toggled'; payload: number }
  | { type: 'filter/changed'; payload: 'all' | 'done' };

const initial: State = { todos: { ids: [], entities: {} }, filter: 'all' };

function todos(state: State['todos'], action: Action): State['todos'] {
  switch (action.type) {
    case 'todos/added': {
      const todo = { ...action.payload, done: false };
      return { ids: [...state.ids, todo.id], entities: { ...state.entities, [todo.id]: todo } };
    }
    case 'todos/toggled': {
      const t = state.entities[action.payload];
      return { ...state, entities: { ...state.entities, [t.id]: { ...t, done: !t.done } } };
    }
    default:
      return state;
  }
}
const filter = (state: State['filter'], action: Action) => (action.type === 'filter/changed' ? action.payload : state);
const root = (state: State, action: Action): State => {
  const next = { todos: todos(state.todos, action), filter: filter(state.filter, action) };
  // combineReducers возвращает старый объект, если ни один кусок не изменился
  return next.todos === state.todos && next.filter === state.filter ? state : next;
};

const ACTIONS: Action[] = [
  { type: '@@INIT' },
  { type: 'todos/added', payload: { id: 1, text: 'Молоко' } },
  { type: 'todos/added', payload: { id: 2, text: 'Хлеб' } },
  { type: 'todos/toggled', payload: 1 },
  { type: 'filter/changed', payload: 'done' },
  { type: 'filter/changed', payload: 'done' },
];

const STATES = ACTIONS.reduce<State[]>((acc, a, i) => [...acc, i === 0 ? initial : root(acc[i - 1], a)], []);

const payloadText = (a: Action) => ('payload' in a ? JSON.stringify(a.payload) : '');

/** Журнал действий Redux: прыжок во времени и структурное разделение ссылок. */
export function TimeTravel() {
  const [at, setAt] = useState(3);
  const s = STATES[at];
  const p = STATES[Math.max(at - 1, 0)];
  const same = (a: unknown, b: unknown) => at !== 0 && a === b;

  const row = (label: string, value: string, isSame: boolean, depth: number) => (
    <div className={`tt-row ${isSame ? 'same' : 'new'}`} style={{ paddingLeft: 8 + depth * 16 }}>
      <span>
        {label}
        <span className="muted">{value}</span>
      </span>
      <span className="tt-ref">{isSame ? '=== прежний' : 'новая ссылка'}</span>
    </div>
  );

  return (
    <figure className="viz time-travel">
      <figcaption className="viz-title">Redux DevTools: журнал действий и ссылки в state</figcaption>
      <div className="tt-grid">
        <div>
          <div className="ma-h">действия (кликни — прыжок во времени)</div>
          <ol className="tt-log">
            {ACTIONS.map((a, i) => (
              <li key={i}>
                <button className={`tt-action ${i === at ? 'active' : ''} ${i > at ? 'future' : ''}`} onClick={() => setAt(i)}>
                  <code>{a.type}</code> <span className="muted small">{payloadText(a)}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
        <div>
          <div className="ma-h">state после действия — сравнение с предыдущим</div>
          <div className="tt-tree">
            {row('state', '', same(s, p), 0)}
            {row('todos', '', same(s.todos, p.todos), 1)}
            {row('ids', ` [${s.todos.ids.join(', ')}]`, same(s.todos.ids, p.todos.ids), 2)}
            {row('entities', '', same(s.todos.entities, p.todos.entities), 2)}
            {s.todos.ids.map((id) => (
              <div key={id}>
                {row(
                  String(id),
                  ` ${s.todos.entities[id].text} ${s.todos.entities[id].done ? '✓' : '○'}`,
                  same(s.todos.entities[id], p.todos.entities[id]),
                  3,
                )}
              </div>
            ))}
            {row('filter', ` "${s.filter}"`, same(s.filter, p.filter), 1)}
          </div>
        </div>
      </div>
      <div className="viz-note">
        {at === 0
          ? 'Начальное состояние. State нормализован: ids — порядок, entities — объекты по id.'
          : s === p
            ? 'Фильтр уже был "done": редьюсер вернул прежний state, и подписчики не проснутся. Все селекторы получат === тот же объект.'
            : 'Изменились только узлы на пути к правке — остальные переиспользованы (структурное разделение). Поэтому селектор `s => s.todos.entities[2]` вернёт тот же объект, и компонент второй задачи не перерисуется.'}
      </div>
    </figure>
  );
}
