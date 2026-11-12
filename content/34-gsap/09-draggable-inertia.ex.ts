import { exercise, playground, quiz } from '../../src/data/types';

export const edgeQuiz = quiz({
  id: 'gsap-drag-edge-quiz',
  level: 'M',
  question: 'Правая граница перетаскивания — `maxX: 100`, `edgeResistance: 0.7`. Пользователь тянет шар так, что «чистое» положение (начало + смещение мыши) равно 200. Где окажется шар, пока кнопка мыши нажата?',
  code: `Draggable.create(ball, {
  type: 'x',
  bounds: { minX: 0, maxX: 100 },
  edgeResistance: 0.7,
});
// мышь ушла на 100 пикселей правее границы (200 вместо 100)`,
  options: [
    {
      text: '130',
      correct: true,
      explain: 'Правило из исходного кода Draggable: за границей шар проходит долю `1 − edgeResistance` от «лишнего» пути. Лишнего пути `200 − 100 = 100`, доля `1 − 0.7 = 0.3`, значит `100 + 100 · 0.3 = 130`.',
    },
    {
      text: '100',
      explain: 'Так было бы при `edgeResistance: 1` (значение по умолчанию): граница непробиваемая. При 0.7 она «резиновая».',
    },
    {
      text: '170',
      explain: 'Это `100 + 100 · 0.7`: доля перепутана. Сопротивление 0.7 означает, что шару мешают на 70 %, и проходит он оставшиеся 30 %.',
    },
    {
      text: '200',
      explain: 'Так было бы при `edgeResistance: 0` — без сопротивления, граница не ощущается. Тогда `bounds` почти бесполезен до момента отпускания.',
    },
  ],
});

export const inertiaQuiz = quiz({
  id: 'gsap-drag-inertia-quiz',
  level: 'M',
  question: 'Пользователь отпустил шар на скорости 1000 пикселей в секунду. `InertiaPlugin`, `resistance: 1000`, остальные настройки по умолчанию. Сколько продлится бросок и на сколько он сдвинет шар?',
  options: [
    {
      text: '1 секунда и около 270 пикселей',
      correct: true,
      explain: 'Длительность: `|v| / resistance = 1000 / 1000 = 1` с (укладывается в рамки 0.2–10 с). Путь: `1 · 1000 · 0.26955 ≈ 269.55` пикселей. Это числа из запуска настоящего плагина.',
    },
    {
      text: '1 секунда и 500 пикселей',
      explain: 'Это школьная физика: равномерное торможение, путь `v² / (2 · a) = 1000² / 2000 = 500`. GSAP считает иначе: его бросок идёт по кривой `power3.out`, а путь подбирается так, чтобы за первые 5 % времени шар прошёл столько же, сколько на исходной скорости (разбор в уроке).',
    },
    {
      text: '1 секунда и 1000 пикселей',
      explain: 'Так шар проехал бы, если бы не тормозил вообще. Но он тормозит: к концу броска скорость падает до нуля, поэтому путь заметно короче.',
    },
    {
      text: '0.2 секунды и 54 пикселя',
      explain: '0.2 с — это минимальная длительность, до неё длительность доводится только для слабых бросков (`|v| / resistance` меньше 0.2). Здесь `1000 / 1000 = 1`, до минимума далеко.',
    },
  ],
});

export const noPluginQuiz = quiz({
  id: 'gsap-drag-no-plugin-quiz',
  level: 'J',
  question: 'Разработчик написал `Draggable.create(card, { type: "x,y", inertia: true })`, но `InertiaPlugin` не зарегистрировал (`gsap.registerPlugin(Draggable)` и всё). Что произойдёт?',
  options: [
    {
      text: 'Карточка тащится нормально, но после отпускания останавливается сразу: броска нет, ошибки в консоли нет',
      correct: true,
      explain: 'В исходном коде Draggable бросок запускается условием `if (inertia && InertiaPlugin)`: если плагина нет, условие молча не выполняется. Предупреждение есть только про незарегистрированный сам Draggable. Поэтому «инерция не работает» — первое, что проверяют: зарегистрирован ли `InertiaPlugin`.',
    },
    {
      text: 'GSAP бросит ошибку «InertiaPlugin is not registered»',
      explain: 'Такой ошибки нет: Draggable проверяет наличие плагина тихо.',
    },
    {
      text: 'Draggable сам подгрузит InertiaPlugin при первом броске',
      explain: 'GSAP ничего не загружает сам. Плагины регистрируются руками: `gsap.registerPlugin(Draggable, InertiaPlugin)`.',
    },
    {
      text: 'Карточку нельзя будет перетаскивать вообще',
      explain: 'Перетаскивание не зависит от `InertiaPlugin`. Нет только броска после отпускания.',
    },
  ],
});

export const dragPosition = exercise({
  id: 'gsap-drag-position',
  title: 'Положение при перетаскивании: границы и «резинка»',
  level: 'J',
  starter: `
// dragPosition(start, delta, opts) -> число: положение элемента, пока кнопка мыши нажата.
//   start — положение в момент нажатия, delta — на сколько сдвинулась мышь с тех пор.
//   opts (необязательные поля): min и max — границы (если не заданы, границы нет),
//   edgeResistance — число от 0 до 1, по умолчанию 1.
// Правило (как в Draggable):
//   1. «Чистое» положение raw = start + delta.
//   2. Внутри границ ответ — raw.
//   3. За границей ответ = граница + (raw − граница) · (1 − edgeResistance).
//      При edgeResistance 1 — это просто граница, при 0 — raw (сопротивления нет).
function dragPosition(start, delta, opts = {}) {
  return 0;
}
`,
  solution: `
function dragPosition(start, delta, { min = -Infinity, max = Infinity, edgeResistance = 1 } = {}) {
  const raw = start + delta;
  const give = 1 - edgeResistance;
  if (raw > max) return max + (raw - max) * give;
  if (raw < min) return min + (raw - min) * give;
  return raw;
}
`,
  tests: `
it('без границ положение — начало плюс смещение', () => {
  expect(dragPosition(10, 25)).toBe(35);
  expect(dragPosition(10, -25)).toBe(-15);
});

it('внутри границ ничего не меняется', () => {
  expect(dragPosition(20, 30, { min: 0, max: 100 })).toBe(50);
  expect(dragPosition(20, 80, { min: 0, max: 100, edgeResistance: 0.5 })).toBe(100);
});

it('по умолчанию граница непробиваемая', () => {
  expect(dragPosition(80, 60, { min: 0, max: 100 })).toBe(100);
  expect(dragPosition(20, -50, { min: 0, max: 100 })).toBe(0);
});

it('«резинка» справа: проходим долю (1 − edgeResistance) лишнего пути', () => {
  // raw = 140, лишнего 40, при 0.5 проходим 20
  expect(dragPosition(80, 60, { min: 0, max: 100, edgeResistance: 0.5 })).toBeCloseTo(120, 6);
  // пример из теста-вопроса: raw = 200, 0.7 → 130
  expect(dragPosition(0, 200, { max: 100, edgeResistance: 0.7 })).toBeCloseTo(130, 6);
});

it('«резинка» слева', () => {
  // raw = −30, лишнего −30, при 0.8 проходим 0.2 · (−30) = −6
  expect(dragPosition(20, -50, { min: 0, max: 100, edgeResistance: 0.8 })).toBeCloseTo(-6, 6);
});

it('«резинка» слева при ненулевой границе', () => {
  // min = 50, raw = 10, лишнего −40, при 0.5 проходим −20
  expect(dragPosition(60, -50, { min: 50, max: 100, edgeResistance: 0.5 })).toBeCloseTo(30, 6);
});

it('edgeResistance 0 — границы не чувствуются', () => {
  expect(dragPosition(80, 60, { min: 0, max: 100, edgeResistance: 0 })).toBe(140);
});

it('можно задать только одну границу', () => {
  expect(dragPosition(0, 500, { min: 0 })).toBe(500);
  expect(dragPosition(0, -500, { max: 10 })).toBe(-500);
  expect(dragPosition(0, 500, { max: 10 })).toBe(10);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что значит «положение, пока мышь нажата»', text: 'В момент нажатия запоминается `start`. Пока мышь двигается, считается `delta` — разность между сегодняшним и стартовым положением мыши. «Чистое» положение — `raw = start + delta`; оно не знает про границы.', code: `const raw = start + delta;` },
      { title: 'Сначала проверяем, вышли ли за границу', text: 'Границы необязательные, поэтому по умолчанию берём бесконечность: тогда сравнения `raw > max` и `raw < min` никогда не срабатывают.', code: `{ min = -Infinity, max = Infinity, edgeResistance = 1 } = {}` },
      { title: 'За границей — доля лишнего пути', text: 'Лишний путь — это `raw − max`. Шар проходит из него только долю `1 − edgeResistance`. При сопротивлении 1 эта доля равна 0, шар стоит на границе. Для левой границы то же самое, лишний путь отрицателен.', code: `if (raw > max) return max + (raw - max) * (1 - edgeResistance);` },
      { title: 'Проверка на числах', text: 'Начало 80, мышь сдвинулась на 60, `max = 100`, `edgeResistance = 0.5`: `raw = 140`, лишнего 40, проходим `40 · 0.5 = 20`, ответ 120.' },
    ],
    mistakes: [
      'Перепутать долю: брать `raw − max` умноженным на `edgeResistance`, а не на `1 − edgeResistance`. Тогда большее сопротивление даёт больший сдвиг — наоборот.',
      'Использовать `edgeResistance || 1` вместо значения по умолчанию в параметрах: ноль — настоящее значение (сопротивления нет), а `0 || 1` превратит его в 1.',
      'Забыть про левую границу: правило симметрично, и `min` обрабатывается так же, как `max`.',
    ],
  },
  hints: [
    'Сначала посчитайте `raw = start + delta`. Потом три случая: правее `max`, левее `min`, внутри.',
    'Доля пути за границей — `1 − edgeResistance`. При 1 она равна 0.',
    'Значения по умолчанию лучше задать прямо в параметрах функции: `min = -Infinity`, `max = Infinity`, `edgeResistance = 1`.',
  ],
});

export const snapModel = exercise({
  id: 'gsap-drag-snap-points',
  title: 'Привязка к ближайшей точке с учётом границ',
  level: 'M',
  starter: `
// snapTo(n, points, opts) -> число: куда «прилипнет» значение n при отпускании.
//   points — массив допустимых значений, например [0, 120, 240];
//   opts (необязательные): min и max — границы перетаскивания.
// Правило (как у snap-массива Draggable):
//   - берём ближайшую к n точку из тех, что лежат внутри границ (min ≤ точка ≤ max);
//   - точка вне границ не годится, даже если она ближе всех;
//   - если подходящих точек нет — возвращаем n без изменений.
// Равноудалённые точки в тестах не встречаются.
function snapTo(n, points, opts = {}) {
  return n;
}
`,
  solution: `
function snapTo(n, points, { min = -Infinity, max = Infinity } = {}) {
  let best = null;
  for (const p of points) {
    if (p < min || p > max) continue;
    if (best === null || Math.abs(p - n) < Math.abs(best - n)) best = p;
  }
  return best === null ? n : best;
}
`,
  tests: `
it('ближайшая точка', () => {
  expect(snapTo(130, [0, 120, 240])).toBe(120);
  expect(snapTo(200, [0, 120, 240])).toBe(240);
  expect(snapTo(10, [0, 120, 240])).toBe(0);
});

it('точки могут идти в любом порядке', () => {
  expect(snapTo(130, [240, 0, 120])).toBe(120);
});

it('отрицательные значения', () => {
  expect(snapTo(-70, [-200, -100, 0])).toBe(-100);
});

it('точка за границей не годится, даже если она ближе', () => {
  // 240 ближе к 250, но граница 200 её не пускает
  expect(snapTo(250, [0, 120, 240], { max: 200 })).toBe(120);
  expect(snapTo(-50, [-100, 0, 120], { min: -20 })).toBe(0);
});

it('границы включительно', () => {
  expect(snapTo(500, [0, 200, 300], { max: 300 })).toBe(300);
});

it('нижняя граница тоже включительно', () => {
  expect(snapTo(-90, [-100, 20, 80], { min: 20 })).toBe(20);
  expect(snapTo(-90, [-100, 20, 80], { min: -100 })).toBe(-100);
});

it('нет подходящих точек — значение не меняется', () => {
  expect(snapTo(42, [], {})).toBe(42);
  expect(snapTo(42, [500, 600], { max: 100 })).toBe(42);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что делает snap', text: 'При отпускании (и в конце броска) Draggable проходит по списку допустимых значений и выбирает то, что ближе всего к текущему. Задача: повторить этот выбор.' },
      { title: 'Сначала отсеять точки за границами', text: 'Точка вне `[min, max]` недостижима: элемент туда не пустят. Поэтому её нельзя считать «ближайшей». Проверка — одно условие в начале цикла.', code: `if (p < min || p > max) continue;` },
      { title: 'Ищем минимум расстояния', text: 'Храним лучшую точку `best` и сравниваем `Math.abs(p - n)` с `Math.abs(best - n)`. Для первой подходящей точки `best` ещё нет, её берём сразу.', code: `if (best === null || Math.abs(p - n) < Math.abs(best - n)) best = p;` },
      { title: 'Пустой список', text: 'Если после отсева ничего не осталось, `best` так и будет `null`: возвращаем `n`. (Настоящий Draggable в этом случае отдаёт первую точку списка; для нас удобнее оставить значение как есть.)' },
    ],
    mistakes: [
      'Искать ближайшую по всему списку, а границы применять после: ближайшая точка может оказаться за границей, и ответ окажется недостижимым.',
      'Использовать `best = 0` как стартовое значение вместо `null`: ноль сам может быть допустимой точкой, и «нет ответа» с «ответ 0» перепутаются.',
      'Сортировать входной массив прямо в функции (`points.sort`): это меняет чужие данные.',
    ],
  },
  hints: [
    'Пройдите по `points` циклом, держа в переменной лучшую точку на текущий момент.',
    'Расстояние от точки до `n` — `Math.abs(p - n)`.',
    'Точки за границами пропускайте до сравнения расстояний.',
  ],
});

export const releaseVelocity = exercise({
  id: 'gsap-drag-release-velocity',
  title: '🐞 Скорость отпускания: «шар летит, хотя я остановился»',
  level: 'M',
  kind: 'bug',
  starter: `
// releaseVelocity(samples, now) -> скорость в пикселях в секунду в момент отпускания.
//   samples — записи положения пальца, от старых к новым: { t: время в мс, x: положение в пикселях }.
//   now — момент отпускания в мс.
// Правила:
//   1. Берём только записи, сделанные не раньше чем now − 100 мс (включая ровно now − 100).
//      Палец мог долго стоять, а потом отпуститься: старый рывок не считается.
//   2. Если подходящих записей меньше двух, или у первой и последней одно и то же время — скорость 0.
//   3. Иначе (x последней − x первой) / (t последней − t первой) · 1000.
// Сейчас функция берёт все записи подряд — найдите и исправьте ошибки.
function releaseVelocity(samples, now) {
  if (samples.length < 2) return 0;
  const first = samples[0];
  const last = samples[samples.length - 1];
  return ((last.x - first.x) / (last.t - first.t)) * 1000;
}
`,
  solution: `
function releaseVelocity(samples, now) {
  const recent = samples.filter((s) => s.t >= now - 100);
  if (recent.length < 2) return 0;
  const first = recent[0];
  const last = recent[recent.length - 1];
  const dt = last.t - first.t;
  if (dt === 0) return 0;
  return ((last.x - first.x) / dt) * 1000;
}
`,
  tests: `
it('движется: берём окно в 100 мс', () => {
  const samples = [{ t: 900, x: 0 }, { t: 950, x: 40 }, { t: 1000, x: 80 }];
  // 80 пикселей за 100 мс = 800 пикселей в секунду
  expect(releaseVelocity(samples, 1000)).toBeCloseTo(800, 6);
});

it('влево — отрицательная скорость', () => {
  const samples = [{ t: 900, x: 200 }, { t: 1000, x: 150 }];
  expect(releaseVelocity(samples, 1000)).toBeCloseTo(-500, 6);
});

it('палец стоял дольше 100 мс перед отпусканием — скорость 0', () => {
  const samples = [{ t: 0, x: 0 }, { t: 100, x: 100 }, { t: 200, x: 100 }];
  expect(releaseVelocity(samples, 500)).toBe(0);
});

it('старые записи не участвуют, даже если свежие есть', () => {
  const samples = [{ t: 0, x: 0 }, { t: 950, x: 500 }, { t: 1000, x: 510 }];
  // (510 − 500) / 50 мс = 0.2 пикселя в мс = 200 пикселей в секунду
  expect(releaseVelocity(samples, 1000)).toBeCloseTo(200, 6);
});

it('запись ровно на границе окна учитывается', () => {
  const samples = [{ t: 900, x: 0 }, { t: 1000, x: 30 }];
  expect(releaseVelocity(samples, 1000)).toBeCloseTo(300, 6);
});

it('меньше двух записей — 0', () => {
  expect(releaseVelocity([], 1000)).toBe(0);
  expect(releaseVelocity([{ t: 990, x: 5 }], 1000)).toBe(0);
});

it('две записи в один момент времени — 0, а не Infinity и не NaN', () => {
  const samples = [{ t: 990, x: 0 }, { t: 990, x: 20 }];
  expect(releaseVelocity(samples, 1000)).toBe(0);
  expect(releaseVelocity([{ t: 990, x: 5 }, { t: 990, x: 5 }], 1000)).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видит пользователь', text: 'Человек быстро повёл шар, остановился, подержал и отпустил. Шар не должен лететь: в момент отпускания скорость ноль. Функция в заготовке смотрит на весь жест целиком, поэтому «помнит» давний рывок и запускает бросок.' },
      { title: 'Окно по времени', text: 'Скорость отпускания — это скорость **в последние мгновения**, а не за весь жест. Берём записи не старше 100 мс. Условие «не раньше `now − 100`» включает границу, поэтому знак `>=`.', code: `const recent = samples.filter((s) => s.t >= now - 100);` },
      { title: 'Защита от пустого окна', text: 'Скорость считается по двум точкам. Если в окне меньше двух записей, ответ 0: рука стоит.', code: `if (recent.length < 2) return 0;` },
      { title: 'Защита от деления на ноль', text: 'Две записи могут прийти в одну миллисекунду. Тогда `dt = 0`, а `20 / 0` — это `Infinity`, и бросок улетит за экран. Проверяем `dt` до деления.', code: `if (dt === 0) return 0;` },
    ],
    mistakes: [
      'Считать скорость по первой и последней записи всего жеста: итог — средняя скорость за жест, которая не равна скорости в момент отпускания.',
      'Не проверять `dt === 0`: в браузере события pointermove иногда приходят с одинаковой отметкой времени, и на устройстве вы получите улетающий в бесконечность бросок.',
      'Умножать на 1000 раньше, чем делить: допустимо математически, но легко потерять скобки и перепутать миллисекунды с секундами.',
    ],
  },
  hints: [
    'Заготовка не использует `now`. Подумайте, зачем он нужен.',
    'Отфильтруйте `samples` так, чтобы остались только записи с `t >= now - 100`, и считайте скорость по ним.',
    'Деление на `last.t - first.t` ломается, если разность равна нулю.',
  ],
});

export const throwModel = exercise({
  id: 'gsap-drag-throw-model',
  title: '🔧 Мини-InertiaPlugin: длительность и место остановки броска',
  level: 'S',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
gsap.registerPlugin(InertiaPlugin); // нужен тесту: он сверяет вашу модель с настоящим плагином

// throwTo(x, v, opts) -> { duration, end }
//   x — положение в момент отпускания (пиксели), v — скорость (пиксели в секунду, со знаком).
//   opts: resistance — торможение, по умолчанию 100;
//         minDuration и maxDuration — рамки длительности в секундах.
// Расчёт (как у настоящего плагина):
//   0. Нижняя рамка: minDuration, а если её нет или она 0 — 0.2. Верхняя: maxDuration, а если её нет — 10.
//   1. duration = |v| / resistance, зажатая между рамками.
//   2. K = 0.05 / (1 − 0.95⁴), примерно 0.26955.
//      (За первые 5 % времени шар должен пройти столько же, сколько прошёл бы
//       на скорости отпускания; кривая броска — 1 − (1 − t)⁴, её значение при t = 0.05 равно 1 − 0.95⁴.)
//   3. end = x + v · duration · K.
export function throwTo(x, v, opts = {}) {
  return { duration: 0, end: x };
}
`,
  solution: `
import gsap from 'gsap';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
gsap.registerPlugin(InertiaPlugin);

const K = 0.05 / (1 - 0.95 ** 4);

export function throwTo(x, v, opts = {}) {
  const { resistance = 100 } = opts;
  const min = opts.minDuration || 0.2;
  const max = opts.maxDuration || 10;
  const duration = Math.min(max, Math.max(min, Math.abs(v) / resistance));
  return { duration, end: x + v * duration * K };
}
`,
  tests: `
gsap.defaults({ lazy: false });

const real = (x, v, opts) => {
  const target = { x };
  const inertia = { x: v, resistance: opts.resistance === undefined ? 100 : opts.resistance };
  if (opts.minDuration !== undefined || opts.maxDuration !== undefined) {
    inertia.duration = { min: opts.minDuration, max: opts.maxDuration };
  }
  const tween = gsap.to(target, { inertia });
  tween.progress(0.001); // длительность плагин считает при первом показе
  const duration = tween.duration();
  tween.progress(1);
  return { duration, end: target.x };
};

it('пример из урока: 1000 пикселей в секунду, resistance 1000', () => {
  const r = throwTo(0, 1000, { resistance: 1000 });
  expect(r.duration).toBeCloseTo(1, 6);
  expect(r.end).toBeCloseTo(269.55, 2);
});

it('верхняя рамка: скорость 5000 при resistance 1000 и maxDuration 2', () => {
  const r = throwTo(0, 5000, { resistance: 1000, minDuration: 0, maxDuration: 2 });
  expect(r.duration).toBe(2);
  expect(r.end).toBeCloseTo(2695.51, 2);
});

it('слабый бросок растягивается до 0.2 с', () => {
  const r = throwTo(0, 100, { resistance: 1000 });
  expect(r.duration).toBe(0.2);
  expect(r.end).toBeCloseTo(5.39, 2);
});

it('скорость 0: стоим на месте', () => {
  const r = throwTo(40, 0, { resistance: 500 });
  expect(r.end).toBe(40);
  expect(r.duration).toBe(0.2);
});

it('влево и от ненулевого начала', () => {
  const r = throwTo(100, -300, { resistance: 500 });
  expect(r.duration).toBeCloseTo(0.6, 6);
  expect(r.end).toBeCloseTo(100 - 300 * 0.6 * 0.26955, 2);
});

it('resistance по умолчанию — 100', () => {
  const r = throwTo(0, 500);
  expect(r.duration).toBe(5);
  expect(r.end).toBeCloseTo(673.88, 2);
});

it('minDuration: 0 не отключает нижнюю рамку 0.2 (как в настоящем плагине)', () => {
  expect(throwTo(0, 100, { resistance: 1000, minDuration: 0, maxDuration: 2 }).duration).toBe(0.2);
});

it('сверка с настоящим InertiaPlugin на 300 случайных бросках', () => {
  let seed = 11;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
  const resistances = [50, 100, 500, 1000, 2000];
  const bounds = [{}, { minDuration: 0.5, maxDuration: 2 }, { minDuration: 0, maxDuration: 2 }, { minDuration: 0.3 }, { maxDuration: 1 }];
  for (let n = 0; n < 300; n++) {
    const x = Math.round((rnd() - 0.5) * 1000);
    let v = Math.round((rnd() - 0.5) * 6000);
    if (v === 0) v = 10;
    const opts = { resistance: resistances[n % resistances.length], ...bounds[n % bounds.length] };
    const a = throwTo(x, v, opts);
    const b = real(x, v, opts);
    expect(a.duration).toBeCloseTo(b.duration, 3);
    expect(a.end).toBeCloseTo(b.end, 2);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Что считает плагин', text: 'Вход: где шар и с какой скоростью его отпустили. Выход: сколько будет длиться бросок и где шар остановится. Движение между этими точками — обычный твин с кривой `power3.out`, то есть `1 − (1 − t)⁴`.' },
      { title: 'Длительность', text: 'Берём `|v| / resistance`: чем быстрее бросили и чем слабее торможение, тем дольше летит. Затем зажимаем между нижней и верхней рамками. Подвох: `0` в `minDuration` и `maxDuration` не работает как «без рамки» — плагин делает `min || 0.2` и `max || 10`, поэтому нулевой минимум превращается в 0.2.', code: `const min = opts.minDuration || 0.2;\nconst max = opts.maxDuration || 10;\nconst duration = Math.min(max, Math.max(min, Math.abs(v) / resistance));` },
      { title: 'Множитель K', text: 'Начало броска должно «продолжать» движение руки: за первые 5 % времени шар проходит столько же, сколько прошёл бы на скорости отпускания, то есть `v · 0.05 · duration`. Кривая `1 − (1 − t)⁴` при `t = 0.05` даёт `1 − 0.95⁴ = 0.18549`. Значит весь путь `end − x` при этой кривой в 1/0.18549 раз больше пути за первые 5 %: `K = 0.05 / 0.18549 = 0.26955`.', code: `const K = 0.05 / (1 - 0.95 ** 4);` },
      { title: 'Итог и сверка', text: 'Путь — `v · duration · K`, конец — `x + путь`. Тест сверяет модель с настоящим плагином на 300 случайных бросках. Проверка вручную: `v = 1000`, `resistance = 1000` → `duration = 1`, путь `1000 · 1 · 0.26955 = 269.55`.', code: `return { duration, end: x + v * duration * K };` },
    ],
    mistakes: [
      'Писать `end = x + v * duration / 2` или `v² / (2 · resistance)`: это физика равномерного торможения, а плагин считает по кривой `power3.out`.',
      'Забыть о нижней рамке 0.2: слабые броски в плагине длятся не меньше 0.2 с, и путь считается по уже зажатой длительности, а не по `|v| / resistance`.',
      'Зажимать только длительность, а путь считать по незажатой: при `maxDuration: 2` и скорости 5000 путь равен 2695.5 (по зажатым 2 с), а не 6738.8 (по `|v| / resistance = 5`).',
    ],
  },
  hints: [
    'Сначала запомните рамки: `min = opts.minDuration || 0.2`, `max = opts.maxDuration || 10`.',
    'Длительность: `Math.min(max, Math.max(min, Math.abs(v) / resistance))`.',
    'Путь — `v * duration * K`, где `K = 0.05 / (1 - 0.95 ** 4)`.',
  ],
});

export const dragDemo = playground({
  id: 'gsap-drag-demo',
  env: 'react',
  title: 'Draggable и InertiaPlugin вживую',
  code: `
import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Draggable } from 'gsap/Draggable';
import { InertiaPlugin } from 'gsap/InertiaPlugin';
gsap.registerPlugin(Draggable, InertiaPlugin);

const BOX_W = 360;
const BOX_H = 200;
const GRID = 60;
const BALL = 48;

export default function App() {
  const box = useRef(null);
  const ball = useRef(null);
  const [resistance, setResistance] = useState(1000);
  const [edge, setEdge] = useState(1);
  const [grid, setGrid] = useState(false);
  const [info, setInfo] = useState('Потяните шар и отпустите на ходу');

  useEffect(() => {
    // точки сетки только внутри рамки: шар 48 px, значит x от 0 до 312, y от 0 до 152
    const points = (max) => Array.from({ length: Math.floor(max / GRID) + 1 }, (_, i) => i * GRID);
    const snap = grid ? { x: points(BOX_W - BALL), y: points(BOX_H - BALL) } : undefined;
    const [drag] = Draggable.create(ball.current, {
      type: 'x,y',
      bounds: box.current,
      inertia: true,
      resistance,
      edgeResistance: edge,
      snap,
      onRelease() {
        const vx = Math.round(InertiaPlugin.getVelocity(ball.current, 'x'));
        const vy = Math.round(InertiaPlugin.getVelocity(ball.current, 'y'));
        setInfo('Отпустили на скорости (' + vx + ', ' + vy + ') px/с');
      },
      onThrowComplete() {
        setInfo((text) => text + '. Остановился в (' + Math.round(this.x) + ', ' + Math.round(this.y) + ')');
      },
    });
    return () => drag.kill();
  }, [resistance, edge, grid]);

  const label = { display: 'block', marginBottom: 6, fontSize: 14 };

  return (
    <div style={{ fontFamily: 'system-ui', padding: 12 }}>
      <label style={label}>
        Торможение (resistance): {resistance}{' '}
        <input type="range" min="200" max="4000" step="100" value={resistance} onChange={(e) => setResistance(Number(e.target.value))} />
      </label>
      <label style={label}>
        Сопротивление у границы (edgeResistance): {edge.toFixed(1)}{' '}
        <input type="range" min="0" max="1" step="0.1" value={edge} onChange={(e) => setEdge(Number(e.target.value))} />
      </label>
      <label style={label}>
        <input type="checkbox" checked={grid} onChange={(e) => setGrid(e.target.checked)} /> Привязка к сетке {GRID} px
      </label>
      <div
        ref={box}
        style={{
          position: 'relative', width: BOX_W, height: BOX_H, outline: '2px solid #888', borderRadius: 8, overflow: 'hidden',
          backgroundImage: grid ? 'linear-gradient(#ddd 1px, transparent 1px), linear-gradient(90deg, #ddd 1px, transparent 1px)' : 'none',
          backgroundSize: GRID + 'px ' + GRID + 'px',
        }}
      >
        <div
          ref={ball}
          style={{ position: 'absolute', left: 0, top: 0, width: BALL, height: BALL, borderRadius: '50%', background: '#4f46e5', cursor: 'grab', touchAction: 'none' }}
        />
      </div>
      <p style={{ fontSize: 14, marginTop: 10, minHeight: 40 }}>{info}</p>
    </div>
  );
}
`,
});
