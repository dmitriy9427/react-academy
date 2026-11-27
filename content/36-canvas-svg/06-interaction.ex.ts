import { exercise, playground, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const rayDemo = playground({
  id: 'cv-hit-ray',
  title: 'Луч вправо: сколько раз он пересёк контур',
  env: 'game',
  code: `
// Веди мышью. Из точки идёт луч вправо; жёлтые точки — пересечения с рёбрами.
// Нечётное число пересечений — точка внутри, чётное — снаружи.
const poly = [[80, 40], [250, 90], [400, 30], [370, 220], [250, 150], [120, 230], [150, 130]];

function frame() {
  const x = mouse.x || 200;
  const y = mouse.y || 120;
  const hits = [];
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[i];
    const [bx, by] = poly[j];
    if ((ay > y) === (by > y)) continue;            // ребро не пересекает высоту y
    const cross = ax + ((y - ay) / (by - ay)) * (bx - ax); // x точки пересечения
    if (x < cross) hits.push(cross);                // считаем только правее точки
  }
  const inside = hits.length % 2 === 1;

  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.beginPath();
  poly.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
  ctx.closePath();
  ctx.fillStyle = inside ? '#166534' : '#1e293b';
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(width, y);
  ctx.stroke();
  ctx.fillStyle = '#facc15';
  for (const hx of hits) {
    ctx.beginPath();
    ctx.arc(hx, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(x, y, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '13px monospace';
  ctx.fillText('пересечений: ' + hits.length + ' → ' + (inside ? 'внутри' : 'снаружи'), 12, 258);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const pickingDemo = playground({
  id: 'cv-hit-picking',
  title: 'Скрытый холст цветов — показан рядом',
  env: 'game',
  code: `
// Слева то, что видит пользователь. Справа тот же рисунок, но каждая фигура залита цветом-номером
// (в настоящем приложении этот холст не показывают). Веди мышью по левой половине.
const shapes = [
  { x: 60, y: 80, r: 42, color: '#38bdf8' },
  { x: 120, y: 120, r: 50, color: '#f97316' },
  { x: 175, y: 70, r: 34, color: '#a78bfa' },
  { x: 90, y: 180, r: 30, color: '#4ade80' },
  { x: 180, y: 175, r: 38, color: '#f43f5e' },
];
// Чтобы цвета были различимы глазом, номер умножен на большой шаг
const STEP = 2796202; // 16777215 / 6, с округлением вниз
const colorOf = (i) => '#' + ((i + 1) * STEP).toString(16).padStart(6, '0');

const hit = new OffscreenCanvas(240, 230);
const h = hit.getContext('2d', { willReadFrequently: true });
const circle = (g, s, color) => {
  g.fillStyle = color;
  g.beginPath();
  g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
  g.fill();
};
shapes.forEach((s, i) => circle(h, s, colorOf(i)));

function frame() {
  const x = Math.max(0, Math.min(239, Math.floor(mouse.x || 100)));
  const y = Math.max(0, Math.min(229, Math.floor(mouse.y || 110)));
  const [r, g, b, a] = h.getImageData(x, y, 1, 1).data;
  const value = (r << 16) | (g << 8) | b;
  const index = a === 255 && value % STEP === 0 ? value / STEP - 1 : -1;

  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  shapes.forEach((s, i) => {
    circle(ctx, s, s.color);
    if (i === index) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4; ctx.stroke(); }
  });
  ctx.drawImage(hit, 240, 0);
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 1;
  ctx.strokeRect(240.5, 0.5, 239, 229);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 2, y - 2, 4, 4);
  ctx.fillRect(240 + x - 2, y - 2, 4, 4);
  ctx.font = '13px monospace';
  ctx.fillText('пиксель: ' + [r, g, b, a].join(', '), 12, 250);
  ctx.fillText(index >= 0 ? 'фигура № ' + (index + 1) : a === 0 ? 'пусто' : 'край: цвет не из списка', 260, 250);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const dirtyDemo = playground({
  id: 'cv-hit-dirty',
  title: 'Грязный прямоугольник: перерисовать только изменившееся',
  env: 'game',
  code: `
// 600 неподвижных квадратов и один подвижный кружок под мышью. Перерисовывается только прямоугольник,
// где кружок был и где оказался. Пробел — подсветить этот прямоугольник.
let show = true;
addEventListener('keydown', (e) => { if (e.code === 'Space') show = !show; });
const boxes = [];
for (let i = 0; i < 600; i++) boxes.push({ x: (i * 97) % 470, y: 24 + ((i * 53) % 236), s: 8, color: 'hsl(' + (i * 7) % 360 + ', 60%, 45%)' });
const R = 14;
let prev = { x: 240, y: 135 };
let angle = 0;

function drawRegion(area) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(area.x, area.y, area.w, area.h);
  ctx.clip();                       // за пределы прямоугольника ничего не нарисуется
  ctx.fillStyle = '#10131a';
  ctx.fillRect(area.x, area.y, area.w, area.h);
  let drawn = 0;
  for (const b of boxes) {
    if (b.x + b.s < area.x || b.x > area.x + area.w || b.y + b.s < area.y || b.y > area.y + area.h) continue;
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.s, b.s);
    drawn++;
  }
  ctx.restore();
  return drawn;
}

drawRegion({ x: 0, y: 0, w: width, h: height }); // первый раз — весь холст
let outline = null;

function frame() {
  angle += 0.03;
  const now = {
    x: mouse.x || 240 + Math.cos(angle) * 150,
    y: mouse.y || 140 + Math.sin(angle) * 70,
  };
  if (outline) drawRegion(outline); // стереть прошлую подсветку
  const x = Math.floor(Math.min(prev.x, now.x) - R - 1);
  const y = Math.floor(Math.min(prev.y, now.y) - R - 1);
  const area = {
    x, y,
    w: Math.ceil(Math.max(prev.x, now.x) + R + 1) - x,
    h: Math.ceil(Math.max(prev.y, now.y) + R + 1) - y,
  };
  const drawn = drawRegion(area);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(now.x, now.y, R, 0, Math.PI * 2);
  ctx.fill();
  outline = null;
  if (show) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1;
    ctx.strokeRect(area.x + 0.5, area.y + 0.5, area.w - 1, area.h - 1);
    outline = area;
  }
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, 22);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px monospace';
  ctx.fillText('перерисовано квадратов: ' + drawn + ' из 600 (пробел — рамка)', 8, 15);
  prev = now;
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

// ---------- Квизы ----------

export const pathDprQuiz = quiz({
  id: 'cv-hit-dpr-quiz',
  level: 'M',
  question: 'Холст настроен под dpr = 2, указатель находится в точке (30, 30) в координатах рисования — внутри квадрата. Какой вызов вернёт true?',
  code: `ctx.setTransform(2, 0, 0, 2, 0, 0);
const box = new Path2D();
box.rect(20, 20, 40, 40);
ctx.fill(box);`,
  options: [
    { text: 'ctx.isPointInPath(box, 60, 60)', correct: true, explain: 'Путь переводится матрицей в пиксели буфера (40…120), а точка берётся как есть. Её надо передавать в пикселях буфера: 30 · 2.' },
    { text: 'ctx.isPointInPath(box, 30, 30)', explain: 'Квадрат в буфере занимает от 40 до 120, точка (30, 30) левее и выше.' },
    { text: 'Оба: матрица действует и на путь, и на точку', explain: 'На точку матрица не действует.' },
    { text: 'Ни один: у Path2D нет матрицы', explain: 'При проверке путь переводится текущей матрицей контекста.' },
  ],
});

export const pickingQuiz = quiz({
  id: 'cv-hit-picking-quiz',
  level: 'M',
  question: 'Скрытый холст залит фигурами с цветами-номерами 1, 2, 3 … Почему на границе двух фигур иногда «выбирается» совсем третья?',
  options: [
    { text: 'Края сглаживаются: цвет пикселя — смесь соседних, и смесь номеров 200 и 2 даёт другой существующий номер', correct: true, explain: 'Сглаживание путей на холсте не отключается. Номера разносят так, чтобы смесь не совпадала с настоящим номером, или проверяют найденную фигуру геометрией.' },
    { text: 'getImageData читает соседний пиксель', explain: 'Читается именно запрошенный пиксель буфера.' },
    { text: 'imageSmoothingEnabled нужно выключить', explain: 'Это настройка растяжения картинок (`drawImage`), на края фигур она не действует.' },
    { text: 'Холст хранит цвет с точностью до 16 уровней', explain: 'На канал 256 уровней, непрозрачные цвета сохраняются точно.' },
  ],
});

export const touchQuiz = quiz({
  id: 'cv-hit-touch-quiz',
  level: 'J',
  question: 'Перетаскивание фигуры мышью работает, а пальцем на телефоне фигура чуть сдвигается и «отваливается», страница начинает прокручиваться. Что исправить?',
  options: [
    { text: 'Задать холсту CSS-свойство touch-action: none', correct: true, explain: 'Иначе браузер считает движение пальца прокруткой: присылает `pointercancel` и перестаёт слать `pointermove`.' },
    { text: 'Заменить pointer-события на события мыши', explain: 'События мыши для пальца не приходят во время движения вовсе.' },
    { text: 'Вызвать setPointerCapture — этого достаточно', explain: 'Захват не отменяет прокрутку: браузер всё равно заберёт жест.' },
    { text: 'Увеличить фигуры', explain: 'Попасть станет легче, но жест по-прежнему уйдёт в прокрутку.' },
  ],
});

// ---------- Задачи ----------

export const pointInShape = exercise({
  id: 'cv-point-in-shape',
  title: 'Попадание в круг и прямоугольник',
  level: 'J',
  starter: `
// pointInShape(shape, x, y) → true / false. Граница считается попаданием.
//   { type: 'circle', x, y, r }      — центр и радиус;
//   { type: 'rect', x, y, w, h }     — угол и размеры; w и h могут быть ОТРИЦАТЕЛЬНЫМИ
//                                      (рамку тянули мышью влево или вверх).
// topShape(shapes, x, y) → верхняя фигура под точкой или null. Фигуры рисуются по порядку массива,
// значит верхняя — последняя из тех, в которые попали.
function pointInShape(shape, x, y) {
  return false;
}

function topShape(shapes, x, y) {
  return null;
}
`,
  solution: `
function pointInShape(shape, x, y) {
  if (shape.type === 'circle') {
    const dx = x - shape.x;
    const dy = y - shape.y;
    return dx * dx + dy * dy <= shape.r * shape.r;
  }
  const left = Math.min(shape.x, shape.x + shape.w);
  const right = Math.max(shape.x, shape.x + shape.w);
  const top = Math.min(shape.y, shape.y + shape.h);
  const bottom = Math.max(shape.y, shape.y + shape.h);
  return x >= left && x <= right && y >= top && y <= bottom;
}

function topShape(shapes, x, y) {
  for (let i = shapes.length - 1; i >= 0; i--) {
    if (pointInShape(shapes[i], x, y)) return shapes[i];
  }
  return null;
}
`,
  tests: `
const tCircle = { type: 'circle', x: 10, y: 20, r: 5 };
const tRect = { type: 'rect', x: 10, y: 10, w: 20, h: 10 };

it('круг: центр, внутри, граница', () => {
  expect(pointInShape(tCircle, 10, 20)).toBe(true);
  expect(pointInShape(tCircle, 12, 22)).toBe(true);
  expect(pointInShape(tCircle, 13, 24)).toBe(true); // ровно 5
});
it('круг: угол описанного квадрата — мимо', () => {
  expect(pointInShape(tCircle, 14, 24)).toBe(false);
  expect(pointInShape(tCircle, 5.9, 15.9)).toBe(false);
});
it('прямоугольник: внутри, края, снаружи с каждой стороны', () => {
  expect(pointInShape(tRect, 15, 15)).toBe(true);
  expect(pointInShape(tRect, 10, 10)).toBe(true);
  expect(pointInShape(tRect, 30, 20)).toBe(true);
  for (const [x, y] of [[9.9, 15], [30.1, 15], [15, 9.9], [15, 20.1]]) expect(pointInShape(tRect, x, y)).toBe(false);
});
it('отрицательные ширина и высота', () => {
  const r = { type: 'rect', x: 30, y: 20, w: -20, h: -10 };
  expect(pointInShape(r, 15, 15)).toBe(true);
  expect(pointInShape(r, 35, 15)).toBe(false);
  expect(pointInShape(r, 15, 25)).toBe(false);
});
it('верхняя — последняя в массиве из задетых', () => {
  const a = { type: 'rect', x: 0, y: 0, w: 50, h: 50 };
  const b = { type: 'circle', x: 20, y: 20, r: 10 };
  expect(topShape([a, b], 20, 20)).toBe(b);
  expect(topShape([b, a], 20, 20)).toBe(a);
  expect(topShape([a, b], 40, 40)).toBe(a);
});
it('мимо всех — null; массив не перевёрнут', () => {
  const list = [tCircle, tRect];
  expect(topShape(list, 100, 100)).toBe(null);
  topShape(list, 15, 15);
  expect(list[0]).toBe(tCircle);
  expect(topShape([], 0, 0)).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Круг без корня', text: 'Расстояние до центра — `√(dx² + dy²)`. Сравнивать можно квадраты: для точки (13, 24) и центра (10, 20) это `9 + 16 = 25 ≤ 25`.', code: `return dx * dx + dy * dy <= shape.r * shape.r;` },
      { title: 'Привести прямоугольник', text: 'При `x = 30, w = −20` левый край — 10. `min` и `max` дают края при любом знаке.', code: `const left = Math.min(shape.x, shape.x + shape.w);
const right = Math.max(shape.x, shape.x + shape.w);` },
      { title: 'Четыре сравнения', text: 'Точка внутри, когда она между краями по обеим осям.', code: `return x >= left && x <= right && y >= top && y <= bottom;` },
      { title: 'Сверху вниз', text: 'Нарисованное позже лежит выше, поэтому перебираем с конца и возвращаем первое совпадение.', code: `for (let i = shapes.length - 1; i >= 0; i--) {` },
    ],
    mistakes: [
      'Проверить круг как квадрат (`Math.abs(dx) <= r && Math.abs(dy) <= r`) — щелчки по пустым углам будут засчитаны.',
      '`shapes.reverse().find(...)`: `reverse` переворачивает массив на месте, и порядок рисования портится.',
      'Обход с начала: выбирается нижняя фигура, скрытая под другими.',
    ],
  },
  hints: ['Для круга сравни квадрат расстояния с квадратом радиуса.', 'Перебирай фигуры с конца массива.'],
});

export const polygonHit = exercise({
  id: 'cv-polygon-hit',
  title: 'Многоугольник и толстая линия',
  level: 'M',
  starter: `
// points — массив точек [x, y].
//
// pointInPolygon(points, x, y) → точка внутри замкнутого многоугольника? Метод луча: считаем пересечения
//   горизонтального луча вправо с рёбрами (последнее ребро соединяет последнюю точку с первой);
//   нечётное число — внутри. Точки прямо на границе тесты не проверяют.
//
// distanceToSegment(a, b, x, y) → расстояние от точки (x, y) до ОТРЕЗКА ab (не до бесконечной прямой).
//
// hitPolyline(points, x, y, tolerance) → точка не дальше tolerance от ломаной (незамкнутой)?
function pointInPolygon(points, x, y) {
  return false;
}

function distanceToSegment(a, b, x, y) {
  return 0;
}

function hitPolyline(points, x, y, tolerance) {
  return false;
}
`,
  solution: `
function pointInPolygon(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if ((ay > y) === (by > y)) continue;
    const cross = ax + ((y - ay) / (by - ay)) * (bx - ax);
    if (x < cross) inside = !inside;
  }
  return inside;
}

function distanceToSegment(a, b, x, y) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length2 = dx * dx + dy * dy;
  let t = length2 > 0 ? ((x - a[0]) * dx + (y - a[1]) * dy) / length2 : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (a[0] + dx * t), y - (a[1] + dy * t));
}

function hitPolyline(points, x, y, tolerance) {
  for (let i = 1; i < points.length; i++) {
    if (distanceToSegment(points[i - 1], points[i], x, y) <= tolerance) return true;
  }
  return false;
}
`,
  tests: `
const tSquare = [[0, 0], [10, 0], [10, 10], [0, 10]];
// «подкова»: выемка сверху между x = 10 и x = 20
const tU = [[0, 0], [10, 0], [10, 20], [20, 20], [20, 0], [30, 0], [30, 30], [0, 30]];

it('квадрат: внутри и со всех четырёх сторон снаружи', () => {
  expect(pointInPolygon(tSquare, 5, 5)).toBe(true);
  for (const [x, y] of [[-1, 5], [11, 5], [5, -1], [5, 11]]) expect(pointInPolygon(tSquare, x, y)).toBe(false);
});
it('невыпуклый: выемка снаружи, стенки и дно внутри', () => {
  expect(pointInPolygon(tU, 15, 10)).toBe(false);
  expect(pointInPolygon(tU, 5, 10)).toBe(true);
  expect(pointInPolygon(tU, 25, 10)).toBe(true);
  expect(pointInPolygon(tU, 15, 25)).toBe(true);
  expect(pointInPolygon(tU, -5, 10)).toBe(false);
});
it('луч через вершину не считается дважды', () => {
  const diamond = [[10, 0], [20, 10], [10, 20], [0, 10]];
  expect(pointInPolygon(diamond, 5, 10)).toBe(true);
  expect(pointInPolygon(diamond, -5, 10)).toBe(false);
  expect(pointInPolygon(diamond, 25, 10)).toBe(false);
});
it('замыкающее ребро учитывается', () => {
  const triangle = [[0, 0], [10, 10], [0, 10]];
  expect(pointInPolygon(triangle, 2, 8)).toBe(true);
  expect(pointInPolygon(triangle, -2, 8)).toBe(false);
});
it('расстояние до отрезка: напротив середины', () => {
  expect(distanceToSegment([0, 0], [10, 0], 4, 3)).toBeCloseTo(3, 10);
});
it('расстояние до отрезка: за концами — до конца', () => {
  expect(distanceToSegment([0, 0], [10, 0], 13, 4)).toBeCloseTo(5, 10);
  expect(distanceToSegment([0, 0], [10, 0], -6, -8)).toBeCloseTo(10, 10);
});
it('наклонный отрезок и отрезок нулевой длины', () => {
  expect(distanceToSegment([0, 0], [10, 10], 10, 0)).toBeCloseTo(Math.SQRT2 * 5, 10);
  expect(distanceToSegment([2, 2], [2, 2], 5, 6)).toBeCloseTo(5, 10);
});
it('ломаная: любой участок, допуск включительно', () => {
  const line = [[0, 0], [10, 0], [10, 10]];
  expect(hitPolyline(line, 5, 2, 2)).toBe(true);
  expect(hitPolyline(line, 12, 7, 2)).toBe(true);
  expect(hitPolyline(line, 5, 2.1, 2)).toBe(false);
});
it('ломаная не замыкается; одна точка — не линия', () => {
  expect(hitPolyline([[0, 0], [10, 0], [10, 10]], 5, 5, 1)).toBe(false);
  expect(hitPolyline([[3, 3]], 3, 3, 1)).toBe(false);
});
`,
  walkthrough: {
    steps: [
      { title: 'Пары соседних вершин', text: 'Приём `j = i++` даёт рёбра «текущая — предыдущая», причём первое — между первой и последней точкой. Замыкание получается само.', code: `for (let i = 0, j = points.length - 1; i < points.length; j = i++) {` },
      { title: 'Пересекает ли ребро высоту луча', text: 'Один конец выше `y`, другой нет. Строгое `>` с обеих сторон делает вершину принадлежащей только одному из двух соседних рёбер, поэтому луч через вершину не считается дважды. Горизонтальные рёбра отсеиваются тоже — деления на ноль нет.', code: `if ((ay > y) === (by > y)) continue;` },
      { title: 'Где пересечение', text: 'Доля пути по высоте `(y − ay) / (by − ay)` переносится на ось x. Считаем только пересечения правее точки.', code: `const cross = ax + ((y - ay) / (by - ay)) * (bx - ax);
if (x < cross) inside = !inside;` },
      { title: 'Проекция на отрезок', text: '`t` — где на отрезке ближайшая точка: 0 — начало, 1 — конец. Для (4, 3) и отрезка от (0, 0) до (10, 0) это `40 / 100 = 0,4`. Зажим не даёт уйти на продолжение прямой.', code: `t = Math.max(0, Math.min(1, t));` },
      { title: 'Ломаная', text: 'Достаточно одного участка в пределах допуска.', code: `if (distanceToSegment(points[i - 1], points[i], x, y) <= tolerance) return true;` },
    ],
    mistakes: [
      '`(ay >= y) !== (by <= y)` и подобные смешанные знаки: луч через вершину засчитывается дважды или ни разу.',
      'Не зажимать `t`: щелчок далеко за концом линии, но на её продолжении, засчитывается.',
      'Не обработать отрезок нулевой длины: деление на ноль даёт `NaN`.',
      'Замкнуть ломаную: появляется «невидимое» ребро, в которое можно попасть.',
    ],
  },
  hints: ['Ребро важно, только если его концы по разные стороны горизонтали точки.', 'Ближайшая точка отрезка: проекция `t`, зажатая в 0…1.'],
});

export const colorPick = exercise({
  id: 'cv-color-picking',
  title: 'Номер фигуры по цвету пикселя',
  level: 'M',
  env: 'game',
  starter: `
// Фигуры пронумерованы с 1. На скрытом холсте фигура номер id залита цветом, кодирующим этот номер:
// красный — старший байт, зелёный — средний, синий — младший.
//
// idToColor(id) → строка '#rrggbb' (шесть шестнадцатеричных цифр, строчные). Пример: 70000 → '#011170'.
// colorToId(r, g, b) → число.
// pickAt(hitCtx, x, y, count) → номер фигуры под точкой или null. x, y — пиксели буфера, могут быть дробными.
//   null, если пиксель не полностью непрозрачен, либо номер равен 0 или больше count.
//   Читать только ОДИН пиксель.
function idToColor(id) {
  return '#000000';
}

function colorToId(r, g, b) {
  return 0;
}

function pickAt(hitCtx, x, y, count) {
  return null;
}
`,
  solution: `
function idToColor(id) {
  return '#' + id.toString(16).padStart(6, '0');
}

function colorToId(r, g, b) {
  return r * 65536 + g * 256 + b;
}

function pickAt(hitCtx, x, y, count) {
  const [r, g, b, a] = hitCtx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
  if (a !== 255) return null;
  const id = colorToId(r, g, b);
  return id >= 1 && id <= count ? id : null;
}
`,
  demo: `
{
  const rects = [[40, 40, 120, 90], [120, 90, 140, 100], [300, 60, 100, 150]];
  const hit = new OffscreenCanvas(480, 270);
  const h = hit.getContext('2d', { willReadFrequently: true });
  rects.forEach((r, i) => {
    h.fillStyle = idToColor(i + 1);
    h.fillRect(...r);
  });
  let t = 0;
  runGame({
    update(dt) { t += dt; },
    draw() {
      const x = mouse.x || 240 + Math.cos(t) * 150;
      const y = mouse.y || 130 + Math.sin(t * 1.7) * 70;
      const id = pickAt(h, x, y, rects.length);
      ctx.fillStyle = '#10131a';
      ctx.fillRect(0, 0, width, height);
      rects.forEach((r, i) => {
        ctx.fillStyle = id === i + 1 ? '#facc15' : ['#0369a1', '#7c3aed', '#0f766e'][i];
        ctx.fillRect(...r);
      });
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, y - 3, 6, 6);
      ctx.font = '14px monospace';
      ctx.fillText('под точкой: ' + (id === null ? 'ничего' : 'фигура ' + id), 12, 20);
    },
  });
}
`,
  tests: `
it('номер в цвет: малые и большие', () => {
  expect(idToColor(1)).toBe('#000001');
  expect(idToColor(255)).toBe('#0000ff');
  expect(idToColor(256)).toBe('#000100');
  expect(idToColor(70000)).toBe('#011170');
  expect(idToColor(16777215)).toBe('#ffffff');
});
it('цвет в номер', () => {
  expect(colorToId(0, 0, 1)).toBe(1);
  expect(colorToId(0, 1, 0)).toBe(256);
  expect(colorToId(1, 17, 112)).toBe(70000);
  expect(colorToId(255, 255, 255)).toBe(16777215);
});
const tHit = () => {
  const g = createRecorder(20, 10);
  g.fillStyle = idToColor(1);
  g.fillRect(0, 0, 10, 10);
  g.fillStyle = idToColor(300);
  g.fillRect(5, 0, 10, 10);
  return g;
};
it('верхняя фигура и нижняя', () => {
  const g = tHit();
  expect(pickAt(g, 2, 2, 300)).toBe(1);
  expect(pickAt(g, 7, 2, 300)).toBe(300);
  expect(pickAt(g, 14, 9, 300)).toBe(300);
});
it('дробные координаты — пиксель, в который попали', () => {
  expect(pickAt(tHit(), 4.9, 3.7, 300)).toBe(1);
});
it('пустое место — null', () => {
  expect(pickAt(tHit(), 17, 5, 300)).toBe(null);
});
it('полупрозрачный край — null, даже если цвет похож на номер', () => {
  const g = createRecorder(4, 1);
  g.fillStyle = idToColor(2);
  g.fillRect(0, 0, 1.5, 1); // второй пиксель закрашен наполовину
  expect(pickAt(g, 0, 0, 10)).toBe(2);
  expect(pickAt(g, 1, 0, 10)).toBe(null);
});
it('номер 0 и номер больше количества — null', () => {
  const g = createRecorder(4, 1);
  g.fillStyle = '#000000';
  g.fillRect(0, 0, 1, 1);
  g.fillStyle = idToColor(11);
  g.fillRect(1, 0, 1, 1);
  expect(pickAt(g, 0, 0, 10)).toBe(null);
  expect(pickAt(g, 1, 0, 10)).toBe(null);
  expect(pickAt(g, 1, 0, 11)).toBe(11);
});
it('читается ровно один пиксель', () => {
  const g = tHit();
  g.reset();
  pickAt(g, 7.5, 2.5, 300);
  const reads = g.callsOf('getImageData');
  expect(reads.length).toBe(1);
  expect(reads[0].args).toEqual([7, 2, 1, 1]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Число — это три байта', text: '`toString(16)` записывает число шестнадцатеричными цифрами, `padStart` дополняет нулями до шести. 70000 — это `11170`, с нулём впереди `011170`.', code: `return '#' + id.toString(16).padStart(6, '0');` },
      { title: 'Обратно', text: 'Старший байт весит `256 · 256 = 65536`, средний — 256. `1·65536 + 17·256 + 112 = 70000`.', code: `return r * 65536 + g * 256 + b;` },
      { title: 'Один пиксель', text: 'Читаем квадрат 1 × 1 в целых координатах.', code: `const [r, g, b, a] = hitCtx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;` },
      { title: 'Недоверие к краям', text: 'Полупрозрачный пиксель — это сглаженный край, его цвет ненадёжен. Номер вне диапазона — тоже.', code: `if (a !== 255) return null;
const id = colorToId(r, g, b);
return id >= 1 && id <= count ? id : null;` },
    ],
    mistakes: [
      'Без `padStart`: `#1` — недопустимый цвет, холст молча оставит прежний.',
      'Номера с нуля: чёрный пиксель не отличить от «ничего», а пустой холст читается как `(0, 0, 0, 0)`.',
      'Не проверить альфу: на краю фигуры получится случайный номер.',
    ],
  },
  hints: ['`(70000).toString(16)` — посмотри, что получится.', 'Альфа — четвёртый байт пикселя.'],
});

export const pointerBug = exercise({
  id: 'cv-pointer-bug',
  title: 'Щелчок попадает мимо',
  level: 'M',
  kind: 'bug',
  starter: `
// toDrawing(event, canvas, dpr) → { x, y } — положение указателя В КООРДИНАТАХ РИСОВАНИЯ.
//   Холст настроен как в уроке 36/03: canvas.width = ширина рисования · dpr, матрица setTransform(dpr, …).
//   На странице элемент может быть показан любого размера (его растянул или сжал CSS) и где угодно.
//   event.clientX / clientY — указатель относительно левого верхнего угла ОКНА браузера;
//   canvas.getBoundingClientRect() — { left, top, width, height } элемента относительно того же угла.
//   Рамок и отступов (border, padding) у холста нет.
// Сейчас на обычном мониторе вверху страницы всё работает, а после прокрутки, на ретине и в сжатой
// колонке щелчки уезжают. Найди и исправь.
function toDrawing(event, canvas, dpr) {
  return {
    x: (event.clientX - canvas.offsetLeft) * dpr,
    y: (event.clientY - canvas.offsetTop) * dpr,
  };
}
`,
  solution: `
function toDrawing(event, canvas, dpr) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) * (canvas.width / rect.width)) / dpr,
    y: ((event.clientY - rect.top) * (canvas.height / rect.height)) / dpr,
  };
}
`,
  tests: `
// холст: рисуем в 300 × 150; на странице он в элементе box, offsetLeft/Top — место в родителе (без прокрутки)
const tCanvas = (dpr, box, offset = { left: box.left, top: box.top }) => ({
  width: 300 * dpr,
  height: 150 * dpr,
  offsetLeft: offset.left,
  offsetTop: offset.top,
  getBoundingClientRect: () => box,
});
const tNear = (p, x, y) => {
  expect(p.x).toBeCloseTo(x, 8);
  expect(p.y).toBeCloseTo(y, 8);
};

it('обычный экран, без прокрутки', () => {
  const c = tCanvas(1, { left: 20, top: 10, width: 300, height: 150 });
  tNear(toDrawing({ clientX: 170, clientY: 85 }, c, 1), 150, 75);
});
it('экран с dpr 2: координаты рисования не удваиваются', () => {
  const c = tCanvas(2, { left: 20, top: 10, width: 300, height: 150 });
  tNear(toDrawing({ clientX: 170, clientY: 85 }, c, 2), 150, 75);
});
it('страница прокручена: элемент уехал вверх относительно окна', () => {
  const c = tCanvas(2, { left: 20, top: -90, width: 300, height: 150 }, { left: 20, top: 400 });
  tNear(toDrawing({ clientX: 20, clientY: -40 }, c, 2), 0, 50);
});
it('холст сжат колонкой вдвое', () => {
  const c = tCanvas(2, { left: 0, top: 0, width: 150, height: 75 });
  tNear(toDrawing({ clientX: 75, clientY: 30 }, c, 2), 150, 60);
});
it('растянут только по ширине, dpr 3', () => {
  const c = tCanvas(3, { left: 5, top: 5, width: 450, height: 150 });
  tNear(toDrawing({ clientX: 230, clientY: 55 }, c, 3), 150, 50);
});
it('родитель со своим положением: offsetLeft не равен месту в окне', () => {
  const c = tCanvas(1, { left: 220, top: 130, width: 300, height: 150 }, { left: 8, top: 8 });
  tNear(toDrawing({ clientX: 230, clientY: 150 }, c, 1), 10, 20);
});
`,
  walkthrough: {
    steps: [
      { title: 'Общая точка отсчёта', text: '`clientX` отсчитывается от окна, а `offsetLeft` — от родителя в раскладке страницы. После прокрутки или внутри позиционированного блока разность бессмысленна. `getBoundingClientRect` меряет от того же угла, что и `clientX`.', code: `const rect = canvas.getBoundingClientRect();` },
      { title: 'Из CSS-пикселей в буфер', text: '`canvas.width / rect.width` — сколько пикселей буфера на один пиксель элемента. Это учитывает и плотность, и растяжение.' },
      { title: 'Из буфера в координаты рисования', text: 'Матрица умножает координаты рисования на `dpr`, значит обратно — делим. Для сжатой вдвое колонки: `75 · (600 / 150) / 2 = 150`.', code: `x: ((event.clientX - rect.left) * (canvas.width / rect.width)) / dpr,` },
    ],
    mistakes: [
      'Заменить только `offsetLeft` на `rect.left` и оставить `* dpr`: рисование идёт в CSS-координатах, умножать нечего.',
      '`(clientX − rect.left)` без поправки на размер: работает, пока элемент показан ровно того размера, под который настроен холст.',
      'Запомнить `rect` один раз при запуске: он меняется при прокрутке и изменении вёрстки.',
    ],
  },
  hints: ['Относительно чего отсчитаны clientX и offsetLeft?', 'Две поправки: отношение «буфер / размер на странице» и деление на dpr.'],
});

export const dirtyRect = exercise({
  id: 'cv-dirty-rect',
  title: 'Что перерисовать: объединение прямоугольников',
  level: 'M',
  starter: `
// dirtyRect(rects, pad, width, height) → { x, y, w, h } или null.
//   rects — изменившиеся области { x, y, w, h } (w, h не отрицательны, числа могут быть дробными);
//   результат — один прямоугольник, накрывающий их все:
//     1) расширенный на pad с каждой стороны (запас на сглаживание и обводку);
//     2) с ЦЕЛЫМИ краями: левый и верхний округлены вниз, правый и нижний — вверх;
//     3) обрезанный по холсту width × height.
//   Пустой список или область целиком вне холста → null.
function dirtyRect(rects, pad, width, height) {
  return null;
}
`,
  solution: `
function dirtyRect(rects, pad, width, height) {
  if (rects.length === 0) return null;
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  for (const r of rects) {
    left = Math.min(left, r.x);
    top = Math.min(top, r.y);
    right = Math.max(right, r.x + r.w);
    bottom = Math.max(bottom, r.y + r.h);
  }
  left = Math.max(0, Math.floor(left - pad));
  top = Math.max(0, Math.floor(top - pad));
  right = Math.min(width, Math.ceil(right + pad));
  bottom = Math.min(height, Math.ceil(bottom + pad));
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, w: right - left, h: bottom - top };
}
`,
  tests: `
it('пустой список — null', () => {
  expect(dirtyRect([], 1, 100, 100)).toBe(null);
});
it('один целый прямоугольник без запаса', () => {
  expect(dirtyRect([{ x: 10, y: 20, w: 30, h: 40 }], 0, 200, 200)).toEqual({ x: 10, y: 20, w: 30, h: 40 });
});
it('два: старое и новое место фигуры', () => {
  const r = dirtyRect([{ x: 50, y: 10, w: 10, h: 10 }, { x: 20, y: 30, w: 10, h: 10 }], 0, 200, 200);
  expect(r).toEqual({ x: 20, y: 10, w: 40, h: 30 });
});
it('запас с каждой стороны', () => {
  expect(dirtyRect([{ x: 10, y: 10, w: 10, h: 10 }], 2, 100, 100)).toEqual({ x: 8, y: 8, w: 14, h: 14 });
});
it('дробные края округляются наружу', () => {
  // от 10.6 до 20.8 → 10…21; от 5.9 до 9.1 → 5…10
  expect(dirtyRect([{ x: 10.6, y: 5.9, w: 10.2, h: 3.2 }], 0, 100, 100)).toEqual({ x: 10, y: 5, w: 11, h: 5 });
});
it('обрезка по холсту со всех сторон', () => {
  expect(dirtyRect([{ x: -5, y: -5, w: 200, h: 200 }], 3, 100, 60)).toEqual({ x: 0, y: 0, w: 100, h: 60 });
  expect(dirtyRect([{ x: 90, y: 50, w: 30, h: 30 }], 0, 100, 60)).toEqual({ x: 90, y: 50, w: 10, h: 10 });
});
it('целиком вне холста — null', () => {
  expect(dirtyRect([{ x: 150, y: 10, w: 10, h: 10 }], 0, 100, 100)).toBe(null);
  expect(dirtyRect([{ x: -30, y: 10, w: 10, h: 10 }], 0, 100, 100)).toBe(null);
  expect(dirtyRect([{ x: 10, y: 100, w: 10, h: 10 }], 0, 100, 100)).toBe(null);
});
it('исходные прямоугольники не меняются', () => {
  const a = { x: 1.5, y: 1.5, w: 2, h: 2 };
  dirtyRect([a], 1, 10, 10);
  expect(a).toEqual({ x: 1.5, y: 1.5, w: 2, h: 2 });
});
`,
  walkthrough: {
    steps: [
      { title: 'Края вместо размеров', text: 'Объединять удобно крайние координаты: наименьшие левую и верхнюю, наибольшие правую и нижнюю. Старт с бесконечностей позволяет первому прямоугольнику задать все четыре.', code: `left = Math.min(left, r.x);
right = Math.max(right, r.x + r.w);` },
      { title: 'Запас и целые числа', text: 'Сначала расширяем, потом округляем наружу: левый вниз, правый вверх. Дробный край области обрезки оставил бы полупрозрачный шов.', code: `left = Math.max(0, Math.floor(left - pad));
right = Math.min(width, Math.ceil(right + pad));` },
      { title: 'Пустота', text: 'Если после обрезки правый край не правее левого (или нижний не ниже верхнего), перерисовывать нечего.', code: `if (right <= left || bottom <= top) return null;` },
      { title: 'Обратно в x, y, w, h', text: 'Ширину считаем от уже обрезанных и округлённых краёв.', code: `return { x: left, y: top, w: right - left, h: bottom - top };` },
    ],
    mistakes: [
      'Округлить `x` и `w` по отдельности: для `x = 10.6`, `w = 10.6` получится `10 + 11 = 21`, а правый край 21,2 требует 22. Округлять надо сами края.',
      '`Math.round` — часть изменившейся области остаётся неперерисованной.',
      'Обрезать `x` до нуля, не уменьшив ширину.',
    ],
  },
  hints: ['Переведи каждый прямоугольник в четыре края.', 'Порядок: объединить → расширить → округлить наружу → обрезать → проверить пустоту.'],
});

export const dragger = exercise({
  id: 'cv-dragger',
  title: '🔧 Перетаскивание фигур',
  level: 'S',
  env: 'game',
  starter: `
// createDragger(shapes) → управление перетаскиванием. shapes — массив кругов { x, y, r }, нижний первым;
// массив и объекты меняются НА МЕСТЕ.
//   down(x, y, pointerId) → захваченный круг или null. Берётся ВЕРХНИЙ круг под точкой (граница — попадание);
//       он переносится в конец массива (становится верхним). Круг не прыгает центром под указатель: смещение
//       «центр − указатель» запоминается. Пока что-то тащат, новые down не действуют (возвращают null).
//   move(x, y, pointerId) → null, если этот указатель ничего не тащит. Иначе круг переезжает, а результат —
//       массив из двух прямоугольников { x, y, w, h }: где круг был и где стал (квадрат вокруг круга).
//   up(pointerId) → отпущенный круг или null.
//   cancel(pointerId) → то же, но круг возвращается туда, где был в момент down (порядок в массиве остаётся новым).
//   active — захваченный круг или null (только чтение).
function createDragger(shapes) {
  return {
    active: null,
    down(x, y, pointerId) { return null; },
    move(x, y, pointerId) { return null; },
    up(pointerId) { return null; },
    cancel(pointerId) { return null; },
  };
}
`,
  solution: `
function createDragger(shapes) {
  let drag = null; // { shape, id, dx, dy, startX, startY }
  const bounds = (s) => ({ x: s.x - s.r, y: s.y - s.r, w: s.r * 2, h: s.r * 2 });
  const finish = (pointerId, restore) => {
    if (!drag || drag.id !== pointerId) return null;
    const { shape, startX, startY } = drag;
    if (restore) {
      shape.x = startX;
      shape.y = startY;
    }
    drag = null;
    return shape;
  };
  return {
    get active() {
      return drag ? drag.shape : null;
    },
    down(x, y, pointerId) {
      if (drag) return null;
      for (let i = shapes.length - 1; i >= 0; i--) {
        const s = shapes[i];
        if ((x - s.x) ** 2 + (y - s.y) ** 2 > s.r ** 2) continue;
        shapes.splice(i, 1);
        shapes.push(s);
        drag = { shape: s, id: pointerId, dx: s.x - x, dy: s.y - y, startX: s.x, startY: s.y };
        return s;
      }
      return null;
    },
    move(x, y, pointerId) {
      if (!drag || drag.id !== pointerId) return null;
      const { shape, dx, dy } = drag;
      const before = bounds(shape);
      shape.x = x + dx;
      shape.y = y + dy;
      return [before, bounds(shape)];
    },
    up(pointerId) {
      return finish(pointerId, false);
    },
    cancel(pointerId) {
      return finish(pointerId, true);
    },
  };
}
`,
  demo: `
{
  const shapes = [{ x: 110, y: 120, r: 45 }, { x: 160, y: 150, r: 40 }, { x: 330, y: 120, r: 55 }];
  const colors = new Map([[shapes[0], '#38bdf8'], [shapes[1], '#f97316'], [shapes[2], '#a78bfa']]);
  const drag = createDragger(shapes);
  addEventListener('mousedown', (e) => drag.down(e.x, e.y, 1));
  addEventListener('mousemove', (e) => drag.move(e.x, e.y, 1));
  addEventListener('mouseup', () => drag.up(1));
  addEventListener('keydown', (e) => { if (e.code === 'Escape') drag.cancel(1); });
  function frame() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const s of shapes) {
      ctx.fillStyle = colors.get(s);
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
      if (s === drag.active) { ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.stroke(); }
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('тащи круги мышью · Esc — вернуть на место', 12, 258);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
`,
  tests: `
const tScene = () => {
  const a = { x: 10, y: 10, r: 8 };
  const b = { x: 16, y: 10, r: 8 };
  const c = { x: 60, y: 60, r: 5 };
  const list = [a, b, c];
  return { a, b, c, list, d: createDragger(list) };
};
const tOrder = (s) => s.list.map((x) => (x === s.a ? 'a' : x === s.b ? 'b' : 'c')).join('');

it('берётся верхний из перекрытых и становится последним', () => {
  const s = tScene();
  expect(s.d.down(13, 10, 1)).toBe(s.b);
  expect(s.d.active).toBe(s.b);
  expect(tOrder(s)).toBe('acb');
});
it('нижний тоже можно взять там, где он открыт, и он поднимается', () => {
  const s = tScene();
  expect(s.d.down(3, 10, 1)).toBe(s.a);
  expect(tOrder(s)).toBe('bca');
});
it('мимо — null, порядок цел, move не действует', () => {
  const s = tScene();
  expect(s.d.down(40, 40, 1)).toBe(null);
  expect(s.d.down(16.1 + 8, 10, 1)).toBe(null);
  expect(s.d.move(50, 50, 1)).toBe(null);
  expect(s.d.active).toBe(null);
  expect(tOrder(s)).toBe('abc');
});
it('граница круга — попадание', () => {
  const s = tScene();
  expect(s.d.down(65, 60, 1)).toBe(s.c);
});
it('круг не прыгает под указатель: смещение сохраняется', () => {
  const s = tScene();
  s.d.down(63, 58, 1);
  expect([s.c.x, s.c.y]).toEqual([60, 60]);
  s.d.move(73, 68, 1);
  expect([s.c.x, s.c.y]).toEqual([70, 70]);
  s.d.move(23, 8, 1);
  expect([s.c.x, s.c.y]).toEqual([20, 10]);
});
it('move возвращает старое и новое место', () => {
  const s = tScene();
  s.d.down(60, 60, 1);
  expect(s.d.move(80, 50, 1)).toEqual([{ x: 55, y: 55, w: 10, h: 10 }, { x: 75, y: 45, w: 10, h: 10 }]);
  expect(s.d.move(81, 50, 1)[0]).toEqual({ x: 75, y: 45, w: 10, h: 10 });
});
it('чужой указатель не двигает и не отпускает, второй палец не перехватывает', () => {
  const s = tScene();
  s.d.down(60, 60, 1);
  expect(s.d.down(3, 10, 2)).toBe(null);
  expect(s.d.move(0, 0, 2)).toBe(null);
  expect(s.d.up(2)).toBe(null);
  expect(s.d.cancel(2)).toBe(null);
  expect(s.d.active).toBe(s.c);
  expect([s.c.x, s.c.y]).toEqual([60, 60]);
  expect(tOrder(s)).toBe('abc');
});
it('up отпускает на новом месте, дальше можно брать снова', () => {
  const s = tScene();
  s.d.down(60, 60, 1);
  s.d.move(70, 70, 1);
  expect(s.d.up(1)).toBe(s.c);
  expect(s.d.active).toBe(null);
  expect(s.d.move(0, 0, 1)).toBe(null);
  expect([s.c.x, s.c.y]).toEqual([70, 70]);
  expect(s.d.down(3, 10, 7)).toBe(s.a);
});
it('cancel возвращает на исходное место, а порядок остаётся новым', () => {
  const s = tScene();
  s.d.down(3, 10, 1);
  s.d.move(30, 40, 1);
  s.d.move(50, 5, 1);
  expect(s.d.cancel(1)).toBe(s.a);
  expect([s.a.x, s.a.y]).toEqual([10, 10]);
  expect(s.d.active).toBe(null);
  expect(tOrder(s)).toBe('bca');
});
it('повторное отпускание — null', () => {
  const s = tScene();
  s.d.down(60, 60, 1);
  s.d.up(1);
  expect(s.d.up(1)).toBe(null);
  expect(s.d.cancel(1)).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Всё состояние — в одном объекте', text: '`drag` либо `null`, либо описание жеста: фигура, номер указателя, смещение и старт. Разрозненные флаги легко рассогласовать.', code: `let drag = null; // { shape, id, dx, dy, startX, startY }` },
      { title: 'Захват сверху вниз', text: 'Перебираем с конца. Найденный круг вырезаем и кладём в конец: он нарисуется поверх всех. Здесь `splice` уместен — это одно действие на щелчок, а не на кадр.', code: `shapes.splice(i, 1);
shapes.push(s);` },
      { title: 'Смещение', text: 'Взяли круг с центром (60, 60) в точке (63, 58): смещение (−3, 2). При движении центр равен указателю плюс смещение.', code: `dx: s.x - x, dy: s.y - y` },
      { title: 'Старое место — до изменения', text: 'Прямоугольник «где был» снимается до записи новых координат.', code: `const before = bounds(shape);
shape.x = x + dx;
shape.y = y + dy;
return [before, bounds(shape)];` },
      { title: 'Общий конец жеста', text: '`up` и `cancel` отличаются одной деталью, поэтому делят функцию.', code: `if (!drag || drag.id !== pointerId) return null;` },
    ],
    mistakes: [
      'Ставить центр круга прямо в точку указателя: в момент захвата круг дёргается.',
      'Не проверять `pointerId`: второй палец на экране перехватывает или бросает чужой жест.',
      'Вернуть из `move` один и тот же объект для «было» и «стало» или снять «было» после изменения.',
      'В `cancel` вернуть позицию предыдущего `move`, а не начала жеста.',
    ],
  },
  hints: ['Заведи одну переменную с описанием текущего жеста.', 'Для порядка: найденный элемент — `splice` и `push`.'],
});
