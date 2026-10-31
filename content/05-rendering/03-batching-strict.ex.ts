import { exercise, playground, quiz } from '../../src/data/types';

export const batchingQuiz = quiz({
  id: 'batching',
  question: 'Сколько раз отрендерится компонент после клика?',
  code: `
function handleClick() {
  setA(1);
  setB(2);
  fetch('/api').then(() => {
    setC(3);
    setD(4);
  });
}`,
  options: [
    { text: 'Два раза: один после синхронных set, один после промиса', correct: true, explain: 'С React 18 работает **автоматический батчинг**: все обновления в одной задаче (обработчике, промисе, таймере) объединяются в один рендер. До React 18 обновления в промисе не батчились и давали два отдельных рендера.' },
    { text: 'Четыре раза', explain: 'Каждый set не вызывает рендер сразу — он ставит обновление в очередь.' },
    { text: 'Один раз', explain: 'Обновления из разных задач (клик и ответ сети) — разные рендеры.' },
  ],
});

export const strictQuiz = quiz({
  id: 'strict-mode',
  question: 'Зачем StrictMode в разработке вызывает компоненты дважды и монтирует-размонтирует-монтирует эффекты?',
  options: [
    { text: 'Чтобы проявить побочные эффекты в рендере и забытые cleanup в эффектах', correct: true, explain: 'Чистый компонент даст одинаковый результат дважды. Эффект с правильной очисткой переживёт «mount → unmount → mount». Если что-то сломалось — ты нашёл баг, который проявился бы в продакшене (Fast Refresh, Activity, переход между экранами).' },
    { text: 'Это баг React, его надо отключить', explain: 'Это намеренное поведение и только в dev-режиме.' },
    { text: 'Чтобы прогреть кэш', explain: 'Нет, это механизм поиска ошибок.' },
  ],
});

export const strictDemo = playground({
  id: 'strict-demo',
  env: 'react',
  title: 'StrictMode в действии: двойной рендер и повторный эффект',
  code: `
import { StrictMode, useEffect, useState } from 'react';

let renders = 0;

function Clock() {
  renders++; // ✗ побочный эффект в рендере — StrictMode его «подсветит»
  console.log('render №', renders);
  const [time, setTime] = useState(0);

  useEffect(() => {
    console.log('эффект: запускаю интервал');
    const id = setInterval(() => setTime((t) => t + 1), 1000);
    return () => {
      console.log('cleanup: останавливаю интервал');
      clearInterval(id);
    };
  }, []);

  return <p>Прошло секунд: {time}</p>;
}

export default function App() {
  return (
    <StrictMode>
      <Clock />
    </StrictMode>
  );
}
`,
});

export const flushSync = exercise({
  id: 'flush-sync',
  title: 'Прокрутить к новому сообщению',
  kind: 'bug',
  env: 'react',
  level: 'S',
  starter: `
import { useRef, useState } from 'react';

// После отправки нужно прокрутить к последнему сообщению.
// Но scrollIntoView вызывается у ПРЕДпоследнего: DOM ещё не обновлён.
// Почини так, чтобы обновление DOM произошло синхронно до прокрутки.
export default function Chat({ onScrollTo }) {
  const [messages, setMessages] = useState(['Привет']);
  const listRef = useRef(null);

  function send() {
    setMessages([...messages, 'Сообщение ' + (messages.length + 1)]);
    const last = listRef.current.lastElementChild;
    onScrollTo(last.textContent);
    last.scrollIntoView?.();
  }

  return (
    <div>
      <ul ref={listRef}>
        {messages.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <button onClick={send}>Отправить</button>
    </div>
  );
}
`,
  solution: `
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export default function Chat({ onScrollTo }) {
  const [messages, setMessages] = useState(['Привет']);
  const listRef = useRef(null);

  function send() {
    // flushSync выполняет обновление и коммит в DOM прямо сейчас
    flushSync(() => {
      setMessages([...messages, 'Сообщение ' + (messages.length + 1)]);
    });
    const last = listRef.current.lastElementChild;
    onScrollTo(last.textContent);
    last.scrollIntoView?.();
  }

  return (
    <div>
      <ul ref={listRef}>
        {messages.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <button onClick={send}>Отправить</button>
    </div>
  );
}
`,
  tests: `
it('прокручивает к только что добавленному сообщению', async () => {
  const user = userEvent.setup();
  const onScrollTo = vi.fn();
  render(<Chat onScrollTo={onScrollTo} />);
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(onScrollTo).toHaveBeenLastCalledWith('Сообщение 2');
  await user.click(screen.getByRole('button', { name: 'Отправить' }));
  expect(onScrollTo).toHaveBeenLastCalledWith('Сообщение 3');
});
`,
  hints: [
    'setState не меняет DOM сразу — обновление применится после выхода из обработчика (батчинг).',
    '`flushSync` из `react-dom` заставляет React выполнить обновление и коммит синхронно. Используй редко: он отключает батчинг.',
  ],
});
