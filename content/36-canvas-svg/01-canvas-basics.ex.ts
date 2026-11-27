import { exercise, playground, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const pathsTour = playground({
  id: 'cv-paths-tour',
  title: 'Все команды пути на одном холсте',
  env: 'game',
  code: `
// Холст 480×270. Меняй числа и смотри, как меняется фигура. Ось y направлена ВНИЗ.
ctx.fillStyle = '#10131a';
ctx.fillRect(0, 0, width, height);

ctx.lineWidth = 3;
ctx.strokeStyle = '#f97316';
ctx.fillStyle = 'rgba(249, 115, 22, 0.25)';

// 1. Ломаная из отрезков: moveTo ставит перо, lineTo ведёт линию, closePath замыкает
ctx.beginPath();
ctx.moveTo(20, 110);
ctx.lineTo(70, 30);
ctx.lineTo(120, 110);
ctx.closePath();
ctx.fill();
ctx.stroke();

// 2. Дуга: центр (190, 70), радиус 40, от 0 до 3/4 круга. Углы — в радианах, 0 — «на три часа»,
//    рост угла — ПО часовой стрелке (потому что y вниз). Поставь последний аргумент true — пойдёт против.
ctx.beginPath();
ctx.moveTo(190, 70);
ctx.arc(190, 70, 40, 0, Math.PI * 1.5);
ctx.closePath();
ctx.fill();
ctx.stroke();

// 3. arcTo: скруглённый угол между двумя касательными (точка угла — (330, 30), радиус 30)
ctx.beginPath();
ctx.moveTo(260, 30);
ctx.arcTo(330, 30, 330, 110, 30);
ctx.lineTo(330, 110);
ctx.stroke();

// 4. roundRect: прямоугольник со скруглёнными углами (радиусы как у border-radius)
ctx.beginPath();
ctx.roundRect(360, 30, 100, 80, [24, 4]);
ctx.fill();
ctx.stroke();

// 5. Кривые Безье: квадратичная (одна опорная точка) и кубическая (две)
ctx.strokeStyle = '#38bdf8';
ctx.beginPath();
ctx.moveTo(20, 230);
ctx.quadraticCurveTo(90, 140, 160, 230);
ctx.moveTo(190, 230);
ctx.bezierCurveTo(220, 140, 300, 260, 320, 160);
ctx.stroke();

// опорные точки — серым, чтобы было видно, куда «тянет» кривую
ctx.fillStyle = '#64748b';
for (const [x, y] of [[90, 140], [220, 140], [300, 260]]) ctx.fillRect(x - 3, y - 3, 6, 6);

// 6. Текст: textBaseline решает, где по вертикали стоит y
ctx.font = '20px sans-serif';
ctx.fillStyle = '#e2e8f0';
ctx.strokeStyle = '#64748b';
ctx.lineWidth = 1;
ctx.beginPath();
ctx.moveTo(340, 200);
ctx.lineTo(470, 200);
ctx.stroke();
ctx.textBaseline = 'alphabetic'; // попробуй 'top', 'middle', 'bottom'
ctx.fillText('Холст', 350, 200);
const m = ctx.measureText('Холст');
ctx.fillStyle = '#94a3b8';
ctx.font = '12px sans-serif';
ctx.fillText('ширина ' + m.width.toFixed(1) + ' px', 350, 228);
`,
});

export const beginPathDemo = playground({
  id: 'cv-begin-path-demo',
  title: 'Забытый beginPath в анимации',
  env: 'game',
  code: `
// Шарик летает по кругу. Каждый кадр холст стирается — казалось бы, следа быть не должно.
// Нажми пробел: переключает «с beginPath / без». Без него путь растёт каждый кадр,
// и fill() заливает ВСЕ прошлые положения шарика (плюс перемычки между ними).
let useBegin = false;
let frames = 0;
let subpaths = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') {
    useBegin = !useBegin;
    ctx.beginPath(); // начать с чистого пути при переключении
    subpaths = 0;
  }
});

function frame(t) {
  frames++;
  const x = width / 2 + Math.cos(t / 600) * 150;
  const y = height / 2 + Math.sin(t / 600) * 80;

  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height); // fillRect не трогает путь

  if (useBegin) {
    ctx.beginPath();
    subpaths = 0;
  }
  ctx.arc(x, y, 14, 0, Math.PI * 2);
  subpaths++;
  ctx.fillStyle = useBegin ? '#22c55e' : '#f97316';
  ctx.fill();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px sans-serif';
  ctx.fillText(useBegin ? 'С beginPath' : 'БЕЗ beginPath', 12, 22);
  ctx.fillText('кругов в пути: ' + subpaths + ' (пробел — переключить)', 12, 42);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ---------- Квизы ----------

export const immediateQuiz = quiz({
  id: 'cv-immediate-quiz',
  level: 'J',
  question: 'На холсте 200 кругов. Пользователь щёлкнул мышью. Как узнать, по какому кругу?',
  options: [
    {
      text: 'Хранить свой массив кругов и проверить попадание: расстояние до центра меньше радиуса (или isPointInPath по Path2D каждого)',
      correct: true,
      explain: 'Холст помнит только пиксели. Фигуры — это твои данные, и попадание считаешь ты.',
    },
    {
      text: 'event.target укажет на круг',
      explain: 'event.target — сам <canvas>: кругов как элементов не существует, есть только раскрашенные пиксели.',
    },
    {
      text: 'Повесить addEventListener на каждый круг сразу после ctx.arc',
      explain: 'ctx.arc ничего не возвращает и объектов не создаёт — вешать обработчик не на что.',
    },
    {
      text: 'Вызвать ctx.isPointInPath(x, y) после того, как все круги нарисованы',
      explain: 'Он проверяет только ТЕКУЩИЙ путь — обычно это последний круг (или все сразу, если забыт beginPath). Какой именно круг — не скажет.',
    },
  ],
});

export const arcQuiz = quiz({
  id: 'cv-arc-quiz',
  level: 'J',
  question: 'Где окажется дуга?',
  code: `ctx.beginPath();
ctx.arc(100, 100, 50, 0, Math.PI / 2);
ctx.stroke();`,
  options: [
    {
      text: 'Правая нижняя четверть круга: от точки (150, 100) до точки (100, 150)',
      correct: true,
      explain: 'Угол 0 — «на три часа», рост угла на экране идёт по часовой стрелке, потому что ось y направлена вниз: π/2 — «на шесть часов».',
    },
    {
      text: 'Правая верхняя четверть: от (150, 100) до (100, 50)',
      explain: 'Так было бы в математике, где y вверх. На холсте y = 100 + 50 · sin(π/2) = 150 — ниже центра.',
    },
    {
      text: 'Ничего: угол 90 нужно писать в градусах — arc(100, 100, 50, 0, 90)',
      explain: 'arc принимает радианы. 90 радиан — это больше 14 оборотов, получится целый круг.',
    },
  ],
});

export const strokeOrderQuiz = quiz({
  id: 'cv-stroke-order-quiz',
  level: 'M',
  question: 'Прямоугольник 100×60, lineWidth = 10. Сначала stroke(), потом fill() тем же путём. Что видно?',
  options: [
    {
      text: 'Обводка выглядит толщиной 5: внутреннюю половину линии закрыла заливка',
      correct: true,
      explain: 'Обводка рисуется по центру контура — 5 px снаружи, 5 px внутри. fill закрашивает всё внутри контура, в том числе внутреннюю половину обводки. Обычный порядок — fill, потом stroke.',
    },
    {
      text: 'Обводка толщиной 10, порядок не важен',
      explain: 'Важен: каждая операция рисует поверх прошлой.',
    },
    {
      text: 'Обводка толщиной 10, но целиком снаружи фигуры',
      explain: 'Обводка не «наружная» и не «внутренняя» — она по центру линии пути. Наружной или внутренней её делают приёмами (clip, двойная толщина).',
    },
  ],
});

export const halfPixelQuiz = quiz({
  id: 'cv-half-pixel-quiz',
  level: 'M',
  question: 'ctx.lineWidth = 1; линия от (10, 0) до (10, 100). Что окажется в пикселях?',
  options: [
    {
      text: 'Два столбца пикселей (x от 9 до 10 и от 10 до 11), каждый закрашен на 50 % — серая линия шириной 2',
      correct: true,
      explain: 'Линия занимает полосу от 9,5 до 10,5. Граница пикселей проходит ровно посередине, каждому столбцу достаётся половина — и оба становятся полупрозрачными.',
    },
    {
      text: 'Один столбец x от 10 до 11, закрашен полностью',
      explain: 'Так будет, если вести линию по x = 10,5 — по центру пикселя.',
    },
    {
      text: 'Один столбец x от 9 до 10',
      explain: 'Холст не округляет координаты — он честно считает, какую долю пикселя накрыла фигура.',
    },
  ],
});

// ---------- Задачи ----------

const replayHelper = `
// Помощник тестов: проверить точку внутри записанного пути (подпути замыкаются сами)
function insideOf(path, x, y, rule) {
  const c = createRecorder(1000, 1000);
  c.beginPath();
  for (const sp of path) {
    sp.points.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
    c.closePath();
  }
  return c.isPointInPath(x, y, rule);
}
`;

export const drawStar = exercise({
  id: 'cv-draw-star',
  title: 'Звезда',
  level: 'J',
  env: 'game',
  starter: `
// Нарисуй залитую звезду с центром (cx, cy) и points лучами.
// Вершины идут по кругу поочерёдно: на радиусе outer (кончик луча) и inner (впадина) — всего 2 · points вершин.
// Первая вершина — кончик верхнего луча: угол −π/2. Каждая следующая — на π / points дальше
// (по часовой стрелке на экране). Точка на угле a: (cx + r · cos a, cy + r · sin a).
// Порядок: beginPath → moveTo(первая) → lineTo(остальные) → closePath → fillStyle = color → fill.
function drawStar(ctx, cx, cy, outer, inner, points, color) {
  ctx.fillStyle = color;
  ctx.fill();
}
`,
  solution: `
function drawStar(ctx, cx, cy, outer, inner, points, color) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}
`,
  demo: `
{
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  drawStar(ctx, 90, 135, 70, 28, 5, '#facc15');
  drawStar(ctx, 240, 135, 70, 45, 8, '#f97316');
  drawStar(ctx, 390, 135, 70, 12, 4, '#38bdf8');
}
`,
  tests: `${replayHelper}
it('одна заливка нужного цвета, путь из одного замкнутого контура на 2 · points вершин', () => {
  const c = createRecorder(200, 200);
  drawStar(c, 100, 100, 50, 20, 5, '#ff0000');
  const fills = c.callsOf('fill');
  expect(fills.length).toBe(1);
  expect(fills[0].fillStyle).toBe('#ff0000');
  expect(fills[0].path.length).toBe(1);
  expect(fills[0].path[0].points.length).toBe(10);
});
it('первая вершина — верхний кончик, вторая — впадина на π/5 дальше', () => {
  const c = createRecorder(200, 200);
  drawStar(c, 100, 100, 50, 20, 5, 'red');
  const [p0, p1] = c.callsOf('fill')[0].path[0].points;
  expect(p0[0]).toBeCloseTo(100, 6);
  expect(p0[1]).toBeCloseTo(50, 6);
  const a = -Math.PI / 2 + Math.PI / 5;
  expect(p1[0]).toBeCloseTo(100 + 20 * Math.cos(a), 6);
  expect(p1[1]).toBeCloseTo(100 + 20 * Math.sin(a), 6);
});
it('центр внутри, точка над кончиком — снаружи, впадина между лучами — снаружи', () => {
  const c = createRecorder(200, 200);
  drawStar(c, 100, 100, 50, 20, 5, 'red');
  const path = c.callsOf('fill')[0].path;
  expect(insideOf(path, 100, 100)).toBe(true);
  expect(insideOf(path, 100, 47)).toBe(false);
  // между двумя верхними лучами, на радиусе 35 — пусто
  const a = -Math.PI / 2 + Math.PI / 5;
  expect(insideOf(path, 100 + 35 * Math.cos(a), 100 + 35 * Math.sin(a))).toBe(false);
});
it('путь начинается с beginPath: вторая звезда не тащит первую', () => {
  const c = createRecorder(400, 200);
  drawStar(c, 100, 100, 50, 20, 5, 'red');
  drawStar(c, 300, 100, 50, 20, 6, 'blue');
  const fills = c.callsOf('fill');
  expect(fills[1].path.length).toBe(1);
  expect(fills[1].path[0].points.length).toBe(12);
});
`,
  walkthrough: {
    steps: [
      { title: 'Сколько вершин', text: 'У звезды с `points` лучами `2 · points` вершин: кончик, впадина, кончик… Шаг угла между соседними — полный круг `2π`, делённый на число вершин: `π / points`.' },
      { title: 'Где вершина', text: 'Чётная по счёту (`i % 2 === 0`) — кончик на радиусе `outer`, нечётная — впадина на `inner`. Начинаем с `−π/2`: это «на 12 часов», потому что `sin(−π/2) = −1`, а ось y смотрит вниз.', code: `const r = i % 2 === 0 ? outer : inner;
const a = -Math.PI / 2 + (i * Math.PI) / points;` },
      { title: 'Путь', text: 'Первую вершину — `moveTo`, остальные — `lineTo`, затем `closePath` и `fill`. `beginPath` в начале обязателен: иначе вторая звезда зальётся вместе с первой.', code: `if (i === 0) ctx.moveTo(x, y);
else ctx.lineTo(x, y);` },
    ],
    mistakes: [
      'Шаг `2π / points` вместо `π / points` — получится многоугольник из одних кончиков.',
      'Углы в градусах: `Math.cos(36)` — это косинус 36 радиан.',
      'Нет `beginPath` — заливка второй звезды заново красит первую.',
    ],
  },
  hints: ['Цикл по `i` от 0 до `2 * points`.', 'Радиус: `i % 2 === 0 ? outer : inner`; угол: `-Math.PI / 2 + i * Math.PI / points`.'],
});

export const beginPathBug = exercise({
  id: 'cv-begin-path-bug',
  title: 'Зелёный светофор',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// Светофор: три круга — красный, жёлтый, зелёный — один под другим (шаг 60 px).
// На экране все три зелёные, и между ними видны тонкие перемычки. Найди и исправь.
function drawLights(ctx, x, y) {
  const colors = ['#ef4444', '#facc15', '#22c55e'];
  colors.forEach((color, i) => {
    ctx.fillStyle = color;
    ctx.arc(x, y + i * 60, 24, 0, Math.PI * 2);
    ctx.fill();
  });
}
`,
  solution: `
function drawLights(ctx, x, y) {
  const colors = ['#ef4444', '#facc15', '#22c55e'];
  colors.forEach((color, i) => {
    ctx.beginPath(); // каждый круг — свой путь
    ctx.fillStyle = color;
    ctx.arc(x, y + i * 60, 24, 0, Math.PI * 2);
    ctx.fill();
  });
}
`,
  demo: `
{
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(width / 2 - 40, 40, 80, 190);
  drawLights(ctx, width / 2, 75);
}
`,
  tests: `${replayHelper}
it('три заливки по порядку: красная, жёлтая, зелёная', () => {
  const c = createRecorder(200, 300);
  drawLights(c, 100, 50);
  expect(c.callsOf('fill').map((f) => f.fillStyle)).toEqual(['#ef4444', '#facc15', '#22c55e']);
});
it('каждая заливка — ровно один круг, свой', () => {
  const c = createRecorder(200, 300);
  drawLights(c, 100, 50);
  const fills = c.callsOf('fill');
  fills.forEach((f, i) => {
    expect(f.path.length).toBe(1);
    expect(insideOf(f.path, 100, 50 + i * 60)).toBe(true);
    // соседний круг в эту заливку не попал
    const other = i === 0 ? 1 : 0;
    expect(insideOf(f.path, 100, 50 + other * 60)).toBe(false);
  });
});
it('нет перемычек: между кругами пусто ни в одной заливке', () => {
  const c = createRecorder(200, 300);
  drawLights(c, 100, 50);
  // перемычка шла от правого края круга (124, …) к началу следующей дуги
  for (const f of c.callsOf('fill')) expect(insideOf(f.path, 124, 80)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что такое путь', text: 'Контекст держит **один** текущий путь. `arc` не рисует, а добавляет дугу в этот путь. `fill` заливает **весь** текущий путь — и не очищает его.' },
      { title: 'Что происходит', text: 'Первый `fill` — красный круг. Второй `fill` — путь уже из двух кругов, оба жёлтые. Третий — все три зелёные. Перемычки: `arc` при непустом пути сначала проводит прямую от текущей точки к началу дуги, и узкий треугольник тоже заливается.' },
      { title: 'Исправление', text: '`beginPath()` перед каждой фигурой — новый пустой путь.', code: `ctx.beginPath();
ctx.arc(x, y + i * 60, 24, 0, Math.PI * 2);
ctx.fill();` },
    ],
    mistakes: [
      '`closePath` вместо `beginPath`: он замыкает подпуть, но путь не очищает.',
      '`beginPath` один раз перед циклом — круги снова в одном пути.',
    ],
  },
  hints: ['Сколько кругов в пути на момент третьего `fill`?', 'Новый путь начинает `ctx.beginPath()`.'],
});

export const crispLine = exercise({
  id: 'cv-crisp-line',
  title: 'Чёткая сетка',
  level: 'M',
  env: 'game',
  starter: `
// crisp(x, lineWidth) — ближайшая к x координата, по которой линия толщины lineWidth (целое число ≥ 1)
//   закрывает пиксели ЦЕЛИКОМ: оба её края, x − lineWidth / 2 и x + lineWidth / 2, — целые числа.
//   При двух одинаково близких вариантах — бо́льший.
//   crisp(10, 1) → 10.5   crisp(9.9, 1) → 9.5   crisp(10, 2) → 10   crisp(10.6, 2) → 11   crisp(10, 3) → 10.5
//
// drawGrid(ctx, width, height, step, lineWidth) — сетка одним путём и одним stroke():
//   вертикальные линии на x = step, 2·step, … (пока x < width) от y = 0 до y = height,
//   горизонтальные на y = step, 2·step, … (пока y < height) от x = 0 до x = width.
//   Координаты линий пропусти через crisp. Цвет обводки не важен; lineWidth выставь.
function crisp(x, lineWidth) {
  return x;
}

function drawGrid(ctx, width, height, step, lineWidth) {
  ctx.lineWidth = lineWidth;
  for (let x = step; x < width; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
}
`,
  solution: `
function crisp(x, lineWidth) {
  // Нечётная толщина: центр на половинке (края целые), чётная — на целом
  const offset = (lineWidth % 2) / 2;
  return Math.round(x - offset) + offset;
}

function drawGrid(ctx, width, height, step, lineWidth) {
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let x = step; x < width; x += step) {
    const cx = crisp(x, lineWidth);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, height);
  }
  for (let y = step; y < height; y += step) {
    const cy = crisp(y, lineWidth);
    ctx.moveTo(0, cy);
    ctx.lineTo(width, cy);
  }
  ctx.stroke();
}
`,
  demo: `
{
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#000000';
  ctx.save();
  ctx.translate(10, 10);
  drawGrid(ctx, 220, 220, 20, 1);
  ctx.restore();
  // справа — то же без crisp: линии на целых координатах, серые и двойные
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 20; x < 220; x += 20) { ctx.moveTo(250 + x, 10); ctx.lineTo(250 + x, 230); }
  for (let y = 20; y < 220; y += 20) { ctx.moveTo(250, 10 + y); ctx.lineTo(470, 10 + y); }
  ctx.stroke();
  ctx.fillStyle = '#000';
  ctx.font = '13px sans-serif';
  ctx.fillText('drawGrid (твоя)', 10, 252);
  ctx.fillText('без crisp', 250, 252);
}
`,
  tests: `
it('crisp: нечётная толщина — середина пикселя', () => {
  expect(crisp(10, 1)).toBe(10.5);
  expect(crisp(9.9, 1)).toBe(9.5);
  expect(crisp(10.2, 1)).toBe(10.5);
  expect(crisp(10, 3)).toBe(10.5);
  expect(crisp(0, 1)).toBe(0.5);
});
it('crisp: чётная толщина — граница пикселей', () => {
  expect(crisp(10, 2)).toBe(10);
  expect(crisp(10.4, 2)).toBe(10);
  expect(crisp(10.6, 2)).toBe(11);
  expect(crisp(10.5, 2)).toBe(11);
  expect(crisp(7, 4)).toBe(7);
});
it('crisp: края линии всегда целые', () => {
  for (let w = 1; w <= 5; w++) {
    for (let x = 0; x < 6; x += 0.13) {
      const c = crisp(x, w);
      expect(Number.isInteger(c - w / 2)).toBe(true);
      expect(Math.abs(c - x)).toBeLessThanOrEqual(0.5 + 1e-9);
    }
  }
});
it('drawGrid: один путь и один stroke со всеми линиями', () => {
  const c = createRecorder(100, 60);
  drawGrid(c, 100, 60, 20, 1);
  const strokes = c.callsOf('stroke');
  expect(strokes.length).toBe(1);
  // вертикальные на 20, 40, 60, 80 и горизонтальные на 20, 40
  expect(strokes[0].path.length).toBe(6);
  expect(strokes[0].lineWidth).toBe(1);
});
it('drawGrid: каждая линия чёткая и на своём месте', () => {
  const c = createRecorder(100, 60);
  drawGrid(c, 100, 60, 20, 3);
  const lines = c.callsOf('stroke')[0].path.map((sp) => sp.points);
  const vertical = lines.filter(([a, b]) => a[0] === b[0]).map(([a, b]) => [a[0], a[1], b[1]]);
  const horizontal = lines.filter(([a, b]) => a[1] === b[1]).map(([a, b]) => [a[1], a[0], b[0]]);
  expect(vertical).toEqual([[20.5, 0, 60], [40.5, 0, 60], [60.5, 0, 60], [80.5, 0, 60]]);
  expect(horizontal).toEqual([[20.5, 0, 100], [40.5, 0, 100]]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Откуда размытие', text: 'Линия толщины `w` занимает полосу от `x − w/2` до `x + w/2`. Если края полосы не совпадают с границами пикселей, крайние пиксели накрыты частично и становятся полупрозрачными — серыми.' },
      { title: 'Условие чёткости', text: 'Оба края — целые. При нечётной толщине центр должен быть на половинке (10,5), при чётной — на целом (10). Сдвиг `offset = (w % 2) / 2`: 0,5 или 0.' },
      { title: 'Ближайшая такая точка', text: 'Сдвинуть на `offset`, округлить до целого, вернуть сдвиг. `Math.round` при ровно половине округляет вверх — это и есть «бо́льший из двух».', code: `const offset = (lineWidth % 2) / 2;
return Math.round(x - offset) + offset;` },
      { title: 'Сетка одним stroke', text: 'Все линии — подпути одного пути: `beginPath` один раз, много пар `moveTo`/`lineTo`, один `stroke`. Это и быстрее, и в местах пересечения линии не темнеют, если цвет полупрозрачный.' },
    ],
    mistakes: [
      '`x + 0.5` всегда: для толщины 2 линия станет размытой, а для x = 10,5 получится 11 — снова граница пикселя.',
      '`Math.floor(x) + 0.5` годится только для нечётной толщины; для чётной нужен `Math.round(x)`.',
      '`stroke` внутри цикла — работает, но это 6 вызовов отрисовки вместо одного.',
    ],
  },
  hints: ['Для нечётной толщины центр — на `.5`, для чётной — на целом.', '`Math.round(x - offset) + offset`, где `offset` — 0,5 или 0.'],
});

export const windingNumber = exercise({
  id: 'cv-winding-number',
  title: 'Число обходов и правило заливки',
  level: 'M',
  env: 'game',
  starter: `
// windingNumber(contours, x, y) — число обходов контуров вокруг точки (x, y).
//   contours — массив контуров, контур — массив точек [x, y]; каждый замыкается сам (последняя → первая).
//   Пускаем луч из точки вправо. Ребро A → B пересекает луч, если:
//     ay <= y && by > y   — ребро идёт ВНИЗ по экрану: даёт +1,
//     by <= y && ay > y   — ребро идёт ВВЕРХ: даёт −1,
//   и точка пересечения ix = ax + (y − ay) / (by − ay) · (bx − ax) правее точки: ix > x.
//   Ответ — сумма знаков.
// isInside(contours, x, y, rule) — rule 'nonzero': число обходов ≠ 0; 'evenodd': нечётное.
function windingNumber(contours, x, y) {
  return 0;
}

function isInside(contours, x, y, rule) {
  return false;
}
`,
  solution: `
function windingNumber(contours, x, y) {
  let w = 0;
  for (const pts of contours) {
    for (let i = 0; i < pts.length; i++) {
      const [ax, ay] = pts[i];
      const [bx, by] = pts[(i + 1) % pts.length];
      const down = ay <= y && by > y;
      const up = by <= y && ay > y;
      if (!down && !up) continue;
      const ix = ax + ((y - ay) / (by - ay)) * (bx - ax);
      if (ix > x) w += down ? 1 : -1;
    }
  }
  return w;
}

function isInside(contours, x, y, rule) {
  const w = windingNumber(contours, x, y);
  return rule === 'evenodd' ? w % 2 !== 0 : w !== 0;
}
`,
  demo: `
{
  // Звезда одним контуром: слева nonzero, справа evenodd — точки раскрашены твоей isInside
  const star = (cx, cy, r) => Array.from({ length: 5 }, (_, i) => {
    const a = -Math.PI / 2 + i * 4 * Math.PI / 5;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  for (const [cx, rule] of [[120, 'nonzero'], [360, 'evenodd']]) {
    const shape = [star(cx, 140, 110)];
    for (let y = 20; y < 260; y += 6) {
      for (let x = cx - 115; x < cx + 115; x += 6) {
        const w = windingNumber(shape, x, y);
        ctx.fillStyle = isInside(shape, x, y, rule) ? (w === 2 ? '#f97316' : '#facc15') : '#334155';
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '14px sans-serif';
    ctx.fillText(rule, cx - 25, 18);
  }
}
`,
  tests: `
const star = (cx, cy, r) => Array.from({ length: 5 }, (_, i) => {
  const a = -Math.PI / 2 + i * 4 * Math.PI / 5;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
});
const sq = (x0, y0, x1, y1, cw) => (cw ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x0, y0], [x0, y1], [x1, y1], [x1, y0]]);

it('квадрат по часовой стрелке: внутри 1, снаружи 0', () => {
  const s = [sq(0, 0, 10, 10, true)];
  expect(windingNumber(s, 5, 5)).toBe(1);
  expect(windingNumber(s, 15, 5)).toBe(0);
  expect(windingNumber(s, -5, 5)).toBe(0);
});
it('против часовой стрелки — −1', () => {
  expect(windingNumber([sq(0, 0, 10, 10, false)], 5, 5)).toBe(-1);
});
it('звезда одним контуром: в центре 2, в луче 1', () => {
  const s = [star(100, 100, 80)];
  expect(windingNumber(s, 100, 100)).toBe(2);
  expect(windingNumber(s, 100, 35)).toBe(1);
  expect(isInside(s, 100, 100, 'nonzero')).toBe(true);
  expect(isInside(s, 100, 100, 'evenodd')).toBe(false);
});
it('совпадает с isPointInPath холста на сетке точек (звезда и два квадрата)', () => {
  const shapes = [
    [star(100, 100, 80)],
    [sq(20, 20, 180, 180, true), sq(60, 60, 140, 140, true)],
    [sq(20, 20, 180, 180, true), sq(60, 60, 140, 140, false)],
  ];
  for (const contours of shapes) {
    const c = createRecorder(200, 200);
    c.beginPath();
    for (const pts of contours) {
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
    }
    for (let y = 3.3; y < 200; y += 9) {
      for (let x = 2.7; x < 200; x += 9) {
        for (const rule of ['nonzero', 'evenodd']) {
          expect([x, y, rule, isInside(contours, x, y, rule)]).toEqual([x, y, rule, c.isPointInPath(x, y, rule)]);
        }
      }
    }
  }
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Встань в точку и смотри вправо. Каждый раз, когда контур пересекает твой луч, запиши, куда он шёл: вниз — +1, вверх — −1. Сумма — сколько раз контур «обернулся» вокруг точки (со знаком направления).' },
      { title: 'Какие рёбра считать', text: 'Ребро пересекает горизонталь `y`, если один конец выше, другой ниже. Нестрогое `<=` с одной стороны — чтобы вершина ровно на луче считалась один раз, а не два (два ребра сходятся в ней).', code: `const down = ay <= y && by > y;
const up = by <= y && ay > y;` },
      { title: 'Где пересечение', text: 'На ребре от A до B доля пути до строки `y` — `(y − ay) / (by − ay)`. Столько же доли по x: `ix = ax + доля · (bx − ax)`. Луч идёт вправо — считаем только `ix > x`.' },
      { title: 'Правила', text: '`nonzero` — внутри при любой ненулевой сумме: звезда залита целиком. `evenodd` — только при нечётной: в середине звезды 2 → дырка.', code: `return rule === 'evenodd' ? w % 2 !== 0 : w !== 0;` },
    ],
    mistakes: [
      '`ay < y && by > y` (строго с обеих сторон): вершина на луче не считается ни разу, а горизонтальные рёбра ломают счёт.',
      'Считать пересечения без знака: получится чётность (`evenodd`), а не число обходов.',
      '`w % 2 === 1` для `evenodd`: при отрицательной сумме `-1 % 2` равно `-1`, и точка внутри потеряется.',
    ],
  },
  hints: ['Обойди рёбра парами `pts[i]`, `pts[(i + 1) % pts.length]`.', 'Для `evenodd` сравни `w % 2 !== 0`: так работает и с отрицательными.'],
});

export const createPath = exercise({
  id: 'cv-create-path',
  title: '🔧 Свой Path2D: команды → отрезки',
  level: 'S',
  env: 'game',
  starter: `
// createPath() — свой маленький Path2D. Объект с командами:
//   moveTo(x, y), lineTo(x, y), closePath(), rect(x, y, w, h), arc(cx, cy, r, a0, a1)
// и методами:
//   segments() → [[x1, y1, x2, y2], …] — все нарисованные отрезки по порядку;
//   replay(ctx) — повторить путь на контексте: beginPath, затем для каждого подпути moveTo, lineTo…,
//                 closePath (если подпуть замкнут).
//
// Правила — как у холста:
//   • moveTo начинает новый подпуть; lineTo без текущей точки работает как moveTo;
//   • closePath: если текущая точка не совпадает с первой точкой подпути — отрезок к ней; подпуть замкнут;
//     следующий подпуть начинается с этой же первой точки;
//   • rect(x, y, w, h) = moveTo(x, y), lineTo(x + w, y), lineTo(x + w, y + h), lineTo(x, y + h), closePath();
//   • arc — только по часовой (a1 > a0): делится на n = Math.max(1, Math.ceil((a1 − a0) / (Math.PI / 8)))
//     равных частей; точки — (cx + r·cos a, cy + r·sin a) для a = a0 + (a1 − a0) · i / n, i = 0…n.
//     Если текущая точка есть и не совпадает с началом дуги — сначала отрезок к началу; если нет — начало дуги
//     становится текущей точкой (как moveTo).
function createPath() {
  return {
    moveTo(x, y) {},
    lineTo(x, y) {},
    closePath() {},
    rect(x, y, w, h) {},
    arc(cx, cy, r, a0, a1) {},
    segments() { return []; },
    replay(ctx) {},
  };
}
`,
  solution: `
function createPath() {
  const subpaths = []; // { points: [[x, y], …], closed }
  let current = null; // текущий подпуть

  const same = (p, q) => p[0] === q[0] && p[1] === q[1];
  const last = () => current && current.points[current.points.length - 1];

  const api = {
    moveTo(x, y) {
      current = { points: [[x, y]], closed: false };
      subpaths.push(current);
    },
    lineTo(x, y) {
      if (!current) return api.moveTo(x, y);
      current.points.push([x, y]);
    },
    closePath() {
      if (!current) return;
      const first = current.points[0];
      current.closed = true;
      // новый подпуть начинается с первой точки закрытого
      current = { points: [first], closed: false };
      subpaths.push(current);
    },
    rect(x, y, w, h) {
      api.moveTo(x, y);
      api.lineTo(x + w, y);
      api.lineTo(x + w, y + h);
      api.lineTo(x, y + h);
      api.closePath();
    },
    arc(cx, cy, r, a0, a1) {
      const n = Math.max(1, Math.ceil((a1 - a0) / (Math.PI / 8)));
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        const p = [cx + r * Math.cos(a), cy + r * Math.sin(a)];
        if (i === 0) {
          if (!current) api.moveTo(p[0], p[1]);
          else if (!same(last(), p)) api.lineTo(p[0], p[1]);
        } else api.lineTo(p[0], p[1]);
      }
    },
    segments() {
      const out = [];
      for (const sp of subpaths) {
        const pts = sp.points;
        for (let i = 1; i < pts.length; i++) out.push([...pts[i - 1], ...pts[i]]);
        const a = pts[pts.length - 1];
        const b = pts[0];
        if (sp.closed && !same(a, b)) out.push([...a, ...b]);
      }
      return out;
    },
    replay(ctx) {
      ctx.beginPath();
      for (const sp of subpaths) {
        sp.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        if (sp.closed) ctx.closePath();
      }
    },
  };
  return api;
}
`,
  demo: `
{
  const p = createPath();
  p.rect(30, 30, 160, 100);
  p.moveTo(250, 200);
  p.arc(330, 150, 80, 0, Math.PI * 1.5);
  p.closePath();
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  p.replay(ctx);
  ctx.fillStyle = 'rgba(56, 189, 248, 0.3)';
  ctx.fill();
  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 2;
  ctx.stroke();
  // концы отрезков — точками
  ctx.fillStyle = '#f97316';
  for (const [x1, y1] of p.segments()) ctx.fillRect(x1 - 2, y1 - 2, 4, 4);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px sans-serif';
  ctx.fillText('отрезков: ' + p.segments().length, 20, 250);
}
`,
  tests: `
const r = (segs) => segs.map((s) => s.map((v) => Math.round(v * 1000) / 1000 + 0));

it('треугольник: два lineTo и closePath — три отрезка', () => {
  const p = createPath();
  p.moveTo(0, 0);
  p.lineTo(10, 0);
  p.lineTo(10, 10);
  p.closePath();
  expect(p.segments()).toEqual([[0, 0, 10, 0], [10, 0, 10, 10], [10, 10, 0, 0]]);
});
it('closePath, когда уже стоим в первой точке, — лишнего отрезка нет', () => {
  const p = createPath();
  p.moveTo(0, 0);
  p.lineTo(5, 5);
  p.lineTo(0, 0);
  p.closePath();
  expect(p.segments()).toEqual([[0, 0, 5, 5], [5, 5, 0, 0]]);
});
it('lineTo без moveTo — как moveTo; после closePath новый подпуть начинается с первой точки', () => {
  const p = createPath();
  p.lineTo(1, 1);
  p.lineTo(4, 1);
  p.lineTo(4, 4);
  p.closePath();
  p.lineTo(1, 9);
  expect(p.segments()).toEqual([[1, 1, 4, 1], [4, 1, 4, 4], [4, 4, 1, 1], [1, 1, 1, 9]]);
});
it('rect — четыре отрезка по часовой', () => {
  const p = createPath();
  p.rect(2, 3, 10, 5);
  expect(p.segments()).toEqual([[2, 3, 12, 3], [12, 3, 12, 8], [12, 8, 2, 8], [2, 8, 2, 3]]);
});
it('arc: четверть круга — 4 части по π/8; с текущей точкой — сначала отрезок к началу дуги', () => {
  const p = createPath();
  p.arc(0, 0, 10, 0, Math.PI / 2);
  const s = r(p.segments());
  expect(s.length).toBe(4);
  expect(s[0].slice(0, 2)).toEqual([10, 0]);
  expect(s[3].slice(2)).toEqual([0, 10]);
  const q = createPath();
  q.moveTo(0, 0);
  q.arc(0, 0, 10, 0, 0.1);
  expect(r(q.segments())).toEqual([[0, 0, 10, 0], r([[10, 0, 10 * Math.cos(0.1), 10 * Math.sin(0.1)]])[0]]);
});
it('replay: холст получает тот же путь — точки внутри и снаружи совпадают', () => {
  const p = createPath();
  p.rect(10, 10, 80, 80);
  p.rect(30, 30, 40, 40);
  p.moveTo(150, 50);
  p.arc(150, 50, 30, 0, Math.PI * 2);
  const c = createRecorder(200, 100);
  p.replay(c);
  expect(c.callsOf('beginPath').length).toBe(1);
  expect(c.isPointInPath(20, 20)).toBe(true);
  expect(c.isPointInPath(50, 50, 'evenodd')).toBe(false); // внутренний квадрат — дырка
  expect(c.isPointInPath(50, 50)).toBe(true);
  expect(c.isPointInPath(160, 50)).toBe(true);
  expect(c.isPointInPath(195, 50)).toBe(false);
  c.fill();
  const path = c.callsOf('fill')[0].path;
  expect(path.length).toBe(3);
  expect(path[0].closed).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранить', text: 'Путь — список подпутей, подпуть — список точек и признак «замкнут». Отрезки потом получаются из соседних точек; хранить сразу отрезки неудобно — `closePath` и `replay` хотят знать, где начало подпути.' },
      { title: 'moveTo, lineTo', text: '`moveTo` всегда открывает новый подпуть. `lineTo` добавляет точку в текущий, а если текущего нет — ведёт себя как `moveTo` (так велит спецификация холста).', code: `lineTo(x, y) {
  if (!current) return api.moveTo(x, y);
  current.points.push([x, y]);
}` },
      { title: 'closePath', text: 'Помечаем подпуть замкнутым и сразу открываем новый — с той же первой точки. Поэтому `lineTo` после `closePath` ведёт линию от начала фигуры, а не от последней точки.' },
      { title: 'arc', text: 'Дугу заменяем ломаной: `n` частей по углу не больше π/8. Первая точка дуги — либо `moveTo` (пути нет), либо `lineTo` от текущей точки: так холст рисует «перемычку» от пера к дуге.' },
      { title: 'segments и replay', text: 'Отрезки — пары соседних точек, плюс замыкающий, если подпуть замкнут и последняя точка не совпала с первой. `replay` переводит подпути в команды холста; подпуть из одной точки холст сам пропустит.' },
    ],
    mistakes: [
      'После `closePath` продолжать старый подпуть — следующий `lineTo` пойдёт от последней точки.',
      'Считать замыкающий отрезок всегда — при совпадающих точках появится отрезок нулевой длины.',
      'Делить дугу на фиксированное число частей независимо от угла: маленькая дуга получит лишние точки, круг — слишком мало.',
    ],
  },
  hints: ['Храни `subpaths: [{ points, closed }]` и ссылку на текущий подпуть.', '`closePath` открывает новый подпуть с первой точкой старого.'],
});
