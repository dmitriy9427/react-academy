import { exercise, playground, quiz } from '../../src/data/types';

// Раскладка под управлением теста (находка 35/04). В happy-dom все размеры нулевые, поэтому layout-анимации
// не видно. Motion меряет элементы одним способом — getBoundingClientRect (projection/utils/measure.mjs),
// поэтому достаточно подменить его на время теста: rectOf(el) -> { x, y, w, h }. Часы — ручные, как в 35/01.
// Анимация стартует на первом кадре после изменения: frame() сразу после клика — это прогресс 0.
const LAYOUT = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const withLayout = async (rectOf, fn) => {
  const proto = HTMLElement.prototype;
  const orig = proto.getBoundingClientRect;
  proto.getBoundingClientRect = function () {
    const b = rectOf(this) || { x: 0, y: 0, w: 0, h: 0 };
    return { x: b.x, y: b.y, left: b.x, top: b.y, width: b.w, height: b.h, right: b.x + b.w, bottom: b.y + b.h, toJSON() {} };
  };
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  NOW += 100000;
  MOTION_REF.processFrame(NOW);
  const frame = async (ms = 16) => {
    NOW += ms;
    await act(async () => { MOTION_REF.processFrame(NOW); });
  };
  try { await fn(frame); } finally {
    proto.getBoundingClientRect = orig;
    MOTION_REF.MotionGlobalConfig.useManualTiming = false;
  }
};
// 'translate3d(10px, 20px, 0px) scale(0.5, 2)' -> { x: 10, y: 20, scaleX: 0.5, scaleY: 2 }; 'none' -> нули и единицы
const parseT = (t) => {
  const tr = /translate3d\(([-\d.e]+)px, ([-\d.e]+)px/.exec(t || '');
  const sc = /scale\(([-\d.e]+), ([-\d.e]+)\)/.exec(t || '');
  return { x: tr ? +tr[1] : 0, y: tr ? +tr[2] : 0, scaleX: sc ? +sc[1] : 1, scaleY: sc ? +sc[2] : 1 };
};
// Прямоугольник из атрибута data-box="x y w h" (для своих тестовых сцен).
const fromData = (el) => {
  const v = el.getAttribute && el.getAttribute('data-box');
  if (!v) return null;
  const [x, y, w, h] = v.split(' ').map(Number);
  return { x, y, w, h };
};
`;

// Вкладки: i-я кнопка role="tab" стоит на x = 120·i, шириной 80 + 20·i; полоска внутри — внизу кнопки.
// Панели [data-bar] идут друг под другом через 100 px.
const TABS_RECT = String.raw`
const tabsRect = (el) => {
  const tab = el.closest && el.closest('[role="tab"]');
  if (!tab) return null;
  const i = Array.from(tab.parentElement.children).indexOf(tab);
  const bars = Array.from(document.querySelectorAll('[data-bar]'));
  const bar = tab.closest('[data-bar]');
  const top = bar ? bars.indexOf(bar) * 100 : 0;
  const x = 120 * i;
  const w = 80 + 20 * i;
  return el === tab ? { x, y: top, w, h: 40 } : { x, y: top + 38, w, h: 2 };
};
`;

export const flipQuiz = quiz({
  id: 'motion-layout-flip-quiz',
  level: 'M',
  question: 'Карточка с `layout` за 0.45 с выросла из 100 × 50 в 200 × 100. Что меняется каждый кадр?',
  options: [
    {
      text: 'Только `transform` (и пересчитанные `border-radius` и `box-shadow`, если они заданы через Motion)',
      correct: true,
      explain:
        'Вёрстка сменилась один раз — в коммите React. Дальше Motion подгоняет вид transform-ом: от «как было» к `none`. Скругление и тень он пересчитывает, чтобы их не растягивал масштаб.',
    },
    {
      text: '`width` и `height` — Motion плавно меняет размеры',
      explain:
        'Тогда браузер пересчитывал бы раскладку всей страницы каждый кадр (33/02). Motion меняет размер одним коммитом, а плавность рисует масштабом.',
    },
    {
      text: 'Ничего: это View Transition, браузер сам рисует переход',
      explain:
        'View Transitions (33/05) — снимки страницы, а Motion работает с живыми элементами: замер → transform на каждом кадре. Поэтому переход можно прервать и элементы остаются интерактивными.',
    },
  ],
});

export const positionQuiz = quiz({
  id: 'motion-layout-position-quiz',
  level: 'M',
  question:
    'Абзац текста при раскрытии меняет ширину, строки переносятся по-новому. С `layout` буквы на время анимации сжимаются и растягиваются. Что поставить?',
  options: [
    {
      text: '`layout="position"`',
      correct: true,
      explain:
        'Размер сразу новый (масштаба нет — буквам нечего растягивать), плавно едет только положение. Перенос строк при этом меняется сразу — это честнее, чем сжатые буквы.',
    },
    {
      text: '`layout="size"`',
      explain: 'Наоборот: положение сразу новое, а размер плывёт через scale — искажение как раз останется.',
    },
    {
      text: '`layoutId` с тем же именем',
      explain: '`layoutId` связывает два разных элемента, искажение он не убирает.',
    },
  ],
});

export const groupQuiz = quiz({
  id: 'motion-layout-group-quiz',
  level: 'M',
  question: 'Аккордеон: у раскрытого пункта `layout`, у соседей ниже — нет. Что увидит пользователь при раскрытии?',
  options: [
    {
      text: 'Раскрытый пункт растёт плавно, а соседи ниже прыгают вниз сразу',
      correct: true,
      explain:
        'Сдвинулись все, но анимирует Motion только элементы с `layout`. Соседям тоже нужен `layout` — и если они в другом компоненте, общий `LayoutGroup`, чтобы они заметили чужой рендер.',
    },
    {
      text: 'Все сдвигаются плавно: Motion сам находит соседей',
      explain: 'Motion меряет только свои элементы с `layout` или `layoutId`. Обычный `div` для него невидим.',
    },
    {
      text: 'Ничего не анимируется, пока у родителя нет `layout`',
      explain: 'Раскрытый пункт сам по себе анимируется. Родительский `layout` нужен, если меняется размер родителя.',
    },
  ],
});

export const layoutDelta = exercise({
  id: 'motion-layout-delta',
  title: 'Какой transform поставит Motion',
  level: 'M',
  env: 'react',
  starter: `
// layoutDelta(before, after, p) -> { x, y, scaleX, scaleY }
// before, after — прямоугольники { x, y, w, h } (левый верхний угол и размеры, px):
// где элемент был и где он теперь в DOM. p — прогресс анимации от 0 до 1 (уже после easing).
// Верни transform, который Motion поставит элементу с layout в этот момент:
// translate3d(x px, y px) scale(scaleX, scaleY), transform-origin — центр элемента.
// Элемент на самом деле стоит в after, а виден должен быть в прямоугольнике между before и after.
export function layoutDelta(before, after, p) {
  return { x: before.x - after.x, y: before.y - after.y, scaleX: 1, scaleY: 1 };
}
`,
  solution: `
export function layoutDelta(before, after, p) {
  const mix = (a, b) => a + (b - a) * p;
  // где элемент должен быть виден сейчас
  const v = { x: mix(before.x, after.x), y: mix(before.y, after.y), w: mix(before.w, after.w), h: mix(before.h, after.h) };
  // origin — центр, поэтому сдвигаем центр к центру, а масштаб — отношение размеров
  return {
    x: v.x + v.w / 2 - (after.x + after.w / 2),
    y: v.y + v.h / 2 - (after.y + after.h / 2),
    scaleX: v.w / after.w,
    scaleY: v.h / after.h,
  };
}
`,
  tests:
    LAYOUT +
    `
const A = { x: 0, y: 0, w: 100, h: 50 };
const B = { x: 100, y: 50, w: 200, h: 100 };

it('кадр 0: элемент выглядит как раньше', () => {
  const d = layoutDelta(A, B, 0);
  expect(d.scaleX).toBeCloseTo(0.5);
  expect(d.scaleY).toBeCloseTo(0.5);
  expect(d.x).toBeCloseTo(-150); // центр 50 -> 200
  expect(d.y).toBeCloseTo(-75); // центр 25 -> 100
});

it('конец: transform пустой', () => {
  const d = layoutDelta(A, B, 1);
  expect(d.x).toBeCloseTo(0);
  expect(d.y).toBeCloseTo(0);
  expect(d.scaleX).toBeCloseTo(1);
  expect(d.scaleY).toBeCloseTo(1);
});

it('середина: прямоугольник 150 × 75 с углом в (50, 25)', () => {
  const d = layoutDelta(A, B, 0.5);
  expect(d.scaleX).toBeCloseTo(0.75);
  expect(d.x).toBeCloseTo(-75); // центр 125 -> 200
  expect(d.y).toBeCloseTo(-37.5);
});

it('сдвиг без смены размера — только translate', () => {
  const d = layoutDelta({ x: 10, y: 0, w: 80, h: 30 }, { x: 210, y: 40, w: 80, h: 30 }, 0.25);
  expect(d.x).toBeCloseTo(-150);
  expect(d.y).toBeCloseTo(-30);
  expect(d.scaleX).toBeCloseTo(1);
});

it('совпадает с настоящим Motion на пяти кадрах', async () => {
  const { useState } = await import('react');
  const { motion } = await import('motion/react');
  const C = { x: 300, y: 10, w: 40, h: 160 }; // меняется ещё и пропорция
  function Box() {
    const [moved, setMoved] = useState(false);
    const b = moved ? C : A;
    return (
      <>
        <button onClick={() => setMoved(true)}>go</button>
        <motion.div layout data-testid="box" data-box={b.x + ' ' + b.y + ' ' + b.w + ' ' + b.h}
          transition={{ duration: 1, ease: 'linear' }} />
      </>
    );
  }
  await withLayout(fromData, async (frame) => {
    render(<Box />);
    await frame();
    fireEvent.click(screen.getByText('go'));
    await frame(); // старт: прогресс 0
    let p = 0;
    for (const step of [0, 0.1, 0.25, 0.3, 0.2]) {
      if (step) await frame(step * 1000);
      p += step;
      const real = parseT(screen.getByTestId('box').style.transform);
      const mine = layoutDelta(A, C, p);
      expect(mine.x).toBeCloseTo(real.x, 2);
      expect(mine.y).toBeCloseTo(real.y, 2);
      expect(mine.scaleX).toBeCloseTo(real.scaleX, 3);
      expect(mine.scaleY).toBeCloseTo(real.scaleY, 3);
    }
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Где элемент должен быть виден',
        text: 'Motion плавно ведёт не transform, а **видимый прямоугольник**: каждое поле смешивается от `before` к `after` по прогрессу `p`.',
        code: `const v = { x: mix(before.x, after.x), y: mix(before.y, after.y), w: mix(before.w, after.w), h: mix(before.h, after.h) };`,
      },
      {
        title: 'Масштаб',
        text: 'Элемент на самом деле размера `after`. Чтобы он выглядел шириной `v.w`, его надо масштабировать в `v.w / after.w` раз; по высоте — отдельно.',
        code: `scaleX: v.w / after.w, scaleY: v.h / after.h`,
      },
      {
        title: 'Сдвиг центров',
        text: 'Масштаб идёт от центра (`transform-origin: 50% 50%`), центр при нём стоит на месте. Значит, сдвиг — разность центров: видимого и настоящего.',
        code: `x: v.x + v.w / 2 - (after.x + after.w / 2)`,
      },
    ],
    mistakes: [
      'Сдвигать левый верхний угол (`v.x - after.x`): это верно для `transform-origin: 0 0`, как в 33/04, но Motion ставит origin в центр.',
      'Смешивать готовый transform (от `before - after` к нулю) вместо прямоугольника: для `x` и `y` выйдет то же, но при смене размера сдвиг поедет не по прямой.',
      'Делить наоборот — `after.w / v.w`: на кадре 0 элемент станет вдвое больше, а не меньше.',
    ],
  },
  hints: [
    'Сначала найди прямоугольник, в котором элемент должен быть виден на прогрессе `p`.',
    'Масштаб — видимая ширина, делённая на настоящую (`after.w`).',
    'Origin — центр: сдвигай центр, а не угол.',
  ],
});

export const correctRadius = exercise({
  id: 'motion-layout-correct-radius',
  title: 'Скругление, которое не растягивается',
  level: 'M',
  starter: `
// Карточка с border-radius r px анимируется через layout: сейчас на ней scale(scaleX, scaleY),
// её настоящий размер в DOM — width × height.
//
// 1. seenRadius(r, scaleX, scaleY) -> { rx, ry }: какое скругление (px) видит глаз БЕЗ коррекции.
// 2. correctRadius(r, width, height, scaleX, scaleY) -> строка вида '10% 20%':
//    что Motion запишет в border-radius, чтобы на экране было ровно r × r px.
//    r может прийти числом (20) или строкой ('20px'); строку в процентах ('50%') верни как есть —
//    проценты растягиваются вместе с элементом и так. Нулевой размер -> '0% 0%'.
function seenRadius(r, scaleX, scaleY) {
  return { rx: r, ry: r };
}

function correctRadius(r, width, height, scaleX, scaleY) {
  return r + 'px';
}
`,
  solution: `
function seenRadius(r, scaleX, scaleY) {
  return { rx: r * scaleX, ry: r * scaleY };
}

function correctRadius(r, width, height, scaleX, scaleY) {
  if (typeof r === 'string') {
    if (r.endsWith('%')) return r;
    r = parseFloat(r);
  }
  // видимый размер — настоящий, умноженный на масштаб
  const pct = (len) => (len === 0 ? 0 : (r / len) * 100);
  return pct(width * scaleX) + '% ' + pct(height * scaleY) + '%';
}
`,
  tests: `
const pct = (s) => s.split(' ').map(parseFloat);

it('без коррекции радиус растянут по каждой оси', () => {
  expect(seenRadius(20, 0.5, 2)).toEqual({ rx: 10, ry: 40 });
  expect(seenRadius(16, 1, 1)).toEqual({ rx: 16, ry: 16 });
});

it('карточка 200 × 100 со scale(0.5, 1): видимые 100 × 100', () => {
  const [x, y] = pct(correctRadius(20, 200, 100, 0.5, 1));
  expect(x).toBeCloseTo(20); // 20 px из 100 видимых
  expect(y).toBeCloseTo(20);
});

it('на экране получается ровно r по обеим осям', () => {
  for (const [w, h, sx, sy] of [[300, 120, 0.4, 1.5], [80, 80, 2, 0.25], [150, 40, 1.1, 0.9]]) {
    const [px, py] = pct(correctRadius(18, w, h, sx, sy));
    // проценты берутся от настоящего размера, потом transform умножает на масштаб
    expect((px / 100) * w * sx).toBeCloseTo(18);
    expect((py / 100) * h * sy).toBeCloseTo(18);
  }
});

it('строка в px — как число', () => {
  expect(correctRadius('20px', 200, 100, 0.5, 1)).toBe(correctRadius(20, 200, 100, 0.5, 1));
});

it('проценты возвращаются как есть', () => {
  expect(correctRadius('50%', 200, 100, 0.5, 1)).toBe('50%');
});

it('нулевой размер не даёт NaN и Infinity', () => {
  expect(correctRadius(20, 0, 0, 1, 1)).toBe('0% 0%');
});

it('формат — «число% число%»', () => {
  expect(correctRadius(10, 100, 50, 1, 1)).toBe('10% 20%');
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Почему радиус искажается',
        text: '`scale` растягивает всё, что нарисовано в элементе, — и скругление тоже. `scale(0.5, 2)` превращает круглый угол 20 px в эллипс 10 × 40.',
        code: `return { rx: r * scaleX, ry: r * scaleY };`,
      },
      {
        title: 'Проценты от видимого размера',
        text: 'Процент `border-radius` берётся от настоящего размера элемента, а потом transform умножает его на масштаб. Если поделить `r` на **видимый** размер (`width · scaleX`), после умножения на экране останется ровно `r`.',
        code: `const pct = (len) => (len === 0 ? 0 : (r / len) * 100);
return pct(width * scaleX) + '% ' + pct(height * scaleY) + '%';`,
      },
      {
        title: 'Две оси',
        text: 'Запись `a% b%` — эллиптический угол: `a` по горизонтали, `b` по вертикали. Масштабы по осям разные, поэтому и проценты разные.',
      },
    ],
    mistakes: [
      'Делить на масштаб в px (`r / scaleX + "px"`): работает, но браузер перерисовывает угол при каждом новом значении px. Motion выбирает проценты (комментарий в исходнике `scale-border-radius`).',
      'Брать проценты от настоящего размера без масштаба — угол снова растянется.',
      'Задать скругление в CSS-классе, а не в `style` или `animate`: Motion про такое скругление не знает и не корректирует.',
    ],
  },
  hints: [
    'Без коррекции: радиус умножается на масштаб своей оси.',
    'Видимый размер = настоящий × масштаб. Сколько процентов от него составляет `r`?',
    'Строку `"20px"` превратите в число через `parseFloat`; `"50%"` верните сразу.',
  ],
});

export const tabsUnderline = exercise({
  id: 'motion-layout-tabs-underline',
  title: 'Полоска под активной вкладкой',
  level: 'M',
  env: 'react',
  starter: `
import { useState } from 'react';
import { motion } from 'motion/react';

// Tabs({ tabs }) — tabs: массив названий. Активна первая.
// 1. Каждая вкладка — <button role="tab" aria-selected={…}>; по клику становится активной.
// 2. Под активной — полоска: motion.div с data-testid="underline" ВНУТРИ её кнопки.
// 3. При смене вкладки полоска переезжает плавно (layoutId): с места и ширины старой вкладки на новую.
//    В DOM всегда одна полоска.
export default function Tabs({ tabs }) {
  const [active, setActive] = useState(0);
  return (
    <div role="tablist" style={{ display: 'flex', gap: 8 }}>
      {tabs.map((t, i) => (
        <button key={t} role="tab" aria-selected={i === active} onClick={() => setActive(i)}
          style={{ position: 'relative', padding: '8px 12px' }}>
          {t}
          <div data-testid="underline"
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: 'currentColor' }} />
        </button>
      ))}
    </div>
  );
}
`,
  solution: `
import { useState } from 'react';
import { motion } from 'motion/react';

export default function Tabs({ tabs }) {
  const [active, setActive] = useState(0);
  return (
    <div role="tablist" style={{ display: 'flex', gap: 8 }}>
      {tabs.map((t, i) => (
        <button key={t} role="tab" aria-selected={i === active} onClick={() => setActive(i)}
          style={{ position: 'relative', padding: '8px 12px' }}>
          {t}
          {i === active && (
            <motion.div layoutId="underline" data-testid="underline"
              transition={{ type: 'spring', visualDuration: 0.3, bounce: 0.2 }}
              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: 'currentColor' }} />
          )}
        </button>
      ))}
    </div>
  );
}
`,
  tests:
    LAYOUT +
    TABS_RECT +
    `
import { LayoutGroup as FreshLayoutGroup } from 'motion/react';
const TABS = ['Все', 'Входящие', 'Отправленные'];
// Вкладка 0: x 0, ширина 80 (центр 40); вкладка 2: x 240, ширина 120 (центр 300).

it('полоска одна и стоит в активной вкладке', async () => {
  render(<Tabs tabs={TABS} />);
  expect(screen.getAllByTestId('underline')).toHaveLength(1);
  const tabs = screen.getAllByRole('tab');
  expect(tabs[0].contains(screen.getByTestId('underline'))).toBe(true);
  expect(tabs[0].getAttribute('aria-selected')).toBe('true');
});

it('клик переносит полоску и aria-selected', async () => {
  render(<Tabs tabs={TABS} />);
  fireEvent.click(screen.getByText('Отправленные'));
  const tabs = screen.getAllByRole('tab');
  expect(screen.getAllByTestId('underline')).toHaveLength(1);
  expect(tabs[2].contains(screen.getByTestId('underline'))).toBe(true);
  expect(tabs[2].getAttribute('aria-selected')).toBe('true');
  expect(tabs[0].getAttribute('aria-selected')).toBe('false');
});

it('полоска едет со старой вкладки: первый кадр — на месте вкладки 0', async () => {
  await withLayout(tabsRect, async (frame) => {
    render(<Tabs tabs={TABS} />);
    await frame();
    fireEvent.click(screen.getByText('Отправленные'));
    await frame();
    const t = parseT(screen.getByTestId('underline').style.transform);
    expect(t.x).toBeCloseTo(40 - 300, 0); // центр старой минус центр новой
    expect(t.scaleX).toBeCloseTo(80 / 120, 2);
    expect(t.y).toBeCloseTo(0, 1);
  });
});

it('через секунду полоска на месте: transform none', async () => {
  await withLayout(tabsRect, async (frame) => {
    render(<Tabs tabs={TABS} />);
    await frame();
    fireEvent.click(screen.getByText('Входящие'));
    await frame();
    await frame(200);
    const mid = parseT(screen.getByTestId('underline').style.transform);
    expect(Math.abs(mid.x)).toBeGreaterThan(0); // ещё в пути
    for (let i = 0; i < 20; i++) await frame(50);
    expect(screen.getByTestId('underline').style.transform).toBe('none');
  });
});

it('первый рендер — без анимации', async () => {
  // Своё пространство имён: иначе полоска прилетит с места полоски из прошлого теста (Motion помнит, где был
  // удалённый layoutId, — раздел «LayoutGroup» урока). В happy-dom это не видно: там у старых полосок размер 0.
  await withLayout(tabsRect, async (frame) => {
    render(<FreshLayoutGroup id="first-render"><Tabs tabs={TABS} /></FreshLayoutGroup>);
    await frame();
    await frame();
    expect(screen.getByTestId('underline').style.transform || 'none').toBe('none');
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Полоска только у активной',
        text: 'Рендерим полоску условно — внутри кнопки активной вкладки. Тогда она сама встаёт в нужное место и нужной ширины: `left: 0; right: 0` от кнопки.',
        code: `{i === active && <motion.div data-testid="underline" … />}`,
      },
      {
        title: 'layoutId связывает старую и новую',
        text: 'При клике старая полоска удаляется, новая появляется в другой кнопке. Одинаковый `layoutId` говорит Motion: это один и тот же элемент. Перед коммитом Motion запомнил, где была старая, и новая начинает анимацию с её места и размера.',
        code: `<motion.div layoutId="underline" … />`,
      },
      {
        title: 'Переход',
        text: 'По умолчанию layout-анимация — tween 0.45 с. Для полоски часто берут лёгкую пружину: так она догоняет быстрые клики, сохраняя скорость.',
        code: `transition={{ type: 'spring', visualDuration: 0.3, bounce: 0.2 }}`,
      },
    ],
    mistakes: [
      'Полоска в каждой вкладке, а у неактивных `opacity: 0`: элементов с одним `layoutId` несколько одновременно, Motion не знает, откуда лететь (следующая задача).',
      'Анимировать `left` и `width` одной полоской под всем списком: работает, но нужно мерить кнопки вручную и пересчитывать раскладку каждый кадр.',
      'Забыть `position: relative` у кнопки: полоска с `absolute` встанет относительно другого предка.',
    ],
  },
  hints: [
    'Полоска должна быть только в активной кнопке: `{i === active && …}`.',
    'Сделай её `motion.div` с `layoutId` — одинаковым для всех вкладок.',
  ],
});

export const layoutIdBug = exercise({
  id: 'motion-layout-id-bug',
  title: 'Полоска улетает в соседнюю панель',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import { useState } from 'react';
import { motion } from 'motion/react';

// На странице две панели вкладок: «Почта» и «Календарь». Жалоба из QA:
// «Нажимаю вкладку в Почте — полоска в Календаре пропадает. Потом жму вкладку в Календаре —
// полоска прилетает туда сверху, из Почты».
// Исправь компонент Tabs так, чтобы панели не мешали друг другу. Разметку (data-bar, role, data-testid) не меняй.
function Tabs({ name, tabs }) {
  const [active, setActive] = useState(0);
  return (
    <div data-bar={name} role="tablist" style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
      {tabs.map((t, i) => (
        <button key={t} role="tab" aria-selected={i === active} onClick={() => setActive(i)}
          style={{ position: 'relative', padding: '8px 12px' }}>
          {t}
          {i === active && (
            <motion.div layoutId="underline" data-testid={'underline-' + name}
              style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: 'currentColor' }} />
          )}
        </button>
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <>
      <Tabs name="mail" tabs={['Входящие', 'Важное', 'Спам']} />
      <Tabs name="calendar" tabs={['День', 'Неделя', 'Месяц']} />
    </>
  );
}
`,
  solution: `
import { useState, useId } from 'react';
import { motion, LayoutGroup } from 'motion/react';

function Tabs({ name, tabs }) {
  const [active, setActive] = useState(0);
  // Своё пространство имён layoutId для каждой панели: «underline» в Почте и в Календаре — разные элементы.
  const id = useId();
  return (
    <LayoutGroup id={id}>
      <div data-bar={name} role="tablist" style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
        {tabs.map((t, i) => (
          <button key={t} role="tab" aria-selected={i === active} onClick={() => setActive(i)}
            style={{ position: 'relative', padding: '8px 12px' }}>
            {t}
            {i === active && (
              <motion.div layoutId="underline" data-testid={'underline-' + name}
                style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 2, background: 'currentColor' }} />
            )}
          </button>
        ))}
      </div>
    </LayoutGroup>
  );
}

export default function Page() {
  return (
    <>
      <Tabs name="mail" tabs={['Входящие', 'Важное', 'Спам']} />
      <Tabs name="calendar" tabs={['День', 'Неделя', 'Месяц']} />
    </>
  );
}
`,
  tests:
    LAYOUT +
    TABS_RECT +
    `
const settle = async (frame) => { for (let i = 0; i < 30; i++) await frame(50); };

it('у каждой панели своя полоска', () => {
  render(<Page />);
  expect(screen.getByTestId('underline-mail')).toBeTruthy();
  expect(screen.getByTestId('underline-calendar')).toBeTruthy();
});

it('клик в Почте не прячет полоску Календаря', async () => {
  await withLayout(tabsRect, async (frame) => {
    render(<Page />);
    await frame();
    fireEvent.click(screen.getByText('Спам'));
    await frame();
    await settle(frame);
    const cal = screen.getByTestId('underline-calendar');
    expect(cal.style.opacity).not.toBe('0');
    expect(cal.style.transform || 'none').toBe('none');
  });
});

it('полоска Календаря едет по своей панели, а не из Почты', async () => {
  await withLayout(tabsRect, async (frame) => {
    render(<Page />);
    await frame();
    fireEvent.click(screen.getByText('Спам'));
    await frame();
    await settle(frame);
    fireEvent.click(screen.getByText('Неделя'));
    await frame();
    const t = parseT(screen.getByTestId('underline-calendar').style.transform);
    expect(t.y).toBeCloseTo(0, 1); // панель Почты на 100 px выше: прилёт оттуда дал бы y = −100
    expect(t.x).toBeCloseTo(40 - 170, 0); // с вкладки «День» (центр 40) на «Неделю» (x 120, ширина 100: центр 170)
  });
});

it('Почта по-прежнему анимируется', async () => {
  await withLayout(tabsRect, async (frame) => {
    render(<Page />);
    await frame();
    fireEvent.click(screen.getByText('Важное'));
    await frame();
    const t = parseT(screen.getByTestId('underline-mail').style.transform);
    expect(t.x).toBeCloseTo(40 - 170, 0);
    expect(t.y).toBeCloseTo(0, 1);
  });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Что происходит',
        text: '`layoutId` у Motion глобальный: обе панели рисуют элемент `underline` одновременно, и для Motion это два экземпляра **одного** элемента. Последний появившийся главный, остальные — «следуют» за ним: прячутся (`opacity: 0`) и едут к нему. Поэтому полоска Календаря исчезает, а потом прилетает из Почты.',
      },
      {
        title: 'Своё пространство имён',
        text: '`LayoutGroup` с `id` приписывает этот `id` ко всем `layoutId` внутри: в одной панели получится `«:r1:-underline»`, в другой — `«:r2:-underline»`. `useId` даёт уникальную строку на каждый экземпляр компонента.',
        code: `const id = useId();
return <LayoutGroup id={id}>…</LayoutGroup>;`,
      },
      {
        title: 'Другой способ',
        text: 'Можно собрать уникальный `layoutId` самому: `layoutId={name + "-underline"}`. Но `LayoutGroup` удобнее, когда внутри компонента несколько `layoutId`.',
      },
    ],
    mistakes: [
      'Обернуть обе панели в один общий `LayoutGroup` без `id` или с одним `id` на двоих: пространство имён по-прежнему общее.',
      'Чинить `key` у кнопок или полоски: дело не в React-ключах, а в том, что два элемента с одним `layoutId` видны одновременно.',
    ],
  },
  hints: [
    'Сколько элементов с `layoutId="underline"` на странице в одно время?',
    'Нужно, чтобы у каждой панели было своё имя полоски. Посмотри на `LayoutGroup` с `id`.',
  ],
});

export const layoutDemo = playground({
  id: 'motion-layout-demo',
  env: 'react',
  title: 'Карточка → окно и список с layout',
  code: `
import { useState } from 'react';
import { motion, AnimatePresence, LayoutGroup } from 'motion/react';

// 1) Нажмите на карточку: она раскрывается в окно (общий layoutId), «×» — обратно.
//    Попробуйте закрыть посреди открытия — анимация разворачивается с текущего места.
// 2) Галочка «layout у заголовка» выключена — посмотрите, как буквы растягиваются в полёте.
// 3) «Перемешать» — список переставляется плавно: у каждой карточки свой layout.
const COLORS = ['#5b5bd6', '#e5484d', '#30a46c', '#f76b15'];

export default function App() {
  const [items, setItems] = useState([0, 1, 2, 3]);
  const [open, setOpen] = useState(null);
  const [fixText, setFixText] = useState(true);
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16, position: 'relative', minHeight: 320 }}>
      <div style={{ display: 'flex', gap: 12, marginBottom: 12 }}>
        <button onClick={() => setItems([...items].sort(() => Math.random() - 0.5))}>Перемешать</button>
        <label><input type="checkbox" checked={fixText} onChange={(e) => setFixText(e.target.checked)} /> layout у заголовка</label>
      </div>
      <LayoutGroup>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 140px)', gap: 12 }}>
          {items.map((i) => (
            <motion.div key={i} layout layoutId={'card-' + i} onClick={() => setOpen(i)}
              style={{ height: 90, borderRadius: 16, background: COLORS[i], color: 'white', padding: 12, cursor: 'pointer' }}>
              <motion.b layout={fixText} layoutId={fixText ? 'title-' + i : undefined} style={{ display: 'inline-block' }}>
                Карточка {i + 1}
              </motion.b>
            </motion.div>
          ))}
        </div>
        <AnimatePresence>
          {open !== null && (
            <motion.div key="modal" layoutId={'card-' + open}
              style={{ position: 'absolute', inset: 16, top: 56, borderRadius: 16, background: COLORS[open], color: 'white', padding: 20, zIndex: 1 }}>
              <motion.b layout={fixText} layoutId={fixText ? 'title-' + open : undefined} style={{ display: 'inline-block' }}>
                Карточка {open + 1}
              </motion.b>
              <p>Это та же карточка: Motion запомнил её место в сетке и растянул до окна.</p>
              <button onClick={() => setOpen(null)} style={{ position: 'absolute', top: 12, right: 12 }}>×</button>
            </motion.div>
          )}
        </AnimatePresence>
      </LayoutGroup>
    </div>
  );
}
`,
});
