import { exercise, playground, quiz } from '../../src/data/types';

export const recentQuiz = quiz({
  id: 'gsap-timeline-recent-quiz',
  level: 'M',
  question: 'Когда стартуют анимации `c` и `d`?',
  code: `gsap.timeline()
  .to(a, { x: 100, duration: 3 })
  .to(b, { x: 100, duration: 0.5 }, 0)
  .to(c, { x: 100, duration: 1 }, '>')
  .to(d, { x: 100, duration: 1 });`,
  options: [
    {
      text: '`c` в 0.5 с, `d` в 3 с',
      correct: true,
      explain: '`">"` считается от конца последней добавленной анимации: `b` закончилась в 0.5. Без позиции анимация встаёт в конец всего таймлайна, а он определяется самой длинной `a`, то есть 3 с.',
    },
    {
      text: '`c` в 3 с, `d` в 4 с',
      explain: 'Так было бы, если бы `">"` значил «конец таймлайна». Но он значит «конец последней добавленной», а это `b`.',
    },
    {
      text: '`c` в 0.5 с, `d` в 1.5 с',
      explain: '`c` верно, а `d` без позиции встаёт в конец таймлайна. Его определяет `a`, которая идёт до 3 с.',
    },
    {
      text: '`c` в 3.5 с, `d` в 4.5 с',
      explain: 'Анимации таймлайна не обязаны идти подряд: `b` стоит на нуле, поэтому длины не складываются.',
    },
  ],
});

export const buildIntro = exercise({
  id: 'gsap-build-intro',
  title: 'Заставка на таймлайне',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';

// buildIntro(title, text, button) -> таймлайн на паузе. Все анимации: от y = 30, autoAlpha = 0 до y = 0, autoAlpha = 1, ease 'none'.
//   title  — 0.6 с, первым
//   text   — 0.5 с, начинается за 0.2 с до конца title
//   button — 0.4 с, начинается через 0.1 с после старта text
// Числа старта не считайте сами: задайте позиционные параметры, чтобы правка длительности title сдвигала остальное.
export function buildIntro(title, text, button) {
  return gsap.timeline({ paused: true });
}
`,
  solution: `
import gsap from 'gsap';

export function buildIntro(title, text, button) {
  const hidden = { y: 30, autoAlpha: 0 };
  const shown = { y: 0, autoAlpha: 1, ease: 'none' };
  return gsap
    .timeline({ paused: true })
    .fromTo(title, hidden, { ...shown, duration: 0.6 })
    .fromTo(text, hidden, { ...shown, duration: 0.5 }, '-=0.2')
    .fromTo(button, hidden, { ...shown, duration: 0.4 }, '<0.1');
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = () => { const el = document.createElement('div'); document.body.append(el); return el; };
const y = (el) => gsap.getProperty(el, 'y');

it('создан на паузе, все элементы скрыты', () => {
  const [a, b, c] = [make(), make(), make()];
  const tl = buildIntro(a, b, c);
  expect(tl.paused()).toBe(true);
  for (const el of [a, b, c]) {
    expect(y(el)).toBe(30);
    expect(el.style.visibility).toBe('hidden');
  }
});

it('длина таймлайна 0.9 с', () => {
  expect(buildIntro(make(), make(), make()).duration()).toBeCloseTo(0.9, 6);
});

it('title идёт первым и заканчивается в 0.6', () => {
  const [a, b, c] = [make(), make(), make()];
  const tl = buildIntro(a, b, c);
  tl.seek(0.3);
  expect(y(a)).toBeCloseTo(15, 3);
  expect(y(b)).toBe(30);
  tl.seek(0.6);
  expect(y(a)).toBe(0);
});

it('text стартует в 0.4 и идёт 0.5 с', () => {
  const [a, b, c] = [make(), make(), make()];
  const tl = buildIntro(a, b, c);
  tl.seek(0.4);
  expect(y(b)).toBe(30);
  tl.seek(0.65);
  expect(y(b)).toBeCloseTo(15, 3);
  tl.seek(0.9);
  expect(y(b)).toBe(0);
});

it('button стартует в 0.5 и идёт 0.4 с', () => {
  const [a, b, c] = [make(), make(), make()];
  const tl = buildIntro(a, b, c);
  tl.seek(0.5);
  expect(y(c)).toBe(30);
  tl.seek(0.7);
  expect(y(c)).toBeCloseTo(15, 3);
  tl.seek(0.9);
  expect(y(c)).toBe(0);
  expect(c.style.visibility).not.toBe('hidden');
});

it('назад всё возвращается', () => {
  const [a, b, c] = [make(), make(), make()];
  const tl = buildIntro(a, b, c);
  tl.seek(0.9);
  tl.seek(0);
  for (const el of [a, b, c]) expect(y(el)).toBe(30);
});

it('старты связаны так, как сказано в условии', () => {
  const tl = buildIntro(make(), make(), make());
  const [first, second, third] = tl.getChildren();
  expect(second.startTime() - first.endTime()).toBeCloseTo(-0.2, 6);
  expect(third.startTime() - second.startTime()).toBeCloseTo(0.1, 6);
});
`,
  walkthrough: {
    steps: [
      { title: 'Первая анимация', text: 'Без позиции анимация встаёт в конец таймлайна, а он пока пуст, значит, на 0.', code: `.fromTo(title, hidden, { ...shown, duration: 0.6 })` },
      { title: 'Нахлёст', text: '`-=0.2` — на 0.2 с раньше конца таймлайна. Он сейчас равен 0.6, значит, старт в 0.4.', code: `.fromTo(text, hidden, { ...shown, duration: 0.5 }, '-=0.2')` },
      { title: 'Относительно старта предыдущей', text: '`<` — старт последней добавленной анимации, а `<0.1` — на 0.1 с позже него. Получается 0.5.', code: `.fromTo(button, hidden, { ...shown, duration: 0.4 }, '<0.1')` },
      { title: 'Зачем всё это', text: 'Если `title` станет длиться 1 с, `text` и `button` сдвинутся сами. С числами `0.4` и `0.5` пришлось бы пересчитывать всё вручную.' },
    ],
    mistakes: [
      'Написать `0.4` вместо `-=0.2`: на момент проверки всё совпадёт, но при правке длительности расстановка развалится.',
      'Написать `<0.1` у `text`: это 0.1 от старта `title`, а не от конца.',
      'Задать `delay` вместо позиции: работает, но следующая относительная позиция будет считаться с учётом задержки, и это труднее читать.',
    ],
  },
  hints: [
    'Позиция — последний аргумент метода `.fromTo`, после объекта с концом.',
    'Нахлёст на 0.2 с — `-=0.2`.',
    'От старта предыдущей анимации — `<0.1`.',
  ],
});

export const resolvePositionEx = exercise({
  id: 'gsap-resolve-position',
  title: 'Куда встанет анимация: позиционный параметр',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет ответ с настоящей библиотекой.
// resolvePosition(position, { recent, end, labels }, insertedDuration) -> время старта
//   recent — последняя добавленная анимация { start, duration } или null (тогда её старт и длина 0)
//   end — текущий конец таймлайна; labels — объект метка -> время
//   insertedDuration — длина вставляемой анимации
//
//   undefined             end
//   число или '1.5'       это время
//   '<' и '>'             старт и конец recent
//   '<0.5', '>-0.5'       плюс смещение в секундах
//   '<50%', '>-25%'       смещение в процентах от длины recent
//   '<+=50%', '>-=25%'    смещение в процентах от длины вставляемой анимации
//   '+=1', '-=0.5'        от end, в секундах
//   '+=50%', '-=25%'      от end, в процентах от длины вставляемой анимации
//   'mid'                 время метки; неизвестная метка считается как end
//   'mid+=1', 'mid-=25%'  от метки, как и выше
export function resolvePosition(position, ctx, insertedDuration) {
  return 0;
}
`,
  solution: `
import gsap from 'gsap';

export function resolvePosition(position, ctx, insertedDuration) {
  if (position === undefined) return ctx.end;
  if (typeof position === 'number') return position;
  if (!Number.isNaN(Number(position)) && !(position in ctx.labels)) return Number(position);

  const recentStart = ctx.recent ? ctx.recent.start : 0;
  const recentDuration = ctx.recent ? ctx.recent.duration : 0;
  const percent = position.endsWith('%');
  const eq = position.indexOf('=');
  const first = position[0];

  if (first === '<' || first === '>') {
    const anchor = first === '<' ? recentStart : recentStart + recentDuration;
    const offset = parseFloat(position.slice(1).replace('=', '')) || 0;
    if (!percent) return anchor + offset;
    return anchor + (offset * (eq < 0 ? recentDuration : insertedDuration)) / 100;
  }

  if (eq < 0) return position in ctx.labels ? ctx.labels[position] : ctx.end;

  const value = parseFloat(position[eq - 1] + position.slice(eq + 1));
  const offset = percent ? (value / 100) * insertedDuration : value;
  const base = eq > 1 ? resolvePosition(position.slice(0, eq - 1), ctx, insertedDuration) : ctx.end;
  return base + offset;
}
`,
  tests: `
// Таймлайн из урока: длинная анимация 0..3, последняя добавленная 1..2, метка mid на 1, вставляем анимацию длиной 2
const CTX = { recent: { start: 1, duration: 1 }, end: 3, labels: { mid: 1 } };
const realStart = (position, inserted = 2) => {
  const tl = gsap.timeline({ paused: true }).addLabel('mid', 1)
    .to({ v: 0 }, { v: 1, duration: 3 }, 0)
    .to({ v: 0 }, { v: 1, duration: 1 }, 1)
    .to({ v: 0 }, { v: 1, duration: inserted }, position);
  return tl.recent().startTime();
};

it.each([
  [undefined, 3], [1.5, 1.5], ['1.5', 1.5], ['+=1', 4], ['-=0.5', 2.5], ['>', 2], ['<', 1],
  ['>0.5', 2.5], ['<0.5', 1.5], ['>-0.5', 1.5], ['<50%', 1.5], ['>50%', 2.5], ['-=25%', 2.5],
  ['+=50%', 4], ['<+=50%', 2], ['>-=25%', 1.5], ['mid', 1], ['mid+=1', 2], ['mid-=25%', 0.5], ['mid+=50%', 2],
])('числа из урока: позиция %s даёт %s, как и в GSAP', (position, expected) => {
  expect(resolvePosition(position, CTX, 2)).toBeCloseTo(expected, 6);
  expect(realStart(position)).toBeCloseTo(expected, 6);
});

it('неизвестная метка — конец таймлайна', () => {
  expect(resolvePosition('nope', CTX, 2)).toBe(3);
  expect(realStart('nope')).toBe(3);
});

it('метка может называться числом', () => {
  const ctx = { ...CTX, labels: { 7: 1 } };
  expect(resolvePosition('7', ctx, 2)).toBe(1);
});

it('проценты зависят от длины нужной анимации', () => {
  const ctx = { recent: { start: 0, duration: 4 }, end: 4, labels: {} };
  expect(resolvePosition('<50%', ctx, 10)).toBe(2);
  expect(resolvePosition('<+=50%', ctx, 10)).toBe(5);
  expect(resolvePosition('-=10%', ctx, 10)).toBe(3);
});

it('пустой таймлайн: recent = null', () => {
  const ctx = { recent: null, end: 0, labels: {} };
  for (const [position, expected] of [['>', 0], ['<', 0], ['>0.5', 0.5], ['<50%', 0], ['+=1', 1], [undefined, 0]]) {
    expect(resolvePosition(position, ctx, 2)).toBeCloseTo(expected, 6);
  }
});

it('случайные наборы совпадают с настоящим GSAP', () => {
  let seed = 12345;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
  const POS = [undefined, 2, '>', '<', '>0.25', '<0.25', '+=0.5', '-=0.25', '<50%', '>50%', '<+=50%', '>-=25%', '+=50%', '-=25%', 'mid', 'mid+=0.5', 'mid+=50%'];
  for (let i = 0; i < 300; i++) {
    const a = (1 + rnd(8)) / 4;
    const b = (1 + rnd(8)) / 4;
    const c = (1 + rnd(8)) / 4;
    const position = POS[rnd(POS.length)];
    const tl = gsap.timeline({ paused: true }).addLabel('mid', 1)
      .to({ v: 0 }, { v: 1, duration: a }, 0)
      .to({ v: 0 }, { v: 1, duration: b }, 1);
    const ctx = { recent: { start: 1, duration: b }, end: Math.max(a, 1 + b), labels: { mid: 1 } };
    tl.to({ v: 0 }, { v: 1, duration: c }, position);
    expect(resolvePosition(position, ctx, c), 'позиция ' + position).toBeCloseTo(tl.recent().startTime(), 6);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Простые случаи', text: 'Нет позиции — конец таймлайна. Число или строка-число — это время. Метка с числовым именем важнее числа, поэтому проверяем её наличие.', code: `if (position === undefined) return ctx.end;\nif (typeof position === 'number') return position;` },
      { title: '< и >', text: 'Опорная точка — старт или конец последней добавленной анимации. Если в записи есть `=`, проценты считаются от вставляемой анимации, а без него — от последней.', code: `const anchor = first === '<' ? recentStart : recentStart + recentDuration;` },
      { title: 'Метка', text: 'Если `=` нет, вся строка — имя метки. Неизвестная метка в GSAP создаётся на конце таймлайна, поэтому возвращаем `end`.' },
      { title: 'Смещение со знаком', text: 'Символ перед `=` — это знак. Склеиваем его с числом и получаем смещение со знаком: `-=0.5` даёт `-0.5`.', code: `const value = parseFloat(position[eq - 1] + position.slice(eq + 1));` },
      { title: 'Опора слева от знака', text: 'Если перед знаком что-то есть (`mid+=1`), это метка: считаем её той же функцией. Если нет, опора — конец таймлайна.', code: `const base = eq > 1 ? resolvePosition(position.slice(0, eq - 1), ctx, insertedDuration) : ctx.end;` },
    ],
    mistakes: [
      'Считать `">"` концом таймлайна: это конец последней добавленной анимации, а она могла закончиться раньше.',
      'Брать проценты всегда от одной и той же анимации: `<50%` — от последней, а `<+=50%` и `-=25%` — от вставляемой.',
      'Искать `=` без учёта знака: в `mid-=1` при срезе до `=` останется `mid-`, и метка не найдётся.',
    ],
  },
  hints: [
    'Разберите случаи по первому символу: `<` и `>` отдельно, остальное после.',
    'Положение `=` в строке подсказывает всё: нет его — это метка, он в позиции 1 — опора конец таймлайна, дальше — опора метка.',
    'Проценты: без `=` у `<` и `>` — от `recent`, в остальных случаях — от `insertedDuration`.',
  ],
});

export const fromInTimeline = exercise({
  id: 'gsap-from-in-timeline',
  title: 'Два from в таймлайне: элемент не возвращается на место',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';

// bounceIn(el) -> таймлайн на паузе. Элемент прилетает слева, а затем качается справа:
//   0..1 с  x от -100 до 0
//   1..2 с  x от 100 до 0
//   ease 'none'; до старта элемент стоит в x = -100.
//
// Баг: в конце элемент остаётся в x = -100, а не в 0.
export function bounceIn(el) {
  return gsap
    .timeline({ paused: true })
    .from(el, { x: -100, duration: 1, ease: 'none' })
    .from(el, { x: 100, duration: 1, ease: 'none' });
}
`,
  solution: `
import gsap from 'gsap';

export function bounceIn(el) {
  return gsap
    .timeline({ paused: true })
    .fromTo(el, { x: -100 }, { x: 0, duration: 1, ease: 'none' })
    .fromTo(el, { x: 100 }, { x: 0, duration: 1, ease: 'none', immediateRender: false });
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = () => { const el = document.createElement('div'); document.body.append(el); return el; };
const x = (el) => gsap.getProperty(el, 'x');

it('до старта элемент в x = -100', () => {
  const el = make();
  bounceIn(el);
  expect(x(el)).toBe(-100);
});

it('длина 2 с и две анимации', () => {
  const tl = bounceIn(make());
  expect(tl.duration()).toBe(2);
  expect(tl.getChildren().length).toBe(2);
  expect(tl.paused()).toBe(true);
});

it('первая секунда: от -100 к 0', () => {
  const el = make();
  const tl = bounceIn(el);
  tl.seek(0.5);
  expect(x(el)).toBeCloseTo(-50, 3);
});

it('вторая секунда: от 100 к 0', () => {
  const el = make();
  const tl = bounceIn(el);
  tl.seek(1.5);
  expect(x(el)).toBeCloseTo(50, 3);
});

it('в конце элемент на месте', () => {
  const el = make();
  bounceIn(el).seek(2);
  expect(x(el)).toBe(0);
});

it('при возврате назад значения снова верные', () => {
  const el = make();
  const tl = bounceIn(el);
  tl.seek(2);
  tl.seek(1.5);
  expect(x(el)).toBeCloseTo(50, 3);
  tl.seek(0.5);
  expect(x(el)).toBeCloseTo(-50, 3);
  tl.seek(0);
  expect(x(el)).toBe(-100);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что случилось', text: 'Обе анимации создаются сразу, ещё до запуска. Первый `from` сразу записал `x = -100`. Второй `from` читает конец при создании и видит те самые -100: это и стало его концом.' },
      { title: 'Лечим конец', text: 'Конец нужно задать явно: `fromTo`.', code: `.fromTo(el, { x: -100 }, { x: 0, duration: 1, ease: 'none' })` },
      { title: 'Новая проблема', text: '`fromTo` тоже записывает начало сразу. Без дополнительной настройки второй записал бы `x = 100`, и элемент до старта стоял бы справа.' },
      { title: 'immediateRender: false', text: 'Эта настройка откладывает запись начала до момента, когда таймлайн дойдёт до анимации. Значит, до старта работает значение первой анимации.', code: `.fromTo(el, { x: 100 }, { x: 0, duration: 1, ease: 'none', immediateRender: false })` },
    ],
    mistakes: [
      'Заменить только первый `from`: второй всё равно прочитает конец из уже изменённого значения.',
      'Забыть `immediateRender: false`: до старта элемент окажется в начале второй анимации, потому что она записала значение последней.',
      'Поставить `immediateRender: false` на обе анимации: до старта элемент не будет в `x = -100`.',
    ],
  },
  hints: [
    'В какой момент второй `from` читает свой конец и что в этот момент лежит в `x`?',
    'Конец задаётся явно через `fromTo`.',
    'Чтобы вторая анимация не записывала начало заранее, есть настройка `immediateRender`.',
  ],
});

export const buildPage = exercise({
  id: 'gsap-build-page',
  title: 'Вложенные таймлайны: страница из блоков',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// buildPage(a, b, c) -> { master, intro, content }
//   intro   — таймлайн: a, потом b. Каждый x от 0 до 100, 1 с, ease 'none'. Значит, длина 2 с.
//   content — таймлайн: c, x от 0 до 100, 1 с, ease 'none'.
//   master  — таймлайн на паузе: intro, затем метка 'content' там, где начнётся content,
//             а content начинается на 0.5 с раньше конца intro.
export function buildPage(a, b, c) {
  return { master: gsap.timeline({ paused: true }), intro: gsap.timeline(), content: gsap.timeline() };
}
`,
  solution: `
import gsap from 'gsap';

export function buildPage(a, b, c) {
  const move = { x: 100, duration: 1, ease: 'none' };
  const intro = gsap.timeline().to(a, move).to(b, move);
  const content = gsap.timeline().to(c, move);
  const master = gsap
    .timeline({ paused: true })
    .add(intro)
    .addLabel('content', '-=0.5')
    .add(content, 'content');
  return { master, intro, content };
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = () => { const el = document.createElement('div'); document.body.append(el); return el; };
const x = (el) => gsap.getProperty(el, 'x');
const setup = () => { const [a, b, c] = [make(), make(), make()]; return { a, b, c, ...buildPage(a, b, c) }; };

it('intro и content вложены в master', () => {
  const { master, intro, content } = setup();
  expect(intro.parent).toBe(master);
  expect(content.parent).toBe(master);
  expect(master.paused()).toBe(true);
});

it('длины и старты', () => {
  const { master, intro, content } = setup();
  expect(intro.duration()).toBe(2);
  expect(content.duration()).toBe(1);
  expect(intro.startTime()).toBe(0);
  expect(content.startTime()).toBe(1.5);
  expect(master.duration()).toBe(2.5);
});

it('метка content стоит на старте content', () => {
  const { master, content, b, c } = setup();
  expect(master.labels.content).toBe(content.startTime());
  master.seek('content');
  expect(x(b)).toBeCloseTo(50, 3);
  expect(x(c)).toBe(0);
});

it('значения на общей шкале', () => {
  const { master, a, b, c } = setup();
  master.seek(0.5);
  expect(x(a)).toBeCloseTo(50, 3);
  expect(x(b)).toBe(0);
  master.seek(2);
  expect(x(a)).toBe(100);
  expect(x(b)).toBe(100);
  expect(x(c)).toBeCloseTo(50, 3);
  master.seek(0);
  expect(x(a)).toBe(0);
});

it('timeScale блока действует снаружи, но старт соседа не двигает', () => {
  const { master, intro, content } = setup();
  content.timeScale(2);
  expect(master.duration()).toBeCloseTo(2, 6);
  intro.timeScale(2);
  expect(intro.endTime()).toBeCloseTo(1, 6);
  expect(content.startTime()).toBe(1.5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем вкладывать', text: 'Каждый блок страницы собирается своей функцией и ничего не знает о других. Снаружи это одна анимация с длительностью, поэтому её ставят в общий таймлайн так же, как твин.' },
      { title: 'Блоки', text: 'Вложенные таймлайны создаются без паузы: ими управляет родитель. Пауза на вложенном остановила бы его и внутри родителя.', code: `const intro = gsap.timeline().to(a, move).to(b, move);\nconst content = gsap.timeline().to(c, move);` },
      { title: 'Сборка и метка', text: '`add` ставит таймлайн как обычную анимацию. Метку ставим позицией `-=0.5`, то есть на 0.5 с раньше конца, а блок вставляем на метку.', code: `.add(intro)\n.addLabel('content', '-=0.5')\n.add(content, 'content');` },
      { title: 'Что это даёт', text: '`master.seek("content")` перематывает к блоку по имени, а `content.timeScale(2)` ускоряет только его: длина родителя станет 2 с. Но позиция считается один раз, при вставке: если ускорить `intro`, старт `content` останется на 1.5.' },
    ],
    mistakes: [
      'Создать вложенные таймлайны с `paused: true`: родитель дойдёт до них, а они не заиграют.',
      'Поставить метку без позиции и вставить `content` с `-=0.5`: метка окажется на конце `intro`, а не на старте `content`.',
      'Склеивать анимации разных блоков в одном длинном таймлайне: перемотку к блоку и его отдельную скорость придётся делать вручную.',
    ],
  },
  hints: [
    'Вложенный таймлайн вставляется методом `add`.',
    'У `addLabel` второй аргумент — позиция, те же правила, что и у анимаций.',
    'Паузу ставьте только на `master`.',
  ],
});

export const createTimelineEx = exercise({
  id: 'gsap-create-timeline',
  title: '🔧 Мини-таймлайн',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет ответ с настоящей библиотекой.
// Готово из прошлой задачи (короткая версия):
const resolvePosition = (position, ctx, inserted) => {
  if (position === undefined) return ctx.end;
  if (typeof position === 'number') return position;
  const first = position[0];
  const eq = position.indexOf('=');
  const recentStart = ctx.recent ? ctx.recent.start : 0;
  const recentDuration = ctx.recent ? ctx.recent.duration : 0;
  if (first === '<') return recentStart + (parseFloat(position.slice(1)) || 0);
  if (first === '>') return recentStart + recentDuration + (parseFloat(position.slice(1)) || 0);
  if (eq < 0) return position in ctx.labels ? ctx.labels[position] : ctx.end;
  const offset = parseFloat(position[eq - 1] + position.slice(eq + 1));
  return (eq > 1 ? resolvePosition(position.slice(0, eq - 1), ctx, inserted) : ctx.end) + offset;
};

// miniTimeline() -> таймлайн с ручным временем. Все методы, кроме чтения, возвращают таймлайн для цепочки.
//   to(target, { x: число, ..., duration = 0.5, ease = p => 1 - (1 - p) ** 2 }, position)
//       твин на обычном объекте. Начальное значение читается при ПЕРВОЙ отрисовке с временем больше нуля.
//   add(child, position)         вставить другой miniTimeline как одну анимацию
//   addLabel(name, position)     метка; labels — объект метка -> время
//   seek(timeOrLabel)            перейти к моменту, зажатому в 0..duration(), и обновить значения
//   time(), duration()           текущее время и конец таймлайна
//
// Как рисовать момент t. Для каждого ребёнка: локальное время = t - старт, зажатое в 0..длина ребёнка.
//   1. Дети обходятся по времени старта; при равном старте — в порядке добавления.
//   2. Вперёд — от первого к последнему. Назад — от последнего к первому: на общем свойстве должен победить тот, кто раньше.
//   3. Если локальное время ребёнка не изменилось, его не рисуем. Закончившийся твин не должен затирать чужое значение.
//   В твине: значение = начало + (конец - начало) * ease(доля). Кривая вызывается всегда, и на концах тоже.
export function miniTimeline() {
  return {};
}
`,
  solution: `
import gsap from 'gsap';

const resolvePosition = (position, ctx, inserted) => {
  if (position === undefined) return ctx.end;
  if (typeof position === 'number') return position;
  const first = position[0];
  const eq = position.indexOf('=');
  const recentStart = ctx.recent ? ctx.recent.start : 0;
  const recentDuration = ctx.recent ? ctx.recent.duration : 0;
  if (first === '<') return recentStart + (parseFloat(position.slice(1)) || 0);
  if (first === '>') return recentStart + recentDuration + (parseFloat(position.slice(1)) || 0);
  if (eq < 0) return position in ctx.labels ? ctx.labels[position] : ctx.end;
  const offset = parseFloat(position[eq - 1] + position.slice(eq + 1));
  return (eq > 1 ? resolvePosition(position.slice(0, eq - 1), ctx, inserted) : ctx.end) + offset;
};

const SERVICE = new Set(['duration', 'ease']);

function createTween(target, vars) {
  const { duration = 0.5, ease = (p) => 1 - (1 - p) ** 2 } = vars;
  const keys = Object.keys(vars).filter((key) => !SERVICE.has(key));
  let from = null;
  return {
    duration: () => duration,
    render(local) {
      if (!from) from = keys.map((key) => target[key]);
      const p = duration > 0 ? local / duration : 1;
      keys.forEach((key, i) => { target[key] = from[i] + (vars[key] - from[i]) * ease(p); });
    },
  };
}

export function miniTimeline() {
  const children = [];
  const labels = {};
  let recent = null;
  let end = 0;
  let current = 0;

  const context = () => ({ recent, end, labels });

  function place(animation, position) {
    const duration = animation.duration();
    const start = resolvePosition(position, context(), duration);
    recent = { animation, start, duration, local: 0 };
    children.push(recent);
    children.sort((a, b) => a.start - b.start); // сортировка устойчивая: равные остаются в порядке добавления
    end = Math.max(end, start + duration);
  }

  function render(time) {
    const forward = time >= current;
    current = time;
    const order = forward ? children : [...children].reverse();
    for (const child of order) {
      const local = Math.min(Math.max(time - child.start, 0), child.duration);
      if (local === child.local) continue;
      child.local = local;
      child.animation.render(local);
    }
  }

  const tl = {
    labels,
    to(target, vars, position) { place(createTween(target, vars), position); return tl; },
    add(child, position) { place(child, position); return tl; },
    addLabel(name, position) { labels[name] = resolvePosition(position, context(), 0); return tl; },
    seek(value) {
      const time = typeof value === 'string' ? labels[value] : value;
      render(Math.min(Math.max(time, 0), end));
      return tl;
    },
    time: () => current,
    duration: () => end,
    render,
  };
  return tl;
}
`,
  tests: `
const none = (p) => p;

// Одно и то же строим на мини-таймлайне и на настоящем GSAP и сравниваем значения
function compare(build, times) {
  const mineTargets = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } };
  const realTargets = { a: { x: 0, y: 0 }, b: { x: 0, y: 0 } };
  const mine = build(miniTimeline(), () => miniTimeline(), mineTargets);
  const real = build(gsap.timeline({ paused: true }), () => gsap.timeline(), realTargets);
  expect(mine.duration(), 'длина').toBeCloseTo(real.duration(), 6);
  for (const t of times) {
    mine.seek(t);
    real.seek(t);
    expect(mine.time(), 'time при ' + t).toBeCloseTo(real.time(), 6);
    for (const name of ['a', 'b']) {
      for (const key of ['x', 'y']) {
        // GSAP округляет записанные значения до 5 знаков, поэтому сравниваем с точностью 4
        expect(mineTargets[name][key], name + '.' + key + ' при t = ' + t).toBeCloseTo(realTargets[name][key], 4);
      }
    }
  }
}

it('цепочка методов и чтение', () => {
  const tl = miniTimeline();
  expect(tl.to({ x: 0 }, { x: 1, duration: 1 })).toBe(tl);
  expect(tl.add(miniTimeline())).toBe(tl);
  expect(tl.addLabel('m')).toBe(tl);
  expect(tl.seek(0.5)).toBe(tl);
  expect(tl.time()).toBe(0.5);
  expect(tl.duration()).toBe(1);
});

it('последовательность и параметр по умолчанию', () => {
  compare((tl, _, { a, b }) => tl.to(a, { x: 100, duration: 1, ease: none }).to(b, { x: 50 }), [0.25, 1, 1.25, 1.5, 0.5, 0]);
});

it('следующий твин читает начало на первой отрисовке', () => {
  compare((tl, _, { a }) => tl.to(a, { x: 100, duration: 1, ease: none }).to(a, { x: 200, duration: 1, ease: none }), [0.5, 1.5, 2, 1.5, 0.5, 0, 1.5]);
});

it('прыжок сразу через несколько твинов', () => {
  compare((tl, _, { a }) => tl.to(a, { x: 100, duration: 1, ease: none }).to(a, { x: 200, duration: 1, ease: none }).to(a, { x: 50, duration: 1, ease: none }), [2.5, 0.5, 3, 0]);
});

it('позиции', () => {
  compare((tl, _, { a, b }) => tl
    .to(a, { x: 100, duration: 2, ease: none })
    .to(b, { x: 100, duration: 1, ease: none }, '-=0.5')
    .to(b, { y: 100, duration: 1, ease: none }, '<')
    .to(a, { y: 100, duration: 1, ease: none }, '>0.25')
    .to(a, { y: 0, duration: 0.5, ease: none }, '+=0.5'), [0.3, 1.7, 2.6, 2.9, 4, 4.5, 2, 0.2]);
});

it('вперёд побеждает более поздний, назад — более ранний', () => {
  compare((tl, _, { a }) => tl
    .to(a, { x: 100, duration: 2, ease: none }, 0)
    .to(a, { x: -100, duration: 1, ease: none }, 0.5), [0.25, 1, 1.5, 2, 1.75, 1, 0.25, 0]);
});

it('закончившийся твин не затирает значение идущего', () => {
  compare((tl, _, { a }) => tl
    .to(a, { x: 100, duration: 2, ease: none }, 0)
    .to(a, { x: -100, duration: 0.25, ease: none }, 0.5), [0.6, 1, 1.5, 1.75]);
});

it('равный старт: порядок добавления', () => {
  compare((tl, _, { a }) => tl
    .to(a, { x: 10, duration: 1, ease: none }, 1)
    .to(a, { x: 20, duration: 1, ease: none }, 1)
    .to(a, { y: 5, duration: 1, ease: none }, 0), [0.5, 1.5, 2, 1.25, 0.5, 1.5]);
});

it('метки', () => {
  const build = (tl, _, { a }) => tl
    .to(a, { x: 100, duration: 1, ease: none })
    .addLabel('m')
    .addLabel('later', 'm+=0.5')
    .to(a, { y: 100, duration: 1, ease: none }, 'later');
  compare(build, [0.5, 1, 1.5, 2, 2.5]);
  const mine = build(miniTimeline(), null, { a: { x: 0, y: 0 } });
  expect(mine.labels).toEqual({ m: 1, later: 1.5 });
  mine.seek('later');
  expect(mine.time()).toBe(1.5);
});

it('кривая работает и на концах: как в GSAP', () => {
  compare((tl, _, { a }) => tl.to(a, { x: 100, duration: 1, ease: () => 0.5 }), [0.5, 1, 0.5, 0]);
});

it('время зажато в пределах таймлайна', () => {
  const target = { x: 0 };
  const tl = miniTimeline().to(target, { x: 100, duration: 1, ease: none });
  tl.seek(5);
  expect(tl.time()).toBe(1);
  expect(target.x).toBe(100);
  tl.seek(-1);
  expect(tl.time()).toBe(0);
  expect(target.x).toBe(0);
});

it('вложенные таймлайны', () => {
  compare((tl, nested, { a, b }) => tl
    .to(a, { x: 100, duration: 1, ease: none })
    .add(nested().to(b, { x: 100, duration: 1, ease: none }).to(b, { y: 100, duration: 1, ease: none }), '-=0.5')
    .to(a, { y: 100, duration: 1, ease: none }), [0.25, 0.75, 1.5, 2, 2.5, 3.5, 1.2, 0]);
});

it('случайные таймлайны совпадают с настоящим GSAP', () => {
  let seed = 777;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; };
  const POS = [undefined, 0, 1, '>', '<', '>0.25', '<0.25', '+=0.5', '-=0.25', 'm', 'm+=0.5'];
  const VALUES = [10, -40, 75, 120];
  for (let run = 0; run < 150; run++) {
    const plan = [];
    const count = 2 + rnd(5);
    for (let i = 0; i < count; i++) {
      plan.push({
        name: rnd(2) ? 'a' : 'b',
        key: rnd(2) ? 'x' : 'y',
        value: VALUES[rnd(VALUES.length)],
        duration: (1 + rnd(6)) / 4,
        position: i === 0 ? undefined : POS[rnd(POS.length)],
        ease: rnd(2) ? none : (p) => p * p,
      });
    }
    const times = [];
    for (let i = 0; i < 8; i++) times.push(rnd(40) / 8 + 0.01);
    compare((tl, _, targets) => {
      tl.addLabel('m', 0.75);
      for (const step of plan) {
        tl.to(targets[step.name], { [step.key]: step.value, duration: step.duration, ease: step.ease }, step.position);
      }
      return tl;
    }, times);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Твин с отложенным чтением', text: 'Твин умеет одно: `render(local)`. Начальные значения он читает на первой отрисовке. Благодаря этому второй твин подряд начнёт с того значения, на котором закончил первый. До первого ненулевого времени таймлайн твин не вызовет: локальное время не менялось.', code: `if (!from) from = keys.map((key) => target[key]);` },
      { title: 'Единый интерфейс', text: 'У твина и таймлайна одинаковые `duration()` и `render(local)`. Родитель не отличает их друг от друга. Поэтому вложенность получается сама, без отдельного кода.' },
      { title: 'Позиция и порядок', text: 'При вставке считаем старт, запоминаем последнюю анимацию и сортируем детей по старту. Сортировка в JS устойчивая, поэтому при равном старте порядок добавления сохраняется.', code: `recent = { animation, start, duration, local: 0 };\nchildren.push(recent);\nchildren.sort((a, b) => a.start - b.start);` },
      { title: 'Направление', text: 'Вперёд идём от первого к последнему: на общем свойстве остаётся значение более позднего твина. Назад идём от последнего к первому: откатываем в обратном порядке, и остаётся значение более раннего.', code: `const order = forward ? children : [...children].reverse();` },
      { title: 'Не рисовать лишнего', text: 'Запоминаем локальное время каждого ребёнка и пропускаем его, если оно не изменилось. Иначе закончившийся короткий твин на каждом шаге записывал бы свой конец поверх идущего длинного.', code: `if (local === child.local) continue;` },
    ],
    mistakes: [
      'Читать начальные значения при создании твина: второй твин подряд стартует не от конца первого, а от исходного значения.',
      'Обходить детей в одном порядке при любом направлении: на перекрывающихся твинах значение при перемотке назад будет неверным.',
      'Рисовать всех детей на каждом шаге: закончившийся твин затрёт значение идущего.',
      'Писать отдельный код для вложенных таймлайнов: достаточно одинакового интерфейса у твина и таймлайна.',
    ],
  },
  hints: [
    'Сделайте твину и таймлайну общий интерфейс: `duration()` и `render(локальноеВремя)`.',
    'Для каждого ребёнка храните `start`, `duration` и последнее локальное время.',
    'Направление определяется сравнением нового времени с текущим.',
    'Первая отрисовка твина — это и есть момент чтения его начальных значений.',
  ],
});

export const timelineDemo = playground({
  id: 'gsap-timeline-demo',
  env: 'react',
  title: 'Настоящий таймлайн: заставка с метками и управлением',
  code: `
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

export default function App() {
  const root = useRef(null);
  const tl = useRef(null);
  const slider = useRef(null);
  const timeLabel = useRef(null);

  useLayoutEffect(() => {
    // Селекторы ищем только внутри компонента: querySelector на корне
    const find = (selector) => root.current.querySelector(selector);
    const hidden = { y: 30, autoAlpha: 0 };
    const shown = { y: 0, autoAlpha: 1, duration: 0.6, ease: 'power2.out' };

    // На паузе: иначе заставка отыграла бы при загрузке, пока песочница ещё за пределами экрана
    tl.current = gsap.timeline({
      paused: true,
      onUpdate: () => {
        slider.current.value = tl.current.progress();
        timeLabel.current.textContent = tl.current.time().toFixed(2);
      },
    })
      .fromTo(find('.title'), hidden, shown)
      .fromTo(find('.text'), hidden, shown, '-=0.3')
      .addLabel('buttons', '-=0.2')
      .fromTo(find('.one'), { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(2)' }, 'buttons')
      .fromTo(find('.two'), { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.4, ease: 'back.out(2)' }, '<0.1');

    // revert убирает все записанные анимацией стили и останавливает её
    return () => tl.current.revert();
  }, []);

  // play во время движения и на конце ничего не меняет, а reverse в начале тоже: играть уже нечего.
  // Поэтому кнопка начинает заново. Сравниваем с запасом: ползунок мог остановиться у самого края.
  const play = () => {
    const t = tl.current;
    const running = t.isActive() && !t.reversed();
    if (running || t.progress() > 0.98) t.restart();
    else t.play();
  };
  const reverse = () => {
    if (tl.current.progress() < 0.02) tl.current.progress(1);
    tl.current.reverse();
  };

  const button = { padding: '6px 10px', marginRight: 6, marginBottom: 6 };

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ minHeight: 150 }}>
        <h2 className="title" style={{ margin: '0 0 6px' }}>Заголовок заставки</h2>
        <p className="text" style={{ margin: '0 0 10px' }}>Текст появляется с нахлёстом на заголовок.</p>
        <span className="one" style={{ display: 'inline-block', padding: '6px 12px', marginRight: 8, borderRadius: 6, background: '#88ce02' }}>Первая</span>
        <span className="two" style={{ display: 'inline-block', padding: '6px 12px', borderRadius: 6, background: '#c9e88a' }}>Вторая</span>
      </div>
      <input
        ref={slider}
        type="range"
        min="0"
        max="1"
        step="0.001"
        defaultValue="0"
        aria-label="Прогресс таймлайна"
        style={{ width: '100%' }}
        onChange={(e) => tl.current.pause().progress(Number(e.target.value))}
      />
      <p style={{ margin: '4px 0 10px' }}>Время: <span ref={timeLabel}>0.00</span> с</p>
      <button style={button} onClick={play}>play</button>
      <button style={button} onClick={() => tl.current.pause()}>pause</button>
      <button style={button} onClick={reverse}>reverse</button>
      <button style={button} onClick={() => tl.current.restart()}>restart</button>
      <button style={button} onClick={() => tl.current.pause().seek('buttons', false)}>pause + seek('buttons')</button>
      <button style={button} onClick={() => tl.current.tweenFromTo(0, 'buttons')}>tweenFromTo(0, 'buttons')</button>
      <button style={button} onClick={() => tl.current.timeScale(0.25)}>timeScale 0.25</button>
      <button style={button} onClick={() => tl.current.timeScale(1)}>timeScale 1</button>
    </div>
  );
}
`,
});
