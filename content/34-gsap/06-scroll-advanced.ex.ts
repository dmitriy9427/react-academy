import { exercise, playground, quiz } from '../../src/data/types';

// Общее для тестов с настоящим Observer: кадры (requestAnimationFrame) крутим вручную, события создаём сами.
// requestAnimationFrame подменяется только на время одного теста и возвращается в finally.
const FRAMES = String.raw`
const withFrames = (fn) => {
  const orig = globalThis.requestAnimationFrame;
  let queue = [];
  globalThis.requestAnimationFrame = (f) => { queue.push(f); return queue.length; };
  const frame = () => { const q = queue; queue = []; q.forEach((f) => f(0)); };
  try { fn(frame); } finally { globalThis.requestAnimationFrame = orig; }
};
const makeEl = () => { const el = document.createElement('div'); document.body.append(el); return el; };
const wheelEv = (el, deltaY, deltaMode = 0) => el.dispatchEvent(new WheelEvent('wheel', { deltaY, deltaMode, bubbles: true }));
// Палец. Observer слушает touch-события, только если браузер их знает ('ontouchstart' в documentElement —
// телефон, happy-dom); в настольном Chrome — pointer-события. Шлём то, что он слушает.
const HAS_TOUCH = 'ontouchstart' in document.documentElement;
const POINTER = { touchstart: 'pointerdown', touchmove: 'pointermove', touchend: 'pointerup' };
const touchEv = (el, type, y) => {
  const e = new Event(HAS_TOUCH ? type : POINTER[type], { bubbles: true });
  if (HAS_TOUCH) {
    e.changedTouches = [{ clientX: 0, clientY: y }];
    e.touches = type === 'touchend' ? [] : [{ clientX: 0, clientY: y }];
  } else {
    Object.assign(e, { clientX: 0, clientY: y, pointerType: 'touch', button: 0 });
  }
  el.dispatchEvent(e);
};
`;

export const costQuiz = quiz({
  id: 'gsap-scroll-cost-quiz',
  level: 'M',
  question: 'Что из этого — настоящая цена плавного скролла (ScrollSmoother)? Выберите все верные.',
  options: [
    {
      text: 'Содержимое по определению отстаёт от колёсика и пальца: часть людей это раздражает, а людей с вестибулярными нарушениями может укачивать',
      correct: true,
      explain: 'Сглаживание и есть отставание: показанная позиция догоняет настоящую за `smooth` секунд. Поэтому нужно уважать системную настройку «уменьшить движение» (`prefers-reduced-motion`) и выключать сглаживание. Сам ScrollSmoother этого не делает — в исходнике проверки нет.',
    },
    {
      text: 'Элементы с `position: fixed` внутри сглаживаемого содержимого перестают быть закреплёнными',
      correct: true,
      explain: 'Содержимое двигается через `transform`. По правилам CSS элемент с `transform` становится «рамкой» для своих `fixed`-потомков: они закрепляются относительно него, а не окна, и уезжают вместе с ним. Всё закреплённое (шапку, кнопку «наверх», модалки) кладут вне `#smooth-wrapper`.',
    },
    {
      text: 'На телефонах сглаживание по умолчанию включено и сильно тормозит',
      explain: 'Наоборот: на устройствах только с касанием сглаживание по умолчанию выключено (`smoothTouch` не задан → длительность 0). Нативная инерция пальца на телефоне и так плавная.',
    },
    {
      text: 'Пропадает полоса прокрутки и не работает прокрутка клавишами',
      explain: 'ScrollSmoother оставляет настоящую прокрутку страницы: он задаёт `body` высоту содержимого, и полоса, клавиши, `scrollTo` работают как обычно. Сглаживается только то, что показано.',
    },
  ],
});

export const speedQuiz = quiz({
  id: 'gsap-scroll-speed-quiz',
  level: 'M',
  question: 'У картинки `data-speed="0.5"`. В какой момент прокрутки она стоит ровно там, где её поставила вёрстка (сдвиг y = 0)?',
  options: [
    {
      text: 'Когда её центр совпадает с центром экрана',
      correct: true,
      explain: 'Сдвиг считается как `(end − start) · (1 − speed) · (progress − 0.5)`. Он равен нулю при `progress = 0.5` — ровно посередине пути от «верх картинки у низа экрана» до «низ картинки у верха экрана», то есть когда центр картинки на центре экрана. Выше и ниже она смещена в разные стороны.',
    },
    {
      text: 'Когда её верх касается нижнего края экрана (она только появилась)',
      explain: 'Это начало диапазона, `progress = 0`: сдвиг максимальный, `−(end − start) · (1 − speed) / 2`.',
    },
    {
      text: 'Никогда: с `speed ≠ 1` она всегда смещена',
      explain: 'Сдвиг линейно меняется от минуса к плюсу и проходит через ноль посередине диапазона.',
    },
    {
      text: 'В самом верху страницы, при прокрутке 0',
      explain: 'Прокрутка 0 — особая точка только для элементов на первом экране (для них есть режим `clamp()`). В общем случае ноль — в середине пути элемента через экран.',
    },
  ],
});

export const directionQuiz = quiz({
  id: 'gsap-scroll-direction-quiz',
  level: 'M',
  question: 'Observer с `type: "wheel,touch,pointer"` и без других настроек. Что вызовется, когда пользователь крутит колесо **вниз**, и что — когда ведёт пальцем **вверх**?',
  options: [
    {
      text: 'Колесо вниз — `onDown`, палец вверх — `onUp`. Хотя в обоих случаях человек хочет «листать дальше»',
      correct: true,
      explain: 'Для колеса `deltaY` — это направление прокрутки страницы: вниз = плюс. Для пальца — это движение самого пальца: вверх = минус (координата y уменьшается). Чтобы колесо вело себя как палец, ставят `wheelSpeed: -1`: дельты колеса умножаются на −1.',
    },
    {
      text: 'В обоих случаях `onDown`: Observer сам приводит колесо и касание к одному смыслу',
      explain: 'Не приводит: дельта касания — это движение пальца (`новый y − старый y`). Проверено запуском: палец 100 → 80 даёт `onUp` с `deltaY = −20`.',
    },
    {
      text: 'Колесо вниз — `onUp`, палец вверх — `onDown`',
      explain: 'Знаки наоборот: колесо вниз даёт положительную `deltaY` (`onDown`), палец вверх — отрицательную (`onUp`).',
    },
  ],
});

export const parallaxEx = exercise({
  id: 'gsap-scroll-parallax-y',
  title: 'Параллакс data-speed: сдвиг на числах',
  level: 'J',
  starter: `
// parallaxY({ speed, top, height, viewport, scroll }) -> сдвиг y в пикселях, как у data-speed в ScrollSmoother.
// top, height — положение и высота элемента в содержимом; viewport — высота экрана; scroll — прокрутка.
// start = top - viewport   (верх элемента у нижнего края экрана)
// end   = top + height     (низ элемента у верхнего края экрана)
// progress = (scroll - start) / (end - start), зажатый в [0, 1]
// y = (end - start) * (1 - speed) * (progress - 0.5)
function parallaxY({ speed, top, height, viewport, scroll }) {
  const start = top - viewport;
  const end = top + height;
  return 0;
}
`,
  solution: `
function parallaxY({ speed, top, height, viewport, scroll }) {
  const start = top - viewport;
  const end = top + height;
  const progress = Math.min(1, Math.max(0, (scroll - start) / (end - start)));
  return (end - start) * (1 - speed) * (progress - 0.5);
}
`,
  tests: `
const base = { speed: 0.5, top: 2000, height: 400, viewport: 800 };

it('пример из урока: −300, 0, +300', () => {
  expect(parallaxY({ ...base, scroll: 1200 })).toBeCloseTo(-300, 6);
  expect(parallaxY({ ...base, scroll: 1800 })).toBeCloseTo(0, 6);
  expect(parallaxY({ ...base, scroll: 2400 })).toBeCloseTo(300, 6);
  expect(parallaxY({ ...base, scroll: 1500 })).toBeCloseTo(-150, 6);
});

it('вне диапазона сдвиг не меняется', () => {
  expect(parallaxY({ ...base, scroll: 0 })).toBeCloseTo(-300, 6);
  expect(parallaxY({ ...base, scroll: 5000 })).toBeCloseTo(300, 6);
});

it('speed 1 — сдвига нет; speed 2 — в другую сторону', () => {
  for (const scroll of [1200, 1500, 2000, 2400]) expect(parallaxY({ ...base, speed: 1, scroll })).toBeCloseTo(0, 6);
  expect(parallaxY({ ...base, speed: 2, scroll: 1200 })).toBeCloseTo(600, 6);
  expect(parallaxY({ ...base, speed: 2, scroll: 2400 })).toBeCloseTo(-600, 6);
});

it('видимая скорость на экране равна speed', () => {
  for (const speed of [0.3, 0.5, 0.8, 1.5]) {
    const screen = (scroll) => base.top - scroll + parallaxY({ ...base, speed, scroll });
    expect(screen(1400) - screen(1600)).toBeCloseTo(200 * speed, 6);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Диапазон', text: 'Эффект работает, пока элемент проходит через экран: от «верх у нижнего края» (`start = top − viewport`) до «низ у верхнего края» (`end = top + height`). Для примера: 2000 − 800 = 1200 и 2000 + 400 = 2400.' },
      { title: 'Доля пути', text: '`progress` — где мы внутри диапазона, от 0 до 1. Зажимаем, чтобы вне диапазона сдвиг не рос дальше.', code: `const progress = Math.min(1, Math.max(0, (scroll - start) / (end - start)));` },
      { title: 'Сдвиг', text: 'Полный ход сдвига `(end − start) · (1 − speed)`: 1200 · 0.5 = 600. Вычитаем 0.5 из доли, чтобы ноль был посередине: от −300 до +300.', code: `return (end - start) * (1 - speed) * (progress - 0.5);` },
      { title: 'Проверка скоростью', text: 'На экране элемент стоит в `top − scroll + y`. Прокрутили на 200 px: `top − scroll` уменьшилось на 200, а `y` выросло на 200 · (1 − speed) = 100. Итого сдвиг 100 = 200 · 0.5: элемент едет в два раза медленнее страницы.' },
    ],
    mistakes: [
      'Забыть зажать `progress`: вне экрана сдвиг растёт бесконечно, и при резком скачке прокрутки элемент прилетает издалека.',
      'Писать `progress` без `− 0.5`: элемент стоит на месте в начале диапазона и уезжает на весь ход к концу — вёрстка «правильна» только в одной точке у края.',
      'Перепутать знак `1 − speed`: тогда `speed: 0.5` ускоряет элемент, а не замедляет.',
    ],
  },
  hints: [
    'Сначала посчитайте `progress` и зажмите его в [0, 1] через `Math.min` и `Math.max`.',
    'Формула сдвига дана в заготовке целиком.',
    'Проверьте на числах: при прокрутке 1800 сдвиг должен быть 0.',
  ],
});

export const smootherEx = exercise({
  id: 'gsap-scroll-smoother-chase',
  title: 'Догоняющее значение: как ScrollSmoother сглаживает прокрутку',
  level: 'M',
  env: 'react',
  starter: `
// createSmoother(duration, ease) -> { to(target, time), at(time) }
// Модель того, как ScrollSmoother (и gsap.quickTo) догоняет настоящую прокрутку.
// time — секунды, при вызовах только растёт. ease — функция p -> доля пути (p от 0 до 1).
// В начале значение 0 и оно никуда не едет.
// to(target, time): в момент time начать новый переход ОТ текущего значения at(time) К target
//   длительностью duration (старый переход забывается).
// at(time): значение в момент time. После конца перехода — ровно target.
export function createSmoother(duration, ease) {
  return {
    to(target, time) {},
    at(time) { return 0; },
  };
}
`,
  solution: `
export function createSmoother(duration, ease) {
  let from = 0;
  let target = 0;
  let start = 0;

  const at = (time) => {
    const p = Math.min(1, (time - start) / duration);
    return p >= 1 ? target : from + (target - from) * ease(p);
  };

  return {
    to(next, time) {
      from = at(time);
      target = next;
      start = time;
    },
    at,
  };
}
`,
  tests: `
const G = require('gsap').default;
const linear = (p) => p;
const expoOut = G.parseEase('expo.out');

it('без переходов значение 0', () => {
  const s = createSmoother(1, linear);
  expect(s.at(0)).toBe(0);
  expect(s.at(5)).toBe(0);
});

it('один переход, линейно', () => {
  const s = createSmoother(2, linear);
  s.to(1000, 1);
  expect(s.at(1)).toBeCloseTo(0, 6);
  expect(s.at(1.5)).toBeCloseTo(250, 6);
  expect(s.at(2)).toBeCloseTo(500, 6);
  expect(s.at(3)).toBe(1000);
  expect(s.at(10)).toBe(1000);
});

it('новый target посреди пути: старт с текущего значения, длительность заново', () => {
  const s = createSmoother(1, linear);
  s.to(1000, 0);
  expect(s.at(0.4)).toBeCloseTo(400, 6);
  s.to(0, 0.4);
  expect(s.at(0.4)).toBeCloseTo(400, 6);
  expect(s.at(0.9)).toBeCloseTo(200, 6);
  expect(s.at(1.4)).toBeCloseTo(0, 6);
  expect(s.at(1.5)).toBe(0);
});

it('пример из урока: expo.out, рывок на 1000 px за smooth = 1', () => {
  const s = createSmoother(1, expoOut);
  s.to(1000, 0);
  expect(s.at(0.1)).toBeCloseTo(496.86, 1);
  expect(s.at(0.3)).toBeCloseTo(877.21, 1);
  s.to(2000, 0.3);
  expect(s.at(0.4)).toBeCloseTo(877.21 + (2000 - 877.21) * 0.49686, 1);
});

it('сверка с настоящим GSAP (resetTo, как в ScrollSmoother): 60 случайных прокруток', () => {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 60; run++) {
    const duration = [0.3, 0.8, 1, 1.7][run % 4];
    const obj = { y: 0 };
    const tl = G.timeline({ paused: true, smoothChildTiming: true });
    const tween = G.to(obj, { y: 0, duration, ease: 'expo.out' });
    tl.add(tween, 0);
    tl.set({}, {}, 1000); // длинный таймлайн: время не упрётся в его конец
    const s = createSmoother(duration, expoOut);
    let time = 0;
    for (let step = 0; step < 12; step++) {
      time += rnd() * 0.6;
      tl.time(time);
      expect(s.at(time)).toBeCloseTo(obj.y, 2);
      const target = Math.round(rnd() * 4000 - 1000);
      tween.resetTo('y', target);
      s.to(target, time);
      const probe = time + rnd() * 0.4;
      tl.time(probe);
      expect(s.at(probe)).toBeCloseTo(obj.y, 2);
    }
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранить', text: 'Текущий переход описывают три числа: откуда (`from`), куда (`target`) и когда начался (`start`). Длительность и кривая — общие.' },
      { title: 'Значение в момент времени', text: 'Доля времени `p = (time − start) / duration`, не больше 1. Значение — интерполяция с кривой: `from + (target − from) · ease(p)`. После конца возвращаем ровно `target`.', code: `const p = Math.min(1, (time - start) / duration);
return p >= 1 ? target : from + (target - from) * ease(p);` },
      { title: 'Новая цель', text: 'Главное: новый переход начинается **с того места, где значение сейчас**, а не с прежней цели. Поэтому сначала считаем `at(time)` и только потом меняем `start` и `target`. Так работает `tween.resetTo` в GSAP, на нём построены ScrollSmoother и `gsap.quickTo`.', code: `from = at(time);
target = next;
start = time;` },
      { title: 'Числа', text: 'expo.out, smooth = 1, рывок на 1000 px. Через 0.1 с — 496.86 (половина пути), через 0.3 с — 877.21. Новая цель 2000 в момент 0.3: ещё через 0.1 с значение 877.21 + 1122.79 · 0.49686 ≈ 1435.1.' },
    ],
    mistakes: [
      'Начинать новый переход с прежней цели (`from = target`): значение прыгает, вся плавность пропадает.',
      'Не сбрасывать `start` при новой цели: новый переход «доигрывает» оставшееся время старого и приезжает слишком быстро.',
      'Возвращать `from + (target − from) · ease(p)` без зажима `p`: после конца перехода кривые вроде `back` или `elastic` продолжат считаться за пределами [0, 1].',
    ],
  },
  hints: [
    'Храните `from`, `target` и `start` в переменных замыкания.',
    'В `to` сначала вызовите `at(time)`, чтобы узнать, откуда начинать.',
    'Доля времени зажимается: `Math.min(1, (time − start) / duration)`.',
  ],
});

export const pagerBug = exercise({
  id: 'gsap-scroll-pager-bug',
  title: 'Пейджер на Observer: пальцем листается наоборот',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';

gsap.registerPlugin(Observer);

// createPager(target, count, onChange) -> Observer
// Листает секции 0..count-1 колесом и пальцем (или мышью) над target. onChange(index) — при каждой смене секции.
// «Дальше» (index + 1): колесо вниз ИЛИ палец вверх — как листают ленту в телефоне.
// «Назад» (index - 1): колесо вверх ИЛИ палец вниз.
// На краях index не выходит за 0..count-1, onChange не вызывается.
// Движение меньше 10 px (накопленное) не листает.
// Жалоба: колесом листается правильно, а пальцем — наоборот.
export function createPager(target, count, onChange) {
  let index = 0;
  const go = (step) => {
    const next = Math.min(count - 1, Math.max(0, index + step));
    if (next !== index) {
      index = next;
      onChange(index);
    }
  };
  return Observer.create({
    target,
    type: 'wheel,touch,pointer',
    tolerance: 10,
    onDown: () => go(1),
    onUp: () => go(-1),
  });
}
`,
  solution: `
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';

gsap.registerPlugin(Observer);

export function createPager(target, count, onChange) {
  let index = 0;
  const go = (step) => {
    const next = Math.min(count - 1, Math.max(0, index + step));
    if (next !== index) {
      index = next;
      onChange(index);
    }
  };
  return Observer.create({
    target,
    type: 'wheel,touch,pointer',
    tolerance: 10,
    wheelSpeed: -1,
    onUp: () => go(1),
    onDown: () => go(-1),
  });
}
`,
  tests: FRAMES + `
const setup = (fn) => withFrames((frame) => {
  const el = makeEl();
  const seen = [];
  const obs = createPager(el, 3, (i) => seen.push(i));
  try { fn(el, frame, seen); } finally { obs.kill(); }
});

it('колесо вниз — дальше, вверх — назад', () => setup((el, frame, seen) => {
  wheelEv(el, 40); frame();
  wheelEv(el, 40); frame();
  wheelEv(el, -40); frame();
  expect(seen).toEqual([1, 2, 1]);
}));

it('палец вверх — дальше', () => setup((el, frame, seen) => {
  touchEv(el, 'touchstart', 300);
  touchEv(el, 'touchmove', 240); frame();
  touchEv(el, 'touchend', 240);
  expect(seen).toEqual([1]);
}));

it('палец вниз — назад', () => setup((el, frame, seen) => {
  wheelEv(el, 40); frame();
  touchEv(el, 'touchstart', 200);
  touchEv(el, 'touchmove', 260); frame();
  touchEv(el, 'touchend', 260);
  expect(seen).toEqual([1, 0]);
}));

it('мелкие движения копятся, листает только с 10 px', () => setup((el, frame, seen) => {
  wheelEv(el, 4); frame();
  wheelEv(el, 4); frame();
  expect(seen).toEqual([]);
  wheelEv(el, 4); frame();
  expect(seen).toEqual([1]);
}));

it('на краях index не выходит за пределы', () => setup((el, frame, seen) => {
  wheelEv(el, -40); frame();
  expect(seen).toEqual([]);
  for (let i = 0; i < 5; i++) { wheelEv(el, 40); frame(); }
  expect(seen).toEqual([1, 2]);
}));
`,
  walkthrough: {
    steps: [
      { title: 'Что считает Observer', text: 'Колесо: `deltaY` из события — куда поехала бы страница. Вниз — плюс. Касание: `новый y − старый y` — куда сдвинулся палец. Палец вверх (300 → 240) — минус 60.' },
      { title: 'Почему колесо работает, а палец нет', text: 'Обработчик `onDown` (плюс) сейчас листает дальше. Колесо вниз даёт плюс — верно. Палец вверх даёт минус — вызывается `onUp`, и пейджер листает назад.' },
      { title: 'Привести к одному смыслу', text: '`wheelSpeed: -1` умножает дельты колеса на −1: колесо вниз тоже даёт минус. Теперь «дальше» у обоих — минус, то есть `onUp`.', code: `wheelSpeed: -1,
onUp: () => go(1),
onDown: () => go(-1),` },
      { title: 'Проверка', text: 'Колесо вниз 40 → −40 → `onUp` → дальше. Палец вверх −60 → `onUp` → дальше. Колесо вверх −40 → +40 → `onDown` → назад. Палец вниз +60 → `onDown` → назад.' },
    ],
    mistakes: [
      'Поменять местами только `onUp` и `onDown`: палец заработает, но сломается колесо.',
      'Разбирать тип события внутри обработчика (`self.event.type`): работает, но это ручная копия того, что делает `wheelSpeed: -1`.',
      'Решить, что Observer «перепутал» направление: знак у касания — движение пальца, а не страницы, так задумано.',
    ],
  },
  hints: [
    'Какой знак у `deltaY` при колесе вниз и при пальце вверх?',
    'У Observer есть настройка, которая умножает дельты колеса на число.',
    '`wheelSpeed: -1`, а затем поменять местами, что делают `onUp` и `onDown`.',
  ],
});

export const observerModelEx = exercise({
  id: 'gsap-scroll-observer-model',
  title: '🔧 Мини-Observer: колесо, палец, порог',
  level: 'S',
  env: 'react',
  starter: `
// createObserver(options) -> { wheel(deltaY, deltaMode), touchStart(y), touchMove(y), touchEnd(), frame() }
// options: { tolerance = 0, wheelSpeed = 1, lineHeight = 22, pageHeight = 800, onUp, onDown, onChangeY }
//
// Два накопителя по вертикали: «колесо» и «касание», в начале 0.
// wheel(deltaY, deltaMode = 0): к «колесу» прибавить deltaY * множитель * wheelSpeed,
//   множитель: deltaMode 0 (пиксели) -> 1, 1 (строки) -> lineHeight, 2 (страницы) -> pageHeight.
// touchStart(y): запомнить y пальца.
// touchMove(y): к «касанию» прибавить (y - прежний y), запомнить новый y.
// frame(): раз в кадр. d — то из двух накопителей, у которого модуль больше (при равных модулях — большее число).
//   Если |d| >= tolerance (а при tolerance = 0 — если d не 0):
//     observer.deltaY = d; затем onDown(observer), если d > 0, или onUp(observer), если d < 0;
//     затем onChangeY(observer); оба накопителя обнуляются.
//   Иначе накопители не трогаются: мелкие движения копятся до следующего кадра.
// touchEnd(): если после последнего frame() был touchMove — сразу сделать то же, что frame().
// Колбэки необязательны. observer — возвращаемый объект (у него есть поле deltaY).
export function createObserver(options = {}) {
  return { deltaY: 0, wheel() {}, touchStart() {}, touchMove() {}, touchEnd() {}, frame() {} };
}
`,
  solution: `
export function createObserver(options = {}) {
  const { tolerance = 0, wheelSpeed = 1, lineHeight = 22, pageHeight = 800, onUp, onDown, onChangeY } = options;
  const limit = tolerance || 1e-9;
  let wheelSum = 0;
  let touchSum = 0;
  let lastY = 0;
  let moved = false;

  const self = {
    deltaY: 0,
    wheel(deltaY, deltaMode = 0) {
      const k = deltaMode === 1 ? lineHeight : deltaMode === 2 ? pageHeight : 1;
      wheelSum += deltaY * k * wheelSpeed;
    },
    touchStart(y) {
      lastY = y;
    },
    touchMove(y) {
      touchSum += y - lastY;
      lastY = y;
      moved = true;
    },
    touchEnd() {
      if (moved) self.frame();
    },
    frame() {
      moved = false;
      const max = Math.max(wheelSum, touchSum);
      const min = Math.min(wheelSum, touchSum);
      const d = Math.abs(max) >= Math.abs(min) ? max : min;
      if (Math.abs(d) < limit) return;
      self.deltaY = d;
      if (d > 0 && onDown) onDown(self);
      if (d < 0 && onUp) onUp(self);
      if (onChangeY) onChangeY(self);
      wheelSum = 0;
      touchSum = 0;
    },
  };
  return self;
}
`,
  tests: FRAMES + `
const G = require('gsap').default;
const { Observer: RealObserver } = require('gsap/Observer');
G.registerPlugin(RealObserver);
const recorder = () => {
  const log = [];
  const rec = (name) => (self) => log.push(name + ' ' + (+self.deltaY.toFixed(6)));
  return { log, handlers: { onUp: rec('up'), onDown: rec('down'), onChangeY: rec('change') } };
};

it('колесо: порог и накопление между кадрами', () => {
  const r = recorder();
  const o = createObserver({ tolerance: 10, ...r.handlers });
  o.wheel(4); o.frame();
  o.wheel(3); o.frame();
  expect(r.log).toEqual([]);
  o.wheel(4); o.frame();
  expect(r.log).toEqual(['down 11', 'change 11']);
  o.wheel(-30); o.frame();
  expect(r.log).toEqual(['down 11', 'change 11', 'up -30', 'change -30']);
});

it('deltaMode и wheelSpeed', () => {
  const r = recorder();
  const o = createObserver({ lineHeight: 20, pageHeight: 600, wheelSpeed: -1, ...r.handlers });
  o.wheel(3, 1); o.frame();
  o.wheel(-1, 2); o.frame();
  o.wheel(5); o.frame();
  expect(r.log).toEqual(['up -60', 'change -60', 'down 600', 'change 600', 'up -5', 'change -5']);
});

it('палец: дельта — движение пальца; touchEnd досчитывает', () => {
  const r = recorder();
  const o = createObserver({ tolerance: 10, ...r.handlers });
  o.touchStart(100);
  o.touchMove(95); o.frame();
  expect(r.log).toEqual([]);
  o.touchMove(80);
  o.touchEnd();
  expect(r.log).toEqual(['up -20', 'change -20']);
});

it('колесо и палец в одном кадре: берётся больший по модулю, обнуляются оба', () => {
  const r = recorder();
  const o = createObserver({ tolerance: 5, ...r.handlers });
  o.wheel(7);
  o.touchStart(0); o.touchMove(-20);
  o.frame();
  expect(r.log).toEqual(['up -20', 'change -20']);
  o.wheel(4); o.frame();
  expect(r.log.length).toBe(2);
  o.wheel(-3); o.touchMove(-17); o.wheel(6); o.frame();
  expect(r.log.slice(2)).toEqual(['down 7', 'change 7']);
  o.wheel(6); o.touchMove(-23); o.frame();
  expect(r.log.slice(4)).toEqual(['down 6', 'change 6']);
});

it('tolerance 0: любое ненулевое движение; observer.deltaY', () => {
  const r = recorder();
  const o = createObserver(r.handlers);
  o.frame();
  expect(r.log).toEqual([]);
  o.wheel(0.5); o.frame();
  expect(r.log).toEqual(['down 0.5', 'change 0.5']);
  expect(o.deltaY).toBe(0.5);
});

it('колбэки необязательны', () => {
  const o = createObserver({});
  expect(() => { o.wheel(10); o.frame(); o.touchStart(0); o.touchMove(30); o.touchEnd(); }).not.toThrow();
  expect(o.deltaY).toBe(30);
});

it('сверка с настоящим Observer: 80 случайных сценариев', () => withFrames((frame) => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let run = 0; run < 80; run++) {
    const opts = { tolerance: [0, 5, 10, 40][run % 4], wheelSpeed: [1, -1, 0.5][run % 3], lineHeight: 20 };
    const real = recorder();
    const mine = recorder();
    const el = makeEl();
    const obs = RealObserver.create({ target: el, type: 'wheel,touch,pointer', ...opts, ...real.handlers });
    const model = createObserver({ ...opts, pageHeight: window.innerHeight, ...mine.handlers });
    let y = 400;
    let pressed = false;
    for (let step = 0; step < 25; step++) {
      const r = rnd();
      if (r < 0.35) {
        const mode = rnd() < 0.8 ? 0 : rnd() < 0.7 ? 1 : 2;
        const dy = Math.round((rnd() - 0.5) * (mode === 0 ? 60 : 6));
        wheelEv(el, dy, mode); model.wheel(dy, mode);
      } else if (r < 0.45 && !pressed) {
        pressed = true; touchEv(el, 'touchstart', y); model.touchStart(y);
      } else if (r < 0.7 && pressed) {
        y += Math.round((rnd() - 0.5) * 40) || 3;
        touchEv(el, 'touchmove', y); model.touchMove(y);
      } else if (r < 0.78 && pressed) {
        pressed = false; touchEv(el, 'touchend', y); model.touchEnd();
      } else {
        frame(); model.frame();
      }
      real.log.push('|'); mine.log.push('|');
    }
    frame(); model.frame();
    obs.kill();
    expect(mine.log).toEqual(real.log);
  }
}));
`,
  walkthrough: {
    steps: [
      { title: 'Почему накопители и кадры', text: 'Тачпад шлёт десятки событий `wheel` в секунду по 1–3 px. Если реагировать на каждое, порог в 10 px никогда не сработает, а обработчики будут вызываться чаще, чем браузер рисует. Поэтому Observer копит дельты и проверяет их раз в кадр.' },
      { title: 'Колесо', text: '`deltaMode` говорит, в чём измерено `deltaY`: 0 — пиксели, 1 — строки (Firefox на некоторых мышах), 2 — страницы. Переводим в пиксели и умножаем на `wheelSpeed`.', code: `const k = deltaMode === 1 ? lineHeight : deltaMode === 2 ? pageHeight : 1;
wheelSum += deltaY * k * wheelSpeed;` },
      { title: 'Палец', text: 'Копим разницу между соседними положениями пальца. `touchEnd` досчитывает сразу, если палец двигался после последнего кадра: иначе последнее движение потерялось бы.' },
      { title: 'Кадр', text: 'Выбираем источник с самым большим по модулю значением: так быстрый свайп побеждает случайную прокрутку колесом. Сравниваем модуль с порогом, вызываем колбэки и обнуляем оба накопителя.', code: `const max = Math.max(wheelSum, touchSum);
const min = Math.min(wheelSum, touchSum);
const d = Math.abs(max) >= Math.abs(min) ? max : min;` },
      { title: 'Порог 0', text: 'При `tolerance = 0` подойдёт любое ненулевое движение. Удобно заменить 0 на очень маленькое число (так делает GSAP: `1e-9`, то есть 0.000000001) — тогда условие одно: `|d| >= порог`.' },
    ],
    mistakes: [
      'Обнулять накопители каждый кадр, даже если порог не пройден: медленный жест тачпада по 3 px на кадр никогда не наберёт 10.',
      'Складывать колесо и палец вместо выбора большего: при одновременном движении дельты гасят друг друга.',
      'Обнулять только тот накопитель, который победил: остаток второго сработает в следующем кадре вторым, лишним вызовом.',
      'Сравнивать `d > tolerance` вместо `>=`: движение ровно на порог не сработает.',
    ],
  },
  hints: [
    'Нужны две переменные-суммы, прежний y пальца и флаг «палец двигался после кадра».',
    'Число с наибольшим модулем: `Math.abs(max) >= Math.abs(min) ? max : min`, где `max` и `min` — из двух сумм.',
    'Порядок колбэков: сначала `onDown` или `onUp`, потом `onChangeY`; накопители обнуляются после.',
  ],
});

export const smoothDemo = playground({
  id: 'gsap-scroll-smooth-demo',
  env: 'react',
  title: 'Как устроен ScrollSmoother: мини-версия на gsap.quickTo',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const VIEW = 320; // высота «экрана»

// Сдвиг параллакса — формула data-speed из урока
function parallaxY(speed, top, height, scroll) {
  const start = top - VIEW;
  const end = top + height;
  const progress = Math.min(1, Math.max(0, (scroll - start) / (end - start)));
  return (end - start) * (1 - speed) * (progress - 0.5);
}

const BLOCKS = [
  { text: 'Обычный блок', speed: 1, color: '#dde3ea' },
  { text: 'speed 0.6 — медленнее', speed: 0.6, color: '#a3c4f3' },
  { text: 'Обычный блок', speed: 1, color: '#dde3ea' },
  { text: 'speed 1.4 — быстрее', speed: 1.4, color: '#f3c4a3' },
  { text: 'speed 0.8', speed: 0.8, color: '#a3f3c4' },
  { text: 'Обычный блок', speed: 1, color: '#dde3ea' },
  { text: 'Конец', speed: 1, color: '#dde3ea' },
];

export default function App() {
  const root = useRef(null);
  const info = useRef(null);
  const [smooth, setSmooth] = useState(1);
  const [lag, setLag] = useState(0);

  useLayoutEffect(() => {
    const scroller = root.current.querySelector('.scroller');
    const content = root.current.querySelector('.content');
    root.current.querySelector('.spacer').style.height = content.offsetHeight + 'px';

    const ctx = gsap.context(() => {
      // 0. При пересоздании (кнопки smooth/lag) revert вернул y в 0, а прокрутка осталась где была.
      //    Сразу ставим содержимое на место — иначе оно прыгнет к началу до следующего движения колеса.
      gsap.set(content, { y: -scroller.scrollTop });
      // 1. Содержимое догоняет настоящую прокрутку: тот же resetTo с expo, что в ScrollSmoother
      const toY = gsap.quickTo(content, 'y', { duration: smooth || 0.001, ease: 'expo' });
      // 2. У каждого блока с эффектом — свой догоняющий сдвиг (lag)
      const fx = Array.from(content.querySelectorAll('[data-speed]')).map((el, i) => {
        const f = { el, speed: parseFloat(el.dataset.speed), top: el.offsetTop, height: el.offsetHeight };
        f.last = Math.round(parallaxY(f.speed, f.top, f.height, scroller.scrollTop));
        gsap.set(el, { y: f.last }); // тоже сразу на место
        f.toY = gsap.quickTo(el, 'y', { duration: lag ? lag * (1 + (i % 3)) : 0.001, ease: 'expo' });
        return f;
      });

      const onScroll = () => toY(-scroller.scrollTop);
      scroller.addEventListener('scroll', onScroll);

      const tick = () => {
        const shown = -gsap.getProperty(content, 'y');
        fx.forEach((f) => {
          const y = Math.round(parallaxY(f.speed, f.top, f.height, shown));
          if (y !== f.last) { f.last = y; f.toY(y); }
        });
        info.current.textContent =
          'прокрутка: ' + Math.round(scroller.scrollTop) + ' px · показано: ' + Math.round(shown) +
          ' px · отставание: ' + Math.round(scroller.scrollTop - shown) + ' px';
      };
      gsap.ticker.add(tick);
      tick();

      return () => {
        scroller.removeEventListener('scroll', onScroll);
        gsap.ticker.remove(tick);
      };
    }, root);
    return () => ctx.revert();
  }, [smooth, lag]);

  const btn = (active) => ({ marginRight: 6, fontWeight: active ? 700 : 400 });

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', fontSize: 14 }}>
      <div style={{ marginBottom: 8 }}>
        smooth:{' '}
        {[0, 0.5, 1, 2].map((v) => (
          <button key={v} style={btn(smooth === v)} onClick={() => setSmooth(v)}>{v === 0 ? 'выкл' : v + ' с'}</button>
        ))}
        {' '}lag:{' '}
        {[0, 0.15].map((v) => (
          <button key={v} style={btn(lag === v)} onClick={() => setLag(v)}>{v === 0 ? 'выкл' : 'вкл'}</button>
        ))}
      </div>
      <div ref={info} style={{ fontVariantNumeric: 'tabular-nums', marginBottom: 6 }} />
      <div style={{ position: 'relative', height: VIEW, overflow: 'hidden', border: '1px solid #999', borderRadius: 6 }}>
        <div className="content" style={{ position: 'absolute', left: 0, right: 0, top: 0, padding: 16 }}>
          {BLOCKS.map((b, i) => (
            <div key={i} data-speed={b.speed} style={{ height: 120, margin: '0 0 40px', background: b.color, color: '#222', borderRadius: 8, display: 'grid', placeItems: 'center' }}>
              {b.text}
            </div>
          ))}
        </div>
        {/* Прозрачный слой с настоящей прокруткой поверх: колесо, тачпад и полоса прокрутки работают как обычно */}
        <div className="scroller" style={{ position: 'absolute', inset: 0, overflowY: 'auto' }}>
          <div className="spacer" />
        </div>
      </div>
    </div>
  );
}
`,
});

export const pagerDemo = playground({
  id: 'gsap-scroll-pager-demo',
  env: 'react',
  title: 'Observer: секции листаются колесом, пальцем и мышью',
  code: `
import { useRef, useState } from 'react';
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';
import { useGSAP } from '@gsap/react';

gsap.registerPlugin(Observer, useGSAP);

const SECTIONS = ['Первая', 'Вторая', 'Третья', 'Четвёртая'];
const COLORS = ['#a3c4f3', '#a3f3c4', '#f3c4a3', '#e3a3f3'];

export default function App() {
  const root = useRef(null);
  const log = useRef(null);
  const [index, setIndex] = useState(0);

  useGSAP(() => {
    let current = 0;
    let busy = false; // пока секция едет, новые жесты игнорируются: один жест — одна секция

    const write = (name, self) => {
      log.current.textContent = name + ', deltaY = ' + Math.round(self.deltaY) + ' (' + self.event.type + ')';
    };
    const go = (step) => {
      const next = gsap.utils.clamp(0, SECTIONS.length - 1, current + step);
      if (busy || next === current) return;
      current = next;
      busy = true;
      setIndex(next);
      gsap.to('.strip', {
        yPercent: (-100 / SECTIONS.length) * next,
        duration: 0.6,
        ease: 'power2.inOut',
        onComplete: () => { busy = false; },
      });
    };

    // Observer создан внутри useGSAP: он попадает в контекст и снимается при размонтировании
    Observer.create({
      target: root.current.querySelector('.pager'),
      type: 'wheel,touch,pointer',
      wheelSpeed: -1,      // колесо ведёт себя как палец: вниз = «тянем вверх» = дальше
      tolerance: 10,
      preventDefault: true, // страница вокруг не прокручивается, пока курсор над блоком
      onUp: (self) => { write('onUp → дальше', self); go(1); },
      onDown: (self) => { write('onDown → назад', self); go(-1); },
    });
  }, { scope: root });

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', fontSize: 14 }}>
      <p style={{ margin: '0 0 6px' }}>Крутите колесо, тяните мышью или пальцем внутри рамки. Секция: {index + 1} из {SECTIONS.length}</p>
      <div ref={log} style={{ minHeight: 20, marginBottom: 6, fontVariantNumeric: 'tabular-nums' }}>—</div>
      <div className="pager" style={{ height: 240, overflow: 'hidden', border: '1px solid #999', borderRadius: 6, touchAction: 'none', userSelect: 'none' }}>
        <div className="strip" style={{ height: SECTIONS.length * 100 + '%' }}>
          {SECTIONS.map((s, i) => (
            <section key={s} style={{ height: 100 / SECTIONS.length + '%', background: COLORS[i], color: '#222', display: 'grid', placeItems: 'center', fontSize: 24 }}>
              {s}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
`,
});
