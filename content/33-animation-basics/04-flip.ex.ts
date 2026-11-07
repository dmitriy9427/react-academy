import { exercise, playground, quiz } from '../../src/data/types';

export const flipLayoutQuiz = quiz({
  id: 'anim-flip-layout-count',
  level: 'M',
  question:
    'Список из 50 карточек перестраивается FLIP-анимацией длиной 300 мс на экране 60 Гц. Сначала читаются все First, потом меняется DOM, потом читаются все Last. Сколько раз браузер выполнит layout из-за этой анимации?',
  options: [
    {
      text: 'Около 18 — на каждом кадре',
      explain: 'Так было бы при анимации `top`/`left`/`width`. В FLIP кадры меняют только `transform` — это composite, без layout.',
    },
    {
      text: 'Один раз (плюс, возможно, ещё один, если перед First DOM уже был «грязным»): при первом чтении `getBoundingClientRect` после изменения DOM',
      correct: true,
      explain:
        'Чтение после записи заставляет браузер синхронно пересчитать layout — один раз на все 50 карточек, потому что чтения идут подряд. Дальше 300 мс анимируется только `transform`.',
    },
    {
      text: 'Ни разу — FLIP обходится без layout',
      explain: 'Изменение DOM всё равно требует layout, иначе не узнать Last. FLIP не убирает layout, а делает его один раз вместо каждого кадра.',
    },
    {
      text: '50 — по одному на карточку',
      explain:
        'Так будет, если чередовать чтение и запись в одном цикле (layout thrashing): «измерил — поставил transform — измерил следующую». Поэтому Last читают всем списком, а transform пишут потом.',
    },
  ],
});

export const counterScaleQuiz = quiz({
  id: 'anim-flip-counter-scale',
  level: 'S',
  question:
    'Карточка раскрывается FLIP-ом: родитель анимируется `scale(0.5)` → `scale(1)`, а чтобы текст не растягивался, ребёнку дали анимацию `scale(2)` → `scale(1)` с той же длительностью и линейным easing. Что верно?',
  options: [
    {
      text: 'Текст всё время своего размера: 0,5 × 2 = 1 в начале и 1 × 1 = 1 в конце',
      explain: 'Края совпадают, середина — нет: произведение двух линейных функций не постоянно.',
    },
    {
      text: 'В середине текст на 12,5 % крупнее: родитель 0,75, ребёнок 1,5, итог 1,125 — текст «вспухает» и сдувается',
      correct: true,
      explain: 'Обратная величина 1/s(t) не линейна по времени. Интерполировать её как обычное значение нельзя.',
    },
    {
      text: 'Правильно — считать обратный масштаб для каждого кадра: в rAF или заранее набором кадров WAAPI с `easing: linear`',
      correct: true,
      explain:
        'Так делают Motion (`layout`) и GSAP Flip: для каждого кадра child = 1 / parent. Если кадры посчитаны заранее, easing уже «зашит» в значения, и между ними нужен `linear`.',
    },
    {
      text: 'Браузер сам компенсирует масштаб детей, если у них `transform-origin: 0 0`',
      explain: '`transform-origin` меняет только точку, относительно которой масштабируют. Компенсации не бывает — её делает код.',
    },
  ],
});

export const invertDelta = exercise({
  id: 'anim-flip-invert-delta',
  title: 'Invert: какой transform вернёт элемент на место',
  level: 'J',
  starter: `
// invertDelta(first, last, origin = 'top left') -> { x, y, scaleX, scaleY }
//   first, last — прямоугольники { left, top, width, height } (как из getBoundingClientRect).
//   Элемент уже стоит в last. Нужен transform = translate(x, y) scale(scaleX, scaleY), который
//   визуально вернёт его в first.
//   scaleX = first.width / last.width, scaleY = first.height / last.height; если размер last равен 0 — масштаб 1.
//   origin — transform-origin элемента:
//     'top left' — масштаб от левого верхнего угла: x, y — разница левых верхних углов;
//     'center'   — масштаб от центра: x, y — разница центров.
function invertDelta(first, last, origin = 'top left') {
  return { x: 0, y: 0, scaleX: 1, scaleY: 1 };
}
`,
  solution: `
function invertDelta(first, last, origin = 'top left') {
  const scaleX = last.width ? first.width / last.width : 1;
  const scaleY = last.height ? first.height / last.height : 1;
  if (origin === 'center') {
    return {
      x: first.left + first.width / 2 - (last.left + last.width / 2),
      y: first.top + first.height / 2 - (last.top + last.height / 2),
      scaleX,
      scaleY,
    };
  }
  return { x: first.left - last.left, y: first.top - last.top, scaleX, scaleY };
}
`,
  tests: `
const rect = (left, top, width, height) => ({ left, top, width, height });

// применяет transform к last и возвращает видимый прямоугольник
function apply(last, t, origin) {
  const ox = origin === 'center' ? last.width / 2 : 0;
  const oy = origin === 'center' ? last.height / 2 : 0;
  const left = last.left + ox - ox * t.scaleX + t.x;
  const top = last.top + oy - oy * t.scaleY + t.y;
  return rect(left, top, last.width * t.scaleX, last.height * t.scaleY);
}

it('только сдвиг: разница позиций, масштаб 1', () => {
  expect(invertDelta(rect(10, 20, 50, 50), rect(110, 0, 50, 50))).toEqual({ x: -100, y: 20, scaleX: 1, scaleY: 1 });
});

it('размер: масштаб — отношение старого к новому', () => {
  const t = invertDelta(rect(0, 0, 100, 40), rect(0, 0, 400, 160));
  expect(t.scaleX).toBe(0.25);
  expect(t.scaleY).toBe(0.25);
});

it('top left: transform возвращает элемент ровно в first', () => {
  const first = rect(20, 30, 120, 60);
  const last = rect(200, 100, 300, 240);
  const seen = apply(last, invertDelta(first, last), 'top left');
  expect(seen.left).toBeCloseTo(20);
  expect(seen.top).toBeCloseTo(30);
  expect(seen.width).toBeCloseTo(120);
  expect(seen.height).toBeCloseTo(60);
});

it('center: сдвиг — разница центров', () => {
  const first = rect(0, 0, 100, 100);
  const last = rect(100, 0, 200, 100);
  const t = invertDelta(first, last, 'center');
  expect(t.x).toBe(-150);
  expect(t.y).toBe(0);
  const seen = apply(last, t, 'center');
  expect(seen.left).toBeCloseTo(0);
  expect(seen.width).toBeCloseTo(100);
});

it('нулевой размер last не даёт Infinity', () => {
  const t = invertDelta(rect(0, 0, 50, 50), rect(10, 10, 0, 0));
  expect(t).toEqual({ x: -10, y: -10, scaleX: 1, scaleY: 1 });
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'После изменения DOM элемент уже стоит в Last. Шаг Invert — подобрать `transform`, который визуально вернёт его в First, чтобы потом снять этот `transform` анимацией.',
      },
      {
        title: 'Масштаб',
        text: 'Ширина после `scale(s)` равна `last.width · s`. Нужно `first.width`, значит `s = first.width / last.width`. Нулевой размер (элемент `display: none` или пустой) — защищаемся единицей.',
        code: `const scaleX = last.width ? first.width / last.width : 1;`,
      },
      {
        title: 'Сдвиг зависит от transform-origin',
        text: 'Точка origin при масштабе остаётся на месте. При `top left` неподвижен левый верхний угол — сдвигаем углы. При `center` неподвижен центр — сдвигаем центры. Перепутать — значит получить «уезжающий» элемент на старте анимации.',
        code: `x: first.left + first.width / 2 - (last.left + last.width / 2)`,
      },
      {
        title: 'Порядок translate и scale',
        text: 'В CSS `translate(x, y) scale(s)` — сначала (справа налево) масштаб от origin, потом сдвиг в экранных пикселях. Поэтому сдвиг не нужно делить на масштаб. Если написать `scale(s) translate(x, y)`, сдвиг умножится на `s`.',
      },
    ],
    mistakes: [
      'Считать `last - first` вместо `first - last`: элемент на старте улетит в другую сторону.',
      'Делить на `last.width` без проверки нуля — `Infinity` в `transform` и элемент пропадает.',
      'Не учитывать `transform-origin`: по умолчанию в CSS он `center`, а формула написана для `top left`.',
    ],
  },
  hints: ['Сначала масштаб — он не зависит от origin.', 'Для `center` сравнивайте `left + width / 2`, а не `left`.'],
});

export const flipPlan = exercise({
  id: 'anim-flip-plan',
  title: 'План FLIP для списка: кто летит, кто появляется, кто уходит',
  level: 'M',
  starter: `
// flipPlan(firstRects, lastRects) -> { move, enter, exit }
//   firstRects, lastRects — объекты { [id]: { left, top, width, height } } до и после изменения списка.
//   move  — [{ id, x, y, scaleX, scaleY }] для id, что есть в обоих и сдвинулись или изменили размер.
//           x = first.left - last.left, y = first.top - last.top, scale — first / last (если размер last 0 — 1).
//           Не двигались: |x| < 0.5 и |y| < 0.5 и |scaleX - 1| < 0.001 и |scaleY - 1| < 0.001 — в move не попадают.
//           Порядок — как ключи lastRects.
//   enter — [id] только из lastRects (новые), порядок lastRects.
//   exit  — [{ id, rect }] только из firstRects (удалённые): rect — их старый прямоугольник,
//           там они дорисуются с position: absolute на время исчезновения. Порядок firstRects.
function flipPlan(firstRects, lastRects) {
  return { move: [], enter: [], exit: [] };
}
`,
  solution: `
function flipPlan(firstRects, lastRects) {
  const move = [];
  const enter = [];
  for (const [id, last] of Object.entries(lastRects)) {
    const first = firstRects[id];
    if (!first) {
      enter.push(id);
      continue;
    }
    const x = first.left - last.left;
    const y = first.top - last.top;
    const scaleX = last.width ? first.width / last.width : 1;
    const scaleY = last.height ? first.height / last.height : 1;
    const still = Math.abs(x) < 0.5 && Math.abs(y) < 0.5 && Math.abs(scaleX - 1) < 0.001 && Math.abs(scaleY - 1) < 0.001;
    if (!still) move.push({ id, x, y, scaleX, scaleY });
  }
  const exit = Object.entries(firstRects)
    .filter(([id]) => !(id in lastRects))
    .map(([id, rect]) => ({ id, rect }));
  return { move, enter, exit };
}
`,
  tests: `
const r = (left, top, width = 50, height = 50) => ({ left, top, width, height });

it('ничего не изменилось — пустой план', () => {
  const rects = { a: r(0, 0), b: r(60, 0) };
  expect(flipPlan(rects, { a: r(0, 0), b: r(60, 0) })).toEqual({ move: [], enter: [], exit: [] });
});

it('перестановка двух элементов', () => {
  const plan = flipPlan({ a: r(0, 0), b: r(60, 0), c: r(120, 0) }, { b: r(0, 0), a: r(60, 0), c: r(120, 0) });
  expect(plan.move).toEqual([
    { id: 'b', x: 60, y: 0, scaleX: 1, scaleY: 1 },
    { id: 'a', x: -60, y: 0, scaleX: 1, scaleY: 1 },
  ]);
  expect(plan.enter).toEqual([]);
});

it('добавление в начало сдвигает остальных и попадает в enter', () => {
  const plan = flipPlan({ a: r(0, 0), b: r(60, 0) }, { n: r(0, 0), a: r(60, 0), b: r(0, 60) });
  expect(plan.enter).toEqual(['n']);
  expect(plan.move.map((m) => [m.id, m.x, m.y])).toEqual([
    ['a', -60, 0],
    ['b', 60, -60],
  ]);
});

it('удаление: exit со старым прямоугольником', () => {
  const plan = flipPlan({ a: r(0, 0), b: r(60, 0), c: r(120, 0) }, { a: r(0, 0), c: r(60, 0) });
  expect(plan.exit).toEqual([{ id: 'b', rect: r(60, 0) }]);
  expect(plan.move).toEqual([{ id: 'c', x: 60, y: 0, scaleX: 1, scaleY: 1 }]);
});

it('субпиксельный сдвиг меньше 0.5 px — не анимируем', () => {
  const plan = flipPlan({ a: r(0, 0.3) }, { a: r(0.2, 0) });
  expect(plan.move).toEqual([]);
});

it('изменение размера без сдвига — это тоже move', () => {
  const plan = flipPlan({ a: r(0, 0, 100, 50) }, { a: r(0, 0, 200, 50) });
  expect(plan.move).toEqual([{ id: 'a', x: 0, y: 0, scaleX: 0.5, scaleY: 1 }]);
});

it('элемент нулевого размера после изменения — масштаб 1', () => {
  const plan = flipPlan({ a: r(0, 0) }, { a: r(10, 0, 0, 0) });
  expect(plan.move).toEqual([{ id: 'a', x: -10, y: 0, scaleX: 1, scaleY: 1 }]);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'В списке три судьбы: элемент остался и сдвинулся, появился, исчез. FLIP честно работает только для первых — у новых нет First, у удалённых нет Last. Для них нужны другие анимации, и план должен их разделить.',
      },
      {
        title: 'Ключ — идентичность',
        text: 'Сопоставляем по id, а не по индексу: после вставки в начало индекс 0 — это уже другой элемент. В React то же самое делает `key` — без стабильного ключа FLIP «перепутает» карточки.',
        code: `for (const [id, last] of Object.entries(lastRects)) {\n  const first = firstRects[id];\n  if (!first) { enter.push(id); continue; }`,
      },
      {
        title: 'Порог',
        text: 'Раскладка с дробными размерами даёт сдвиги в доли пикселя. Анимация на 0.2 px не видна, но создаёт объект Animation и может дать дрожание из-за округления. Порог отсекает шум.',
        code: `const still = Math.abs(x) < 0.5 && Math.abs(y) < 0.5 && Math.abs(scaleX - 1) < 0.001 && Math.abs(scaleY - 1) < 0.001;`,
      },
      {
        title: 'Уходящие',
        text: 'Удалённый элемент уже не в DOM, а исчезнуть он должен на старом месте. Его дорисовывают копией с `position: absolute` по старому `rect` (или держат в DOM до конца анимации — так делает `AnimatePresence` в Motion).',
        code: `.filter(([id]) => !(id in lastRects)).map(([id, rect]) => ({ id, rect }))`,
      },
    ],
    mistakes: [
      'Сопоставлять по индексу — после вставки летят все элементы «не туда».',
      'Анимировать каждый элемент, даже неподвижный: десятки лишних Animation на длинном списке.',
      'Забыть уходящие — они пропадают мгновенно, а соседи плавно занимают их место: выглядит как баг.',
    ],
  },
  hints: ['Обходите `Object.entries(lastRects)` — это даёт и порядок, и enter.', 'exit — это ключи `firstRects`, которых нет в `lastRects`.'],
});

export const counterScale = exercise({
  id: 'anim-flip-counter-scale-frames',
  title: 'Контр-масштаб: кадры для родителя и ребёнка',
  level: 'M',
  starter: `
// counterScale({ scaleX, scaleY }, frames, ease = p => p) -> { parent, child }
//   Родитель анимируется от scale(scaleX, scaleY) к scale(1, 1); ребёнок получает обратный масштаб,
//   чтобы его содержимое не растягивалось.
//   frames ≥ 2 — число кадров, p_i = i / (frames - 1).
//   sx_i = scaleX + (1 - scaleX) * ease(p_i), так же sy_i.
//   parent[i] = { offset: p_i, transform: 'scale(sx_i, sy_i)' }
//   child[i]  = { offset: p_i, transform: 'scale(1/sx_i, 1/sy_i)' }
//   Числа в строке — округлённые до 4 знаков: Number(v.toFixed(4)), например 'scale(0.5, 1)' и 'scale(2, 1)'.
//   (Такие массивы передают в el.animate(...) с easing: 'linear' — ease уже «зашит» в значения.)
function counterScale({ scaleX, scaleY }, frames, ease = (p) => p) {
  return { parent: [], child: [] };
}
`,
  solution: `
function counterScale({ scaleX, scaleY }, frames, ease = (p) => p) {
  const n = (v) => Number(v.toFixed(4));
  const parent = [];
  const child = [];
  for (let i = 0; i < frames; i++) {
    const offset = i / (frames - 1);
    const e = ease(offset);
    const sx = scaleX + (1 - scaleX) * e;
    const sy = scaleY + (1 - scaleY) * e;
    parent.push({ offset, transform: \`scale(\${n(sx)}, \${n(sy)})\` });
    child.push({ offset, transform: \`scale(\${n(1 / sx)}, \${n(1 / sy)})\` });
  }
  return { parent, child };
}
`,
  tests: `
const nums = (s) => s.match(/-?[\\d.]+/g).map(Number);

it('три кадра линейно', () => {
  const { parent, child } = counterScale({ scaleX: 0.5, scaleY: 1 }, 3);
  expect(parent).toEqual([
    { offset: 0, transform: 'scale(0.5, 1)' },
    { offset: 0.5, transform: 'scale(0.75, 1)' },
    { offset: 1, transform: 'scale(1, 1)' },
  ]);
  expect(child.map((k) => k.transform)).toEqual(['scale(2, 1)', 'scale(1.3333, 1)', 'scale(1, 1)']);
});

it('ребёнок в середине — НЕ среднее между 2 и 1', () => {
  const { child } = counterScale({ scaleX: 0.5, scaleY: 0.5 }, 3);
  expect(nums(child[1].transform)[0]).not.toBeCloseTo(1.5);
});

it('итоговый масштаб содержимого на каждом кадре ≈ 1', () => {
  const { parent, child } = counterScale({ scaleX: 0.3, scaleY: 0.25 }, 11, (p) => 1 - (1 - p) ** 3);
  parent.forEach((k, i) => {
    const [px, py] = nums(k.transform);
    const [cx, cy] = nums(child[i].transform);
    expect(px * cx).toBeCloseTo(1, 3);
    expect(py * cy).toBeCloseTo(1, 3);
  });
});

it('easing зашит в значения', () => {
  const { parent } = counterScale({ scaleX: 0, scaleY: 0 }, 3, (p) => p * p);
  expect(parent[1].transform).toBe('scale(0.25, 0.25)');
  expect(parent[1].offset).toBe(0.5);
});

it('увеличение тоже работает: из 2 в 1', () => {
  const { parent, child } = counterScale({ scaleX: 2, scaleY: 2 }, 2);
  expect(parent[0].transform).toBe('scale(2, 2)');
  expect(child[0].transform).toBe('scale(0.5, 0.5)');
  expect(child).toHaveLength(2);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'FLIP анимирует размер через `scale`, а `scale` растягивает и всё содержимое: текст сплющен, скругления овальные. Ребёнку дают обратный масштаб, чтобы произведение было 1.',
      },
      {
        title: 'Почему не два твина',
        text: 'Родитель линейно 0.5 → 1, ребёнок линейно 2 → 1: в середине 0.75 × 1.5 = 1.125. Обратная величина не линейна, поэтому её считают по кадрам: `child = 1 / parent` в каждом.',
        code: `child.push({ offset, transform: \`scale(\${n(1 / sx)}, \${n(1 / sy)})\` });`,
      },
      {
        title: 'Easing внутри значений',
        text: 'Кадры уже содержат форму кривой, поэтому в `el.animate(frames, { easing: "linear" })` браузеру остаётся линейно интерполировать между близкими кадрами. Если дать ещё и `ease-out`, кривая применится дважды.',
        code: `const e = ease(offset);\nconst sx = scaleX + (1 - scaleX) * e;`,
      },
      {
        title: 'Сколько кадров',
        text: 'Между кадрами браузер всё равно интерполирует линейно и `1/s` снова неточен, но при 20–60 кадрах ошибка меньше пикселя. Motion и GSAP Flip вместо этого считают масштаб в rAF каждый кадр.',
      },
    ],
    mistakes: [
      'Интерполировать масштаб ребёнка как обычное значение — текст «дышит» посреди анимации.',
      'Давать заранее посчитанным кадрам свой easing — двойная кривая.',
      'Забыть `transform-origin: 0 0` у ребёнка при `top left` у родителя — содержимое съезжает.',
    ],
  },
  hints: ['`offset = i / (frames - 1)`.', 'Сначала посчитайте `sx`, потом `1 / sx`; округляйте только при выводе в строку.'],
});

export const createFlip = exercise({
  id: 'anim-create-flip',
  title: '🔧 Мини-FLIP с прерыванием',
  level: 'S',
  starter: `
// createFlip({ measure, duration, ease = p => p }) -> { flip, tick, transformOf, isAnimating }
//   Модель FLIP без DOM, часы ручные.
//   measure() -> { [id]: { left, top } } — раскладка БЕЗ transform: где элементы стоят по layout.
//   tick(now) — текущее время в мс; начальное время 0.
//   flip(change):
//     First — ВИДИМОЕ положение каждого элемента: layout + его текущий transform
//             (элемент в полёте стоит не там, где по layout).
//     change() — меняет раскладку.  Last — measure().
//     Invert — offset = First − Last для id, что есть до и после. offset { 0, 0 } — элемент не анимируется.
//     Play — анимации стартуют в текущее время и длятся duration; новые заменяют все старые.
//   transformOf(id) -> { x, y } в текущее время: offset * (1 − ease(p)), p = (now − start) / duration, зажатый в [0, 1].
//     После конца, для неанимируемых, новых и неизвестных id — { x: 0, y: 0 }.
//   isAnimating() — есть ли элемент, у которого анимация ещё не закончилась (p < 1).
function createFlip({ measure, duration, ease = (p) => p }) {
  return { flip(change) { change(); }, tick() {}, transformOf: () => ({ x: 0, y: 0 }), isAnimating: () => false };
}
`,
  solution: `
function createFlip({ measure, duration, ease = (p) => p }) {
  let now = 0;
  let start = 0;
  let offsets = new Map();

  const progress = () => (duration > 0 ? Math.min(1, Math.max(0, (now - start) / duration)) : 1);

  function transformOf(id) {
    const o = offsets.get(id);
    const p = progress();
    if (!o || p >= 1) return { x: 0, y: 0 };
    const k = 1 - ease(p);
    return { x: o.x * k, y: o.y * k };
  }

  function flip(change) {
    const before = measure();
    const first = {};
    for (const [id, r] of Object.entries(before)) {
      const t = transformOf(id);
      first[id] = { left: r.left + t.x, top: r.top + t.y };
    }
    change();
    const last = measure();
    offsets = new Map();
    for (const [id, l] of Object.entries(last)) {
      const f = first[id];
      if (!f) continue;
      const x = f.left - l.left;
      const y = f.top - l.top;
      if (x !== 0 || y !== 0) offsets.set(id, { x, y });
    }
    start = now;
  }

  return {
    flip,
    tick: (t) => { now = t; },
    transformOf,
    isAnimating: () => offsets.size > 0 && progress() < 1,
  };
}
`,
  tests: `
const round = (v) => Math.round(v * 100) / 100 + 0; // + 0 убирает -0
function setup(initial, opts = {}) {
  let layout = initial;
  const fl = createFlip({ measure: () => ({ ...layout }), duration: 1000, ...opts });
  const at = (id) => { const t = fl.transformOf(id); return [round(t.x), round(t.y)]; };
  const go = (next) => fl.flip(() => { layout = next; });
  return { fl, at, go };
}

it('Invert: сразу после flip элемент стоит на старом месте', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 } });
  go({ a: { left: 100, top: 50 } });
  expect(at('a')).toEqual([-100, -50]);
  expect(fl.isAnimating()).toBe(true);
});

it('Play: transform уходит к нулю по времени', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 } });
  go({ a: { left: 100, top: 0 } });
  fl.tick(250);
  expect(at('a')).toEqual([-75, 0]);
  fl.tick(1000);
  expect(at('a')).toEqual([0, 0]);
  expect(fl.isAnimating()).toBe(false);
});

it('ease применяется к прогрессу', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 } }, { ease: (p) => p * p });
  go({ a: { left: 100, top: 0 } });
  fl.tick(500);
  expect(at('a')).toEqual([-75, 0]);
});

it('анимация стартует в текущее время', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 } });
  fl.tick(5000);
  go({ a: { left: 0, top: 200 } });
  fl.tick(5500);
  expect(at('a')).toEqual([0, -100]);
});

it('неподвижные, новые и удалённые не анимируются', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 }, gone: { left: 60, top: 0 } });
  go({ a: { left: 0, top: 0 }, fresh: { left: 60, top: 0 } });
  expect(at('a')).toEqual([0, 0]);
  expect(at('fresh')).toEqual([0, 0]);
  expect(at('gone')).toEqual([0, 0]);
  expect(fl.isAnimating()).toBe(false);
});

it('прерывание: новая анимация начинается с видимого места, без рывка', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 } });
  go({ a: { left: 100, top: 0 } });
  fl.tick(500); // на экране a в 100 + (-50) = 50
  go({ a: { left: 0, top: 0 } });
  expect(at('a')).toEqual([50, 0]); // layout 0 + 50 = те же 50 на экране
  fl.tick(1000);
  expect(at('a')).toEqual([25, 0]);
  fl.tick(1500);
  expect(at('a')).toEqual([0, 0]);
});

it('прерывание по вертикали: видимое место считается и по top', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 } });
  go({ a: { left: 0, top: 100 } });
  fl.tick(500); // на экране a в 100 + (-50) = 50
  go({ a: { left: 0, top: 0 } });
  expect(at('a')).toEqual([0, 50]);
});

it('новый flip заменяет старые анимации: исчезнувший элемент больше не анимируется', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 }, b: { left: 60, top: 0 } });
  go({ a: { left: 100, top: 0 }, b: { left: 60, top: 0 } });
  go({ b: { left: 60, top: 0 } });
  expect(at('a')).toEqual([0, 0]);
  expect(fl.isAnimating()).toBe(false);
});

it('прерывание без смены места: элемент доезжает из текущей точки', () => {
  const { fl, at, go } = setup({ a: { left: 0, top: 0 }, b: { left: 60, top: 0 } });
  go({ a: { left: 100, top: 0 }, b: { left: 60, top: 0 } });
  fl.tick(500);
  go({ a: { left: 100, top: 0 }, b: { left: 0, top: 0 } });
  expect(at('a')).toEqual([-50, 0]);
  expect(at('b')).toEqual([60, 0]);
  fl.tick(2000);
  expect(fl.isAnimating()).toBe(false);
});
`,
  walkthrough: {
    steps: [
      {
        title: 'Зачем',
        text: 'Четыре шага FLIP легко написать для одного клика. Сложность — в повторном клике посреди анимации: если взять First из layout, элемент прыгнет туда, где он «по документу», а не где его видит пользователь.',
      },
      {
        title: 'Состояние',
        text: 'Хватает времени старта и смещений Invert. Текущий transform — функция от времени, его не нужно хранить: так нельзя рассинхронизироваться.',
        code: `const k = 1 - ease(p);\nreturn { x: o.x * k, y: o.y * k };`,
      },
      {
        title: 'First = layout + transform',
        text: 'В браузере `getBoundingClientRect` уже включает transform, поэтому First «правильный» сам. В модели складываем вручную. Это и есть прерывание без рывка: новая анимация стартует из видимой точки.',
        code: `first[id] = { left: r.left + t.x, top: r.top + t.y };`,
      },
      {
        title: 'Last — без transform',
        text: 'А вот Last нужен чистым layout: в браузере старые анимации перед измерением отменяют (`el.getAnimations().forEach(a => a.cancel())`), иначе в Last попадёт хвост старого transform. Здесь `measure()` уже возвращает layout, а старые offsets мы заменяем целиком.',
        code: `change();\nconst last = measure();\noffsets = new Map();`,
      },
    ],
    mistakes: [
      'Брать First из layout во время полёта — элемент дёргается при каждом быстром клике.',
      'Измерять Last, не сняв старый transform, — offset считается от неправильной точки.',
      'Оставлять старые анимации рядом с новыми — две анимации пишут один `transform`.',
      'Вычислять `transformOf` после конца как `offset * (1 - ease(1))` с «кривым» ease — остаётся хвост; после конца возвращайте ровно 0.',
    ],
  },
  hints: [
    'Сначала `transformOf`: от него зависят и First, и `isAnimating`.',
    'В `flip` вызывайте `transformOf` ДО того, как сбросите `offsets` и `start`.',
  ],
});

export const flipListDemo = playground({
  id: 'anim-flip-list-demo',
  env: 'react',
  title: 'FLIP в React: useLayoutEffect и Web Animations API',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';

// First — в обработчике до setState; Last, Invert, Play — в useLayoutEffect, до отрисовки кадра
function useFlip() {
  const nodes = useRef(new Map());
  const first = useRef(null);
  const ref = (id) => (el) => {
    if (el) nodes.current.set(id, el);
    else nodes.current.delete(id);
  };
  const capture = () => {
    first.current = new Map([...nodes.current].map(([id, el]) => [id, el.getBoundingClientRect()]));
  };
  useLayoutEffect(() => {
    const before = first.current;
    if (!before) return;
    first.current = null;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const el of nodes.current.values()) el.getAnimations().forEach((a) => a.cancel());
    const last = new Map([...nodes.current].map(([id, el]) => [id, el.getBoundingClientRect()]));
    for (const [id, el] of nodes.current) {
      const f = before.get(id);
      const l = last.get(id);
      if (!f) {
        el.animate([{ opacity: 0, transform: 'scale(0.6)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
        continue;
      }
      const dx = f.left - l.left;
      const dy = f.top - l.top;
      const sx = f.width / l.width;
      const sy = f.height / l.height;
      if (!dx && !dy && sx === 1 && sy === 1) continue;
      el.animate(
        [{ transformOrigin: '0 0', transform: \`translate(\${dx}px, \${dy}px) scale(\${sx}, \${sy})\` }, { transformOrigin: '0 0', transform: 'none' }],
        { duration: 450, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
      );
    }
  });
  return { ref, capture };
}

const css = \`
.bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
button { font: 14px system-ui; }
.list { display: grid; gap: 8px; }
.list.grid { grid-template-columns: repeat(auto-fill, minmax(110px, 1fr)); }
.card { padding: 10px 12px; border-radius: 10px; color: #fff; font: 600 14px system-ui; }
.list.grid .card { height: 70px; }
\`;
const colors = ['#5b5bf6', '#1f9d55', '#8a3fd1', '#c27c0e', '#2b6fd6', '#cf3044'];

export default function App() {
  const [items, setItems] = useState([1, 2, 3, 4, 5, 6]);
  const [grid, setGrid] = useState(false);
  const next = useRef(7);
  const { ref, capture } = useFlip();
  const change = (fn) => { capture(); fn(); };

  return (
    <>
      <style>{css}</style>
      <div className="bar">
        <button onClick={() => change(() => setItems((xs) => [...xs].sort(() => Math.random() - 0.5)))}>Перемешать</button>
        <button onClick={() => change(() => setItems((xs) => [next.current++, ...xs]))}>Добавить в начало</button>
        <button onClick={() => change(() => setItems((xs) => xs.slice(1)))}>Удалить первый</button>
        <button onClick={() => change(() => setGrid((g) => !g))}>{grid ? 'Списком' : 'Сеткой'}</button>
      </div>
      <div className={grid ? 'list grid' : 'list'}>
        {items.map((id) => (
          <div key={id} ref={ref(id)} className="card" style={{ background: colors[id % colors.length] }}>
            Карточка {id}
          </div>
        ))}
      </div>
    </>
  );
}
`,
});
