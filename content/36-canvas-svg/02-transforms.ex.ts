import { exercise, playground, quiz } from '../../src/data/types';

// ---------- Песочницы ----------

export const gridDemo = playground({
  id: 'cv-transform-grid',
  title: 'Двигается не фигура, а система координат',
  env: 'game',
  code: `
// Пробел — следующий шаг. Клавиша R — поменять местами translate и rotate.
// Серая сетка — обычные координаты холста. Цветные оси и квадрат рисуются ПОСЛЕ вызовов матрицы:
// код рисования всегда один и тот же — fillRect(0, 0, 60, 40).
let step = 0;
let swapped = false;
addEventListener('keydown', (e) => {
  if (e.code === 'Space') step = (step + 1) % 4;
  if (e.code === 'KeyR') swapped = !swapped;
});

function applySteps() {
  const names = [];
  const move = () => { ctx.translate(200, 80); names.push('translate(200, 80)'); };
  const turn = () => { ctx.rotate(Math.PI / 6); names.push('rotate(30°)'); };
  const calls = swapped ? [turn, move] : [move, turn];
  calls.push(() => { ctx.scale(1.5, 1.5); names.push('scale(1.5, 1.5)'); });
  calls.slice(0, step).forEach((call) => call());
  return names;
}

function frame() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); // начинаем кадр с чистой матрицы
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = 0; x < width; x += 40) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); }
  for (let y = 0; y < height; y += 40) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); }
  ctx.stroke();

  ctx.save();
  const names = applySteps();
  const m = ctx.getTransform();
  // оси текущей системы координат
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(0, -1, 100, 2); // ось x
  ctx.fillStyle = '#22c55e';
  ctx.fillRect(-1, 0, 2, 100); // ось y
  ctx.fillStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.fillRect(0, 0, 60, 40); // всегда один и тот же прямоугольник
  ctx.restore();

  const num = (v) => +v.toFixed(2);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '13px monospace';
  ctx.fillText(names.length ? names.join(' → ') : 'без преобразований', 10, height - 30);
  ctx.fillText('матрица [a b c d e f] = [' + [m.a, m.b, m.c, m.d, m.e, m.f].map(num).join(', ') + ']', 10, height - 10);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
`,
});

export const pathTimeDemo = playground({
  id: 'cv-path-time',
  title: 'Когда применяется матрица',
  env: 'game',
  code: `
// Матрица действует в момент КОМАНДЫ ПУТИ, а толщина линии — в момент stroke.
ctx.fillStyle = '#10131a';
ctx.fillRect(0, 0, width, height);
ctx.font = '13px sans-serif';

// 1. Путь построен ДО поворота: поворот перед fill ничего не меняет
ctx.save();
ctx.beginPath();
ctx.rect(30, 40, 90, 50);
ctx.rotate(0.5);
ctx.fillStyle = '#f97316';
ctx.fill();
ctx.restore();

// 2. Тот же поворот ДО rect: фигура повернулась (вокруг левого верхнего угла холста!)
ctx.save();
ctx.rotate(0.15);
ctx.beginPath();
ctx.rect(200, 10, 90, 50);
ctx.fillStyle = '#38bdf8';
ctx.fill();
ctx.restore();

// 3. Сдвиг МЕЖДУ командами пути: каждая точка получает свою матрицу — получилась трапеция
ctx.beginPath();
ctx.moveTo(350, 40);
ctx.lineTo(420, 40);
ctx.translate(30, 60); // дальше все точки смещены
ctx.lineTo(420, 40);   // на холсте это (450, 100)
ctx.lineTo(320, 40);   // а это (350, 100)
ctx.closePath();
ctx.fillStyle = '#a78bfa';
ctx.fill();
ctx.setTransform(1, 0, 0, 1, 0, 0);

// 4. Растянутая матрица растягивает и «перо»: вертикали толстые, горизонтали тонкие
ctx.strokeStyle = '#facc15';
ctx.lineWidth = 6;
ctx.save();
ctx.translate(30, 150);
ctx.scale(4, 1);
ctx.strokeRect(0, 0, 40, 70);
ctx.restore();

// 5. Лечение: путь строим растянутым, обводим — уже без растяжения
ctx.beginPath();
ctx.save();
ctx.translate(260, 150);
ctx.scale(4, 1);
ctx.rect(0, 0, 40, 70);
ctx.restore(); // путь остался растянутым, матрица вернулась
ctx.stroke();

ctx.fillStyle = '#e2e8f0';
ctx.fillText('1. rect → rotate → fill', 20, 125);
ctx.fillText('2. rotate → rect → fill', 190, 125);
ctx.fillText('3. translate посреди пути', 345, 125);
ctx.fillText('4. scale(4, 1) при stroke', 30, 250);
ctx.fillText('5. scale снят перед stroke', 260, 250);
`,
});

// ---------- Квизы ----------

export const orderQuiz = quiz({
  id: 'cv-transform-order-quiz',
  level: 'M',
  question: 'В какой точке холста окажется левый верхний угол прямоугольника?',
  code: `ctx.translate(100, 50);
ctx.rotate(Math.PI / 2); // 90° по часовой стрелке
ctx.fillRect(10, 0, 20, 20); // где угол (10, 0)?`,
  options: [
    {
      text: '(100, 60)',
      correct: true,
      explain: 'К точке сначала применяется последний вызов: поворот переводит (10, 0) в (0, 10). Потом перенос: (0 + 100, 10 + 50) = (100, 60).',
    },
    {
      text: '(110, 50)',
      explain: 'Так было бы без поворота: только перенос.',
    },
    {
      text: '(−50, 110)',
      explain: 'Это порядок наоборот — rotate, потом translate: сначала к точке прибавили (100, 50), и всё вместе повернули вокруг угла холста.',
    },
    {
      text: '(100, 40)',
      explain: 'Так было бы при повороте против часовой стрелки. На холсте положительный угол крутит по часовой, потому что ось y направлена вниз.',
    },
  ],
});

export const saveQuiz = quiz({
  id: 'cv-save-restore-quiz',
  level: 'J',
  question: 'Что вернёт к прежнему виду ctx.restore()? (выбери всё подходящее)',
  code: `ctx.save();
ctx.fillStyle = 'red';
ctx.translate(50, 50);
ctx.beginPath();
ctx.rect(0, 0, 10, 10);
ctx.fill();
ctx.restore();`,
  options: [
    { text: 'Цвет заливки', correct: true, explain: 'fillStyle — часть сохраняемых настроек.' },
    { text: 'Матрицу: перенос отменится', correct: true, explain: 'Матрица тоже в стеке настроек.' },
    { text: 'Пиксели: красный квадрат исчезнет', explain: 'save/restore не хранят картинку. Нарисованное остаётся.' },
    { text: 'Путь: прямоугольник уйдёт из текущего пути', explain: 'Путь не сохраняется. После restore он всё ещё в контексте — следующий fill зальёт его снова.' },
  ],
});

export const pathTimeQuiz = quiz({
  id: 'cv-path-time-quiz',
  level: 'M',
  question: 'Где окажется залитый квадрат?',
  code: `ctx.beginPath();
ctx.rect(0, 0, 50, 50);
ctx.translate(100, 0);
ctx.fill();`,
  options: [
    {
      text: 'От x = 0 до 50 — там, где его построили',
      correct: true,
      explain: 'Точки пути переводятся матрицей в момент rect. Перенос после этого на уже построенный путь не действует.',
    },
    {
      text: 'От x = 100 до 150',
      explain: 'Так сработало бы с Path2D (его точки переводятся в момент fill) или если вызвать translate до rect.',
    },
    {
      text: 'Нигде: после translate путь очищается',
      explain: 'Путь очищает только beginPath.',
    },
  ],
});

export const hitQuiz = quiz({
  id: 'cv-hit-transform-quiz',
  level: 'M',
  question: 'Квадрат нарисован со сдвигом. Мышь стоит в точке холста (110, 10) — внутри квадрата на экране. Что вернёт последняя строка?',
  code: `const box = new Path2D();
box.rect(0, 0, 50, 50);
ctx.translate(100, 0);
ctx.fill(box);               // квадрат на экране: x от 100 до 150
ctx.isPointInPath(box, 110, 10);`,
  options: [
    {
      text: 'true — путь переведён текущей матрицей, а точка берётся как есть, в координатах холста',
      correct: true,
      explain: 'Координаты мыши отдавай isPointInPath без пересчёта — но при той же матрице, с которой фигура нарисована.',
    },
    {
      text: 'false — надо передать (10, 10), координаты внутри квадрата',
      explain: 'Точку матрица не трогает. (10, 10) на холсте — левее нарисованного квадрата, ответ был бы false как раз для неё.',
    },
    {
      text: 'false — isPointInPath не работает с трансформациями',
      explain: 'Работает: путь переводится той же матрицей, что при рисовании.',
    },
  ],
});

// ---------- Задачи ----------

export const drawAround = exercise({
  id: 'cv-draw-around',
  title: 'Рисуй вокруг центра',
  level: 'J',
  env: 'game',
  starter: `
// drawAround(ctx, x, y, angle, draw) — нарисовать что-то повёрнутым на angle радиан вокруг точки (x, y).
//   draw(ctx) — функция вызывающего: рисует фигуру вокруг (0, 0) своей системы координат.
//   Порядок: save → translate в точку → rotate → draw(ctx) → restore.
//   После функции матрица и настройки — как до неё, даже если draw бросил ошибку (try … finally).
//   Матрица, которая уже стояла на холсте, должна учитываться, а не сбрасываться.
function drawAround(ctx, x, y, angle, draw) {
  draw(ctx);
}
`,
  solution: `
function drawAround(ctx, x, y, angle, draw) {
  ctx.save();
  try {
    ctx.translate(x, y);
    ctx.rotate(angle);
    draw(ctx);
  } finally {
    ctx.restore();
  }
}
`,
  demo: `
{
  const card = (c) => {
    c.fillStyle = '#f97316';
    c.fillRect(-50, -30, 100, 60);
    c.fillStyle = '#10131a';
    c.font = 'bold 18px sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('▲ верх', 0, 0);
  };
  function frame(t) {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    drawAround(ctx, 120, 135, 0.35, card);
    drawAround(ctx, 340, 135, t / 700, card);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(118, 133, 4, 4);
    ctx.fillRect(338, 133, 4, 4);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
`,
  tests: `
const near = (m, want) => m.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));

it('внутри draw матрица переносит в точку и поворачивает вокруг неё', () => {
  const c = createRecorder(200, 200);
  drawAround(c, 100, 60, Math.PI / 2, (g) => g.fillRect(-20, -10, 40, 20));
  const rects = c.callsOf('fillRect');
  expect(rects.length).toBe(1);
  near(rects[0].transform, [0, 1, -1, 0, 100, 60]);
});
it('draw получает тот же контекст', () => {
  const c = createRecorder(200, 200);
  let got = null;
  drawAround(c, 1, 2, 0, (g) => { got = g; });
  expect(got === c).toBe(true);
});
it('после вызова матрица и настройки прежние', () => {
  const c = createRecorder(200, 200);
  c.fillStyle = '#111111';
  drawAround(c, 100, 60, 1, (g) => { g.fillStyle = '#ff0000'; g.lineWidth = 9; g.fillRect(0, 0, 5, 5); });
  expect(c.depth).toBe(0);
  expect(c.fillStyle).toBe('#111111');
  expect(c.lineWidth).toBe(1);
  const m = c.getTransform();
  near([m.a, m.b, m.c, m.d, m.e, m.f], [1, 0, 0, 1, 0, 0]);
});
it('уже стоящая матрица учитывается и сохраняется', () => {
  const c = createRecorder(200, 200);
  c.translate(10, 20);
  c.scale(2, 2);
  drawAround(c, 30, 40, 0, (g) => g.fillRect(0, 0, 5, 5));
  near(c.callsOf('fillRect')[0].transform, [2, 0, 0, 2, 70, 100]);
  const m = c.getTransform();
  near([m.a, m.b, m.c, m.d, m.e, m.f], [2, 0, 0, 2, 10, 20]);
});
it('draw бросил ошибку — состояние всё равно восстановлено, ошибка идёт дальше', () => {
  const c = createRecorder(200, 200);
  expect(() => drawAround(c, 50, 50, 1, () => { throw new Error('сломалось'); })).toThrow('сломалось');
  expect(c.depth).toBe(0);
  expect(c.getTransform().e).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Почему не крутить саму фигуру', text: 'У `fillRect` нет параметра «угол». Вместо этого поворачивают **систему координат**: переносят её начало в центр фигуры, поворачивают и рисуют фигуру вокруг `(0, 0)`.' },
      { title: 'Порядок', text: 'Сначала `translate`, потом `rotate`. Тогда поворот происходит вокруг новой точки. Наоборот — и точка `(x, y)` сама уедет по дуге вокруг угла холста.', code: `ctx.translate(x, y);
ctx.rotate(angle);` },
      { title: 'Не оставить следов', text: '`save` перед преобразованиями, `restore` после. `try … finally` гарантирует `restore`, даже если `draw` упал: блок `finally` выполняется всегда, а ошибка после него летит дальше.', code: `ctx.save();
try {
  // …
} finally {
  ctx.restore();
}` },
    ],
    mistakes: [
      'Отменять вручную: `rotate(-angle); translate(-x, -y)` — копит ошибки округления и не возвращает `fillStyle`.',
      'Сбросить матрицу `setTransform(1, 0, 0, 1, 0, 0)` в конце — сотрётся то, что поставил вызывающий (камера, масштаб экрана).',
      '`restore` без `finally` — одна ошибка в `draw` оставляет холст сдвинутым навсегда.',
    ],
  },
  hints: ['Фигуру двигает не аргумент, а матрица: `translate`, затем `rotate`.', 'Пара `save`/`restore` вокруг всего, `restore` — в `finally`.'],
});

export const restoreBug = exercise({
  id: 'cv-restore-bug',
  title: 'Метки разбегаются',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// Рисует повёрнутые метки (часть скрыта) и подпись «видно: N» в левом верхнем углу.
// Жалоба: как только появляется скрытая метка, все следующие и сама подпись уезжают со своих мест.
// Найди причину и исправь. Скрытые метки не рисуются; матрица вызывающего должна сохраняться.
function drawMarkers(ctx, markers) {
  let shown = 0;
  for (const m of markers) {
    ctx.save();
    ctx.translate(m.x, m.y);
    if (m.hidden) continue;
    ctx.rotate(m.angle);
    ctx.fillStyle = m.color;
    ctx.fillRect(-18, -5, 36, 10);
    shown++;
    ctx.restore();
  }
  ctx.fillText('видно: ' + shown, 8, 16);
}
`,
  solution: `
function drawMarkers(ctx, markers) {
  let shown = 0;
  for (const m of markers) {
    if (m.hidden) continue; // выходим ДО save — пара не нужна
    ctx.save();
    ctx.translate(m.x, m.y);
    ctx.rotate(m.angle);
    ctx.fillStyle = m.color;
    ctx.fillRect(-18, -5, 36, 10);
    shown++;
    ctx.restore();
  }
  ctx.fillText('видно: ' + shown, 8, 16);
}
`,
  demo: `
{
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  const markers = Array.from({ length: 12 }, (_, i) => ({
    x: 50 + (i % 4) * 80,
    y: 60 + Math.floor(i / 4) * 65,
    angle: i * 0.4,
    color: ['#f97316', '#38bdf8', '#a78bfa', '#22c55e'][i % 4],
    hidden: i === 2 || i === 5,
  }));
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '14px sans-serif';
  drawMarkers(ctx, markers);
}
`,
  tests: `
const near = (m, want) => m.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));
const list = () => [
  { x: 40, y: 30, angle: 0, color: '#ff0000', hidden: false },
  { x: 90, y: 30, angle: 1, color: '#00ff00', hidden: true },
  { x: 40, y: 80, angle: Math.PI / 2, color: '#0000ff', hidden: false },
  { x: 90, y: 80, angle: 0, color: '#ff00ff', hidden: true },
  { x: 140, y: 80, angle: 0, color: '#00ffff', hidden: false },
];

it('рисуются только видимые метки, своими цветами', () => {
  const c = createRecorder(200, 150);
  drawMarkers(c, list());
  expect(c.callsOf('fillRect').map((r) => r.fillStyle)).toEqual(['#ff0000', '#0000ff', '#00ffff']);
});
it('каждая метка — на своём месте и со своим углом', () => {
  const c = createRecorder(200, 150);
  drawMarkers(c, list());
  const r = c.callsOf('fillRect');
  near(r[0].transform, [1, 0, 0, 1, 40, 30]);
  near(r[1].transform, [0, 1, -1, 0, 40, 80]);
  near(r[2].transform, [1, 0, 0, 1, 140, 80]);
});
it('save и restore сбалансированы, подпись — без чужих переносов', () => {
  const c = createRecorder(200, 150);
  drawMarkers(c, list());
  expect(c.depth).toBe(0);
  const text = c.callsOf('fillText')[0];
  expect(text.args[0]).toBe('видно: 3');
  near(text.transform, [1, 0, 0, 1, 0, 0]);
});
it('скрытая метка последней в списке тоже ничего не оставляет', () => {
  const c = createRecorder(200, 150);
  drawMarkers(c, [{ x: 10, y: 10, angle: 0, color: 'red', hidden: true }]);
  expect(c.depth).toBe(0);
  expect(c.getTransform().e).toBe(0);
});
it('матрица вызывающего учитывается и не сбрасывается', () => {
  const c = createRecorder(200, 150);
  c.translate(5, 7);
  drawMarkers(c, list());
  near(c.callsOf('fillRect')[2].transform, [1, 0, 0, 1, 145, 87]);
  near(c.callsOf('fillText')[0].transform, [1, 0, 0, 1, 5, 7]);
  expect(c.getTransform().e).toBe(5);
  expect(c.depth).toBe(0);
});
`,
  walkthrough: {
    steps: [
      { title: 'Посчитай пары', text: 'На каждой итерации вызывается `save`. А `restore` — только если дошли до конца тела цикла. `continue` у скрытой метки перепрыгивает через него.' },
      { title: 'Что остаётся', text: 'Скрытая метка оставляет на стеке лишнюю запись и **перенос** в матрице. Следующая метка делает `translate` уже от этой точки: смещения складываются. Её `restore` возвращает к «сдвинутому» состоянию, а не к чистому.' },
      { title: 'Исправление', text: 'Проверку поставить **до** `save`. Второй вариант — `restore` перед `continue`, но тогда пару легко снова потерять при следующей правке.', code: `if (m.hidden) continue;
ctx.save();` },
    ],
    mistakes: [
      '`ctx.setTransform(1, 0, 0, 1, 0, 0)` вместо починки пары: матрица вызывающего пропадёт, а стек так и будет расти каждый кадр.',
      'Ещё один `restore` после цикла — подходит только для ровно одной скрытой метки.',
    ],
  },
  hints: ['Сколько раз вызывается `save` и сколько `restore` для списка с двумя скрытыми метками?', 'Любой выход из тела цикла между `save` и `restore` ломает пару.'],
});

export const solarSystem = exercise({
  id: 'cv-solar-system',
  title: 'Солнце, планета, луна',
  level: 'M',
  env: 'game',
  starter: `
// solarSystem(ctx, t, cx, cy) — t в секундах. Каждое тело — круг: beginPath, arc(0, 0, r, 0, 2π), fill —
// то есть в точке (0, 0) СВОЕЙ системы координат. Рисуй в таком порядке:
//   1. Солнце:   r = 24, '#facc15', в точке (cx, cy), без поворота.
//   2. Планета:  r = 10, '#38bdf8'. Относительно солнца: повернуть на t радиан, отойти на 70 по x.
//   3. Луна:     r = 4,  '#e2e8f0'. Относительно ПЛАНЕТЫ: повернуть ещё на 4·t, отойти на 22 по x.
//   4. Планета 2: r = 7, '#f97316'. Относительно СОЛНЦА: повернуть на −0.5·t, отойти на 115 по x.
// После функции матрица и глубина стека — как до неё.
function solarSystem(ctx, t, cx, cy) {
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.fillStyle = '#facc15';
  ctx.fill();
}
`,
  solution: `
function solarSystem(ctx, t, cx, cy) {
  const body = (r, color) => {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  };

  ctx.save(); // всё, что ниже, — внутри системы солнца
  ctx.translate(cx, cy);
  body(24, '#facc15');

  ctx.save(); // система планеты
  ctx.rotate(t);
  ctx.translate(70, 0);
  body(10, '#38bdf8');

  ctx.rotate(4 * t); // луна — внутри системы планеты
  ctx.translate(22, 0);
  body(4, '#e2e8f0');
  ctx.restore(); // назад к солнцу

  ctx.rotate(-0.5 * t);
  ctx.translate(115, 0);
  body(7, '#f97316');

  ctx.restore();
}
`,
  demo: `
{
  function frame(ms) {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#1e293b';
    for (const r of [70, 115]) {
      ctx.beginPath();
      ctx.arc(width / 2, height / 2, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    solarSystem(ctx, ms / 1000, width / 2, height / 2);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
`,
  tests: `
// центр и диаметр нарисованного круга — по точкам пути в координатах холста
function tCircle(call) {
  const pts = call.path[0].points;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const mid = (a) => (Math.min(...a) + Math.max(...a)) / 2;
  return { x: mid(xs), y: mid(ys), d: Math.max(...xs) - Math.min(...xs) };
}
function tDraw(t, cx = 240, cy = 135, before) {
  const c = createRecorder(480, 270);
  if (before) before(c);
  solarSystem(c, t, cx, cy);
  return { c, fills: c.callsOf('fill') };
}
const tAt = (call, x, y) => {
  const got = tCircle(call);
  expect(got.x).toBeCloseTo(x, 0);
  expect(got.y).toBeCloseTo(y, 0);
};

it('четыре заливки по порядку, каждая — свой круг нужного радиуса', () => {
  const { fills } = tDraw(0.7);
  expect(fills.map((f) => f.fillStyle)).toEqual(['#facc15', '#38bdf8', '#e2e8f0', '#f97316']);
  [48, 20, 8, 14].forEach((d, i) => {
    expect(fills[i].path.length).toBe(1);
    expect(tCircle(fills[i]).d).toBeCloseTo(d, 0);
  });
});
it('t = 0: все на одной горизонтали справа от солнца', () => {
  const { fills } = tDraw(0);
  tAt(fills[0], 240, 135);
  tAt(fills[1], 310, 135);
  tAt(fills[2], 332, 135);
  tAt(fills[3], 355, 135);
});
it('t = π/2: планета внизу, луна ещё на 22 ниже', () => {
  const { fills } = tDraw(Math.PI / 2);
  tAt(fills[1], 240, 205);
  tAt(fills[2], 240, 227); // угол луны: t + 4t = 5π/2 — снова «вниз»
});
it('t = 1.3, другой центр: углы складываются по цепочке', () => {
  const t = 1.3;
  const { fills } = tDraw(t, 200, 100);
  const px = 200 + 70 * Math.cos(t);
  const py = 100 + 70 * Math.sin(t);
  tAt(fills[1], px, py);
  tAt(fills[2], px + 22 * Math.cos(5 * t), py + 22 * Math.sin(5 * t));
  tAt(fills[3], 200 + 115 * Math.cos(-0.5 * t), 100 + 115 * Math.sin(-0.5 * t));
});
it('каждое тело нарисовано в (0, 0) своей системы: поворот матрицы 0, t, 5t, −0.5t', () => {
  const t = 0.8;
  const { fills } = tDraw(t);
  [0, t, 5 * t, -0.5 * t].forEach((angle, i) => {
    const m = fills[i].transform;
    expect(m[0]).toBeCloseTo(Math.cos(angle), 6);
    expect(m[1]).toBeCloseTo(Math.sin(angle), 6);
    const got = tCircle(fills[i]);
    expect(m[4]).toBeCloseTo(got.x, 0);
    expect(m[5]).toBeCloseTo(got.y, 0);
  });
});
it('не оставляет следов и уважает матрицу вызывающего', () => {
  const { c, fills } = tDraw(0, 100, 100, (g) => g.translate(30, 10));
  tAt(fills[0], 130, 110);
  tAt(fills[3], 245, 110);
  expect(c.depth).toBe(0);
  const m = c.getTransform();
  expect([m.a, m.b, m.c, m.d, m.e, m.f]).toEqual([1, 0, 0, 1, 30, 10]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Дерево', text: 'Солнце → (планета → луна) и планета 2. Всё, что «внутри» узла, рисуется в его системе координат: `save` — вошли в узел, `restore` — вышли.' },
      { title: 'Орбита — это rotate, потом translate', text: 'Повернуть оси на угол и отойти по повёрнутой оси x — значит встать на окружность этого радиуса. Никаких `cos` и `sin` в коде не нужно.', code: `ctx.rotate(t);
ctx.translate(70, 0);` },
      { title: 'Луна наследует', text: 'Рисуем луну, не выходя из системы планеты: к матрице планеты добавляются ещё поворот и перенос. Поэтому итоговый угол луны — `t + 4t = 5t`.' },
      { title: 'Соседка', text: 'Перед второй планетой `restore`: она — «ребёнок» солнца и не должна наследовать поворот и сдвиг первой.', code: `ctx.restore(); // назад к солнцу
ctx.rotate(-0.5 * t);
ctx.translate(115, 0);` },
    ],
    mistakes: [
      'Забыть `restore` перед второй планетой — она станет спутником первой.',
      '`translate` до `rotate`: тело встанет на расстоянии 70 неподвижно и будет крутиться вокруг себя.',
      'Рисовать `arc(cx, cy, …)` после переноса в `(cx, cy)` — сдвиг учтётся дважды.',
    ],
  },
  hints: ['Маленький помощник `body(r, color)` рисует круг в `(0, 0)`.', 'Две пары `save`/`restore`: внешняя — солнце, внутренняя — планета с луной.'],
});

export const toLocal = exercise({
  id: 'cv-to-local',
  title: 'Клик по повёрнутой карточке',
  level: 'M',
  env: 'game',
  starter: `
// Карточки: { id, x, y, angle, scale, w, h } — центр (x, y), поворот angle в РАДИАНАХ, масштаб scale.
// В своих координатах карточка занимает прямоугольник от (−w/2, −h/2) до (w/2, h/2).
//
// boxMatrix(box) → DOMMatrix: translate(x, y), rotate, scale — в этом порядке. Помни: DOMMatrix.rotate ждёт ГРАДУСЫ.
// toLocal(matrix, x, y) → { x, y } — точка холста в локальных координатах (через matrix.inverse());
//     null, если матрицу нельзя обратить (определитель a·d − b·c равен 0).
// pickBox(boxes, x, y) → id самой ВЕРХНЕЙ карточки под точкой (рисуются по порядку массива, последняя сверху)
//     или null. Точка ровно на краю считается попаданием. Массив не менять.
function boxMatrix(box) {
  return new DOMMatrix();
}

function toLocal(matrix, x, y) {
  return { x: x, y: y };
}

function pickBox(boxes, x, y) {
  return null;
}
`,
  solution: `
function boxMatrix(box) {
  return new DOMMatrix()
    .translate(box.x, box.y)
    .rotate((box.angle * 180) / Math.PI)
    .scale(box.scale);
}

function toLocal(matrix, x, y) {
  if (matrix.a * matrix.d - matrix.b * matrix.c === 0) return null;
  const p = matrix.inverse().transformPoint({ x, y }); // inverse() не меняет matrix
  return { x: p.x, y: p.y };
}

function pickBox(boxes, x, y) {
  for (let i = boxes.length - 1; i >= 0; i--) {
    const box = boxes[i];
    const p = toLocal(boxMatrix(box), x, y);
    if (p && Math.abs(p.x) <= box.w / 2 && Math.abs(p.y) <= box.h / 2) return box.id;
  }
  return null;
}
`,
  demo: `
{
  // Три карточки, третья крутится; верхняя под мышью подсвечена (pickBox)
  const cards = [
    { id: 'A', x: 140, y: 135, angle: -0.3, scale: 1, w: 150, h: 90, color: '#38bdf8' },
    { id: 'B', x: 240, y: 120, angle: 0.4, scale: 1.2, w: 120, h: 70, color: '#a78bfa' },
    { id: 'C', x: 330, y: 150, angle: 0, scale: 1, w: 130, h: 80, color: '#f97316' },
  ];
  function frame(ms) {
    cards[2].angle = ms / 1500;
    const hit = pickBox(cards, mouse.x, mouse.y);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const card of cards) {
      ctx.setTransform(boxMatrix(card));
      ctx.fillStyle = card.color;
      ctx.globalAlpha = card.id === hit ? 1 : 0.55;
      ctx.fillRect(-card.w / 2, -card.h / 2, card.w, card.h);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#10131a';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText(card.id, -6, 6);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('под мышью: ' + (hit ?? 'ничего'), 12, 20);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
`,
  tests: `
const nums = (m) => [m.a, m.b, m.c, m.d, m.e, m.f];
const near = (got, want) => got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));
const box = (over) => ({ id: 'a', x: 100, y: 50, angle: 0, scale: 1, w: 40, h: 20, ...over });

it('boxMatrix: перенос, поворот в радианах, масштаб', () => {
  near(nums(boxMatrix(box({ angle: Math.PI / 2, scale: 2 }))), [0, 2, -2, 0, 100, 50]);
  const a = 0.3;
  near(nums(boxMatrix(box({ x: 7, y: 9, angle: a, scale: 3 }))), [3 * Math.cos(a), 3 * Math.sin(a), -3 * Math.sin(a), 3 * Math.cos(a), 7, 9]);
});
it('toLocal отменяет преобразование', () => {
  const p = toLocal(boxMatrix(box({ angle: Math.PI / 2, scale: 2 })), 90, 70);
  expect(p.x).toBeCloseTo(10, 6);
  expect(p.y).toBeCloseTo(5, 6);
});
it('toLocal работает с любой матрицей, например из getTransform, и не меняет её', () => {
  const c = createRecorder(100, 100);
  c.translate(20, 10);
  c.rotate(0.7);
  c.scale(2, 0.5);
  const m = c.getTransform();
  const before = nums(m);
  const world = m.transformPoint({ x: 4, y: -6 });
  const p = toLocal(m, world.x, world.y);
  expect(p.x).toBeCloseTo(4, 6);
  expect(p.y).toBeCloseTo(-6, 6);
  near(nums(m), before);
});
it('toLocal: сплющенную матрицу обратить нельзя — null', () => {
  expect(toLocal(new DOMMatrix([0, 0, 0, 1, 5, 5]), 1, 1)).toBe(null);
  expect(toLocal(new DOMMatrix([1, 2, 2, 4, 0, 0]), 1, 1)).toBe(null);
});
it('pickBox: без поворота, края входят', () => {
  const list = [box()];
  expect(pickBox(list, 100, 50)).toBe('a');
  expect(pickBox(list, 120, 60)).toBe('a');
  expect(pickBox(list, 80, 40)).toBe('a');
  expect(pickBox(list, 121, 50)).toBe(null);
  expect(pickBox(list, 100, 61)).toBe(null);
});
it('pickBox: поворот и масштаб учитываются', () => {
  const turned = [box({ angle: Math.PI / 2 })]; // стала высокой: 20 × 40
  expect(pickBox(turned, 100, 68)).toBe('a');
  expect(pickBox(turned, 118, 50)).toBe(null);
  const big = [box({ scale: 2 })];
  expect(pickBox(big, 138, 68)).toBe('a');
  const diamond = [box({ w: 40, h: 40, angle: Math.PI / 4 })];
  expect(pickBox(diamond, 125, 50)).toBe('a'); // кончик ромба выходит за 20
  expect(pickBox(diamond, 118, 68)).toBe(null); // угол описанного квадрата — мимо
});
it('pickBox: из перекрывающихся — верхняя; пустой список и карточка с масштабом 0 — мимо', () => {
  const list = [box({ id: 'низ' }), box({ id: 'верх', x: 110 })];
  const copy = JSON.stringify(list);
  expect(pickBox(list, 105, 50)).toBe('верх');
  expect(JSON.stringify(list)).toBe(copy); // сразу после первого вызова: порядок массива не тронут
  expect(pickBox(list, 85, 50)).toBe('низ');
  expect(pickBox([], 0, 0)).toBe(null);
  expect(pickBox([box({ id: 'низ' }), box({ id: 'нет', scale: 0 })], 100, 50)).toBe('низ');
});
`,
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Проверить точку против повёрнутого прямоугольника сложно, против обычного — две строки. Поэтому переводим не карточку на холст, а **мышь в координаты карточки**: там она всегда ровная и с центром в нуле.' },
      { title: 'Матрица карточки', text: 'Та же цепочка, что при рисовании. Угол переводим в градусы.', code: `return new DOMMatrix()
  .translate(box.x, box.y)
  .rotate((box.angle * 180) / Math.PI)
  .scale(box.scale);` },
      { title: 'Обратная матрица', text: '`inverse()` возвращает **новую** матрицу; исходная не меняется. Определитель 0 значит, что фигуру сплющили в линию или точку — обратного пути нет. Настоящая `DOMMatrix` в этом случае не бросает ошибку, а заполняется `NaN`, поэтому проверяем сами.', code: `if (matrix.a * matrix.d - matrix.b * matrix.c === 0) return null;
const p = matrix.inverse().transformPoint({ x, y });` },
      { title: 'Сверху вниз', text: 'Последняя нарисованная лежит сверху, значит, ищем с конца массива и возвращаем первую подходящую.' },
    ],
    mistakes: [
      '`rotate(box.angle)` без перевода: 0,4 радиана превращаются в 0,4 градуса — почти без поворота.',
      '`invertSelf()` вместо `inverse()` — испортит матрицу вызывающего.',
      '`boxes.reverse()` — разворачивает исходный массив на месте, и порядок рисования меняется.',
      'Сравнивать локальную точку с `w * scale`: масштаб уже снят обратной матрицей.',
    ],
  },
  hints: ['Локальные координаты: `|p.x| ≤ w / 2` и `|p.y| ≤ h / 2`.', 'Обходи массив с конца, `null` из `toLocal` пропускай.'],
});

export const createTransformStack = exercise({
  id: 'cv-create-transform-stack',
  title: '🔧 Свой стек матриц',
  level: 'S',
  env: 'game',
  starter: `
// createTransformStack() — то, что холст делает внутри. Матрица — массив [a, b, c, d, e, f], сначала единичная.
//   Точка: x' = a·x + c·y + e,  y' = b·x + d·y + f.
// Методы:
//   save(), restore()          — стек матриц; restore при пустом стеке ничего не делает;
//   translate(x, y)            — умножить СПРАВА на [1, 0, 0, 1, x, y];
//   rotate(angle)              — радианы, справа на [cos, sin, −sin, cos, 0, 0];
//   scale(sx, sy)              — справа на [sx, 0, 0, sy, 0, 0];
//   (если в результате получилось не конечное число — NaN, Infinity — вызов игнорируется);
//   getMatrix()                — КОПИЯ текущей матрицы;
//   apply(x, y) → [x', y']     — точка из своих координат на холст;
//   toLocal(x, y) → [x, y]     — обратно; null, если определитель a·d − b·c равен 0.
// Новая матрица M' = M · N (M — текущая, N — матрица операции):
//   a' = Ma·Na + Mc·Nb      c' = Ma·Nc + Mc·Nd      e' = Ma·Ne + Mc·Nf + Me
//   b' = Mb·Na + Md·Nb      d' = Mb·Nc + Md·Nd      f' = Mb·Ne + Md·Nf + Mf
function createTransformStack() {
  return {
    save() {},
    restore() {},
    translate(x, y) {},
    rotate(angle) {},
    scale(sx, sy) {},
    getMatrix() { return [1, 0, 0, 1, 0, 0]; },
    apply(x, y) { return [x, y]; },
    toLocal(x, y) { return [x, y]; },
  };
}
`,
  solution: `
function createTransformStack() {
  let m = [1, 0, 0, 1, 0, 0];
  const stack = [];

  function multiply(n) {
    const [a, b, c, d, e, f] = m;
    const next = [
      a * n[0] + c * n[1],
      b * n[0] + d * n[1],
      a * n[2] + c * n[3],
      b * n[2] + d * n[3],
      a * n[4] + c * n[5] + e,
      b * n[4] + d * n[5] + f,
    ];
    if (next.every(Number.isFinite)) m = next; // новый массив — старые записи в стеке не меняются
  }

  return {
    save() {
      stack.push(m);
    },
    restore() {
      if (stack.length) m = stack.pop();
    },
    translate(x, y) {
      multiply([1, 0, 0, 1, x, y]);
    },
    rotate(angle) {
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      multiply([cos, sin, -sin, cos, 0, 0]);
    },
    scale(sx, sy) {
      multiply([sx, 0, 0, sy, 0, 0]);
    },
    getMatrix() {
      return [...m];
    },
    apply(x, y) {
      const [a, b, c, d, e, f] = m;
      return [a * x + c * y + e, b * x + d * y + f];
    },
    toLocal(x, y) {
      const [a, b, c, d, e, f] = m;
      const det = a * d - b * c;
      if (det === 0) return null;
      const dx = x - e; // сначала снимаем перенос
      const dy = y - f;
      return [(d * dx - c * dy) / det, (a * dy - b * dx) / det];
    },
  };
}
`,
  demo: `
{
  const s = createTransformStack();
  ctx.fillStyle = '#10131a';
  ctx.fillRect(0, 0, width, height);
  // «дерево»: каждая ветка рисуется в системе родительской; точки считаешь ты своей apply
  function branch(len, depth) {
    ctx.beginPath();
    ctx.moveTo(...s.apply(0, 0));
    ctx.lineTo(...s.apply(0, -len));
    ctx.strokeStyle = depth > 2 ? '#a16207' : '#22c55e';
    ctx.lineWidth = depth;
    ctx.stroke();
    if (depth === 1) return;
    for (const turn of [-0.5, 0.45]) {
      s.save();
      s.translate(0, -len);
      s.rotate(turn);
      s.scale(0.75, 0.75);
      branch(len, depth - 1);
      s.restore();
    }
  }
  s.translate(width / 2, height - 10);
  branch(75, 7);
}
`,
  tests: `
const near = (got, want) => {
  expect(got.length).toBe(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i], 6));
};
const same = (s, c) => {
  const m = c.getTransform();
  near(s.getMatrix(), [m.a, m.b, m.c, m.d, m.e, m.f]);
};

it('пример из урока: translate, rotate 90°, scale 2', () => {
  const s = createTransformStack();
  s.translate(100, 50);
  s.rotate(Math.PI / 2);
  near(s.getMatrix(), [0, 1, -1, 0, 100, 50]);
  s.scale(2, 2);
  near(s.getMatrix(), [0, 2, -2, 0, 100, 50]);
  near(s.apply(10, 5), [90, 70]);
  near(s.toLocal(90, 70), [10, 5]);
});
it('совпадает с матрицей холста на длинной цепочке вызовов', () => {
  const s = createTransformStack();
  const c = createRecorder(100, 100);
  const ops = [
    ['translate', 12, -7], ['rotate', 0.4], ['scale', 2, 0.5], ['save'], ['translate', 3, 9], ['rotate', -1.7],
    ['save'], ['scale', -1, 1.5], ['translate', -20, 4], ['restore'], ['rotate', 2.2], ['restore'], ['scale', 0.8, 3],
    ['translate', 5, 5], ['restore'], ['translate', 1, 1],
  ];
  for (const [name, ...args] of ops) {
    s[name](...args);
    c[name](...args);
    same(s, c);
    near(s.apply(7, -3), Object.values(c.getTransform().transformPoint({ x: 7, y: -3 })).slice(0, 2));
  }
});
it('save/restore вложенные: возвращают ровно сохранённое', () => {
  const s = createTransformStack();
  s.translate(1, 2);
  s.save();
  s.translate(10, 0);
  s.save();
  s.scale(3, 3);
  s.restore();
  near(s.getMatrix(), [1, 0, 0, 1, 11, 2]);
  s.restore();
  near(s.getMatrix(), [1, 0, 0, 1, 1, 2]);
  s.restore(); // лишний — ничего не делает
  near(s.getMatrix(), [1, 0, 0, 1, 1, 2]);
});
it('нечисловые вызовы игнорируются', () => {
  const s = createTransformStack();
  s.translate(5, 5);
  s.translate(NaN, 0);
  s.rotate(Infinity);
  s.scale(2, NaN);
  near(s.getMatrix(), [1, 0, 0, 1, 5, 5]);
});
it('getMatrix отдаёт копию', () => {
  const s = createTransformStack();
  const m = s.getMatrix();
  m[4] = 999;
  near(s.apply(0, 0), [0, 0]);
});
it('toLocal — обратное к apply; при определителе 0 — null', () => {
  const s = createTransformStack();
  s.translate(30, -12);
  s.rotate(1.1);
  s.scale(2, -3);
  near(s.toLocal(...s.apply(4, 7)), [4, 7]);
  s.scale(0, 1);
  expect(s.toLocal(1, 1)).toBe(null);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что хранить', text: 'Текущую матрицу (6 чисел) и стек прошлых. Это всё «состояние трансформаций» контекста.' },
      { title: 'Одно умножение на всех', text: 'Три операции отличаются только матрицей `N`. Напиши `multiply(N)` по формулам из заготовки; `translate`, `rotate`, `scale` — по одной строке.', code: `scale(sx, sy) {
  multiply([sx, 0, 0, sy, 0, 0]);
}` },
      { title: 'Не меняй массив на месте', text: '`multiply` собирает **новый** массив и присваивает его в `m`. Тогда `save` может положить в стек саму ссылку: старый массив никто не изменит.' },
      { title: 'getMatrix', text: 'Наружу отдаём копию `[...m]`, иначе вызывающий правит внутреннее состояние.' },
      { title: 'Обратно', text: 'Прямая формула: `x′ = a·x + c·y + e`. Чтобы вернуться, сначала вычитаем сдвиг, потом делим на определитель с переставленными числами — это обратная матрица 2×2 из урока 37/04.', code: `const dx = x - e;
const dy = y - f;
return [(d * dx - c * dy) / det, (a * dy - b * dx) / det];` },
    ],
    mistakes: [
      'Умножить слева (`N · M`): перенос перестанет зависеть от прошлых поворотов, и тест на цепочке разойдётся с холстом на втором шаге.',
      'Обновлять `a`, а потом использовать уже новое `a` для `b` — считай все шесть чисел из старой матрицы.',
      'В `toLocal` забыть вычесть сдвиг или вычесть его после деления.',
    ],
  },
  hints: ['`const [a, b, c, d, e, f] = m;` — и шесть формул из комментария.', 'Обратная к линейной части: `[d, −b, −c, a] / det`.'],
});
