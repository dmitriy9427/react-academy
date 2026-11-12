import { exercise, playground, quiz } from '../../src/data/types';

// Общий код тестов: настоящий GSAP в happy-dom, где раскладки нет (getBoundingClientRect даёт нули).
// Поэтому тесты подставляют свой getBoundingClientRect, а время ведут руками: tween.progress(), timeline.seek(t, false).

export const transitionQuiz = quiz({
  id: 'gsap-awwwards-interaction-transition-quiz',
  level: 'J',
  question:
    'Переход между страницами сделан шторкой: за 0.5 с шторка закрывает экран снизу вверх, потом за 0.5 с открывает его, уезжая вверх. Когда в этом таймлайне нужно заменить содержимое страницы?',
  code: `tl.fromTo(overlay, { scaleY: 0 }, { scaleY: 1, duration: 0.5 })   // 0 … 0.5 с: шторка закрывает экран
  .call(swapContent)                                              // ← когда?
  .fromTo(overlay, { scaleY: 1 }, { scaleY: 0, duration: 0.5 });  // 0.5 … 1 с: шторка открывает экран`,
  options: [
    {
      text: 'Ровно между двумя движениями, на 0.5 с: шторка закрыла экран целиком, читатель не видит замены',
      correct: true,
      explain:
        'Смысл шторки в том, чтобы прикрыть момент, когда страница «перестраивается». Пока `scaleY` меньше 1, часть старой страницы ещё видна; когда равен 1, экран закрыт, и замену никто не заметит. `.call()` без позиции ставится сразу после предыдущего твина, то есть как раз на 0.5 с.',
    },
    {
      text: 'В самом начале, на 0 с: так новая страница готова раньше',
      explain: 'Старая страница исчезнет из-под шторки сразу, в первом же кадре. Читатель увидит, как текст меняется на глазах, пока шторка только начала ехать: эффект теряет смысл.',
    },
    {
      text: 'В самом конце, на 1 с, когда шторка ушла',
      explain: 'Тогда после открытия шторки читатель увидит старую страницу, а потом она мигнёт и заменится.',
    },
    {
      text: 'На 0.25 с: посередине закрытия',
      explain: 'Шторка на этот момент закрыла половину экрана (`scaleY` около 0.5), вторая половина с заменой на виду.',
    },
  ],
});

export const cursorQuiz = quiz({
  id: 'gsap-awwwards-interaction-cursor-quiz',
  level: 'M',
  question:
    'Кольцо-курсор догоняет мышь через `quickTo(ring, "x")` и `quickTo(ring, "y")`. Над ссылкой его нужно плавно увеличить до `scale: 2.5`. Что написать в обработчике наведения?',
  options: [
    {
      text: '`gsap.to(ring, { scale: 2.5, duration: 0.3, overwrite: "auto" })`: это другое свойство, оно не мешает твинам `x` и `y`',
      correct: true,
      explain:
        '`quickTo` держит по одному твину на свойство (`x` и `y`). Новый твин по `scale` с ними не пересекается, поэтому кольцо и едет за мышью, и растёт (проверено запуском: у кольца два твина `quickTo` плюс один новый, `x` доехал до цели). `overwrite: "auto"` убирает только предыдущие твины **того же свойства**, то есть старый `scale` при быстром наведении туда-сюда.',
    },
    {
      text: '`gsap.to(ring, { scale: 2.5, duration: 0.3, overwrite: true })`',
      explain: '`overwrite: true` убивает **все** твины этого элемента, в том числе твины `quickTo`. Кольцо перестанет догонять мышь, пока вы не создадите `quickTo` заново.',
    },
    {
      text: 'Заново создать `quickTo` с `scale` внутри `mousemove`',
      explain: 'Функции `quickTo` создают один раз, вне обработчика; иначе вернётся лавина твинов из [34/11](/learn/34-gsap/11-performance-engine). Для редкого события «навели на ссылку» `gsap.to` подходит лучше.',
    },
    {
      text: 'Менять размер через `width` и `height`: `scale` у кольца с `x` и `y` конфликтует',
      explain: '`x`, `y` и `scale` — части одной `transform`, но GSAP записывает их по отдельности и без конфликтов. А `width` и `height` заставили бы браузер пересчитывать раскладку на каждом кадре.',
    },
  ],
});

export const carouselQuiz = quiz({
  id: 'gsap-awwwards-interaction-carousel-quiz',
  level: 'M',
  question:
    'Карусель из 5 слайдов шириной 400 px, лента сдвигается в минус (слайд номер `i` стоит при `x = −400·i`). Читатель отпустил ленту на `x = −430` со скоростью −1500 px/с (влево). Инерция по умолчанию: `resistance: 1000`, длительность от 0.5 до 2 с, путь `v · длительность · 0.26955`. Где остановится лента, если конец притянут к ближайшему слайду?',
  options: [
    {
      text: '`x = −1200` (слайд 3): естественный конец −1036.5, ближайший слайд к нему — номер 3 (−1200)',
      correct: true,
      explain:
        'Длительность `1500 / 1000 = 1.5` с (в рамках 0.5–2). Путь `−1500 · 1.5 · 0.26955 = −606.5`. Естественный конец `−430 − 606.5 = −1036.5`. Делим на ширину слайда: `1036.5 / 400 = 2.59`, округляем до 3, значит `x = −3 · 400 = −1200`.',
    },
    {
      text: '`x = −800` (слайд 2): округляем вниз',
      explain: '`floor(2.59) = 2` дало бы −800, но ближайший слайд определяет **округление к ближайшему** (`round`): 2.59 ближе к 3. Округление вниз отдаёт лишние шансы «залипнуть» на слайде позади.',
    },
    {
      text: '`x = −1036.5`: привязка не меняет конец',
      explain: 'Это естественный конец без привязки. Лента встала бы между слайдами; для того `snap` и нужна.',
    },
    {
      text: '`x = −400` (слайд 1): скорость не учитывается, берётся ближайший слайд к месту отпускания',
      explain: 'Ближайший к `−430` слайд был бы номер 1. Но инерция унесёт ленту дальше: привязывать нужно **конец броска**, а не точку, где читатель отпустил.',
    },
  ],
});

export const magnetTarget = exercise({
  id: 'gsap-awwwards-interaction-magnet-target',
  title: 'Магнитная кнопка: куда сдвинуть',
  level: 'J',
  starter: `
// magnetTarget(mouse, center, opts) -> { x, y }
//   mouse  — { x, y }: где курсор.   center — { x, y }: центр кнопки.
//   opts: strength — доля расстояния, на которую кнопка тянется (по умолчанию 0.35);
//         radius — расстояние от центра кнопки до курсора, дальше которого магнит не работает (по умолчанию 120).
// Кнопка сдвигается к курсору на strength от расстояния: (mouse − center) · strength.
// Если расстояние от центра до курсора БОЛЬШЕ radius, кнопка стоит на месте: { x: 0, y: 0 }.
function magnetTarget(mouse, center, opts = {}) {
  return { x: 0, y: 0 };
}
`,
  solution: `
function magnetTarget(mouse, center, opts = {}) {
  const { strength = 0.35, radius = 120 } = opts;
  const dx = mouse.x - center.x;
  const dy = mouse.y - center.y;
  if (Math.hypot(dx, dy) > radius) return { x: 0, y: 0 };
  return { x: dx * strength, y: dy * strength };
}
`,
  tests: `
const C = { x: 150, y: 120 };

it('курсор в 50 px правее и 20 px ниже центра: кнопка тянется на 35 % расстояния', () => {
  const t = magnetTarget({ x: 200, y: 140 }, C);
  expect(t.x).toBeCloseTo(17.5, 6);
  expect(t.y).toBeCloseTo(7, 6);
});

it('курсор слева и выше: сдвиг в минус', () => {
  const t = magnetTarget({ x: 100, y: 100 }, C);
  expect(t.x).toBeCloseTo(-17.5, 6);
  expect(t.y).toBeCloseTo(-7, 6);
});

it('курсор в центре: сдвига нет', () => {
  const t = magnetTarget(C, C);
  expect(t.x).toBeCloseTo(0, 6);
  expect(t.y).toBeCloseTo(0, 6);
});

it('ровно на радиусе магнит ещё работает, за радиусом уже нет', () => {
  expect(magnetTarget({ x: 270, y: 120 }, C).x).toBeCloseTo(42, 6);
  expect(magnetTarget({ x: 271, y: 120 }, C).x).toBeCloseTo(0, 6);
});

it('радиус считается по расстоянию, а не по каждой оси отдельно', () => {
  // 100 по x и 100 по y: каждая ось внутри радиуса 120, но расстояние 141 > 120
  const t = magnetTarget({ x: 250, y: 220 }, C);
  expect(t.x).toBeCloseTo(0, 6);
  expect(t.y).toBeCloseTo(0, 6);
});

it('свои strength и radius', () => {
  const t = magnetTarget({ x: 210, y: 120 }, C, { strength: 0.5, radius: 80 });
  expect(t.x).toBeCloseTo(30, 6);
  expect(magnetTarget({ x: 240, y: 120 }, C, { strength: 0.5, radius: 80 }).x).toBeCloseTo(0, 6);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое «магнит»', text: 'Кнопка не прилипает к курсору, а **чуть тянется к нему**: если курсор в 50 px правее центра, кнопка сдвинется на 17.5 px (35 % от 50). Поэтому ощущение «живой» кнопки, а не «убегающей».' },
      { title: 'Расстояние от центра до курсора', text: 'Сначала два катета: `dx = mouse.x − center.x` и `dy = mouse.y − center.y`. Знак важен: курсор слева даёт отрицательный сдвиг. Длина по прямой — `Math.hypot(dx, dy)`: корень из `dx² + dy²` (теорема Пифагора). Для `dx = 50`, `dy = 20` это `√(2500 + 400) ≈ 53.85`.', code: `const dx = mouse.x - center.x;\nconst dy = mouse.y - center.y;\nconst dist = Math.hypot(dx, dy);` },
      { title: 'Радиус', text: 'За радиусом кнопка не реагирует, иначе она ползала бы за курсором с другого края страницы. Сравниваем **расстояние** с радиусом, а не каждую ось: точка (100, 100) от центра лежит в квадрате 120 × 120, но по прямой она в 141 px.', code: `if (dist > radius) return { x: 0, y: 0 };` },
      { title: 'Сдвиг', text: 'Внутри радиуса сдвиг равен катету, умноженному на `strength`.', code: `return { x: dx * strength, y: dy * strength };` },
    ],
    mistakes: [
      'Сравнить `Math.abs(dx) > radius || Math.abs(dy) > radius`: так «зона магнита» получается квадратом, а не кругом.',
      'Перепутать знак: `center − mouse` тянет кнопку **от** курсора.',
      'Взять `>=` вместо `>`: на самом радиусе магнит выключится на пиксель раньше.',
    ],
  },
  hints: [
    'Нужны `dx`, `dy` и расстояние `Math.hypot(dx, dy)`.',
    'За радиусом — `{ x: 0, y: 0 }`; внутри — `dx * strength` и `dy * strength`.',
    'Радиус сравнивается с расстоянием по прямой, а не с каждой осью.',
  ],
});

export const magnetBug = exercise({
  id: 'gsap-awwwards-interaction-magnet-bug',
  title: '🐞 Кнопка-магнит дрожит и тянется не туда',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';

// createMagnet(btn, opts) -> { enter(), move(x, y), leave() }
//   enter()  — курсор зашёл на кнопку; move(x, y) — курсор сдвинулся (координаты страницы); leave() — курсор ушёл.
//   Кнопка сдвигается (свойства x и y) на strength (0.35) расстояния от центра кнопки до курсора;
//   если курсор дальше radius (120) от центра, кнопка возвращается на место.
// Баг: на экране кнопка «плывёт»: курсор стоит неподвижно, а кнопка сдвигается на другую величину, чем в расчёте
// (в тесте курсор в 50 px правее центра: кнопка должна встать на 17.5 px, а встаёт меньше). Найдите причину.
export function createMagnet(btn, opts = {}) {
  const { strength = 0.35, radius = 120 } = opts;
  const qx = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3' });
  const qy = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3' });
  return {
    enter() {},
    move(mx, my) {
      const r = btn.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2;
      const dx = mx - cx;
      const dy = my - cy;
      if (Math.hypot(dx, dy) > radius) { qx(0); qy(0); return; }
      qx(dx * strength);
      qy(dy * strength);
    },
    leave() {
      qx(0);
      qy(0);
    },
  };
}
`,
  solution: `
import gsap from 'gsap';

export function createMagnet(btn, opts = {}) {
  const { strength = 0.35, radius = 120 } = opts;
  const qx = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3' });
  const qy = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3' });
  let cx = 0;
  let cy = 0;
  return {
    enter() {
      // getBoundingClientRect учитывает transform: если кнопка уже сдвинута, из центра вычитаем текущий сдвиг
      const r = btn.getBoundingClientRect();
      cx = r.left + r.width / 2 - gsap.getProperty(btn, 'x');
      cy = r.top + r.height / 2 - gsap.getProperty(btn, 'y');
    },
    move(mx, my) {
      const dx = mx - cx;
      const dy = my - cy;
      if (Math.hypot(dx, dy) > radius) { qx(0); qy(0); return; }
      qx(dx * strength);
      qy(dy * strength);
    },
    leave() {
      qx(0);
      qy(0);
    },
  };
}
`,
  tests: `
gsap.defaults({ lazy: false });
let baseLeft = 100;
const makeBtn = () => {
  const btn = document.createElement('button');
  document.body.append(btn);
  // как в браузере: getBoundingClientRect учитывает transform, то есть сдвиг x и y
  btn.getBoundingClientRect = () => {
    const g = btn._gsap || {}; // кэш GSAP: сдвиг без обращения к getProperty (оно само мерит элемент)
    const left = baseLeft + (parseFloat(g.x) || 0), top = 100 + (parseFloat(g.y) || 0); // x бывает строкой «0px»
    return { left, top, right: left + 100, bottom: top + 40, width: 100, height: 40, x: left, y: top, toJSON() {} };
  };
  gsap.killTweensOf(btn);
  gsap.set(btn, { x: 0, y: 0 });
  return btn;
};
const finish = (btn) => gsap.getTweensOf(btn).forEach((t) => t.progress(1));
const xy = (btn) => [Number(gsap.getProperty(btn, 'x')), Number(gsap.getProperty(btn, 'y'))];
beforeEach(() => { baseLeft = 100; });

it('курсор стоит в 50 px правее центра: кнопка встаёт на 17.5, сколько бы ни пришло событий мыши', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  for (let i = 0; i < 8; i++) {
    m.move(200, 120); // центр кнопки (150, 120)
    finish(btn);
  }
  const [x, y] = xy(btn);
  expect(x).toBeCloseTo(17.5, 3);
  expect(y).toBeCloseTo(0, 3);
});

it('центр измеряется до сдвига: сдвиг кнопки не меняет цель', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  m.move(200, 140);
  finish(btn);
  const first = xy(btn);
  m.move(200, 140);
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(first[0], 3);
  expect(xy(btn)[1]).toBeCloseTo(first[1], 3);
  expect(first[0]).toBeCloseTo(17.5, 3);
  expect(first[1]).toBeCloseTo(7, 3);
});

it('курсор дальше радиуса: кнопка возвращается на место', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  m.move(200, 120);
  finish(btn);
  m.move(450, 120); // расстояние 300 > 120
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(0, 3);
});

it('leave возвращает кнопку на место', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  m.move(200, 140);
  finish(btn);
  m.leave();
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(0, 3);
  expect(xy(btn)[1]).toBeCloseTo(0, 3);
});

it('сорок движений мыши: не больше двух твинов (по одному на ось)', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  for (let i = 0; i < 40; i++) m.move(150 + (i % 10), 120);
  expect(gsap.getTweensOf(btn).length).toBeLessThanOrEqual(2);
});

it('повторный вход, пока кнопка ещё едет назад: центр берётся без текущего сдвига', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  m.move(200, 140);
  finish(btn);
  m.leave();
  gsap.getTweensOf(btn).forEach((t) => t.progress(0.5)); // кнопка на полпути домой
  expect(xy(btn)[0]).toBeGreaterThan(1);
  expect(xy(btn)[1]).toBeGreaterThan(0.2);
  m.enter();
  m.move(200, 140);
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(17.5, 3);
  expect(xy(btn)[1]).toBeCloseTo(7, 3);
});

it('ровно на радиусе магнит ещё работает, на пиксель дальше — уже нет', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  m.move(270, 120);
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(42, 3);
  m.move(271, 120);
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(0, 3);
});

it('кнопка едет 0.4 с', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  m.move(200, 120);
  for (const t of gsap.getTweensOf(btn)) expect(t.duration()).toBeCloseTo(0.4, 6);
});

it('при каждом входе центр измеряется заново (страницу могли сдвинуть)', () => {
  const btn = makeBtn();
  const m = createMagnet(btn);
  m.enter();
  baseLeft = 300; // раскладка поменялась: центр кнопки теперь (350, 120)
  m.leave();
  finish(btn);
  m.enter();
  m.move(350, 120);
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(0, 3);
  m.move(400, 120);
  finish(btn);
  expect(xy(btn)[0]).toBeCloseTo(17.5, 3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизведём числа', text: 'Кнопка 100 px шириной, левый край на 100, центр на 150. Курсор неподвижен на 200: расстояние 50, кнопка должна встать на `50 · 0.35 = 17.5`. Посчитаем, что делает заготовка. Первое движение: центр 150, цель 17.5. Кнопка поехала. Второе: `getBoundingClientRect` теперь учитывает сдвиг, центр уже 167.5, расстояние 32.5, цель `32.5 · 0.35 = 11.4`. Третье: центр 161.4, цель 13.5… Кнопка сходится не к 17.5, а к 12.96: там сдвиг `x` совпадает с `(50 − x) · 0.35`.' },
      { title: 'Причина: измеряем то, что сами двигаем', text: '`getBoundingClientRect` возвращает прямоугольник **с учётом `transform`**. Магнит двигает кнопку через `x`/`y` (то есть `transform`), значит каждое новое измерение видит уже сдвинутую кнопку, и цель считается от центра, который сам убегает. Получается обратная связь: чем дальше кнопка уехала, тем меньше цель.' },
      { title: 'Измеряем один раз при входе', text: 'Центр нужен на всё время «курсор над кнопкой», поэтому измеряем его в `enter()` и храним в переменных. `move` только считает.', code: `enter() {\n  const r = btn.getBoundingClientRect();\n  cx = r.left + r.width / 2;\n}` },
      { title: 'Вычитаем текущий сдвиг', text: 'Но `enter` может случиться, пока кнопка ещё возвращается домой (читатель вышел и сразу вернулся). Тогда измерение даёт сдвинутый центр. Поэтому вычитаем текущие `x` и `y`: получаем центр там, где кнопка стояла бы без `transform`.', code: `cx = r.left + r.width / 2 - gsap.getProperty(btn, 'x');` },
    ],
    mistakes: [
      'Измерять `getBoundingClientRect` в каждом `mousemove`: центр движется вместе с кнопкой, цель плывёт, на экране дрожание.',
      'Измерить один раз при создании: после прокрутки страницы, ресайза или смены раскладки центр устареет. Нужно при каждом входе.',
      'Забыть вычесть текущий сдвиг: вход во время возврата даёт неверный центр.',
    ],
  },
  hints: [
    'Заготовка в `move` каждый раз спрашивает у браузера положение кнопки, которую сама же двигает.',
    'Измерьте центр в `enter()` и сохраните в переменные; `move` их только читает.',
    'При измерении вычтите текущие `gsap.getProperty(btn, "x")` и `"y"`.',
  ],
});

export const pageTransition = exercise({
  id: 'gsap-awwwards-interaction-page-transition',
  title: 'Переход шторкой: выход, смена, вход',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// createTransition(overlay, content) -> { go(text) }
//   overlay — шторка во весь экран, content — текущая «страница» (элемент с текстом).
//   go(text) запускает переход и возвращает таймлайн; если переход уже идёт, ничего не делает и возвращает null.
// Таймлайн (две части по 0.5 с, кривая 'power2.inOut'):
//   1) 0 … 0.5 с: шторка закрывает экран — scaleY 0 → 1, transformOrigin 'center bottom' (растёт снизу вверх);
//   2) на 0.5 с (шторка закрыта): content.textContent = text;
//   3) 0.5 … 1 с: шторка открывает экран — scaleY 1 → 0, transformOrigin 'center top' (сжимается кверху).
// Пока идёт переход (до конца таймлайна), новые go() игнорируются; когда закончился — снова работают.
// В начале шторка не видна: scaleY 0.
export function createTransition(overlay, content) {
  return {
    go(text) {
      content.textContent = text;
      return gsap.timeline().to(overlay, { scaleY: 1, duration: 0.5 });
    },
  };
}
`,
  solution: `
import gsap from 'gsap';

export function createTransition(overlay, content) {
  gsap.set(overlay, { scaleY: 0 });
  let busy = false;
  return {
    go(text) {
      if (busy) return null;
      busy = true;
      return gsap
        .timeline({ onComplete: () => { busy = false; } })
        .fromTo(overlay, { scaleY: 0, transformOrigin: 'center bottom' }, { scaleY: 1, duration: 0.5, ease: 'power2.inOut' })
        .call(() => { content.textContent = text; })
        .fromTo(overlay, { scaleY: 1, transformOrigin: 'center top' }, { scaleY: 0, duration: 0.5, ease: 'power2.inOut' });
    },
  };
}
`,
  tests: `
gsap.defaults({ lazy: false });
const setup = () => {
  const overlay = document.createElement('div');
  const content = document.createElement('div');
  content.textContent = 'старая';
  document.body.append(overlay, content);
  gsap.killTweensOf([overlay, content]);
  const tr = createTransition(overlay, content);
  return { overlay, content, tr };
};
const sy = (el) => Number(gsap.getProperty(el, 'scaleY'));
// ставим таймлайн на паузу и ведём время сами; false — не подавлять вызовы (call и onComplete)
const at = (tl, t) => { tl.pause(); tl.seek(t, false); };

it('в начале шторка не видна', () => {
  const { overlay } = setup();
  expect(sy(overlay)).toBe(0);
});

it('go возвращает таймлайн длиной 1 с', () => {
  const { tr } = setup();
  const tl = tr.go('новая');
  expect(tl).toBeTruthy();
  expect(tl.duration()).toBeCloseTo(1, 6);
});

it('на 0.25 с шторка закрыта наполовину, а страница ещё старая', () => {
  const { overlay, content, tr } = setup();
  const tl = tr.go('новая');
  at(tl, 0.25);
  expect(sy(overlay)).toBeGreaterThan(0.01);
  expect(sy(overlay)).toBeLessThan(0.99);
  expect(content.textContent).toBe('старая');
});

it('на 0.5 с шторка закрыта целиком и страница уже новая', () => {
  const { overlay, content, tr } = setup();
  const tl = tr.go('новая');
  at(tl, 0.5);
  expect(sy(overlay)).toBeCloseTo(1, 4);
  expect(content.textContent).toBe('новая');
});

it('в конце шторка снова скрыта, страница новая', () => {
  const { overlay, content, tr } = setup();
  const tl = tr.go('новая');
  at(tl, 1);
  expect(sy(overlay)).toBeCloseTo(0, 4);
  expect(content.textContent).toBe('новая');
});

it('шторка растёт снизу и уходит вверх', () => {
  const { overlay, tr } = setup();
  const tl = tr.go('новая');
  at(tl, 0.25);
  expect(overlay.style.transformOrigin).toMatch(/100%|bottom/);
  at(tl, 0.75);
  expect(overlay.style.transformOrigin).toMatch(/ 0%|top/);
});

it('пока идёт переход, новые go() игнорируются — и при закрытии, и при открытии шторки', () => {
  const { content, tr } = setup();
  const tl = tr.go('A');
  at(tl, 0.25);
  expect(tr.go('B')).toBeNull();
  at(tl, 0.75);
  expect(tr.go('C')).toBeNull();
  at(tl, 1);
  expect(content.textContent).toBe('A');
});

it('после конца перехода go снова работает', () => {
  const { content, tr } = setup();
  at(tr.go('A'), 1);
  const second = tr.go('B');
  expect(second).toBeTruthy();
  at(second, 1);
  expect(content.textContent).toBe('B');
});
`,
  walkthrough: {
    steps: [
      { title: 'Три части переходa', text: 'Шторка закрывает экран, под ней меняется страница, шторка открывает экран. Это один таймлайн из двух твинов и вызова между ними: `fromTo(...).call(...).fromTo(...)`. `.call()` без позиции встаёт сразу после предыдущего твина, то есть на 0.5 с, когда `scaleY` равен 1 и экран закрыт.' },
      { title: 'fromTo с двух сторон', text: 'Нужны оба `fromTo`, потому что у закрытия и открытия **разные** точки отсчёта масштаба: закрываем от нижнего края (`transformOrigin: "center bottom"`: шторка растёт вверх), открываем к верхнему (`"center top"`: шторка сжимается вверх, и поток движется в одну сторону). Просто `to(..., { scaleY: 0 })` во второй части уехал бы вниз.', code: `.fromTo(overlay, { scaleY: 1, transformOrigin: 'center top' }, { scaleY: 0, duration: 0.5, ease: 'power2.inOut' })` },
      { title: 'Флаг «идёт переход»', text: 'Читатель кликнул дважды подряд. Если не защититься, два таймлайна одновременно двигают одну шторку и дважды меняют страницу. Простое решение: переменная `busy`. `go` в начале проверяет её (`return null`), ставит `true`, а сбрасывает в `onComplete` **таймлайна**, то есть в самом конце.', code: `let busy = false;\ngo(text) {\n  if (busy) return null;\n  busy = true;\n  return gsap.timeline({ onComplete: () => { busy = false; } })…` },
      { title: 'Начальное состояние', text: 'Шторка до первого перехода не должна быть видна: `gsap.set(overlay, { scaleY: 0 })` при создании.' },
    ],
    mistakes: [
      'Сбросить `busy` в вызове смены страницы (на половине): во время открытия шторки второй клик запустит новый таймлайн, и они начнут тянуть шторку в разные стороны.',
      'Не завести флаг совсем и полагаться на то, что «клик слишком быстрый». Двойной клик встречается постоянно, особенно на тачпадах.',
      'Использовать `to` вместо `fromTo` для второй части: шторка уйдёт вниз, а при повторном переходе начнёт не с того места.',
    ],
  },
  hints: [
    'Таймлайн из `fromTo` (закрытие), `.call(...)` (смена содержимого) и `fromTo` (открытие).',
    'Флаг `busy`: проверка в начале `go`, сброс в `onComplete` таймлайна.',
    '`transformOrigin` у закрытия `"center bottom"`, у открытия `"center top"`.',
  ],
});

export const transitionBug = exercise({
  id: 'gsap-awwwards-interaction-transition-bug',
  title: '🐞 Быстрый второй клик ломает переход',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';

// То же createTransition, что в предыдущей задаче (go(text) -> таймлайн или null, пока переход идёт).
// Баг (воспроизводится кликами): первый клик работает, но если кликнуть второй раз, пока шторка уезжает,
// страница второй раз «мигает» и шторка дёргается, будто на ней два перехода сразу.
export function createTransition(overlay, content) {
  gsap.set(overlay, { scaleY: 0 });
  let busy = false;
  return {
    go(text) {
      if (busy) return null;
      busy = true;
      return gsap
        .timeline()
        .fromTo(overlay, { scaleY: 0, transformOrigin: 'center bottom' }, { scaleY: 1, duration: 0.5, ease: 'power2.inOut' })
        .call(() => {
          content.textContent = text;
          busy = false;
        })
        .fromTo(overlay, { scaleY: 1, transformOrigin: 'center top' }, { scaleY: 0, duration: 0.5, ease: 'power2.inOut' });
    },
  };
}
`,
  solution: `
import gsap from 'gsap';

export function createTransition(overlay, content) {
  gsap.set(overlay, { scaleY: 0 });
  let busy = false;
  return {
    go(text) {
      if (busy) return null;
      busy = true;
      return gsap
        .timeline({ onComplete: () => { busy = false; } })
        .fromTo(overlay, { scaleY: 0, transformOrigin: 'center bottom' }, { scaleY: 1, duration: 0.5, ease: 'power2.inOut' })
        .call(() => { content.textContent = text; })
        .fromTo(overlay, { scaleY: 1, transformOrigin: 'center top' }, { scaleY: 0, duration: 0.5, ease: 'power2.inOut' });
    },
  };
}
`,
  tests: `
gsap.defaults({ lazy: false });
const setup = () => {
  const overlay = document.createElement('div');
  const content = document.createElement('div');
  content.textContent = 'старая';
  document.body.append(overlay, content);
  gsap.killTweensOf([overlay, content]);
  return { overlay, content, tr: createTransition(overlay, content) };
};
const sy = (el) => Number(gsap.getProperty(el, 'scaleY'));
const at = (tl, t) => { tl.pause(); tl.seek(t, false); };

it('обычный переход: страница меняется под закрытой шторкой', () => {
  const { overlay, content, tr } = setup();
  const tl = tr.go('новая');
  at(tl, 0.5);
  expect(sy(overlay)).toBeCloseTo(1, 4);
  expect(content.textContent).toBe('новая');
  at(tl, 1);
  expect(sy(overlay)).toBeCloseTo(0, 4);
});

it('клик во время закрытия шторки игнорируется', () => {
  const { content, tr } = setup();
  const tl = tr.go('A');
  at(tl, 0.25);
  expect(tr.go('B')).toBeNull();
  at(tl, 1);
  expect(content.textContent).toBe('A');
});

it('клик во время открытия шторки тоже игнорируется (после смены страницы)', () => {
  const { content, tr } = setup();
  const tl = tr.go('A');
  at(tl, 0.75);
  expect(tr.go('B')).toBeNull();
  at(tl, 1);
  expect(content.textContent).toBe('A');
});

it('на шторке всегда не больше одного перехода', () => {
  const { overlay, tr } = setup();
  const tl = tr.go('A');
  at(tl, 0.75);
  tr.go('B');
  tr.go('C');
  const running = gsap.getTweensOf(overlay).filter((t) => t.isActive() || t.progress() < 1);
  expect(running.length).toBeLessThanOrEqual(2); // два твина одного таймлайна, но не два перехода
});

it('когда переход закончился, следующий клик работает', () => {
  const { content, tr } = setup();
  at(tr.go('A'), 1);
  const next = tr.go('B');
  expect(next).toBeTruthy();
  at(next, 1);
  expect(content.textContent).toBe('B');
});
`,
  walkthrough: {
    steps: [
      { title: 'Воспроизведём', text: 'Таймлайн идёт 1 с. Флаг `busy` включается в `go`, но выключается внутри `.call(...)`, то есть на 0.5 с. Значит, вторую половину (шторка открывается, 0.5 … 1 с) переход уже «не занят», и клик на 0.75 с запускает **новый** таймлайн.' },
      { title: 'Что происходит дальше', text: 'Второй таймлайн начинает с `fromTo(overlay, { scaleY: 0 }, …)`: мгновенно прячет открывающуюся шторку и закрывает снова. Первый таймлайн при этом ещё пишет в те же `scaleY` и `transformOrigin`. Оба конкурируют за один элемент, отсюда дёрганье, а страница «мигает»: её меняют два вызова.' },
      { title: 'Где правильно сбрасывать', text: 'Переход закончен, когда закончился **весь** таймлайн, а не его середина. Для этого есть `onComplete` самого таймлайна: он срабатывает после последнего твина.', code: `gsap.timeline({ onComplete: () => { busy = false; } })` },
      { title: 'Общее правило', text: 'Флаг «занято» должен включаться и выключаться в точках **начала и конца одной и той же вещи**. Если выключатель стоит в середине процесса, середина и становится дырой.' },
    ],
    mistakes: [
      'Сбрасывать флаг в промежуточном вызове (`call`, `onUpdate`, `onStart` другого твина): после него процесс ещё идёт.',
      'Решить проблему `killTweensOf(overlay)` в начале нового `go`: страница уже заменена наполовину, и шторка прыгнет в `scaleY: 0`. Для перехода нужна защита, а не перебивание.',
      'Сбрасывать флаг в `onComplete` второго твина, а не таймлайна: сработает, но сломается, если добавить третий.',
    ],
  },
  hints: [
    'Сравните место, где `busy = true`, и место, где `busy = false`: между ними должен быть весь переход.',
    '`busy = false` нужно перенести из `.call(...)` в `onComplete` таймлайна.',
    'Смена содержимого остаётся в `.call(...)`, но флаг там сбрасывать нельзя.',
  ],
});

export const hoverDim = exercise({
  id: 'gsap-awwwards-interaction-hover-dim',
  title: 'Hover-список: подсветить одну строку, приглушить остальные',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// createHover(items) -> { enter(i), leave() }
//   items — массив элементов-строк. Наведение на строку i: её opacity плавно (0.3 с) становится 1,
//   у остальных — 0.3. Курсор ушёл со списка: у всех плавно 1.
// Курсор часто перебегает строки быстрее, чем кончается анимация: на каждой строке должен быть
// не больше одного твина (иначе их копятся десятки, и они тянут opacity в разные стороны).
// Если строка ещё едет, новая цель берёт текущее значение, а не прыгает.
export function createHover(items) {
  return {
    enter(i) {
      items.forEach((el, k) => {
        gsap.to(el, { opacity: k === i ? 1 : 0.3, duration: 0.3 });
      });
    },
    leave() {
      items.forEach((el) => gsap.to(el, { opacity: 1, duration: 0.3 }));
    },
  };
}
`,
  solution: `
import gsap from 'gsap';

export function createHover(items) {
  return {
    enter(i) {
      gsap.to(items, { opacity: (k) => (k === i ? 1 : 0.3), duration: 0.3, overwrite: 'auto' });
    },
    leave() {
      gsap.to(items, { opacity: 1, duration: 0.3, overwrite: 'auto' });
    },
  };
}
`,
  tests: `
gsap.defaults({ lazy: false });
const setup = (n = 3) => {
  const items = Array.from({ length: n }, () => {
    const el = document.createElement('li');
    document.body.append(el);
    return el;
  });
  gsap.killTweensOf(items);
  gsap.set(items, { opacity: 1 });
  return { items, h: createHover(items) };
};
const op = (items) => items.map((el) => Number(Number(gsap.getProperty(el, 'opacity')).toFixed(4)));
const finish = (items) => items.forEach((el) => gsap.getTweensOf(el).forEach((t) => t.progress(1)));
// между событиями мыши проходит кадр: тикер отрисовывает новые твины, и overwrite находит старые
// (в тесте кадр делаем руками: у каждого ещё не показанного твина продвигаем время на тысячную долю)
const frame = () => document.querySelectorAll('li').forEach((el) => gsap.getTweensOf(el).forEach((t) => { if (t.progress() === 0) t.progress(0.001); }));
const progressAll = (items, p) => items.forEach((el) => gsap.getTweensOf(el).forEach((t) => t.progress(p)));

it('наведение на строку 0: она остаётся яркой, остальные тускнеют', () => {
  const { items, h } = setup();
  h.enter(0);
  finish(items);
  expect(op(items)).toEqual([1, 0.3, 0.3]);
});

it('уход со списка возвращает всем 1', () => {
  const { items, h } = setup();
  h.enter(1);
  finish(items);
  h.leave();
  finish(items);
  expect(op(items)).toEqual([1, 1, 1]);
});

it('анимация идёт 0.3 с', () => {
  const { items, h } = setup();
  h.enter(0);
  for (const el of items) for (const t of gsap.getTweensOf(el)) expect(t.duration()).toBeCloseTo(0.3, 6);
});

it('двадцать быстрых смен строки: на каждой строке не больше одного твина', () => {
  const { items, h } = setup();
  for (let i = 0; i < 20; i++) { h.enter(i % 3); frame(); }
  for (const el of items) expect(gsap.getTweensOf(el).length).toBeLessThanOrEqual(1);
});

it('после быстрой беготни последняя цель побеждает', () => {
  const { items, h } = setup();
  for (let i = 0; i < 20; i++) { h.enter(i % 3); frame(); } // последняя — строка 1
  finish(items);
  expect(op(items)).toEqual([0.3, 1, 0.3]);
});

it('смена строки на ходу не даёт прыжка: новая цель берёт текущее значение', () => {
  const { items, h } = setup();
  h.enter(0);
  progressAll(items, 0.5);
  const before = op(items);
  expect(before[1]).toBeGreaterThan(0.3);
  expect(before[1]).toBeLessThan(1);
  h.enter(1);
  expect(op(items)[1]).toBeCloseTo(before[1], 3); // строка 1 не прыгнула
  finish(items);
  expect(op(items)).toEqual([0.3, 1, 0.3]);
});

it('выход курсора посреди анимации тоже без накопления твинов', () => {
  const { items, h } = setup();
  h.enter(2); frame();
  h.leave(); frame();
  h.enter(0); frame();
  h.leave(); frame();
  for (const el of items) expect(gsap.getTweensOf(el).length).toBeLessThanOrEqual(1);
  finish(items);
  expect(op(items)).toEqual([1, 1, 1]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что копится в заготовке', text: 'Каждое наведение создаёт по твину на **каждую** строку. Двадцать смен строки на трёх строках дают шестьдесят твинов. Они живут одновременно и каждый тянет `opacity` к своей цели; побеждает тот, кто записал последним в кадре, а не тот, кто создан позже. Отсюда мерцание.' },
      { title: '`overwrite: "auto"`', text: 'Режим `"auto"` при создании нового твина находит старые твины **тех же свойств** у тех же элементов и убирает пересекающиеся части. Старый твин не прыгает на конец: новый стартует с текущего значения, поэтому смена строки на ходу идёт плавно. Это тот же приём, что `killTweensOf` в [34/12](/learn/34-gsap/12-awwwards-text), только мягче: `killTweensOf` убирает всё без разбора.', code: `gsap.to(items, { opacity: …, duration: 0.3, overwrite: 'auto' });` },
      { title: 'Одна цель на каждую строку: функция', text: 'Одним вызовом `gsap.to(items, …)` можно задать **разное** значение каждому элементу: в `opacity` вместо числа передают функцию, которая получает номер элемента `k` и возвращает цель. Получается один вызов вместо цикла.', code: `opacity: (k) => (k === i ? 1 : 0.3)` },
      { title: 'Уход со списка', text: '`leave` — тот же приём с целью 1 для всех. Без `overwrite` он не отменил бы незаконченное «приглушение».' },
    ],
    mistakes: [
      'Забыть `overwrite`: твины копятся, `opacity` мерцает.',
      'Взять `overwrite: true`: убьёт **все** твины элемента, в том числе чужие (например, `quickTo` на `x` у той же строки).',
      'Сбрасывать значения вручную через `gsap.set` перед каждым твином: появляются скачки.',
    ],
  },
  hints: [
    'Нужен `overwrite: "auto"` в каждом твине, который двигает `opacity`.',
    'Цели можно задать функцией: `opacity: (k) => k === i ? 1 : 0.3`.',
    'Проверка в тесте: у каждой строки ≤ 1 живого твина.',
  ],
});

export const carouselModel = exercise({
  id: 'gsap-awwwards-interaction-carousel-model',
  title: '🔧 Карусель с инерцией: на каком слайде остановится бросок',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
gsap.registerPlugin(InertiaPlugin); // нужен тесту: он сверяет вашу модель с настоящим плагином

// carouselEnd(x, v, opts) -> { natural, index, end }
//   x — положение ленты в момент отпускания (пиксели; слайд i стоит при x = −slideW · i, то есть лента едет в минус),
//   v — скорость отпускания (пикселей в секунду, со знаком: отрицательная — лента едет влево).
//   opts: slideW — ширина слайда, count — число слайдов,
//         resistance (1000), minDuration (0.5), maxDuration (2), flick (300) — пороги и торможение.
//
// 1. Длительность броска (как у InertiaPlugin в 34/09): duration = |v| / resistance, зажатая между minDuration и maxDuration.
// 2. Естественный конец: natural = x + v · duration · K, где K = 0.05 / (1 − 0.95⁴) ≈ 0.26955.
// 3. Слайд, к которому привязываем: index = round(−natural / slideW), зажатый между 0 и count − 1.
// 4. Лёгкий щелчок: если index совпал со слайдом, на котором лента была в момент отпускания
//    (current = round(−x / slideW), тоже зажатый), а скорость |v| ≥ flick, — идём на соседний слайд
//    по направлению броска (v < 0 → index + 1, v > 0 → index − 1), тоже в рамках 0 … count − 1.
// 5. end = −index · slideW (для index 0 — именно 0, не −0).
export function carouselEnd(x, v, opts) {
  return { natural: x, index: 0, end: 0 };
}
`,
  solution: `
import gsap from 'gsap';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
gsap.registerPlugin(InertiaPlugin);

const K = 0.05 / (1 - 0.95 ** 4);

export function carouselEnd(x, v, opts) {
  const { slideW, count, resistance = 1000, minDuration = 0.5, maxDuration = 2, flick = 300 } = opts;
  const clamp = (n) => Math.min(count - 1, Math.max(0, n));
  const duration = Math.min(maxDuration, Math.max(minDuration, Math.abs(v) / resistance));
  const natural = x + v * duration * K;
  let index = clamp(Math.round(-natural / slideW));
  const current = clamp(Math.round(-x / slideW));
  if (index === current && Math.abs(v) >= flick) index = clamp(current + (v < 0 ? 1 : -1));
  return { natural, index, end: index === 0 ? 0 : -index * slideW };
}
`,
  tests: `
gsap.defaults({ lazy: false });
const O = { slideW: 400, count: 5 };

// настоящий плагин: узнаём, какой естественный конец он передаёт в функцию «end», и куда в итоге приходит лента
const real = (x, v, endFn) => {
  let natural = null;
  const target = { x };
  const tween = gsap.to(target, {
    inertia: {
      x: { velocity: v, end: (n) => { natural = n; return endFn ? endFn(n) : n; } },
      resistance: 1000,
      duration: { min: 0.5, max: 2 },
    },
  });
  tween.progress(0.001);
  tween.progress(1);
  return { natural, end: target.x };
};

it('пример из урока: x = −430, v = −1500 → естественный конец −1036.5, слайд 3, end −1200', () => {
  const r = carouselEnd(-430, -1500, O);
  expect(r.natural).toBeCloseTo(-1036.49, 2);
  expect(r.index).toBe(3);
  expect(r.end).toBe(-1200);
});

it('бросок от начала: x = 0, v = −1500 → слайд 2', () => {
  const r = carouselEnd(0, -1500, O);
  expect(r.natural).toBeCloseTo(-606.49, 2);
  expect(r.index).toBe(2);
  expect(r.end).toBe(-800);
});

it('лёгкий щелчок (|v| ≥ 300), который не доехал бы до другого слайда, всё равно листает на соседний', () => {
  const r = carouselEnd(-5, -350, O); // естественный конец −52 → слайд 0, но скорость есть
  expect(r.natural).toBeCloseTo(-52.17, 1);
  expect(r.index).toBe(1);
  expect(r.end).toBe(-400);
});

it('порог щелчка включительно: ровно 300 уже листает', () => {
  expect(carouselEnd(-5, -300, O).index).toBe(1);
});

it('«текущий» слайд — ближайший к месту отпускания: x = −390 это слайд 1, щелчок влево ведёт на слайд 2', () => {
  const r = carouselEnd(-390, -350, O); // естественный конец −484 → слайд 1 = текущий → листаем
  expect(r.index).toBe(2);
  expect(r.end).toBe(-800);
});

it('совсем слабое движение (|v| < 300) остаётся на текущем слайде', () => {
  const r = carouselEnd(-5, -200, O);
  expect(r.index).toBe(0);
  expect(r.end).toBe(0);
});

it('щелчок вправо листает назад', () => {
  const r = carouselEnd(-1600, 800, O); // естественный конец −1427.5 → слайд 4 = текущий
  expect(r.index).toBe(3);
  expect(r.end).toBe(-1200);
});

it('границы: дальше последнего и раньше первого не уходит', () => {
  expect(carouselEnd(-1500, -5000, O).index).toBe(4);
  expect(carouselEnd(-1500, -5000, O).end).toBe(-1600);
  expect(carouselEnd(-100, 5000, O).index).toBe(0);
  expect(Object.is(carouselEnd(-100, 5000, O).end, 0)).toBe(true);
  // щелчок на крайнем слайде за границу не пускает
  expect(carouselEnd(0, 400, O).index).toBe(0);
  expect(carouselEnd(-1600, -400, O).index).toBe(4);
});

it('рамки длительности: быстрый бросок упирается в maxDuration, слабый — в minDuration', () => {
  expect(carouselEnd(0, -5000, { ...O, count: 100 }).natural).toBeCloseTo(-5000 * 2 * 0.26955, 0);
  expect(carouselEnd(0, -100, { ...O, resistance: 1000 }).natural).toBeCloseTo(-100 * 0.5 * 0.26955, 1);
});

it('естественный конец совпадает с тем, что настоящий InertiaPlugin передаёт в «end» (60 случайных бросков)', () => {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 60; i++) {
    const x = -Math.round(rnd() * 1600);
    const v = Math.round((rnd() * 2 - 1) * 4000) || 123;
    if (Math.abs(v) < 60) continue;
    const mine = carouselEnd(x, v, O);
    const theirs = real(x, v);
    expect(mine.natural).toBeCloseTo(theirs.natural, 3);
  }
});

it('если отдать плагину ваш конец, лента встаёт ровно на нём', () => {
  for (const [x, v] of [[-430, -1500], [-5, -350], [-1600, 800], [-700, 2500]]) {
    const mine = carouselEnd(x, v, O);
    const r = real(x, v, () => mine.end);
    expect(r.end).toBeCloseTo(mine.end, 3);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считаем', text: 'Читатель отпустил ленту, и дальше она едет сама (инерция, [34/09](/learn/34-gsap/09-draggable-inertia)). Нужно заранее узнать, куда она доедет, и подтянуть этот конец к ближайшему слайду. Это и есть `snap`, но мы считаем его руками.' },
      { title: 'Естественный конец', text: 'Формулы из 34/09: длительность `|v| / resistance` в рамках 0.5–2 с, путь `v · длительность · 0.26955`. Для `x = −430`, `v = −1500`: длительность 1.5 с, путь `−1500 · 1.5 · 0.26955 = −606.5`, конец `−1036.5`.', code: `const duration = Math.min(max, Math.max(min, Math.abs(v) / resistance));\nconst natural = x + v * duration * K;` },
      { title: 'Ближайший слайд', text: 'Слайд `i` стоит при `x = −400 · i`, значит номер слайда — `−natural / 400`: для −1036.5 это 2.59. Округляем к ближайшему целому (3) и зажимаем между 0 и `count − 1`: дальше последнего слайда лента не идёт.', code: `let index = clamp(Math.round(-natural / slideW));` },
      { title: 'Лёгкий щелчок', text: 'Если читатель едва щёлкнул лентой (скорость 350), естественный конец почти там же, где отпустили, и привязка вернёт тот же слайд. Это ощущается как «карусель не слушается». Поэтому: если слайд не изменился, а скорость не меньше порога, листаем на соседний по направлению броска.', code: `if (index === current && Math.abs(v) >= flick) index = clamp(current + (v < 0 ? 1 : -1));` },
      { title: 'Конец', text: '`end = −index · slideW`, но для нулевого слайда нужен именно `0`: `−0 · 400` в JavaScript даёт `−0`, а строгое сравнение `Object.is` видит разницу.' },
    ],
    mistakes: [
      'Привязывать к слайду место, где читатель отпустил ленту, а не **конец броска**.',
      'Округлять вниз (`floor`): бросок в 0.4 слайда не доезжает и возвращается назад, ощущается как залипание.',
      'Не зажать индекс: лента уедет за последний слайд, в пустоту.',
      'Забыть про лёгкий щелчок: на тачпаде и телефоне слабые движения часто ничего не делают.',
    ],
  },
  hints: [
    'Длительность и путь — как в задаче 34/09 (`throwTo`): `K = 0.05 / (1 − 0.95 ** 4)`.',
    'Номер слайда: `Math.round(-natural / slideW)`, потом зажать между 0 и `count - 1`.',
    'Для щелчка нужен ещё `current` — слайд в момент отпускания; сравните его с `index`.',
  ],
});

export const magnetDemo = playground({
  id: 'gsap-awwwards-interaction-magnet-demo',
  env: 'react',
  title: 'Магнитная кнопка: сила, радиус и «баг с измерением»',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

function createMagnet(btn, { strength, radius, buggy }) {
  const qx = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3' });
  const qy = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3' });
  let cx = 0, cy = 0;
  const measure = () => {
    const r = btn.getBoundingClientRect();
    // getBoundingClientRect учитывает transform: вычитаем текущий сдвиг
    cx = r.left + r.width / 2 - gsap.getProperty(btn, 'x');
    cy = r.top + r.height / 2 - gsap.getProperty(btn, 'y');
  };
  return {
    enter: measure,
    move(mx, my) {
      if (buggy) {
        // «баг»: центр измеряется на каждом движении, уже со сдвигом кнопки
        const r = btn.getBoundingClientRect();
        cx = r.left + r.width / 2;
        cy = r.top + r.height / 2;
      }
      const dx = mx - cx, dy = my - cy;
      if (Math.hypot(dx, dy) > radius) { qx(0); qy(0); return; }
      qx(dx * strength); qy(dy * strength);
    },
    leave() { qx(0); qy(0); },
  };
}

export default function App() {
  const area = useRef(null);
  const btn = useRef(null);
  const info = useRef(null);
  const [strength, setStrength] = useState(0.35);
  const [radius, setRadius] = useState(120);
  const [buggy, setBuggy] = useState(false);

  useEffect(() => {
    const el = area.current;
    const b = btn.current;
    const m = createMagnet(b, { strength, radius, buggy });
    const show = () => {
      if (info.current) info.current.textContent = 'сдвиг кнопки: x ' + gsap.getProperty(b, 'x').toFixed(1) + ', y ' + gsap.getProperty(b, 'y').toFixed(1);
    };
    const onEnter = () => m.enter();
    const onMove = (e) => { m.move(e.clientX, e.clientY); show(); };
    const onLeave = () => { m.leave(); };
    el.addEventListener('mouseenter', onEnter);
    el.addEventListener('mousemove', onMove);
    el.addEventListener('mouseleave', onLeave);
    const tick = gsap.ticker.add(show);
    return () => {
      el.removeEventListener('mouseenter', onEnter);
      el.removeEventListener('mousemove', onMove);
      el.removeEventListener('mouseleave', onLeave);
      gsap.ticker.remove(tick);
      gsap.killTweensOf(b);
      gsap.set(b, { x: 0, y: 0 });
    };
  }, [strength, radius, buggy]);

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', fontSize: 14, marginBottom: 8 }}>
        <label>strength {strength}<br /><input type="range" min="0.1" max="0.8" step="0.05" value={strength} onChange={(e) => setStrength(Number(e.target.value))} /></label>
        <label>radius {radius}<br /><input type="range" min="40" max="220" step="10" value={radius} onChange={(e) => setRadius(Number(e.target.value))} /></label>
        <label style={{ alignSelf: 'end' }}><input type="checkbox" checked={buggy} onChange={(e) => setBuggy(e.target.checked)} /> измерять в каждом движении</label>
      </div>
      <div ref={area} style={{ height: 220, border: '2px dashed #99a', borderRadius: 10, display: 'grid', placeItems: 'center', background: '#f6f7ff' }}>
        <button ref={btn} style={{ padding: '14px 28px', fontSize: 16, borderRadius: 999, border: 0, background: '#5b5bf6', color: '#fff', cursor: 'pointer' }}>Магнит</button>
      </div>
      <div ref={info} style={{ fontSize: 13, color: '#556', marginTop: 6 }}>Подвигайте курсор вокруг кнопки</div>
      <p style={{ fontSize: 13, color: '#556' }}>Остановите курсор в 50 px правее центра: при выключенном флажке кнопка встанет на strength · 50, при включённом — меньше и будет «плыть».</p>
    </div>
  );
}
`,
});

export const cursorDemo = playground({
  id: 'gsap-awwwards-interaction-cursor-demo',
  env: 'react',
  title: 'Курсор-эффект: точка, кольцо и увеличение над ссылкой',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

export default function App() {
  const area = useRef(null);
  const dot = useRef(null);
  const ring = useRef(null);
  const [lag, setLag] = useState(0.4);
  const [grow, setGrow] = useState(2.5);
  const [fine, setFine] = useState(true);

  useEffect(() => {
    // на сенсорных экранах курсора нет: эффект не включаем
    const canHover = !window.matchMedia || window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    setFine(canHover);
    if (!canHover) return;
    const el = area.current;
    const ctx = gsap.context(() => {
      gsap.set([dot.current, ring.current], { xPercent: -50, yPercent: -50, autoAlpha: 0 });
      // функции создаём один раз
      const setDotX = gsap.quickSetter(dot.current, 'x', 'px');
      const setDotY = gsap.quickSetter(dot.current, 'y', 'px');
      const ringX = gsap.quickTo(ring.current, 'x', { duration: lag, ease: 'power3' });
      const ringY = gsap.quickTo(ring.current, 'y', { duration: lag, ease: 'power3' });
      const onMove = (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - r.left, y = e.clientY - r.top;
        setDotX(x); setDotY(y); ringX(x); ringY(y);
      };
      const onEnter = (e) => {
        const r = el.getBoundingClientRect();
        // при входе ставим без догонялок, чтобы кольцо не летело из угла
        gsap.set([dot.current, ring.current], { x: e.clientX - r.left, y: e.clientY - r.top });
        gsap.to([dot.current, ring.current], { autoAlpha: 1, duration: 0.2, overwrite: 'auto' });
      };
      const onLeave = () => gsap.to([dot.current, ring.current], { autoAlpha: 0, duration: 0.2, overwrite: 'auto' });
      const over = () => gsap.to(ring.current, { scale: grow, duration: 0.3, overwrite: 'auto' });
      const out = () => gsap.to(ring.current, { scale: 1, duration: 0.3, overwrite: 'auto' });
      el.addEventListener('mousemove', onMove);
      el.addEventListener('mouseenter', onEnter);
      el.addEventListener('mouseleave', onLeave);
      const links = el.querySelectorAll('a');
      links.forEach((a) => { a.addEventListener('mouseenter', over); a.addEventListener('mouseleave', out); });
      return () => {
        el.removeEventListener('mousemove', onMove);
        el.removeEventListener('mouseenter', onEnter);
        el.removeEventListener('mouseleave', onLeave);
        links.forEach((a) => { a.removeEventListener('mouseenter', over); a.removeEventListener('mouseleave', out); });
      };
    }, area);
    return () => ctx.revert();
  }, [lag, grow]);

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ display: 'flex', gap: 16, fontSize: 14, marginBottom: 8, flexWrap: 'wrap' }}>
        <label>отставание кольца {lag} с<br /><input type="range" min="0.1" max="1" step="0.05" value={lag} onChange={(e) => setLag(Number(e.target.value))} /></label>
        <label>рост над ссылкой ×{grow}<br /><input type="range" min="1.5" max="4" step="0.25" value={grow} onChange={(e) => setGrow(Number(e.target.value))} /></label>
      </div>
      {!fine && <p style={{ fontSize: 13, color: '#a33' }}>Курсора нет (сенсорный экран): эффект отключён, как и должно быть.</p>}
      <div ref={area} style={{ position: 'relative', height: 220, border: '2px solid #99a', borderRadius: 10, background: '#10121c', color: '#cfd3ff', overflow: 'hidden', cursor: fine ? 'none' : 'auto', padding: 24 }}>
        <p>Наведите курсор на ссылки:</p>
        <p style={{ display: 'flex', gap: 28 }}>
          <a href="#" onClick={(e) => e.preventDefault()} style={{ color: '#7ee0c3', cursor: fine ? 'none' : 'pointer', fontSize: 20 }}>Работы</a>
          <a href="#" onClick={(e) => e.preventDefault()} style={{ color: '#7ee0c3', cursor: fine ? 'none' : 'pointer', fontSize: 20 }}>Студия</a>
          <a href="#" onClick={(e) => e.preventDefault()} style={{ color: '#7ee0c3', cursor: fine ? 'none' : 'pointer', fontSize: 20 }}>Контакты</a>
        </p>
        <div ref={ring} style={{ position: 'absolute', left: 0, top: 0, width: 34, height: 34, border: '2px solid #fff', borderRadius: '50%', pointerEvents: 'none', mixBlendMode: 'difference' }} />
        <div ref={dot} style={{ position: 'absolute', left: 0, top: 0, width: 8, height: 8, background: '#fff', borderRadius: '50%', pointerEvents: 'none' }} />
      </div>
    </div>
  );
}
`,
});

export const transitionDemo = playground({
  id: 'gsap-awwwards-interaction-transition-demo',
  env: 'react',
  title: 'Переход шторкой: быстрый двойной клик с защитой и без',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const PAGES = { Главная: '#5b5bf6', Работы: '#1dd1a1', Контакты: '#ee5253' };

export default function App() {
  const overlay = useRef(null);
  const content = useRef(null);
  const busy = useRef(false);
  const [page, setPage] = useState('Главная');
  const [guard, setGuard] = useState(true);
  const [log, setLog] = useState('Нажмите на раздел');
  const [timelines, setTimelines] = useState(0);
  const [ignored, setIgnored] = useState(0);

  useEffect(() => {
    gsap.set(overlay.current, { scaleY: 0 });
    return () => gsap.killTweensOf(overlay.current);
  }, []);

  const go = (name) => {
    if (guard && busy.current) { setIgnored((n) => n + 1); setLog('Клик «' + name + '» проигнорирован: переход ещё идёт'); return; }
    busy.current = true;
    const tl = gsap.timeline({ onComplete: () => { busy.current = false; setLog('Переход закончен'); } });
    tl.fromTo(overlay.current, { scaleY: 0, transformOrigin: 'center bottom' }, { scaleY: 1, duration: 0.5, ease: 'power2.inOut' })
      .call(() => { setPage(name); })
      .fromTo(overlay.current, { scaleY: 1, transformOrigin: 'center top' }, { scaleY: 0, duration: 0.5, ease: 'power2.inOut' });
    setTimelines((n) => n + 1);
    setLog('Запущен переход на «' + name + '»');
  };

  const doubleClick = () => { go('Работы'); setTimeout(() => go('Контакты'), 700); };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
        {Object.keys(PAGES).map((n) => <button key={n} onClick={() => go(n)}>{n}</button>)}
        <button onClick={doubleClick} title="первый клик, а второй через 0.7 с, когда шторка уже открывается">Два клика подряд</button>
        <label style={{ fontSize: 14 }}><input type="checkbox" checked={guard} onChange={(e) => setGuard(e.target.checked)} /> защита от повторного клика</label>
      </div>
      <div style={{ position: 'relative', height: 200, overflow: 'hidden', borderRadius: 10, border: '2px solid #99a' }}>
        <div ref={content} style={{ height: '100%', display: 'grid', placeItems: 'center', background: PAGES[page], color: '#fff', fontSize: 32, fontWeight: 700 }}>{page}</div>
        <div ref={overlay} style={{ position: 'absolute', inset: 0, background: '#10121c', transform: 'scaleY(0)' }} />
      </div>
      <div style={{ fontSize: 13, color: '#556', marginTop: 6 }}>{log} · запущено переходов: {timelines} · проигнорировано кликов: {ignored}</div>
    </div>
  );
}
`,
});

export const hoverDemo = playground({
  id: 'gsap-awwwards-interaction-hover-demo',
  env: 'react',
  title: 'Hover-галерея: подсветка строки и карточка за курсором',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const ROWS = [
  { title: 'Северный свет', color: '#5b5bf6' },
  { title: 'Дом у воды', color: '#1dd1a1' },
  { title: 'Ночной рынок', color: '#ee5253' },
  { title: 'Пустыня', color: '#feca57' },
  { title: 'Метро', color: '#54a0ff' },
];

export default function App() {
  const box = useRef(null);
  const card = useRef(null);
  const [lag, setLag] = useState(0.5);
  const [dim, setDim] = useState(true);
  const [active, setActive] = useState(-1);

  useEffect(() => {
    const el = box.current;
    const rows = Array.from(el.querySelectorAll('li'));
    const ctx = gsap.context(() => {
      gsap.set(card.current, { xPercent: -50, yPercent: -50, autoAlpha: 0, scale: 0.8 });
      const cx = gsap.quickTo(card.current, 'x', { duration: lag, ease: 'power3' });
      const cy = gsap.quickTo(card.current, 'y', { duration: lag, ease: 'power3' });
      const move = (e) => { const r = el.getBoundingClientRect(); cx(e.clientX - r.left); cy(e.clientY - r.top); };
      const enter = (i) => (e) => {
        const r = el.getBoundingClientRect();
        if (gsap.getProperty(card.current, 'autoAlpha') < 0.05) gsap.set(card.current, { x: e.clientX - r.left, y: e.clientY - r.top });
        setActive(i);
        gsap.to(card.current, { autoAlpha: 1, scale: 1, duration: 0.25, overwrite: 'auto' });
        if (dim) gsap.to(rows, { opacity: (k) => (k === i ? 1 : 0.3), duration: 0.3, overwrite: 'auto' });
      };
      const leave = () => {
        // active не сбрасываем: карточка гаснет 0.25 с и должна гаснуть со своим цветом и подписью
        gsap.to(card.current, { autoAlpha: 0, scale: 0.8, duration: 0.25, overwrite: 'auto' });
        gsap.to(rows, { opacity: 1, duration: 0.3, overwrite: 'auto' });
      };
      const handlers = rows.map((li, i) => { const h = enter(i); li.addEventListener('mouseenter', h); return h; });
      el.addEventListener('mousemove', move);
      el.addEventListener('mouseleave', leave);
      return () => {
        rows.forEach((li, i) => li.removeEventListener('mouseenter', handlers[i]));
        el.removeEventListener('mousemove', move);
        el.removeEventListener('mouseleave', leave);
      };
    }, box);
    return () => ctx.revert();
  }, [lag, dim]);

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ display: 'flex', gap: 16, fontSize: 14, marginBottom: 8, flexWrap: 'wrap' }}>
        <label>отставание карточки {lag} с<br /><input type="range" min="0.1" max="1.2" step="0.1" value={lag} onChange={(e) => setLag(Number(e.target.value))} /></label>
        <label style={{ alignSelf: 'end' }}><input type="checkbox" checked={dim} onChange={(e) => setDim(e.target.checked)} /> приглушать остальные строки</label>
      </div>
      <div ref={box} style={{ position: 'relative', border: '2px solid #99a', borderRadius: 10, padding: '8px 20px', overflow: 'hidden', background: '#fff' }}>
        <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {ROWS.map((r) => <li key={r.title} style={{ fontSize: 26, fontWeight: 600, padding: '10px 0', borderBottom: '1px solid #e3e3ee', cursor: 'pointer' }}>{r.title}</li>)}
        </ul>
        <div ref={card} style={{ position: 'absolute', left: 0, top: 0, width: 130, height: 90, borderRadius: 10, pointerEvents: 'none', background: active >= 0 ? ROWS[active].color : '#ccc', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 700 }}>
          {active >= 0 ? ROWS[active].title : ''}
        </div>
      </div>
    </div>
  );
}
`,
});

export const carouselDemo = playground({
  id: 'gsap-awwwards-interaction-carousel-demo',
  env: 'react',
  title: 'Карусель с инерцией: Draggable, Inertia и привязка к слайду',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
gsap.registerPlugin(Draggable, InertiaPlugin);

const W = 260;
const COLORS = ['#5b5bf6', '#1dd1a1', '#ee5253', '#feca57', '#54a0ff'];

export default function App() {
  const track = useRef(null);
  const drag = useRef(null);
  const [snap, setSnap] = useState(true);
  const [resistance, setResistance] = useState(1000);
  const [index, setIndex] = useState(0);
  // кнопки считают от цели, а не от текущего положения:
  // иначе два быстрых нажатия «→» дадут один шаг
  const target = useRef(0);

  useEffect(() => {
    const maxIndex = COLORS.length - 1;
    const toIndex = (x) => Math.min(maxIndex, Math.max(0, Math.round(-x / W)));
    const [d] = Draggable.create(track.current, {
      type: 'x',
      bounds: { minX: -maxIndex * W, maxX: 0 },
      inertia: true,
      resistance,
      // snap получает естественный конец броска и возвращает ближайший слайд
      snap: snap ? { x: (n) => -toIndex(n) * W } : undefined,
      onDrag() { target.current = toIndex(this.x); setIndex(target.current); },
      // endX — где бросок остановится (уже с учётом snap)
      onRelease() { target.current = toIndex(typeof this.endX === 'number' ? this.endX : this.x); },
      onThrowUpdate() { setIndex(toIndex(this.x)); },
    });
    drag.current = d;
    return () => { d.kill(); gsap.killTweensOf(track.current); gsap.set(track.current, { x: 0 }); target.current = 0; setIndex(0); };
  }, [snap, resistance]);

  const goTo = (i) => {
    const k = Math.min(COLORS.length - 1, Math.max(0, i));
    target.current = k;
    setIndex(k);
    gsap.to(track.current, { x: -k * W, duration: 0.5, ease: 'power3.out', overwrite: 'auto', onUpdate: () => drag.current && drag.current.update() });
  };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ display: 'flex', gap: 16, fontSize: 14, marginBottom: 8, flexWrap: 'wrap' }}>
        <label><input type="checkbox" checked={snap} onChange={(e) => setSnap(e.target.checked)} /> привязка к слайду</label>
        <label>resistance {resistance}<br /><input type="range" min="300" max="3000" step="100" value={resistance} onChange={(e) => setResistance(Number(e.target.value))} /></label>
        <button onClick={() => goTo(target.current - 1)}>←</button>
        <button onClick={() => goTo(target.current + 1)}>→</button>
        <span style={{ alignSelf: 'center' }}>слайд {index + 1} из {COLORS.length}</span>
      </div>
      <div style={{ width: W, overflow: 'hidden', border: '2px solid #99a', borderRadius: 10, margin: '0 auto' }}>
        <div ref={track} style={{ display: 'flex', width: W * COLORS.length, cursor: 'grab', touchAction: 'pan-y' }}>
          {COLORS.map((c, i) => (
            <div key={c} style={{ width: W, height: 150, background: c, color: '#fff', fontSize: 40, fontWeight: 700, display: 'grid', placeItems: 'center', userSelect: 'none' }}>{i + 1}</div>
          ))}
        </div>
      </div>
      <p style={{ fontSize: 13, color: '#556', textAlign: 'center' }}>Бросьте ленту мышью: с привязкой она остановится на слайде, без неё где придётся.</p>
    </div>
  );
}
`,
});
