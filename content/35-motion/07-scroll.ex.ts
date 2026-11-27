import { exercise, playground, quiz } from '../../src/data/types';

// Часы Motion под управлением теста (как в 35/01) и подставные размеры: в тестовой среде нет настоящей вёрстки,
// поэтому высоту блока и положение прокрутки тест задаёт сам, а считает по ним настоящий Motion.
const SCROLL = String.raw`
import * as MOTION_REF from 'motion';
let NOW = 0;
const tick = async (frames = 3) => {
  for (let i = 0; i < frames; i++) {
    NOW += 50;
    await act(async () => { MOTION_REF.processFrame(NOW); });
  }
};
const withClock = async (fn) => {
  MOTION_REF.MotionGlobalConfig.useManualTiming = true;
  MOTION_REF.processFrame(NOW);
  try { await fn(); } finally { MOTION_REF.MotionGlobalConfig.useManualTiming = false; }
};
const define = (el, props) => {
  for (const [name, value] of Object.entries(props)) {
    Object.defineProperty(el, name, { configurable: true, get: typeof value === 'function' ? value : () => value });
  }
};
// scroller(el) -> { to(y) }: у блока высота view, содержимое content; to(y) прокручивает и ждёт кадры
const scroller = (el, view, content) => {
  let top = 0;
  define(el, { scrollTop: () => top, scrollLeft: 0, clientHeight: view, scrollHeight: content, clientWidth: 300, scrollWidth: 300 });
  return {
    to: async (y) => {
      top = y;
      await act(async () => { el.dispatchEvent(new Event('scroll')); });
      await tick();
    },
  };
};
// Число из transform: read('translateY(40px)', 'translateY') -> 40; нет функции -> fallback.
const read = (transform, fn, fallback = 0) => {
  const m = new RegExp(fn + '\\(([-\\d.e]+)').exec(transform || '');
  return m ? Number(m[1]) : fallback;
};
`;

export const emptyPageQuiz = quiz({
  id: 'motion-scroll-empty-quiz',
  level: 'M',
  question: 'Статья короткая и целиком помещается на экране: прокручивать нечего. Что покажет полоса?',
  code: `const { scrollYProgress } = useScroll();

<motion.div className="bar" style={{ scaleX: scrollYProgress }} />`,
  options: [
    {
      text: 'Полосу во всю ширину: прогресс равен 1',
      correct: true,
      explain:
        'Прокручивать нужно 0 пикселей, и Motion считает такой путь пройденным: прогресс 1. Если полоса на короткой странице не нужна, прячь её, когда `scrollHeight` не больше `clientHeight`.',
    },
    { text: 'Пустую полосу: прогресс 0', explain: 'Так ожидает большинство, но деления «0 на 0» Motion избегает в другую сторону: возвращает 1.' },
    { text: 'Ошибку деления на ноль', explain: 'Деление на ноль в JavaScript ошибку не бросает, да Motion его и не выполняет: этот случай разобран отдельно.' },
    { text: 'Полосу наполовину', explain: 'Прогресс 0.5 взять неоткуда.' },
  ],
});

export const shortTargetQuiz = quiz({
  id: 'motion-scroll-short-target-quiz',
  level: 'S',
  question: 'Окно прокрутки 400px, блок 200px стоит на отметке 1000px. Как меняется прогресс, пока листаем вниз?',
  code: `const { scrollYProgress } = useScroll({ container, target });   // offset не задан`,
  options: [
    {
      text: 'Падает от 1 до 0 на участке прокрутки от 800 до 1000',
      correct: true,
      explain:
        'Offset по умолчанию — `["start start", "end end"]`. Первая точка: 1000 + 0 − 0 = 1000. Вторая: 1000 + 200 − 400 = 800. Первая оказалась позже второй, поэтому прогресс идёт задом наперёд.',
    },
    { text: 'Растёт от 0 до 1 на участке от 800 до 1000', explain: 'Участок верный, направление — нет: 0 соответствует первой записи (`start start`), а она наступает на 1000.' },
    { text: 'Растёт от 0 до 1 на участке от 600 до 1200', explain: 'Это `["start end", "end start"]` — «от появления до исчезновения». По умолчанию Motion берёт другое.' },
    { text: 'Всё время равен 1: блок меньше окна', explain: 'Прогресс меняется, просто на коротком участке и в обратную сторону.' },
  ],
});

export const amountQuiz = quiz({
  id: 'motion-scroll-amount-quiz',
  level: 'M',
  question: 'Высота окна 400px, высота секции 1000px. Когда секция появится?',
  code: `<motion.section
  initial={{ opacity: 0 }}
  whileInView={{ opacity: 1 }}
  viewport={{ amount: 0.5 }}
/>`,
  options: [
    {
      text: 'Никогда: в окно помещается не больше 40% секции',
      correct: true,
      explain: '400 / 1000 = 0.4. Порог 0.5 недостижим, секция навсегда прозрачная. Бери `amount: "some"` (по умолчанию) или число поменьше.',
    },
    { text: 'Когда половина окна занята секцией', explain: '`amount` — доля **секции**, а не окна.' },
    { text: 'Когда секция заняла всё окно', explain: 'Тогда видно 400 из 1000 пикселей — это 0.4, меньше порога.' },
    { text: 'Сразу при появлении первого пикселя', explain: 'Так работает `amount: "some"`.' },
  ],
});

export const accelQuiz = quiz({
  id: 'motion-scroll-accel-quiz',
  level: 'S',
  question: 'Браузер поддерживает `ScrollTimeline`. Какие привязки Motion отдаст ему, чтобы не считать в JavaScript?',
  code: `const { scrollYProgress: p } = useScroll();
const fade = useTransform(p, [0, 1], [0.2, 1]);
const calc = useTransform(p, (v) => 0.2 + v * 0.8);

<motion.div style={{ opacity: p }} />      // 1
<motion.div style={{ opacity: fade }} />   // 2
<motion.div style={{ opacity: calc }} />   // 3
<motion.div style={{ scaleX: p }} />       // 4`,
  options: [
    { text: '1', correct: true, explain: '`opacity` входит в список ускоряемых свойств, а `p` — прогресс прокрутки без обработки.' },
    { text: '2', correct: true, explain: 'Один `useTransform` с двумя массивами браузер повторит сам: это пара ключевых кадров.' },
    { text: '3', explain: 'Свою функцию браузер выполнить не может: значение считает JavaScript.' },
    { text: '4', explain: '`scaleX` — отдельная трансформация Motion, а не свойство CSS из списка (`opacity`, `clipPath`, `filter`, `transform`).' },
  ],
});

export const readingProgress = exercise({
  id: 'motion-scroll-reading-progress',
  title: 'Полоса чтения статьи',
  level: 'J',
  env: 'react',
  starter: `
import { motion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';

let renders = 0; // не удаляй: тест считает рендеры

// Статья лежит в своём прокручиваемом блоке data-testid="box".
// 1) data-testid="bar" — полоса: scaleX равен прогрессу прокрутки БЛОКА (0 … 1), растёт от левого края.
// 2) data-testid="percent" — целые проценты со знаком, например «25%».
// 3) Прокрутка не должна перерисовывать компонент.
export default function Reader() {
  renders++;
  return (
    <div style={{ fontFamily: 'system-ui' }}>
      <div data-testid="bar" style={{ height: 6, background: '#4f46e5' }} />
      <p data-testid="percent">0%</p>
      <div data-testid="box" style={{ position: 'relative', overflow: 'auto', height: 180, border: '1px solid #ccc' }}>
        {Array.from({ length: 20 }, (_, i) => (
          <p key={i} style={{ margin: 12 }}>Абзац {i + 1} длинной статьи.</p>
        ))}
      </div>
    </div>
  );
}
`,
  solution: `
import { motion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';

let renders = 0;

export default function Reader() {
  renders++;
  const box = useRef(null);
  const { scrollYProgress } = useScroll({ container: box });
  const percent = useTransform(scrollYProgress, (v) => Math.round(v * 100) + '%');

  return (
    <div style={{ fontFamily: 'system-ui' }}>
      <motion.div data-testid="bar" style={{ height: 6, background: '#4f46e5', scaleX: scrollYProgress, originX: 0 }} />
      <motion.p data-testid="percent">{percent}</motion.p>
      <div ref={box} data-testid="box" style={{ position: 'relative', overflow: 'auto', height: 180, border: '1px solid #ccc' }}>
        {Array.from({ length: 20 }, (_, i) => (
          <p key={i} style={{ margin: 12 }}>Абзац {i + 1} длинной статьи.</p>
        ))}
      </div>
    </div>
  );
}
`,
  tests:
    SCROLL +
    String.raw`
const bar = () => read(screen.getByTestId('bar').style.transform, 'scaleX', 1);
const percent = () => screen.getByTestId('percent').textContent;

it('полоса и проценты идут за прокруткой блока', () => withClock(async () => {
  render(<Reader />);
  const box = scroller(screen.getByTestId('box'), 400, 2000);
  await box.to(0);
  expect(bar()).toBe(0);
  expect(percent()).toBe('0%');
  await box.to(400);
  expect(bar()).toBeCloseTo(0.25, 3);
  expect(percent()).toBe('25%');
  await box.to(1600);
  expect(bar()).toBeCloseTo(1, 3);
  expect(percent()).toBe('100%');
}));

it('другая длина статьи — другой прогресс, проценты округлены', () => withClock(async () => {
  render(<Reader />);
  const box = scroller(screen.getByTestId('box'), 400, 3400);
  await box.to(1000);
  expect(bar()).toBeCloseTo(1 / 3, 3);
  expect(percent()).toBe('33%');
  await box.to(2000);
  expect(percent()).toBe('67%');
  await box.to(200);
  expect(percent()).toBe('7%');
}));

it('полоса растёт от левого края', () => {
  render(<Reader />);
  expect(screen.getByTestId('bar').style.transformOrigin).toMatch(/^(left|0(%|px)?(\s|$))/);
});

it('прокрутка не перерисовывает компонент', () => withClock(async () => {
  render(<Reader />);
  const box = scroller(screen.getByTestId('box'), 400, 2000);
  await box.to(0);
  const before = renders;
  for (const y of [100, 300, 700, 900, 1500]) await box.to(y);
  expect(percent()).toBe('94%');
  expect(renders).toBe(before);
}));
`,
  walkthrough: {
    steps: [
      {
        title: 'Что отслеживать',
        text: 'Прокручивается не страница, а блок. Значит, `useScroll` должен получить реф на него: без `container` он следит за всем окном и останется на месте.',
        code: `const box = useRef(null);
const { scrollYProgress } = useScroll({ container: box });
// ...
<div ref={box} style={{ position: 'relative', overflow: 'auto' }}>`,
      },
      {
        title: 'Полоса',
        text: '`scrollYProgress` — уже число от 0 до 1, его можно прямо отдать в `scaleX`. `originX: 0` — точка, от которой растягивать, иначе полоса растёт из середины в обе стороны.',
        code: `<motion.div style={{ scaleX: scrollYProgress, originX: 0 }} />`,
      },
      {
        title: 'Проценты',
        text: 'Текст — производное значение: `useTransform` превращает 0.25 в строку «25%». Её передают ребёнком в `motion.p`, и текст обновляется без рендера (35/06).',
        code: `const percent = useTransform(scrollYProgress, (v) => Math.round(v * 100) + '%');
<motion.p>{percent}</motion.p>`,
      },
    ],
    mistakes: [
      'Менять `width` полосы вместо `scaleX`: ширина заставляет браузер пересчитывать раскладку на каждом шаге прокрутки (33/02).',
      'Вызвать `scrollYProgress.get()` в JSX: число прочитается один раз при рендере и застынет.',
      'Забыть `ref={box}` на блоке: `useScroll` не получит элемент и значения не будут меняться.',
    ],
  },
  hints: ['`useScroll({ container: box })` и `ref={box}` на прокручиваемом блоке.', 'Проценты — `useTransform` с функцией, результат — ребёнок `motion.p`.'],
});

export const scrollProgress = exercise({
  id: 'motion-scroll-offset-progress',
  title: 'Из offset в пиксели и прогресс',
  level: 'M',
  env: 'react',
  starter: `
// layout = { targetTop, targetHeight, viewport } в пикселях:
//   targetTop — расстояние от начала содержимого до верха цели, viewport — высота окна прокрутки.
//
// edge(value, size) -> пиксели от верха отрезка длиной size. Одна «точка» из записи offset:
//   'start' → 0, 'center' → size / 2, 'end' → size,
//   число или строка-число — доля: 0.25 и '0.25' → четверть size,
//   '80%' → 80% от size, '100px' → 100, '-50px' → -50.
//
// offsetPoint(intersection, layout) -> значение прокрутки, на котором точка цели встречается с точкой окна:
//   прокрутка = targetTop + edge(точка цели, targetHeight) − edge(точка окна, viewport)
//   intersection — строка 'точка-цели точка-окна' ('start end') либо одно значение:
//     'start' | 'center' | 'end' или число (тип number) — идёт в обе точки;
//     любая другая одиночная строка ('100px', '80%') — это точка цели, точка окна равна 0.
//
// progressAt(offsets, layout, scrollTop) -> прогресс от 0 до 1.
//   offsets — массив из двух и более записей. Точки делят прогресс поровну: у трёх это 0, 0.5, 1,
//   между соседними — линейно, за краями — 0 или 1.
//   Если первая точка БОЛЬШЕ последней, прогресс идёт задом наперёд: на первой 0, на последней 1.
//   Соседние точки в тестах не совпадают, порядок — всегда по возрастанию или всегда по убыванию.
export function edge(value, size) {
  return 0;
}

export function offsetPoint(intersection, layout) {
  return 0;
}

export function progressAt(offsets, layout, scrollTop) {
  return 0;
}
`,
  solution: `
const NAMED = { start: 0, center: 0.5, end: 1 };

export function edge(value, size) {
  if (value in NAMED) return NAMED[value] * size;
  const number = parseFloat(value);
  if (typeof value === 'number') return value * size;
  if (value.endsWith('px')) return number;
  if (value.endsWith('%')) return (number / 100) * size;
  return number * size;
}

export function offsetPoint(intersection, layout) {
  let pair;
  if (typeof intersection === 'number') pair = [intersection, intersection];
  else if (intersection.includes(' ')) pair = intersection.split(' ');
  else pair = [intersection, intersection in NAMED ? intersection : '0'];
  return layout.targetTop + edge(pair[0], layout.targetHeight) - edge(pair[1], layout.viewport);
}

export function progressAt(offsets, layout, scrollTop) {
  let points = offsets.map((item) => offsetPoint(item, layout));
  const reverse = points[0] > points[points.length - 1];
  if (reverse) points = points.reverse();
  const parts = points.length - 1;
  let i = 0;
  while (i < parts - 1 && scrollTop >= points[i + 1]) i++;
  const inside = (scrollTop - points[i]) / (points[i + 1] - points[i]);
  const result = Math.min(1, Math.max(0, (i + inside) / parts));
  return reverse ? 1 - result : result;
}
`,
  tests:
    SCROLL +
    String.raw`
const LAYOUT = { targetTop: 1000, targetHeight: 200, viewport: 400 };

it('точка на отрезке', () => {
  expect(edge('start', 200)).toBe(0);
  expect(edge('center', 200)).toBe(100);
  expect(edge('end', 200)).toBe(200);
  expect(edge(0.25, 400)).toBe(100);
  expect(edge('0.25', 400)).toBe(100);
  expect(edge('80%', 400)).toBe(320);
  expect(edge('100px', 400)).toBe(100);
  expect(edge('-50px', 400)).toBe(-50);
});

it('числа из урока: блок 200 на отметке 1000, окно 400', () => {
  expect(offsetPoint('start end', LAYOUT)).toBe(600);
  expect(offsetPoint('start 80%', LAYOUT)).toBe(680);
  expect(offsetPoint('center center', LAYOUT)).toBe(900);
  expect(offsetPoint('start start', LAYOUT)).toBe(1000);
  expect(offsetPoint('end start', LAYOUT)).toBe(1200);
  expect(offsetPoint('-50px end', LAYOUT)).toBe(550);
});

it('одиночная запись', () => {
  expect(offsetPoint('end', LAYOUT)).toBe(800);
  expect(offsetPoint('center', LAYOUT)).toBe(900);
  expect(offsetPoint(0.5, LAYOUT)).toBe(900);
  expect(offsetPoint('100px', LAYOUT)).toBe(1100);
  expect(offsetPoint('80%', LAYOUT)).toBe(1160);
});

it('прогресс между двумя точками и за краями', () => {
  const offsets = ['start end', 'end start'];
  expect(progressAt(offsets, LAYOUT, 0)).toBe(0);
  expect(progressAt(offsets, LAYOUT, 750)).toBeCloseTo(0.25, 6);
  expect(progressAt(offsets, LAYOUT, 900)).toBeCloseTo(0.5, 6);
  expect(progressAt(offsets, LAYOUT, 5000)).toBe(1);
});

it('три точки делят прогресс поровну, даже если участки разной длины', () => {
  const offsets = ['start end', 'start center', 'end start'];
  expect(progressAt(offsets, LAYOUT, 700)).toBeCloseTo(0.25, 6);
  expect(progressAt(offsets, LAYOUT, 800)).toBeCloseTo(0.5, 6);
  expect(progressAt(offsets, LAYOUT, 1000)).toBeCloseTo(0.75, 6);
});

it('цель короче окна: прогресс идёт задом наперёд', () => {
  const offsets = ['start start', 'end end'];
  expect(progressAt(offsets, LAYOUT, 0)).toBe(1);
  expect(progressAt(offsets, LAYOUT, 850)).toBeCloseTo(0.75, 6);
  expect(progressAt(offsets, LAYOUT, 1100)).toBe(0);
});

it('совпадает с настоящим scroll() из Motion', () => withClock(async () => {
  const cases = [
    ['start end', 'end start'], ['start start', 'end end'], ['start end', 'center center', 'end start'],
    ['start 80%', 'end 20%'], ['100px', '0.5 0.5'], [0.5, 'end'], ['start 100px', '-50px end'],
    ['center', '80%'], ['0.25 0.75', '1 0'], ['end start', 'center center', 'start end'],
    ['start end', 'start 80%', 'start 20%', 'end start'],
  ];
  for (const layout of [LAYOUT, { targetTop: 700, targetHeight: 900, viewport: 500 }]) {
    const box = document.createElement('div');
    box.style.position = 'relative';
    const target = document.createElement('div');
    box.appendChild(target);
    document.body.appendChild(box);
    const control = scroller(box, layout.viewport, 3000);
    define(target, { offsetTop: layout.targetTop, offsetLeft: 0, offsetParent: box, clientHeight: layout.targetHeight, clientWidth: 300 });
    const real = cases.map(() => null);
    const stops = cases.map((offset, i) => MOTION_REF.scroll((p) => { real[i] = p; }, { container: box, target, offset }));
    for (const y of [0, 450, 640, 710, 880, 970, 1130, 1450, 2000]) {
      await control.to(y);
      cases.forEach((offset, i) => {
        const mine = progressAt([...offset], layout, y);
        if (Math.abs(mine - real[i]) > 1e-6) throw new Error(JSON.stringify(offset) + ' при прокрутке ' + y + ': у Motion ' + real[i] + ', у тебя ' + mine);
      });
    }
    stops.forEach((stop) => stop());
    box.remove();
  }
}));
`,
  walkthrough: {
    steps: [
      {
        title: 'Одна точка',
        text: 'Слова `start`, `center`, `end` — это доли 0, 0.5, 1. Числа тоже доли. Только `px` — готовые пиксели: от длины отрезка они не зависят.',
        code: `if (value in NAMED) return NAMED[value] * size;
if (typeof value === 'number') return value * size;
if (value.endsWith('px')) return parseFloat(value);
if (value.endsWith('%')) return (parseFloat(value) / 100) * size;
return parseFloat(value) * size;`,
      },
      {
        title: 'Пара точек',
        text: 'Запись приводим к паре `[точка цели, точка окна]`, дальше формула из урока. Для `start end`: 1000 + 0 − 400 = 600.',
        code: `return layout.targetTop + edge(pair[0], layout.targetHeight) - edge(pair[1], layout.viewport);`,
      },
      {
        title: 'Найти участок',
        text: 'У `n + 1` точек `n` участков, на каждый приходится `1 / n` прогресса. Находим участок `i`, в котором лежит прокрутка, и долю внутри него: прогресс равен `(i + доля) / n`.',
        code: `let i = 0;
while (i < parts - 1 && scrollTop >= points[i + 1]) i++;
const inside = (scrollTop - points[i]) / (points[i + 1] - points[i]);`,
      },
      {
        title: 'Края и обратный порядок',
        text: 'Результат обрезаем до 0 … 1. Если точки идут по убыванию, переворачиваем массив, считаем так же и берём `1 − результат`.',
        code: `const result = Math.min(1, Math.max(0, (i + inside) / parts));
return reverse ? 1 - result : result;`,
      },
    ],
    mistakes: [
      'Считать проценты и доли от высоты окна в обеих точках: первая берётся от высоты **цели**, вторая — от высоты окна.',
      'Одиночное `"100px"` подставить в обе точки: в окно идёт 0, иначе сдвиги сократятся.',
      'Распределять прогресс пропорционально длине участков: у трёх точек середина — всегда 0.5.',
    ],
  },
  hints: [
    'Сначала сделай `edge`, затем приведи любую запись к паре из двух точек.',
    'Участок ищется циклом: пока прокрутка не меньше следующей точки и участок не последний, `i++`.',
  ],
});

export const parallaxBug = exercise({
  id: 'motion-scroll-parallax-bug',
  title: 'Параллакс, который тормозит',
  level: 'M',
  env: 'react',
  kind: 'bug',
  starter: `
import { motion, useMotionValueEvent, useScroll, useTransform } from 'motion/react';
import { useRef, useState } from 'react';

let renders = 0; // не удаляй: тест считает рендеры

// Фон (data-testid="bg") должен отставать от страницы: сдвигаться вниз на половину прокрутки.
// Заголовок (data-testid="title") гаснет: прозрачность 1 в самом верху и 0 после 300px, дальше остаётся 0.
// Выглядит правильно, но на телефоне прокрутка идёт рывками: компонент перерисовывается
// на каждом шаге прокрутки вместе со всеми карточками. Исправь так, чтобы рендеров не было.
export default function Hero() {
  renders++;
  const box = useRef(null);
  const { scrollY } = useScroll({ container: box });
  const [top, setTop] = useState(0);
  useMotionValueEvent(scrollY, 'change', setTop);

  return (
    <div ref={box} data-testid="box" style={{ position: 'relative', overflow: 'auto', height: 260, fontFamily: 'system-ui' }}>
      <div style={{ position: 'relative', height: 200, overflow: 'hidden' }}>
        <motion.div data-testid="bg" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #4f46e5, #22d3ee)', y: top * 0.5 }} />
        <motion.h2 data-testid="title" style={{ position: 'relative', margin: 24, color: 'white', opacity: Math.max(0, 1 - top / 300) }}>
          Горы Алтая
        </motion.h2>
      </div>
      {Array.from({ length: 12 }, (_, i) => (
        <p key={i} style={{ margin: 12 }}>Карточка тура {i + 1}</p>
      ))}
    </div>
  );
}
`,
  solution: `
import { motion, useScroll, useTransform } from 'motion/react';
import { useRef } from 'react';

let renders = 0;

export default function Hero() {
  renders++;
  const box = useRef(null);
  const { scrollY } = useScroll({ container: box });
  const y = useTransform(scrollY, (v) => v * 0.5);
  const opacity = useTransform(scrollY, [0, 300], [1, 0]);

  return (
    <div ref={box} data-testid="box" style={{ position: 'relative', overflow: 'auto', height: 260, fontFamily: 'system-ui' }}>
      <div style={{ position: 'relative', height: 200, overflow: 'hidden' }}>
        <motion.div data-testid="bg" style={{ position: 'absolute', inset: 0, background: 'linear-gradient(135deg, #4f46e5, #22d3ee)', y }} />
        <motion.h2 data-testid="title" style={{ position: 'relative', margin: 24, color: 'white', opacity }}>
          Горы Алтая
        </motion.h2>
      </div>
      {Array.from({ length: 12 }, (_, i) => (
        <p key={i} style={{ margin: 12 }}>Карточка тура {i + 1}</p>
      ))}
    </div>
  );
}
`,
  tests:
    SCROLL +
    String.raw`
const bg = () => read(screen.getByTestId('bg').style.transform, 'translateY');
const opacity = () => Number(screen.getByTestId('title').style.opacity);

it('фон отстаёт на половину прокрутки, заголовок гаснет', () => withClock(async () => {
  render(<Hero />);
  const box = scroller(screen.getByTestId('box'), 400, 2000);
  await box.to(0);
  expect(bg()).toBe(0);
  expect(opacity()).toBe(1);
  await box.to(150);
  expect(bg()).toBe(75);
  expect(opacity()).toBeCloseTo(0.5, 3);
  await box.to(240);
  expect(bg()).toBe(120);
  expect(opacity()).toBeCloseTo(0.2, 3);
}));

it('после 300px заголовок остаётся невидимым, а фон продолжает ехать', () => withClock(async () => {
  render(<Hero />);
  const box = scroller(screen.getByTestId('box'), 400, 2000);
  await box.to(900);
  expect(opacity()).toBe(0);
  expect(bg()).toBe(450);
  await box.to(60);
  expect(opacity()).toBeCloseTo(0.8, 3);
  expect(bg()).toBe(30);
}));

it('прокрутка не перерисовывает компонент', () => withClock(async () => {
  render(<Hero />);
  const box = scroller(screen.getByTestId('box'), 400, 2000);
  await box.to(0);
  const before = renders;
  for (const y of [20, 80, 140, 220, 500]) await box.to(y);
  expect(bg()).toBe(250);
  expect(renders).toBe(before);
}));
`,
  walkthrough: {
    steps: [
      {
        title: 'Найти причину',
        text: '`useMotionValueEvent` копирует прокрутку в состояние. Каждое изменение — `setTop`, то есть рендер всего компонента. А нужны эти числа только двум стилям.',
        code: `const [top, setTop] = useState(0);
useMotionValueEvent(scrollY, 'change', setTop);`,
      },
      {
        title: 'Производные значения',
        text: 'Вместо состояния — два motion value, посчитанные из `scrollY`. Диапазон `[0, 300] → [1, 0]` сам обрезается по краям, `Math.max` не нужен.',
        code: `const y = useTransform(scrollY, (v) => v * 0.5);
const opacity = useTransform(scrollY, [0, 300], [1, 0]);`,
      },
      {
        title: 'Отдать в style',
        text: 'Motion value кладутся в `style` как есть — без `.get()`. Дальше Motion пишет в DOM сам.',
        code: `<motion.div style={{ y }} />
<motion.h2 style={{ opacity }} />`,
      },
    ],
    mistakes: [
      'Обернуть карточки в `memo`: рендеров дочерних станет меньше, но сам компонент всё равно перерисуется на каждый шаг.',
      'Написать `y: scrollY.get() * 0.5`: рендеров не будет, но и движения тоже.',
      'Добавить в состояние только прозрачность «после 300px она не меняется»: фон по-прежнему требует рендера.',
    ],
  },
  hints: ['Какое значение здесь действительно нужно React, а какое — только стилям?', '`useTransform(scrollY, …)` дважды; состояние и подписка не нужны.'],
});

export const hideHeader = exercise({
  id: 'motion-scroll-hide-header',
  title: 'Шапка прячется при прокрутке вниз',
  level: 'M',
  env: 'react',
  starter: `
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { useRef, useState } from 'react';

let renders = 0; // не удаляй: тест считает рендеры

// Шапка data-testid="header" прячется, когда читатель листает вниз, и возвращается, когда листает вверх.
//   data-state="hidden": прокрутка выросла по сравнению с предыдущей И она больше 80px.
//   data-state="shown": прокрутка уменьшилась, либо она не больше 80px.
// Перерисовывать компонент только при смене состояния, а не на каждый шаг прокрутки.
// Саму анимацию сделай через animate: y '-100%' для спрятанной шапки и '0%' для видимой.
export default function Page() {
  renders++;
  const box = useRef(null);

  return (
    <div ref={box} data-testid="box" style={{ position: 'relative', overflow: 'auto', height: 260, fontFamily: 'system-ui' }}>
      <motion.header
        data-testid="header"
        data-state="shown"
        style={{ position: 'sticky', top: 0, padding: 12, background: '#4f46e5', color: 'white' }}
      >
        Магазин
      </motion.header>
      {Array.from({ length: 30 }, (_, i) => (
        <p key={i} style={{ margin: 12 }}>Товар {i + 1}</p>
      ))}
    </div>
  );
}
`,
  solution: `
import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { useRef, useState } from 'react';

let renders = 0;

export default function Page() {
  renders++;
  const box = useRef(null);
  const { scrollY } = useScroll({ container: box });
  const [hidden, setHidden] = useState(false);

  useMotionValueEvent(scrollY, 'change', (current) => {
    const down = current > scrollY.getPrevious();
    setHidden(down && current > 80);
  });

  return (
    <div ref={box} data-testid="box" style={{ position: 'relative', overflow: 'auto', height: 260, fontFamily: 'system-ui' }}>
      <motion.header
        data-testid="header"
        data-state={hidden ? 'hidden' : 'shown'}
        animate={{ y: hidden ? '-100%' : '0%' }}
        transition={{ duration: 0.2 }}
        style={{ position: 'sticky', top: 0, padding: 12, background: '#4f46e5', color: 'white' }}
      >
        Магазин
      </motion.header>
      {Array.from({ length: 30 }, (_, i) => (
        <p key={i} style={{ margin: 12 }}>Товар {i + 1}</p>
      ))}
    </div>
  );
}
`,
  tests:
    SCROLL +
    String.raw`
const header = () => screen.getByTestId('header');
const state = () => header().getAttribute('data-state');

it('вниз за 80px — прячется, вверх — возвращается', () => withClock(async () => {
  render(<Page />);
  const box = scroller(screen.getByTestId('box'), 400, 3000);
  await box.to(0);
  expect(state()).toBe('shown');
  await box.to(300);
  expect(state()).toBe('hidden');
  await box.to(260);
  expect(state()).toBe('shown');
  await box.to(900);
  expect(state()).toBe('hidden');
}));

it('в верхних 80px шапка видна и при прокрутке вниз', () => withClock(async () => {
  render(<Page />);
  const box = scroller(screen.getByTestId('box'), 400, 3000);
  await box.to(0);
  await box.to(40);
  expect(state()).toBe('shown');
  await box.to(80);
  expect(state()).toBe('shown');
  await box.to(81);
  expect(state()).toBe('hidden');
}));

it('возвращается и далеко от верха, при самом маленьком движении вверх', () => withClock(async () => {
  render(<Page />);
  const box = scroller(screen.getByTestId('box'), 400, 3000);
  await box.to(1000);
  await box.to(1500);
  expect(state()).toBe('hidden');
  await box.to(1499);
  expect(state()).toBe('shown');
  await box.to(1520);
  expect(state()).toBe('hidden');
}));

it('шапка действительно уезжает и возвращается', () => withClock(async () => {
  render(<Page />);
  const box = scroller(screen.getByTestId('box'), 400, 3000);
  await box.to(0);
  await box.to(500);
  await tick(10);
  expect(header().style.transform).toBe('translateY(-100%)');
  await box.to(400);
  await tick(10);
  expect(read(header().style.transform, 'translateY')).toBe(0);
}));

it('рендеров столько, сколько смен состояния, а не шагов прокрутки', () => withClock(async () => {
  render(<Page />);
  const box = scroller(screen.getByTestId('box'), 400, 3000);
  await box.to(0);
  await box.to(200);
  const before = renders;
  for (let y = 250; y <= 700; y += 50) await box.to(y);
  expect(state()).toBe('hidden');
  expect(renders - before).toBeLessThan(3);
}));
`,
  walkthrough: {
    steps: [
      {
        title: 'Что хранить в состоянии',
        text: 'React нужно только «спрятана или нет» — от этого зависят атрибут и `animate`. Положение прокрутки меняется постоянно и остаётся в motion value.',
        code: `const { scrollY } = useScroll({ container: box });
const [hidden, setHidden] = useState(false);`,
      },
      {
        title: 'Направление',
        text: 'У motion value есть предыдущее значение: `getPrevious()`. Прокрутка больше предыдущей — листают вниз.',
        code: `useMotionValueEvent(scrollY, 'change', (current) => {
  const down = current > scrollY.getPrevious();
  setHidden(down && current > 80);
});`,
      },
      {
        title: 'Почему не лишние рендеры',
        text: 'Десять шагов вниз — десять вызовов `setHidden(true)`. Когда новое значение равно старому, React не перерисовывает дерево (в худшем случае один раз выполнит сам компонент и остановится).',
      },
      {
        title: 'Анимация',
        text: 'Здесь не нужно привязывать положение к прокрутке: это событие «спрятать» с обычной анимацией.',
        code: `<motion.header animate={{ y: hidden ? '-100%' : '0%' }} transition={{ duration: 0.2 }} />`,
      },
    ],
    mistakes: [
      'Хранить прошлую позицию в `useState`: это рендер на каждый шаг прокрутки.',
      'Сравнивать `scrollY.get()` с `scrollY.getPrevious()` в теле компонента: рендера при прокрутке нет, код не выполнится.',
      'Забыть порог 80px: на самом верху шапка будет прятаться от дрожания пальца.',
    ],
  },
  hints: ['В состоянии — одно булево значение.', '`useMotionValueEvent(scrollY, "change", …)` и `scrollY.getPrevious()`.'],
});

export const createScrollTracker = exercise({
  id: 'motion-scroll-create-tracker',
  title: '🔧 Свой мини-scroll(): один замер на кадр',
  level: 'S',
  env: 'js',
  starter: `
// createScroll(frame) -> scroll(element, onScroll) -> stop
//
// element — прокручиваемый блок: scrollTop, scrollHeight, clientHeight,
//           addEventListener(type, fn, options), removeEventListener(type, fn).
// frame(callback) — выполнить callback в следующем кадре.
// onScroll(info) получает { current, length, progress }:
//   current — scrollTop; length — scrollHeight − clientHeight (сколько можно прокрутить);
//   progress — current / length, обрезанный до 0 … 1; если length равна 0, то 1.
//
// Правила:
// 1) сколько бы ни было подписчиков, на элементе ОДИН слушатель 'scroll';
// 2) событие не читает размеры, а только заказывает кадр, и не больше одного заранее;
// 3) в кадре размеры читаются один раз и раздаются всем подписчикам элемента;
// 4) новый подписчик получает значение в ближайшем кадре, без прокрутки;
// 5) stop() убирает своего подписчика (даже если кадр уже заказан); после последнего слушатель снимается;
// 6) разные элементы независимы; одна и та же функция может подписаться дважды.
function createScroll(frame) {
  return function scroll(element, onScroll) {
    return () => {};
  };
}
`,
  solution: `
function createScroll(frame) {
  const containers = new Map();

  return function scroll(element, onScroll) {
    let entry = containers.get(element);
    if (!entry) {
      const created = { handlers: new Set(), scheduled: false };
      const measure = () => {
        created.scheduled = false;
        if (!created.handlers.size) return;
        const current = element.scrollTop;
        const length = element.scrollHeight - element.clientHeight;
        const progress = length > 0 ? Math.min(1, Math.max(0, current / length)) : 1;
        for (const handler of created.handlers) handler({ current, length, progress });
      };
      created.listener = () => {
        if (created.scheduled) return;
        created.scheduled = true;
        frame(measure);
      };
      element.addEventListener('scroll', created.listener, { passive: true });
      containers.set(element, created);
      entry = created;
    }
    const own = entry;
    const handler = (info) => onScroll(info);
    own.handlers.add(handler);
    own.listener();

    return () => {
      own.handlers.delete(handler);
      if (!own.handlers.size && containers.get(element) === own) {
        element.removeEventListener('scroll', own.listener);
        containers.delete(element);
      }
    };
  };
}
`,
  tests: `
const setup = (top = 0, content = 2000, view = 400) => {
  const queue = [];
  const listeners = new Set();
  const state = { top, content, reads: 0, added: 0 };
  const element = {
    get scrollTop() { state.reads++; return state.top; },
    get scrollHeight() { return state.content; },
    clientHeight: view,
    addEventListener(type, fn) { if (type === 'scroll') { state.added++; listeners.add(fn); } },
    removeEventListener(type, fn) { if (type === 'scroll') listeners.delete(fn); },
  };
  return {
    element,
    state,
    listeners,
    queue,
    frame: (cb) => queue.push(cb),
    run() { queue.splice(0).forEach((cb) => cb()); },
    move(y) { state.top = y; [...listeners].forEach((fn) => fn({ type: 'scroll' })); },
  };
};

it('новый подписчик получает значение в ближайшем кадре', () => {
  const t = setup(400);
  const scroll = createScroll(t.frame);
  const seen = [];
  scroll(t.element, (info) => seen.push(info));
  expect(seen).toEqual([]);
  t.run();
  expect(seen).toEqual([{ current: 400, length: 1600, progress: 0.25 }]);
});

it('значения идут за прокруткой и обрезаются до 0 … 1', () => {
  const t = setup();
  const scroll = createScroll(t.frame);
  const seen = [];
  scroll(t.element, (info) => seen.push(info.progress));
  t.run();
  for (const y of [800, 1600, 1700, -60]) { t.move(y); t.run(); }
  expect(seen).toEqual([0, 0.5, 1, 1, 0]);
});

it('прокручивать нечего — прогресс 1', () => {
  const t = setup(0, 300, 400);
  const scroll = createScroll(t.frame);
  let last;
  scroll(t.element, (info) => { last = info; });
  t.run();
  expect(last.progress).toBe(1);
  const equal = setup(0, 400, 400);
  createScroll(equal.frame)(equal.element, (info) => { last = info; });
  equal.run();
  expect(last).toEqual({ current: 0, length: 0, progress: 1 });
});

it('событие только заказывает кадр: один на пачку событий', () => {
  const t = setup();
  const scroll = createScroll(t.frame);
  const seen = [];
  scroll(t.element, (info) => seen.push(info.current));
  t.run();
  t.state.reads = 0;
  t.move(10); t.move(20); t.move(30);
  expect(t.state.reads).toBe(0);
  expect(t.queue.length).toBe(1);
  t.run();
  expect(seen).toEqual([0, 30]);
  t.move(40);
  t.run();
  expect(seen).toEqual([0, 30, 40]);
});

it('три подписчика — один слушатель и один замер', () => {
  const t = setup();
  const scroll = createScroll(t.frame);
  const seen = [[], [], []];
  seen.forEach((list) => scroll(t.element, (info) => list.push(info.current)));
  expect(t.state.added).toBe(1);
  t.run();
  t.state.reads = 0;
  t.move(500);
  t.run();
  expect(t.state.reads).toBe(1);
  expect(seen.map((list) => list.at(-1))).toEqual([500, 500, 500]);
});

it('поздний подписчик не ждёт прокрутки', () => {
  const t = setup(1200);
  const scroll = createScroll(t.frame);
  scroll(t.element, () => {});
  t.run();
  let late;
  scroll(t.element, (info) => { late = info.progress; });
  t.run();
  expect(late).toBe(0.75);
});

it('stop: отписавшийся не получает даже уже заказанный кадр, остальные получают', () => {
  const t = setup();
  const scroll = createScroll(t.frame);
  const a = [];
  const b = [];
  const stopA = scroll(t.element, (info) => a.push(info.current));
  scroll(t.element, (info) => b.push(info.current));
  t.run();
  t.move(100);
  stopA();
  t.run();
  expect(a).toEqual([0]);
  expect(b).toEqual([0, 100]);
  expect(t.listeners.size).toBe(1);
});

it('после последнего stop слушатель снят, новая подписка работает', () => {
  const t = setup();
  const scroll = createScroll(t.frame);
  const stopA = scroll(t.element, () => {});
  const stopB = scroll(t.element, () => {});
  stopA();
  stopB();
  expect(t.listeners.size).toBe(0);
  t.run();
  expect(t.state.reads).toBe(0);
  const seen = [];
  scroll(t.element, (info) => seen.push(info.current));
  stopA();
  stopB();
  expect(t.listeners.size).toBe(1);
  t.run();
  t.move(200);
  t.run();
  expect(seen).toEqual([0, 200]);
});

it('повторный stop старой подписки не ломает новую', () => {
  const t = setup();
  const scroll = createScroll(t.frame);
  const stopOld = scroll(t.element, () => {});
  stopOld();
  const first = [];
  scroll(t.element, (info) => first.push(info.current));
  stopOld();
  const second = [];
  scroll(t.element, (info) => second.push(info.current));
  expect(t.listeners.size).toBe(1);
  t.run();
  t.move(300);
  t.run();
  expect(first).toEqual([0, 300]);
  expect(second).toEqual([0, 300]);
});

it('разные элементы независимы, одну функцию можно подписать дважды', () => {
  const one = setup(100);
  const two = setup(800);
  const queue = [];
  const scroll = createScroll((cb) => queue.push(cb));
  const run = () => queue.splice(0).forEach((cb) => cb());
  const seen = [];
  const log = (info) => seen.push(info.current);
  const stop1 = scroll(one.element, log);
  scroll(one.element, log);
  scroll(two.element, log);
  run();
  expect(seen).toEqual([100, 100, 800]);
  stop1();
  seen.length = 0;
  one.move(150);
  run();
  expect(seen).toEqual([150]);
  two.move(900);
  run();
  expect(seen).toEqual([150, 900]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Запись на каждый элемент',
        text: 'Нужна таблица «элемент → его подписчики и слушатель». `Map` создаётся один раз в `createScroll`, запись — при первой подписке на элемент.',
        code: `const containers = new Map();
// entry = { handlers: new Set(), scheduled: false, listener }`,
      },
      {
        title: 'Событие и замер — раздельно',
        text: 'Слушатель только заказывает кадр и ставит флаг. Читает размеры функция кадра: один раз на всех. `passive: true` обещает браузеру, что слушатель не отменит прокрутку, и ей не нужно ждать JavaScript.',
        code: `created.listener = () => {
  if (created.scheduled) return;
  created.scheduled = true;
  frame(measure);
};`,
      },
      {
        title: 'Замер',
        text: 'Флаг снимаем первым делом, чтобы следующее событие заказало новый кадр. Подписчиков обходим в момент кадра — отписавшихся в `Set` уже нет.',
        code: `const length = element.scrollHeight - element.clientHeight;
const progress = length > 0 ? Math.min(1, Math.max(0, current / length)) : 1;`,
      },
      {
        title: 'Подписка и отписка',
        text: 'Каждую подписку оборачиваем в новую функцию, иначе `Set` склеит две одинаковые. Для первого значения вызываем слушатель сами. Последний ушедший снимает слушатель и удаляет запись — но только свою.',
        code: `if (!own.handlers.size && containers.get(element) === own) {
  element.removeEventListener('scroll', own.listener);
  containers.delete(element);
}`,
      },
    ],
    mistakes: [
      'Читать `scrollTop` прямо в обработчике: событий бывает несколько на кадр, а чтение размеров может заставить браузер пересчитать раскладку (33/02).',
      'Хранить сами колбэки в `Set`: вторая подписка той же функции потеряется, а `stop` одной отпишет обе.',
      'Не проверять, своя ли запись удаляется: повторный `stop` старой подписки снесёт запись новой, и на элементе появятся два слушателя.',
    ],
  },
  hints: [
    'Две функции на элемент: `listener` (заказывает кадр) и `measure` (читает и раздаёт).',
    'Флаг `scheduled` не даёт заказать второй кадр.',
    '`stop` должен замыкать именно ту запись, в которую добавил подписчика.',
  ],
});

export const progressDemo = playground({
  id: 'motion-scroll-progress-demo',
  env: 'react',
  title: 'useScroll: полоса, параллакс и пружина',
  code: `
import { useRef } from 'react';
import { motion, useMotionTemplate, useScroll, useSpring, useTransform } from 'motion/react';

// Листайте блок. Верхняя полоса привязана к прокрутке напрямую, нижняя догоняет её пружиной.
// Попробуйте: stiffness 20 вместо 100; множитель параллакса 0.5 замените на 0 и на 1.
export default function App() {
  const box = useRef(null);
  const { scrollY, scrollYProgress } = useScroll({ container: box });
  const smooth = useSpring(scrollYProgress, { stiffness: 100, damping: 30, restDelta: 0.001 });
  const bgY = useTransform(scrollY, (v) => v * 0.5);
  const percent = useTransform(scrollYProgress, (v) => Math.round(v * 100));
  const label = useMotionTemplate\`прогресс \${percent}%\`;

  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <motion.div style={{ scaleX: scrollYProgress, originX: 0, height: 6, background: '#4f46e5' }} />
      <motion.div style={{ scaleX: smooth, originX: 0, height: 6, marginTop: 4, background: '#f59e0b' }} />
      <motion.p style={{ margin: '8px 0' }}>{label}</motion.p>
      <div ref={box} style={{ position: 'relative', overflow: 'auto', height: 260, borderRadius: 12, background: '#eef' }}>
        <div style={{ position: 'relative', height: 180, overflow: 'hidden' }}>
          <motion.div style={{ y: bgY, position: 'absolute', inset: 0, background: 'repeating-linear-gradient(0deg, #4f46e5 0 20px, #6366f1 20px 40px)' }} />
          <h2 style={{ position: 'relative', color: 'white', margin: 20 }}>Полосы отстают вдвое</h2>
        </div>
        {Array.from({ length: 14 }, (_, i) => (
          <p key={i} style={{ margin: 16, color: '#222' }}>Абзац {i + 1}</p>
        ))}
      </div>
    </div>
  );
}
`,
});

export const targetDemo = playground({
  id: 'motion-scroll-target-demo',
  env: 'react',
  title: 'target и offset: когда прогресс идёт от 0 до 1',
  code: `
import { useRef, useState } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

const OFFSETS = {
  'start end → end start (вся дорога через окно)': ['start end', 'end start'],
  'start end → end end (пока въезжает)': ['start end', 'end end'],
  'start 80% → start 20%': ['start 80%', 'start 20%'],
  'по умолчанию: start start → end end': ['start start', 'end end'],
};

// Выберите запись и листайте. Пунктир — середина окна.
// Заметьте: с записью по умолчанию прогресс идёт задом наперёд — карточка ниже окна.
function Scene({ offset }) {
  const box = useRef(null);
  const card = useRef(null);
  const { scrollYProgress } = useScroll({ container: box, target: card, offset });
  const text = useTransform(scrollYProgress, (v) => 'прогресс ' + v.toFixed(2));
  const background = useTransform(scrollYProgress, [0, 1], ['#94a3b8', '#16a34a']);

  return (
    <>
      <motion.p style={{ fontVariantNumeric: 'tabular-nums' }}>{text}</motion.p>
      <div style={{ position: 'relative' }}>
        <div ref={box} style={{ position: 'relative', overflow: 'auto', height: 300, borderRadius: 12, background: '#eef' }}>
          <div style={{ height: 420 }} />
          <motion.div ref={card} style={{ height: 140, margin: '0 24px', borderRadius: 12, background, color: 'white', display: 'grid', placeItems: 'center' }}>
            цель, 140px
          </motion.div>
          <div style={{ height: 420 }} />
        </div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: 150, borderTop: '2px dashed #666', pointerEvents: 'none' }} />
      </div>
    </>
  );
}

export default function App() {
  const [name, setName] = useState(Object.keys(OFFSETS)[0]);
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <select value={name} onChange={(e) => setName(e.target.value)}>
        {Object.keys(OFFSETS).map((key) => <option key={key}>{key}</option>)}
      </select>
      {/* key пересоздаёт сцену: прокрутка возвращается в начало */}
      <Scene key={name} offset={OFFSETS[name]} />
    </div>
  );
}
`,
});

export const revealDemo = playground({
  id: 'motion-scroll-reveal-demo',
  env: 'react',
  title: 'whileInView: once и amount',
  code: `
import { useRef, useState } from 'react';
import { motion, useInView } from 'motion/react';

// Листайте вниз и обратно. Снимите «once»: карточки будут гаснуть, уходя из окна.
// Поставьте amount = 1: карточка ждёт, пока не окажется в окне целиком.
function Card({ index, once, amount }) {
  return (
    // обёртка не двигается: за ней и следит наблюдатель.
    // root здесь не нужен: наблюдатель и так учитывает, что блок обрезает карточки
    <motion.div initial="off" whileInView="on" viewport={{ once, amount }} style={{ margin: 16 }}>
      <motion.div
        variants={{ off: { opacity: 0.1, x: -80 }, on: { opacity: 1, x: 0 } }}
        transition={{ duration: 0.4 }}
        style={{ height: 90, borderRadius: 12, background: '#4f46e5', color: 'white', display: 'grid', placeItems: 'center' }}
      >
        карточка {index + 1}
      </motion.div>
    </motion.div>
  );
}

function List({ once, amount }) {
  const root = useRef(null);
  const last = useRef(null);
  const reached = useInView(last, { root, amount: 'some' });
  return (
    <>
      <p>useInView: конец списка {reached ? 'виден' : 'не виден'}</p>
      <div ref={root} style={{ position: 'relative', overflow: 'auto', height: 280, borderRadius: 12, background: '#eef' }}>
        {Array.from({ length: 8 }, (_, i) => <Card key={i} index={i} once={once} amount={amount} />)}
        <p ref={last} style={{ margin: 16, color: '#222' }}>Конец списка</p>
      </div>
    </>
  );
}

export default function App() {
  const [once, setOnce] = useState(true);
  const [amount, setAmount] = useState(0.5);
  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <label><input type="checkbox" checked={once} onChange={(e) => setOnce(e.target.checked)} /> once</label>{' '}
      <label>amount {amount}{' '}
        <input type="range" min="0" max="1" step="0.1" value={amount} onChange={(e) => setAmount(Number(e.target.value))} />
      </label>
      <List key={String(once) + amount} once={once} amount={amount} />
    </div>
  );
}
`,
});

export const horizontalDemo = playground({
  id: 'motion-scroll-horizontal-demo',
  env: 'react',
  title: 'Горизонтальная лента на вертикальной прокрутке',
  code: `
import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';

const VIEW = 300;                       // ширина и высота окна
const CARDS = 4;
const DISTANCE = (CARDS - 1) * VIEW;    // 900px: на столько должна уехать лента

// Листайте вниз: секция высотой VIEW + DISTANCE держит ленту прилипшей, а лента едет вбок.
// Попробуйте высоту секции VIEW + DISTANCE * 2: лента поедет вдвое медленнее.
export default function App() {
  const box = useRef(null);
  const section = useRef(null);
  const { scrollYProgress } = useScroll({ container: box, target: section, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -DISTANCE]);

  return (
    <div style={{ fontFamily: 'system-ui', padding: 16 }}>
      <div ref={box} style={{ position: 'relative', overflow: 'auto', width: VIEW, height: VIEW, borderRadius: 12, background: '#eef' }}>
        <p style={{ height: 120, margin: 0, padding: 16, boxSizing: 'border-box', color: '#222' }}>Листайте вниз ↓</p>
        <div ref={section} style={{ height: VIEW + DISTANCE }}>
          <div style={{ position: 'sticky', top: 0, height: VIEW, overflow: 'hidden' }}>
            <motion.div style={{ x, display: 'flex', width: CARDS * VIEW }}>
              {Array.from({ length: CARDS }, (_, i) => (
                <div key={i} style={{ width: VIEW, height: VIEW, display: 'grid', placeItems: 'center', fontSize: 48, color: 'white', background: i % 2 ? '#4f46e5' : '#0891b2' }}>
                  {i + 1}
                </div>
              ))}
            </motion.div>
          </div>
        </div>
        <p style={{ height: 300, margin: 0, padding: 16, color: '#222' }}>Обычная прокрутка продолжается.</p>
      </div>
    </div>
  );
}
`,
});
