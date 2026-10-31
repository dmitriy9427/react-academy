import { exercise, quiz } from '../../src/data/types';
import { mutationTests } from '../mutants';

export const searchTests = exercise({
  id: 'search-race-tests',
  title: 'Асинхронный поиск: загрузка, ошибки и гонка ответов',
  env: 'react',
  level: 'S',
  starter: `
// <Search search={fn} /> — поле с ролью searchbox и подписью «Поиск».
//   На каждый ввод: пусто → ничего не показывать; иначе «Загрузка…» (role="status") и search(q) → Promise<string[]>
//   результаты — списком (role list / listitem); [] → «Ничего не найдено»; отказ → role="alert" «Ошибка поиска»
//   ВАЖНО: показывается ответ только на ПОСЛЕДНИЙ запрос — опоздавший ответ на старый запрос игнорируется.
//
// Управляй ответами сам — через «отложенные» промисы:
//   const pending = {};
//   const search = vi.fn((q) => new Promise((resolve, reject) => { pending[q] = { resolve, reject }; }));
// Разрешай их в нужном порядке: await act(async () => pending.ab.resolve([...]))
async function testSearch(Search) {
  const search = vi.fn(async () => ['React']);
  render(<Search search={search} />);
  await userEvent.setup().type(screen.getByRole('searchbox', { name: 'Поиск' }), 'r');
  expect(await screen.findByText('React')).toBeInTheDocument();
}
`,
  solution: `
async function testSearch(Search) {
  const user = userEvent.setup();
  const pending = {};
  const search = vi.fn((q) => new Promise((resolve, reject) => { pending[q] = { resolve, reject }; }));
  render(<Search search={search} />);
  const box = screen.getByRole('searchbox', { name: 'Поиск' });

  // гонка: «a» отвечает позже, чем «ab»
  await user.type(box, 'ab');
  expect(search).toHaveBeenCalledWith('ab');
  expect(screen.getByRole('status')).toHaveTextContent('Загрузка');
  await act(async () => pending.ab.resolve(['abc']));
  expect(screen.getByRole('listitem')).toHaveTextContent('abc');
  await act(async () => pending.a.resolve(['old result']));
  expect(screen.queryByText('old result')).not.toBeInTheDocument();
  expect(screen.queryByText(/Загрузка/)).not.toBeInTheDocument();

  // пустой результат
  await user.type(box, 'x');
  await act(async () => pending.abx.resolve([]));
  expect(screen.getByText('Ничего не найдено')).toBeInTheDocument();

  // ошибка
  await user.type(box, 'y');
  await act(async () => pending.abxy.reject(new Error('500')));
  expect(screen.getByRole('alert')).toHaveTextContent('Ошибка поиска');
}
`,
  tests: mutationTests({
    react: true,
    fn: 'testSearch',
    setup: `
const { useEffect, useRef, useState } = require('react');

const makeSearch = (bug = '') =>
  function Search({ search }) {
    const [q, setQ] = useState('');
    const [state, setState] = useState({ status: 'idle' });
    const last = useRef(0);
    const onChange = (e) => {
      const value = e.target.value;
      setQ(value);
      if (!value) return setState({ status: 'idle' });
      const id = ++last.current;
      if (bug !== 'no-loading') setState({ status: 'loading' });
      search(value).then(
        (items) => (bug === 'race' || id === last.current) && setState({ status: 'done', items }),
        () => bug !== 'no-error' && (bug === 'race' || id === last.current) && setState({ status: 'error' }),
      );
    };
    return (
      <div>
        <input type="search" aria-label="Поиск" value={q} onChange={onChange} />
        {state.status === 'loading' && <p role="status">Загрузка…</p>}
        {state.status === 'error' && <p role="alert">Ошибка поиска</p>}
        {state.status === 'done' &&
          (state.items.length || bug === 'no-empty' ? (
            <ul>{state.items.map((item) => <li key={item}>{item}</li>)}</ul>
          ) : (
            <p>Ничего не найдено</p>
          ))}
      </div>
    );
  };

function EffectSearch({ search }) {
  const [q, setQ] = useState('');
  const [state, setState] = useState({ status: 'idle' });
  useEffect(() => {
    if (!q) return setState({ status: 'idle' });
    let ignore = false;
    setState({ status: 'loading' });
    search(q)
      .then((items) => !ignore && setState({ status: 'done', items }))
      .catch(() => !ignore && setState({ status: 'error' }));
    return () => {
      ignore = true;
    };
  }, [q, search]);
  return (
    <section>
      <label>
        Поиск <input type="search" value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      <div role="status">{state.status === 'loading' ? 'Загрузка…' : null}</div>
      {state.status === 'error' && <div role="alert">Ошибка поиска</div>}
      {state.status === 'done' && state.items.length === 0 && <div>Ничего не найдено</div>}
      {state.status === 'done' && state.items.length > 0 && (
        <ol>{state.items.map((item) => <li key={item}>{item}</li>)}</ol>
      )}
    </section>
  );
}
`,
    correct: [
      { name: 'счётчик запросов', impl: 'makeSearch()' },
      { name: 'useEffect с флагом ignore', impl: 'EffectSearch' },
    ],
    mutants: [
      { name: 'опоздавший ответ перезаписывает новый', impl: "makeSearch('race')" },
      { name: 'нет состояния загрузки', impl: "makeSearch('no-loading')" },
      { name: 'ошибка не показывается', impl: "makeSearch('no-error')" },
      { name: 'нет пустого состояния', impl: "makeSearch('no-empty')" },
    ],
  }),
  hints: [
    'После `user.type(box, "ab")` вызваны search("a") и search("ab"). Разреши сначала "ab", потом "a" — и проверь, что старый результат не появился.',
    'Разрешай промисы внутри `await act(async () => …)` — React успеет применить обновления.',
    'Состояние загрузки: в одной из правильных реализаций role="status" есть всегда (пустой), поэтому проверяй текст: `toHaveTextContent("Загрузка")`, а после ответа — что текста загрузки больше нет.',
  ],
});

export const toastTests = exercise({
  id: 'toast-fake-timers-rtl',
  title: 'Исчезающее уведомление и фейковые таймеры',
  env: 'react',
  level: 'M',
  starter: `
// <SaveButton /> — кнопка «Сохранить». После клика появляется role="status" с текстом «Сохранено»,
// который исчезает через 3000 мс. Повторный клик перезапускает отсчёт.
// Напиши тест: vi.useFakeTimers(), время двигай через act(() => vi.advanceTimersByTime(ms)).
// (В песочнице user-event работает и с фейковыми таймерами; в настоящем Vitest нужно
//  userEvent.setup({ advanceTimers: vi.advanceTimersByTime }).)
async function testSaveButton(SaveButton) {
  render(<SaveButton />);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Сохранить' }));
  expect(screen.getByText('Сохранено')).toBeInTheDocument();
}
`,
  solution: `
async function testSaveButton(SaveButton) {
  vi.useFakeTimers();
  const user = userEvent.setup();
  render(<SaveButton />);
  const button = screen.getByRole('button', { name: 'Сохранить' });

  await user.click(button);
  expect(screen.getByRole('status')).toHaveTextContent('Сохранено');

  act(() => vi.advanceTimersByTime(2999));
  expect(screen.queryByText('Сохранено')).toBeInTheDocument();

  // повторный клик перезапускает отсчёт
  await user.click(button);
  act(() => vi.advanceTimersByTime(2000));
  expect(screen.queryByText('Сохранено')).toBeInTheDocument();

  act(() => vi.advanceTimersByTime(1000));
  expect(screen.queryByText('Сохранено')).not.toBeInTheDocument();
}
`,
  tests: mutationTests({
    react: true,
    fn: 'testSaveButton',
    setup: `
const { useEffect, useRef, useState } = require('react');

const makeButton = (bug = '') =>
  function SaveButton() {
    const [shown, setShown] = useState(false);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);
    const save = () => {
      setShown(true);
      if (bug === 'forever') return;
      if (bug !== 'no-restart') clearTimeout(timer.current);
      else if (timer.current) return;
      timer.current = setTimeout(() => {
        timer.current = null;
        setShown(false);
      }, bug === 'short' ? 1000 : 3000);
    };
    return (
      <>
        <button onClick={save}>Сохранить</button>
        {shown && <span role="status">Сохранено</span>}
      </>
    );
  };

function KeyedToast() {
  const [stamp, setStamp] = useState(0);
  useEffect(() => {
    if (!stamp) return;
    const id = setTimeout(() => setStamp(0), 3000);
    return () => clearTimeout(id);
  }, [stamp]);
  return (
    <div>
      <button type="button" onClick={() => setStamp((s) => s + 1)}>Сохранить</button>
      <p role="status">{stamp ? 'Сохранено' : ''}</p>
    </div>
  );
}
`,
    correct: [
      { name: 'ref с таймером', impl: 'makeButton()' },
      { name: 'эффект от счётчика', impl: 'KeyedToast' },
    ],
    mutants: [
      { name: 'никогда не исчезает', impl: "makeButton('forever')" },
      { name: 'исчезает через секунду', impl: "makeButton('short')" },
      { name: 'повторный клик не перезапускает отсчёт', impl: "makeButton('no-restart')" },
    ],
  }),
  hints: [
    '`vi.useFakeTimers()` в начале, потом `act(() => vi.advanceTimersByTime(2999))` — ещё видно, `+1` — уже нет.',
    'Перезапуск: клик, 2000 мс, клик, ещё 2000 мс — уведомление всё ещё должно быть видно.',
    'Проверяй текст, а не наличие role="status": в одной из реализаций контейнер статуса есть всегда.',
  ],
});

export const actQuiz = quiz({
  id: 'act-warning',
  question: 'Тест зелёный, но в консоли «Warning: An update to Profile inside a test was not wrapped in act(...)». Что это значит?',
  options: [
    { text: 'Состояние компонента изменилось ПОСЛЕ того, как тест перестал этого ждать (например, ответ пришёл после последней проверки). Тест мог проверить промежуточное состояние', correct: true, explain: 'Лечится не обёрткой всего подряд в act, а ожиданием результата: await findBy…, waitFor, или await act вокруг действия, которое вызывает асинхронное обновление.' },
    { text: 'React сломан в тестовой среде, предупреждение можно игнорировать', explain: 'Предупреждение указывает на реальную проблему теста: необработанное асинхронное обновление.' },
    { text: 'Нужно обернуть render в act', explain: 'render, fireEvent и user-event из Testing Library уже обёрнуты в act.' },
  ],
});
