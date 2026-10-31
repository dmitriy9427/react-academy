import { exercise, playground, quiz } from '../../src/data/types';

export const snapshot = playground({
  id: 'state-snapshot',
  env: 'react',
  title: 'State — это снимок',
  code: `
import { useState } from 'react';

export default function App() {
  const [count, setCount] = useState(0);

  function plusThree() {
    setCount(count + 1);
    setCount(count + 1);
    setCount(count + 1);
    console.log('в обработчике count =', count);
  }

  function plusThreeFn() {
    setCount((c) => c + 1);
    setCount((c) => c + 1);
    setCount((c) => c + 1);
  }

  console.log('рендер, count =', count);
  return (
    <div>
      <h2>{count}</h2>
      <button onClick={plusThree}>+3 через значение</button>{' '}
      <button onClick={plusThreeFn}>+3 через функцию</button>
    </div>
  );
}
`,
});

export const tripleQuiz = quiz({
  id: 'triple-set',
  question: '`count = 0`. Обработчик вызывает `setCount(count + 1)` три раза. Что будет после клика?',
  options: [
    { text: '`1`', correct: true, explain: 'Внутри этого рендера `count` — константа 0. Три раза поставили в очередь «заменить на 1». Чтобы опираться на свежее значение, передавай функцию: `setCount(c => c + 1)`.' },
    { text: '`3`', explain: 'Так будет с функциональным обновлением.' },
    { text: '`0`, ре-рендера не будет', explain: 'Ре-рендер будет: значение изменилось с 0 на 1.' },
  ],
});

export const counter = exercise({
  id: 'step-counter',
  title: 'Счётчик с шагом',
  env: 'react',
  level: 'J',
  starter: `
import { useState } from 'react';

// Counter: число в <output>, поле «Шаг» (input type=number, label «Шаг»),
// кнопки «+» и «−» меняют значение на шаг, «Сброс» возвращает 0.
// Кнопка «−» недоступна (disabled), если результат станет отрицательным.
export default function Counter() {
  const [count, setCount] = useState(0);
  return (
    <div>
      <output>{count}</output>
      <button onClick={() => setCount(count + 1)}>+</button>
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

export default function Counter() {
  const [count, setCount] = useState(0);
  // храним то, что в поле (строку): пользователь может временно стереть всё
  const [stepText, setStepText] = useState('1');
  const step = Math.max(1, Number(stepText) || 1);

  return (
    <div>
      <output>{count}</output>
      <label>
        Шаг
        <input type="number" min={1} value={stepText} onChange={(e) => setStepText(e.target.value)} />
      </label>
      <button onClick={() => setCount((c) => c + step)}>+</button>
      <button onClick={() => setCount((c) => c - step)} disabled={count - step < 0}>
        −
      </button>
      <button onClick={() => setCount(0)}>Сброс</button>
    </div>
  );
}
`,
  tests: `
const value = () => document.querySelector('output').textContent;

it('увеличивает на шаг', async () => {
  const user = userEvent.setup();
  render(<Counter />);
  await user.click(screen.getByRole('button', { name: '+' }));
  expect(value()).toBe('1');
  const step = screen.getByLabelText('Шаг');
  await user.clear(step);
  await user.type(step, '5');
  await user.click(screen.getByRole('button', { name: '+' }));
  expect(value()).toBe('6');
});
it('«−» недоступна, если уйдём в минус', async () => {
  const user = userEvent.setup();
  render(<Counter />);
  expect(screen.getByRole('button', { name: '−' }).disabled).toBe(true);
  await user.click(screen.getByRole('button', { name: '+' }));
  expect(screen.getByRole('button', { name: '−' }).disabled).toBe(false);
});
it('сброс', async () => {
  const user = userEvent.setup();
  render(<Counter />);
  await user.click(screen.getByRole('button', { name: '+' }));
  await user.click(screen.getByRole('button', { name: '+' }));
  await user.click(screen.getByRole('button', { name: 'Сброс' }));
  expect(value()).toBe('0');
});
`,
  hints: [
    'Нужно два состояния: значение и шаг.',
    'Значение из input — строка. Храни в state именно строку поля (пользователь может стереть всё), а число вычисляй: `Number(text) || 1`.',
    '`disabled` — вычисляемое значение прямо в рендере: `count - step < 0`. Хранить его в отдельном state не нужно.',
  ],
});

export const derivedBug = exercise({
  id: 'derived-state-bug',
  title: 'Лишний state',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// Корзина: товары и итог. Итог иногда «отстаёт» и не совпадает со списком.
// Почини, убрав лишнее состояние.
export default function Cart() {
  const [items, setItems] = useState([
    { id: 1, title: 'Книга', price: 500 },
    { id: 2, title: 'Ручка', price: 50 },
  ]);
  const [total, setTotal] = useState(550);

  function remove(id) {
    setItems(items.filter((i) => i.id !== id));
  }
  function add() {
    const item = { id: Date.now(), title: 'Блокнот', price: 120 };
    setItems([...items, item]);
    setTotal(total + item.price);
  }

  return (
    <div>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            {i.title} — {i.price} ₽ <button onClick={() => remove(i.id)}>Удалить {i.title}</button>
          </li>
        ))}
      </ul>
      <p>Итого: {total} ₽</p>
      <button onClick={add}>Добавить блокнот</button>
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

export default function Cart() {
  const [items, setItems] = useState([
    { id: 1, title: 'Книга', price: 500 },
    { id: 2, title: 'Ручка', price: 50 },
  ]);
  // Итог — производное значение: считается из items при каждом рендере
  const total = items.reduce((sum, i) => sum + i.price, 0);

  function remove(id) {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }
  function add() {
    setItems((prev) => [...prev, { id: Date.now() + Math.random(), title: 'Блокнот', price: 120 }]);
  }

  return (
    <div>
      <ul>
        {items.map((i) => (
          <li key={i.id}>
            {i.title} — {i.price} ₽ <button onClick={() => remove(i.id)}>Удалить {i.title}</button>
          </li>
        ))}
      </ul>
      <p>Итого: {total} ₽</p>
      <button onClick={add}>Добавить блокнот</button>
    </div>
  );
}
`,
  tests: `
const total = () => screen.getByText(/Итого/).textContent;

it('удаление пересчитывает итог', async () => {
  const user = userEvent.setup();
  render(<Cart />);
  await user.click(screen.getByRole('button', { name: 'Удалить Книга' }));
  expect(total()).toBe('Итого: 50 ₽');
});
it('добавление пересчитывает итог', async () => {
  const user = userEvent.setup();
  render(<Cart />);
  await user.click(screen.getByRole('button', { name: 'Добавить блокнот' }));
  expect(total()).toBe('Итого: 670 ₽');
});
it('добавить и удалить', async () => {
  const user = userEvent.setup();
  render(<Cart />);
  await user.click(screen.getByRole('button', { name: 'Добавить блокнот' }));
  await user.click(screen.getByRole('button', { name: 'Удалить Ручка' }));
  expect(total()).toBe('Итого: 620 ₽');
});
`,
  hints: [
    'Итог полностью вычисляется из `items`. Всё, что можно вычислить из props и state, **не должно** быть отдельным state.',
    'Убери `total` из useState и считай его через `reduce` прямо в рендере.',
  ],
});
