import { exercise, playground, quiz } from '../../src/data/types';

export const indexKeys = playground({
  id: 'index-keys',
  env: 'react',
  title: 'Баг с key={index}: впиши текст в поля и добавь элемент в начало',
  code: `
import { useState } from 'react';

let nextId = 3;

function Row({ label }) {
  // у каждой строки — своё внутреннее состояние (поле ввода)
  return (
    <li style={{ margin: '4px 0' }}>
      {label}: <input placeholder="заметка" />
    </li>
  );
}

export default function App() {
  const [items, setItems] = useState([
    { id: 1, label: 'Яблоко' },
    { id: 2, label: 'Груша' },
  ]);
  const addFirst = () => setItems([{ id: nextId++, label: 'Новый ' + nextId }, ...items]);

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
      <div>
        <strong>key = index ✗</strong>
        <ul>{items.map((item, i) => <Row key={i} label={item.label} />)}</ul>
      </div>
      <div>
        <strong>key = id ✓</strong>
        <ul>{items.map((item) => <Row key={item.id} label={item.label} />)}</ul>
      </div>
      <button onClick={addFirst}>Добавить в начало</button>
    </div>
  );
}
`,
});

export const keysQuiz = quiz({
  id: 'keys',
  question: 'Что должно быть ключом элемента списка?',
  options: [
    { text: 'Стабильный уникальный идентификатор из данных (id из базы)', correct: true, explain: 'Ключ говорит React, «какой это элемент» между рендерами. Он должен быть уникален среди соседей и не меняться.' },
    { text: 'Индекс в массиве', explain: 'Подходит только для статичных списков, которые не сортируют, не фильтруют и в которые не вставляют элементы.' },
    { text: '`Math.random()`', explain: 'Новый ключ на каждом рендере — React будет пересоздавать все элементы, теряя их состояние и фокус. Очень плохо для производительности.' },
  ],
});

export const todoList = exercise({
  id: 'todo-list',
  title: 'Список задач',
  env: 'react',
  level: 'J',
  starter: `
import { useState } from 'react';

// TodoApp:
// - поле с label «Новая задача» и кнопка «Добавить» (форма; пустые и из пробелов не добавлять)
// - список <ul>, каждая задача — <li> с чекбоксом (label = текст задачи) и кнопкой «Удалить <текст>»
// - выполненные задачи: чекбокс отмечен
// - внизу текст «Осталось: N» — число невыполненных
export default function TodoApp() {
  return null;
}
`,
  solution: `
import { useState } from 'react';

export default function TodoApp() {
  const [todos, setTodos] = useState([]);
  const [text, setText] = useState('');

  function add(e) {
    e.preventDefault();
    const title = text.trim();
    if (!title) return;
    setTodos((prev) => [...prev, { id: crypto.randomUUID(), title, done: false }]);
    setText('');
  }
  const toggle = (id) => setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  const remove = (id) => setTodos((prev) => prev.filter((t) => t.id !== id));
  const left = todos.filter((t) => !t.done).length;

  return (
    <div>
      <form onSubmit={add}>
        <label>
          Новая задача <input value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <button type="submit">Добавить</button>
      </form>
      <ul>
        {todos.map((t) => (
          <li key={t.id}>
            <label>
              <input type="checkbox" checked={t.done} onChange={() => toggle(t.id)} />
              {t.title}
            </label>
            <button onClick={() => remove(t.id)}>Удалить {t.title}</button>
          </li>
        ))}
      </ul>
      <p>Осталось: {left}</p>
    </div>
  );
}
`,
  tests: `
async function addTodo(user, text) {
  await user.type(screen.getByLabelText('Новая задача'), text);
  await user.click(screen.getByRole('button', { name: 'Добавить' }));
}

it('добавляет и очищает поле', async () => {
  const user = userEvent.setup();
  render(<TodoApp />);
  await addTodo(user, 'Выучить хуки');
  expect(screen.getByRole('checkbox', { name: 'Выучить хуки' })).toBeTruthy();
  expect(screen.getByLabelText('Новая задача').value).toBe('');
});
it('Enter в поле тоже добавляет', async () => {
  const user = userEvent.setup();
  render(<TodoApp />);
  await user.type(screen.getByLabelText('Новая задача'), 'Через Enter{Enter}');
  expect(screen.getAllByRole('listitem')).toHaveLength(1);
});
it('пустые не добавляет', async () => {
  const user = userEvent.setup();
  render(<TodoApp />);
  await addTodo(user, '   ');
  expect(screen.queryAllByRole('listitem')).toHaveLength(0);
});
it('отмечает и считает оставшиеся', async () => {
  const user = userEvent.setup();
  render(<TodoApp />);
  await addTodo(user, 'A');
  await addTodo(user, 'B');
  expect(screen.getByText('Осталось: 2')).toBeTruthy();
  await user.click(screen.getByRole('checkbox', { name: 'A' }));
  expect(screen.getByRole('checkbox', { name: 'A' }).checked).toBe(true);
  expect(screen.getByText('Осталось: 1')).toBeTruthy();
});
it('удаляет нужную задачу', async () => {
  const user = userEvent.setup();
  render(<TodoApp />);
  await addTodo(user, 'A');
  await addTodo(user, 'B');
  await user.click(screen.getByRole('button', { name: 'Удалить A' }));
  expect(screen.getAllByRole('listitem').map((li) => li.querySelector('label').textContent)).toEqual(['B']);
});
`,
  hints: [
    'Форма с `onSubmit` + `e.preventDefault()` — тогда сработают и кнопка, и Enter.',
    'Ключ — сгенерированный id (`crypto.randomUUID()`), а не индекс и не текст (тексты могут повторяться).',
    'Переключение — `map` с новым объектом для нужной задачи, удаление — `filter`. «Осталось» — производное значение.',
  ],
});
