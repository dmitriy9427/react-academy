import { exercise, playground, predict, quiz } from '../../src/data/types';

// В среде `game` время виртуальное, а настоящего сборщика мусора и настоящих миллисекунд кадра не видно. Поэтому урок учит оптимизации на МОДЕЛЯХ: счётчики
// созданных объектов, «условные миллисекунды» кадра, число вызовов рисования. Всё, что считают модели, в настоящей игре меряет профилировщик браузера (текст урока).

const DRAW = `
function drawBg() { ctx.fillStyle = '#10131a'; ctx.fillRect(0, 0, width, height); }
function drawText(lines, x = 10, y = 18, color = '#e2e8f0') {
  ctx.font = '11px monospace'; ctx.textAlign = 'left'; ctx.fillStyle = color;
  lines.forEach((l, i) => ctx.fillText(l, x, y + i * 14));
}
function drawBar(x, y, w, h, frac, color, back) {
  ctx.fillStyle = back || '#1e293b'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = color; ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
}
`;

// ---------- Решения задач (они же — «готовые» функции в песочницах) ----------

const FRAME_FN = `
function createFrameMeter(budget = 1000 / 60, windowSize = 120) {
  const frames = [];
  return {
    record(ms) {
      if (!Number.isFinite(ms) || ms < 0) return;
      frames.push(ms);
      if (frames.length > windowSize) frames.shift();
    },
    stats() {
      const n = frames.length;
      if (n === 0) return { frames: 0, avg: 0, worst: 0, over: 0, overShare: 0, fps: 0 };
      let sum = 0, worst = 0, over = 0, wall = 0;
      for (const f of frames) {
        sum += f;
        if (f > worst) worst = f;
        if (f > budget) over++;
        wall += Math.max(f, budget);
      }
      return { frames: n, avg: sum / n, worst, over, overShare: over / n, fps: (n * 1000) / wall };
    },
  };
}
`;

const POOL_FN = `
function createPool(factory, reset, options = {}) {
  const max = options.max ?? Infinity;
  const free = [];
  const active = new Set();
  let created = 0;
  return {
    acquire() {
      if (active.size >= max) return null;
      let obj;
      if (free.length > 0) obj = free.pop();
      else { created++; obj = factory(); }
      active.add(obj);
      return obj;
    },
    release(obj) {
      if (!active.has(obj)) return false;
      active.delete(obj);
      reset(obj);
      free.push(obj);
      return true;
    },
    prewarm(n) {
      while (created < n) { created++; free.push(factory()); }
    },
    each(fn) {
      for (const obj of active) fn(obj);
    },
    stats() {
      return { created, free: free.length, inUse: active.size };
    },
  };
}
`;

const SLOTS_FN = `
function createSlots(capacity) {
  const next = new Int32Array(capacity);
  const alive = new Uint8Array(capacity);
  for (let i = 0; i < capacity; i++) next[i] = i + 1 < capacity ? i + 1 : -1;
  let head = capacity > 0 ? 0 : -1;
  let count = 0;
  return {
    capacity,
    alloc() {
      if (head === -1) return -1;
      const i = head;
      head = next[i];
      alive[i] = 1;
      count++;
      return i;
    },
    free(i) {
      if (!Number.isInteger(i) || i < 0 || i >= capacity || alive[i] === 0) return false;
      alive[i] = 0;
      next[i] = head;
      head = i;
      count--;
      return true;
    },
    isAlive(i) {
      return Number.isInteger(i) && i >= 0 && i < capacity && alive[i] === 1;
    },
    count() { return count; },
    forEach(fn) {
      for (let i = 0; i < capacity; i++) if (alive[i] === 1) fn(i);
    },
  };
}
`;

const VEC_BASE = `
class Vec {
  constructor(x = 0, y = 0) { this.x = x; this.y = y; Vec.created++; }
}
Vec.created = 0;
function add(a, b) { return new Vec(a.x + b.x, a.y + b.y); }
function sub(a, b) { return new Vec(a.x - b.x, a.y - b.y); }
function scale(a, k) { return new Vec(a.x * k, a.y * k); }
function lengthSq(v) { return v.x * v.x + v.y * v.y; }
`;

const VEC_FIXED = `
function moveBullets(bullets, dt) {
  for (const b of bullets) {
    b.pos.x += b.vel.x * dt;
    b.pos.y += b.vel.y * dt;
  }
}
function nearest(bullets, p) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < bullets.length; i++) {
    const dx = bullets[i].pos.x - p.x, dy = bullets[i].pos.y - p.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
`;

const LAYER_FN = `
function createLayerCache(render) {
  let layer, has = false, w = -1, h = -1, dirty = true, renders = 0;
  return {
    get(width, height) {
      if (!has || dirty || width !== w || height !== h) {
        const fresh = render(width, height);
        layer = fresh; has = true; w = width; h = height; dirty = false; renders++;
      }
      return layer;
    },
    invalidate() { dirty = true; },
    stats() { return { renders }; },
  };
}
`;

const BATCH_FN = `
function drawBatched(ctx, sprites) {
  const layers = new Map();
  for (const s of sprites) {
    const layer = s.layer ?? 0;
    if (!layers.has(layer)) layers.set(layer, new Map());
    const byColor = layers.get(layer);
    if (!byColor.has(s.color)) byColor.set(s.color, []);
    byColor.get(s.color).push(s);
  }
  let changes = 0, current;
  for (const layer of [...layers.keys()].sort((a, b) => a - b)) {
    for (const [color, list] of layers.get(layer)) {
      if (color !== current) { ctx.fillStyle = color; current = color; changes++; }
      for (const s of list) ctx.fillRect(s.x, s.y, s.w, s.h);
    }
  }
  return changes;
}
`;

// ---------- Сцены ----------

const BUDGET_SCENE = `
// Модель кадра в «условных миллисекундах» (настоящие часы среды виртуальные — измерить ими нельзя): кадр стоит 2 мс на всё остальное плюс 0,012 мс на каждый спрайт.
// ↑ / ↓ — на 200 спрайтов больше / меньше. Пробел — «пауза сборщика мусора» на 40 мс в следующем кадре. Полоски — стоимость последних 120 кадров, линия — бюджет 16,7 мс.
const meter = createFrameMeter(1000 / 60, 120);
const hist = [];
let n = 400, spike = 0;
addEventListener('keydown', (e) => {
  if (e.code === 'ArrowUp') n = Math.min(3000, n + 200);
  if (e.code === 'ArrowDown') n = Math.max(0, n - 200);
  if (e.code === 'Space') spike = 40;
});
runGame({
  update() {
    const cost = 2 + n * 0.012 + spike;
    spike = 0;
    meter.record(cost);
    hist.push(cost);
    if (hist.length > 120) hist.shift();
  },
  draw() {
    drawBg();
    ctx.fillStyle = '#334155';
    for (let i = 0; i < n; i++) ctx.fillRect((i * 37) % (width - 4), 4 + ((i * 53) % 70), 3, 3);
    const s = meter.stats(), last = hist[hist.length - 1] || 0, base = 258, k = 2.5;
    drawText(['спрайтов ' + n + ' · последний кадр ' + last.toFixed(1) + ' мс'], 8, 92, '#f8fafc');
    drawText(['среднее ' + s.avg.toFixed(1) + ' · худший ' + s.worst.toFixed(1) + ' · сверх бюджета ' + s.over + ' из ' + s.frames], 8, 106, '#94a3b8');
    drawText(['эффективный FPS ' + s.fps.toFixed(1) + '   (↑ ↓ — спрайты, пробел — пауза GC)'], 8, 120, s.fps < 59 ? '#fca5a5' : '#86efac');
    hist.forEach((c, i) => {
      ctx.fillStyle = c > 1000 / 60 ? '#ef4444' : '#22c55e';
      const h = Math.min(c * k, 130);
      ctx.fillRect(10 + i * 3.8, base - h, 3, h);
    });
    ctx.fillStyle = '#facc15'; ctx.fillRect(8, base - (1000 / 60) * k, width - 16, 1);
    drawText(['бюджет 16,7 мс'], width - 90, base - (1000 / 60) * k - 4, '#facc15');
  },
});
`;

const POOL_SCENE = `
// Пули летят слева направо: 20 штук в секунду, пробел — залп из 10. P — переключить «new на каждую пулю» ↔ «пул». Сверху видно, сколько объектов создано
// и сколько ушло сборщику мусора. В режиме пула «создано» растёт, пока не хватает свободных, и дальше стоит на месте.
const pool = createPool(() => { allocs++; return { x: 0, y: 0, vx: 0 }; }, (b) => { b.x = 0; b.y = 0; b.vx = 0; });
const live = [];
let mode = 'pool', allocs = 0, garbage = 0, acc = 0, row = 0;
function spawn() {
  const y = 70 + (row++ % 8) * 16;
  if (mode === 'pool') {
    const b = pool.acquire();
    b.x = 0; b.y = y; b.vx = 300;
  } else {
    allocs++;
    live.push({ x: 0, y, vx: 300 });
  }
}
addEventListener('keydown', (e) => {
  if (e.code === 'KeyP') mode = mode === 'pool' ? 'new' : 'pool';
  if (e.code === 'Space') for (let i = 0; i < 10; i++) spawn();
});
runGame({
  update(dt) {
    acc += dt;
    while (acc >= 0.05) { acc -= 0.05; spawn(); }
    pool.each((b) => { b.x += b.vx * dt; if (b.x > width) pool.release(b); });
    for (let i = live.length - 1; i >= 0; i--) {
      live[i].x += live[i].vx * dt;
      if (live[i].x > width) { live.splice(i, 1); garbage++; }
    }
  },
  draw() {
    drawBg();
    ctx.fillStyle = '#f97316';
    pool.each((b) => ctx.fillRect(b.x, b.y, 8, 4));
    for (const b of live) ctx.fillRect(b.x, b.y, 8, 4);
    const st = pool.stats();
    drawText(['режим: ' + (mode === 'pool' ? 'пул объектов' : 'new на каждую пулю') + '   (P — переключить, пробел — залп)'], 8, 18, '#f8fafc');
    drawText(['создано объектов (new): ' + allocs], 8, 36, '#fde68a');
    drawText(['в пуле: в полёте ' + st.inUse + ', свободных ' + st.free + ' · в массиве: ' + live.length], 8, 50, '#94a3b8');
    drawText(['брошено сборщику мусора: ' + garbage], 8, 64, garbage > 0 ? '#fca5a5' : '#86efac');
  },
});
`;

const SLOTS_SCENE = `
// Частицы без единого объекта: координаты лежат в Float32Array, «живые» отмечает свободный список. 3 частицы за кадр из точки под мышью (или из центра), жизнь 60 кадров.
// Мест всего 150 — когда они кончаются, alloc() возвращает -1, и новая частица просто не появляется. Стрелка вниз — убить все (free по каждой).
const CAP = 150;
const slots = createSlots(CAP);
const px = new Float32Array(CAP), py = new Float32Array(CAP), vx = new Float32Array(CAP), vy = new Float32Array(CAP), life = new Uint16Array(CAP);
let rnd = 7;
function rand() { rnd = (rnd * 16807) % 2147483647; return rnd / 2147483647; }
function spawn(x, y) {
  const i = slots.alloc();
  if (i === -1) return false;
  px[i] = x; py[i] = y; vx[i] = (rand() - 0.5) * 120; vy[i] = -40 - rand() * 80; life[i] = 60;
  return true;
}
let refused = 0;
runGame({
  update(dt) {
    const sx = mouse.x || width / 2, sy = mouse.y || height / 2;
    for (let k = 0; k < 3; k++) if (!spawn(sx, sy)) refused++;
    slots.forEach((i) => {
      px[i] += vx[i] * dt; py[i] += vy[i] * dt; vy[i] += 120 * dt;
      if (--life[i] === 0) slots.free(i);
    });
    if (keys.has('ArrowDown')) slots.forEach((i) => slots.free(i));
  },
  draw() {
    drawBg();
    ctx.fillStyle = '#38bdf8';
    slots.forEach((i) => ctx.fillRect(px[i], py[i], 3, 3));
    drawText(['живых ' + slots.count() + ' из ' + slots.capacity + ' · отказов (нет места): ' + refused], 8, 18, '#f8fafc');
    drawText(['массивы: 4 × Float32Array + Uint16Array, объектов-частиц нет · ↓ — убить всех'], 8, 252, '#64748b');
  },
});
`;

const VEC_SCENE = `
// 200 пуль отскакивают от стенок. Каждый кадр вызывается moveBullets(bullets, dt). Строка сверху — сколько объектов Vec создано за последнюю секунду:
// у «грязной» версии (по два на пулю за кадр) это 200 · 2 · 60 = 24000, у исправленной — 0.
const bullets = [];
for (let i = 0; i < 200; i++) bullets.push({ pos: new Vec((i * 37) % width, (i * 53) % height), vel: new Vec(30 + (i % 7) * 15, 20 + (i % 5) * 18) });
let t = 0, lastSec = 0, mark = Vec.created, perSec = 0;
runGame({
  update(dt) {
    moveBullets(bullets, dt);
    for (const b of bullets) {
      if (b.pos.x < 0 || b.pos.x > width) b.vel.x = -b.vel.x;
      if (b.pos.y < 0 || b.pos.y > height) b.vel.y = -b.vel.y;
    }
    t += dt;
    if (t - lastSec >= 1) { lastSec += 1; perSec = Vec.created - mark; mark = Vec.created; }
  },
  draw() {
    drawBg();
    ctx.fillStyle = '#f97316';
    for (const b of bullets) ctx.fillRect(b.pos.x, b.pos.y, 3, 3);
    drawText(['Vec создано за последнюю секунду: ' + perSec + ' (всего ' + Vec.created + ')'], 8, 18, perSec > 0 ? '#fca5a5' : '#86efac');
  },
});
`;

const LAYER_SCENE = `
// Карта 30 × 17 плиток по 16 пикселей — это 510 fillRect на кадр, если рисовать её каждый раз. С кешем слоя карта рисуется один раз на отдельный холст,
// а в кадре — один drawImage. C — кеш вкл/выкл. X — «карта изменилась» (invalidate): в этом кадре слой перерисуется, 510 вызовов, и снова 1.
const T = 16, COLS = 30, ROWS = 17;
const map = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) map.push((c * 7 + r * 13) % 5 === 0 ? 2 : (c + r) % 2);
const TILE = ['#1e293b', '#243247', '#3f6212'];
let calls = 0, useCache = true, shown = 0, peak = 0, rnd = 3;
function makeLayer(w, h) {
  // в браузере и воркере есть OffscreenCanvas; запасной слой нужен только автотестам курса (у них холст — самописец)
  if (typeof OffscreenCanvas === 'function') return new OffscreenCanvas(w, h);
  return { width: w, height: h, getContext: () => ctx };
}
function drawTiles(c) {
  for (let r = 0; r < ROWS; r++) for (let col = 0; col < COLS; col++) {
    c.fillStyle = TILE[map[r * COLS + col]];
    c.fillRect(col * T, r * T, T, T);
    calls++;
  }
}
const cache = createLayerCache((w, h) => { const layer = makeLayer(w, h); drawTiles(layer.getContext('2d')); return layer; });
addEventListener('keydown', (e) => {
  if (e.code === 'KeyC') useCache = !useCache;
  if (e.code === 'KeyX') { rnd = (rnd * 16807) % 2147483647; map[rnd % map.length] = 2; cache.invalidate(); }
});
let hx = 40;
runGame({
  update(dt) { hx = (hx + 90 * dt) % width; },
  draw() {
    calls = 0;
    drawBg();
    if (useCache) { ctx.drawImage(cache.get(width, height), 0, 0); calls++; } else drawTiles(ctx);
    ctx.fillStyle = '#f97316'; ctx.fillRect(hx, 130, 10, 10); calls++;
    shown = calls; peak = Math.max(peak, calls);
    drawText(['вызовов рисования в кадре: ' + shown + ' · кеш ' + (useCache ? 'включён' : 'выключен') + ' · пересчётов слоя: ' + cache.stats().renders], 8, 14, '#f8fafc');
    drawText(['C — кеш вкл/выкл · X — карта изменилась (один кадр на 510 вызовов)'], 8, 262, '#94a3b8');
  },
});
`;

const BATCH_SCENE = `
// 200 квадратов четырёх цветов на трёх слоях (слой 0 — фон, 2 — верх). Наивно: перед каждым квадратом присваиваем fillStyle (200 присваиваний). Пакетно: слой за слоем,
// внутри слоя цвет за цветом (из задачи). Нажмите B: число присваиваний падает со 200 до считанных единиц. Квадраты одного слоя могут перекрываться, а их порядок внутри слоя
// при группировке меняется — перекрытия выглядят чуть иначе. Поэтому группируют только то, что не зависит от порядка.
const COLORS = ['#ef4444', '#22c55e', '#3b82f6', '#eab308'];
const sprites = [];
for (let i = 0; i < 200; i++) sprites.push({ x: (i * 47) % 460, y: 30 + ((i * 29) % 190), w: 14, h: 14, color: COLORS[(i * 7) % 4], layer: i % 3 });
const naive = sprites.slice().sort((a, b) => a.layer - b.layer);
let batched = true, changes = 0;
addEventListener('keydown', (e) => { if (e.code === 'KeyB') batched = !batched; });
runGame({
  update() {},
  draw() {
    drawBg();
    if (batched) changes = drawBatched(ctx, sprites);
    else { changes = 0; for (const s of naive) { ctx.fillStyle = s.color; changes++; ctx.fillRect(s.x, s.y, s.w, s.h); } }
    drawText(['присваиваний fillStyle за кадр: ' + changes + ' · режим: ' + (batched ? 'пакетно' : 'наивно') + ' (B — переключить)'], 8, 14, batched ? '#86efac' : '#fca5a5');
  },
});
`;

// ---------- Песочницы ----------

export const budgetLab = playground({
  id: 'game-opt-budget-lab',
  title: 'Бюджет кадра: сколько спрайтов влезает в 16,7 мс и что делает один «чих» сборщика мусора',
  env: 'game',
  code: `${DRAW}${FRAME_FN}${BUDGET_SCENE}`,
  size: [480, 270],
});

export const poolLab = playground({
  id: 'game-opt-pool-lab',
  title: 'Пули: new на каждую против пула объектов',
  env: 'game',
  code: `${DRAW}${POOL_FN}${POOL_SCENE}`,
  size: [480, 270],
});

export const layerLab = playground({
  id: 'game-opt-layer-lab',
  title: 'Кеш статичного слоя: 510 вызовов или один drawImage',
  env: 'game',
  code: `${DRAW}${LAYER_FN}${LAYER_SCENE}`,
  size: [480, 270],
});

export const batchLab = playground({
  id: 'game-opt-batch-lab',
  title: 'Пакетная отрисовка: 200 присваиваний fillStyle или не больше 12',
  env: 'game',
  code: `${DRAW}${BATCH_FN}${BATCH_SCENE}`,
  size: [480, 270],
});

export const slotsLab = playground({
  id: 'game-opt-slots-lab',
  title: 'Частицы в Float32Array и свободный список: ни одного объекта на частицу',
  env: 'game',
  code: `${DRAW}${SLOTS_FN}${SLOTS_SCENE}`,
  size: [480, 270],
});

// ---------- Задачи ----------

export const frameMeterTask = exercise({
  id: 'game-opt-frame-meter',
  title: 'createFrameMeter: бюджет кадра — среднее, худший кадр, кадры сверх бюджета, FPS',
  level: 'J',
  env: 'game',
  starter: `
// Бюджет кадра — сколько миллисекунд у нас на всё: при 60 к/с это 1000 / 60 ≈ 16,67 мс. Нужен счётчик, который собирает стоимость кадров и считает итоги.
// createFrameMeter(budget = 1000 / 60, windowSize = 120) → { record(ms), stats() }.
//   record(ms) — записать стоимость кадра в миллисекундах. Не число, бесконечность и отрицательные значения игнорировать. Помним только последние windowSize кадров.
//   stats() → { frames, avg, worst, over, overShare, fps }:
//     frames — сколько кадров помним; avg — средняя стоимость; worst — самый тяжёлый кадр;
//     over — сколько кадров СТРОГО дороже budget; overShare — over / frames;
//     fps — «эффективная» частота: экран показывает кадр не реже, чем раз в budget, поэтому кадр длиной ms занимает max(ms, budget) времени,
//           fps = 1000 / (среднее значение max(ms, budget)). Кадров нет — всё в нули.
function createFrameMeter(budget = 1000 / 60, windowSize = 120) {
  return {
    record(ms) {},
    stats() { return { frames: 0, avg: 0, worst: 0, over: 0, overShare: 0, fps: 0 }; },
  };
}
`,
  solution: FRAME_FN,
  tests: `
it('пока кадров нет — всё в нулях', () => {
  expect(createFrameMeter().stats()).toEqual({ frames: 0, avg: 0, worst: 0, over: 0, overShare: 0, fps: 0 });
});
it('три кадра при бюджете 20 мс: 10, 20, 30', () => {
  const m = createFrameMeter(20);
  [10, 20, 30].forEach((x) => m.record(x));
  const s = m.stats();
  expect(s.frames).toBe(3);
  expect(s.avg).toBeCloseTo(20, 9);
  expect(s.worst).toBe(30);
  expect(s.over).toBe(1);
  expect(s.overShare).toBeCloseTo(1 / 3, 9);
  expect(s.fps).toBeCloseTo(3000 / 70, 9);
});
it('кадр РОВНО в бюджет — ещё не «сверх бюджета»', () => {
  const m = createFrameMeter(20);
  m.record(20);
  expect(m.stats().over).toBe(0);
  m.record(20.001);
  expect(m.stats().over).toBe(1);
});
it('бюджет по умолчанию — 1000/60: 16 укладывается, 17 нет', () => {
  const m = createFrameMeter();
  m.record(16);
  expect(m.stats().over).toBe(0);
  m.record(17);
  expect(m.stats().over).toBe(1);
});
it('быстрые кадры не дают FPS выше частоты экрана: кадры по 1–3 мс → 60', () => {
  const m = createFrameMeter();
  [1, 2, 3].forEach((x) => m.record(x));
  expect(m.stats().fps).toBeCloseTo(60, 9);
});
it('медленные кадры: все по 50 мс → 20 FPS', () => {
  const m = createFrameMeter();
  for (let i = 0; i < 10; i++) m.record(50);
  expect(m.stats().fps).toBeCloseTo(20, 9);
});
it('окно: помним только последние windowSize кадров', () => {
  const m = createFrameMeter(1000 / 60, 3);
  [1, 2, 3, 4, 5].forEach((x) => m.record(x));
  const s = m.stats();
  expect(s.frames).toBe(3);
  expect(s.avg).toBeCloseTo(4, 9);
  expect(s.worst).toBe(5);
});
it('самый тяжёлый кадр выпал из окна — worst уменьшается', () => {
  const m = createFrameMeter(20, 2);
  m.record(90); m.record(5); m.record(6);
  expect(m.stats().worst).toBe(6);
});
it('нулевая стоимость — настоящий кадр; NaN, Infinity, минус и не числа игнорируются', () => {
  const m = createFrameMeter(20);
  m.record(0);
  m.record(NaN); m.record(Infinity); m.record(-1); m.record('7'); m.record(undefined);
  const s = m.stats();
  expect(s.frames).toBe(1);
  expect(s.avg).toBe(0);
});
it('stats() — снимок: следующий record не меняет уже выданный объект', () => {
  const m = createFrameMeter(20);
  m.record(10);
  const before = m.stats();
  m.record(40);
  expect(before.frames).toBe(1);
  expect(before.worst).toBe(10);
});
`,
  demo: `${DRAW}${BUDGET_SCENE}`,
  hints: [
    'Храни массив `frames`. В `record`: проверь `Number.isFinite(ms) && ms >= 0` (строка `\'7\'` не пройдёт — `Number.isFinite` не приводит типы), добавь в конец, а если длина стала больше `windowSize` — убери первый (`shift()`).',
    'В `stats` один проход по массиву: копи сумму, максимум, число кадров с `f > budget` и «время на экране» `Math.max(f, budget)`.',
    '`fps` = `frames · 1000 / (сумма Math.max(f, budget))`. Проверка в уме: три кадра по 50 мс при бюджете 16,7 → 3 · 1000 / 150 = 20.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что такое бюджет', text: 'Монитор обновляется 60 раз в секунду, значит на один кадр — 1000 ÷ 60 = 16,67 мс. В эти миллисекунды помещается всё: `update`, `draw`, работа браузера по выводу картинки. Кадр, который не уложился, пропускает «такт» монитора — игрок видит рывок. Поэтому полезно хранить не только среднее: средние 8 мс и один кадр в 60 мс — это игра, которая «подвисает».' },
      { title: 'Окно последних кадров', text: 'Нас интересует «как сейчас», а не «с начала времён»: 120 кадров — две секунды. Массив с `push` и `shift` работает как окно; когда кадров больше `windowSize`, первый выкидываем. (`shift` на массиве из 120 чисел — копейки; для тысяч кадров делают кольцевой буфер — урок про `TypedArray` дальше.)', code: 'frames.push(ms);\nif (frames.length > windowSize) frames.shift();' },
      { title: 'Эффективный FPS', text: 'Кадр в 5 мс монитору всё равно показывать раз в 16,7 мс: быстрее экрана не бывает. Поэтому на экране кадр живёт `Math.max(ms, budget)`. Для кадров 10, 20, 30 при бюджете 20: 20 + 20 + 30 = 70 мс на три кадра, 3 · 1000 ÷ 70 ≈ 42,9 к/с — а не «1000 ÷ 20 = 50» по среднему.', code: 'wall += Math.max(f, budget);\n// ...\nfps: (n * 1000) / wall' },
      { title: 'Граница «сверх бюджета»', text: 'Кадр ровно в бюджет — ещё в бюджете, поэтому сравнение строгое: `f > budget`. А пустое окно нужно обработать отдельно: делить на ноль кадров нельзя, возвращаем нули.' },
    ],
    mistakes: [
      'Считать FPS как `1000 / avg`: быстрые кадры дадут 200 к/с, а экран столько не показывает.',
      'Сравнивать `f >= budget` — кадр ровно в бюджет попадёт в «медленные».',
      'Не отфильтровать `NaN` и отрицательные значения: одно `NaN` портит среднее навсегда, и «avg» превращается в `NaN`.',
      'Делить на `frames` при пустом окне — получить `NaN` вместо нулей.',
    ],
  },
});

export const poolPredict = predict({
  id: 'game-opt-pool-predict',
  level: 'M',
  code: `${POOL_FN}
let n = 0;
const pool = createPool(() => ({ id: ++n, hp: 0 }), (o) => { o.hp = 0; });
const a = pool.acquire();
const b = pool.acquire();
a.hp = 5;
console.log(pool.release(a), a.hp);

const c = pool.acquire();
console.log(c === a, pool.stats().created);

console.log(pool.release(c), pool.release(a));
console.log(pool.stats().inUse, pool.stats().free);
`,
  expected: ['true 0', 'true 2', 'true false', '1 1'],
});

export const poolTask = exercise({
  id: 'game-opt-pool',
  title: '🔧 createPool: пул объектов — взять, вернуть, не создавать лишнего',
  level: 'S',
  env: 'game',
  starter: `
// Пул объектов — склад готовых объектов. Вместо new на каждую пулю берём со склада (acquire), а умершую возвращаем (release). Сборщик мусора не просыпается:
// объекты не умирают, а ждут на складе. createPool(factory, reset, options) → { acquire, release, prewarm, each, stats }:
//
//   factory() — создаёт новый объект, reset(obj) — приводит объект в «чистое» состояние (вызывается при release, а не при acquire).
//   acquire() — отдаёт свободный объект (самый последний из возвращённых — LIFO) или, если свободных нет, создаёт новый через factory.
//     options.max — не больше max объектов «в работе» одновременно (по умолчанию без ограничения): когда in use == max, acquire() возвращает null и НЕ зовёт factory.
//   release(obj) → true, если объект был «в работе»: вызвать reset(obj), положить на склад. Объект не из этого пула или уже возвращённый — вернуть false и ничего не делать
//     (двойной release — классическая ошибка: один объект оказался бы на складе дважды и достался бы двум пулям сразу).
//   prewarm(n) — заранее довести число СОЗДАННЫХ объектов до n (новые — на складе); если их уже n и больше — ничего.
//   each(fn) — вызвать fn(obj) для каждого объекта «в работе»; внутри fn можно вызывать release.
//   stats() → { created, free, inUse }: сколько объектов создано за всё время, сколько на складе, сколько в работе.
function createPool(factory, reset, options = {}) {
  return {
    acquire() { return factory(); },
    release(obj) { return false; },
    prewarm(n) {},
    each(fn) {},
    stats() { return { created: 0, free: 0, inUse: 0 }; },
  };
}
`,
  solution: POOL_FN,
  tests: `
function makePool(options) {
  const log = { made: 0, resets: [] };
  const pool = createPool(() => ({ id: ++log.made }), (o) => log.resets.push(o.id), options);
  return { pool, log };
}
it('acquire на пустом складе создаёт объект через factory', () => {
  const { pool, log } = makePool();
  const a = pool.acquire();
  expect(a).toEqual({ id: 1 });
  expect(log.made).toBe(1);
  expect(pool.stats()).toEqual({ created: 1, free: 0, inUse: 1 });
});
it('объекты в работе — разные', () => {
  const { pool } = makePool();
  const a = pool.acquire(), b = pool.acquire();
  expect(a).not.toBe(b);
  expect(pool.stats()).toEqual({ created: 2, free: 0, inUse: 2 });
});
it('release: reset и возврат на склад; повторный acquire отдаёт тот же объект без factory', () => {
  const { pool, log } = makePool();
  const a = pool.acquire();
  expect(pool.release(a)).toBe(true);
  expect(log.resets).toEqual([1]);
  expect(pool.stats()).toEqual({ created: 1, free: 1, inUse: 0 });
  const again = pool.acquire();
  expect(again).toBe(a);
  expect(log.made).toBe(1);
});
it('reset не зовётся для свежесозданного объекта и не зовётся при acquire', () => {
  const { pool, log } = makePool();
  const a = pool.acquire();
  expect(log.resets).toEqual([]);
  pool.release(a);
  pool.acquire();
  expect(log.resets).toEqual([1]);
});
it('склад — стопка (LIFO): последним возвращённый достаётся первым', () => {
  const { pool } = makePool();
  const a = pool.acquire(), b = pool.acquire(), c = pool.acquire();
  pool.release(a); pool.release(b); pool.release(c);
  expect(pool.acquire()).toBe(c);
  expect(pool.acquire()).toBe(b);
  expect(pool.acquire()).toBe(a);
});
it('двойной release: false, reset один раз, на складе один экземпляр', () => {
  const { pool, log } = makePool();
  const a = pool.acquire();
  expect(pool.release(a)).toBe(true);
  expect(pool.release(a)).toBe(false);
  expect(log.resets).toEqual([1]);
  expect(pool.stats().free).toBe(1);
  const x = pool.acquire(), y = pool.acquire();
  expect(x).not.toBe(y);
});
it('чужой объект, null и undefined — false, склад не меняется', () => {
  const { pool, log } = makePool();
  pool.acquire();
  expect(pool.release({ id: 99 })).toBe(false);
  expect(pool.release(null)).toBe(false);
  expect(pool.release(undefined)).toBe(false);
  expect(log.resets).toEqual([]);
  expect(pool.stats()).toEqual({ created: 1, free: 0, inUse: 1 });
});
it('объект, вернувшийся и снова взятый, можно вернуть ещё раз', () => {
  const { pool } = makePool();
  const a = pool.acquire();
  pool.release(a);
  const b = pool.acquire();
  expect(pool.release(b)).toBe(true);
  expect(pool.stats()).toEqual({ created: 1, free: 1, inUse: 0 });
});
it('max: при заполнении acquire() → null и factory не зовётся; после release снова можно', () => {
  const { pool, log } = makePool({ max: 2 });
  const a = pool.acquire(); pool.acquire();
  expect(pool.acquire()).toBe(null);
  expect(log.made).toBe(2);
  pool.release(a);
  expect(pool.acquire()).toBe(a);
  expect(pool.acquire()).toBe(null);
});
it('prewarm: довести создание до n, новые на складе, factory не зовётся при acquire', () => {
  const { pool, log } = makePool();
  pool.prewarm(3);
  expect(pool.stats()).toEqual({ created: 3, free: 3, inUse: 0 });
  pool.acquire(); pool.acquire(); pool.acquire();
  expect(log.made).toBe(3);
  pool.prewarm(2);
  expect(pool.stats().created).toBe(3);
  pool.prewarm(5);
  expect(pool.stats()).toEqual({ created: 5, free: 2, inUse: 3 });
});
it('each: все объекты в работе, и только они', () => {
  const { pool } = makePool();
  const a = pool.acquire(), b = pool.acquire(), c = pool.acquire();
  pool.release(b);
  const seen = [];
  pool.each((o) => seen.push(o));
  expect(seen).toEqual([a, c]);
});
it('each: release внутри обхода безопасен — не пропускает и не зацикливается', () => {
  const { pool } = makePool();
  const all = [pool.acquire(), pool.acquire(), pool.acquire(), pool.acquire()];
  const seen = [];
  pool.each((o) => { seen.push(o); pool.release(o); });
  expect(seen).toEqual(all);
  expect(pool.stats()).toEqual({ created: 4, free: 4, inUse: 0 });
});
it('1000 циклов «взял — вернул»: factory вызван один раз', () => {
  const { pool, log } = makePool();
  for (let i = 0; i < 1000; i++) pool.release(pool.acquire());
  expect(log.made).toBe(1);
  expect(pool.stats().created).toBe(1);
});
`,
  demo: `${DRAW}${POOL_SCENE}`,
  hints: [
    'Нужны: массив `free` (склад, берём `pop()`), `Set` `active` (кто в работе — проверка «чужой или уже возвращённый» за одну операцию `has`) и счётчик `created`.',
    '`acquire`: если `active.size >= max` — `return null`; иначе объект из `free.pop()` или, когда склад пуст, `created++` и `factory()`; положи в `active`. `release`: `if (!active.has(obj)) return false;` — потом `delete`, `reset`, `push`.',
    '`each`: `for (const obj of active) fn(obj)` — удаление текущего элемента из `Set` во время обхода безопасно, цикл ничего не пропустит.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем склад', text: 'Пуля живёт полторы секунды, а в залпе их сотни. Если на каждую делать `new`, браузер накапливает «мёртвые» объекты, и рано или поздно сборщик мусора останавливает программу, чтобы их убрать (пауза в 5–20 мс — как раз один пропущенный кадр). Пул не даёт объектам умереть: `release` кладёт пулю на склад, `acquire` достаёт её обратно, и `new` вызывается только пока склад пуст.' },
      { title: 'Два списка', text: '`free` — склад-стопка: `push` при возврате, `pop` при выдаче, поэтому первой достаётся самая свежая пуля (она, скорее всего, недавно использовалась и ещё лежит в быстрой памяти процессора — кеше; по-английски такой порядок называется LIFO, last in first out — «последним пришёл — первым вышел»). `active` — множество тех, кто в работе. Оно нужно для защиты: `release` чужого или уже возвращённого объекта должен вернуть `false`.', code: 'release(obj) {\n  if (!active.has(obj)) return false;\n  active.delete(obj);\n  reset(obj);\n  free.push(obj);\n  return true;\n}' },
      { title: 'reset при возврате', text: 'Пуля со склада не должна помнить прошлую жизнь: старые скорость, цель, ссылки на других врагов. Чистим при `release`: объект на складе «пустой» и не держит чужие объекты живыми — а ведь именно ссылки не дают сборщику мусора их убрать. Только что созданный фабрикой объект уже чистый, поэтому `reset` для него не зовётся.' },
      { title: 'Предел и «разогрев»', text: '`max` — защита от лавины: если в залпе тысяча пуль, пул остановится на потолке и вернёт `null` (игра решает: не стрелять). `prewarm(n)` создаёт нужное количество объектов заранее, на загрузке уровня, чтобы во время боя не тратить время на `factory`.' },
    ],
    mistakes: [
      'Не проверять, что объект «в работе»: двойной `release` кладёт одну пулю на склад дважды, и две разные «новые» пули оказываются одним и тем же объектом.',
      'Забыть `reset`: вторая жизнь пули стартует с чужой скоростью и сидит в чужом массиве `targets`.',
      'Вызывать `reset` в `acquire` вместо `release`: объект на складе держит ссылки на чужое и мешает сборщику мусора.',
      'Брать со склада `shift()` вместо `pop()`: работает, но каждый `shift` двигает весь массив.',
      'Не вернуть `null` при пределе `max` и создать объект сверх потолка.',
    ],
  },
});

export const slotsTask = exercise({
  id: 'game-opt-free-list',
  title: 'createSlots: свободный список на массивах — alloc и free за одну операцию',
  level: 'M',
  env: 'game',
  starter: `
// Слоты — «места» с номерами 0…capacity−1 под частицы, хранящиеся в параллельных массивах (x[i], y[i], …). Объектов нет, есть только номера. Нужен свободный список:
// пока место свободно, оно хранит в next[i] номер СЛЕДУЮЩЕГО свободного; head — номер первого свободного (−1, если свободных нет).
//
//   createSlots(capacity) → { capacity, alloc, free, isAlive, count, forEach }
//   alloc() — выдать номер свободного места или −1, если мест нет. Сначала места выдаются по порядку: 0, 1, 2…; освобождённое место выдаётся СЛЕДУЮЩИМ (стопка).
//   free(i) → true, если место i было занято (теперь свободно). Номер вне [0, capacity), не целый или уже свободное место — false, ничего не менять.
//   isAlive(i) — занято ли место; для чужих номеров — false.   count() — сколько мест занято.
//   forEach(fn) — вызвать fn(i) для каждого занятого места по возрастанию номера; fn может вызывать free.
// Используй Int32Array для next и Uint8Array для «занято» — как в игровом коде без аллокаций. capacity — целое число ≥ 0.
function createSlots(capacity) {
  return {
    capacity,
    alloc() { return -1; },
    free(i) { return false; },
    isAlive(i) { return false; },
    count() { return 0; },
    forEach(fn) {},
  };
}
`,
  solution: SLOTS_FN,
  tests: `
it('места выдаются по порядку 0, 1, 2…, потом −1', () => {
  const s = createSlots(3);
  expect([s.alloc(), s.alloc(), s.alloc(), s.alloc()]).toEqual([0, 1, 2, -1]);
  expect(s.count()).toBe(3);
});
it('освобождённое место выдаётся следующим (стопка)', () => {
  const s = createSlots(4);
  s.alloc(); s.alloc(); s.alloc();
  s.free(0); s.free(2);
  expect(s.alloc()).toBe(2);
  expect(s.alloc()).toBe(0);
  expect(s.alloc()).toBe(3);
  expect(s.alloc()).toBe(-1);
});
it('free возвращает true один раз; двойной free и свободное место — false', () => {
  const s = createSlots(3);
  const i = s.alloc();
  expect(s.free(i)).toBe(true);
  expect(s.free(i)).toBe(false);
  expect(s.free(2)).toBe(false);
  expect(s.count()).toBe(0);
});
it('двойной free не ломает список: два alloc подряд дают разные места', () => {
  const s = createSlots(4);
  const a = s.alloc();
  s.free(a); s.free(a);
  const x = s.alloc(), y = s.alloc();
  expect(x).not.toBe(y);
});
it('free с плохими номерами: −1, 3 при capacity 3, 1.5, NaN, строка, undefined', () => {
  const s = createSlots(3);
  s.alloc(); s.alloc(); s.alloc();
  for (const bad of [-1, 3, 100, 1.5, NaN, '1', undefined, null]) expect(s.free(bad)).toBe(false);
  expect(s.count()).toBe(3);
});
it('isAlive: занято / освобождено / чужие номера', () => {
  const s = createSlots(2);
  const i = s.alloc();
  expect(s.isAlive(i)).toBe(true);
  expect(s.isAlive(1)).toBe(false);
  s.free(i);
  expect(s.isAlive(i)).toBe(false);
  for (const bad of [-1, 2, 0.5, NaN, '0']) expect(s.isAlive(bad)).toBe(false);
});
it('count следует за alloc и free', () => {
  const s = createSlots(5);
  expect(s.count()).toBe(0);
  s.alloc(); s.alloc();
  expect(s.count()).toBe(2);
  s.free(0);
  expect(s.count()).toBe(1);
  s.alloc(); s.alloc();
  expect(s.count()).toBe(3);
});
it('forEach: занятые по возрастанию; free внутри безопасен', () => {
  const s = createSlots(5);
  for (let i = 0; i < 5; i++) s.alloc();
  s.free(1); s.free(3);
  const seen = [];
  s.forEach((i) => { seen.push(i); if (i === 2) s.free(2); });
  expect(seen).toEqual([0, 2, 4]);
  expect(s.count()).toBe(2);
});
it('capacity 0: alloc — −1, ничего не падает', () => {
  const s = createSlots(0);
  expect(s.alloc()).toBe(-1);
  expect(s.count()).toBe(0);
  expect(s.free(0)).toBe(false);
  s.forEach(() => { throw new Error('нечего обходить'); });
});
it('capacity виден снаружи', () => {
  expect(createSlots(7).capacity).toBe(7);
});
it('полный цикл: заполнить, освободить всё, заполнить снова — те же 100 мест', () => {
  const s = createSlots(100);
  const first = [];
  for (let i = 0; i < 100; i++) first.push(s.alloc());
  expect(new Set(first).size).toBe(100);
  for (const i of first) expect(s.free(i)).toBe(true);
  const second = [];
  for (let i = 0; i < 100; i++) second.push(s.alloc());
  expect([...second].sort((a, b) => a - b)).toEqual([...first].sort((a, b) => a - b));
  expect(s.alloc()).toBe(-1);
});
`,
  demo: `${DRAW}${SLOTS_SCENE}`,
  hints: [
    'Заполни `next` так, чтобы `next[i] = i + 1`, а у последнего места — `−1` (конец списка). `head = 0`, если места есть. `alive` — второй массив, `Uint8Array`: 1 — занято.',
    '`alloc`: `if (head === -1) return -1; const i = head; head = next[i]; alive[i] = 1; count++; return i;`. Выдали голову списка, а новой головой стал тот, на кого она указывала.',
    '`free(i)`: сначала проверки (целое, в диапазоне, `alive[i] === 1`), потом `alive[i] = 0; next[i] = head; head = i; count--`. Освобождённое место становится новой головой — поэтому оно выдаётся следующим.',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея: список свободных мест внутри самих мест', text: 'У каждого свободного места в `next[i]` записан номер следующего свободного. Отдельной коллекции «свободные» не нужно: пока место пустует, в его ячейке `next` лежит «стрелка». Главная переменная — `head`, номер первого свободного места. Нужно мало памяти и ни одной аллокации после старта.' },
      { title: 'alloc и free на числах (capacity = 4)', text: 'Старт: `next = [1, 2, 3, −1]`, `head = 0`. `alloc()` → отдаёт 0, `head = next[0] = 1`. Ещё `alloc()` → 1, `head = 2`. Теперь `free(0)`: `next[0] = head = 2`, `head = 0` (список: 0 → 2 → 3). Следующий `alloc()` вернёт 0 — освобождённое место сразу идёт в дело.' },
      { title: 'Защита от двойного free', text: 'Если второй раз освободить то же место, оно окажется в списке дважды: `next[i]` укажет на само место, список зациклится, и два разных `alloc` выдадут один номер. Поэтому `free` проверяет флаг `alive[i]`: уже свободное место — ответ `false`, ничего не меняем.', code: 'if (!Number.isInteger(i) || i < 0 || i >= capacity || alive[i] === 0) return false;' },
      { title: 'Обход живых', text: '`forEach` идёт по номерам от 0 до `capacity − 1` и вызывает `fn` для занятых. Освобождение текущего места внутри `fn` безопасно: мы уже перешли к следующему номеру. Цена: обход всегда `capacity` шагов, даже если занято три места. Если мест десятки тысяч, а живых мало, делают плотный массив (удаление «подменой последним»), но тогда номера меняются — а у нас номер стабилен.' },
    ],
    mistakes: [
      'Не проверять `alive[i]` в `free`: двойной `free` зацикливает список или выдаёт один номер дважды.',
      'Забыть `−1` в конце `next`: после последнего места `alloc` вернёт `capacity` — номер за пределами массивов.',
      'Выдавать места не из головы списка, а искать свободное линейно: теряется смысл — `alloc` должен быть одной операцией.',
      'Не вернуть место в `head` при `free` — освобождённое место теряется навсегда («утечка слотов»).',
    ],
  },
});

export const vecBugTask = exercise({
  id: 'game-opt-vec-bug',
  title: '🐞 «Вектор в каждом кадре»: 24 000 объектов в секунду ради движения пуль',
  level: 'M',
  kind: 'bug',
  env: 'game',
  starter: `${VEC_BASE}
// Баг производительности. Игра двигает 200 пуль, и на каждую каждый кадр создаётся по два вектора: scale(vel, dt) и add(pos, …). 200 · 2 · 60 = 24 000 объектов в секунду,
// которые сразу становятся мусором. Из-за них время от времени «подвисает» кадр, пока работает сборщик мусора. nearest() тоже мусорит: sub(...) на каждую пулю.
// Поведение функций менять нельзя, нужно убрать аллокации: moveBullets двигает b.pos НА МЕСТЕ (b.pos остаётся тем же объектом),
// nearest(bullets, p) возвращает номер ближайшей к точке p пули (первой при равенстве, −1 для пустого массива) и не создаёт ни одного Vec.
// Счётчик Vec.created не трогай — его проверяют тесты.
function moveBullets(bullets, dt) {
  for (const b of bullets) b.pos = add(b.pos, scale(b.vel, dt));
}
function nearest(bullets, p) {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < bullets.length; i++) {
    const d = lengthSq(sub(bullets[i].pos, p));
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
`,
  solution: `${VEC_BASE}${VEC_FIXED}`,
  tests: `
function makeBullets(n) {
  const out = [];
  for (let i = 0; i < n; i++) out.push({ pos: new Vec(i, i * 2), vel: new Vec(10 + i, -5) });
  return out;
}
it('moveBullets: pos += vel · dt', () => {
  const bullets = [{ pos: new Vec(0, 0), vel: new Vec(100, -50) }, { pos: new Vec(10, 10), vel: new Vec(0, 20) }];
  moveBullets(bullets, 0.5);
  expect(bullets[0].pos.x).toBeCloseTo(50, 9);
  expect(bullets[0].pos.y).toBeCloseTo(-25, 9);
  expect(bullets[1].pos.x).toBeCloseTo(10, 9);
  expect(bullets[1].pos.y).toBeCloseTo(20, 9);
});
it('moveBullets: скорость не меняется, пустой массив не падает', () => {
  const bullets = [{ pos: new Vec(0, 0), vel: new Vec(3, 4) }];
  moveBullets(bullets, 1);
  expect(bullets[0].vel.x).toBe(3);
  expect(bullets[0].vel.y).toBe(4);
  moveBullets([], 1);
});
it('moveBullets: 60 кадров — позиция накапливается', () => {
  const bullets = [{ pos: new Vec(0, 0), vel: new Vec(60, 0) }];
  for (let i = 0; i < 60; i++) moveBullets(bullets, 1 / 60);
  expect(bullets[0].pos.x).toBeCloseTo(60, 6);
});
it('nearest: ближайшая пуля, первая при равенстве, −1 для пустого', () => {
  const at = (x, y) => ({ pos: new Vec(x, y), vel: new Vec(0, 0) });
  expect(nearest([at(10, 0), at(3, 0), at(7, 0)], { x: 0, y: 0 })).toBe(1);
  expect(nearest([at(5, 0), at(-5, 0)], { x: 0, y: 0 })).toBe(0);
  expect(nearest([], { x: 0, y: 0 })).toBe(-1);
  expect(nearest([at(1, 1)], { x: 100, y: 100 })).toBe(0);
});
it('nearest: учитывает обе координаты', () => {
  const at = (x, y) => ({ pos: new Vec(x, y), vel: new Vec(0, 0) });
  expect(nearest([at(0, 10), at(6, 6), at(9, 0)], { x: 0, y: 0 })).toBe(1);
});
it('nearest: точка не в начале координат — разность, а не сумма', () => {
  const at = (x, y) => ({ pos: new Vec(x, y), vel: new Vec(0, 0) });
  expect(nearest([at(20, 0), at(0, 0)], { x: 18, y: 0 })).toBe(0);
  expect(nearest([at(0, 0), at(0, 20)], { x: 0, y: 18 })).toBe(1);
});
it('moveBullets не создаёт ни одного Vec за 100 кадров по 200 пуль', () => {
  const bullets = makeBullets(200);
  const before = Vec.created;
  for (let i = 0; i < 100; i++) moveBullets(bullets, 1 / 60);
  expect(Vec.created - before).toBe(0);
});
it('moveBullets: у пули остаётся тот же объект pos', () => {
  const bullets = makeBullets(3);
  const refs = bullets.map((b) => b.pos);
  moveBullets(bullets, 0.1);
  bullets.forEach((b, i) => expect(b.pos).toBe(refs[i]));
});
it('nearest не создаёт ни одного Vec', () => {
  const bullets = makeBullets(200);
  const before = Vec.created;
  for (let i = 0; i < 100; i++) nearest(bullets, { x: 50, y: 50 });
  expect(Vec.created - before).toBe(0);
});
`,
  demo: `${DRAW}${VEC_SCENE}`,
  hints: [
    'Что создаёт мусор: `scale(...)` и `add(...)` — оба делают `new Vec`. Сами формулы верны, лишний только объект: результат можно записать прямо в поле существующего вектора.',
    '`moveBullets`: вместо `b.pos = add(b.pos, scale(b.vel, dt))` — две строки `b.pos.x += b.vel.x * dt;` и то же для `y`. Больше ничего не нужно.',
    '`nearest`: не вычитай векторы объектами — посчитай `dx` и `dy` двумя числами и сравнивай `dx*dx + dy*dy`. Корень брать не нужно: порядок расстояний от него не меняется.',
  ],
  walkthrough: {
    steps: [
      { title: 'Откуда мусор', text: '`new Vec(...)` создаёт объект в памяти. Если на него нет ссылок, он сразу «мёртвый», но убрать его должен сборщик мусора — позже и пачкой. 200 пуль × 2 вектора × 60 кадров = 24 000 объектов в секунду; если каждый занимает порядка десятков байт, это сотни килобайт в секунду, которые копятся до очередной уборки. Счётчик `Vec.created` в тестах — наши «глаза»: он считает, сколько раз конструктор вызвали.' },
      { title: 'Двигаем на месте', text: 'Смысл `pos + vel · dt` — две арифметики на два числа. Ради них не нужны ни `scale`, ни `add`: пишем прямо в `b.pos.x` и `b.pos.y`. Сравните: до — две аллокации и новый объект в поле `pos`; после — ни одной, а `pos` остаётся тем же объектом, на который могли ссылаться камера или прицел.', code: 'b.pos.x += b.vel.x * dt;\nb.pos.y += b.vel.y * dt;' },
      { title: 'nearest без вычитания векторов', text: 'Расстояние до пули — `dx = a.x − p.x`, `dy = a.y − p.y`. Это два числа, а не вектор: заводим две локальные переменные (они живут в регистрах/стеке и мусора не дают). А корень `Math.sqrt` не нужен: если `d1 < d2`, то и `√d1 < √d2` — квадрат расстояния достаточно сравнивать с квадратом расстояния. На числах: пули в (3,0) и (0,4) от точки (0,0): 9 против 16 — первая ближе, и корни (3 против 4) говорят то же.', code: 'const dx = bullets[i].pos.x - p.x, dy = bullets[i].pos.y - p.y;\nconst d = dx * dx + dy * dy;' },
      { title: 'Когда это не нужно', text: 'Редко вызываемый код (создание уровня, обработка клика) удобно писать с `add`/`sub`, и вреда нет: объекты создаются десяток раз, а не тысячами в секунду. Правило: «в горячем цикле — без `new`, в остальных местах — как удобнее». И сначала измерьте: профилировщик покажет, действительно ли сборка мусора ест кадры.' },
    ],
    mistakes: [
      'Оставить `add(b.pos, …)` и «просто назвать результат иначе»: тест считает конструкторы, а не переменные.',
      'Заменить векторы массивами `[x, y]` — это такая же аллокация, просто другого вида.',
      'Брать `Math.sqrt` в `nearest` — ответ верный, но лишняя работа без пользы; и ещё хуже — написать `Math.hypot`, который мало того что медленнее, так ещё и скрывает идею «сравниваем квадраты».',
      'Править `Vec` или счётчик, чтобы «обмануть» тест — проблема в горячем цикле, а не в классе.',
    ],
  },
});

export const layerTask = exercise({
  id: 'game-opt-layer-cache',
  title: 'createLayerCache: кеш статичного слоя — рисуем один раз, показываем много',
  level: 'M',
  env: 'game',
  starter: `
// Карта из 510 плиток почти не меняется, а рисовать её каждый кадр дорого. Её рисуют один раз на отдельный холст («слой») и дальше в каждом кадре показывают готовую картинку
// одним drawImage. Нужен кеш: createLayerCache(render) → { get(width, height), invalidate(), stats() }.
//   render(width, height) — функция ученика-игры: нарисовать слой и вернуть его (холст). Дорогая — вызывать как можно реже.
//   get(width, height) — вернуть слой: при первом вызове, при изменении размера (width или height отличается от прошлого раза) и после invalidate() — вызвать
//     render(width, height) и запомнить результат; иначе вернуть ТОТ ЖЕ слой, не вызывая render. Любой результат render (даже 0 или null) — настоящий слой, его тоже кешируем.
//   invalidate() — «карта изменилась»: следующий get() перерисует слой (один раз, сколько бы раз ни вызвали invalidate подряд).
//   stats() → { renders } — сколько раз render УСПЕШНО отработал. Если render бросил ошибку, она летит из get дальше, кеш остаётся прежним, и следующий get попробует ещё раз.
function createLayerCache(render) {
  return {
    get(width, height) { return render(width, height); },
    invalidate() {},
    stats() { return { renders: 0 }; },
  };
}
`,
  solution: LAYER_FN,
  tests: `
it('первый get вызывает render с размерами; повторные get возвращают тот же слой без render', () => {
  const calls = [];
  const cache = createLayerCache((w, h) => { calls.push([w, h]); return { w, h }; });
  const a = cache.get(480, 270);
  const b = cache.get(480, 270);
  expect(a).toBe(b);
  expect(a).toEqual({ w: 480, h: 270 });
  expect(calls).toEqual([[480, 270]]);
  expect(cache.stats().renders).toBe(1);
});
it('до первого get — 0 перерисовок', () => {
  const cache = createLayerCache(() => ({}));
  expect(cache.stats().renders).toBe(0);
});
it('изменился размер — перерисовка; вернулся прежний — снова перерисовка (кеш помнит один слой)', () => {
  let n = 0;
  const cache = createLayerCache((w, h) => ({ w, h, n: ++n }));
  const a = cache.get(100, 50);
  const b = cache.get(200, 50);
  const c = cache.get(200, 80);
  expect(b).not.toBe(a);
  expect(c).not.toBe(b);
  expect(cache.get(200, 80)).toBe(c);
  expect(cache.stats().renders).toBe(3);
});
it('invalidate: следующий get перерисовывает один раз', () => {
  let n = 0;
  const cache = createLayerCache(() => ({ n: ++n }));
  const a = cache.get(10, 10);
  cache.invalidate();
  const b = cache.get(10, 10);
  expect(b).not.toBe(a);
  expect(cache.get(10, 10)).toBe(b);
  expect(cache.stats().renders).toBe(2);
});
it('несколько invalidate подряд — всё равно одна перерисовка', () => {
  const cache = createLayerCache(() => ({}));
  cache.get(1, 1);
  cache.invalidate(); cache.invalidate(); cache.invalidate();
  cache.get(1, 1); cache.get(1, 1);
  expect(cache.stats().renders).toBe(2);
});
it('invalidate до первого get не создаёт лишней перерисовки', () => {
  const cache = createLayerCache(() => ({}));
  cache.invalidate();
  cache.get(1, 1);
  cache.get(1, 1);
  expect(cache.stats().renders).toBe(1);
});
it('результат 0, null и undefined — настоящий слой: он кешируется, render не зовётся заново', () => {
  for (const value of [0, null, undefined, '']) {
    let n = 0;
    const cache = createLayerCache(() => { n++; return value; });
    expect(cache.get(1, 1)).toBe(value);
    expect(cache.get(1, 1)).toBe(value);
    expect(n).toBe(1);
  }
});
it('render бросил ошибку — ошибка летит из get, перерисовок не прибавилось, следующий get пробует снова', () => {
  let fail = true, n = 0;
  const cache = createLayerCache(() => { n++; if (fail) throw new Error('нет памяти'); return { ok: true }; });
  expect(() => cache.get(5, 5)).toThrow('нет памяти');
  expect(cache.stats().renders).toBe(0);
  fail = false;
  expect(cache.get(5, 5)).toEqual({ ok: true });
  expect(cache.stats().renders).toBe(1);
  expect(n).toBe(2);
});
it('ошибка при смене размера: старый слой остаётся, но get не отдаёт его молча', () => {
  let fail = false;
  const cache = createLayerCache((w) => { if (fail) throw new Error('бум'); return { w }; });
  const a = cache.get(10, 10);
  fail = true;
  expect(() => cache.get(20, 20)).toThrow('бум');
  fail = false;
  const b = cache.get(20, 20);
  expect(b).toEqual({ w: 20 });
  expect(b).not.toBe(a);
});
it('ошибка при invalidate: слой остаётся «грязным» до удачной перерисовки', () => {
  let fail = false, n = 0;
  const cache = createLayerCache(() => { n++; if (fail) throw new Error('бум'); return { n }; });
  cache.get(1, 1);
  cache.invalidate();
  fail = true;
  expect(() => cache.get(1, 1)).toThrow('бум');
  expect(() => cache.get(1, 1)).toThrow('бум');
  fail = false;
  expect(cache.get(1, 1).n).toBe(4);
  expect(cache.get(1, 1).n).toBe(4);
});
it('1000 вызовов get подряд — один render', () => {
  const cache = createLayerCache(() => ({}));
  for (let i = 0; i < 1000; i++) cache.get(480, 270);
  expect(cache.stats().renders).toBe(1);
});
`,
  demo: `${DRAW}${LAYER_SCENE}`,
  hints: [
    'В замыкании: `layer`, флаг `has` («слой уже есть»), прошлые `w` и `h`, флаг `dirty` и счётчик `renders`. Не проверяй наличие слоя через `layer === null` или `!layer`: `0` и `null` тоже бывают результатом.',
    '`get`: `if (!has || dirty || width !== w || height !== h) { … перерисовать … }`, потом `return layer`. Перерисовка: `const fresh = render(width, height)` — и только ПОСЛЕ этого меняй состояние (`layer`, `w`, `h`, `dirty = false`, `renders++`).',
    'Почему «только после»: если `render` бросит ошибку, состояние кеша не должно измениться — иначе следующий `get` решит, что слой свежий, и вернёт мусор или старую картинку.',
  ],
  walkthrough: {
    steps: [
      { title: 'Зачем слой', text: 'Карта 30 × 17 плиток — это 510 вызовов `fillRect` в каждом кадре, хотя она не двигается. Рисовать её нужно один раз на невидимый холст (`OffscreenCanvas` или обычный `canvas`, не добавленный на страницу), а в кадре сделать один `drawImage(слой, 0, 0)`: браузер копирует готовую картинку, это намного дешевле 510 отдельных прямоугольников. 510 вызовов → 1.' },
      { title: 'Три причины перерисовать', text: 'Слой перестаёт быть правдой в трёх случаях: его ещё нет (первый кадр), размер изменился (окно растянули — слой другого размера будет размытым), или игра сказала `invalidate()` (на карте выросла стена). Всё остальное время `get` возвращает тот же объект.', code: 'if (!has || dirty || width !== w || height !== h) { /* перерисовать */ }\nreturn layer;' },
      { title: 'Порядок: сначала render, потом состояние', text: 'Если `render` бросил ошибку (скажем, не хватило памяти на большой холст), а мы уже записали `dirty = false` и новые `w`, `h`, то следующий `get` решит, что слой свежий, и отдаст то, чего нет. Поэтому: вызвали `render`, получили результат — и только теперь меняем флаги. Тест «ошибка при invalidate» именно про это.' },
      { title: 'Флаг «есть слой»', text: 'Результат `render` может быть чем угодно — в учебных тестах `0`, `null`, пустая строка. Проверка «слой есть» через `layer === undefined` или `!layer` приняла бы такой слой за отсутствующий и перерисовывала бы каждый кадр: кеш бы ничего не кешировал. Отдельный флаг `has` не зависит от значения.' },
    ],
    mistakes: [
      'Выставить `dirty = false` до вызова `render`: после ошибки в `render` кеш считает слой свежим.',
      'Проверять `!layer`: слой-нуль (и `null`) перерисовывается каждый раз.',
      'Не учесть смену размера: после растяжения окна на экране размытая картинка старого размера.',
      'Считать `renders` до вызова `render` — при ошибке счётчик расходится с реальностью.',
      'Вызывать `invalidate()` каждый кадр «на всякий случай»: кеш превращается в обычную перерисовку.',
    ],
  },
});

export const batchTask = exercise({
  id: 'game-opt-batch-draw',
  title: 'drawBatched: пакетная отрисовка — по слоям, внутри слоя цвет за цветом',
  level: 'M',
  env: 'game',
  starter: `
// Смена состояния контекста (ctx.fillStyle = цвет) — не бесплатная операция: у движка отрисовки есть что пересчитать. Если рисовать 200 квадратов, присваивая цвет перед каждым,
// мы делаем 200 присваиваний; если сначала все красные, потом все зелёные — четыре. Это пакетная отрисовка (batching).
// Но порядок рисования — это ещё и «кто сверху». Поэтому правила:
//   – квадраты со слоя с меньшим номером рисуются раньше (layer не задан — это слой 0); слои идут по возрастанию;
//   – внутри слоя квадраты ГРУППИРУЮТСЯ по цвету: цвета идут в порядке первого появления в слое, внутри цвета порядок квадратов сохраняется;
//   – fillStyle присваивается только когда цвет отличается от текущего (в самом начале — всегда).
// drawBatched(ctx, sprites) рисует каждый спрайт { x, y, w, h, color, layer? } вызовом ctx.fillRect(x, y, w, h) и возвращает число присваиваний fillStyle.
// Массив sprites менять нельзя (не сортировать на месте).
function drawBatched(ctx, sprites) {
  let changes = 0;
  for (const s of sprites) {
    ctx.fillStyle = s.color; changes++;
    ctx.fillRect(s.x, s.y, s.w, s.h);
  }
  return changes;
}
`,
  solution: BATCH_FN,
  tests: `
const s = (x, color, layer) => ({ x, y: 0, w: 1, h: 1, color, layer });
function run(sprites) {
  const c = createRecorder(100, 100);
  const changes = drawBatched(c, sprites);
  return { calls: c.callsOf('fillRect'), changes };
}
function runsOf(calls) {
  let runs = 0, prev;
  for (const c of calls) { if (c.fillStyle !== prev) { runs++; prev = c.fillStyle; } }
  return runs;
}
it('каждый спрайт рисуется один раз вызовом fillRect(x, y, w, h) с нужным цветом', () => {
  const { calls } = run([{ x: 1, y: 2, w: 3, h: 4, color: 'red' }, { x: 5, y: 6, w: 7, h: 8, color: 'blue' }]);
  expect(calls.length).toBe(2);
  const byX = Object.fromEntries(calls.map((c) => [c.args[0], c]));
  expect(byX[1].args).toEqual([1, 2, 3, 4]);
  expect(byX[1].fillStyle).toBe('red');
  expect(byX[5].args).toEqual([5, 6, 7, 8]);
  expect(byX[5].fillStyle).toBe('blue');
});
it('один слой: цвета по порядку первого появления, внутри цвета порядок сохранён', () => {
  const { calls, changes } = run([s(1, 'red'), s(2, 'blue'), s(3, 'red'), s(4, 'blue'), s(5, 'red')]);
  expect(calls.map((c) => c.args[0])).toEqual([1, 3, 5, 2, 4]);
  expect(calls.map((c) => c.fillStyle)).toEqual(['red', 'red', 'red', 'blue', 'blue']);
  expect(changes).toBe(2);
});
it('слои — по возрастанию, независимо от порядка в массиве; без layer — слой 0', () => {
  const { calls } = run([s(1, 'red', 2), s(2, 'red', 0), s(3, 'red', 1), s(4, 'red', undefined)]);
  expect(calls.map((c) => c.args[0])).toEqual([2, 4, 3, 1]);
});
it('слои важнее цвета: цвет не «перепрыгивает» через слой', () => {
  const { calls } = run([s(1, 'red', 0), s(2, 'blue', 1), s(3, 'red', 2)]);
  expect(calls.map((c) => c.args[0])).toEqual([1, 2, 3]);
  expect(calls.map((c) => c.fillStyle)).toEqual(['red', 'blue', 'red']);
});
it('отрицательные и дробные слои сортируются как числа (−1 раньше 0, 2 раньше 10)', () => {
  const { calls } = run([s(1, 'a', 10), s(2, 'a', 2), s(3, 'a', -1), s(4, 'a', 0.5)]);
  expect(calls.map((c) => c.args[0])).toEqual([3, 4, 2, 1]);
});
it('число присваиваний совпадает с числом смен цвета среди вызовов fillRect', () => {
  const sprites = [];
  const colors = ['#f00', '#0f0', '#00f', '#ff0'];
  for (let i = 0; i < 40; i++) sprites.push(s(i, colors[(i * 7) % 4], i % 3));
  const { calls, changes } = run(sprites);
  expect(calls.length).toBe(40);
  expect(changes).toBe(runsOf(calls));
});
it('один цвет на всех слоях — одно присваивание на весь кадр', () => {
  const { changes } = run([s(1, 'red', 0), s(2, 'red', 1), s(3, 'red', 2)]);
  expect(changes).toBe(1);
});
it('цвет последнего спрайта слоя совпал с цветом первого следующего — присваивание пропускается', () => {
  const { changes, calls } = run([s(1, 'red', 0), s(2, 'blue', 0), s(3, 'blue', 1), s(4, 'red', 1)]);
  expect(calls.map((c) => c.fillStyle)).toEqual(['red', 'blue', 'blue', 'red']);
  expect(changes).toBe(3);
});
it('пустой массив: ни одного вызова и 0 присваиваний', () => {
  const { calls, changes } = run([]);
  expect(calls.length).toBe(0);
  expect(changes).toBe(0);
});
it('массив спрайтов не меняется', () => {
  const sprites = [s(1, 'red', 2), s(2, 'blue', 0), s(3, 'red', 1)];
  const snapshot = sprites.map((x) => ({ ...x }));
  run(sprites);
  expect(sprites).toEqual(snapshot);
  expect(sprites[0].x).toBe(1);
});
it('при 200 спрайтах четырёх цветов на трёх слоях присваиваний не больше 12', () => {
  const sprites = [];
  const colors = ['#f00', '#0f0', '#00f', '#ff0'];
  for (let i = 0; i < 200; i++) sprites.push(s(i, colors[(i * 7) % 4], i % 3));
  expect(run(sprites).changes).toBeLessThanOrEqual(12);
});
`,
  demo: `${DRAW}${BATCH_SCENE}`,
  hints: [
    'Сначала разложи спрайты: `Map` «слой → Map(цвет → список спрайтов)». У `Map` порядок обхода — порядок вставки, поэтому «цвета в порядке первого появления» получаются сами.',
    'Слои нужно обойти по возрастанию: `[...layers.keys()].sort((a, b) => a - b)` — без компаратора `sort` сравнивает как строки, и `10` окажется раньше `2`. Для спрайта без `layer` бери `s.layer ?? 0`.',
    'Помни текущий цвет `current` (в начале `undefined`): `if (color !== current) { ctx.fillStyle = color; current = color; changes++; }`. Тогда цвет на стыке слоёв, если он совпал, не присваивается повторно.',
  ],
  walkthrough: {
    steps: [
      { title: 'Почему порядок цветов — это порядок рисования', text: 'На холсте последнее нарисованное лежит сверху. Если сгруппировать ВСЕ красные, потом ВСЕ синие, красный квадрат из «верхнего» слоя может оказаться под синим из «нижнего». Поэтому слои — граница, через которую группировка не перепрыгивает. Внутри слоя порядок цветов уже не важен (договорённость: спрайты слоя не должны зависеть друг от друга), и мы вольны сгруппировать.' },
      { title: 'Раскладываем по слоям и цветам', text: 'Два вложенных `Map`: слой → цвет → список. Спрайты 1 (red), 2 (blue), 3 (red), 4 (blue), 5 (red) одного слоя попадут в `red: [1, 3, 5]`, `blue: [2, 4]`. Порядок внутри цвета сохраняется (добавляем по очереди), а цвета идут как встретились: сначала red.', code: 'if (!byColor.has(s.color)) byColor.set(s.color, []);\nbyColor.get(s.color).push(s);' },
      { title: 'Слои по возрастанию — как числа', text: '`[...layers.keys()].sort()` без аргумента сравнивает числа как строки: `\'10\' < \'2\'`. Нужен числовой компаратор `(a, b) => a - b`. Отрицательные слои (−1: подложка) и дробные тоже работают.' },
      { title: 'Присваивать только при смене', text: 'Если последний цвет слоя совпал с первым цветом следующего, лишнее присваивание не нужно: ведётся переменная `current`. Для 200 спрайтов, четырёх цветов и трёх слоёв получается не больше 4 · 3 = 12 присваиваний вместо 200. Какой выигрыш это даёт в миллисекундах — зависит от браузера и видеокарты, это решает профилировщик, а не догадка.' },
    ],
    mistakes: [
      'Отсортировать `sprites` на месте (`sprites.sort(...)`): исходный массив игры потеряет порядок, а тест «массив не меняется» упадёт.',
      '`sort()` слоёв без компаратора: `10` раньше `2`.',
      'Сгруппировать по цвету через все слои: верхний слой окажется под нижним.',
      'Присвоить `fillStyle` перед каждым спрайтом «зато правильно» — это и есть то, что мы оптимизируем.',
      'Забыть `?? 0` у спрайтов без слоя: `undefined` в сортировке превращается в `NaN`-сравнения, порядок непредсказуем.',
    ],
  },
});

export const gcQuiz = quiz({
  id: 'game-opt-gc-quiz',
  level: 'M',
  question: 'В `update` для каждого из 300 врагов вызывается `const dir = normalize({ x: dx, y: dy })`, и функция возвращает новый объект. На слабом телефоне раз в несколько секунд кадр «подвисает» на 20–30 мс. Что делать правильно?',
  options: [
    { text: 'Записать профиль в панели Performance: если на таймлайне видны сборки мусора (GC) вровень с подвисаниями, а аллокации в `normalize` — главные, заменить на версию, пишущую результат в заранее созданный объект (`normalizeInto(out, dx, dy)`), и снова измерить', correct: true, explain: 'Сначала измерение, потом правка, потом снова измерение. Причина подвисаний может быть и другой (долгий `draw`, декодирование картинки), а `normalizeInto` оправдан, если мусор действительно главный: 300 объектов на кадр — 18 000 в секунду.' },
    { text: 'Сразу переписать весь код на классы с методами — классы быстрее обычных объектов', explain: 'Класс не отменяет аллокацию: `new Vec` тоже создаёт объект. Проблема в количестве объектов в горячем цикле, а не в синтаксисе.' },
    { text: 'Вызывать `gc()` вручную после каждого кадра', explain: 'В браузере у страницы нет такой функции (она бывает только в отладочных режимах движка), и принудительная сборка каждый кадр сама подвесила бы игру.' },
    { text: 'Поставить `setTimeout(update, 0)` вместо `requestAnimationFrame`, чтобы сборка мусора успевала между кадрами', explain: 'Время сборки не зависит от способа вызова цикла. Таймер вместо `requestAnimationFrame` добавит рывков: он не привязан к частоте экрана.' },
  ],
});

export const poolQuiz = quiz({
  id: 'game-opt-pool-quiz',
  level: 'M',
  question: 'Где пул объектов оправдан, а где это лишняя сложность?',
  options: [
    { text: 'Оправдан для пуль, частиц, всплывающих цифр урона — их сотни в секунду, они живут доли секунды; не нужен для героя, одной камеры и объектов уровня, создаваемых при загрузке', correct: true, explain: 'Выигрыш пула — в числе объектов за кадр. Один герой создаётся один раз; тысяча частиц взрыва — это тысяча объектов, которые умирают через секунду. Пул добавляет код: `reset`, защиту от двойного `release`, потолок — окупается там, где поток объектов постоянный.' },
    { text: 'Пул нужен для любого объекта в игре: чем больше пулов, тем лучше', explain: 'Каждый пул — дополнительный код и новые виды ошибок (забыли `reset`, вернули объект дважды, держим ссылку на «уже возвращённый» объект). Для редких объектов это чистый убыток.' },
    { text: 'Пул заменяет профилирование: если есть пул, мерить кадр не нужно', explain: 'Пул — один из способов убрать мусор, но не единственная причина подвисаний. Профилировщик показывает, где время на самом деле.' },
    { text: 'Пул нужен только в WebGL; для canvas 2D аллокации бесплатны', explain: 'Сборщик мусора работает с обычными объектами JavaScript в любом режиме: `new` в горячем цикле стоит одинаково, рисуете вы на canvas 2D, WebGL или вообще DOM.' },
  ],
});
