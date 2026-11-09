import { exercise, playground, quiz } from '../../src/data/types';

export const fromReadsQuiz = quiz({
  id: 'gsap-from-reads-quiz',
  level: 'J',
  question: 'У элемента `opacity: 1`. Что окажется на экране сразу после этой строки, ещё до следующего кадра?',
  code: `gsap.from(el, { opacity: 0, duration: 1 });`,
  options: [
    {
      text: 'Элемент прозрачный (opacity 0): `from` сразу применяет начальное значение',
      correct: true,
      explain: 'Так работает `immediateRender: true` — настройка `from` и `fromTo` по умолчанию. Иначе пользователь успел бы увидеть один кадр готового элемента до старта анимации.',
    },
    {
      text: 'Элемент непрозрачный (opacity 1): анимация начнётся только на следующем кадре',
      explain: 'Так ведёт себя `gsap.to`: он ничего не меняет и даже не читает значения до первого кадра. У `from` начальное значение применяется сразу.',
    },
    {
      text: 'Элемент прозрачный, но только если передать `immediateRender: true` вручную',
      explain: 'Для `from` и `fromTo` это значение по умолчанию. Вручную его передают наоборот — `immediateRender: false`, чтобы отключить.',
    },
  ],
});

export const slideIn = exercise({
  id: 'gsap-slide-in',
  title: 'Появление карточки',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';

// slideIn(el) -> твин GSAP. Карточка выезжает слева и проявляется:
//   начало: x = -100, autoAlpha = 0 (прозрачная и скрытая от кликов)
//   конец:  x = 0,    autoAlpha = 1
//   длительность 0.5 с, ease 'power2.out'
// Оба конца заданы явно: повторный запуск посреди анимации не должен ничего сломать.
export function slideIn(el) {
  return gsap.set(el, {});
}
`,
  solution: `
import gsap from 'gsap';

export function slideIn(el) {
  return gsap.fromTo(
    el,
    { x: -100, autoAlpha: 0 },
    { x: 0, autoAlpha: 1, duration: 0.5, ease: 'power2.out' },
  );
}
`,
  tests: `
// Без отложенной записи (lazy): тест читает значения сразу после создания твина
gsap.defaults({ lazy: false });
const make = () => { const el = document.createElement('div'); document.body.append(el); return el; };

it('сразу после вызова карточка в начальной точке и скрыта', () => {
  const el = make();
  slideIn(el).pause();
  expect(gsap.getProperty(el, 'x')).toBe(-100);
  expect(el.style.opacity).toBe('0');
  expect(el.style.visibility).toBe('hidden');
});

it('длительность 0.5 с', () => {
  expect(slideIn(make()).pause().duration()).toBe(0.5);
});

it('на середине времени значения идут по power2.out: пройдено 87.5 % пути', () => {
  const el = make();
  slideIn(el).pause().progress(0.5);
  expect(gsap.getProperty(el, 'x')).toBeCloseTo(-12.5, 3);
  expect(Number(el.style.opacity)).toBeCloseTo(0.875, 3);
  expect(el.style.visibility).not.toBe('hidden');
});

it('в конце карточка на месте и видна', () => {
  const el = make();
  slideIn(el).pause().progress(1);
  expect(gsap.getProperty(el, 'x')).toBe(0);
  expect(el.style.opacity).toBe('1');
  expect(el.style.visibility).not.toBe('hidden');
});

it('начальная точка не зависит от текущего состояния элемента', () => {
  const el = make();
  gsap.set(el, { x: 40, opacity: 0.3 });
  const tween = slideIn(el).pause();
  expect(gsap.getProperty(el, 'x')).toBe(-100);
  tween.progress(1);
  expect(gsap.getProperty(el, 'x')).toBe(0);
  expect(el.style.opacity).toBe('1');
});
`,
  walkthrough: {
    steps: [
      { title: 'Какой метод нужен', text: 'Оба конца известны заранее, значит, нужен `gsap.fromTo`. `gsap.to` взял бы начало из элемента, `gsap.from` — конец, и повторный запуск посреди анимации мог бы всё сломать.' },
      { title: 'Два объекта', text: 'Первый объект — только начальные значения. Длительность, easing и остальные служебные свойства пишутся во втором.', code: `gsap.fromTo(el, { x: -100, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.5, ease: 'power2.out' });` },
      { title: 'Почему autoAlpha', text: 'При `opacity: 0` элемент не виден, но ловит клики. `autoAlpha` управляет сразу двумя свойствами: на нуле ставит ещё и `visibility: hidden`.' },
      { title: 'Вернуть твин', text: 'Функция возвращает твин: снаружи им можно управлять — ставить на паузу, разворачивать, отменять. Тест этим и пользуется.' },
    ],
    mistakes: [
      'Положить `duration` и `ease` в первый объект `fromTo`: GSAP читает их только из второго, и анимация пойдёт с настройками по умолчанию.',
      'Написать `opacity` вместо `autoAlpha`: невидимая карточка продолжит перехватывать клики.',
      'Написать `left` вместо `x`: анимация пойдёт через пересчёт раскладки на каждом кадре (33/02).',
    ],
  },
  hints: [
    'Нужен метод, которому передают и начало, и конец.',
    '`duration` и `ease` идут во второй объект `fromTo`.',
    'Сдвиг — свойство `x`, появление со скрытием — `autoAlpha`.',
  ],
});

export const replayBug = exercise({
  id: 'gsap-replay-bug',
  title: 'Карточка застревает полупрозрачной',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';

// replay(el) -> твин. Вызывается на каждый клик по кнопке «Показать ещё раз»:
// карточка должна проявиться от opacity 0 до 1 и подняться от y = 20 до y = 0, за 1 с.
//
// Баг: если нажать кнопку посреди анимации, карточка навсегда остаётся полупрозрачной
// и смещённой. Предыдущий твин при этом продолжает работать и борется с новым.
export function replay(el) {
  return gsap.from(el, { opacity: 0, y: 20, duration: 1 });
}
`,
  solution: `
import gsap from 'gsap';

export function replay(el) {
  return gsap.fromTo(
    el,
    { opacity: 0, y: 20 },
    { opacity: 1, y: 0, duration: 1, overwrite: true },
  );
}
`,
  tests: `
// Без отложенной записи (lazy): тест читает значения сразу после создания твина
gsap.defaults({ lazy: false });
const make = () => { const el = document.createElement('div'); document.body.append(el); return el; };

it('один запуск: от opacity 0 и y 20 до opacity 1 и y 0', () => {
  const el = make();
  const tween = replay(el).pause();
  expect(el.style.opacity).toBe('0');
  expect(gsap.getProperty(el, 'y')).toBe(20);
  tween.progress(1);
  expect(el.style.opacity).toBe('1');
  expect(gsap.getProperty(el, 'y')).toBe(0);
  expect(tween.duration()).toBe(1);
});

it('повторный запуск посреди анимации доходит до настоящего конца', () => {
  const el = make();
  replay(el).pause().progress(0.5);
  const second = replay(el).pause();
  second.progress(1);
  expect(el.style.opacity).toBe('1');
  expect(gsap.getProperty(el, 'y')).toBe(0);
});

it('повторный запуск начинает с начала, а не с текущей точки', () => {
  const el = make();
  replay(el).pause().progress(0.5);
  replay(el).pause();
  expect(el.style.opacity).toBe('0');
  expect(gsap.getProperty(el, 'y')).toBe(20);
});

it('старый твин больше не управляет элементом', () => {
  const el = make();
  const first = replay(el).pause();
  first.progress(0.5);
  const second = replay(el).pause();
  second.progress(1);
  first.progress(0.1);
  expect(el.style.opacity).toBe('1');
  expect(gsap.getProperty(el, 'y')).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда берётся застревание', text: '`from` считает концом **текущее** значение. Первый запуск остановили на `opacity: 0.75` — второй запуск запомнил 0.75 как конец и честно до него дошёл. До единицы он дойти не может: о ней никто не знает.' },
      { title: 'Лечим конец', text: 'Конец нужно задать явно, а не читать из элемента. Для этого есть `fromTo`.', code: `gsap.fromTo(el, { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1 });` },
      { title: 'Лечим борьбу твинов', text: 'По умолчанию `overwrite` равен `false`: старый твин продолжает писать те же свойства на каждом кадре. Побеждает тот, кто записал последним, отсюда дрожание. `overwrite: true` сразу убирает все остальные твины этого элемента.', code: `overwrite: true` },
      { title: 'Какой режим выбрать', text: '`true` убирает все твины элемента целиком. `"auto"` убирает только пересекающиеся свойства и только на первом кадре: твин на `rotation` при этом продолжит работать. Здесь все свойства общие, поэтому годятся оба.' },
    ],
    mistakes: [
      'Заменить `from` на `fromTo`, но оставить без `overwrite`: конец станет верным, но старый твин ещё почти секунду будет вмешиваться.',
      'Вызывать `gsap.killTweensOf(el)` перед `from`: борьбы не будет, но конец всё равно прочитается из полупрозрачного элемента.',
      'Сохранять «настоящие» значения в переменных и подставлять их в `from`: это и есть `fromTo`, только сложнее.',
    ],
  },
  hints: [
    'Чему равен конец у `gsap.from`, если элемент сейчас полупрозрачный?',
    'Конец нужно задать явно: `fromTo`.',
    'Чтобы старый твин замолчал, есть служебное свойство `overwrite`.',
  ],
});

export const createToggle = exercise({
  id: 'gsap-create-toggle',
  title: 'Меню: один твин вперёд и назад',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// createToggle(el) -> { tween, open, close }
//   Один твин на всю жизнь меню, создан на паузе:
//     закрыто: x = -300, autoAlpha = 0;  открыто: x = 0, autoAlpha = 1;  0.3 с, ease 'power2.out'.
//   Сразу после создания меню закрыто и анимация стоит.
//   open()  — играть вперёд от текущей точки.
//   close() — играть назад от текущей точки.
//   Новые твины при open и close создавать нельзя: быстрые нажатия должны разворачивать один и тот же.
export function createToggle(el) {
  return { tween: null, open() {}, close() {} };
}
`,
  solution: `
import gsap from 'gsap';

export function createToggle(el) {
  const tween = gsap.fromTo(
    el,
    { x: -300, autoAlpha: 0 },
    { x: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out', paused: true },
  );
  return {
    tween,
    open: () => tween.play(),
    close: () => tween.reverse(),
  };
}
`,
  tests: `
// Без отложенной записи (lazy): тест читает значения сразу после создания твина
gsap.defaults({ lazy: false });
const make = () => { const el = document.createElement('div'); document.body.append(el); return el; };

it('после создания меню закрыто и твин стоит', () => {
  const el = make();
  const menu = createToggle(el);
  expect(menu.tween.paused()).toBe(true);
  expect(menu.tween.progress()).toBe(0);
  expect(gsap.getProperty(el, 'x')).toBe(-300);
  expect(el.style.visibility).toBe('hidden');
});

it('open запускает вперёд, close — назад', () => {
  const menu = createToggle(make());
  menu.open();
  expect(menu.tween.paused()).toBe(false);
  expect(menu.tween.reversed()).toBe(false);
  menu.close();
  expect(menu.tween.paused()).toBe(false);
  expect(menu.tween.reversed()).toBe(true);
  menu.open();
  expect(menu.tween.reversed()).toBe(false);
  menu.tween.pause();
});

it('разворот посреди анимации продолжает с текущей точки', () => {
  const el = make();
  const menu = createToggle(el);
  menu.open();
  menu.tween.pause().time(0.15);
  const x = gsap.getProperty(el, 'x');
  menu.close();
  expect(menu.tween.time()).toBe(0.15);
  expect(gsap.getProperty(el, 'x')).toBe(x);
  menu.tween.pause();
});

it('повторный open посреди анимации не прыгает на начало', () => {
  const menu = createToggle(make());
  menu.open();
  menu.tween.pause().time(0.15);
  menu.open();
  expect(menu.tween.time()).toBe(0.15);
  expect(menu.tween.paused()).toBe(false);
  menu.tween.pause();
});

it('новые твины не создаются', () => {
  const el = make();
  const menu = createToggle(el);
  for (let i = 0; i < 5; i++) { menu.open(); menu.close(); }
  expect(gsap.getTweensOf(el)).toEqual([menu.tween]);
  menu.tween.pause();
});

it('крайние точки и длительность', () => {
  const el = make();
  const { tween } = createToggle(el);
  expect(tween.duration()).toBe(0.3);
  tween.progress(0.5);
  expect(gsap.getProperty(el, 'x')).toBeCloseTo(-37.5, 3);
  tween.progress(1);
  expect(gsap.getProperty(el, 'x')).toBe(0);
  expect(el.style.visibility).not.toBe('hidden');
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем один твин', text: 'Если на каждое нажатие создавать новый `gsap.to`, у обратного пути будет полная длительность с середины — движение замедлится, — и твины начнут спорить. Один твин знает своё время и просто разворачивается.' },
      { title: 'Создать на паузе', text: '`paused: true` не даёт твину стартовать, а `fromTo` всё равно применяет начальные значения сразу: меню с первого кадра закрыто.', code: `const tween = gsap.fromTo(el, { x: -300, autoAlpha: 0 }, { x: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out', paused: true });` },
      { title: 'Управление', text: '`play()` снимает паузу и задаёт направление вперёд. `reverse()` снимает паузу и задаёт направление назад. Текущее время оба сохраняют.', code: `open: () => tween.play(),\nclose: () => tween.reverse(),` },
      { title: 'Что получили бесплатно', text: 'Прерывание без рывка: положение зависит только от времени твина, а обратный путь с середины занимает ровно половину длительности.' },
    ],
    mistakes: [
      'Использовать `restart()` в `open`: он прыгает на начало, и при быстром нажатии меню мигнёт.',
      'Вызвать `reverse(0)`: аргумент — время, откуда начать, и 0 здесь значит сразу прыгнуть.',
      'Создавать твин внутри `open`: появится гонка твинов, ради устранения которой всё и затевалось.',
    ],
  },
  hints: [
    'Твин создаётся один раз, вне `open` и `close`.',
    'Есть настройка `paused: true`.',
    'Вперёд — `play()`, назад — `reverse()`, без аргументов.',
  ],
});

export const parseEase = exercise({
  id: 'gsap-parse-ease',
  title: 'Названия кривых GSAP как формулы',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет ответ с настоящей библиотекой.
// parseEaseName(name) -> функция p => значение. Названия как в GSAP:
//   'none'                                   p
//   'power0'..'power4' + '.in' | '.out' | '.inOut'   без суффикса считать '.out'
//       основа in(p) = p ** (N + 1)
//   'back.in(s)' | 'back.out(s)' | 'back.inOut(s)'   s — необязательный «замах», по умолчанию 1.70158
//       основа in(p) = p * p * ((s + 1) * p - s)
//   'steps(n)'                               Math.min(Math.floor(p * (n + 1)), n) / n
// Из основы in получаются все варианты:
//   out(p)   = 1 - in(1 - p)
//   inOut(p) = p < 0.5 ? in(2 * p) / 2 : 1 - in(2 * (1 - p)) / 2
// Настоящий gsap.parseEase использовать нельзя: тест сверяет именно с ним.
export function parseEaseName(name) {
  return (p) => p;
}
`,
  solution: `
import gsap from 'gsap';

export function parseEaseName(name) {
  if (name === 'none') return (p) => p;

  const stepsMatch = name.match(/^steps\\((\\d+)\\)$/);
  if (stepsMatch) {
    const n = Number(stepsMatch[1]);
    return (p) => Math.min(Math.floor(p * (n + 1)), n) / n;
  }

  const [, family, kind = 'out', arg] = name.match(/^(power\\d|back)(?:\\.(in|out|inOut))?(?:\\(([^)]*)\\))?$/);
  let easeIn;
  if (family === 'back') {
    const s = arg === undefined || arg === '' ? 1.70158 : Number(arg);
    easeIn = (p) => p * p * ((s + 1) * p - s);
  } else {
    const power = Number(family[5]) + 1;
    easeIn = (p) => p ** power;
  }

  if (kind === 'in') return easeIn;
  if (kind === 'out') return (p) => 1 - easeIn(1 - p);
  return (p) => (p < 0.5 ? easeIn(2 * p) / 2 : 1 - easeIn(2 * (1 - p)) / 2);
}
`,
  tests: `
const GRID = Array.from({ length: 41 }, (_, i) => i / 40);
const check = (name) => {
  const mine = parseEaseName(name);
  const real = gsap.parseEase(name);
  for (const p of GRID) expect(mine(p), name + ' при p = ' + p).toBeCloseTo(real(p), 6);
};

it('none', () => check('none'));
it('числа из урока', () => {
  expect(parseEaseName('power2.out')(0.5)).toBeCloseTo(0.875, 9);
  expect(parseEaseName('power1.out')(0.5)).toBeCloseTo(0.75, 9);
  expect(parseEaseName('power2.in')(0.5)).toBeCloseTo(0.125, 9);
});
it.each(['power0', 'power1', 'power2', 'power3', 'power4'])('%s без суффикса — это out', (n) => check(n));
it.each([1, 2, 3, 4])('power%i.in', (n) => check('power' + n + '.in'));
it.each([1, 2, 3, 4])('power%i.out', (n) => check('power' + n + '.out'));
it.each([1, 2, 3, 4])('power%i.inOut', (n) => check('power' + n + '.inOut'));
it('back с замахом по умолчанию', () => {
  check('back.in');
  check('back.out');
  check('back.inOut');
});
it('back с заданным замахом', () => {
  check('back.in(3)');
  check('back.out(2.5)');
  check('back.inOut(0.8)');
});
it('back.out(1.7) выходит за 1', () => {
  expect(parseEaseName('back.out(1.7)')(0.5)).toBeGreaterThan(1);
});
it('steps', () => {
  check('steps(4)');
  check('steps(7)');
  expect(parseEaseName('steps(4)')(0.3)).toBe(0.25);
  expect(parseEaseName('steps(4)')(0.8)).toBe(1);
  expect(parseEaseName('steps(4)')(1)).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Разобрать название', text: 'В названии три части: семейство, вариант и аргумент. Регулярное выражение с необязательными группами разбирает все формы сразу; вариант по умолчанию — `out`. Частные случаи `none` и `steps(n)` проще отсечь в начале. У `steps(4)` в GSAP пять равных отрезков времени и значения 0, 0.25, 0.5, 0.75, 1: единица достигается уже при `p = 0.8`.', code: `const [, family, kind = 'out', arg] = name.match(/^(power\\d|back)(?:\\.(in|out|inOut))?(?:\\(([^)]*)\\))?$/);` },
      { title: 'Основа — in', text: 'Для `powerN` основа — степень `p ** (N + 1)`: при `power2` это куб. Для `back` — кубическая формула с замахом `s`: при маленьких `p` она уходит ниже нуля.' },
      { title: 'Выразить out через in', text: '`out` — это `in`, развёрнутая во времени и по пути: читаем время с конца и вычитаем из единицы.', code: `(p) => 1 - easeIn(1 - p)` },
      { title: 'Выразить inOut через in', text: 'Первая половина — `in` в сжатом вдвое масштабе. Вторая — зеркальная ей. При `p = 0.25` и `power2` получается `(0.5 ** 3) / 2 = 0.0625`.', code: `(p) => (p < 0.5 ? easeIn(2 * p) / 2 : 1 - easeIn(2 * (1 - p)) / 2)` },
    ],
    mistakes: [
      'Взять степень N вместо N + 1: `power1` станет прямой линией, хотя это квадрат.',
      'Посчитать `out` как `1 - in(p)`: кривая пойдёт от 1 до 0, развернуть нужно и аргумент.',
      'Написать в `back` постоянный замах вместо значения из скобок: `back.out(3)` будет выглядеть как `back.out(1.7)`.',
    ],
  },
  hints: [
    'Сначала отсеките `none` и `steps(...)`, потом разбирайте остальное регулярным выражением.',
    'Напишите только `in`, а `out` и `inOut` получите из неё по формулам из заготовки.',
    '`power2` — это степень 3, номер на единицу меньше степени.',
  ],
});

export const repeatTime = exercise({
  id: 'gsap-repeat-time',
  title: 'Куда попадает время при repeat и yoyo',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет ответ с настоящей библиотекой.
// repeatProgress(totalTime, { duration, repeat = 0, repeatDelay = 0, yoyo = false })
//   -> { iteration, progress }
//   totalTime — секунды от начала всего твина (со всеми повторами).
//   iteration — номер прохода с нуля. repeat = 2 значит три прохода: 0, 1, 2.
//   progress  — доля 0..1 внутри прохода: та, что пойдёт в easing.
//     Каждый проход идёт duration секунд, потом пауза repeatDelay (после последнего паузы нет).
//     Во время паузы progress застывает на конце прохода.
//     При yoyo нечётные проходы идут назад: progress = 1 - доля.
//   totalTime < 0 считать нулём. totalTime за концом твина считать концом последнего прохода.
export function repeatProgress(totalTime, { duration, repeat = 0, repeatDelay = 0, yoyo = false }) {
  return { iteration: 0, progress: 0 };
}
`,
  solution: `
import gsap from 'gsap';

export function repeatProgress(totalTime, { duration, repeat = 0, repeatDelay = 0, yoyo = false }) {
  const cycle = duration + repeatDelay;
  const total = duration * (repeat + 1) + repeatDelay * repeat;
  const t = Math.min(Math.max(totalTime, 0), total);

  const iteration = t >= total ? repeat : Math.floor(t / cycle);
  const local = Math.min(t - iteration * cycle, duration);
  const part = local / duration;

  return { iteration, progress: yoyo && iteration % 2 === 1 ? 1 - part : part };
}
`,
  tests: `
const CASES = [
  { duration: 1 },
  { duration: 1, repeat: 2 },
  { duration: 1, repeat: 2, yoyo: true },
  { duration: 1, repeat: 2, yoyo: true, repeatDelay: 0.5 },
  { duration: 1, repeat: 3, repeatDelay: 0.25 },
  { duration: 2, repeat: 1, yoyo: true },
  { duration: 0.5, repeat: 4, yoyo: true, repeatDelay: 1 },
];

it('числа из урока: duration 1, repeat 2, yoyo, repeatDelay 0.5', () => {
  const opts = { duration: 1, repeat: 2, yoyo: true, repeatDelay: 0.5 };
  expect(repeatProgress(0.5, opts)).toEqual({ iteration: 0, progress: 0.5 });
  expect(repeatProgress(1.25, opts)).toEqual({ iteration: 0, progress: 1 });
  expect(repeatProgress(2, opts)).toEqual({ iteration: 1, progress: 0.5 });
  expect(repeatProgress(2.75, opts)).toEqual({ iteration: 1, progress: 0 });
  expect(repeatProgress(3.5, opts)).toEqual({ iteration: 2, progress: 0.5 });
  expect(repeatProgress(4, opts)).toEqual({ iteration: 2, progress: 1 });
});

it('за пределами твина', () => {
  expect(repeatProgress(-1, { duration: 1, repeat: 1 })).toEqual({ iteration: 0, progress: 0 });
  expect(repeatProgress(99, { duration: 1, repeat: 1 })).toEqual({ iteration: 1, progress: 1 });
  expect(repeatProgress(99, { duration: 1, repeat: 1, yoyo: true })).toEqual({ iteration: 1, progress: 0 });
});

it.each(CASES)('совпадает с настоящим GSAP: %j', (opts) => {
  const target = { v: 0 };
  const tween = gsap.to(target, { v: 1, ease: 'none', paused: true, ...opts });
  const end = tween.totalDuration();
  // Шаг не попадает на границы проходов: на самой границе важен только порядок проверок
  for (let t = 0.013; t < end; t += 0.0937) {
    tween.totalTime(t);
    const mine = repeatProgress(t, opts);
    // GSAP округляет записанные значения до 5 знаков, поэтому сравниваем с точностью 4
    expect(mine.progress, 'progress при t = ' + t).toBeCloseTo(target.v, 4);
    expect(mine.iteration, 'iteration при t = ' + t).toBe(tween.iteration() - 1);
  }
  tween.totalTime(end);
  expect(repeatProgress(end, opts).progress).toBeCloseTo(target.v, 4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Длина цикла и всего твина', text: 'Цикл — проход плюс пауза. Всего проходов `repeat + 1`, а пауз на одну меньше. При `duration 1, repeat 2, repeatDelay 0.5` получается `3 · 1 + 2 · 0.5 = 4` с — ровно столько вернёт `totalDuration()`.', code: `const cycle = duration + repeatDelay;\nconst total = duration * (repeat + 1) + repeatDelay * repeat;` },
      { title: 'Номер прохода', text: 'Сколько целых циклов прошло. Исключение — самый конец: при `duration 1, repeat 1` без пауз и `t = 2` формула `2 / 1` дала бы проход 2, которого нет. Поэтому конец разбираем отдельно.', code: `const iteration = t >= total ? repeat : Math.floor(t / cycle);` },
      { title: 'Время внутри прохода', text: 'Вычитаем начало прохода. Во время паузы результат больше `duration`, поэтому ограничиваем сверху: доля застывает на единице.', code: `const local = Math.min(t - iteration * cycle, duration);` },
      { title: 'Yoyo', text: 'Нечётные проходы идут назад. Важно, что разворачивается доля **до** easing: кривая применяется уже к развёрнутому значению.', code: `yoyo && iteration % 2 === 1 ? 1 - part : part` },
    ],
    mistakes: [
      'Считать `total` как `cycle * (repeat + 1)`: после последнего прохода паузы нет.',
      'Не ограничить `local`: на паузе доля станет больше единицы, и элемент улетит за конец.',
      'Перепутать `repeat` с числом проходов: `repeat: 2` — это три прохода, первый проход повтором не считается.',
    ],
  },
  hints: [
    'Сначала посчитайте длину цикла и всего твина.',
    'Номер прохода — `Math.floor(t / cycle)`, но самый конец твина разберите отдельно.',
    'Для нечётного прохода при `yoyo` доля считается как `1 - part`.',
  ],
});

export const createTweenEx = exercise({
  id: 'gsap-create-tween',
  title: '🔧 Мини-твин: to, from и fromTo как в GSAP',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет ответ с настоящей библиотекой.
// mini.to(target, vars), mini.from(target, vars), mini.fromTo(target, fromVars, toVars) -> твин
//   target — обычный объект с числами.
//   vars: анимируемые свойства + служебные: duration = 0.5, ease = p => 1 - (1 - p) ** 2,
//         repeat = 0, repeatDelay = 0, yoyo = false, onComplete.
//         Служебные свойства в анимируемые не попадают. В fromTo служебные берутся из toVars.
//   Значение конца — число или строка '+=10' / '-=2' (относительно начала).
//
//   твин.totalTime(t) — поставить время t (секунды со всеми повторами) и записать значения в target.
//   твин.totalDuration() и твин.duration() — длина всего твина и одного прохода.
//
// Когда читаются значения — как в настоящем GSAP:
//   to     — начало читается из target при первом totalTime, не раньше. При создании target не меняется.
//   from   — конец читается из target при создании, и СРАЗУ записывается начало.
//   fromTo — при создании СРАЗУ записывается начало.
// onComplete вызывается, когда время дошло до конца, и снова, если твин вернули назад и опять довели до конца.
// Значения считаются так: значение = начало + (конец - начало) * ease(доля), а при repeat и yoyo доля — как в прошлой задаче.
export const mini = {
  to(target, vars) { return { totalTime() {}, duration: () => 0, totalDuration: () => 0 }; },
  from(target, vars) { return { totalTime() {}, duration: () => 0, totalDuration: () => 0 }; },
  fromTo(target, fromVars, toVars) { return { totalTime() {}, duration: () => 0, totalDuration: () => 0 }; },
};
`,
  solution: `
import gsap from 'gsap';

const SERVICE = new Set(['duration', 'ease', 'repeat', 'repeatDelay', 'yoyo', 'onComplete']);

const animated = (vars) => Object.keys(vars).filter((key) => !SERVICE.has(key));

// '+=10' -> start + 10, '-=2' -> start - 2, число -> число
function resolveEnd(value, start) {
  if (typeof value !== 'string') return value;
  const delta = Number(value.slice(2));
  return value[0] === '+' ? start + delta : start - delta;
}

function createTween(target, vars, getRange) {
  const { duration = 0.5, ease = (p) => 1 - (1 - p) ** 2, repeat = 0, repeatDelay = 0, yoyo = false, onComplete } = vars;
  const cycle = duration + repeatDelay;
  const total = duration * (repeat + 1) + repeatDelay * repeat;
  let ranges = null;
  let completed = false;

  return {
    duration: () => duration,
    totalDuration: () => total,
    totalTime(time) {
      if (!ranges) ranges = getRange();
      const t = Math.min(Math.max(time, 0), total);
      const iteration = t >= total ? repeat : Math.floor(t / cycle);
      const local = Math.min(t - iteration * cycle, duration);
      const part = duration > 0 ? local / duration : 1;
      const p = yoyo && iteration % 2 === 1 ? 1 - part : part;
      const eased = ease(p);
      for (const { key, start, end } of ranges) {
        target[key] = start + (end - start) * eased;
      }
      if (t >= total && !completed) {
        completed = true;
        onComplete?.();
      } else if (t < total) {
        completed = false;
      }
      return this;
    },
  };
}

export const mini = {
  to(target, vars) {
    return createTween(target, vars, () =>
      animated(vars).map((key) => ({ key, start: target[key], end: resolveEnd(vars[key], target[key]) })),
    );
  },
  from(target, vars) {
    const ranges = animated(vars).map((key) => ({ key, start: vars[key], end: target[key] }));
    for (const { key, start } of ranges) target[key] = start;
    return createTween(target, vars, () => ranges);
  },
  fromTo(target, fromVars, toVars) {
    const ranges = animated(toVars).map((key) => ({
      key,
      start: fromVars[key],
      end: resolveEnd(toVars[key], fromVars[key]),
    }));
    for (const { key, start } of ranges) target[key] = start;
    return createTween(target, toVars, () => ranges);
  },
};
`,
  tests: `
const pick = (o, keys) => Object.fromEntries(keys.map((k) => [k, o[k]]));

// Сравнить с настоящим GSAP: одни и те же объекты, одно и то же время
function compare(make, keys) {
  const a = make();
  const b = make();
  const mineTween = a.create(mini, a.target);
  const realTween = b.create(gsap, b.target, { paused: true });
  expect(mineTween.duration()).toBeCloseTo(realTween.duration(), 9);
  expect(mineTween.totalDuration()).toBeCloseTo(realTween.totalDuration(), 9);
  const end = realTween.totalDuration();
  const times = [];
  for (let t = 0.021; t < end; t += 0.0731) times.push(t);
  times.push(end, 0.3, 0, end);
  for (const t of times) {
    mineTween.totalTime(t);
    realTween.totalTime(t);
    // GSAP округляет записанные значения до 5 знаков, поэтому сравниваем с точностью 4
    for (const k of keys) expect(a.target[k], k + ' при t = ' + t).toBeCloseTo(b.target[k], 4);
  }
}

const withPaused = (vars, extra) => ({ ...vars, ...extra });

it('to: число, служебные свойства по умолчанию', () => {
  compare(() => ({
    target: { x: 10, y: 5 },
    create: (lib, t, extra) => lib.to(t, withPaused({ x: 110 }, extra)),
  }), ['x', 'y']);
});

it('to: своя длительность и функция easing', () => {
  compare(() => ({
    target: { x: 0 },
    create: (lib, t, extra) => lib.to(t, withPaused({ x: 100, duration: 2, ease: (p) => p * p }, extra)),
  }), ['x']);
});

it('to: относительные значения', () => {
  compare(() => ({
    target: { x: 5, y: 5 },
    create: (lib, t, extra) => lib.to(t, withPaused({ x: '+=10', y: '-=2', duration: 1, ease: (p) => p }, extra)),
  }), ['x', 'y']);
});

it('from: конец берётся из текущего значения', () => {
  compare(() => ({
    target: { x: 10 },
    create: (lib, t, extra) => lib.from(t, withPaused({ x: 100, duration: 1, ease: (p) => p }, extra)),
  }), ['x']);
});

it('fromTo: относительный конец считается от начала', () => {
  compare(() => ({
    target: { x: 999 },
    create: (lib, t, extra) => lib.fromTo(t, { x: 10 }, withPaused({ x: '+=5', duration: 1, ease: (p) => p }, extra)),
  }), ['x']);
});

it('repeat, repeatDelay, yoyo', () => {
  compare(() => ({
    target: { x: 0 },
    create: (lib, t, extra) => lib.to(t, withPaused({ x: 100, duration: 1, repeat: 2, yoyo: true, repeatDelay: 0.5, ease: (p) => p * p }, extra)),
  }), ['x']);
});

it('нелинейная кривая при yoyo применяется к развёрнутой доле', () => {
  compare(() => ({
    target: { x: 0 },
    create: (lib, t, extra) => lib.fromTo(t, { x: 20 }, withPaused({ x: 80, duration: 0.5, repeat: 3, yoyo: true, ease: (p) => p ** 3 }, extra)),
  }), ['x']);
});

it('служебные свойства не попадают в target', () => {
  const target = { x: 0 };
  mini.to(target, { x: 1, duration: 1, repeat: 1, repeatDelay: 1, yoyo: true, ease: (p) => p, onComplete() {} }).totalTime(0.5);
  expect(Object.keys(target)).toEqual(['x']);
});

it('to при создании не трогает target и читает начало при первом totalTime', () => {
  const target = { x: 0 };
  const tween = mini.to(target, { x: 100, duration: 1, ease: (p) => p });
  expect(target.x).toBe(0);
  target.x = 50;
  tween.totalTime(0.5);
  expect(target.x).toBe(75);
});

it('from при создании сразу записывает начало и запоминает конец', () => {
  const target = { x: 10 };
  const tween = mini.from(target, { x: 100, duration: 1, ease: (p) => p });
  expect(target.x).toBe(100);
  target.x = 500;
  tween.totalTime(1);
  expect(target.x).toBe(10);
});

it('fromTo при создании сразу записывает начало', () => {
  const target = { x: 999 };
  mini.fromTo(target, { x: 1 }, { x: 2, duration: 1 });
  expect(target.x).toBe(1);
});

it('onComplete: один раз на каждое достижение конца', () => {
  const target = { x: 0 };
  let calls = 0;
  const tween = mini.to(target, { x: 1, duration: 1, onComplete: () => { calls++; } });
  tween.totalTime(0.5);
  expect(calls).toBe(0);
  tween.totalTime(1);
  tween.totalTime(5);
  expect(calls).toBe(1);
  tween.totalTime(0.5);
  tween.totalTime(1);
  expect(calls).toBe(2);
});

it('кривая работает и на концах: как в GSAP', () => {
  compare(() => ({
    target: { x: 0 },
    create: (lib, t, extra) => lib.to(t, withPaused({ x: 100, duration: 1, ease: () => 0.5 }, extra)),
  }), ['x']);
});
`,
  walkthrough: {
    steps: [
      { title: 'Разделить свойства', text: 'Служебные свойства — это настройки твина. Всё остальное в `vars` считается анимируемым. Так GSAP и работает: в `vars` нет отдельного поля для значений.', code: `const animated = (vars) => Object.keys(vars).filter((key) => !SERVICE.has(key));` },
      { title: 'Главное различие трёх методов', text: 'У всех трёх общий движок, а отличаются они только тем, откуда и когда берётся `{ start, end }`. Поэтому движок получает функцию `getRange`: `to` читает начало при первом кадре, а `from` и `fromTo` считают всё при создании и сразу пишут начало.' },
      { title: 'Относительный конец', text: '`"+=10"` не значит «на 10 от текущего момента», а значит «начало плюс 10». Начало известно, поэтому конец вычисляется вместе с ним.', code: `const delta = Number(value.slice(2));\nreturn value[0] === '+' ? start + delta : start - delta;` },
      { title: 'Время → доля → значение', text: 'Берём `repeatProgress` из прошлой задачи. Затем `start + (end - start) * ease(p)`. Кривая вызывается всегда, и на концах тоже: если она не приходит в 1, элемент не дойдёт до конечного значения, в настоящем GSAP тоже.' },
      { title: 'onComplete', text: 'Нужен флаг: твин пересёк конец — вызвали и подняли флаг; вернули назад — флаг сняли. Без него каждый `totalTime` за концом вызывал бы колбэк снова.' },
    ],
    mistakes: [
      'Читать начало `to` при создании: твин с задержкой или твин в таймлайне возьмёт устаревшее значение.',
      'Читать конец `from` при первом кадре, а не при создании: к этому моменту элемент уже изменён.',
      'Копировать служебные свойства в анимируемые: в `target` появится `duration` с числом.',
      'В `fromTo` брать служебные из `fromVars`: GSAP читает их только из второго объекта.',
    ],
  },
  hints: [
    'Сделайте один внутренний движок и передавайте ему функцию, которая возвращает список `{ key, start, end }`.',
    'В `to` эта функция вызывается при первом `totalTime`, а в `from` и `fromTo` диапазон готов сразу.',
    'Долю берите как в задаче про `repeat`, а затем применяйте `ease`.',
    'Для `onComplete` заведите флаг и сбрасывайте его, когда время снова меньше конца.',
  ],
});

export const overwriteQuiz = quiz({
  id: 'gsap-overwrite-quiz',
  level: 'M',
  question: 'Оба твина запущены одновременно, `overwrite` не задан. Что произойдёт?',
  code: `gsap.to(el, { x: 100, duration: 2 });
gsap.to(el, { x: -100, rotation: 90, duration: 1 });`,
  options: [
    {
      text: 'Первую секунду оба пишут `x`, виден второй, потому что он записал последним. Затем второй закончится, и первый резко вернёт `x` на свою траекторию',
      correct: true,
      explain: 'По умолчанию `overwrite: false`: GSAP ничего не отменяет. Твины обновляются по порядку, и побеждает последняя запись. Когда второй завершился, остался только первый, отсюда скачок.',
    },
    {
      text: 'Второй твин автоматически отменит первый целиком',
      explain: 'Так сработало бы `overwrite: true`. По умолчанию отмены нет.',
    },
    {
      text: 'Второй отберёт у первого только `x`, а `rotation` останется за ним',
      explain: 'Так сработало бы `overwrite: "auto"`. Ещё он сработает только на первом кадре. По умолчанию твины просто пишут оба.',
    },
    {
      text: 'GSAP сложит значения: `x` будет суммой двух твинов',
      explain: 'Сложения нет: каждый твин записывает абсолютное значение и затирает предыдущее.',
    },
  ],
});

export const tweensDemo = playground({
  id: 'gsap-tweens-demo',
  env: 'react',
  title: 'Настоящий GSAP: to, from, fromTo, кривые и управление',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const EASES = ['none', 'power1.out', 'power2.out', 'power4.out', 'power2.inOut', 'back.out(1.7)', 'elastic.out(1, 0.4)', 'bounce.out', 'steps(6)'];

export default function App() {
  const box = useRef(null);
  const tween = useRef(null);
  const [ease, setEase] = useState('power2.out');
  const timeLabel = useRef(null);

  // Время пишем прямо в DOM: setState в onUpdate перерисовывал бы компонент 60 раз в секунду.
  // overwrite не даёт старому твину мешать новому.
  const showTime = (seconds) => { timeLabel.current.textContent = seconds.toFixed(2); };
  const run = (method) => {
    // Едем к дальнему краю: to к уже достигнутому значению идёт без видимого движения
    const toRight = gsap.getProperty(box.current, 'x') < 140;
    const vars = { x: toRight ? 280 : 0, rotation: toRight ? 180 : 0, duration: 1.2, ease, overwrite: true, onUpdate: () => showTime(tween.current.time()) };
    if (method === 'to') tween.current = gsap.to(box.current, vars);
    if (method === 'from') tween.current = gsap.from(box.current, vars);
    if (method === 'fromTo') tween.current = gsap.fromTo(box.current, { x: 0, rotation: 0 }, { ...vars, x: 280, rotation: 180 });
  };

  // play во время движения и на конце ничего не меняет, поэтому кнопка начинает заново.
  // reverse в начале тоже ничего не делает: играть назад нечего.
  const play = () => {
    const t = tween.current;
    if (!t) return;
    const running = t.isActive() && !t.reversed();
    if (running || t.progress() === 1) t.restart();
    else t.play();
  };
  const reverse = () => {
    const t = tween.current;
    if (!t) return;
    if (t.progress() === 0) t.progress(1);
    t.reverse();
  };

  const reset = () => {
    tween.current?.kill();
    gsap.set(box.current, { x: 0, rotation: 0 });
    showTime(0);
  };

  useEffect(() => () => { tween.current?.kill(); }, []);

  const button = { padding: '6px 10px', marginRight: 6, marginBottom: 6 };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ height: 70 }}>
        <div ref={box} style={{ width: 56, height: 56, borderRadius: 10, background: '#88ce02' }} />
      </div>
      <p style={{ margin: '4px 0 10px' }}>Время твина: <span ref={timeLabel}>0.00</span> с</p>
      <label>
        Кривая:{' '}
        <select value={ease} onChange={(e) => setEase(e.target.value)}>
          {EASES.map((name) => <option key={name}>{name}</option>)}
        </select>
      </label>
      <div style={{ marginTop: 10 }}>
        <button style={button} onClick={() => run('to')}>gsap.to</button>
        <button style={button} onClick={() => run('from')}>gsap.from</button>
        <button style={button} onClick={() => run('fromTo')}>gsap.fromTo</button>
        <button style={button} onClick={reset}>Сбросить</button>
      </div>
      <div>
        <button style={button} onClick={() => tween.current?.pause()}>pause</button>
        <button style={button} onClick={play}>play</button>
        <button style={button} onClick={reverse}>reverse</button>
        <button style={button} onClick={() => tween.current?.timeScale(0.25)}>медленно</button>
        <button style={button} onClick={() => tween.current?.timeScale(1)}>обычно</button>
      </div>
      <p style={{ color: '#666', fontSize: 14 }}>
        Попробуйте: нажмите gsap.from дважды подряд посреди движения, потом gsap.fromTo.
      </p>
    </div>
  );
}
`,
});
