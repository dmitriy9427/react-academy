import { exercise, quiz } from '../../src/data/types';

export const shallowEqual = exercise({
  id: 'perf-shallow-equal',
  title: 'shallowEqual — как memo сравнивает пропсы',
  level: 'J',
  starter: `
// shallowEqual(a, b) → true, если объекты «равны на один уровень»:
// - одинаковый набор собственных ключей
// - значения по каждому ключу равны по Object.is (NaN равен NaN, +0 не равен -0)
// - если сами a и b равны по Object.is — сразу true
// - null / не-объекты сравниваются только по Object.is
function shallowEqual(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}
`,
  solution: `
function shallowEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;

  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;

  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key) || !Object.is(a[key], b[key])) return false;
  }
  return true;
}
`,
  tests: `
it('одинаковые примитивы в пропсах', () => {
  expect(shallowEqual({ id: 1, title: 'a' }, { id: 1, title: 'a' })).toBe(true);
});
it('та же ссылка — true', () => {
  const p = { list: [1] };
  expect(shallowEqual(p, p)).toBe(true);
});
it('вложенный объект — сравнивается по ссылке', () => {
  expect(shallowEqual({ style: { color: 'red' } }, { style: { color: 'red' } })).toBe(false);
  const style = { color: 'red' };
  expect(shallowEqual({ style }, { style })).toBe(true);
});
it('новая функция — другие пропсы', () => {
  expect(shallowEqual({ onClick: () => {} }, { onClick: () => {} })).toBe(false);
});
it('разный набор ключей', () => {
  expect(shallowEqual({ a: 1 }, { a: 1, b: undefined })).toBe(false);
  expect(shallowEqual({ a: undefined }, { b: undefined })).toBe(false);
});
it('Object.is: NaN и -0', () => {
  expect(shallowEqual({ n: NaN }, { n: NaN })).toBe(true);
  expect(shallowEqual({ z: 0 }, { z: -0 })).toBe(false);
});
it('null и примитивы', () => {
  expect(shallowEqual(null, null)).toBe(true);
  expect(shallowEqual(null, {})).toBe(false);
  expect(shallowEqual(1, 1)).toBe(true);
});
it('порядок ключей не важен', () => {
  expect(shallowEqual({ a: 1, b: 2 }, { b: 2, a: 1 })).toBe(true);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем «поверхностно»',
        text: '`memo` вызывается на **каждом** рендере родителя, поэтому сравнение должно быть дешёвым. Глубокое сравнение больших пропсов может стоить дороже самого рендера. Поэтому React сравнивает только верхний уровень, и каждое значение — по ссылке.',
      },
      {
        title: 'Быстрый выход',
        text: 'Если это одна и та же ссылка (или равные примитивы) — сравнивать нечего. `Object.is` — то же сравнение, что React использует для state и deps.',
        code: `if (Object.is(a, b)) return true;
if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;`,
      },
      {
        title: 'Ключи',
        text: 'Разное число ключей — разные пропсы. Ключ `b: undefined` — тоже ключ: проверка длины это ловит.',
        code: `const keysA = Object.keys(a);
const keysB = Object.keys(b);
if (keysA.length !== keysB.length) return false;`,
      },
      {
        title: 'Значения по ссылке',
        text: 'Для каждого ключа a: он должен быть **собственным** ключом b, а значения — равны по `Object.is`. Новый объект `{ color: "red" }` с теми же полями — уже другое значение.',
        code: `for (const key of keysA) {
  if (!Object.prototype.hasOwnProperty.call(b, key) || !Object.is(a[key], b[key])) return false;
}`,
      },
    ],
    mistakes: [
      '`JSON.stringify` — зависит от порядка ключей, теряет функции и `undefined`, `NaN` превращает в `null`, и это глубокое (дорогое) сравнение.',
      '`===` вместо `Object.is` — `NaN !== NaN`, и memo никогда не пропустит рендер с NaN в пропсах.',
      'Проверять только длину и `a[key] === b[key]` — `{ a: undefined }` и `{ b: undefined }` окажутся равными.',
    ],
  },
  hints: [
    'Начни с `Object.is(a, b)`, потом отсеки null и не-объекты.',
    'Сравни число ключей, затем пройди по ключам a и проверь `hasOwnProperty` в b и `Object.is` значений.',
  ],
});

export const memoQuiz = quiz({
  id: 'perf-memo-useless',
  level: 'M',
  question: 'Row обёрнут в memo, но перерисовывается при каждом рендере List. Почему? (несколько вариантов)',
  code: `const Row = memo(function Row({ item, style, onSelect, children }) { /* … */ });

function List({ items }) {
  const [query, setQuery] = useState('');
  return items.map((item) => (
    <Row key={item.id} item={item} style={{ padding: 4 }} onSelect={() => select(item.id)}>
      <Icon />
    </Row>
  ));
}`,
  options: [
    { text: '`style={{ padding: 4 }}` — новый объект на каждом рендере', correct: true, explain: 'Литерал объекта в JSX создаёт новую ссылку; shallowEqual видит другое значение. Вынеси константу за пределы компонента.' },
    { text: '`onSelect={() => …}` — новая функция на каждом рендере', correct: true, explain: 'Стрелка в JSX — новая функция. Нужен `useCallback` (и тогда передавать id отдельно) или стабильный обработчик.' },
    { text: '`<Icon />` в children — новый React-элемент', correct: true, explain: 'children — обычный проп, а JSX-элемент — новый объект при каждом рендере. memo с children почти никогда не срабатывает.' },
    { text: '`item` — объект, memo не сравнивает объекты', explain: 'Сравнивает — по ссылке. Если items не пересоздаётся, `item` та же ссылка, и этот проп не мешает.' },
    { text: '`key` меняется при каждом рендере', explain: '`key={item.id}` стабилен. Да и key — не проп: memo его не видит, он влияет на сопоставление элементов.' },
  ],
});

export const memoFix = exercise({
  id: 'perf-memo-fix',
  title: 'memo, который не работает',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { memo, useCallback, useState } from 'react';

let rowRenders = 0; // не удаляй — по нему тесты считают рендеры строк

const Row = memo(function Row({ todo, onToggle, style }) {
  rowRenders++;
  return (
    <li style={style}>
      <label>
        <input type="checkbox" checked={todo.done} onChange={() => onToggle(todo.id)} />
        {todo.title}
      </label>
    </li>
  );
});

// Ввод в поле фильтра перерисовывает ВСЕ строки, хотя они обёрнуты в memo.
// Клик по чекбоксу — тоже все строки, а должна только одна.
export default function TodoList({ initial }) {
  const [todos, setTodos] = useState(initial);
  const [note, setNote] = useState('');

  const toggle = (id) => {
    setTodos(todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  };

  return (
    <>
      <input aria-label="Заметка" value={note} onChange={(e) => setNote(e.target.value)} />
      <ul>
        {todos.map((t) => (
          <Row key={t.id} todo={t} onToggle={toggle} style={{ padding: 4 }} />
        ))}
      </ul>
    </>
  );
}
`,
  solution: `
import { memo, useCallback, useState } from 'react';

let rowRenders = 0;

const rowStyle = { padding: 4 };

const Row = memo(function Row({ todo, onToggle, style }) {
  rowRenders++;
  return (
    <li style={style}>
      <label>
        <input type="checkbox" checked={todo.done} onChange={() => onToggle(todo.id)} />
        {todo.title}
      </label>
    </li>
  );
});

export default function TodoList({ initial }) {
  const [todos, setTodos] = useState(initial);
  const [note, setNote] = useState('');

  // функциональное обновление — колбэку не нужен todos в замыкании, deps пустые
  const toggle = useCallback((id) => {
    setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }, []);

  return (
    <>
      <input aria-label="Заметка" value={note} onChange={(e) => setNote(e.target.value)} />
      <ul>
        {todos.map((t) => (
          <Row key={t.id} todo={t} onToggle={toggle} style={rowStyle} />
        ))}
      </ul>
    </>
  );
}
`,
  tests: `
const initial = [
  { id: 1, title: 'Купить хлеб', done: false },
  { id: 2, title: 'Позвонить маме', done: false },
  { id: 3, title: 'Сделать ДЗ', done: true },
];

it('ввод в заметку не перерисовывает строки', () => {
  render(<TodoList initial={initial} />);
  rowRenders = 0;
  fireEvent.change(screen.getByLabelText('Заметка'), { target: { value: 'x' } });
  expect(rowRenders).toBe(0);
});
it('переключение чекбокса перерисовывает только эту строку', () => {
  render(<TodoList initial={initial} />);
  rowRenders = 0;
  fireEvent.click(screen.getByLabelText('Позвонить маме'));
  expect(rowRenders).toBe(1);
  expect(screen.getByLabelText('Позвонить маме').checked).toBe(true);
});
it('два переключения подряд не теряют друг друга', () => {
  render(<TodoList initial={initial} />);
  fireEvent.click(screen.getByLabelText('Купить хлеб'));
  fireEvent.click(screen.getByLabelText('Сделать ДЗ'));
  expect(screen.getByLabelText('Купить хлеб').checked).toBe(true);
  expect(screen.getByLabelText('Сделать ДЗ').checked).toBe(false);
});
it('стиль строки сохранён', () => {
  render(<TodoList initial={initial} />);
  expect(screen.getAllByRole('listitem')[0].style.padding).toBe('4px');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Найди нестабильные пропсы',
        text: '`memo` пропускает рендер, только если **все** пропсы равны по `Object.is`. У Row их три: `todo` (стабилен — тот же объект, пока строку не трогали), `onToggle` и `style`. Последние два пересоздаются на каждом рендере TodoList.',
      },
      {
        title: 'Объект стиля — константа',
        text: 'Значение не зависит ни от пропсов, ни от state — вынеси его из компонента. Это бесплатно, в отличие от `useMemo`.',
        code: `const rowStyle = { padding: 4 };
// …
<Row key={t.id} todo={t} onToggle={toggle} style={rowStyle} />`,
      },
      {
        title: 'Колбэк — useCallback',
        text: 'Если просто обернуть старый `toggle` в `useCallback(…, [todos])`, ссылка всё равно будет меняться после каждого переключения — и снова перерисуются все строки. Функциональное обновление `setTodos(prev => …)` убирает `todos` из замыкания, deps становятся пустыми.',
        code: `const toggle = useCallback((id) => {
  setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
}, []);`,
      },
      {
        title: 'Почему перерисуется ровно одна строка',
        text: '`map` возвращает **тот же** объект для нетронутых задач и новый — только для переключённой. Иммутабельное обновление и `memo` работают в паре: новая ссылка = «что-то изменилось».',
      },
    ],
    mistakes: [
      '`useCallback(toggle, [todos])` — колбэк меняется при каждом изменении списка, выигрыша почти нет.',
      '`useMemo(() => ({ padding: 4 }), [])` — работает, но константа вне компонента проще и дешевле.',
      'Мутировать `todo.done = !todo.done` — ссылка та же, memo пропустит рендер, и чекбокс не обновится.',
    ],
  },
  hints: [
    'Какие пропсы Row новые на каждом рендере? Их два.',
    'Стиль вынеси в константу; для колбэка используй `useCallback` с функциональным `setTodos(prev => …)`.',
  ],
});

export const moveStateDown = exercise({
  id: 'perf-move-state-down',
  title: 'Без memo: опусти состояние вниз',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

let chartRenders = 0; // не удаляй

function ExpensiveChart() {
  chartRenders++;
  return <div>📈 Тяжёлый график</div>;
}

// Каждое движение мыши перерисовывает ExpensiveChart.
// Исправь БЕЗ memo/useMemo: перенеси быстро меняющийся state туда, где он нужен.
// Поведение: подпись «x: N» показывает координату мыши над областью.
export default function Dashboard() {
  const [x, setX] = useState(0);
  return (
    <div>
      <div data-testid="area" onMouseMove={(e) => setX(e.clientX)} style={{ height: 40 }}>
        x: {x}
      </div>
      <ExpensiveChart />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

let chartRenders = 0;

function ExpensiveChart() {
  chartRenders++;
  return <div>📈 Тяжёлый график</div>;
}

// Состояние живёт в маленьком компоненте — его рендер не задевает соседей
function MouseTracker() {
  const [x, setX] = useState(0);
  return (
    <div data-testid="area" onMouseMove={(e) => setX(e.clientX)} style={{ height: 40 }}>
      x: {x}
    </div>
  );
}

export default function Dashboard() {
  return (
    <div>
      <MouseTracker />
      <ExpensiveChart />
    </div>
  );
}
`,
  tests: `
it('координата обновляется', () => {
  render(<Dashboard />);
  fireEvent.mouseMove(screen.getByTestId('area'), { clientX: 42 });
  expect(screen.getByTestId('area').textContent).toBe('x: 42');
});
it('график не перерисовывается при движении мыши', () => {
  render(<Dashboard />);
  chartRenders = 0;
  fireEvent.mouseMove(screen.getByTestId('area'), { clientX: 1 });
  fireEvent.mouseMove(screen.getByTestId('area'), { clientX: 2 });
  expect(chartRenders).toBe(0);
});
it('без memo', () => {
  expect(String(ExpensiveChart)).not.toContain('memo');
  expect(typeof ExpensiveChart).toBe('function');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Кто рендерится при setState',
        text: 'Рендер начинается с компонента, у которого изменился state, и идёт **вниз** по всем его детям. State `x` лежит в Dashboard — значит, при каждом движении мыши рендерится весь Dashboard вместе с графиком.',
      },
      {
        title: 'Опусти state туда, где он нужен',
        text: 'Координату показывает только верхняя полоска. Вынеси её вместе со state в отдельный компонент. Теперь `setX` перерисовывает MouseTracker, а ExpensiveChart — его **сосед**, не ребёнок, и не затрагивается.',
        code: `function MouseTracker() {
  const [x, setX] = useState(0);
  return (
    <div data-testid="area" onMouseMove={(e) => setX(e.clientX)} style={{ height: 40 }}>
      x: {x}
    </div>
  );
}`,
      },
      {
        title: 'Родитель без state',
        text: 'Dashboard стал просто раскладкой. Это структурное решение работает лучше memo: ничего не сравнивается, нечего забыть при рефакторинге.',
        code: `export default function Dashboard() {
  return (
    <div>
      <MouseTracker />
      <ExpensiveChart />
    </div>
  );
}`,
      },
    ],
    mistakes: [
      'Обернуть график в `memo` — сработает, но условие задачи и главный урок: сначала структура, потом мемоизация.',
      'Если state нужен обёртке, которая **оборачивает** тяжёлый блок, — передай тяжёлый блок как `children`: элемент создан родителем выше и сохраняет ссылку.',
    ],
  },
  hints: [
    'Кому на самом деле нужен `x`? Только полоске с подписью.',
    'Создай компонент MouseTracker со своим `useState` и поставь его рядом с графиком.',
  ],
});

export const memoizeOne = exercise({
  id: 'perf-memoize-one',
  title: 'memoizeOne — кэш последнего вызова, как useMemo',
  level: 'S',
  starter: `
// memoizeOne(fn, isEqual?) → memoized
// - помнит ТОЛЬКО последний вызов: аргументы, this и результат
// - если новые аргументы равны прошлым (та же длина, isEqual для каждого; по умолчанию Object.is)
//   и this тот же — возвращает сохранённый результат, fn не вызывает
// - если fn бросила исключение — ничего не кэшируется (следующий вызов снова зовёт fn)
// - memoized.clear() — забыть кэш
function memoizeOne(fn, isEqual = Object.is) {
  const cache = new Map();
  const memoized = function (...args) {
    const key = JSON.stringify(args);
    if (!cache.has(key)) cache.set(key, fn.apply(this, args));
    return cache.get(key);
  };
  memoized.clear = () => cache.clear();
  return memoized;
}
`,
  solution: `
function memoizeOne(fn, isEqual = Object.is) {
  let last = null; // { args, thisArg, result }

  const sameArgs = (a, b) => a.length === b.length && a.every((value, i) => isEqual(value, b[i]));

  const memoized = function (...args) {
    if (last && last.thisArg === this && sameArgs(args, last.args)) return last.result;
    // если fn бросит, last не перезапишется — и прошлый удачный вызов тоже забудем
    last = null;
    const result = fn.apply(this, args);
    last = { args, thisArg: this, result };
    return result;
  };
  memoized.clear = () => {
    last = null;
  };
  return memoized;
}
`,
  tests: `
it('повторный вызов с теми же аргументами берёт кэш', () => {
  const fn = vi.fn((a, b) => a + b);
  const m = memoizeOne(fn);
  expect(m(1, 2)).toBe(3);
  expect(m(1, 2)).toBe(3);
  expect(fn).toHaveBeenCalledTimes(1);
});
it('помнит только последний вызов', () => {
  const fn = vi.fn((a) => a * 2);
  const m = memoizeOne(fn);
  m(1); m(2); m(1);
  expect(fn).toHaveBeenCalledTimes(3);
});
it('объекты — по ссылке', () => {
  const fn = vi.fn((list) => list.length);
  const m = memoizeOne(fn);
  const list = [1, 2];
  m(list); m(list); m([1, 2]);
  expect(fn).toHaveBeenCalledTimes(2);
});
it('другое число аргументов — промах', () => {
  const fn = vi.fn(() => 1);
  const m = memoizeOne(fn);
  m(1); m(1, undefined);
  expect(fn).toHaveBeenCalledTimes(2);
});
it('свой isEqual', () => {
  const fn = vi.fn((p) => p.x);
  const m = memoizeOne(fn, (a, b) => a.x === b.x);
  m({ x: 1 }); m({ x: 1 });
  expect(fn).toHaveBeenCalledTimes(1);
});
it('учитывает this', () => {
  const fn = vi.fn(function () { return this.name; });
  const m = memoizeOne(fn);
  const a = { name: 'a', m };
  const b = { name: 'b', m };
  expect(a.m()).toBe('a');
  expect(b.m()).toBe('b');
});
it('исключение не кэшируется', () => {
  let fail = true;
  const fn = vi.fn(() => { if (fail) throw new Error('x'); return 'ok'; });
  const m = memoizeOne(fn);
  expect(() => m(1)).toThrow('x');
  fail = false;
  expect(m(1)).toBe('ok');
  expect(fn).toHaveBeenCalledTimes(2);
});
it('clear сбрасывает кэш', () => {
  const fn = vi.fn(() => 1);
  const m = memoizeOne(fn);
  m(1); m.clear(); m(1);
  expect(fn).toHaveBeenCalledTimes(2);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему один слот',
        text: '`useMemo` хранит ровно одно значение и deps прошлого рендера. Неограниченный кэш по всем аргументам — утечка памяти: в компоненте аргументы меняются постоянно. Кэш последнего вызова почти бесплатен и решает главную задачу — не пересчитывать, пока входы не изменились.',
      },
      {
        title: 'Сравнение аргументов',
        text: 'Как сравнение deps в React: длина и каждый элемент по `Object.is` (или своей функции).',
        code: `const sameArgs = (a, b) => a.length === b.length && a.every((value, i) => isEqual(value, b[i]));`,
      },
      {
        title: 'Попадание и промах',
        text: 'Попадание — тот же `this` и равные аргументы. При промахе сначала сбрасываем `last`, потом вызываем fn: если она бросит, в кэше не останется ни ошибки, ни устаревшего результата.',
        code: `if (last && last.thisArg === this && sameArgs(args, last.args)) return last.result;
last = null;
const result = fn.apply(this, args);
last = { args, thisArg: this, result };`,
      },
      {
        title: 'Обычная function, не стрелка',
        text: '`memoized` объявлен через `function`, чтобы получить `this` вызова и передать его в `fn.apply(this, args)`. Стрелка взяла бы `this` из места создания.',
      },
    ],
    mistakes: [
      '`JSON.stringify(args)` как ключ — функции и циклы ломают его, разные объекты с одинаковым содержимым совпадают, а сериализация больших данных дороже вычисления.',
      'Map по всем аргументам — растёт без предела.',
      'Забыть про `this` — метод, мемоизированный один раз на прототипе, вернёт результат другого объекта.',
    ],
  },
  hints: [
    'Храни одну запись `{ args, thisArg, result }`.',
    'Сравни длину аргументов и каждый через `isEqual`; не забудь `this`.',
    'Сбрасывай запись перед вызовом fn — тогда исключение не попадёт в кэш.',
  ],
});
