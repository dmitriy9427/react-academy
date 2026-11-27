import { exercise, playground, quiz } from '../../src/data/types';

// Часы Motion под управлением теста (как в 35/01) и подставная системная настройка «уменьшить движение».
const ENV = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withClock = async (fn) => {
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  MOTION_REF.processFrame(NOW);
  const tick = async (ms) => {
    // кадры по 50 мс: конец анимации выхода Motion замечает на ближайшем кадре
    for (let left = ms; left > 0; left -= 50) {
      NOW += Math.min(50, left);
      await act(async () => { MOTION_REF.processFrame(NOW); });
    }
  };
  try { await fn(tick); } finally { MOTION_REF.MotionGlobalConfig.useManualTiming = false; }
};
// Motion спрашивает систему один раз и запоминает ответ, поэтому память сбрасываем до и после.
const withSystemMotion = async (reduce, fn) => {
  const real = window.matchMedia;
  const forget = () => {
    MOTION_REF.hasReducedMotionListener.current = false;
    MOTION_REF.prefersReducedMotion.current = null;
  };
  window.matchMedia = () => ({ matches: reduce, addEventListener() {}, removeEventListener() {} });
  forget();
  try { await fn(); } finally { cleanup(); window.matchMedia = real; forget(); }
};
// Число из transform: read(el, 'translateX') -> 50; нет функции -> 0 (для scale -> 1).
const read = (el, fn) => {
  const m = new RegExp(fn + '\\(([-\\d.e]+)').exec(el.style.transform || '');
  return m ? Number(m[1]) : fn.startsWith('scale') ? 1 : 0;
};
const opacity = (el) => Number(el.style.opacity);
`;

// «Ленивый загрузчик» под управлением теста: промис выполнится только после release().
const LOADER = String.raw`
import { domAnimation as T_FEATURES, m as TM, motion as TMOTION } from 'motion/react';
const deferred = () => {
  const state = { calls: 0 };
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  state.load = () => { state.calls++; return promise; };
  state.release = async () => { await act(async () => { resolve(T_FEATURES); }); };
  return state;
};
`;

export const bundleQuiz = quiz({
  id: 'motion-prod-bundle-quiz',
  level: 'M',
  question: 'Команда заменила все `motion.div` на `m.div` и обернула приложение так. Насколько уменьшится код на старте?',
  code: `import { LazyMotion, domMax } from 'motion/react';
import * as m from 'motion/react-m';

<LazyMotion features={domMax}>
  <App />
</LazyMotion>`,
  options: [
    {
      text: 'Практически не уменьшится: `domMax`, загруженный сразу, — это всё то же самое, что уже есть внутри `motion`',
      correct: true,
      explain:
        'В замере урока `motion` добавляет 44,9 КБ, а `m` вместе с `LazyMotion` и `domMax` — 45,0 КБ. Экономят две вещи: набор поменьше (`domAnimation`) и загрузка набора отдельным файлом после старта.',
    },
    { text: 'Примерно до 5 КБ', explain: 'Около 5 КБ весит `m` без возможностей. Здесь набор `domMax` импортирован обычным `import` и лежит в основном файле.' },
    { text: 'Вдвое', explain: 'Вдвое меньше на старте даёт даже не `domAnimation`, а только отложенная загрузка набора.' },
    { text: 'Увеличится вдвое: Motion окажется в сборке два раза', explain: 'Бандлер кладёт модуль в сборку один раз, сколько бы раз его ни импортировали.' },
  ],
});

export const transformQuiz = quiz({
  id: 'motion-prod-transform-quiz',
  level: 'S',
  question: 'В системе включено «уменьшить движение». Что увидит человек?',
  code: `<MotionConfig reducedMotion="user">
  <motion.div
    initial={{ opacity: 0, transform: 'translateX(-300px)' }}
    animate={{ opacity: 1, transform: 'translateX(0px)' }}
  />
</MotionConfig>`,
  options: [
    {
      text: 'Блок проедет 300 пикселей и проявится, как будто настройки нет',
      correct: true,
      explain:
        'Motion выключает движение по списку имён свойств: `x`, `y`, `scale`, `rotate`, `width`, `top` и так далее. Строка `transform` целиком в этот список не входит. Пишите `x: -300`.',
    },
    { text: 'Блок сразу окажется на месте и плавно проявится', explain: 'Так было бы с `x: -300`: имя `x` есть в списке, а `transform` — нет.' },
    { text: 'Блок появится мгновенно, без всякой анимации', explain: 'Настройка не выключает все анимации: `opacity` и цвет продолжают играть.' },
    { text: 'Ошибку: `transform` строкой анимировать нельзя', explain: 'Можно: Motion смешивает строки, если в них одинаковый набор функций.' },
  ],
});

export const ssrQuiz = quiz({
  id: 'motion-prod-ssr-quiz',
  level: 'M',
  question: 'Страница строится на сервере. У посетителя плохая связь: HTML пришёл, а файл с JavaScript ещё грузится. Что с заголовком?',
  code: `<motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
  Распродажа до воскресенья
</motion.h1>`,
  options: [
    {
      text: 'Его не видно: сервер записал в разметку `style="opacity:0;transform:translateY(20px)"`, а убрать эти стили некому',
      correct: true,
      explain:
        'Сервер рисует состояние из `initial`. Так нет мигания «показали, спрятали, проявили», но пока скрипт не загрузился, текста на экране нет. Для главного содержимого первого экрана ставьте `initial={false}` или обходитесь CSS-анимацией.',
    },
    { text: 'Он виден: анимации выполняются на сервере до конца', explain: 'Сервер не проигрывает анимации: у него нет кадров и экрана.' },
    { text: 'Он виден: `motion` на сервере не добавляет стилей', explain: 'Добавляет: `renderToString` выводит стили из `initial`.' },
    { text: 'Он мигнёт: сначала виден, потом пропадёт', explain: 'Так было бы, если бы сервер не писал стили, а `initial` применялся только после загрузки скрипта.' },
  ],
});

export const toolQuiz = quiz({
  id: 'motion-prod-tool-quiz',
  level: 'S',
  question: 'Где инструмент подобран разумно? Выберите все подходящие пары.',
  options: [
    { text: 'Кнопка чуть темнеет при наведении → CSS `transition`', correct: true, explain: 'Два состояния, прерывание простое, ни байта JavaScript.' },
    {
      text: 'Карточки React-списка уезжают при удалении, соседи плавно сдвигаются → Motion: `AnimatePresence` и `layout`',
      correct: true,
      explain: 'Удержать удаляемый элемент и проиграть сдвиг соседей средствами CSS в React неудобно, а здесь это два пропа.',
    },
    {
      text: 'Промостраница: сцена из двадцати шагов, привязанная к прокрутке, с закреплением экрана → GSAP и ScrollTrigger',
      correct: true,
      explain: 'Длинная режиссура по таймлайну и закрепление (pin) — сильная сторона GSAP (модуль 34).',
    },
    {
      text: 'Виджет без React, который вставляют на чужие сайты: плавно показать окошко → WAAPI `element.animate()` или CSS',
      correct: true,
      explain: 'Всё уже есть в браузере; библиотека на десятки килобайт ради одного появления не нужна.',
    },
    {
      text: 'Полоса «сколько прочитано» → `setState` в обработчике `scroll` и CSS `transition` на ширину',
      explain: 'Рендер на каждом кадре и анимация `width`. Нужны `animation-timeline` или `useScroll` и `scaleX` (35/07).',
    },
    {
      text: 'Экономия бандла в React-приложении с одним плавным появлением модалки → подключить `motion` ради него целиком',
      explain: '45 КБ ради одного эффекта. Хватит CSS-анимации; если Motion всё же нужен — `LazyMotion` и `m`.',
    },
  ],
});

export const appMotion = exercise({
  id: 'motion-prod-app-provider',
  title: 'Корневая обёртка анимаций',
  level: 'J',
  env: 'react',
  starter: `
import { useState } from 'react';
import { LazyMotion, MotionConfig, domAnimation, m } from 'motion/react';

// AppMotion оборачивает всё приложение. Внутри неё:
// 1) возможности Motion грузятся лениво: функцией loadFeatures (она возвращает промис с набором);
// 2) случайный motion.* вместо m.* вызывает ошибку (режим strict);
// 3) системная настройка «уменьшить движение» учитывается;
// 4) переход по умолчанию — 0.2 с, равномерно (ease: 'linear').
export function AppMotion({ loadFeatures, children }) {
  return children;
}

// Демо для превью: набор «приезжает» через полсекунды.
const load = () => new Promise((resolve) => setTimeout(() => resolve(domAnimation), 500));

export default function App() {
  const [right, setRight] = useState(false);
  return (
    <AppMotion loadFeatures={load}>
      <button onClick={() => setRight((v) => !v)}>Передвинуть</button>
      <m.div
        initial={{ x: 0 }}
        animate={{ x: right ? 160 : 0 }}
        style={{ width: 60, height: 60, background: '#7c5cff', borderRadius: 12, marginTop: 12 }}
      />
    </AppMotion>
  );
}
`,
  solution: `
import { useState } from 'react';
import { LazyMotion, MotionConfig, domAnimation, m } from 'motion/react';

export function AppMotion({ loadFeatures, children }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: 'linear' }}>
        {children}
      </MotionConfig>
    </LazyMotion>
  );
}

const load = () => new Promise((resolve) => setTimeout(() => resolve(domAnimation), 500));

export default function App() {
  const [right, setRight] = useState(false);
  return (
    <AppMotion loadFeatures={load}>
      <button onClick={() => setRight((v) => !v)}>Передвинуть</button>
      <m.div
        initial={{ x: 0 }}
        animate={{ x: right ? 160 : 0 }}
        style={{ width: 60, height: 60, background: '#7c5cff', borderRadius: 12, marginTop: 12 }}
      />
    </AppMotion>
  );
}
`,
  tests:
    ENV +
    LOADER +
    String.raw`
const box = () => document.querySelector('[data-box]');
const scene = (load) => (
  <AppMotion loadFeatures={load}>
    <TM.div data-box="" initial={{ opacity: 0, x: 0 }} animate={{ opacity: 1, x: 100 }} />
  </AppMotion>
);

it('до загрузки набора элемент стоит в initial, после — едет 0.2 с равномерно', async () => {
  await withSystemMotion(false, () => withClock(async (tick) => {
    const loader = deferred();
    render(scene(loader.load));
    await tick(200);
    expect(read(box(), 'translateX')).toBe(0);
    expect(opacity(box())).toBe(0);
    await loader.release();
    await tick(100);
    expect(read(box(), 'translateX')).toBeCloseTo(50, 0);
    expect(opacity(box())).toBeCloseTo(0.5, 1);
    await tick(150);
    expect(read(box(), 'translateX')).toBeCloseTo(100, 0);
  }));
});

it('набор запрашивается один раз, даже если обёртка перерисовалась', async () => {
  await withClock(async () => {
    const loader = deferred();
    const view = render(scene(loader.load));
    view.rerender(scene(loader.load));
    await loader.release();
    view.rerender(scene(loader.load));
    expect(loader.calls).toBe(1);
  });
});

it('«уменьшить движение»: сдвиг мгновенный, прозрачность плавная', async () => {
  await withSystemMotion(true, () => withClock(async (tick) => {
    const loader = deferred();
    render(scene(loader.load));
    await loader.release();
    await tick(100);
    expect(read(box(), 'translateX')).toBeCloseTo(100, 0);
    expect(opacity(box())).toBeCloseTo(0.5, 1);
  }));
});

it('motion.div внутри обёртки вызывает ошибку', () => {
  const loader = deferred();
  expect(() => render(<AppMotion loadFeatures={loader.load}><TMOTION.div /></AppMotion>)).toThrow(/LazyMotion/);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что именно нужно',
        text: 'Четыре требования ложатся на две обёртки Motion: `LazyMotion` отвечает за то, **откуда берутся возможности**, а `MotionConfig` — за то, **как** анимировать.',
      },
      {
        title: 'Ленивая загрузка',
        text: 'В `features` передаётся **сама функция**, а не её результат. Увидев функцию, `LazyMotion` вызовет её один раз после первого рендера и дождётся промиса.',
        code: `<LazyMotion features={loadFeatures} strict>`,
      },
      {
        title: 'Строгий режим',
        text: '`strict` ловит забытый `motion.div`: такой компонент приносит все возможности с собой, и экономия пропадает. Проверка работает только в режиме разработки.',
      },
      {
        title: 'Правила анимаций',
        text: '`reducedMotion="user"` включает уважение системной настройки (по умолчанию стоит `"never"`), `transition` задаёт переход всем потомкам без своего.',
        code: `<MotionConfig reducedMotion="user" transition={{ duration: 0.2, ease: 'linear' }}>
  {children}
</MotionConfig>`,
      },
    ],
    mistakes: [
      '`features={loadFeatures()}` — передан промис, а не функция: `LazyMotion` примет его за готовый пустой набор, и анимации не заработают.',
      'Импортировать `domAnimation` внутри обёртки и передать напрямую — набор окажется в основном файле.',
      '`MotionConfig` без `reducedMotion` — настройка системы не учитывается: значение по умолчанию `"never"`.',
    ],
  },
  hints: ['`LazyMotion` принимает в `features` либо набор, либо функцию, возвращающую промис с набором.', 'Вторая обёртка — `MotionConfig` с пропами `reducedMotion` и `transition`.'],
});

export const splitPolicy = exercise({
  id: 'motion-prod-split-target',
  title: 'Что отключит reducedMotion',
  level: 'M',
  env: 'react',
  starter: `
// splitTarget(keys, policy, systemReduce) -> { jump, play }
//   keys         — имена свойств из animate, например ['x', 'opacity']
//   policy       — проп reducedMotion: 'never' | 'user' | 'always'; не передан — как по умолчанию
//   systemReduce — включено ли «уменьшить движение» в системе (true / false)
//   jump         — свойства, которые встанут в цель мгновенно; play — те, что проиграют анимацию
//   Порядок имён внутри jump и play — как в keys.
export function splitTarget(keys, policy, systemReduce) {
  return { jump: [], play: keys };
}
`,
  solution: `
const TRANSFORMS = [
  'transformPerspective', 'x', 'y', 'z', 'translateX', 'translateY', 'translateZ',
  'scale', 'scaleX', 'scaleY', 'scaleZ', 'rotate', 'rotateX', 'rotateY', 'rotateZ',
  'skew', 'skewX', 'skewY',
];
const POSITIONAL = new Set(['width', 'height', 'top', 'left', 'right', 'bottom', ...TRANSFORMS]);

export function splitTarget(keys, policy = 'never', systemReduce) {
  const reduce = policy === 'always' || (policy === 'user' && systemReduce);
  const jumps = (key) => reduce && POSITIONAL.has(key);
  return {
    jump: keys.filter(jumps),
    play: keys.filter((key) => !jumps(key)),
  };
}
`,
  tests:
    ENV +
    String.raw`
import { motion as TMOTION, MotionConfig as TConfig } from 'motion/react';

it('политика: когда вообще что-то отключается', () => {
  const keys = ['x', 'opacity'];
  const off = { jump: [], play: ['x', 'opacity'] };
  const on = { jump: ['x'], play: ['opacity'] };
  expect(splitTarget(keys, 'always', false)).toEqual(on);
  expect(splitTarget(keys, 'always', true)).toEqual(on);
  expect(splitTarget(keys, 'user', true)).toEqual(on);
  expect(splitTarget(keys, 'user', false)).toEqual(off);
  expect(splitTarget(keys, 'never', true)).toEqual(off);
  expect(splitTarget(keys, undefined, true)).toEqual(off);
});

it('порядок имён сохраняется', () => {
  expect(splitTarget(['opacity', 'rotate', 'color', 'y'], 'user', true))
    .toEqual({ jump: ['rotate', 'y'], play: ['opacity', 'color'] });
});

it('трансформации и размеры совпадают с настоящим Motion', async () => {
  const cases = [
    ['x', 0, 100], ['y', 0, 100], ['scale', 0.5, 1], ['scaleX', 0, 2], ['rotate', 0, 90], ['skewX', 0, 10],
    ['width', 0, 100], ['height', 0, 100], ['top', 0, 100], ['left', 0, 100],
    ['opacity', 0, 1], ['margin', 0, 100], ['maxHeight', 0, 100], ['backgroundColor', '#000000', '#ffffff'],
    ['transform', 'translateX(0px)', 'translateX(100px)'], ['--progress', 0, 100],
  ];
  for (const [key, from, to] of cases) {
    let real;
    await withSystemMotion(true, () => withClock(async (tick) => {
      const going = render(
        <TConfig reducedMotion="user">
          <TMOTION.div initial={{ [key]: from }} animate={{ [key]: to }} transition={{ duration: 0.2, ease: 'linear' }} />
        </TConfig>,
      );
      await tick(100);
      const middle = going.container.firstChild.getAttribute('style');
      going.unmount();
      // эталон «уже в цели»: initial={false} рисует сразу конечное значение
      const done = render(<TMOTION.div initial={false} animate={{ [key]: to }} />);
      real = middle === done.container.firstChild.getAttribute('style');
    }));
    const mine = splitTarget([key], 'user', true).jump.includes(key);
    expect(key + ': ' + mine).toBe(key + ': ' + real);
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два независимых вопроса',
        text: 'Сначала: **действует ли** уменьшение движения (решают политика и система). Потом: **попадает ли** под него конкретное свойство (решает имя).',
      },
      {
        title: 'Когда действует',
        text: '`always` — всегда; `user` — только если включено в системе; `never` — никогда. Проп не передан — это `never`.',
        code: `const reduce = policy === 'always' || (policy === 'user' && systemReduce);`,
      },
      {
        title: 'Список имён',
        text: 'Мгновенными становятся трансформации (`x`, `scale`, `rotate`, `skew` и их варианты по осям) и шесть свойств раскладки: `width`, `height`, `top`, `left`, `right`, `bottom`. Всё остальное играет, даже `margin` и строка `transform`.',
        code: `const POSITIONAL = new Set(['width', 'height', 'top', 'left', 'right', 'bottom', ...TRANSFORMS]);`,
      },
      {
        title: 'Разделить список',
        text: 'Два фильтра с противоположными условиями сохраняют порядок.',
        code: `return { jump: keys.filter(jumps), play: keys.filter((k) => !jumps(k)) };`,
      },
    ],
    mistakes: [
      'Считать, что отключается всё, что «двигает» глазами: `margin`, `maxHeight` и строка `transform` продолжают анимироваться.',
      'Считать значением по умолчанию `user` — по умолчанию `never`.',
      'Забыть политику `always`, которая действует без системной настройки.',
    ],
  },
  hints: ['Список имён есть в таблице урока.', 'Сначала вычислите одно булево «уменьшаем ли», потом фильтруйте имена.'],
});

export const reducedDrawer = exercise({
  id: 'motion-prod-reduced-drawer',
  title: 'Панель без укачивания',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

// Боковая панель. Переход: { duration: 0.2, ease: 'linear' }.
// Обычно: выезжает справа (x от '100%' до 0) и проявляется; уходит тем же путём.
// «Уменьшить движение» в системе: никакого сдвига — ни при входе, ни при выходе, только прозрачность.
// Сейчас системная настройка не учитывается.
export function Drawer({ open }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          role="dialog"
          aria-label="Фильтры"
          initial={{ opacity: 0, x: '100%' }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: '100%' }}
          transition={{ duration: 0.2, ease: 'linear' }}
          style={{ width: 200, padding: 16, marginLeft: 'auto', background: '#ede9ff', borderRadius: 12 }}
        >
          Фильтры
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export default function App() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ overflow: 'hidden', minHeight: 100 }}>
      <button onClick={() => setOpen((v) => !v)}>{open ? 'Закрыть' : 'Открыть'}</button>
      <Drawer open={open} />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

export function Drawer({ open }) {
  const reduce = useReducedMotion();
  // при уменьшенном движении x вообще не участвует
  const hidden = reduce ? { opacity: 0 } : { opacity: 0, x: '100%' };
  const shown = reduce ? { opacity: 1 } : { opacity: 1, x: 0 };
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          role="dialog"
          aria-label="Фильтры"
          initial={hidden}
          animate={shown}
          exit={hidden}
          transition={{ duration: 0.2, ease: 'linear' }}
          style={{ width: 200, padding: 16, marginLeft: 'auto', background: '#ede9ff', borderRadius: 12 }}
        >
          Фильтры
        </motion.aside>
      )}
    </AnimatePresence>
  );
}

export default function App() {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ overflow: 'hidden', minHeight: 100 }}>
      <button onClick={() => setOpen((v) => !v)}>{open ? 'Закрыть' : 'Открыть'}</button>
      <Drawer open={open} />
    </div>
  );
}
`,
  tests:
    ENV +
    String.raw`
const panel = () => screen.queryByRole('dialog');
const shifted = () => panel().style.transform.includes('translateX');

it('обычный режим: въезжает и проявляется', async () => {
  await withSystemMotion(false, () => withClock(async (tick) => {
    render(<Drawer open={true} />);
    await tick(100);
    expect(opacity(panel())).toBeCloseTo(0.5, 1);
    expect(read(panel(), 'translateX')).toBeCloseTo(50, 0);
    await tick(150);
    expect(read(panel(), 'translateX')).toBe(0);
  }));
});

it('обычный режим: уезжает и только потом удаляется', async () => {
  await withSystemMotion(false, () => withClock(async (tick) => {
    const view = render(<Drawer open={true} />);
    await tick(300);
    view.rerender(<Drawer open={false} />);
    await tick(100);
    expect(opacity(panel())).toBeCloseTo(0.5, 1);
    expect(read(panel(), 'translateX')).toBeCloseTo(50, 0);
    await tick(250);
    expect(panel()).toBe(null);
  }));
});

it('уменьшить движение: при входе сдвига нет, прозрачность играет', async () => {
  await withSystemMotion(true, () => withClock(async (tick) => {
    render(<Drawer open={true} />);
    expect(shifted()).toBe(false);
    await tick(100);
    expect(shifted()).toBe(false);
    expect(opacity(panel())).toBeCloseTo(0.5, 1);
    await tick(150);
    expect(opacity(panel())).toBe(1);
  }));
});

it('уменьшить движение: при выходе панель гаснет на месте', async () => {
  await withSystemMotion(true, () => withClock(async (tick) => {
    const view = render(<Drawer open={true} />);
    await tick(300);
    view.rerender(<Drawer open={false} />);
    await tick(100);
    expect(shifted()).toBe(false);
    expect(opacity(panel())).toBeCloseTo(0.5, 1);
    await tick(250);
    expect(panel()).toBe(null);
  }));
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему не хватает MotionConfig',
        text: '`reducedMotion="user"` делает `x` мгновенным, но не убирает его. При выходе панель **сразу** прыгнет на `100%` за край и будет гаснуть там, где её не видно.',
      },
      {
        title: 'Спросить настройку',
        text: '`useReducedMotion()` возвращает `true`, если в системе включено «уменьшить движение».',
        code: `const reduce = useReducedMotion();`,
      },
      {
        title: 'Два набора целей',
        text: 'При уменьшенном движении свойства `x` в объектах нет совсем, а не «равно нулю после прыжка».',
        code: `const hidden = reduce ? { opacity: 0 } : { opacity: 0, x: '100%' };
const shown = reduce ? { opacity: 1 } : { opacity: 1, x: 0 };`,
      },
      {
        title: 'Подставить',
        text: '`hidden` служит и начальным состоянием, и целью выхода — вход и выход симметричны.',
        code: `<motion.aside initial={hidden} animate={shown} exit={hidden} />`,
      },
    ],
    mistakes: [
      'Убрать анимацию совсем (`transition={{ duration: 0 }}`) — «уменьшить движение» не значит «выключить всё»: плавное проявление помогает заметить изменение.',
      'Заменить `x` только в `initial` и забыть `exit` — панель «уедет» при закрытии.',
      'Проверять настройку своим `matchMedia` в рендере без подписки и очистки, когда в библиотеке уже есть хук.',
    ],
  },
  hints: ['Хук `useReducedMotion` уже импортирован.', 'Соберите два объекта — «скрыта» и «показана» — и в одном из режимов не кладите в них `x`.'],
});

export const strictLazyBug = exercise({
  id: 'motion-prod-strict-lazy-bug',
  title: 'Оптимизировали, а стало хуже',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { useState } from 'react';
import { AnimatePresence, LazyMotion, domAnimation, m, motion } from 'motion/react';

// Уведомления. Задумано: возможности Motion догружаются функцией loadFeatures после старта.
// А на деле: страница в разработке падает, и набор анимаций всё равно лежит в основном файле.
const T = { duration: 0.2, ease: 'linear' };

export function Toasts({ items, loadFeatures }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <ul>
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <m.li key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={T}>
              <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={T} style={{ display: 'inline-block' }}>
                ●
              </motion.span>{' '}
              {item.text}
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </LazyMotion>
  );
}

const load = () => new Promise((resolve) => setTimeout(() => resolve(domAnimation), 300));

export default function App() {
  const [items, setItems] = useState([{ id: 1, text: 'Заказ оформлен' }]);
  return (
    <div>
      <button onClick={() => setItems((list) => [...list, { id: Date.now(), text: 'Новое уведомление' }])}>Добавить</button>
      <button onClick={() => setItems((list) => list.slice(1))}>Убрать первое</button>
      <Toasts items={items} loadFeatures={load} />
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';
import { AnimatePresence, LazyMotion, domAnimation, m } from 'motion/react';

const T = { duration: 0.2, ease: 'linear' };

export function Toasts({ items, loadFeatures }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      <ul>
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <m.li key={item.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={T}>
              <m.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={T} style={{ display: 'inline-block' }}>
                ●
              </m.span>{' '}
              {item.text}
            </m.li>
          ))}
        </AnimatePresence>
      </ul>
    </LazyMotion>
  );
}

const load = () => new Promise((resolve) => setTimeout(() => resolve(domAnimation), 300));

export default function App() {
  const [items, setItems] = useState([{ id: 1, text: 'Заказ оформлен' }]);
  return (
    <div>
      <button onClick={() => setItems((list) => [...list, { id: Date.now(), text: 'Новое уведомление' }])}>Добавить</button>
      <button onClick={() => setItems((list) => list.slice(1))}>Убрать первое</button>
      <Toasts items={items} loadFeatures={load} />
    </div>
  );
}
`,
  tests:
    ENV +
    LOADER +
    String.raw`
const A = { id: 1, text: 'Первое' };
const B = { id: 2, text: 'Второе' };
const row = (text) => screen.queryAllByRole('listitem').find((li) => li.textContent.includes(text));
const dot = (text) => row(text).querySelector('span');

it('список с сообщениями рендерится без ошибок', () => {
  const loader = deferred();
  render(<Toasts items={[A, B]} loadFeatures={loader.load} />);
  expect(screen.getAllByRole('listitem')).toHaveLength(2);
});

it('пока набор не загружен, ничего не анимируется', async () => {
  await withClock(async (tick) => {
    const loader = deferred();
    const view = render(<Toasts items={[]} loadFeatures={loader.load} />);
    view.rerender(<Toasts items={[B]} loadFeatures={loader.load} />);
    await tick(100);
    expect(opacity(row('Второе'))).toBe(0);
    expect(read(dot('Второе'), 'scale')).toBe(0);
    expect(loader.calls).toBe(1);
  });
});

it('после загрузки новое сообщение проявляется, а значок вырастает', async () => {
  await withClock(async (tick) => {
    const loader = deferred();
    const view = render(<Toasts items={[]} loadFeatures={loader.load} />);
    await loader.release();
    view.rerender(<Toasts items={[B]} loadFeatures={loader.load} />);
    await tick(100);
    expect(opacity(row('Второе'))).toBeCloseTo(0.5, 1);
    expect(read(dot('Второе'), 'scale')).toBeCloseTo(0.5, 1);
    await tick(150);
    view.rerender(<Toasts items={[]} loadFeatures={loader.load} />);
    await tick(100);
    expect(opacity(row('Второе'))).toBeCloseTo(0.5, 1);
    await tick(250);
    expect(row('Второе')).toBe(undefined);
    expect(loader.calls).toBe(1);
  });
});
`,
  walkthrough: {
    steps: [
      { title: 'Прочитать ошибку', text: 'Сообщение говорит, что внутри `LazyMotion` отрисован компонент `motion`. Это ловит режим `strict`.' },
      {
        title: 'Первая причина',
        text: 'Значок внутри строки — `motion.span`. Он несёт все возможности с собой, поэтому сборка не уменьшается. Заменить на `m.span` и убрать импорт `motion`.',
        code: `<m.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={T}>●</m.span>`,
      },
      {
        title: 'Вторая причина',
        text: 'В `features` передан готовый набор, а проп `loadFeatures` не используется. Ошибки это не вызывает, поэтому такой дефект замечают только по размеру файлов.',
        code: `<LazyMotion features={loadFeatures} strict>`,
      },
      {
        title: 'Проверить',
        text: 'В настоящем проекте после правки смотрят на сборку: набор должен лежать отдельным файлом и импортироваться только внутри функции загрузки.',
      },
    ],
    mistakes: [
      'Убрать `strict`, чтобы «не падало»: ошибка исчезнет, а лишний код останется.',
      'Оставить статический `import { domAnimation }` в файле, который сам грузит набор динамически: набор снова попадёт в основной файл.',
    ],
  },
  hints: ['Дефектов два, и ошибку показывает только один.', 'Посмотрите, использует ли компонент свой проп `loadFeatures`.'],
});

export const miniLazy = exercise({
  id: 'motion-prod-mini-lazy',
  title: '🔧 Свой мини-LazyMotion',
  level: 'S',
  env: 'react',
  starter: `
import { createContext, useContext, useEffect, useRef, useState } from 'react';

// Features — обёртка: <Features load={fn}>…</Features>
//   load() возвращает промис с набором { animate(element, target) }.
//   Вызвать load один раз при монтировании (даже если на каждом рендере приходит новая функция).
//
// Box — <Box from={стили} target={стили}>дети</Box>, рисует <div>.
//   1) пока набор не пришёл: style = from;
//   2) набор пришёл: features.animate(div, target);
//   3) позже target изменился по значениям — снова animate; тот же по значениям — не вызывать;
//   4) load отклонён: style = target (содержимое должно быть видно), animate не вызывается.
export function Features({ load, children }) {
  return children;
}

export function Box({ from, target, children }) {
  return <div style={from}>{children}</div>;
}

// Демо: «набор» приезжает через полсекунды и анимирует обычным CSS-переходом.
const features = {
  animate(element, target) {
    element.style.transition = 'opacity .4s, transform .4s';
    Object.assign(element.style, target);
  },
};
const load = () => new Promise((resolve) => setTimeout(() => resolve(features), 500));

export default function App() {
  const [right, setRight] = useState(false);
  return (
    <Features load={load}>
      <button onClick={() => setRight((v) => !v)}>Передвинуть</button>
      <Box from={{ opacity: 0 }} target={{ opacity: 1, transform: right ? 'translateX(120px)' : 'translateX(0px)' }}>
        Привет
      </Box>
    </Features>
  );
}
`,
  solution: `
import { createContext, useContext, useEffect, useRef, useState } from 'react';

const FeaturesContext = createContext({ features: null, failed: false });

export function Features({ load, children }) {
  const [state, setState] = useState({ features: null, failed: false });
  useEffect(() => {
    load().then(
      (features) => setState({ features, failed: false }),
      () => setState({ features: null, failed: true }),
    );
  }, []);
  return <FeaturesContext.Provider value={state}>{children}</FeaturesContext.Provider>;
}

export function Box({ from, target, children }) {
  const ref = useRef(null);
  const { features, failed } = useContext(FeaturesContext);
  const key = JSON.stringify(target);
  useEffect(() => {
    if (features) features.animate(ref.current, target);
  }, [features, key]);
  return (
    <div ref={ref} style={failed ? target : from}>
      {children}
    </div>
  );
}

const features = {
  animate(element, target) {
    element.style.transition = 'opacity .4s, transform .4s';
    Object.assign(element.style, target);
  },
};
const load = () => new Promise((resolve) => setTimeout(() => resolve(features), 500));

export default function App() {
  const [right, setRight] = useState(false);
  return (
    <Features load={load}>
      <button onClick={() => setRight((v) => !v)}>Передвинуть</button>
      <Box from={{ opacity: 0 }} target={{ opacity: 1, transform: right ? 'translateX(120px)' : 'translateX(0px)' }}>
        Привет
      </Box>
    </Features>
  );
}
`,
  tests: String.raw`
const setup = () => {
  const log = [];
  const set = { animate: (element, target) => log.push([element.textContent, target]) };
  let resolve, reject;
  const promise = new Promise((ok, fail) => { resolve = ok; reject = fail; });
  const state = { log, calls: 0 };
  state.load = () => { state.calls++; return promise; };
  state.ok = async () => { await act(async () => { resolve(set); }); };
  state.fail = async () => { await act(async () => { reject(new Error('сеть')); }); };
  return state;
};
const FROM = { opacity: 0 };
const el = (text) => screen.getByText(text);

it('до загрузки стоит from, после — animate с целью для каждого блока', async () => {
  const s = setup();
  render(
    <Features load={s.load}>
      <Box from={FROM} target={{ opacity: 1 }}>один</Box>
      <Box from={FROM} target={{ opacity: 0.5 }}>два</Box>
    </Features>,
  );
  expect(el('один').style.opacity).toBe('0');
  expect(s.log).toHaveLength(0);
  await s.ok();
  expect(s.log).toEqual([['один', { opacity: 1 }], ['два', { opacity: 0.5 }]]);
  expect(s.calls).toBe(1);
});

it('animate получает сам div', async () => {
  const s = setup();
  let got;
  const load = () => Promise.resolve({ animate: (element) => { got = element; } });
  render(<Features load={load}><Box from={FROM} target={{ opacity: 1 }}>блок</Box></Features>);
  await act(async () => {});
  expect(got).toBe(el('блок'));
});

it('новая цель — новый вызов, та же по значениям — нет', async () => {
  const s = setup();
  const scene = (value) => <Features load={s.load}><Box from={FROM} target={{ opacity: value }}>блок</Box></Features>;
  const view = render(scene(1));
  await s.ok();
  view.rerender(scene(1));
  expect(s.log).toHaveLength(1);
  view.rerender(scene(0.3));
  expect(s.log).toHaveLength(2);
  expect(s.log[1][1]).toEqual({ opacity: 0.3 });
});

it('load вызывается один раз, даже если функция каждый раз новая', async () => {
  let calls = 0;
  const scene = () => (
    <Features load={() => { calls++; return Promise.resolve({ animate() {} }); }}>
      <Box from={FROM} target={{ opacity: 1 }}>блок</Box>
    </Features>
  );
  const view = render(scene());
  await act(async () => {});
  view.rerender(scene());
  await act(async () => {});
  view.rerender(scene());
  expect(calls).toBe(1);
});

it('цель сменилась до загрузки — анимируем только последнюю', async () => {
  const s = setup();
  const scene = (value) => <Features load={s.load}><Box from={FROM} target={{ opacity: value }}>блок</Box></Features>;
  const view = render(scene(1));
  view.rerender(scene(0.7));
  await s.ok();
  expect(s.log).toEqual([['блок', { opacity: 0.7 }]]);
});

it('набор не загрузился — содержимое видно в конечном виде', async () => {
  const s = setup();
  render(<Features load={s.load}><Box from={FROM} target={{ opacity: 1 }}>блок</Box></Features>);
  await s.fail();
  expect(el('блок').style.opacity).toBe('1');
  expect(s.log).toHaveLength(0);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Разделить роли',
        text: '`Features` знает, **загружен ли** набор, и сообщает это вниз через контекст. `Box` рисует элемент сразу и умеет попросить набор его анимировать.',
      },
      {
        title: 'Загрузка один раз',
        text: 'Эффект с пустым списком зависимостей выполняется при монтировании. У промиса два исхода, и оба записываются в состояние.',
        code: `useEffect(() => {
  load().then(
    (features) => setState({ features, failed: false }),
    () => setState({ features: null, failed: true }),
  );
}, []);`,
      },
      {
        title: 'Анимировать по значениям',
        text: 'Объект `target` новый при каждом рендере. Строка `JSON.stringify(target)` меняется только вместе с числами, поэтому она и стоит в зависимостях.',
        code: `const key = JSON.stringify(target);
useEffect(() => {
  if (features) features.animate(ref.current, target);
}, [features, key]);`,
      },
      {
        title: 'Почему React не затрёт анимацию',
        text: 'React меняет в DOM только то, что изменилось по сравнению с прошлым рендером. Пока `from` с теми же значениями, стили, записанные набором, остаются.',
      },
      {
        title: 'Запасной путь',
        text: 'Если файл не загрузился, содержимое не должно остаться прозрачным: рисуем конечные стили.',
        code: `<div ref={ref} style={failed ? target : from}>`,
      },
    ],
    mistakes: [
      '`useEffect(…, [load])` — с функцией, созданной прямо в JSX, набор запрашивается после каждого рендера.',
      'Положить `target` в зависимости эффекта — анимация перезапускается при каждом рендере родителя.',
      'Не обработать отказ: настоящий `LazyMotion` оставит элементы в `initial`, и содержимое пропадёт.',
    ],
  },
  hints: ['Контекст несёт два факта: набор и признак отказа.', 'Чтобы сравнить цель по значениям, превратите её в строку.'],
});

export const reducedDemo = playground({
  id: 'motion-prod-reduced-demo',
  env: 'react',
  title: 'reducedMotion: что играет, а что прыгает',
  code: `
import { useState } from 'react';
import { MotionConfig, motion } from 'motion/react';

// Нажимайте «Переключить» в режиме never, потом выберите always: сдвиг, поворот, масштаб и ширина
// станут мгновенными, а цвет и прозрачность останутся плавными.
// key={policy} нужен потому, что уже смонтированный элемент новую политику не замечает: уберите и проверьте.
export default function App() {
  const [policy, setPolicy] = useState('never');
  const [on, setOn] = useState(false);
  return (
    <div style={{ minHeight: 170 }}>
      {['never', 'user', 'always'].map((value) => (
        <label key={value} style={{ marginRight: 12 }}>
          <input type="radio" checked={policy === value} onChange={() => setPolicy(value)} /> {value}
        </label>
      ))}
      <div>
        <button onClick={() => setOn((v) => !v)}>Переключить</button>
      </div>
      <MotionConfig key={policy} reducedMotion={policy} transition={{ duration: 1.2 }}>
        <motion.div
          initial={false}
          animate={{
            x: on ? 160 : 0,
            rotate: on ? 180 : 0,
            scale: on ? 1.3 : 1,
            width: on ? 90 : 60,
            opacity: on ? 0.4 : 1,
            backgroundColor: on ? '#ff7a59' : '#7c5cff',
          }}
          style={{ height: 60, margin: 24, borderRadius: 12 }}
        />
      </MotionConfig>
    </div>
  );
}
`,
});

export const lazyDemo = playground({
  id: 'motion-prod-lazy-demo',
  env: 'react',
  title: 'LazyMotion: пока набор в пути',
  code: `
import { useState } from 'react';
import { LazyMotion, domAnimation, m } from 'motion/react';

// Настоящий проект грузил бы отдельный файл; здесь задержку изображает setTimeout.
// Выберите 3 секунды и нажмите «Перезагрузить»: карточка с initial={{ opacity: 0 }} всё это время невидима.
// Выберите «не загрузится»: она не появится никогда. А карточка с initial={false} видна всегда.
export default function App() {
  const [mode, setMode] = useState('1500');
  const [run, setRun] = useState(0);
  const load = () =>
    new Promise((resolve) => {
      if (mode !== 'never') setTimeout(() => resolve(domAnimation), Number(mode));
    });
  return (
    <div style={{ minHeight: 190 }}>
      <select value={mode} onChange={(e) => { setMode(e.target.value); setRun((n) => n + 1); }}>
        <option value="0">набор приходит сразу</option>
        <option value="1500">через 1,5 секунды</option>
        <option value="3000">через 3 секунды</option>
        <option value="never">не загрузится</option>
      </select>{' '}
      <button onClick={() => setRun((n) => n + 1)}>Перезагрузить</button>
      <LazyMotion key={run} features={load} strict>
        <m.p
          initial={{ opacity: 0, x: -40 }}
          animate={{ opacity: 1, x: 0 }}
          style={{ padding: 14, background: '#ede9ff', borderRadius: 10 }}
        >
          С initial: жду набор невидимой
        </m.p>
        <m.p
          initial={false}
          animate={{ opacity: 1, x: 0 }}
          style={{ padding: 14, background: '#dff5e8', borderRadius: 10 }}
        >
          С initial={'{false}'}: видна сразу
        </m.p>
      </LazyMotion>
    </div>
  );
}
`,
});
