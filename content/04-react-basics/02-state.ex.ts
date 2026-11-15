import { exercise, playground, predict, quiz } from '../../src/data/types';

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
  walkthrough: {
    steps: [
      { title: 'Два независимых значения', text: 'Счёт и шаг меняются по разным причинам, поэтому это два `useState`. Счёт стартует с `0`, а шаг хранится как **строка поля** `\'1\'` — пока пользователь стирает цифру, в поле должно быть пусто, а не `0`.', code: `const [count, setCount] = useState(0);\nconst [stepText, setStepText] = useState('1');` },
      { title: 'Число — производное', text: 'Из строки поля число вычисляем прямо в рендере. `Number(\'\')` даёт `0`, а `0 || 1` даёт `1`: пустое поле считаем шагом 1. Это не state, потому что выводится из `stepText`.', code: `const step = Math.max(1, Number(stepText) || 1);` },
      { title: 'Обновление через функцию', text: 'Новое значение зависит от прежнего — передаём функцию `c => c + step`.', code: `<button onClick={() => setCount((c) => c + step)}>+</button>` },
      { title: 'disabled — тоже вычисляется', text: 'Кнопка «−» недоступна, когда результат ушёл бы в минус. Условие считаем в рендере, отдельный state не нужен.', code: `disabled={count - step < 0}` },
    ],
    mistakes: [
      'Хранить шаг числом: `setStep(Number(e.target.value))` — стёртое поле превращается в `0`, и ввод «залипает».',
      'Писать `onClick={setCount(count + step)}` (вызов вместо функции): обновление срабатывает при каждом рендере и React падает в бесконечный цикл.',
      'Хранить `disabled` в отдельном state: он рассинхронизируется со счётом.',
    ],
  },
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
  walkthrough: {
    steps: [
      { title: 'Найди два источника правды', text: 'Итог хранится в `total`, но он же однозначно следует из `items`. Два места для одного факта — значит рано или поздно они разойдутся: `remove` обновляет только `items`, `add` — оба.' },
      { title: 'Удали лишний state', text: 'Строку `useState(550)` убираем целиком. Вместе с ней уходят все `setTotal(...)`.' },
      { title: 'Посчитай в рендере', text: '`reduce` проходит по товарам и складывает цены. Компонент вызывается заново после каждого `setItems`, значит итог всегда свежий.', code: `const total = items.reduce((sum, i) => sum + i.price, 0);` },
    ],
    mistakes: [
      'Оставить `total` в state и «аккуратно обновлять» его во всех обработчиках — это и есть исходный баг.',
      'Решить проблему через `useEffect(() => setTotal(...), [items])`: лишний рендер и мерцание старого итога. Вычисляемое считают в рендере.',
    ],
  },
  hints: [
    'Итог полностью вычисляется из `items`. Всё, что можно вычислить из props и state, **не должно** быть отдельным state.',
    'Убери `total` из useState и считай его через `reduce` прямо в рендере.',
  ],
});

export const queuePredict = predict({
  id: 'state-queue-predict',
  level: 'M',
  title: 'Очередь обновлений',
  code: `
// Мини-модель того, что делает React с очередью set-вызовов в одном обработчике.
// Элемент очереди: число — «замени на это», функция — «посчитай из предыдущего».
function processQueue(initial, queue) {
  let state = initial;
  for (const item of queue) {
    state = typeof item === 'function' ? item(state) : item;
    console.log(state);
  }
  return state;
}

// setN(n + 5); setN(n => n + 1); setN(42);   при n = 0
const result = processQueue(0, [0 + 5, (n) => n + 1, 42]);
console.log('итог', result);
`,
  expected: ['5', '6', '42', 'итог 42'],
});

export const objectStateBug = exercise({
  id: 'state-object-mutation-bug',
  title: 'Профиль не обновляется',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// Форма профиля: ввод в поле «Имя» должен сразу менять заголовок,
// кнопка «Старше» — увеличивать возраст. Сейчас экран «застывает».
export default function Profile() {
  const [user, setUser] = useState({ name: 'Аня', age: 30 });

  function changeName(e) {
    user.name = e.target.value;
    setUser(user);
  }
  function older() {
    user.age += 1;
    setUser(user);
  }

  return (
    <div>
      <h2>{user.name}, {user.age}</h2>
      <label>
        Имя
        <input value={user.name} onChange={changeName} />
      </label>
      <button onClick={older}>Старше</button>
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

export default function Profile() {
  const [user, setUser] = useState({ name: 'Аня', age: 30 });

  function changeName(e) {
    // новый объект: копия старого + изменённое поле
    setUser({ ...user, name: e.target.value });
  }
  function older() {
    setUser((u) => ({ ...u, age: u.age + 1 }));
  }

  return (
    <div>
      <h2>{user.name}, {user.age}</h2>
      <label>
        Имя
        <input value={user.name} onChange={changeName} />
      </label>
      <button onClick={older}>Старше</button>
    </div>
  );
}
`,
  tests: `
const title = () => screen.getByRole('heading').textContent;

it('возраст растёт по клику', async () => {
  const user = userEvent.setup();
  render(<Profile />);
  await user.click(screen.getByRole('button', { name: 'Старше' }));
  expect(title()).toBe('Аня, 31');
  await user.click(screen.getByRole('button', { name: 'Старше' }));
  expect(title()).toBe('Аня, 32');
});
it('ввод имени меняет заголовок и не теряет возраст', async () => {
  const user = userEvent.setup();
  render(<Profile />);
  await user.click(screen.getByRole('button', { name: 'Старше' }));
  const input = screen.getByLabelText('Имя');
  await user.clear(input);
  await user.type(input, 'Борис');
  expect(title()).toBe('Борис, 31');
  expect(input.value).toBe('Борис');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видит React', text: 'После `setUser(user)` React сравнивает новое значение со старым через `Object.is`. Ссылка на объект **та же самая** (мы поменяли его внутри), значит, «ничего не изменилось», и компонент не перерисовывается.' },
      { title: 'Новый объект вместо правки старого', text: 'Копируем поля старого объекта оператором `...` и перезаписываем изменённое. Получается новая ссылка — React видит отличие.', code: `setUser({ ...user, name: e.target.value });` },
      { title: 'Возраст — через функцию', text: 'Прибавляем к предыдущему значению, поэтому берём `u` из очереди, а не `user` из замыкания.', code: `setUser((u) => ({ ...u, age: u.age + 1 }));` },
    ],
    mistakes: [
      'Копировать только часть полей: `setUser({ name })` — возраст исчезнет (`undefined`).',
      'Поправить через `{ ...user }` уже после мутации: `user.name = ...; setUser({ ...user })` перерисует, но мутация прошлого снимка ломает memo и отладку.',
      'Лечить `forceUpdate`-хаками или лишним счётчиком вместо корректного неизменяемого обновления.',
    ],
  },
  hints: [
    'React сравнивает старый и новый state по ссылке. Что вы передаёте в `setUser`?',
    'Нужен новый объект: `{ ...user, name: ... }`.',
    'Для возраста используй функциональное обновление: `setUser(u => ({ ...u, age: u.age + 1 }))`.',
  ],
});
