import { exercise, quiz } from '../../src/data/types';

export const memoWhen = quiz({
  id: 'memo-when',
  question: 'Когда `useMemo`/`useCallback` действительно нужны?',
  options: [
    { text: 'Значение передаётся в компонент, обёрнутый в `memo`, или используется как зависимость эффекта/другого хука', correct: true, explain: 'Тогда важна стабильность ссылки: новый объект на каждом рендере ломает memo и перезапускает эффект.' },
    { text: 'Вычисление измеримо дорогое (сотни микросекунд и больше)', correct: true, explain: 'Например, фильтрация тысяч элементов. Проверь в Profiler или через `console.time`.' },
    { text: 'Для каждой функции и каждого объекта в компоненте', explain: 'Мемоизация тоже стоит: сравнение зависимостей и память. Без потребителя, которому важна ссылка, это шум.' },
  ],
});

export const brokenMemo = exercise({
  id: 'broken-memo',
  title: 'memo, который не работает',
  kind: 'bug',
  env: 'react',
  level: 'S',
  starter: `
import { memo, useState } from 'react';

let listRenders = 0; // не удаляй — по нему тесты считают рендеры

const ProductList = memo(function ProductList({ products, options, onSelect }) {
  listRenders++;
  return (
    <ul>
      {products.filter((p) => p.price <= options.maxPrice).map((p) => (
        <li key={p.id}>
          <button onClick={() => onSelect(p.id)}>{p.title}</button>
        </li>
      ))}
    </ul>
  );
});

const PRODUCTS = [
  { id: 1, title: 'Книга', price: 500 },
  { id: 2, title: 'Ноутбук', price: 90000 },
];

// Список обёрнут в memo, но всё равно перерендеривается при вводе в поле заметки.
// Почини, не трогая ProductList.
export default function Shop() {
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState(null);

  return (
    <div>
      <label>
        Заметка <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p>Выбран: {selected ?? '—'}</p>
      <ProductList products={PRODUCTS} options={{ maxPrice: 1000 }} onSelect={(id) => setSelected(id)} />
    </div>
  );
}
`,
  solution: `
import { memo, useCallback, useMemo, useState } from 'react';

let listRenders = 0;

const ProductList = memo(function ProductList({ products, options, onSelect }) {
  listRenders++;
  return (
    <ul>
      {products.filter((p) => p.price <= options.maxPrice).map((p) => (
        <li key={p.id}>
          <button onClick={() => onSelect(p.id)}>{p.title}</button>
        </li>
      ))}
    </ul>
  );
});

const PRODUCTS = [
  { id: 1, title: 'Книга', price: 500 },
  { id: 2, title: 'Ноутбук', price: 90000 },
];

export default function Shop() {
  const [note, setNote] = useState('');
  const [selected, setSelected] = useState(null);

  // одна и та же ссылка между рендерами
  const options = useMemo(() => ({ maxPrice: 1000 }), []);
  const handleSelect = useCallback((id) => setSelected(id), []);

  return (
    <div>
      <label>
        Заметка <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <p>Выбран: {selected ?? '—'}</p>
      <ProductList products={PRODUCTS} options={options} onSelect={handleSelect} />
    </div>
  );
}
`,
  tests: `
it('выбор работает', async () => {
  const user = userEvent.setup();
  render(<Shop />);
  await user.click(screen.getByRole('button', { name: 'Книга' }));
  expect(screen.getByText('Выбран: 1')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Ноутбук' })).toBeNull();
});
it('ввод в заметку не перерендеривает список', async () => {
  const user = userEvent.setup();
  render(<Shop />);
  listRenders = 0;
  await user.type(screen.getByLabelText('Заметка'), 'привет');
  expect(listRenders).toBe(0);
});
`,
  hints: [
    '`memo` сравнивает props через `Object.is`. Объектный литерал `{ maxPrice: 1000 }` и стрелка в JSX — новые ссылки на каждом рендере.',
    'Стабилизируй объект через `useMemo` (или вынеси константу за компонент), а колбэк — через `useCallback`.',
  ],
});
