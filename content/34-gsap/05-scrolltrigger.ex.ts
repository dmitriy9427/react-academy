import { exercise, playground, quiz } from '../../src/data/types';

// Общий код тестов. Настоящий ScrollTrigger считает start и end из размеров элементов, а в тестовой среде раскладки нет
// (все размеры нули). Поэтому «лаборатория» подставляет размеры и прокрутку: ScrollTrigger видит прокручиваемый блок
// высотой layout.viewport и триггер с заданными верхом и высотой. Расчёт при этом настоящий.
const LAB = String.raw`
const lab = (layout, pageHeight = 4000) => {
  const scroller = document.createElement('div');
  const trigger = document.createElement('div');
  scroller.append(trigger);
  document.body.append(scroller);
  let top = 0;
  const rect = (t, h, w) => ({ top: t, bottom: t + h, left: 0, right: w, width: w, height: h, x: 0, y: t, toJSON() {} });
  Object.defineProperty(scroller, 'clientHeight', { value: layout.viewport, configurable: true });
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

export const startQuiz = quiz({
  id: 'gsap-scrolltrigger-start-quiz',
  level: 'J',
  question:
    'Экран высотой 400 px, блок начинается на 1000 px от верха страницы и высотой 200 px. При какой прокрутке (scrollTop) стартует анимация со `start: "top 80%"`?',
  code: `gsap.to(box, { x: 200, scrollTrigger: { trigger: box, start: 'top 80%' } });`,
  options: [
    {
      text: '680 px: верх блока (он на 1000 px) должен оказаться на 80% высоты экрана, то есть на 320 px от верха окна',
      correct: true,
      explain:
        'Первое слово — сторона **триггера**, второе — сторона **экрана**. Нужно, чтобы они совпали: 1000 − прокрутка = 320 (80% от 400), отсюда прокрутка = 1000 − 320 = 680. Это формула `верх блока + смещение стороны блока − смещение стороны экрана`.',
    },
    {
      text: '800 px: 80% от 1000',
      explain: 'Проценты в `top 80%` относятся не к положению блока, а к высоте **экрана**: 80% от 400 это 320 px. Положение блока (1000) в проценты не переводится.',
    },
    {
      text: '1000 px: анимация стартует, когда верх блока дойдёт до верха экрана',
      explain: 'Так было бы при `start: "top top"`. У `"top 80%"` вторая половина другая: не верх экрана, а точка на 80% его высоты, поэтому анимация стартует раньше.',
    },
    {
      text: '320 px: 80% от высоты экрана',
      explain: '320 px — это положение линии на экране, а не значение прокрутки. Прокрутку находим, совмещая линию с блоком: блок на 1000 px, линия на 320 px от верха окна, значит прокрутить нужно на 1000 − 320 = 680.',
    },
  ],
});

export const pinQuiz = quiz({
  id: 'gsap-scrolltrigger-pin-quiz',
  level: 'M',
  question:
    'Блок высотой 200 px закреплён: `pin: true`, `start: "top 80%"`, `end: "+=500"`. Какой высоты получится обёртка `pin-spacer` и что случится с содержимым страницы ниже блока?',
  options: [
    {
      text: '700 px; всё, что ниже блока, сдвинется вниз на 500 px, потому что страница стала длиннее на время закрепления',
      correct: true,
      explain:
        'ScrollTrigger оборачивает блок в `pin-spacer` и добавляет ему отступ на длину закрепления: 200 + 500 = 700. Пока вы прокручиваете эти 500 px, сам блок стоит на месте, а место под него в потоке уже зарезервировано. Поэтому закрепление всегда удлиняет страницу.',
    },
    {
      text: '200 px; блок просто «приклеивается», и ничего больше не меняется',
      explain: 'Если высота не изменится, то после закрепления следующий блок оказался бы под закреплённым: он уехал бы вверх вместе с прокруткой, пока блок стоит. Именно для этого `pin-spacer` и нужен.',
    },
    {
      text: '500 px; обёртка занимает только длину закрепления',
      explain: 'Обёртка содержит и сам блок (200 px), и дополнительный отступ на длину закрепления (500 px): 700 px.',
    },
    {
      text: '700 px, но содержимое не сдвигается: места под него оставлено заранее',
      explain: 'Место под содержимое как раз и «сдвигается»: страница становится длиннее на 500 px. Если закрепить блок посреди страницы, нижняя часть уедет вниз на эти 500 px (`pinSpacing: false` убрал бы отступ, но тогда нижний контент наползает на закреплённый блок).',
    },
  ],
});

export const scrubQuiz = quiz({
  id: 'gsap-scrolltrigger-scrub-quiz',
  level: 'M',
  question: 'Что сделает `toggleActions: "play none none reverse"`, если рядом задан `scrub: true`?',
  code: `gsap.to(box, {
  x: 200,
  scrollTrigger: { trigger: box, start: 'top 80%', end: '+=300', scrub: true, toggleActions: 'play none none reverse' },
});`,
  options: [
    {
      text: 'Ничего: при `scrub` анимация целиком определяется прогрессом прокрутки, `toggleActions` не используется',
      correct: true,
      explain:
        'В режиме `scrub` ScrollTrigger сам ставит `progress` анимации в долю пути между `start` и `end`, и «включать» её по границам не нужно. Поле `toggleActions` читается только без `scrub`. Достаточно убрать лишнее.',
    },
    {
      text: 'Анимация проиграется целиком при входе и отмотается назад при выходе, а `scrub` игнорируется',
      explain: 'Наоборот: из двух режимов побеждает `scrub`. `toggleActions` без него даёт «запусти и играй по времени», `scrub` даёт «прогресс равен прокрутке».',
    },
    {
      text: 'Анимация будет привязана к прокрутке, а при выходе назад дополнительно отыграет `reverse`',
      explain: '`reverse` здесь нечему делать: при `scrub` анимация и так едет назад, когда прокрутка возвращается. Действия из `toggleActions` не вызываются вообще.',
    },
    {
      text: 'Ошибка при создании: два режима вместе недопустимы',
      explain: 'Ошибки не будет, лишнее поле просто не читается. Поэтому такие конфликты легко не заметить.',
    },
  ],
});

export const scrubBox = exercise({
  id: 'gsap-scrolltrigger-scrub-box',
  title: 'Привязать анимацию к прокрутке',
  level: 'J',
  env: 'react',
  starter: `
${HEAD}
// scrubBox(box, scroller) -> твин. Блок едет вправо: x от 0 до 200, ease 'none'.
// Анимация привязана к прокрутке скроллера scroller и идёт, пока прокрутка пройдёт от start до end:
//   start — верх блока дошёл до 80% высоты экрана ('top 80%'),
//   end — через 300 px прокрутки после start.
// Сейчас блок просто едет по таймеру, прокрутка на него не влияет.
export function scrubBox(box, scroller) {
  return gsap.to(box, { x: 200, ease: 'none' });
}
`,
  solution: `
${HEAD}
export function scrubBox(box, scroller) {
  return gsap.to(box, {
    x: 200,
    ease: 'none',
    scrollTrigger: { trigger: box, scroller, start: 'top 80%', end: '+=300', scrub: true },
  });
}
`,
  tests:
    LAB +
    String.raw`
gsap.defaults({ lazy: false });
const LAYOUT = () => ({ triggerTop: 1000, triggerHeight: 200, viewport: 400 });
const x = (el) => gsap.getProperty(el, 'x');

it('создаёт ScrollTrigger с нужным диапазоном: старт 680, конец 980', () => {
  const { trigger, scroller } = lab(LAYOUT());
  scrubBox(trigger, scroller);
  const all = ScrollTrigger.getAll();
  expect(all).toHaveLength(1);
  expect(all[0].start).toBe(680);
  expect(all[0].end).toBe(980);
});

it('до start блок стоит на месте', () => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT());
  scrubBox(trigger, scroller);
  expect(x(trigger)).toBe(0);
  scrollTo(500);
  expect(x(trigger)).toBe(0);
  scrollTo(680);
  expect(x(trigger)).toBe(0);
});

it('внутри диапазона x равен доле пути · 200', () => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT());
  scrubBox(trigger, scroller);
  scrollTo(830);
  expect(x(trigger)).toBeCloseTo(100, 3);
  scrollTo(755);
  expect(x(trigger)).toBeCloseTo(50, 3);
  scrollTo(950);
  expect(x(trigger)).toBeCloseTo(180, 3);
});

it('после end блок на месте назначения, а при возврате едет назад', () => {
  const { trigger, scroller, scrollTo } = lab(LAYOUT());
  scrubBox(trigger, scroller);
  scrollTo(2000);
  expect(x(trigger)).toBeCloseTo(200, 3);
  scrollTo(830);
  expect(x(trigger)).toBeCloseTo(100, 3);
  scrollTo(0);
  expect(x(trigger)).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что нужно связать', text: 'Анимация — это отрезок времени, а прокрутка — число `scrollTop`. ScrollTrigger переводит одно в другое: берёт две точки прокрутки, `start` и `end`, и ставит прогресс анимации равным доле пройденного пути между ними.' },
      { title: 'Поле scrollTrigger', text: 'Любой твин принимает в `vars` объект `scrollTrigger`: GSAP создаст `ScrollTrigger`, привяжет к нему этот твин и сам остановит его таймер. `trigger` — элемент, от которого считается `start`, `scroller` — прокручиваемый блок (по умолчанию окно).', code: `scrollTrigger: { trigger: box, scroller, start: 'top 80%', end: '+=300', scrub: true }` },
      { title: 'start и end', text: '`"top 80%"`: верх блока совпадает с линией на 80% высоты экрана. `"+=300"`: конец через 300 px прокрутки **после start**. Для блока на 1000 px и экрана в 400 px получаются 680 и 980.' },
      { title: 'scrub: true', text: 'Без `scrub` анимация проигралась бы по таймеру при входе. `scrub: true` включает режим «прогресс равен прокрутке»: на середине пути блок сдвинут на 100 из 200, а при возврате назад едет обратно.' },
    ],
    mistakes: [
      'Не передать `scroller`: ScrollTrigger будет следить за прокруткой окна, а не за вашим блоком (в браузере это частая причина «ничего не происходит»).',
      'Забыть `ease: "none"`: при `scrub` кривая искажает связь «прокрутка → движение», и блок будто уезжает рывком.',
      'Задать `end: "300"` вместо `"+=300"`: это не «через 300 px после start», а абсолютное значение прокрутки 300.',
    ],
  },
  hints: [
    'Нужны `trigger`, `scroller`, `start`, `end` и `scrub` внутри поля `scrollTrigger`.',
    '`end: "+=300"` отсчитывается от start.',
    'Проверка: ScrollTrigger.getAll()[0].start должен быть 680.',
  ],
});

export const scrollRangeEx = exercise({
  id: 'gsap-scrolltrigger-scroll-range',
  title: 'Из строки "top 80%" в пиксели',
  level: 'M',
  env: 'react',
  starter: `
${HEAD}
// layout: { triggerTop, triggerHeight, viewport } в пикселях.
//   triggerTop — расстояние от начала страницы до верха триггера, viewport — высота экрана.
//
// offsetToPx(value, size) дана: переводит одну половину строки в пиксели.
//   'top' → 0, 'center' → size/2, 'bottom' → size, '80%' → 80% от size, '50' или 50 → 50,
//   'bottom-=40' → size − 40, 'top+=10%' → 10% от size.
function offsetToPx(value, size) {
  if (typeof value === 'number') return value;
  const eq = value.indexOf('=');
  let relative = 0;
  let base = value;
  if (eq >= 0) {
    relative = Number(value.charAt(eq - 1) + 1) * parseFloat(value.slice(eq + 1));
    if (value.indexOf('%') > eq) relative *= size / 100;
    base = value.slice(0, eq - 1);
  }
  const keywords = { top: 0, left: 0, center: 0.5, bottom: 1, right: 1 };
  const own = base in keywords ? keywords[base] * size : base.includes('%') ? (parseFloat(base) * size) / 100 : parseFloat(base) || 0;
  return relative + own;
}

// scrollRange(start, end, layout) -> { start, end } — значения прокрутки (scrollTop), при которых анимация
// стартует и заканчивается, как их считает ScrollTrigger.
//   start — строка 'сторона-триггера сторона-экрана' («top 80%»; вторая половина необязательна и равна '0») или число
//           (число — это уже значение прокрутки). Прокрутка = triggerTop + (сторона триггера) − (сторона экрана).
//   end   — то же; '+=N' или '+=N%' — прибавка к start (проценты — от высоты экрана); не задан — 'bottom top'.
//   Результаты округляются до целого (Math.round), end не меньше start. Прибавку '+=' ScrollTrigger добавляет к start
//   ещё до округления, а не к уже округлённому.
export function scrollRange(start, end, layout) {
  return { start: 0, end: 0 };
}
`,
  solution: `
${HEAD}
function offsetToPx(value, size) {
  if (typeof value === 'number') return value;
  const eq = value.indexOf('=');
  let relative = 0;
  let base = value;
  if (eq >= 0) {
    relative = Number(value.charAt(eq - 1) + 1) * parseFloat(value.slice(eq + 1));
    if (value.indexOf('%') > eq) relative *= size / 100;
    base = value.slice(0, eq - 1);
  }
  const keywords = { top: 0, left: 0, center: 0.5, bottom: 1, right: 1 };
  const own = base in keywords ? keywords[base] * size : base.includes('%') ? (parseFloat(base) * size) / 100 : parseFloat(base) || 0;
  return relative + own;
}

// Положение без округления: «+=» ScrollTrigger прибавляет к ещё не округлённому start
function toScrollRaw(value, layout) {
  if (typeof value === 'number') return value;
  const [local = '0', global = '0'] = value.split(/\\s+/);
  return layout.triggerTop + offsetToPx(local, layout.triggerHeight) - offsetToPx(global, layout.viewport);
}
const toScroll = (value, layout) => (typeof value === 'number' ? value : Math.round(toScrollRaw(value, layout)));

export function scrollRange(start, end, layout) {
  const from = toScroll(start, layout);
  const to = end === undefined || end === '' ? 'bottom top' : end;
  const relative = typeof to === 'string' && to.startsWith('+=');
  const until = relative ? Math.round(toScrollRaw(start, layout) + offsetToPx(to.slice(2), layout.viewport)) : toScroll(to, layout);
  return { start: from, end: Math.max(from, until) };
}
`,
  tests:
    LAB +
    String.raw`
const LAYOUTS = [
  { triggerTop: 1000, triggerHeight: 200, viewport: 400 },
  { triggerTop: 1500, triggerHeight: 333, viewport: 720 },
  { triggerTop: 800, triggerHeight: 90, viewport: 600 },
];

it('числа из урока: блок на 1000 px, высота 200, экран 400', () => {
  const layout = LAYOUTS[0];
  expect(scrollRange('top 80%', '+=300', layout)).toEqual({ start: 680, end: 980 });
  expect(scrollRange('top bottom', undefined, layout)).toEqual({ start: 600, end: 1200 });
  expect(scrollRange('center center', 'bottom top', layout)).toEqual({ start: 900, end: 1200 });
  expect(scrollRange('top 80%', '+=100%', layout)).toEqual({ start: 680, end: 1080 });
  expect(scrollRange('top 80%', '+=12.5', layout)).toEqual({ start: 680, end: 693 });
});

it('половина строки без второго слова: «top» значит «top 0»', () => {
  expect(scrollRange('top', '+=100', LAYOUTS[0])).toEqual({ start: 1000, end: 1100 });
  expect(scrollRange('center', '+=100', LAYOUTS[0])).toEqual({ start: 1100, end: 1200 });
});

it('число — это уже прокрутка, а «+=» отсчитывается от start', () => {
  expect(scrollRange(120, '+=300', LAYOUTS[0])).toEqual({ start: 120, end: 420 });
  expect(scrollRange(120, 900, LAYOUTS[0])).toEqual({ start: 120, end: 900 });
});

it('end не бывает меньше start', () => {
  const r = scrollRange('top top', 'top bottom', LAYOUTS[0]);
  expect(r.end).toBe(r.start);
});

it('совпадает с настоящим ScrollTrigger на сотнях сочетаний', () => {
  const starts = ['top bottom', 'top center', 'top top', 'center center', 'bottom top', 'top 80%', 'top 20%', 'bottom 50%', 'center 75%',
    'top+=50 center', 'top bottom-=100', 'top 100px', 'top top+=30', 'bottom-=40 top+=20', '80% 50%', '20px 10px', 'top -50', 'bottom+=10% top+=5%', 'center', 120];
  const ends = [undefined, '+=300', '+=100%', '+=50%', '+=33%', 'bottom top', 'bottom center', 'center center', 'top top', 'bottom 80%', 900];
  let checked = 0;
  for (const layout of LAYOUTS) {
    for (const start of starts) {
      for (const end of ends) {
        const { trigger, scroller } = lab(layout);
        const vars = { trigger, scroller, start };
        if (end !== undefined) vars.end = end;
        const real = ScrollTrigger.create(vars);
        const mine = scrollRange(start, end, layout);
        const label = JSON.stringify([start, end, layout.viewport]);
        expect(mine.start, 'start ' + label).toBeCloseTo(real.start, 1);
        expect(mine.end, 'end ' + label).toBeCloseTo(real.end, 1);
        real.kill();
        checked++;
      }
    }
  }
  expect(checked).toBe(660);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что значит «сторона блока» и «сторона экрана»', text: 'В `"top 80%"` первое слово — точка на **блоке** (его верх), второе — линия на **экране** (80% его высоты). Анимация стартует, когда эта точка блока окажется на этой линии. Остаётся найти прокрутку, при которой так будет.' },
      { title: 'Формула', text: 'Блок стоит на `triggerTop` от начала страницы, его точка — на `triggerTop + local` (local — смещение стороны блока в пикселях). Линия на экране — `global` пикселей от верха окна. Совместить их можно прокруткой `triggerTop + local − global`. Для блока на 1000, высоты 200 и экрана 400 при `"top 80%"`: 1000 + 0 − 320 = 680.', code: `start = triggerTop + local - global` },
      { title: 'Разобрать каждую половину', text: '`offsetToPx` уже умеет переводить одну половину в пиксели. Ваша работа: разделить строку по пробелу, первую половину считать от высоты блока, вторую от высоты экрана, второе слово по умолчанию `"0"`. Не забудьте округлить результат: ScrollTrigger работает с целыми пикселями.' },
      { title: 'end', text: '`"+=300"` — не положение, а длина: `start + 300`. Проценты в `"+=100%"` считаются от высоты **экрана**. Если `end` не задан, это `"bottom top"` (низ блока дошёл до верха экрана). Наконец, `end` не может быть раньше `start`.' },
    ],
    mistakes: [
      'Считать проценты от положения блока на странице: они всегда от высоты блока (первая половина) или экрана (вторая половина).',
      'Складывать `local` и `global` с одним знаком: экранная линия вычитается, потому что чем ниже она, тем раньше (при меньшей прокрутке) блок до неё доедет.',
      'Считать `"+=300"` от начала страницы, а не от start.',
    ],
  },
  hints: [
    'Разделите строку `value.split(/\\s+/)`; пропущенное второе слово — `"0"`.',
    'Первую половину переводите с `layout.triggerHeight`, вторую с `layout.viewport`.',
    'Для end с «+=» возьмите `offsetToPx(end.slice(2), layout.viewport)` и прибавьте к уже посчитанному start.',
  ],
});

export const refreshBug = exercise({
  id: 'gsap-scrolltrigger-refresh-bug',
  title: 'Конец диапазона остаётся старым после ресайза',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
${HEAD}
// revealOnScroll(box, scroller) -> ScrollTrigger. Диапазон: от «верх блока на 80% экрана» до «прокрутка на высоту блока».
// То есть end — start + высота блока.
//
// Баг: пользователь повернул телефон (или в блок дорисовалась картинка), блок стал выше, ScrollTrigger пересчитал
// раскладку (refresh), а конец диапазона остался прежним. Анимация заканчивается слишком рано.
export function revealOnScroll(box, scroller) {
  const height = box.getBoundingClientRect().height;
  return ScrollTrigger.create({ trigger: box, scroller, start: 'top 80%', end: '+=' + height });
}
`,
  solution: `
${HEAD}
export function revealOnScroll(box, scroller) {
  return ScrollTrigger.create({
    trigger: box,
    scroller,
    start: 'top 80%',
    // Функция вызывается при каждом refresh: высота читается заново
    end: () => '+=' + box.getBoundingClientRect().height,
  });
}
`,
  tests:
    LAB +
    String.raw`
it('сначала: start 680, end 880 (блок высотой 200)', () => {
  const layout = { triggerTop: 1000, triggerHeight: 200, viewport: 400 };
  const { trigger, scroller } = lab(layout);
  const st = revealOnScroll(trigger, scroller);
  expect(st.start).toBe(680);
  expect(st.end).toBe(880);
});

it('блок стал выше → после refresh конец отодвинулся', () => {
  const layout = { triggerTop: 1000, triggerHeight: 200, viewport: 400 };
  const { trigger, scroller } = lab(layout);
  const st = revealOnScroll(trigger, scroller);
  layout.triggerHeight = 500;
  ScrollTrigger.refresh();
  expect(st.start).toBe(680);
  expect(st.end).toBe(1180);
});

it('блок стал ниже → конец приблизился', () => {
  const layout = { triggerTop: 1000, triggerHeight: 200, viewport: 400 };
  const { trigger, scroller } = lab(layout);
  const st = revealOnScroll(trigger, scroller);
  layout.triggerHeight = 80;
  ScrollTrigger.refresh();
  expect(st.end).toBe(760);
});

it('и начало пересчитывается, когда над блоком появилось место', () => {
  const layout = { triggerTop: 1000, triggerHeight: 200, viewport: 400 };
  const { trigger, scroller } = lab(layout);
  const st = revealOnScroll(trigger, scroller);
  layout.triggerTop = 1300;
  ScrollTrigger.refresh();
  expect(st.start).toBe(980);
  expect(st.end).toBe(1180);
});

it('это настоящий ScrollTrigger на заданном блоке', () => {
  const layout = { triggerTop: 1000, triggerHeight: 200, viewport: 400 };
  const { trigger, scroller } = lab(layout);
  const st = revealOnScroll(trigger, scroller);
  expect(st.trigger).toBe(trigger);
  expect(ScrollTrigger.getAll()).toHaveLength(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считается когда', text: 'Строка `"top 80%"` ScrollTrigger разбирает заново при каждом `refresh()`: он снова измеряет блок и экран. А вот `"+=" + height` — это уже готовая строка `"+=200"`: число `200` вы прочитали один раз, при создании.' },
      { title: 'Когда происходит refresh', text: 'ScrollTrigger делает `refresh()` сам при изменении размера окна и после полной загрузки страницы. Он не знает, что в блок дорисовалась картинка или шрифт сменил высоту строк, поэтому в таких случаях `ScrollTrigger.refresh()` зовут вручную.' },
      { title: 'Исправление: значение-функция', text: 'В `start`, `end` и многих других полях можно передать **функцию**. ScrollTrigger вызывает её при каждом refresh и берёт свежий результат. Поэтому `end: () => "+=" + высота` всегда соответствует текущей высоте.', code: `end: () => '+=' + box.getBoundingClientRect().height` },
      { title: 'Проверка', text: 'Тест меняет размеры блока и вызывает `ScrollTrigger.refresh()`. Если конец диапазона следует за блоком, всё исправлено. Начало («top 80%») обновлялось и раньше: это строка, которую ScrollTrigger разбирает при каждом refresh.' },
    ],
    mistakes: [
      'Считать всё один раз при создании: размеры страницы меняются (ресайз, шрифты, картинки, адаптивная вёрстка), а прочитанное число нет.',
      'Вызывать `ScrollTrigger.refresh()` на каждый кадр прокрутки: пересчёт дорогой, зовите его при реальных изменениях раскладки.',
      'Пересоздавать ScrollTrigger при ресайзе вместо функций-значений: лишний код и риск утечек.',
    ],
  },
  hints: [
    'Что в `end` вычисляется один раз, а что при каждом refresh?',
    'ScrollTrigger принимает функцию вместо строки в `start` и `end`.',
    'Высоту нужно читать внутри этой функции.',
  ],
});

export const snapEx = exercise({
  id: 'gsap-scrolltrigger-snap',
  title: 'Куда доедет snap',
  level: 'M',
  env: 'react',
  starter: `
${HEAD}
// snapTo(value, snap, direction) -> число. Точка привязки для progress = value (0..1), как у  snap  в ScrollTrigger.
//   snap — шаг (0.25 → точки 0, 0.25, 0.5, 0.75, 1) или массив точек ([0, 0.3, 1]).
//   direction — куда прокручивали: 1 вниз, -1 вверх, 0 — не известно.
//
// Без направления: ближайшая точка.
// Шаг и направление: ближайшая точка берётся, если она лежит «по ходу прокрутки» (или почти совпала с value,
//   в пределах 0.001). Иначе — ближайшая точка к value ± шаг (вперёд для 1, назад для -1).
// Массив и направление: при 1 первая точка, которая не меньше value - 0.001 (нет такой — последняя);
//   при -1 последняя точка, которая не больше value + 0.001 (нет такой — первая).
export function snapTo(value, snap, direction) {
  return value;
}
`,
  solution: `
${HEAD}
export function snapTo(value, snap, direction = 0) {
  const threshold = 0.001;
  if (Array.isArray(snap)) {
    const points = snap.slice().sort((a, b) => a - b);
    if (!direction) {
      let best = points[0];
      for (const p of points) if (Math.abs(p - value) < Math.abs(best - value)) best = p;
      return best;
    }
    if (direction > 0) {
      const v = value - threshold;
      for (const p of points) if (p >= v) return p;
      return points[points.length - 1];
    }
    const v = value + threshold;
    for (let i = points.length - 1; i >= 0; i--) if (points[i] <= v) return points[i];
    return points[0];
  }
  const nearest = (v) => Math.round(v / snap) * snap;
  const snapped = nearest(value);
  if (!direction || Math.abs(snapped - value) < threshold || snapped - value < 0 === direction < 0) return snapped;
  return nearest(direction < 0 ? value - snap : value + snap);
}
`,
  tests: String.raw`
it('числа из урока: шаг 0.25', () => {
  expect(snapTo(0.3, 0.25, 0)).toBeCloseTo(0.25, 9);
  expect(snapTo(0.3, 0.25, 1)).toBeCloseTo(0.5, 9);
  expect(snapTo(0.3, 0.25, -1)).toBeCloseTo(0.25, 9);
  expect(snapTo(0.6, 0.25, 1)).toBeCloseTo(0.75, 9);
  expect(snapTo(0.6, 0.25, -1)).toBeCloseTo(0.5, 9);
});

it('почти на точке остаётся на ней при любом направлении', () => {
  for (const d of [0, 1, -1]) {
    expect(snapTo(0.5, 0.25, d)).toBeCloseTo(0.5, 9);
    expect(snapTo(0.2504, 0.25, d)).toBeCloseTo(0.25, 9);
  }
});

it('массив точек: вперёд — следующая, назад — предыдущая', () => {
  expect(snapTo(0.2, [0, 0.4, 1], 1)).toBe(0.4);
  expect(snapTo(0.2, [0, 0.4, 1], -1)).toBe(0);
  expect(snapTo(0.2, [0, 0.4, 1], 0)).toBe(0);
  expect(snapTo(0.25, [0, 0.4, 1], 0)).toBe(0.4);
  expect(snapTo(0.9, [0, 0.4], 1)).toBe(0.4);
  expect(snapTo(0.9, [0.5, 1], 1)).toBe(1);
  expect(snapTo(0.1, [0.5, 1], -1)).toBe(0.5);
});

it('точки массива можно перечислить в любом порядке', () => {
  expect(snapTo(0.2, [1, 0, 0.4], 1)).toBe(0.4);
  expect(snapTo(0.7, [1, 0, 0.4], -1)).toBe(0.4);
});

it('совпадает с ScrollTrigger.snapDirectional на сетке значений', () => {
  const snaps = [0.25, 0.1, 1 / 3, [0, 0.4, 1], [0.2, 0.5, 0.9], [0, 1]];
  for (const snap of snaps) {
    const real = ScrollTrigger.snapDirectional(snap);
    for (let value = 0; value <= 1.0001; value += 0.0125) {
      for (const direction of [0, 1, -1]) {
        expect(snapTo(value, snap, direction), JSON.stringify([snap, value, direction])).toBeCloseTo(real(value, direction), 9);
      }
    }
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает snap', text: 'После того как прокрутка остановилась, ScrollTrigger доводит `progress` до ближайшей «точки привязки»: так секции встают ровно. Нужно решить, какую точку считать ближайшей.' },
      { title: 'Без направления', text: 'Шаг `0.25`: точки лежат через 0.25. Для 0.3 ближайшая 0.25 (`Math.round(0.3 / 0.25) · 0.25`). Для массива берём точку с минимальным расстоянием.' },
      { title: 'Направление', text: 'Если вы прокручивали вниз и остановились на 0.3, было бы странно откатываться на 0.25: ScrollTrigger довозит «вперёд», до 0.5. Правило: ближайшая точка годится, если лежит по ходу прокрутки; иначе берём ближайшую к `value ± шаг`.' },
      { title: 'Массив', text: 'Для массива всё проще: при движении вниз первая точка не меньше `value`, при движении вверх последняя не больше. Небольшой запас в 0.001 нужен, чтобы остановка прямо на точке не прыгала на соседнюю из-за погрешности чисел.' },
    ],
    mistakes: [
      'Забыть запас: после снапа прогресс равен точке с точностью до погрешности, и без запаса следующий снап прыгнул бы на соседнюю точку.',
      'Не отсортировать массив точек: ScrollTrigger сортирует, и вы должны так же.',
      'Считать, что направление «вниз» — это отрицательное число: вниз `1`, вверх `-1`.',
    ],
  },
  hints: [
    'Для шага сначала найдите `nearest = Math.round(value / snap) * snap`.',
    'Если nearest лежит против хода прокрутки, повторите расчёт для value + snap (вниз) или value − snap (вверх).',
    'Массив: сначала `slice().sort(...)`, потом `find`.',
  ],
});

export const createScrollTriggerEx = exercise({
  id: 'gsap-scrolltrigger-create',
  title: '🔧 Свой мини-ScrollTrigger',
  level: 'S',
  env: 'react',
  starter: `
${HEAD}
// createScrollTrigger({ start, end, toggleActions, onEnter, onLeave, onEnterBack, onLeaveBack, onUpdate, onAction })
// -> { update(scroll), progress, isActive, direction, start, end }.
//
// start и end — уже посчитанные значения прокрутки (числа), start > 0. update(scroll) вызывают при каждом
// изменении прокрутки. Повторяет то, что делает настоящий ScrollTrigger:
//   progress = доля пути от start до end, зажатая в 0..1;
//   isActive — progress строго между 0 и 1; direction — 1, если progress вырос, и -1, если уменьшился
//   (до первого движения 0).
//   Если progress не изменился, update ничего не делает.
//   Иначе обновляются progress, isActive, direction и вызывается onUpdate(self).
//   Если при этом «состояние» сменилось (progress стал или перестал быть нулём, либо дошёл до единицы или ушёл
//   от неё), сработают колбэки.
//
// Колбэки: onEnter — вошли вперёд (прогресс стал больше 0), onLeave — вышли вперёд (дошёл до 1),
//   onEnterBack — вошли назад (ушёл с 1), onLeaveBack — вышли назад (вернулся к 0).
//   Если одним прыжком проскочили границу целиком (с «до начала» сразу на «после конца» или обратно),
//   сработают оба: сначала вход, затем выход (onEnter, onLeave) или (onEnterBack, onLeaveBack).
//   Порядок: onAction (если есть), onUpdate, потом колбэки.
//
// toggleActions — строка из четырёх слов «вход выход вход-назад выход-назад», по умолчанию 'play none none none'.
//   При смене состояния вызывается onAction(слово), если оно не 'none'. Слово берётся по первому событию,
//   но если границу проскочили целиком, а слово «выхода» не 'none', берётся оно.
export function createScrollTrigger(config) {
  const self = { progress: 0, isActive: false, direction: 0, start: config.start, end: config.end, update() {} };
  return self;
}
`,
  solution: `
${HEAD}
export function createScrollTrigger(config) {
  const { start, end, toggleActions = 'play none none none', onEnter, onLeave, onEnterBack, onLeaveBack, onUpdate, onAction } = config;
  const callbacks = [onEnter, onLeave, onEnterBack, onLeaveBack];
  const words = toggleActions.split(' ');
  const self = {
    progress: 0,
    isActive: false,
    direction: 0,
    start,
    end,
    update(scroll) {
      const p = (scroll - start) / (end - start);
      const progress = p < 0 ? 0 : p > 1 ? 1 : p || 0;
      const prev = self.progress;
      if (progress === prev) return;
      const isActive = progress > 0 && progress < 1;
      const wasActive = prev > 0 && prev < 1;
      const toggled = isActive !== wasActive;
      const changed = toggled || !!progress !== !!prev;
      self.direction = progress > prev ? 1 : -1;
      self.progress = progress;
      self.isActive = isActive;
      let state = -1;
      if (changed) {
        state = progress && !prev ? 0 : progress === 1 ? 1 : prev === 1 ? 2 : 3;
        const word = (!toggled && words[state + 1] !== 'none' && words[state + 1]) || words[state];
        if (word && word !== 'none') onAction?.(word);
      }
      onUpdate?.(self);
      if (changed) {
        callbacks[state]?.(self);
        if (!toggled) callbacks[progress === 1 ? 1 : 3]?.(self);
      }
    },
  };
  return self;
}
`,
  tests:
    LAB +
    String.raw`
const range = { start: 680, end: 980 };
const make = (extra = {}) => {
  const log = [];
  const t = createScrollTrigger({
    ...range,
    ...extra,
    onEnter: () => log.push('onEnter'),
    onLeave: () => log.push('onLeave'),
    onEnterBack: () => log.push('onEnterBack'),
    onLeaveBack: () => log.push('onLeaveBack'),
    onAction: (a) => log.push('action:' + a),
  });
  return { t, log };
};

it('до start ничего не происходит', () => {
  const { t, log } = make();
  t.update(0);
  t.update(500);
  t.update(680);
  expect(log).toEqual([]);
  expect(t.progress).toBe(0);
  expect(t.isActive).toBe(false);
  expect(t.direction).toBe(0);
});

it('без toggleActions на входе играет анимация, больше ничего', () => {
  const { t, log } = make();
  t.update(755);
  t.update(2000);
  t.update(900);
  t.update(100);
  expect(log).toEqual(['action:play', 'onEnter', 'onLeave', 'onEnterBack', 'onLeaveBack']);
});

it('вход, движение внутри, выход, возврат и выход назад', () => {
  const { t, log } = make({ toggleActions: 'play pause resume reverse' });
  t.update(755);
  expect(t.progress).toBeCloseTo(0.25, 9);
  expect(t.isActive).toBe(true);
  expect(t.direction).toBe(1);
  expect(log).toEqual(['action:play', 'onEnter']);
  log.length = 0;
  t.update(830);
  expect(log).toEqual([]);
  t.update(1200);
  expect(t.progress).toBe(1);
  expect(t.isActive).toBe(false);
  expect(log).toEqual(['action:pause', 'onLeave']);
  log.length = 0;
  t.update(900);
  expect(t.direction).toBe(-1);
  expect(log).toEqual(['action:resume', 'onEnterBack']);
  log.length = 0;
  t.update(100);
  expect(log).toEqual(['action:reverse', 'onLeaveBack']);
});

it('onUpdate срабатывает при каждом изменении progress, перед колбэками', () => {
  const order = [];
  const t = createScrollTrigger({ ...range, onUpdate: (self) => order.push('u' + self.progress.toFixed(2)), onEnter: () => order.push('enter'), onLeave: () => order.push('leave') });
  t.update(500);
  t.update(755);
  t.update(830);
  t.update(830);
  t.update(2000);
  expect(order).toEqual(['u0.25', 'enter', 'u0.50', 'u1.00', 'leave']);
});

it('рывок через весь диапазон: вход, затем выход; действие — выхода, если оно задано', () => {
  const a = make({ toggleActions: 'play none none none' });
  a.t.update(5000);
  expect(a.log).toEqual(['action:play', 'onEnter', 'onLeave']);
  const b = make({ toggleActions: 'play complete none none' });
  b.t.update(5000);
  expect(b.log).toEqual(['action:complete', 'onEnter', 'onLeave']);
  b.log.length = 0;
  b.t.update(0);
  expect(b.log).toEqual(['onEnterBack', 'onLeaveBack']);
});

it('совпадает с настоящим ScrollTrigger на случайных прокрутках', () => {
  let seed = 11;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ACTIONS = ['play none none none', 'play pause resume reverse', 'restart none none reset', 'play none none reverse', 'none play none none', 'play complete reverse none'];
  const layout = { triggerTop: 1000, triggerHeight: 200, viewport: 400 };
  for (let run = 0; run < 40; run++) {
    const toggleActions = ACTIONS[run % ACTIONS.length];
    const { scroller, trigger, scrollTo } = lab(layout);
    const real = [];
    const tween = gsap.to({ v: 0 }, { v: 1, paused: true });
    for (const name of ['play', 'pause', 'resume', 'reverse', 'restart']) tween[name] = () => (real.push('action:' + name), tween);
    const st = ScrollTrigger.create({
      scroller, start: 680, end: 980, animation: tween, toggleActions,
      onUpdate: (s) => real.push('u' + s.progress.toFixed(3)),
      onEnter: () => real.push('onEnter'), onLeave: () => real.push('onLeave'),
      onEnterBack: () => real.push('onEnterBack'), onLeaveBack: () => real.push('onLeaveBack'),
    });
    const mine = [];
    const t = createScrollTrigger({
      start: 680, end: 980, toggleActions,
      onUpdate: (s) => mine.push('u' + s.progress.toFixed(3)),
      onEnter: () => mine.push('onEnter'), onLeave: () => mine.push('onLeave'),
      onEnterBack: () => mine.push('onEnterBack'), onLeaveBack: () => mine.push('onLeaveBack'),
      // reset и complete настоящий ScrollTrigger выполняет через restart/pause: так их и видит подмена
      onAction: (a) => (a === 'reset' ? mine.push('action:restart', 'action:pause') : mine.push('action:' + (a === 'complete' ? 'pause' : a))),
    });
    for (let i = 0; i < 12; i++) {
      const y = Math.round(random() * 2500);
      real.length = 0;
      mine.length = 0;
      scrollTo(y);
      t.update(y);
      expect(mine, toggleActions + ' → ' + y).toEqual(real);
      expect(t.progress).toBeCloseTo(st.progress, 9);
      expect(t.direction).toBe(st.direction || 0);
      expect(t.isActive).toBe(!!st.isActive);
    }
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Состояние — это progress', text: 'Всё, что делает ScrollTrigger, выводится из одного числа: `progress` — доля пути от `start` до `end`, зажатая в 0..1. «Внутри» значит 0 < progress < 1, «до» — 0, «после» — 1. Если новый progress равен старому, делать нечего.' },
      { title: 'Четыре события по смене progress', text: 'Вход вперёд: progress был 0 и стал больше. Выход вперёд: стал 1. Вход назад: был 1 и стал меньше. Выход назад: стал 0. Так получается `state` = 0, 1, 2 или 3, и по нему берутся колбэк и слово из `toggleActions`.', code: `state = progress && !prev ? 0 : progress === 1 ? 1 : prev === 1 ? 2 : 3` },
      { title: 'Рывок через всё', text: 'Если пользователь резко прокрутил от «до» к «после» (или обратно), `isActive` до и после одинаково `false`: границу не «потрогали», а проскочили. Тогда срабатывают оба колбэка, вход и выход, в таком порядке. А слово из `toggleActions` берётся «выхода», если оно задано, иначе «входа»: так `play none none none` всё равно запустит анимацию.' },
      { title: 'Порядок вызовов', text: 'Настоящий ScrollTrigger сначала применяет действие к анимации, потом зовёт `onUpdate`, потом колбэки. Тест сверяет ваш порядок с настоящим на сотнях случайных прокруток.' },
    ],
    mistakes: [
      'Сравнивать прокрутку с `start` и `end` напрямую вместо progress: на границах и при `start === end` появляются расхождения.',
      'Вызывать колбэк при каждом `update`, а не только при смене состояния: `onEnter` сработал бы на каждый пиксель внутри диапазона.',
      'Забыть второй колбэк при рывке через весь диапазон.',
    ],
  },
  hints: [
    'Сначала вычислите progress и сравните с прошлым: если не изменился, выходите.',
    '`const toggled = isActive !== wasActive` отличает обычный вход от рывка через диапазон.',
    'Колбэки лежат в массиве `[onEnter, onLeave, onEnterBack, onLeaveBack]`, индекс — `state`.',
  ],
});

export const scrollDemo = playground({
  id: 'gsap-scrolltrigger-demo',
  env: 'react',
  title: 'Настоящий ScrollTrigger: прокручивайте блок, меняйте start, pin и режим',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const root = useRef(null);
  const readout = useRef(null);
  const [start, setStart] = useState('top 80%');
  const [pin, setPin] = useState(false);
  const [mode, setMode] = useState('scrub');

  useLayoutEffect(() => {
    const scroller = root.current.querySelector('.scroller');
    const box = root.current.querySelector('.box');
    const ctx = gsap.context(() => {
      const tween = gsap.to(box.querySelector('.bar'), { width: '100%', ease: 'none', duration: 1, paused: true });
      ScrollTrigger.create({
        trigger: box,
        scroller,
        start,
        end: '+=300',
        pin,
        markers: true,
        animation: tween,
        scrub: mode === 'scrub' ? true : undefined,
        toggleActions: 'play none none reverse',
        onUpdate: (self) => {
          readout.current.textContent =
            'scrollTop ' + Math.round(scroller.scrollTop) + ' · start ' + Math.round(self.start) + ' · end ' + Math.round(self.end) +
            ' · progress ' + self.progress.toFixed(2);
        },
      });
    }, root);
    scroller.scrollTop = 0;
    readout.current.textContent = 'Прокрутите блок ниже';
    return () => ctx.revert();
  }, [start, pin, mode]);

  const field = { marginRight: 12, display: 'inline-block', marginBottom: 6 };
  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={field}>start{' '}
        <select value={start} onChange={(e) => setStart(e.target.value)}>
          {['top bottom', 'top 80%', 'top center', 'top top', 'center center'].map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label style={field}>
        <input type="checkbox" checked={pin} onChange={(e) => setPin(e.target.checked)} /> pin
      </label>
      <label style={field}>режим{' '}
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="scrub">scrub</option>
          <option value="toggle">toggleActions</option>
        </select>
      </label>
      <div ref={readout} style={{ font: '12px monospace', marginBottom: 6, minHeight: 16 }} />
      <div className="scroller" style={{ height: 260, overflow: 'auto', position: 'relative', border: '2px solid #888', borderRadius: 8 }}>
        <div style={{ height: 420, padding: 16, color: '#667' }}>↓ Прокручивайте этот блок вниз</div>
        <div className="box" style={{ height: 110, margin: '0 16px', border: '2px solid #5b5bf6', borderRadius: 8, background: '#fff', position: 'relative', overflow: 'hidden' }}>
          <div className="bar" style={{ width: 0, height: '100%', background: '#ececfe' }} />
          <b style={{ position: 'absolute', left: 8, top: 6, color: '#222' }}>.box</b>
        </div>
        <div style={{ height: 900, padding: 16, color: '#667' }}>Конец страницы</div>
      </div>
    </div>
  );
}
`,
});

export const verticalDemo = playground({
  id: 'gsap-scrolltrigger-vertical-demo',
  env: 'react',
  title: 'Вертикальная прокрутка: полоса прогресса, параллакс и появление карточек (batch)',
  code: `
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const root = useRef(null);

  useLayoutEffect(() => {
    const scroller = root.current.querySelector('.scroller');
    const ctx = gsap.context(() => {
      // 1. Полоса прогресса: от начала до конца всего содержимого, scrub привязывает её к прокрутке
      gsap.to('.progress', {
        scaleX: 1,
        ease: 'none',
        scrollTrigger: { scroller, trigger: '.content', start: 'top top', end: 'bottom bottom', scrub: true },
      });

      // 2. Параллакс: фон едет медленнее страницы (пока блок проходит экран, фон сдвигается на 40%)
      gsap.fromTo('.bg', { yPercent: -20 }, {
        yPercent: 20,
        ease: 'none',
        scrollTrigger: { scroller, trigger: '.hero', start: 'top bottom', end: 'bottom top', scrub: true },
      });

      // 3. Карточки появляются по мере входа в экран; те, что вошли вместе, идут каскадом
      gsap.set('.card', { autoAlpha: 0, y: 30 });
      ScrollTrigger.batch('.card', {
        scroller,
        start: 'top 90%',
        onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.5 }),
        onLeaveBack: (batch) => gsap.to(batch, { autoAlpha: 0, y: 30, duration: 0.3 }),
      });
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ height: 6, background: '#e4e4ee', borderRadius: 3, marginBottom: 8, overflow: 'hidden' }}>
        <div className="progress" style={{ height: '100%', background: '#5b5bf6', transformOrigin: 'left', transform: 'scaleX(0)' }} />
      </div>
      <div className="scroller" style={{ height: 280, overflow: 'auto', border: '2px solid #888', borderRadius: 8, position: 'relative' }}>
        <div className="content">
          <div className="hero" style={{ height: 180, position: 'relative', overflow: 'hidden', background: '#222' }}>
            <div className="bg" style={{ position: 'absolute', inset: '-40% 0', background: 'linear-gradient(#5b5bf6, #feca57)' }} />
            <b style={{ position: 'relative', color: '#fff', padding: 16, display: 'block' }}>Параллакс: фон едет медленнее</b>
          </div>
          <div style={{ padding: 16, display: 'grid', gap: 12 }}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="card" style={{ padding: 18, borderRadius: 8, background: '#f1f1fb', color: '#223' }}>Карточка {n}</div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
`,
});

export const horizontalDemo = playground({
  id: 'gsap-scrolltrigger-horizontal-demo',
  env: 'react',
  title: 'Горизонтальная прокрутка: секция закреплена, содержимое едет вбок',
  code: `
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
// Песочница при загрузке растёт по высоте. На сенсорных экранах ScrollTrigger по умолчанию не пересчитывается,
// если высота окна изменилась меньше чем на четверть (так он не дёргается от панели адреса) — центр съехал бы
ScrollTrigger.config({ ignoreMobileResize: false });

export default function App() {
  const root = useRef(null);

  useLayoutEffect(() => {
    const section = root.current.querySelector('.section');
    const track = root.current.querySelector('.track');
    const ctx = gsap.context(() => {
      // На сколько нужно сдвинуть ленту, чтобы показать её конец. Функция: пересчитывается при refresh
      const distance = () => track.scrollWidth - section.clientWidth;

      gsap.to(track, {
        x: () => -distance(),
        ease: 'none',
        scrollTrigger: {
          // scroller не указан: прокручивается окно (здесь — сама песочница, как страница сайта)
          trigger: section,
          start: 'center center',          // закрепить, когда центр секции дойдёт до центра окна
          end: () => '+=' + distance(),   // вертикальной прокрутки ровно столько, на сколько едет лента
          pin: true,                       // секция стоит на месте, пока лента едет
          scrub: true,
          invalidateOnRefresh: true,       // при ресайзе пересчитать x
        },
      });
    }, root);
    return () => ctx.revert();
  }, []);

  const panel = { flex: '0 0 25%', display: 'grid', placeItems: 'center', fontSize: 28, fontWeight: 700, color: '#fff' };
  return (
    <div ref={root} style={{ fontFamily: 'system-ui' }}>
      <div style={{ height: 300, opacity: 0.7 }}>↓ Прокручивайте вниз прямо над песочницей: лента поедет вбок</div>
      <div className="section" style={{ height: 260, overflow: 'hidden', borderRadius: 8 }}>
        <div className="track" style={{ display: 'flex', width: '400%', height: '100%' }}>
          <div style={{ ...panel, background: '#5b5bf6' }}>1</div>
          <div style={{ ...panel, background: '#1dd1a1' }}>2</div>
          <div style={{ ...panel, background: '#ee5253' }}>3</div>
          <div style={{ ...panel, background: '#feca57', color: '#222' }}>4</div>
        </div>
      </div>
      <div style={{ height: 400, paddingTop: 16, opacity: 0.7 }}>Дальше обычная страница. Дойдя до конца песочницы, колесо прокручивает урок.</div>
    </div>
  );
}
`,
});
