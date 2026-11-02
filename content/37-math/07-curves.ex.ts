import { exercise, playground, quiz } from '../../src/data/types';

// Общие для тестов помощники: точки — массивы [x, y] или [x, y, z].
const CURVE_HELPERS = `
const binom = (n, k) => { let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const bernstein = (pts, t) => {
  const n = pts.length - 1;
  return pts[0].map((_, d) => pts.reduce((s, p, i) => s + binom(n, i) * (1 - t) ** (n - i) * t ** i * p[d], 0));
};
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const close = (a, b, digits = 6) => { expect(a.length).toBe(b.length); a.forEach((x, i) => expect(x).toBeCloseTo(b[i], digits)); };
const distToSegment = (p, a, b) => {
  const ab = [b[0] - a[0], b[1] - a[1]];
  const len2 = ab[0] * ab[0] + ab[1] * ab[1];
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * ab[0] + (p[1] - a[1]) * ab[1]) / len2));
  return Math.hypot(p[0] - a[0] - ab[0] * t, p[1] - a[1] - ab[1] * t);
};
`;

export const curveChoiceQuiz = quiz({
  id: 'math-curve-choice-quiz',
  level: 'M',
  question:
    'Камера пролетает через 7 точек маршрута (`CatmullRomCurve3` с `curveType: \'catmullrom\'`, `tension: 0.5`). Две точки дизайнер поставил почти рядом, и в этом месте камера делает маленькую петлю и дёргается. Что исправит это, не двигая точки?',
  options: [
    {
      text: 'Центростремительная параметризация: `curveType: \'centripetal\'` (α = 0.5)',
      correct: true,
      explain:
        'В равномерной параметризации каждый сегмент получает одинаковый кусок параметра, и касательная на коротком сегменте оказывается слишком длинной: кривая проскакивает точку и возвращается петлёй. При α = 0.5 шаг параметра — корень из расстояния, и доказано, что внутри сегмента не бывает ни петель, ни острых «клювов». Поэтому `centripetal` — значение по умолчанию в Three.js.',
    },
    { text: 'Заменить Catmull-Rom на одну кривую Безье 6-й степени по всем точкам', explain: 'Кривая Безье проходит только через первую и последнюю точку, а не через маршрут. К тому же у высокой степени управление глобальное: сдвиг одной точки меняет всю траекторию.' },
    { text: 'Увеличить `arcLengthDivisions`, чтобы точнее считалась длина', explain: 'Таблица длин дуги влияет на равномерность скорости, но не на форму. Петля — свойство самой кривой, а не того, как по ней идти.' },
    { text: 'Перейти на B-сплайн', explain: 'B-сплайн гладкий и без петель, но он не проходит через точки маршрута: камера срежет все повороты. Для «через эти точки» нужен интерполирующий сплайн.' },
  ],
});

export const arcLengthQuiz = quiz({
  id: 'math-arc-length-quiz',
  level: 'M',
  question:
    'Машинка едет по кривой: в каждом кадре `t = elapsed / duration`, позиция — `curve.getPoint(t)`. На длинных прямых участках она проносится, на коротких между близкими точками ползёт. Почему и как исправить?',
  options: [
    {
      text: 'Параметр t не пропорционален пройденному пути; взять `curve.getPointAt(u)`, которая переводит долю длины в t по таблице длин дуги',
      correct: true,
      explain:
        'Каждый сегмент сплайна получает равный кусок t независимо от своей длины, и внутри сегмента скорость |B′(t)| тоже меняется. `getPointAt` строит таблицу накопленных длин (`getLengths`, `arcLengthDivisions = 200`), бинарным поиском находит t для нужной доли пути и интерполирует. В SVG тот же приём — `getPointAtLength`, в CSS — `offset-distance` в процентах длины.',
    },
    { text: 'Нужна функция плавности (easing) с замедлением на прямых', explain: 'Easing меняет ход времени, а не кривую. Подбирать его под каждый участок — бесконечная ручная работа; неравномерность здесь геометрическая.' },
    { text: 'Кадры приходят неравномерно — нужен фиксированный шаг времени', explain: 'Неравномерные кадры дают рывки, а не систематическое ускорение на прямых. `elapsed / duration` уже учитывает реальное время.' },
    { text: 'Мало точек на кривой — нужно увеличить их число в `getPoints`', explain: '`getPoints(n)` возвращает точки по равным шагам t — та же неравномерность. Нужен `getSpacedPoints`, он работает по длине.' },
  ],
});

export const deCasteljau = exercise({
  id: 'math-de-casteljau',
  title: 'Де Кастельжо: точка и касательная кривой Безье',
  level: 'M',
  starter: `
// deCasteljau(points, t) -> { point, tangent }
//   points — контрольные точки кривой Безье любой степени (2 точки — отрезок, 3 — квадратичная, 4 — кубическая),
//   каждая — массив координат любой размерности: [x, y] или [x, y, z].
//   t — параметр от 0 до 1.
// Алгоритм: на каждом уровне заменить n точек на n − 1 точек lerp(соседи, t), пока не останется одна — это point.
// tangent — производная B′(t): (степень) × (вторая точка − первая точка) предпоследнего уровня.
// Для одной точки tangent — нули. Входной массив не менять.
function deCasteljau(points, t) {
  return null;
}
`,
  solution: `
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function deCasteljau(points, t) {
  const degree = points.length - 1;
  let level = points;
  let prev = null;
  while (level.length > 1) {
    const cur = level;
    prev = cur;
    level = cur.slice(1).map((p, i) => lerp(cur[i], p, t));
  }
  const tangent = prev ? prev[1].map((v, i) => (v - prev[0][i]) * degree) : points[0].map(() => 0);
  return { point: level[0].slice(), tangent };
}
`,
  tests: `${CURVE_HELPERS}
const C = [[0, 0], [1, 2], [3, 2], [4, 0]];

it('две точки — обычный lerp, касательная — сам отрезок', () => {
  const r = deCasteljau([[1, 1], [5, 3]], 0.25);
  close(r.point, [2, 1.5]);
  close(r.tangent, [4, 2]);
});

it('квадратичная: середина и касательная', () => {
  const r = deCasteljau([[0, 0], [1, 2], [2, 0]], 0.5);
  close(r.point, [1, 1]);
  close(r.tangent, [2, 0]);
});

it('кубическая совпадает с формой Бернштейна', () => {
  for (const t of [0.1, 0.33, 0.5, 0.8]) close(deCasteljau(C, t).point, bernstein(C, t));
});

it('концы: точка в P0 и P3, касательная 3·(P1 − P0) и 3·(P3 − P2)', () => {
  close(deCasteljau(C, 0).point, [0, 0]);
  close(deCasteljau(C, 1).point, [4, 0]);
  close(deCasteljau(C, 0).tangent, [3, 6]);
  close(deCasteljau(C, 1).tangent, [3, -6]);
});

it('касательная — производная: совпадает с конечной разностью', () => {
  const h = 1e-5;
  const a = deCasteljau(C, 0.4 - h).point;
  const b = deCasteljau(C, 0.4 + h).point;
  close(deCasteljau(C, 0.4).tangent, a.map((v, i) => (b[i] - v) / (2 * h)), 4);
});

it('любая степень и размерность', () => {
  const P = [[0, 0, 0], [1, 3, -1], [2, -1, 4], [4, 4, 0], [5, 0, 2], [6, 1, 1]];
  for (const t of [0.2, 0.7]) close(deCasteljau(P, t).point, bernstein(P, t));
});

it('одна точка — она сама, касательная нулевая', () => {
  const r = deCasteljau([[3, 4]], 0.5);
  close(r.point, [3, 4]);
  close(r.tangent, [0, 0]);
});

it('входной массив не меняется', () => {
  const P = [[0, 0], [1, 2], [3, 2], [4, 0]];
  const copy = JSON.stringify(P);
  deCasteljau(P, 0.3).point[0] = 99;
  expect(JSON.stringify(P)).toBe(copy);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Кривые Безье — в SVG (`C`, `Q`), Canvas (`bezierCurveTo`), CSS (`cubic-bezier`), шрифтах и путях анимации. Схема де Кастельжо — самый устойчивый численно способ посчитать точку: только сложения и умножения на t и 1 − t, без степеней и биномиальных коэффициентов.' },
      { title: 'Уровень — это lerp соседей', text: 'Из n точек получаем n − 1: каждая — точка на отрезке между соседями с тем же t. Повторяем, пока не останется одна.', code: `const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);\nlevel = cur.slice(1).map((p, i) => lerp(cur[i], p, t));` },
      { title: 'Любая размерность', text: 'Ни одна операция не смотрит на «x» или «y» по отдельности: `map` по координатам работает и для 2D, и для 3D. Та же функция подойдёт для цвета `[r, g, b]`.' },
      { title: 'Касательная — бесплатно', text: 'Две точки предпоследнего уровня лежат на касательной, а производная кривой степени n равна n · (вторая − первая). Это направление движения (поворот машинки по пути) и скорость по параметру.', code: `prev[1].map((v, i) => (v - prev[0][i]) * degree)` },
      { title: 'Крайние случаи', text: 'Одна точка — кривая нулевой степени: точка стоит на месте, касательная нулевая. Копируем результат, чтобы вызывающий код не мог испортить входные точки.' },
    ],
    mistakes: [
      'Забыть множитель степени у касательной: направление верное, но длина в n раз меньше — сломается всё, что считает скорость или длину.',
      'Менять точки уровня на месте (`cur[i] = lerp(...)`) и возвращать ссылку на входной массив.',
      'Писать формулу только для кубической кривой: квадратичные (`Q` в SVG, TrueType-шрифты) встречаются не реже.',
    ],
  },
  hints: [
    'lerp(a, b, t) = a + (b − a) · t, покоординатно.',
    'Сохраняйте предыдущий уровень перед тем, как строить следующий: когда останется одна точка, prev — это две точки.',
    'Степень кривой — points.length − 1.',
  ],
});

export const splitBezier = exercise({
  id: 'math-split-bezier',
  title: 'Разбиение кривой и аппроксимация ломаной',
  level: 'M',
  starter: `
// splitBezier(points, t) -> [left, right]
//   Делит кривую Безье (любой степени, точки [x, y]) в параметре t на две кривые той же степени:
//   left повторяет исходную на [0, t], right — на [t, 1].
//   Подсказка: это побочный продукт де Кастельжо — первые точки уровней и последние точки уровней.
//
// flatten(points, tolerance) -> ломаная [[x, y], ...] от первой контрольной точки до последней.
//   Если все внутренние контрольные точки ближе tolerance к отрезку «первая — последняя» — кривая «плоская»,
//   вернуть [первая, последняя]. Иначе разбить пополам (t = 0.5) и склеить ломаные половинок без повтора
//   общей точки. Глубину рекурсии ограничить (например, 16).
function splitBezier(points, t) {
  return null;
}

function flatten(points, tolerance) {
  return null;
}
`,
  solution: `
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

function splitBezier(points, t) {
  const left = [points[0]];
  const right = [points[points.length - 1]];
  let level = points;
  while (level.length > 1) {
    const cur = level;
    level = cur.slice(1).map((p, i) => lerp(cur[i], p, t));
    left.push(level[0]);
    right.push(level[level.length - 1]);
  }
  return [left, right.reverse()];
}

const segDist = (p, a, b) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const k = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - a[0] - dx * k, p[1] - a[1] - dy * k);
};

function flatten(points, tolerance, depth = 0) {
  const a = points[0];
  const b = points[points.length - 1];
  const flat = points.slice(1, -1).every((p) => segDist(p, a, b) <= tolerance);
  if (flat || depth >= 16) return [a, b];
  const [l, r] = splitBezier(points, 0.5);
  return [...flatten(l, tolerance, depth + 1), ...flatten(r, tolerance, depth + 1).slice(1)];
}
`,
  tests: `${CURVE_HELPERS}
const C = [[0, 0], [1, 3], [4, 3], [5, 0]];

it('разбиение: половинки стыкуются в B(t) и сохраняют степень', () => {
  const [l, r] = splitBezier(C, 0.3);
  expect(l.length).toBe(4);
  expect(r.length).toBe(4);
  close(l[0], C[0]);
  close(r[3], C[3]);
  close(l[3], bernstein(C, 0.3));
  close(r[0], bernstein(C, 0.3));
});

it('левая половина повторяет кривую на [0, t], правая — на [t, 1]', () => {
  const t = 0.3;
  const [l, r] = splitBezier(C, t);
  for (const u of [0.2, 0.5, 0.9]) {
    close(bernstein(l, u), bernstein(C, u * t));
    close(bernstein(r, u), bernstein(C, t + u * (1 - t)));
  }
});

it('касательные на концах половинок сохраняют направление', () => {
  const [l] = splitBezier(C, 0.5);
  const d0 = [l[1][0] - l[0][0], l[1][1] - l[0][1]];
  expect(d0[0] * (C[1][1] - C[0][1]) - d0[1] * (C[1][0] - C[0][0])).toBeCloseTo(0);
});

it('квадратичная тоже делится', () => {
  const Q = [[0, 0], [2, 4], [4, 0]];
  const [l, r] = splitBezier(Q, 0.5);
  close(l[2], [2, 2]);
  close(r[0], [2, 2]);
  close(bernstein(r, 0.5), bernstein(Q, 0.75));
});

it('flatten: прямая из коллинеарных точек — две точки', () => {
  expect(flatten([[0, 0], [1, 1], [2, 2], [3, 3]], 0.01)).toEqual([[0, 0], [3, 3]]);
});

it('flatten: ломаная от начала до конца, без повторов, на самой кривой', () => {
  const poly = flatten(C, 0.05);
  close(poly[0], C[0]);
  close(poly[poly.length - 1], C[3]);
  for (let i = 1; i < poly.length; i++) expect(dist(poly[i], poly[i - 1])).toBeGreaterThan(1e-9);
  // точки ломаной — точки кривой: каждая близка к одной из 2000 точек кривой
  const dense = Array.from({ length: 2001 }, (_, i) => bernstein(C, i / 2000));
  for (const p of poly) expect(Math.min(...dense.map((q) => dist(p, q)))).toBeLessThan(0.01);
});

it('flatten: кривая отклоняется от ломаной не больше допуска', () => {
  const tol = 0.05;
  const poly = flatten(C, tol);
  for (let i = 0; i <= 200; i++) {
    const p = bernstein(C, i / 200);
    let best = Infinity;
    for (let k = 1; k < poly.length; k++) best = Math.min(best, distToSegment(p, poly[k - 1], poly[k]));
    expect(best).toBeLessThanOrEqual(tol + 1e-9);
  }
});

it('flatten: меньше допуск — больше точек, но в разумных пределах', () => {
  const coarse = flatten(C, 0.5).length;
  const fine = flatten(C, 0.005).length;
  expect(fine).toBeGreaterThan(coarse);
  expect(fine).toBeLessThan(200);
});

it('flatten: замкнутая петля (первая точка = последней) не зацикливается', () => {
  const poly = flatten([[0, 0], [3, 3], [-3, 3], [0, 0]], 0.05);
  expect(poly.length).toBeGreaterThan(4);
  close(poly[0], [0, 0]);
  close(poly[poly.length - 1], [0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Разбиение нужно, чтобы обрезать путь (нарисовать первые 30% линии графика), склеивать и вычитать фигуры в редакторах, и главное — чтобы рисовать: Canvas, шрифтовые растеризаторы и GPU в итоге превращают кривую в отрезки. Делают это рекурсивным разбиением, пока куски не станут «плоскими».' },
      { title: 'Разбиение — побочный продукт де Кастельжо', text: 'Пока строим уровни для точки B(t), их первые точки — это контрольные точки левой половины, а последние (в обратном порядке) — правой. Никакой новой математики, только запоминаем по дороге.', code: `left.push(level[0]);\nright.push(level[level.length - 1]);` },
      { title: 'Критерий плоскости', text: 'Кривая лежит внутри выпуклой оболочки своих контрольных точек. Если все они ближе tolerance к отрезку «начало — конец», то и вся кривая ближе tolerance — можно заменять отрезком. Расстояние именно до отрезка, а не до прямой: иначе петля с совпавшими концами «плоская».' },
      { title: 'Рекурсия и склейка', text: 'Не плоская — делим пополам и повторяем для каждой половины. Общая точка стыка встречается в обеих ломаных, поэтому у правой отбрасываем первую.', code: `const [l, r] = splitBezier(points, 0.5);\nreturn [...flatten(l, tolerance, depth + 1), ...flatten(r, tolerance, depth + 1).slice(1)];` },
      { title: 'Адаптивность', text: 'На прямых участках разбиений почти нет, на крутых поворотах — много. Равномерная выборка 100 точек тратит их поровну, а адаптивная — там, где видно. Ограничение глубины страхует от вырожденных входов: 2¹⁶ кусков хватит любому экрану.' },
    ],
    mistakes: [
      'Забыть `.reverse()` у правой половины: кривая пойдёт в обратную сторону, и склейка сломается.',
      'Мерить расстояние до бесконечной прямой: у петли с совпавшими концами длина хорды нулевая, и всё деление ломается.',
      'Склеить без `.slice(1)`: точки стыка дублируются, а нулевые отрезки ломают расчёт нормалей у обводки.',
    ],
  },
  hints: [
    'В splitBezier удобно идти по уровням так же, как в де Кастельжо, и класть level[0] в left, а последнюю точку уровня — в right.',
    'Расстояние до отрезка: проекция на прямую, параметр зажать в [0, 1], затем длина до этой точки. Отрезок нулевой длины — расстояние до точки.',
    'flatten(points, tolerance, depth = 0) — третий аргумент для ограничения рекурсии.',
  ],
});

export const catmullRom = exercise({
  id: 'math-catmull-rom',
  title: 'Catmull-Rom: сплайн через точки',
  level: 'M',
  starter: `
// catmullRom(p0, p1, p2, p3, t, alpha = 0.5) -> точка сегмента между p1 и p2 (t = 0 -> p1, t = 1 -> p2).
//   p0 и p3 — соседи, задающие касательные. Точки — [x, y] или [x, y, z].
//   alpha — параметризация: 0 — равномерная, 0.5 — центростремительная (centripetal), 1 — хордовая.
//   Узлы: t0 = 0, t(i+1) = t(i) + |p(i+1) − p(i)| ** alpha (не меньше 1e-6, чтобы совпавшие точки не делили на ноль).
//   Схема Барри — Голдмана: u = t1 + (t2 − t1)·t, три уровня «lerp по узлам»:
//     A1 = mix(p0, p1, t0, t1), A2 = mix(p1, p2, t1, t2), A3 = mix(p2, p3, t2, t3)
//     B1 = mix(A1, A2, t0, t2), B2 = mix(A2, A3, t1, t3)
//     C  = mix(B1, B2, t1, t2)        где mix(a, b, ta, tb) = lerp(a, b, (u − ta) / (tb − ta))
//
// catmullRomSpline(points, alpha = 0.5, steps = 16) -> ломаная через ВСЕ точки:
//   для каждой пары соседних точек — steps шагов (стык не повторять), первая точка — points[0].
//   Соседи за краями — отражения: 2·points[0] − points[1] и 2·points[n−1] − points[n−2].
function catmullRom(p0, p1, p2, p3, t, alpha = 0.5) {
  return null;
}

function catmullRomSpline(points, alpha = 0.5, steps = 16) {
  return null;
}
`,
  solution: `
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const distance = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));

function catmullRom(p0, p1, p2, p3, t, alpha = 0.5) {
  const knot = (a, b) => Math.max(distance(a, b) ** alpha, 1e-6);
  const t0 = 0;
  const t1 = t0 + knot(p0, p1);
  const t2 = t1 + knot(p1, p2);
  const t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const mix = (a, b, ta, tb) => lerp(a, b, (u - ta) / (tb - ta));
  const a1 = mix(p0, p1, t0, t1);
  const a2 = mix(p1, p2, t1, t2);
  const a3 = mix(p2, p3, t2, t3);
  const b1 = mix(a1, a2, t0, t2);
  const b2 = mix(a2, a3, t1, t3);
  return mix(b1, b2, t1, t2);
}

function catmullRomSpline(points, alpha = 0.5, steps = 16) {
  const n = points.length;
  if (n < 2) return points.map((p) => p.slice());
  const reflect = (a, b) => a.map((v, i) => 2 * v - b[i]);
  const p = [reflect(points[0], points[1]), ...points, reflect(points[n - 1], points[n - 2])];
  const out = [points[0].slice()];
  for (let i = 0; i < n - 1; i++) {
    for (let k = 1; k <= steps; k++) out.push(catmullRom(p[i], p[i + 1], p[i + 2], p[i + 3], k / steps, alpha));
  }
  return out;
}
`,
  tests: `${CURVE_HELPERS}
const P = [[0, 0], [1, 2], [3, 1], [4, 4]];
const matrixForm = (p0, p1, p2, p3, t) =>
  p0.map((_, i) => 0.5 * (2 * p1[i] + (-p0[i] + p2[i]) * t + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t * t + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t ** 3));

it('сегмент начинается в p1 и кончается в p2 при любом alpha', () => {
  for (const a of [0, 0.5, 1]) {
    close(catmullRom(...P, 0, a), P[1]);
    close(catmullRom(...P, 1, a), P[2]);
  }
});

it('alpha = 0 — классическая матричная форма Catmull-Rom', () => {
  for (const t of [0.2, 0.5, 0.75]) close(catmullRom(...P, t, 0), matrixForm(...P, t));
});

it('по умолчанию alpha = 0.5, и это не то же самое, что 0', () => {
  close(catmullRom(...P, 0.4), catmullRom(...P, 0.4, 0.5));
  expect(dist(catmullRom(...P, 0.4, 0), catmullRom(...P, 0.4, 0.5))).toBeGreaterThan(1e-3);
});

it('равномерный выбрасывает за короткий сегмент, центростремительный — нет', () => {
  const Q = [[0, 0], [10, 0], [10.5, 0], [20, 0]];
  const maxX = (a) => Math.max(...Array.from({ length: 101 }, (_, i) => catmullRom(...Q, i / 100, a)[0]));
  expect(maxX(0)).toBeGreaterThan(10.55);
  expect(maxX(0.5)).toBeLessThanOrEqual(10.5 + 1e-9);
});

it('совпавшие соседние точки не дают NaN', () => {
  const p = catmullRom([0, 0], [1, 1], [1, 1], [2, 0], 0.5);
  expect(p.every(Number.isFinite)).toBe(true);
});

it('сплайн проходит через все точки, стыки не повторяются', () => {
  const pts = [[0, 0], [2, 3], [5, 1], [6, 4], [9, 0]];
  const poly = catmullRomSpline(pts, 0.5, 8);
  expect(poly.length).toBe(4 * 8 + 1);
  pts.forEach((p, i) => close(poly[i * 8], p));
});

it('две точки — прямая с равными шагами', () => {
  const poly = catmullRomSpline([[0, 0], [4, 0]], 0.5, 4);
  poly.forEach((p, i) => close(p, [i, 0]));
});

it('работает в 3D, шаги по умолчанию — 16', () => {
  const poly = catmullRomSpline([[0, 0, 0], [1, 2, 3], [4, 0, 1]]);
  expect(poly.length).toBe(33);
  close(poly[16], [1, 2, 3]);
  expect(poly[8].length).toBe(3);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Безье управляется точками, через которые кривая не проходит. А дизайнер расставляет точки маршрута камеры, график — точки данных, рисовалка — точки касания пера. Нужна кривая **через** точки: Catmull-Rom. Касательная в каждой точке берётся из соседей, поэтому каждому сегменту нужно 4 точки.' },
      { title: 'Узлы: сколько параметра на отрезок', text: 'Обобщённый Catmull-Rom работает не с t ∈ [0, 1], а с узлами t0…t3 — «временем», когда кривая в каждой точке. Шаг между узлами — расстояние в степени alpha: при 0 все шаги равны, при 0.5 — корень из расстояния.', code: `const knot = (a, b) => Math.max(distance(a, b) ** alpha, 1e-6);\nconst t1 = knot(p0, p1);\nconst t2 = t1 + knot(p1, p2);` },
      { title: 'Пирамида Барри — Голдмана', text: 'Как в де Кастельжо, только lerp идёт «по узлам»: вес — где u между ta и tb. Три уровня — и получаем точку. Нижний уровень проходит через p1 и p2 точно, поэтому сплайн интерполирующий.', code: `const mix = (a, b, ta, tb) => lerp(a, b, (u - ta) / (tb - ta));` },
      { title: 'Края сплайна', text: 'У первого и последнего сегментов нет соседа. Отражение крайней точки через предыдущую даёт естественную касательную: кривая выходит из конца по направлению к следующей точке. Дублировать точку хуже: при alpha > 0 получится нулевой шаг узла.', code: `const reflect = (a, b) => a.map((v, i) => 2 * v - b[i]);` },
      { title: 'Почему 0.5', text: 'Юксел, Шефер и Кейзер (2011) доказали: при alpha = 0.5 внутри сегмента нет петель и острых углов, а кривая держится близко к точкам. Поэтому это значение по умолчанию в Three.js (`curveType: \'centripetal\'`) и в `d3.curveCatmullRom`.' },
    ],
    mistakes: [
      'Использовать формулу матрицы с alpha = 0 для всего: на неравномерно расставленных точках будут петли.',
      'Дублировать крайние точки вместо отражения: при alpha > 0 расстояние 0 даёт деление на ноль в узлах.',
      'Повторять точку стыка в каждом сегменте: в ломаной появятся нулевые отрезки, а длина и нормали пострадают.',
    ],
  },
  hints: [
    'mix(a, b, ta, tb) — это lerp с весом (u − ta) / (tb − ta), где u — текущий параметр на шкале узлов.',
    'Проверьте себя: при alpha = 0 узлы равны 0, 1, 2, 3 и результат должен совпасть с матричной формой.',
    'В сплайне сегмент i использует p[i], p[i + 1], p[i + 2], p[i + 3] из массива с добавленными отражениями.',
  ],
});

export const createPath = exercise({
  id: 'math-create-path',
  title: '🔧 Путь с равномерным движением по длине дуги',
  level: 'S',
  starter: `
// createPath(points, samplesPerSegment = 32) -> {
//   length,              // длина всего пути
//   pointAt(s),          // точка на расстоянии s от начала вдоль кривой (s зажать в [0, length])
//   tangentAt(s),        // единичный вектор направления в этой точке
//   spacedPoints(count), // count + 1 точек на равных расстояниях, от первой до последней
// }
// Путь — центростремительный Catmull-Rom через все points ([x, y]), края — отражения. Функция catmullRom готова.
// Длина дуги: разбейте путь на samplesPerSegment шагов на сегмент, накопите длины ломаной в таблицу,
// для s найдите бинарным поиском нужный шаг и интерполируйте параметр внутри шага.
// Одна точка — путь длины 0: pointAt всегда она, tangentAt — [0, 0].

const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function catmullRom(p0, p1, p2, p3, t) {
  const knot = (a, b) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5, 1e-6);
  const t1 = knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const mix = (a, b, ta, tb) => lerp(a, b, (u - ta) / (tb - ta));
  const a1 = mix(p0, p1, 0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3);
  return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2);
}

function createPath(points, samplesPerSegment = 32) {
  return null;
}
`,
  solution: `
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
function catmullRom(p0, p1, p2, p3, t) {
  const knot = (a, b) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5, 1e-6);
  const t1 = knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const mix = (a, b, ta, tb) => lerp(a, b, (u - ta) / (tb - ta));
  const a1 = mix(p0, p1, 0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3);
  return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2);
}

function createPath(points, samplesPerSegment = 32) {
  const n = points.length;
  if (n < 2) {
    const p = points[0];
    return { length: 0, pointAt: () => p.slice(), tangentAt: () => [0, 0], spacedPoints: (count) => Array.from({ length: count + 1 }, () => p.slice()) };
  }
  const reflect = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const p = [reflect(points[0], points[1]), ...points, reflect(points[n - 1], points[n - 2])];
  const segments = n - 1;
  // u ∈ [0, 1] на весь путь: равные доли на сегмент
  const at = (u) => {
    const x = Math.min(Math.max(u, 0), 1) * segments;
    const i = Math.min(Math.floor(x), segments - 1);
    return catmullRom(p[i], p[i + 1], p[i + 2], p[i + 3], x - i);
  };

  const N = segments * samplesPerSegment;
  const lens = [0];
  let prev = at(0);
  for (let k = 1; k <= N; k++) {
    const q = at(k / N);
    lens.push(lens[k - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1]));
    prev = q;
  }
  const length = lens[N];

  const uAt = (s) => {
    const target = Math.min(Math.max(s, 0), length);
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lens[mid] < target) lo = mid;
      else hi = mid;
    }
    const span = lens[hi] - lens[lo];
    return (lo + (span === 0 ? 0 : (target - lens[lo]) / span)) / N;
  };

  const pointAt = (s) => at(uAt(s));
  const tangentAt = (s) => {
    const u = uAt(s);
    const e = 1e-4;
    const a = at(Math.max(0, u - e));
    const b = at(Math.min(1, u + e));
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return l === 0 ? [0, 0] : [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  const spacedPoints = (count) => Array.from({ length: count + 1 }, (_, i) => pointAt((length * i) / count));

  return { length, pointAt, tangentAt, spacedPoints };
}
`,
  tests: `${CURVE_HELPERS}
const WAVE = [[0, 0], [1, 3], [1.4, 3.2], [5, -1], [8, 2], [8.5, 0]];

it('прямая с равными шагами: длина и точка по расстоянию', () => {
  const path = createPath([[0, 0], [1, 0], [2, 0], [3, 0]]);
  expect(path.length).toBeCloseTo(3, 4);
  close(path.pointAt(1.5), [1.5, 0], 3);
  close(path.tangentAt(1.5), [1, 0], 3);
});

it('прямая с неравными шагами: s — расстояние, а не номер сегмента', () => {
  const path = createPath([[0, 0], [1, 0], [5, 0]]);
  expect(path.length).toBeCloseTo(5, 3);
  close(path.pointAt(3), [3, 0], 2);
});

it('дуга окружности: длина ≈ πr/2', () => {
  const r = 2;
  const pts = Array.from({ length: 7 }, (_, i) => [r * Math.cos((i * Math.PI) / 12), r * Math.sin((i * Math.PI) / 12)]);
  expect(createPath(pts).length).toBeCloseTo(Math.PI, 2);
});

it('s зажимается в [0, length]', () => {
  const path = createPath(WAVE);
  close(path.pointAt(-5), WAVE[0], 6);
  close(path.pointAt(1e9), WAVE[WAVE.length - 1], 6);
});

it('spacedPoints: равные расстояния, хотя сегменты разной длины', () => {
  // сегменты ≈ 1.4 и 5.1: по равным долям параметра шаги отличались бы в разы
  const P = [[0, 0], [1, 1], [6, 2], [7, 1], [12, 0]];
  const path = createPath(P);
  const pts = path.spacedPoints(40);
  expect(pts.length).toBe(41);
  close(pts[0], P[0], 6);
  close(pts[40], P[4], 6);
  const steps = pts.slice(1).map((p, i) => dist(p, pts[i]));
  const avg = steps.reduce((a, b) => a + b, 0) / steps.length;
  for (const d of steps) expect(Math.abs(d - avg) / avg).toBeLessThan(0.03);
  expect((avg * 40) / path.length).toBeGreaterThan(0.99);
});

it('путь проходит через все точки', () => {
  const pts = createPath(WAVE).spacedPoints(600);
  for (const p of WAVE) expect(Math.min(...pts.map((q) => dist(p, q)))).toBeLessThan(0.05);
});

it('tangentAt — единичный и смотрит вдоль движения', () => {
  const path = createPath(WAVE);
  for (const s of [0.5, 3, 7, path.length - 0.1]) {
    const tng = path.tangentAt(s);
    expect(Math.hypot(...tng)).toBeCloseTo(1, 4);
    const a = path.pointAt(s);
    const b = path.pointAt(s + 0.01);
    expect(tng[0] * (b[0] - a[0]) + tng[1] * (b[1] - a[1])).toBeGreaterThan(0);
  }
});

it('одна точка — путь нулевой длины', () => {
  const path = createPath([[2, 3]]);
  expect(path.length).toBe(0);
  close(path.pointAt(5), [2, 3]);
  close(path.tangentAt(0), [0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Камера по маршруту, машинка по трассе, буква по контуру, «бегущая» обводка — везде нужна постоянная скорость. Но параметр сплайна — не расстояние: каждый сегмент получает равную долю, а внутри сегмента скорость тоже плавает. Это `getPointAt` и `getSpacedPoints` из Three.js и `getPointAtLength` из SVG.' },
      { title: 'Параметр всего пути', text: 'Склеиваем сегменты в одну функцию u ∈ [0, 1]: целая часть `u · segments` — номер сегмента, дробная — t внутри него. Последний сегмент забирает u = 1.', code: `const x = Math.min(Math.max(u, 0), 1) * segments;\nconst i = Math.min(Math.floor(x), segments - 1);\nreturn catmullRom(p[i], p[i + 1], p[i + 2], p[i + 3], x - i);` },
      { title: 'Таблица длин', text: 'Аналитической формулы длины кубической кривой нет (интеграл от корня из многочлена). Поэтому считаем один раз ломаную из N точек и копим длины: `lens[k]` — путь до u = k / N. Последний элемент — длина пути.', code: `lens.push(lens[k - 1] + Math.hypot(q[0] - prev[0], q[1] - prev[1]));` },
      { title: 'Обратная функция: s → u', text: 'Таблица возрастает, поэтому нужный шаг ищется бинарным поиском за log N. Внутри шага интерполируем линейно — ошибка меньше, чем разница между ломаной и кривой. Это работает на каждом кадре без пересчёта таблицы.', code: `while (hi - lo > 1) {\n  const mid = (lo + hi) >> 1;\n  if (lens[mid] < target) lo = mid; else hi = mid;\n}` },
      { title: 'Касательная', text: 'Направление — разность двух близких точек, нормализованная. Можно брать и производную сегмента, но разность проще и подходит для любых кривых. На концах сдвигаем окно внутрь, чтобы не выйти за [0, 1].' },
    ],
    mistakes: [
      'Использовать u = s / length напрямую: это равномерный параметр, а не расстояние, — скорость будет скакать.',
      'Пересчитывать таблицу на каждый вызов pointAt: в анимации это 60 раз в секунду × N вычислений кривой.',
      'Брать мало точек в таблице на длинных извилистых сегментах: ломаная срезает углы, и длина занижается.',
      'Не зажимать s: при s > length бинарный поиск возвращает мусор, а объект улетает за конец пути.',
    ],
  },
  hints: [
    'N = (points.length − 1) · samplesPerSegment; lens[0] = 0, lens[k] — длина ломаной до at(k / N).',
    'Бинарный поиск: найдите lo, hi = lo + 1 такие, что lens[lo] < s ≤ lens[hi], затем u = (lo + доля) / N.',
    'tangentAt: две точки at(u ± 1e-4), разность, нормализация.',
  ],
});

export const pathRunner = playground({
  id: 'math-path-runner',
  title: 'Путь через точки: по параметру против по длине',
  env: 'react',
  code: `
import { useEffect, useRef, useState } from 'react';

// Тяните точки мышью. Красный бегун идёт по параметру t, зелёный — по длине дуги.
const W = 360, H = 240;

const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function catmullRom(p0, p1, p2, p3, t, alpha) {
  const knot = (a, b) => Math.max(Math.hypot(b[0] - a[0], b[1] - a[1]) ** alpha, 1e-6);
  const t1 = knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
  const u = t1 + (t2 - t1) * t;
  const mix = (a, b, ta, tb) => lerp(a, b, (u - ta) / (tb - ta));
  const a1 = mix(p0, p1, 0, t1), a2 = mix(p1, p2, t1, t2), a3 = mix(p2, p3, t2, t3);
  return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2);
}

function makePath(points, alpha) {
  const n = points.length;
  const reflect = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
  const p = [reflect(points[0], points[1]), ...points, reflect(points[n - 1], points[n - 2])];
  const at = (u) => {
    const x = Math.min(Math.max(u, 0), 1) * (n - 1);
    const i = Math.min(Math.floor(x), n - 2);
    return catmullRom(p[i], p[i + 1], p[i + 2], p[i + 3], x - i, alpha);
  };
  const N = (n - 1) * 40;
  const lens = [0];
  for (let k = 1; k <= N; k++) {
    const a = at((k - 1) / N), b = at(k / N);
    lens.push(lens[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const byLength = (f) => {
    const s = f * lens[N];
    let lo = 0, hi = N;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (lens[m] < s) lo = m; else hi = m; }
    const span = lens[hi] - lens[lo] || 1;
    return at((lo + (s - lens[lo]) / span) / N);
  };
  return { at, byLength, length: lens[N] };
}

export default function App() {
  const canvas = useRef(null);
  const [points, setPoints] = useState([[30, 200], [90, 40], [110, 50], [220, 200], [320, 60], [340, 120]]);
  const [alpha, setAlpha] = useState(0.5);
  const drag = useRef(-1);

  useEffect(() => {
    const ctx = canvas.current.getContext('2d');
    const path = makePath(points, alpha);
    let raf;
    const draw = (now) => {
      const f = (now / 4000) % 1;
      ctx.clearRect(0, 0, W, H);
      ctx.strokeStyle = '#64748b';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      points.forEach((p, i) => (i ? ctx.lineTo(...p) : ctx.moveTo(...p)));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#60a5fa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 300; i++) { const p = path.at(i / 300); i ? ctx.lineTo(...p) : ctx.moveTo(...p); }
      ctx.stroke();
      for (const p of points) { ctx.fillStyle = '#e5e7eb'; ctx.beginPath(); ctx.arc(p[0], p[1], 6, 0, 7); ctx.fill(); }
      const runners = [[path.at(f), '#f87171'], [path.byLength(f), '#34d399']];
      for (const [p, color] of runners) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, 7); ctx.fill(); }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [points, alpha]);

  const pos = (e) => {
    const r = canvas.current.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H];
  };

  return (
    <div style={{ display: 'grid', gap: 8, maxWidth: W }}>
      <canvas
        ref={canvas}
        width={W}
        height={H}
        style={{ background: '#111827', borderRadius: 6, maxWidth: '100%', touchAction: 'none' }}
        onPointerDown={(e) => {
          const [x, y] = pos(e);
          drag.current = points.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) < 12);
          if (drag.current >= 0) e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          const i = drag.current;
          if (i < 0) return;
          const next = pos(e);
          setPoints((ps) => ps.map((p, j) => (j === i ? next : p)));
        }}
        onPointerUp={() => (drag.current = -1)}
      />
      <label>
        alpha {alpha} <input type="range" min={0} max={1} step={0.5} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} />
      </label>
      <p style={{ opacity: 0.7, margin: 0 }}>
        Красный — по параметру: замедляется у близких точек. Зелёный — по длине дуги. Сдвиньте две точки вплотную при alpha = 0 —
        появится петля; при 0.5 её нет.
      </p>
    </div>
  );
}
`,
});
