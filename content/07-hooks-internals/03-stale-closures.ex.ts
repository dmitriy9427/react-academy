import { exercise, quiz } from '../../src/data/types';

export const staleQuiz = quiz({
  id: 'stale',
  question: 'Почему счётчик застывает на 1?',
  code: `
const [count, setCount] = useState(0);
useEffect(() => {
  const id = setInterval(() => setCount(count + 1), 1000);
  return () => clearInterval(id);
}, []);`,
  options: [
    { text: 'Колбэк интервала создан в первом рендере и навсегда замкнул count = 0; он каждую секунду ставит 0 + 1', correct: true, explain: 'Эффект с [] не перезапускается, поэтому новый колбэк с новым count не создаётся. Это stale closure.' },
    { text: 'setInterval не работает в эффектах', explain: 'Работает — проблема в замыкании.' },
    { text: 'React батчит обновления и теряет их', explain: 'Обновления не теряются — они все равны 1.' },
  ],
});

export const intervalFix = exercise({
  id: 'interval-fix',
  title: 'Почини застывший счётчик',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

// Счётчик должен увеличиваться каждую секунду, но застывает на 1.
// Почини, не перезапуская интервал каждую секунду.
export default function Ticker() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setCount(count + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <output>{count}</output>;
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function Ticker() {
  const [count, setCount] = useState(0);
  useEffect(() => {
    // функциональное обновление не зависит от замкнутого count
    const id = setInterval(() => setCount((c) => c + 1), 1000);
    return () => clearInterval(id);
  }, []);
  return <output>{count}</output>;
}
`,
  tests: `
it('тикает', () => {
  vi.useFakeTimers();
  render(<Ticker />);
  act(() => vi.advanceTimersByTime(3000));
  expect(document.querySelector('output').textContent).toBe('3');
});
it('интервал создаётся один раз', () => {
  vi.useFakeTimers();
  render(<Ticker />);
  // если эффект перезапускается каждую секунду, таймеров создавалось бы много
  act(() => vi.advanceTimersByTime(3000));
  expect(vi.getTimerCount()).toBe(1);
});
`,
  hints: ['Новое значение зависит от предыдущего — передай в setCount функцию.'],
});

export const latestValue = exercise({
  id: 'latest-value',
  title: 'Показать актуальное значение через секунду',
  kind: 'bug',
  env: 'react',
  level: 'S',
  starter: `
import { useRef, useState } from 'react';

// По кнопке «Показать через 1с» через секунду в <output> должен появиться
// текст поля НА МОМЕНТ ПОКАЗА (пользователь мог продолжить печатать).
// Сейчас показывается текст на момент клика.
export default function DelayedEcho() {
  const [text, setText] = useState('');
  const [shown, setShown] = useState('');

  function showLater() {
    setTimeout(() => setShown(text), 1000);
  }

  return (
    <div>
      <label>
        Текст <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button onClick={showLater}>Показать через 1с</button>
      <output>{shown}</output>
    </div>
  );
}
`,
  solution: `
import { useRef, useState } from 'react';

export default function DelayedEcho() {
  const [text, setText] = useState('');
  const [shown, setShown] = useState('');
  const latestText = useRef(text);
  latestText.current = text; // всегда держим свежее значение (можно и в useLayoutEffect)

  function showLater() {
    setTimeout(() => setShown(latestText.current), 1000);
  }

  return (
    <div>
      <label>
        Текст <input value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <button onClick={showLater}>Показать через 1с</button>
      <output>{shown}</output>
    </div>
  );
}
`,
  tests: `
it('показывает текст на момент показа', () => {
  vi.useFakeTimers();
  render(<DelayedEcho />);
  const input = screen.getByLabelText('Текст');
  fireEvent.change(input, { target: { value: 'при' } });
  fireEvent.click(screen.getByRole('button'));
  fireEvent.change(input, { target: { value: 'привет' } });
  act(() => vi.advanceTimersByTime(1000));
  expect(document.querySelector('output').textContent).toBe('привет');
});
`,
  hints: [
    'Колбэк таймера замкнул `text` из рендера, в котором был клик. Нужен «ящик», где всегда лежит свежее значение.',
    'Ref: `latest.current = text` на каждом рендере, а в колбэке читать `latest.current`.',
  ],
});
