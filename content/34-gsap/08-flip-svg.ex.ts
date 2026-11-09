import { exercise, playground, quiz } from '../../src/data/types';

// Что нарисует SVG при заданных stroke-dasharray и stroke-dashoffset: закрашенные участки пути.
// Нужна тестам: так проверяется результат, а не конкретные числа (у каждого решения они могут быть свои).
const PAINT = String.raw`
const painted = (length, dasharray, dashoffset) => {
  const pattern = dasharray.length % 2 ? [...dasharray, ...dasharray] : dasharray;
  const period = pattern.reduce((a, b) => a + b, 0);
  if (!(period > 0)) return [[0, length]]; // узора нет — линия сплошная
  const out = [];
  for (let n = Math.floor((-dashoffset - length) / period) - 1; n <= Math.ceil((length - dashoffset) / period) + 1; n++) {
    let at = n * period - dashoffset;
    pattern.forEach((size, i) => {
      if (i % 2 === 0) {
        const a = Math.max(at, 0);
        const b = Math.min(at + size, length);
        if (b - a > 1e-6) out.push([a, b]);
      }
      at += size;
    });
  }
  out.sort((x, y) => x[0] - y[0]);
  const merged = [];
  for (const r of out) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1] + 1e-6) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
};
const numbers = (s) => s.split(/[ ,]+/).filter(Boolean).map(parseFloat);
const NS = 'http://www.w3.org/2000/svg';
// В тестовой среде нет геометрии SVG: длину пути подставляем сами
const makePath = (length) => {
  const svg = document.createElementNS(NS, 'svg');
  const p = document.createElementNS(NS, 'path');
  p.setAttribute('d', 'M0 0 L' + length + ' 0');
  svg.append(p);
  document.body.append(svg);
  p.getTotalLength = () => length;
  return p;
};
const paintedNow = (p, length) => painted(length, numbers(p.style.strokeDasharray), parseFloat(p.style.strokeDashoffset));
const close = (ranges, expected) => {
  expect(ranges).toHaveLength(expected.length);
  ranges.forEach((r, i) => {
    expect(r[0]).toBeCloseTo(expected[i][0], 1);
    expect(r[1]).toBeCloseTo(expected[i][1], 1);
  });
};
afterEach(() => {
  document.body.innerHTML = '';
});
`;

export const flipOrderQuiz = quiz({
  id: 'gsap-flip-order-quiz',
  level: 'M',
  question: 'В каком порядке нужно вызывать `Flip.getState`, менять DOM и `Flip.from`, чтобы элементы плавно переехали на новые места?',
  options: [
    {
      text: '`getState` → поменять DOM (порядок, классы, родителя) → `Flip.from(state)`',
      correct: true,
      explain:
        'Flip сравнивает два снимка: «как было» (`getState`) и «как стало» (он сам снимает положение в момент `Flip.from`). Поэтому снимок «как было» нужно сделать **до** перестановки, а `from` вызвать **после**: он вернёт элементы в старые места через трансформации и проиграет переезд к новым.',
    },
    {
      text: 'Поменять DOM → `getState` → `Flip.from(state)`',
      explain: 'Снимок сделан уже после перестановки: «было» и «стало» совпадают, переезжать нечему, анимации не будет.',
    },
    {
      text: '`getState` → `Flip.from(state)` → поменять DOM',
      explain: '`Flip.from` в этот момент видит, что ничего не поменялось: DOM ещё прежний. Анимация построится по нулевой разнице.',
    },
    {
      text: 'Порядок не важен: Flip следит за изменениями DOM сам',
      explain: 'Flip ничего не отслеживает. Это функция двух снимков: что их разница, то и анимируется. Первый снимок обязан сделать вы.',
    },
  ],
});

export const morphQuiz = quiz({
  id: 'gsap-morph-quiz',
  level: 'M',
  question: 'Звезда с десятью вершинами превращается в круг, нарисованный четырьмя кривыми. Что сделает MorphSVG, чтобы переход был плавным?',
  options: [
    {
      text: 'Добавит точки на кривых, чтобы у обеих фигур стало поровну точек, и будет двигать каждую точку к «парной» (какую пару выбрать, подскажет `shapeIndex`)',
      correct: true,
      explain:
        'Плавно сдвинуть можно только точку к точке. Поэтому у фигур должно быть поровну точек: у той, где их меньше, добавляются новые точки на ту же линию (форма не меняется). Потом точки сопоставляются по порядку; если пары выбраны неудачно (фигура «выворачивается»), порядок сдвигают параметром `shapeIndex`.',
    },
    {
      text: 'Растянет и повернёт звезду, пока она не станет похожа на круг',
      explain: 'Масштаб и поворот не меняют число углов: звезда остаётся звездой. Морфинг двигает **каждую точку контура** к своей цели, поэтому он умеет менять форму.',
    },
    {
      text: 'Плавно сменит прозрачность: звезда растворится, а круг проявится',
      explain: 'Это перекрёстное растворение (cross-fade), а не морфинг. MorphSVG меняет сам контур.',
    },
    {
      text: 'Ничего: плагин работает только с фигурами с одинаковым числом точек',
      explain: 'Наоборот: выравнивание числа точек — одна из главных задач плагина, ради неё его и берут.',
    },
  ],
});

export const pointsToPathEx = exercise({
  id: 'gsap-points-to-path',
  title: 'Генератор: точки в строку path',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
gsap.registerPlugin(MotionPathPlugin);

// pointsToPath(points, { closed, smooth }) -> строка d. points — массив [x, y].
//   Строка начинается с 'M x y' (первая точка).
//   smooth: false — ломаная: на каждую следующую точку 'L x y'.
//   smooth: true (по умолчанию) — плавная кривая через все точки: на каждый отрезок p1 → p2 одна кубическая 'C c1x c1y c2x c2y x y',
//     где c1 = p1 + (p2 - p0) / 6, c2 = p2 - (p3 - p1) / 6 (p0 — точка перед p1, p3 — после p2).
//     У незамкнутой линии за краем берётся сама крайняя точка (p0 для первого отрезка равна p1, p3 для последнего равна p2).
//   closed: true — добавить отрезок от последней точки к первой, соседи берутся по кругу, в конце ' Z'.
//   Числа округляйте до десятых: Math.round(n * 10) / 10.
export function pointsToPath(points, { closed = false, smooth = true } = {}) {
  return '';
}
`,
  solution: `
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
gsap.registerPlugin(MotionPathPlugin);

export function pointsToPath(points, { closed = false, smooth = true } = {}) {
  if (points.length === 0) return '';
  const n = points.length;
  const r = (v) => Math.round(v * 10) / 10;
  let d = 'M' + r(points[0][0]) + ' ' + r(points[0][1]);
  const at = (i) => (closed ? points[(i + n) % n] : points[Math.min(Math.max(i, 0), n - 1)]);
  const count = closed ? n : n - 1;
  for (let i = 0; i < count; i++) {
    const p1 = at(i);
    const p2 = at(i + 1);
    if (!smooth) {
      d += ' L' + r(p2[0]) + ' ' + r(p2[1]);
      continue;
    }
    const p0 = at(i - 1);
    const p3 = at(i + 2);
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ' C' + [c1[0], c1[1], c2[0], c2[1], p2[0], p2[1]].map(r).join(' ');
  }
  return closed ? d + ' Z' : d;
}
`,
  tests: String.raw`
const PTS = [[10, 100], [60, 20], [120, 90], [180, 30]];
const segs = (d) => {
  const raw = MotionPathPlugin.stringToRawPath(d)[0];
  const out = [];
  for (let i = 0; i + 7 < raw.length; i += 6) out.push(raw.slice(i, i + 8));
  return out;
};

it('ломаная', () => {
  expect(pointsToPath(PTS, { smooth: false })).toBe('M10 100 L60 20 L120 90 L180 30');
  expect(pointsToPath(PTS, { smooth: false, closed: true })).toBe('M10 100 L60 20 L120 90 L180 30 L10 100 Z');
});

it('пустой список и одна точка', () => {
  expect(pointsToPath([])).toBe('');
  expect(pointsToPath([[5, 6]])).toBe('M5 6');
});

it('плавная кривая начинается в первой точке и проходит через все', () => {
  const d = pointsToPath(PTS);
  expect(d.startsWith('M10 100 C')).toBe(true);
  const s = segs(d);
  expect(s).toHaveLength(3);
  s.forEach((seg, i) => {
    expect([seg[0], seg[1]]).toEqual(PTS[i]);
    expect([seg[6], seg[7]]).toEqual(PTS[i + 1]);
  });
});

it('контрольные точки по формуле: внутренний отрезок', () => {
  const s = segs(pointsToPath(PTS))[1];
  expect(s[2]).toBeCloseTo(60 + (120 - 10) / 6, 1);
  expect(s[3]).toBeCloseTo(20 + (90 - 100) / 6, 1);
  expect(s[4]).toBeCloseTo(120 - (180 - 60) / 6, 1);
  expect(s[5]).toBeCloseTo(90 - (30 - 20) / 6, 1);
});

it('на краях соседом служит сама крайняя точка', () => {
  const s = segs(pointsToPath(PTS));
  expect(s[0][2]).toBeCloseTo(10 + (60 - 10) / 6, 1);
  expect(s[0][3]).toBeCloseTo(100 + (20 - 100) / 6, 1);
  expect(s[2][4]).toBeCloseTo(180 - (180 - 120) / 6, 1);
  expect(s[2][5]).toBeCloseTo(30 - (30 - 90) / 6, 1);
});

it('замкнутая: столько кривых, сколько точек, соседи по кругу, в конце Z', () => {
  const d = pointsToPath(PTS, { closed: true });
  expect(d.endsWith(' Z')).toBe(true);
  const s = segs(d);
  expect(s).toHaveLength(4);
  expect([s[3][6], s[3][7]]).toEqual(PTS[0]);
  expect(s[0][2]).toBeCloseTo(10 + (60 - 180) / 6, 1);
  expect(s[0][3]).toBeCloseTo(100 + (20 - 30) / 6, 1);
});

it('числа округляются до десятых', () => {
  const d = pointsToPath([[0, 0], [10, 3], [20, 0]]);
  for (const t of d.match(/-?\d+\.?\d*/g)) expect(t).toMatch(/^-?\d+(\.\d)?$/);
});

it('прямая через три точки остаётся прямой', () => {
  const s = segs(pointsToPath([[0, 0], [50, 50], [100, 100]]));
  for (const seg of s) {
    expect(seg[2] - seg[3]).toBeCloseTo(0, 1);
    expect(seg[4] - seg[5]).toBeCloseTo(0, 1);
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое строка d', text: 'Это короткий язык команд: `M x y` — «перейти в точку», `L x y` — «провести прямую», `C c1x c1y c2x c2y x y` — «провести кубическую кривую Безье» с двумя контрольными точками, `Z` — «замкнуть». Генератор только превращает массив точек в такие команды.' },
      { title: 'Ломаная', text: 'Проще всего: `M` для первой точки и `L` для каждой следующей. Замкнутая добавляет `L` к первой точке и `Z`.' },
      { title: 'Плавная кривая через точки', text: 'У кривой Безье в точке p1 направление касательной задают контрольные точки. Чтобы линия плавно проходила через все точки, направление в p1 берут вдоль прямой от предыдущей точки p0 к следующей p2, а длину делают в шестую часть расстояния: `c1 = p1 + (p2 − p0) / 6`. Зеркально для второй: `c2 = p2 − (p3 − p1) / 6`. Это формула Катмулла — Рома.', code: `c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]` },
      { title: 'Края', text: 'У первого отрезка нет «предыдущей» точки, у последнего нет «следующей»: берём вместо них саму крайнюю точку (`Math.min`/`Math.max` по индексу). У замкнутой фигуры соседи берутся по кругу: `(i + n) % n`.' },
    ],
    mistakes: [
      'Забыть, что у замкнутой фигуры отрезков столько же, сколько точек (есть замыкающий).',
      'Взять `/ 3` вместо `/ 6`: кривая «раздувается» и выходит за точки.',
      'Не округлять числа: строка получается длинной и нечитаемой (`60.00000000000001`).',
    ],
  },
  hints: [
    'Сначала сделайте ломаную, потом добавьте режим smooth.',
    'Функция `at(i)` вернёт точку по индексу с учётом края или круга: упростит формулы.',
    'Тест разбирает вашу строку настоящим разборщиком GSAP: проверьте, что команды написаны с пробелами.',
  ],
});

export const drawIn = exercise({
  id: 'gsap-draw-in',
  title: 'Линия рисуется на глазах',
  level: 'J',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
gsap.registerPlugin(DrawSVGPlugin);

// drawIn(path) -> твин на паузе. path — SVG-линия (<path>).
// За 1 секунду (ease 'none') линия «вырисовывается» от начала до конца: сначала не видна совсем, в конце видна целиком.
// Сейчас линия видна всё время: анимации рисования нет.
export function drawIn(path) {
  return gsap.from(path, { duration: 1, ease: 'none', paused: true });
}
`,
  solution: `
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
gsap.registerPlugin(DrawSVGPlugin);

export function drawIn(path) {
  return gsap.from(path, { drawSVG: 0, duration: 1, ease: 'none', paused: true });
}
`,
  tests:
    PAINT +
    String.raw`
gsap.defaults({ lazy: false });

it('в начале не видно ничего, в конце видна вся линия', () => {
  const p = makePath(100);
  const tween = drawIn(p);
  tween.progress(0);
  close(paintedNow(p, 100), []);
  tween.progress(1);
  close(paintedNow(p, 100), [[0, 100]]);
});

it('линия растёт от начала: на середине видна первая половина', () => {
  const p = makePath(100);
  const tween = drawIn(p);
  tween.progress(0.5);
  close(paintedNow(p, 100), [[0, 50]]);
  tween.progress(0.25);
  close(paintedNow(p, 100), [[0, 25]]);
});

it('работает на путях другой длины', () => {
  const p = makePath(240);
  const tween = drawIn(p);
  tween.progress(0.5);
  close(paintedNow(p, 240), [[0, 120]]);
});

it('это твин на паузе длительностью 1 с', () => {
  const tween = drawIn(makePath(100));
  expect(tween.paused()).toBe(true);
  expect(tween.duration()).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Как SVG рисует линию частями', text: 'У линии (`stroke`) есть свойства `stroke-dasharray` (чередование «штрих, пробел») и `stroke-dashoffset` (на сколько сдвинут узор). Если и штрих, и пробел равны длине пути, то при смещении 0 на пути лежит штрих (линия видна целиком), а при смещении, равном длине, — пробел (не видно ничего). Меняя смещение между ними, «вырисовывают» линию. Считать всё это руками не нужно: `DrawSVGPlugin` делает это за вас.' },
      { title: 'Свойство drawSVG', text: 'Плагин добавляет `drawSVG`: часть пути, которая видна. `"20% 80%"` — участок от 20% до 80% длины. Одно значение `"60%"` — от начала до 60%. Значение `0` — ничего не видно.', code: `gsap.set(path, { drawSVG: '20% 80%' })` },
      { title: 'from', text: '`gsap.from` анимирует **от** указанного значения **к** текущему: сейчас путь виден целиком (100%), значит `from({ drawSVG: 0 })` идёт от «ничего» к «всё». Поэтому в начале линия не видна, в конце видна целиком, а посередине — первая половина.' },
      { title: 'Подключение плагина', text: 'Плагин нужно зарегистрировать один раз: `gsap.registerPlugin(DrawSVGPlugin)`. Без этого свойство `drawSVG` будет просто неизвестным и ничего не сделает: частая причина «анимация не работает».' },
    ],
    mistakes: [
      'Забыть `registerPlugin`: `drawSVG` молча игнорируется.',
      'Анимировать `to` вместо `from` и получить обратный порядок: линия исчезает вместо того, чтобы появляться.',
      'Рисовать фигуру с `stroke-linecap: round`: в `0%` на месте старта остаётся точка-колпачок. DrawSVG прячет её, но свои собственные `dasharray` покажут её (см. следующую задачу).',
    ],
  },
  hints: [
    'Нужно свойство `drawSVG` в параметрах `gsap.from`.',
    'Какое значение `drawSVG` означает «ничего не видно»?',
    'Проверка: на прогрессе 0.5 видна первая половина линии.',
  ],
});

export const dashesEx = exercise({
  id: 'gsap-dashes-for',
  title: 'Штрихи и смещение для куска линии',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
gsap.registerPlugin(DrawSVGPlugin);

// dashesFor(length, from, to) -> { dasharray: [штрих, пробел], dashoffset }.
// length — длина пути в пикселях, from и to — доли от 0 до 1: нужно, чтобы SVG закрасил только участок от from до to.
//
// Как SVG красит: узор «штрих, пробел» повторяется вдоль пути; stroke-dashoffset сдвигает его начало
// (положительное смещение сдвигает узор назад, отрицательное — вперёд).
//   Значения за пределами 0..1 обрезаются; если to меньше from, ничего не видно; from === to — тоже.
//   Пробел должен быть не меньше остатка пути после штриха, чтобы следующий штрих не попал на путь.
export function dashesFor(length, from, to) {
  return { dasharray: [length, length], dashoffset: 0 };
}
`,
  solution: `
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
gsap.registerPlugin(DrawSVGPlugin);

export function dashesFor(length, from, to) {
  const a = Math.min(Math.max(from, 0), 1);
  const b = Math.min(Math.max(to, a), 1);
  const visible = (b - a) * length;
  return { dasharray: [visible, length - visible + 0.1], dashoffset: -a * length };
}
`,
  tests:
    PAINT +
    String.raw`
const see = (length, from, to) => {
  const { dasharray, dashoffset } = dashesFor(length, from, to);
  return painted(length, dasharray, dashoffset);
};

it('участок 20–80 из 100: штрих 60, смещение −20', () => {
  const { dasharray, dashoffset } = dashesFor(100, 0.2, 0.8);
  expect(dasharray[0]).toBeCloseTo(60, 6);
  expect(dashoffset).toBeCloseTo(-20, 6);
  close(see(100, 0.2, 0.8), [[20, 80]]);
});

it('закрашен ровно нужный участок на разных длинах', () => {
  close(see(250, 0.5, 1), [[125, 250]]);
  close(see(250, 0.1, 0.35), [[25, 87.5]]);
  close(see(73.5, 0.33, 0.9), [[24.255, 66.15]]);
  close(see(100, 0, 0.4), [[0, 40]]);
});

it('весь путь и пустой участок', () => {
  close(see(100, 0, 1), [[0, 100]]);
  close(see(100, 0.3, 0.3), []);
  close(see(100, 0.7, 0.2), []);
});

it('значения за пределами 0..1 обрезаются', () => {
  close(see(100, -0.5, 0.5), [[0, 50]]);
  close(see(100, 0.5, 3), [[50, 100]]);
});

it('в узоре нет отрицательных длин: браузер отбросит такой узор и нарисует сплошную линию', () => {
  for (const [from, to] of [[0.7, 0.2], [2, 3], [-1, -0.5], [0, 0], [0.2, 0.8], [1, 1]]) {
    for (const v of dashesFor(100, from, to).dasharray) expect(v).toBeGreaterThanOrEqual(0);
  }
  close(see(100, 2, 3), []);
});

it('штрих не повторяется внутри пути', () => {
  for (const [from, to] of [[0, 0.1], [0.45, 0.55], [0.9, 1], [0, 0.99]]) {
    expect(see(100, from, to)).toHaveLength(1);
  }
});

it('совпадает с настоящим DrawSVGPlugin', () => {
  for (const [length, from, to] of [[100, 0.2, 0.8], [250, 0.1, 0.35], [73.5, 0.33, 0.9], [100, 0, 1], [100, 0, 0], [180, 0.6, 0.95]]) {
    const p = makePath(length);
    gsap.set(p, { drawSVG: from * 100 + '% ' + to * 100 + '%' });
    const real = paintedNow(p, length);
    const mine = see(length, from, to);
    expect(mine, JSON.stringify([length, from, to])).toHaveLength(real.length);
    mine.forEach((r, i) => {
      expect(r[0]).toBeCloseTo(real[i][0], 0);
      expect(r[1]).toBeCloseTo(real[i][1], 0);
    });
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Что красит SVG', text: 'Узор `stroke-dasharray: 60 40` — «60 px закрашено, 40 px пусто», дальше повтор. У пути длиной 100 так выйдет `[0, 60]` закрашено, `[60, 100]` пусто. Нам нужен кусок не с самого начала, а с места `from`.' },
      { title: 'Штрих и пробел', text: 'Длина закрашенного куска — `(to − from) · length`. Это и есть штрих. Пробел делаем таким, чтобы остаток пути гарантированно оказался пустым: `length − штрих` (плюс крошечный запас, чтобы погрешность чисел не дала второй штрих в самом конце).', code: `dasharray: [visible, length - visible + 0.1]` },
      { title: 'Смещение', text: 'Узор начинается с нуля пути, а нужно с `from · length`. `stroke-dashoffset` сдвигает узор: **отрицательное** значение двигает его вперёд по пути. Поэтому `dashoffset = −from · length`. Для участка 20–80 из 100 получается `−20`: штрих начинается на 20.', code: `dashoffset: -a * length` },
      { title: 'Края', text: 'Доли обрезаем до 0..1, а `to` не бывает меньше `from`: тогда штрих нулевой и ничего не видно. Именно эту работу делает DrawSVG внутри свойства `drawSVG`; тест сверяет закрашенные участки с настоящим плагином (не сами числа: у них свои запасы на погрешность).' },
    ],
    mistakes: [
      'Положительное смещение вместо отрицательного: участок уезжает назад, и вместо 20–80 виден 100–60 с зацикливанием.',
      'Пробел короче остатка пути: в конце появляется второй штрих.',
      'Не обрезать `from` и `to`: при `from = −0.5` штрих начинается раньше пути и «съедает» начало.',
    ],
  },
  hints: [
    'Штрих = `(to − from) · length`; `to` не меньше `from`, оба в пределах 0..1.',
    'Пробел: `length − штрих` или чуть больше.',
    'Смещение: узор нужно сдвинуть вперёд на `from · length`; в какую сторону для этого меняется `dashoffset`?',
  ],
});

// Общий код для задач про путь: заготовка и решение пользуются одними и теми же помощниками
const PATH_HELPERS = String.raw`
// segmentsOf(raw): путь GSAP (rawPath) — массив чисел: x0, y0, затем по шесть чисел на каждую кривую (c1x, c1y, c2x, c2y, x, y).
// Возвращает кривые по восемь чисел: [x0, y0, c1x, c1y, c2x, c2y, x1, y1].
function segmentsOf(raw) {
  const out = [];
  for (let i = 0; i + 7 < raw.length; i += 6) out.push(raw.slice(i, i + 8));
  return out;
}

// bezierAt(seg, t): точка кубической кривой Безье при параметре t от 0 до 1.
function bezierAt(s, t) {
  const u = 1 - t;
  return {
    x: u * u * u * s[0] + 3 * u * u * t * s[2] + 3 * u * t * t * s[4] + t * t * t * s[6],
    y: u * u * u * s[1] + 3 * u * u * t * s[3] + 3 * u * t * t * s[5] + t * t * t * s[7],
  };
}
`;

export const pointOnPathEx = exercise({
  id: 'gsap-point-on-path',
  title: 'Точка на пути по доле длины',
  level: 'M',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
gsap.registerPlugin(MotionPathPlugin);
${PATH_HELPERS}
// pointAtProgress(raw, progress) -> { x, y, angle }. Точка на пути при доле progress (0..1) его ДЛИНЫ.
//   angle — направление движения в градусах: 0 — вправо, 90 — вниз (atan2(dy, dx)).
// Движение по доле длины отличается от «равных шагов параметра t»: на кривой t идёт неравномерно.
// Сейчас движение по t первой кривой: оно ускоряется и замедляется, а на втором участке вообще не доходит.
export function pointAtProgress(raw, progress) {
  const segs = segmentsOf(raw);
  const p = bezierAt(segs[0], progress);
  return { x: p.x, y: p.y, angle: 0 };
}
`,
  solution: `
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
gsap.registerPlugin(MotionPathPlugin);
${PATH_HELPERS}
export function pointAtProgress(raw, progress) {
  const SAMPLES = 200;
  const segs = segmentsOf(raw);

  // Длина каждой кривой: сумма коротких отрезков между точками при равных шагах t
  const lengthOf = (seg) => {
    let sum = 0;
    let prev = bezierAt(seg, 0);
    for (let i = 1; i <= SAMPLES; i++) {
      const q = bezierAt(seg, i / SAMPLES);
      sum += Math.hypot(q.x - prev.x, q.y - prev.y);
      prev = q;
    }
    return sum;
  };
  const lengths = segs.map(lengthOf);
  const total = lengths.reduce((a, b) => a + b, 0);

  // Какая кривая и сколько пройти по ней
  let rest = Math.min(Math.max(progress, 0), 1) * total;
  let index = 0;
  while (index < segs.length - 1 && rest > lengths[index]) rest -= lengths[index++];
  const seg = segs[index];

  // Находим t, при котором пройдено rest: идём по отрезкам и доливаем остаток
  let t = 1;
  let walked = 0;
  let prev = bezierAt(seg, 0);
  for (let i = 1; i <= SAMPLES; i++) {
    const q = bezierAt(seg, i / SAMPLES);
    const step = Math.hypot(q.x - prev.x, q.y - prev.y);
    if (walked + step >= rest) {
      t = (i - 1 + (step ? (rest - walked) / step : 0)) / SAMPLES;
      break;
    }
    walked += step;
    prev = q;
  }

  const at = bezierAt(seg, t);
  const before = bezierAt(seg, Math.max(t - 0.001, 0));
  const after = bezierAt(seg, Math.min(t + 0.001, 1));
  return { x: at.x, y: at.y, angle: (Math.atan2(after.y - before.y, after.x - before.x) * 180) / Math.PI };
}
`,
  tests: String.raw`
const close = (a, b, digits = 1) => expect(a).toBeCloseTo(b, digits);

it('прямая линия с неравномерным t: по длине середина — это 50', () => {
  // обе контрольные точки в начале: x(t) = 100 · t³, по t середина была бы 12.5
  const raw = [0, 0, 0, 0, 0, 0, 100, 0];
  const mid = pointAtProgress(raw, 0.5);
  close(mid.x, 50);
  close(mid.y, 0);
  close(mid.angle, 0);
  close(pointAtProgress(raw, 0.25).x, 25);
  close(pointAtProgress(raw, 0.9).x, 90);
});

it('начало и конец пути', () => {
  const raw = [10, 20, 40, 20, 80, 60, 100, 100];
  const a = pointAtProgress(raw, 0);
  const b = pointAtProgress(raw, 1);
  close(a.x, 10);
  close(a.y, 20);
  close(b.x, 100);
  close(b.y, 100);
  const out = pointAtProgress(raw, 2);
  close(out.x, 100);
  const before = pointAtProgress(raw, -1);
  close(before.x, 10);
});

it('несколько кривых разной длины: доля считается от общей длины', () => {
  // первая кривая длиной 10, вторая 100: на доле 10/110 мы ровно на стыке
  const raw = [0, 0, 0, 0, 10, 0, 10, 0, 10, 0, 110, 0, 110, 0];
  close(pointAtProgress(raw, 10 / 110).x, 10, 0);
  close(pointAtProgress(raw, 0.5).x, 55, 0);
  close(pointAtProgress(raw, 1).x, 110, 0);
});

it('угол касательной: вправо 0, вниз 90, по диагонали 45', () => {
  close(pointAtProgress([0, 0, 0, 0, 100, 0, 100, 0], 0.5).angle, 0);
  close(pointAtProgress([0, 0, 0, 0, 0, 100, 0, 100], 0.5).angle, 90);
  close(pointAtProgress([0, 0, 0, 0, 100, 100, 100, 100], 0.5).angle, 45);
  close(pointAtProgress([100, 0, 100, 0, 0, 0, 0, 0], 0.5).angle, 180, 0);
});

it('совпадает с MotionPathPlugin на изогнутых путях (допуск 1% длины)', () => {
  const paths = ['M0 0 C0 200 300 200 300 0 C300 -100 100 -100 50 50', 'M10 10 C100 0 200 300 300 100', 'M0 0 C50 100 150 -100 200 0 C250 100 350 100 400 0'];
  for (const d of paths) {
    const raw = MotionPathPlugin.stringToRawPath(d)[0];
    const total = segmentsOf(raw).reduce((sum, seg) => {
      let len = 0;
      let prev = bezierAt(seg, 0);
      for (let i = 1; i <= 400; i++) {
        const q = bezierAt(seg, i / 400);
        len += Math.hypot(q.x - prev.x, q.y - prev.y);
        prev = q;
      }
      return sum + len;
    }, 0);
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const real = MotionPathPlugin.getPositionOnPath([raw], Math.min(p, 1), true);
      const mine = pointAtProgress(raw, Math.min(p, 1));
      expect(Math.hypot(mine.x - real.x, mine.y - real.y), d + ' ' + p).toBeLessThan(total * 0.01);
    }
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Две «доли»', text: 'У кривой Безье есть параметр `t` от 0 до 1, но шаги по `t` — это не равные шаги вдоль линии: там, где контрольные точки притягивают линию к себе, точка при равных шагах `t` едет то быстро, то медленно. `MotionPath` ведёт предмет с **постоянной скоростью**, то есть по доле длины. Вам нужен переход «доля длины → точка».' },
      { title: 'Сначала длины', text: 'Длину кривой точной формулой не найти, но её легко приблизить: взять 200 точек `bezierAt(seg, i / 200)` и сложить расстояния между соседними. Так получаем длину каждой кривой и общую длину пути.' },
      { title: 'Какая кривая и сколько пройти по ней', text: 'Доля от всей длины переводится в расстояние `progress · total`. Вычитаем длины кривых, пока остаток не поместится в текущую: так находим кривую и расстояние `rest` от её начала.' },
      { title: 'От расстояния к t', text: 'Идём по тем же 200 отрезкам, пока не наберём `rest`, и доливаем остаток внутри последнего отрезка пропорционально. Получаем `t`, по нему считаем точку. Угол — это направление небольшого шага вокруг `t`: `atan2(Δy, Δx)` в градусах.', code: `t = (i - 1 + (rest - walked) / step) / SAMPLES` },
    ],
    mistakes: [
      'Идти по `t` вместо длины: на прямой с контрольными точками в начале середина окажется на 12.5, а не на 50.',
      'Считать долю отдельно на каждой кривой: если кривые разной длины, предмет рывком меняет скорость на стыках.',
      'Брать мало отрезков: ошибка длины растёт, и точка отстаёт от настоящей. 200 хватает с запасом.',
    ],
  },
  hints: [
    'Сначала посчитайте длину каждой кривой суммой коротких отрезков.',
    'Остаток расстояния после вычитания длин предыдущих кривых — это расстояние по текущей.',
    'Угол: `Math.atan2(dy, dx) * 180 / Math.PI`, где dy и dx — разность двух близких точек кривой.',
  ],
});

export const rocketBug = exercise({
  id: 'gsap-rocket-bug',
  title: 'Ракета летит боком',
  level: 'M',
  kind: 'bug',
  env: 'react',
  starter: `
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
gsap.registerPlugin(MotionPathPlugin);

// flyRocket(rocket, d) -> твин на паузе (1 с, ease 'none'): элемент летит по пути d (строка path data).
// Рисунок ракеты нарисован «носом вверх» (rotation = 0 — нос смотрит вверх). Она должна лететь носом вперёд:
// на горизонтальном участке пути (вправо) её нужно повернуть на 90°, вниз — на 180°.
//
// Баг: ракета летит, но смотрит вверх на всём пути, хотя путь идёт вправо и вниз.
export function flyRocket(rocket, d) {
  return gsap.to(rocket, { motionPath: { path: d }, duration: 1, ease: 'none', paused: true });
}
`,
  solution: `
import gsap from 'gsap';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
gsap.registerPlugin(MotionPathPlugin);

export function flyRocket(rocket, d) {
  // autoRotate: число — угол, который прибавляется к направлению движения
  return gsap.to(rocket, { motionPath: { path: d, autoRotate: 90 }, duration: 1, ease: 'none', paused: true });
}
`,
  tests: String.raw`
gsap.defaults({ lazy: false });
const PATH = 'M0 0 C0 0 100 0 100 0 C100 0 100 100 100 100';
const make = () => {
  const el = document.createElement('div');
  document.body.append(el);
  return el;
};
const rot = (el) => Math.round(gsap.getProperty(el, 'rotation'));

it('летит по пути: на 25% x = 50, y = 0, на 75% x = 100, y = 50', () => {
  const rocket = make();
  const tween = flyRocket(rocket, PATH);
  tween.progress(0.25);
  expect(gsap.getProperty(rocket, 'x')).toBeCloseTo(50, 3);
  expect(gsap.getProperty(rocket, 'y')).toBeCloseTo(0, 3);
  tween.progress(0.75);
  expect(gsap.getProperty(rocket, 'x')).toBeCloseTo(100, 3);
  expect(gsap.getProperty(rocket, 'y')).toBeCloseTo(50, 3);
});

it('на горизонтальном участке повёрнута на 90° (нос смотрит вправо)', () => {
  const rocket = make();
  const tween = flyRocket(rocket, PATH);
  tween.progress(0.25);
  expect(rot(rocket)).toBe(90);
});

it('на вертикальном участке повёрнута на 180° (нос смотрит вниз)', () => {
  const rocket = make();
  const tween = flyRocket(rocket, PATH);
  tween.progress(0.75);
  expect(rot(rocket)).toBe(180);
});

it('это твин на паузе длительностью 1 с', () => {
  const tween = flyRocket(make(), PATH);
  expect(tween.paused()).toBe(true);
  expect(tween.duration()).toBe(1);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое autoRotate', text: '`autoRotate: true` поворачивает предмет по касательной: его «ось X» (направление вправо) всегда смотрит по ходу движения. У ракеты нос смотрит не вправо, а **вверх**, поэтому она летит боком.' },
      { title: 'Число вместо true', text: 'В `autoRotate` можно передать **число градусов**: оно прибавится к углу касательной. Для рисунка, повёрнутого вверх, нужно `90`: путь вправо даёт угол 0, добавляем 90, нос смотрит вправо. Вниз — касательная 90 + 90 = 180.', code: `motionPath: { path: d, autoRotate: 90 }` },
      { title: 'Откуда берутся 90°', text: 'Поворот в CSS и GSAP положительный по часовой стрелке. Чтобы нос из положения «вверх» смотрел «вправо», его нужно повернуть на 90° по часовой. Если бы рисунок был повёрнут носом вправо, хватило бы `autoRotate: true`.' },
    ],
    mistakes: [
      'Крутить элемент вручную в `onUpdate`: плагин уже считает касательную, а ручной поворот сломается на кривых.',
      'Подбирать минус: `autoRotate: -90` поворачивает в другую сторону, нос будет смотреть назад.',
      'Забыть, что `rotation` и `autoRotate` суммируются: если у элемента уже есть `rotation`, он добавится к углу пути.',
    ],
  },
  hints: [
    '`autoRotate` принимает не только `true`.',
    'Нос рисунка смотрит вверх. Направление пути вправо — это 0°. Что к чему нужно прибавить?',
    'Проверка: на горизонтальном участке `rotation` должен быть 90.',
  ],
});

export const morphEx = exercise({
  id: 'gsap-morph-points',
  title: '🔧 Свой мини-морфинг многоугольников',
  level: 'S',
  env: 'react',
  starter: `
// Многоугольник — массив точек [[x, y], ...], замкнутый (последняя точка соединена с первой).
//
// equalize(a, b) -> [a2, b2]: возвращает копии, у которых поровну точек. У той фигуры, где точек меньше,
//   добавляются новые, пока их не станет столько, сколько у другой. Новая точка — середина самого длинного ребра
//   (при равенстве — самого первого). Ребро последней точки к первой тоже считается. Форма не меняется:
//   новая точка лежит на линии контура.
//
// morphPoints(a, b, t, shapeIndex = 0) -> точки: форма в момент t от 0 до 1.
//   Сначала фигуры выравниваются по числу точек. Точка i первой фигуры переходит в точку (i + shapeIndex) % n второй
//   (shapeIndex сдвигает пары, чтобы фигура не «выворачивалась»). Каждая точка движется по прямой: линейно.
export function equalize(a, b) {
  return [a, b];
}

export function morphPoints(a, b, t, shapeIndex = 0) {
  return a;
}
`,
  solution: `
export function equalize(a, b) {
  const grow = (shape, target) => {
    const points = shape.map((p) => [p[0], p[1]]);
    while (points.length < target) {
      let best = 0;
      let bestLength = -1;
      for (let i = 0; i < points.length; i++) {
        const p = points[i];
        const q = points[(i + 1) % points.length];
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        if (length > bestLength) {
          bestLength = length;
          best = i;
        }
      }
      const p = points[best];
      const q = points[(best + 1) % points.length];
      points.splice(best + 1, 0, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]);
    }
    return points;
  };
  const count = Math.max(a.length, b.length);
  return [grow(a, count), grow(b, count)];
}

export function morphPoints(a, b, t, shapeIndex = 0) {
  const [from, to] = equalize(a, b);
  const n = from.length;
  return from.map((p, i) => {
    const q = to[(i + shapeIndex) % n];
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  });
}
`,
  tests: String.raw`
const TRIANGLE = [[0, 0], [100, 0], [50, 100]];
const SQUARE = [[0, 0], [100, 0], [100, 100], [0, 100]];

// расстояние от точки до отрезка
const toSegment = (p, a, b) => {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const k = len2 ? Math.min(Math.max(((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2, 0), 1) : 0;
  return Math.hypot(p[0] - (a[0] + k * dx), p[1] - (a[1] + k * dy));
};
const onOutline = (p, shape) => Math.min(...shape.map((a, i) => toSegment(p, a, shape[(i + 1) % shape.length]))) < 1e-9;

it('equalize: у обеих фигур поровну точек, исходные не меняются', () => {
  const t = JSON.stringify(TRIANGLE);
  const [a, b] = equalize(TRIANGLE, SQUARE);
  expect(a).toHaveLength(4);
  expect(b).toHaveLength(4);
  expect(JSON.stringify(TRIANGLE)).toBe(t);
  expect(b).toEqual(SQUARE);
});

it('новая точка — середина самого длинного ребра', () => {
  // у треугольника рёбра: 100, √(50² + 100²) ≈ 111.8, ещё 111.8 → первое из длинных — ребро от (100, 0) к (50, 100)
  const [a] = equalize(TRIANGLE, SQUARE);
  expect(a).toEqual([[0, 0], [100, 0], [75, 50], [50, 100]]);
});

it('форма не меняется: новые точки лежат на контуре, старые на месте', () => {
  const [a] = equalize(TRIANGLE, [[0, 0], [1, 0], [1, 1], [0, 1], [0.5, 2], [0, 3], [-1, 1]]);
  expect(a).toHaveLength(7);
  for (const p of a) expect(onOutline(p, TRIANGLE)).toBe(true);
  for (const v of TRIANGLE) expect(a.some((p) => p[0] === v[0] && p[1] === v[1])).toBe(true);
});

it('ребро от последней точки к первой тоже может быть самым длинным', () => {
  const [a] = equalize([[0, 0], [10, 0], [10, 1]], [[0, 0], [1, 0], [1, 1], [0, 1]]);
  // рёбра: 10, 1, √101 ≈ 10.05: самое длинное замыкающее, точка вставляется в конец
  expect(a).toHaveLength(4);
  expect(a[3][0]).toBeCloseTo(5, 6);
  expect(a[3][1]).toBeCloseTo(0.5, 6);
});

it('morphPoints: в начале это первая фигура, в конце вторая', () => {
  const start = morphPoints(TRIANGLE, SQUARE, 0);
  const [a, b] = equalize(TRIANGLE, SQUARE);
  expect(start).toEqual(a);
  expect(morphPoints(TRIANGLE, SQUARE, 1)).toEqual(b);
});

it('середина — полусумма пар точек', () => {
  const mid = morphPoints(SQUARE, [[10, 10], [30, 10], [30, 30], [10, 30]], 0.5);
  expect(mid).toEqual([[5, 5], [65, 5], [65, 65], [5, 65]]);
});

it('shapeIndex сдвигает пары точек второй фигуры', () => {
  const to = [[10, 10], [30, 10], [30, 30], [10, 30]];
  expect(morphPoints(SQUARE, to, 1, 0)).toEqual(to);
  expect(morphPoints(SQUARE, to, 1, 1)).toEqual([[30, 10], [30, 30], [10, 30], [10, 10]]);
  expect(morphPoints(SQUARE, to, 1, 5)).toEqual([[30, 10], [30, 30], [10, 30], [10, 10]]);
});

it('число точек результата — большее из двух', () => {
  expect(morphPoints(TRIANGLE, SQUARE, 0.3)).toHaveLength(4);
  expect(morphPoints(SQUARE, TRIANGLE, 0.3)).toHaveLength(4);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему нельзя просто сдвинуть точки', text: 'Плавно двигать можно **пару**: точку первой фигуры к точке второй. Если у треугольника три точки, а у квадрата четыре, у одной из точек квадрата нет пары. MorphSVG решает это, добавляя новые точки на ту фигуру, где их меньше: контур не меняется, а точек становится поровну.' },
      { title: 'Куда ставить точку', text: 'У нас простое правило: делим пополам самое длинное ребро (длины считаем по `Math.hypot`). Тогда новые точки равномерно разбивают длинные участки. Ребро от последней точки к первой — тоже ребро, фигура замкнута. Вставляем через `splice` сразу после первой точки ребра.', code: `points.splice(best + 1, 0, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2])` },
      { title: 'Пары и shapeIndex', text: 'Пары берутся по порядку: точка `i` первой фигуры к точке `i` второй. Но если точки второй фигуры считаются с другого угла, пары получатся «перекрученными»: контур на середине пути вывернется наизнанку. `shapeIndex` сдвигает нумерацию второй фигуры: `(i + shapeIndex) % n`.' },
      { title: 'Линейный шаг', text: 'Каждая пара движется по прямой: `p + (q − p) · t`. Всё, что вы написали, — ядро любого морфинга; настоящий MorphSVG добавляет к этому кривые Безье, поиск лучшего `shapeIndex` и режим `origin`.' },
    ],
    mistakes: [
      'Менять входные массивы: функция возвращает копии, а `a` и `b` остаются как есть.',
      'Забыть замыкающее ребро: у фигуры из трёх точек оно может оказаться самым длинным.',
      'Брать `(i + shapeIndex)` без `% n`: при большом `shapeIndex` индекс выйдет за массив.',
    ],
  },
  hints: [
    'Начните с `equalize`: цикл «пока точек меньше нужного, поделить самое длинное ребро».',
    'Для замыкающего ребра берите `points[(i + 1) % points.length]`.',
    '`morphPoints` — это `equalize` и затем линейная интерполяция пар.',
  ],
});

export const flipDemo = playground({
  id: 'gsap-flip-demo',
  env: 'react',
  title: 'Настоящий Flip: перестановка списка, фильтр и переключение раскладки',
  code: `
import { useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(Flip);

const COLORS = ['#ff9f43', '#54a0ff', '#1dd1a1', '#ee5253', '#a29bfe', '#feca57'];

export default function App() {
  const root = useRef(null);
  const state = useRef(null);
  const [order, setOrder] = useState([0, 1, 2, 3, 4, 5]);
  const [grid, setGrid] = useState(false);
  const [only, setOnly] = useState(false);

  // 1. Перед изменением состояния запоминаем, где стоят карточки
  const remember = () => {
    state.current = Flip.getState(root.current.querySelectorAll('.card'));
  };

  // 3. Когда React применил изменения, сравниваем «было» и «стало» и проигрываем переезд
  useLayoutEffect(() => {
    if (!state.current) return;
    Flip.from(state.current, {
      duration: 0.6,
      ease: 'power2.inOut',
      stagger: 0.04,
      absolute: true,
      onEnter: (els) => gsap.fromTo(els, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.4 }),
      onLeave: (els) => gsap.to(els, { opacity: 0, scale: 0, duration: 0.4 }),
    });
    state.current = null;
  }, [order, grid, only]);

  const shuffle = () => {
    remember();
    setOrder((o) => [...o].sort(() => Math.random() - 0.5));
  };

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ marginBottom: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button onClick={shuffle}>Перемешать</button>
        <button onClick={() => { remember(); setGrid((g) => !g); }}>{grid ? 'Список' : 'Сетка'}</button>
        <button onClick={() => { remember(); setOnly((v) => !v); }}>{only ? 'Показать все' : 'Только чётные'}</button>
      </div>
      <div style={{ display: grid ? 'grid' : 'flex', gridTemplateColumns: 'repeat(3, 1fr)', flexDirection: 'column', gap: 8, minHeight: 280 }}>
        {order.map((i) => (
          <div key={i} data-flip-id={'card-' + i} className="card" style={{ display: only && i % 2 ? 'none' : 'block', background: COLORS[i], color: '#fff', padding: '14px 16px', borderRadius: 8, fontWeight: 600 }}>
            Карточка {i + 1}
          </div>
        ))}
      </div>
    </div>
  );
}
`,
});

export const svgDemo = playground({
  id: 'gsap-svg-demo',
  env: 'react',
  title: 'Настоящие DrawSVG, MotionPath и MorphSVG на одном рисунке',
  code: `
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { DrawSVGPlugin } from 'gsap/DrawSVGPlugin';
import { MotionPathPlugin } from 'gsap/MotionPathPlugin';
import { MorphSVGPlugin } from 'gsap/MorphSVGPlugin';

gsap.registerPlugin(DrawSVGPlugin, MotionPathPlugin, MorphSVGPlugin);

const ROUTE = 'M20 120 C20 20 140 20 160 100 C180 180 280 180 300 80';
const STAR = 'M60 20 L72 48 L102 50 L79 70 L87 100 L60 84 L33 100 L41 70 L18 50 L48 48 Z';
const CIRCLE = 'M60 20 C82 20 100 38 100 60 C100 82 82 100 60 100 C38 100 20 82 20 60 C20 38 38 20 60 20 Z';

export default function App() {
  const root = useRef(null);
  const tl = useRef(null);

  useLayoutEffect(() => {
    const ctx = gsap.context(() => {
      tl.current = gsap.timeline({ paused: true })
        .from('.route', { drawSVG: 0, duration: 2, ease: 'none' })
        .to('.rocket', { motionPath: { path: '.route', align: '.route', alignOrigin: [0.5, 0.5], autoRotate: true }, duration: 2, ease: 'none' }, 0)
        .to('.shape', { morphSVG: CIRCLE, duration: 1.2, ease: 'power2.inOut' }, 0.4);
    }, root);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={root} style={{ fontFamily: 'system-ui', padding: 12 }}>
      <div style={{ marginBottom: 8, display: 'flex', gap: 8 }}>
        <button onClick={() => (tl.current.progress() > 0.98 ? tl.current.restart() : tl.current.play())}>Играть</button>
        <button onClick={() => { if (tl.current.progress() < 0.02) tl.current.progress(1); tl.current.reverse(); }}>Назад</button>
      </div>
      <svg viewBox="0 0 320 200" style={{ width: '100%', maxWidth: 520, background: '#f4f4f8', borderRadius: 8 }}>
        <path className="route" d={ROUTE} fill="none" stroke="#5b5bf6" strokeWidth="4" />
        <path className="shape" d={STAR} fill="#feca57" transform="translate(0 0) scale(0.8)" />
        <polygon className="rocket" points="-8,-6 10,0 -8,6" fill="#ee5253" />
      </svg>
    </div>
  );
}
`,
});
