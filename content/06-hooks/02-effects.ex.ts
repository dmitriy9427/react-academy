import { exercise, playground, quiz } from '../../src/data/types';

export const depsQuiz = quiz({
  id: 'deps',
  level: 'J',
  question: 'Как часто выполняется эффект?',
  code: `
useEffect(() => { ... });            // A
useEffect(() => { ... }, []);        // B
useEffect(() => { ... }, [userId]);  // C`,
  options: [
    { text: 'A — после каждого рендера; B — один раз после монтирования; C — после монтирования и когда изменился userId', correct: true, explain: 'Зависимости сравниваются через Object.is с прошлым рендером. Перед повторным запуском и при размонтировании вызывается cleanup.' },
    { text: 'A — никогда; B — каждый рендер; C — когда userId изменится', explain: 'Без массива зависимостей эффект запускается после каждого рендера.' },
    { text: 'A — один раз; B — один раз; C — когда изменился userId', explain: 'Отсутствие массива и пустой массив — противоположности: без массива «каждый раз», с пустым — «только после монтирования».' },
  ],
});

export const effectOrderPredict = quiz({
  id: 'effect-order-predict',
  level: 'S',
  question: 'Родитель передал ребёнку новый `v` (было 1, стало 2). В каком порядке консоль покажет строки эффектов?',
  code: `
function Child({ v }) {
  useEffect(() => {
    console.log('setup Child', v);
    return () => console.log('cleanup Child', v);
  }, [v]);
  return null;
}

function Parent({ v }) {
  useEffect(() => {
    console.log('setup Parent', v);
    return () => console.log('cleanup Parent', v);
  }, [v]);
  return <Child v={v} />;
}`,
  options: [
    {
      text: 'cleanup Child 1 → cleanup Parent 1 → setup Child 2 → setup Parent 2',
      correct: true,
      explain: 'Сначала React отменяет все старые эффекты дерева, потом запускает все новые. В обоих проходах дети раньше родителя. В cleanup видно старое `v` = 1: функция пришла из прошлого рендера.',
    },
    {
      text: 'cleanup Parent 1 → setup Parent 2 → cleanup Child 1 → setup Child 2',
      explain: 'Так было бы, если бы React обрабатывал компоненты по одному сверху вниз. На деле проходов два (все cleanup, затем все setup), и в каждом дети идут раньше родителя.',
    },
    {
      text: 'cleanup Child 1 → setup Child 2 → cleanup Parent 1 → setup Parent 2',
      explain: 'Пары «cleanup + setup» по компонентам — частая догадка. React же сначала заканчивает все cleanup во всём дереве, и только потом начинает setup.',
    },
    {
      text: 'cleanup Child 2 → cleanup Parent 2 → setup Child 2 → setup Parent 2',
      explain: 'Cleanup — функция из прошлого рендера, её замыкание видит старое значение `v` = 1.',
    },
  ],
});

export const notNeeded = quiz({
  id: 'not-needed',
  level: 'M',
  question: 'В каком случае useEffect **не нужен**?',
  options: [
    { text: 'Вычислить отфильтрованный список из props и state', correct: true, explain: 'Это производное значение — вычисли его при рендере (при необходимости через useMemo). Эффект дал бы лишний рендер с устаревшим значением.' },
    { text: 'Отправить аналитику, когда пользователь нажал «Купить»', correct: true, explain: 'Это реакция на событие — делай в обработчике клика. Эффекты — для синхронизации с внешней системой, вызванной тем, что компонент **отображается**.' },
    { text: 'Подписаться на WebSocket, пока чат открыт', explain: 'Здесь эффект нужен: синхронизация с внешней системой на время жизни компонента, с отпиской в cleanup.' },
    { text: 'Сбросить state при смене props.userId', correct: true, explain: 'Используй key: `<Profile key={userId} />`.' },
  ],
});

export const lifecycle = playground({
  id: 'effect-lifecycle',
  env: 'react',
  title: 'Жизненный цикл эффекта: смотри консоль',
  code: `
import { useEffect, useState } from 'react';

function ChatRoom({ room }) {
  useEffect(() => {
    console.log('▶ подключаюсь к', room);
    return () => console.log('⏹ отключаюсь от', room);
  }, [room]);
  console.log('render', room);
  return <p>Комната: {room}</p>;
}

export default function App() {
  const [room, setRoom] = useState('general');
  const [show, setShow] = useState(true);
  const [clicks, setClicks] = useState(0);
  return (
    <div>
      <select value={room} onChange={(e) => setRoom(e.target.value)}>
        <option>general</option>
        <option>random</option>
        <option>react</option>
      </select>{' '}
      <button onClick={() => setShow(!show)}>{show ? 'Закрыть чат' : 'Открыть чат'}</button>{' '}
      <button onClick={() => setClicks(clicks + 1)}>Перерисовать ({clicks})</button>
      {show && <ChatRoom room={room} />}
    </div>
  );
}
`,
});

export const race = exercise({
  id: 'race',
  title: 'Гонка запросов',
  kind: 'bug',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useState } from 'react';

// SearchResults показывает результаты для query.
// fetchResults(query, signal) возвращает промис со списком строк.
// Баг: если быстро сменить запрос, медленный ответ на старый запрос
// приходит позже и перезаписывает результаты нового.
export default function SearchResults({ query, fetchResults }) {
  const [results, setResults] = useState([]);

  useEffect(() => {
    fetchResults(query).then(setResults);
  }, [query, fetchResults]);

  return (
    <ul>
      {results.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function SearchResults({ query, fetchResults }) {
  const [results, setResults] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    let ignore = false;
    fetchResults(query, controller.signal)
      .then((data) => {
        if (!ignore) setResults(data);
      })
      .catch((error) => {
        if (error.name !== 'AbortError') throw error;
      });
    return () => {
      ignore = true; // ответ устарел — игнорируем
      controller.abort(); // и отменяем сам запрос
    };
  }, [query, fetchResults]);

  return (
    <ul>
      {results.map((r) => (
        <li key={r}>{r}</li>
      ))}
    </ul>
  );
}
`,
  tests: `
// «Сервер»: ответ на 'r' приходит медленно, на 'react' — быстро
const delays = { r: 80, react: 10 };
const fetchResults = vi.fn(
  (query, signal) =>
    new Promise((resolve, reject) => {
      const t = setTimeout(() => resolve([query + ' — результат']), delays[query] ?? 10);
      signal?.addEventListener('abort', () => {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
      });
    }),
);
const items = () => screen.queryAllByRole('listitem').map((li) => li.textContent);

it('показывает результат последнего запроса', async () => {
  const { rerender } = render(<SearchResults query="r" fetchResults={fetchResults} />);
  rerender(<SearchResults query="react" fetchResults={fetchResults} />);
  await waitFor(() => expect(items()).toEqual(['react — результат']));
  // ждём, пока «медленный» ответ точно придёт
  await new Promise((r) => setTimeout(r, 120));
  expect(items()).toEqual(['react — результат']);
});
it('отменяет устаревший запрос', async () => {
  const { rerender } = render(<SearchResults query="r" fetchResults={fetchResults} />);
  const firstSignal = fetchResults.mock.calls.at(-1)[1];
  rerender(<SearchResults query="react" fetchResults={fetchResults} />);
  expect(firstSignal?.aborted).toBe(true);
});
it('не показывает устаревший ответ, даже если запрос нельзя отменить', async () => {
  // сторонний клиент, который игнорирует signal
  const noAbort = vi.fn(
    (query) => new Promise((resolve) => setTimeout(() => resolve([query + ' — без отмены']), delays[query] ?? 10)),
  );
  const { rerender } = render(<SearchResults query="r" fetchResults={noAbort} />);
  rerender(<SearchResults query="react" fetchResults={noAbort} />);
  await new Promise((r) => setTimeout(r, 120));
  expect(items()).toEqual(['react — без отмены']);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Воспроизведи гонку на числах',
        text: 'Пользователь набрал `r`, через миг — `react`. Ушли два запроса: на `r` (ответ через 80 мс) и на `react` (10 мс). На 10-й мс показываются результаты `react`, на 80-й приходит старый ответ на `r` — и `setResults` перезаписывает экран. Ответы приходят **не в том порядке**, в каком ушли запросы.',
      },
      {
        title: 'Где узнать, что ответ устарел',
        text: 'Когда `query` сменился, React вызывает cleanup **прошлого** эффекта — того, который отправил запрос на `r`. Это и есть момент «этот запрос больше не нужен». Каждый запуск эффекта получает свою переменную `ignore` в своём замыкании.',
        code: `let ignore = false;
fetchResults(query, controller.signal).then((data) => {
  if (!ignore) setResults(data);
});
return () => {
  ignore = true;
};`,
      },
      {
        title: 'Отмени сам запрос',
        text: 'Флаг защищает экран, но запрос всё равно идёт и тратит сеть. `AbortController` отменяет его: передаём `controller.signal` вторым аргументом, в cleanup зовём `controller.abort()`. Отменённый `fetch` отклоняет промис ошибкой с именем `AbortError` — её надо проглотить, остальные ошибки — нет.',
        code: `.catch((error) => {
  if (error.name !== 'AbortError') throw error;
});`,
      },
      {
        title: 'Зачем оба механизма',
        text: '`abort()` может опоздать: если ответ уже пришёл и `.then` стоит в очереди микрозадач, отмена его не остановит. Ещё бывают клиенты, которые `signal` вообще не поддерживают. Флаг `ignore` закрывает оба случая. В тестах проверяются оба механизма: сигнал первого запроса помечен `aborted`, а с клиентом без отмены старый ответ всё равно не попадает на экран.',
      },
    ],
    mistakes: [
      'Сравнивать в `.then` текущий `query` с тем, что был при отправке: в `.then` виден `query` из замыкания того же рендера, он всегда «совпадает».',
      'Создать `AbortController` вне эффекта (в теле компонента): на каждом рендере появится новый, и cleanup отменит не тот.',
      'Забыть `.catch` для `AbortError`: в консоли «Uncaught (in promise)» на каждой смене запроса.',
    ],
  },
  hints: [
    'Cleanup эффекта выполняется перед следующим запуском — идеальное место пометить старый запрос устаревшим.',
    'Флаг `let ignore = false` в эффекте и `ignore = true` в cleanup. А лучше ещё и `AbortController` — тогда запрос реально отменится.',
    'Не забудь передать `signal` вторым аргументом в fetchResults и проглотить `AbortError`.',
  ],
});

export const listenerLeak = exercise({
  id: 'listener-leak',
  title: 'Забытая отписка',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

// Показывает ширину окна. После размонтирования обработчик остаётся на window.
export default function WindowWidth() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    window.addEventListener('resize', () => setWidth(window.innerWidth));
  }, []);
  return <p>Ширина: {width}</p>;
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function WindowWidth() {
  const [width, setWidth] = useState(window.innerWidth);
  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return <p>Ширина: {width}</p>;
}
`,
  tests: `
it('реагирует на resize', async () => {
  render(<WindowWidth />);
  window.innerWidth = 777;
  act(() => window.dispatchEvent(new Event('resize')));
  expect(screen.getByText('Ширина: 777')).toBeTruthy();
});
it('снимает тот же обработчик при размонтировании', () => {
  const add = vi.spyOn(window, 'addEventListener');
  const remove = vi.spyOn(window, 'removeEventListener');
  try {
    const { unmount } = render(<WindowWidth />);
    const handler = add.mock.calls.find(([type]) => type === 'resize')?.[1];
    unmount();
    expect(remove).toHaveBeenCalledWith('resize', handler);
  } finally {
    add.mockRestore();
    remove.mockRestore();
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Чем плоха утечка',
        text: '`window` живёт дольше компонента. Обработчик держит в замыкании `setWidth` — а через него весь компонент в памяти. Открой и закрой такой виджет 10 раз — на `resize` висят 10 обработчиков, и каждый зовёт `setWidth` размонтированного компонента. В StrictMode утечка видна сразу: setup выполняется дважды, обработчиков два.',
      },
      {
        title: 'Сохрани функцию в переменную',
        text: '`removeEventListener` снимает обработчик по **ссылке**: нужна та же самая функция, что передали в `addEventListener`. Стрелка, написанная второй раз, — новая функция, её снимать бессмысленно.',
        code: `const onResize = () => setWidth(window.innerWidth);
window.addEventListener('resize', onResize);`,
      },
      {
        title: 'Верни cleanup',
        text: 'Функция, которую вернул эффект, — cleanup. React вызовет её при размонтировании (и перед повторным запуском, если бы зависимости менялись). Setup и cleanup зеркальны: подписал — отписал.',
        code: `return () => window.removeEventListener('resize', onResize);`,
      },
    ],
    mistakes: [
      'Снимать новую стрелку: `removeEventListener("resize", () => setWidth(...))` — это другая функция, обработчик остаётся.',
      'Писать отписку в теле эффекта, а не в возвращаемой функции: она выполнится сразу после подписки.',
      'Лечить двойной обработчик в StrictMode флагом «уже подписан» вместо cleanup: в продакшене утечка останется при размонтировании.',
    ],
  },
  hints: ['Сохрани обработчик в переменную — для `removeEventListener` нужна та же функция.', 'Верни из эффекта функцию очистки.'],
});

export const derivedEffect = exercise({
  id: 'derived-effect',
  title: 'Эффект, который не нужен',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

let renders = 0; // не удаляй — по нему тесты считают рендеры

// При каждом изменении имени компонент рендерится ДВАЖДЫ,
// и первый рендер показывает устаревшее полное имя.
export default function Greeting({ first, last }) {
  renders++;
  const [fullName, setFullName] = useState('');
  useEffect(() => {
    setFullName(first + ' ' + last);
  }, [first, last]);
  return <h2>Привет, {fullName}!</h2>;
}
`,
  solution: `
let renders = 0;

export default function Greeting({ first, last }) {
  renders++;
  // производное значение — просто вычисляем при рендере
  const fullName = first + ' ' + last;
  return <h2>Привет, {fullName}!</h2>;
}
`,
  tests: `
it('показывает имя сразу', () => {
  render(<Greeting first="Анна" last="Петрова" />);
  expect(screen.getByRole('heading').textContent).toBe('Привет, Анна Петрова!');
});
it('один рендер на изменение пропсов', () => {
  const { rerender } = render(<Greeting first="Анна" last="Петрова" />);
  renders = 0;
  rerender(<Greeting first="Анна" last="Иванова" />);
  expect(renders).toBe(1);
  expect(screen.getByRole('heading').textContent).toBe('Привет, Анна Иванова!');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Посчитай рендеры',
        text: 'Пришёл `last="Иванова"`. Рендер 1: `fullName` ещё старый — «Анна Петрова», он уходит в DOM и может попасть на экран. После отрисовки эффект зовёт `setFullName`, рендер 2 показывает «Анна Иванова». Два рендера, два commit и кадр с устаревшими данными.',
      },
      {
        title: 'Задай вопрос «есть ли здесь внешняя система?»',
        text: 'Эффект нужен, чтобы синхронизироваться с тем, что вне React: сеть, DOM, таймер, подписка. Здесь всё внутри: `fullName` целиком вычисляется из props. Такое значение называют **производным** — его не хранят, его вычисляют.',
      },
      {
        title: 'Вычисли при рендере',
        text: 'Убери `useState` и `useEffect`, вычисли строку прямо в теле. Если вычисление дорогое — оберни в `useMemo`, но и это не эффект.',
        code: `const fullName = first + ' ' + last;`,
      },
    ],
    mistakes: [
      'Оставить state и убрать только эффект: `fullName` застынет на первом значении (`useState` берёт начальное значение один раз).',
      'Перенести `setFullName` в тело компонента: setState во время рендера без условия — бесконечный цикл рендеров.',
    ],
  },
  hints: ['Всё, что вычисляется из props и state, вычисляй при рендере. Эффект и state здесь лишние.'],
});

export const infiniteLoopBug = exercise({
  id: 'effect-infinite-loop',
  title: 'Бесконечная загрузка',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

// ProductList загружает товары категории.
// fetchProducts(filters) → Promise со списком строк, filters = { category, inStock: true }.
// Баг: после первого ответа запросы идут снова и снова, хотя category не менялась.
export default function ProductList({ category, fetchProducts }) {
  const [items, setItems] = useState([]);
  const filters = { category, inStock: true };

  useEffect(() => {
    fetchProducts(filters).then(setItems);
  }, [filters, fetchProducts]);

  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function ProductList({ category, fetchProducts }) {
  const [items, setItems] = useState([]);

  useEffect(() => {
    // объект создаётся внутри эффекта — в зависимостях только примитив category
    const filters = { category, inStock: true };
    let ignore = false;
    fetchProducts(filters).then((data) => {
      if (!ignore) setItems(data);
    });
    return () => {
      ignore = true;
    };
  }, [category, fetchProducts]);

  return (
    <ul>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
`,
  tests: `
// «Сервер» отвечает новым массивом; после 20 вызовов перестаёт отвечать, чтобы цикл не крутился вечно
const fetchProducts = vi.fn((filters) =>
  fetchProducts.mock.calls.length > 20
    ? new Promise(() => {})
    : Promise.resolve([filters.category + ' 1', filters.category + ' 2']),
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

it('загружает один раз, а не по кругу', async () => {
  fetchProducts.mockClear();
  render(<ProductList category="книги" fetchProducts={fetchProducts} />);
  await waitFor(() => expect(screen.getAllByRole('listitem')).toHaveLength(2));
  await sleep(50);
  expect(fetchProducts).toHaveBeenCalledTimes(1);
});
it('перезагружает при смене категории', async () => {
  fetchProducts.mockClear();
  const { rerender } = render(<ProductList category="книги" fetchProducts={fetchProducts} />);
  await waitFor(() => expect(screen.getByText('книги 1')).toBeTruthy());
  rerender(<ProductList category="игры" fetchProducts={fetchProducts} />);
  await waitFor(() => expect(screen.getByText('игры 1')).toBeTruthy());
  await sleep(50);
  expect(fetchProducts).toHaveBeenCalledTimes(2);
  expect(fetchProducts.mock.calls[1][0]).toEqual({ category: 'игры', inStock: true });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Пройди цикл по шагам',
        text: 'Рендер 1 создаёт объект `filters` №1 → эффект → запрос → ответ → `setItems(новый массив)` → рендер 2 создаёт `filters` №2. React сравнивает зависимости: `Object.is(filters№1, filters№2)` — `false`, это разные объекты, хоть и с одинаковыми полями. Эффект запускается снова → запрос → `setItems` → рендер 3 → … Цикл без конца.',
      },
      {
        title: 'Почему с примитивом цикла нет',
        text: '`Object.is("книги", "книги")` — `true`: строки сравниваются по значению. Объекты, массивы и функции — по ссылке, а литерал `{ … }` в теле компонента на каждом рендере даёт новую ссылку.',
      },
      {
        title: 'Перенеси объект внутрь эффекта',
        text: 'Объект нужен только эффекту — пусть он там и создаётся. Зависимостью становится то, из чего он собран: строка `category`. Линтер `exhaustive-deps` сам попросит именно это.',
        code: `useEffect(() => {
  const filters = { category, inStock: true };
  fetchProducts(filters).then(setItems);
}, [category, fetchProducts]);`,
      },
      {
        title: 'Заодно защитись от гонки',
        text: 'Раз эффект грузит данные и `category` может смениться, пока запрос в пути, добавь флаг `ignore` в cleanup, как в задаче про гонку. Тесты этого не требуют, но в работе без него нельзя.',
      },
    ],
    mistakes: [
      'Убрать `filters` из зависимостей и оставить объект снаружи: линтер ругается, а при смене `category` эффект не перезапустится — второй тест упадёт.',
      'Поставить `[]`: загрузка будет одна на всю жизнь компонента, смена категории ничего не сделает.',
      'Сравнивать через `JSON.stringify(filters)` в зависимостях: работает, но прячет проблему и ломается на полях-функциях и датах.',
    ],
  },
  hints: [
    'Как React сравнивает зависимости? `Object.is(старое, новое)`. Что вернёт `Object.is({ a: 1 }, { a: 1 })`?',
    'Объект нужен только эффекту. Где его создать, чтобы в зависимостях остались примитивы?',
  ],
});

export const syncExternal = exercise({
  id: 'effect-sync-widget',
  title: '🔧 Обёртка над сторонним виджетом',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useRef } from 'react';

// Сторонняя карта (не React): createMap(node) рисует карту внутри DOM-узла
// и возвращает объект { setZoom(z), destroy() }.
//
// MapView({ zoom, createMap }) должен:
//  - создать карту ОДИН раз внутри своего <div data-testid="map">;
//  - выставить ей zoom сразу после создания и при каждой смене zoom —
//    через setZoom, НЕ пересоздавая карту;
//  - при размонтировании вызвать destroy();
//  - в StrictMode после монтирования живая карта ровно одна.
export default function MapView({ zoom, createMap }) {
  return <div data-testid="map" />;
}
`,
  solution: `
import { useEffect, useRef } from 'react';

export default function MapView({ zoom, createMap }) {
  const nodeRef = useRef(null);
  const mapRef = useRef(null);

  // Эффект 1: жизнь карты — создать и уничтожить
  useEffect(() => {
    const map = createMap(nodeRef.current);
    mapRef.current = map;
    return () => {
      map.destroy();
      mapRef.current = null;
    };
  }, [createMap]);

  // Эффект 2: синхронизировать zoom с уже созданной картой
  useEffect(() => {
    mapRef.current.setZoom(zoom);
  }, [zoom]);

  return <div ref={nodeRef} data-testid="map" />;
}
`,
  tests: `
const { StrictMode: Strict } = require('react');

function makeFactory() {
  const maps = [];
  const createMap = vi.fn((node) => {
    const map = { node, zoom: null, alive: true };
    map.setZoom = vi.fn((z) => { map.zoom = z; });
    map.destroy = vi.fn(() => { map.alive = false; });
    maps.push(map);
    return map;
  });
  return { maps, createMap };
}

it('создаёт карту один раз внутри своего div и выставляет zoom', () => {
  const { maps, createMap } = makeFactory();
  render(<MapView zoom={3} createMap={createMap} />);
  expect(createMap).toHaveBeenCalledTimes(1);
  expect(maps[0].node).toBe(screen.getByTestId('map'));
  expect(maps[0].zoom).toBe(3);
});
it('меняет zoom без пересоздания карты', () => {
  const { maps, createMap } = makeFactory();
  const { rerender } = render(<MapView zoom={3} createMap={createMap} />);
  rerender(<MapView zoom={5} createMap={createMap} />);
  expect(createMap).toHaveBeenCalledTimes(1);
  expect(maps[0].zoom).toBe(5);
  expect(maps[0].destroy).not.toHaveBeenCalled();
});
it('уничтожает карту при размонтировании', () => {
  const { maps, createMap } = makeFactory();
  const { unmount } = render(<MapView zoom={3} createMap={createMap} />);
  unmount();
  expect(maps[0].destroy).toHaveBeenCalledTimes(1);
  expect(maps.filter((m) => m.alive)).toHaveLength(0);
});
it('в StrictMode живая карта одна и с правильным zoom', () => {
  const { maps, createMap } = makeFactory();
  render(<Strict><MapView zoom={4} createMap={createMap} /></Strict>);
  const alive = maps.filter((m) => m.alive);
  expect(alive).toHaveLength(1);
  expect(alive[0].zoom).toBe(4);
  expect(alive[0].node).toBe(screen.getByTestId('map'));
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Раздели две синхронизации',
        text: 'У карты две разные вещи, которые надо держать в согласии с React: **сам факт существования** (пока компонент на экране — карта есть) и **zoom** (меняется часто). Если сложить их в один эффект с `[zoom]`, каждая смена zoom уничтожит и создаст карту заново: мигание, потерянная позиция, лишняя работа. Правило: один эффект — один процесс синхронизации.',
      },
      {
        title: 'Доступ к DOM-узлу — через ref',
        text: 'Карте нужен настоящий DOM-узел. `ref` заполняется на commit, а эффекты идут после commit — значит, в эффекте `nodeRef.current` уже указывает на div.',
        code: `const nodeRef = useRef(null);
// ...
return <div ref={nodeRef} data-testid="map" />;`,
      },
      {
        title: 'Эффект жизни карты',
        text: 'Создаём в setup, уничтожаем в cleanup. Сам объект карты кладём в `mapRef`, чтобы второй эффект до него дотянулся: это не данные для отображения, рендер от него не зависит — значит, ref, а не state. Зависимость — `createMap`, а не `zoom`.',
        code: `useEffect(() => {
  const map = createMap(nodeRef.current);
  mapRef.current = map;
  return () => {
    map.destroy();
    mapRef.current = null;
  };
}, [createMap]);`,
      },
      {
        title: 'Эффект zoom',
        text: 'Эффекты одного компонента запускаются в порядке объявления. При монтировании первый создаёт карту, второй сразу выставляет начальный zoom; дальше второй срабатывает только при смене `zoom`.',
        code: `useEffect(() => {
  mapRef.current.setZoom(zoom);
}, [zoom]);`,
      },
      {
        title: 'Проверь StrictMode в уме',
        text: 'Dev-режим: setup 1 (карта №1, zoom 4) → cleanup (карта №1 уничтожена) → setup 2 (карта №2, zoom 4). Живая одна — потому что cleanup честно отменяет setup. Если бы ты прятал вторую карту флагом «уже создана», то после имитации размонтирования осталась бы мёртвая карта №1.',
      },
    ],
    mistakes: [
      'Один эффект на всё с `[zoom, createMap]`: карта пересоздаётся при каждом изменении zoom — тест «без пересоздания» падает.',
      'Создавать карту в теле компонента или в `useState(() => createMap(...))`: при рендере DOM-узла ещё нет, а рендер должен быть чистым.',
      'Хранить карту в state: `setMap` вызовет лишний рендер, а в замыкании второго эффекта на первом проходе будет `null`.',
      'Защита «если уже создана — не создавать» вместо cleanup: в StrictMode живая карта окажется уничтоженной.',
    ],
  },
  hints: [
    'Нужны два ref: на DOM-узел и на объект карты.',
    'Два эффекта: один создаёт и уничтожает карту (зависимость `createMap`), другой только вызывает `setZoom` (зависимость `zoom`).',
    'Эффекты одного компонента выполняются в порядке, в котором написаны.',
  ],
});
