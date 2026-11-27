import { exercise, playground, quiz } from '../../src/data/types';

// Часы Motion под управлением теста (35/01 и 35/03): с MotionGlobalConfig.useManualTiming = true время Motion стоит,
// пока тест не вызовет processFrame(ms). Кадры по 50 мс и асинхронный act нужны для when: 'beforeChildren' —
// дети стартуют после обещания (Promise) анимации родителя.
const CLOCK = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withClock = async (fn) => {
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  MOTION_REF.processFrame(NOW);
  const tick = async (ms) => {
    for (let left = ms; left > 0; left -= 50) {
      NOW += Math.min(50, left);
      await act(async () => { MOTION_REF.processFrame(NOW); });
    }
  };
  try { await fn(tick); } finally { MOTION_REF.MotionGlobalConfig.useManualTiming = false; }
};
// Число из transform: read('translateX(40px)', 'translateX') -> 40; нет функции -> 0.
const read = (transform, fn) => {
  const m = new RegExp(fn + '\\(([-\\d.e]+)').exec(transform || '');
  return m ? Number(m[1]) : 0;
};
`;

export const cutQuiz = quiz({
  id: 'motion-variants-cut-quiz',
  level: 'M',
  question: 'Родитель переключился на `animate="open"`. Какие пункты получат эту метку от него? (несколько)',
  code: `<motion.ul initial="closed" animate="open">
  <motion.li variants={item} />                          {/* A */}
  <motion.li variants={item} initial="closed" />         {/* B */}
  <motion.li variants={item} animate={{ rotate: 5 }} />  {/* C */}
  <motion.li variants={item} inherit={false} />          {/* D */}
</motion.ul>`,
  options: [
    {
      text: 'A',
      correct: true,
      explain: 'Обычный ребёнок с `variants` и без своих меток: он записывается к родителю и получает от него и метку, и задержку.',
    },
    {
      text: 'B',
      explain:
        'Строка в `initial` делает элемент самостоятельным — «управляющим вариантами». К родителю он не записывается, а своего `animate` у него нет: пункт навсегда остаётся в `closed`.',
    },
    {
      text: 'C',
      correct: true,
      explain:
        'В `animate` объект, а не имя варианта. Самостоятельным элемент делает только строка (или массив строк), поэтому C по-прежнему слушает родителя.',
    },
    {
      text: 'D',
      explain: '`inherit={false}` явно отрезает элемент от меток родителя.',
    },
  ],
});

export const delayQuiz = quiz({
  id: 'motion-variants-delay-quiz',
  level: 'S',
  question: 'Через сколько секунд после нажатия начнёт двигаться пункт C?',
  code: `const list = { show: { transition: { delayChildren: 0.2, staggerChildren: 0.1 } } };

<motion.ul variants={list} initial="hidden" animate="show">
  <motion.li variants={item} />                   {/* A */}
  <motion.li variants={item} animate="show" />    {/* B */}
  <motion.li variants={item} />                   {/* C */}
</motion.ul>`,
  options: [
    {
      text: '0.3 с',
      correct: true,
      explain:
        'B с собственной строкой в `animate` не записан в дети родителя, поэтому в очереди только A и C. У C номер 1: `0.2 + 1 · 0.1 = 0.3`.',
    },
    {
      text: '0.4 с',
      explain: 'Так было бы, если бы B занимал место в очереди. Но номера считаются только среди тех, кого ведёт родитель.',
    },
    { text: '0.2 с', explain: 'Это старт A — первого в очереди (номер 0).' },
    { text: '0.1 с', explain: '`delayChildren` прибавляется ко всем детям: раньше 0.2 с никто из них не начнёт.' },
  ],
});

export const menuVariants = exercise({
  id: 'motion-menu-variants',
  title: 'Меню: пункты по очереди',
  level: 'J',
  env: 'react',
  starter: `
import { motion, stagger } from 'motion/react';

// Menu({ open, items }) — ul с data-testid="menu", внутри li с data-testid="item".
// Метки вариантов: 'closed' и 'open'. Первый кадр — 'closed'.
//
// Пункт: closed → opacity 0, x -20; open → opacity 1, x 0.
//        Переход пункта: duration 0.2, ease 'linear'.
// Открытие: первый пункт стартует через 0.2 с, каждый следующий — ещё через 0.1 с.
// Закрытие: пункты уходят с конца — последний сразу, каждый предыдущий через 0.05 с.
//
// Только родитель получает animate. Задержки задаются в transition вариантов родителя
// через delayChildren: stagger(...).
export default function Menu({ open = false, items = ['Каталог', 'Доставка', 'Контакты'] }) {
  return (
    <ul data-testid="menu">
      {items.map((text) => (
        <li key={text} data-testid="item">{text}</li>
      ))}
    </ul>
  );
}
`,
  solution: `
import { motion, stagger } from 'motion/react';

const list = {
  closed: { transition: { delayChildren: stagger(0.05, { from: 'last' }) } },
  open: { transition: { delayChildren: stagger(0.1, { startDelay: 0.2 }) } },
};

const item = {
  closed: { opacity: 0, x: -20 },
  open: { opacity: 1, x: 0 },
};

export default function Menu({ open = false, items = ['Каталог', 'Доставка', 'Контакты'] }) {
  return (
    <motion.ul data-testid="menu" variants={list} initial="closed" animate={open ? 'open' : 'closed'}>
      {items.map((text) => (
        <motion.li key={text} data-testid="item" variants={item} transition={{ duration: 0.2, ease: 'linear' }}>
          {text}
        </motion.li>
      ))}
    </motion.ul>
  );
}
`,
  tests:
    CLOCK +
    `
const opacities = () => screen.getAllByTestId('item').map((el) => Number(el.style.opacity === '' ? 1 : el.style.opacity));
const shifts = () => screen.getAllByTestId('item').map((el) => read(el.style.transform, 'translateX'));
const close3 = (got, want) => {
  expect(got.length).toBe(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 2));
};

it('закрытое меню: все пункты прозрачны и сдвинуты влево на 20px', async () => {
  await withClock(async () => {
    render(<Menu />);
    close3(opacities(), [0, 0, 0]);
    close3(shifts(), [-20, -20, -20]);
  });
});

it('открытие: 0.2 с паузы, потом пункты по очереди с шагом 0.1 с', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Menu />);
    rerender(<Menu open />);
    await tick(200);
    close3(opacities(), [0, 0, 0]);
    await tick(150); // 0.35 с: первый едет 0.15 с из 0.2, второй 0.05 с
    close3(opacities(), [0.75, 0.25, 0]);
    close3(shifts(), [-5, -15, -20]);
    await tick(350);
    close3(opacities(), [1, 1, 1]);
    close3(shifts(), [0, 0, 0]);
  });
});

it('закрытие: с конца, шаг 0.05 с, без паузы в начале', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Menu />);
    rerender(<Menu open />);
    await tick(800);
    rerender(<Menu />);
    await tick(100); // последний едет 0.1 с, средний 0.05 с, первый ещё стоит
    close3(opacities(), [1, 0.75, 0.5]);
    await tick(400);
    close3(opacities(), [0, 0, 0]);
  });
});

it('очередь работает и для пяти пунктов', async () => {
  await withClock(async (tick) => {
    const items = ['a', 'b', 'c', 'd', 'e'];
    const { rerender } = render(<Menu items={items} />);
    rerender(<Menu open items={items} />);
    await tick(500);
    close3(opacities(), [1, 1, 0.5, 0, 0]);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два набора вариантов',
        text: 'У пункта в вариантах значения («как выглядеть»), у списка — только расписание детей («когда им начинать»). Имена меток совпадают: `closed` и `open`.',
        code: `const item = {
  closed: { opacity: 0, x: -20 },
  open: { opacity: 1, x: 0 },
};`,
      },
      {
        title: 'Расписание — в transition варианта родителя',
        text: '`stagger(0.1, { startDelay: 0.2 })` — функция «номер → задержка»: 0.2, 0.3, 0.4 с. У закрытия своё расписание: `from: \'last\'` отсчитывает задержки от последнего.',
        code: `const list = {
  closed: { transition: { delayChildren: stagger(0.05, { from: 'last' }) } },
  open: { transition: { delayChildren: stagger(0.1, { startDelay: 0.2 }) } },
};`,
      },
      {
        title: 'animate — только у родителя',
        text: 'Метка сама спустится к пунктам. У пунктов — `variants` и `transition`, но ни `initial`, ни `animate`.',
        code: `<motion.ul variants={list} initial="closed" animate={open ? 'open' : 'closed'}>
  <motion.li variants={item} transition={{ duration: 0.2, ease: 'linear' }} />
</motion.ul>`,
      },
      {
        title: 'Где лежит длительность пункта',
        text: 'Переход ребёнка не берётся у родителя: `duration` пишут самому пункту — пропсом `transition` или внутри его вариантов.',
      },
    ],
    mistakes: [
      'Дать пунктам свои `initial`/`animate` — они перестанут слушать родителя, и очереди не будет.',
      'Считать задержку вручную `delay: index * 0.1` — работает при открытии, но закрытие с конца придётся считать отдельно, а при другом числе пунктов легко ошибиться.',
      'Написать `duration` в `transition` родителя и ждать, что пункты его унаследуют: они возьмут свой переход по умолчанию (пружину для `x`).',
    ],
  },
  hints: [
    'Расписание детей живёт в `variants.<метка>.transition.delayChildren` у родителя.',
    '`stagger(шаг, { startDelay, from })` возвращает функцию — передайте её прямо в `delayChildren`.',
    'Пунктам нужны только `variants` и `transition`.',
  ],
});

export const childDelays = exercise({
  id: 'motion-child-delays',
  title: 'Кто когда стартует: delayChildren и staggerChildren',
  level: 'M',
  env: 'react',
  starter: `
// childDelays(count, transition) → массив из count задержек в секундах: задержка ребёнка 0, 1, …
// Так считает Motion по transition варианта родителя:
//   delayChildren    — общая пауза перед детьми (по умолчанию 0);
//   staggerChildren  — шаг между соседями (по умолчанию 0);
//   staggerDirection — 1: с первого (по умолчанию), -1: с последнего;
//   если delayChildren — функция (index, total) => секунды, задержка берётся только из неё,
//   а staggerChildren и staggerDirection не учитываются.
export function childDelays(count, transition = {}) {
  return [];
}

export default function Demo() {
  const delays = childDelays(5, { delayChildren: 0.2, staggerChildren: 0.1 });
  return <pre>{delays.map((d, i) => 'пункт ' + i + ': ' + d.toFixed(2) + ' с').join('\\n')}</pre>;
}
`,
  solution: `
export function childDelays(count, transition = {}) {
  const { delayChildren = 0, staggerChildren = 0, staggerDirection = 1 } = transition;
  return Array.from({ length: count }, (_, index) => {
    if (typeof delayChildren === 'function') return delayChildren(index, count);
    const place = staggerDirection === 1 ? index : count - 1 - index;
    return delayChildren + place * staggerChildren;
  });
}

export default function Demo() {
  const delays = childDelays(5, { delayChildren: 0.2, staggerChildren: 0.1 });
  return <pre>{delays.map((d, i) => 'пункт ' + i + ': ' + d.toFixed(2) + ' с').join('\\n')}</pre>;
}
`,
  tests:
    CLOCK +
    `
import { motion as M_REF } from 'motion/react';
const same = (got, want) => {
  expect(got.length).toBe(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));
};

// Настоящее дерево: дети едут из x 0 в x 100 за 1 с по прямой, поэтому x = (время − задержка) · 100.
const checkReal = async (count, transition) => {
  const mine = childDelays(count, transition);
  expect(mine.length).toBe(count);
  await withClock(async (tick) => {
    const view = render(
      <M_REF.ul initial="a" animate="b" variants={{ b: { transition } }}>
        {Array.from({ length: count }, (_, i) => (
          <M_REF.li key={i} data-testid="kid" variants={{ a: { x: 0 }, b: { x: 100 } }}
            transition={{ duration: 1, ease: 'linear' }} />
        ))}
      </M_REF.ul>,
    );
    await tick(700);
    screen.getAllByTestId('kid').forEach((el, i) => {
      const want = Math.min(Math.max((0.7 - mine[i]) * 100, 0), 100);
      expect(read(el.style.transform, 'translateX')).toBeCloseTo(want, 2);
    });
    view.unmount();
  });
};

it('без настроек все стартуют сразу', () => {
  same(childDelays(3), [0, 0, 0]);
  same(childDelays(3, {}), [0, 0, 0]);
});

it('общая пауза и шаг складываются', () => {
  same(childDelays(4, { delayChildren: 0.2, staggerChildren: 0.1 }), [0.2, 0.3, 0.4, 0.5]);
  same(childDelays(3, { delayChildren: 0.5 }), [0.5, 0.5, 0.5]);
});

it('staggerDirection -1: очередь с конца, пауза сохраняется', () => {
  same(childDelays(4, { delayChildren: 0.2, staggerChildren: 0.1, staggerDirection: -1 }), [0.5, 0.4, 0.3, 0.2]);
});

it('функция получает номер и количество, staggerChildren не учитывается', () => {
  same(childDelays(3, { delayChildren: (i, total) => (total - i) / 10, staggerChildren: 5 }), [0.3, 0.2, 0.1]);
});

it('совпадает с настоящим деревом Motion: пауза и шаг', async () => {
  await checkReal(4, { delayChildren: 0.1, staggerChildren: 0.15 });
});

it('совпадает с настоящим деревом Motion: с конца и функция stagger()', async () => {
  await checkReal(4, { delayChildren: 0.1, staggerChildren: 0.2, staggerDirection: -1 });
  await checkReal(5, { delayChildren: MOTION_REF.stagger(0.1, { from: 'center' }) });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Значения по умолчанию',
        text: 'Деструктуризация сразу задаёт «ничего не настроено»: пауза 0, шаг 0, направление 1.',
        code: `const { delayChildren = 0, staggerChildren = 0, staggerDirection = 1 } = transition;`,
      },
      {
        title: 'Функция вытесняет всё',
        text: 'Современная запись — `delayChildren: stagger(...)`. Это функция «номер, количество → секунды», и старые `staggerChildren`/`staggerDirection` при ней молчат.',
        code: `if (typeof delayChildren === 'function') return delayChildren(index, count);`,
      },
      {
        title: 'Место в очереди',
        text: 'С конца место первого ребёнка — `count − 1`, последнего — 0. Для четырёх детей: 3, 2, 1, 0.',
        code: `const place = staggerDirection === 1 ? index : count - 1 - index;`,
      },
      {
        title: 'Сумма',
        text: 'Пауза общая для всех, шаг умножается на место: `0.2 + 3 · 0.1 = 0.5` с.',
        code: `return delayChildren + place * staggerChildren;`,
      },
    ],
    mistakes: [
      'Начинать шаг с единицы (`(index + 1) * staggerChildren`): первый ребёнок получает лишнюю паузу.',
      'Складывать функцию `delayChildren` с `staggerChildren` — Motion так не делает.',
    ],
  },
  hints: ['`Array.from({ length: count }, (_, index) => …)` строит массив нужной длины.', 'Сначала проверьте, не функция ли `delayChildren`.'],
});

export const staggerFrom = exercise({
  id: 'motion-stagger-from',
  title: 'Своя stagger(): с какой стороны начинать',
  level: 'M',
  env: 'react',
  starter: `
// createStagger(duration, options) возвращает функцию (index, total) → задержка в секундах,
// как stagger() из Motion.
//   from: точка отсчёта. Задержка = duration · (расстояние от элемента до неё, в «шагах»).
//     'first' (по умолчанию) — от номера 0;
//     'last'   — от номера total − 1;
//     'center' — от середины (total − 1) / 2, середина бывает дробной;
//     число    — от элемента с этим номером;
//     'edges'  — расстояние до ближайшего из двух краёв.
//   ease: необязательная кривая — функция «доля от 0 до 1 → новая доля». Задержку делят
//         на max = duration · total, пропускают через ease и умножают обратно на max.
//   startDelay: прибавляется в самом конце (по умолчанию 0).
export function createStagger(duration, { from = 'first', startDelay = 0, ease } = {}) {
  return (index, total) => 0;
}

export default function Demo() {
  const delay = createStagger(0.1, { from: 'center' });
  return (
    <pre>{[0, 1, 2, 3, 4].map((i) => 'пункт ' + i + ': ' + delay(i, 5).toFixed(3) + ' с').join('\\n')}</pre>
  );
}
`,
  solution: `
export function createStagger(duration, { from = 'first', startDelay = 0, ease } = {}) {
  return (index, total) => {
    const last = total - 1;
    let distance;
    if (from === 'edges') {
      distance = Math.min(index, last - index);
    } else {
      let origin = from;
      if (from === 'first') origin = 0;
      if (from === 'last') origin = last;
      if (from === 'center') origin = last / 2;
      distance = Math.abs(index - origin);
    }
    let delay = duration * distance;
    const max = duration * total;
    if (ease) delay = ease(delay / max) * max;
    return startDelay + delay;
  };
}

export default function Demo() {
  const delay = createStagger(0.1, { from: 'center' });
  return (
    <pre>{[0, 1, 2, 3, 4].map((i) => 'пункт ' + i + ': ' + delay(i, 5).toFixed(3) + ' с').join('\\n')}</pre>
  );
}
`,
  tests:
    CLOCK +
    `
const list = (fn, total) => Array.from({ length: total }, (_, i) => fn(i, total));
const same = (got, want) => {
  expect(got.length).toBe(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));
};

it('по умолчанию — с первого', () => {
  same(list(createStagger(0.1), 4), [0, 0.1, 0.2, 0.3]);
});

it('с последнего и от заданного номера', () => {
  same(list(createStagger(0.1, { from: 'last' }), 4), [0.3, 0.2, 0.1, 0]);
  same(list(createStagger(0.1, { from: 1 }), 5), [0.1, 0, 0.1, 0.2, 0.3]);
});

it('от середины: нечётное и чётное количество', () => {
  same(list(createStagger(0.1, { from: 'center' }), 5), [0.2, 0.1, 0, 0.1, 0.2]);
  same(list(createStagger(0.1, { from: 'center' }), 4), [0.15, 0.05, 0.05, 0.15]);
});

it('от краёв', () => {
  same(list(createStagger(0.1, { from: 'edges' }), 6), [0, 0.1, 0.2, 0.2, 0.1, 0]);
});

it('startDelay прибавляется после ease', () => {
  same(list(createStagger(0.1, { startDelay: 0.2 }), 3), [0.2, 0.3, 0.4]);
  same(list(createStagger(0.1, { startDelay: 1, ease: (p) => p * p }), 5), [1, 1.02, 1.08, 1.18, 1.32]);
});

it('совпадает с настоящим stagger() из Motion', () => {
  for (const from of ['first', 'last', 'center', 'edges', 2]) {
    for (const total of [1, 4, 7]) {
      for (const ease of [undefined, (p) => p * p]) {
        const options = { from, startDelay: 0.3, ease };
        same(list(createStagger(0.08, options), total), list(MOTION_REF.stagger(0.08, options), total));
      }
    }
  }
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Функция возвращает функцию',
        text: 'Настройки известны заранее, а номер и количество — только когда Motion расставляет детей. Поэтому снаружи настройки, внутри `(index, total)`.',
      },
      {
        title: 'Точка отсчёта',
        text: 'Для всех вариантов, кроме `edges`, нужно одно число `origin`; расстояние — модуль разности. Для 4 элементов середина `1.5`, расстояния 1.5, 0.5, 0.5, 1.5.',
        code: `distance = Math.abs(index - origin);`,
      },
      {
        title: 'Края',
        text: 'У `edges` две точки отсчёта сразу: берём ближайшую.',
        code: `distance = Math.min(index, last - index);`,
      },
      {
        title: 'ease и startDelay',
        text: '`ease` перераспределяет паузы: долю `delay / max` пропускают через кривую. `startDelay` прибавляют после, иначе кривая исказила бы и его.',
        code: `if (ease) delay = ease(delay / max) * max;
return startDelay + delay;`,
      },
    ],
    mistakes: [
      'Округлять середину (`Math.floor`) — при чётном количестве один из двух средних получил бы 0, а Motion ставит обоим половину шага.',
      'Делить на наибольшую задержку вместо `duration · total`: Motion делит именно на `duration · total`.',
      'Применять `ease` к сумме вместе со `startDelay`.',
    ],
  },
  hints: ['Сначала найдите расстояние «в шагах», потом умножьте на `duration`.', 'Для `edges`: расстояние до левого края — `index`, до правого — `total − 1 − index`.'],
});

export const variantBug = exercise({
  id: 'motion-variant-bug',
  title: 'Карточки выскакивают разом и не прячутся',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { motion } from 'motion/react';

// Задумано: по visible={true} карточки появляются по очереди — первая через 0.1 с,
// каждая следующая ещё через 0.15 с, сама карточка появляется 0.2 с (linear).
// По visible={false} карточки прячутся.
// Сейчас они появляются все разом даже при visible={false}. Найдите и исправьте
// ОБЕ причины. Разметку и data-testid не меняйте.
const grid = {
  hidden: {},
  visible: { transition: { delayChildren: 0.1, staggerChildren: 0.15 } },
};

const card = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'linear', delay: 0.1 } },
};

function Card({ title }) {
  return (
    <motion.li data-testid="card" variants={card} initial="hidden" animate="visible">
      {title}
    </motion.li>
  );
}

export default function Cards({ visible = false, titles = ['Nova S1', 'Nova S2', 'Nova S3'] }) {
  return (
    <motion.ul variants={grid} initial="hidden" animate={visible ? 'visible' : 'hidden'}>
      {titles.map((title) => (
        <Card key={title} title={title} />
      ))}
    </motion.ul>
  );
}
`,
  solution: `
import { motion } from 'motion/react';

const grid = {
  hidden: {},
  visible: { transition: { delayChildren: 0.1, staggerChildren: 0.15 } },
};

const card = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'linear' } },
};

function Card({ title }) {
  return (
    <motion.li data-testid="card" variants={card}>
      {title}
    </motion.li>
  );
}

export default function Cards({ visible = false, titles = ['Nova S1', 'Nova S2', 'Nova S3'] }) {
  return (
    <motion.ul variants={grid} initial="hidden" animate={visible ? 'visible' : 'hidden'}>
      {titles.map((title) => (
        <Card key={title} title={title} />
      ))}
    </motion.ul>
  );
}
`,
  tests:
    CLOCK +
    `
const opacities = () => screen.getAllByTestId('card').map((el) => Number(el.style.opacity === '' ? 1 : el.style.opacity));
const close3 = (got, want) => {
  expect(got.length).toBe(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 2));
};

it('при visible={false} карточки остаются скрытыми', async () => {
  await withClock(async (tick) => {
    render(<Cards />);
    await tick(600);
    close3(opacities(), [0, 0, 0]);
  });
});

it('появление по очереди: 0.1 с, потом шаг 0.15 с', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Cards />);
    rerender(<Cards visible />);
    await tick(100);
    close3(opacities(), [0, 0, 0]);
    await tick(100); // 0.2 с
    close3(opacities(), [0.5, 0, 0]);
    await tick(150); // 0.35 с
    close3(opacities(), [1, 0.5, 0]);
    await tick(150); // 0.5 с
    close3(opacities(), [1, 1, 0.5]);
    await tick(200);
    close3(opacities(), [1, 1, 1]);
  });
});

it('visible={false} прячет показанные карточки', async () => {
  await withClock(async (tick) => {
    const { rerender } = render(<Cards visible />);
    await tick(900);
    close3(opacities(), [1, 1, 1]);
    rerender(<Cards />);
    await tick(1500);
    close3(opacities(), [0, 0, 0]);
  });
});

it('при visible с первого рендера очередь тоже соблюдается', async () => {
  await withClock(async (tick) => {
    render(<Cards visible />);
    await tick(200);
    close3(opacities(), [0.5, 0, 0]);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Кто ведёт карточку',
        text: 'У `Card` свои строки в `initial` и `animate`. Такой элемент управляет вариантами сам: метка родителя до него не доходит, поэтому `visible={false}` ничего не меняет.',
        code: `<motion.li data-testid="card" variants={card} initial="hidden" animate="visible">`,
      },
      {
        title: 'Убрать свои метки',
        text: 'Ребёнку оставляем только `variants`. Первый кадр он тоже унаследует: `initial="hidden"` родителя.',
        code: `<motion.li data-testid="card" variants={card}>`,
      },
      {
        title: 'Вторая причина',
        text: 'После первого исправления карточки слушаются родителя, но выходят всё ещё вместе: `delay: 0.1` в переходе варианта **заменяет** задержку, которую посчитал родитель.',
        code: `visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'linear', delay: 0.1 } },`,
      },
      {
        title: 'Паузу — родителю',
        text: 'Общая пауза уже есть в `delayChildren: 0.1`, поэтому `delay` у карточки просто удаляем.',
        code: `visible: { opacity: 1, y: 0, transition: { duration: 0.2, ease: 'linear' } },`,
      },
    ],
    mistakes: [
      'Заменить `animate="visible"` на `animate={visible ? …}` в `Card`: карточки начнут прятаться, но очереди по-прежнему не будет.',
      'Вручную считать `delay` по номеру карточки, не разобравшись, почему не работает `staggerChildren`.',
    ],
  },
  hints: ['Какие пропсы делают дочерний элемент независимым от родителя?', 'Посмотрите, нет ли у ребёнка своей задержки: кто победит — она или родительская?'],
});

export const variantSchedule = exercise({
  id: 'motion-variant-schedule',
  title: '🔧 Свои варианты: расписание по дереву',
  level: 'S',
  env: 'react',
  starter: `
// variantSchedule(root) → [{ id, start }] — кто и на какой секунде начнёт анимацию,
// когда у корня animate="show" (метка — строка root.animate).
//
// Узел дерева (все поля, кроме id, необязательны):
//   { id, variants, initial, animate, inherit, custom, children }
//
// 1. Узел «управляет сам», если initial или animate — строка.
//    Узел «участвует в вариантах», если управляет сам или имеет variants.
// 2. Дети вариантов узла — это ближайшие вниз участвующие узлы, которые НЕ управляют сами.
//    Через узел, который не участвует, идём дальше — к его детям.
//    Узел с inherit: false пропускаем вместе со всем его поддеревом.
//    Под участвующим узлом дальше не ищем: его потомки — его дети, а не наши.
// 3. Вариант узла: variants[метка]; если это функция — результат вызова с node.custom.
//    Вариант = { transition?, ...значения }. Узел попадает в ответ, только если значения есть.
//    Нет варианта или значений — узла в ответе нет, но его дети метку получают.
// 4. Свой старт: transition.delay, если он задан, иначе задержка от родителя (у корня 0).
// 5. Задержка ребёнка номер i из n (по порядку обхода):
//      база + (delayChildren(i, n), если это функция,
//              иначе delayChildren + место · staggerChildren; место = i или n − 1 − i
//              при staggerDirection −1)
//    База — задержка, которую получил сам родитель (не его transition.delay).
//    Если у родителя when: 'beforeChildren', база = его старт + duration (по умолчанию 0.3).
//    (beforeChildren в тестах стоит только у узлов со значениями.)
// 6. Порядок ответа — обход в глубину: узел, потом его дети по очереди.
export function variantSchedule(root) {
  return [];
}

export default function Demo() {
  const item = { show: { x: 100 } };
  const tree = {
    id: 'menu',
    animate: 'show',
    variants: { show: { transition: { staggerChildren: 0.1 } } },
    children: [{ id: 'a', variants: item }, { id: 'b', variants: item }],
  };
  return <pre>{variantSchedule(tree).map((s) => s.id + ': ' + s.start.toFixed(2) + ' с').join('\\n')}</pre>;
}
`,
  solution: `
const controls = (node) => typeof node.initial === 'string' || typeof node.animate === 'string';
const takesPart = (node) => controls(node) || Boolean(node.variants);

function variantChildren(node) {
  const found = [];
  const walk = (list = []) => {
    for (const child of list) {
      if (child.inherit === false) continue;
      if (!takesPart(child)) walk(child.children);
      else if (!controls(child)) found.push(child);
    }
  };
  walk(node.children);
  return found;
}

export function variantSchedule(root) {
  const label = root.animate;
  const schedule = [];

  const visit = (node, delay) => {
    const definition = node.variants?.[label];
    const variant = typeof definition === 'function' ? definition(node.custom) : definition;
    const { transition = {}, ...values } = variant ?? {};
    const moves = Object.keys(values).length > 0;
    const start = transition.delay ?? delay;
    if (moves) schedule.push({ id: node.id, start });

    const { when, duration = 0.3, delayChildren = 0, staggerChildren = 0, staggerDirection = 1 } = transition;
    const base = when === 'beforeChildren' ? start + duration : delay;
    const children = variantChildren(node);
    const total = children.length;
    children.forEach((child, i) => {
      const place = staggerDirection === 1 ? i : total - 1 - i;
      const own = typeof delayChildren === 'function'
        ? delayChildren(i, total)
        : delayChildren + place * staggerChildren;
      visit(child, base + own);
    });
  };

  visit(root, 0);
  return schedule;
}

export default function Demo() {
  const item = { show: { x: 100 } };
  const tree = {
    id: 'menu',
    animate: 'show',
    variants: { show: { transition: { staggerChildren: 0.1 } } },
    children: [{ id: 'a', variants: item }, { id: 'b', variants: item }],
  };
  return <pre>{variantSchedule(tree).map((s) => s.id + ': ' + s.start.toFixed(2) + ' с').join('\\n')}</pre>;
}
`,
  tests:
    CLOCK +
    `
import { motion as M_REF } from 'motion/react';
const item = { show: { x: 100 } };
const leaf = (id, extra = {}) => ({ id, variants: item, ...extra });
const group = (transition, children, extra = {}) => ({
  id: 'root', initial: 'hidden', animate: 'show',
  variants: { show: { transition } }, children, ...extra,
});
const check = (tree, want) => {
  const got = variantSchedule(tree);
  expect(got.map((s) => s.id)).toEqual(Object.keys(want));
  got.forEach((s) => expect(s.start).toBeCloseTo(want[s.id], 6));
};

it('дети получают метку по очереди', () => {
  check(group({ delayChildren: 0.2, staggerChildren: 0.1 }, [leaf('a'), leaf('b'), leaf('c')]), { a: 0.2, b: 0.3, c: 0.4 });
  check(group({ staggerChildren: 0.1, staggerDirection: -1 }, [leaf('a'), leaf('b'), leaf('c')]), { a: 0.2, b: 0.1, c: 0 });
  check(group({ delayChildren: (i, n) => n - i, staggerChildren: 9 }, [leaf('a'), leaf('b')]), { a: 2, b: 1 });
});

it('самостоятельные и отрезанные не занимают место в очереди', () => {
  const tree = group({ staggerChildren: 0.1 }, [
    leaf('a'),
    leaf('own', { animate: 'show' }),
    leaf('init', { initial: 'hidden' }),
    leaf('cut', { inherit: false, children: [leaf('under-cut')] }),
    { id: 'plain-cut', inherit: false, children: [leaf('under-plain-cut')] },
    leaf('object', { animate: { x: 5 }, initial: { x: 0 } }),
    leaf('b'),
  ]);
  check(tree, { a: 0, object: 0.1, b: 0.2 });
});

it('через обычные узлы метка проходит, порядок общий', () => {
  const tree = group({ staggerChildren: 0.1 }, [
    { id: 'div', children: [{ id: 'motion-div', children: [leaf('a'), leaf('b')] }] },
    leaf('c'),
  ]);
  check(tree, { a: 0, b: 0.1, c: 0.2 });
});

it('вложенные группы: задержки накапливаются; узел без значений в ответ не входит', () => {
  const sub = (id, kids) => ({ id, variants: { show: { transition: { delayChildren: 0.1, staggerChildren: 0.1 } } }, children: kids });
  check(group({ delayChildren: 0.2, staggerChildren: 0.3 }, [sub('g1', [leaf('a'), leaf('b')]), sub('g2', [leaf('c')])]), { a: 0.3, b: 0.4, c: 0.6 });
});

it('у узла нет варианта с этой меткой — его дети всё равно получают её', () => {
  const tree = group({ staggerChildren: 0.2 }, [
    { id: 'other', variants: { another: { x: 1 } }, children: [leaf('a')] },
    leaf('b'),
  ]);
  check(tree, { a: 0, b: 0.2 });
});

it('функция варианта получает custom своего узла, а не родителя', () => {
  const fn = { show: (n = 7) => ({ x: 100, transition: { delay: n / 10 } }) };
  check(group({}, [{ id: 'a', variants: fn, custom: 3 }, { id: 'b', variants: fn }], { custom: 5 }), { a: 0.3, b: 0.7 });
});

it('свой delay заменяет очередь, но не сдвигает внуков', () => {
  const parent = { id: 'p', variants: { show: { x: 100, transition: { delay: 0.5 } } }, children: [leaf('child')] };
  check(group({ delayChildren: 0.2 }, [parent, leaf('b', { variants: { show: { x: 100, transition: { delay: 0 } } } })]), { p: 0.5, child: 0.2, b: 0 });
});

it('beforeChildren: дети ждут конца анимации родителя', () => {
  const parent = { id: 'p', variants: { show: { x: 100, transition: { when: 'beforeChildren', duration: 0.4, delayChildren: 0.1 } } }, children: [leaf('child')] };
  check(group({ delayChildren: 0.2 }, [parent]), { p: 0.2, child: 0.7 });
  const noDuration = { ...parent, variants: { show: { x: 100, transition: { when: 'beforeChildren' } } } };
  check(group({}, [noDuration]), { p: 0, child: 0.3 });
  const late = { ...parent, variants: { show: { x: 100, transition: { when: 'beforeChildren', delay: 0.5, duration: 0.4 } } } };
  check(group({ delayChildren: 0.2 }, [late]), { p: 0.5, child: 0.9 });
});

// Настоящее дерево Motion: каждый узел с вариантом show едет из x 0 в x 100 за 0.4 с по прямой.
const toElement = (node) => {
  const props = { 'data-testid': node.id };
  if (node.initial !== undefined) props.initial = node.initial;
  if (node.animate !== undefined) props.animate = node.animate;
  if (node.inherit !== undefined) props.inherit = node.inherit;
  if (node.custom !== undefined) props.custom = node.custom;
  const wrap = (v) => ({ ...v, transition: { duration: 0.4, ease: 'linear', ...v.transition } });
  if (node.variants) {
    props.variants = { hidden: { x: 0 } };
    for (const [name, def] of Object.entries(node.variants)) {
      props.variants[name] = typeof def === 'function' ? (c) => wrap(def(c)) : wrap(def);
    }
  }
  return <M_REF.div key={node.id} {...props}>{(node.children ?? []).map(toElement)}</M_REF.div>;
};

it('расписание совпадает с настоящим деревом Motion', async () => {
  const tree = group({ delayChildren: 0.1, staggerChildren: 0.15 }, [
    leaf('a'),
    leaf('init', { initial: 'hidden' }),
    { id: 'plain', children: [leaf('b')] },
    { id: 'p', variants: { show: { x: 100, transition: { when: 'beforeChildren', delay: 0.2, duration: 0.4, delayChildren: 0.05 } } }, children: [leaf('c')] },
    { id: 'g', variants: { show: { transition: { staggerChildren: 0.2, staggerDirection: -1 } } }, children: [leaf('d'), leaf('e')] },
    leaf('own-delay', { variants: { show: { x: 100, transition: { delay: 0.05 } } }, children: [leaf('f')] }),
  ]);
  const mine = variantSchedule(tree);
  expect(mine.map((s) => s.id)).toEqual(['a', 'b', 'p', 'c', 'd', 'e', 'own-delay', 'f']);
  await withClock(async (tick) => {
    render(toElement(tree));
    let now = 0;
    for (const step of [200, 200, 200, 200, 300]) {
      await tick(step);
      now += step / 1000;
      for (const { id, start } of mine) {
        const want = Math.min(Math.max((now - start) / 0.4, 0), 1) * 100;
        expect(read(screen.getByTestId(id).style.transform, 'translateX')).toBeCloseTo(want, 1);
      }
      expect(read(screen.getByTestId('init').style.transform, 'translateX')).toBe(0);
    }
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Два вопроса про узел',
        text: 'Управляет ли он сам (строка в `initial` или `animate`) и участвует ли вообще (управляет или имеет `variants`). Объект в `animate` — не метка.',
        code: `const controls = (node) => typeof node.initial === 'string' || typeof node.animate === 'string';
const takesPart = (node) => controls(node) || Boolean(node.variants);`,
      },
      {
        title: 'Найти детей вариантов',
        text: 'Спускаемся сквозь обычные узлы. Участвующий узел — граница: либо он наш ребёнок, либо (если управляет сам) не наш, и глубже в обоих случаях не идём.',
        code: `for (const child of list) {
  if (child.inherit === false) continue;
  if (!takesPart(child)) walk(child.children);
  else if (!controls(child)) found.push(child);
}`,
      },
      {
        title: 'Разобрать вариант',
        text: 'Функция получает `custom` самого узла. `transition` отделяем от значений: если значений нет, анимировать нечего, но расписание детей всё равно действует.',
        code: `const { transition = {}, ...values } = variant ?? {};
const start = transition.delay ?? delay;`,
      },
      {
        title: 'База для детей',
        text: 'Обычно дети отсчитывают от задержки, которую получил родитель, — не от его `transition.delay`. С `beforeChildren` — от конца анимации родителя.',
        code: `const base = when === 'beforeChildren' ? start + duration : delay;`,
      },
      {
        title: 'Обойти рекурсивно',
        text: 'Номер и количество берём среди найденных детей вариантов. Рекурсия сама складывает задержки вложенных групп: `0.2 + 0.1 = 0.3` с.',
        code: `children.forEach((child, i) => visit(child, base + own));`,
      },
    ],
    mistakes: [
      'Нумеровать всех детей из `children` подряд: самостоятельные и отрезанные места в очереди не занимают.',
      'Останавливаться на узле без нужной метки — метка идёт дальше к его детям.',
      'Передавать детям `start` вместо полученной задержки: тогда `delay` родителя сдвинул бы и внуков, а Motion так не делает.',
    ],
  },
  hints: [
    'Разделите задачу: функция «найти детей вариантов» и рекурсивный обход `visit(node, delay)`.',
    'Через узел без `variants` и без строк в `initial`/`animate` поиск идёт дальше.',
    '`transition.delay ?? delay` — старт узла; для детей при обычном порядке нужна именно `delay`.',
  ],
});

export const variantsDemo = playground({
  id: 'motion-variants-demo',
  env: 'react',
  title: 'Очередь, обрыв распространения и наведение',
  code: `
import { useState } from 'react';
import { motion, stagger } from 'motion/react';

// 1) Меняйте «откуда» и открывайте меню: очередь строит один родитель.
// 2) Включите «у второго пункта свой animate»: он перестаёт слушаться меню
//    и не занимает места в очереди.
// 3) Наведите мышь на карточку: метка 'hover' спускается к стрелке.
const item = { closed: { opacity: 0, x: -40 }, open: { opacity: 1, x: 0 } };
const card = { rest: { scale: 1 }, hover: { scale: 1.03 } };
const arrow = { rest: { x: 0 }, hover: { x: 12 } };

export default function App() {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState('first');
  const [own, setOwn] = useState(false);

  const list = {
    closed: { transition: { delayChildren: stagger(0.05, { from: 'last' }) } },
    open: { transition: { delayChildren: stagger(0.15, { from }) } },
  };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <button onClick={() => setOpen(!open)}>{open ? 'Закрыть' : 'Открыть'}</button>{' '}
      <label>
        откуда:{' '}
        <select value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="first">first</option>
          <option value="last">last</option>
          <option value="center">center</option>
        </select>
      </label>{' '}
      <label>
        <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} />
        у второго пункта свой animate
      </label>

      <motion.ul variants={list} initial="closed" animate={open ? 'open' : 'closed'}
        style={{ listStyle: 'none', padding: 0, width: 220 }}>
        {['Каталог', 'Доставка', 'Оплата', 'Гарантия', 'Контакты'].map((text, i) => {
          const alone = own && i === 1;
          return (
            // key меняется вместе с галочкой: кто кем управляет, решается при монтировании
            <motion.li key={text + alone} variants={item} {...(alone ? { animate: 'open' } : {})}
              style={{ margin: '6px 0', padding: '8px 12px', borderRadius: 8,
                background: alone ? '#ffe3b3' : '#e9e9f7' }}>
              {text}
            </motion.li>
          );
        })}
      </motion.ul>

      <motion.div variants={card} initial="rest" whileHover="hover"
        style={{ width: 220, padding: 16, borderRadius: 12, background: '#2f2f6b', color: '#fff' }}>
        Nova S1 <motion.span variants={arrow} style={{ display: 'inline-block' }}>→</motion.span>
      </motion.div>
    </div>
  );
}
`,
});
