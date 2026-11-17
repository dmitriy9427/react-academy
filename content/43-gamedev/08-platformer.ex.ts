import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общий уровень для песочниц и демо: 30 × 17 клеток по 16 px (480 × 272), '#' — стена, '.' — пусто.
// Пол — нижняя строка; площадки стоят через 3 клетки (48 px) по высоте — прыжок в 56 px достаёт.
const LEVEL = [
  '##############################',
  '#............................#',
  '#............................#',
  '#............................#',
  '#..........######............#',
  '#............................#',
  '#............................#',
  '#..####..............####....#',
  '#............................#',
  '#............................#',
  '#..............#####.........#',
  '#............................#',
  '#............................#',
  '#.#####..............##......#',
  '#............................#',
  '#...........##...............#',
  '##############################',
];
const LEVEL_JS = JSON.stringify(LEVEL);

// ---------- Песочницы ----------

export const tileInspector = playground({
  id: 'game-tile-inspector',
  title: 'Карта из клеток: пиксель ↔ клетка',
  env: 'game',
  code: `
// Уровень — массив из клеток. Наведи мышь: справа вверху видно, в какую клетку попал пиксель и под каким номером
// эта клетка лежит в «плоском» массиве. Щёлкни — клетка станет стеной или пустотой.
const T = 16;                                                 // размер клетки в пикселях
const grid = ${LEVEL_JS}.map((row) => row.split(''));
const cols = grid[0].length, rows = grid.length;

addEventListener('mousedown', () => {
  const tx = Math.floor(mouse.x / T), ty = Math.floor(mouse.y / T);
  if (tx >= 0 && tx < cols && ty >= 0 && ty < rows) grid[ty][tx] = grid[ty][tx] === '#' ? '.' : '#';
});

runGame({
  update() {},
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (let ty = 0; ty < rows; ty++) {
      for (let tx = 0; tx < cols; tx++) {
        if (grid[ty][tx] === '#') { ctx.fillStyle = '#475569'; ctx.fillRect(tx * T, ty * T, T, T); }
        ctx.strokeStyle = 'rgba(148,163,184,0.15)';
        ctx.strokeRect(tx * T + 0.5, ty * T + 0.5, T - 1, T - 1);
      }
    }
    const tx = Math.floor(mouse.x / T), ty = Math.floor(mouse.y / T);
    const inside = tx >= 0 && tx < cols && ty >= 0 && ty < rows;
    if (inside) {
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2;
      ctx.strokeRect(tx * T + 1, ty * T + 1, T - 2, T - 2);
      ctx.lineWidth = 1;
    }
    ctx.fillStyle = 'rgba(16,19,26,0.92)';
    ctx.fillRect(268, 18, 206, 76);
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('пиксель  (' + Math.round(mouse.x) + ', ' + Math.round(mouse.y) + ')', 276, 36);
    if (inside) {
      ctx.fillText('клетка   (' + tx + ', ' + ty + ')  = floor(x/16), floor(y/16)', 276, 54);
      ctx.fillText('угол     (' + tx * T + ', ' + ty * T + ') px', 276, 70);
      ctx.fillText('номер ' + (ty * cols + tx) + ' = ' + ty + '*' + cols + '+' + tx + '   ' + (grid[ty][tx] === '#' ? 'стена' : 'пусто'), 276, 86);
    } else {
      ctx.fillText('мышь вне карты', 276, 54);
    }
  },
});
`,
});

export const platformerLab = playground({
  id: 'game-platformer-lab',
  title: 'Платформер: коллизии по осям, койот-тайм, буфер прыжка, переменная высота',
  env: 'game',
  code: `
// Клик по холсту, потом: ← → (или A D) — идти, Пробел / ↑ / W — прыжок, R — на старт.
// Четыре переключателя, чтобы ПОЧУВСТВОВАТЬ каждый приём (по умолчанию все включены):
//   C — койот-тайм: ещё 0.1 с после схода с края можно прыгнуть (игрок зелёный, пока прыжок разрешён)
//   B — буфер прыжка: нажатие за 0.12 с ДО приземления не пропадает, а срабатывает на земле
//   V — переменная высота: отпустил кнопку в подъёме — скорость падает вдвое, прыжок ниже (тап = 14 px, удержание = 56 px)
//   X — оси вместе: ломаем алгоритм — если шаг по диагонали упёрся, отменяем ОБА движения. Игрок «прилипает» к стене.
const T = 16;
const map = ${LEVEL_JS};
const solidAt = (tx, ty) => tx < 0 || tx >= map[0].length || ty < 0 || ty >= map.length || map[ty][tx] === '#';
function boxHits(x, y, w, h) {                                // коробка (x, y, w, h) пересекает хоть одну стену?
  for (let ty = Math.floor(y / T); ty <= Math.ceil((y + h) / T) - 1; ty++)
    for (let tx = Math.floor(x / T); tx <= Math.ceil((x + w) / T) - 1; tx++)
      if (solidAt(tx, ty)) return true;
  return false;
}

// Прыжок задан ВЫСОТОЙ и ВРЕМЕНЕМ подъёма, а g и v0 выводятся (формулы — в уроке):
const JUMP_H = 56, JUMP_T = 0.35;                              // px, секунды
const G = (2 * JUMP_H) / (JUMP_T * JUMP_T);                    // 914.3 px/с²
const V0 = (2 * JUMP_H) / JUMP_T;                              // 320 px/с
const SPEED = 140, MAXFALL = 600;                              // 600 / 60 = 10 px за шаг < 16 — сквозь пол не провалимся
const COYOTE = 0.1, BUFFER = 0.12;
const opt = { coyote: true, buffer: true, variable: true, axes: true };

const p = { x: 40, y: 242, w: 12, h: 14, vx: 0, vy: 0 };
let grounded = false, sinceGround = 0, used = false, wantJump = 0;
function reset() { Object.assign(p, { x: 40, y: 242, vx: 0, vy: 0 }); grounded = false; sinceGround = 0; used = false; wantJump = 0; }

const canJump = () => !used && (grounded || (opt.coyote && sinceGround <= COYOTE));

function moveAxes(dx, dy) {                                   // сначала X, потом Y; возвращает «стоит на земле»
  p.x += dx;
  if (dx !== 0 && boxHits(p.x, p.y, p.w, p.h)) {
    p.x = dx > 0 ? Math.floor((p.x + p.w) / T) * T - p.w : (Math.floor(p.x / T) + 1) * T;
  }
  p.y += dy;
  if (dy !== 0 && boxHits(p.x, p.y, p.w, p.h)) {
    const down = dy > 0;
    p.y = down ? Math.floor((p.y + p.h) / T) * T - p.h : (Math.floor(p.y / T) + 1) * T;
    p.vy = 0;
    return down;
  }
  return false;
}

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') wantJump = opt.buffer ? BUFFER : 0.0001;
  if (e.code === 'KeyC') opt.coyote = !opt.coyote;
  if (e.code === 'KeyB') opt.buffer = !opt.buffer;
  if (e.code === 'KeyV') opt.variable = !opt.variable;
  if (e.code === 'KeyX') opt.axes = !opt.axes;
  if (e.code === 'KeyR') reset();
});
addEventListener('keyup', (e) => {
  if ((e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') && opt.variable && p.vy < 0) p.vy *= 0.5;
});

runGame({
  update(dt) {
    const dir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    p.vx = dir * SPEED;
    if (grounded) { sinceGround = 0; used = false; } else sinceGround += dt;
    if (wantJump > 0 && canJump()) { p.vy = -V0; used = true; wantJump = 0; grounded = false; }
    wantJump = Math.max(0, wantJump - dt);
    p.vy = Math.min(p.vy + G * dt, MAXFALL);
    if (opt.axes) {
      grounded = moveAxes(p.vx * dt, p.vy * dt);
    } else {
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      if (!boxHits(nx, ny, p.w, p.h)) { p.x = nx; p.y = ny; grounded = false; }
      else { grounded = p.vy > 0; p.vy = 0; }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (let ty = 0; ty < map.length; ty++)
      for (let tx = 0; tx < map[0].length; tx++)
        if (map[ty][tx] === '#') {
          ctx.fillStyle = '#475569'; ctx.fillRect(tx * T, ty * T, T, T);
          if (!solidAt(tx, ty - 1)) { ctx.fillStyle = '#94a3b8'; ctx.fillRect(tx * T, ty * T, T, 2); }
        }
    ctx.fillStyle = canJump() ? '#22c55e' : '#f97316';
    ctx.fillRect(Math.round(p.x), Math.round(p.y), p.w, p.h);
    ctx.font = '11px monospace';
    ctx.textAlign = 'left';
    const on = (v) => (v ? 'вкл ' : 'выкл');
    const lines = [
      'C койот ' + on(opt.coyote) + '   B буфер ' + on(opt.buffer),
      'V высота ' + on(opt.variable) + '  X оси вместе ' + on(!opt.axes),
      'на земле: ' + (grounded ? 'да' : 'нет') + '  с ухода: ' + (grounded ? '0.00' : Math.min(sinceGround, 9.99).toFixed(2)) + ' с',
    ];
    ctx.fillStyle = 'rgba(16,19,26,0.85)';
    ctx.fillRect(20, 20, 210, 50);
    ctx.fillStyle = '#e2e8f0';
    lines.forEach((l, i) => ctx.fillText(l, 26, 34 + i * 14));
  },
});
`,
  size: [480, 272],
});

// ---------- Задачи ----------

export const jumpFormulas = exercise({
  id: 'game-jump-formulas',
  title: 'Прыжок: из высоты и времени — в g и v0',
  level: 'J',
  env: 'game',
  starter: `
// Дизайнер говорит не «g = 914», а «прыгаем на 56 px за 0.35 с до верхней точки». Переведи.
// Ось y вниз, но здесь все числа — положительные величины: v0 — начальная скорость ВВЕРХ (px/с), g — ускорение вниз (px/с²).
//   подъём на высоту h за время t до остановки в верхней точке:   h = v0·t / 2   и   v0 = g·t
//   отсюда:  v0 = 2h / t   и   g = 2h / t²
function jumpParams(h, t) {
  return { g: 0, v0: 0 };
}

// Обратная задача: из v0 и g — высота, время подъёма и время всего полёта (вверх и обратно на ту же высоту).
//   высота = v0² / (2g)    время подъёма = v0 / g    полёт = 2 · подъём
function jumpStats(v0, g) {
  return { height: 0, riseTime: 0, airTime: 0 };
}

// Какая скорость нужна, чтобы при данной g подпрыгнуть на высоту h?   v0 = sqrt(2·g·h)
function speedForHeight(h, g) {
  return 0;
}
`,
  solution: `
function jumpParams(h, t) {
  return { g: (2 * h) / (t * t), v0: (2 * h) / t };
}

function jumpStats(v0, g) {
  const riseTime = v0 / g;
  return { height: (v0 * v0) / (2 * g), riseTime, airTime: 2 * riseTime };
}

function speedForHeight(h, g) {
  return Math.sqrt(2 * g * h);
}
`,
  tests: `
it('96 px за 0.4 с → g = 1200, v0 = 480', () => {
  const p = jumpParams(96, 0.4);
  expect(p.g).toBeCloseTo(1200, 6);
  expect(p.v0).toBeCloseTo(480, 6);
});
it('56 px за 0.35 с → g ≈ 914.29, v0 = 320', () => {
  const p = jumpParams(56, 0.35);
  expect(p.g).toBeCloseTo(914.2857, 3);
  expect(p.v0).toBeCloseTo(320, 6);
});
it('вдвое дольше при той же высоте: g в 4 раза меньше, v0 вдвое меньше', () => {
  const a = jumpParams(80, 0.3), b = jumpParams(80, 0.6);
  expect(b.g).toBeCloseTo(a.g / 4, 6);
  expect(b.v0).toBeCloseTo(a.v0 / 2, 6);
});
it('jumpStats: v0 = 480, g = 1200 → высота 96, подъём 0.4 с, полёт 0.8 с', () => {
  const s = jumpStats(480, 1200);
  expect(s.height).toBeCloseTo(96, 6);
  expect(s.riseTime).toBeCloseTo(0.4, 9);
  expect(s.airTime).toBeCloseTo(0.8, 9);
});
it('jumpStats(jumpParams(h, t)) возвращает исходные h и t', () => {
  const p = jumpParams(120, 0.5);
  const s = jumpStats(p.v0, p.g);
  expect(s.height).toBeCloseTo(120, 6);
  expect(s.riseTime).toBeCloseTo(0.5, 9);
});
it('speedForHeight: g = 1200, h = 96 → 480; и она согласована с jumpStats', () => {
  expect(speedForHeight(96, 1200)).toBeCloseTo(480, 6);
  expect(jumpStats(speedForHeight(50, 900), 900).height).toBeCloseTo(50, 6);
});
it('высота растёт как квадрат скорости: v0 вдвое больше → высота вчетверо', () => {
  expect(jumpStats(200, 1000).height * 4).toBeCloseTo(jumpStats(400, 1000).height, 6);
});
`,
  demo: `
// Три «прыгуна» с разными (высота, время подъёма). Твоя jumpParams даёт им g и v0. Каждый прыгает снова и снова, шаг 1/60 с;
// белая черта — высота, которую заказали. Если формулы верны, верхушка каждой дуги касается своей черты.
const FLOOR = 235;
const jumpers = [
  { x: 60, h: 48, t: 0.3, color: '#22c55e' },
  { x: 220, h: 96, t: 0.4, color: '#38bdf8' },
  { x: 380, h: 96, t: 0.7, color: '#f97316' },
].map((j) => ({ ...j, ...jumpParams(j.h, j.t), y: FLOOR, vy: 0, top: FLOOR, trail: [] }));
runGame({
  update(dt) {
    for (const j of jumpers) {
      if (j.y >= FLOOR && j.vy >= 0) { j.y = FLOOR; j.vy = -j.v0; j.top = FLOOR; }
      j.vy += j.g * dt;
      j.y = Math.min(j.y + j.vy * dt, FLOOR);
      j.top = Math.min(j.top, j.y);
      j.trail.push(j.y);
      if (j.trail.length > 50) j.trail.shift();
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, FLOOR + 10, width, 4);
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    for (const j of jumpers) {
      ctx.strokeStyle = '#f8fafc';
      ctx.beginPath(); ctx.moveTo(j.x - 40, FLOOR - j.h); ctx.lineTo(j.x + 40, FLOOR - j.h); ctx.stroke();
      ctx.fillStyle = j.color;
      j.trail.forEach((y, i) => { ctx.globalAlpha = i / 60; ctx.fillRect(j.x - 3 - (j.trail.length - i) * 0.8, y - 3, 6, 6); });
      ctx.globalAlpha = 1;
      ctx.beginPath(); ctx.arc(j.x, j.y, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText('h = ' + j.h + ', t = ' + j.t, j.x, 24);
      ctx.fillText('g = ' + j.g.toFixed(0) + ', v0 = ' + j.v0.toFixed(0), j.x, 40);
      ctx.fillText('достиг ' + (FLOOR - j.top).toFixed(0) + ' px', j.x, 56);
    }
  },
});
`,
  hints: [
    'Из `h = v0·t / 2` получаем `v0 = 2h / t`. Из `v0 = g·t` получаем `g = v0 / t` — подставь `v0`.',
    'Проверка на числах: `h = 96`, `t = 0.4` → `v0 = 192 / 0.4 = 480`, `g = 480 / 0.4 = 1200`. Обратно: `480² / (2·1200) = 96`.',
    'Не забудь возвести время в квадрат: `g = 2h / (t * t)`, а не `2h / t * t`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что дано и что нужно', text: 'Игроку важно «насколько высоко и как долго», а не «g». Поэтому дизайнер задаёт высоту `h` и время подъёма `t`, а мы выводим из них `g` и `v0`. Любые правки высоты потом не ломают остальное.' },
      { title: 'Вывод на числах', text: 'Скорость в подъёме падает равномерно от `v0` до 0 за время `t`: `v0 = g·t`. Средняя скорость подъёма — `v0 / 2`, значит высота `h = (v0 / 2)·t`. Для `h = 96`, `t = 0,4`: `v0 = 2·96 / 0,4 = 480`, потом `g = 480 / 0,4 = 1200`.', code: `return { g: (2 * h) / (t * t), v0: (2 * h) / t };` },
      { title: 'Обратная задача', text: 'Те же формулы, прочитанные в обратную сторону: время подъёма `v0 / g`, высота `v0² / (2g)`, весь полёт — вдвое дольше подъёма (падение симметрично подъёму).', code: `const riseTime = v0 / g;\nreturn { height: (v0 * v0) / (2 * g), riseTime, airTime: 2 * riseTime };` },
      { title: 'Скорость под высоту', text: 'Если `g` задана (одна для всего мира), а нужна высота `h`, то `v0 = sqrt(2·g·h)`: подкоренное выражение — это та же `v0² = 2·g·h`.' },
    ],
    mistakes: [
      'Путать `t` — время подъёма до верхней точки — со временем всего прыжка: весь полёт вдвое дольше.',
      'Считать высоту `v0·t`, забыв, что скорость во время подъёма падает: тело проходит не `v0·t`, а вдвое меньше.',
      'Подбирать `g` и `v0` «на глаз» двумя числами: поменял одну — высота поехала. Лучше хранить высоту и время.',
    ],
  },
});

export const tileTask = exercise({
  id: 'game-tile-move',
  title: '🔧 Движение с коллизией по тайлам: сначала X, потом Y',
  level: 'S',
  env: 'game',
  starter: `
// map — массив строк: '#' — стена, '.' — пусто. tile — размер клетки в пикселях. За краями карты — стена.
// body = { x, y, w, h } — коробка игрока (x, y — её ЛЕВЫЙ ВЕРХНИЙ угол, ось y вниз).
// Надо сдвинуть коробку на (dx, dy) и не пустить её в стены. |dx| и |dy| не больше одной клетки (про большие — следующая задача).
//
// Алгоритм (оси — по очереди!):
//   1. x += dx. Если dx > 0 — смотри клетки в СТОЛБЦЕ правого края коробки (по всем строкам, которые коробка перекрывает);
//      если там стена — ставь коробку вплотную слева от неё (hitX = true). Если dx < 0 — то же слева.
//   2. y += dy, уже с НОВЫМ x. То же по строкам: вплотную под потолком или на полу (hitY = true).
//      onGround = true, только если двигались вниз (dy > 0) и упёрлись в стену.
// Клетка, которой коробка лишь касается краем, не считается: перекрытие — это строго «больше».
// Верни НОВЫЙ объект { x, y, hitX, hitY, onGround }, исходный body не менять.
function solid(map, tx, ty) {
  if (ty < 0 || ty >= map.length || tx < 0 || tx >= map[0].length) return true;
  return map[ty][tx] === '#';
}

function moveAndCollide(body, map, tile, dx, dy) {
  return { x: body.x + dx, y: body.y + dy, hitX: false, hitY: false, onGround: false };
}
`,
  solution: `
function solid(map, tx, ty) {
  if (ty < 0 || ty >= map.length || tx < 0 || tx >= map[0].length) return true;
  return map[ty][tx] === '#';
}

function moveAndCollide(body, map, tile, dx, dy) {
  let x = body.x + dx;
  let y = body.y;
  const { w, h } = body;
  let hitX = false, hitY = false, onGround = false;

  if (dx !== 0) {
    const top = Math.floor(y / tile), bottom = Math.ceil((y + h) / tile) - 1;
    const col = dx > 0 ? Math.ceil((x + w) / tile) - 1 : Math.floor(x / tile);
    for (let r = top; r <= bottom; r++) {
      if (solid(map, col, r)) {
        x = dx > 0 ? col * tile - w : (col + 1) * tile;
        hitX = true;
        break;
      }
    }
  }

  y += dy;
  if (dy !== 0) {
    const left = Math.floor(x / tile), right = Math.ceil((x + w) / tile) - 1;
    const row = dy > 0 ? Math.ceil((y + h) / tile) - 1 : Math.floor(y / tile);
    for (let c = left; c <= right; c++) {
      if (solid(map, c, row)) {
        y = dy > 0 ? row * tile - h : (row + 1) * tile;
        hitY = true;
        onGround = dy > 0;
        break;
      }
    }
  }
  return { x, y, hitX, hitY, onGround };
}
`,
  tests: `
const T = 16;
const map = [
  '..........',
  '..........',
  '.....#....',
  '.....#....',
  '#######..#',
];
const body = (x, y) => ({ x, y, w: 12, h: 14 });

it('в пустоте тело просто сдвигается, ничего не задето', () => {
  const r = moveAndCollide(body(20, 20), map, T, 5, 3);
  expect(r).toEqual({ x: 25, y: 23, hitX: false, hitY: false, onGround: false });
});
it('падение на пол: встаёт ровно на пол (низ коробки = 64) и onGround', () => {
  const r = moveAndCollide(body(20, 48), map, T, 0, 5);
  expect(r.y).toBe(50);
  expect(r.hitY).toBe(true);
  expect(r.onGround).toBe(true);
});
it('стоит на полу и давит вниз на 1 px: остаётся на месте, onGround = true', () => {
  const r = moveAndCollide(body(20, 50), map, T, 0, 1);
  expect(r.y).toBe(50);
  expect(r.onGround).toBe(true);
});
it('без движения вниз onGround = false (стоит, но dy = 0)', () => {
  expect(moveAndCollide(body(20, 50), map, T, 0, 0).onGround).toBe(false);
  expect(moveAndCollide(body(20, 50), map, T, 0, -3)).toMatchObject({ y: 47, onGround: false });
});
it('стена справа: встаёт вплотную (правый край = 80), hitX', () => {
  const r = moveAndCollide(body(60, 40), map, T, 10, 0);
  expect(r.x).toBe(68);
  expect(r.hitX).toBe(true);
  expect(r.hitY).toBe(false);
});
it('стена слева: встаёт вплотную (левый край = 96)', () => {
  const r = moveAndCollide(body(100, 40), map, T, -10, 0);
  expect(r.x).toBe(96);
  expect(r.hitX).toBe(true);
});
it('потолок (за верхним краем карты — стена): упирается в y = 0, onGround = false', () => {
  const r = moveAndCollide(body(20, 3), map, T, 0, -5);
  expect(r.y).toBe(0);
  expect(r.hitY).toBe(true);
  expect(r.onGround).toBe(false);
});
it('потолок посреди карты (висящий блок): голова упирается в низ блока', () => {
  const hanging = ['....', '.##.', '....', '....', '####'];
  const r = moveAndCollide(body(16, 40), hanging, T, 0, -10);
  expect(r.y).toBe(32);
  expect(r.hitY).toBe(true);
  expect(r.onGround).toBe(false);
});
it('левый край карты — тоже стена', () => {
  const r = moveAndCollide(body(2, 20), map, T, -5, 0);
  expect(r.x).toBe(0);
  expect(r.hitX).toBe(true);
});
it('скольжение по стене: x упёрся, y продолжает двигаться', () => {
  const r = moveAndCollide(body(68, 40), map, T, 10, 5);
  expect(r.x).toBe(68);
  expect(r.y).toBe(45);
  expect(r.hitX).toBe(true);
  expect(r.hitY).toBe(false);
});
it('скольжение по полу: x движется, y держится на полу', () => {
  const r = moveAndCollide(body(20, 50), map, T, 7, 1);
  expect(r.x).toBe(27);
  expect(r.y).toBe(50);
  expect(r.onGround).toBe(true);
});
it('угол: сначала X упирается в стену, потом Y — в пол', () => {
  const r = moveAndCollide(body(60, 48), map, T, 10, 5);
  expect(r).toMatchObject({ x: 68, y: 50, hitX: true, hitY: true, onGround: true });
});
it('край пола: одним краем на плите — стоит; над дырой (клетки 7 и 8) — падает', () => {
  expect(moveAndCollide(body(104, 50), map, T, 0, 5).onGround).toBe(true);
  const r = moveAndCollide(body(116, 50), map, T, 0, 5);
  expect(r.y).toBe(55);
  expect(r.onGround).toBe(false);
});
it('касание краем — не пересечение: вплотную у стены можно идти вдоль и падать', () => {
  const r = moveAndCollide(body(68, 40), map, T, 0, 2);
  expect(r.hitX).toBe(false);
  expect(r.y).toBe(42);
});
it('исходное тело не меняется', () => {
  const b = body(60, 48);
  moveAndCollide(b, map, T, 10, 5);
  expect(b).toEqual({ x: 60, y: 48, w: 12, h: 14 });
});
`,
  demo: `
// Платформер на твоей moveAndCollide: ← → (или A D) — идти, Пробел / ↑ — прыжок (только с земли).
// Числа прыжка (320 и 914) выводятся из «56 px за 0.35 с» — это разбирается в разделе про прыжок.
const T = 16;
const map = ${LEVEL_JS};
const me = { x: 40, y: 242, w: 12, h: 14, vy: 0, ground: false };
runGame({
  update(dt) {
    const dir = (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0);
    if ((keys.has('Space') || keys.has('ArrowUp')) && me.ground) me.vy = -320;
    me.vy = Math.min(me.vy + 914 * dt, 600);
    const r = moveAndCollide(me, map, T, dir * 140 * dt, me.vy * dt);
    me.x = r.x; me.y = r.y; me.ground = r.onGround;
    if (r.hitY) me.vy = 0;
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#475569';
    for (let ty = 0; ty < map.length; ty++)
      for (let tx = 0; tx < map[0].length; tx++)
        if (map[ty][tx] === '#') ctx.fillRect(tx * T, ty * T, T, T);
    ctx.fillStyle = me.ground ? '#22c55e' : '#f97316';
    ctx.fillRect(Math.round(me.x), Math.round(me.y), me.w, me.h);
    ctx.font = '12px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText('на земле: ' + (me.ground ? 'да' : 'нет'), 24, 34);
  },
});
`,
  hints: [
    'Двигай и проверяй одну ось, потом другую: сначала `x += dx` и проверка стен справа/слева, затем `y += dy` и проверка пола/потолка с уже новым `x`.',
    'Какие клетки смотреть при `dx > 0`: столбец `Math.ceil((x + w) / tile) - 1` (куда попал правый край), строки — от `Math.floor(y / tile)` до `Math.ceil((y + h) / tile) - 1`. Касание краем (`x + w` ровно на границе клеток) в столбец не попадает.',
    'Вплотную к стене справа: `x = col * tile - w`; слева: `x = (col + 1) * tile`; на пол: `y = row * tile - h`; под потолок: `y = (row + 1) * tile`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем две оси по очереди', text: 'Если проверять сразу шаг по диагонали, то при упоре во что-то отменяется всё движение: игрок «прилипает» к стене (в песочнице урока это клавиша X). Поэтому двигаем по X, исправляем по стенам; потом двигаем по Y, исправляем по полу и потолку. Упёрся в стену — по Y идёт дальше, значит скользит.' },
      { title: 'Какие клетки смотреть', text: 'Движение вправо: правый край `x + w` попал в столбец `ceil((x + w)/tile) − 1`. Коробка высотой 14 может стоять на стыке двух строк, поэтому проверяем все строки от `floor(y/tile)` до `ceil((y + h)/tile) − 1`. Например `y = 40`, `h = 14`: строки от 2 до `ceil(54/16) − 1 = 3`.', code: `const top = Math.floor(y / tile), bottom = Math.ceil((y + h) / tile) - 1;\nconst col = dx > 0 ? Math.ceil((x + w) / tile) - 1 : Math.floor(x / tile);` },
      { title: 'Куда ставить при ударе', text: 'При ударе о стену справа колонки `col` ставим правый край ровно на её левую границу: `x = col·tile − w` (например `5·16 − 12 = 68`). Слева — на правую границу: `(col + 1)·tile`. Точно так же по Y: пол — `row·tile − h`, потолок — `(row + 1)·tile`.' },
      { title: 'Признак «на земле»', text: '`onGround` — это «упёрся в пол при движении вниз». Поэтому гравитацию применяют и стоя: каждый кадр `dy = vy·dt > 0` слегка вдавливает игрока в пол, коллизия возвращает его обратно и сообщает `onGround = true`. Без этого «стоит» нечем отличить от «завис в воздухе».' },
      { title: 'Что проверяют тесты', text: 'Свободное движение, пол, потолок, обе стены, края карты, скольжение вдоль стены и пола, угол (оба удара в одном вызове), край плиты и дыру, касание краем и то, что `body` не мутирован.' },
    ],
    mistakes: [
      'Проверять только одну точку (центр или угол) коробки: игрок «висит» краем над пустотой или проходит сквозь выступ.',
      'Двигать X и Y одновременно и отменять всё при пересечении: игрок прилипает к стенам и не может скользить.',
      'Считать касание краем пересечением: тогда игрок застревает у стены и не может идти вдоль неё или падать вдоль.',
      'Ставить `y` на пол не точно (`row * tile - h`), а «чуть выше»: между игроком и полом остаётся щель, она растёт при каждом прыжке.',
    ],
  },
});

export const tunnelBug = exercise({
  id: 'game-tunnel-bug',
  title: 'Игрок проваливается сквозь пол',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
// fall(body, map, tile, dy) — падение коробки body = { x, y, w, h } на dy ≥ 0 пикселей. Верни { y, onGround }.
// Баг: пока dy меньше клетки, всё работает, но после лага (большой dt → большой dy) или на высокой скорости
// игрок оказывается под полом. Тонкий пол в одну клетку не удерживает: игрок перепрыгивает его за один шаг.
// Найди причину и исправь так, чтобы коробка останавливалась на ПЕРВОМ полу на пути.
function solid(map, tx, ty) {
  if (ty < 0 || ty >= map.length || tx < 0 || tx >= map[0].length) return true;
  return map[ty][tx] === '#';
}

function fall(body, map, tile, dy) {
  const y = body.y + dy;
  const row = Math.ceil((y + body.h) / tile) - 1;                       // строка, в которую попал НИЗ коробки
  const left = Math.floor(body.x / tile), right = Math.ceil((body.x + body.w) / tile) - 1;
  for (let c = left; c <= right; c++) {
    if (solid(map, c, row)) return { y: row * tile - body.h, onGround: true };
  }
  return { y, onGround: false };
}
`,
  solution: `
function solid(map, tx, ty) {
  if (ty < 0 || ty >= map.length || tx < 0 || tx >= map[0].length) return true;
  return map[ty][tx] === '#';
}

function fall(body, map, tile, dy) {
  const y = body.y + dy;
  const firstRow = Math.ceil((body.y + body.h) / tile) - 1;
  const lastRow = Math.ceil((y + body.h) / tile) - 1;
  const left = Math.floor(body.x / tile), right = Math.ceil((body.x + body.w) / tile) - 1;
  for (let row = firstRow; row <= lastRow; row++) {
    for (let c = left; c <= right; c++) {
      if (solid(map, c, row)) return { y: row * tile - body.h, onGround: true };
    }
  }
  return { y, onGround: false };
}
`,
  tests: `
const T = 16;
const map = [
  '..........',
  '..........',
  '..........',
  '..........',
  '###..#####',
  '..........',
  '..........',
  '..........',
  '##########',
];
const body = (x, y) => ({ x, y, w: 12, h: 14 });

it('маленький шаг: падает, пол не задет', () => {
  expect(fall(body(20, 20), map, T, 5)).toEqual({ y: 25, onGround: false });
});
it('маленький шаг до пола: встаёт на пол (низ = 64)', () => {
  expect(fall(body(20, 48), map, T, 5)).toEqual({ y: 50, onGround: true });
});
it('большой шаг: перескочил бы тонкий пол за один шаг — а встаёт на него', () => {
  expect(fall(body(20, 0), map, T, 100)).toEqual({ y: 50, onGround: true });
});
it('очень большой шаг (больше всей карты): всё равно первый пол', () => {
  expect(fall(body(20, 0), map, T, 1000)).toEqual({ y: 50, onGround: true });
});
it('над дырой (клетки 3 и 4): падает мимо тонкого пола и встаёт на нижний', () => {
  expect(fall(body(50, 0), map, T, 40)).toEqual({ y: 40, onGround: false });
  expect(fall(body(50, 0), map, T, 200)).toEqual({ y: 114, onGround: true });
});
it('коробка перекрывает и плиту, и дыру: плита держит', () => {
  expect(fall(body(30, 0), map, T, 100)).toEqual({ y: 50, onGround: true });
  expect(fall(body(40, 0), map, T, 100)).toEqual({ y: 50, onGround: true });
});
it('без движения ничего не меняется; на полу шаг на 1 px вниз даёт onGround', () => {
  expect(fall(body(20, 50), map, T, 0)).toEqual({ y: 50, onGround: false });
  expect(fall(body(50, 40), map, T, 0)).toEqual({ y: 40, onGround: false });
  expect(fall(body(20, 50), map, T, 1)).toEqual({ y: 50, onGround: true });
});
`,
  demo: `
// Игрок падает на тонкий пол в одну клетку с разной скоростью падения. Скорость за шаг: 3, 10, 40 и 120 px при клетке 16.
// Если fall исправлена, все четыре встанут на пол; иначе быстрые пролетают насквозь и падают в бездну.
const T = 16;
const map = Array.from({ length: 17 }, (_, r) => (r === 15 ? '#' : '.').repeat(30));
const speeds = [3, 10, 40, 120];
const guys = speeds.map((s, i) => ({ s, x: 60 + i * 110, y: 0, ok: false, lost: false }));
let age = 0;
runGame({
  update() {
    age++;
    if (age > 200) { age = 0; guys.forEach((g) => { g.y = 0; g.ok = false; g.lost = false; }); }
    for (const g of guys) {
      if (g.ok || g.lost) continue;
      const r = fall({ x: g.x, y: g.y, w: 12, h: 14 }, map, T, g.s);
      g.y = r.y;
      if (r.onGround) { if (r.y === 15 * T - 14) g.ok = true; else g.lost = true; }
      if (g.y > height) g.lost = true;
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, 15 * T, width, T);
    ctx.font = '12px monospace';
    ctx.textAlign = 'center';
    for (const g of guys) {
      ctx.fillStyle = g.ok ? '#22c55e' : '#ef4444';
      ctx.fillRect(g.x, g.y, 12, 14);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillText(g.s + ' px/шаг', g.x + 6, 20);
      ctx.fillText(g.ok ? 'стоит' : g.lost ? 'провалился' : 'падает', g.x + 6, 36);
    }
  },
});
`,
  hints: [
    'Подставь числа: тело на `y = 0`, `dy = 100`, клетка 16. Низ тела после шага — 114, это строка 7. А пол лежит в строке 4. Какие строки находятся между 0 и 7?',
    'Коллизия проверяет только ту строку, куда попал КОНЕЦ шага. Надо проверить все строки от той, где низ тела стоял, до той, где окажется.',
    'Идти по строкам нужно сверху вниз и остановиться на первой же стене: именно в неё тело упирается раньше всего.',
  ],
  walkthrough: {
    steps: [
      { title: 'Воспроизведи', text: 'Тело на `y = 0`, пол в строке 4 (`y = 64`), шаг 100 px. Низ тела после шага — 114, строка 7: она пустая, пол «не замечен». Тело оказывается ниже пола. На шаге в 5 px такого нет — поэтому баг прячется, пока не случится лаг или высокая скорость.' },
      { title: 'Почему так', text: 'Проверка смотрит одну точку — «куда я прыгнул», а не «через что пролетел». Пока шаг меньше клетки, пол невозможно перепрыгнуть. Шаг больше клетки (лаг, пуля, быстрое падение) — и тонкая стена остаётся в пролёте.' },
      { title: 'Исправление', text: 'Идём по всем строкам, которые низ тела пересёк за шаг: от строки, где он был, до строки, где он будет. На первой же стене останавливаемся и ставим тело на её верх.', code: `for (let row = firstRow; row <= lastRow; row++) {\n  for (let c = left; c <= right; c++) {\n    if (solid(map, c, row)) return { y: row * tile - body.h, onGround: true };\n  }\n}` },
      { title: 'Как ещё', text: 'Другие лекарства: ограничить скорость падения (`min(vy, tile / dt - ε)` — тогда шаг всегда меньше клетки, как `MAXFALL` в песочнице), разбить большой шаг на несколько мелких (подшаги), для очень быстрых объектов (пули) — трассировка луча по клеткам. Фиксированный шаг из урока 43/01 защищает от лагов, но не от высокой скорости.' },
    ],
    mistakes: [
      'Лечить увеличением толщины пола: на скорости 120 px за шаг не помогут и пять клеток; ограничьте шаг или идите по клеткам.',
      'Проверять в цикле строки, начиная с клетки назад (`firstRow - 1`): игрок «упирается» в пол, который уже прошёл.',
      'Не останавливаться на первой стене: тело ставится на самый нижний из встреченных полов, а не на первый.',
    ],
  },
});

export const coyoteTask = exercise({
  id: 'game-coyote-time',
  title: '🔧 Койот-тайм: прыжок «в последний момент»',
  level: 'M',
  env: 'game',
  starter: `
// Койот-тайм: игрок только что сошёл с края и ещё window секунд может прыгнуть, как будто стоит на земле.
// createCoyote(window) возвращает объект с тремя методами:
//   update(onGround, dt) — вызывается раз за шаг игры: стоит ли игрок на земле и сколько секунд прошло
//   canJump()            — можно ли прыгнуть прямо сейчас: на земле или с момента ухода прошло НЕ БОЛЬШЕ window секунд
//   jump()               — игрок прыгнул: до следующего приземления canJump() = false (двойной прыжок в окне нельзя)
// Состояние хранится внутри (замыкание), у двух объектов оно независимо. До первого update(true) прыгнуть нельзя.
function createCoyote(window) {
  return {
    update(onGround, dt) {},
    canJump() { return false; },
    jump() {},
  };
}
`,
  solution: `
function createCoyote(window) {
  let since = Infinity, used = false;
  return {
    update(onGround, dt) {
      if (onGround) { since = 0; used = false; } else since += dt;
    },
    canJump() { return !used && since <= window; },
    jump() { used = true; },
  };
}
`,
  tests: `
const dt = 1 / 16; // 0.0625 — точная двоичная дробь, окно 0.125 = ровно два шага
it('свежий объект: ещё не стоял на земле — прыгнуть нельзя', () => {
  expect(createCoyote(0.125).canJump()).toBe(false);
});
it('на земле прыгнуть можно', () => {
  const c = createCoyote(0.125);
  c.update(true, dt);
  expect(c.canJump()).toBe(true);
});
it('сошёл с края: ещё можно в пределах окна (включая ровно window), потом нельзя', () => {
  const c = createCoyote(0.125);
  c.update(true, dt);
  c.update(false, dt);
  expect(c.canJump()).toBe(true);
  c.update(false, dt);
  expect(c.canJump()).toBe(true);
  c.update(false, dt);
  expect(c.canJump()).toBe(false);
});
it('приземлился снова — окно начинается заново', () => {
  const c = createCoyote(0.125);
  c.update(true, dt);
  for (let i = 0; i < 5; i++) c.update(false, dt);
  expect(c.canJump()).toBe(false);
  c.update(true, dt);
  c.update(false, dt);
  expect(c.canJump()).toBe(true);
});
it('jump() тратит прыжок: в окне и на земле до следующего update(true) нельзя', () => {
  const c = createCoyote(0.125);
  c.update(true, dt);
  c.jump();
  expect(c.canJump()).toBe(false);
  c.update(false, dt);
  expect(c.canJump()).toBe(false);
  c.update(true, dt);
  expect(c.canJump()).toBe(true);
});
it('окно 0: прыгнуть можно только на земле', () => {
  const c = createCoyote(0);
  c.update(true, dt);
  expect(c.canJump()).toBe(true);
  c.update(false, dt);
  expect(c.canJump()).toBe(false);
});
it('canJump ничего не меняет: повторные вызовы дают один ответ', () => {
  const c = createCoyote(0.125);
  c.update(true, dt);
  c.update(false, dt);
  expect([c.canJump(), c.canJump(), c.canJump()]).toEqual([true, true, true]);
});
it('два объекта независимы', () => {
  const a = createCoyote(0.125), b = createCoyote(0.125);
  a.update(true, dt);
  expect(b.canJump()).toBe(false);
});
`,
  demo: `
// Человечек идёт к краю и сходит с него (край на x = 200). Нажми Пробел или щёлкни по холсту — прыжок, если твоя
// createCoyote разрешает. Окно — 0.15 с, оно показано полоской над головой; зелёный — «прыгнуть можно».
const WINDOW = 0.15;
const GROUND = 200;
const c = createCoyote(WINDOW);
let guy, since, msg;
function start() { guy = { x: 40, y: GROUND, vy: 0 }; since = 0; msg = 'иди к краю — и прыгай уже после схода'; c.update(true, 0); }
start();
function tryJump() {
  if (c.canJump()) { c.jump(); guy.vy = -330; msg = 'прыжок разрешён (с ухода ' + since.toFixed(2) + ' с)'; }
  else msg = 'нельзя: окно закрыто (прошло ' + since.toFixed(2) + ' с)';
}
addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) tryJump(); });
addEventListener('mousedown', tryJump);
runGame({
  update(dt) {
    guy.x += 90 * dt;
    const onGround = guy.x < 200 && guy.y >= GROUND && guy.vy >= 0;
    if (!onGround) { guy.vy += 900 * dt; guy.y += guy.vy * dt; since += dt; }
    if (guy.x < 200 && guy.y > GROUND) { guy.y = GROUND; guy.vy = 0; }
    if (onGround) since = 0;
    c.update(onGround, dt);
    if (guy.y > height + 40 || guy.x > width) start();
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, GROUND + 14, 200, 40);
    ctx.fillStyle = c.canJump() ? '#22c55e' : '#f97316';
    ctx.fillRect(guy.x - 6, guy.y, 12, 14);
    const k = Math.max(0, 1 - since / WINDOW);
    if (since > 0) { ctx.fillStyle = '#38bdf8'; ctx.fillRect(guy.x - 15, guy.y - 12, 30 * k, 4); }
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(msg, 20, 30);
  },
});
`,
  hints: [
    'Хватит двух переменных: «сколько секунд назад стоял на земле» и «уже прыгнул с этой земли».',
    'На земле `since = 0` и `used = false`; в воздухе `since += dt`. Свежий объект: `since = Infinity`.',
    '`canJump()` — это `!used && since <= window`. `jump()` только ставит `used = true`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Человек нажимает кнопку не в тот кадр, когда ноги ещё на плите, а на 2–6 кадров позже: реакция и задержка экрана. Без поблажки игра отвечает «нельзя прыгнуть» тогда, когда игроку кажется, что он нажал вовремя. 0,1 с — 6 кадров при 60 Гц — почти незаметны глазу, но прыжки «получаются».' },
      { title: 'Что хранить', text: 'Время с момента схода `since`. На земле оно ноль, в воздухе растёт на `dt`. Пока `since ≤ window`, прыгнуть можно. Начальное значение — бесконечность: только что созданный объект «на земле не стоял».', code: `if (onGround) { since = 0; used = false; } else since += dt;` },
      { title: 'Защита от двойного прыжка', text: 'Игрок прыгнул, а окно ещё открыто (он только что ушёл с земли, например в то же мгновение). Без флага `used` вторым нажатием он прыгнет ещё раз. `jump()` ставит `used = true`, и новый прыжок разрешает только приземление.' },
      { title: 'Где вызывать', text: 'Раз за шаг: `update(onGround, dt)` до проверки прыжка, потом `if (pressed && c.canJump()) { c.jump(); vy = -v0; }`. Источник `onGround` — результат коллизий, как в задаче про тайлы.' },
    ],
    mistakes: [
      'Хранить «окно» одним флагом и сбрасывать его через `setTimeout`: таймер не знает про паузу, замедление и фиксированный шаг; считай время в `update` по `dt`.',
      'Забыть защиту `used`: в окне получится двойной прыжок.',
      'Сравнивать `since < window` и начинать с `since = 0` в воздухе: в кадр, когда игрок сошёл, прыжок «теряется» на шаг.',
    ],
  },
});

export const bufferTask = exercise({
  id: 'game-jump-buffer',
  title: '🔧 Буфер прыжка: нажал чуть раньше — прыгнул сразу после приземления',
  level: 'M',
  env: 'game',
  starter: `
// Буфер ввода: нажатие в воздухе не пропадает, а ждёт window секунд приземления.
// createJumpBuffer(window) возвращает объект:
//   press()      — игрок нажал кнопку: помним об этом window секунд
//   update(dt)   — вызывается раз за шаг: время идёт, память «выцветает»
//   consume()    — «есть ли непотраченное нажатие?»: если да, вернуть true И забыть его; иначе false
// Повторное нажатие НЕ складывается, а обновляет окно (последнее нажатие — самое важное).
// Нажатие считается живым, пока осталось больше нуля секунд: ровно window секунд спустя оно уже протухло.
function createJumpBuffer(window) {
  return {
    press() {},
    update(dt) {},
    consume() { return false; },
  };
}
`,
  solution: `
function createJumpBuffer(window) {
  let left = 0;
  return {
    press() { left = window; },
    update(dt) { left = Math.max(0, left - dt); },
    consume() {
      if (left > 0) { left = 0; return true; }
      return false;
    },
  };
}
`,
  tests: `
const dt = 1 / 16; // окно 0.125 = два шага
it('без нажатия consume() = false', () => {
  expect(createJumpBuffer(0.125).consume()).toBe(false);
});
it('нажал и сразу consume(): true, второй раз — false (нажатие потрачено)', () => {
  const b = createJumpBuffer(0.125);
  b.press();
  expect(b.consume()).toBe(true);
  expect(b.consume()).toBe(false);
});
it('нажатие живёт меньше window и протухает ровно к его концу', () => {
  const b = createJumpBuffer(0.125);
  b.press();
  b.update(dt);
  expect(b.consume()).toBe(true);
  b.press();
  b.update(dt);
  b.update(dt);
  expect(b.consume()).toBe(false);
});
it('consume() не вызывали — нажатие просто протухает и не «просыпается» позже', () => {
  const b = createJumpBuffer(0.125);
  b.press();
  for (let i = 0; i < 4; i++) b.update(dt);
  expect(b.consume()).toBe(false);
  b.update(dt);
  expect(b.consume()).toBe(false);
});
it('повторное нажатие обновляет окно, а не складывает и не игнорируется', () => {
  const b = createJumpBuffer(0.125);
  b.press();
  b.update(dt);
  b.press();
  b.update(dt);
  expect(b.consume()).toBe(true);
  const c = createJumpBuffer(0.125);
  c.press();
  c.update(dt);
  c.press();
  c.update(dt);
  c.update(dt);
  expect(c.consume()).toBe(false);
});
it('окно 0: буфера нет, нажатие не запоминается', () => {
  const b = createJumpBuffer(0);
  b.press();
  expect(b.consume()).toBe(false);
});
it('два буфера независимы', () => {
  const a = createJumpBuffer(0.125), b = createJumpBuffer(0.125);
  a.press();
  expect(b.consume()).toBe(false);
  expect(a.consume()).toBe(true);
});
`,
  demo: `
// Человечек падает на землю снова и снова. Пока падает — нажми Пробел (или щёлкни по холсту): если твой буфер
// «помнит» нажатие в момент касания, он сразу подпрыгнет. Окно — 0.15 с. Раньше этого нажатие протухает.
const WINDOW = 0.15;
const FLOOR = 220;
const buf = createJumpBuffer(WINDOW);
let guy, pressedAt, msg, rest;
function drop() { guy = { y: 40, vy: 0 }; pressedAt = -9; rest = 0; msg = 'жми Пробел в падении — прямо перед землёй'; }
drop();
let clock = 0;
function press() { buf.press(); pressedAt = clock; }
addEventListener('keydown', (e) => { if (e.code === 'Space' && !e.repeat) press(); });
addEventListener('mousedown', press);
runGame({
  update(dt) {
    clock += dt;
    buf.update(dt);
    if (rest > 0) { rest -= dt; if (rest <= 0) drop(); return; }
    guy.vy += 900 * dt;
    guy.y += guy.vy * dt;
    if (guy.y >= FLOOR) {
      guy.y = FLOOR;
      if (buf.consume()) { guy.vy = -380; msg = 'нажатие помнили ' + (clock - pressedAt).toFixed(2) + ' с — прыжок!'; }
      else { guy.vy = 0; rest = 0.8; msg = pressedAt < 0 ? 'нажатия не было' : 'нажатие протухло: прошло ' + (clock - pressedAt).toFixed(2) + ' с'; }
    }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = '#475569';
    ctx.fillRect(0, FLOOR + 14, width, 40);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(width / 2 - 6, guy.y, 12, 14);
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(msg, 20, 30);
  },
});
`,
  hints: [
    'Одна переменная — сколько секунд нажатие ещё «живо». `press()` ставит её в `window`.',
    '`update(dt)` вычитает `dt`, но не опускает ниже нуля: `Math.max(0, left - dt)`.',
    '`consume()` — «прочитать и забыть»: если `left > 0`, обнули `left` и верни `true`.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем', text: 'Игрок видит землю и жмёт прыжок на 3–5 кадров раньше касания. Без буфера игра отвечает «не на земле» — нажатие потеряно, игроку кажется, что игра «съела» ввод. С буфером нажатие ждёт приземления 0,1–0,15 с и срабатывает.' },
      { title: 'Что хранить', text: 'Одно число — сколько секунд нажатие ещё живо. `press()` ставит его в `window`, `update(dt)` убавляет, пока не дойдёт до нуля.', code: `press() { left = window; }\nupdate(dt) { left = Math.max(0, left - dt); }` },
      { title: 'Потратить нажатие', text: '`consume()` отвечает «было ли нажатие?» и сразу его забывает: иначе один щелчок вызвал бы прыжок на каждом приземлении в окне. Так читается любой «одноразовый» сигнал.', code: `consume() {\n  if (left > 0) { left = 0; return true; }\n  return false;\n}` },
      { title: 'Где вызывать', text: 'В шаге игры: `buf.update(dt)`; `if (c.canJump() && buf.consume()) { c.jump(); vy = -v0; }`. Порядок важен: `consume` только когда прыгнуть можно, иначе нажатие потратится зря. Буфер и койот-тайм хорошо работают вместе.' },
    ],
    mistakes: [
      'Хранить нажатие флагом `jumpPressed = true` и сбрасывать его в конце кадра — тогда нажатие живёт один кадр, а не 6–9.',
      'Вызывать `consume()` до проверки «можно ли прыгнуть»: нажатие тратится, а прыжка нет.',
      'Складывать окна при повторных нажатиях (`left += window`): спам кнопкой растягивает буфер.',
    ],
  },
});

// ---------- Квизы и предсказание ----------

export const jumpPredict = predict({
  id: 'game-jump-predict',
  level: 'M',
  code: `
// Прыжок: высота 80 px за 0.4 с до верхней точки. Шаг игры — 1/60 с (v0 и g — из формул урока).
const h = 80, t = 0.4;
const v0 = (2 * h) / t;
const g = (2 * h) / (t * t);
console.log(Math.round(v0), Math.round(g));          // округляем: 160 / 0.16 в двоичных дробях не ровно 1000
console.log(Math.round((v0 * v0) / (2 * g)));
let y = 0, v = v0;
for (let i = 0; i < 24; i++) { v -= g * (1 / 60); y += v * (1 / 60); }
console.log(Math.round(y * 10) / 10);
`,
  expected: ['400 1000', '80', '76.7'],
});

export const axesQuiz = quiz({
  id: 'game-axes-quiz',
  level: 'M',
  question: 'Игрок бежит вправо вдоль стены и падает: его шаг — `dx = 2`, `dy = 5`. Движение по диагонали «целиком» упёрлось в стену. Почему при раздельной проверке осей игрок скользит, а при общей — «прилипает»?',
  options: [
    { text: 'Раздельно: по X упёрлись и отменили только X, по Y движение прошло. Общая проверка отменяет оба движения, и игрок висит на стене', correct: true, explain: 'Именно так: ось, не упёршаяся в стену, остаётся свободной. Это и есть скольжение; в песочнице урока — переключатель X.' },
    { text: 'Раздельная проверка работает быстрее, поэтому игрок успевает упасть', explain: 'Скорость тут ни при чём. Разница — в том, какие движения отменяются при упоре.' },
    { text: 'При общей проверке стена не считается стеной', explain: 'Считается, иначе игрок прошёл бы сквозь неё. Просто результат «заблокировано» отменяет движение целиком.' },
    { text: 'Раздельная проверка нужна только для тайлов, для других коллайдеров — нет', explain: 'Любая игра с «игрок скользит вдоль препятствия» делает то же: считает оси по очереди (или разлагает движение на нормаль и касательную).' },
  ],
});

export const jumpQuiz = quiz({
  id: 'game-jump-quiz',
  level: 'M',
  question: 'Как сделать, чтобы короткое нажатие давало маленький прыжок, а долгое — большой (переменная высота)?',
  options: [
    { text: 'Прыгаем с полной `v0`; если кнопку отпустили в подъёме (`vy < 0`) — уменьшаем скорость вверх (например `vy *= 0.5`)', correct: true, explain: 'Высота — `vy² / (2g)`: если оборвать скорость вдвое, высота упадёт вчетверо. Игрок «режет» прыжок, отпуская кнопку.' },
    { text: 'Считаем время нажатия и затем задаём `v0` по нему', explain: 'К моменту, когда нажатие кончится, игрок уже должен был оторваться от земли: прыжок бы запаздывал. Скорость берём сразу и режем потом.' },
    { text: 'Меняем гравитацию, пока кнопка зажата: слабее — выше', explain: 'Такая схема тоже встречается (пока кнопка зажата, подъём идёт с меньшей g), но подобрать её труднее. Простой срез скорости понятнее и даёт предсказуемые высоты.' },
    { text: 'Это невозможно: прыжок — одна и та же формула', explain: 'Формула одна, но скорость можно менять в полёте; переменная высота есть почти в каждом платформере.' },
  ],
});

export const oneWayQuiz = quiz({
  id: 'game-oneway-quiz',
  level: 'M',
  question: 'Односторонняя платформа: снизу можно запрыгнуть, сверху на ней стоишь. При каком условии платформа в этот кадр «твёрдая» для игрока?',
  options: [
    { text: 'Игрок движется вниз (`vy ≥ 0`) и в начале шага его низ был не ниже верха платформы', correct: true, explain: 'Обе части нужны: `vy ≥ 0` отпускает прыжок снизу вверх, а «был не ниже верха» не даёт «вытолкнуть вверх» игрока, который целиком прошёл внутрь платформы сбоку или снизу.' },
    { text: 'Игрок движется вниз (`vy ≥ 0`) — этого достаточно', explain: 'Нет: игрок, выпрыгнувший сбоку на уровне платформы, окажется внутри неё и будет резко выброшен наверх.' },
    { text: 'Игрок касается платформы верхом любой скоростью', explain: 'Тогда она держит и прыгающего снизу вверх — это обычная стена.' },
    { text: 'Платформа твёрдая всегда, но слой коллизий её «не видит» при нажатии «вниз»', explain: 'Нажатие «вниз» — это отдельный приём «спрыгнуть» (временно считаем платформу пустой), а не определение односторонности.' },
  ],
});
