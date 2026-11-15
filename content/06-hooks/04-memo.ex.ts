import { exercise, quiz } from '../../src/data/types';

export const memoWhen = quiz({
  id: 'memo-when',
  level: 'J',
  question: 'Когда `useMemo`/`useCallback` действительно нужны?',
  options: [
    { text: 'Значение передаётся в компонент, обёрнутый в `memo`, или используется как зависимость эффекта/другого хука', correct: true, explain: 'Тогда важна стабильность ссылки: новый объект на каждом рендере ломает memo и перезапускает эффект.' },
    { text: 'Вычисление измеримо дорогое (сотни микросекунд и больше)', correct: true, explain: 'Например, фильтрация тысяч элементов. Проверь в Profiler или через `console.time`.' },
    { text: 'Для каждой функции и каждого объекта в компоненте', explain: 'Мемоизация тоже стоит: сравнение зависимостей и память. Без потребителя, которому важна ссылка, это шум.' },
  ],
});

export const whoRerenders = quiz({
  id: 'memo-who-rerenders',
  level: 'M',
  question: 'Родитель `App` перерисовался из-за своего state (нажали «+»). Какие из дочерних компонентов, обёрнутых в `memo`, вызовутся заново?',
  code: `const A = memo(function A({ n }) { /* ... */ });
const B = memo(function B({ style }) { /* ... */ });
const C = memo(function C({ children }) { /* ... */ });
const D = memo(function D({ onClick }) { /* ... */ });

function App() {
  const [count, setCount] = useState(0);
  const stable = useCallback(() => {}, []);
  return (
    <>
      <button onClick={() => setCount(count + 1)}>+</button>
      <A n={5} />
      <B style={{ color: 'red' }} />
      <C><b>текст</b></C>
      <D onClick={stable} />
    </>
  );
}`,
  options: [
    { text: '`B`', correct: true, explain: 'Литерал `{ color: "red" }` создаётся заново при каждом вызове `App`: новая ссылка, `Object.is` говорит «изменилось».' },
    { text: '`C`', correct: true, explain: '`children` — это тоже prop. Элемент `<b>текст</b>` создаётся заново при каждом рендере `App`, ссылка новая.' },
    { text: '`A`', explain: 'Число 5 — примитив: `Object.is(5, 5)` истина. `A` пропускается.' },
    { text: '`D`', explain: '`stable` создан через `useCallback` с пустыми зависимостями — одна и та же функция на всех рендерах. `D` пропускается.' },
  ],
});

export const useMemoDeps = quiz({
  id: 'memo-use-memo-deps',
  level: 'M',
  question: 'Сколько раз выполнится функция `compute` (тело `useMemo`), если после первого рендера один раз нажать «a+1», затем один раз «b+1», затем снова «a+1»? (Без StrictMode, первый рендер не считаем.)',
  code: `let calls = 0;
function compute(a) { calls++; return a * 2; }

function Demo() {
  const [a, setA] = useState(1);
  const [b, setB] = useState(1);
  const doubled = useMemo(() => compute(a), [a]);
  return (
    <>
      <button onClick={() => setA(a + 1)}>a+1</button>
      <button onClick={() => setB(b + 1)}>b+1</button>
      {doubled + b}
    </>
  );
}`,
  options: [
    { text: '2', correct: true, explain: 'Нажатие «a+1» меняет зависимость `a` — пересчёт (1). «b+1» не трогает `a` — берётся кэш (0). Второе «a+1» — пересчёт (2).' },
    { text: '3', explain: 'Это было бы, если бы пересчёт случился и при «b+1». Но `b` не входит в массив зависимостей, значит, на него `useMemo` не реагирует.' },
    { text: '1', explain: 'Каждое изменение `a` — новое значение зависимости, пересчёт нужен оба раза.' },
    { text: '0', explain: '`useMemo` пересчитывает при смене зависимости, а `a` меняется.' },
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
  walkthrough: {
    steps: [
      { title: 'Найди, что меняется между рендерами', text: 'Ввод в поле меняет state `note`, и `Shop` вызывается заново. `memo` сравнивает **каждый** prop списка с прошлым значением через `Object.is`. Выпиши три prop и спроси про каждый: «это та же ссылка, что в прошлый раз?».' },
      { title: 'Разбор трёх props', text: '`products={PRODUCTS}` — константа вне компонента, ссылка одна и та же: подходит. `options={{ maxPrice: 1000 }}` — литерал, при каждом вызове `Shop` создаётся новый объект: сравнение провалено. `onSelect={(id) => …}` — стрелка в JSX, тоже новая функция каждый раз.' },
      { title: 'Стабилизируй объект', text: '`useMemo` с пустым массивом возвращает один и тот же объект на всех рендерах (либо вынеси константу `const OPTIONS = …` за компонент — для неизменяемого значения это проще).', code: `const options = useMemo(() => ({ maxPrice: 1000 }), []);` },
      { title: 'Стабилизируй колбэк', text: '`setSelected` сама стабильна, поэтому в зависимостях пусто. Обёртка `useCallback` возвращает ту же функцию, пока зависимости не изменились.', code: `const handleSelect = useCallback((id) => setSelected(id), []);` },
    ],
    mistakes: [
      'Стабилизировать только объект и забыть про функцию (или наоборот): `memo` пропускает рендер, только когда стабильны **все** props.',
      'Обернуть в `useMemo` / `useCallback` и поставить в зависимости что-то, что меняется каждый рендер: кэш будет сбрасываться, а выгоды ноль.',
      'Лезть в `ProductList` и убирать `memo`: условие задачи — починить родителя, чтобы пропуск заработал.',
    ],
  },
  hints: [
    '`memo` сравнивает props через `Object.is`. Объектный литерал `{ maxPrice: 1000 }` и стрелка в JSX — новые ссылки на каждом рендере.',
    'Стабилизируй объект через `useMemo` (или вынеси константу за компонент), а колбэк — через `useCallback`.',
  ],
});

export const memoChildrenBug = exercise({
  id: 'memo-children-bug',
  title: 'memo на Panel не помогает: виноваты children',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { memo, useState } from 'react';

let reportRenders = 0; // не удаляй — по нему тесты считают рендеры

function Report() {
  reportRenders++;
  return <p>Тяжёлый отчёт</p>;
}

// Panel обёрнут в memo, но принимает children
const Panel = memo(function Panel({ children }) {
  return <section>{children}</section>;
});

// Ввод в поле перерисовывает Report на каждой букве. Почини, не удаляя memo у Panel
// и не добавляя memo к Report.
export default function Page() {
  const [note, setNote] = useState('');

  return (
    <div>
      <label>
        Заметка <input value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <Panel>
        <Report />
      </Panel>
    </div>
  );
}
`,
  solution: `
import { memo, useState } from 'react';

let reportRenders = 0;

function Report() {
  reportRenders++;
  return <p>Тяжёлый отчёт</p>;
}

const Panel = memo(function Panel({ children }) {
  return <section>{children}</section>;
});

// state заметки уехал в свой компонент: Page больше не перерисовывается при вводе
function NoteField() {
  const [note, setNote] = useState('');
  return (
    <label>
      Заметка <input value={note} onChange={(e) => setNote(e.target.value)} />
    </label>
  );
}

export default function Page() {
  return (
    <div>
      <NoteField />
      <Panel>
        <Report />
      </Panel>
    </div>
  );
}
`,
  tests: `
it('показывает отчёт и поле', () => {
  render(<Page />);
  expect(screen.getByText('Тяжёлый отчёт')).toBeTruthy();
  expect(screen.getByLabelText('Заметка')).toBeTruthy();
});
it('поле работает', async () => {
  const user = userEvent.setup();
  render(<Page />);
  await user.type(screen.getByLabelText('Заметка'), 'abc');
  expect(screen.getByLabelText('Заметка').value).toBe('abc');
});
it('ввод в заметку не перерендеривает Report', async () => {
  const user = userEvent.setup();
  render(<Page />);
  reportRenders = 0;
  await user.type(screen.getByLabelText('Заметка'), 'привет');
  expect(reportRenders).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему memo не сработал', text: '`<Report />` в JSX — это вызов `React.createElement(Report)`, он создаёт **новый объект-элемент** при каждом рендере `Page`. Для `Panel` это prop `children`, и `Object.is(старый, новый)` — ложь. `memo` на `Panel` проверку не проходит, а значит, `Report` внутри перерисовывается.' },
      { title: 'Ищем корень проблемы', text: 'Лишний рендер случается потому, что state `note` живёт в `Page`, хотя нужен только полю ввода. Всё, что рисует `Page`, перерисовывается вместе с ним.' },
      { title: 'Спусти state вниз', text: 'Вынеси поле и его state в отдельный компонент. Теперь ввод меняет state только внутри `NoteField`. `Page` не вызывается, `Panel` и `Report` вообще не затронуты — ни `memo`, ни `useMemo` не нужны.', code: `function NoteField() {\n  const [note, setNote] = useState('');\n  /* ... input ... */\n}` },
      { title: 'Запасной вариант', text: 'Если state спустить нельзя, закэшируй сам элемент: `const report = useMemo(() => <Report />, []);` и передай `{report}`. Ссылка на элемент постоянна, и React пропускает его рендер (и `memo` у `Panel` тоже срабатывает).' },
    ],
    mistakes: [
      'Обернуть `Report` в `memo`: условие запрещает, и это не лечит причину — `Report` без props вообще не меняется, а вот `Panel` с `children` всё ещё будет вызываться.',
      'Оставить state в `Page` и добавить `useCallback`: колбэков тут нет, чинить нечего.',
      'Думать, что `memo` у `Panel` «работает частично»: сравнение `children` по ссылке провалено, компонент вызывается заново целиком.',
    ],
  },
  hints: [
    '`children` — такой же prop, как и остальные. Чем отличается `<Report />` на первом рендере от `<Report />` на втором в смысле `Object.is`?',
    'Самое простое — убрать причину: кому на самом деле нужен state `note`? Только полю ввода.',
    'Альтернатива: `useMemo(() => <Report />, [])`.',
  ],
});

export const expensiveFilter = exercise({
  id: 'memo-expensive-filter',
  title: 'Не фильтровать тысячи строк при смене темы',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

let filterCalls = 0; // не удаляй — по нему тесты считают вызовы фильтра

const ITEMS = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: 'Товар ' + i }));

function filterItems(items, query) {
  filterCalls++;
  return items.filter((it) => it.name.toLowerCase().includes(query.toLowerCase()));
}

// Каждое переключение темы заново фильтрует 2000 элементов. Фильтровать нужно
// только когда меняется query (или items).
export default function Catalog() {
  const [query, setQuery] = useState('');
  const [dark, setDark] = useState(false);

  const visible = filterItems(ITEMS, query);

  return (
    <div className={dark ? 'dark' : 'light'}>
      <label>
        Поиск <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <button onClick={() => setDark((d) => !d)}>Тема: {dark ? 'тёмная' : 'светлая'}</button>
      <p>Найдено: {visible.length}</p>
    </div>
  );
}
`,
  solution: `
import { useMemo, useState } from 'react';

let filterCalls = 0;

const ITEMS = Array.from({ length: 2000 }, (_, i) => ({ id: i, name: 'Товар ' + i }));

function filterItems(items, query) {
  filterCalls++;
  return items.filter((it) => it.name.toLowerCase().includes(query.toLowerCase()));
}

export default function Catalog() {
  const [query, setQuery] = useState('');
  const [dark, setDark] = useState(false);

  const visible = useMemo(() => filterItems(ITEMS, query), [query]);

  return (
    <div className={dark ? 'dark' : 'light'}>
      <label>
        Поиск <input value={query} onChange={(e) => setQuery(e.target.value)} />
      </label>
      <button onClick={() => setDark((d) => !d)}>Тема: {dark ? 'тёмная' : 'светлая'}</button>
      <p>Найдено: {visible.length}</p>
    </div>
  );
}
`,
  tests: `
it('фильтрует по запросу', async () => {
  const user = userEvent.setup();
  render(<Catalog />);
  expect(screen.getByText('Найдено: 2000')).toBeTruthy();
  await user.type(screen.getByLabelText('Поиск'), '1999');
  expect(screen.getByText('Найдено: 1')).toBeTruthy();
});
it('смена темы не фильтрует заново', async () => {
  const user = userEvent.setup();
  render(<Catalog />);
  filterCalls = 0;
  await user.click(screen.getByRole('button', { name: /Тема/ }));
  await user.click(screen.getByRole('button', { name: /Тема/ }));
  expect(filterCalls).toBe(0);
});
it('при вводе фильтр вызывается по разу на каждое изменение запроса', async () => {
  const user = userEvent.setup();
  render(<Catalog />);
  filterCalls = 0;
  await user.type(screen.getByLabelText('Поиск'), 'ab');
  expect(filterCalls).toBe(2);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает компонент при каждом рендере', text: '`Catalog` — обычная функция: при любом изменении state она выполняется целиком, включая дорогой `filterItems`. Смена темы не влияет на результат фильтра, но фильтр запускается снова.' },
      { title: 'От чего зависит результат', text: 'Результат `filterItems(ITEMS, query)` зависит от `ITEMS` (константа вне компонента — не меняется) и `query`. Это и есть список зависимостей: `[query]`.' },
      { title: 'Оберни в useMemo', text: 'React запомнит результат вместе со значением `query` и при следующем рендере сравнит новое `query` со старым через `Object.is`. Совпало — вернёт готовый массив без вызова функции.', code: `const visible = useMemo(() => filterItems(ITEMS, query), [query]);` },
      { title: 'Проверь, что кэш не мешает', text: 'Ввод буквы меняет `query` — функция вызывается; смена темы не трогает `query` — не вызывается. Это ровно то поведение, которое проверяют тесты.' },
    ],
    mistakes: [
      'Поставить в зависимости `dark`: тогда смена темы сбрасывает кэш, и вся работа напрасна. В зависимостях — только то, что читает функция.',
      'Оставить массив зависимостей пустым: кэш никогда не обновится, фильтр перестанет реагировать на ввод.',
      'Положить `useMemo` после раннего `return` или в условие: хуки вызываются всегда и в одном порядке.',
    ],
  },
  hints: [
    'Результат зависит только от `query` (и константы `ITEMS`).',
    '`useMemo(() => вычисление, [зависимости])` — вычисление не повторяется, пока зависимости те же.',
  ],
});

export const stableCallback = exercise({
  id: 'memo-stable-callback',
  title: '🔧 Список строк: перерисовывать только изменённую',
  env: 'react',
  level: 'S',
  starter: `
import { memo, useState } from 'react';

const rowRenders = {}; // не удаляй — по нему тесты считают рендеры каждой строки

const Row = memo(function Row({ item, checked, onToggle }) {
  rowRenders[item.id] = (rowRenders[item.id] || 0) + 1;
  return (
    <li>
      <label>
        <input type="checkbox" checked={checked} onChange={() => onToggle()} />
        {item.title}
      </label>
    </li>
  );
});

const ITEMS = [
  { id: 'a', title: 'Купить хлеб' },
  { id: 'b', title: 'Написать тест' },
  { id: 'c', title: 'Позвонить маме' },
];

// Контракт: после клика по строке перерисовывается только она.
// Row можно менять (например, чтобы он сам передавал свой id), а Todo —
// сделать так, чтобы onToggle одна и та же функция между рендерами.
export default function Todo() {
  const [done, setDone] = useState({}); // { a: true, ... }

  const toggle = (id) => setDone({ ...done, [id]: !done[id] });

  return (
    <ul>
      {ITEMS.map((item) => (
        <Row key={item.id} item={item} checked={!!done[item.id]} onToggle={() => toggle(item.id)} />
      ))}
    </ul>
  );
}
`,
  solution: `
import { memo, useCallback, useState } from 'react';

const rowRenders = {};

const Row = memo(function Row({ item, checked, onToggle }) {
  rowRenders[item.id] = (rowRenders[item.id] || 0) + 1;
  return (
    <li>
      <label>
        <input type="checkbox" checked={checked} onChange={() => onToggle(item.id)} />
        {item.title}
      </label>
    </li>
  );
});

const ITEMS = [
  { id: 'a', title: 'Купить хлеб' },
  { id: 'b', title: 'Написать тест' },
  { id: 'c', title: 'Позвонить маме' },
];

export default function Todo() {
  const [done, setDone] = useState({});

  // функциональное обновление: не читаем done из замыкания, значит, зависимостей нет
  const toggle = useCallback((id) => {
    setDone((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  return (
    <ul>
      {ITEMS.map((item) => (
        <Row key={item.id} item={item} checked={!!done[item.id]} onToggle={toggle} />
      ))}
    </ul>
  );
}
`,
  tests: `
it('отмечает и снимает отметку', async () => {
  const user = userEvent.setup();
  render(<Todo />);
  const box = screen.getByLabelText('Написать тест');
  expect(box.checked).toBe(false);
  await user.click(box);
  expect(box.checked).toBe(true);
  await user.click(box);
  expect(box.checked).toBe(false);
});
it('строки независимы', async () => {
  const user = userEvent.setup();
  render(<Todo />);
  await user.click(screen.getByLabelText('Купить хлеб'));
  expect(screen.getByLabelText('Купить хлеб').checked).toBe(true);
  expect(screen.getByLabelText('Позвонить маме').checked).toBe(false);
});
it('клик по строке перерисовывает только её', async () => {
  const user = userEvent.setup();
  render(<Todo />);
  for (const k of Object.keys(rowRenders)) delete rowRenders[k];
  await user.click(screen.getByLabelText('Написать тест'));
  expect(rowRenders.b).toBe(1);
  expect(rowRenders.a || 0).toBe(0);
  expect(rowRenders.c || 0).toBe(0);
});
it('быстрые клики подряд по разным строкам не теряются', async () => {
  const user = userEvent.setup();
  render(<Todo />);
  await user.click(screen.getByLabelText('Купить хлеб'));
  await user.click(screen.getByLabelText('Написать тест'));
  expect(screen.getByLabelText('Купить хлеб').checked).toBe(true);
  expect(screen.getByLabelText('Написать тест').checked).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что ломает memo в строках', text: '`onToggle={() => toggle(item.id)}` — новая стрелка при каждом рендере `Todo`, поэтому у **каждой** `Row` prop `onToggle` «изменился», и `memo` не пропускает ни одну. Дополнительно `toggle` читает `done` из замыкания, а значит, каждый рендер — своя `toggle`.' },
      { title: 'Передавать id должна сама строка', text: 'Чтобы родитель отдал **одну** функцию всем строкам, id нельзя зашивать в стрелку. Пусть `Row` вызывает `onToggle(item.id)` — она и так знает свой `item`.', code: `onChange={() => onToggle(item.id)}` },
      { title: 'Сделай toggle независимой от замыкания', text: 'Если `toggle` читает `done`, придётся ставить `done` в зависимости `useCallback`, и функция будет меняться при каждом клике. Выход — функциональное обновление `setDone((prev) => …)`: React сам подставит актуальный state, а зависимостей не остаётся.', code: `const toggle = useCallback((id) => {\n  setDone((prev) => ({ ...prev, [id]: !prev[id] }));\n}, []);` },
      { title: 'Передай одну и ту же функцию', text: 'В JSX — `onToggle={toggle}` без стрелки. Теперь у `Row` не меняются ни `item` (элемент константы), ни `onToggle`; меняется только `checked` у нажатой строки, и перерисовывается только она.' },
    ],
    mistakes: [
      'Поставить `useCallback(..., [done])`: функция будет обновляться при каждом клике, и все строки снова перерисуются.',
      'Оставить в `Row` `onToggle()` без аргумента, а в `Todo` писать стрелку: тогда новая стрелка рождается в родителе, а `useCallback` не поможет.',
      'Мутировать `done` напрямую (`done[id] = true`): React не увидит новую ссылку и не обновит интерфейс.',
    ],
  },
  hints: [
    'Сравни, что получает `Row` на первом и втором рендере: какая из трёх prop каждый раз новая ссылка?',
    'Пусть `Row` сама вызывает `onToggle(item.id)` — тогда родителю не нужно создавать стрелку для каждой строки.',
    'Чтобы `useCallback` мог иметь пустые зависимости, используй `setDone((prev) => …)`.',
  ],
});
