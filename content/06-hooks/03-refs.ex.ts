import { exercise, quiz } from '../../src/data/types';

export const refVsState = quiz({
  id: 'ref-vs-state',
  question: 'Когда хранить значение в `useRef`, а не в `useState`?',
  options: [
    { text: 'Когда значение не должно влиять на то, что отрисовано: id таймера, предыдущее значение, DOM-узел, флаг «уже отправлено»', correct: true, explain: 'Изменение `ref.current` не вызывает ре-рендер и сразу видно везде. Но если значение показывается в JSX — нужен state, иначе экран не обновится.' },
    { text: 'Всегда, ref быстрее', explain: 'Ref, отображаемый в JSX, приведёт к «застывшему» интерфейсу.' },
    { text: 'Когда значение — объект', explain: 'Объекты отлично живут в state.' },
  ],
});

export const readRefInRender = quiz({
  id: 'ref-in-render',
  question: 'Почему не стоит читать и писать `ref.current` во время рендера?',
  options: [
    { text: 'Рендер должен быть чистым: React может вызывать его несколько раз или отбросить, а мутации ref при этом «утекут»', correct: true, explain: 'Работай с ref в обработчиках и эффектах. Исключение — ленивая инициализация: `if (ref.current === null) ref.current = new Thing()`.' },
    { text: 'ref.current всегда null во время рендера', explain: 'Не всегда: DOM-ref заполняется при коммите, а обычный ref хранит что угодно.' },
  ],
});

export const stopwatch = exercise({
  id: 'stopwatch',
  title: 'Секундомер на useRef',
  env: 'react',
  level: 'M',
  starter: `
import { useRef, useState } from 'react';

// Stopwatch: <output> с прошедшим временем в секундах с одной цифрой после точки (0.0),
// кнопки «Старт», «Стоп», «Сброс». Повторный «Старт» не должен запускать второй интервал.
// Тик раз в 100 мс.
export default function Stopwatch() {
  return <output>0.0</output>;
}
`,
  solution: `
import { useEffect, useRef, useState } from 'react';

export default function Stopwatch() {
  const [elapsed, setElapsed] = useState(0);
  const intervalRef = useRef(null);

  function start() {
    if (intervalRef.current !== null) return;
    intervalRef.current = setInterval(() => setElapsed((e) => e + 100), 100);
  }
  function stop() {
    clearInterval(intervalRef.current);
    intervalRef.current = null;
  }
  function reset() {
    stop();
    setElapsed(0);
  }
  useEffect(() => stop, []); // остановить при размонтировании

  return (
    <div>
      <output>{(elapsed / 1000).toFixed(1)}</output>
      <button onClick={start}>Старт</button>
      <button onClick={stop}>Стоп</button>
      <button onClick={reset}>Сброс</button>
    </div>
  );
}
`,
  tests: `
const value = () => document.querySelector('output').textContent;
const press = (name) => act(() => screen.getByRole('button', { name }).click());

it('считает время', () => {
  vi.useFakeTimers();
  render(<Stopwatch />);
  press('Старт');
  act(() => vi.advanceTimersByTime(1500));
  expect(value()).toBe('1.5');
});
it('стоп и сброс', () => {
  vi.useFakeTimers();
  render(<Stopwatch />);
  press('Старт');
  act(() => vi.advanceTimersByTime(1000));
  press('Стоп');
  act(() => vi.advanceTimersByTime(1000));
  expect(value()).toBe('1.0');
  press('Сброс');
  expect(value()).toBe('0.0');
});
it('двойной старт не ускоряет', () => {
  vi.useFakeTimers();
  render(<Stopwatch />);
  press('Старт');
  press('Старт');
  act(() => vi.advanceTimersByTime(1000));
  expect(value()).toBe('1.0');
});
it('интервал очищается при размонтировании', () => {
  vi.useFakeTimers();
  const { unmount } = render(<Stopwatch />);
  press('Старт');
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
`,
  hints: [
    'id интервала не нужен для отрисовки — храни его в `useRef`, а прошедшее время — в state.',
    'В `start` проверяй, что интервал ещё не запущен.',
    'Эффект с пустыми зависимостями, возвращающий `stop`, остановит таймер при размонтировании.',
  ],
});

export const focusInput = exercise({
  id: 'focus-on-error',
  title: 'Фокус на поле с ошибкой',
  env: 'react',
  level: 'M',
  starter: `
import { useRef, useState } from 'react';

// При отправке пустой формы фокус должен перейти в первое пустое поле
// («Имя», затем «Email»). Если всё заполнено — вызвать onSubmit({ name, email }).
export default function ContactForm({ onSubmit }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');

  function handleSubmit(e) {
    e.preventDefault();
    onSubmit({ name, email });
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Имя <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Email <input value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button>Отправить</button>
    </form>
  );
}
`,
  solution: `
import { useRef, useState } from 'react';

export default function ContactForm({ onSubmit }) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const nameRef = useRef(null);
  const emailRef = useRef(null);

  function handleSubmit(e) {
    e.preventDefault();
    if (!name.trim()) return nameRef.current.focus();
    if (!email.trim()) return emailRef.current.focus();
    onSubmit({ name, email });
  }

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Имя <input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <label>
        Email <input ref={emailRef} value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <button>Отправить</button>
    </form>
  );
}
`,
  tests: `
it('фокус на пустом имени', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<ContactForm onSubmit={onSubmit} />);
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(document.activeElement).toBe(screen.getByLabelText('Имя'));
  expect(onSubmit).not.toHaveBeenCalled();
});
it('фокус на пустом email', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<ContactForm onSubmit={onSubmit} />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(document.activeElement).toBe(screen.getByLabelText('Email'));
});
it('отправка', async () => {
  const user = userEvent.setup();
  const onSubmit = vi.fn();
  render(<ContactForm onSubmit={onSubmit} />);
  await user.type(screen.getByLabelText('Имя'), 'Анна');
  await user.type(screen.getByLabelText('Email'), 'a@b.c');
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(onSubmit).toHaveBeenCalledWith({ name: 'Анна', email: 'a@b.c' });
});
`,
  hints: ['DOM-ref: `const ref = useRef(null)` и `<input ref={ref} />`. После коммита `ref.current` — это DOM-узел.', 'В обработчике: `ref.current.focus()`.'],
});
