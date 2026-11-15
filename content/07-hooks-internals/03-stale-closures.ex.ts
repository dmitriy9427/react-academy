import { exercise, quiz } from '../../src/data/types';

export const staleQuiz = quiz({
  id: 'stale',
  level: 'M',
  question: 'Почему счётчик застывает на 1?',
  code: `
const [count, setCount] = useState(0);
useEffect(() => {
  const id = setInterval(() => setCount(count + 1), 1000);
  return () => clearInterval(id);
}, []);`,
  options: [
    { text: 'Колбэк интервала создан в первом рендере и навсегда замкнул count = 0; он каждую секунду ставит 0 + 1', correct: true, explain: 'Эффект с [] не перезапускается, поэтому новый колбэк с новым count не создаётся. Это stale closure («устаревшее замыкание»).' },
    { text: 'setInterval не работает в эффектах', explain: 'Работает — проблема в замыкании.' },
    { text: 'React батчит обновления и теряет их', explain: 'Обновления не теряются — они все равны 1, поэтому после первого экран больше не меняется.' },
  ],
});

export const stalePredict = quiz({
  id: 'stale-predict',
  level: 'S',
  question: 'Пользователь нажимает «+» три раза (на экране 3), затем «Показать через 3 с», затем сразу «+» ещё два раза (на экране 5). Что покажет alert через 3 секунды?',
  code: `
function Counter() {
  const [count, setCount] = useState(0);

  function handleShow() {
    setTimeout(() => {
      alert('count = ' + count);
    }, 3000);
  }

  return (
    <>
      <button onClick={() => setCount(count + 1)}>+</button>
      <button onClick={handleShow}>Показать через 3 с</button>
    </>
  );
}`,
  options: [
    { text: 'count = 3', correct: true, explain: 'Функция handleShow создана в рендере, где count был 3, и замкнула именно эту константу. Два последующих клика создают новые рендеры с новыми count, но таймер держит окружение старого. Это снимок, а не баг.' },
    { text: 'count = 5', explain: 'Так было бы, если бы колбэк читал count из ref или из state «по ссылке». Но count — константа конкретного рендера, она не меняется.' },
    { text: 'count = 0', explain: 'Значение 0 было только в самом первом рендере. К моменту нажатия на «Показать» их уже было четыре (0, 1, 2, 3).' },
    { text: 'Несколько alert подряд: 3, 4, 5', explain: 'Таймер создаётся один раз, при клике на «Показать». Новые клики по «+» таймеров не создают.' },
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
  walkthrough: {
    steps: [
      { title: 'Что видит колбэк', text: 'Эффект с `[]` выполняется один раз, в первом рендере. Колбэк интервала замкнул константу `count`, равную `0`. Сколько бы ни прошло секунд, он считает `0 + 1`.' },
      { title: 'Почему не «добавить count в зависимости»', text: 'Это тоже лечение, но эффект будет перезапускаться каждую секунду: интервал сбрасывается и создаётся заново. Условие задачи запрещает это (второй тест считает таймеры).' },
      { title: 'Передай функцию', text: 'Новое значение зависит от предыдущего, поэтому React сам подставит свежее: `setCount(c => c + 1)`. Колбэк больше не читает `count` из замыкания вообще.', code: `const id = setInterval(() => setCount((c) => c + 1), 1000);` },
      { title: 'Зависимости остаются пустыми', text: 'Линтер не требует `count`: колбэк его теперь не использует. `setCount` из `useState` стабилен и в зависимости не входит.' },
    ],
    mistakes: [
      'Писать `setCount(count + 1)` и надеяться, что «следующий рендер подхватит»: колбэк создан один раз и не заменяется.',
      'Добавить `count` в зависимости и успокоиться: интервал пересоздаётся каждую секунду, а при задержке рендера тик может потеряться.',
      'Отключить правило линтера `exhaustive-deps` вместо исправления кода: баг остаётся, просто о нём больше не предупреждают.',
    ],
  },
  hints: [
    'Новое значение зависит от предыдущего — передай в setCount функцию.',
    'Функцию, которую передали в setState, React вызывает сам и подставляет в неё актуальное значение.',
  ],
});

export const latestValue = exercise({
  id: 'latest-value',
  title: 'Показать актуальное значение через секунду',
  kind: 'bug',
  env: 'react',
  level: 'S',
  starter: `
import { useLayoutEffect, useRef, useState } from 'react';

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
import { useLayoutEffect, useRef, useState } from 'react';

export default function DelayedEcho() {
  const [text, setText] = useState('');
  const [shown, setShown] = useState('');
  const latestText = useRef(text);
  // обновляем «ящик» после каждого коммита, а не во время рендера
  useLayoutEffect(() => {
    latestText.current = text;
  });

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
it('до истечения секунды ничего не показано', () => {
  vi.useFakeTimers();
  render(<DelayedEcho />);
  fireEvent.change(screen.getByLabelText('Текст'), { target: { value: 'a' } });
  fireEvent.click(screen.getByRole('button'));
  act(() => vi.advanceTimersByTime(999));
  expect(document.querySelector('output').textContent).toBe('');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что читает колбэк', text: '`showLater` создана в рендере, где был клик. Таймер замкнул `text` из этого рендера. Что напечатали потом — он не видит.' },
      { title: 'Почему не функциональное обновление', text: '`setShown(prev => …)` даёт свежий `shown`, а нужен свежий `text` — другое состояние. Подсунуть его в `setShown` нельзя.' },
      { title: 'Ящик со свежим значением', text: '`useRef` создаёт объект, который живёт все рендеры и не пересоздаётся. Мы кладём в `.current` последний `text`, а колбэк читает из ящика в момент срабатывания таймера.', code: `const latestText = useRef(text);` },
      { title: 'Обнови ящик после рендера', text: 'Запись в ref делаем в эффекте без массива зависимостей: он выполняется после каждого коммита. Писать прямо в теле компонента не рекомендуют: рендер может быть прерван и отброшен, а запись уже останется.', code: `useLayoutEffect(() => {\n  latestText.current = text;\n});` },
      { title: 'Читай из ящика', text: 'В колбэке берём `latestText.current`, а не `text`.', code: `setTimeout(() => setShown(latestText.current), 1000);` },
    ],
    mistakes: [
      'Положить `useRef(text)` и никогда не обновлять `.current`: в ящике навсегда останется первое значение.',
      'Читать `latestText.current` в момент клика, а не внутри таймера: получится тот же снимок, что и без ref.',
      'Сделать `text` ref-ом вместо state: поле ввода перестанет перерисовываться при печати.',
    ],
  },
  hints: [
    'Колбэк таймера замкнул `text` из рендера, в котором был клик. Нужен «ящик», где всегда лежит свежее значение.',
    'Ref: `latest.current = text` на каждом рендере (лучше в эффекте), а в колбэке читать `latest.current`.',
  ],
});

export const staleHandlerBug = exercise({
  id: 'stale-handler-bug',
  title: 'Подписка видит старый channel',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useEffect, useState } from 'react';

// Компонент подписывается на шину сообщений и дописывает в список строки вида «канал: текст».
// bus — объект с методами subscribe(fn) и unsubscribe(fn); emit(text) вызывает всех подписчиков.
// Баг: после смены пропа channel новые сообщения подписываются старым каналом.
// Почини. Подписчик не должен «утекать»: после размонтирования на шине не остаётся обработчиков,
// а после смены channel — ровно один обработчик (не два).
export default function Inbox({ channel, bus }) {
  const [lines, setLines] = useState([]);

  useEffect(() => {
    function onMessage(text) {
      setLines((prev) => [...prev, channel + ': ' + text]);
    }
    bus.subscribe(onMessage);
    return () => bus.unsubscribe(onMessage);
  }, []);

  return (
    <ul>
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}
`,
  solution: `
import { useEffect, useState } from 'react';

export default function Inbox({ channel, bus }) {
  const [lines, setLines] = useState([]);

  useEffect(() => {
    function onMessage(text) {
      setLines((prev) => [...prev, channel + ': ' + text]);
    }
    bus.subscribe(onMessage);
    return () => bus.unsubscribe(onMessage);
  }, [channel, bus]); // эффект зависит от channel и bus — значит, перезапускается при их смене

  return (
    <ul>
      {lines.map((line, i) => (
        <li key={i}>{line}</li>
      ))}
    </ul>
  );
}
`,
  tests: `
function makeBus() {
  const handlers = new Set();
  return {
    handlers,
    subscribe: (fn) => handlers.add(fn),
    unsubscribe: (fn) => handlers.delete(fn),
    emit: (text) => handlers.forEach((fn) => fn(text)),
  };
}
const texts = () => [...document.querySelectorAll('li')].map((li) => li.textContent);

it('сообщение подписано текущим каналом', () => {
  const bus = makeBus();
  const { rerender } = render(<Inbox channel="a" bus={bus} />);
  act(() => bus.emit('раз'));
  rerender(<Inbox channel="b" bus={bus} />);
  act(() => bus.emit('два'));
  expect(texts()).toEqual(['a: раз', 'b: два']);
});
it('после смены канала ровно один обработчик', () => {
  const bus = makeBus();
  const { rerender } = render(<Inbox channel="a" bus={bus} />);
  rerender(<Inbox channel="b" bus={bus} />);
  rerender(<Inbox channel="c" bus={bus} />);
  expect(bus.handlers.size).toBe(1);
});
it('при размонтировании обработчиков не остаётся', () => {
  const bus = makeBus();
  const { unmount } = render(<Inbox channel="a" bus={bus} />);
  unmount();
  expect(bus.handlers.size).toBe(0);
});
it('смена шины переподписывает компонент', () => {
  const bus1 = makeBus();
  const bus2 = makeBus();
  const { rerender } = render(<Inbox channel="a" bus={bus1} />);
  rerender(<Inbox channel="a" bus={bus2} />);
  expect(bus1.handlers.size).toBe(0);
  act(() => bus2.emit('x'));
  expect(texts()).toEqual(['a: x']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что произошло', text: 'Эффект с `[]` выполнился один раз, при первом рендере, и подписал функцию `onMessage`, которая замкнула `channel = "a"`. Когда пришёл `channel = "b"`, эффект не перезапустился, и на шине так и висит старая функция.' },
      { title: 'Эффект «зависит» от channel', text: 'Если внутри эффекта используется значение из рендера (проп, state, функция из компонента), оно должно быть в массиве зависимостей. Это не прихоть линтера: массив — честное описание «от чего зависит эффект».' },
      { title: 'Добавь channel и bus', text: '`bus` тоже приходит из пропсов и тоже используется внутри. Если его не добавить, смена шины останется незамеченной (последний тест).', code: `}, [channel, bus]);` },
      { title: 'Cleanup делает остальное', text: 'Перед каждым повторным запуском React вызывает cleanup предыдущего: `unsubscribe` убирает старую функцию, затем подписывается новая. Поэтому обработчик всегда один.' },
    ],
    mistakes: [
      'Добавить `channel`, но забыть cleanup: на шине накопятся обработчики и каждое сообщение появится по несколько раз.',
      'Добавить в зависимости только `channel`, а `bus` пропустить: ничего не упадёт, пока шину не заменят, а потом подписка уйдёт «в никуда».',
      'Подписать функцию в самом теле компонента, без эффекта: подписка будет создаваться на каждый рендер, включая прерванные.',
    ],
  },
  hints: [
    'Функция onMessage использует channel из рендера, в котором эффект запустился. Что должно произойти с эффектом, когда channel поменялся?',
    'В массив зависимостей идёт всё, что эффект читает из компонента: и `channel`, и `bus`.',
  ],
});

export const useLatest = exercise({
  id: 'use-latest',
  title: 'Свой хук useLatest',
  env: 'react',
  level: 'M',
  starter: `
import { useLayoutEffect, useRef } from 'react';

// useLatest(value) возвращает ref, в .current которого всегда лежит значение из ПОСЛЕДНЕГО отрисованного рендера.
// Сам ref — один и тот же объект на всё время жизни компонента (его можно не писать в зависимости эффектов).
// Сейчас .current навсегда остаётся первым значением.
export function useLatest(value) {
  const ref = useRef(value);
  return ref;
}
`,
  solution: `
import { useLayoutEffect, useRef } from 'react';

export function useLatest(value) {
  const ref = useRef(value);
  // без массива зависимостей: обновляемся после каждого коммита
  useLayoutEffect(() => {
    ref.current = value;
  });
  return ref;
}
`,
  tests: `
it('начальное значение', () => {
  const { result } = renderHook(({ v }) => useLatest(v), { initialProps: { v: 1 } });
  expect(result.current.current).toBe(1);
});
it('после ре-рендера .current — новое значение', () => {
  const { result, rerender } = renderHook(({ v }) => useLatest(v), { initialProps: { v: 1 } });
  rerender({ v: 2 });
  expect(result.current.current).toBe(2);
  rerender({ v: 3 });
  expect(result.current.current).toBe(3);
});
it('ref — один и тот же объект', () => {
  const { result, rerender } = renderHook(({ v }) => useLatest(v), { initialProps: { v: 1 } });
  const first = result.current;
  rerender({ v: 2 });
  expect(result.current).toBe(first);
});
it('таймер, созданный один раз, читает свежее значение', () => {
  vi.useFakeTimers();
  const seen = [];
  let latest;
  const { rerender } = renderHook(
    ({ v }) => {
      latest = useLatest(v);
    },
    { initialProps: { v: 'a' } }
  );
  // таймер создан один раз и держит один и тот же ref
  const id = setInterval(() => seen.push(latest.current), 1000);
  act(() => vi.advanceTimersByTime(1000));
  rerender({ v: 'b' });
  act(() => vi.advanceTimersByTime(1000));
  clearInterval(id);
  expect(seen).toEqual(['a', 'b']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно', text: 'Один и тот же объект `{ current }` на всё время жизни компонента, в `.current` которого лежит значение последнего рендера. Тогда таймер или подписка, созданные один раз, читают «сейчас», а не «тогда».' },
      { title: 'Ящик', text: '`useRef(value)` создаёт объект один раз и возвращает его же при каждом рендере. Начальное значение — первое `value`.', code: `const ref = useRef(value);` },
      { title: 'Обновление', text: 'После каждого коммита кладём в ящик новое значение. Эффект без массива зависимостей запускается после каждого рендера. `useLayoutEffect` срабатывает до того, как браузер отдаст управление, поэтому ни один таймер не успеет прочитать старое значение.', code: `useLayoutEffect(() => {\n  ref.current = value;\n});` },
      { title: 'Верни ref', text: 'Возвращаем сам ref, а не `ref.current`: иначе вызывающий получит снимок, а нужна живая ссылка.', code: `return ref;` },
    ],
    mistakes: [
      'Вернуть `ref.current`: вызывающий получит значение первого рендера, как будто ref и не было.',
      'Поставить `[value]` в зависимости эффекта: работает, но лишний аргумент. Без массива короче, и нет риска забыть зависимость.',
      'Создавать `{ current: value }` обычным объектом без `useRef`: на каждом рендере новый объект, а таймер держит старый.',
    ],
  },
  hints: [
    'Нужно после каждого рендера положить `value` в `ref.current`. Какой хук запускается после каждого рендера?',
    'Хук возвращает сам ref, а не `ref.current`.',
  ],
});
