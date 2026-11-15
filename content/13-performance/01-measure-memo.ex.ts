import { exercise, predict, quiz } from '../../src/data/types';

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

export const profilerSummary = exercise({
  id: 'perf-profiler-summary',
  title: 'Свод по данным Profiler: кто тормозит',
  level: 'M',
  starter: `
// Компонент <Profiler id onRender> вызывает onRender после каждого коммита (применения изменений к DOM).
// Мы собрали вызовы в массив records. Каждая запись:
//   { id, phase, actualDuration, baseDuration, startTime, commitTime }
//   phase — 'mount' (первый показ), 'update' или 'nested-update' (все не-mount считаем обновлениями)
//   actualDuration — мс, сколько заняла отрисовка этого раза; baseDuration — мс «без мемоизации»
//
// summarize(records) → массив по одному объекту на каждый id:
//   { id, commits, mounts, updates, total, max, maxAt, saved }
//   commits — число записей; mounts / updates — сколько из них mount / не-mount
//   total — сумма actualDuration; max — наибольший actualDuration; maxAt — commitTime этой записи
//   (если наибольших несколько — берётся самая ранняя из них)
//   saved — доля сэкономленного: 1 - сумма(actual) / сумма(base), если сумма(base) > 0, иначе 0
//   total и saved округли до 2 знаков (Math.round(x * 100) / 100)
// Порядок: сначала самый большой total; при равенстве — по id по алфавиту.
function summarize(records) {
  return [];
}
`,
  solution: `
function summarize(records) {
  const byId = new Map();
  for (const r of records) {
    let g = byId.get(r.id);
    if (!g) {
      g = { id: r.id, commits: 0, mounts: 0, updates: 0, total: 0, max: -Infinity, maxAt: 0, base: 0 };
      byId.set(r.id, g);
    }
    g.commits++;
    if (r.phase === 'mount') g.mounts++;
    else g.updates++;
    g.total += r.actualDuration;
    g.base += r.baseDuration;
    if (r.actualDuration > g.max) {
      g.max = r.actualDuration;
      g.maxAt = r.commitTime;
    }
  }
  const round2 = (x) => Math.round(x * 100) / 100;
  return [...byId.values()]
    .map((g) => ({
      id: g.id,
      commits: g.commits,
      mounts: g.mounts,
      updates: g.updates,
      total: round2(g.total),
      max: g.max,
      maxAt: g.maxAt,
      saved: g.base > 0 ? round2(1 - g.total / g.base) : 0,
    }))
    .sort((a, b) => b.total - a.total || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
`,
  tests: `
const rec = (id, phase, actualDuration, baseDuration, commitTime) => ({
  id, phase, actualDuration, baseDuration, startTime: commitTime - actualDuration, commitTime,
});

it('пустой массив — пустой свод', () => {
  expect(summarize([])).toEqual([]);
});
it('считает коммиты, mount и update', () => {
  const [row] = summarize([
    rec('list', 'mount', 10, 10, 100),
    rec('list', 'update', 4, 10, 200),
    rec('list', 'nested-update', 2, 10, 300),
  ]);
  expect(row.commits).toBe(3);
  expect(row.mounts).toBe(1);
  expect(row.updates).toBe(2);
});
it('сумма, максимум и момент максимума', () => {
  const [row] = summarize([
    rec('chart', 'mount', 5, 5, 100),
    rec('chart', 'update', 30, 30, 250),
    rec('chart', 'update', 12.5, 30, 400),
  ]);
  expect(row.total).toBe(47.5);
  expect(row.max).toBe(30);
  expect(row.maxAt).toBe(250);
});
it('при равных максимумах maxAt — самая ранняя запись', () => {
  const [row] = summarize([
    rec('x', 'update', 7, 7, 100),
    rec('x', 'update', 7, 7, 200),
  ]);
  expect(row.maxAt).toBe(100);
});
it('saved: доля сэкономленного мемоизацией', () => {
  const [row] = summarize([
    rec('list', 'mount', 10, 10, 1),
    rec('list', 'update', 2, 10, 2),
  ]);
  // 1 - 12/20 = 0.4
  expect(row.saved).toBe(0.4);
});
it('saved = 0, если базовое время нулевое', () => {
  const [row] = summarize([rec('x', 'mount', 0, 0, 1)]);
  expect(row.saved).toBe(0);
});
it('сортировка по total по убыванию, затем по id', () => {
  const out = summarize([
    rec('b', 'mount', 5, 5, 1),
    rec('a', 'mount', 5, 5, 2),
    rec('c', 'mount', 9, 9, 3),
  ]);
  expect(out.map((r) => r.id)).toEqual(['c', 'a', 'b']);
});
it('округление total до двух знаков', () => {
  const [row] = summarize([
    rec('x', 'mount', 0.1, 1, 1),
    rec('x', 'update', 0.2, 1, 2),
  ]);
  expect(row.total).toBe(0.3);
});
it('не меняет входной массив', () => {
  const input = [rec('b', 'mount', 1, 1, 1), rec('a', 'mount', 2, 2, 2)];
  const copy = JSON.parse(JSON.stringify(input));
  summarize(input);
  expect(input).toEqual(copy);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что приходит от Profiler',
        text: 'Каждый вызов `onRender` — одна запись про один коммит. Сам по себе поток записей бесполезен: нужен свод «какой компонент съел больше времени». Это и есть `summarize`: сгруппировать по `id` и посчитать.',
      },
      {
        title: 'Группировка через Map',
        text: 'Для каждого `id` заводим накопитель. Первая запись создаёт его, остальные дополняют. `Map` помнит порядок вставки и ищет по ключу за O(1).',
        code: `let g = byId.get(r.id);
if (!g) { g = { id: r.id, commits: 0, /* … */ }; byId.set(r.id, g); }`,
      },
      {
        title: 'Максимум и момент максимума',
        text: 'Начинаем с `-Infinity`, чтобы любая запись (даже с 0 мс) стала первым максимумом. Вместе с `max` запоминаем `commitTime`: по нему в Performance-панели находят тот самый медленный коммит.',
        code: `if (r.actualDuration > g.max) { g.max = r.actualDuration; g.maxAt = r.commitTime; }`,
      },
      {
        title: 'Доля сэкономленного',
        text: '`baseDuration` — оценка «сколько заняло бы без мемоизации». Если сумма actual = 12, а сумма base = 20, мемоизация убрала 40 %: `1 - 12/20 = 0.4`. Делить на ноль нельзя — отдельная ветка.',
        code: `saved: g.base > 0 ? round2(1 - g.total / g.base) : 0`,
      },
      {
        title: 'Сортировка',
        text: 'Сначала дороже, при равенстве — по алфавиту, чтобы результат не зависел от порядка записей. `sort` меняет массив на месте, но мы сортируем свежий массив из `map`, а не входные данные.',
      },
    ],
    mistakes: [
      'Сортировать `records` напрямую — тесты проверяют, что входные данные не изменились.',
      'Начинать `max` с 0 — запись с отрицательным или нулевым временем тогда не «победит»; `-Infinity` честнее.',
      'Не округлять сумму: `0.1 + 0.2` в JS даёт `0.30000000000000004`, а не `0.3`.',
    ],
  },
  hints: [
    'Сгруппируй записи в `Map` по `id`, накапливая счётчики и суммы.',
    '`saved = 1 - сумма(actual) / сумма(base)` — но только когда сумма base больше нуля.',
    'Компаратор сортировки: `b.total - a.total || сравнение id`.',
  ],
});

export const contextMemoBug = exercise({
  id: 'perf-context-memo-bug',
  title: 'memo не спасает от контекста',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { createContext, memo, useContext, useState } from 'react';

let rowRenders = 0; // не удаляй — по нему тесты считают рендеры строк

const ThemeContext = createContext(null);

// Row в memo и без пропсов — но читает контекст.
const Row = memo(function Row({ label }) {
  const { theme } = useContext(ThemeContext);
  rowRenders++;
  return <li data-testid="row">{label}: {theme}</li>;
});

// Ввод в поле «Заметка» перерисовывает все строки, хотя тема не менялась.
// Переключение темы должно перерисовывать каждую строку ровно один раз.
export default function App() {
  const [theme, setTheme] = useState('light');
  const [note, setNote] = useState('');

  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <input aria-label="Заметка" value={note} onChange={(e) => setNote(e.target.value)} />
      <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>Тема</button>
      <ul>
        <Row label="A" />
        <Row label="B" />
        <Row label="C" />
      </ul>
    </ThemeContext.Provider>
  );
}
`,
  solution: `
import { createContext, memo, useContext, useMemo, useState } from 'react';

let rowRenders = 0;

const ThemeContext = createContext(null);

const Row = memo(function Row({ label }) {
  const { theme } = useContext(ThemeContext);
  rowRenders++;
  return <li data-testid="row">{label}: {theme}</li>;
});

export default function App() {
  const [theme, setTheme] = useState('light');
  const [note, setNote] = useState('');

  // значение контекста пересоздаётся только при смене темы
  const value = useMemo(() => ({ theme, setTheme }), [theme]);

  return (
    <ThemeContext.Provider value={value}>
      <input aria-label="Заметка" value={note} onChange={(e) => setNote(e.target.value)} />
      <button onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}>Тема</button>
      <ul>
        <Row label="A" />
        <Row label="B" />
        <Row label="C" />
      </ul>
    </ThemeContext.Provider>
  );
}
`,
  tests: `
it('ввод в заметку не перерисовывает строки', () => {
  render(<App />);
  rowRenders = 0;
  fireEvent.change(screen.getByLabelText('Заметка'), { target: { value: 'x' } });
  fireEvent.change(screen.getByLabelText('Заметка'), { target: { value: 'xy' } });
  expect(rowRenders).toBe(0);
});
it('смена темы перерисовывает каждую строку один раз и обновляет текст', () => {
  render(<App />);
  rowRenders = 0;
  fireEvent.click(screen.getByText('Тема'));
  expect(rowRenders).toBe(3);
  expect(screen.getAllByTestId('row').map((r) => r.textContent)).toEqual(['A: dark', 'B: dark', 'C: dark']);
});
it('тема переключается туда и обратно', () => {
  render(<App />);
  fireEvent.click(screen.getByText('Тема'));
  fireEvent.click(screen.getByText('Тема'));
  expect(screen.getAllByTestId('row')[0].textContent).toBe('A: light');
});
it('поле заметки сохраняет введённый текст', () => {
  render(<App />);
  fireEvent.change(screen.getByLabelText('Заметка'), { target: { value: 'привет' } });
  expect(screen.getByLabelText('Заметка').value).toBe('привет');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Кто читает контекст',
        text: '`memo` защищает от **пропсов**, но не от контекста. Компонент, вызвавший `useContext`, подписан на значение провайдера и перерисуется, как только оно сменится — какие бы пропсы ни были.',
      },
      {
        title: 'Откуда новое значение',
        text: '`value={{ theme, setTheme }}` — литерал объекта в JSX. App рендерится при каждом вводе в поле, значит каждый раз создаётся новый объект. React сравнивает значение контекста через `Object.is`, видит другую ссылку и считает, что контекст изменился.',
      },
      {
        title: 'Стабилизируем значение',
        text: '`useMemo` с deps `[theme]` возвращает тот же объект, пока тема не менялась. `setTheme` — функция из `useState`, её ссылка стабильна всегда, в deps она не нужна.',
        code: `const value = useMemo(() => ({ theme, setTheme }), [theme]);`,
      },
      {
        title: 'Проверка',
        text: 'Ввод в поле: App рендерится, но `value` — та же ссылка, подписчики не будят, а Row в `memo` без новых пропсов пропускается. Смена темы: `value` новое, все три Row обновляются один раз — так и должно быть.',
      },
    ],
    mistakes: [
      'Решать проблему ещё одним `memo` вокруг Row — он уже есть и не помогает: причина не в пропсах.',
      'Класть в deps `setTheme` — безвредно, но лишнее: сеттеры из `useState` стабильны.',
      'Забыть `useMemo` и вынести объект в константу вне компонента — тема станет неизменяемой.',
    ],
  },
  hints: [
    'Row без пропсов-объектов, а перерисовывается. Что ещё может его разбудить?',
    'Посмотри, что передаётся в `value` провайдера — создаётся ли оно заново на каждом рендере App?',
    'Оберни значение в `useMemo` с deps `[theme]`.',
  ],
});

export const profilerQuiz = quiz({
  id: 'perf-profiler-reading',
  level: 'M',
  question: 'В Profiler у списка `actualDuration` = 2 мс, а `baseDuration` = 40 мс. Что это значит?',
  options: [
    { text: 'Мемоизация сработала: большая часть потомков в этом коммите не рендерилась', correct: true, explain: '`baseDuration` — оценка «сколько заняло бы без оптимизаций», `actualDuration` — сколько заняло на самом деле. Разрыв 2 против 40 — это и есть выигрыш от `memo`/`useMemo`.' },
    { text: 'Список тормозит: 40 мс — время, которое пользователь ждал', explain: 'Ждал он `actualDuration` (2 мс). 40 мс — гипотетическое худшее время.' },
    { text: 'Профайлер ошибся: base не может быть больше actual', explain: 'Может. После первого показа base почти всегда больше actual, если часть дерева пропущена.' },
    { text: 'Нужно добавить memo — иначе будет 40 мс', explain: 'Если memo уже есть, 2 мс как раз его результат. 40 мс — что было бы без него.' },
  ],
});

export const interviewPredict = predict({
  id: 'perf-memo-render-count',
  level: 'M',
  code: `// React.memo, Object.is на каждом пропсе
const calls = [];
const a = { id: 1 };
const sameProps = (p, q) => Object.keys(p).length === Object.keys(q).length
  && Object.keys(p).every((k) => Object.is(p[k], q[k]));

calls.push(sameProps({ item: a, n: 1 }, { item: a, n: 1 }));
calls.push(sameProps({ item: a }, { item: { id: 1 } }));
calls.push(sameProps({ n: NaN }, { n: NaN }));
calls.push(sameProps({ f: () => 1 }, { f: () => 1 }));
console.log(calls.join(' '));`,
  expected: ['true false true false'],
});
