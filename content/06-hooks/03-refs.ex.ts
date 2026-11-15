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
  walkthrough: {
    steps: [
      { title: 'Что показывать, а что прятать', text: 'На экране видно только прошедшее время: оно в `useState`, и его изменение должно перерисовать компонент. Номер интервала на экране не виден: изменение не должно ничего перерисовывать, поэтому он в `useRef`.' },
      { title: 'Старт', text: 'Если `intervalRef.current` уже не `null`, интервал запущен — выходим. Иначе запускаем `setInterval` и кладём его номер в ref. Тик прибавляет 100 мс функцией `(e) => e + 100`, чтобы не зависеть от старого значения.', code: `if (intervalRef.current !== null) return;\nintervalRef.current = setInterval(() => setElapsed((e) => e + 100), 100);` },
      { title: 'Стоп и сброс', text: '`stop` очищает интервал и записывает в ref `null`: «таймера нет». `reset` вызывает `stop` и обнуляет время.' },
      { title: 'Уборка', text: 'Эффект с пустым массивом зависимостей возвращает `stop`: при размонтировании интервал будет остановлен. Без этого таймер продолжил бы вызывать `setElapsed` у исчезнувшего компонента.' },
    ],
    mistakes: ['Хранить номер интервала в `let` внутри компонента: при следующем рендере переменная создаётся заново, и «Стоп» остановит не тот интервал.', 'Хранить номер интервала в state: каждый запуск вызывает лишний рендер, а проверка «уже запущен» читает устаревшее значение.'],
  },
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
  walkthrough: {
    steps: [
      { title: 'Два поля — два ref', text: 'Фокус нужно уметь поставить на конкретное поле, поэтому у каждого `input` свой `useRef(null)`.' },
      { title: 'Когда ref заполнен', text: 'Во время рендера `ref.current` ещё `null`: DOM-узла нет. React записывает узел при коммите, поэтому читать ref надо в обработчике (он вызывается позже) или в эффекте.' },
      { title: 'Проверка по порядку', text: 'В `handleSubmit` идём сверху вниз: первое пустое поле получает фокус, и мы выходим через `return`. Только если пустых нет — вызываем `onSubmit`.', code: `if (!name.trim()) return nameRef.current.focus();\nif (!email.trim()) return emailRef.current.focus();\nonSubmit({ name, email });` },
    ],
    mistakes: ['Вызвать `ref.current.focus()` прямо в теле компонента: на первом рендере `ref.current` равен `null`, будет ошибка.', 'Забыть `return` после `focus()`: форма и сфокусирует поле, и отправит данные.'],
  },
});

export const refTimeline = quiz({
  id: 'ref-timeline',
  level: 'M',
  question: 'Что лежит в `ref.current` DOM-ref в трёх местах: (1) тело компонента при первом рендере, (2) `useLayoutEffect` при монтировании, (3) тело компонента при втором рендере (после клика)?',
  code: `function C() {
  const r = useRef(null);
  console.log(r.current);                 // (1) и (3)
  useLayoutEffect(() => console.log(r.current), []); // (2)
  return <button ref={r} onClick={() => setN((n) => n + 1)}>+</button>;
}`,
  options: [
    { text: '(1) `null`, (2) `<button>`, (3) `<button>`', correct: true, explain: 'Проверено запуском: при первом рендере DOM-узла ещё нет, React записывает его при коммите. К эффектам он уже в ref, и на втором рендере тоже: ref живёт между рендерами.' },
    { text: 'Везде `<button>`', explain: 'При первом рендере кнопки ещё нет в DOM: компонент только вернул описание, а коммит впереди.' },
    { text: '(1) `null`, (2) `null`, (3) `<button>`', explain: 'Ref заполняется при коммите, раньше `useLayoutEffect`, поэтому в нём узел уже есть.' },
    { text: 'Везде `null`, ref заполняется только в `useEffect`', explain: 'Ref заполняется на коммите, до всех эффектов.' },
  ],
});

export const callbackRefQuiz = quiz({
  id: 'callback-ref-cleanup',
  level: 'M',
  question: 'Callback ref возвращает функцию, `ref={(node) => { log("attach"); return () => log("cleanup"); }}`. Компонент перерисовался из-за state, а функция в `ref` каждый раз новая (inline). Что в логе после монтирования и одной перерисовки?',
  options: [
    { text: '`attach`, `cleanup`, `attach`', correct: true, explain: 'Проверено в React 19.3.1: новая функция вместо старой — это «другой ref». React вызывает cleanup старой и затем новую функцию с тем же узлом. Узел в DOM при этом остаётся тем же.' },
    { text: '`attach`', explain: 'Это было бы так, если бы функция была стабильной (например, обёрнута в `useCallback`).' },
    { text: '`attach`, `attach`', explain: 'Cleanup, который вернула функция, всё равно вызывается перед переподключением.' },
  ],
});

// ———— 🔧 Тултип без мигания ————

export const tooltipPosition = exercise({
  id: 'tooltip-position',
  title: '🔧 Тултип: измерить и разместить без мигания',
  env: 'react',
  level: 'S',
  starter: `
import { useLayoutEffect, useRef, useState } from 'react';

// Tooltip({ anchor, children }) — всплывающая подсказка.
//   anchor = { top, left, height } — положение элемента-«якоря» на странице (пиксели).
// Правила размещения (top — верхний край подсказки, gap = 8):
//   1) по умолчанию подсказка стоит НАД якорем: top = anchor.top - высота подсказки - gap;
//   2) если так получается top < 0 (не помещается), ставим ПОД якорем: top = anchor.top + anchor.height + gap;
//   3) left = anchor.left.
// Высоту подсказки измеряй через getBoundingClientRect().height.
// Измерять надо до отрисовки кадра (иначе подсказка мигнёт в неправильном месте) и заново при смене текста.
// Элемент подсказки: <div role="tooltip" style={{ position: 'absolute', top, left }}>.
export default function Tooltip({ anchor, children }) {
  return <div role="tooltip" style={{ position: 'absolute', top: 0, left: 0 }}>{children}</div>;
}
`,
  solution: `
import { useLayoutEffect, useRef, useState } from 'react';

const GAP = 8;

export default function Tooltip({ anchor, children }) {
  const ref = useRef(null);
  const [top, setTop] = useState(0);

  useLayoutEffect(() => {
    const height = ref.current.getBoundingClientRect().height;
    const above = anchor.top - height - GAP;
    setTop(above >= 0 ? above : anchor.top + anchor.height + GAP);
  }, [anchor.top, anchor.height, children]);

  return (
    <div ref={ref} role="tooltip" style={{ position: 'absolute', top, left: anchor.left }}>
      {children}
    </div>
  );
}
`,
  tests: `
// В тестовой среде нет вёрстки, поэтому «высота» подсказки = 2 пикселя на символ текста.
const original = Element.prototype.getBoundingClientRect;
function withFakeLayout() {
  Element.prototype.getBoundingClientRect = function () {
    const h = (this.textContent || '').length * 2;
    return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: h, width: 0, height: h, toJSON() {} };
  };
}
const topOf = () => screen.getByRole('tooltip').style.top;
const leftOf = () => screen.getByRole('tooltip').style.left;

it('ставит подсказку над якорем', () => {
  withFakeLayout();
  try {
    render(<Tooltip anchor={{ top: 100, left: 30, height: 20 }}>Привет</Tooltip>); // 6 символов → высота 12
    expect(topOf()).toBe('80px'); // 100 - 12 - 8
    expect(leftOf()).toBe('30px');
  } finally { Element.prototype.getBoundingClientRect = original; }
});
it('если сверху не помещается — ставит под якорем', () => {
  withFakeLayout();
  try {
    render(<Tooltip anchor={{ top: 10, left: 0, height: 20 }}>Длинная подсказка</Tooltip>); // 17 символов → 34, 10 - 34 - 8 < 0
    expect(topOf()).toBe('38px'); // 10 + 20 + 8
  } finally { Element.prototype.getBoundingClientRect = original; }
});
it('пересчитывает позицию при смене текста', () => {
  withFakeLayout();
  try {
    const { rerender } = render(<Tooltip anchor={{ top: 100, left: 0, height: 20 }}>ab</Tooltip>); // высота 4
    expect(topOf()).toBe('88px');
    rerender(<Tooltip anchor={{ top: 100, left: 0, height: 20 }}>abcdefghij</Tooltip>); // высота 20
    expect(topOf()).toBe('72px');
  } finally { Element.prototype.getBoundingClientRect = original; }
});
it('пересчитывает позицию при смене якоря', () => {
  withFakeLayout();
  try {
    const { rerender } = render(<Tooltip anchor={{ top: 100, left: 5, height: 20 }}>ab</Tooltip>);
    rerender(<Tooltip anchor={{ top: 200, left: 50, height: 20 }}>ab</Tooltip>);
    expect(topOf()).toBe('188px');
    expect(leftOf()).toBe('50px');
  } finally { Element.prototype.getBoundingClientRect = original; }
});
`,
  hints: [
    'Нужны ref на элемент подсказки (чтобы измерить его), state для `top` и `useLayoutEffect`, который измеряет и вызывает `setTop`.',
    'Внутри эффекта: `ref.current.getBoundingClientRect().height`. Сначала посчитай `anchor.top - height - 8`, и только если оно меньше 0, выбери вариант «под якорем».',
    'Зависимости эффекта — всё, от чего зависит результат: `anchor.top`, `anchor.height`, `children`. Если забыть `children`, при смене текста позиция не обновится.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему нельзя посчитать позицию сразу', text: 'Чтобы поставить подсказку «над» якорем, нужна её высота. А высота известна только у уже построенного элемента: она зависит от текста и стилей, и узнать её можно лишь измерив DOM.' },
      { title: 'Два прохода', text: 'Первый рендер ставит подсказку куда-нибудь (например, `top: 0`). Затем эффект измеряет её и вызывает `setTop`: второй рендер ставит подсказку на нужное место.' },
      { title: 'Почему именно useLayoutEffect', text: '`useEffect` выполняется после отрисовки кадра: пользователь на мгновение увидел бы подсказку в углу. `useLayoutEffect` выполняется после изменения DOM, но до отрисовки; `setState` внутри него обрабатывается сразу же, и в кадр попадает только итог.' },
      { title: 'Формула', text: 'Над якорем: `anchor.top - height - 8`. Если результат меньше 0, подсказка вылезла бы за верхний край страницы, и мы ставим её под якорем: `anchor.top + anchor.height + 8`.', code: `const above = anchor.top - height - GAP;\nsetTop(above >= 0 ? above : anchor.top + anchor.height + GAP);` },
      { title: 'Зависимости', text: 'Эффект должен перезапускаться, когда меняется то, от чего зависит размер или место: якорь и текст.' },
    ],
    mistakes: ['Измерять в `useEffect`: результат верный, но на один кадр видна подсказка в неправильном месте (мигание).', 'Измерять и писать `style.top` напрямую в DOM без state: работает, но React при следующем рендере перезапишет `top` старым значением из `style`.', 'Поставить пустой массив зависимостей: эффект сработает один раз, и при смене текста или якоря позиция останется старой.'],
  },
});

// ———— useImperativeHandle ————

export const imperativeVideo = exercise({
  id: 'imperative-video',
  title: 'Плеер с узким API через useImperativeHandle',
  env: 'react',
  level: 'M',
  starter: `
import { useImperativeHandle, useRef } from 'react';

// Player({ ref, src }) — компонент-обёртка над <video>.
// Родитель получает через ref НЕ <video>, а объект с двумя методами: { play(), pause() }
// (больше ничего: ни src, ни currentTime). play() вызывает video.play(), pause() — video.pause().
// В React 19 ref приходит обычным prop, forwardRef не нужен.
export default function Player({ ref, src }) {
  return <video src={src} data-testid="video" />;
}
`,
  solution: `
import { useImperativeHandle, useRef } from 'react';

export default function Player({ ref, src }) {
  const videoRef = useRef(null);

  useImperativeHandle(ref, () => ({
    play() { videoRef.current.play(); },
    pause() { videoRef.current.pause(); },
  }), []);

  return <video ref={videoRef} src={src} data-testid="video" />;
}
`,
  tests: `
function Host() {
  const ref = useRef(null);
  window.__handle = () => ref.current;
  return (
    <div>
      <Player ref={ref} src="a.mp4" />
      <button onClick={() => ref.current.play()}>Играть</button>
      <button onClick={() => ref.current.pause()}>Пауза</button>
    </div>
  );
}

const proto = HTMLMediaElement.prototype;
const origPlay = proto.play;
const origPause = proto.pause;
function spyMedia() {
  const play = vi.fn(() => Promise.resolve());
  const pause = vi.fn();
  proto.play = play;
  proto.pause = pause;
  return { play, pause };
}
const restore = () => { proto.play = origPlay; proto.pause = origPause; };

it('play и pause доходят до video', async () => {
  const { play, pause } = spyMedia();
  try {
    const user = userEvent.setup();
    render(<Host />);
    await user.click(screen.getByRole('button', { name: 'Играть' }));
    expect(play).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Пауза' }));
    expect(pause).toHaveBeenCalledTimes(1);
  } finally { restore(); }
});
it('родитель получает только play и pause, а не DOM-узел', () => {
  render(<Host />);
  const handle = window.__handle();
  expect(Object.keys(handle).sort()).toEqual(['pause', 'play']);
  expect(handle instanceof HTMLElement).toBe(false);
  expect(screen.getByTestId('video').getAttribute('src')).toBe('a.mp4');
});
`,
  hints: [
    'Нужны два ref: внешний (`ref` из props, для родителя) и внутренний (`videoRef`, привязан к `<video>`).',
    '`useImperativeHandle(ref, () => ({ play, pause }), [])`: второй аргумент возвращает объект, который родитель увидит в `ref.current`.',
    'Внутри методов обращайся к `videoRef.current` — DOM-узел там уже будет, ведь методы вызывают после показа.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем прятать узел', text: 'Если отдать родителю сам `<video>`, он сможет делать с ним что угодно: менять `src`, громкость, удалять. Компонент перестаёт быть «чёрным ящиком» и сломать его становится легко. Лучше отдать только то, что мы готовы поддерживать: `play` и `pause`.' },
      { title: 'Два ref-а', text: 'Внутренний `videoRef` нужен самому компоненту, чтобы добраться до `<video>`. Внешний `ref` приходит из props (в React 19 это обычный prop) и принадлежит родителю.' },
      { title: 'useImperativeHandle', text: 'Хук говорит React: «когда родитель читает свой `ref.current`, дай ему вот этот объект». Объект собирается функцией второго аргумента, а третий аргумент (зависимости) — как у `useEffect`.', code: `useImperativeHandle(ref, () => ({\n  play() { videoRef.current.play(); },\n  pause() { videoRef.current.pause(); },\n}), []);` },
    ],
    mistakes: ['Передать внешний `ref` прямо на `<video ref={ref}>`: родитель получит весь DOM-узел, а не узкий API.', 'Написать `useImperativeHandle(ref, { play, pause })` без функции: вторым аргументом должна быть функция, возвращающая объект.', 'Применять этот приём там, где хватит props (`<Player playing={true} />`): императивный API нужен для действий вроде «сфокусируй», «прокрути», «играй», которые нельзя выразить значением.'],
  },
});

// ———— callback ref для списка ————

export const measureListRef = exercise({
  id: 'measure-list-ref',
  title: 'Высоты строк списка через callback ref',
  env: 'react',
  level: 'M',
  starter: `
import { useRef, useState } from 'react';

// HeightReport({ items }) — items: [{ id, text }].
// Показывает список <li>, кнопку «Измерить» и <output> с суммой высот всех строк, которые сейчас на экране.
// Высоту строки бери через getBoundingClientRect().height.
// Узлы строк собирай в Map (id → узел) в ref: callback ref вызывается для каждой строки,
// а когда строка исчезает, её надо убрать из Map (в React 19 callback ref может вернуть cleanup).
export default function HeightReport({ items }) {
  const [total, setTotal] = useState(0);
  const lastRef = useRef(null);

  return (
    <div>
      <ul>
        {items.map((item) => (
          <li key={item.id} ref={lastRef}>{item.text}</li>
        ))}
      </ul>
      <button onClick={() => setTotal(lastRef.current ? lastRef.current.getBoundingClientRect().height : 0)}>Измерить</button>
      <output>{total}</output>
    </div>
  );
}
`,
  solution: `
import { useRef, useState } from 'react';

export default function HeightReport({ items }) {
  const [total, setTotal] = useState(0);
  const nodesRef = useRef(new Map());

  function measure() {
    let sum = 0;
    for (const node of nodesRef.current.values()) sum += node.getBoundingClientRect().height;
    setTotal(sum);
  }

  return (
    <div>
      <ul>
        {items.map((item) => (
          <li
            key={item.id}
            ref={(node) => {
              nodesRef.current.set(item.id, node);
              return () => nodesRef.current.delete(item.id);
            }}
          >
            {item.text}
          </li>
        ))}
      </ul>
      <button onClick={measure}>Измерить</button>
      <output>{total}</output>
    </div>
  );
}
`,
  tests: `
const original = Element.prototype.getBoundingClientRect;
function withFakeLayout() {
  Element.prototype.getBoundingClientRect = function () {
    const h = this.tagName === 'LI' ? this.textContent.length : 0;
    return { x: 0, y: 0, top: 0, left: 0, right: 0, bottom: h, width: 0, height: h, toJSON() {} };
  };
}
const value = () => document.querySelector('output').textContent;
const measure = () => act(() => screen.getByRole('button', { name: 'Измерить' }).click());
const list = (...texts) => texts.map((text, i) => ({ id: i + 1, text }));

it('суммирует высоты всех строк', () => {
  withFakeLayout();
  try {
    render(<HeightReport items={list('aa', 'bbbb', 'c')} />); // 2 + 4 + 1
    measure();
    expect(value()).toBe('7');
  } finally { Element.prototype.getBoundingClientRect = original; }
});
it('удалённые строки не учитываются', () => {
  withFakeLayout();
  try {
    const items = list('aa', 'bbbb', 'c');
    const { rerender } = render(<HeightReport items={items} />);
    rerender(<HeightReport items={[items[0], items[2]]} />);
    measure();
    expect(value()).toBe('3');
  } finally { Element.prototype.getBoundingClientRect = original; }
});
it('добавленные строки учитываются', () => {
  withFakeLayout();
  try {
    const { rerender } = render(<HeightReport items={list('aa')} />);
    rerender(<HeightReport items={list('aa', 'bbbbbb')} />);
    measure();
    expect(value()).toBe('8');
  } finally { Element.prototype.getBoundingClientRect = original; }
});
it('пустой список даёт 0', () => {
  withFakeLayout();
  try {
    const { rerender } = render(<HeightReport items={list('aa')} />);
    rerender(<HeightReport items={[]} />);
    measure();
    expect(value()).toBe('0');
  } finally { Element.prototype.getBoundingClientRect = original; }
});
`,
  hints: [
    'Один `useRef` на весь список не подходит: он хранит одно значение, и после рендера в нём останется только последняя строка. Нужна коллекция: `useRef(new Map())`.',
    'Callback ref: `ref={(node) => { map.set(item.id, node); return () => map.delete(item.id); }}`.',
    'Сумму считай в обработчике кнопки: пройди по `map.values()` и сложи `getBoundingClientRect().height`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Проблема одного ref', text: 'Объектный ref, переданный всем строкам, сохраняет узел последней: каждая следующая строка затирает `current`. Для списка нужно по записи на строку.' },
      { title: 'Callback ref', text: 'Вместо объекта в `ref` можно передать функцию: React вызывает её с DOM-узлом при показе строки. Внутри функции мы знаем `item.id`, поэтому можем записать узел в Map под своим ключом.' },
      { title: 'Cleanup', text: 'Если функция вернёт другую функцию (React 19), React вызовет её, когда узел исчезнет или ref заменится. Там мы удаляем запись: иначе Map хранит узлы давно удалённых строк, и сумма получится неверной.', code: `ref={(node) => {\n  map.set(item.id, node);\n  return () => map.delete(item.id);\n}}` },
      { title: 'Измерение', text: 'Измеряем по клику, когда все ref-ы уже заполнены: проходим по значениям Map и складываем высоты.' },
    ],
    mistakes: ['Использовать массив и `push` внутри callback ref без cleanup: при каждом рендере (функция каждый раз новая) узлы добавляются повторно, массив растёт.', 'Читать Map прямо в теле компонента: во время рендера ref-ы текущего рендера ещё не заполнены, а чтение ref в рендере делает его нечистым.'],
  },
});
