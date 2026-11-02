import { exercise, playground, quiz } from '../../src/data/types';

export const fpsQuiz = quiz({
  id: 'math-lerp-fps-quiz',
  level: 'M',
  question:
    'Камера в каждом кадре делает `x = lerp(x, target, 0.1)`. На 60 Гц она догоняет цель за приятные полсекунды. Что произойдёт на мониторе 144 Гц?',
  code: `function frame() {
  camera.x = camera.x + (target - camera.x) * 0.1;
  requestAnimationFrame(frame);
}`,
  options: [
    {
      text: 'Камера догонит цель примерно в 2.4 раза быстрее: коэффициент применяется за кадр, а кадров в секунду стало больше',
      correct: true,
      explain:
        'Каждый кадр съедает 10% оставшегося расстояния. После n кадров остаётся `0.9ⁿ` от начального. За секунду на 60 Гц это `0.9⁶⁰ ≈ 0.0018`, на 144 Гц — `0.9¹⁴⁴ ≈ 0.00000026`. Скорость сглаживания оказалась привязана к частоте кадров. Лечится формулой `1 − e^(−λ·dt)`: она зависит от реального времени кадра.',
    },
    { text: 'Ничего: `0.1` — это доля пути, а доля не зависит от числа кадров', explain: 'Доля применяется на каждом кадре, а не за секунду. Больше кадров — больше применений, значит быстрее сходимость.' },
    { text: 'Камера будет двигаться плавнее, но с той же скоростью', explain: 'Плавность вырастет, но скорость нет: за ту же секунду пройдёт гораздо больше долей пути.' },
    { text: 'Камера перелетит цель, потому что кадры идут чаще', explain: '`lerp` с коэффициентом в (0, 1) не перелетает: он всегда остаётся между текущей точкой и целью. Проблема не в перелёте, а в скорости.' },
  ],
});

export const lerpAngleQuiz = quiz({
  id: 'math-lerp-angle-quiz',
  level: 'J',
  question: 'Стрелка стоит на 350°, нужно плавно довести её до 10°. Что даст обычный `lerp(350, 10, 0.5)` и что правильно?',
  options: [
    {
      text: 'Даст 180° — стрелка окажется на противоположной стороне. Правильно интерполировать разницу, приведённую к кратчайшей: 350° + 20° · 0.5 = 360° ≡ 0°',
      correct: true,
      explain:
        'Обычный `lerp` идёт по прямой числовой оси: от 350 к 10 — это путь в −340°, середина которого 180°. Но на круге между 350° и 10° всего 20°. Нужно сначала найти кратчайшую разницу (`angleDelta` из [37/02](/learn/37-math/02-trig-polar)), и только её умножать на `t`.',
    },
    { text: 'Даст 0°, потому что `lerp` сам понимает круг', explain: '`lerp` — это `a + (b − a) · t`, он ничего не знает про периодичность. (350 + 10) / 2 = 180.' },
    { text: 'Даст 360°, и это то же самое, что 0°', explain: '360 получилось бы, если складывать 350 и 10. Но середина интервала — это `(350 + 10) / 2`, то есть 180.' },
    { text: 'Достаточно прибавить 360 к меньшему углу: `lerp(370, 350, t)`', explain: 'Здесь вы случайно описали разворот в другую сторону. Универсально это не работает: для 10° → 200° прибавлять 360 не нужно. Надёжный способ — нормализованная разница.' },
  ],
});

export const remap = exercise({
  id: 'math-remap',
  title: 'remap: из одного диапазона в другой',
  level: 'J',
  starter: `
// remap(value, inMin, inMax, outMin, outMax, clamped = false) -> число
//   Переносит value из диапазона [inMin, inMax] в [outMin, outMax] линейно.
//   remap(5, 0, 10, 0, 100) = 50;  remap(0.5, 0, 1, 10, 20) = 15.
//   Диапазоны могут быть «перевёрнутыми»: remap(2, 0, 4, 1, 0) = 0.5.
//   clamped = true — результат не выходит за пределы выходного диапазона (в любом порядке его концов).
//   Если inMin === inMax — вернуть outMin (деление на ноль недопустимо).
function remap(value, inMin, inMax, outMin, outMax, clamped = false) {
  return value;
}
`,
  solution: `
function remap(value, inMin, inMax, outMin, outMax, clamped = false) {
  if (inMin === inMax) return outMin;
  const t = (value - inMin) / (inMax - inMin);
  const r = outMin + (outMax - outMin) * t;
  if (!clamped) return r;
  const lo = Math.min(outMin, outMax);
  const hi = Math.max(outMin, outMax);
  return Math.min(hi, Math.max(lo, r));
}
`,
  tests: `
it('линейный перенос', () => {
  expect(remap(5, 0, 10, 0, 100)).toBeCloseTo(50);
  expect(remap(0.5, 0, 1, 10, 20)).toBeCloseTo(15);
  expect(remap(-1, -2, 0, 0, 8)).toBeCloseTo(4);
});

it('перевёрнутые диапазоны', () => {
  expect(remap(2, 0, 4, 1, 0)).toBeCloseTo(0.5);
  expect(remap(1, 4, 0, 0, 100)).toBeCloseTo(75);
});

it('без clamp значения выходят за диапазон (экстраполяция)', () => {
  expect(remap(15, 0, 10, 0, 100)).toBeCloseTo(150);
  expect(remap(-5, 0, 10, 0, 100)).toBeCloseTo(-50);
});

it('с clamp результат остаётся в выходном диапазоне', () => {
  expect(remap(15, 0, 10, 0, 100, true)).toBeCloseTo(100);
  expect(remap(-5, 0, 10, 0, 100, true)).toBeCloseTo(0);
  expect(remap(15, 0, 10, 100, 0, true)).toBeCloseTo(0);
  expect(remap(-5, 0, 10, 100, 0, true)).toBeCloseTo(100);
  expect(remap(5, 0, 10, 0, 100, true)).toBeCloseTo(50);
});

it('вырожденный входной диапазон', () => {
  expect(remap(3, 2, 2, 7, 9)).toBe(7);
  expect(Number.isFinite(remap(2, 2, 2, 0, 1, true))).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Скролл в прозрачность, громкость в пиксели, температура в цвет — везде нужен перенос значения из «входной шкалы» в «выходную». `remap` — композиция двух более простых шагов: `inverseLerp` и `lerp`.' },
      { title: 'Где мы внутри входного диапазона', text: '`t` — доля пути: 0 на `inMin`, 1 на `inMax`. Это `inverseLerp`. Значение вне диапазона даёт `t` вне [0, 1] — и это нормально.', code: `const t = (value - inMin) / (inMax - inMin);` },
      { title: 'Тот же путь в выходных единицах', text: 'Это обычный `lerp`: начало плюс доля от размаха. Перевёрнутые диапазоны работают сами, потому что `outMax - outMin` отрицательно.', code: `const r = outMin + (outMax - outMin) * t;` },
      { title: 'Ограничение', text: 'Зажимать нужно по выходному диапазону, а концы могут идти в обратном порядке — поэтому берём `min` и `max` из пары.', code: `Math.min(hi, Math.max(lo, r))` },
    ],
    mistakes: [
      'Зажимать `value` по `[inMin, inMax]`, не учитывая, что вход тоже может быть перевёрнут: сравнение `value > inMax` тогда ломается. Зажимать удобнее готовый результат.',
      'Забыть вырожденный диапазон: при `inMin === inMax` будет деление на ноль и `NaN` (или `Infinity`) в анимации.',
      'Всегда зажимать «на всякий случай»: иногда экстраполяция нужна (резиновый скролл, параллакс за краем).',
    ],
  },
  hints: ['Сначала найдите долю пути `t` во входном диапазоне.', 'Потом `outMin + (outMax − outMin) · t`.', 'Для clamp возьмите меньший и больший из outMin/outMax.'],
});

export const smoothstep = exercise({
  id: 'math-smoothstep',
  title: 'smoothstep',
  level: 'J',
  starter: `
// smoothstep(edge0, edge1, x) -> число от 0 до 1.
//   x <= edge0 -> 0;  x >= edge1 -> 1;  между ними — сглаженная «ступенька» 3t² − 2t³,
//   где t = (x − edge0) / (edge1 − edge0). В середине (t = 0.5) значение 0.5.
//   Если edge0 === edge1 — это обычная «ступенька»: x < edge0 -> 0, иначе 1.
function smoothstep(edge0, edge1, x) {
  return x;
}
`,
  solution: `
function smoothstep(edge0, edge1, x) {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}
`,
  tests: `
it('за краями — 0 и 1', () => {
  expect(smoothstep(0, 1, -5)).toBe(0);
  expect(smoothstep(0, 1, 0)).toBe(0);
  expect(smoothstep(0, 1, 1)).toBe(1);
  expect(smoothstep(0, 1, 7)).toBe(1);
});

it('середина — 0.5, значения внутри — по формуле', () => {
  expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
  expect(smoothstep(0, 1, 0.25)).toBeCloseTo(3 * 0.0625 - 2 * 0.015625);
  expect(smoothstep(10, 20, 15)).toBeCloseTo(0.5);
});

it('у краёв растёт медленнее линейной (нулевая производная)', () => {
  expect(smoothstep(0, 1, 0.1)).toBeLessThan(0.1);
  expect(smoothstep(0, 1, 0.9)).toBeGreaterThan(0.9);
});

it('монотонно не убывает', () => {
  let prev = -1;
  for (let i = 0; i <= 100; i++) {
    const v = smoothstep(2, 4, 1.5 + i * 0.03);
    expect(v).toBeGreaterThanOrEqual(prev);
    prev = v;
  }
});

it('вырожденные края — резкая ступенька', () => {
  expect(smoothstep(3, 3, 2)).toBe(0);
  expect(smoothstep(3, 3, 3)).toBe(1);
  expect(smoothstep(3, 3, 4)).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Нужна «ступенька» без излома: свет плавно гаснет у края, маска появляется без полосы, значение переключается мягко. Линейный `clamp` даёт излом в обоих концах — глаз его замечает.' },
      { title: 'Доля пути, зажатая в [0, 1]', text: 'Это `inverseLerp` с `clamp`: за краями доля равна 0 или 1, и дальше формула не нужна.', code: `const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));` },
      { title: 'Кубическая кривая', text: '`3t² − 2t³` проходит через (0, 0) и (1, 1), а её производная `6t − 6t²` в обоих концах равна нулю. Значит, скорость плавно нарастает из покоя и плавно гасится.', code: `return t * t * (3 - 2 * t);` },
      { title: 'Вырожденный случай', text: 'Если края совпадают, делить нельзя. Остаётся резкая ступенька.', code: `if (edge0 === edge1) return x < edge0 ? 0 : 1;` },
    ],
    mistakes: [
      'Забыть зажать `t`: за краями кубический полином уходит в большие значения, и «ступенька» превращается в параболу.',
      'Перепутать порядок аргументов: в GLSL это `smoothstep(edge0, edge1, x)`, значение идёт последним.',
      'Считать, что `smoothstep` — это ease-in-out: похоже, но это именно полином третьей степени, без параметров.',
    ],
  },
  hints: ['Сначала `t = clamp((x − edge0) / (edge1 − edge0), 0, 1)`.', 'Результат — `t * t * (3 − 2 * t)`.'],
});

export const lerpAngle = exercise({
  id: 'math-lerp-angle',
  title: 'lerpAngle: интерполяция углов',
  level: 'M',
  starter: `
// lerpAngle(a, b, t) -> угол между a и b (в радианах) по КРАТЧАЙШЕЙ дуге.
//   t = 0 -> a, t = 1 -> b (с точностью до оборота), t = 0.5 — середина короткой дуги.
//   Результат приведён к (−π, π]. t вне [0, 1] — экстраполяция в ту же сторону.
//   Углы a и b могут быть любыми. Кратчайшая разница — как angleDelta из прошлого урока (в начале — ровно π — плюс).
function lerpAngle(a, b, t) {
  return a + (b - a) * t;
}
`,
  solution: `
function wrapAngle(x) {
  const TWO_PI = 2 * Math.PI;
  const r = (((x + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;
  return r === -Math.PI ? Math.PI : r;
}

function lerpAngle(a, b, t) {
  const delta = wrapAngle(b - a);
  return wrapAngle(a + delta * t);
}
`,
  tests: `
const deg = (d) => (d * Math.PI) / 180;
const same = (got, want) => {
  expect(Math.cos(got)).toBeCloseTo(Math.cos(want), 6);
  expect(Math.sin(got)).toBeCloseTo(Math.sin(want), 6);
};

it('обычный случай совпадает с lerp', () => {
  expect(lerpAngle(0.2, 0.6, 0.5)).toBeCloseTo(0.4);
  expect(lerpAngle(-1, 1, 0.25)).toBeCloseTo(-0.5);
});

it('концы: t = 0 и t = 1', () => {
  same(lerpAngle(deg(30), deg(100), 0), deg(30));
  same(lerpAngle(deg(30), deg(100), 1), deg(100));
  same(lerpAngle(deg(170), deg(-170), 1), deg(-170));
});

it('идёт через ±180°, а не через ноль', () => {
  same(lerpAngle(deg(170), deg(-170), 0.5), deg(180));
  same(lerpAngle(deg(-170), deg(170), 0.5), deg(180));
  same(lerpAngle(deg(350), deg(10), 0.5), 0);
  same(lerpAngle(deg(350), deg(10), 0.25), deg(355));
});

it('углы вне диапазона', () => {
  same(lerpAngle(deg(350) + 4 * Math.PI, deg(10) - 2 * Math.PI, 0.5), 0);
  same(lerpAngle(deg(10), deg(370), 0.5), deg(10));
});

it('результат в (−π, π]', () => {
  for (let i = 0; i <= 20; i++) {
    const r = lerpAngle(3, -3, i / 20);
    expect(r).toBeGreaterThan(-Math.PI);
    expect(r).toBeLessThanOrEqual(Math.PI);
  }
});

it('экстраполяция продолжает движение', () => {
  same(lerpAngle(deg(0), deg(90), 2), deg(180));
  same(lerpAngle(deg(0), deg(90), -1), deg(-90));
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Плавный разворот спрайта, стрелки, камеры. Прямой `lerp(a, b, t)` идёт по числовой прямой, и от 350° к 10° провернёт стрелку на 340° вместо 20°.' },
      { title: 'Кратчайшая разница', text: 'Интерполировать нужно не сами углы, а **разницу** между ними, приведённую к (−π, π]. Это та же `wrapAngle(b − a)` из прошлого урока.', code: `const delta = wrapAngle(b - a);` },
      { title: 'Шаг от начала', text: 'Дальше обычный `lerp`: начало плюс доля от разницы. Результат снова нормализуем, чтобы он не уходил за ±π.', code: `return wrapAngle(a + delta * t);` },
    ],
    mistakes: [
      'Нормализовать `a` и `b` по отдельности и вызвать обычный `lerp`: 170° и −170° останутся далеко друг от друга.',
      'Считать `delta = b - a` без нормализации: углы вне диапазона (например, накопленные 370°) дадут полный оборот.',
      'Забыть нормализовать результат: он вылезет за ±π, и сравнение с другими углами станет неверным.',
    ],
  },
  hints: ['Интерполируйте не углы, а разницу между ними.', 'Разницу приведите к (−π, π] — как в `angleDelta`.', 'Результат тоже приведите к диапазону.'],
});

export const damp = exercise({
  id: 'math-damp',
  title: 'damp: сглаживание без привязки к FPS',
  level: 'M',
  starter: `
// damp(x, target, lambda, dt) -> новое значение после одного кадра длиной dt секунд.
//   Экспоненциальное приближение к цели: lerp(x, target, 1 − e^(−lambda·dt)).
//   lambda — «жёсткость» (1/сек): чем больше, тем быстрее; lambda = 0 — не двигается.
//   Главное свойство: два кадра по dt дают тот же результат, что один кадр 2·dt.
//   dt = 0 — не двигается; огромный dt — почти ровно цель; цель не перелетается никогда.
function damp(x, target, lambda, dt) {
  return x + (target - x) * 0.1;
}
`,
  solution: `
function damp(x, target, lambda, dt) {
  const k = 1 - Math.exp(-lambda * dt);
  return x + (target - x) * k;
}
`,
  tests: `
it('не двигается при lambda = 0 или dt = 0', () => {
  expect(damp(3, 10, 0, 0.016)).toBeCloseTo(3);
  expect(damp(3, 10, 8, 0)).toBeCloseTo(3);
});

it('шаг по формуле', () => {
  const k = 1 - Math.exp(-5 * 0.1);
  expect(damp(0, 10, 5, 0.1)).toBeCloseTo(10 * k);
  expect(damp(10, 0, 5, 0.1)).toBeCloseTo(10 - 10 * k);
});

it('два кадра по dt = один кадр 2·dt', () => {
  const twice = damp(damp(0, 10, 7, 0.05), 10, 7, 0.05);
  const once = damp(0, 10, 7, 0.1);
  expect(twice).toBeCloseTo(once, 9);
});

it('результат не зависит от FPS: секунда в 30, 60 и 144 кадра', () => {
  const run = (fps) => {
    let x = 0;
    for (let i = 0; i < fps; i++) x = damp(x, 100, 6, 1 / fps);
    return x;
  };
  expect(run(60)).toBeCloseTo(run(30), 6);
  expect(run(144)).toBeCloseTo(run(60), 6);
  expect(run(60)).toBeCloseTo(100 * (1 - Math.exp(-6)), 6);
});

it('большой dt не перелетает цель', () => {
  expect(damp(0, 10, 8, 1000)).toBeCloseTo(10);
  expect(damp(0, 10, 8, 1000)).toBeLessThanOrEqual(10);
  expect(damp(0, -10, 8, 1000)).toBeGreaterThanOrEqual(-10);
});

it('цель на месте — остаётся', () => {
  expect(damp(4, 4, 9, 0.2)).toBeCloseTo(4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: '`x = lerp(x, target, 0.1)` каждый кадр сходится быстрее на мониторе 144 Гц, чем на 60 Гц. Нам нужно, чтобы скорость сглаживания измерялась в секундах, а не в кадрах.' },
      { title: 'Что значит «одинаково»', text: 'Если на каждом отрезке времени остаётся одна и та же доля пути, то после `n` кадров остаётся `(1 − k)ⁿ`. Для независимости от разбиения нужна экспонента: `e^(−λ·dt₁) · e^(−λ·dt₂) = e^(−λ·(dt₁ + dt₂))`.' },
      { title: 'Коэффициент', text: 'Доля, на которую приближаемся за кадр, — это `1 − e^(−λ·dt)`. При `dt → 0` она стремится к нулю, при `dt → ∞` — к 1, а значит перелёта не бывает.', code: `const k = 1 - Math.exp(-lambda * dt);` },
      { title: 'Применение', text: 'Дальше обычный `lerp` с этим коэффициентом.', code: `return x + (target - x) * k;` },
    ],
    mistakes: [
      'Умножать `0.1` на `dt`: `lerp(x, target, 0.1 * dt)` не эквивалентно экспоненте и при большом `dt` может перелететь цель.',
      'Брать коэффициент `lambda * dt` напрямую: при `lambda * dt > 1` значение улетает за цель.',
      'Хранить «постоянную времени» и путать её с `λ`: они обратны друг другу (`λ = 1 / τ`).',
    ],
  },
  hints: ['Коэффициент `k` не константа, а функция `dt`.', 'Нужна экспонента: `k = 1 − Math.exp(−lambda · dt)`.', 'Дальше `x + (target − x) · k`.'],
});

export const createSmoother = exercise({
  id: 'math-create-smoother',
  title: '🔧 Камера, догоняющая цель',
  level: 'S',
  starter: `
// createSmoother({ position, lambda = 8, deadZone = 0, maxSpeed = Infinity }) -> камера-«догонялка».
//   position — стартовая точка [x, y, ...] (любая размерность); target изначально равна position.
//   Методы:
//     setTarget(p)  — задать цель (копируйте массив);
//     update(dt)    — один кадр, dt в секундах; возвращает КОПИЮ нового положения;
//     snap(p)       — мгновенно перенести и положение, и цель в p (телепорт, смена сцены);
//     position()    — КОПИЯ текущего положения.
//   Правила update:
//     1. dt <= 0 — ничего не делать.
//     2. Расстояние до цели <= deadZone — стоять (камера не дрожит от мелких движений цели).
//     3. Иначе приблизиться по формуле damp на всех осях сразу: доля 1 − e^(−lambda·dt) от вектора до цели.
//     4. Длина шага не больше maxSpeed·dt (направление шага сохраняется).
function createSmoother(options) {
  return {
    setTarget() {},
    update() { return []; },
    snap() {},
    position() { return []; },
  };
}
`,
  solution: `
function createSmoother({ position, lambda = 8, deadZone = 0, maxSpeed = Infinity }) {
  let pos = [...position];
  let target = [...position];

  return {
    setTarget(p) {
      target = [...p];
    },
    update(dt) {
      if (!(dt > 0)) return [...pos];
      const delta = target.map((t, i) => t - pos[i]);
      const dist = Math.hypot(...delta);
      if (dist <= deadZone || dist === 0) return [...pos];

      const k = 1 - Math.exp(-lambda * dt);
      let step = dist * k;
      const limit = maxSpeed * dt;
      if (step > limit) step = limit;

      const scale = step / dist;
      pos = pos.map((p, i) => p + delta[i] * scale);
      return [...pos];
    },
    snap(p) {
      pos = [...p];
      target = [...p];
    },
    position() {
      return [...pos];
    },
  };
}
`,
  tests: `
const near = (got, want, digits = 6) => {
  expect(got).toHaveLength(want.length);
  want.forEach((w, i) => expect(got[i]).toBeCloseTo(w, digits));
};

it('начинает стоя на месте', () => {
  const s = createSmoother({ position: [1, 2] });
  near(s.position(), [1, 2]);
  near(s.update(0.016), [1, 2]);
});

it('приближается к цели по формуле damp', () => {
  const s = createSmoother({ position: [0, 0], lambda: 5 });
  s.setTarget([10, -20]);
  const k = 1 - Math.exp(-5 * 0.1);
  near(s.update(0.1), [10 * k, -20 * k]);
});

it('сходимость не зависит от FPS (3 оси)', () => {
  const run = (fps) => {
    const s = createSmoother({ position: [0, 0, 0], lambda: 4 });
    s.setTarget([8, -6, 2]);
    for (let i = 0; i < fps; i++) s.update(1 / fps);
    return s.position();
  };
  near(run(30), run(144), 5);
  near(run(60), run(144), 5);
});

it('цель можно менять на ходу, массив копируется', () => {
  const s = createSmoother({ position: [0], lambda: 100 });
  const t = [5];
  s.setTarget(t);
  t[0] = 999;
  near(s.update(1), [5], 3);
  s.setTarget([0]);
  near(s.update(1), [0], 3);
});

it('мёртвая зона: рядом с целью не двигается', () => {
  const s = createSmoother({ position: [0, 0], lambda: 10, deadZone: 1 });
  s.setTarget([0.5, 0.5]);
  near(s.update(0.1), [0, 0]);
  s.setTarget([3, 4]);
  const moved = s.update(0.1);
  expect(moved[0]).toBeGreaterThan(0);
  expect(moved[1]).toBeGreaterThan(0);
});

it('мёртвая зона останавливает камеру, не доходя до цели', () => {
  const s = createSmoother({ position: [0, 0], lambda: 10, deadZone: 1 });
  s.setTarget([10, 0]);
  for (let i = 0; i < 600; i++) s.update(1 / 60);
  const p = s.position();
  expect(Math.hypot(10 - p[0], 0 - p[1])).toBeLessThanOrEqual(1);
  expect(p[0]).toBeGreaterThan(8.9);
});

it('ограничение скорости: за кадр не дальше maxSpeed·dt, направление сохраняется', () => {
  const s = createSmoother({ position: [0, 0], lambda: 1000, maxSpeed: 10 });
  s.setTarget([300, 400]);
  const p = s.update(0.1);
  expect(Math.hypot(p[0], p[1])).toBeCloseTo(1, 6);
  expect(p[0] / p[1]).toBeCloseTo(300 / 400, 6);
});

it('ограничение скорости не мешает доехать до близкой цели', () => {
  const s = createSmoother({ position: [0], lambda: 1000, maxSpeed: 1000 });
  s.setTarget([1]);
  near(s.update(0.1), [1], 3);
});

it('snap переносит положение и цель', () => {
  const s = createSmoother({ position: [0, 0] });
  s.setTarget([100, 100]);
  s.update(0.1);
  s.snap([5, 5]);
  near(s.position(), [5, 5]);
  near(s.update(1), [5, 5]);
});

it('dt <= 0 и NaN ничего не ломают', () => {
  const s = createSmoother({ position: [1, 1] });
  s.setTarget([9, 9]);
  near(s.update(0), [1, 1]);
  near(s.update(-1), [1, 1]);
  near(s.update(NaN), [1, 1]);
});

it('возвращаются копии, а не внутреннее состояние', () => {
  const s = createSmoother({ position: [1, 1] });
  const a = s.position();
  a[0] = 100;
  near(s.position(), [1, 1]);
  const b = s.update(0.1);
  b[0] = 100;
  near(s.position(), [1, 1]);
});

it('не меняет переданные position', () => {
  const start = [0, 0];
  const s = createSmoother({ position: start, lambda: 10 });
  s.setTarget([4, 4]);
  s.update(0.5);
  near(start, [0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что требуется', text: 'Это «камера следит за игроком»: цель прыгает как угодно, а положение подтягивается к ней. Три настройки — жёсткость `lambda`, мёртвая зона и предел скорости — и одна команда `snap` для телепорта.' },
      { title: 'Состояние', text: 'Нужны два вектора: текущее положение и цель. Входные массивы копируем (`[...p]`), иначе внешний код сможет менять камеру «через заднюю дверь».', code: `let pos = [...position];\nlet target = [...position];` },
      { title: 'Ранние выходы', text: 'Нулевой или отрицательный `dt`, а также `NaN` (проверка `!(dt > 0)` ловит и его) ничего не двигают. Внутри мёртвой зоны камера стоит.', code: `if (!(dt > 0)) return [...pos];\nif (dist <= deadZone || dist === 0) return [...pos];` },
      { title: 'Шаг damp по длине вектора', text: 'Доля `1 − e^(−λ·dt)` от расстояния. Считаем её от длины, а затем масштабируем вектор — так одинаково работают любые размерности, а направление не искажается.', code: `let step = dist * k;\nif (step > maxSpeed * dt) step = maxSpeed * dt;\nconst scale = step / dist;` },
      { title: 'snap и копии', text: '`snap` ставит и положение, и цель, чтобы камера не поехала обратно. Наружу отдаём копии.', code: `snap(p) { pos = [...p]; target = [...p]; }` },
    ],
    mistakes: [
      'Ограничивать скорость по каждой оси отдельно: при диагональном движении камера пойдёт не по прямой к цели.',
      'В `snap` менять только положение: цель останется старой, и камера «уедет» обратно.',
      'Возвращать внутренний массив `pos`: вызывающий код мутирует его, и состояние ломается.',
    ],
  },
  hints: [
    'Храните `pos` и `target` как копии массивов.',
    'Шаг — это `dist · (1 − e^(−λ·dt))`, но не больше `maxSpeed · dt`. Потом масштабируйте вектор `delta` на `step / dist`.',
    'Не забудьте `dist === 0`: деление на ноль даёт NaN.',
  ],
});

export const dampDemo = playground({
  id: 'math-damp-demo',
  title: 'lerp за кадр против damp: меняйте частоту кадров',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

const W = 320;
const H = 120;

// Цель каждые 2 секунды перескакивает слева направо. Две точки догоняют её:
//   верхняя — x = lerp(x, target, 0.1) КАЖДЫЙ КАДР,
//   нижняя  — damp(x, target, lambda, dt).
// Кадры имитируются: при выбранном FPS симуляция делает шаг ровно в 1/fps секунд.
export default function App() {
  const canvas = useRef(null);
  const [fps, setFps] = useState(60);
  const [lambda, setLambda] = useState(6);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    const state = { naive: 20, damped: 20, time: 0, acc: 0, last: performance.now() };
    const targetAt = (t) => (Math.floor(t / 2) % 2 === 0 ? 300 : 20);
    let raf;

    const draw = (now) => {
      state.acc += Math.min(0.25, (now - state.last) / 1000);
      state.last = now;
      const dt = 1 / fps;
      while (state.acc >= dt) {
        state.acc -= dt;
        state.time += dt;
        const target = targetAt(state.time);
        state.naive += (target - state.naive) * 0.1;
        state.damped += (target - state.damped) * (1 - Math.exp(-lambda * dt));
      }
      ctx.clearRect(0, 0, W, H);
      const target = targetAt(state.time);
      ctx.fillStyle = '#8886';
      ctx.fillRect(target - 3, 10, 6, H - 20);
      ctx.fillStyle = '#e8963c';
      ctx.beginPath(); ctx.arc(state.naive, 35, 9, 0, 2 * Math.PI); ctx.fill();
      ctx.fillStyle = '#4aa3ff';
      ctx.beginPath(); ctx.arc(state.damped, 85, 9, 0, 2 * Math.PI); ctx.fill();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [fps, lambda]);

  return (
    <div>
      <canvas ref={canvas} width={W} height={H} />
      <label style={{ display: 'block' }}>
        FPS {fps} <input type="range" min="10" max="240" step="10" value={fps} onChange={(e) => setFps(Number(e.target.value))} />
      </label>
      <label style={{ display: 'block' }}>
        lambda {lambda} <input type="range" min="1" max="20" step="1" value={lambda} onChange={(e) => setLambda(Number(e.target.value))} />
      </label>
      <p style={{ opacity: 0.7, maxWidth: 320 }}>
        Оранжевая (lerp 0.1 за кадр) на 10 FPS ползёт, на 240 FPS мгновенно прыгает к цели. Синяя (damp) движется одинаково на любой частоте.
      </p>
    </div>
  );
}
`,
});
