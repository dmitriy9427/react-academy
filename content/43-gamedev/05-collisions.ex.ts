import { exercise, playground, predict, quiz } from '../../src/data/types';

// Готовые решения, которые подставляются в следующие задачи и песочницы.
const RAY = `
function rayRect(ox, oy, dx, dy, r) {
  let tEnter = -Infinity, tExit = Infinity, nx = 0, ny = 0;
  // Полоса по x: между вертикальными сторонами.
  if (dx === 0) {
    if (ox <= r.x || ox >= r.x + r.w) return null; // идём параллельно и снаружи полосы
  } else {
    let t1 = (r.x - ox) / dx, t2 = (r.x + r.w - ox) / dx, n = -1;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; n = 1; } // летим влево — входим через правую сторону
    if (t1 > tEnter) { tEnter = t1; nx = n; ny = 0; }
    if (t2 < tExit) tExit = t2;
  }
  // Полоса по y: между горизонтальными сторонами.
  if (dy === 0) {
    if (oy <= r.y || oy >= r.y + r.h) return null;
  } else {
    let t1 = (r.y - oy) / dy, t2 = (r.y + r.h - oy) / dy, n = -1;
    if (t1 > t2) { const s = t1; t1 = t2; t2 = s; n = 1; }
    if (t1 > tEnter) { tEnter = t1; nx = 0; ny = n; }
    if (t2 < tExit) tExit = t2;
  }
  if (tEnter > tExit || tExit <= 0 || tEnter > 1) return null;
  if (tEnter < 0) return { t: 0, nx: 0, ny: 0 }; // начало уже внутри
  return { t: tEnter, nx, ny };
}
`;

const SWEPT = `
function sweptAabb(a, mx, my, b) {
  // Сумма Минковского: расширяем b на половину a и пускаем луч из центра a.
  const big = { x: b.x - a.w / 2, y: b.y - a.h / 2, w: b.w + a.w, h: b.h + a.h };
  return rayRect(a.x + a.w / 2, a.y + a.h / 2, mx, my, big);
}
function moveSwept(a, mx, my, walls) {
  const hits = [];
  for (let pass = 0; pass < 3 && (mx !== 0 || my !== 0); pass++) {
    let best = null, wall = null;
    for (const w of walls) {
      const h = sweptAabb(a, mx, my, w);
      if (h && (!best || h.t < best.t)) { best = h; wall = w; }
    }
    if (!best) { a.x += mx; a.y += my; break; }
    a.x += mx * best.t; a.y += my * best.t;
    // Прижимаем вплотную к стороне стены — не доверяем округлению t.
    if (best.nx < 0) a.x = wall.x - a.w; else if (best.nx > 0) a.x = wall.x + wall.w;
    if (best.ny < 0) a.y = wall.y - a.h; else if (best.ny > 0) a.y = wall.y + wall.h;
    hits.push(best);
    const rest = 1 - best.t;
    mx = best.nx !== 0 ? 0 : mx * rest; // остаток пути без составляющей «в стену» — скольжение
    my = best.ny !== 0 ? 0 : my * rest;
  }
  return hits;
}
`;

const SAT = `
function edgeNormals(poly) {
  return poly.map((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const ex = q[0] - p[0], ey = q[1] - p[1];
    const len = Math.hypot(ex, ey);
    return [-ey / len, ex / len];
  });
}
function project(poly, n) {
  let min = Infinity, max = -Infinity;
  for (const p of poly) {
    const d = p[0] * n[0] + p[1] * n[1];
    if (d < min) min = d;
    if (d > max) max = d;
  }
  return [min, max];
}
function polygonsCollide(a, b) {
  let best = null;
  for (const n of [...edgeNormals(a), ...edgeNormals(b)]) {
    const [aMin, aMax] = project(a, n);
    const [bMin, bMax] = project(b, n);
    const forward = aMax - bMin;  // B дальше по оси: толкать по +n
    const backward = bMax - aMin; // B раньше по оси: толкать по −n
    const depth = Math.min(forward, backward);
    if (depth <= 0) return null;  // разделяющая ось — дальше можно не смотреть
    if (!best || depth < best.depth) {
      const s = forward <= backward ? 1 : -1;
      best = { nx: n[0] * s, ny: n[1] * s, depth };
    }
  }
  return best;
}
`;

// ---------- Песочницы ----------

export const axesPlay = playground({
  id: 'game-col-axes',
  title: 'Два прямоугольника — две тени: пересечение = перекрытие по x И по y',
  env: 'game',
  code: `
// Стрелки двигают голубой прямоугольник. Внизу и слева — их «тени» на оси x и y.
const a = { x: 100, y: 80, w: 60, h: 40 };   // жёлтый, стоит
const b = { x: 210, y: 140, w: 50, h: 50 };  // голубой, твой

// Перекрытие отрезков [a0, a1] и [b0, b1]: > 0 — пересекаются, ≤ 0 — зазор.
const overlap1d = (a0, a1, b0, b1) => Math.min(a1 - b0, b1 - a0);

runGame({
  update(dt) {
    const s = 120 * dt;
    if (keys.has('ArrowLeft')) b.x -= s;
    if (keys.has('ArrowRight')) b.x += s;
    if (keys.has('ArrowUp')) b.y -= s;
    if (keys.has('ArrowDown')) b.y += s;
  },
  draw() {
    const ox = overlap1d(a.x, a.x + a.w, b.x, b.x + b.w);
    const oy = overlap1d(a.y, a.y + a.h, b.y, b.y + b.h);
    const hit = ox > 0 && oy > 0;
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(a.x, a.y, a.w, a.h);
    ctx.fillStyle = hit ? '#ef4444' : '#38bdf8';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    // Тени на оси x (внизу) и y (слева).
    ctx.fillStyle = '#eab308'; ctx.fillRect(a.x, height - 14, a.w, 4); ctx.fillRect(6, a.y, 4, a.h);
    ctx.fillStyle = '#38bdf8'; ctx.fillRect(b.x, height - 8, b.w, 4); ctx.fillRect(12, b.y, 4, b.h);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px monospace';
    ctx.fillText('перекрытие x: ' + ox.toFixed(1) + (ox > 0 ? '  да' : '  зазор'), 280, 24);
    ctx.fillText('перекрытие y: ' + oy.toFixed(1) + (oy > 0 ? '  да' : '  зазор'), 280, 42);
    ctx.fillText(hit ? 'ПЕРЕСЕКАЮТСЯ' : 'нет', 280, 64);
  },
});
`,
});

export const circlePlay = playground({
  id: 'game-col-circle-rect',
  title: 'Круг и прямоугольник: ближайшая точка',
  env: 'game',
  code: `
// Круг следует за мышью (или стрелками). Белая точка — ближайшая к центру точка прямоугольника.
const rect = { x: 180, y: 90, w: 120, h: 80 };
const c = { x: 360, y: 200, r: 30 };
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
let useMouse = false;
addEventListener('mousemove', () => { useMouse = true; });

runGame({
  update(dt) {
    if (useMouse) { c.x = mouse.x; c.y = mouse.y; }
    const s = 150 * dt;
    if (keys.has('ArrowLeft')) { c.x -= s; useMouse = false; }
    if (keys.has('ArrowRight')) { c.x += s; useMouse = false; }
    if (keys.has('ArrowUp')) { c.y -= s; useMouse = false; }
    if (keys.has('ArrowDown')) { c.y += s; useMouse = false; }
  },
  draw() {
    // 1. Ближайшая точка — «зажать» центр в прямоугольник по каждой оси.
    const px = clamp(c.x, rect.x, rect.x + rect.w);
    const py = clamp(c.y, rect.y, rect.y + rect.h);
    // 2. Сравнить квадрат расстояния с квадратом радиуса — без корня.
    const dx = c.x - px, dy = c.y - py;
    const d2 = dx * dx + dy * dy;
    const hit = d2 < c.r * c.r;
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeStyle = hit ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(px, py); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(px - 3, py - 3, 6, 6);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px monospace';
    ctx.fillText('ближайшая: (' + px.toFixed(0) + ', ' + py.toFixed(0) + ')', 12, 20);
    ctx.fillText('d² = ' + d2.toFixed(0) + (hit ? ' < ' : ' ≥ ') + 'r² = ' + c.r * c.r, 12, 38);
  },
});
`,
});

export const tunnelPlay = playground({
  id: 'game-col-tunnel',
  title: 'Туннелирование: пули проходят сквозь тонкую стену',
  env: 'game',
  code: `${RAY}${SWEPT}
// Пули 8×8 летят вправо со скоростью SPEED в стену толщиной 10 px. Шаг физики — 1/60 с.
// ↑/↓ — скорость ±200 px/с; S — включить/выключить непрерывную проверку (swept AABB).
let SPEED = 1200;
let swept = false;
const wall = { x: 300, y: 40, w: 10, h: 190 };
let bullets = [], through = 0, stopped = 0, timer = 0, row = 0;
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

addEventListener('keydown', (e) => {
  if (e.code === 'KeyS') { swept = !swept; through = stopped = 0; }
  if (e.code === 'ArrowUp') { SPEED += 200; through = stopped = 0; }
  if (e.code === 'ArrowDown') { SPEED = Math.max(200, SPEED - 200); through = stopped = 0; }
});

runGame({
  update(dt) {
    timer -= dt;
    if (timer <= 0) {
      timer = 0.1;
      // Разные пули стартуют с разной «фазой» — как в игре, где выстрелы не выровнены по сетке шагов.
      bullets.push({ x: 20 + (row * 7) % 20, y: 50 + (row * 23) % 170, w: 8, h: 8 });
      row++;
    }
    for (const b of bullets) {
      const mx = SPEED * dt;
      if (swept) {
        if (sweptAabb(b, mx, 0, wall)) { b.dead = true; stopped++; continue; }
        b.x += mx;
      } else {
        b.x += mx;
        if (overlaps(b, wall)) { b.dead = true; stopped++; continue; }
      }
      if (b.x > width) { b.dead = true; through++; }
    }
    bullets = bullets.filter((b) => !b.dead);
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
    ctx.fillStyle = '#38bdf8';
    for (const b of bullets) ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px monospace';
    const step = SPEED / 60;
    ctx.fillText('скорость ' + SPEED + ' px/с = ' + step.toFixed(1) + ' px за шаг; пуля+стена = 18 px', 12, 20);
    ctx.fillText((swept ? 'swept AABB' : 'проверка в конце шага') + ' · остановлено ' + stopped + ' · прошли насквозь ' + through, 12, 262);
  },
});
`,
});

// ---------- Задачи ----------

export const aabbTask = exercise({
  id: 'game-col-aabb',
  title: 'AABB: пересекаются ли два прямоугольника',
  level: 'J',
  env: 'game',
  starter: `
/**
 * Прямоугольник — { x, y, w, h }: левый верхний угол, ширина, высота (как у fillRect).
 * overlaps(a, b)            → пересекаются ли (касание сторонами — НЕ пересечение)
 * containsPoint(r, px, py)  → лежит ли точка внутри (левый и верхний край — внутри, правый и нижний — нет)
 */
function overlaps(a, b) {
  return false;
}

function containsPoint(r, px, py) {
  return false;
}
`,
  solution: `
function overlaps(a, b) {
  return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

function containsPoint(r, px, py) {
  return px >= r.x && px < r.x + r.w && py >= r.y && py < r.y + r.h;
}
`,
  demo: `
const me = { x: 30, y: 110, w: 40, h: 40 };
const boxes = [
  { x: 200, y: 50, w: 90, h: 50 },
  { x: 320, y: 150, w: 110, h: 60 },
  { x: 140, y: 170, w: 24, h: 80 },
];
runGame({
  update(dt) {
    const s = 150 * dt;
    if (keys.has('ArrowLeft')) me.x -= s;
    if (keys.has('ArrowRight')) me.x += s;
    if (keys.has('ArrowUp')) me.y -= s;
    if (keys.has('ArrowDown')) me.y += s;
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    let any = false;
    for (const b of boxes) {
      const hit = overlaps(me, b);
      any = any || hit;
      ctx.fillStyle = hit ? '#ef4444' : '#eab308';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    }
    ctx.fillStyle = containsPoint(me, mouse.x, mouse.y) ? '#22c55e' : '#38bdf8';
    ctx.fillRect(me.x, me.y, me.w, me.h);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('стрелки — двигать; мышь над квадратом — он зелёный; ' + (any ? 'есть пересечение' : 'пересечений нет'), 12, 20);
  },
});
// Автопилот превью: квадрат сам проезжает через два прямоугольника, мышь встаёт на него (щелчок — управляешь сам)
autoplay([
  [0, 'move', 0, 0], [0.3, 'down', 'ArrowDown'], [0.8, 'up', 'ArrowDown'], [0.8, 'down', 'ArrowRight'], [2, 'up', 'ArrowRight'],
  [2, 'down', 'ArrowUp'], [2.8, 'up', 'ArrowUp'], [2.8, 'move', 230, 90],
], { loop: 4, reset() { me.x = 30; me.y = 110; } });
`,
  tests: `
const A = { x: 100, y: 80, w: 60, h: 40 };
it('пример из урока: пересекаются по обеим осям', () => {
  expect(overlaps(A, { x: 140, y: 110, w: 50, h: 50 })).toBe(true);
  expect(overlaps({ x: 140, y: 110, w: 50, h: 50 }, A)).toBe(true);
});
it('перекрытие только по одной оси — не пересечение', () => {
  expect(overlaps(A, { x: 120, y: 200, w: 20, h: 20 })).toBe(false); // по x да, по y нет
  expect(overlaps(A, { x: 300, y: 90, w: 20, h: 20 })).toBe(false);  // по y да, по x нет
});
it('касание стороной — не пересечение', () => {
  expect(overlaps(A, { x: 160, y: 80, w: 10, h: 10 })).toBe(false);
  expect(overlaps(A, { x: 90, y: 120, w: 10, h: 10 })).toBe(false);
  expect(overlaps(A, { x: 80, y: 90, w: 20, h: 10 })).toBe(false);  // слева вплотную
  expect(overlaps(A, { x: 120, y: 60, w: 10, h: 20 })).toBe(false); // сверху вплотную
});
it('маленький внутри большого — пересечение', () => {
  expect(overlaps(A, { x: 110, y: 90, w: 5, h: 5 })).toBe(true);
  expect(overlaps({ x: 110, y: 90, w: 5, h: 5 }, A)).toBe(true);
});
it('крест: ни один угол не внутри другого, но пересекаются', () => {
  const tall = { x: 120, y: 0, w: 10, h: 300 };
  expect(overlaps(A, tall)).toBe(true);
});
it('containsPoint: левый и верхний край внутри, правый и нижний — нет', () => {
  expect(containsPoint(A, 100, 80)).toBe(true);
  expect(containsPoint(A, 159.9, 119.9)).toBe(true);
  expect(containsPoint(A, 160, 100)).toBe(false);
  expect(containsPoint(A, 130, 120)).toBe(false);
  expect(containsPoint(A, 99, 100)).toBe(false);
});
`,
  hints: [
    'Пересечение прямоугольников = отрезки по x перекрываются **и** отрезки по y перекрываются.',
    'Отрезки [a0, a1] и [b0, b1] перекрываются, когда `a0 < b1 && b0 < a1`. Строгое `<` — касание не считается.',
  ],
  walkthrough: {
    steps: [
      { title: 'Две проекции', text: 'Прямоугольник со сторонами по осям отбрасывает на ось x отрезок [x, x + w], на ось y — [y, y + h]. Два таких прямоугольника пересекаются ровно тогда, когда перекрываются обе пары отрезков.' },
      { title: 'Перекрытие отрезков', text: 'Отрезки НЕ перекрываются, если один целиком левее другого: `a1 <= b0` или `b1 <= a0`. Отрицание — `a0 < b1 && b0 < a1`. Это одна проверка на два отрезка вместо перебора случаев «левее, правее, внутри».', code: `a.x < b.x + b.w && b.x < a.x + a.w   // ось x\na.y < b.y + b.h && b.y < a.y + a.h   // ось y` },
      { title: 'Точка', text: 'Точка — вырожденный прямоугольник. Полуоткрытый интервал [x, x + w) удобен для сетки: соседние клетки не делят границу, и каждая точка попадает ровно в одну клетку.' },
    ],
    mistakes: [
      'Проверять «угол одного внутри другого» — пропускает крест (тонкий высокий поверх широкого низкого) и маленький внутри большого, если проверять углы только одного.',
      'Писать `||` между осями вместо `&&` — «пересекаются, если перекрываются хоть по одной оси».',
      'Путать `w` с правой координатой: правая сторона — `x + w`.',
    ],
  },
});

export const circleTask = exercise({
  id: 'game-col-circle',
  title: 'Круг–круг и круг–прямоугольник: ближайшая точка и нормаль',
  level: 'M',
  env: 'game',
  starter: `
/**
 * Круг — { x, y, r }: центр и радиус. Прямоугольник — { x, y, w, h }.
 * circlesOverlap(a, b)        → пересекаются ли круги (касание — нет). Без Math.sqrt и Math.hypot.
 * closestPoint(rect, px, py)  → { x, y } — ближайшая к (px, py) точка прямоугольника (точка внутри — она сама)
 * circleRect(c, rect)         → null или { nx, ny, depth }:
 *   (nx, ny) — единичный вектор, куда толкать КРУГ, depth — на сколько.
 *   Центр внутри прямоугольника (включая край) — толкать к ближайшей стороне, depth = расстояние до неё + r.
 */
function circlesOverlap(a, b) {
  return false;
}

function closestPoint(rect, px, py) {
  return { x: px, y: py };
}

function circleRect(c, rect) {
  return null;
}
`,
  solution: `
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function circlesOverlap(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, r = a.r + b.r;
  return dx * dx + dy * dy < r * r;
}

function closestPoint(rect, px, py) {
  return { x: clamp(px, rect.x, rect.x + rect.w), y: clamp(py, rect.y, rect.y + rect.h) };
}

function circleRect(c, rect) {
  const inside = c.x >= rect.x && c.x <= rect.x + rect.w && c.y >= rect.y && c.y <= rect.y + rect.h;
  if (inside) {
    const sides = [
      { d: c.x - rect.x, nx: -1, ny: 0 },
      { d: rect.x + rect.w - c.x, nx: 1, ny: 0 },
      { d: c.y - rect.y, nx: 0, ny: -1 },
      { d: rect.y + rect.h - c.y, nx: 0, ny: 1 },
    ];
    let best = sides[0];
    for (const s of sides) if (s.d < best.d) best = s;
    return { nx: best.nx, ny: best.ny, depth: best.d + c.r };
  }
  const p = closestPoint(rect, c.x, c.y);
  const dx = c.x - p.x, dy = c.y - p.y;
  const d2 = dx * dx + dy * dy;
  if (d2 >= c.r * c.r) return null;
  const d = Math.sqrt(d2); // корень — только когда удар уже точно есть
  return { nx: dx / d, ny: dy / d, depth: c.r - d };
}
`,
  demo: `
const ball = { x: 60, y: 60, r: 18, vx: 170, vy: 110 };
const blocks = [
  { x: 150, y: 90, w: 110, h: 30 },
  { x: 320, y: 150, w: 40, h: 90 },
  { x: 90, y: 190, w: 140, h: 24 },
];
runGame({
  update(dt) {
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    if (ball.x < ball.r || ball.x > width - ball.r) ball.vx = -ball.vx;
    if (ball.y < ball.r || ball.y > height - ball.r) ball.vy = -ball.vy;
    ball.x = Math.max(ball.r, Math.min(width - ball.r, ball.x));
    ball.y = Math.max(ball.r, Math.min(height - ball.r, ball.y));
    for (const b of blocks) {
      const h = circleRect(ball, b);
      if (!h) continue;
      ball.x += h.nx * h.depth; ball.y += h.ny * h.depth;   // вытолкнуть
      const along = ball.vx * h.nx + ball.vy * h.ny;         // отразить скорость по нормали
      if (along < 0) { ball.vx -= 2 * along * h.nx; ball.vy -= 2 * along * h.ny; }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#eab308';
    for (const b of blocks) ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const b of blocks) {
      const p = closestPoint(b, mouse.x, mouse.y);
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('мяч отскакивает по нормали; белые точки — ближайшие к мыши', 12, 20);
  },
});
`,
  tests: `
it('круги: пример из урока пересекаются, далёкие — нет', () => {
  expect(circlesOverlap({ x: 100, y: 100, r: 30 }, { x: 140, y: 130, r: 25 })).toBe(true);
  expect(circlesOverlap({ x: 100, y: 100, r: 30 }, { x: 160, y: 180, r: 25 })).toBe(false);
});
it('круги: касание — не пересечение; без корня', () => {
  const sqrt = Math.sqrt, hypot = Math.hypot;
  let calls = 0;
  Math.sqrt = (v) => { calls++; return sqrt(v); };
  Math.hypot = (...v) => { calls++; return hypot(...v); };
  try {
    expect(circlesOverlap({ x: 0, y: 0, r: 10 }, { x: 20, y: 0, r: 10 })).toBe(false);
    expect(circlesOverlap({ x: 0, y: 0, r: 10 }, { x: 19, y: 0, r: 10 })).toBe(true);
  } finally {
    Math.sqrt = sqrt; Math.hypot = hypot;
  }
  expect(calls).toBe(0);
});
const R = { x: 200, y: 100, w: 100, h: 60 };
it('ближайшая точка: снаружи, сбоку и внутри', () => {
  expect(closestPoint(R, 320, 175)).toEqual({ x: 300, y: 160 });
  expect(closestPoint(R, 150, 130)).toEqual({ x: 200, y: 130 });
  expect(closestPoint(R, 250, 110)).toEqual({ x: 250, y: 110 });
});
it('круг у угла: нормаль (0,8; 0,6), глубина 5', () => {
  const h = circleRect({ x: 320, y: 175, r: 30 }, R);
  expect(h.nx).toBeCloseTo(0.8);
  expect(h.ny).toBeCloseTo(0.6);
  expect(h.depth).toBeCloseTo(5);
});
it('круг у стороны: нормаль по оси', () => {
  const h = circleRect({ x: 180, y: 130, r: 30 }, R);
  expect(h.nx).toBeCloseTo(-1);
  expect(h.ny).toBeCloseTo(0);
  expect(h.depth).toBeCloseTo(10);
});
it('промах у угла, хотя прямоугольник-обёртка круга задевает', () => {
  expect(circleRect({ x: 325, y: 185, r: 30 }, R)).toBeNull(); // dx 25, dy 25: d² 1250 > 900
});
it('центр внутри — к ближайшей стороне, глубина = расстояние + r', () => {
  expect(circleRect({ x: 250, y: 110, r: 30 }, R)).toEqual({ nx: 0, ny: -1, depth: 40 });
  expect(circleRect({ x: 295, y: 140, r: 10 }, R)).toEqual({ nx: 1, ny: 0, depth: 15 });
});
it('под прямоугольником и в его полосе — промах', () => {
  expect(circleRect({ x: 250, y: 200, r: 30 }, R)).toBeNull();
  expect(circleRect({ x: 350, y: 130, r: 30 }, R)).toBeNull();
});
it('центр внутри у нижней стороны — вниз', () => {
  expect(circleRect({ x: 250, y: 155, r: 10 }, R)).toEqual({ nx: 0, ny: 1, depth: 15 });
});
it('центр ровно на стороне — без NaN', () => {
  const h = circleRect({ x: 200, y: 130, r: 10 }, R);
  expect(h).toEqual({ nx: -1, ny: 0, depth: 10 });
});
`,
  hints: [
    'Круги: сравни `dx*dx + dy*dy` с `(a.r + b.r) ** 2` — корень не нужен, обе стороны неотрицательны.',
    'Ближайшая точка — «зажать» центр по каждой оси: `Math.max(rect.x, Math.min(rect.x + rect.w, px))`.',
    'Если центр внутри, ближайшая точка совпадает с центром, расстояние 0 и делить на него нельзя — этот случай разбери отдельно до деления.',
  ],
  walkthrough: {
    steps: [
      { title: 'Круг–круг без корня', text: 'Круги пересекаются, когда расстояние между центрами меньше суммы радиусов: d < r1 + r2. Обе части неотрицательны, значит можно возвести в квадрат: d² < (r1 + r2)². Квадрат расстояния — это dx² + dy², корень не нужен.', code: `const dx = b.x - a.x, dy = b.y - a.y, r = a.r + b.r;\nreturn dx * dx + dy * dy < r * r;` },
      { title: 'Ближайшая точка', text: 'Ближайшая к точке P точка прямоугольника получается независимо по осям: по x — px, зажатый в [x, x + w], по y — так же. Это работает и для угла (зажаты обе координаты), и для стороны (зажата одна).', code: `{ x: clamp(px, rect.x, rect.x + rect.w), y: clamp(py, rect.y, rect.y + rect.h) }` },
      { title: 'Нормаль и глубина', text: 'Вектор от ближайшей точки к центру круга смотрит наружу прямоугольника — это и есть направление, куда толкать. Делим на длину — единичная нормаль; глубина = r − d. В примере (320, 175): ближайшая (300, 160), вектор (20, 15), длина 25, нормаль (0,8; 0,6), глубина 30 − 25 = 5.' },
      { title: 'Центр внутри', text: 'Тогда ближайшая точка = центр, вектор нулевой, делить нельзя. Ищем ближайшую сторону (минимум из четырёх расстояний) и толкаем через неё; глубина — расстояние до стороны плюс радиус, чтобы круг вышел целиком.' },
    ],
    mistakes: [
      'Проверять круг как квадрат-обёртку (AABB круга) — у углов прямоугольника ложные удары: в тесте «промах у угла» обёртки пересекаются, а круг — нет.',
      'Нормализовать вектор до проверки `d2 >= r*r` — лишний корень на каждую пару, даже без удара.',
      'Забыть случай «центр внутри»: быстрый круг за один шаг залетает центром в стену, и получается деление на ноль — NaN в координатах, мяч пропадает.',
    ],
  },
});

export const mtvTask = exercise({
  id: 'game-col-aabb-mtv',
  title: 'Вектор выталкивания (MTV) для двух AABB',
  level: 'M',
  env: 'game',
  starter: `
/**
 * aabbMtv(a, b) → null или { x, y }: на сколько сдвинуть B, чтобы он перестал пересекать A.
 *   Сдвиг — только по одной оси, где перекрытие меньше (другая компонента 0); при равенстве — по y.
 *   Знак: если «правая сторона A минус левая сторона B» меньше, чем «правая B минус левая A», — B вправо (+),
 *   иначе влево (−). По y так же (+ — вниз).
 *   Не пересекаются или касаются — null.
 */
function aabbMtv(a, b) {
  return null;
}
`,
  solution: `
function aabbMtv(a, b) {
  const right = a.x + a.w - b.x, left = b.x + b.w - a.x;  // сдвинуть B вправо / влево
  const down = a.y + a.h - b.y, up = b.y + b.h - a.y;     // сдвинуть B вниз / вверх
  const ox = Math.min(right, left), oy = Math.min(down, up);
  if (ox <= 0 || oy <= 0) return null;
  if (ox < oy) return { x: right < left ? ox : -ox, y: 0 };
  return { x: 0, y: down < up ? oy : -oy };
}
`,
  demo: `
const me = { x: 30, y: 30, w: 32, h: 32 };
const walls = [
  { x: 0, y: 250, w: 480, h: 20 }, { x: 150, y: 60, w: 30, h: 150 },
  { x: 260, y: 120, w: 140, h: 30 }, { x: 330, y: 20, w: 30, h: 100 },
];
runGame({
  update(dt) {
    const s = 160 * dt;
    if (keys.has('ArrowLeft')) me.x -= s;
    if (keys.has('ArrowRight')) me.x += s;
    if (keys.has('ArrowUp')) me.y -= s;
    if (keys.has('ArrowDown')) me.y += s;
    for (const w of walls) {
      const m = aabbMtv(w, me);
      if (m) { me.x += m.x; me.y += m.y; }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#eab308';
    for (const w of walls) ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(me.x, me.y, me.w, me.h);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('стрелки: квадрат скользит вдоль стен — его выталкивает MTV', 12, 20);
  },
});
// Автопилот превью: квадрат сам въезжает в стену и в пол — с MTV упирается, без него проходит насквозь
autoplay([
  [0.2, 'down', 'ArrowDown'], [0.9, 'up', 'ArrowDown'], [0.9, 'down', 'ArrowRight'], [2, 'up', 'ArrowRight'],
  [2, 'down', 'ArrowDown'], [2.8, 'up', 'ArrowDown'],
], { loop: 3.5, reset() { me.x = 30; me.y = 30; } });
`,
  tests: `
const A = { x: 100, y: 80, w: 60, h: 40 };
it('пример из урока: перекрытие x 20, y 10 → вниз на 10', () => {
  expect(aabbMtv(A, { x: 140, y: 110, w: 50, h: 50 })).toEqual({ x: 0, y: 10 });
});
it('B слева-сверху → толкать влево или вверх', () => {
  expect(aabbMtv(A, { x: 70, y: 50, w: 40, h: 50 })).toEqual({ x: -10, y: 0 }); // x 10, y 20
  expect(aabbMtv(A, { x: 80, y: 70, w: 40, h: 20 })).toEqual({ x: 0, y: -10 }); // x 20, y 10
});
it('B справа: вправо', () => {
  expect(aabbMtv(A, { x: 155, y: 85, w: 20, h: 30 })).toEqual({ x: 5, y: 0 });
});
it('равные перекрытия — по y', () => {
  expect(aabbMtv(A, { x: 150, y: 110, w: 30, h: 30 })).toEqual({ x: 0, y: 10 });
});
it('B внутри A: выбирается кратчайший путь наружу', () => {
  expect(aabbMtv(A, { x: 104, y: 90, w: 10, h: 10 })).toEqual({ x: -14, y: 0 });
  expect(aabbMtv(A, { x: 125, y: 82, w: 10, h: 10 })).toEqual({ x: 0, y: -12 });
});
it('после сдвига на MTV — касание, а не пересечение', () => {
  const b = { x: 140, y: 110, w: 50, h: 50 };
  const m = aabbMtv(A, b);
  b.x += m.x; b.y += m.y;
  expect(aabbMtv(A, b)).toBeNull();
  expect(b.y).toBe(A.y + A.h);
});
it('нет пересечения или касание — null', () => {
  expect(aabbMtv(A, { x: 300, y: 80, w: 10, h: 10 })).toBeNull();
  expect(aabbMtv(A, { x: 160, y: 80, w: 10, h: 10 })).toBeNull();
  expect(aabbMtv(A, { x: 120, y: 120, w: 10, h: 10 })).toBeNull();
});
`,
  hints: [
    'По каждой оси два возможных пути: «B вправо на `a.x + a.w - b.x`» и «B влево на `b.x + b.w - a.x`». Перекрытие по оси — меньший из них.',
    'Если хотя бы одно перекрытие ≤ 0 — пересечения нет.',
    'Из двух осей бери ту, где перекрытие меньше: это кратчайший путь наружу.',
  ],
  walkthrough: {
    steps: [
      { title: 'Два пути по каждой оси', text: 'Чтобы B вышел из A по оси x, его можно сдвинуть вправо — так, чтобы левая сторона B встала на правую сторону A: на `a.x + a.w − b.x`; или влево — на `b.x + b.w − a.x`. Меньший из путей — это и есть перекрытие, а его знак говорит, в какую сторону ближе.', code: `const right = a.x + a.w - b.x, left = b.x + b.w - a.x;\nconst ox = Math.min(right, left);` },
      { title: 'Пример из урока', text: 'A: x 100…160, y 80…120. B: x 140…190, y 110…160. По x: вправо 160 − 140 = 20, влево 190 − 100 = 90 → 20. По y: вниз 120 − 110 = 10, вверх 160 − 80 = 80 → 10. Меньше по y — толкаем B вниз на 10: (0, 10).' },
      { title: 'Почему наименьшая ось', text: 'MTV — минимальный сдвиг, после которого фигуры не пересекаются. Сдвиг по оси с меньшим перекрытием короче. Если персонаж стоит на полу и провалился на 0,25 px, а по x перекрытие с полом 200 px — толкать надо вверх, а не на 200 px в сторону.' },
    ],
    mistakes: [
      'Брать знак по скорости, а не по положению: если B стоит внутри и не двигается, скорость 0, а вытолкнуть всё равно нужно.',
      'Сдвигать по обеим осям сразу — квадрат отскакивает по диагонали от плоской стены.',
      'Считать перекрытие как `min(a1, b1) - max(a0, b0)` и толкать на него «от центра» — для вложенных прямоугольников это длина меньшего, а не путь наружу.',
    ],
  },
});

export const satTask = exercise({
  id: 'game-col-sat',
  title: '🔧 SAT: столкновение выпуклых многоугольников',
  level: 'S',
  env: 'game',
  starter: `
/**
 * Многоугольник — массив вершин [[x, y], ...], выпуклый, вершины по порядку обхода.
 * edgeNormals(poly)       → [[nx, ny], ...] — единичные нормали рёбер (ребро i: вершина i → i+1, последняя → первая);
 *                           направление (наружу или внутрь) не важно
 * project(poly, [nx, ny]) → [min, max] — «тень» многоугольника на ось: скалярные произведения вершин на n
 * polygonsCollide(a, b)   → null или { nx, ny, depth }: MTV — единичное направление, куда сдвинуть B, и на сколько.
 *                           Касание — не пересечение (null).
 */
function edgeNormals(poly) {
  return [];
}

function project(poly, n) {
  return [0, 0];
}

function polygonsCollide(a, b) {
  return null;
}
`,
  solution: SAT,
  demo: `
const square = (cx, cy, s, ang) => [[-s, -s], [s, -s], [s, s], [-s, s]].map(([x, y]) => [
  cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]);
const me = { x: 70, y: 135, ang: 0 };
const tri = [[0, -26], [24, 18], [-24, 18]];
const meShape = () => tri.map(([x, y]) => [
  me.x + x * Math.cos(me.ang) - y * Math.sin(me.ang), me.y + x * Math.sin(me.ang) + y * Math.cos(me.ang)]);
let t = 0;
const draw = (poly, color) => {
  ctx.fillStyle = color;
  ctx.beginPath();
  poly.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
  ctx.fill();
};
runGame({
  update(dt) {
    t += dt;
    const s = 140 * dt;
    if (keys.has('ArrowLeft')) me.x -= s;
    if (keys.has('ArrowRight')) me.x += s;
    if (keys.has('ArrowUp')) me.y -= s;
    if (keys.has('ArrowDown')) me.y += s;
    if (keys.has('Space')) me.ang += 2 * dt;
    for (const obs of [square(240, 135, 40, t * 0.6), square(390, 80, 28, -t), [[330, 200], [440, 190], [420, 250]]]) {
      const m = polygonsCollide(obs, meShape());
      if (m) { me.x += m.nx * m.depth; me.y += m.ny * m.depth; }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const mine = meShape();
    for (const obs of [square(240, 135, 40, t * 0.6), square(390, 80, 28, -t), [[330, 200], [440, 190], [420, 250]]]) {
      draw(obs, polygonsCollide(obs, mine) ? '#ef4444' : '#eab308');
    }
    draw(mine, '#38bdf8');
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('стрелки — двигать треугольник, пробел — вращать; вращающиеся квадраты выталкивают его', 12, 20);
  },
});
`,
  tests: `
const SQ = [[100, 100], [160, 100], [160, 160], [100, 160]];
const TRI = [[155, 170], [205, 120], [205, 170]];
const len = ([x, y]) => Math.hypot(x, y);
it('edgeNormals: единичные, перпендикулярны рёбрам', () => {
  const ns = edgeNormals(TRI);
  expect(ns).toHaveLength(3);
  ns.forEach((n, i) => {
    const p = TRI[i], q = TRI[(i + 1) % 3];
    expect(len(n)).toBeCloseTo(1);
    expect(n[0] * (q[0] - p[0]) + n[1] * (q[1] - p[1])).toBeCloseTo(0);
  });
});
it('project: тень квадрата на x и на диагональ', () => {
  expect(project(SQ, [1, 0])).toEqual([100, 160]);
  const d = project(SQ, [Math.SQRT1_2, Math.SQRT1_2]);
  expect(d[0]).toBeCloseTo(141.42, 2);
  expect(d[1]).toBeCloseTo(226.27, 2);
});
it('пример из урока: обёртки пересекаются, а SAT находит зазор по нормали гипотенузы', () => {
  expect(polygonsCollide(SQ, TRI)).toBeNull();
  expect(polygonsCollide(TRI, SQ)).toBeNull();
});
it('треугольник на 10 левее — MTV по диагонали, глубина 5/√2', () => {
  const T = TRI.map(([x, y]) => [x - 10, y]);
  const m = polygonsCollide(SQ, T);
  expect(m.depth).toBeCloseTo(5 / Math.SQRT2);
  expect(m.nx).toBeCloseTo(Math.SQRT1_2);
  expect(m.ny).toBeCloseTo(Math.SQRT1_2);
  // B толкается от A: после сдвига — касание
  const moved = T.map(([x, y]) => [x + m.nx * m.depth * 1.001, y + m.ny * m.depth * 1.001]);
  expect(polygonsCollide(SQ, moved)).toBeNull();
});
it('порядок аргументов меняет знак MTV', () => {
  const T = TRI.map(([x, y]) => [x - 10, y]);
  const m = polygonsCollide(T, SQ);
  expect(m.nx).toBeCloseTo(-Math.SQRT1_2);
  expect(m.ny).toBeCloseTo(-Math.SQRT1_2);
});
it('два квадрата по осям — как AABB: по меньшему перекрытию', () => {
  const B = [[150, 140], [190, 140], [190, 200], [150, 200]]; // перекрытие x 10, y 20
  const m = polygonsCollide(SQ, B);
  expect(m.depth).toBeCloseTo(10);
  expect(m.nx).toBeCloseTo(1);
  expect(m.ny).toBeCloseTo(0);
});
it('ромб у угла квадрата: разделяет нормаль ромба', () => {
  // Обёртки пересекаются (x 153…160, y 153…160), но ребро ромба x + y = 321 проходит мимо угла квадрата x + y = 320.
  const D = [[168, 153], [183, 168], [168, 183], [153, 168]];
  expect(polygonsCollide(SQ, D)).toBeNull();
  const D2 = D.map(([x, y]) => [x - 5, y - 5]);
  expect(polygonsCollide(SQ, D2)).not.toBeNull();
});
it('касание стороной — null', () => {
  expect(polygonsCollide(SQ, [[160, 100], [200, 100], [200, 140], [160, 140]])).toBeNull();
});
`,
  hints: [
    'Нормаль к ребру (ex, ey) — это (−ey, ex), делённая на длину ребра.',
    'Проверяй оси обеих фигур. Если на какой-то оси тени не перекрываются (перекрытие ≤ 0) — сразу `return null`.',
    'Перекрытие теней [aMin, aMax] и [bMin, bMax] — `Math.min(aMax - bMin, bMax - aMin)`. Какое из двух меньше — туда и толкать: первое — по +n, второе — по −n.',
  ],
  walkthrough: {
    steps: [
      { title: 'Оси — нормали рёбер', text: 'Для выпуклых многоугольников достаточно проверить оси, перпендикулярные рёбрам обеих фигур. Нормаль к ребру (ex, ey) — поворот на 90°: (−ey, ex); делим на длину, чтобы перекрытие получилось в пикселях.', code: `const ex = q[0] - p[0], ey = q[1] - p[1];\nconst len = Math.hypot(ex, ey);\nreturn [-ey / len, ex / len];` },
      { title: 'Тень на ось', text: 'Проекция точки на единичную ось — скалярное произведение p·n. Тень многоугольника — отрезок от наименьшей до наибольшей проекции вершин. Для квадрата 100…160 на диагональ (0,71; 0,71): углы дают 141,4 и 226,3.' },
      { title: 'Разделяющая ось — ранний выход', text: 'Если хоть на одной оси тени не перекрываются — между фигурами можно провести прямую, они не пересекаются. В примере из урока это нормаль гипотенузы треугольника: тень квадрата кончается на 226,3, тень треугольника начинается на 229,8 — зазор 3,5.', code: `const depth = Math.min(aMax - bMin, bMax - aMin);\nif (depth <= 0) return null;` },
      { title: 'MTV — ось наименьшего перекрытия', text: 'Если разделяющей оси нет — пересекаются. Из всех осей выбираем ту, где перекрытие меньше всего: сдвиг по ней — кратчайший путь наружу. Знак: если меньше «aMax − bMin», B лежит дальше по оси — толкаем по +n.' },
    ],
    mistakes: [
      'Проверять только нормали первой фигуры — пример из урока (гипотенуза треугольника) тогда не найдёт зазор.',
      'Не нормализовать нормаль: пересечение найдётся верно, но глубина будет в «пикселях × длина ребра».',
      'Выбирать знак MTV по центрам фигур: для вытянутых фигур центр может «обманывать», надёжнее — по тому, какой из двух путей короче.',
      'Применять SAT к невыпуклой фигуре (буква Г) — получится ложное пересечение во «внутреннем углу». Невыпуклые разбивают на выпуклые.',
    ],
  },
});

export const rayTask = exercise({
  id: 'game-col-ray',
  title: 'Отрезок против прямоугольника: метод полос (slab)',
  level: 'M',
  env: 'game',
  starter: `
/**
 * rayRect(ox, oy, dx, dy, rect) → null или { t, nx, ny }
 *   Отрезок из (ox, oy) в (ox + dx, oy + dy). t — доля пути (0…1) до входа в прямоугольник,
 *   (nx, ny) — нормаль стороны, через которую вошли: (−1, 0) — левая, (1, 0) — правая, (0, −1) — верхняя, (0, 1) — нижняя.
 *   Прямоугольник целиком позади начала или дальше конца — null.
 *   Начало внутри прямоугольника — { t: 0, nx: 0, ny: 0 }.
 *   dx или dy может быть 0: тогда отрезок идёт вдоль оси (касание стороны — не пересечение).
 */
function rayRect(ox, oy, dx, dy, rect) {
  return null;
}
`,
  solution: RAY,
  demo: `
const eye = { x: 60, y: 135 };
const walls = [
  { x: 180, y: 40, w: 40, h: 90 }, { x: 260, y: 150, w: 120, h: 30 }, { x: 330, y: 30, w: 30, h: 80 },
];
runGame({
  update(dt) {
    const s = 150 * dt;
    if (keys.has('ArrowUp')) eye.y -= s;
    if (keys.has('ArrowDown')) eye.y += s;
    if (keys.has('ArrowLeft')) eye.x -= s;
    if (keys.has('ArrowRight')) eye.x += s;
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#eab308';
    for (const w of walls) ctx.fillRect(w.x, w.y, w.w, w.h);
    const dx = mouse.x - eye.x, dy = mouse.y - eye.y;
    let best = null;
    for (const w of walls) {
      const h = rayRect(eye.x, eye.y, dx, dy, w);
      if (h && (!best || h.t < best.t)) best = h;
    }
    const t = best ? best.t : 1;
    const hx = eye.x + dx * t, hy = eye.y + dy * t;
    ctx.strokeStyle = best ? '#ef4444' : '#22c55e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(eye.x, eye.y); ctx.lineTo(hx, hy); ctx.stroke();
    if (best) {
      ctx.strokeStyle = '#fff';
      ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + best.nx * 20, hy + best.ny * 20); ctx.stroke();
    }
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(eye.x - 6, eye.y - 6, 12, 12);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText(best ? 'стена на t = ' + best.t.toFixed(2) + ', нормаль (' + best.nx + ', ' + best.ny + ')' : 'видно мышь', 12, 20);
  },
});
`,
  tests: `
const R = { x: 100, y: 60, w: 60, h: 80 };
it('пример из урока: вход на t = 0,4 через левую сторону', () => {
  const h = rayRect(20, 50, 200, 100, R);
  expect(h.t).toBeCloseTo(0.4);
  expect([h.nx, h.ny]).toEqual([-1, 0]);
});
it('промах: полосы x и y не перекрываются по t', () => {
  expect(rayRect(20, 50, 200, 100, { x: 100, y: 125, w: 60, h: 15 })).toBeNull();
});
it('сверху вниз — через верхнюю сторону, справа налево — через правую', () => {
  const top = rayRect(130, 0, 0, 200, R);
  expect(top.t).toBeCloseTo(0.3);
  expect([top.nx, top.ny]).toEqual([0, -1]);
  const right = rayRect(300, 100, -280, 0, R);
  expect(right.t).toBeCloseTo(0.5);
  expect([right.nx, right.ny]).toEqual([1, 0]);
});
it('вдоль оси снаружи полосы — null', () => {
  expect(rayRect(90, 0, 0, 300, R)).toBeNull();
  expect(rayRect(0, 150, 300, 0, R)).toBeNull();
});
it('прямоугольник дальше конца или позади — null', () => {
  expect(rayRect(20, 100, 50, 0, R)).toBeNull();   // конец в x = 70
  expect(rayRect(200, 100, 50, 0, R)).toBeNull();  // позади
});
it('отрезок по самой стороне — касание, null', () => {
  expect(rayRect(100, 0, 0, 300, R)).toBeNull();
  expect(rayRect(160, 0, 0, 300, R)).toBeNull();
  expect(rayRect(0, 140, 300, 0, R)).toBeNull();
});
it('стоит на стороне и уходит наружу — null', () => {
  expect(rayRect(160, 100, 50, 0, R)).toBeNull();
  expect(rayRect(130, 60, 0, -50, R)).toBeNull();
});
it('начало внутри — t = 0 без нормали', () => {
  expect(rayRect(120, 100, 300, 0, R)).toEqual({ t: 0, nx: 0, ny: 0 });
});
it('вход через нижнюю сторону', () => {
  const h = rayRect(120, 240, 20, -200, R);
  expect(h.t).toBeCloseTo(0.5);
  expect([h.nx, h.ny]).toEqual([0, 1]);
});
`,
  hints: [
    'По каждой оси найди, на каком t отрезок входит в полосу между двумя сторонами и на каком выходит: `(r.x - ox) / dx` и `(r.x + r.w - ox) / dx`. Если dx < 0 — поменяй их местами.',
    'Вход в прямоугольник — самый поздний из входов (`max`), выход — самый ранний из выходов (`min`). Вход позже выхода — промах.',
    'Нормаль — от той оси, чей вход оказался самым поздним.',
  ],
  walkthrough: {
    steps: [
      { title: 'Полосы', text: 'Прямоугольник — пересечение двух полос: вертикальной (между x и x + w) и горизонтальной (между y и y + h). Отрезок внутри прямоугольника, когда он внутри обеих полос одновременно.' },
      { title: 'Когда входим и выходим', text: 'Точка на отрезке — (ox + dx·t, oy + dy·t). Приравниваем x к сторонам: t = (r.x − ox) / dx и t = (r.x + r.w − ox) / dx. Пример: (20, 50) + t·(200, 100), прямоугольник x 100…160, y 60…140. По x: 0,4…0,7, по y: 0,1…0,9.', code: `let t1 = (r.x - ox) / dx, t2 = (r.x + r.w - ox) / dx;\nif (t1 > t2) [t1, t2] = [t2, t1]; // летим влево` },
      { title: 'Пересечение интервалов', text: 'В обеих полосах сразу — с max(0,4; 0,1) = 0,4 до min(0,7; 0,9) = 0,7. Вход 0,4 — от оси x, значит, вошли через левую сторону, нормаль (−1, 0), точка (100, 90). Если max входов > min выходов — отрезок проходит мимо угла.' },
      { title: 'dx = 0', text: 'Деление на ноль даст ±Infinity, а 0/0 — NaN. Поэтому ось с нулевым направлением разбираем отдельно: если начало вне полосы — промах, иначе эта ось не ограничивает t.' },
    ],
    mistakes: [
      'Не менять t1 и t2 местами при отрицательном направлении — тогда «вход» позже «выхода», и все удары справа и снизу теряются.',
      'Забыть границы отрезка: `tEnter > 1` — стена дальше, чем пролетит пуля за шаг; `tExit <= 0` — стена позади.',
      'Делить на 0 без проверки: при `ox` ровно на стороне получается `0 / 0 = NaN`, и все сравнения с NaN ложны.',
    ],
  },
});

export const sweptTask = exercise({
  id: 'game-col-swept',
  title: 'Swept AABB: непрерывная проверка и скольжение',
  level: 'S',
  env: 'game',
  starter: `${RAY}
/**
 * rayRect уже написан (решение прошлой задачи).
 * sweptAabb(a, mx, my, b) → null или { t, nx, ny }: прямоугольник a за шаг сдвигается на (mx, my);
 *   когда (доля шага t, 0…1) он впервые коснётся b и какой стороной b. Уже пересекаются — { t: 0, nx: 0, ny: 0 }.
 * moveSwept(a, mx, my, walls) — сдвинуть a (меняет объект) с учётом стен и вернуть массив ударов:
 *   до 3 проходов: найти самый ранний удар → сдвинуться до него → прижать a вплотную к стороне стены →
 *   убрать из оставшегося пути составляющую по нормали (скольжение) → повторить. Ударов нет — сдвинуть на весь путь.
 */
function sweptAabb(a, mx, my, b) {
  return null;
}

function moveSwept(a, mx, my, walls) {
  a.x += mx;
  a.y += my;
  return [];
}
`,
  solution: `${RAY}${SWEPT}`,
  demo: `
const me = { x: 40, y: 40, w: 16, h: 16, vx: 0, vy: 0 };
const walls = [
  { x: 0, y: 258, w: 480, h: 12 }, { x: 0, y: 0, w: 480, h: 12 }, { x: 0, y: 0, w: 12, h: 270 }, { x: 468, y: 0, w: 12, h: 270 },
  { x: 200, y: 40, w: 6, h: 190 }, { x: 320, y: 100, w: 6, h: 158 },
];
runGame({
  update(dt) {
    const a = 2400 * dt;
    if (keys.has('ArrowLeft')) me.vx -= a;
    if (keys.has('ArrowRight')) me.vx += a;
    if (keys.has('ArrowUp')) me.vy -= a;
    if (keys.has('ArrowDown')) me.vy += a;
    me.vx *= 0.96; me.vy *= 0.96;
    const hits = moveSwept(me, me.vx * dt, me.vy * dt, walls);
    for (const h of hits) { if (h.nx) me.vx = 0; if (h.ny) me.vy = 0; }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#eab308';
    for (const w of walls) ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(me.x, me.y, me.w, me.h);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    const v = Math.hypot(me.vx, me.vy);
    ctx.fillText('стрелки — разгон до ' + v.toFixed(0) + ' px/с (' + (v / 60).toFixed(0) + ' px за шаг); стена 6 px — не пролетает', 18, 30);
  },
});
`,
  tests: `
it('пример из урока: удар на t = 2/3 левой стороной стены', () => {
  const h = sweptAabb({ x: 10, y: 40, w: 20, h: 20 }, 60, 20, { x: 70, y: 0, w: 10, h: 200 });
  expect(h.t).toBeCloseTo(2 / 3);
  expect([h.nx, h.ny]).toEqual([-1, 0]);
});
it('пуля 8×8 за шаг 40 px: в конце шага уже за стеной, но swept ловит', () => {
  const bullet = { x: 0, y: 100, w: 8, h: 8 };
  const wall = { x: 30, y: 0, w: 10, h: 300 };
  const h = sweptAabb(bullet, 40, 0, wall);
  expect(h.t).toBeCloseTo(0.55);
});
it('мимо и слишком далеко — null', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  expect(sweptAabb(a, 50, 0, { x: 20, y: 30, w: 10, h: 10 })).toBeNull();
  expect(sweptAabb(a, 5, 0, { x: 20, y: 0, w: 10, h: 10 })).toBeNull();
});
it('уже пересекаются — t = 0 без нормали', () => {
  expect(sweptAabb({ x: 0, y: 0, w: 10, h: 10 }, 5, 0, { x: 5, y: 5, w: 10, h: 10 })).toEqual({ t: 0, nx: 0, ny: 0 });
});
it('moveSwept: без стен — весь путь', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  expect(moveSwept(a, 30, 40, [])).toEqual([]);
  expect([a.x, a.y]).toEqual([30, 40]);
});
it('moveSwept: пример из урока — до стены и скольжение вниз', () => {
  const a = { x: 10, y: 40, w: 20, h: 20 };
  const hits = moveSwept(a, 60, 20, [{ x: 70, y: 0, w: 10, h: 200 }]);
  expect(hits).toHaveLength(1);
  expect(a.x).toBe(50);
  expect(a.y).toBeCloseTo(60);
});
it('moveSwept: тонкая стена не пропускает быструю пулю, ближайшая стена — первая', () => {
  const a = { x: 0, y: 100, w: 8, h: 8 };
  moveSwept(a, 400, 0, [{ x: 200, y: 0, w: 4, h: 300 }, { x: 100, y: 0, w: 4, h: 300 }]);
  expect(a.x).toBe(92);
});
it('moveSwept: удар об пол — скольжение по x на оставшуюся долю пути', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  moveSwept(a, 30, 40, [{ x: -100, y: 20, w: 300, h: 10 }]);
  expect(a.x).toBeCloseTo(30);
  expect(a.y).toBe(10);
});
it('moveSwept: стена слева и потолок — встаёт к их правой и нижней сторонам', () => {
  const a = { x: 100, y: 50, w: 10, h: 10 };
  moveSwept(a, -100, 0, [{ x: 20, y: 0, w: 10, h: 200 }]);
  expect(a.x).toBe(30);
  const b = { x: 100, y: 50, w: 10, h: 10 };
  moveSwept(b, 0, -100, [{ x: 0, y: 0, w: 300, h: 12 }]);
  expect(b.y).toBe(12);
});
it('moveSwept: в угол — два удара, остановка вплотную к обеим стенам', () => {
  const a = { x: 0, y: 0, w: 10, h: 10 };
  const walls = [{ x: 30, y: -100, w: 10, h: 200 }, { x: -100, y: 20, w: 200, h: 10 }];
  const hits = moveSwept(a, 50, 40, walls);
  expect(hits).toHaveLength(2);
  expect([a.x, a.y]).toEqual([20, 10]);
});
it('moveSwept: прижат к стене и скользит вдоль — не застревает', () => {
  const a = { x: 60, y: 50, w: 10, h: 10 };
  const wall = { x: 70, y: 0, w: 10, h: 200 };
  moveSwept(a, 5, 30, [wall]);
  expect([a.x, a.y]).toEqual([60, 80]);
  moveSwept(a, -20, 0, [wall]);
  expect(a.x).toBe(40);
});
`,
  hints: [
    'Расширь b на половину размеров a с каждой стороны: `{ x: b.x - a.w / 2, y: b.y - a.h / 2, w: b.w + a.w, h: b.h + a.h }` — и пусти луч `rayRect` из центра a.',
    'В `moveSwept` на каждом проходе ищи удар с наименьшим t по всем стенам.',
    'После удара: если `nx` не 0 — обнули остаток пути по x, иначе умножь его на `1 - t`; с y так же.',
  ],
  walkthrough: {
    steps: [
      { title: 'Сумма Минковского', text: 'Прямоугольник a касается b, когда центр a попадает в b, расширенный на половину a с каждой стороны. Так задача «движущийся прямоугольник против стоящего» превращается в «точка (центр) против прямоугольника» — а это луч из прошлой задачи.', code: `const big = { x: b.x - a.w / 2, y: b.y - a.h / 2, w: b.w + a.w, h: b.h + a.h };\nreturn rayRect(a.x + a.w / 2, a.y + a.h / 2, mx, my, big);` },
      { title: 'Пример', text: 'a: x 10…30, y 40…60 (центр 20, 50), путь (60, 20). Стена x 70…80. Расширенная: x 60…90. По x вход (60 − 20)/60 = 2/3, по y стена высокая — не ограничивает. Удар на t = 2/3 левой стороной: a встаёт в x 50…70, y = 40 + 20·2/3 ≈ 53,3.' },
      { title: 'Скольжение', text: 'После удара остаётся 1/3 пути: (20, 6,7). Составляющая «в стену» (x) запрещена — обнуляем, остаётся (0, 6,7): a съезжает вдоль стены до y = 60. Это то же, что `v -= n * (v·n)` для скорости.' },
      { title: 'Прижать вплотную', text: 'x после сдвига на t — это 10 + 60·0,666…, и из-за округления может выйти 49,99999 или 50,00001. Во втором случае a окажется внутри стены, и следующий проход увидит «уже пересекаются». Поэтому ставим сторону a ровно на сторону стены.' },
    ],
    mistakes: [
      'Проверять стены по очереди и останавливаться на первой найденной — а ближе может быть другая: нужен минимальный t.',
      'После удара оставлять скорость «в стену»: следующий кадр снова удар на t = 0, игрок прилипает и не скользит.',
      'Swept AABB проверяет движение по прямой за шаг; вращение и движение обоих тел сразу так не учесть — для этого в движках есть отдельная непрерывная проверка (CCD).',
    ],
  },
});

export const stuckBug = exercise({
  id: 'game-col-stuck',
  title: 'Цепляется за стыки: игрок застревает на стене из плиток',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
/**
 * Игрок { x, y, w, h, vx, vy, onGround } прижимается к стене из плиток 32×32 и должен соскальзывать вниз.
 * А он то и дело замирает на стыках плиток: скорость падения обнуляется, и разгон начинается заново.
 * Найди ошибку в stepPlayer. Плитки — прямоугольники { x, y, w, h }.
 */
const GRAVITY = 900, SPEED = 120;
const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function stepPlayer(p, input, tiles, dt) {
  p.vx = (input.right ? SPEED : 0) - (input.left ? SPEED : 0);
  p.vy += GRAVITY * dt;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.onGround = false;
  for (const t of tiles) {
    if (!hit(p, t)) continue;
    const ox = Math.min(p.x + p.w - t.x, t.x + t.w - p.x);
    const oy = Math.min(p.y + p.h - t.y, t.y + t.h - p.y);
    if (ox < oy) {
      p.x += p.x + p.w / 2 < t.x + t.w / 2 ? -ox : ox;
      p.vx = 0;
    } else {
      if (p.y + p.h / 2 < t.y + t.h / 2) { p.y -= oy; p.onGround = true; } else p.y += oy;
      p.vy = 0;
    }
  }
}
`,
  solution: `
const GRAVITY = 900, SPEED = 120;
const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function stepPlayer(p, input, tiles, dt) {
  p.vx = (input.right ? SPEED : 0) - (input.left ? SPEED : 0);
  p.vy += GRAVITY * dt;
  // Сначала только x — и разрешаем только по x: мы знаем, откуда пришли.
  p.x += p.vx * dt;
  for (const t of tiles) {
    if (!hit(p, t)) continue;
    if (p.vx > 0) p.x = t.x - p.w; else if (p.vx < 0) p.x = t.x + t.w;
    p.vx = 0;
  }
  // Потом только y.
  p.y += p.vy * dt;
  p.onGround = false;
  for (const t of tiles) {
    if (!hit(p, t)) continue;
    if (p.vy > 0) { p.y = t.y - p.h; p.onGround = true; } else if (p.vy < 0) p.y = t.y + t.h;
    p.vy = 0;
  }
}
`,
  demo: `
const tiles = [];
for (let y = 0; y < 224; y += 32) tiles.push({ x: 240, y, w: 32, h: 32 });
for (let x = 0; x < 480; x += 32) tiles.push({ x, y: 224, w: 32, h: 32 });
let p, catches, t0;
const reset = () => { p = { x: 200, y: 0, w: 24, h: 24, vx: 0, vy: 0, onGround: false }; catches = 0; t0 = 0; };
reset();
let wait = 0;
runGame({
  update(dt) {
    t0 += dt;
    const before = p.vy;
    stepPlayer(p, { right: true }, tiles, dt);
    if (p.y + p.h < 224 && before > 0 && p.vy === 0) catches++;
    if (p.y + p.h >= 224) { wait += dt; if (wait > 1) { wait = 0; reset(); } }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const t of tiles) {
      ctx.fillStyle = '#eab308';
      ctx.fillRect(t.x, t.y, t.w, t.h);
      ctx.strokeStyle = '#10131a';
      ctx.strokeRect(t.x + 0.5, t.y + 0.5, t.w - 1, t.h - 1);
    }
    ctx.fillStyle = p.onGround && p.y + p.h < 224 ? '#ef4444' : '#38bdf8';
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '13px sans-serif';
    ctx.fillText('игрок жмёт «вправо» в стену и падает; зацепов за стыки: ' + catches, 12, 20);
  },
});
`,
  tests: `
const DT = 1 / 60;
const wallAndFloor = () => {
  const tiles = [];
  for (let y = 0; y < 256; y += 32) tiles.push({ x: 200, y, w: 32, h: 32 });
  for (let x = 0; x < 480; x += 32) tiles.push({ x, y: 256, w: 32, h: 32 });
  return tiles;
};
const player = () => ({ x: 170, y: 0, w: 24, h: 24, vx: 0, vy: 0, onGround: false });
it('прижатый к стене игрок падает без остановок: скорость падения только растёт', () => {
  const tiles = wallAndFloor(), p = player();
  let prev = 0;
  for (let i = 0; i < 40; i++) {
    stepPlayer(p, { right: true }, tiles, DT);
    expect(p.vy, 'шаг ' + (i + 1)).toBeGreaterThan(prev);
    expect(p.onGround, 'шаг ' + (i + 1)).toBe(false);
    prev = p.vy;
  }
});
it('прижат вплотную к стене: x = 176', () => {
  const tiles = wallAndFloor(), p = player();
  for (let i = 0; i < 10; i++) stepPlayer(p, { right: true }, tiles, DT);
  expect(p.x).toBe(176);
});
it('доходит до пола меньше чем за 0,8 с и стоит на нём', () => {
  const tiles = wallAndFloor(), p = player();
  let landed = -1;
  for (let i = 0; i < 48 && landed < 0; i++) {
    stepPlayer(p, { right: true }, tiles, DT);
    if (p.onGround) landed = i + 1;
  }
  expect(landed).toBeGreaterThan(0);
  expect(p.y).toBe(232);
  expect(p.vy).toBe(0);
});
it('идёт влево в стену — встаёт к её правой стороне', () => {
  const tiles = wallAndFloor();
  const p = { x: 240, y: 232, w: 24, h: 24, vx: 0, vy: 0, onGround: true };
  for (let i = 0; i < 10; i++) stepPlayer(p, { left: true }, tiles, DT);
  expect(p.x).toBe(232);
});
it('прыжок в потолок — встаёт под плитку и теряет скорость вверх', () => {
  const tiles = [{ x: 0, y: 0, w: 480, h: 32 }];
  const p = { x: 100, y: 33, w: 24, h: 24, vx: 0, vy: -300, onGround: false };
  stepPlayer(p, {}, tiles, DT);
  expect(p.y).toBe(32);
  expect(p.vy).toBe(0);
});
it('идёт по полу из плиток, не спотыкаясь на стыках', () => {
  const tiles = [];
  for (let x = 0; x < 480; x += 32) tiles.push({ x, y: 256, w: 32, h: 32 });
  const p = { x: 3.3, y: 232, w: 24, h: 24, vx: 0, vy: 0, onGround: true };
  for (let i = 0; i < 90; i++) stepPlayer(p, { right: true }, tiles, DT);
  expect(p.x).toBeCloseTo(3.3 + 180);
  expect(p.y).toBe(232);
});
`,
  hints: [
    'Посмотри, что происходит на стыке двух плиток стены: игрок сдвинулся вправо на 2 px и вниз на несколько пикселей — с какой плиткой перекрытие по y оказывается меньше, чем по x?',
    'Выбор оси «по наименьшему перекрытию» не знает, откуда игрок пришёл. Двигай по осям по очереди: сдвиг по x → разрешение только по x, потом y → только по y.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Игрок прижат к стене (x = 176, правый край 200 — левая сторона плиток) и падает. Каждый шаг он сдвигается на 2 px вправо (в стену) и на vy·dt вниз. Пока он у одной плитки — перекрытие по x 2 px, по y огромное, MTV толкает влево, всё верно.' },
      { title: 'Стык', text: 'Шаг 15: игрок упал до y = 30, его верх — в 2 px над стыком y = 32. С верхней плиткой (y 0…32) перекрытие по y — 32 − 30 = 2 px, по x — тоже 2 px. `ox < oy` ложно, значит, разрешаем по y: центр игрока ниже центра плитки — толкаем ВНИЗ на 2 px (как от потолка) и обнуляем vy. Разгон начинается с нуля, через 15 шагов то же на стыке y = 64 и так далее: остановки на шагах 15, 30, 45… — до пола игрок добирается к 113-му шагу вместо 43-го.' },
      { title: 'Почему так', text: 'Стена из плиток для игрока — одна гладкая поверхность, но коллизия видит отдельные прямоугольники, и у каждого есть «верх». Перекрытие по осям, посчитанное после сдвига по обеим, не говорит, откуда игрок пришёл.' },
      { title: 'Исправление: оси по очереди', text: 'Сдвигаем только по x и разрешаем только по x — по знаку vx мы знаем, с какой стороны стоять. Потом так же по y. Когда дело доходит до y, игрок уже стоит вплотную к стене и не пересекает её плитки, поэтому стыки ему не мешают.', code: `p.x += p.vx * dt;\nfor (const t of tiles) if (hit(p, t)) { p.x = p.vx > 0 ? t.x - p.w : t.x + t.w; p.vx = 0; }\np.y += p.vy * dt;\nfor (const t of tiles) if (hit(p, t)) { /* так же по y */ }` },
    ],
    mistakes: [
      'Лечить «эпсилоном» (уменьшить хитбокс на 0,1 px) — стыки реже, но не исчезают: при большей скорости падения перекрытие по y снова меньше.',
      'Сливать плитки в длинные прямоугольники — помогает для статичных стен, но не для подвижных платформ и разрушаемых блоков; разделение осей нужно всё равно.',
      'Разрешать по x, но сравнивать с vx уже после обнуления: знак скорости нужен до того, как её обнулить.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const bouncePredict = predict({
  id: 'game-col-bounce-predict',
  level: 'M',
  code: `
const n = { x: 0, y: -1 };          // нормаль пола: смотрит вверх (y экрана растёт вниз)
const v = { x: 300, y: 200 };       // падаем вправо-вниз
const along = v.x * n.x + v.y * n.y;
if (along < 0) { v.x -= n.x * along; v.y -= n.y * along; }
console.log('скользим: ' + v.x + ', ' + v.y);

const e = 0.5;                      // упругость
const w = { x: 300, y: 200 };
const a2 = w.x * n.x + w.y * n.y;
if (a2 < 0) { w.x -= (1 + e) * n.x * a2; w.y -= (1 + e) * n.y * a2; }
console.log('отскок: ' + w.x + ', ' + w.y);
`,
  expected: ['скользим: 300, 0', 'отскок: 300, -100'],
});

export const satQuiz = quiz({
  id: 'game-col-sat-quiz',
  level: 'S',
  question: 'Что верно про теорему о разделяющей оси (SAT)?',
  options: [
    { text: 'Для двух выпуклых многоугольников достаточно проверить нормали рёбер обеих фигур; нашлась ось без перекрытия теней — не пересекаются', correct: true, explain: 'Если выпуклые фигуры не пересекаются, между ними есть разделяющая прямая, параллельная одному из рёбер; её нормаль — одна из проверяемых осей.' },
    { text: 'Если ни одна ось не разделяет, ось с наименьшим перекрытием даёт вектор выталкивания', correct: true, explain: 'Это MTV — кратчайший сдвиг, после которого появится разделяющая ось.' },
    { text: 'SAT работает и для невыпуклых фигур, если проверить больше осей', explain: 'Нет: во «внутреннем углу» буквы Г тени перекрываются на любой оси, хотя фигуры не касаются. Невыпуклые фигуры разбивают на выпуклые части.' },
    { text: 'Для двух прямоугольников под углом нужно 8 осей', explain: 'У прямоугольника противоположные рёбра параллельны — оси совпадают. Хватает 2 + 2 = 4, а для двух AABB — 2 (x и y), это и есть проверка AABB.' },
  ],
});

export const tunnelQuiz = quiz({
  id: 'game-col-tunnel-quiz',
  level: 'M',
  question: 'Пуля 8 px летит 1200 px/с, стена 10 px, физика — фиксированный шаг 1/60 с, проверка — пересечение в конце шага. Что верно?',
  options: [
    { text: 'За шаг пуля пролетает 20 px, а «окно», где она пересекает стену, — 8 + 10 = 18 px: часть пуль (около 1 из 10) проскочит', correct: true, explain: 'Пуля видна в стене, только если её положение в конце шага попало в окно 18 px. Шаг 20 px: при случайной стартовой точке окно перепрыгивается в 2 случаях из 20.' },
    { text: 'Помогает непрерывная проверка (луч или swept AABB) или несколько подшагов физики за шаг', correct: true, explain: 'Swept проверяет весь путь за шаг; подшаги уменьшают путь за проверку (4 подшага — 5 px).' },
    { text: 'Помогает монитор 144 Гц: кадры чаще', explain: 'При фиксированном шаге физика всё равно делает шаги по 1/60 с, частота экрана на неё не влияет. С переменным dt 144 Гц уменьшит путь за кадр, но на 30 к/с пули снова начнут пролетать.' },
    { text: 'Помогает проверять пересечение до сдвига, а не после', explain: 'Это та же дискретная проверка, сдвинутая на шаг: окно 18 px и шаг 20 px не изменились.' },
  ],
});

export const resolveQuiz = quiz({
  id: 'game-col-resolve-quiz',
  level: 'M',
  question: 'Персонаж приземлился на пол и провалился в него на 4 px. Что должно сделать разрешение столкновения?',
  options: [
    { text: 'Вытолкнуть его на 4 px вверх по нормали пола', correct: true, explain: 'Позиционная коррекция: убрать перекрытие, иначе в следующем кадре он провалится ещё глубже.' },
    { text: 'Убрать из скорости составляющую вдоль нормали, направленную в пол (vy = 0), а горизонтальную оставить', correct: true, explain: 'v −= n·(v·n), если v·n < 0. Персонаж скользит по полу, а не останавливается целиком.' },
    { text: 'Отменить весь шаг и вернуть его в позицию прошлого кадра', explain: 'Так персонаж «висит» над полом на расстоянии последнего шага и не может по нему идти: горизонтальное движение тоже отменяется.' },
    { text: 'Развернуть скорость целиком: v = −v', explain: 'Это «отскок назад по траектории» — мяч, брошенный под углом, полетит обратно к руке. Отражение меняет только составляющую по нормали.' },
  ],
});
