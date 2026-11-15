import { exercise, quiz } from '../../src/data/types';

export const rulesQuiz = quiz({
  id: 'rules',
  level: 'J',
  question: 'Почему хуки нельзя вызывать в условиях и циклах?',
  options: [
    { text: 'React не знает имён хуков — он сопоставляет их с ячейками списка **по порядку вызова**. Если порядок изменится, хук получит чужое состояние', correct: true, explain: 'Второй вызов хука на любом рендере всегда читает вторую ячейку. Условие, пропускающее хук, сдвигает все последующие.' },
    { text: 'Так быстрее работает компилятор', explain: 'Дело не в скорости, а в том, как React узнаёт «свою» ячейку хука.' },
    { text: 'Это ограничение JavaScript', explain: 'Язык не запрещает — это требование реализации React.' },
  ],
});

export const hookShiftPredict = quiz({
  id: 'hook-shift-predict',
  level: 'S',
  question: 'Первый рендер — `showBio = true`, второй — `showBio = false`. Что произойдёт на втором рендере (React 19, режим разработки)?',
  code: `function Profile({ showBio }) {
  const [name] = useState('Анна');
  if (showBio) {
    const [bio] = useState('Frontend');
  }
  const [age] = useState(30);
  useEffect(() => {
    document.title = name;
  }, [name]);
  return <p>{age}</p>;
}`,
  options: [
    {
      text: '`age` получит `\'Frontend\'`, в консоли — предупреждение о смене порядка хуков, затем `useEffect` прочитает ячейку состояния вместо эффекта и рендер упадёт с `TypeError`',
      correct: true,
      explain: 'Вызов `useState` для возраста — второй по счёту, он читает ячейку #1, где лежит `\'Frontend\'`. `useEffect` — третий, читает ячейку #2: там число `30`, а не объект эффекта, и `30.deps` — `undefined`. Сравнение зависимостей обращается к `undefined.length` → `TypeError`. До проверки «fewer hooks» в конце рендера дело не доходит. Проверено запуском React 19.3.1.',
    },
    { text: '`age` останется `30`: React сопоставит хуки по именам переменных', explain: 'Имена переменных React не видит — после компиляции это просто вызовы `useState(...)` по порядку.' },
    { text: 'Сразу ошибка «Rendered fewer hooks than expected», `age` прочитан не будет', explain: 'Эта проверка выполняется **в конце** рендера, когда компонент уже вернул результат. Здесь рендер падает раньше — на `useEffect`.' },
    { text: 'React молча пересоздаст компонент с нуля', explain: 'Нет: React не умеет отличить «условный хук» от нормального рендера, он просто идёт по списку.' },
  ],
});

export const conditionalFix = quiz({
  id: 'conditional-fix',
  level: 'J',
  question: 'Как правильно, если состояние нужно «только когда showBio»?',
  options: [
    { text: 'Вызывать хук всегда, а условием управлять использованием значения — или вынести часть в отдельный компонент, который рендерится условно', correct: true, explain: '`{showBio && <Bio />}`: у Bio свой Fiber и свой список хуков, условно монтируется весь компонент — это разрешено.' },
    { text: 'Обернуть хук в try/catch', explain: 'Ошибка не в исключении, а в порядке ячеек.' },
    { text: 'Использовать `useState` с ключом-строкой', explain: 'Такого API нет — и не случайно: дизайн хуков намеренно основан на порядке.' },
  ],
});

export const earlyReturn = exercise({
  id: 'early-return-hook',
  title: 'Ранний return перед хуком',
  kind: 'bug',
  env: 'react',
  level: 'J',
  starter: `
import { useState } from 'react';

// Пока user не загружен (null), показываем «Загрузка…».
// Потом — кнопку лайков: «Анна: 0», клик увеличивает число.
// Баг: когда user приходит, компонент падает с ошибкой.
export default function Greeting({ user }) {
  const [theme] = useState('light');
  if (!user) return <p>Загрузка…</p>;
  const [likes, setLikes] = useState(0);
  return (
    <button className={theme} onClick={() => setLikes(likes + 1)}>
      {user}: {likes}
    </button>
  );
}
`,
  solution: `
import { useState } from 'react';

export default function Greeting({ user }) {
  // все хуки — до любого return
  const [theme] = useState('light');
  const [likes, setLikes] = useState(0);
  if (!user) return <p>Загрузка…</p>;
  return (
    <button className={theme} onClick={() => setLikes(likes + 1)}>
      {user}: {likes}
    </button>
  );
}
`,
  tests: `
it('показывает загрузку, пока user = null', () => {
  render(<Greeting user={null} />);
  expect(screen.getByText('Загрузка…')).toBeTruthy();
});
it('не падает, когда user пришёл после загрузки', () => {
  const { rerender } = render(<Greeting user={null} />);
  rerender(<Greeting user="Анна" />);
  expect(screen.getByRole('button').textContent).toBe('Анна: 0');
});
it('клик увеличивает лайки', () => {
  const { rerender } = render(<Greeting user={null} />);
  rerender(<Greeting user="Анна" />);
  fireEvent.click(screen.getByRole('button'));
  fireEvent.click(screen.getByRole('button'));
  expect(screen.getByRole('button').textContent).toBe('Анна: 2');
});
it('не падает и в обратную сторону: user пропал', () => {
  const { rerender } = render(<Greeting user="Анна" />);
  rerender(<Greeting user={null} />);
  expect(screen.getByText('Загрузка…')).toBeTruthy();
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Посчитай хуки в каждом рендере',
        text: 'Первый рендер (`user = null`): вызван один хук — `theme`, потом `return`. В списке на Fiber одна ячейка. Второй рендер (`user = \'Анна\'`): вызваны два хука. Второму `useState` React ищет ячейку #1 в списке прошлого рендера — её нет.',
      },
      {
        title: 'Что говорит React',
        text: 'Ошибка «Rendered more hooks than during the previous render.»: на обновлении хуков больше, чем было. В обратную сторону (был user, стал null) — «Rendered fewer hooks than expected. This may be caused by an accidental early return statement.» React прямо подсказывает: ранний return.',
      },
      {
        title: 'Исправление',
        text: 'Ранний `return` — тоже условие, просто неявное. Все хуки поднимаем выше любого `return`, тогда их число и порядок одинаковы на каждом рендере. Лишний `useState` при `user = null` ничего не стоит.',
        code: `const [theme] = useState('light');
const [likes, setLikes] = useState(0);
if (!user) return <p>Загрузка…</p>;`,
      },
    ],
    mistakes: [
      'Обернуть второй `useState` в `if (user)` — это тот же условный хук, ошибка останется.',
      'Вынести `likes` в переменную модуля (`let likes = 0`): значение станет общим для всех экземпляров компонента и не вызовет перерисовку.',
      'Решить, что раз первым хуком `theme` всё работает, то и дальше можно: правило про **все** хуки, а не про первый.',
    ],
  },
  hints: [
    'Сколько хуков вызывается, когда `user = null`, и сколько — когда user есть?',
    'Ранний `return` — это условие. Хуки должны быть выше него.',
  ],
});

export const customHookQuiz = quiz({
  id: 'custom-hook-state',
  level: 'J',
  question: 'Два компонента вызывают один и тот же кастомный хук `useCounter()`. Общий ли у них счётчик?',
  options: [
    { text: 'Нет: кастомный хук — это просто функция, вызывающая хуки. Его ячейки попадают в список того компонента, который его вызвал', correct: true, explain: 'Хуки переиспользуют **логику**, а не состояние. Для общего состояния нужен подъём, контекст или внешний стор.' },
    { text: 'Да, хук — синглтон', explain: 'Нет, каждое использование — свои ячейки на своём Fiber.' },
  ],
});

export const hookCursor = exercise({
  id: 'hook-cursor',
  title: '🔧 Свой список хуков и курсор',
  level: 'M',
  starter: `
// Мини-React: один компонент, один «Fiber».
// createRuntime() возвращает { fiber, render, useState, useRef }.
//
// fiber.memoizedState — первый хук списка (null, пока хуков нет).
// Хук — объект { kind, memoizedState, next }:
//   kind — 'useState' или 'useRef'; next — следующий хук или null.
//
// render(Component, props):
//   - mount, если fiber.memoizedState === null: хуки СОЗДАЮТСЯ по мере вызовов;
//   - иначе update: хуки БЕРУТСЯ из списка по порядку;
//   - возвращает то, что вернул Component(props).
// useState(initial) → [значение, setState].
//   На mount: если initial — функция, вызвать её (ленивая инициализация).
//   setState(v) просто записывает v в хук (перерисовку тест вызывает сам).
// useRef(initial) → объект { current }, один и тот же на каждом рендере.
//
// Ошибки (тексты — как в React):
//   - хук вне render → 'Invalid hook call';
//   - на update хуков больше, чем в списке →
//     'Rendered more hooks than during the previous render.';
//   - render закончился, а в списке остались хуки →
//     'Rendered fewer hooks than expected.';
// Смена вида хука в той же ячейке (был useState, стал useRef) — не ошибка,
// а предупреждение: строка 'Hook #<номер с 0>: <был> → <стал>' в fiber.warnings.

function createRuntime() {
  const fiber = { memoizedState: null, warnings: [] };
  function render(Component, props) {
    return Component(props);
  }
  function useState(initial) {
    return [initial, () => {}];
  }
  function useRef(initial) {
    return { current: initial };
  }
  return { fiber, render, useState, useRef };
}
`,
  solution: `
function createRuntime() {
  const fiber = { memoizedState: null, warnings: [] };
  let rendering = false;
  let isMount = false;
  let cursor = null; // последний хук, выданный в этом рендере
  let index = 0;

  function nextHook(kind) {
    if (!rendering) throw new Error('Invalid hook call');
    let hook;
    if (isMount) {
      hook = { kind, memoizedState: undefined, next: null };
      if (cursor === null) fiber.memoizedState = hook;
      else cursor.next = hook;
    } else {
      hook = cursor === null ? fiber.memoizedState : cursor.next;
      if (hook === null) throw new Error('Rendered more hooks than during the previous render.');
      if (hook.kind !== kind) fiber.warnings.push('Hook #' + index + ': ' + hook.kind + ' → ' + kind);
    }
    cursor = hook;
    index++;
    return hook;
  }

  function render(Component, props) {
    isMount = fiber.memoizedState === null;
    rendering = true;
    cursor = null;
    index = 0;
    try {
      const out = Component(props);
      const rest = cursor === null ? fiber.memoizedState : cursor.next;
      if (!isMount && rest !== null) throw new Error('Rendered fewer hooks than expected.');
      return out;
    } finally {
      rendering = false;
    }
  }

  function useState(initial) {
    const mount = isMount;
    const hook = nextHook('useState');
    if (mount) hook.memoizedState = typeof initial === 'function' ? initial() : initial;
    return [hook.memoizedState, (v) => { hook.memoizedState = v; }];
  }

  function useRef(initial) {
    const mount = isMount;
    const hook = nextHook('useRef');
    if (mount) hook.memoizedState = { current: initial };
    return hook.memoizedState;
  }

  return { fiber, render, useState, useRef };
}
`,
  tests: `
it('mount строит связный список в порядке вызовов', () => {
  const rt = createRuntime();
  rt.render(() => { rt.useState('a'); rt.useRef(1); rt.useState('b'); });
  const h0 = rt.fiber.memoizedState;
  expect(h0.kind).toBe('useState');
  expect(h0.memoizedState).toBe('a');
  expect(h0.next.kind).toBe('useRef');
  expect(h0.next.memoizedState).toEqual({ current: 1 });
  expect(h0.next.next.memoizedState).toBe('b');
  expect(h0.next.next.next).toBe(null);
});
it('update читает ячейки по порядку и не создаёт новые', () => {
  const rt = createRuntime();
  let set;
  const C = () => { const [n, s] = rt.useState(0); set = s; const [t] = rt.useState('x'); return n + t; };
  expect(rt.render(C)).toBe('0x');
  const first = rt.fiber.memoizedState;
  set(5);
  expect(rt.render(C)).toBe('5x');
  expect(rt.fiber.memoizedState).toBe(first);
  expect(first.next.next).toBe(null);
});
it('начальное значение и ленивый инициализатор — только на mount', () => {
  const rt = createRuntime();
  let calls = 0;
  const C = (p) => rt.useState(() => { calls++; return p.v; })[0];
  expect(rt.render(C, { v: 1 })).toBe(1);
  expect(rt.render(C, { v: 2 })).toBe(1);
  expect(calls).toBe(1);
});
it('useRef возвращает тот же объект', () => {
  const rt = createRuntime();
  const refs = [];
  const C = () => { refs.push(rt.useRef(0)); };
  rt.render(C); rt.render(C);
  expect(refs[0]).toBe(refs[1]);
});
it('лишний хук на update — Rendered more hooks', () => {
  const rt = createRuntime();
  const C = (p) => { rt.useState(1); if (p.x) rt.useState(2); };
  rt.render(C, { x: false });
  expect(() => rt.render(C, { x: true })).toThrow('Rendered more hooks than during the previous render.');
});
it('недостающий хук — Rendered fewer hooks', () => {
  const rt = createRuntime();
  const C = (p) => { rt.useState(1); if (p.x) rt.useState(2); };
  rt.render(C, { x: true });
  expect(() => rt.render(C, { x: false })).toThrow('Rendered fewer hooks than expected.');
});
it('сдвиг: условный хук в середине отдаёт чужое значение и даёт предупреждение', () => {
  const rt = createRuntime();
  let age;
  const C = (p) => { rt.useState('Анна'); if (p.bio) rt.useState('Frontend'); age = rt.useState(30)[0]; rt.useRef(null); };
  rt.render(C, { bio: true });
  expect(() => rt.render(C, { bio: false })).toThrow('Rendered fewer hooks than expected.');
  expect(age).toBe('Frontend');
  expect(rt.fiber.warnings).toContain('Hook #2: useState → useRef');
});
it('хук вне render — Invalid hook call', () => {
  const rt = createRuntime();
  expect(() => rt.useState(0)).toThrow('Invalid hook call');
  rt.render(() => rt.useState(0));
  expect(() => rt.useRef(0)).toThrow('Invalid hook call');
});
it('компонент без хуков не ломает следующий рендер', () => {
  const rt = createRuntime();
  expect(rt.render(() => 'ok')).toBe('ok');
  expect(rt.render(() => 'ok2')).toBe('ok2');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранит рантайм между вызовами',
        text: 'Кроме `fiber` нужны три переменные «текущего рендера»: `rendering` (идёт ли рендер — для ошибки вне компонента), `isMount` (создаём или читаем) и `cursor` — последний выданный хук. Это ровно `currentlyRenderingFiber`, диспетчер и `workInProgressHook` из React, только в одном экземпляре.',
      },
      {
        title: 'Один общий шаг для всех хуков',
        text: 'Любой хук начинается одинаково: взять следующую ячейку. На mount — создать и прицепить к `cursor.next` (или к `fiber.memoizedState`, если это первая). На update — взять `cursor.next`; если её нет — хуков стало больше.',
        code: `hook = cursor === null ? fiber.memoizedState : cursor.next;
if (hook === null) throw new Error('Rendered more hooks than during the previous render.');`,
      },
      {
        title: 'Проверка в конце рендера',
        text: 'Компонент вернул результат. Если после последнего выданного хука в списке ещё что-то есть — хуков стало меньше. Именно поэтому React узнаёт о «fewer hooks» только в конце: до этого он не знает, что вызовов больше не будет.',
        code: `const rest = cursor === null ? fiber.memoizedState : cursor.next;
if (!isMount && rest !== null) throw new Error('Rendered fewer hooks than expected.');`,
      },
      {
        title: 'Сдвиг на числах',
        text: 'Mount с `bio = true`: ячейки #0 «Анна», #1 «Frontend», #2 30, #3 ref. Update с `bio = false`: третий вызов (`useState(30)`) получает #1 → `\'Frontend\'`; `useRef` получает #2 (`useState`) → предупреждение `Hook #2: useState → useRef`; в списке остаётся #3 → «fewer hooks».',
      },
      {
        title: 'Сбросить `rendering` при любом исходе',
        text: '`try … finally`: если компонент бросил ошибку, рантайм не должен остаться «в рендере», иначе хук вне компонента не даст `Invalid hook call`.',
      },
    ],
    mistakes: [
      'Определять mount по счётчику рендеров, а не по пустому списку: компонент без хуков тогда на втором рендере станет «update» без ячеек.',
      'Хранить хуки в массиве и индексе — работает, но задача про связный список, как в React: тест проверяет `next`.',
      'Вызывать ленивый инициализатор на каждом рендере: он нужен только для начального значения.',
    ],
  },
  hints: [
    'Держи `cursor` — последний выданный в этом рендере хук. Следующий — `cursor.next` (или первый, если `cursor === null`).',
    'Mount или update — решай в начале `render` по `fiber.memoizedState === null`.',
    '«More» проверяется при выдаче хука, «fewer» — после возврата из компонента.',
  ],
});

export const updateQueue = exercise({
  id: 'update-queue',
  title: 'Кольцевая очередь обновлений и eager state',
  level: 'S',
  starter: `
// Модель очереди одного useState.
// hook = { memoizedState, queue: { pending } }
// Обновление — объект { action, next }. Очередь — КОЛЬЦО:
//   queue.pending — ПОСЛЕДНЕЕ обновление, queue.pending.next — первое,
//   у последнего next указывает на первое. Пустая очередь — pending === null.
//
// dispatch(hook, action) — то, что делает setState. Возвращает true, если
//   нужен рендер, и false, если React может его не планировать:
//   если очередь пуста и новое значение Object.is-равно текущему (eager state) —
//   обновление НЕ добавлять и вернуть false. Иначе — добавить в кольцо, вернуть true.
// render(hook) — то, что делает useState на рендере: применить все обновления
//   от первого к последнему (функция — вызвать с прошлым значением, иначе — взять
//   значение), записать итог в memoizedState, очистить очередь, вернуть итог.

function reduce(state, action) {
  return typeof action === 'function' ? action(state) : action;
}

function dispatch(hook, action) {
  return true;
}

function render(hook) {
  return hook.memoizedState;
}
`,
  solution: `
function reduce(state, action) {
  return typeof action === 'function' ? action(state) : action;
}

function dispatch(hook, action) {
  const queue = hook.queue;
  if (queue.pending === null) {
    const eager = reduce(hook.memoizedState, action);
    if (Object.is(eager, hook.memoizedState)) return false;
  }
  const update = { action, next: null };
  const last = queue.pending;
  if (last === null) {
    update.next = update; // кольцо из одного
  } else {
    update.next = last.next; // новое смотрит на первое
    last.next = update;      // бывшее последнее — на новое
  }
  queue.pending = update;
  return true;
}

function render(hook) {
  const last = hook.queue.pending;
  let state = hook.memoizedState;
  if (last !== null) {
    let u = last.next; // первое
    do {
      state = reduce(state, u.action);
      u = u.next;
    } while (u !== last.next);
    hook.queue.pending = null;
  }
  hook.memoizedState = state;
  return state;
}
`,
  tests: `
const mk = (v) => ({ memoizedState: v, queue: { pending: null } });

it('кольцо: pending — последнее, pending.next — первое', () => {
  const h = mk(0);
  dispatch(h, 1); dispatch(h, 2); dispatch(h, 3);
  const p = h.queue.pending;
  expect(p.action).toBe(3);
  expect(p.next.action).toBe(1);
  expect(p.next.next.action).toBe(2);
  expect(p.next.next.next).toBe(p);
});
it('одно обновление смотрит само на себя', () => {
  const h = mk(0);
  dispatch(h, 7);
  expect(h.queue.pending.next).toBe(h.queue.pending);
});
it('применяет по порядку: 1, x + 10, x * 2 → 22', () => {
  const h = mk(0);
  dispatch(h, 1); dispatch(h, (x) => x + 10); dispatch(h, (x) => x * 2);
  expect(render(h)).toBe(22);
  expect(h.memoizedState).toBe(22);
  expect(h.queue.pending).toBe(null);
});
it('значение до рендера не меняется', () => {
  const h = mk(0);
  dispatch(h, 5);
  expect(h.memoizedState).toBe(0);
});
it('три раза count + 1 по значению — это 1, функцией — 3', () => {
  const a = mk(0);
  dispatch(a, 1); dispatch(a, 1); dispatch(a, 1);
  expect(render(a)).toBe(1);
  const b = mk(0);
  dispatch(b, (x) => x + 1); dispatch(b, (x) => x + 1); dispatch(b, (x) => x + 1);
  expect(render(b)).toBe(3);
});
it('eager: то же значение при пустой очереди — без рендера и без обновления', () => {
  const h = mk(10);
  expect(dispatch(h, 10)).toBe(false);
  expect(dispatch(h, (x) => x)).toBe(false);
  expect(h.queue.pending).toBe(null);
  expect(dispatch(h, 11)).toBe(true);
});
it('eager только при пустой очереди: иначе обновление встаёт в кольцо', () => {
  const h = mk(0);
  dispatch(h, 5);
  expect(dispatch(h, 0)).toBe(true);
  expect(render(h)).toBe(0);
});
it('сравнение через Object.is: NaN равен NaN, 0 не равен -0', () => {
  expect(dispatch(mk(NaN), NaN)).toBe(false);
  expect(dispatch(mk(0), -0)).toBe(true);
});
it('render с пустой очередью возвращает текущее значение', () => {
  expect(render(mk('x'))).toBe('x');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем кольцо',
        text: 'Нужны две операции за O(1): добавить в конец (на каждый `setState`) и начать обход с начала (на рендере). Обычному списку для этого нужны два указателя. В кольце хватает одного — на **последний**: первый — это `last.next`.',
      },
      {
        title: 'Вставка в кольцо',
        text: 'Пусто — новое обновление смотрит само на себя. Иначе вставляем его между последним и первым и объявляем последним. Ровно так делает `finishQueueingConcurrentUpdates` в React.',
        code: `update.next = last.next;
last.next = update;
queue.pending = update;`,
      },
      {
        title: 'Обход и применение',
        text: 'Начинаем с `last.next`, идём, пока снова не вернёмся к первому. Функция-обновление получает результат предыдущего шага — поэтому `x => x + 1` три раза даёт 3, а `1` три раза — 1. Для 1, `x + 10`, `x * 2`: 0 → 1 → 11 → 22.',
      },
      {
        title: 'Eager state',
        text: 'Если очередь пуста, итог известен заранее: `reduce(текущее, action)`. Совпал по `Object.is` — рендер не нужен. Если очередь не пуста, итог зависит от всех обновлений до этого, считать заранее нельзя — встаём в кольцо. В React условие — «у Fiber нет запланированной работы», здесь упрощено до «очередь пуста».',
      },
    ],
    mistakes: [
      'Хранить в `pending` первое обновление: тогда, чтобы добавить в конец, придётся идти по всему кольцу.',
      'Сравнивать через `===`: `NaN === NaN` ложно (лишний рендер), `0 === -0` истинно (пропущенное обновление). React использует `Object.is`.',
      'Делать eager-проверку при непустой очереди: `setX(5); setX(0)` при `x = 0` потеряет второе обновление, и на экране останется 5.',
      'Забыть очистить `pending` после рендера — следующий рендер применит обновления повторно.',
    ],
  },
  hints: [
    'Пустая очередь: `update.next = update`. Иначе: `update.next = last.next; last.next = update`.',
    'Обход: `let u = last.next; do { …; u = u.next } while (u !== last.next)`.',
    'Eager-проверку делай только при `queue.pending === null` и через `Object.is`.',
  ],
});
