import { exercise, playground, quiz } from '../../src/data/types';

// Общий код: решение задачи distribute. В 🔧-задаче staggerTo оно дано готовым.
const DISTRIBUTE = String.raw`
export function distribute(vars, count) {
  const BIG = 1e8;
  const from = vars.from || 0;
  const ease = vars.ease || null;
  const base = parseFloat(vars.base) || 0;
  const byName = typeof from === 'string';
  const isFraction = from > 0 && from < 1;
  const useRatio = byName || isFraction;
  const ratio = byName ? ({ center: 0.5, edges: 0.5, end: 1 }[from] || 0) : from;
  const cols = vars.grid ? vars.grid[1] : BIG;
  const originX = useRatio ? Math.min(cols, count) * ratio - 0.5 : from % cols;
  const originY = cols === BIG ? 0 : useRatio ? (count * ratio) / cols - 0.5 : Math.trunc(from / cols);

  const distances = [];
  let max = 0;
  let min = BIG;
  for (let j = 0; j < count; j++) {
    const x = (j % cols) - originX;
    const y = originY - Math.trunc(j / cols);
    const d = vars.axis ? Math.abs(vars.axis === 'y' ? y : x) : Math.sqrt(x * x + y * y);
    distances.push(d);
    if (d > max) max = d;
    if (d < min) min = d;
  }
  const span = max - min;

  const steps = cols > count ? count - 1 : !vars.axis ? Math.max(cols, count / cols) : vars.axis === 'y' ? count / cols : cols;
  const total = (parseFloat(vars.amount) || parseFloat(vars.each) * steps || 0) * (from === 'edges' ? -1 : 1);
  const offset = total < 0 ? base - total : base;
  const curve = ease && total < 0 ? (p) => 1 - ease(1 - p) : ease;

  return distances.map((d) => {
    const r = (d - min) / span || 0;
    return offset + (curve ? curve(r) : r) * total;
  });
}
`;

export const amountQuiz = quiz({
  id: 'gsap-stagger-amount-quiz',
  level: 'J',
  question: 'Сколько секунд длится вся анимация одиннадцати карточек при `stagger: 0.2` и при `stagger: { amount: 1 }`? У каждой карточки `duration: 1`.',
  code: `gsap.to(cards, { y: 0, duration: 1, stagger: 0.2 });
gsap.to(cards, { y: 0, duration: 1, stagger: { amount: 1 } });`,
  options: [
    {
      text: '3 с и 2 с',
      correct: true,
      explain: 'Число `0.2` — это пауза между стартами соседей: последняя из 11 карточек стартует через 10 · 0.2 = 2 с и играет ещё 1 с, итого 3 с. `amount: 1` — это сумма всех пауз: последняя стартует через 1 с, итого 2 с, сколько бы карточек ни было.',
    },
    {
      text: '2 с и 2 с',
      explain: 'Так выйдет только при шести карточках: пять пауз по 0.2 тоже дают 1 с. При одиннадцати паузы складываются в 2 с, поэтому у числа `0.2` итог больше.',
    },
    {
      text: '1.2 с и 2 с',
      explain: '`0.2` — это не общая пауза, а пауза между каждой парой соседей. Их десять, поэтому они складываются в 2 с.',
    },
    {
      text: '11 с и 1 с',
      explain: 'Карточки не идут строго друг за другом: следующая стартует, пока предыдущая ещё играет. Старты сдвинуты на 0.2 с, а не на `duration`.',
    },
  ],
});

export const centerQuiz = quiz({
  id: 'gsap-stagger-center-quiz',
  level: 'M',
  question: 'Когда стартует каждая из четырёх карточек при `from: "center"`? Значения — в секундах, по порядку слева направо.',
  code: `gsap.to(cards, { y: 0, duration: 1, stagger: { each: 0.1, from: 'center' } });
// cards.length === 4`,
  options: [
    {
      text: '0.3, 0, 0, 0.3',
      correct: true,
      explain: 'У четырёх карточек нет одной средней: две внутренние одинаково близки к центру и стартуют вместе в 0. Крайние дальше всех и стартуют в 0.3 = 0.1 · (4 − 1): общий размах не зависит от `from`.',
    },
    {
      text: '0.2, 0, 0.1, 0.3',
      explain: 'Так выглядит порядок «от второй карточки». `"center"` считает расстояние до середины списка, то есть до точки между второй и третьей, и считает его симметрично.',
    },
    {
      text: '0.1, 0, 0, 0.1',
      explain: 'Пауза `each` растягивается на весь размах: `each · (число − 1)`, а не применяется к каждому шагу от центра. Размах остаётся 0.3.',
    },
    {
      text: '0.15, 0, 0.05, 0.15',
      explain: 'Центр — точка между второй и третьей карточкой, значит, они равноудалены от него и стартуют одновременно.',
    },
  ],
});

export const fractionQuiz = quiz({
  id: 'gsap-stagger-fraction-quiz',
  level: 'M',
  question: 'Что означает `from: 0.5` у стаггера? В списке пять карточек.',
  code: `gsap.to(cards, { y: 0, stagger: { each: 0.1, from: 0.5 } });`,
  options: [
    {
      text: 'Середину списка, как `"center"`: числа строго между 0 и 1 GSAP читает как долю ширины, а не как номер',
      correct: true,
      explain: 'Номер — это целое число (`from: 2` — третья карточка). Дробь между 0 и 1 — точка на доле пути от начала до конца: 0.5 даёт середину, 0.25 — четверть. Поэтому `0.5` и `"center"` дают одинаковые задержки.',
    },
    {
      text: 'Карточку с номером 0.5, то есть что-то между первой и второй',
      explain: 'Дробного номера не бывает. Если GSAP видит число строго между 0 и 1, он читает его как долю, а не как номер.',
    },
    {
      text: 'Первую карточку: число округляется вниз до 0',
      explain: 'GSAP не округляет `from`. Число 0.5 стало бы первой карточкой, только если считать его номером, а оно читается как доля.',
    },
    {
      text: 'Ошибка: допустимы только целые числа и строки',
      explain: 'Ошибки не будет. Дробное значение — штатный способ задать точку старта в долях списка (или в долях сетки: `[0.5, 0]` — середина верхнего края).',
    },
  ],
});

export const revealCards = exercise({
  id: 'gsap-stagger-reveal-cards',
  title: 'Карточки появляются по очереди',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';

// revealCards(cards) -> твин на паузе. cards — массив элементов.
// Каждая карточка: от y = 40 и autoAlpha = 0 до y = 0 и autoAlpha = 1, 0.5 с, ease 'none'.
// Карточки идут по порядку списка; старты соседних карточек сдвинуты на 0.15 с.
// Сейчас все карточки появляются одновременно: допишите стаггер.
export function revealCards(cards) {
  return gsap.from(cards, { y: 40, autoAlpha: 0, duration: 0.5, ease: 'none', paused: true });
}
`,
  solution: `
import gsap from 'gsap';

export function revealCards(cards) {
  return gsap.from(cards, { y: 40, autoAlpha: 0, duration: 0.5, ease: 'none', stagger: 0.15, paused: true });
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = (n) => Array.from({ length: n }, () => { const el = document.createElement('div'); document.body.append(el); return el; });
const y = (el) => gsap.getProperty(el, 'y');

it('до старта все карточки скрыты и сдвинуты', () => {
  const cards = make(5);
  const tween = revealCards(cards);
  expect(tween.paused()).toBe(true);
  for (const el of cards) {
    expect(y(el)).toBe(40);
    expect(el.style.visibility).toBe('hidden');
  }
});

it('вся анимация длится 0.5 + 4 · 0.15 = 1.1 с', () => {
  expect(revealCards(make(5)).duration()).toBeCloseTo(1.1, 6);
  expect(revealCards(make(3)).duration()).toBeCloseTo(0.8, 6);
});

it('старты сдвинуты на 0.15 с, карточки идут по порядку', () => {
  const cards = make(4);
  const tween = revealCards(cards);
  tween.seek(0.25);
  expect(y(cards[0])).toBeCloseTo(20, 3);
  expect(y(cards[1])).toBeCloseTo(32, 3);
  expect(y(cards[2])).toBe(40);
  expect(y(cards[3])).toBe(40);
  tween.seek(0.5);
  expect(y(cards[0])).toBe(0);
  expect(y(cards[1])).toBeCloseTo(12, 3);
  expect(y(cards[2])).toBeCloseTo(24, 3);
  expect(y(cards[3])).toBeCloseTo(36, 3);
});

it('в конце все на месте и видны', () => {
  const cards = make(5);
  const tween = revealCards(cards);
  tween.seek(tween.duration());
  for (const el of cards) {
    expect(y(el)).toBe(0);
    expect(el.style.visibility).not.toBe('hidden');
  }
});

it('назад всё возвращается', () => {
  const cards = make(5);
  const tween = revealCards(cards);
  tween.seek(0.7);
  tween.seek(0);
  for (const el of cards) expect(y(el)).toBe(40);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает from', text: '`gsap.from` анимирует **к** текущим значениям (`y = 0`) **от** указанных (`y = 40`). Сейчас у всех карточек одинаковые начало и конец, поэтому они едут вместе.' },
      { title: 'Добавляем stagger', text: '`stagger: 0.15` значит «каждая следующая цель стартует на 0.15 с позже предыдущей». Не нужно считать задержки и писать `forEach`: GSAP сам разложит старты по списку.', code: `stagger: 0.15` },
      { title: 'Длительность целого', text: 'Последняя из пяти карточек стартует через 4 · 0.15 = 0.6 с и играет 0.5 с. Всё вместе 1.1 с: значение `duration()` включает все сдвиги.' },
      { title: 'Ничего больше не нужно', text: 'Начальное состояние записывается сразу, поэтому карточки скрыты до запуска, а перемотка назад возвращает их в исходное состояние.' },
    ],
    mistakes: [
      'Написать `delay: 0.15`: задержка одна на всех, и карточки по-прежнему едут вместе, только позже.',
      'Перебрать карточки в `forEach` и вызвать `gsap.from` для каждой: `stagger` на одной цели ничего не делает (см. следующую задачу).',
      'Считать `stagger: 0.15` общей длительностью разброса. Это пауза между соседями, общий разброс равен `0.15 · (число − 1)`.',
    ],
  },
  hints: [
    'Свойство `stagger` лежит в том же объекте, что `duration` и `ease`.',
    'Число в `stagger` — пауза между стартами соседних карточек в секундах.',
    'Проверьте себя: `duration()` пяти карточек должна стать 1.1.',
  ],
});

export const staggerForEachBug = exercise({
  id: 'gsap-stagger-foreach-bug',
  title: 'Стаггер в цикле: карточки идут слишком медленно',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';

// fadeList(items) -> таймлайн на паузе. Элементы плавно проявляются (autoAlpha от 0 до 1, 0.5 с, ease 'none'),
// старты соседей сдвинуты на 0.2 с, они накладываются друг на друга. До старта все скрыты.
//
// Баг: следующий элемент ждёт, пока закончится предыдущий (старты через 0.5 с, а не через 0.2).
export function fadeList(items) {
  gsap.set(items, { autoAlpha: 0 });
  const tl = gsap.timeline({ paused: true });
  items.forEach((item) => {
    tl.to(item, { autoAlpha: 1, duration: 0.5, ease: 'none', stagger: 0.2 });
  });
  return tl;
}
`,
  solution: `
import gsap from 'gsap';

export function fadeList(items) {
  gsap.set(items, { autoAlpha: 0 });
  const tl = gsap.timeline({ paused: true });
  tl.to(items, { autoAlpha: 1, duration: 0.5, ease: 'none', stagger: 0.2 });
  return tl;
}
`,
  tests: `
gsap.defaults({ lazy: false });
const make = (n) => Array.from({ length: n }, () => { const el = document.createElement('div'); document.body.append(el); return el; });
const alpha = (el) => gsap.getProperty(el, 'autoAlpha');

it('до старта все скрыты, таймлайн на паузе', () => {
  const items = make(4);
  const tl = fadeList(items);
  expect(tl.paused()).toBe(true);
  for (const el of items) expect(alpha(el)).toBe(0);
});

it('длится 0.5 + 3 · 0.2 = 1.1 с', () => {
  expect(fadeList(make(4)).duration()).toBeCloseTo(1.1, 6);
  expect(fadeList(make(2)).duration()).toBeCloseTo(0.7, 6);
});

it('старты сдвинуты на 0.2 с, а не на 0.5', () => {
  const items = make(4);
  const tl = fadeList(items);
  tl.seek(0.3);
  expect(alpha(items[0])).toBeCloseTo(0.6, 3);
  expect(alpha(items[1])).toBeCloseTo(0.2, 3);
  expect(alpha(items[2])).toBe(0);
  tl.seek(0.5);
  expect(alpha(items[0])).toBe(1);
  expect(alpha(items[1])).toBeCloseTo(0.6, 3);
  expect(alpha(items[2])).toBeCloseTo(0.2, 3);
  expect(alpha(items[3])).toBe(0);
});

it('в конце все видны, назад всё скрыто', () => {
  const items = make(4);
  const tl = fadeList(items);
  tl.seek(tl.duration());
  for (const el of items) expect(alpha(el)).toBe(1);
  tl.seek(0);
  for (const el of items) expect(alpha(el)).toBe(0);
});

it('работает и с одним элементом', () => {
  const items = make(1);
  const tl = fadeList(items);
  expect(tl.duration()).toBeCloseTo(0.5, 6);
  tl.seek(0.25);
  expect(alpha(items[0])).toBeCloseTo(0.5, 3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видно в симптоме', text: 'Элементы появляются по очереди, но с паузами: старты через 0.5 с, а не через 0.2. Это значит, что сработал не стаггер, а правило таймлайна «без позиции — в конец».' },
      { title: 'Почему stagger молчит', text: 'Стаггер раскладывает старты **внутри одного вызова** по списку целей. В цикле каждый вызов получает одну цель: распределять нечего, `stagger: 0.2` для одной цели ничего не меняет.', code: `tl.to(item, { ..., stagger: 0.2 });   // цель одна` },
      { title: 'Откуда задержка в 0.5 с', text: 'Каждый вызов `tl.to` без позиции встаёт в конец таймлайна, то есть после предыдущего. Анимации идут встык: 0, 0.5, 1.0, 1.5.' },
      { title: 'Исправление', text: 'Передать в один вызов весь список. Тогда GSAP сам получит все цели и разложит их старты.', code: `tl.to(items, { autoAlpha: 1, duration: 0.5, ease: 'none', stagger: 0.2 });` },
    ],
    mistakes: [
      'Оставить цикл и подсчитать позицию вручную (`i * 0.2` третьим аргументом): работает, но это обход, а не стаггер.',
      'Заменить `stagger: 0.2` на `delay: 0.2`: задержка одна, и каждый элемент всё равно идёт после предыдущего.',
      'Ожидать, что `stagger` соседних вызовов `gsap.to` будет учитывать друг друга: у каждого вызова свой список целей.',
    ],
  },
  hints: [
    'Сколько целей получает `stagger` в каждой итерации цикла?',
    '`tl.to` принимает не только один элемент, но и массив.',
    'После исправления цикл не нужен.',
  ],
});

export const distributeEx = exercise({
  id: 'gsap-distribute',
  title: 'Задержки стаггера: distribute',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет ответ с настоящим gsap.utils.distribute.
// distribute(vars, count) -> массив из count задержек (в секундах) по номерам 0, 1, ..., count - 1.
//
// vars:
//   each    — размах = each · steps, где steps = count - 1 без сетки; с сеткой смотрите ниже
//   amount  — размах целиком, секунды; если задан, перевешивает each
//   base    — сдвиг всех задержек, по умолчанию 0
//   from    — откуда идёт волна: 'start' (по умолчанию), 'end', 'center', 'edges', номер 0, 1, 2…
//             или дробь строго между 0 и 1 (доля пути: 0.5 — середина)
//   grid    — [строк, столбцов]; номер j стоит в столбце j % столбцов и в строке j div столбцов
//             (% — остаток от деления, div — целая часть от деления: 13 % 6 = 1, 13 div 6 = 2)
//   axis    — 'x' или 'y': учитывать расстояние только по одной оси (нужен grid)
//   ease    — функция, p от 0 до 1 -> от 0 до 1; по умолчанию линейная
//
// Расчёт:
//   1. точка старта (originX, originY): для номера — клетка с этим номером, для имени и дроби — доля размера сетки (смотрите урок)
//   2. d(j) — расстояние клетки j до точки старта (на оси x, y или по прямой, если axis не задан); без grid всё в одну строку
//   3. r(j) = (d(j) - min) / (max - min): 0 у ближайшей, 1 у дальней (0, если max = min)
//   4. total — размах: amount, иначе each · steps (steps: см. урок), и минус, если from === 'edges'
//   5. задержка = base + ease(r) · total; при отрицательном total сдвиг base - total и кривая зеркалится: 1 - ease(1 - p)
export function distribute(vars, count) {
  return [];
}
`,
  solution: DISTRIBUTE.replace('export function', 'import gsap from \'gsap\';\n\nexport function').replace(/^\n/, ''),
  tests: `
const real = (vars, count) => {
  const f = gsap.utils.distribute({ ...vars, length: count });
  return Array.from({ length: count }, (_, i) => f(i));
};
const near = (actual, expected, label) => {
  expect(actual.length, label).toBe(expected.length);
  actual.forEach((v, i) => expect(v, label + ' [' + i + ']').toBeCloseTo(expected[i], 6));
};

it.each([
  [{ each: 0.1 }, 5, [0, 0.1, 0.2, 0.3, 0.4]],
  [{ each: 0.1, from: 'end' }, 5, [0.4, 0.3, 0.2, 0.1, 0]],
  [{ each: 0.1, from: 'center' }, 5, [0.4, 0.2, 0, 0.2, 0.4]],
  [{ each: 0.1, from: 'center' }, 4, [0.3, 0, 0, 0.3]],
  [{ each: 0.1, from: 'edges' }, 5, [0, 0.2, 0.4, 0.2, 0]],
  [{ each: 0.1, from: 'edges' }, 6, [0, 0.25, 0.5, 0.5, 0.25, 0]],
  [{ each: 0.1, from: 2 }, 5, [0.4, 0.2, 0, 0.2, 0.4]],
  [{ amount: 1 }, 5, [0, 0.25, 0.5, 0.75, 1]],
  [{ amount: 1, from: 'center' }, 5, [1, 0.5, 0, 0.5, 1]],
  [{ amount: 1, from: 'edges' }, 5, [0, 0.5, 1, 0.5, 0]],
  [{ each: 0.1, base: 0.5 }, 4, [0.5, 0.6, 0.7, 0.8]],
  [{ amount: 1, ease: (p) => p * p }, 5, [0, 0.0625, 0.25, 0.5625, 1]],
  [{ amount: 1, from: 'edges', ease: (p) => p * p }, 5, [0, 0.25, 1, 0.25, 0]],
])('числа из урока: %j для %i элементов', (vars, count, expected) => {
  near(distribute(vars, count), expected, JSON.stringify(vars));
  near(real(vars, count), expected, 'GSAP ' + JSON.stringify(vars));
});

it('сетка 3 × 3 из урока', () => {
  const k = 0.3 / Math.sqrt(8);
  const grid = [3, 3];
  near(distribute({ each: 0.1, grid }, 9), [0, 1, 2, 1, Math.SQRT2, Math.sqrt(5), 2, Math.sqrt(5), Math.sqrt(8)].map((d) => d * k), 'от угла');
  near(distribute({ each: 0.1, grid, from: 'center' }, 9), [0.3, 0.3 / Math.SQRT2, 0.3, 0.3 / Math.SQRT2, 0, 0.3 / Math.SQRT2, 0.3, 0.3 / Math.SQRT2, 0.3], 'от центра');
  near(distribute({ each: 0.1, grid, axis: 'x' }, 9), [0, 0.15, 0.3, 0, 0.15, 0.3, 0, 0.15, 0.3], 'ось x');
  near(distribute({ each: 0.1, grid, axis: 'y' }, 9), [0, 0, 0, 0.15, 0.15, 0.15, 0.3, 0.3, 0.3], 'ось y');
});

it('число строк в grid не используется: строки вычисляются из количества и столбцов', () => {
  near(distribute({ each: 0.1, grid: [99, 3] }, 9), distribute({ each: 0.1, grid: [3, 3] }, 9), 'строки');
  near(distribute({ each: 0.1, grid: [1, 3] }, 8), real({ each: 0.1, grid: [1, 3] }, 8), 'неполная строка');
});

it('номер вне списка работает как ближайший край', () => {
  near(distribute({ each: 0.1, from: 9 }, 5), [0.4, 0.3, 0.2, 0.1, 0], 'за концом');
  near(distribute({ each: 0.1, from: -3 }, 5), [0, 0.1, 0.2, 0.3, 0.4], 'до начала');
});

it('дробь строго между 0 и 1 — доля пути, а не номер', () => {
  near(distribute({ each: 0.1, from: 0.5 }, 5), [0.4, 0.2, 0, 0.2, 0.4], '0.5');
  near(distribute({ each: 0.1, from: 0.5 }, 5), real({ each: 0.1, from: 'center' }, 5), 'как center');
  near(distribute({ each: 0.1, from: 0.25 }, 7), real({ each: 0.1, from: 0.25 }, 7), '0.25');
  near(distribute({ each: 0.1, from: 1 }, 5), [0.4 / 3, 0, 0.4 / 3, 0.8 / 3, 0.4], 'ровно 1 — номер');
  near(real({ each: 0.1, from: 1 }, 5), [0.4 / 3, 0, 0.4 / 3, 0.8 / 3, 0.4], 'GSAP: ровно 1 — номер');
});

it('один элемент и пустой список', () => {
  near(distribute({ each: 0.1 }, 1), [0], 'один');
  near(distribute({ amount: 1, from: 'center' }, 1), [0], 'один по центру');
  near(distribute({ each: 0.1, from: 'edges' }, 1), [0], 'один по краям');
  near(distribute({ each: 0.1 }, 0), [], 'пусто');
});

it('amount перевешивает each', () => {
  near(distribute({ amount: 1, each: 0.5 }, 3), [0, 0.5, 1], 'amount');
});

it('разные расстановки совпадают с настоящим GSAP', () => {
  const FROMS = [undefined, 'start', 'end', 'center', 'edges', 0, 1, 2, 4, 7, 0.25, 0.5, 0.8, -1, 15];
  const GRIDS = [undefined, [1, 1], [2, 2], [3, 3], [3, 4], [2, 5], [4, 3], [5, 6], [1, 20]];
  const AXES = [undefined, 'x', 'y'];
  const EASES = [undefined, (p) => p * p, (p) => Math.sqrt(p), (p) => p * p * (3 - 2 * p)];
  const SIZES = [{ each: 0.1 }, { amount: 1 }, { each: 0.25 }, { amount: 0.6, base: 0.5 }];
  let checked = 0;
  for (let count = 1; count <= 13; count++) {
    for (const grid of GRIDS) {
      for (const from of FROMS) {
        for (const axis of AXES) {
          if (axis && !grid) continue;
          for (const ease of EASES) {
            for (const size of SIZES) {
              const vars = { ...size };
              if (from !== undefined) vars.from = from;
              if (grid) vars.grid = grid;
              if (axis) vars.axis = axis;
              if (ease) vars.ease = ease;
              const mine = distribute(vars, count);
              const theirs = real(vars, count);
              const label = count + ' эл. ' + JSON.stringify({ ...vars, ease: ease ? ease.toString() : undefined });
              expect(mine.length, label).toBe(count);
              for (let i = 0; i < count; i++) {
                if (!(Math.abs(mine[i] - theirs[i]) < 1e-6)) expect(mine[i], label + ' [' + i + ']').toBeCloseTo(theirs[i], 6);
              }
              checked++;
            }
          }
        }
      }
    }
  }
  expect(checked).toBeGreaterThan(5000);
});
`,
  walkthrough: {
    steps: [
      { title: 'Точка старта', text: 'Волна идёт от точки. Для номера это сама клетка (`номер % столбцов`, `номер div столбцов`). Для `"center"`, `"end"` и дроби точка — доля размера сетки: `доля · столбцов − 0.5`. Минус 0.5 нужен потому, что клетки считаются от нуля, а размер сетки — от границы.', code: `const originX = useRatio ? Math.min(cols, count) * ratio - 0.5 : from % cols;` },
      { title: 'Расстояние до каждой клетки', text: 'Для клетки `j`: `x = j % cols − originX`, `y = originY − строка`. Расстояние — по прямой (теорема Пифагора), а при `axis` — модуль одной координаты. Без `grid` столбцов «бесконечно много», и вся строка лежит в одном ряду.', code: `const d = vars.axis ? Math.abs(vars.axis === 'y' ? y : x) : Math.sqrt(x * x + y * y);` },
      { title: 'Нормировка', text: 'Самой близкой клетке нужно 0, самой дальней 1: `r = (d − min) / (max − min)`. Если все расстояния равны, делить не на что (`0 / 0`), тогда `r = 0`.', code: `const r = (d - min) / span || 0;` },
      { title: 'Размах', text: '`amount` — готовый размах. `each` умножается на число шагов: `count − 1` в одной строке, а с сеткой — большее из столбцов и строк. Для `"edges"` размах берётся с минусом: старт в краях, значит, поздно в середине.', code: `const total = (parseFloat(vars.amount) || parseFloat(vars.each) * steps || 0) * (from === 'edges' ? -1 : 1);` },
      { title: 'Итог и зеркало кривой', text: 'Задержка = `base + кривая(r) · total`. При отрицательном размахе прибавляем `−total`, чтобы задержки остались неотрицательными, а кривую зеркалим: иначе `ease: "power2.in"` разгонял бы не от краёв, а к краям.', code: `const offset = total < 0 ? base - total : base;\nconst curve = ease && total < 0 ? (p) => 1 - ease(1 - p) : ease;` },
    ],
    mistakes: [
      'Считать `each` паузой между соседями везде. Это размах, поделённый на число шагов: у `"center"` и `"edges"` соседи отличаются на `размах / (число / 2)`, а не на `each`.',
      'Для `from: "end"` и `from: "center"` брать номер последней или средней клетки. Это доли размера, поэтому на сетке точка старта лежит на полклетки за краем.',
      'Забыть про зеркало кривой у `"edges"`: тест на `ease` покажет перепутанные значения у краёв и в середине.',
      'Делить на `max − min` без защиты: если все расстояния равны (один элемент, `axis` без `grid`), получится `NaN`.',
    ],
  },
  hints: [
    'Начните с `from: undefined` и одной строки: задержки `each · j`. Затем добавляйте `from`, потом сетку.',
    'Для сетки нужны только столбцы: `x = j % cols`, `строка = целая часть j / cols`.',
    'Сверяйтесь с `gsap.utils.distribute({ ...vars, length: count })(i)`: он возвращает задержку одного номера.',
  ],
});

export const staggerToEx = exercise({
  id: 'gsap-stagger-to',
  title: '🔧 Свой stagger: мини-staggerTo',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';

// Импорт gsap не удаляйте: через него тест сверяет вас с настоящим gsap.to(..., { stagger }).
//
// staggerTo(targets, vars) -> { duration(), seek(t) }
//   targets — массив обычных объектов { x: 0, y: 0 }
//   vars    — числовые свойства, к которым едем ({ x: 100 }), плюс служебные:
//     duration — длительность одной цели, по умолчанию 0.5
//     ease     — функция p -> p, по умолчанию линейная
//     stagger  — число (пауза между соседями), объект ({ each | amount, from, grid, axis, ease, base })
//                или функция (i, target, targets) -> задержка в секундах; нет — все цели стартуют вместе
//   duration() — общая длина: самый поздний старт + duration
//   seek(t)    — перейти ко времени t (зажать в 0..duration()) и записать значения во все цели:
//                значение = старт + (конец − старт) · ease(доля), где доля = (t − задержка) / duration, зажатая в 0..1
//   Старт каждой цели читается один раз, при создании.
//
// distribute дан готовым: distribute(vars, count) -> массив задержек (это решение предыдущей задачи).
${DISTRIBUTE.replace('export function', 'function')}
export function staggerTo(targets, vars) {
  return { duration: () => 0, seek() {} };
}
`,
  solution: `
import gsap from 'gsap';
${DISTRIBUTE.replace('export function', 'function')}
export function staggerTo(targets, vars) {
  const { duration = 0.5, ease, stagger, ...props } = vars;
  const curve = ease || ((p) => p);
  const list = Array.from(targets);

  let delays;
  if (typeof stagger === 'function') delays = list.map((target, i) => stagger(i, target, list));
  else if (typeof stagger === 'number') delays = distribute({ each: stagger }, list.length);
  else if (stagger) delays = distribute(stagger, list.length);
  else delays = list.map(() => 0);

  const keys = Object.keys(props);
  const starts = list.map((target) => keys.map((key) => target[key]));
  const total = delays.length ? Math.max(...delays) + duration : 0;

  return {
    duration: () => total,
    seek(time) {
      const t = Math.min(Math.max(time, 0), total);
      list.forEach((target, i) => {
        const p = Math.min(Math.max((t - delays[i]) / duration, 0), 1);
        keys.forEach((key, k) => {
          target[key] = starts[i][k] + (props[key] - starts[i][k]) * curve(p);
        });
      });
    },
  };
}
`,
  tests: `
gsap.defaults({ lazy: false });
const squared = (p) => p * p;
const smooth = (p) => p * p * (3 - 2 * p);

const compare = (vars, count, times, label) => {
  const mine = Array.from({ length: count }, (_, i) => ({ x: i * 5, y: 100 - i }));
  const theirs = mine.map((o) => ({ ...o }));
  const tween = gsap.to(theirs, { ...vars, ease: vars.ease || 'none', paused: true });
  const model = staggerTo(mine, vars);
  expect(model.duration(), label + ': duration').toBeCloseTo(tween.duration(), 6);
  for (const t of times) {
    tween.seek(t);
    model.seek(t);
    mine.forEach((o, i) => {
      expect(o.x, label + ' t=' + t + ' x[' + i + ']').toBeCloseTo(theirs[i].x, 4);
      expect(o.y, label + ' t=' + t + ' y[' + i + ']').toBeCloseTo(theirs[i].y, 4);
    });
  }
};

const GRID = [0, 0.05, 0.3, 0.55, 0.8, 1.1, 1.4, 0.2, 0];

it('без стаггера все цели идут вместе', () => {
  compare({ x: 100, duration: 1 }, 4, [0, 0.25, 0.5, 1, 0.3], 'без stagger');
});

it('число: пауза между соседями', () => {
  compare({ x: 100, duration: 1, stagger: 0.2 }, 5, GRID, 'each');
  expect(staggerTo([{ x: 0 }, { x: 0 }, { x: 0 }], { x: 1, duration: 1, stagger: 0.2 }).duration()).toBeCloseTo(1.4, 6);
});

it('длительность по умолчанию 0.5 и линейная кривая', () => {
  const targets = [{ x: 0 }, { x: 0 }];
  const model = staggerTo(targets, { x: 10, stagger: 0.25 });
  expect(model.duration()).toBeCloseTo(0.75, 6);
  model.seek(0.25);
  expect(targets[0].x).toBeCloseTo(5, 6);
  expect(targets[1].x).toBeCloseTo(0, 6);
});

it('объект: from, amount, ease', () => {
  compare({ x: 100, y: 0, duration: 1, stagger: { amount: 1 } }, 5, GRID, 'amount');
  compare({ x: 100, duration: 1, stagger: { each: 0.1, from: 'center' } }, 5, GRID, 'center');
  compare({ x: 100, duration: 1, stagger: { each: 0.1, from: 'edges' } }, 6, GRID, 'edges');
  compare({ x: 100, duration: 1, stagger: { each: 0.1, from: 'end', ease: squared } }, 6, GRID, 'end + ease');
  compare({ x: 100, duration: 1, stagger: { amount: 0.8, from: 'edges', ease: squared } }, 5, GRID, 'edges + ease');
});

it('объект: сетка и ось', () => {
  compare({ x: 100, duration: 0.8, stagger: { each: 0.1, grid: [3, 3], from: 'center' } }, 9, GRID, 'сетка из центра');
  compare({ x: 100, duration: 0.8, stagger: { each: 0.1, grid: [3, 4], from: 0 } }, 12, GRID, 'сетка из угла');
  compare({ x: 100, duration: 0.8, stagger: { each: 0.1, grid: [3, 4], axis: 'x' } }, 12, GRID, 'ось x');
  compare({ x: 100, duration: 0.8, stagger: { amount: 1, grid: [2, 5], axis: 'y', ease: smooth } }, 10, GRID, 'ось y');
});

it('base сдвигает всех, общая длина растёт', () => {
  compare({ x: 100, duration: 1, stagger: { each: 0.1, base: 0.5 } }, 4, GRID, 'base');
  expect(staggerTo([{ x: 0 }, { x: 0 }], { x: 1, duration: 1, stagger: { each: 0.5, base: 0.5 } }).duration()).toBeCloseTo(2, 6);
});

it('функция получает номер, цель и весь список', () => {
  const seen = [];
  const targets = [{ x: 0 }, { x: 0 }, { x: 0 }];
  staggerTo(targets, { x: 10, stagger: (i, target, list) => { seen.push([i, target, list]); return i * 0.1; } });
  expect(seen.map((s) => s[0])).toEqual([0, 1, 2]);
  seen.forEach(([i, target, list]) => { expect(target).toBe(targets[i]); expect(list.length).toBe(3); });
  compare({ x: 100, duration: 1, stagger: (i, target, list) => (list.length - 1 - i) * 0.15 }, 5, GRID, 'функция (задом наперёд)');
  compare({ x: 100, duration: 1, stagger: (i) => (i % 2) * 0.5 }, 5, GRID, 'функция (чётные и нечётные)');
});

it('время зажато: перемотка за пределы и назад', () => {
  const targets = [{ x: 0 }, { x: 0 }];
  const model = staggerTo(targets, { x: 100, duration: 1, stagger: 0.5 });
  model.seek(99);
  expect(targets[0].x).toBe(100);
  expect(targets[1].x).toBe(100);
  model.seek(-5);
  expect(targets[0].x).toBe(0);
  expect(targets[1].x).toBe(0);
  model.seek(1);
  expect(targets[0].x).toBe(100);
  expect(targets[1].x).toBeCloseTo(50, 6);
});

it('старт читается при создании: следующее значение не влияет', () => {
  const targets = [{ x: 10 }, { x: 20 }];
  const model = staggerTo(targets, { x: 110, duration: 1, stagger: 0.5 });
  model.seek(1);
  model.seek(0.5);
  expect(targets[0].x).toBeCloseTo(60, 6);
  expect(targets[1].x).toBeCloseTo(20, 6);
  model.seek(0);
  expect(targets[0].x).toBeCloseTo(10, 6);
  expect(targets[1].x).toBeCloseTo(20, 6);
});

it('случайные наборы совпадают с настоящим GSAP', () => {
  let seed = 4242;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; };
  const FROMS = [undefined, 'end', 'center', 'edges', 0, 2, 0.5];
  const EASES = [undefined, squared, smooth];
  for (let run = 0; run < 120; run++) {
    const count = 1 + rnd(12);
    const kind = rnd(4);
    let stagger;
    if (kind === 0) stagger = (1 + rnd(6)) / 20;
    else if (kind === 1) stagger = { amount: (1 + rnd(8)) / 4 };
    else if (kind === 2) stagger = { each: (1 + rnd(6)) / 20, from: FROMS[rnd(FROMS.length)], ease: EASES[rnd(EASES.length)] };
    else {
      const cols = 1 + rnd(5);
      stagger = { each: (1 + rnd(6)) / 20, grid: [Math.ceil(count / cols), cols], from: FROMS[rnd(FROMS.length)], axis: [undefined, 'x', 'y'][rnd(3)] };
    }
    const times = [];
    for (let i = 0; i < 6; i++) times.push(rnd(40) / 16);
    compare({ x: 50 + rnd(100), y: rnd(100), duration: (1 + rnd(6)) / 4, ease: EASES[rnd(EASES.length)], stagger }, count, times, 'набор ' + run);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Задержки одним списком', text: 'Три формы `stagger` сводятся к одному массиву задержек: число → `distribute({ each })`, объект → `distribute(объект)`, функция → её значения для каждой цели, ничего → нули. Дальше работа не зависит от формы.', code: `if (typeof stagger === 'function') delays = list.map((t, i) => stagger(i, t, list));` },
      { title: 'Общая длина', text: 'Каждая цель — отдельный отрезок `[задержка, задержка + duration]`. Всё вместе длится до конца самого позднего отрезка: `max(задержки) + duration`.', code: `const total = Math.max(...delays) + duration;` },
      { title: 'Старты читаем один раз', text: 'Начальные значения нужны, чтобы считать `старт + (конец − старт) · кривая`. Читаем их сразу и не пересчитываем: иначе при перемотке «старт» уже был бы затёрт предыдущей записью.', code: `const starts = list.map((t) => keys.map((k) => t[k]));` },
      { title: 'Время в долю', text: 'Для цели `i`: `(t − задержка) / duration`, затем зажать в 0..1. До своей задержки цель стоит на старте (доля 0), после конца — на конце (доля 1).', code: `const p = Math.min(Math.max((t - delays[i]) / duration, 0), 1);` },
      { title: 'Значение', text: 'Записываем во все ключи и во все цели при каждом `seek`: функция чистая, от времени, поэтому перемотка в любую сторону работает одинаково.', code: `target[key] = starts[i][k] + (props[key] - starts[i][k]) * curve(p);` },
    ],
    mistakes: [
      'Считать, что у каждой цели задержка прибавляется к `duration` общего таймлайна: общая длина — это самая поздняя цель, а не сумма.',
      'Читать начальное значение прямо в `seek`: после первой записи оно уже другое, и перемотка назад даст неверный результат.',
      'Применить `ease` ко времени всей анимации, а не к доле одной цели: разные цели окажутся на разных долях кривой.',
      'Писать отдельные ветки кода для `each`, `amount`, `from` и сетки вместо одного `distribute`.',
    ],
  },
  hints: [
    'Сначала превратите любую форму `stagger` в массив задержек, на остальное форма уже не влияет.',
    'Для каждой цели нужны: старт каждого свойства, задержка и общая `duration`.',
    'Общая длина — `max(задержки) + duration`.',
    'Сверяйтесь с `gsap.to(цели, { ..., paused: true })` и `tween.seek(t)`.',
  ],
});

export const staggerDemo = playground({
  id: 'gsap-stagger-demo',
  env: 'react',
  title: 'Настоящий stagger: сетка, откуда идёт волна, ось и кривая',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';

const ROWS = 4;
const COLS = 6;

export default function App() {
  const root = useRef(null);
  const info = useRef(null);
  const [from, setFrom] = useState('start');
  const [mode, setMode] = useState('each');
  const [grid, setGrid] = useState(true);
  const [axis, setAxis] = useState('');
  const [ease, setEase] = useState('none');
  const [runs, setRuns] = useState(0);

  useLayoutEffect(() => {
    const cells = Array.from(root.current.querySelectorAll('.cell'));

    // Настройки стаггера из элементов управления; цифры в клетках — настоящие задержки
    const stagger = { from: /^\\d+$/.test(from) ? Number(from) : from, ease };
    stagger[mode] = mode === 'each' ? 0.08 : 1;
    if (grid) stagger.grid = [ROWS, COLS];
    if (grid && axis) stagger.axis = axis;

    const delayOf = gsap.utils.distribute({ ...stagger, length: cells.length });
    const delays = cells.map((_, i) => delayOf(i));
    const slowest = Math.max(...delays) || 1;
    cells.forEach((cell, i) => {
      cell.querySelector('.delay').textContent = delays[i].toFixed(2);
      cell.style.background = 'hsl(95 65% ' + (82 - 42 * (delays[i] / slowest)) + '%)';
    });

    // Первый показ без анимации: иначе она отыграла бы при загрузке, пока песочница за экраном
    if (runs === 0) {
      info.current.textContent = 'Нажмите «Запустить» или поменяйте настройку';
      return undefined;
    }

    // Стаггер — функция из уже посчитанных задержек: цифры и движение совпадают, даже для 'random'
    const ctx = gsap.context(() => {
      const tween = gsap.fromTo(
        cells,
        { scale: 0.4, autoAlpha: 0.15 },
        { scale: 1, autoAlpha: 1, duration: 0.5, ease: 'back.out(2)', stagger: (i) => delays[i] },
      );
      info.current.textContent = 'Вся анимация: ' + tween.duration().toFixed(2) + ' с';
    }, root);

    // revert возвращает элементы в исходное состояние перед следующим запуском
    return () => ctx.revert();
  }, [from, mode, grid, axis, ease, runs]);

  const field = { marginRight: 12, marginBottom: 6, display: 'inline-block' };

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(' + COLS + ', 1fr)', gap: 6, marginBottom: 10 }}>
        {Array.from({ length: ROWS * COLS }, (_, i) => (
          <div key={i} className="cell" style={{ height: 44, borderRadius: 6, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', fontSize: 11, lineHeight: 1.2, color: '#1b2a05' }}>
            <b>{i}</b>
            <span className="delay">0.00</span>
          </div>
        ))}
      </div>
      <p style={{ margin: '0 0 8px', fontSize: 13 }}>В клетке: номер и задержка старта в секундах. Тёмнее — позже.</p>

      <label style={field}>from{' '}
        <select value={from} onChange={(e) => setFrom(e.target.value)}>
          <option value="start">start</option>
          <option value="end">end</option>
          <option value="center">center</option>
          <option value="edges">edges</option>
          <option value="random">random</option>
          <option value="9">номер 9</option>
          <option value="0">номер 0</option>
        </select>
      </label>
      <label style={field}>размах{' '}
        <select value={mode} onChange={(e) => setMode(e.target.value)}>
          <option value="each">each: 0.08</option>
          <option value="amount">amount: 1</option>
        </select>
      </label>
      <label style={field}>ease{' '}
        <select value={ease} onChange={(e) => setEase(e.target.value)}>
          <option value="none">none</option>
          <option value="power2.in">power2.in</option>
          <option value="power2.out">power2.out</option>
        </select>
      </label>
      <label style={field}>
        <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> grid [{ROWS}, {COLS}]
      </label>
      <label style={field}>axis{' '}
        <select value={axis} disabled={!grid} onChange={(e) => setAxis(e.target.value)}>
          <option value="">нет</option>
          <option value="x">x</option>
          <option value="y">y</option>
        </select>
      </label>
      <div>
        <button style={{ padding: '6px 10px', marginRight: 10 }} onClick={() => setRuns((r) => r + 1)}>Запустить</button>
        <span ref={info} style={{ fontSize: 13 }} />
      </div>
    </div>
  );
}
`,
});
