import { exercise, playground, quiz } from '../../src/data/types';

export const batchingQuiz = quiz({
  id: 'batching',
  level: 'M',
  question: 'Сейчас `count` равен 0. Чему он будет равен после клика и сколько будет рендеров?',
  code: `
function handleClick() {
  setCount(count + 1);
  setCount(count + 1);
  setCount(count + 1);
}`,
  options: [
    { text: '`count` = 1, один рендер', correct: true, explain: 'Переменная `count` в этом вызове функции — снимок: везде 0. Все три вызова говорят «замени на 1» (`0 + 1`). Очередь `[1, 1, 1]` даёт 1, а все обновления одной задачи — один рендер.' },
    { text: '`count` = 3, один рендер', explain: 'Три было бы с функцией-обновлением: `setCount((c) => c + 1)` трижды. Она получает не снимок, а результат предыдущего обновления из очереди.' },
    { text: '`count` = 3, три рендера', explain: 'Ошибка сразу в двух местах: `count + 1` вычисляется из снимка (получится 1), а рендер всё равно один — `set` не рендерит сразу.' },
    { text: 'React выдаст ошибку: обновлять state три раза подряд нельзя', explain: 'Можно сколько угодно: все вызовы встанут в очередь.' },
  ],
});

export const batchPredict = quiz({
  id: 'batch-predict',
  level: 'M',
  question: 'Сколько рендеров вызовет один клик (React 18+, `createRoot`)? Считай все рендеры, пока запрос не завершился и после.',
  code: `
async function handleClick() {
  setLoading(true);
  setError(null);
  const user = await fetchUser();
  setUser(user);
  setLoading(false);
}`,
  options: [
    { text: 'Два: первый после `setError`, второй после `setLoading(false)`', correct: true, explain: 'Пока код выполняется без остановки, React копит обновления. `await` отпускает управление, и React успевает отрисовать первую пачку (`loading = true`). После `await` код продолжается новой задачей — вторая пачка из двух `set` — второй рендер.' },
    { text: 'Один: всё в одной функции', explain: 'Функция одна, но `await` делит её на два куска, которые выполняются в разные моменты. Между ними React успевает отрендерить.' },
    { text: 'Три: ещё один сразу после `await`', explain: 'Три получилось бы до React 18 с `ReactDOM.render` (без батчинга после `await` каждый `set` рендерился бы сам, всего 3). С `createRoot` пачка после `await` одна.' },
    { text: 'Четыре: по рендеру на каждый `set`', explain: '`set` не рендерит сразу, а ставит обновление в очередь. Четыре рендера были бы без какого-либо батчинга.' },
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

export const strictOrder = quiz({
  id: 'strict-order',
  level: 'M',
  question: 'Компонент показан в `<StrictMode>` в режиме разработки при **первом** показе. Что напечатает консоль?',
  code: `
function Chat() {
  console.log('render');
  useEffect(() => {
    console.log('connect');
    return () => console.log('disconnect');
  }, []);
  return <p>чат</p>;
}`,
  options: [
    { text: 'render, render, connect, disconnect, connect', correct: true, explain: 'Сначала функцию вызывают дважды (проверка чистоты), затем коммит, затем эффект: подключение → имитация размонтирования (отключение) → подключение. Итог: соединение одно, но `connect` вызван дважды.' },
    { text: 'render, connect', explain: 'Так будет в продакшене. В режиме разработки StrictMode добавляет проверки.' },
    { text: 'render, render, connect', explain: 'Двойной рендер есть, а двойной запуск эффекта — тоже: после `connect` будет `disconnect` и ещё один `connect`.' },
    { text: 'render, connect, render, disconnect, connect', explain: 'Второй вызов функции происходит сразу, до коммита и до эффектов, а не между ними.' },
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
  walkthrough: {
    steps: [
      { title: 'Что видит код после setMessages', text: '`setMessages(...)` только ставит обновление в очередь. Следующая строка выполняется сразу, и DOM ещё старый: `lastElementChild` — прежний последний элемент.' },
      { title: 'Чего мы хотим', text: 'Чтобы к строке `lastElementChild` React уже выполнил рендер и коммит. Для этого есть `flushSync` из `react-dom`: он применяет обновления внутри колбэка синхронно.' },
      { title: 'Оберни только set', text: 'Внутрь `flushSync` кладём **только** обновление state. Чтение DOM и прокрутка идут после него.', code: `flushSync(() => {\n  setMessages([...messages, text]);\n});\nconst last = listRef.current.lastElementChild;` },
    ],
    mistakes: ['Положить внутрь `flushSync` и чтение DOM: внутри колбэка DOM ещё не обновлён.', 'Вызывать `flushSync` внутри `useEffect` или во время рендера: React предупредит, что не может синхронно обновиться, когда уже рендерит.'],
  },
  hints: [
    'setState не меняет DOM сразу — обновление применится после выхода из обработчика (батчинг).',
    '`flushSync` из `react-dom` заставляет React выполнить обновление и коммит синхронно. Используй редко: он отключает батчинг.',
  ],
});

export const scrollAfterAdd = exercise({
  id: 'scroll-after-add',
  title: 'Прокрутка к добавленному без flushSync',
  level: 'S',
  env: 'react',
  starter: `
import { useRef, useState } from 'react';

// Лента с двумя кнопками: добавить одно сообщение и добавить сразу три.
// После каждого добавления нужно прокрутить к ПОСЛЕДНЕМУ сообщению и сообщить
// об этом: onScrolled(текст последнего сообщения). Вызов должен быть ровно один
// на добавление и не должен происходить при первом показе.
// Сейчас scrollToEnd() читает DOM до обновления. Почини БЕЗ flushSync:
// перенеси прокрутку в эффект, который срабатывает после коммита.
export default function Feed({ onScrolled }) {
  const [messages, setMessages] = useState(['Привет']);
  const listRef = useRef(null);

  function scrollToEnd() {
    const last = listRef.current.lastElementChild;
    onScrolled(last.textContent);
    last.scrollIntoView?.();
  }

  function add(count) {
    const next = [...messages];
    for (let i = 0; i < count; i++) next.push('Сообщение ' + (next.length + 1));
    setMessages(next);
    scrollToEnd();
  }

  return (
    <div>
      <ul ref={listRef}>
        {messages.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <button onClick={() => add(1)}>Добавить</button>
      <button onClick={() => add(3)}>Добавить три</button>
    </div>
  );
}
`,
  solution: `
import { useEffect, useRef, useState } from 'react';

export default function Feed({ onScrolled }) {
  const [messages, setMessages] = useState(['Привет']);
  const listRef = useRef(null);
  const shown = useRef(messages.length); // сколько сообщений было при прошлом эффекте

  useEffect(() => {
    if (messages.length > shown.current) {
      const last = listRef.current.lastElementChild;
      onScrolled(last.textContent);
      last.scrollIntoView?.();
    }
    shown.current = messages.length;
  }, [messages]);

  function add(count) {
    const next = [...messages];
    for (let i = 0; i < count; i++) next.push('Сообщение ' + (next.length + 1));
    setMessages(next);
  }

  return (
    <div>
      <ul ref={listRef}>
        {messages.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>
      <button onClick={() => add(1)}>Добавить</button>
      <button onClick={() => add(3)}>Добавить три</button>
    </div>
  );
}
`,
  tests: `
const { StrictMode } = require('react');
it('при первом показе не прокручивает', () => {
  const onScrolled = vi.fn();
  render(<Feed onScrolled={onScrolled} />);
  expect(onScrolled).not.toHaveBeenCalled();
});
it('после добавления одного прокручивает к нему, один раз', async () => {
  const user = userEvent.setup();
  const onScrolled = vi.fn();
  render(<Feed onScrolled={onScrolled} />);
  await user.click(screen.getByRole('button', { name: 'Добавить' }));
  expect(onScrolled).toHaveBeenCalledTimes(1);
  expect(onScrolled).toHaveBeenLastCalledWith('Сообщение 2');
});
it('три сообщения за раз — одна прокрутка к последнему', async () => {
  const user = userEvent.setup();
  const onScrolled = vi.fn();
  render(<Feed onScrolled={onScrolled} />);
  await user.click(screen.getByRole('button', { name: 'Добавить три' }));
  expect(onScrolled).toHaveBeenCalledTimes(1);
  expect(onScrolled).toHaveBeenLastCalledWith('Сообщение 4');
  await user.click(screen.getByRole('button', { name: 'Добавить' }));
  expect(onScrolled).toHaveBeenLastCalledWith('Сообщение 5');
});
it('в StrictMode тоже ровно одна прокрутка и нет лишней при показе', async () => {
  const user = userEvent.setup();
  const onScrolled = vi.fn();
  render(<StrictMode><Feed onScrolled={onScrolled} /></StrictMode>);
  expect(onScrolled).not.toHaveBeenCalled();
  await user.click(screen.getByRole('button', { name: 'Добавить' }));
  expect(onScrolled).toHaveBeenCalledTimes(1);
});
it('без flushSync', () => {
  expect(String(Feed).includes('flushSync')).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему старый код промахивается', text: 'В обработчике `setMessages` лишь ставит обновление в очередь. `scrollToEnd()` выполняется сразу после и видит DOM **до** обновления: последним в нём всё ещё «Привет».' },
      { title: 'Куда перенести работу с DOM', text: 'Эффект срабатывает после коммита, когда DOM уже новый. Подпишись на `messages`: эффект запустится именно после изменения списка.' },
      { title: 'Как не прокручивать при первом показе', text: 'Эффект запускается и при монтировании. Запомни в ref, сколько сообщений было в прошлый раз, и прокручивай, только если стало больше.', code: `if (messages.length > shown.current) { … }\nshown.current = messages.length;` },
      { title: 'Почему при трёх сообщениях один вызов', text: 'Три сообщения попали в один `setMessages`, значит, будет один рендер и один запуск эффекта. Это и есть батчинг, только теперь он нам на руку.' },
    ],
    mistakes: ['Добавить `flushSync`: тест запрещает, а главное это тяжёлый путь для задачи, которую решает эффект.', 'Не завести ref и прокручивать в каждом запуске эффекта: получится лишняя прокрутка при первом показе, а в StrictMode (эффект при показе запускается дважды) — ещё и дубль.'],
  },
  hints: [
    'После коммита, когда DOM уже обновлён, работает `useEffect` (или `useLayoutEffect`). Положи прокрутку туда, зависимость — `messages`.',
    'Эффект запускается и при первом показе. Запомни в `useRef` длину списка при прошлом запуске и сравни с текущей.',
  ],
});

export const impureRenderBug = exercise({
  id: 'impure-render-bug',
  title: 'Нумерация, которая «прыгает»',
  kind: 'bug',
  env: 'react',
  level: 'M',
  starter: `
import { useState } from 'react';

let rowCounter = 0; // ✗ внешняя переменная, которую меняет рендер

function Row({ title }) {
  rowCounter++;
  return <li>{rowCounter}. {title}</li>;
}

// Нужно: строки пронумерованы 1, 2, 3 по порядку, всегда — при первом показе,
// после «Перемешать» и в <StrictMode>. Сейчас нумерация уезжает.
export default function Playlist() {
  const [shuffled, setShuffled] = useState(false);
  const titles = shuffled ? ['Гамма', 'Альфа', 'Бета'] : ['Альфа', 'Бета', 'Гамма'];
  return (
    <div>
      <button onClick={() => setShuffled(!shuffled)}>Перемешать</button>
      <ul>
        {titles.map((t) => (
          <Row key={t} title={t} />
        ))}
      </ul>
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';

// Номер — часть данных: его считает тот, у кого есть индекс, а Row только показывает
function Row({ number, title }) {
  return <li>{number}. {title}</li>;
}

export default function Playlist() {
  const [shuffled, setShuffled] = useState(false);
  const titles = shuffled ? ['Гамма', 'Альфа', 'Бета'] : ['Альфа', 'Бета', 'Гамма'];
  return (
    <div>
      <button onClick={() => setShuffled(!shuffled)}>Перемешать</button>
      <ul>
        {titles.map((t, i) => (
          <Row key={t} number={i + 1} title={t} />
        ))}
      </ul>
    </div>
  );
}
`,
  tests: `
const { StrictMode } = require('react');
const rows = () => [...document.querySelectorAll('li')].map((li) => li.textContent);
it('без StrictMode: 1, 2, 3 при показе и после перемешивания', async () => {
  const user = userEvent.setup();
  render(<Playlist />);
  expect(rows()).toEqual(['1. Альфа', '2. Бета', '3. Гамма']);
  await user.click(screen.getByRole('button', { name: 'Перемешать' }));
  expect(rows()).toEqual(['1. Гамма', '2. Альфа', '3. Бета']);
});
it('в StrictMode нумерация та же', async () => {
  const user = userEvent.setup();
  render(<StrictMode><Playlist /></StrictMode>);
  expect(rows()).toEqual(['1. Альфа', '2. Бета', '3. Гамма']);
  await user.click(screen.getByRole('button', { name: 'Перемешать' }));
  await user.click(screen.getByRole('button', { name: 'Перемешать' }));
  expect(rows()).toEqual(['1. Альфа', '2. Бета', '3. Гамма']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что показывает StrictMode', text: 'Он вызывает каждый компонент дважды подряд. Чистая функция даст тот же результат. Здесь первый вызов `Row` делает `rowCounter` равным 1, второй — 2, а в DOM попадает результат второго. Следующая строка получит 3 и 4, потом 5 и 6.' },
      { title: 'В чём настоящая ошибка', text: 'Не «StrictMode лишний», а нечистый рендер: результат зависит от того, сколько раз и в каком порядке компонент вызывали. Без StrictMode баг есть тоже: после «Перемешать» счётчик продолжит расти (4, 5, 6) — в тестах это видно.' },
      { title: 'Откуда взять номер', text: 'Номер — данные, и считает их тот, кто знает порядок: `map` с индексом. Передаём `number={i + 1}` пропсом, `Row` только показывает.', code: `{titles.map((t, i) => (\n  <Row key={t} number={i + 1} title={t} />\n))}` },
    ],
    mistakes: ['Сбросить счётчик в родителе (`rowCounter = 0` перед `map`): тоже запись во внешнюю переменную в рендере; с двойным вызовом Row нумерация всё равно удвоится.', 'Убрать StrictMode, «чтобы работало»: баг остаётся, он просто не виден в разработке, а рендер можно повторить и в продакшене (прерванный и перезапущенный рендер).'],
  },
  hints: [
    'Каждый вызов `Row` увеличивает общий счётчик. Сколько раз React вызывает компонент в StrictMode?',
    'Номер строки — это индекс в списке плюс один. Его знает `map`, передай в `Row` пропсом.',
  ],
});

export const miniBatch = exercise({
  id: 'mini-batch',
  title: '🔧 Мини-React: очередь обновлений и flushSync',
  level: 'S',
  starter: `
// Модель одного useState. createState(initial, onRender) возвращает объект с методами:
//   get()          — текущее состояние (то, что видит «отрисованный» компонент)
//   set(x)         — поставить обновление в очередь; x — новое значение ИЛИ функция prev => next.
//                    Состояние и onRender при этом НЕ меняются.
//   endTask()      — конец задачи (так React сам делает в конце обработчика): применить всю очередь
//                    по порядку и вызвать onRender(новое состояние) ОДИН раз;
//   flushSync(fn)  — выполнить fn (внутри неё вызывают set) и сразу применить всю очередь, включая
//                    обновления, поставленные до вызова.
// Правила применения очереди: идём по обновлениям по порядку; значение заменяет состояние, функция
// получает предыдущее (результат прошлого обновления из очереди). Если итог равен состоянию до пачки
// по Object.is — onRender не вызывается. Пустая очередь — тоже не вызывается.
function createState(initial, onRender) {
  return {
    get() { return undefined; },
    set(x) {},
    endTask() {},
    flushSync(fn) {},
  };
}
`,
  solution: `
function createState(initial, onRender) {
  let state = initial;
  let queue = [];

  function flush() {
    if (queue.length === 0) return;
    let next = state;
    for (const update of queue) {
      next = typeof update === 'function' ? update(next) : update;
    }
    queue = [];
    if (!Object.is(next, state)) {
      state = next;
      onRender(state);
    }
  }

  return {
    get() { return state; },
    set(x) { queue.push(x); },
    endTask: flush,
    flushSync(fn) {
      fn();
      flush();
    },
  };
}
`,
  tests: `
function setup(initial) {
  const renders = [];
  const s = createState(initial, (v) => renders.push(v));
  return { s, renders };
}
it('set только ставит в очередь', () => {
  const { s, renders } = setup(0);
  s.set(5);
  expect(s.get()).toBe(0);
  expect(renders).toEqual([]);
});
it('три set — один рендер с последним значением', () => {
  const { s, renders } = setup(0);
  s.set(1); s.set(2); s.set(3);
  s.endTask();
  expect(renders).toEqual([3]);
  expect(s.get()).toBe(3);
});
it('значение берётся из снимка, функция — из очереди', () => {
  const a = setup(0);
  const snapshot = a.s.get();
  a.s.set(snapshot + 1); a.s.set(snapshot + 1); a.s.set(snapshot + 1);
  a.s.endTask();
  expect(a.s.get()).toBe(1);
  const b = setup(0);
  b.s.set((n) => n + 1); b.s.set((n) => n + 1); b.s.set((n) => n + 1);
  b.s.endTask();
  expect(b.s.get()).toBe(3);
  expect(b.renders).toEqual([3]);
});
it('значения и функции в одной очереди идут по порядку', () => {
  const { s } = setup(1);
  s.set(5); s.set((n) => n * 2);
  s.endTask();
  expect(s.get()).toBe(10);
  s.set((n) => n + 1); s.set(0);
  s.endTask();
  expect(s.get()).toBe(0);
});
it('пачка, в итоге равная прежнему состоянию, не рендерит', () => {
  const { s, renders } = setup(0);
  s.set(1); s.set(0);
  s.endTask();
  expect(renders).toEqual([]);
  s.set(0);
  s.endTask();
  expect(renders).toEqual([]);
});
it('сравнение по Object.is: новый объект рендерит, NaN — нет', () => {
  const same = { a: 1 };
  const o = setup(same);
  o.s.set({ a: 1 });
  o.s.endTask();
  expect(o.renders.length).toBe(1);
  const n = setup(NaN);
  n.s.set(NaN);
  n.s.endTask();
  expect(n.renders).toEqual([]);
});
it('пустая очередь не рендерит', () => {
  const { s, renders } = setup(0);
  s.endTask();
  expect(renders).toEqual([]);
});
it('flushSync рендерит сразу и забирает ранее поставленные обновления', () => {
  const { s, renders } = setup(0);
  s.set(5);
  s.flushSync(() => s.set((n) => n + 1));
  expect(s.get()).toBe(6);
  expect(renders).toEqual([6]);
  s.endTask();
  expect(renders).toEqual([6]);
});
it('применённые обновления не применяются второй раз', () => {
  const { s, renders } = setup(0);
  s.set((n) => n + 1);
  s.endTask();
  s.set((n) => n + 1);
  s.endTask();
  expect(s.get()).toBe(2);
  expect(renders).toEqual([1, 2]);
});
it('после flushSync следующая пачка начинает с нового состояния', () => {
  const { s, renders } = setup(0);
  s.flushSync(() => s.set(1));
  s.set((n) => n + 10);
  expect(s.get()).toBe(1);
  s.endTask();
  expect(renders).toEqual([1, 11]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Две переменные', text: '`state` — то, что «отрисовано», `queue` — обновления, которые ждут конца задачи. `set` только кладёт в `queue`: поэтому сразу после `set` `get()` возвращает старое значение.' },
      { title: 'Применение очереди', text: 'Идём по очереди с `next = state`. Если элемент — функция, вызываем её с `next`; иначе значение просто заменяет `next`. Так функции видят результат предыдущих обновлений, а значения, посчитанные из снимка, перезаписывают друг друга.', code: `for (const update of queue) {\n  next = typeof update === 'function' ? update(next) : update;\n}` },
      { title: 'Один рендер и Object.is', text: 'После цикла сравниваем итог с `state` через `Object.is`. Если отличается — сохраняем и вызываем `onRender` **один** раз, даже если в очереди было десять обновлений. Если совпал — рендера нет.' },
      { title: 'flushSync', text: '`flushSync(fn)` — это «выполни `fn`, затем сразу примени очередь». Ранее поставленные обновления попадают в ту же пачку: очередь одна на всех.', code: `flushSync(fn) { fn(); flush(); }` },
    ],
    mistakes: ['Применять каждое обновление сразу в `set` и вызывать `onRender` на каждый: это модель без батчинга.', 'Сравнивать итог с `state` оператором `===`: `NaN !== NaN`, поэтому пачка с NaN сделает лишний рендер.', 'Не очищать очередь после применения: следующая пачка применит старые обновления ещё раз.'],
  },
  hints: [
    'Нужны две переменные: `state` и `queue` (массив). `set` ничего не вычисляет, только `queue.push(x)`.',
    'Функция `flush`: пройди очередь с `next = state`; функция вызывается с `next`, значение заменяет `next`.',
    'После цикла очисти очередь, сравни `Object.is(next, state)`. `endTask` — это `flush`, а `flushSync` — `fn(); flush();`.',
  ],
});
