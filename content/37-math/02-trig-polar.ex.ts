import { exercise, playground, quiz } from '../../src/data/types';

export const radiansQuiz = quiz({
  id: 'math-radians-quiz',
  level: 'J',
  question: 'Что вернёт `Math.sin(90)` в JavaScript?',
  options: [
    {
      text: 'Примерно 0.894: аргумент — 90 радиан, а не 90 градусов',
      correct: true,
      explain:
        '`Math.sin`, `Math.cos` и `Math.atan2` работают в радианах. 90 радиан — это около 14.3 полных оборотов плюс 2.04 радиана, а `sin(2.04) ≈ 0.894`. Для градусов нужен перевод: `Math.sin(90 * Math.PI / 180)` даёт 1. То же касается CSS: `rotate(90deg)` принимает градусы, а `Math.cos` — нет.',
    },
    { text: '1', explain: 'Это было бы верно для 90 градусов. `Math.sin` ждёт радианы, поэтому 90 понимается как 90 радиан.' },
    { text: '0', explain: 'Ноль — это `Math.sin(Math.PI)`, то есть 180°. Для числа 90 синус не обнуляется.' },
    { text: 'NaN', explain: 'NaN вернулся бы для не-числа или бесконечности. 90 — обычное число, оно просто трактуется как радианы.' },
  ],
});

export const atan2Quiz = quiz({
  id: 'math-atan2-quiz',
  level: 'M',
  question:
    'Враг в точке `(-1, 1)` относительно башни (влево и вверх). Башня считает угол на него как `Math.atan(dy / dx)`. Какой угол она получит и что правильно?',
  options: [
    {
      text: 'Получит −45° (−π/4), то есть «вправо-вниз», вместо 135°. Нужен `Math.atan2(dy, dx)`',
      correct: true,
      explain:
        '`dy / dx` = −1, а `atan(−1) = −45°` — значения `atan` лежат только в (−90°, 90°), и он не видит, что `x` отрицателен: направления (−1, 1) и (1, −1) дают то же отношение. `atan2(dy, dx)` получает знаки обеих координат раздельно, определяет квадрант и возвращает угол в (−π, π]: для (−1, 1) это 135°. Заодно `atan2` не падает в деление на ноль при `dx = 0`.',
    },
    { text: 'Получит 135°: `atan` сам учитывает знаки', explain: 'Деление `dy / dx` стирает знаки: −1 / 1 и 1 / −1 одинаковы. `atan` получает уже одно число и не может восстановить квадрант.' },
    { text: 'Получит `NaN`, потому что `dx` отрицателен', explain: 'Отрицательный `dx` ничему не мешает. Деление на ноль даст `Infinity` (а `atan(Infinity) = 90°`), но не `NaN`.' },
    { text: 'Достаточно прибавить 180° ко всем результатам', explain: 'Поправка нужна только при `dx < 0`. Если добавлять всегда, правая половина плоскости сломается. Именно эту работу выполняет `atan2`.' },
  ],
});

export const wrapAngle = exercise({
  id: 'math-wrap-angle',
  title: 'Нормализация угла в (−π, π]',
  level: 'J',
  starter: `
// wrapAngle(a) -> эквивалентный угол из полуинтервала (−π, π]  (в радианах).
//   wrapAngle(3π/2) = −π/2,  wrapAngle(−3π/2) = π/2,  wrapAngle(2π) = 0.
//   Границы: π остаётся π, а −π превращается в π (левая граница не входит).
//   Аргумент может быть любым: и очень большим, и отрицательным.
function wrapAngle(a) {
  return a;
}
`,
  solution: `
function wrapAngle(a) {
  const TWO_PI = 2 * Math.PI;
  const r = (((a + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;
  return r === -Math.PI ? Math.PI : r;
}
`,
  tests: `
it('углы внутри диапазона не меняются', () => {
  expect(wrapAngle(0)).toBe(0);
  expect(wrapAngle(0.5)).toBeCloseTo(0.5);
  expect(wrapAngle(-2)).toBeCloseTo(-2);
});

it('полный оборот', () => {
  expect(wrapAngle(2 * Math.PI)).toBeCloseTo(0);
  expect(wrapAngle(-2 * Math.PI)).toBeCloseTo(0);
  expect(wrapAngle(Math.PI / 2 + 4 * Math.PI)).toBeCloseTo(Math.PI / 2);
});

it('перелёт через π', () => {
  expect(wrapAngle(1.5 * Math.PI)).toBeCloseTo(-Math.PI / 2);
  expect(wrapAngle(-1.5 * Math.PI)).toBeCloseTo(Math.PI / 2);
});

it('границы: π -> π, −π -> π', () => {
  expect(wrapAngle(Math.PI)).toBeCloseTo(Math.PI);
  expect(wrapAngle(-Math.PI)).toBeCloseTo(Math.PI);
});

it('любое значение: результат в (−π, π] и тот же угол на круге', () => {
  for (const a of [10, -10, 100, -100, 12345.6, -9876.5, 7, -7]) {
    const w = wrapAngle(a);
    expect(w).toBeGreaterThan(-Math.PI);
    expect(w).toBeLessThanOrEqual(Math.PI);
    expect(Math.cos(w)).toBeCloseTo(Math.cos(a), 6);
    expect(Math.sin(w)).toBeCloseTo(Math.sin(a), 6);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Угол на круге определён с точностью до полного оборота: 190° и −170° — одно направление. Но при сравнении и вычитании «лишние» обороты ломают логику, поэтому углы приводят к одному диапазону.' },
      { title: 'Сдвиг к нулю', text: 'Оператор `%` в JS сохраняет знак делимого, поэтому для отрицательных чисел даёт отрицательный остаток. Сначала сдвигаем угол на π: диапазон (−π, π] превращается в [0, 2π).', code: `(a + Math.PI)` },
      { title: 'Остаток по модулю', text: '`((x % T) + T) % T` — «настоящий» модуль, всегда неотрицательный. Вычитаем π обратно и получаем значение в [−π, π).', code: `const r = (((a + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;` },
      { title: 'Граница', text: 'Наш диапазон — [−π, π), а нужен (−π, π]. Единственная разница — сам угол ±π: в этом случае возвращаем π.', code: `return r === -Math.PI ? Math.PI : r;` },
    ],
    mistakes: [
      'Писать `a % (2 * Math.PI)`: для отрицательных углов остаток остаётся отрицательным и выходит за диапазон слева.',
      'Нормализовать циклом `while (a > Math.PI) a -= 2 * Math.PI`: при `a = 1e9` это миллионы итераций, а при `NaN` — зависание.',
      'Забыть про границу: угол −π и π — одно и то же направление, но `===` их различает.',
    ],
  },
  hints: ['Сдвиньте угол на π, возьмите остаток по модулю 2π и вернитесь обратно.', 'В JS `-1 % 3 === -1`, поэтому добавьте период и возьмите остаток ещё раз.'],
});

export const orbit = exercise({
  id: 'math-orbit',
  title: 'Движение по орбите',
  level: 'J',
  starter: `
// orbit(center, r, omega, t) -> [x, y]  — положение точки на окружности.
//   center — [cx, cy], r — радиус, omega — угловая скорость (радиан в секунду; знак задаёт направление),
//   t — время в секундах. В момент t = 0 точка стоит справа от центра: [cx + r, cy].
function orbit(center, r, omega, t) {
  return center;
}
`,
  solution: `
function orbit(center, r, omega, t) {
  const a = omega * t;
  return [center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)];
}
`,
  tests: `
const near = (got, want) => {
  expect(got).toHaveLength(2);
  expect(got[0]).toBeCloseTo(want[0]);
  expect(got[1]).toBeCloseTo(want[1]);
};

it('в начале точка справа от центра', () => {
  near(orbit([0, 0], 2, 1, 0), [2, 0]);
  near(orbit([10, -5], 3, 4, 0), [13, -5]);
});

it('четверть оборота', () => {
  near(orbit([0, 0], 2, 1, Math.PI / 2), [0, 2]);
  near(orbit([5, 5], 1, 2, Math.PI / 4), [5, 6]);
});

it('половина оборота — напротив', () => {
  near(orbit([1, 1], 4, Math.PI, 1), [-3, 1]);
});

it('отрицательная скорость — в обратную сторону', () => {
  near(orbit([0, 0], 2, -1, Math.PI / 2), [0, -2]);
});

it('полный период возвращает в начало', () => {
  near(orbit([3, 3], 5, 2, Math.PI), [8, 3]);
});

it('нулевой радиус — стоит в центре', () => {
  near(orbit([7, 8], 0, 3, 123), [7, 8]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Спутники, лоадеры, стрелки часов, карусели — это одно и то же: точка, у которой угол линейно растёт со временем.' },
      { title: 'Угол от времени', text: 'Угловая скорость `omega` — это «радиан в секунду». Угол в момент `t` — `omega * t`, как путь = скорость × время.', code: `const a = omega * t;` },
      { title: 'Круг в координаты', text: '`cos` — проекция точки на ось x, `sin` — на ось y. Умножаем на радиус и добавляем центр.', code: `return [center[0] + r * Math.cos(a), center[1] + r * Math.sin(a)];` },
    ],
    mistakes: [
      'Перепутать `cos` и `sin` местами: точка будет стартовать сверху, а не справа, и вращаться в обратную сторону.',
      'Считать угол как `omega * dt` и накапливать: при переменном `dt` ошибка копится. Угол от абсолютного времени `t` не зависит от частоты кадров.',
      'Передавать градусы: `omega` здесь в радианах в секунду. Оборот в секунду — это `2 * Math.PI`.',
    ],
  },
  hints: ['Точка на единичной окружности — `(cos a, sin a)`.', 'Угол — это `omega * t`.'],
});

export const angleDelta = exercise({
  id: 'math-angle-delta',
  title: 'Кратчайшая разница углов',
  level: 'M',
  starter: `
// angleDelta(from, to) -> на сколько радиан и в какую сторону повернуть от from к to кратчайшим путём.
//   Результат в (−π, π]: плюс — против часовой стрелки (угол растёт), минус — по часовой.
//   angleDelta(0.1, 0.4) = 0.3;  angleDelta(3, −3) ≈ 0.283  (через π, а не на −6).
//   Входные углы могут быть любыми, в том числе вне (−π, π].
function angleDelta(from, to) {
  return to - from;
}
`,
  solution: `
function angleDelta(from, to) {
  const TWO_PI = 2 * Math.PI;
  const d = (((to - from + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;
  return d === -Math.PI ? Math.PI : d;
}
`,
  tests: `
it('обычная разница', () => {
  expect(angleDelta(0.1, 0.4)).toBeCloseTo(0.3);
  expect(angleDelta(0.4, 0.1)).toBeCloseTo(-0.3);
  expect(angleDelta(1, 1)).toBeCloseTo(0);
});

it('переход через ±π идёт кратчайшим путём', () => {
  expect(angleDelta(3, -3)).toBeCloseTo(2 * Math.PI - 6);
  expect(angleDelta(-3, 3)).toBeCloseTo(6 - 2 * Math.PI);
});

it('углы вне диапазона', () => {
  expect(angleDelta(0, 2 * Math.PI + 0.5)).toBeCloseTo(0.5);
  expect(angleDelta(10, 10.2)).toBeCloseTo(0.2);
  expect(angleDelta(-4, 4)).toBeCloseTo(8 - 2 * Math.PI);
});

it('результат всегда в (−π, π]', () => {
  for (let i = -20; i <= 20; i++) {
    for (let j = -20; j <= 20; j++) {
      const d = angleDelta(i * 0.37, j * 0.53);
      expect(d).toBeGreaterThan(-Math.PI);
      expect(d).toBeLessThanOrEqual(Math.PI);
    }
  }
});

it('развёрнутый угол — положительный', () => {
  expect(angleDelta(0, Math.PI)).toBeCloseTo(Math.PI);
  expect(angleDelta(Math.PI, 0)).toBeCloseTo(Math.PI);
});

it('from + delta указывает на to', () => {
  const from = 2.9, to = -2.7;
  const d = angleDelta(from, to);
  expect(Math.cos(from + d)).toBeCloseTo(Math.cos(to));
  expect(Math.sin(from + d)).toBeCloseTo(Math.sin(to));
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Башня смотрит на 170°, цель на −170°. Разность `to − from = −340°` заставит её крутиться почти на полный оборот, хотя достаточно 20°. Любая анимация поворота и сглаживание угла (урок про интерполяцию) начинаются с этой функции.' },
      { title: 'Разность — это тоже угол', text: 'Любая разность углов определена с точностью до оборота, поэтому её нужно привести к (−π, π] — это и есть кратчайший путь: меньше половины оборота в любую сторону.' },
      { title: 'Тот же приём, что в wrapAngle', text: 'Сдвиг на π, настоящий модуль 2π, обратный сдвиг. Знак результата — направление поворота.', code: `const d = (((to - from + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;` },
      { title: 'Развёрнутый угол', text: 'Ровно π — обе стороны одинаково коротки. Договариваемся о плюсе, как в `wrapAngle`: диапазон (−π, π].', code: `return d === -Math.PI ? Math.PI : d;` },
    ],
    mistakes: [
      'Нормализовать `from` и `to` по отдельности и вычесть: на переходе через ±π получится скачок на 2π.',
      'Использовать `Math.abs(to - from)`: теряется направление, а шаг будет в сторону длинной дуги.',
      'Забыть про углы вне диапазона: накопленный поворот (`angle += speed`) легко уходит за 2π.',
    ],
  },
  hints: ['Результат — это `wrapAngle(to - from)`.', 'Не нормализуйте `from` и `to` по отдельности: достаточно привести их разность.'],
});

export const rotateTowards = exercise({
  id: 'math-rotate-towards',
  title: 'Поворот к цели с ограничением скорости',
  level: 'M',
  starter: `
// rotateTowards(current, target, maxStep) -> новый угол: current, повёрнутый к target на не более чем maxStep радиан.
//   Идёт кратчайшим путём (в том числе через ±π). Если цель ближе maxStep — возвращает цель.
//   Результат приводится к (−π, π]. maxStep >= 0; при 0 угол не меняется.
//   Развёрнутый случай (цель ровно напротив): поворот в положительную сторону.
function rotateTowards(current, target, maxStep) {
  return target;
}
`,
  solution: `
function wrap(a) {
  const TWO_PI = 2 * Math.PI;
  const r = (((a + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;
  return r === -Math.PI ? Math.PI : r;
}

function rotateTowards(current, target, maxStep) {
  const d = wrap(target - current);
  if (Math.abs(d) <= maxStep) return wrap(target);
  return wrap(current + Math.sign(d) * maxStep);
}
`,
  tests: `
it('шаг в сторону цели', () => {
  expect(rotateTowards(0, 1, 0.25)).toBeCloseTo(0.25);
  expect(rotateTowards(0, -1, 0.25)).toBeCloseTo(-0.25);
});

it('цель ближе шага — ровно цель, без перелёта', () => {
  expect(rotateTowards(0, 1, 2)).toBeCloseTo(1);
  expect(rotateTowards(0.5, 0.55, 0.1)).toBeCloseTo(0.55);
  expect(rotateTowards(1, 1, 0.3)).toBeCloseTo(1);
});

it('нулевой шаг — на месте', () => {
  expect(rotateTowards(1, 2, 0)).toBeCloseTo(1);
});

it('идёт через ±π, если так короче', () => {
  expect(rotateTowards(3, -3, 0.1)).toBeCloseTo(3.1);
  expect(rotateTowards(-3, 3, 0.1)).toBeCloseTo(-3.1);
});

it('результат приводится к (−π, π]', () => {
  expect(rotateTowards(3.1, -3.0, 0.1)).toBeCloseTo(3.2 - 2 * Math.PI);
  expect(rotateTowards(3.1, -3.1, 0.1)).toBeCloseTo(-3.1);
});

it('сходится к цели за конечное число шагов и не колеблется', () => {
  let a = 3, steps = 0;
  const target = -2.5;
  while (Math.abs(Math.atan2(Math.sin(a - target), Math.cos(a - target))) > 1e-9 && steps < 200) {
    a = rotateTowards(a, target, 0.2);
    steps++;
  }
  expect(steps).toBeLessThan(200);
  expect(steps).toBeLessThanOrEqual(Math.ceil(Math.abs(2 * Math.PI - 5.5) / 0.2) + 1);
});

it('развёрнутая цель — в положительную сторону', () => {
  expect(rotateTowards(0, Math.PI, 0.5)).toBeCloseTo(0.5);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Башня, голова персонажа, стрелка компаса, камера «смотри на цель» не должны поворачиваться мгновенно: у них есть максимальная угловая скорость. Поэтому каждый кадр берут `maxStep = angularSpeed * dt` и делают не больше такого шага.' },
      { title: 'Куда и насколько', text: 'Кратчайшая разница `d` из предыдущей задачи отвечает сразу на оба вопроса: знак — сторона, модуль — остаток пути.', code: `const d = wrap(target - current);` },
      { title: 'Не перелетать', text: 'Если остаток не больше шага, возвращаем саму цель. Иначе башня будет «дрожать» вокруг цели: шаг вперёд — перелёт, шаг назад — перелёт.', code: `if (Math.abs(d) <= maxStep) return wrap(target);` },
      { title: 'Шаг', text: 'Иначе сдвигаемся ровно на `maxStep` в сторону знака `d` и приводим результат к диапазону.', code: `return wrap(current + Math.sign(d) * maxStep);` },
    ],
    mistakes: [
      'Умножать разницу на коэффициент (`current += d * 0.1`): это не ограничение скорости, а экспоненциальное сглаживание, оно ведёт себя по-другому (см. урок про интерполяцию).',
      'Не вернуть цель при `|d| <= maxStep`: угол перелетает через цель и дёргается туда-сюда.',
      'Брать `maxStep` без учёта `dt`: на мониторе 144 Гц башня поворачивается в 2.4 раза быстрее, чем на 60 Гц.',
    ],
  },
  hints: ['Сначала найдите кратчайшую разницу `d`.', 'Если `|d| <= maxStep`, цель достигнута.', 'Иначе сделайте шаг длиной `maxStep` в сторону `Math.sign(d)`.'],
});

export const radialLayout = exercise({
  id: 'math-radial-layout',
  title: '🔧 Раскладка радиального меню',
  level: 'S',
  starter: `
// radialLayout(options) -> массив { angle, x, y } для count пунктов на окружности.
//   options: {
//     count,                          // сколько пунктов (0 -> [])
//     radius,                         // радиус окружности
//     center = [0, 0],                // центр
//     startAngle = -Math.PI / 2,      // угол первого пункта; по умолчанию «вверх» (экранные координаты: y вниз)
//     arc = 2 * Math.PI,              // размер дуги в радианах (не больше полного круга)
//     padding = 0,                    // отступ от обоих концов дуги (для неполной дуги)
//     direction = 1,                  // 1 — угол растёт (в экранных координатах это по часовой), -1 — убывает
//   }
//   Правила:
//   * Полный круг (arc = 2π): пункты равномерно, i * arc / count — последний НЕ совпадает с первым; padding игнорируется.
//   * Неполная дуга: первый пункт на расстоянии padding от начала дуги, последний — на padding от конца,
//     между ними равные шаги. Один пункт — посередине дуги. Отступы не больше половины дуги.
//   * angle — приведён к (−π, π], x = center.x + radius·cos(angle), y = center.y + radius·sin(angle).
//   * Угол i-го пункта: startAngle + direction * offset_i.
function radialLayout(options) {
  return [];
}
`,
  solution: `
function wrap(a) {
  const TWO_PI = 2 * Math.PI;
  const r = (((a + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;
  return r === -Math.PI ? Math.PI : r;
}

function radialLayout(options) {
  const TWO_PI = 2 * Math.PI;
  const {
    count,
    radius,
    center = [0, 0],
    startAngle = -Math.PI / 2,
    padding = 0,
    direction = 1,
  } = options;
  const arc = Math.min(options.arc === undefined ? TWO_PI : options.arc, TWO_PI);
  const full = arc >= TWO_PI - 1e-9;
  const pad = full ? 0 : Math.min(padding, arc / 2);
  const span = arc - 2 * pad;

  const items = [];
  for (let i = 0; i < count; i++) {
    let offset;
    if (full) offset = (i * arc) / count;
    else if (count === 1) offset = arc / 2;
    else offset = pad + (i * span) / (count - 1);

    const angle = wrap(startAngle + direction * offset);
    items.push({
      angle,
      x: center[0] + radius * Math.cos(angle),
      y: center[1] + radius * Math.sin(angle),
    });
  }
  return items;
}
`,
  tests: `
const near = (item, x, y) => {
  expect(item.x).toBeCloseTo(x);
  expect(item.y).toBeCloseTo(y);
};

it('пустое меню', () => {
  expect(radialLayout({ count: 0, radius: 10 })).toEqual([]);
});

it('полный круг: 4 пункта начиная сверху, по часовой на экране', () => {
  const r = radialLayout({ count: 4, radius: 10 });
  expect(r).toHaveLength(4);
  near(r[0], 0, -10);
  near(r[1], 10, 0);
  near(r[2], 0, 10);
  near(r[3], -10, 0);
  expect(r[0].angle).toBeCloseTo(-Math.PI / 2);
  expect(r[1].angle).toBeCloseTo(0);
});

it('центр сдвигает все точки', () => {
  const r = radialLayout({ count: 2, radius: 5, center: [100, 50], startAngle: 0 });
  near(r[0], 105, 50);
  near(r[1], 95, 50);
});

it('направление -1 идёт в обратную сторону', () => {
  const r = radialLayout({ count: 3, radius: 1, startAngle: 0, direction: -1 });
  expect(r[0].angle).toBeCloseTo(0);
  expect(r[1].angle).toBeCloseTo(-2 * Math.PI / 3);
  expect(r[2].angle).toBeCloseTo(2 * Math.PI / 3);
});

it('полукруг: первый и последний — на концах дуги', () => {
  const r = radialLayout({ count: 3, radius: 50, center: [100, 100], startAngle: 0, arc: Math.PI });
  near(r[0], 150, 100);
  near(r[1], 100, 150);
  near(r[2], 50, 100);
});

it('отступ от концов неполной дуги', () => {
  const r = radialLayout({ count: 2, radius: 1, startAngle: 0, arc: Math.PI, padding: Math.PI / 4 });
  expect(r[0].angle).toBeCloseTo(Math.PI / 4);
  expect(r[1].angle).toBeCloseTo((3 * Math.PI) / 4);
});

it('один пункт: на полном круге — на старте, на дуге — посередине', () => {
  expect(radialLayout({ count: 1, radius: 5 })[0].angle).toBeCloseTo(-Math.PI / 2);
  expect(radialLayout({ count: 1, radius: 5, startAngle: 0, arc: Math.PI / 2 })[0].angle).toBeCloseTo(Math.PI / 4);
});

it('padding на полном круге игнорируется', () => {
  const a = radialLayout({ count: 6, radius: 3, padding: 1 });
  const b = radialLayout({ count: 6, radius: 3 });
  a.forEach((it, i) => near(it, b[i].x, b[i].y));
});

it('слишком большой отступ не ломает раскладку', () => {
  const r = radialLayout({ count: 3, radius: 1, startAngle: 0, arc: 1, padding: 5 });
  r.forEach((it) => expect(it.angle).toBeCloseTo(0.5));
});

it('все точки на заданном расстоянии от центра, углы в (−π, π]', () => {
  const r = radialLayout({ count: 7, radius: 12, center: [3, -4], startAngle: 2.5, arc: 4, direction: -1 });
  for (const it of r) {
    expect(Math.hypot(it.x - 3, it.y + 4)).toBeCloseTo(12);
    expect(it.angle).toBeGreaterThan(-Math.PI);
    expect(it.angle).toBeLessThanOrEqual(Math.PI);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Радиальное меню (pie menu), круговой слайдер, циферблат, расположение спутников вокруг планеты, веер карт в руке — везде пункты стоят на дуге. Хорошая раскладка — это чистая функция, и её удобно тестировать без DOM.' },
      { title: 'Полный круг против дуги', text: 'На полном круге последний пункт не должен совпасть с первым, поэтому шаг — `arc / count`. На неполной дуге у пунктов есть настоящие концы, и шаг — `span / (count − 1)`. Один пункт на дуге ставим посередине.', code: `if (full) offset = (i * arc) / count;\nelse if (count === 1) offset = arc / 2;\nelse offset = pad + (i * span) / (count - 1);` },
      { title: 'Отступы и защита', text: 'Отступ не может быть больше половины дуги, иначе `span` станет отрицательным и пункты разъедутся. Ограничиваем `pad`, а `arc` — полным кругом.', code: `const pad = full ? 0 : Math.min(padding, arc / 2);\nconst span = arc - 2 * pad;` },
      { title: 'Направление и координаты', text: 'Направление — просто знак: `startAngle + direction * offset`. Угол приводим к (−π, π], а координаты считаем так же, как в орбите.', code: `const angle = wrap(startAngle + direction * offset);\nx: center[0] + radius * Math.cos(angle)` },
    ],
    mistakes: [
      'Использовать `count − 1` для полного круга: последний пункт ляжет на первый, и в меню пропадёт один слот.',
      'Забыть, что в экранных координатах ось y направлена вниз: «угол растёт» там означает «по часовой». Первый пункт «вверх» — это `−π/2`, а не `π/2`.',
      'Делить на `count − 1` при `count = 1`: получите `Infinity` или `NaN`.',
    ],
  },
  hints: [
    'Отдельно разберите три случая: полный круг, один пункт на дуге, несколько пунктов на дуге.',
    'Для неполной дуги шаг — `(arc − 2·padding) / (count − 1)`.',
    'Координаты: `x = cx + r·cos(angle)`, `y = cy + r·sin(angle)`.',
  ],
});

export const lissajous = playground({
  id: 'math-lissajous',
  title: 'Фигуры Лиссажу и орбита',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

const SIZE = 260;

// x = sin(a·t + φ), y = sin(b·t): два независимых колебания по осям.
// Точка бежит по кривой со своей угловой скоростью: её положение считается от абсолютного времени.
export default function App() {
  const canvas = useRef(null);
  const [a, setA] = useState(3);
  const [b, setB] = useState(2);
  const [phase, setPhase] = useState(Math.PI / 2);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    const R = SIZE / 2 - 16;
    const point = (t) => [SIZE / 2 + R * Math.sin(a * t + phase), SIZE / 2 - R * Math.sin(b * t)];
    let raf;
    const start = performance.now();

    const draw = (now) => {
      const time = (now - start) / 1000;
      ctx.clearRect(0, 0, SIZE, SIZE);
      ctx.strokeStyle = '#8884';
      ctx.strokeRect(8, 8, SIZE - 16, SIZE - 16);

      ctx.beginPath();
      for (let i = 0; i <= 600; i++) {
        const [x, y] = point((i / 600) * 2 * Math.PI);
        i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.strokeStyle = '#e8963c';
      ctx.lineWidth = 2;
      ctx.stroke();

      const [px, py] = point(time);
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, 2 * Math.PI);
      ctx.fillStyle = '#4aa3ff';
      ctx.fill();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [a, b, phase]);

  const slider = (label, value, set, min, max, step) => (
    <label style={{ display: 'block' }}>
      {label} {value.toFixed(2)}{' '}
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => set(Number(e.target.value))} />
    </label>
  );

  return (
    <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
      <canvas ref={canvas} width={SIZE} height={SIZE} />
      <div>
        {slider('частота a', a, setA, 1, 7, 1)}
        {slider('частота b', b, setB, 1, 7, 1)}
        {slider('фаза φ', phase, setPhase, 0, 2 * Math.PI, 0.05)}
        <p style={{ maxWidth: 260, opacity: 0.7 }}>
          Фаза сдвигает одну волну относительно другой: при a = b и φ = 0 кривая вырождается в диагональ, при φ = π/2 — в окружность.
          Уберите вторую волну (b = 0 в коде) — получится обычный маятник.
        </p>
      </div>
    </div>
  );
}
`,
});
