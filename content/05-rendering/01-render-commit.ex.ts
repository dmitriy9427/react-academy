import { exercise, playground, quiz } from '../../src/data/types';

export const triggers = quiz({
  id: 'triggers',
  question: 'Что вызывает ре-рендер компонента?',
  options: [
    { text: 'Изменение его state (`setState` с новым значением)', correct: true, explain: 'Основной триггер.' },
    { text: 'Ре-рендер родителя', correct: true, explain: 'По умолчанию React перерендеривает всех потомков, **даже если их props не изменились**. Это не баг: рендер обычно дешёвый, а DOM обновится только там, где есть разница.' },
    { text: 'Изменение контекста, который компонент читает', correct: true, explain: 'useContext подписывает компонент на провайдер — он перерендерится даже внутри memo.' },
    { text: 'Изменение props', explain: 'Сами по себе props не «меняются» — новые props приходят, только когда перерендеривается родитель. Это следствие второго пункта, а не отдельный триггер.' },
    { text: 'Изменение `ref.current`', explain: 'Изменение ref не вызывает рендер — для этого ref и нужен.' },
  ],
});

export const renderLog = playground({
  id: 'render-log',
  env: 'react',
  title: 'Кто рендерится? Смотри в консоль',
  code: `
import { useState, memo } from 'react';

function Child({ label }) {
  console.log('render', label);
  return <li>{label}</li>;
}
const MemoChild = memo(Child);

export default function App() {
  const [count, setCount] = useState(0);
  console.log('render App', count);
  return (
    <div>
      <button onClick={() => setCount(count + 1)}>count: {count}</button>
      <button onClick={() => setCount(count)}>set тем же значением</button>
      <ul>
        <Child label="обычный" />
        <MemoChild label="memo" />
        <MemoChild label={'memo, но новый объект ' + count} />
      </ul>
    </div>
  );
}
`,
});

export const moveStateDown = exercise({
  id: 'move-state-down',
  title: 'Медленный ввод: спусти состояние вниз',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

let expensiveRenders = 0; // не удаляй — по нему тесты считают рендеры

function ExpensiveChart() {
  expensiveRenders++;
  // представь тут тяжёлый график на 50 мс
  return <div>📈 График</div>;
}

// Каждая буква в поле перерисовывает тяжёлый график, хотя он не зависит от текста.
// Почини без memo: перестрой компоненты так, чтобы график не рендерился при вводе.
export default function Dashboard() {
  const [query, setQuery] = useState('');
  return (
    <div>
      <label>
        Поиск <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <p>Ищем: {query}</p>
      <ExpensiveChart />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

let expensiveRenders = 0;

function ExpensiveChart() {
  expensiveRenders++;
  return <div>📈 График</div>;
}

// Состояние поиска нужно только полю и подписи — выносим их в отдельный компонент
function SearchBox() {
  const [query, setQuery] = useState('');
  return (
    <>
      <label>
        Поиск <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <p>Ищем: {query}</p>
    </>
  );
}

export default function Dashboard() {
  return (
    <div>
      <SearchBox />
      <ExpensiveChart />
    </div>
  );
}
`,
  tests: `
it('ввод работает', async () => {
  const user = userEvent.setup();
  render(<Dashboard />);
  await user.type(screen.getByLabelText('Поиск'), 'react');
  expect(screen.getByText('Ищем: react')).toBeTruthy();
});
it('график рендерится один раз', async () => {
  const user = userEvent.setup();
  expensiveRenders = 0;
  render(<Dashboard />);
  await user.type(screen.getByLabelText('Поиск'), 'hooks');
  expect(expensiveRenders).toBe(1);
});
it('без memo', () => {
  expect(String(ExpensiveChart).includes('memo')).toBe(false);
  expect(typeof ExpensiveChart).toBe('function');
});
`,
  hints: [
    'Кто владеет state, тот и перерендеривается вместе со всеми детьми. Сейчас владелец — Dashboard, а он рисует график.',
    'Вынеси поле и подпись в отдельный компонент со своим state. Dashboard станет без состояния и перестанет перерендериваться.',
  ],
});
