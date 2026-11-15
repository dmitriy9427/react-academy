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

export const keyReset = playground({
  id: 'key-reset',
  env: 'react',
  title: 'key сбрасывает состояние: переключи пользователя в обеих колонках',
  code: `
import { useState } from 'react';

// Черновик сообщения: текст хранится в state самого компонента.
function Draft({ user }) {
  const [text, setText] = useState('');
  return (
    <div>
      <p>Пишем для: <b>{user}</b></p>
      <textarea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="черновик"
      />
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState('Аня');
  return (
    <div>
      <button onClick={() => setUser('Аня')}>Аня</button>{' '}
      <button onClick={() => setUser('Борис')}>Борис</button>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 8 }}>
        <div>
          <strong>без key ✗</strong>
          <Draft user={user} />
        </div>
        <div>
          <strong>key = user ✓</strong>
          <Draft key={user} user={user} />
        </div>
      </div>
    </div>
  );
}
`,
});

export const siblingsQuiz = quiz({
  id: 'keys-siblings-unique',
  level: 'J',
  question: 'Два разных списка на одной странице используют одни и те же ключи: в первом key=1, 2, 3 и во втором тоже key=1, 2, 3. Это проблема?',
  options: [
    { text: 'Нет: ключ должен быть уникальным только среди соседей, то есть среди элементов одного массива', correct: true, explain: 'React сопоставляет детей внутри одного родителя. Списки в разных родителях друг про друга не знают, поэтому одинаковые ключи в них безопасны.' },
    { text: 'Да: ключ должен быть уникальным на всей странице', explain: 'Нет, уникальность глобальная не нужна. Достаточно, чтобы внутри одного списка двух одинаковых ключей не было.' },
    { text: 'Да, но только если списки лежат внутри одного компонента', explain: 'Важен не компонент, а родитель в дереве: два `ul` — два разных родителя, у каждого свой набор ключей.' },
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
  walkthrough: {
    steps: [
      { title: 'Что хранить в state', text: 'Список задач — массив объектов `{ id, title, done }` — и отдельно текст из поля ввода. Счётчик «Осталось» в state **не храним**: его можно посчитать из списка (производное значение, см. урок про state).' },
      { title: 'Добавление', text: 'Форма с `onSubmit` ловит и клик по кнопке, и Enter. Внутри: `e.preventDefault()`, `trim()` и проверка на пустоту, затем новый массив через spread и очистка поля. Id создаём **здесь, в обработчике** — один раз при создании задачи, а не при каждом рендере.', code: `setTodos((prev) => [...prev, { id: crypto.randomUUID(), title, done: false }]);` },
      { title: 'Переключение и удаление', text: 'Переключение — `map`: для нужной задачи возвращаем **новый** объект `{ ...t, done: !t.done }`, остальные оставляем как есть. Удаление — `filter` по id.', code: `prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t))` },
      { title: 'Разметка списка', text: 'Каждый `li` получает `key={t.id}`: ключ — на самом внешнем элементе внутри `map`. Счётчик: `todos.filter((t) => !t.done).length` прямо в теле компонента.' },
    ],
    mistakes: [
      'Ключ — индекс или текст задачи: после удаления из середины состояние чекбоксов «съедет», а два одинаковых текста дадут повторяющиеся ключи.',
      '`todos.push(item); setTodos(todos)` — тот же массив, React не видит изменения и не перерисовывает.',
      'Хранить «Осталось» в отдельном state: после удаления он разойдётся со списком.',
    ],
  },
  hints: [
    'Форма с `onSubmit` + `e.preventDefault()` — тогда сработают и кнопка, и Enter.',
    'Ключ — сгенерированный id (`crypto.randomUUID()`), а не индекс и не текст (тексты могут повторяться).',
    'Переключение — `map` с новым объектом для нужной задачи, удаление — `filter`. «Осталось» — производное значение.',
  ],
});

export const keyMatch = exercise({
  id: 'keys-match-children',
  title: '🔧 Сопоставление детей по ключам',
  level: 'S',
  starter: `
// matchChildren(oldKeys, newKeys) — упрощённая модель того, что React делает со списком детей.
// oldKeys и newKeys — массивы ключей (числа или строки) до и после рендера, порядок = порядок на экране.
// Верни объект с четырьмя массивами:
//   created — ключи, которых раньше не было (в порядке newKeys)
//   removed — ключи, которых больше нет (в порядке oldKeys)
//   kept    — ключи, которые были и остались: экземпляр и его state сохраняются (в порядке newKeys)
//   moved   — те из kept, которые React реально переносит в DOM (правило ниже), в порядке newKeys
// Правило переноса: идём по newKeys слева направо и помним lastPlaced — наибольший старый индекс среди
// элементов, оставшихся на месте (сначала 0). Для сохранённого ключа берём его индекс в oldKeys:
//   меньше lastPlaced -> ключ переносится (moved), lastPlaced не меняется;
//   иначе -> остаётся на месте, lastPlaced становится равным этому индексу.
// Если в oldKeys или newKeys есть повторяющийся ключ — выбрось Error.
function matchChildren(oldKeys, newKeys) {
  return { created: [], removed: [], kept: [], moved: [] };
}
`,
  solution: `
function assertUnique(keys) {
  const seen = new Set();
  for (const k of keys) {
    if (seen.has(k)) throw new Error('Duplicate key ' + String(k));
    seen.add(k);
  }
}

function matchChildren(oldKeys, newKeys) {
  assertUnique(oldKeys);
  assertUnique(newKeys);

  const oldIndex = new Map(oldKeys.map((k, i) => [k, i]));
  const newSet = new Set(newKeys);

  const created = [];
  const kept = [];
  const moved = [];
  let lastPlaced = 0;

  for (const key of newKeys) {
    if (!oldIndex.has(key)) {
      created.push(key);
      continue;
    }
    kept.push(key);
    const was = oldIndex.get(key);
    if (was < lastPlaced) moved.push(key);
    else lastPlaced = was;
  }

  const removed = oldKeys.filter((k) => !newSet.has(k));
  return { created, removed, kept, moved };
}
`,
  tests: `
it('одинаковые списки: ничего не меняется', () => {
  expect(matchChildren(['a', 'b'], ['a', 'b'])).toEqual({ created: [], removed: [], kept: ['a', 'b'], moved: [] });
});
it('пустые списки', () => {
  expect(matchChildren([], [])).toEqual({ created: [], removed: [], kept: [], moved: [] });
  expect(matchChildren([], ['a'])).toEqual({ created: ['a'], removed: [], kept: [], moved: [] });
  expect(matchChildren(['a'], [])).toEqual({ created: [], removed: ['a'], kept: [], moved: [] });
});
it('вставка в начало с id-ключами: создан один, остальные сохранены и не двигаются', () => {
  expect(matchChildren([1, 2], [3, 1, 2])).toEqual({ created: [3], removed: [], kept: [1, 2], moved: [] });
});
it('вставка в начало с ключами-индексами: «создан» последний слот, все прежние слоты сохранены', () => {
  expect(matchChildren([0, 1], [0, 1, 2])).toEqual({ created: [2], removed: [], kept: [0, 1], moved: [] });
});
it('удаление из середины', () => {
  expect(matchChildren(['a', 'b', 'c'], ['a', 'c'])).toEqual({ created: [], removed: ['b'], kept: ['a', 'c'], moved: [] });
});
it('замена всех ключей: старые удалены, новые созданы, сохранённых нет', () => {
  const r = matchChildren([0.1, 0.2], [0.3, 0.4]);
  expect(r).toEqual({ created: [0.3, 0.4], removed: [0.1, 0.2], kept: [], moved: [] });
});
it('последний элемент уехал в начало: переносятся все остальные', () => {
  expect(matchChildren(['A', 'B', 'C', 'D'], ['D', 'A', 'B', 'C'])).toEqual({
    created: [], removed: [], kept: ['D', 'A', 'B', 'C'], moved: ['A', 'B', 'C'],
  });
});
it('первый элемент уехал в конец: переносится только он', () => {
  expect(matchChildren(['A', 'B', 'C', 'D'], ['B', 'C', 'D', 'A'])).toEqual({
    created: [], removed: [], kept: ['B', 'C', 'D', 'A'], moved: ['A'],
  });
});
it('разворот списка', () => {
  expect(matchChildren(['A', 'B', 'C'], ['C', 'B', 'A']).moved).toEqual(['B', 'A']);
});
it('смесь: создание, удаление и перенос в одном рендере', () => {
  expect(matchChildren(['a', 'b', 'c', 'd'], ['d', 'x', 'a', 'c'])).toEqual({
    created: ['x'], removed: ['b'], kept: ['d', 'a', 'c'], moved: ['a', 'c'],
  });
});
it('повторяющийся ключ — ошибка', () => {
  expect(() => matchChildren(['a', 'b'], ['a', 'a'])).toThrow();
  expect(() => matchChildren(['a', 'a'], ['a'])).toThrow();
});
it('не мутирует входные массивы', () => {
  const o = ['a', 'b', 'c'];
  const n = ['c', 'a'];
  matchChildren(o, n);
  expect(o).toEqual(['a', 'b', 'c']);
  expect(n).toEqual(['c', 'a']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем модель', text: 'Эта функция — ключевая часть того, что React делает со списком: «кто остался, кого создать, кого убрать, кого переставить». Если понимаешь её, понимаешь, почему индекс и `Math.random()` — плохие ключи.' },
      { title: 'Быстрый поиск по старому списку', text: 'Для каждого нового ключа нужно спросить «а он раньше был, и на каком месте?». Перебирать `oldKeys` каждый раз медленно; заведи `Map` «ключ → старый индекс» и `Set` новых ключей.', code: `const oldIndex = new Map(oldKeys.map((k, i) => [k, i]));` },
      { title: 'Проход по новому списку', text: 'Идём по `newKeys` слева направо. Нет в `oldIndex` — ключ новый (`created`). Есть — он сохранён (`kept`), а дальше проверяем правило переноса со старым индексом `was` и `lastPlaced`.', code: `if (was < lastPlaced) moved.push(key);\nelse lastPlaced = was;` },
      { title: 'Удалённые и дубликаты', text: '`removed` — те из `oldKeys`, которых нет в новом `Set`. А повтор ключа проверяем заранее простым `Set`: если ключ уже видели — `throw`.' },
    ],
    mistakes: [
      'Считать «перенесённым» любой ключ, чей индекс изменился: при вставке в начало с id-ключами у всех старых индекс вырос, но переносить их не нужно.',
      'Обновлять `lastPlaced` и для перенесённых ключей: тогда после `D, A, B, C` перенесётся только `A`, а на деле — `A, B, C`.',
      'Искать ключ через `oldKeys.indexOf` внутри цикла: работает, но O(n²), а решение с `Map` линейное.',
    ],
  },
  hints: [
    'Сначала проверь дубликаты, потом заведи `Map` из ключа в старый индекс.',
    'Один цикл по `newKeys` даёт `created`, `kept` и `moved`; `removed` — отдельный `filter` по `oldKeys`.',
    'Правило переноса: `was < lastPlaced` → в `moved`, иначе `lastPlaced = was`. Начни с `lastPlaced = 0`.',
  ],
});

export const randomKeyBug = exercise({
  id: 'keys-random-key-bug',
  title: 'Поле теряет фокус после каждой буквы',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

// Заметки о людях: в каждой строке поле, текст хранится в state родителя.
// Баг: после каждой набранной буквы фокус пропадает, печатать можно только по одной букве.
const PEOPLE = [
  { id: 1, name: 'Аня' },
  { id: 2, name: 'Борис' },
];

export default function Notes() {
  const [notes, setNotes] = useState({ 1: '', 2: '' });

  return (
    <ul>
      {PEOPLE.map((p) => (
        <li key={Math.random()}>
          <label>
            Заметка про {p.name}
            <input
              value={notes[p.id]}
              onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
            />
          </label>
        </li>
      ))}
    </ul>
  );
}
`,
  solution: `
import { useState } from 'react';

const PEOPLE = [
  { id: 1, name: 'Аня' },
  { id: 2, name: 'Борис' },
];

export default function Notes() {
  const [notes, setNotes] = useState({ 1: '', 2: '' });

  return (
    <ul>
      {PEOPLE.map((p) => (
        <li key={p.id}>
          <label>
            Заметка про {p.name}
            <input
              value={notes[p.id]}
              onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
            />
          </label>
        </li>
      ))}
    </ul>
  );
}
`,
  tests: `
it('можно набрать слово целиком', async () => {
  const user = userEvent.setup();
  render(<Notes />);
  await user.type(screen.getByLabelText('Заметка про Аня'), 'любит кофе');
  expect(screen.getByLabelText('Заметка про Аня').value).toBe('любит кофе');
});
it('поле — тот же DOM-элемент после ввода (его не пересоздали)', async () => {
  const user = userEvent.setup();
  render(<Notes />);
  const before = screen.getByLabelText('Заметка про Борис');
  await user.type(before, 'ab');
  expect(screen.getByLabelText('Заметка про Борис')).toBe(before);
});
it('текст в одном поле не попадает в другое', async () => {
  const user = userEvent.setup();
  render(<Notes />);
  await user.type(screen.getByLabelText('Заметка про Аня'), 'x');
  await user.type(screen.getByLabelText('Заметка про Борис'), 'yz');
  expect(screen.getByLabelText('Заметка про Аня').value).toBe('x');
  expect(screen.getByLabelText('Заметка про Борис').value).toBe('yz');
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизведи', text: 'Начни печатать в поле: после первой буквы курсор пропадает. Значит, после ввода что-то заново создаёт поле, а не обновляет.' },
      { title: 'Что происходит при вводе', text: '`onChange` вызывает `setNotes` → компонент рендерится заново → `map` строит новые элементы. Если у элементов ключи разные, React решает, что это **другие** элементы.' },
      { title: 'Найди причину', text: '`key={Math.random()}` даёт новое число на каждом рендере. Для React старые ключи исчезли, новые появились: старые `li` вместе с полями удаляются из DOM, создаются новые. Удалённое поле с фокусом — фокус потерян.' },
      { title: 'Исправь', text: 'Ключ должен быть стабильным и привязанным к данным: `key={p.id}`. Тогда при каждом рендере ключ тот же, и React сохраняет и `li`, и поле, и фокус.', code: `<li key={p.id}>` },
    ],
    mistakes: [
      'Заменить `Math.random()` на `crypto.randomUUID()` прямо в `key`: это та же проблема, значение новое на каждом рендере.',
      'Поставить ключ на внутренний элемент (`label` или `input`), а не на `li`: ключ нужен самому внешнему элементу внутри `map`.',
    ],
  },
  hints: [
    'Проверь, чем отличаются ключи у одной и той же строки в двух подряд идущих рендерах.',
    'Что в данных людей не меняется со временем? Его и используй как ключ.',
  ],
});

export const reorderList = exercise({
  id: 'keys-reorder-list',
  title: 'Плейлист: переставить и отсортировать',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

const INITIAL = [
  { id: 1, title: 'Чарли' },
  { id: 2, title: 'Альфа' },
  { id: 3, title: 'Браво' },
];

// Playlist: список <ul>, каждая песня — <li>:
//   <span> с названием, поле <input aria-label="Заметка <название>"> (не управляемое — просто поле),
//   кнопки «Вверх <название>» и «Вниз <название>» (у первой «Вверх» и у последней «Вниз» — disabled).
// Над списком две кнопки: «Сортировать А–Я» (по названию, localeCompare) и «Исходный порядок».
// Требования: массив в state не мутировать; заметка, которую ввели в поле, едет вместе с песней.
export default function Playlist() {
  const [songs, setSongs] = useState(INITIAL);
  return null;
}
`,
  solution: `
import { useState } from 'react';

const INITIAL = [
  { id: 1, title: 'Чарли' },
  { id: 2, title: 'Альфа' },
  { id: 3, title: 'Браво' },
];

export default function Playlist() {
  const [songs, setSongs] = useState(INITIAL);

  function move(index, delta) {
    setSongs((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  return (
    <div>
      <button onClick={() => setSongs((prev) => prev.toSorted((a, b) => a.title.localeCompare(b.title, 'ru')))}>
        Сортировать А–Я
      </button>
      <button onClick={() => setSongs(INITIAL)}>Исходный порядок</button>
      <ul>
        {songs.map((s, i) => (
          <li key={s.id}>
            <span>{s.title}</span>
            <input aria-label={'Заметка ' + s.title} />
            <button disabled={i === 0} onClick={() => move(i, -1)}>Вверх {s.title}</button>
            <button disabled={i === songs.length - 1} onClick={() => move(i, 1)}>Вниз {s.title}</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
`,
  tests: `
const titles = () => screen.getAllByRole('listitem').map((li) => li.querySelector('span').textContent);
const click = (user, name) => user.click(screen.getByRole('button', { name }));

it('показывает песни в исходном порядке', () => {
  render(<Playlist />);
  expect(titles()).toEqual(['Чарли', 'Альфа', 'Браво']);
});
it('«Вверх» и «Вниз» меняют соседние', async () => {
  const user = userEvent.setup();
  render(<Playlist />);
  await click(user, 'Вверх Браво');
  expect(titles()).toEqual(['Чарли', 'Браво', 'Альфа']);
  await click(user, 'Вниз Чарли');
  expect(titles()).toEqual(['Браво', 'Чарли', 'Альфа']);
});
it('на краях кнопки выключены', async () => {
  const user = userEvent.setup();
  render(<Playlist />);
  expect(screen.getByRole('button', { name: 'Вверх Чарли' }).disabled).toBe(true);
  expect(screen.getByRole('button', { name: 'Вниз Браво' }).disabled).toBe(true);
  await click(user, 'Вниз Браво');
  expect(titles()).toEqual(['Чарли', 'Альфа', 'Браво']);
});
it('заметка едет вместе с песней (тот же DOM-элемент)', async () => {
  const user = userEvent.setup();
  render(<Playlist />);
  const field = screen.getByLabelText('Заметка Чарли');
  await user.type(field, 'хит');
  await click(user, 'Вниз Чарли');
  expect(titles()).toEqual(['Альфа', 'Чарли', 'Браво']);
  expect(screen.getByLabelText('Заметка Чарли')).toBe(field);
  expect(screen.getByLabelText('Заметка Чарли').value).toBe('хит');
});
it('сортирует по алфавиту', async () => {
  const user = userEvent.setup();
  render(<Playlist />);
  await click(user, 'Сортировать А–Я');
  expect(titles()).toEqual(['Альфа', 'Браво', 'Чарли']);
});
it('«Исходный порядок» возвращает начальный список даже после сортировки', async () => {
  const user = userEvent.setup();
  render(<Playlist />);
  await click(user, 'Сортировать А–Я');
  await click(user, 'Исходный порядок');
  expect(titles()).toEqual(['Чарли', 'Альфа', 'Браво']);
  await click(user, 'Сортировать А–Я');
  await click(user, 'Исходный порядок');
  expect(titles()).toEqual(['Чарли', 'Альфа', 'Браво']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Разметка и ключи', text: 'Сначала нарисуй список: `songs.map((s, i) => <li key={s.id}>…</li>)`. Ключ — `id`, потому что порядок будет меняться, а заметка в поле должна ехать вместе со своей песней.' },
      { title: 'Перестановка двух соседних', text: 'Функция `move(index, delta)` копирует массив (`[...prev]`) и меняет два элемента местами. Копия нужна: если поменять элементы в самом `prev`, React получит ту же ссылку и ничего не перерисует.', code: `const next = [...prev];\n[next[index], next[target]] = [next[target], next[index]];` },
      { title: 'Границы', text: 'У первой песни `disabled={i === 0}` на «Вверх», у последней — на «Вниз». А в `move` страховка: если `target` вышел за массив, возвращаем `prev` без изменений.' },
      { title: 'Сортировка и сброс', text: '`toSorted` возвращает **новый** отсортированный массив и не трогает старый. А `sort` сортирует сам массив: если он же лежит в `INITIAL`, «Исходный порядок» перестанет работать.', code: `prev.toSorted((a, b) => a.title.localeCompare(b.title, 'ru'))` },
    ],
    mistakes: [
      '`songs.sort(...)` и затем `setSongs(songs)`: массив тот же, React не перерисует, а `INITIAL` испорчен.',
      '`key={i}`: после перестановки заметка останется на месте строки и «съедет» на чужую песню.',
      'Переставлять через `swap` прямо в `songs` и вызывать `setSongs([...songs])`: список обновится, но `INITIAL` (тот же массив в первом рендере) уже изменён.',
    ],
  },
  hints: [
    'Для перестановки: скопируй массив, поменяй два элемента местами, верни копию.',
    'Для сортировки используй `toSorted`, а не `sort`: в Node 20+ и современных браузерах он есть.',
    'Если заметка не едет с песней — проверь, что стоит в `key`.',
  ],
});
