import { exercise, playground, quiz } from '../../src/data/types';

export const autoHeightQuiz = quiz({
  id: 'anim-auto-height-quiz',
  level: 'J',
  question: 'Аккордеон: `.panel { height: 0; transition: height 300ms }`, при открытии ставим `height: auto`. Панель открывается рывком. Почему?',
  options: [
    {
      text: 'Между `0` и `auto` браузер не умеет считать промежуточные значения: `auto` — не число, а инструкция «посчитай сам»',
      correct: true,
      explain:
        'Переход интерполирует два вычисленных значения одного типа. `auto` не интерполируется, поэтому значение меняется сразу. Решения: анимировать `grid-template-rows: 0fr → 1fr`, измерить `scrollHeight` и анимировать до пикселей, или новое `interpolate-size: allow-keywords` (Chromium 129+).',
    },
    { text: 'Нужно добавить `will-change: height`', explain: '`will-change` — подсказка про слой, она не делает значение интерполируемым.' },
    { text: '300 мс — слишком мало, переход не успевает', explain: 'Длительность тут ни при чём: перехода нет вовсе.' },
    { text: 'Переходы работают только на `transform` и `opacity`', explain: 'Переходы работают на любом интерполируемом свойстве; `transform` и `opacity` просто дешевле (урок 02).' },
  ],
});

export const fillModeQuiz = quiz({
  id: 'anim-fill-mode-quiz',
  level: 'M',
  question: 'Тост должен выехать снизу через секунду после появления. Что видит пользователь в первую секунду?',
  code: `@keyframes slide-in {
  from { transform: translateY(100%); }
  to   { transform: translateY(0); }
}
.toast { animation: slide-in 300ms ease-out 1s; }`,
  options: [
    {
      text: 'Тост стоит на месте, через секунду прыгает вниз и выезжает. Нужен `animation-fill-mode: backwards` (или `both`)',
      correct: true,
      explain:
        'По умолчанию `fill-mode: none`: до начала и после конца анимация не влияет на стиль, действует обычный `transform: none`. `backwards` применяет первый кадр во время задержки, `forwards` — последний после конца, `both` — оба.',
    },
    { text: 'Тост спрятан внизу, через секунду выезжает', explain: 'Так было бы с `fill-mode: backwards` — без него первый кадр во время задержки не применяется.' },
    { text: 'Ничего: `animation-delay` откладывает и появление элемента', explain: 'Задержка откладывает только анимацию, элемент рисуется сразу с обычными стилями.' },
    { text: 'Тост выезжает сразу, задержка игнорируется без `animation-play-state`', explain: '`play-state` ставит анимацию на паузу и с задержкой не связан.' },
  ],
});

export const tweenValue = exercise({
  id: 'anim-tween-value',
  title: 'Значение анимации в момент времени',
  level: 'J',
  starter: `
// tweenValue(from, to, start, duration, now, easing?) -> число
//   Анимация числа из from в to, начавшаяся в момент start (мс) и длящаяся duration мс.
//   Прогресс p = (now - start) / duration, зажатый в [0, 1]; значение = from + (to - from) * easing(p).
//   До начала — from, после конца — ровно to. easing по умолчанию линейный (p => p).
//   duration = 0: до start — from, с момента start — to.
function tweenValue(from, to, start, duration, now, easing) {
  return null;
}
`,
  solution: `
function tweenValue(from, to, start, duration, now, easing = (p) => p) {
  if (now < start) return from;
  if (duration <= 0 || now >= start + duration) return to;
  const p = (now - start) / duration;
  return from + (to - from) * easing(p);
}
`,
  tests: `
it('линейная интерполяция в середине', () => {
  expect(tweenValue(0, 100, 0, 1000, 250)).toBe(25);
  expect(tweenValue(10, 20, 1000, 500, 1250)).toBe(15);
});

it('до начала — from, после конца — ровно to', () => {
  expect(tweenValue(0, 100, 500, 1000, 100)).toBe(0);
  expect(tweenValue(0, 100, 500, 1000, 1500)).toBe(100);
  expect(tweenValue(0, 100, 500, 1000, 99999)).toBe(100);
});

it('применяет easing к прогрессу, а не к значению', () => {
  const easeIn = (p) => p * p;
  expect(tweenValue(0, 100, 0, 1000, 500, easeIn)).toBe(25);
  expect(tweenValue(100, 0, 0, 1000, 500, easeIn)).toBe(75);
});

it('easing с перелётом может вывести значение за to', () => {
  expect(tweenValue(0, 100, 0, 1000, 500, () => 1.2)).toBeCloseTo(120);
});

it('нулевая длительность', () => {
  expect(tweenValue(0, 1, 100, 0, 99)).toBe(0);
  expect(tweenValue(0, 1, 100, 0, 100)).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Любая анимация — функция от времени. Браузер, GSAP и Motion на каждом кадре делают одно и то же: время → прогресс → easing → значение.' },
      { title: 'Края', text: 'До старта и после конца прогресс не считаем: так мы не делим на ноль при `duration = 0` и гарантируем точное конечное значение (без `99.99999`).', code: `if (now < start) return from;\nif (duration <= 0 || now >= start + duration) return to;` },
      { title: 'Easing — к прогрессу', text: 'Easing получает долю времени `p` и возвращает долю пути. Её и подставляем в `lerp`; поэтому одна функция подходит для любых `from`/`to`.', code: `const p = (now - start) / duration;\nreturn from + (to - from) * easing(p);` },
    ],
    mistakes: [
      'Применить easing к самому значению (`easing(from + …)`): результат зависит от единиц и ломается при `from > to`.',
      'Зажать результат в `[from, to]`: перелёт (`back-out`) — законная часть анимации.',
    ],
  },
  hints: ['Сначала обработайте «до начала» и «после конца».', 'Значение по умолчанию для параметра: `easing = (p) => p`.'],
});

export const stepsEasing = exercise({
  id: 'anim-steps-easing',
  title: 'steps(): пошаговая функция',
  level: 'J',
  starter: `
// steps(n, position = 'end') -> функция p => выход, как CSS steps(n, position).
//   position: 'end' | 'jump-end' (синонимы), 'start' | 'jump-start', 'jump-both', 'jump-none'.
//   Число скачков jumps: n для start/end, n + 1 для jump-both, n - 1 для jump-none.
//   Шаг = floor(p * n); для start и jump-both — на 1 больше. Шаг зажать в [0, jumps] (для p в [0, 1]).
//   Выход = шаг / jumps.
//   n — целое ≥ 1, для jump-none ≥ 2; иначе RangeError.
function steps(n, position = 'end') {
  return (p) => p;
}
`,
  solution: `
function steps(n, position = 'end') {
  const startLike = position === 'start' || position === 'jump-start' || position === 'jump-both';
  const jumps = position === 'jump-both' ? n + 1 : position === 'jump-none' ? n - 1 : n;
  if (!Number.isInteger(n) || n < 1 || jumps < 1) throw new RangeError('steps: неверное число шагов');
  return (p) => {
    let step = Math.floor(p * n);
    if (startLike) step += 1;
    if (p >= 0 && step < 0) step = 0;
    if (p <= 1 && step > jumps) step = jumps;
    return step / jumps;
  };
}
`,
  tests: `
it('end: ступени 0, 1/4, 2/4, 3/4 и 1 только в самом конце', () => {
  const f = steps(4);
  expect([0, 0.2, 0.25, 0.6, 0.99, 1].map(f)).toEqual([0, 0, 0.25, 0.5, 0.75, 1]);
});

it('start: прыжок сразу в начале', () => {
  const f = steps(4, 'start');
  expect([0, 0.2, 0.5, 0.99, 1].map(f)).toEqual([0.25, 0.25, 0.75, 1, 1]);
  expect(steps(4, 'jump-start')(0)).toBe(0.25);
});

it('jump-none: первый и последний кадр держатся по 1/n времени', () => {
  const f = steps(5, 'jump-none');
  expect([0, 0.19, 0.2, 0.5, 0.8, 1].map(f)).toEqual([0, 0, 0.25, 0.5, 1, 1]);
});

it('jump-both: n + 1 скачков, ни 0, ни 1 не держатся', () => {
  const f = steps(3, 'jump-both');
  expect([0, 0.4, 0.99, 1].map(f)).toEqual([0.25, 0.5, 0.75, 1]);
});

it('спрайт-анимация: steps(8) на 8 кадрах', () => {
  const f = steps(8);
  const frames = Array.from({ length: 8 }, (_, i) => Math.round(f((i + 0.5) / 8) * 8));
  expect(frames).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
});

it('неверные n', () => {
  expect(() => steps(0)).toThrow(RangeError);
  expect(() => steps(1, 'jump-none')).toThrow(RangeError);
  expect(() => steps(2.5)).toThrow(RangeError);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`steps()` даёт дискретное движение: спрайты, тикающие часы, «печатная машинка». Варианты отличаются тем, держится ли первый и последний кадр.' },
      { title: 'Сколько скачков', text: 'Выход делится на `jumps`, а не на `n`: у `jump-none` первая и последняя ступень — это 0 и 1, поэтому промежутков на один меньше.', code: `const jumps = position === 'jump-both' ? n + 1 : position === 'jump-none' ? n - 1 : n;` },
      { title: 'Номер ступени', text: '`floor(p * n)` — какой интервал времени идёт. Для `start` и `jump-both` скачок происходит в начале интервала, отсюда `+ 1`.', code: `let step = Math.floor(p * n);\nif (startLike) step += 1;` },
      { title: 'Зажать', text: 'В `p = 1` у `start` получается `n + 1` — зажимаем до `jumps`. Это правило из спецификации CSS Easing.', code: `if (p <= 1 && step > jumps) step = jumps;` },
    ],
    mistakes: [
      'Делить на `n` у `jump-none` и `jump-both`: выход не дойдёт до 1 или перескочит её.',
      'Использовать `Math.round` вместо `floor`: ступени сместятся на полшага.',
    ],
  },
  hints: ['Посчитайте `jumps` до возврата функции.', 'В `p = 1` для `start` ступень выходит за предел — зажмите её.'],
});

export const cubicBezier = exercise({
  id: 'anim-cubic-bezier',
  title: 'cubic-bezier: как браузер считает кривую',
  level: 'M',
  starter: `
// cubicBezier(x1, y1, x2, y2) -> функция x => y, как CSS cubic-bezier().
//   Кривая Безье с P0 = (0, 0), P1 = (x1, y1), P2 = (x2, y2), P3 = (1, 1), параметр t ∈ [0, 1]:
//     B(t) = 3(1-t)²t·P1 + 3(1-t)t²·P2 + t³   (отдельно для x и для y)
//   Вход x — доля ВРЕМЕНИ, а не t: нужно найти t, при котором Bx(t) = x, и вернуть By(t).
//   x ≤ 0 -> 0, x ≥ 1 -> 1. Точность — не хуже 1e-4.
//   Ньютон быстр, но на пологих участках (производная ≈ 0) расходится — нужен запасной путь.
function cubicBezier(x1, y1, x2, y2) {
  return (x) => x;
}
`,
  solution: `
function cubicBezier(x1, y1, x2, y2) {
  const coord = (t, a, b) => 3 * (1 - t) * (1 - t) * t * a + 3 * (1 - t) * t * t * b + t * t * t;
  const slope = (t, a, b) => 3 * (1 - t) * (1 - t) * a + 6 * (1 - t) * t * (b - a) + 3 * t * t * (1 - b);
  const solveT = (x) => {
    let t = x;
    for (let i = 0; i < 8; i++) {
      const err = coord(t, x1, x2) - x;
      if (Math.abs(err) < 1e-7) return t;
      const d = slope(t, x1, x2);
      if (Math.abs(d) < 1e-6) break;
      t -= err / d;
    }
    let lo = 0, hi = 1;
    t = x;
    for (let i = 0; i < 50; i++) {
      const v = coord(t, x1, x2);
      if (Math.abs(v - x) < 1e-7) break;
      if (v < x) lo = t; else hi = t;
      t = (lo + hi) / 2;
    }
    return t;
  };
  return (x) => (x <= 0 ? 0 : x >= 1 ? 1 : coord(solveT(x), y1, y2));
}
`,
  tests: `
it('linear (0, 0, 1, 1) — тождество', () => {
  const f = cubicBezier(0, 0, 1, 1);
  for (const x of [0.1, 0.37, 0.5, 0.9]) expect(f(x)).toBeCloseTo(x, 4);
});

it('ease совпадает со значениями браузера', () => {
  const ease = cubicBezier(0.25, 0.1, 0.25, 1);
  expect(ease(0.25)).toBeCloseTo(0.4085, 3);
  expect(ease(0.5)).toBeCloseTo(0.8024, 3);
  expect(ease(0.75)).toBeCloseTo(0.9604, 3);
});

it('вход — доля времени: для ease-in y(0.5) ≠ By(0.5)', () => {
  const easeIn = cubicBezier(0.42, 0, 1, 1);
  expect(easeIn(0.5)).toBeCloseTo(0.3153, 3);
});

it('ease-in-out симметричен', () => {
  const f = cubicBezier(0.42, 0, 0.58, 1);
  expect(f(0.5)).toBeCloseTo(0.5, 4);
  expect(f(0.2) + f(0.8)).toBeCloseTo(1, 4);
});

it('y вне [0, 1] — перелёт и откат', () => {
  const back = cubicBezier(0.34, 1.56, 0.64, 1);
  expect(back(0.5)).toBeGreaterThan(1);
  const anticipate = cubicBezier(0.68, -0.6, 0.32, 1.6);
  expect(anticipate(0.1)).toBeLessThan(0);
});

it('края зажаты', () => {
  const f = cubicBezier(0.34, 1.56, 0.64, 1);
  expect(f(0)).toBe(0);
  expect(f(1)).toBe(1);
  expect(f(-0.5)).toBe(0);
  expect(f(1.5)).toBe(1);
});

it('пологий участок, где Ньютон расходится', () => {
  const f = cubicBezier(1, 0, 0, 1);
  expect(f(0.5)).toBeCloseTo(0.5, 3);
  let prev = -1;
  for (let i = 1; i < 100; i++) {
    const v = f(i / 100);
    expect(v).toBeGreaterThanOrEqual(prev);
    prev = v;
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Кривая задана параметрически: и время, и значение зависят от `t`. Браузер получает долю времени `x`, поэтому сначала решает уравнение `Bx(t) = x`, а потом подставляет `t` в `By`. Это и есть разница между «таблицей точек кривой» и easing-функцией.' },
      { title: 'Многочлен', text: 'С `P0 = 0` и `P3 = 1` формула Безье упрощается до трёх слагаемых; одна и та же функция считает x и y.', code: `const coord = (t, a, b) => 3*(1-t)*(1-t)*t*a + 3*(1-t)*t*t*b + t*t*t;` },
      { title: 'Ньютон', text: 'Начинаем с `t = x` (для почти линейной кривой это уже ответ) и шагаем `t -= f(t) / f\'(t)`. Квадратичная сходимость: обычно 2–4 шага.', code: `const err = coord(t, x1, x2) - x;\nt -= err / slope(t, x1, x2);` },
      { title: 'Запасной путь', text: 'Если производная близка к нулю (кривая `(1, 0, 0, 1)` в середине), Ньютон улетает. Так как `x1, x2 ∈ [0, 1]`, `Bx(t)` монотонна — бисекция на `[0, 1]` всегда сходится. Так же устроены WebKit и библиотека bezier-easing.' },
    ],
    mistakes: [
      'Вернуть `By(x)` без поиска `t`: кривая «почти работает» для `ease`, но ошибается до 0.1.',
      'Только Ньютон без проверки производной: на пологих кривых — `NaN` или значения вне диапазона.',
      'Зажимать `y` в `[0, 1]`: ломает `back-out` и другие кривые с перелётом.',
    ],
  },
  hints: [
    'Сначала напишите `coord(t, a, b)` и проверьте, что `coord(1, …) = 1`.',
    'Производная по t: `3(1-t)²·a + 6(1-t)t·(b-a) + 3t²·(1-b)`.',
    'Бисекция: если `Bx(mid) < x`, искомое t правее.',
  ],
});

export const keyframeAt = exercise({
  id: 'anim-keyframe-at',
  title: 'Значение по ключевым кадрам',
  level: 'M',
  starter: `
// keyframeAt(keyframes, p) -> число, как @keyframes / element.animate().
//   keyframes: [{ value, offset?, easing? }] — offset ∈ [0, 1], по возрастанию.
//   Пропущенные offset: у первого 0, у последнего 1, остальные — равномерно между ближайшими известными
//   ([{0}, {?}, {?}, {0.9}] -> 0, 0.3, 0.6, 0.9).
//   easing кадра (функция) действует на отрезке ОТ этого кадра до следующего, на локальный прогресс отрезка;
//   по умолчанию линейный.
//   p < 0 или p > 1 (перелёт общей кривой) — линейно продолжить первый или последний отрезок.
//   Массив keyframes не менять.
function keyframeAt(keyframes, p) {
  return null;
}
`,
  solution: `
function keyframeAt(keyframes, p) {
  const offs = keyframes.map((k) => k.offset);
  const n = offs.length;
  if (offs[0] === undefined) offs[0] = 0;
  if (n > 1 && offs[n - 1] === undefined) offs[n - 1] = 1;
  let known = 0;
  for (let i = 1; i < n; i++) {
    if (offs[i] === undefined) continue;
    const gap = i - known;
    for (let j = known + 1; j < i; j++) offs[j] = offs[known] + ((offs[i] - offs[known]) * (j - known)) / gap;
    known = i;
  }
  if (n === 1) return keyframes[0].value;
  const lerp = (i, local) => keyframes[i].value + (keyframes[i + 1].value - keyframes[i].value) * local;
  const localOf = (i) => {
    const span = offs[i + 1] - offs[i];
    return span === 0 ? 1 : (p - offs[i]) / span;
  };
  if (p < 0) return lerp(0, localOf(0));
  if (p > 1) return lerp(n - 2, localOf(n - 2));
  let i = 0;
  while (i < n - 2 && p >= offs[i + 1]) i++;
  const ease = keyframes[i].easing || ((x) => x);
  return lerp(i, ease(localOf(i)));
}
`,
  tests: `
it('два кадра — обычная интерполяция', () => {
  const kf = [{ value: 0 }, { value: 100 }];
  expect(keyframeAt(kf, 0)).toBe(0);
  expect(keyframeAt(kf, 0.3)).toBeCloseTo(30);
  expect(keyframeAt(kf, 1)).toBe(100);
});

it('явные offset: «подпрыгнуть и вернуться»', () => {
  const kf = [{ value: 0, offset: 0 }, { value: -20, offset: 0.4 }, { value: 0, offset: 1 }];
  expect(keyframeAt(kf, 0.2)).toBeCloseTo(-10);
  expect(keyframeAt(kf, 0.4)).toBeCloseTo(-20);
  expect(keyframeAt(kf, 0.7)).toBeCloseTo(-10);
});

it('пропущенные offset распределяются равномерно между известными', () => {
  const kf = [{ value: 0 }, { value: 10 }, { value: 20 }, { value: 30, offset: 0.9 }, { value: 40 }];
  // offsets: 0, 0.3, 0.6, 0.9, 1
  expect(keyframeAt(kf, 0.3)).toBeCloseTo(10);
  expect(keyframeAt(kf, 0.45)).toBeCloseTo(15);
  expect(keyframeAt(kf, 0.95)).toBeCloseTo(35);
});

it('easing кадра действует только на его отрезке', () => {
  const easeIn = (x) => x * x;
  const kf = [{ value: 0, easing: easeIn }, { value: 100 }, { value: 200 }];
  expect(keyframeAt(kf, 0.25)).toBeCloseTo(25);   // локально 0.5 -> 0.25 -> 25
  expect(keyframeAt(kf, 0.75)).toBeCloseTo(150);  // второй отрезок линейный
});

it('перелёт: линейное продолжение крайних отрезков', () => {
  const kf = [{ value: 0 }, { value: 50, offset: 0.5 }, { value: 200 }];
  expect(keyframeAt(kf, 1.1)).toBeCloseTo(230);
  expect(keyframeAt(kf, -0.1)).toBeCloseTo(-10);
});

it('один кадр и неизменность входа', () => {
  expect(keyframeAt([{ value: 7 }], 0.5)).toBe(7);
  const kf = [{ value: 0 }, { value: 1 }, { value: 2 }];
  keyframeAt(kf, 0.5);
  expect(kf.every((k) => !('offset' in k))).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`@keyframes` и `element.animate([...])` — это кусочная функция: несколько отрезков, у каждого свой easing. Так устроены и таймлайны GSAP, и `keyframes` в Motion.' },
      { title: 'Расставить offset', text: 'Сначала фиксируем края (0 и 1), потом заполняем пропуски между соседними известными offset. Работаем с копией — вход не меняем.', code: `for (let j = known + 1; j < i; j++)\n  offs[j] = offs[known] + (offs[i] - offs[known]) * (j - known) / gap;` },
      { title: 'Найти отрезок', text: 'Отрезок `i` — от кадра `i` до `i + 1`. Локальный прогресс — доля внутри отрезка; easing кадра `i` применяется к нему.', code: `const ease = keyframes[i].easing || ((x) => x);\nreturn lerp(i, ease(localOf(i)));` },
      { title: 'Перелёт', text: 'Если общая кривая (`back-out`) дала `p > 1`, кадров дальше нет — продолжаем последний отрезок по прямой. Иначе перелёт «упрётся в стену».' },
    ],
    mistakes: [
      'Применять easing кадра ко всему прогрессу, а не к локальному: отрезки начнут «прыгать» на стыках.',
      'Писать вычисленные offset в исходные объекты: повторный вызов с другими данными увидит мусор.',
      'Распределять пропуски равномерно на всём [0, 1], игнорируя известные offset посередине.',
    ],
  },
  hints: [
    'Сделайте массив `offs` из `keyframes.map(k => k.offset)` и заполните пропуски.',
    'Локальный прогресс: `(p - offs[i]) / (offs[i + 1] - offs[i])`.',
  ],
});

export const createTweener = exercise({
  id: 'anim-create-tweener',
  title: '🔧 Мини-движок твинов',
  level: 'S',
  starter: `
// createTweener() -> { to, tick, activeCount } — мини-GSAP с ручными часами.
//   tick(now) — сдвинуть время (мс) и обновить все активные твины. Начальное время — 0.
//   to(target, props, { duration, delay = 0, ease = p => p, onComplete }) -> { kill() }
//     Твин стартует в (текущее время + delay). Начальные значения читаются из target в момент СТАРТА
//     (первый tick, где now ≥ start), а не при вызове to.
//     На каждом tick: p = (now - start) / duration, зажатый в [0, 1]; target[key] = from + (to - from) * ease(p).
//     При p = 1 — ровно конечные значения, onComplete один раз, твин удаляется. duration = 0 — сразу конец.
//     Перезапись: новый твин на то же свойство того же target отбирает его у старых твинов (остальные свойства
//     старых продолжают); твин без свойств удаляется без onComplete.
//     kill() — остановить без onComplete.
//     Твины, созданные внутри onComplete, стартуют от текущего времени.
//   activeCount() — число активных твинов.
function createTweener() {
  return { to() { return { kill() {} }; }, tick() {}, activeCount: () => 0 };
}
`,
  solution: `
function createTweener() {
  let time = 0;
  let tweens = [];

  function to(target, props, { duration, delay = 0, ease = (p) => p, onComplete } = {}) {
    const keys = Object.keys(props);
    for (const other of tweens) {
      if (other.target !== target) continue;
      other.keys = other.keys.filter((k) => !keys.includes(k));
    }
    tweens = tweens.filter((t) => t.keys.length > 0);
    const tween = { target, props, keys, start: time + delay, duration, ease, onComplete, from: null };
    tweens.push(tween);
    return { kill: () => { tweens = tweens.filter((t) => t !== tween); } };
  }

  function tick(now) {
    time = now;
    for (const t of [...tweens]) {
      if (!tweens.includes(t) || now < t.start) continue;
      if (!t.from) t.from = Object.fromEntries(t.keys.map((k) => [k, t.target[k]]));
      const p = t.duration > 0 ? Math.min(1, (now - t.start) / t.duration) : 1;
      for (const k of t.keys) {
        t.target[k] = p === 1 ? t.props[k] : t.from[k] + (t.props[k] - t.from[k]) * t.ease(p);
      }
      if (p === 1) {
        tweens = tweens.filter((x) => x !== t);
        t.onComplete?.();
      }
    }
  }

  return { to, tick, activeCount: () => tweens.length };
}
`,
  tests: `
it('двигает свойство по времени', () => {
  const tw = createTweener();
  const box = { x: 0 };
  tw.to(box, { x: 100 }, { duration: 1000 });
  tw.tick(250);
  expect(box.x).toBe(25);
  tw.tick(1000);
  expect(box.x).toBe(100);
  expect(tw.activeCount()).toBe(0);
});

it('применяет ease и ровно ставит конечное значение', () => {
  const tw = createTweener();
  const box = { x: 0 };
  tw.to(box, { x: 10 }, { duration: 100, ease: (p) => p * p });
  tw.tick(50);
  expect(box.x).toBeCloseTo(2.5);
  tw.tick(5000);
  expect(box.x).toBe(10);
});

it('delay: стартовое значение читается при старте, а не при вызове to', () => {
  const tw = createTweener();
  const box = { x: 0 };
  tw.to(box, { x: 100 }, { duration: 100, delay: 500 });
  tw.tick(200);
  expect(box.x).toBe(0);
  box.x = 50;
  tw.tick(550);
  expect(box.x).toBe(75);
});

it('onComplete — один раз', () => {
  const tw = createTweener();
  const done = vi.fn();
  tw.to({ a: 0 }, { a: 1 }, { duration: 100, onComplete: done });
  tw.tick(100);
  tw.tick(200);
  expect(done).toHaveBeenCalledTimes(1);
});

it('перезапись свойства: старый твин отдаёт x, но продолжает y', () => {
  const tw = createTweener();
  const box = { x: 0, y: 0 };
  const oldDone = vi.fn();
  tw.to(box, { x: 100, y: 100 }, { duration: 1000, onComplete: oldDone });
  tw.tick(500);
  tw.to(box, { x: 0 }, { duration: 500 });
  tw.tick(750);
  expect(box.x).toBeCloseTo(25);
  expect(box.y).toBeCloseTo(75);
  tw.tick(1000);
  expect(box).toEqual({ x: 0, y: 100 });
  expect(oldDone).toHaveBeenCalledTimes(1);
});

it('твин, у которого отобрали все свойства, удаляется без onComplete', () => {
  const tw = createTweener();
  const box = { x: 0 };
  const done = vi.fn();
  tw.to(box, { x: 100 }, { duration: 1000, onComplete: done });
  tw.to(box, { x: 5 }, { duration: 100 });
  expect(tw.activeCount()).toBe(1);
  tw.tick(2000);
  expect(box.x).toBe(5);
  expect(done).not.toHaveBeenCalled();
});

it('разные объекты не мешают друг другу', () => {
  const tw = createTweener();
  const a = { x: 0 }, b = { x: 0 };
  tw.to(a, { x: 10 }, { duration: 100 });
  tw.to(b, { x: 20 }, { duration: 100 });
  tw.tick(50);
  expect([a.x, b.x]).toEqual([5, 10]);
});

it('kill останавливает без onComplete', () => {
  const tw = createTweener();
  const box = { x: 0 };
  const done = vi.fn();
  const h = tw.to(box, { x: 100 }, { duration: 100, onComplete: done });
  tw.tick(50);
  h.kill();
  tw.tick(100);
  expect(box.x).toBe(50);
  expect(done).not.toHaveBeenCalled();
  expect(tw.activeCount()).toBe(0);
});

it('duration 0 и цепочка из onComplete', () => {
  const tw = createTweener();
  const box = { x: 0 };
  tw.to(box, { x: 10 }, { duration: 0, onComplete: () => tw.to(box, { x: 20 }, { duration: 100 }) });
  tw.tick(1000);
  expect(box.x).toBe(10);
  tw.tick(1050);
  expect(box.x).toBe(15);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'GSAP, Motion и anime.js в основе одинаковы: список твинов и один цикл на `requestAnimationFrame`, который на каждом кадре пересчитывает значения. Часы здесь ручные (`tick(now)`), чтобы тесты были детерминированы; в браузере `tick` вызывал бы rAF.' },
      { title: 'Ленивые начальные значения', text: 'Стартовые значения читаем при первом тике после `start`. Так `delay` и цепочки работают от того места, где объект окажется к моменту старта, а не к моменту вызова.', code: `if (!t.from) t.from = Object.fromEntries(t.keys.map((k) => [k, t.target[k]]));` },
      { title: 'Перезапись', text: 'Два твина на одно свойство дерутся каждый кадр — объект дёргается. Новый твин забирает свои ключи у старых; твин без ключей удаляем. В GSAP это `overwrite: "auto"`.', code: `other.keys = other.keys.filter((k) => !keys.includes(k));` },
      { title: 'Завершение и цепочки', text: 'На `p = 1` ставим точные значения, удаляем твин и только потом вызываем `onComplete`. Итерация по копии массива: колбэк может добавить твин, и это не сломает цикл.', code: `tweens = tweens.filter((x) => x !== t);\nt.onComplete?.();` },
    ],
    mistakes: [
      'Читать `from` в `to()`: твин с задержкой прыгнет к устаревшему значению.',
      'Не обрабатывать перезапись: при быстрых hover туда-обратно два твина тянут свойство в разные стороны.',
      'Мутировать массив твинов во время `for…of` по нему же: пропуск или двойное обновление.',
      'Вызывать `onComplete` до удаления: цепочка, добавленная в колбэке, может быть сразу перезаписана.',
    ],
  },
  hints: [
    'Храните у твина `keys`, `start`, `from` (сначала `null`).',
    'Перезапись — фильтр ключей у твинов с тем же `target`.',
    'Итерируйте по `[...tweens]` и проверяйте, что твин ещё в списке.',
  ],
});

export const transitionDemo = playground({
  id: 'anim-transition-demo',
  env: 'react',
  title: 'transition, @keyframes и @starting-style вживую',
  code: `
import { useState } from 'react';

const css = \`
.row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-bottom: 14px; font: 14px system-ui; }
.track { position: relative; height: 44px; border-radius: 22px; background: #ececf3; margin-bottom: 14px; }
.ball { position: absolute; top: 6px; left: 6px; width: 32px; height: 32px; border-radius: 50%; background: #5b5bf6;
  transition: transform 1.2s cubic-bezier(0.34, 1.56, 0.64, 1), background-color 1.2s; }
.ball.on { transform: translateX(240px); background-color: #1f9d55; }
@keyframes pop { from { transform: scale(0.3); opacity: 0.2; } to { transform: scale(1.4); opacity: 1; } }
.box { width: 56px; height: 56px; border-radius: 12px; background: #8a3fd1; transform: scale(1); opacity: 1;
  animation: pop 800ms ease-out 600ms; }
.toast { padding: 10px 14px; border-radius: 10px; background: #1b1b25; color: #fff; font: 14px system-ui;
  transition: opacity 400ms, transform 400ms; opacity: 1; transform: translateY(0); }
@starting-style { .toast { opacity: 0; transform: translateY(16px); } }
button, select { font: 14px system-ui; }
\`;

export default function App() {
  const [on, setOn] = useState(false);
  const [fill, setFill] = useState('none');
  const [run, setRun] = useState(0);
  const [toasts, setToasts] = useState([]);
  return (
    <>
      <style>{css}</style>
      <div className="row">
        <button onClick={() => setOn((v) => !v)}>Переключить</button>
        <span>Нажми дважды быстро: переход развернётся с текущего места, а не с края.</span>
      </div>
      <div className="track"><div className={on ? 'ball on' : 'ball'} /></div>

      <div className="row">
        <label>fill-mode&nbsp;
          <select value={fill} onChange={(e) => setFill(e.target.value)}>
            {['none', 'forwards', 'backwards', 'both'].map((v) => <option key={v}>{v}</option>)}
          </select>
        </label>
        <button onClick={() => setRun((n) => n + 1)}>Перезапустить</button>
        <span>задержка 600 мс, затем scale 0.3 → 1.4</span>
      </div>
      <div className="row" style={{ height: 90 }}>
        <div key={run} className="box" style={{ animationFillMode: fill }} />
      </div>

      <div className="row">
        <button onClick={() => setToasts((t) => [...t.slice(-2), Date.now()])}>Показать тост</button>
        <span>@starting-style: стиль «до первого кадра» — появление без JS-таймеров.</span>
      </div>
      <div style={{ display: 'grid', gap: 6, justifyItems: 'start' }}>
        {toasts.map((id) => <div key={id} className="toast">Сохранено</div>)}
      </div>
    </>
  );
}
`,
});
