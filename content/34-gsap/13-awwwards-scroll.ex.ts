import { exercise, playground, quiz } from '../../src/data/types';

// Общий код тестов: подставная раскладка для настоящего ScrollTrigger (образец и объяснение — LAB в 05-scrolltrigger.ex.ts).
// Тестовая среда не умеет верстать, поэтому прокручиваемому блоку подставлены размеры, а `scrollTop` — число в переменной.
// Здесь добавлен `offsetHeight`: без него «end: "max"» (самая нижняя прокрутка) считается от высоты страницы, а не от
// «высота страницы − высота экрана».
const LAB = String.raw`
const lab = (layout, pageHeight = 4000) => {
  const scroller = document.createElement('div');
  const trigger = document.createElement('div');
  scroller.append(trigger);
  document.body.append(scroller);
  let top = 0;
  const rect = (t, h, w) => ({ top: t, bottom: t + h, left: 0, right: w, width: w, height: h, x: 0, y: t, toJSON() {} });
  Object.defineProperty(scroller, 'clientHeight', { value: layout.viewport, configurable: true });
  Object.defineProperty(scroller, 'offsetHeight', { value: layout.viewport, configurable: true });
  Object.defineProperty(scroller, 'scrollHeight', { value: pageHeight, configurable: true });
  Object.defineProperty(scroller, 'scrollTop', { get: () => top, set: (v) => { top = v; }, configurable: true });
  scroller.getBoundingClientRect = () => rect(0, layout.viewport, 300);
  trigger.getBoundingClientRect = () => rect(layout.triggerTop - top, layout.triggerHeight, 100);
  return { scroller, trigger, scrollTo(y) { top = y; ScrollTrigger.update(); } };
};
afterEach(() => {
  ScrollTrigger.getAll().forEach((t) => t.kill());
  document.body.innerHTML = '';
});
`;

const HEAD = String.raw`import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
`;

export const scrubSmoothQuiz = quiz({
  id: 'gsap-awwwards-scroll-scrub-quiz',
  level: 'J',
  question:
    'Полоса прогресса чтения сделана с `scrub: true`. На колесе мыши она двигается ступеньками: колесо щёлкнуло, полоса прыгнула. Дизайнер просит «плавнее, с лёгким запаздыванием». Что менять?',
  code: `gsap.to(bar, {
  scaleX: 1,
  ease: 'none',
  scrollTrigger: { start: 0, end: 'max', scrub: true },
});`,
  options: [
    {
      text: 'Заменить `scrub: true` на число, например `scrub: 0.5`: анимация будет догонять прокрутку за полсекунды',
      correct: true,
      explain:
        'При `scrub: true` прогресс анимации в каждый момент равен прогрессу прокрутки: колесо прыгнуло на 100 px, и полоса прыгнула тоже. Число в `scrub` — это **время в секундах, за которое анимация догоняет прокрутку**: внутри ScrollTrigger создаёт ещё один твин, который доводит прогресс до нужного значения за эти секунды. Исходный код ScrollTrigger: `gsap.to(animation, { totalProgress: …, duration: scrub })`.',
    },
    {
      text: 'Убрать `ease: "none"` и оставить `power2.out`: кривая сгладит ступеньки',
      explain: 'Кривая меняет связь «доля пути → значение», но не добавляет запаздывания. При `scrub: true` ступеньки останутся, а середина пути начнёт ехать неравномерно относительно прокрутки.',
    },
    {
      text: 'Добавить `duration: 2` в твин',
      explain: 'При `scrub` длительность твина — просто масштаб времени внутри анимации: она растягивается на всю прокрутку от start до end, и время в секундах на неё не влияет.',
    },
    {
      text: 'Включить `snap: 0.01`, чтобы значения шли мельче',
      explain: '`snap` притягивает прогресс к ближайшей отметке и нужен для «остановок» (слайды, секции). Плавности он не даёт, наоборот, делает движение дискретным.',
    },
  ],
});

export const zoomQuiz = quiz({
  id: 'gsap-awwwards-scroll-zoom-quiz',
  level: 'M',
  question:
    'Зум по скроллу: `gsap.fromTo(scene, { scale: 1 }, { scale: 8, ease: "none", scrollTrigger: { scrub: true, … } })`. Дизайнер жалуется: «в начале картинка летит на меня, а к концу почти застывает». Почему так выглядит и как это считать?',
  options: [
    {
      text: 'Глаз оценивает зум не прибавкой масштаба, а **во сколько раз** картинка выросла. Линейный масштаб в начале растёт в разы за один шаг прокрутки (первая десятая пути: ×1.7), а в конце — на проценты (последняя десятая: ×1.1)',
      correct: true,
      explain:
        'Посчитаем: при линейном масштабе `1 + 7p` на `p = 0.1` масштаб 1.7 (то есть за первые 10 % пути картинка выросла в 1.7 раза), а между `p = 0.9` (7.3) и `p = 1` (8) — всего в 8 / 7.3 ≈ 1.096 раза. Равномерным зум кажется, когда **каждый равный шаг прокрутки умножает масштаб на одно и то же число**: `scale = 8^p`. Это показательная (геометрическая) кривая.',
    },
    {
      text: 'Это баг GSAP: при `scale` надо всегда ставить `ease: "power2.inOut"`',
      explain: 'Кривая `inOut` разгонит начало и замедлит конец ещё сильнее, но причина не в GSAP: линейное изменение масштаба просто не воспринимается как равномерное.',
    },
    {
      text: 'Масштаб нужно заменять на `width` и `height`: они растут линейно и выглядят ровно',
      explain: 'Ширина и высота — те же самые линейные величины, глаз увидит то же самое, а страница ещё и пересчитает раскладку на каждом кадре (`transform` дешевле, см. [33/02](/learn/33-animation-basics/02-performance)).',
    },
    {
      text: 'Проблема в том, что у ScrollTrigger нет данных о высоте: нужен `scrub: 1`',
      explain: 'Число в `scrub` добавляет запаздывание и не меняет форму кривой: перекос «быстро в начале, медленно в конце» останется.',
    },
  ],
});

export const galleryEndQuiz = quiz({
  id: 'gsap-awwwards-scroll-gallery-end-quiz',
  level: 'M',
  question:
    'Горизонтальная галерея: лента из четырёх слайдов шириной 600 px каждый (общая ширина 2400 px) в окне шириной 800 px. Секция закреплена (`pin: true`), лента едет влево по `scrub`. Сколько пикселей вертикальной прокрутки нужно, чтобы показать всю ленту, если мы хотим «один пиксель прокрутки — один пиксель движения»?',
  options: [
    {
      text: '1600: лента должна проехать на (ширину ленты − ширину окна) = 2400 − 800',
      correct: true,
      explain:
        'Лента сдвигается влево, пока её правый край не дойдёт до правого края окна: путь `2400 − 800 = 1600`. `end: "+=1600"`, и `x: -1600`. Если `end` сделать на 2400, последние 800 px прокрутки лента будет уже стоять в конце, а страница «залипнет» на закреплённом экране.',
    },
    {
      text: '2400: на каждый пиксель ленты один пиксель прокрутки',
      explain: 'Лента видна не целиком, а через окно шириной 800. Изначально 800 px ленты уже на экране, поэтому ехать нужно только остаток. Лишние 800 px прокрутки были бы «мёртвыми»: ничего не двигается.',
    },
    {
      text: '800: достаточно одной ширины окна',
      explain: 'Тогда лента проедет лишь на 800 px из нужных 1600: четвёртый слайд так и не покажется целиком.',
    },
    {
      text: '4: по одному пикселю на слайд',
      explain: 'Прокрутка измеряется в пикселях, а не в слайдах. «Слайд» появляется как доля пути; если нужны остановки на слайдах, добавляют `snap`.',
    },
  ],
});

export const progressLine = exercise({
  id: 'gsap-awwwards-scroll-progress-line',
  title: 'Полоса прогресса страницы',
  level: 'J',
  env: 'react',
  starter: `
${HEAD}
// progressLine(bar, scroller) -> твин. Тонкая полоса сверху: растёт от scaleX 0 до 1 слева направо,
// пока страница (прокручиваемый блок scroller) прокручивается от самого верха до самого низа.
//   «самый верх» — прокрутка 0, «самый низ» — 'max' (высота страницы − высота экрана, ScrollTrigger считает сам).
// Полоса привязана к прокрутке (scrub), без кривой (ease 'none'), растёт слева (transformOrigin).
// Сейчас полоса растёт по таймеру: при загрузке доезжает до конца и не зависит от того, где читатель.
export function progressLine(bar, scroller) {
  return gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: 1, ease: 'none' });
}
`,
  solution: `
${HEAD}
export function progressLine(bar, scroller) {
  return gsap.fromTo(
    bar,
    { scaleX: 0, transformOrigin: 'left center' },
    {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: { scroller, start: 0, end: 'max', scrub: true },
    },
  );
}
`,
  tests:
    LAB +
    String.raw`
gsap.defaults({ lazy: false });
// страница 4000 px, экран 400 px: прокрутить можно на 3600
const LAYOUT = () => ({ triggerTop: 0, triggerHeight: 10, viewport: 400 });
const sx = (el) => gsap.getProperty(el, 'scaleX');

it('диапазон ScrollTrigger — от верха страницы до самого низа (0 … 3600)', () => {
  const { trigger, scroller } = lab(LAYOUT(), 4000);
  progressLine(trigger, scroller);
  const all = ScrollTrigger.getAll();
  expect(all).toHaveLength(1);
  expect(all[0].start).toBe(0);
  expect(all[0].end).toBe(3600);
});

it('полоса пустая вверху страницы и растёт слева', () => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT(), 4000);
  progressLine(trigger, scroller);
  scrollTo(0);
  expect(sx(trigger)).toBe(0);
  expect(trigger.style.transformOrigin).toMatch(/^(0%|0px|left)/);
});

it('полоса равна доле прокрутки: на 1800 из 3600 — 0.5, на 900 — 0.25', () => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT(), 4000);
  progressLine(trigger, scroller);
  scrollTo(1800);
  expect(sx(trigger)).toBeCloseTo(0.5, 4);
  scrollTo(900);
  expect(sx(trigger)).toBeCloseTo(0.25, 4);
  scrollTo(2700);
  expect(sx(trigger)).toBeCloseTo(0.75, 4);
});

it('внизу полная, и это не зависит от высоты страницы (другая страница — другой «низ»)', () => {
  const a = lab(LAYOUT(), 4000);
  progressLine(a.trigger, a.scroller);
  a.scrollTo(3600);
  expect(sx(a.trigger)).toBeCloseTo(1, 4);
  ScrollTrigger.getAll().forEach((t) => t.kill());
  document.body.innerHTML = '';
  const b = lab(LAYOUT(), 1400);
  progressLine(b.trigger, b.scroller);
  expect(ScrollTrigger.getAll()[0].end).toBe(1000);
  b.scrollTo(500);
  expect(sx(b.trigger)).toBeCloseTo(0.5, 4);
});

it('при возврате вверх полоса сжимается назад', () => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT(), 4000);
  progressLine(trigger, scroller);
  scrollTo(3600);
  scrollTo(1800);
  expect(sx(trigger)).toBeCloseTo(0.5, 4);
  scrollTo(0);
  expect(sx(trigger)).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно связать', text: 'Полоса — это `scaleX` от 0 до 1. Нужно, чтобы значение `scaleX` в каждый момент равнялось доле прокрученной страницы: на середине страницы — 0.5, внизу — 1. Это тот же `scrub`, что в [34/05](/learn/34-gsap/05-scrolltrigger), только без привязки к конкретному блоку.' },
      { title: 'Диапазон без триггера', text: 'У полосы нет «блока, который входит в экран»: она одна на всю страницу. Поэтому вместо `trigger` и слов вроде `"top 80%"` диапазон задаётся числами: `start: 0` (самый верх) и `end: "max"` (самый низ). `"max"` ScrollTrigger считает сам: высота страницы минус высота экрана, то есть самое большое значение `scrollTop`.', code: `scrollTrigger: { scroller, start: 0, end: 'max', scrub: true }` },
      { title: 'fromTo и начало слева', text: '`fromTo` задаёт оба края явно: так до первой прокрутки полоса уже сжата в ноль, а не мигает полной на секунду. `transformOrigin: "left center"` — точка, от которой идёт масштаб: без неё полоса росла бы от середины.', code: `{ scaleX: 0, transformOrigin: 'left center' }, { scaleX: 1, ease: 'none', … }` },
      { title: 'Кривая none', text: 'При `scrub` кривая искажает связь «прокрутка → значение»: полоса будет обгонять читателя или отставать. Для индикатора нужна прямая линия, `ease: "none"`. Если хочется плавного запаздывания, число ставят в `scrub` (`scrub: 0.3`), а не в кривую.' },
    ],
    mistakes: [
      'Оставить таймер вместо `scrollTrigger`: полоса доезжает до конца сама и не показывает, где читатель.',
      'Написать `end: "bottom bottom"` или `end: "100%"`: это про положение триггера, а не про конец страницы. «Конец страницы» — это `"max"`.',
      'Забыть `transformOrigin: "left center"`: полоса растёт от середины в обе стороны.',
      'Оставить кривую по умолчанию: при `scrub` она искажает связь «прокрутка → значение».',
    ],
  },
  hints: [
    'В `scrollTrigger` нужны `scroller`, `start`, `end` и `scrub`; `trigger` не нужен.',
    '«Самый верх» — число `0`, «самый низ» — строка `"max"`.',
    'Проверка: ScrollTrigger.getAll()[0].end должен быть 3600 (4000 − 400).',
  ],
});

export const parallaxEx = exercise({
  id: 'gsap-awwwards-scroll-parallax',
  title: 'Параллакс: слои разной глубины, один ScrollTrigger',
  level: 'M',
  env: 'react',
  starter: `
${HEAD}
// parallax(section, layers, scroller) -> таймлайн.
//   section — секция; layers — массив { el, depth }. depth: 0 — слой стоит (дальний фон), 1 — самый «близкий».
// Пока секция проезжает экран (start: 'top bottom' — верх секции у низа экрана, end: 'bottom top' — низ секции у верха экрана),
// слой едет по вертикали (свойство y, ease 'none') от +depth · 100 px до −depth · 100 px.
// Ровно посередине пути (секция по центру экрана) все слои стоят на своих местах (y = 0).
// ОДИН ScrollTrigger на всю секцию (не по одному на слой): на таймлайне, с scrub.
// Сейчас слои не привязаны к прокрутке.
export function parallax(section, layers, scroller) {
  const tl = gsap.timeline();
  return tl;
}
`,
  solution: `
${HEAD}
export function parallax(section, layers, scroller) {
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: section, scroller, start: 'top bottom', end: 'bottom top', scrub: true },
  });
  layers.forEach(({ el, depth }) => {
    tl.fromTo(el, { y: depth * 100 }, { y: -depth * 100, duration: 1 }, 0);
  });
  return tl;
}
`,
  tests:
    LAB +
    String.raw`
gsap.defaults({ lazy: false });
// секция в 1000 px от верха страницы, высота 600, экран 400: start = 1000 − 400 = 600, end = 1000 + 600 = 1600
const LAYOUT = () => ({ triggerTop: 1000, triggerHeight: 600, viewport: 400 });
const setup = (depths = [0, 0.5, 1.5]) => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT());
  const layers = depths.map((depth) => {
    const el = document.createElement('div');
    trigger.append(el);
    return { el, depth };
  });
  const tl = parallax(trigger, layers, scroller);
  ScrollTrigger.refresh(); // у ScrollTrigger на таймлайне start и end считаются при первом пересчёте, а не при создании
  return { layers, scrollTo, tl };
};
const ys = (layers) => layers.map((l) => gsap.getProperty(l.el, 'y'));

it('один ScrollTrigger на всю секцию, диапазон 600 … 1600', () => {
  setup();
  const all = ScrollTrigger.getAll();
  expect(all).toHaveLength(1);
  expect(all[0].start).toBe(600);
  expect(all[0].end).toBe(1600);
});

it('в начале пути слой смещён вниз на depth · 100', () => {
  const { layers, scrollTo } = setup();
  scrollTo(600);
  expect(ys(layers)[0]).toBeCloseTo(0, 3);
  expect(ys(layers)[1]).toBeCloseTo(50, 3);
  expect(ys(layers)[2]).toBeCloseTo(150, 3);
});

it('посередине пути (прокрутка 1100) все слои на местах', () => {
  const { layers, scrollTo } = setup();
  scrollTo(1100);
  ys(layers).forEach((y) => expect(y).toBeCloseTo(0, 3));
});

it('в конце пути слой смещён вверх на depth · 100, а на четверти пути — на половину пути', () => {
  const { layers, scrollTo } = setup();
  scrollTo(1600);
  expect(ys(layers)[1]).toBeCloseTo(-50, 3);
  expect(ys(layers)[2]).toBeCloseTo(-150, 3);
  scrollTo(850);
  expect(ys(layers)[1]).toBeCloseTo(25, 3);
  expect(ys(layers)[2]).toBeCloseTo(75, 3);
});

it('дальний слой (depth 0) стоит всегда; отрицательная глубина едет в обратную сторону', () => {
  const { layers, scrollTo } = setup([0, -1]);
  for (const s of [0, 600, 900, 1100, 1600, 3000]) {
    scrollTo(s);
    expect(Math.abs(ys(layers)[0])).toBeCloseTo(0, 3);
  }
  scrollTo(600);
  expect(ys(layers)[1]).toBeCloseTo(-100, 3);
  scrollTo(1600);
  expect(ys(layers)[1]).toBeCloseTo(100, 3);
});

it('перемотка назад возвращает слои: прогресс = прокрутка', () => {
  const { layers, scrollTo } = setup();
  scrollTo(1600);
  scrollTo(700);
  expect(ys(layers)[2]).toBeCloseTo(150 - 300 * 0.1, 3);
  scrollTo(0);
  expect(ys(layers)[2]).toBeCloseTo(150, 3);
});

it('возвращается таймлайн', () => {
  const { tl } = setup();
  expect(typeof tl.progress).toBe('function');
  expect(typeof tl.fromTo).toBe('function');
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое параллакс в числах', text: 'Параллакс — это когда слои на разной «глубине» едут с разной скоростью: дальний почти стоит, ближний убегает. В коде это обычный `y`: у каждого слоя своя амплитуда. Мы берём `depth · 100` px: слой с `depth: 1.5` едет на 150 px в каждую сторону, слой с `depth: 0` — вообще не едет.' },
      { title: 'Почему от +, а не от нуля', text: 'Если двигать от 0 до −100, то в момент, когда секция стоит по центру экрана, слой уже сдвинут, и композиция выглядит «сбитой». Симметричный путь `+d·100 → −d·100` делает так, что посередине все слои на своих местах: то, что нарисовал дизайнер, видно именно в центре экрана.', code: `tl.fromTo(el, { y: depth * 100 }, { y: -depth * 100, duration: 1 }, 0);` },
      { title: 'Один таймлайн — один ScrollTrigger', text: 'Каждый ScrollTrigger на каждый скролл пересчитывает свой прогресс. Двадцать слоёв — двадцать пересчётов, а нужен один: он двигает **один таймлайн**, в котором все слои стартуют в нулевую секунду (позиция `0`) и длятся одинаково (`duration: 1`). Прогресс таймлайна один, а каждый слой берёт из него свою долю пути.', code: `gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: section, scroller, start: 'top bottom', end: 'bottom top', scrub: true } })` },
      { title: 'start и end: «пока секция проезжает экран»', text: '`start: "top bottom"` — верх секции у нижнего края экрана (секция только показалась), `end: "bottom top"` — низ секции у верхнего края экрана (секция ушла). Это самый длинный отрезок, на котором секция видна; для секции 600 px и экрана 400 px он 1000 px (400 + 600), как в тесте: от 600 до 1600.' },
    ],
    mistakes: [
      'Один `ScrollTrigger` на каждый слой: работает, но на странице с десятками слоёв прокрутка начинает «тормозить».',
      'Положить слои в таймлайн один за другим (позиция по умолчанию «после предыдущего»): слои поедут по очереди, а не вместе. Нужна позиция `0`.',
      'Поставить кривую по умолчанию: при `scrub` она искажает связь «прокрутка → смещение».',
      'Двигать слои через `top` или `margin-top`: они пересчитывают вёрстку на каждом кадре. `y` — это `transform`, он дешевле.',
    ],
  },
  hints: [
    'Нужен таймлайн с `scrollTrigger` и по одному `fromTo` на слой, все в позиции `0`.',
    '`defaults: { ease: "none" }` в таймлайне избавит от повторов.',
    'Проверка: ScrollTrigger.getAll()[0].start должен быть 600, end — 1600; на прокрутке 1100 все `y` равны 0.',
  ],
});

export const zoomCurve = exercise({
  id: 'gsap-awwwards-scroll-zoom',
  title: 'Зум по скроллу: равномерный на глаз',
  level: 'M',
  env: 'react',
  starter: `
${HEAD}
// zoomOnScroll(el, scroller, from, to) -> твин. Сцена el приближается от масштаба from до масштаба to, пока читатель
// прокручивает 1000 px: start 'top top' (верх сцены дошёл до верха экрана), end '+=1000', сцена закреплена (pin), scrub.
// Зум равномерный на глаз: каждый равный шаг прокрутки умножает масштаб на одно и то же число, то есть
//   scale(p) = from · (to / from)^p, где p — доля пройденной прокрутки от 0 до 1.
// Через настоящий GSAP это делается кривой easing: ease = (p) => доля пути между from и to, при которой масштаб равен формуле.
// Если from равно to, масштаб просто стоит на месте (никакого деления на ноль).
export function zoomOnScroll(el, scroller, from, to) {
  return gsap.fromTo(el, { scale: from }, {
    scale: to,
    ease: 'none',
    scrollTrigger: { trigger: el, scroller, start: 'top top', end: '+=1000', pin: true, scrub: true },
  });
}
`,
  solution: `
${HEAD}
export function zoomOnScroll(el, scroller, from, to) {
  const ratio = to / from;
  // масштаб от 0 до 1 по кривой: from + (to - from) · ease(p) = from · ratio^p  =>  ease(p) = (ratio^p - 1) / (ratio - 1)
  const ease = ratio === 1 ? (p) => p : (p) => (Math.pow(ratio, p) - 1) / (ratio - 1);
  return gsap.fromTo(el, { scale: from }, {
    scale: to,
    ease,
    scrollTrigger: { trigger: el, scroller, start: 'top top', end: '+=1000', pin: true, scrub: true },
  });
}
`,
  tests:
    LAB +
    String.raw`
gsap.defaults({ lazy: false });
// сцена в 1000 px от верха страницы, высота 400, экран 400: start = 1000, end = 2000
const LAYOUT = () => ({ triggerTop: 1000, triggerHeight: 400, viewport: 400 });
const scale = (el) => gsap.getProperty(el, 'scale');
const run = (from, to) => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT());
  zoomOnScroll(trigger, scroller, from, to);
  return { trigger, scrollTo };
};

it('ScrollTrigger: диапазон 1000 … 2000, сцена закреплена', () => {
  run(1, 8);
  const all = ScrollTrigger.getAll();
  expect(all).toHaveLength(1);
  expect(all[0].start).toBe(1000);
  expect(all[0].end).toBe(2000);
  expect(all[0].pin).toBeTruthy();
});

it('на краях пути масштаб from и to', () => {
  const { trigger, scrollTo } = run(1, 8);
  scrollTo(1000);
  expect(scale(trigger)).toBeCloseTo(1, 4);
  scrollTo(2000);
  expect(scale(trigger)).toBeCloseTo(8, 4);
});

it('на середине масштаб 8^0.5 = 2.8284, а не 4.5 (линейный)', () => {
  const { trigger, scrollTo } = run(1, 8);
  scrollTo(1500);
  expect(scale(trigger)).toBeCloseTo(Math.sqrt(8), 3);
});

it('каждая четверть пути умножает масштаб на одно и то же: 8^0.25 = 1.6818', () => {
  const { trigger, scrollTo } = run(1, 8);
  const seen = [];
  for (const s of [1000, 1250, 1500, 1750, 2000]) {
    scrollTo(s);
    seen.push(scale(trigger));
  }
  for (let i = 1; i < seen.length; i++) expect(seen[i] / seen[i - 1]).toBeCloseTo(Math.pow(8, 0.25), 3);
});

it('любые from и to: сцена отдаляется (from > to) и стартует не с единицы', () => {
  const a = run(0.5, 4);
  a.scrollTo(1250);
  expect(scale(a.trigger)).toBeCloseTo(0.5 * Math.pow(8, 0.25), 3);
  ScrollTrigger.getAll().forEach((t) => t.kill());
  document.body.innerHTML = '';
  const b = run(4, 1);
  b.scrollTo(1500);
  expect(scale(b.trigger)).toBeCloseTo(2, 3);
});

it('from === to: масштаб стоит на месте, без NaN', () => {
  const { trigger, scrollTo } = run(2, 2);
  for (const s of [1000, 1300, 2000]) {
    scrollTo(s);
    expect(scale(trigger)).toBeCloseTo(2, 4);
  }
});

it('перемотка назад возвращает те же значения', () => {
  const { trigger, scrollTo } = run(1, 8);
  scrollTo(2000);
  scrollTo(1500);
  expect(scale(trigger)).toBeCloseTo(Math.sqrt(8), 3);
  scrollTo(0);
  expect(scale(trigger)).toBeCloseTo(1, 4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему линейный зум кажется неровным', text: 'Глаз оценивает зум не тем, **на сколько** вырос масштаб, а тем, **во сколько раз**. Линейный масштаб `1 + 7p` в первой десятой пути вырастает в 1.7 раза, а в последней — в 1.1. Начало «летит», конец «застывает». Равномерным зум кажется, когда каждый шаг прокрутки умножает масштаб на одно и то же число.' },
      { title: 'Формула', text: 'Равный множитель на равные шаги даёт `scale(p) = from · (to / from)^p`. Проверим: `from = 1`, `to = 8`: на `p = 0.5` — `8^0.5 = 2.8284`; на `p = 0.25` — `8^0.25 = 1.6818`; и каждая четверть умножает на 1.6818, как и нужно (1 → 1.682 → 2.828 → 4.757 → 8).' },
      { title: 'Как «обмануть» GSAP: кривая easing', text: 'Твин считает значение как `from + (to − from) · ease(p)`. Мы хотим `from · ratio^p`, где `ratio = to / from`. Приравниваем и решаем: `ease(p) = (ratio^p − 1) / (ratio − 1)`. Проверка: `ease(0) = 0`, `ease(1) = 1` (концы совпадают), а в середине получается нужная кривая. Если `ratio === 1`, знаменатель ноль, поэтому отдельная ветка `ease = p => p`.', code: `const ease = ratio === 1 ? (p) => p : (p) => (Math.pow(ratio, p) - 1) / (ratio - 1);` },
      { title: 'Остальное — как в 05', text: '`pin: true` держит сцену на экране, пока идёт прокрутка; `end: "+=1000"` — длина пути; `scrub: true` связывает прогресс с прокруткой. Кривая тут уже занята формулой, отдельного `ease: "none"` не нужно.' },
    ],
    mistakes: [
      'Оставить `ease: "none"` и линейный `scale`: зум неровный, как в квизе.',
      'Твинить `scale` по формуле `to^p` через `power`-кривую «на глаз»: подбор не даёт точной равномерности. Формула считается, а не подбирается.',
      'Не обработать отдельно `from === to`: деление на ноль даёт `NaN`, и сцена исчезает.',
      'Менять `width`/`height` вместо `scale`: страница пересчитывает вёрстку на каждом кадре.',
    ],
  },
  hints: [
    'Равномерный зум: `scale(p) = from · (to/from)^p`. GSAP считает `from + (to − from) · ease(p)`.',
    'Выразите `ease(p)` из равенства `from + (to − from) · ease(p) = from · ratio^p`.',
    'Проверка: при `from = 1`, `to = 8` на половине пути масштаб 2.8284; при `from === to` кривая должна быть `p => p`.',
  ],
});

export const storyBug = exercise({
  id: 'gsap-awwwards-scroll-story-bug',
  title: '🐞 Сторителлинг: слайды не меняются как надо',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
${HEAD}
// story(section, slides, scroller) -> таймлайн. Секция закреплена (pin), пока читатель листает; слайды лежат стопкой
// друг на друге. Правильное поведение (по 400 px прокрутки на один переход, с scrub):
//   в начале виден только первый слайд (остальные скрыты);
//   на переходе i → i + 1 слайд i плавно гаснет, а слайд i + 1 плавно проявляется — одновременно;
//   в конце виден только последний слайд; переходов на один меньше, чем слайдов.
// Читатели жалуются: «в начале пусто», «прошлый слайд не уходит», «после последнего слайда ещё долго листать».
// Исправьте код. Кривая для scrub — 'none', прозрачность через autoAlpha.
export function story(section, slides, scroller) {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: section,
      scroller,
      start: 'top top',
      end: '+=' + slides.length * 400,
      pin: true,
      scrub: true,
    },
  });
  slides.forEach((slide) => {
    tl.from(slide, { autoAlpha: 0, duration: 1 });
  });
  return tl;
}
`,
  solution: `
${HEAD}
export function story(section, slides, scroller) {
  // сначала расстановка: виден только первый слайд
  gsap.set(slides, { autoAlpha: 0 });
  gsap.set(slides[0], { autoAlpha: 1 });
  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: section,
      scroller,
      start: 'top top',
      end: '+=' + (slides.length - 1) * 400, // переходов на один меньше, чем слайдов
      pin: true,
      scrub: true,
    },
  });
  for (let i = 0; i < slides.length - 1; i++) {
    tl.to(slides[i], { autoAlpha: 0, duration: 1 }, i);
    tl.to(slides[i + 1], { autoAlpha: 1, duration: 1 }, i);
  }
  return tl;
}
`,
  tests:
    LAB +
    String.raw`
gsap.defaults({ lazy: false });
// секция в 1000 px от верха, высота 400, экран 400. Три слайда → два перехода → путь 800 px: 1000 … 1800
const LAYOUT = () => ({ triggerTop: 1000, triggerHeight: 400, viewport: 400 });
const setup = (count = 3) => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT());
  const slides = Array.from({ length: count }, () => {
    const el = document.createElement('div');
    trigger.append(el);
    return el;
  });
  story(trigger, slides, scroller);
  ScrollTrigger.refresh(); // у ScrollTrigger на таймлайне start и end считаются при первом пересчёте, а не при создании
  return { slides, scrollTo };
};
const op = (slides) => slides.map((s) => Number(gsap.getProperty(s, 'opacity').toFixed(4)));

it('один ScrollTrigger, секция закреплена, путь = 400 px на переход (переходов на один меньше, чем слайдов)', () => {
  setup(3);
  const all = ScrollTrigger.getAll();
  expect(all).toHaveLength(1);
  expect(all[0].pin).toBeTruthy();
  expect(all[0].end - all[0].start).toBe(800);
  ScrollTrigger.getAll().forEach((t) => t.kill());
  document.body.innerHTML = '';
  setup(5);
  expect(ScrollTrigger.getAll()[0].end - ScrollTrigger.getAll()[0].start).toBe(1600);
});

it('в начале виден только первый слайд', () => {
  const { slides, scrollTo } = setup();
  scrollTo(1000);
  expect(op(slides)).toEqual([1, 0, 0]);
  expect(slides[0].style.visibility).not.toBe('hidden');
  expect(slides[1].style.visibility).toBe('hidden');
});

it('на середине первого перехода первый и второй видны наполовину, третий скрыт', () => {
  const { slides, scrollTo } = setup();
  scrollTo(1200);
  expect(op(slides)).toEqual([0.5, 0.5, 0]);
});

it('в конце первого перехода виден только второй слайд, прошлый ушёл', () => {
  const { slides, scrollTo } = setup();
  scrollTo(1400);
  expect(op(slides)).toEqual([0, 1, 0]);
});

it('на втором переходе гаснет второй и проявляется третий; в конце виден только последний', () => {
  const { slides, scrollTo } = setup();
  scrollTo(1600);
  expect(op(slides)).toEqual([0, 0.5, 0.5]);
  scrollTo(1800);
  expect(op(slides)).toEqual([0, 0, 1]);
  scrollTo(2600);
  expect(op(slides)).toEqual([0, 0, 1]);
});

it('на всём пути сумма непрозрачностей равна 1 (кросс-фейд без провалов и наложений)', () => {
  const { slides, scrollTo } = setup(4);
  for (let s = 1000; s <= 2200; s += 77) {
    scrollTo(s);
    const sum = op(slides).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 3);
  }
});

it('при возврате назад состояние то же, что при движении вперёд', () => {
  const { slides, scrollTo } = setup();
  scrollTo(1800);
  scrollTo(1200);
  expect(op(slides)).toEqual([0.5, 0.5, 0]);
  scrollTo(0);
  expect(op(slides)).toEqual([1, 0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Три симптома — три причины', text: '«В начале пусто»: `from({ autoAlpha: 0 })` у каждого слайда в таймлайне сразу прячет **все** слайды, в том числе первый. «Прошлый слайд не уходит»: никто не гасит слайд, который уже показан, он просто остаётся под новым. «После последнего слайда ещё долго листать»: путь посчитан как `слайдов · 400`, а переходов на один меньше.' },
      { title: 'Расстановка до таймлайна', text: 'Начальное состояние лучше задавать явно, до анимации: все слайды скрыты, первый виден. Так не зависит от того, как анимации «дотягиваются» до своих стартовых значений.', code: `gsap.set(slides, { autoAlpha: 0 });\ngsap.set(slides[0], { autoAlpha: 1 });` },
      { title: 'Кросс-фейд: один переход — две анимации', text: 'На переходе `i → i + 1` слайд `i` гаснет, а `i + 1` проявляется. Обе анимации ставим на одну секунду таймлайна (`i`) и даём им одинаковую длительность (1): тогда на половине перехода оба по 0.5, их сумма всё время 1, и экран не мигает.', code: `tl.to(slides[i], { autoAlpha: 0, duration: 1 }, i);\ntl.to(slides[i + 1], { autoAlpha: 1, duration: 1 }, i);` },
      { title: 'Длина пути', text: 'Таймлайн длится `слайдов − 1` секунд, и столько же «переходов» нужно проскроллить. `end: "+=" + (n − 1) · 400`. Для трёх слайдов 800 px, для пяти — 1600. Лишние пиксели — это «мёртвая» прокрутка: закреплённый экран стоит, и читатель думает, что страница зависла.' },
    ],
    mistakes: [
      'Использовать `from` для каждого слайда: по умолчанию `from` сразу применяет стартовое состояние, и все слайды оказываются скрытыми ещё до прокрутки.',
      'Не гасить прошлый слайд: слайды копятся стопкой, и нижние просвечивают сквозь верхние.',
      'Считать длину пути по числу слайдов, а не по числу переходов: на один экран лишней прокрутки.',
      'Ставить анимации в таймлайн «одну за другой» (позиция по умолчанию): слайд сперва исчезает, потом появляется, и между ними пустой экран.',
    ],
  },
  hints: [
    'Начальное состояние лучше задать через `gsap.set`: все скрыты, первый виден.',
    'Каждому переходу нужны два твина в одной позиции: `to(slides[i], { autoAlpha: 0 })` и `to(slides[i + 1], { autoAlpha: 1 })`.',
    'Число переходов — `slides.length - 1`; путь прокрутки — `(slides.length - 1) * 400`.',
  ],
});

export const galleryModel = exercise({
  id: 'gsap-awwwards-scroll-gallery-model',
  title: '🔧 Модель горизонтальной галереи',
  level: 'S',
  env: 'react',
  starter: `
${HEAD}
// galleryModel({ slides, slideWidth, viewport, ratio }) — модель горизонтальной галереи: секция закреплена,
// вертикальная прокрутка двигает ленту влево. Все размеры в пикселях.
//   slides — число слайдов, slideWidth — ширина слайда, viewport — ширина окна, ratio — сколько пикселей вертикальной
//   прокрутки уходит на один пиксель движения ленты (по умолчанию 1; 2 — «тяжелее», лента едет вдвое медленнее).
// Возвращает объект:
//   distance     — на сколько пикселей надо сдвинуть ленту, чтобы показать её конец: ширина ленты − ширина окна (не меньше 0);
//   scrollLength — сколько пикселей вертикальной прокрутки длится закрепление: distance · ratio;
//   xAt(scroll)  — сдвиг ленты (число ≤ 0, как в твине x) при прокрутке scroll пикселей от начала закрепления;
//                  вне [0, scrollLength] прокрутка «зажимается»; при distance = 0 — 0;
//   indexAt(scroll) — номер слайда (с нуля), в котором лежит центр окна; от 0 до slides − 1.
// Все формулы выведены в уроке. Сейчас везде нули.
export function galleryModel({ slides, slideWidth, viewport, ratio = 1 }) {
  return {
    distance: 0,
    scrollLength: 0,
    xAt: (scroll) => 0,
    indexAt: (scroll) => 0,
  };
}
`,
  solution: `
${HEAD}
export function galleryModel({ slides, slideWidth, viewport, ratio = 1 }) {
  const distance = Math.max(0, slides * slideWidth - viewport);
  const scrollLength = distance * ratio;
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const shift = (scroll) => clamp(scroll / ratio, 0, distance);
  return {
    distance,
    scrollLength,
    xAt: (scroll) => 0 - shift(scroll),
    indexAt: (scroll) => {
      const centerOnTrack = shift(scroll) + viewport / 2;
      return clamp(Math.floor(centerOnTrack / slideWidth), 0, slides - 1);
    },
  };
}
`,
  tests:
    LAB +
    String.raw`
gsap.defaults({ lazy: false });

it('расстояние и длина закрепления: 4 слайда по 600, окно 800 → 1600; ratio 2 → 3200', () => {
  const m = galleryModel({ slides: 4, slideWidth: 600, viewport: 800 });
  expect(m.distance).toBe(1600);
  expect(m.scrollLength).toBe(1600);
  const heavy = galleryModel({ slides: 4, slideWidth: 600, viewport: 800, ratio: 2 });
  expect(heavy.distance).toBe(1600);
  expect(heavy.scrollLength).toBe(3200);
});

it('xAt: от 0 до −distance, с «зажимом» вне пути', () => {
  const m = galleryModel({ slides: 4, slideWidth: 600, viewport: 800 });
  expect(m.xAt(0)).toBeCloseTo(0, 6);
  expect(m.xAt(400)).toBeCloseTo(-400, 6);
  expect(m.xAt(1600)).toBeCloseTo(-1600, 6);
  expect(m.xAt(-50)).toBeCloseTo(0, 6);
  expect(m.xAt(5000)).toBeCloseTo(-1600, 6);
  const heavy = galleryModel({ slides: 4, slideWidth: 600, viewport: 800, ratio: 2 });
  expect(heavy.xAt(800)).toBeCloseTo(-400, 6);
  expect(heavy.xAt(3200)).toBeCloseTo(-1600, 6);
});

it('лента уже помещается в окно: двигать нечего', () => {
  const m = galleryModel({ slides: 2, slideWidth: 300, viewport: 800 });
  expect(m.distance).toBe(0);
  expect(m.scrollLength).toBe(0);
  expect(m.xAt(0)).toBeCloseTo(0, 6);
  expect(m.xAt(300)).toBeCloseTo(0, 6);
  expect(m.indexAt(300)).toBe(1); // центр окна на 400 — второй слайд (300 … 600), хотя двигать нечего
  // лента короче половины окна: центр окна (400) лежит за лентой (200), номер зажимается последним слайдом
  const tiny = galleryModel({ slides: 2, slideWidth: 100, viewport: 800 });
  expect(tiny.indexAt(0)).toBe(1);
});

it('indexAt: слайд под центром окна (4 слайда по 400, окно 600, путь 1000)', () => {
  const m = galleryModel({ slides: 4, slideWidth: 400, viewport: 600 });
  expect(m.distance).toBe(1000);
  expect(m.indexAt(0)).toBe(0);      // центр окна на 300 — первый слайд (0 … 400)
  expect(m.indexAt(99)).toBe(0);     // центр на 399
  expect(m.indexAt(100)).toBe(1);    // центр на 400 — уже второй
  expect(m.indexAt(500)).toBe(2);    // центр на 800 — третий (800 … 1200)
  expect(m.indexAt(1000)).toBe(3);   // центр на 1300 — четвёртый
  expect(m.indexAt(9999)).toBe(3);
  expect(m.indexAt(-9999)).toBe(0);
});

// сверка с настоящим ScrollTrigger: 60 случайных галерей, по 6 прокруток
it('совпадает с настоящей галереей на ScrollTrigger (длина пути и положение ленты)', () => {
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  for (let n = 0; n < 60; n++) {
    const cfg = {
      slides: pick([2, 3, 4, 5, 6]),
      slideWidth: pick([200, 250, 300, 400, 500]),
      viewport: pick([300, 400, 600, 800]),
      ratio: pick([1, 1.5, 2, 3]),
    };
    const model = galleryModel(cfg);
    if (model.distance <= 0) continue;
    const { trigger: section, scroller, scrollTo } = lab({ triggerTop: 1000, triggerHeight: 400, viewport: 400 });
    const track = document.createElement('div');
    section.append(track);
    Object.defineProperty(track, 'scrollWidth', { value: cfg.slides * cfg.slideWidth, configurable: true });
    Object.defineProperty(section, 'clientWidth', { value: cfg.viewport, configurable: true });
    gsap.to(track, {
      x: () => -(track.scrollWidth - section.clientWidth),
      ease: 'none',
      scrollTrigger: {
        trigger: section, scroller, start: 'top top',
        end: () => '+=' + (track.scrollWidth - section.clientWidth) * cfg.ratio,
        pin: true, scrub: true, invalidateOnRefresh: true,
      },
    });
    const st = ScrollTrigger.getAll()[0];
    expect(Math.abs(st.end - st.start - model.scrollLength)).toBeLessThanOrEqual(1);
    for (const s of [-30, 0, model.scrollLength * 0.2, model.scrollLength * 0.5, model.scrollLength * 0.93, model.scrollLength + 40]) {
      scrollTo(st.start + s);
      expect(gsap.getProperty(track, 'x')).toBeCloseTo(model.xAt(s), 0);
    }
    ScrollTrigger.getAll().forEach((t) => t.kill());
    document.body.innerHTML = '';
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Сколько ехать ленте', text: 'Лента шириной `slides · slideWidth` видна через окно шириной `viewport`. В начале в окне уже первые `viewport` пикселей ленты, поэтому ехать нужно только остаток: `distance = slides · slideWidth − viewport`. Для 4 слайдов по 600 в окне 800 это `2400 − 800 = 1600`. Если лента короче окна, остаток отрицательный, а двигать нечего: `Math.max(0, …)`.', code: `const distance = Math.max(0, slides * slideWidth - viewport);` },
      { title: 'Сколько листать вниз', text: 'Вертикальная прокрутка и движение ленты связаны коэффициентом `ratio` («столько пикселей прокрутки на один пиксель ленты»). `scrollLength = distance · ratio`. При `ratio = 2` на 1600 px ленты нужно 3200 px прокрутки: движение вдвое «тяжелее» и вдвое точнее ложится под колесо.', code: `const scrollLength = distance * ratio;` },
      { title: 'Положение ленты', text: 'Проехала доля `scroll / scrollLength`, значит лента сдвинулась на `distance · scroll / scrollLength = scroll / ratio` пикселей влево. Вне пути прокрутку «зажимаем»: до начала лента стоит, после конца — в конце. Значение отрицательное (твин `x: -1600`), поэтому пишем `0 - сдвиг`: так нулевой сдвиг остаётся `0`, а не `−0`.', code: `const shift = (scroll) => clamp(scroll / ratio, 0, distance);\nxAt: (scroll) => 0 - shift(scroll)` },
      { title: 'Какой слайд в центре', text: 'Центр окна лежит на ленте в точке `shift + viewport / 2`. Номер слайда — целая часть деления на ширину слайда: `Math.floor(центр / slideWidth)`. Для 4 слайдов по 400, окна 600: в начале центр на 300 (слайд 0), при сдвиге 100 центр на 400 — уже слайд 1. Номер зажимаем в `[0, slides − 1]`: если лента короче половины окна, центр окна лежит за лентой и без зажима номер вышел бы за последний слайд.', code: `Math.floor((shift(scroll) + viewport / 2) / slideWidth)` },
    ],
    mistakes: [
      'Взять `distance = slides · slideWidth`: прокрутка длиннее нужного, последние пиксели «мёртвые».',
      'Забыть зажим: при прокрутке до начала или после конца лента уезжает «в минус» или за правый край.',
      'Не учесть `ratio` в `xAt`: сдвиг не совпадает с настоящим твином при `ratio ≠ 1`.',
      'Не зажать номер слайда: у короткой ленты (короче половины окна) центр окна лежит за лентой, и номер выходит за `slides − 1`.',
    ],
  },
  hints: [
    'Сначала `distance`, потом `scrollLength = distance · ratio`, потом общая функция `shift(scroll)` с зажимом.',
    '`xAt` — это минус `shift`, `indexAt` — целая часть `(shift + viewport / 2) / slideWidth`.',
    'Последний тест сверяется с настоящим ScrollTrigger: если он падает, а остальные проходят, проверьте `ratio` и зажим.',
  ],
});

// ---------------------------------------------------------------- песочницы: все на настоящем ScrollTrigger,
// внутри блока с собственной прокруткой (iframe песочницы растёт по содержимому, окно не прокручивается)

export const parallaxDemo = playground({
  id: 'gsap-awwwards-scroll-parallax-demo',
  env: 'react',
  title: 'Параллакс: слои разной глубины на одном ScrollTrigger',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

const LAYERS = [
  { name: 'небо', depth: 0, color: '#bfd9f2', top: 0, h: 150 },
  { name: 'горы', depth: 0.25, color: '#8aa1b8', top: 60, h: 120 },
  { name: 'холм', depth: 0.6, color: '#5f8f6a', top: 110, h: 110 },
  { name: 'ближний', depth: 1.2, color: '#2f5d3a', top: 160, h: 90 },
];

export default function App() {
  const root = useRef(null);
  const info = useRef(null);
  const [mult, setMult] = useState(1);
  const [enabled, setEnabled] = useState(true);

  useLayoutEffect(() => {
    const scroller = root.current.querySelector('.scroller');
    const section = root.current.querySelector('.section');
    const ctx = gsap.context(() => {
      if (!enabled) return;
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          scroller, trigger: section, start: 'top bottom', end: 'bottom top', scrub: true,
          onUpdate: (self) => {
            if (info.current) info.current.textContent = 'прогресс ' + self.progress.toFixed(2) + ' · ScrollTrigger на странице: ' + ScrollTrigger.getAll().length;
          },
        },
      });
      gsap.utils.toArray('.layer').forEach((el) => {
        const d = Number(el.dataset.depth) * mult;
        tl.fromTo(el, { y: d * 100 }, { y: -d * 100, duration: 1 }, 0);
      });
    }, root);
    return () => ctx.revert();
  }, [mult, enabled]);

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={{ marginRight: 12 }}>Сила параллакса: {mult.toFixed(1)}{' '}
        <input type="range" min="0" max="2" step="0.1" value={mult} onChange={(e) => setMult(Number(e.target.value))} />
      </label>
      <label><input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} /> параллакс включён</label>
      <div ref={info} style={{ fontSize: 13, color: '#556', margin: '6px 0' }}>Прокрутите блок ниже</div>
      <div className="scroller" style={{ height: 260, overflow: 'auto', border: '2px solid #888', borderRadius: 8, position: 'relative' }}>
        <div style={{ height: 200, padding: 16, color: '#667' }}>↓ Прокручивайте вниз: слои поедут с разной скоростью</div>
        <div className="section" style={{ position: 'relative', height: 250, overflow: 'hidden', background: '#dfe9f5' }}>
          {LAYERS.map((l) => (
            <div key={l.name} className="layer" data-depth={l.depth}
              style={{ position: 'absolute', left: 0, right: 0, top: l.top, height: l.h, background: l.color, color: '#fff', padding: 8, fontSize: 13, borderRadius: '40% 40% 0 0 / 30% 30% 0 0' }}>
              {l.name} (глубина {l.depth})
            </div>
          ))}
        </div>
        <div style={{ height: 500, padding: 16, color: '#667' }}>Дальше обычная страница</div>
      </div>
    </div>
  );
}
`,
});

export const galleryDemo = playground({
  id: 'gsap-awwwards-scroll-gallery-demo',
  env: 'react',
  title: 'Горизонтальная галерея: закрепление, ratio и snap по слайдам',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
// Песочница при загрузке растёт по высоте. На сенсорных экранах ScrollTrigger по умолчанию не пересчитывается,
// если высота окна изменилась меньше чем на четверть (так он не дёргается от панели адреса) — центр съехал бы
ScrollTrigger.config({ ignoreMobileResize: false });

const COLORS = ['#5b5bf6', '#1dd1a1', '#ee5253', '#feca57', '#54a0ff'];

export default function App() {
  const root = useRef(null);
  const info = useRef(null);
  const [ratio, setRatio] = useState(1);
  const [snap, setSnap] = useState(false);
  // ratio и snap читаются из ref: ScrollTrigger создаётся один раз, при смене — только пересчёт (refresh).
  // Если пересоздавать, распорка закрепления на миг пропадает, страница укорачивается и прокрутка обрезается
  const ratioRef = useRef(ratio);
  const snapRef = useRef(snap);
  const st = useRef(null);

  useLayoutEffect(() => {
    // Прокручивается сама песочница, как страница сайта (scroller не указан — это окно). Так ScrollTrigger
    // закрепляет секцию через position: fixed, и браузер держит её на месте без дрожи. Во внутреннем блоке
    // с overflow: auto закрепление идёт через transform и отстаёт от прокрутки на кадр — секция дрожит.
    const header = root.current.querySelector('.header');
    const section = root.current.querySelector('.section');
    const track = root.current.querySelector('.track');
    const ctx = gsap.context(() => {
      const distance = () => track.scrollWidth - section.clientWidth;
      // точки остановки: прогресс, при котором слайд i стоит по центру окна (крайние зажаты в 0 и 1).
      // snap: 1 / (слайдов − 1) годится, только если слайд шириной во всё окно
      const slideStops = () => {
        const w = track.scrollWidth / COLORS.length;
        return COLORS.map((_, i) => gsap.utils.clamp(0, 1, (i * w + w / 2 - section.clientWidth / 2) / distance()));
      };
      const tween = gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          trigger: section,
          // закрепить по центру видимой части: между низом липкой панели и низом окна
          start: () => 'center ' + Math.round((header.offsetHeight + window.innerHeight) / 2),
          end: () => '+=' + distance() * ratioRef.current,
          pin: true, scrub: true, invalidateOnRefresh: true,
          // inertia: false — к ближайшему слайду; иначе ScrollTrigger добавляет к прогрессу инерцию от скорости,
          // и быстрый рывок колесом докатывает ленту через несколько слайдов
          snap: { snapTo: (p) => (snapRef.current ? gsap.utils.snap(slideStops(), p) : p), inertia: false, duration: { min: 0.2, max: 0.6 } },
          onUpdate: (self) => {
            const d = distance();
            const idx = Math.min(COLORS.length - 1, Math.floor((self.progress * d + section.clientWidth / 2) / (track.scrollWidth / COLORS.length)));
            if (info.current) info.current.textContent = 'путь ленты ' + Math.round(d) + ' px · прокрутки ' + Math.round(d * ratioRef.current) + ' px · слайд ' + (idx + 1) + ' из ' + COLORS.length;
          },
        },
      });
      st.current = tween.scrollTrigger;
    }, root);
    return () => ctx.revert();
  }, []);

  useLayoutEffect(() => {
    ratioRef.current = ratio;
    snapRef.current = snap;
    const t = st.current;
    if (!t) return;
    const wasPinned = t.isActive;
    const progress = t.progress;
    ScrollTrigger.refresh();
    // внутри закрепления сохранить положение ленты: тот же прогресс на новом пути
    if (wasPinned) window.scrollTo(0, t.start + progress * (t.end - t.start));
  }, [ratio, snap]);

  const panel = { flex: '0 0 ' + 100 / COLORS.length + '%', display: 'grid', placeItems: 'center', fontSize: 26, fontWeight: 700, color: '#fff' };
  return (
    <div ref={root} style={{ fontFamily: 'system-ui' }}>
      <div className="header" style={{ position: 'sticky', top: 0, zIndex: 3, background: 'var(--bg)', padding: '8px 0' }}>
        <label style={{ marginRight: 12 }}>ratio (прокрутка на пиксель ленты): {ratio.toFixed(1)}{' '}
          <input type="range" min="0.5" max="3" step="0.5" value={ratio} onChange={(e) => setRatio(Number(e.target.value))} />
        </label>
        <label><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> остановки на слайдах (snap)</label>
        <div ref={info} style={{ fontSize: 13, opacity: 0.7, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Прокрутите песочницу</div>
      </div>
      <div style={{ height: 260, paddingTop: 16, opacity: 0.7 }}>↓ Прокручивайте вниз прямо над песочницей: лента поедет вбок</div>
      <div className="section" style={{ height: 260, overflow: 'hidden', borderRadius: 8 }}>
        <div className="track" style={{ display: 'flex', width: COLORS.length * 60 + '%', height: '100%' }}>
          {COLORS.map((c, i) => <div key={c} style={{ ...panel, background: c, color: i === 3 ? '#222' : '#fff' }}>{i + 1}</div>)}
        </div>
      </div>
      <div style={{ height: 400, paddingTop: 16, opacity: 0.7 }}>Дальше обычная страница. Дойдя до конца песочницы, колесо прокручивает урок.</div>
    </div>
  );
}
`,
});

export const storyDemo = playground({
  id: 'gsap-awwwards-scroll-story-demo',
  env: 'react',
  title: 'Сторителлинг: закреплённая секция и кросс-фейд слайдов',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
// Песочница при загрузке растёт по высоте. На сенсорных экранах ScrollTrigger по умолчанию не пересчитывается,
// если высота окна изменилась меньше чем на четверть (так он не дёргается от панели адреса) — центр съехал бы
ScrollTrigger.config({ ignoreMobileResize: false });

const SLIDES = [
  { title: 'Идея', text: 'Начинаем с одного предложения.', bg: '#fdf0d5' },
  { title: 'Прототип', text: 'Собираем за выходные.', bg: '#d8f3dc' },
  { title: 'Запуск', text: 'Выпускаем и смотрим на людей.', bg: '#dbe7ff' },
  { title: 'Рост', text: 'Считаем и улучшаем.', bg: '#fbd5e0' },
];

export default function App() {
  const root = useRef(null);
  const info = useRef(null);
  const saved = useRef(null); // прогресс закрепления перед пересозданием
  const [perStep, setPerStep] = useState(300);
  const [buggy, setBuggy] = useState(false);

  useLayoutEffect(() => {
    // Прокручивается сама песочница, как страница сайта: закрепление идёт через position: fixed, без дрожи
    const header = root.current.querySelector('.header');
    const section = root.current.querySelector('.section');
    const slides = gsap.utils.toArray('.slide');
    let st;
    const ctx = gsap.context(() => {
      const steps = slides.length - 1;
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: section,
          start: () => 'center ' + Math.round((header.offsetHeight + window.innerHeight) / 2), // по центру видимой части
          end: '+=' + (buggy ? slides.length : steps) * perStep,
          pin: true, scrub: true,
          onUpdate: (self) => {
            if (info.current) info.current.textContent = 'прогресс ' + self.progress.toFixed(2) + ' · путь ' + Math.round(self.end - self.start) + ' px';
          },
        },
      });
      if (buggy) {
        slides.forEach((s) => tl.from(s, { autoAlpha: 0, duration: 1 }));
      } else {
        gsap.set(slides, { autoAlpha: 0 });
        gsap.set(slides[0], { autoAlpha: 1 });
        for (let i = 0; i < steps; i++) {
          tl.to(slides[i], { autoAlpha: 0, duration: 1 }, i);
          tl.to(slides[i + 1], { autoAlpha: 1, duration: 1 }, i);
        }
      }
      st = tl.scrollTrigger;
    }, root);
    // Пересоздание убирает распорку закрепления, страница на миг укорачивается и прокрутка обрезается:
    // вернуть тот же прогресс на новом пути (start/end у таймлайна готовы только после refresh)
    if (saved.current !== null) {
      ScrollTrigger.refresh();
      window.scrollTo(0, st.start + saved.current * (st.end - st.start));
    }
    return () => {
      saved.current = st.isActive ? st.progress : null;
      ctx.revert();
    };
  }, [perStep, buggy]);

  return (
    <div ref={root} style={{ fontFamily: 'system-ui' }}>
      <div className="header" style={{ position: 'sticky', top: 0, zIndex: 3, background: 'var(--bg)', padding: '8px 0' }}>
        <label style={{ marginRight: 12 }}>Прокрутки на переход: {perStep} px{' '}
          <input type="range" min="150" max="600" step="50" value={perStep} onChange={(e) => setPerStep(Number(e.target.value))} />
        </label>
        <label><input type="checkbox" checked={buggy} onChange={(e) => setBuggy(e.target.checked)} /> версия с багом из задачи</label>
        <div ref={info} style={{ fontSize: 13, opacity: 0.7, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Прокрутите песочницу</div>
      </div>
      <div style={{ height: 260, paddingTop: 16, opacity: 0.7 }}>↓ Прокручивайте вниз прямо над песочницей: слайды сменяют друг друга</div>
      <div className="section" style={{ position: 'relative', height: 260, overflow: 'hidden', borderRadius: 8 }}>
        {SLIDES.map((s) => (
          <div key={s.title} className="slide" style={{ position: 'absolute', inset: 0, background: s.bg, color: '#222', display: 'grid', placeContent: 'center', textAlign: 'center' }}>
            <div style={{ fontSize: 32, fontWeight: 800 }}>{s.title}</div>
            <div style={{ fontSize: 16 }}>{s.text}</div>
          </div>
        ))}
      </div>
      <div style={{ height: 400, paddingTop: 16, opacity: 0.7 }}>Дальше обычная страница. Дойдя до конца песочницы, колесо прокручивает урок.</div>
    </div>
  );
}
`,
});

export const zoomDemo = playground({
  id: 'gsap-awwwards-scroll-zoom-demo',
  env: 'react',
  title: 'Зум по скроллу: линейная и равномерная на глаз кривая',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
// Песочница при загрузке растёт по высоте. На сенсорных экранах ScrollTrigger по умолчанию не пересчитывается,
// если высота окна изменилась меньше чем на четверть (так он не дёргается от панели адреса) — центр съехал бы
ScrollTrigger.config({ ignoreMobileResize: false });

export default function App() {
  const root = useRef(null);
  const info = useRef(null);
  const saved = useRef(null); // прогресс закрепления перед пересозданием
  const [mode, setMode] = useState('geometric');
  const [to, setTo] = useState(8);

  useLayoutEffect(() => {
    // Прокручивается сама песочница, как страница сайта: закрепление идёт через position: fixed, без дрожи
    const header = root.current.querySelector('.header');
    const stage = root.current.querySelector('.stage');
    const scene = root.current.querySelector('.scene');
    let st;
    const ctx = gsap.context(() => {
      const ratio = to;
      const ease = mode === 'linear' ? 'none' : (p) => (Math.pow(ratio, p) - 1) / (ratio - 1);
      const tween = gsap.fromTo(scene, { scale: 1 }, {
        scale: to, ease,
        scrollTrigger: {
          trigger: stage,
          start: () => 'center ' + Math.round((header.offsetHeight + window.innerHeight) / 2), // по центру видимой части
          end: '+=600', pin: true, scrub: true,
          onUpdate: (self) => {
            const s = Number(gsap.getProperty(scene, 'scale'));
            if (info.current) info.current.textContent = 'прогресс ' + self.progress.toFixed(2) + ' · масштаб ×' + s.toFixed(2);
          },
        },
      });
      st = tween.scrollTrigger;
    }, root);
    // Пересоздание убирает распорку закрепления, и прокрутка обрезается: вернуть тот же прогресс
    if (saved.current !== null) {
      ScrollTrigger.refresh();
      window.scrollTo(0, st.start + saved.current * (st.end - st.start));
    }
    return () => {
      saved.current = st.isActive ? st.progress : null;
      ctx.revert();
    };
  }, [mode, to]);

  return (
    <div ref={root} style={{ fontFamily: 'system-ui' }}>
      <div className="header" style={{ position: 'sticky', top: 0, zIndex: 3, background: 'var(--bg)', padding: '8px 0' }}>
        <label style={{ marginRight: 12 }}>Кривая:{' '}
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="geometric">равномерная на глаз (to^p)</option>
            <option value="linear">линейный масштаб</option>
          </select>
        </label>
        <label>Конечный масштаб: ×{to}{' '}
          <input type="range" min="2" max="12" step="1" value={to} onChange={(e) => setTo(Number(e.target.value))} />
        </label>
        <div ref={info} style={{ fontSize: 13, opacity: 0.7, marginTop: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>Прокрутите песочницу</div>
      </div>
      <div style={{ height: 260, paddingTop: 16, opacity: 0.7 }}>↓ Прокручивайте вниз прямо над песочницей: сцена приближается</div>
      <div className="stage" style={{ height: 260, overflow: 'hidden', background: '#111', borderRadius: 8, display: 'grid', placeItems: 'center' }}>
        <div className="scene" style={{ width: 60, height: 40, background: 'linear-gradient(135deg,#5b5bf6,#ee5253)', borderRadius: 6, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700, fontSize: 10 }}>ZOOM</div>
      </div>
      <div style={{ height: 400, paddingTop: 16, opacity: 0.7 }}>Дальше обычная страница. Дойдя до конца песочницы, колесо прокручивает урок.</div>
    </div>
  );
}
`,
});

export const progressDemo = playground({
  id: 'gsap-awwwards-scroll-progress-demo',
  env: 'react',
  title: 'Прогресс-линия: scrub true или с запаздыванием',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const root = useRef(null);
  const info = useRef(null);
  const [scrub, setScrub] = useState('true');

  useLayoutEffect(() => {
    const scroller = root.current.querySelector('.scroller');
    const bar = root.current.querySelector('.bar');
    const ctx = gsap.context(() => {
      gsap.fromTo(bar, { scaleX: 0, transformOrigin: 'left center' }, {
        scaleX: 1, ease: 'none',
        // подпись — в onUpdate твина, а не ScrollTrigger: при числовом scrub линия догоняет
        // уже после остановки колеса, и onUpdate ScrollTrigger в это время не вызывается.
        // Первый вызов — при создании (fromTo рисует начало сразу), this.scrollTrigger ещё нет.
        onUpdate() {
          const st = this.scrollTrigger;
          if (st && info.current) info.current.textContent = 'прокрутка ' + st.progress.toFixed(2) + ' · линия ' + this.progress().toFixed(2);
        },
        scrollTrigger: {
          scroller, start: 0, end: 'max',
          scrub: scrub === 'true' ? true : Number(scrub),
        },
      });
    }, root);
    return () => ctx.revert();
  }, [scrub]);

  const paragraph = { margin: '0 0 80px', color: '#445' };
  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label>scrub:{' '}
        <select value={scrub} onChange={(e) => setScrub(e.target.value)}>
          <option value="true">true (прогресс = прокрутка)</option>
          <option value="0.3">0.3 с запаздывания</option>
          <option value="1">1 с запаздывания</option>
        </select>
      </label>
      <div ref={info} style={{ fontSize: 13, color: '#556', margin: '6px 0' }}>Прокрутите блок ниже</div>
      <div style={{ position: 'relative' }}>
        <div className="bar" style={{ position: 'absolute', zIndex: 2, left: 0, right: 0, top: 0, height: 5, background: '#ee5253', transform: 'scaleX(0)' }} />
        <div className="scroller" style={{ height: 240, overflow: 'auto', border: '2px solid #888', borderRadius: 8, padding: '16px 16px 0' }}>
          <p style={paragraph}>Глава 1. Прогресс чтения показывает, сколько осталось.</p>
          <p style={paragraph}>Глава 2. Читатель решает, продолжать ли.</p>
          <p style={paragraph}>Глава 3. Линия сверху растёт слева направо.</p>
          <p style={paragraph}>Глава 4. Колесо мыши двигает страницу рывками.</p>
          <p style={paragraph}>Глава 5. Число в scrub сглаживает рывки.</p>
          <p style={{ ...paragraph, marginBottom: 0 }}>Конец.</p>
        </div>
      </div>
    </div>
  );
}
`,
});
