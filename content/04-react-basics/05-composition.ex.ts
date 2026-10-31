import { exercise, quiz } from '../../src/data/types';

export const whereState = quiz({
  id: 'where-state',
  question: 'Поиск в шапке должен фильтровать список в основной части страницы. Где хранить строку поиска?',
  options: [
    { text: 'В ближайшем общем родителе шапки и списка, передать вниз через props', correct: true, explain: 'Это «подъём состояния» (lifting state up): state живёт там, где его используют все заинтересованные компоненты.' },
    { text: 'В шапке, а список прочитает его через ref', explain: 'Данные в React текут сверху вниз. Соседи не читают состояние друг друга напрямую.' },
    { text: 'В глобальной переменной', explain: 'Изменение глобальной переменной не вызовет ре-рендер.' },
  ],
});

export const filterable = exercise({
  id: 'filterable-list',
  title: 'Фильтруемая таблица',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// Собери из компонентов SearchBar и ProductTable страницу FilterableProducts({ products }).
// - SearchBar: поле с label «Поиск» и чекбокс «Только в наличии»
// - ProductTable: строки <tr> с названием и ценой; если ничего не найдено — «Ничего не найдено»
// - поиск без учёта регистра по названию
// Состояние фильтров должно жить в FilterableProducts.

function SearchBar() {
  return null;
}

function ProductTable({ products }) {
  return null;
}

export default function FilterableProducts({ products }) {
  return (
    <div>
      <SearchBar />
      <ProductTable products={products} />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

function SearchBar({ query, onQueryChange, inStockOnly, onInStockOnlyChange }) {
  return (
    <div>
      <label>
        Поиск <input value={query} onChange={(e) => onQueryChange(e.target.value)} />
      </label>
      <label>
        <input type="checkbox" checked={inStockOnly} onChange={(e) => onInStockOnlyChange(e.target.checked)} />
        Только в наличии
      </label>
    </div>
  );
}

function ProductTable({ products }) {
  if (products.length === 0) return <p>Ничего не найдено</p>;
  return (
    <table>
      <tbody>
        {products.map((p) => (
          <tr key={p.id}>
            <td>{p.name}</td>
            <td>{p.price} ₽</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function FilterableProducts({ products }) {
  const [query, setQuery] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);

  const visible = products.filter(
    (p) => p.name.toLowerCase().includes(query.trim().toLowerCase()) && (!inStockOnly || p.inStock),
  );

  return (
    <div>
      <SearchBar query={query} onQueryChange={setQuery} inStockOnly={inStockOnly} onInStockOnlyChange={setInStockOnly} />
      <ProductTable products={visible} />
    </div>
  );
}
`,
  tests: `
const products = [
  { id: 1, name: 'Яблоко', price: 50, inStock: true },
  { id: 2, name: 'Ананас', price: 300, inStock: false },
  { id: 3, name: 'Яблочный сок', price: 120, inStock: true },
];
const names = () => screen.queryAllByRole('row').map((r) => r.firstChild.textContent);

it('по умолчанию — все товары', () => {
  render(<FilterableProducts products={products} />);
  expect(names()).toEqual(['Яблоко', 'Ананас', 'Яблочный сок']);
});
it('поиск без учёта регистра', async () => {
  const user = userEvent.setup();
  render(<FilterableProducts products={products} />);
  await user.type(screen.getByLabelText('Поиск'), 'ЯБЛ');
  expect(names()).toEqual(['Яблоко', 'Яблочный сок']);
});
it('только в наличии', async () => {
  const user = userEvent.setup();
  render(<FilterableProducts products={products} />);
  await user.click(screen.getByRole('checkbox', { name: 'Только в наличии' }));
  expect(names()).toEqual(['Яблоко', 'Яблочный сок']);
});
it('ничего не найдено', async () => {
  const user = userEvent.setup();
  render(<FilterableProducts products={products} />);
  await user.type(screen.getByLabelText('Поиск'), 'арбуз');
  expect(screen.getByText('Ничего не найдено')).toBeTruthy();
});
`,
  hints: [
    'Оба значения фильтров — state в `FilterableProducts`. SearchBar получает значения и колбэки через props.',
    'Отфильтрованный список — производное значение, считай его в рендере родителя и передавай в таблицу.',
  ],
});

export const accordion = exercise({
  id: 'accordion',
  title: 'Аккордеон: открыта только одна секция',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// Panel показывает заголовок-кнопку и, если открыт, — children.
// Сейчас каждая панель хранит своё состояние, и открыть можно несколько.
// Сделай так, чтобы открытой могла быть только одна (повторный клик — закрыть).
// У кнопки должен быть aria-expanded.
function Panel({ title, children }) {
  const [open, setOpen] = useState(false);
  return (
    <section>
      <button aria-expanded={open} onClick={() => setOpen(!open)}>
        {title}
      </button>
      {open && <div>{children}</div>}
    </section>
  );
}

export default function Faq() {
  return (
    <div>
      <Panel title="Что такое React?">Библиотека для интерфейсов.</Panel>
      <Panel title="Что такое JSX?">Синтаксис для описания UI.</Panel>
      <Panel title="Что такое хук?">Функция use…, подключающая возможности React.</Panel>
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

function Panel({ title, isOpen, onToggle, children }) {
  return (
    <section>
      <button aria-expanded={isOpen} onClick={onToggle}>
        {title}
      </button>
      {isOpen && <div>{children}</div>}
    </section>
  );
}

const ITEMS = [
  ['Что такое React?', 'Библиотека для интерфейсов.'],
  ['Что такое JSX?', 'Синтаксис для описания UI.'],
  ['Что такое хук?', 'Функция use…, подключающая возможности React.'],
];

export default function Faq() {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <div>
      {ITEMS.map(([title, text], i) => (
        <Panel key={title} title={title} isOpen={openIndex === i} onToggle={() => setOpenIndex(openIndex === i ? null : i)}>
          {text}
        </Panel>
      ))}
    </div>
  );
}
`,
  tests: `
const btn = (name) => screen.getByRole('button', { name });
it('открывает по клику', async () => {
  const user = userEvent.setup();
  render(<Faq />);
  await user.click(btn('Что такое JSX?'));
  expect(screen.getByText('Синтаксис для описания UI.')).toBeTruthy();
  expect(btn('Что такое JSX?').getAttribute('aria-expanded')).toBe('true');
});
it('открыта только одна', async () => {
  const user = userEvent.setup();
  render(<Faq />);
  await user.click(btn('Что такое React?'));
  await user.click(btn('Что такое хук?'));
  expect(screen.queryByText('Библиотека для интерфейсов.')).toBeNull();
  expect(screen.getByText('Функция use…, подключающая возможности React.')).toBeTruthy();
});
it('повторный клик закрывает', async () => {
  const user = userEvent.setup();
  render(<Faq />);
  await user.click(btn('Что такое React?'));
  await user.click(btn('Что такое React?'));
  expect(screen.queryByText('Библиотека для интерфейсов.')).toBeNull();
  expect(btn('Что такое React?').getAttribute('aria-expanded')).toBe('false');
});
`,
  hints: [
    'Подними состояние: в родителе храни индекс открытой панели (`null` — ни одной).',
    'Panel становится «управляемым» компонентом: получает `isOpen` и `onToggle` через props.',
  ],
});
