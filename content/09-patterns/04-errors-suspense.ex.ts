import { exercise, quiz } from '../../src/data/types';

export const clickOutside = exercise({
  id: 'portal-click-outside',
  title: 'Меню в портале закрывается раньше клика',
  kind: 'bug',
  env: 'react',
  level: 'S',
  starter: `
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// Меню рендерится в портал (в body), чтобы его не обрезал overflow: hidden у карточки.
// Баг: клик по пункту меню не вызывает onSelect — меню исчезает раньше.
// Клик снаружи должен по-прежнему закрывать меню.
function Dropdown({ onSelect }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (!rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  return (
    <div ref={rootRef}>
      <button onClick={() => setOpen((o) => !o)}>Действия</button>
      {open &&
        createPortal(
          <ul role="menu">
            {['Копировать', 'Удалить'].map((item) => (
              <li
                key={item}
                role="menuitem"
                onClick={() => {
                  onSelect(item);
                  setOpen(false);
                }}
              >
                {item}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}
`,
  solution: `
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

function Dropdown({ onSelect }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      // Портал живёт в другом месте DOM: проверяем и корень, и само меню
      const inside = rootRef.current.contains(e.target) || menuRef.current?.contains(e.target);
      if (!inside) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  return (
    <div ref={rootRef}>
      <button onClick={() => setOpen((o) => !o)}>Действия</button>
      {open &&
        createPortal(
          <ul role="menu" ref={menuRef}>
            {['Копировать', 'Удалить'].map((item) => (
              <li
                key={item}
                role="menuitem"
                onClick={() => {
                  onSelect(item);
                  setOpen(false);
                }}
              >
                {item}
              </li>
            ))}
          </ul>,
          document.body,
        )}
    </div>
  );
}
`,
  tests: `
it('клик по пункту вызывает onSelect и закрывает меню', async () => {
  const user = userEvent.setup();
  const onSelect = vi.fn();
  render(<Dropdown onSelect={onSelect} />);
  await user.click(screen.getByRole('button', { name: 'Действия' }));
  await user.click(screen.getByRole('menuitem', { name: 'Удалить' }));
  expect(onSelect).toHaveBeenCalledWith('Удалить');
  expect(screen.queryByRole('menu')).toBeNull();
});
it('клик снаружи закрывает меню', async () => {
  const user = userEvent.setup();
  render(
    <>
      <p>Снаружи</p>
      <Dropdown onSelect={() => {}} />
    </>,
  );
  await user.click(screen.getByRole('button', { name: 'Действия' }));
  expect(screen.getByRole('menu')).toBeInTheDocument();
  await user.click(screen.getByText('Снаружи'));
  expect(screen.queryByRole('menu')).toBeNull();
});
it('меню действительно в портале', async () => {
  const { container } = render(<Dropdown onSelect={() => {}} />);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Действия' }));
  expect(container.querySelector('[role="menu"]')).toBeNull();
  expect(document.body.querySelector('[role="menu"]')).not.toBeNull();
});
`,
  walkthrough: {
    steps: [
      { title: "Находим причину", text: "Обработчик висит на `document` — это нативный слушатель, он видит **DOM**-дерево. Меню отрендерено порталом в `body`, поэтому `rootRef.current.contains(меню)` — false. Нажатие на пункт меню считается кликом снаружи." },
      { title: "Что происходит по времени", text: "Порядок событий: `pointerdown` → `pointerup` → `click`. На pointerdown меню закрывается и удаляется из DOM. Когда наступает click, пункта меню уже нет — onSelect не вызывается." },
      { title: "Даём меню свой ref", text: "Внутри — это клик либо в корне компонента, либо в самом меню. Вешаем ref на корень портала и проверяем оба узла.", code: `const inside =
  rootRef.current.contains(e.target) || menuRef.current?.contains(e.target);
if (!inside) setOpen(false);` },
      { title: "Альтернатива через дерево React", text: "Синтетические события всплывают по дереву React, а портал там — внутри компонента. `onPointerDownCapture` на корневом div сработает и для клика в меню. Ставим флаг «клик внутри», и слушатель на document его проверяет." },
    ],
    mistakes: [
      "Закрывать по `click` вместо `pointerdown` и надеяться на порядок — ломается на тач-устройствах и при перетаскивании.",
      "`e.stopPropagation()` в меню — нативный слушатель на document всё равно сработает (синтетическое событие не останавливает нативное).",
    ],
  },
  hints: [
    'Нативный обработчик на document видит **DOM**-дерево. В DOM меню лежит в body, а не внутри rootRef.',
    'Дай меню свой ref и считай «внутри» клик по любому из двух узлов.',
    'Другой путь — через дерево React: `onPointerDownCapture` на корне сработает и для клика внутри портала. Он ставит флаг, а обработчик на document его проверяет.',
  ],
});

export const boundary = exercise({
  id: 'error-boundary',
  title: 'Error Boundary со сбросом',
  env: 'react',
  level: 'S',
  starter: `
import { Component } from 'react';

// <ErrorBoundary fallback={({ error, reset }) => …} onError={(error, info) => …} resetKeys={[…]}>
// - ошибка при рендере потомков → показать fallback({ error, reset })
// - onError(error, info) — для логирования (info.componentStack)
// - reset() — попробовать отрендерить детей снова
// - изменился любой элемент resetKeys (Object.is) → сброс автоматически
class ErrorBoundary extends Component {
  state = { error: null };

  render() {
    return this.props.children;
  }
}
`,
  solution: `
import { Component } from 'react';

const changed = (a = [], b = []) => a.length !== b.length || a.some((item, i) => !Object.is(item, b[i]));

class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    this.props.onError?.(error, info);
  }

  componentDidUpdate(prevProps, prevState) {
    // prevState.error !== null: ошибка уже показывалась, а ключи поменялись после неё
    if (this.state.error !== null && prevState.error !== null && changed(prevProps.resetKeys, this.props.resetKeys)) {
      this.reset();
    }
  }

  reset = () => this.setState({ error: null });

  render() {
    if (this.state.error !== null) return this.props.fallback({ error: this.state.error, reset: this.reset });
    return this.props.children;
  }
}
`,
  tests: `
let silence;
beforeEach(() => {
  silence = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => silence.mockRestore());

function Profile({ id }) {
  if (id === 'bad') throw new Error('Профиль не найден');
  return <p>Профиль {id}</p>;
}
const fallback = ({ error, reset }) => (
  <div role="alert">
    {error.message}
    <button onClick={reset}>Повторить</button>
  </div>
);

it('без ошибок рендерит детей', () => {
  render(<ErrorBoundary fallback={fallback}><Profile id="1" /></ErrorBoundary>);
  expect(screen.getByText('Профиль 1')).toBeInTheDocument();
});
it('ошибка рендера → fallback с error', () => {
  render(<ErrorBoundary fallback={fallback}><Profile id="bad" /></ErrorBoundary>);
  expect(screen.getByRole('alert')).toHaveTextContent('Профиль не найден');
});
it('onError получает ошибку и componentStack', () => {
  const onError = vi.fn();
  render(<ErrorBoundary fallback={fallback} onError={onError}><Profile id="bad" /></ErrorBoundary>);
  expect(onError).toHaveBeenCalledTimes(1);
  expect(onError.mock.calls[0][0].message).toBe('Профиль не найден');
  expect(typeof onError.mock.calls[0][1].componentStack).toBe('string');
});
it('reset рендерит детей заново', async () => {
  let fail = true;
  function Flaky() {
    if (fail) throw new Error('Сеть упала');
    return <p>Загружено</p>;
  }
  render(<ErrorBoundary fallback={fallback}><Flaky /></ErrorBoundary>);
  expect(screen.getByRole('alert')).toBeInTheDocument();
  fail = false;
  await userEvent.setup().click(screen.getByRole('button', { name: 'Повторить' }));
  expect(screen.getByText('Загружено')).toBeInTheDocument();
});
it('смена resetKeys сбрасывает ошибку', () => {
  const ui = (id) => (
    <ErrorBoundary fallback={fallback} resetKeys={[id]}>
      <Profile id={id} />
    </ErrorBoundary>
  );
  const { rerender } = render(ui('bad'));
  expect(screen.getByRole('alert')).toBeInTheDocument();
  rerender(ui('2'));
  expect(screen.getByText('Профиль 2')).toBeInTheDocument();
});
`,
  walkthrough: {
    steps: [
      { title: "Поймать ошибку → state", text: "Статический метод `getDerivedStateFromError` вызывается в фазе рендера, когда упал потомок. Он возвращает новый state — по нему мы нарисуем fallback.", code: `static getDerivedStateFromError(error) {
  return { error };
}` },
      { title: "Логирование — отдельно", text: "`componentDidCatch` вызывается в фазе коммита: здесь можно делать побочные эффекты — отправить ошибку в Sentry. Второй аргумент содержит `componentStack` — путь по компонентам.", code: `componentDidCatch(error, info) {
  this.props.onError?.(error, info);
}` },
      { title: "Fallback и reset", text: "Если ошибка есть — рендерим fallback и передаём ему функцию сброса. Сброс — просто обнуление state: при следующем рендере граница снова попробует отрисовать детей.", code: `reset = () => this.setState({ error: null });

render() {
  if (this.state.error !== null) return this.props.fallback({ error: this.state.error, reset: this.reset });
  return this.props.children;
}` },
      { title: "Автосброс по ключам", text: "Пользователь ушёл на другой профиль — ошибка прошлого больше не актуальна. В `componentDidUpdate` сравниваем `resetKeys`. Проверка `prevState.error !== null` нужна, чтобы не сбросить ошибку в том же обновлении, где она случилась.", code: `if (this.state.error !== null && prevState.error !== null && changed(prevProps.resetKeys, this.props.resetKeys)) {
  this.reset();
}` },
    ],
    mistakes: [
      "Писать границу функцией — хука для этого в React нет, только класс.",
      "Вызывать setState в componentDidCatch для показа fallback — fallback появится на кадр позже, а getDerivedStateFromError делает это сразу.",
      "Ждать, что граница поймает ошибку из onClick — обработчики событий выполняются вне рендера.",
    ],
  },
  hints: [
    '`static getDerivedStateFromError(error)` возвращает новый state — он нужен для рендера fallback. `componentDidCatch` — для побочных эффектов (логирования).',
    'reset — `setState({ error: null })`; передай его в fallback вместе с ошибкой.',
    'resetKeys сравнивай в `componentDidUpdate(prevProps, prevState)`, но только если ошибка уже была показана (`prevState.error !== null`).',
  ],
});

export const suspenseCache = exercise({
  id: 'use-cached-promise',
  title: 'use() и бесконечная загрузка',
  kind: 'bug',
  env: 'react',
  level: 'S+',
  starter: `
import { use, useMemo } from 'react';

// load(id) → промис пользователя. UserName показывает имя через use() внутри <Suspense>.
// Баг: вечный fallback и десятки запросов. Почини: один запрос на (load, id),
// два UserName с одинаковым id делят один запрос.
function UserName({ id, load }) {
  const promise = useMemo(() => load(id), [id, load]);
  const user = use(promise);
  return <span>{user.name}</span>;
}
`,
  solution: `
import { use } from 'react';

// Кэш живёт вне компонента: state и useMemo первого рендера выбрасываются, если он приостановился.
const caches = new WeakMap();

function cachedLoad(load, id) {
  let cache = caches.get(load);
  if (!cache) caches.set(load, (cache = new Map()));
  if (!cache.has(id)) cache.set(id, load(id));
  return cache.get(id);
}

function UserName({ id, load }) {
  const user = use(cachedLoad(load, id));
  return <span>{user.name}</span>;
}
`,
  tests: `
import { Suspense } from 'react';

let silence;
beforeEach(() => {
  silence = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => silence.mockRestore());

const makeLoad = () => vi.fn((id) => new Promise((resolve) => setTimeout(() => resolve({ name: 'Пользователь ' + id }), 20)));
// Suspense в тестах React 19: рендер и ожидание — внутри async act, иначе повторный рендер после промиса не выполнится
const wait = (ms) => act(() => new Promise((resolve) => setTimeout(resolve, ms)));

it('fallback, затем данные — одним запросом', async () => {
  const load = makeLoad();
  await act(async () => {
    render(
      <Suspense fallback={<p>Загрузка…</p>}>
        <UserName id={1} load={load} />
      </Suspense>,
    );
  });
  expect(screen.getByText('Загрузка…')).toBeInTheDocument();
  await wait(150);
  expect(screen.getByText('Пользователь 1')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(1);
});
it('два компонента с одним id — один запрос', async () => {
  const load = makeLoad();
  await act(async () => {
    render(
      <Suspense fallback={<p>Загрузка…</p>}>
        <UserName id={7} load={load} />
        <UserName id={7} load={load} />
        <UserName id={8} load={load} />
      </Suspense>,
    );
  });
  await wait(150);
  expect(screen.getAllByText('Пользователь 7')).toHaveLength(2);
  expect(screen.getByText('Пользователь 8')).toBeInTheDocument();
  expect(load).toHaveBeenCalledTimes(2);
});
`,
  walkthrough: {
    steps: [
      { title: "Почему вечная загрузка", text: "Компонент приостановился при первом монтировании. React **выбрасывает** всё, что успел создать: state, refs, useMemo. Когда промис выполнится, React рендерит компонент заново — useMemo создаёт новый промис, снова ожидание, и так по кругу." },
      { title: "Промис должен жить снаружи", text: "Нужно место, которое переживает выброшенные рендеры: модуль, кэш библиотеки, загрузчик роутера или родитель. Берём простой кэш в модуле." },
      { title: "Ключ кэша", text: "Один и тот же id у разных источников данных — разные данные. Поэтому ключ — пара (load, id): WeakMap по функции, внутри Map по id. WeakMap не мешает сборщику мусора удалить ненужный load.", code: `const caches = new WeakMap();

function cachedLoad(load, id) {
  let cache = caches.get(load);
  if (!cache) caches.set(load, (cache = new Map()));
  if (!cache.has(id)) cache.set(id, load(id));
  return cache.get(id);
}` },
      { title: "Компонент становится простым", text: "`use` получает каждый раз **тот же** промис. React сам следит за его статусом: пока не готов — fallback, готов — рендер с данными. Два компонента с одним id делят один промис — один запрос.", code: `const user = use(cachedLoad(load, id));` },
    ],
    mistakes: [
      "`useState(() => load(id))` вместо useMemo — та же проблема: state приостановленного первого рендера тоже выбрасывается.",
      "Кэш без учёта load — тесты (и разные API) получат чужие данные.",
      "Никогда не очищать кэш в реальном приложении — в библиотеках есть устаревание и gcTime (урок 10/04).",
    ],
  },
  hints: [
    'Когда компонент приостанавливается при первом монтировании, React выбрасывает всё, что он успел создать, включая useMemo и useState. Следующая попытка — новый промис.',
    'Промис должен жить **вне** компонента: в кэше модуля, в библиотеке данных или прийти из родителя.',
    'Ключ кэша — пара (load, id): WeakMap от функции load к Map от id к промису.',
  ],
});

export const boundaryQuiz = quiz({
  id: 'boundary-catches',
  level: 'M',
  question: 'Какие ошибки поймает Error Boundary? (несколько ответов)',
  options: [
    { text: 'throw при рендере потомка', correct: true },
    { text: 'throw в useEffect или useLayoutEffect потомка', correct: true, explain: 'Эффекты выполняются в фазе коммита — ошибки там тоже идут к ближайшей границе.' },
    { text: 'throw в onClick', explain: 'Обработчики событий выполняются вне рендера. Лови try/catch в обработчике и сохраняй ошибку в state — тогда её покажет рендер.' },
    { text: 'отклонённый промис в setTimeout или fetch().then', explain: 'Асинхронный код вне React не попадает к границам. Но если промис передан в use(), его отклонение пойдёт к ближайшей Error Boundary.' },
    { text: 'ошибка в самой Error Boundary', explain: 'Граница не ловит свои ошибки — только ошибки потомков. Ошибка в ней уйдёт к границе выше.' },
  ],
});
