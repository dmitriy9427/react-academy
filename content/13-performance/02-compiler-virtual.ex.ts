import { exercise, quiz } from '../../src/data/types';

export const compilerQuiz = quiz({
  id: 'perf-compiler-quiz',
  level: 'S',
  question: 'В каких компонентах React Compiler не сможет безопасно мемоизировать код (или код сломается после компиляции)?',
  code: `// A
function A({ items }) {
  items.sort((a, b) => a.price - b.price);
  return <List items={items} />;
}

// B
function B({ items }) {
  const sorted = items.toSorted((a, b) => a.price - b.price);
  return <List items={sorted} />;
}

// C
let renderCount = 0;
function C({ user }) {
  renderCount++;
  return <p>{user.name}</p>;
}

// D
function D({ user }) {
  const style = { color: user.vip ? 'gold' : 'gray' };
  return <p style={style}>{user.name}</p>;
}`,
  options: [
    {
      text: 'A — мутирует пропс `items` во время рендера',
      correct: true,
      explain: 'Компилятор считает пропсы неизменяемыми: если `items` та же ссылка, он вернёт закэшированный JSX. Мутация на месте ломает это допущение — родитель увидит переставленный массив, а кэш не узнает, что содержимое поменялось.',
    },
    {
      text: 'B — сортирует копию через `toSorted`',
      explain: 'Это чистый код: новое значение зависит только от `items`. Компилятор обернёт `sorted` и JSX в кэш по `items` — ровно то, что ты сделал бы руками через `useMemo`.',
    },
    {
      text: 'C — пишет в переменную модуля во время рендера',
      correct: true,
      explain: 'Побочный эффект в рендере нарушает правила React. После мемоизации рендер может быть пропущен, и счётчик начнёт врать; в StrictMode он и так удваивается. Компилятор с ESLint-плагином подсветит такой компонент и пропустит его.',
    },
    {
      text: 'D — создаёт объект `style` прямо в рендере',
      explain: 'Новый объект на каждый рендер — как раз то, что компилятор умеет: он закэширует `style` по `user.vip`, и ссылка станет стабильной. Руками это был бы `useMemo`.',
    },
  ],
});

export const fixedRange = exercise({
  id: 'perf-fixed-range',
  title: 'Окно виртуального списка: фиксированная высота',
  level: 'J',
  starter: `
// fixedRange({ scrollTop, viewportHeight, itemHeight, count, overscan })
//   → { start, end, offsetY, totalHeight }
//
// start — первая отрисованная строка, end — НЕ включительно (как в slice).
// first — строка, в которой лежит пиксель scrollTop;
// last  — строка, в которой лежит пиксель scrollTop + viewportHeight - 1.
// start = first - overscan, end = last + 1 + overscan, оба зажаты в [0, count].
// offsetY — сдвиг первой отрисованной строки сверху, totalHeight — высота всего списка.
// Отрицательный scrollTop (резиновая прокрутка на iOS) считай нулём.
// Пустой список → { start: 0, end: 0, offsetY: 0, totalHeight: 0 }.
function fixedRange({ scrollTop, viewportHeight, itemHeight, count, overscan }) {
  return { start: 0, end: count, offsetY: 0, totalHeight: 0 };
}
`,
  solution: `
function fixedRange({ scrollTop, viewportHeight, itemHeight, count, overscan }) {
  const totalHeight = count * itemHeight;
  if (count === 0) return { start: 0, end: 0, offsetY: 0, totalHeight };
  const top = Math.max(0, scrollTop);
  const first = Math.min(count - 1, Math.floor(top / itemHeight));
  const last = Math.min(count - 1, Math.floor((top + viewportHeight - 1) / itemHeight));
  const start = Math.max(0, first - overscan);
  const end = Math.min(count, last + 1 + overscan);
  return { start, end, offsetY: start * itemHeight, totalHeight };
}
`,
  tests: `
const base = { viewportHeight: 100, itemHeight: 20, count: 1000, overscan: 0 };

it('в начале списка видны строки 0..4', () => {
  expect(fixedRange({ ...base, scrollTop: 0 })).toEqual({ start: 0, end: 5, offsetY: 0, totalHeight: 20000 });
});
it('прокрутка на середину строки захватывает частично видимые строки', () => {
  // пиксели 30..129 → строки 1..6
  expect(fixedRange({ ...base, scrollTop: 30 })).toMatchObject({ start: 1, end: 7, offsetY: 20 });
});
it('overscan добавляет запас с обеих сторон', () => {
  expect(fixedRange({ ...base, scrollTop: 200, overscan: 3 })).toMatchObject({ start: 7, end: 18, offsetY: 140 });
});
it('overscan не выходит за границы', () => {
  expect(fixedRange({ ...base, scrollTop: 0, overscan: 5 })).toMatchObject({ start: 0, end: 10 });
  expect(fixedRange({ ...base, scrollTop: 19900, overscan: 5 })).toMatchObject({ start: 990, end: 1000 });
});
it('список короче окна', () => {
  expect(fixedRange({ ...base, count: 3, scrollTop: 0, overscan: 2 })).toEqual({ start: 0, end: 3, offsetY: 0, totalHeight: 60 });
});
it('отрицательный scrollTop и пустой список', () => {
  expect(fixedRange({ ...base, scrollTop: -40 })).toMatchObject({ start: 0, end: 5 });
  expect(fixedRange({ ...base, count: 0, scrollTop: 0 })).toEqual({ start: 0, end: 0, offsetY: 0, totalHeight: 0 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Идея',
        text: 'Рисуем только строки, попадающие в окно, плюс немного запаса. Контейнер прокрутки получает спейсер высотой `totalHeight`, а отрисованные строки сдвигаются на `offsetY` — так скроллбар выглядит как у полного списка.',
      },
      {
        title: 'Первая и последняя видимые',
        text: 'При фиксированной высоте номер строки по пикселю — простое деление. Последняя строка — та, где лежит **последний** видимый пиксель `scrollTop + viewportHeight - 1`, иначе на точной границе захватим лишнюю.',
        code: `const first = Math.floor(top / itemHeight);
const last = Math.floor((top + viewportHeight - 1) / itemHeight);`,
      },
      {
        title: 'Overscan и границы',
        text: 'Расширяем окно на `overscan` строк в обе стороны и зажимаем в `[0, count]`. `end` — не включительно, чтобы сразу передавать его в `items.slice(start, end)`.',
        code: `const start = Math.max(0, first - overscan);
const end = Math.min(count, last + 1 + overscan);
return { start, end, offsetY: start * itemHeight, totalHeight: count * itemHeight };`,
      },
    ],
    mistakes: [
      '`Math.ceil((scrollTop + viewportHeight) / itemHeight)` без `- 1` и без `+ 1` легко даёт «плюс-минус одну строку» на границах — проверяй точные кратные высоты.',
      'Забыть зажать `last` в `count - 1`, когда список короче окна, — тогда `end` превысит `count`.',
      '`offsetY` от `first`, а не от `start`: строки overscan окажутся выше, чем нужно, и список «прыгнет».',
    ],
  },
  hints: [
    'Номер строки по пикселю y — `Math.floor(y / itemHeight)`.',
    'Последний видимый пиксель — `scrollTop + viewportHeight - 1`.',
    'Сначала посчитай first/last, потом примени overscan и `Math.max` / `Math.min`.',
  ],
});

export const variableRange = exercise({
  id: 'perf-variable-range',
  title: 'Переменные высоты: префиксные суммы и бинпоиск',
  level: 'S',
  starter: `
// buildOffsets(heights) → массив длины n + 1:
//   offsets[i] — верх строки i, offsets[n] — полная высота списка.
//
// findIndex(offsets, y) → последний индекс i в [0, n - 1], у которого offsets[i] <= y.
//   Двоичный поиск, O(log n). Пустой список → 0.
//
// variableRange({ offsets, scrollTop, viewportHeight, overscan }) → { start, end, offsetY, totalHeight }
//   те же правила, что для фиксированной высоты:
//   first = findIndex(scrollTop), last = findIndex(scrollTop + viewportHeight - 1),
//   start = max(0, first - overscan), end = min(n, last + 1 + overscan), offsetY = offsets[start].
//   Отрицательный scrollTop считай нулём.
function buildOffsets(heights) {
  return [];
}

function findIndex(offsets, y) {
  return 0;
}

function variableRange({ offsets, scrollTop, viewportHeight, overscan }) {
  return { start: 0, end: 0, offsetY: 0, totalHeight: 0 };
}
`,
  solution: `
function buildOffsets(heights) {
  const offsets = new Array(heights.length + 1);
  offsets[0] = 0;
  for (let i = 0; i < heights.length; i++) offsets[i + 1] = offsets[i] + heights[i];
  return offsets;
}

function findIndex(offsets, y) {
  let lo = 0;
  let hi = offsets.length - 2; // последняя строка
  if (hi < 0) return 0;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1; // верхняя середина — иначе lo = mid зациклится
    if (offsets[mid] <= y) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

function variableRange({ offsets, scrollTop, viewportHeight, overscan }) {
  const n = offsets.length - 1;
  const totalHeight = offsets[n];
  if (n === 0) return { start: 0, end: 0, offsetY: 0, totalHeight };
  const top = Math.max(0, scrollTop);
  const first = findIndex(offsets, top);
  const last = findIndex(offsets, top + viewportHeight - 1);
  const start = Math.max(0, first - overscan);
  const end = Math.min(n, last + 1 + overscan);
  return { start, end, offsetY: offsets[start], totalHeight };
}
`,
  tests: `
const heights = [10, 30, 20, 40, 10, 50, 20];
// offsets:  0  10  40  60  100 110 160 180

describe('buildOffsets', () => {
  it('префиксные суммы длины n + 1', () => {
    expect(Array.from(buildOffsets(heights))).toEqual([0, 10, 40, 60, 100, 110, 160, 180]);
  });
  it('пустой список', () => {
    expect(Array.from(buildOffsets([]))).toEqual([0]);
  });
});

describe('findIndex', () => {
  const offsets = buildOffsets(heights);
  it('пиксель внутри строки', () => {
    expect(findIndex(offsets, 0)).toBe(0);
    expect(findIndex(offsets, 9)).toBe(0);
    expect(findIndex(offsets, 45)).toBe(2);
    expect(findIndex(offsets, 159)).toBe(5);
  });
  it('пиксель на границе принадлежит нижней строке', () => {
    expect(findIndex(offsets, 10)).toBe(1);
    expect(findIndex(offsets, 100)).toBe(4);
  });
  it('за концом списка — последняя строка', () => {
    expect(findIndex(offsets, 180)).toBe(6);
    expect(findIndex(offsets, 10000)).toBe(6);
  });
  it('бинпоиск, а не перебор', () => {
    const big = buildOffsets(Array.from({ length: 1_000_000 }, (_, i) => 20 + (i % 3)));
    let reads = 0;
    const spy = new Proxy(big, { get(t, k) { if (typeof k === 'string' && /^\\d+$/.test(k)) reads++; return t[k]; } });
    expect(findIndex(spy, big[777_777] + 1)).toBe(777_777);
    expect(reads).toBeLessThan(60);
  });
});

describe('variableRange', () => {
  const offsets = buildOffsets(heights);
  it('окно без overscan', () => {
    // пиксели 45..94 → строки 2..3
    expect(variableRange({ offsets, scrollTop: 45, viewportHeight: 50, overscan: 0 }))
      .toEqual({ start: 2, end: 4, offsetY: 40, totalHeight: 180 });
  });
  it('overscan и границы', () => {
    expect(variableRange({ offsets, scrollTop: 45, viewportHeight: 50, overscan: 1 }))
      .toMatchObject({ start: 1, end: 5, offsetY: 10 });
    expect(variableRange({ offsets, scrollTop: 150, viewportHeight: 100, overscan: 3 }))
      .toMatchObject({ start: 2, end: 7, offsetY: 40 });
  });
  it('отрицательный scrollTop и пустой список', () => {
    expect(variableRange({ offsets, scrollTop: -20, viewportHeight: 10, overscan: 0 }))
      .toMatchObject({ start: 0, end: 1, offsetY: 0 });
    expect(variableRange({ offsets: buildOffsets([]), scrollTop: 0, viewportHeight: 100, overscan: 2 }))
      .toEqual({ start: 0, end: 0, offsetY: 0, totalHeight: 0 });
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему деление больше не работает',
        text: 'Когда высоты разные, номер строки по пикселю нельзя получить делением. Перебор с начала — O(n) на каждый кадр прокрутки: на 100 000 строк это заметно. Нужна структура, где поиск — O(log n).',
      },
      {
        title: 'Префиксные суммы',
        text: 'Считаем один раз: `offsets[i]` — верх строки i. Массив возрастает, а `offsets[n]` сразу даёт высоту спейсера.',
        code: `offsets[0] = 0;
for (let i = 0; i < heights.length; i++) offsets[i + 1] = offsets[i] + heights[i];`,
      },
      {
        title: 'Бинпоиск «последний ≤ y»',
        text: 'Ищем последний индекс, чей верх не ниже пикселя. Инвариант: ответ в `[lo, hi]`. Середина берётся **верхняя** `(lo + hi + 1) >> 1`: при `lo = mid` нижняя середина на двух элементах зациклилась бы.',
        code: `while (lo < hi) {
  const mid = (lo + hi + 1) >> 1;
  if (offsets[mid] <= y) lo = mid;
  else hi = mid - 1;
}`,
      },
      {
        title: 'Окно',
        text: 'Дальше всё как с фиксированной высотой, только `first`/`last` дают два бинпоиска, а `offsetY` берётся из `offsets[start]`.',
      },
    ],
    mistakes: [
      '`hi = offsets.length - 1` — это индекс полной высоты, а не строки: за концом списка вернётся несуществующая строка n.',
      'Нижняя середина `(lo + hi) >> 1` в ветке `lo = mid` — бесконечный цикл при `hi = lo + 1`.',
      'Пересчитывать offsets на каждую прокрутку: префиксные суммы строятся при изменении данных/высот, а не при скролле.',
    ],
  },
  hints: [
    '`offsets` на одну ячейку длиннее `heights`.',
    'Границы поиска — от 0 до последней строки `offsets.length - 2`.',
    'Если `offsets[mid] <= y`, ответ не левее mid: `lo = mid`; иначе `hi = mid - 1`.',
  ],
});

export const virtualList = exercise({
  id: 'perf-virtual-list',
  title: '🔧 Свой VirtualList',
  env: 'react',
  level: 'S',
  starter: `
import { useState } from 'react';

// VirtualList({ items, itemHeight, height, overscan = 2, renderItem })
//   items — массив; renderItem(item, index) возвращает содержимое строки.
// Требования:
//   • контейнер прокрутки: data-testid="viewport", height, overflowY: 'auto';
//   • внутри — спейсер высотой items.length * itemHeight (position: relative);
//   • в DOM только строки окна [start, end) — каждая в <div data-testid="row"> высотой itemHeight,
//     с position: absolute и top: index * itemHeight;
//   • onScroll читает e.currentTarget.scrollTop и пересчитывает окно (правила — как в fixedRange).
export function VirtualList({ items, itemHeight, height, overscan = 2, renderItem }) {
  return (
    <div data-testid="viewport" style={{ height, overflowY: 'auto' }}>
      {items.map((item, i) => (
        <div key={i} data-testid="row" style={{ height: itemHeight }}>
          {renderItem(item, i)}
        </div>
      ))}
    </div>
  );
}

const data = Array.from({ length: 10000 }, (_, i) => 'Строка ' + i);

export default function App() {
  return <VirtualList items={data} itemHeight={20} height={100} renderItem={(s) => s} />;
}
`,
  solution: `
import { useState } from 'react';

export function VirtualList({ items, itemHeight, height, overscan = 2, renderItem }) {
  const [scrollTop, setScrollTop] = useState(0);
  const count = items.length;
  const top = Math.max(0, scrollTop);
  const first = Math.min(count - 1, Math.floor(top / itemHeight));
  const last = Math.min(count - 1, Math.floor((top + height - 1) / itemHeight));
  const start = Math.max(0, first - overscan);
  const end = count === 0 ? 0 : Math.min(count, last + 1 + overscan);

  const rows = [];
  for (let i = start; i < end; i++) {
    rows.push(
      <div
        key={i}
        data-testid="row"
        style={{ position: 'absolute', top: i * itemHeight, left: 0, right: 0, height: itemHeight }}
      >
        {renderItem(items[i], i)}
      </div>,
    );
  }

  return (
    <div
      data-testid="viewport"
      style={{ height, overflowY: 'auto' }}
      onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
    >
      <div data-testid="spacer" style={{ position: 'relative', height: count * itemHeight }}>
        {rows}
      </div>
    </div>
  );
}

const data = Array.from({ length: 10000 }, (_, i) => 'Строка ' + i);

export default function App() {
  return <VirtualList items={data} itemHeight={20} height={100} renderItem={(s) => s} />;
}
`,
  tests: `
const texts = () => screen.getAllByTestId('row').map((r) => r.textContent);

it('в DOM только окно, а не 10 000 строк', () => {
  render(<App />);
  // строки 0..4 видны + overscan 2 снизу
  expect(texts()).toEqual(['Строка 0', 'Строка 1', 'Строка 2', 'Строка 3', 'Строка 4', 'Строка 5', 'Строка 6']);
});
it('спейсер задаёт полную высоту', () => {
  render(<App />);
  const viewport = screen.getByTestId('viewport');
  expect(viewport.firstElementChild.style.height).toBe('200000px');
});
it('прокрутка сдвигает окно', () => {
  render(<App />);
  const viewport = screen.getByTestId('viewport');
  viewport.scrollTop = 1000;
  fireEvent.scroll(viewport);
  // видимые 50..54, overscan 48..56
  expect(texts()).toEqual(['Строка 48', 'Строка 49', 'Строка 50', 'Строка 51', 'Строка 52', 'Строка 53', 'Строка 54', 'Строка 55', 'Строка 56']);
});
it('строки позиционированы абсолютно по индексу', () => {
  render(<App />);
  const viewport = screen.getByTestId('viewport');
  viewport.scrollTop = 1000;
  fireEvent.scroll(viewport);
  const row = screen.getAllByTestId('row')[2];
  expect(row.textContent).toBe('Строка 50');
  expect(row.style.position).toBe('absolute');
  expect(row.style.top).toBe('1000px');
});
it('конец списка и свой overscan', () => {
  render(<VirtualList items={['a', 'b', 'c', 'd', 'e', 'f']} itemHeight={20} height={60} overscan={0} renderItem={(s, i) => i + s} />);
  const viewport = screen.getByTestId('viewport');
  viewport.scrollTop = 60;
  fireEvent.scroll(viewport);
  expect(texts()).toEqual(['3d', '4e', '5f']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Состояние — только scrollTop',
        text: 'Всё остальное (start, end, offset) выводится из `scrollTop` и пропсов при рендере. Хранить окно в отдельном state — лишняя синхронизация.',
        code: `const [scrollTop, setScrollTop] = useState(0);
// onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}`,
      },
      {
        title: 'Окно',
        text: 'Ровно формула из `fixedRange`: первая и последняя видимые строки, overscan, зажатие в границы.',
        code: `const first = Math.floor(top / itemHeight);
const last = Math.min(count - 1, Math.floor((top + height - 1) / itemHeight));
const start = Math.max(0, first - overscan);
const end = Math.min(count, last + 1 + overscan);`,
      },
      {
        title: 'Спейсер и абсолютные строки',
        text: 'Спейсер высотой `count * itemHeight` даёт честный скроллбар. Строки — `position: absolute; top: i * itemHeight` внутри него. `key={i}` здесь нормален: строка с индексом i всегда показывает `items[i]`.',
        code: `<div style={{ position: 'relative', height: count * itemHeight }}>
  {rows}
</div>`,
      },
    ],
    mistakes: [
      'Читать `e.target.scrollTop` вместо `e.currentTarget` — событие может прийти от вложенного прокручиваемого элемента.',
      'Сдвигать строки через `padding-top` у списка без спейсера: высота контейнера меняется, скроллбар прыгает.',
      'Забыть overscan: при быстрой прокрутке браузер успевает показать пустоту до следующего рендера.',
    ],
  },
  hints: [
    'Храни в state только `scrollTop`.',
    'Внешний div — прокрутка, внутренний — спейсер с `position: relative` и полной высотой.',
    'Цикл `for (let i = start; i < end; i++)` и строка с `top: i * itemHeight`.',
  ],
});
