import { exercise, playground, quiz } from '../../src/data/types';

// Точка: { x, y, px, py, pinned }; (px, py) — положение на прошлом шаге.
const VERLET = `
function verletStep(points, dt, gravity, damping = 1) {
  for (const p of points) {
    if (p.pinned) {
      p.px = p.x;
      p.py = p.y;
      continue;
    }
    const nx = p.x + (p.x - p.px) * damping;
    const ny = p.y + (p.y - p.py) * damping + gravity * dt * dt;
    p.px = p.x;
    p.py = p.y;
    p.x = nx;
    p.y = ny;
  }
}
`;

const CONSTRAINT = `
function satisfyConstraint(a, b, length) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const wa = a.pinned ? 0 : 1;
  const wb = b.pinned ? 0 : 1;
  if (dist === 0 || wa + wb === 0) return;
  const k = (dist - length) / dist / (wa + wb);
  a.x += dx * k * wa;
  a.y += dy * k * wa;
  b.x -= dx * k * wb;
  b.y -= dy * k * wb;
}
`;

const CLOTH = `
function createCloth({ cols, rows, spacing, x = 0, y = 0, pinEvery = 1, tearAt = Infinity }) {
  const points = [];
  let links = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const px = x + col * spacing;
      const py = y + row * spacing;
      const pinned = row === 0 && (col % pinEvery === 0 || col === cols - 1);
      const point = { x: px, y: py, px, py, pinned };
      points.push(point);
      if (col > 0) links.push({ a: points[points.length - 2], b: point, length: spacing });
      if (row > 0) links.push({ a: points[points.length - 1 - cols], b: point, length: spacing });
    }
  }
  const distance = (l) => Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y);
  return {
    points,
    get links() {
      return links;
    },
    step(dt, { gravity = 900, iterations = 5 } = {}) {
      verletStep(points, dt, gravity, 0.99);
      links = links.filter((l) => distance(l) <= l.length * tearAt);
      for (let i = 0; i < iterations; i++) {
        for (const l of links) satisfyConstraint(l.a, l.b, l.length);
      }
    },
    cut(cx, cy, radius) {
      const before = links.length;
      links = links.filter((l) => Math.hypot((l.a.x + l.b.x) / 2 - cx, (l.a.y + l.b.y) / 2 - cy) > radius);
      return before - links.length;
    },
  };
}
`;

// ---------- Песочницы ----------

export const pointDemo = playground({
  id: 'cv-verlet-point',
  title: 'Точка Верле: скорость спрятана в паре позиций',
  env: 'game',
  code: `
// Белая точка — текущая позиция, серая — позиция на прошлом шаге (отрезок увеличен в 6 раз).
// Щелчок — толчок: сдвигается ТОЛЬКО прошлая позиция. Клавиша S — остановить: прошлая = текущей.
const p = { x: 100, y: 60, px: 97, py: 60 };
addEventListener('mousedown', (e) => {
  p.px = p.x - (e.x - p.x) * 0.05;
  p.py = p.y - (e.y - p.y) * 0.05;
});
addEventListener('keydown', (e) => {
  if (e.code === 'KeyS') { p.px = p.x; p.py = p.y; }
});

runGame({
  update(dt) {
    const nx = p.x + (p.x - p.px) * 0.999;
    const ny = p.y + (p.y - p.py) * 0.999 + 600 * dt * dt;
    p.px = p.x;
    p.py = p.y;
    p.x = nx;
    p.y = ny;
    // стены: позицию вернуть внутрь, прошлую — отразить, чтобы скорость поменяла знак
    if (p.y > 250) { const v = p.y - p.py; p.y = 250; p.py = p.y + v * 0.85; }
    if (p.y < 10) { const v = p.y - p.py; p.y = 10; p.py = p.y + v * 0.85; }
    if (p.x > 470) { const v = p.x - p.px; p.x = 470; p.px = p.x + v * 0.85; }
    if (p.x < 10) { const v = p.x - p.px; p.x = 10; p.px = p.x + v * 0.85; }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const tx = p.x - (p.x - p.px) * 6;
    const ty = p.y - (p.y - p.py) * 6;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.fillStyle = '#64748b';
    ctx.fillRect(tx - 4, ty - 4, 8, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(p.x, p.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '13px monospace';
    ctx.fillText('x − px = ' + (p.x - p.px).toFixed(2) + '   y − py = ' + (p.y - p.py).toFixed(2), 12, 265);
  },
});
`,
});

export const ropeDemo = playground({
  id: 'cv-verlet-rope',
  title: 'Верёвка и число проходов',
  env: 'game',
  code: `
// ↑ ↓ — число проходов по связям (1 … 64). Веди мышью: конец верёвки идёт за курсором, пока кнопка нажата.
${VERLET}
${CONSTRAINT}
const points = [];
for (let i = 0; i < 21; i++) points.push({ x: 150 + i * 9, y: 40, px: 150 + i * 9, py: 40, pinned: i === 0 });
let iterations = 1;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp') iterations = Math.min(64, iterations * 2);
  if (e.code === 'ArrowDown') iterations = Math.max(1, iterations / 2);
});

runGame({
  update(dt) {
    const end = points[points.length - 1];
    end.pinned = mouse.down;
    if (mouse.down) { end.x = mouse.x; end.y = mouse.y; }
    verletStep(points, dt, 900, 0.995);
    for (let k = 0; k < iterations; k++) {
      for (let i = 1; i < points.length; i++) satisfyConstraint(points[i - 1], points[i], 9);
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    let total = 0;
    ctx.lineWidth = 3;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      total += len;
      ctx.strokeStyle = len > 9.9 ? '#f87171' : '#38bdf8'; // красное — растянуто больше чем на 10 %
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('проходов ' + iterations + ' (↑ ↓)   длина ' + total.toFixed(0) + ' из 180', 12, 20);
  },
});
`,
});

export const clothDemo = playground({
  id: 'cv-verlet-cloth',
  title: 'Ткань: тяни и рви',
  env: 'game',
  code: `
// Тяни ткань мышью — связи, растянутые больше чем в 2,5 раза, рвутся.
// C — режим ножниц (мышь режет), R — новая ткань, ↑ ↓ — проходы.
${VERLET}
${CONSTRAINT}
${CLOTH}
let cloth = null;
let held = null;
let scissors = false;
let iterations = 5;
function reset() {
  cloth = createCloth({ cols: 28, rows: 16, spacing: 12, x: 78, y: 28, pinEvery: 3, tearAt: 2.5 });
  held = null;
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') reset();
  if (e.code === 'KeyC') scissors = !scissors;
  if (e.code === 'ArrowUp') iterations = Math.min(20, iterations + 1);
  if (e.code === 'ArrowDown') iterations = Math.max(1, iterations - 1);
});
addEventListener('mousedown', (e) => {
  if (scissors) return;
  let best = 25; // радиус захвата
  for (const p of cloth.points) {
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    if (d < best && !p.pinned) { best = d; held = p; }
  }
});
addEventListener('mouseup', () => { held = null; });

reset();
runGame({
  update(dt) {
    if (mouse.down && scissors) cloth.cut(mouse.x, mouse.y, 8);
    if (held) {
      held.pinned = true;
      held.x = mouse.x;
      held.y = mouse.y;
    }
    cloth.step(dt, { iterations });
    if (held) held.pinned = false;
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const l of cloth.links) {
      ctx.moveTo(l.a.x, l.a.y);
      ctx.lineTo(l.b.x, l.b.y);
    }
    ctx.stroke(); // вся ткань — один путь и один stroke
    ctx.fillStyle = '#f97316';
    for (const p of cloth.points) if (p.pinned) ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText((scissors ? 'ножницы' : 'рука') + ' (C) · проходов ' + iterations + ' · связей ' + cloth.links.length + ' · R', 12, 18);
  },
});
`,
});

// ---------- Квизы ----------

export const teleportQuiz = quiz({
  id: 'cv-verlet-teleport-quiz',
  level: 'M',
  question: 'Персонажа переносят в начало уровня. После этого он улетает за экран. Почему?',
  code: `hero.x = 40;      // был около x = 900
hero.y = 100;
// следующий кадр: verletStep(...)`,
  options: [
    {
      text: 'Изменилась только позиция: разность x − px стала около −860, и Верле читает её как огромную скорость',
      correct: true,
      explain: 'Скорость — это разность позиций. При переносе задают и `px = x`, `py = y` (или сдвигают обе на одно и то же).',
    },
    { text: 'Не сброшена переменная скорости vx', explain: 'В позиционном Верле такой переменной нет.' },
    { text: 'Гравитация накопилась за всё время падения', explain: 'Накопленная скорость — тоже разность позиций, а её подменил перенос.' },
    { text: 'dt после переноса равен нулю', explain: 'Перенос на dt не влияет.' },
  ],
});

export const iterationsQuiz = quiz({
  id: 'cv-verlet-iterations-quiz',
  level: 'M',
  question: 'Тяжёлая верёвка из 40 звеньев растягивается, как резинка. Что поможет сделать её жёстче?',
  options: [
    { text: 'Увеличить число проходов по связям за шаг', correct: true, explain: 'Каждый проход уменьшает оставшуюся ошибку и передаёт исправление дальше по цепочке.' },
    { text: 'Сделать шаг симуляции меньше и выполнять их больше за кадр', correct: true, explain: 'За короткий шаг гравитация растягивает связи меньше, а проходов за секунду становится больше.' },
    { text: 'Увеличить гравитацию', explain: 'Растяжение только вырастет.' },
    { text: 'Рисовать связи короче', explain: 'Рисунок на физику не влияет.' },
  ],
});

export const dtQuiz = quiz({
  id: 'cv-verlet-dt-quiz',
  level: 'S',
  question: 'Шаг Верле получает настоящий dt кадра. Страница подвисла: после кадров по 16 мс пришёл кадр в 64 мс. Что произойдёт на этом и следующем шагах?',
  code: `const nx = p.x + (p.x - p.px) + gravity * dt * dt;`,
  options: [
    {
      text: 'На длинном кадре перенесённое смещение окажется слишком маленьким, а на следующем коротком — огромное смещение длинного кадра уйдёт дальше как будто за 16 мс: рывок',
      correct: true,
      explain: 'Разность x − px — это путь за ПРОШЛЫЙ шаг. При смене dt она означает уже другую скорость. Лечение — фиксированный шаг.',
    },
    { text: 'Ничего: dt² автоматически всё компенсирует', explain: 'dt² стоит только при ускорении; перенесённое смещение не пересчитывается.' },
    { text: 'Скорость обнулится', explain: 'Разность позиций никуда не девается.' },
    { text: 'Связи порвутся из-за деления на ноль', explain: 'Деления на dt в формуле нет.' },
  ],
});

// ---------- Задачи ----------

export const createRope = exercise({
  id: 'cv-create-rope',
  title: 'Собери верёвку: точки и связи',
  level: 'J',
  env: 'game',
  starter: `
// createRope(x, y, count, spacing) → { points, links }
//   points — count точек по горизонтали вправо от (x, y) с шагом spacing.
//            Точка: { x, y, px, py, pinned }. Верёвка покоится: px = x, py = y.
//            Закреплена (pinned: true) только первая.
//   links  — count − 1 связей между соседями по порядку: { a, b, length },
//            где a и b — сами объекты точек (не номера), length = spacing.
function createRope(x, y, count, spacing) {
  return { points: [], links: [] };
}
`,
  solution: `
function createRope(x, y, count, spacing) {
  const points = [];
  const links = [];
  for (let i = 0; i < count; i++) {
    const px = x + i * spacing;
    points.push({ x: px, y, px, py: y, pinned: i === 0 });
    if (i > 0) links.push({ a: points[i - 1], b: points[i], length: spacing });
  }
  return { points, links };
}
`,
  demo: `
${VERLET}
${CONSTRAINT}
let rope = createRope(150, 40, 16, 12);
let time = 0;
runGame({
  update(dt) {
    time += dt;
    if (time > 5) { time = 0; rope = createRope(150, 40, 16, 12); }
    verletStep(rope.points, dt, 900, 0.995);
    for (let k = 0; k < 20; k++) for (const l of rope.links) satisfyConstraint(l.a, l.b, l.length);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    for (const l of rope.links) {
      ctx.beginPath();
      ctx.moveTo(l.a.x, l.a.y);
      ctx.lineTo(l.b.x, l.b.y);
      ctx.stroke();
    }
    ctx.fillStyle = '#f97316';
    for (const p of rope.points) ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
  },
});
`,
  tests: `
it('точки по горизонтали, в покое, закреплена первая', () => {
  expect(createRope(10, 20, 3, 5).points).toEqual([
    { x: 10, y: 20, px: 10, py: 20, pinned: true },
    { x: 15, y: 20, px: 15, py: 20, pinned: false },
    { x: 20, y: 20, px: 20, py: 20, pinned: false },
  ]);
});
it('связей на одну меньше, длины равны шагу', () => {
  const { links } = createRope(0, 0, 6, 7);
  expect(links.length).toBe(5);
  for (const l of links) expect(l.length).toBe(7);
});
it('связь держит ссылки на сами точки', () => {
  const { points, links } = createRope(0, 0, 4, 10);
  links.forEach((l, i) => {
    expect(l.a).toBe(points[i]);
    expect(l.b).toBe(points[i + 1]);
  });
});
it('сдвиг точки виден через связь', () => {
  const rope = createRope(0, 0, 2, 10);
  rope.points[1].x = 99;
  expect(rope.links[0].b.x).toBe(99);
});
it('одна точка — без связей, ноль точек — пусто', () => {
  expect(createRope(1, 1, 1, 10).links).toEqual([]);
  expect(createRope(1, 1, 1, 10).points.length).toBe(1);
  expect(createRope(1, 1, 0, 10)).toEqual({ points: [], links: [] });
});
`,
  walkthrough: {
    steps: [
      { title: 'Точка в покое', text: 'Прошлая позиция совпадает с текущей — значит, скорость ноль.', code: `const px = x + i * spacing;
points.push({ x: px, y, px, py: y, pinned: i === 0 });` },
      { title: 'Связь с предыдущей', text: 'У первой точки соседа слева нет, поэтому связи начинаются со второй.', code: `if (i > 0) links.push({ a: points[i - 1], b: points[i], length: spacing });` },
      { title: 'Ссылки, а не копии', text: 'Связь хранит те же объекты, что лежат в `points`. Решатель сдвинет `l.a` — и это сразу та же точка, которую двигает Верле и рисует холст.' },
    ],
    mistakes: [
      '`a: { ...points[i - 1] }` — копия: связь будет двигать «призрака», а верёвка развалится.',
      '`px: 0, py: 0`: все точки получат огромную начальную скорость и улетят.',
      'Связь для каждой точки, включая первую: `points[-1]` — это `undefined`.',
    ],
  },
  hints: ['Один цикл по `i`: сначала точка, потом связь с предыдущей.', 'Координата i-й точки: `x + i * spacing`.'],
});

export const verletStepTask = exercise({
  id: 'cv-verlet-step',
  title: 'Шаг Верле',
  level: 'M',
  env: 'game',
  starter: `
// verletStep(points, dt, gravity, damping = 1) — один шаг для каждой точки, объекты меняются на месте.
//   Точка: { x, y, px, py, pinned }.
//   Свободная точка:
//     новый x = x + (x − px) · damping
//     новый y = y + (y − py) · damping + gravity · dt²
//     прежняя позиция (x, y) становится (px, py).
//   Закреплённая точка не движется, а её px, py становятся равны x, y
//   (её могли переставить мышью — после открепления она не должна улететь).
function verletStep(points, dt, gravity, damping = 1) {}
`,
  solution: VERLET,
  demo: `
const balls = Array.from({ length: 12 }, (_, i) => ({ x: 30 + i * 36, y: 40 + (i % 3) * 25, px: 29 + i * 36 - (i % 5), py: 40 + (i % 3) * 25, pinned: false }));
runGame({
  update(dt) {
    verletStep(balls, dt, 600, 0.999);
    for (const p of balls) {
      if (p.y > 255) { const v = p.y - p.py; p.y = 255; p.py = p.y + v * 0.9; }
      if (p.x > 470 || p.x < 10) { const v = p.x - p.px; p.x = p.x > 470 ? 470 : 10; p.px = p.x + v * 0.9; }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#38bdf8';
    for (const p of balls) {
      ctx.beginPath();
      ctx.arc(p.x, p.y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  },
});
`,
  tests: `
const tP = (x, y, px = x, py = y, pinned = false) => ({ x, y, px, py, pinned });
const tR = (p) => [p.x, p.y, p.px, p.py].map((v) => +v.toFixed(6) + 0);

it('падение из покоя: 0 → 1 → 3 → 6 (g = 100, dt = 0,1)', () => {
  const p = tP(0, 0);
  const ys = [];
  for (let i = 0; i < 3; i++) {
    verletStep([p], 0.1, 100);
    ys.push(+p.y.toFixed(6));
  }
  expect(ys).toEqual([1, 3, 6]);
});
it('скорость по обеим осям берётся из разности позиций', () => {
  const p = tP(10, 10, 7, 12);
  verletStep([p], 0.1, 0);
  expect(tR(p)).toEqual([13, 8, 10, 10]);
});
it('гравитация действует только по y и умножается на dt²', () => {
  const p = tP(0, 0);
  verletStep([p], 0.5, 8);
  expect(tR(p)).toEqual([0, 2, 0, 0]);
});
it('затухание уменьшает перенесённое смещение, но не гравитацию', () => {
  const p = tP(10, 20, 6, 10);
  verletStep([p], 0.5, 8, 0.5);
  expect(tR(p)).toEqual([12, 27, 10, 20]);
});
it('закреплённая стоит, и скорость у неё сбрасывается', () => {
  const p = tP(5, 5, 0, 0, true);
  verletStep([p], 0.1, 1000);
  expect(tR(p)).toEqual([5, 5, 5, 5]);
});
it('все точки массива, закреплённая не мешает следующим', () => {
  const list = [tP(0, 0, 0, 0, true), tP(1, 0, 0, 0), tP(2, 0, 2, -1)];
  verletStep(list, 1, 0);
  expect(list.map(tR)).toEqual([[0, 0, 0, 0], [2, 0, 1, 0], [2, 1, 2, 0]]);
});
it('объекты и массив те же самые', () => {
  const p = tP(0, 0);
  const list = [p];
  verletStep(list, 0.1, 10);
  expect(list[0]).toBe(p);
});
`,
  walkthrough: {
    steps: [
      { title: 'Закреплённые', text: 'Их позицией управляет кто-то другой. Обнуляем скрытую скорость и переходим к следующей.', code: `if (p.pinned) {
  p.px = p.x;
  p.py = p.y;
  continue;
}` },
      { title: 'Сначала новые значения', text: 'Новая позиция считается по текущей и прошлой, поэтому прошлую нельзя затереть раньше времени.', code: `const nx = p.x + (p.x - p.px) * damping;
const ny = p.y + (p.y - p.py) * damping + gravity * dt * dt;` },
      { title: 'Сдвиг памяти', text: 'Текущая позиция становится прошлой, новая — текущей. Порядок присваиваний здесь важен.', code: `p.px = p.x;
p.py = p.y;
p.x = nx;
p.y = ny;` },
    ],
    mistakes: [
      '`p.px = p.x` до вычисления `nx`: разность всегда ноль, движения по инерции нет.',
      '`gravity * dt` вместо `gravity * dt * dt`: сила в `1 / dt` раз больше (в 60 раз при шаге 1/60).',
      '`return` вместо `continue` на закреплённой точке: все после неё замрут.',
    ],
  },
  hints: ['Сохрани новые координаты в переменные, и только потом переписывай `px`, `py`.', 'Ускорение входит как `gravity * dt * dt`.'],
});

export const satisfyConstraintTask = exercise({
  id: 'cv-satisfy-constraint',
  title: 'Связь заданной длины',
  level: 'M',
  env: 'game',
  starter: `
// satisfyConstraint(a, b, length) — сдвинуть точки a и b вдоль соединяющей их прямой так,
// чтобы расстояние между ними стало равно length. Меняются только x и y (px, py не трогать).
//   Обе свободны        — каждая берёт на себя половину исправления;
//   одна закреплена     — вся поправка достаётся свободной;
//   обе закреплены или точки совпадают (направления нет) — ничего не делать.
function satisfyConstraint(a, b, length) {}
`,
  solution: CONSTRAINT,
  demo: `
const anchor = { x: 240, y: 60, pinned: true };
const a = { x: 240, y: 60, pinned: false };
const b = { x: 240, y: 60, pinned: false };
let time = 0;
runGame({
  update(dt) {
    time += dt;
    a.x = 150 + Math.cos(time) * 60;
    a.y = 130 + Math.sin(time * 1.3) * 50;
    b.x = 340;
    b.y = 180 + Math.sin(time * 2) * 40;
    for (let i = 0; i < 20; i++) {
      satisfyConstraint(anchor, a, 100);
      satisfyConstraint(a, b, 100);
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(anchor.x, anchor.y);
    ctx.lineTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    for (const p of [anchor, a, b]) ctx.fillRect(p.x - 4, p.y - 4, 8, 8);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('звенья: ' + Math.hypot(a.x - anchor.x, a.y - anchor.y).toFixed(1) + ' и ' + Math.hypot(b.x - a.x, b.y - a.y).toFixed(1) + ' (нужно 100)', 12, 20);
  },
});
`,
  tests: `
const tP = (x, y, pinned = false) => ({ x, y, px: x, py: y, pinned });
const tXY = (p) => [+p.x.toFixed(6) + 0, +p.y.toFixed(6) + 0];

it('растянутая связь: обе точки сходятся поровну', () => {
  const a = tP(0, 0), b = tP(15, 0);
  satisfyConstraint(a, b, 10);
  expect([tXY(a), tXY(b)]).toEqual([[2.5, 0], [12.5, 0]]);
});
it('сжатая связь: точки расходятся', () => {
  const a = tP(0, 0), b = tP(0, 4);
  satisfyConstraint(a, b, 10);
  expect([tXY(a), tXY(b)]).toEqual([[0, -3], [0, 7]]);
});
it('наклонная связь: треугольник 3-4-5', () => {
  const a = tP(0, 0), b = tP(6, 8);
  satisfyConstraint(a, b, 5);
  expect([tXY(a), tXY(b)]).toEqual([[1.5, 2], [4.5, 6]]);
});
it('a закреплена — двигается только b', () => {
  const a = tP(0, 0, true), b = tP(15, 0);
  satisfyConstraint(a, b, 10);
  expect([tXY(a), tXY(b)]).toEqual([[0, 0], [10, 0]]);
});
it('b закреплена — двигается только a', () => {
  const a = tP(0, 0), b = tP(15, 0, true);
  satisfyConstraint(a, b, 10);
  expect([tXY(a), tXY(b)]).toEqual([[5, 0], [15, 0]]);
});
it('закреплённая b не сдвигается и по наклонной', () => {
  const a = tP(0, 0), b = tP(6, 8, true);
  satisfyConstraint(a, b, 5);
  expect([tXY(a), tXY(b)]).toEqual([[3, 4], [6, 8]]);
});
it('обе закреплены — на месте', () => {
  const a = tP(0, 0, true), b = tP(15, 0, true);
  satisfyConstraint(a, b, 10);
  expect([tXY(a), tXY(b)]).toEqual([[0, 0], [15, 0]]);
});
it('совпавшие точки не превращаются в NaN', () => {
  const a = tP(3, 3), b = tP(3, 3);
  satisfyConstraint(a, b, 10);
  expect([tXY(a), tXY(b)]).toEqual([[3, 3], [3, 3]]);
});
it('прошлые позиции не меняются', () => {
  const a = tP(0, 0), b = tP(15, 0);
  satisfyConstraint(a, b, 10);
  expect([a.px, a.py, b.px, b.py]).toEqual([0, 0, 15, 0]);
});
it('пример из урока: ошибка убывает вдвое за проход', () => {
  const p = [tP(0, 0, true), tP(10, 0), tP(26, 0)];
  const seen = [];
  for (let i = 0; i < 3; i++) {
    satisfyConstraint(p[0], p[1], 10);
    satisfyConstraint(p[1], p[2], 10);
    seen.push([+p[1].x.toFixed(4), +p[2].x.toFixed(4)]);
  }
  expect(seen).toEqual([[13, 23], [11.5, 21.5], [10.75, 20.75]]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Расстояние', text: 'Вектор от `a` к `b` и его длина. `Math.hypot` — корень из суммы квадратов.', code: `const dx = b.x - a.x;
const dy = b.y - a.y;
const dist = Math.hypot(dx, dy);` },
      { title: 'Кто может двигаться', text: 'Вес 0 у закреплённой и 1 у свободной. Сумма весов — между сколькими делить поправку.', code: `const wa = a.pinned ? 0 : 1;
const wb = b.pinned ? 0 : 1;
if (dist === 0 || wa + wb === 0) return;` },
      { title: 'Доля поправки', text: '`(dist − length) / dist` — какую часть вектора нужно убрать. При 15 вместо 10 это треть; на двоих — по шестой, то есть по 2,5 пикселя.', code: `const k = (dist - length) / dist / (wa + wb);` },
      { title: 'Навстречу друг другу', text: '`a` идёт по вектору к `b`, `b` — против него. Для сжатой связи `k` отрицательный, и точки расходятся тем же кодом.', code: `a.x += dx * k * wa;
b.x -= dx * k * wb;` },
    ],
    mistakes: [
      'Делить всегда пополам: у закреплённой пары свободная точка получает половину поправки, и связь остаётся растянутой.',
      'Не проверить `dist === 0`: деление на ноль даёт `NaN`, и точки пропадают с экрана навсегда.',
      'Менять и `px`, `py`: пропадёт скорость, и верёвка перестанет качаться.',
    ],
  },
  hints: ['Посчитай вектор `b − a` и его длину.', 'Заведи веса: `pinned ? 0 : 1`, и дели поправку на их сумму.'],
});

export const eulerBug = exercise({
  id: 'cv-verlet-euler-bug',
  title: 'Верёвка, копящая скорость',
  level: 'M',
  kind: 'bug',
  env: 'game',
  starter: `
// Точка: { x, y, vx, vy, pinned } — скорость хранится отдельно.
// simulate(points, links, dt, gravity, iterations):
//   свободные точки разгоняются и сдвигаются, потом связи возвращают нужные длины.
//
// Баг: верёвка сначала качается как положено, а через пару секунд начинает тянуться и дико метаться.
// Найди причину. Исправление — несколько строк; satisfy менять не нужно.
function satisfy(a, b, length) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const wa = a.pinned ? 0 : 1, wb = b.pinned ? 0 : 1;
  if (dist === 0 || wa + wb === 0) return;
  const k = (dist - length) / dist / (wa + wb);
  a.x += dx * k * wa; a.y += dy * k * wa;
  b.x -= dx * k * wb; b.y -= dy * k * wb;
}

function simulate(points, links, dt, gravity, iterations) {
  for (const p of points) {
    if (p.pinned) continue;
    p.vy += gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = 0; i < iterations; i++) {
    for (const l of links) satisfy(l.a, l.b, l.length);
  }
}
`,
  solution: `
function satisfy(a, b, length) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const dist = Math.hypot(dx, dy);
  const wa = a.pinned ? 0 : 1, wb = b.pinned ? 0 : 1;
  if (dist === 0 || wa + wb === 0) return;
  const k = (dist - length) / dist / (wa + wb);
  a.x += dx * k * wa; a.y += dy * k * wa;
  b.x -= dx * k * wb; b.y -= dy * k * wb;
}

function simulate(points, links, dt, gravity, iterations) {
  const before = points.map((p) => ({ x: p.x, y: p.y }));
  for (const p of points) {
    if (p.pinned) continue;
    p.vy += gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  for (let i = 0; i < iterations; i++) {
    for (const l of links) satisfy(l.a, l.b, l.length);
  }
  points.forEach((p, i) => {
    if (p.pinned) return;
    p.vx = (p.x - before[i].x) / dt;
    p.vy = (p.y - before[i].y) / dt;
  });
}
`,
  demo: `
const points = Array.from({ length: 12 }, (_, i) => ({ x: 240 + i * 12, y: 50, vx: 0, vy: 0, pinned: i === 0 }));
const links = points.slice(1).map((b, i) => ({ a: points[i], b, length: 12 }));
runGame({
  update(dt) { simulate(points, links, dt, 900, 10); },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (const p of points) ctx.lineTo(p.x, p.y);
    ctx.stroke();
    const speed = Math.max(...points.map((p) => Math.hypot(p.vx, p.vy)));
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('самая большая скорость в памяти: ' + speed.toFixed(0), 12, 20);
  },
});
`,
  tests: `
const tP = (x, y, pinned = false, vx = 0, vy = 0) => ({ x, y, vx, vy, pinned });
const tRun = (points, links, steps, gravity = 1000, iterations = 10) => {
  for (let i = 0; i < steps; i++) simulate(points, links, 0.016, gravity, iterations);
};

it('свободное падение работает как прежде', () => {
  const p = tP(0, 0, false, 10, 0);
  simulate([p], [], 0.1, 100, 1);
  expect([+p.x.toFixed(6), +p.y.toFixed(6), +p.vx.toFixed(6), +p.vy.toFixed(6)]).toEqual([1, 1, 10, 10]);
});
it('груз, висящий на связи, остаётся в покое: скорость не копится', () => {
  const a = tP(0, 0, true), b = tP(0, 50);
  tRun([a, b], [{ a, b, length: 50 }], 300);
  expect(+b.y.toFixed(3)).toBe(50);
  expect(Math.abs(b.vy) < 1).toBe(true);
});
it('маятник не поднимается выше точки старта и не разгоняется', () => {
  const a = tP(0, 0, true), b = tP(50, 0);
  let top = 0, fastest = 0;
  for (let i = 0; i < 600; i++) {
    tRun([a, b], [{ a, b, length: 50 }], 1);
    top = Math.min(top, b.y);
    fastest = Math.max(fastest, Math.hypot(b.vx, b.vy));
  }
  expect(top >= -0.5).toBe(true);
  // скорость в нижней точке не больше sqrt(2 · 1000 · 50) ≈ 316
  expect(fastest < 340).toBe(true);
});
it('маятник всё-таки качается', () => {
  const a = tP(0, 0, true), b = tP(50, 0);
  let left = 0;
  for (let i = 0; i < 60; i++) {
    tRun([a, b], [{ a, b, length: 50 }], 1);
    left = Math.min(left, b.x);
  }
  expect(left < -20).toBe(true);
});
it('после связи скорость соответствует настоящему перемещению', () => {
  const a = tP(0, 0, true), b = tP(10, 0, false, 100, 0);
  simulate([a, b], [{ a, b, length: 10 }], 0.1, 0, 1);
  expect(b.vx).toBeCloseTo((b.x - 10) / 0.1, 6);
  expect(b.vy).toBeCloseTo(b.y / 0.1, 6);
});
it('закреплённая точка не трогается', () => {
  const a = tP(5, 5, true), b = tP(5, 25);
  tRun([a, b], [{ a, b, length: 20 }], 20);
  expect([a.x, a.y, a.vx, a.vy]).toEqual([5, 5, 0, 0]);
});
`,
  walkthrough: {
    steps: [
      { title: 'Что видит скорость', text: 'Гравитация каждый шаг прибавляет к `vy`. Связь возвращает точку на место, но про `vy` не знает. Груз висит неподвижно, а в памяти у него растёт скорость: 16, 32, 48… и на сотом шаге уже 1600.' },
      { title: 'Почему потом взрыв', text: 'Пока всё направлено вдоль связи, решатель успевает вернуть точку. Скорость растёт, прыжок за шаг становится в разы длиннее верёвки, и поправки швыряют точки в случайные стороны.' },
      { title: 'Запомнить, откуда начали', text: 'До движения сохраняем позиции.', code: `const before = points.map((p) => ({ x: p.x, y: p.y }));` },
      { title: 'Скорость из перемещения', text: 'После связей скорость — то, что произошло на самом деле. Это и есть главная мысль Верле: скорость выводится из позиций.', code: `p.vx = (p.x - before[i].x) / dt;
p.vy = (p.y - before[i].y) / dt;` },
    ],
    mistakes: [
      'Умножать скорость на 0,9: взрыв отодвигается, но груз всё равно копит скорость, а движение становится вязким.',
      'Обнулять скорость после связей: верёвка перестаёт качаться.',
      'Пересчитывать скорость до решения связей: получится та же старая величина.',
    ],
  },
  hints: ['Выведи `vy` неподвижно висящей точки через сто шагов.', 'После связей скорость можно вычислить заново: перемещение, делённое на `dt`.'],
});

export const clothTask = exercise({
  id: 'cv-verlet-cloth-task',
  title: '🔧 Ткань: сетка, шаг, разрыв и ножницы',
  level: 'S',
  env: 'game',
  starter: `
// Готовы verletStep и satisfyConstraint. Собери из них ткань.
${VERLET}
${CONSTRAINT}
// createCloth({ cols, rows, spacing, x = 0, y = 0, pinEvery = 1, tearAt = Infinity }) → объект:
//   points — cols · rows точек { x, y, px, py, pinned } по строкам (строка 0 слева направо, потом строка 1…),
//            точка (col, row) стоит в (x + col · spacing, y + row · spacing) в покое.
//            Закреплены только точки строки 0, у которых col кратен pinEvery, и последняя в этой строке.
//   links  — связи { a, b, length: spacing } между соседями по горизонтали и вертикали (a — левая или верхняя).
//            Это свойство: после разрывов в нём только уцелевшие связи.
//   step(dt, { gravity = 900, iterations = 5 } = {}) — по порядку:
//            1) verletStep всех точек с затуханием 0.99;
//            2) убрать связи, растянутые СИЛЬНЕЕ чем length · tearAt;
//            3) iterations раз пройти по всем связям с satisfyConstraint.
//   cut(x, y, radius) → убрать связи, середина которых не дальше radius от точки; вернуть, сколько убрано.
function createCloth({ cols, rows, spacing, x = 0, y = 0, pinEvery = 1, tearAt = Infinity }) {
  return {
    points: [],
    links: [],
    step(dt, { gravity = 900, iterations = 5 } = {}) {},
    cut(cx, cy, radius) { return 0; },
  };
}
`,
  solution: `
${VERLET}
${CONSTRAINT}
${CLOTH}
`,
  demo: `
let cloth = createCloth({ cols: 24, rows: 14, spacing: 13, x: 90, y: 30, pinEvery: 4, tearAt: 3 });
let time = 0;
runGame({
  update(dt) {
    time += dt;
    // «нож» проезжает по ткани, потом всё сначала
    if (time > 2 && time < 4) cloth.cut(90 + (time - 2) * 150, 110, 8);
    if (time > 7) { time = 0; cloth = createCloth({ cols: 24, rows: 14, spacing: 13, x: 90, y: 30, pinEvery: 4, tearAt: 3 }); }
    cloth.step(dt);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#7dd3fc';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const l of cloth.links) {
      ctx.moveTo(l.a.x, l.a.y);
      ctx.lineTo(l.b.x, l.b.y);
    }
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px monospace';
    ctx.fillText('связей: ' + cloth.links.length, 12, 18);
  },
});
`,
  tests: `
const tMake = (over) => createCloth({ cols: 3, rows: 2, spacing: 10, ...over });
const tEnds = (c) => c.links.map((l) => [c.points.indexOf(l.a), c.points.indexOf(l.b)].join('-')).sort();

it('точки по строкам, в покое, со смещением x, y', () => {
  const c = tMake({ x: 5, y: 7 });
  expect(c.points.map((p) => [p.x, p.y, p.px, p.py])).toEqual([
    [5, 7, 5, 7], [15, 7, 15, 7], [25, 7, 25, 7],
    [5, 17, 5, 17], [15, 17, 15, 17], [25, 17, 25, 17],
  ]);
});
it('связи — только соседи, по горизонтали и вертикали', () => {
  const c = tMake();
  expect(tEnds(c)).toEqual(['0-1', '0-3', '1-2', '1-4', '2-5', '3-4', '4-5']);
  for (const l of c.links) expect(l.length).toBe(10);
});
it('в сетке 5 × 4 связей 31', () => {
  expect(tMake({ cols: 5, rows: 4 }).links.length).toBe(31);
});
it('закрепление: каждая pinEvery-я в верхней строке и последняя', () => {
  const c = tMake({ cols: 6, rows: 2, pinEvery: 3 });
  expect(c.points.map((p) => p.pinned)).toEqual([true, false, false, true, false, true, false, false, false, false, false, false]);
});
it('по умолчанию закреплена вся верхняя строка', () => {
  expect(tMake().points.map((p) => p.pinned)).toEqual([true, true, true, false, false, false]);
});
it('шаг: ткань провисает, закреплённые на месте, связи почти не тянутся', () => {
  const c = tMake({ cols: 6, rows: 4, pinEvery: 5 });
  for (let i = 0; i < 240; i++) c.step(1 / 60, { iterations: 20 });
  expect([c.points[0].x, c.points[0].y, c.points[5].x, c.points[5].y]).toEqual([0, 0, 50, 0]);
  expect(c.points[2].y > 1).toBe(true);
  for (const l of c.links) expect(Math.hypot(l.b.x - l.a.x, l.b.y - l.a.y) < 14).toBe(true);
});
it('гравитация и затухание берутся из шага Верле', () => {
  const c = createCloth({ cols: 1, rows: 2, spacing: 10 });
  const p = c.points[1];
  p.px = p.x - 10; // летит вправо
  c.step(0.1, { gravity: 100, iterations: 0 });
  expect(p.x).toBeCloseTo(9.9, 6);
  expect(p.y).toBeCloseTo(11, 6);
});
it('значения по умолчанию: гравитация 900, 5 проходов', () => {
  const c = createCloth({ cols: 1, rows: 3, spacing: 10 });
  const ref = createCloth({ cols: 1, rows: 3, spacing: 10 });
  c.step(0.1);
  ref.step(0.1, { gravity: 900, iterations: 5 });
  expect(c.points[2].y).toBeCloseTo(ref.points[2].y, 9);
  expect(c.points[2].y > 20).toBe(true);
  expect(c.points[2].y < 29).toBe(true);
});
it('перетянутая связь рвётся ДО того, как решатель её исправит', () => {
  const c = createCloth({ cols: 1, rows: 2, spacing: 10, tearAt: 2 });
  c.points[1].y = c.points[1].py = 35;
  c.step(1 / 60, { gravity: 0 });
  expect(c.links.length).toBe(0);
  expect(c.points[1].y).toBe(35);
});
it('растянутая ровно в tearAt раз — ещё держится', () => {
  const c = createCloth({ cols: 1, rows: 2, spacing: 10, tearAt: 2 });
  c.points[1].y = c.points[1].py = 20;
  c.step(1 / 60, { gravity: 0, iterations: 1 });
  expect(c.links.length).toBe(1);
  expect(c.points[1].y).toBe(10);
});
it('разрыв проверяется после движения точки', () => {
  const c = createCloth({ cols: 1, rows: 2, spacing: 10, tearAt: 2 });
  c.points[1].py = -20; // за шаг уедет с 10 на 40
  c.step(1 / 60, { gravity: 0 });
  expect(c.links.length).toBe(0);
});
it('cut убирает связи по серединам и считает их', () => {
  const c = tMake();
  expect(c.cut(5, 0, 1)).toBe(1);
  expect(tEnds(c)).toEqual(['0-3', '1-2', '1-4', '2-5', '3-4', '4-5']);
  expect(c.cut(5, 0, 1)).toBe(0);
  expect(c.cut(5, 5, 5)).toBe(3);
  expect(tEnds(c)).toEqual(['1-2', '2-5', '4-5']);
});
it('после разреза оторванная точка падает', () => {
  const c = createCloth({ cols: 1, rows: 3, spacing: 10 });
  c.cut(0, 15, 1);
  for (let i = 0; i < 30; i++) c.step(1 / 60);
  expect(c.points[2].y > 60).toBe(true);
  expect(c.points[1].y < 15).toBe(true);
});
`,
  walkthrough: {
    steps: [
      { title: 'Точки и связи за один проход', text: 'Только что добавленная точка — последняя в массиве. Сосед слева стоит перед ней, сосед сверху — на `cols` позиций раньше.', code: `if (col > 0) links.push({ a: points[points.length - 2], b: point, length: spacing });
if (row > 0) links.push({ a: points[points.length - 1 - cols], b: point, length: spacing });` },
      { title: 'Свойство links', text: 'Список связей меняется при разрывах, поэтому наружу он отдаётся геттером — всегда актуальный.', code: `get links() {
  return links;
},` },
      { title: 'Порядок шага', text: 'Сначала точки двигаются по инерции и гравитации, и только тогда видно, какие связи перетянуты. Если сначала решать связи, они вернут длины и рваться будет нечему.', code: `verletStep(points, dt, gravity, 0.99);
links = links.filter((l) => distance(l) <= l.length * tearAt);` },
      { title: 'Проходы', text: 'Одного прохода мало: исправляя одну связь, мы растягиваем соседнюю. Повторы разгоняют ошибку по всей ткани.', code: `for (let i = 0; i < iterations; i++) {
  for (const l of links) satisfyConstraint(l.a, l.b, l.length);
}` },
      { title: 'Ножницы', text: 'Оставляем связи, середина которых дальше радиуса; разница длин списка — число перерезанных.', code: `const before = links.length;
links = links.filter((l) => Math.hypot((l.a.x + l.b.x) / 2 - cx, (l.a.y + l.b.y) / 2 - cy) > radius);
return before - links.length;` },
    ],
    mistakes: [
      'Копировать точки в связи: решатель двигает копии, ткань падает сквозь пальцы.',
      '`links.splice` внутри `for` по тем же связям: соседняя связь пропускается.',
      'Поле `links` вместо геттера при пересоздании массива: снаружи виден старый список.',
      'Проверять разрыв после решения связей: растяжения уже нет.',
    ],
  },
  hints: [
    'Связь с левым соседом — `points[points.length - 2]`, с верхним — на `cols` раньше текущей точки.',
    'В `step` три действия по порядку из контракта; разрыв — это `filter` по длине.',
  ],
});
