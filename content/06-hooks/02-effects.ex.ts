import { exercise, playground, quiz } from '../../src/data/types';

export const depsQuiz = quiz({
  id: 'deps',
  question: 'Как часто выполняется эффект?',
  code: `
useEffect(() => { ... });            // A
useEffect(() => { ... }, []);        // B
useEffect(() => { ... }, [userId]);  // C`,
  options: [
    { text: 'A — после каждого рендера; B — один раз после монтирования; C — после монтирования и когда изменился userId', correct: true, explain: 'Зависимости сравниваются через Object.is с прошлым рендером. Перед повторным запуском и при размонтировании вызывается cleanup.' },
    { text: 'A — никогда; B — каждый рендер; C — когда userId изменится', explain: 'Без массива зависимостей эффект запускается после каждого рендера.' },
  ],
});

export const notNeeded = quiz({
  id: 'not-needed',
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
  return (
    <div>
      <select value={room} onChange={(e) => setRoom(e.target.value)}>
        <option>general</option>
        <option>random</option>
        <option>react</option>
      </select>{' '}
      <button onClick={() => setShow(!show)}>{show ? 'Закрыть чат' : 'Открыть чат'}</button>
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
`,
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
  hints: ['Всё, что вычисляется из props и state, вычисляй при рендере. Эффект и state здесь лишние.'],
});
