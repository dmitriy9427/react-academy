import { exercise, playground, predict, quiz } from '../../src/data/types';

// Общие куски кода: проверка AABB (урок 05) и детерминированная сцена из движущихся прямоугольников.
const HIT = `
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
`;

const SCENE = `
// Сцена: n прямоугольников со скоростями; одинаковый seed — одинаковая сцена.
function makeBoxes(n, seed, minS = 6, maxS = 14) {
  let s = seed >>> 0 || 1;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const out = [];
  for (let i = 0; i < n; i++) {
    const w = minS + Math.floor(rnd() * (maxS - minS + 1));
    const h = minS + Math.floor(rnd() * (maxS - minS + 1));
    const a = rnd() * Math.PI * 2, sp = 20 + rnd() * 50;
    out.push({ x: Math.floor(rnd() * (width - w)), y: Math.floor(rnd() * (height - h)), w, h, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
  }
  return out;
}
function moveBoxes(list, dt) {
  for (const b of list) {
    b.x += b.vx * dt; b.y += b.vy * dt;
    if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
    if (b.x + b.w > width) { b.x = width - b.w; b.vx = -Math.abs(b.vx); }
    if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
    if (b.y + b.h > height) { b.y = height - b.h; b.vy = -Math.abs(b.vy); }
  }
}
`;

// Помощники тестов: свои имена, чтобы не столкнуться с кодом ученика (код и тесты — в одной области видимости).
const TESTLIB = `
const refHit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
function refBoxes(n, seed, minS = 6, maxS = 14, W = 480, H = 270) {
  let s = seed >>> 0 || 1;
  const rnd = () => (s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296;
  const out = [];
  for (let i = 0; i < n; i++) {
    const w = minS + Math.floor(rnd() * (maxS - minS + 1));
    const h = minS + Math.floor(rnd() * (maxS - minS + 1));
    out.push({ x: Math.floor(rnd() * (W - w)), y: Math.floor(rnd() * (H - h)), w, h });
  }
  return out;
}
function refPairs(boxes) {
  const out = [];
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) if (refHit(boxes[i], boxes[j])) out.push([i, j]);
  return out;
}
const refSort = (pairs) => pairs.map((p) => [Math.min(p[0], p[1]), Math.max(p[0], p[1])]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
`;

// ---------- Песочницы ----------

export const explodePlay = playground({
  id: 'game-bp-explode',
  title: 'Все пары: ↑ — вдвое больше объектов, ↓ — вдвое меньше',
  env: 'game',
  code: `${HIT}${SCENE}
let n = 100;
let boxes = makeBoxes(n, 7);
let checks = 0, hits = new Set();

addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'ArrowUp' && n < 1600) n *= 2;
  else if (e.code === 'ArrowDown' && n > 25) n /= 2;
  else return;
  boxes = makeBoxes(n, 7);
});

runGame({
  update(dt) {
    moveBoxes(boxes, dt);
    // Перебор: каждая пара один раз (j начинается с i + 1).
    checks = 0;
    hits = new Set();
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        checks++;
        if (overlaps(boxes[i], boxes[j])) { hits.add(i); hits.add(j); }
      }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    boxes.forEach((b, i) => {
      ctx.fillStyle = hits.has(i) ? '#ef4444' : '#64748b';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    ctx.fillStyle = 'rgba(16,19,26,0.8)';
    ctx.fillRect(0, 0, width, 58);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('объектов n = ' + n + '   (щёлкни по холсту, потом ↑ / ↓)', 10, 18);
    ctx.fillText('проверок за шаг: n·(n−1)/2 = ' + checks.toLocaleString('ru-RU') + ',  за секунду (60 шагов): ' + (checks * 60).toLocaleString('ru-RU'), 10, 36);
    ctx.fillText('объектов, которые правда пересекаются: ' + hits.size, 10, 54);
  },
});
`,
});

export const sapPlay = playground({
  id: 'game-bp-sap',
  title: 'Sweep and prune по шагам: линия идёт слева направо',
  env: 'game',
  code: `${HIT}
// Пять прямоугольников из текста урока (A…E) и ещё пять. Внизу — их тени на оси x.
const names = 'ABCDEFGHIJ';
const boxes = [
  { x: 10, y: 10, w: 30, h: 20 }, { x: 30, y: 60, w: 30, h: 20 }, { x: 50, y: 15, w: 20, h: 20 },
  { x: 65, y: 25, w: 30, h: 20 }, { x: 120, y: 20, w: 20, h: 20 },
  { x: 160, y: 90, w: 60, h: 25 }, { x: 200, y: 40, w: 25, h: 60 }, { x: 215, y: 120, w: 40, h: 30 },
  { x: 300, y: 30, w: 30, h: 30 }, { x: 310, y: 100, w: 30, h: 30 },
];
const S = 1.2; // масштаб рисования
const order = boxes.map((_, i) => i).sort((a, b) => boxes[a].x - boxes[b].x);
let step = 0, active = [], checked = [], removed = [], timer = 0, paused = false;

function doStep() {
  if (step >= order.length) { step = 0; active = []; checked = []; removed = []; return; }
  const i = order[step], b = boxes[i];
  removed = active.filter((j) => boxes[j].x + boxes[j].w <= b.x);
  active = active.filter((j) => boxes[j].x + boxes[j].w > b.x);
  checked = active.map((j) => ({ j, hit: overlaps(boxes[j], b) }));
  active.push(i);
  step++;
}
addEventListener('keydown', (e) => {
  if (e.code === 'Space') paused = !paused;
  if (e.code === 'ArrowRight') { paused = true; doStep(); }
});

runGame({
  update(dt) {
    if (paused) return;
    timer += dt;
    if (timer > 1.2) { timer = 0; doStep(); }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const cur = step > 0 ? order[step - 1] : -1;
    boxes.forEach((b, i) => {
      const isActive = active.includes(i);
      ctx.fillStyle = i === cur ? '#3b82f6' : isActive ? '#0e7490' : '#334155';
      ctx.fillRect(b.x * S, b.y * S, b.w * S, b.h * S);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '12px sans-serif';
      ctx.fillText(names[i], b.x * S + 3, b.y * S + 13);
      // тень на оси x
      const lane = 190 + (i % 5) * 9;
      ctx.fillStyle = isActive ? '#22d3ee' : '#475569';
      ctx.fillRect(b.x * S, lane, b.w * S, 5);
    });
    for (const c of checked) {
      const a = boxes[c.j], b = boxes[cur];
      ctx.strokeStyle = c.hit ? '#ef4444' : '#eab308';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo((a.x + a.w / 2) * S, (a.y + a.h / 2) * S);
      ctx.lineTo((b.x + b.w / 2) * S, (b.y + b.h / 2) * S);
      ctx.stroke();
    }
    if (cur >= 0) {
      ctx.strokeStyle = '#3b82f6';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(boxes[cur].x * S, 0);
      ctx.lineTo(boxes[cur].x * S, 236);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '12px sans-serif';
    const txt = cur < 0 ? 'старт: порядок по левому краю ' + order.map((i) => names[i]).join(' ')
      : 'шаг ' + step + ': ' + names[cur] + (removed.length ? ', выбыли ' + removed.map((i) => names[i]).join(' ') : '') +
        ', проверки: ' + (checked.length ? checked.map((c) => names[c.j] + names[cur] + (c.hit ? ' — удар' : ' — мимо по y')).join(', ') : 'нет');
    ctx.fillText(txt, 10, 252);
    ctx.fillText('активные (тень ещё не кончилась): ' + (active.map((i) => names[i]).join(' ') || '—') + '    Пробел — пауза, → — шаг', 10, 266);
  },
});
`,
});

export const gridPlay = playground({
  id: 'game-bp-grid',
  title: 'Сетка: клавиши 1–6 меняют размер ячейки',
  env: 'game',
  code: `${HIT}${SCENE}
const SIZES = [8, 16, 24, 32, 64, 128];
let size = 24;
const boxes = makeBoxes(300, 3);
let cells = new Map(), checks = 0, raw = 0, inserts = 0, hits = new Set();

addEventListener('keydown', (e) => {
  const k = Number(e.key);
  if (k >= 1 && k <= SIZES.length) size = SIZES[k - 1];
});

runGame({
  update(dt) {
    moveBoxes(boxes, dt);
    cells = new Map(); inserts = 0;
    boxes.forEach((b, i) => {
      for (let cy = Math.floor(b.y / size); cy <= Math.floor((b.y + b.h) / size); cy++)
        for (let cx = Math.floor(b.x / size); cx <= Math.floor((b.x + b.w) / size); cx++) {
          const key = cx + ',' + cy;
          if (!cells.has(key)) cells.set(key, []);
          cells.get(key).push(i);
          inserts++;
        }
    });
    const seen = new Set();
    checks = 0; raw = 0; hits = new Set();
    for (const list of cells.values())
      for (let a = 0; a < list.length; a++)
        for (let b = a + 1; b < list.length; b++) {
          raw++;
          const i = Math.min(list[a], list[b]), j = Math.max(list[a], list[b]);
          if (seen.has(i * 1000 + j)) continue;
          seen.add(i * 1000 + j);
          checks++;
          if (overlaps(boxes[i], boxes[j])) { hits.add(i); hits.add(j); }
        }
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    for (const [key, list] of cells) {
      if (list.length < 2) continue;
      const [cx, cy] = key.split(',').map(Number);
      ctx.fillStyle = 'rgba(59,130,246,' + Math.min(0.5, 0.1 * (list.length - 1)) + ')';
      ctx.fillRect(cx * size, cy * size, size, size);
    }
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    for (let x = size; x < width; x += size) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); }
    for (let y = size; y < height; y += size) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); }
    ctx.stroke();
    boxes.forEach((b, i) => {
      ctx.fillStyle = hits.has(i) ? '#ef4444' : '#94a3b8';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    ctx.fillStyle = 'rgba(16,19,26,0.85)';
    ctx.fillRect(0, 0, width, 40);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px sans-serif';
    ctx.fillText('ячейка ' + size + ' px (клавиши 1–6: 8 16 24 32 64 128)   все пары: ' + (300 * 299 / 2).toLocaleString('ru-RU'), 10, 16);
    ctx.fillText('записей в ячейки: ' + inserts + '   пар в ячейках: ' + raw + '   проверок без повторов: ' + checks + '   сумма работы: ' + (inserts + raw), 10, 33);
  },
});
`,
});

export const quadPlay = playground({
  id: 'game-bp-quad',
  title: 'Quadtree: щелчок добавляет кучку объектов, Q — где хранить объекты на границе',
  env: 'game',
  code: `${HIT}${SCENE}
const CAP = 4, MAX_DEPTH = 6;
let boxes = makeBoxes(40, 11);
let mode = 'parent'; // 'parent' — объект на границе остаётся в родителе; 'leaves' — во все листья
let root, checks = 0, nodes = 0;

const node = (x, y, w, h, depth) => ({ x, y, w, h, depth, items: [], kids: null });
const fits = (n, b) => b.x >= n.x && b.y >= n.y && b.x + b.w <= n.x + n.w && b.y + b.h <= n.y + n.h;

function split(n) {
  const hw = n.w / 2, hh = n.h / 2, d = n.depth + 1;
  n.kids = [node(n.x, n.y, hw, hh, d), node(n.x + hw, n.y, hw, hh, d), node(n.x, n.y + hh, hw, hh, d), node(n.x + hw, n.y + hh, hw, hh, d)];
  nodes += 4;
}
function insert(n, i) {
  const b = boxes[i];
  if (mode === 'leaves') {
    if (!overlaps(n, b)) return;
    if (n.kids) { for (const k of n.kids) insert(k, i); return; }
    n.items.push(i);
    if (n.items.length > CAP && n.depth < MAX_DEPTH) {
      split(n);
      const old = n.items; n.items = [];
      for (const j of old) for (const k of n.kids) insert(k, j);
    }
    return;
  }
  if (n.kids) {
    const k = n.kids.find((c) => fits(c, b));
    if (k) return insert(k, i);
    n.items.push(i);
    return;
  }
  n.items.push(i);
  if (n.items.length > CAP && n.depth < MAX_DEPTH) {
    split(n);
    const old = n.items; n.items = [];
    for (const j of old) {
      const k = n.kids.find((c) => fits(c, boxes[j]));
      if (k) insert(k, j); else n.items.push(j);
    }
  }
}
function each(n, fn) { fn(n); if (n.kids) for (const k of n.kids) each(k, fn); }

// Пары: объект узла — с объектами своего узла и всех узлов под ним (родитель видит всех потомков).
function countChecks() {
  if (mode === 'leaves') {
    const seen = new Set();
    each(root, (n) => {
      for (let a = 0; a < n.items.length; a++)
        for (let b = a + 1; b < n.items.length; b++) seen.add(Math.min(n.items[a], n.items[b]) * 10000 + Math.max(n.items[a], n.items[b]));
    });
    return seen.size;
  }
  let c = 0;
  const below = (n) => { let s = 0; each(n, (m) => (s += m.items.length)); return s; };
  each(root, (n) => {
    const k = n.items.length;
    c += (k * (k - 1)) / 2 + k * (below(n) - k);
  });
  return c;
}

function rebuild() {
  nodes = 1;
  root = node(0, 0, width, height, 0);
  boxes.forEach((_, i) => insert(root, i));
  checks = countChecks();
}
rebuild();

addEventListener('mousedown', (e) => {
  for (let i = 0; i < 12; i++) {
    const w = 6 + Math.floor(Math.random() * 8), h = 6 + Math.floor(Math.random() * 8);
    boxes.push({ x: Math.max(0, Math.min(width - w, e.x + (Math.random() - 0.5) * 50)), y: Math.max(0, Math.min(height - h, e.y + (Math.random() - 0.5) * 50)), w, h, vx: (Math.random() - 0.5) * 30, vy: (Math.random() - 0.5) * 30 });
  }
});
addEventListener('keydown', (e) => {
  if (e.code === 'KeyQ') mode = mode === 'parent' ? 'leaves' : 'parent';
  if (e.code === 'KeyC') boxes = makeBoxes(40, 11);
});

runGame({
  update(dt) {
    moveBoxes(boxes, dt);
    rebuild();
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const upper = new Set();
    each(root, (n) => {
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(n.x + 0.5, n.y + 0.5, n.w - 1, n.h - 1);
      if (n.kids && mode === 'parent') n.items.forEach((i) => upper.add(i));
    });
    boxes.forEach((b, i) => {
      ctx.fillStyle = upper.has(i) ? '#a855f7' : '#94a3b8';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    const n = boxes.length;
    ctx.fillStyle = 'rgba(16,19,26,0.85)';
    ctx.fillRect(0, 0, width, 40);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px sans-serif';
    ctx.fillText('объектов ' + n + ', узлов ' + nodes + ', проверок пар ' + checks + ' из ' + (n * (n - 1) / 2) + '   (щелчок — +12, C — сброс)', 10, 16);
    ctx.fillText(mode === 'parent' ? 'Q: объект на границе остаётся в родителе (фиолетовые) и проверяется со всеми под ним' : 'Q: объект на границе кладётся во все листья, повторы пар отсекаются', 10, 33);
  },
});
`,
});

// ---------- Задачи ----------

export const allPairsTask = exercise({
  id: 'game-bp-all-pairs',
  title: 'Все пары: сколько их и как перебрать каждую один раз',
  level: 'J',
  env: 'game',
  starter: `
/**
 * pairCount(n) — сколько разных пар можно составить из n объектов (пара {A, B} — то же, что {B, A}).
 * allPairs(boxes) — перебор всех пар. Возвращает { pairs, checks }:
 *   pairs  — массив [i, j] (индексы в boxes, i < j) тех, что пересекаются; по возрастанию i, потом j;
 *   checks — сколько раз вызвана overlaps.
 * Объект сам с собой не сравнивается, каждая пара — ровно один раз.
 */
${HIT}
function pairCount(n) {
  // твой код
}

function allPairs(boxes) {
  // твой код
}
`,
  solution: `
${HIT}
function pairCount(n) {
  return (n * (n - 1)) / 2;
}

function allPairs(boxes) {
  const pairs = [];
  let checks = 0;
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++) {
      checks++;
      if (overlaps(boxes[i], boxes[j])) pairs.push([i, j]);
    }
  return { pairs, checks };
}
`,
  demo: `${SCENE}
const demoBoxes = makeBoxes(150, 5);
let demoRes = { pairs: [], checks: 0 };
runGame({
  update(dt) { moveBoxes(demoBoxes, dt); demoRes = allPairs(demoBoxes); },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const hit = new Set();
    for (const [i, j] of demoRes.pairs) { hit.add(i); hit.add(j); }
    demoBoxes.forEach((b, i) => {
      ctx.fillStyle = hit.has(i) ? '#ef4444' : '#64748b';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('150 объектов: проверок ' + demoRes.checks + ' (pairCount = ' + pairCount(150) + '), пересечений ' + demoRes.pairs.length, 10, 18);
  },
});
`,
  tests: `${TESTLIB}
it('pairCount: 1, 2, 3, 10, 1000 объектов', () => {
  expect([1, 2, 3, 10, 1000].map(pairCount)).toEqual([0, 1, 3, 45, 499500]);
  expect(pairCount(0) == 0).toBe(true);
});
it('четыре прямоугольника: пересекаются 0–1 и 2–3, проверок 6', () => {
  const r = allPairs([
    { x: 0, y: 0, w: 20, h: 20 }, { x: 10, y: 10, w: 20, h: 20 },
    { x: 100, y: 0, w: 20, h: 20 }, { x: 110, y: 5, w: 20, h: 20 },
  ]);
  expect(r.pairs).toEqual([[0, 1], [2, 3]]);
  expect(r.checks).toBe(6);
});
it('касание — не пересечение; объект сам с собой не пара', () => {
  const r = allPairs([{ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }]);
  expect(r.pairs).toEqual([]);
  expect(r.checks).toBe(1);
  expect(allPairs([{ x: 0, y: 0, w: 10, h: 10 }])).toEqual({ pairs: [], checks: 0 });
});
it('80 случайных: те же пары, что у эталона, и проверок ровно pairCount(80) = 3160', () => {
  const boxes = refBoxes(80, 3, 10, 30);
  const r = allPairs(boxes);
  expect(r.pairs).toEqual(refPairs(boxes));
  expect(r.checks).toBe(3160);
});
`,
  hints: [
    'Сколько пар у первого объекта? n − 1. У второго — n − 2 новых (с первым он уже в паре). Сложи: (n − 1) + (n − 2) + … + 1.',
    'Внутренний цикл начинай с j = i + 1 — так пара не повторится и объект не встретится сам с собой.',
  ],
  walkthrough: {
    steps: [
      { title: 'Формула', text: 'Каждый из n объектов можно поставить в пару с n − 1 остальными: n·(n − 1). Но так каждая пара посчитана дважды — (A, B) и (B, A). Делим на 2: n·(n − 1)/2. Для 1000 — 1000·999/2 = 499 500.' },
      { title: 'Перебор', text: 'Два вложенных цикла, внутренний — с i + 1: пары (0,1), (0,2)… (1,2)… — каждая один раз, сами с собой — никогда. Порядок получается как раз «по i, потом по j».', code: `for (let i = 0; i < boxes.length; i++)\n  for (let j = i + 1; j < boxes.length; j++) {\n    checks++;\n    if (overlaps(boxes[i], boxes[j])) pairs.push([i, j]);\n  }` },
      { title: 'Почему это плохо', text: 'Число проверок растёт как квадрат: вдвое больше объектов — вчетверо больше работы. 150 объектов — 11 175 проверок за шаг, 1000 — почти полмиллиона. Остальной урок — как не проверять пары, которые заведомо далеко.' },
    ],
    mistakes: [
      'Внутренний цикл с j = 0 — каждая пара дважды, плюс объект с самим собой (он всегда «пересекается»).',
      'Считать checks только при попадании — тогда это число пересечений, а не работы.',
      'pairCount через n * n / 2 — для 10 даст 50 вместо 45.',
    ],
  },
});

export const cellsTask = exercise({
  id: 'game-bp-cells',
  title: 'Ячейки сетки: номер, диапазон и ключ',
  level: 'J',
  env: 'game',
  starter: `
/**
 * Сетка из квадратных ячеек size × size; ячейка (0, 0) — от 0 до size по обеим осям. Мир может уходить в минус.
 * cellOf(v, size)        — номер ячейки по одной оси для координаты v.
 * cellRange(box, size)   — { x0, y0, x1, y1 }: ячейки, которые накрывает прямоугольник { x, y, w, h }:
 *                          от ячейки левого/верхнего края до ячейки правого/нижнего края (x + w, y + h) включительно.
 * cellKey(cx, cy)        — ключ ячейки для Map: у разных ячеек разный.
 */
function cellOf(v, size) {
  // твой код
}

function cellRange(box, size) {
  // твой код
}

function cellKey(cx, cy) {
  // твой код
}
`,
  solution: `
function cellOf(v, size) {
  return Math.floor(v / size);
}

function cellRange(box, size) {
  return {
    x0: cellOf(box.x, size),
    y0: cellOf(box.y, size),
    x1: cellOf(box.x + box.w, size),
    y1: cellOf(box.y + box.h, size),
  };
}

function cellKey(cx, cy) {
  return cx + ',' + cy;
}
`,
  demo: `
// Прямоугольник ездит за мышью; подсвечены ячейки, которые он накрывает, и их ключи.
const SIZE = 48;
const demoBox = { x: 100, y: 80, w: 70, h: 40 };
runGame({
  update() { demoBox.x = mouse.x - demoBox.w / 2; demoBox.y = mouse.y - demoBox.h / 2; },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const r = cellRange(demoBox, SIZE) || { x0: 0, y0: 0, x1: -1, y1: -1 };
    const keys = [];
    for (let cy = r.y0; cy <= r.y1; cy++)
      for (let cx = r.x0; cx <= r.x1; cx++) {
        ctx.fillStyle = 'rgba(56,189,248,0.25)';
        ctx.fillRect(cx * SIZE, cy * SIZE, SIZE, SIZE);
        keys.push(String(cellKey(cx, cy)));
      }
    ctx.strokeStyle = '#334155';
    ctx.beginPath();
    for (let x = 0; x < width; x += SIZE) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); }
    for (let y = 0; y < height; y += SIZE) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); }
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(demoBox.x, demoBox.y, demoBox.w, demoBox.h);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('ячейки ' + keys.length + ': ' + keys.join('  '), 8, height - 10);
  },
});
`,
  tests: `
it('cellOf: целые деления и граница', () => {
  expect(cellOf(0, 32)).toBe(0);
  expect(cellOf(31.9, 32)).toBe(0);
  expect(cellOf(32, 32)).toBe(1);
  expect(cellOf(100, 50)).toBe(2);
});
it('cellOf: отрицательные координаты — ячейка −1, а не 0', () => {
  expect(cellOf(-5, 32)).toBe(-1);
  expect(cellOf(-32, 32)).toBe(-1);
  expect(cellOf(-33, 32)).toBe(-2);
});
it('cellRange: прямоугольник на стыке четырёх ячеек', () => {
  expect(cellRange({ x: 90, y: 40, w: 20, h: 20 }, 50)).toEqual({ x0: 1, y0: 0, x1: 2, y1: 1 });
});
it('cellRange: маленький внутри одной ячейки и большой на много ячеек', () => {
  expect(cellRange({ x: 5, y: 5, w: 10, h: 10 }, 32)).toEqual({ x0: 0, y0: 0, x1: 0, y1: 0 });
  expect(cellRange({ x: -10, y: 0, w: 200, h: 20 }, 64)).toEqual({ x0: -1, y0: 0, x1: 2, y1: 0 });
});
it('cellKey: (1, 23) и (12, 3) — разные ключи', () => {
  expect(cellKey(1, 23)).not.toBe(cellKey(12, 3));
  expect(cellKey(-1, 2)).not.toBe(cellKey(1, -2));
});
it('cellKey: все ячейки квадрата от −20 до 20 различаются, и один и тот же ключ для одной ячейки', () => {
  const keys = new Set();
  for (let x = -20; x <= 20; x++) for (let y = -20; y <= 20; y++) keys.add(cellKey(x, y));
  expect(keys.size).toBe(41 * 41);
  expect(cellKey(3, 4)).toBe(cellKey(3, 4));
});
`,
  hints: [
    'Math.floor округляет вниз, к минус бесконечности: Math.floor(−0,16) = −1. А Math.trunc и `| 0` отбрасывают дробь к нулю — и −5 попадёт в ячейку 0 вместе с +5.',
    'Ключ "1" + "23" и "12" + "3" — одна и та же строка "123". Нужен разделитель или числовая формула без совпадений.',
  ],
  walkthrough: {
    steps: [
      { title: 'Номер ячейки', text: 'Ячейка — это сколько целых size уложилось до координаты: Math.floor(v / size). 100 / 50 = 2 → ячейка 2 (от 100 до 150). Для −5: −5 / 32 = −0,16, вниз — это −1: ячейка от −32 до 0. Math.trunc дал бы 0, и ячейка 0 оказалась бы вдвое шире остальных — объекты по обе стороны от нуля смешались бы.' },
      { title: 'Диапазон', text: 'Левая и правая стороны — две координаты, у каждой своя ячейка. Прямоугольник x 90…110 при size 50: cellOf(90) = 1, cellOf(110) = 2 — две колонки. По y 40…60 — строки 0 и 1. Итого 4 ячейки: объект на стыке живёт в нескольких.', code: `x0: cellOf(box.x, size), x1: cellOf(box.x + box.w, size)` },
      { title: 'Ключ', text: 'Map сравнивает ключи по значению только для строк и чисел; массив [1, 2] как ключ не сработает (каждый массив — новый объект). Строка с разделителем cx + "," + cy проста и не путает (1, 23) с (12, 3). Числовые ключи быстрее — о них в уроке.' },
    ],
    mistakes: [
      'Math.trunc или `| 0` вместо Math.floor — ошибка видна только в отрицательных координатах, т. е. проявляется, когда камера уезжает влево или вверх.',
      'Ключ без разделителя: "" + cx + cy.',
      'Ключ-массив [cx, cy] в Map — каждый раз новый объект, get никогда ничего не находит.',
      'Правая ячейка через cellOf(box.x + box.w − 1) — работает для целых координат, но не для дробных: объект 10,5…20,7 потеряет кусок.',
    ],
  },
});

export const sapTask = exercise({
  id: 'game-bp-sap-task',
  title: 'Sweep and prune: сортировка и список активных',
  level: 'M',
  env: 'game',
  starter: `
/**
 * sweepAndPrune(boxes) → { pairs, checks }
 *   Отсортировать объекты по левому краю (x) и пройти слева направо со списком «активных» — тех, чья тень на оси x
 *   ещё не кончилась. Вызывать overlaps только для пар, чьи тени на x перекрываются (касание — не перекрытие).
 *   pairs  — пересекающиеся [i, j], i < j — индексы в ИСХОДНОМ массиве, по возрастанию i, потом j.
 *   checks — сколько раз вызвана overlaps.
 *   Исходный массив boxes не менять (не сортировать его на месте).
 */
${HIT}
function sweepAndPrune(boxes) {
  // твой код
}
`,
  solution: `
${HIT}
function sweepAndPrune(boxes) {
  const order = boxes.map((_, i) => i).sort((a, b) => boxes[a].x - boxes[b].x);
  const active = [];
  const pairs = [];
  let checks = 0;
  for (const i of order) {
    const b = boxes[i];
    // Убрать тех, чья тень кончилась до начала b: с ним и со всеми правее они уже не перекрываются по x.
    for (let k = active.length - 1; k >= 0; k--) {
      const a = boxes[active[k]];
      if (a.x + a.w <= b.x) active.splice(k, 1);
    }
    for (const j of active) {
      checks++;
      if (overlaps(boxes[j], b)) pairs.push(i < j ? [i, j] : [j, i]);
    }
    active.push(i);
  }
  pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  return { pairs, checks };
}
`,
  demo: `${SCENE}
const demoBoxes = makeBoxes(300, 9);
let demoRes = { pairs: [], checks: 0 };
runGame({
  update(dt) { moveBoxes(demoBoxes, dt); demoRes = sweepAndPrune(demoBoxes) || demoRes; },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const hit = new Set();
    for (const [i, j] of demoRes.pairs) { hit.add(i); hit.add(j); }
    // полоса тени x у первого объекта: всё, что в ней, — его кандидаты
    const f = demoBoxes[0];
    ctx.fillStyle = 'rgba(56,189,248,0.15)';
    ctx.fillRect(f.x, 0, f.w, height);
    demoBoxes.forEach((b, i) => {
      ctx.fillStyle = i === 0 ? '#3b82f6' : hit.has(i) ? '#ef4444' : '#64748b';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText('300 объектов: все пары 44 850, sweep and prune — ' + demoRes.checks + ', пересечений ' + demoRes.pairs.length, 10, 18);
  },
});
`,
  tests: `${TESTLIB}
it('пять прямоугольников из урока: 3 проверки вместо 10, удар C–D', () => {
  const boxes = [
    { x: 10, y: 10, w: 30, h: 20 }, { x: 30, y: 60, w: 30, h: 20 }, { x: 50, y: 15, w: 20, h: 20 },
    { x: 65, y: 25, w: 30, h: 20 }, { x: 120, y: 20, w: 20, h: 20 },
  ];
  expect(sweepAndPrune(boxes)).toEqual({ pairs: [[2, 3]], checks: 3 });
});
it('индексы — из исходного массива, массив не отсортирован на месте', () => {
  const boxes = [{ x: 100, y: 0, w: 20, h: 20 }, { x: 0, y: 0, w: 10, h: 10 }, { x: 110, y: 5, w: 20, h: 20 }];
  const copy = JSON.stringify(boxes);
  expect(sweepAndPrune(boxes).pairs).toEqual([[0, 2]]);
  expect(JSON.stringify(boxes)).toBe(copy);
});
it('касание по x — не перекрытие: такую пару даже не проверяют', () => {
  const r = sweepAndPrune([{ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }, { x: 20, y: 0, w: 10, h: 10 }]);
  expect(r).toEqual({ pairs: [], checks: 0 });
});
it('одинаковый левый край — пара проверяется', () => {
  const r = sweepAndPrune([{ x: 5, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }]);
  expect(r).toEqual({ pairs: [[0, 1]], checks: 1 });
});
it('400 случайных: те же пары, что у перебора; проверок ровно столько, сколько пар с перекрытием по x', () => {
  const boxes = refBoxes(400, 21);
  let xs = 0;
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (boxes[i].x < boxes[j].x + boxes[j].w && boxes[j].x < boxes[i].x + boxes[i].w) xs++;
  const r = sweepAndPrune(boxes);
  expect(r.pairs).toEqual(refPairs(boxes));
  expect(r.checks).toBe(xs);
  expect(r.checks * 10).toBeLessThan(400 * 399 / 2);
});
`,
  hints: [
    'Сортируй не сами объекты, а массив индексов: boxes.map((_, i) => i).sort((a, b) => boxes[a].x − boxes[b].x).',
    'Перед проверкой нового объекта b выкинь из активных тех, у кого a.x + a.w <= b.x: дальше все объекты ещё правее, с ними a тоже не перекроется.',
    'Индекс нового объекта может быть меньше индекса активного — пару записывай как [min, max], а в конце отсортируй pairs.',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Если тени двух объектов на оси x не перекрываются — объекты точно не пересекаются, y можно не смотреть. После сортировки по левому краю перекрывающиеся тени идут подряд, и для каждого объекта достаточно помнить тех, чья тень ещё «тянется» — список активных.' },
      { title: 'Проход', text: 'Для очередного b: выбросить из активных всех, чья правая сторона ≤ b.x (с b и всеми дальше они уже не встретятся); с остальными проверить полное пересечение; добавить b в активные. На примере A…E: A; B проверяется с A (мимо по y); при C выбывает A, C–B мимо; при D выбывает B, C–D — удар; при E выбывают C и D. Три проверки вместо десяти.', code: `for (const i of order) {\n  const b = boxes[i];\n  for (let k = active.length - 1; k >= 0; k--)\n    if (boxes[active[k]].x + boxes[active[k]].w <= b.x) active.splice(k, 1);\n  for (const j of active) { checks++; if (overlaps(boxes[j], b)) pairs.push(i < j ? [i, j] : [j, i]); }\n  active.push(i);\n}` },
      { title: 'Сколько стоит', text: 'Сортировка — n·log n, проход — n плюс число пар с перекрытием по x. В игре объекты между кадрами сдвигаются мало, порядок почти тот же, и сортировка вставками по прошлому порядку идёт почти за n. Плохой случай — все объекты в одной полосе x (столбом): тогда перекрываются почти все тени, и способ вырождается в перебор.' },
    ],
    mistakes: [
      'boxes.sort(...) — сортирует исходный массив на месте: индексы в pairs перестают совпадать с тем, что знает остальная игра.',
      'Удалять из активных по условию a.x + a.w < b.x (строго) — касающиеся тени остаются, лишние проверки (тест считает checks).',
      'Удалять элементы массива, перебирая его вперёд с splice — пропускается следующий элемент. Перебирай с конца или собирай новый массив.',
      'Сравнивать только с последним активным — теряются пары с объектами, начавшимися раньше.',
    ],
  },
});

export const hashTask = exercise({
  id: 'game-bp-hash',
  title: '🔧 Spatial hash: insert, query, pairs без повторов',
  level: 'S',
  env: 'game',
  starter: `
/**
 * createSpatialHash(cellSize) — сетка ячеек cellSize × cellSize в Map (мир без границ, координаты могут быть < 0).
 *   insert(id, box) — запомнить объект и положить его id во ВСЕ ячейки, которые накрывает box:
 *                     от Math.floor(x / size) до Math.floor((x + w) / size) включительно, так же по y.
 *   query(box)      — массив id объектов из ячеек, которые накрывает box, без повторов (порядок любой).
 *                     Это кандидаты: проверять пересечение не нужно.
 *   pairs()         — { pairs, checks }: пересекающиеся [i, j] (i < j, по возрастанию i, потом j);
 *                     checks — сколько раз вызвана overlaps. Каждую пару-кандидата проверять один раз,
 *                     даже если она встретилась в нескольких ячейках.
 *   clear()         — убрать всё (сетку пересобирают каждый кадр).
 * id — неотрицательные целые числа.
 */
${HIT}
function createSpatialHash(cellSize) {
  // твой код
}
`,
  solution: `
${HIT}
function createSpatialHash(cellSize) {
  const cells = new Map();
  const boxes = new Map();
  const range = (b) => ({
    x0: Math.floor(b.x / cellSize), y0: Math.floor(b.y / cellSize),
    x1: Math.floor((b.x + b.w) / cellSize), y1: Math.floor((b.y + b.h) / cellSize),
  });
  return {
    insert(id, box) {
      boxes.set(id, box);
      const r = range(box);
      for (let cy = r.y0; cy <= r.y1; cy++)
        for (let cx = r.x0; cx <= r.x1; cx++) {
          const key = cx + ',' + cy;
          let list = cells.get(key);
          if (!list) cells.set(key, (list = []));
          list.push(id);
        }
    },
    query(box) {
      const out = new Set();
      const r = range(box);
      for (let cy = r.y0; cy <= r.y1; cy++)
        for (let cx = r.x0; cx <= r.x1; cx++) for (const id of cells.get(cx + ',' + cy) ?? []) out.add(id);
      return [...out];
    },
    pairs() {
      const seen = new Set();
      const pairs = [];
      let checks = 0;
      for (const list of cells.values())
        for (let a = 0; a < list.length; a++)
          for (let b = a + 1; b < list.length; b++) {
            const i = Math.min(list[a], list[b]), j = Math.max(list[a], list[b]);
            const key = i + ',' + j;
            if (seen.has(key)) continue;
            seen.add(key);
            checks++;
            if (overlaps(boxes.get(i), boxes.get(j))) pairs.push([i, j]);
          }
      pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      return { pairs, checks };
    },
    clear() {
      cells.clear();
      boxes.clear();
    },
  };
}
`,
  demo: `${SCENE}
const demoBoxes = makeBoxes(400, 13);
const SIZES = [8, 16, 24, 32, 64, 128];
let demoSize = 24, demoHash = createSpatialHash(demoSize), demoRes = { pairs: [], checks: 0 };
addEventListener('keydown', (e) => {
  const k = Number(e.key);
  if (k >= 1 && k <= 6) { demoSize = SIZES[k - 1]; demoHash = createSpatialHash(demoSize); }
});
runGame({
  update(dt) {
    moveBoxes(demoBoxes, dt);
    demoHash.clear();
    demoBoxes.forEach((b, i) => demoHash.insert(i, b));
    demoRes = demoHash.pairs() || demoRes;
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    for (let x = demoSize; x < width; x += demoSize) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); }
    for (let y = demoSize; y < height; y += demoSize) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); }
    ctx.stroke();
    const hit = new Set();
    for (const [i, j] of demoRes.pairs) { hit.add(i); hit.add(j); }
    const near = new Set(demoHash.query({ x: mouse.x - 20, y: mouse.y - 20, w: 40, h: 40 }) || []);
    demoBoxes.forEach((b, i) => {
      ctx.fillStyle = hit.has(i) ? '#ef4444' : near.has(i) ? '#38bdf8' : '#64748b';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(mouse.x - 20, mouse.y - 20, 40, 40);
    ctx.fillStyle = 'rgba(16,19,26,0.85)';
    ctx.fillRect(0, 0, width, 22);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px sans-serif';
    ctx.fillText('400 объектов, ячейка ' + demoSize + ' (1–6): проверок ' + demoRes.checks + ' из 79 800, пересечений ' + demoRes.pairs.length + ', query у мыши: ' + near.size, 8, 15);
  },
});
`,
  tests: `${TESTLIB}
it('объект на стыке четырёх ячеек находится запросом из любой из них', () => {
  const h = createSpatialHash(50);
  h.insert(7, { x: 90, y: 40, w: 20, h: 20 });
  for (const q of [{ x: 60, y: 10, w: 5, h: 5 }, { x: 140, y: 10, w: 5, h: 5 }, { x: 60, y: 80, w: 5, h: 5 }, { x: 140, y: 80, w: 5, h: 5 }])
    expect(h.query(q)).toEqual([7]);
  expect(h.query({ x: 200, y: 200, w: 10, h: 10 })).toEqual([]);
});
it('query без повторов, даже если объекты в нескольких общих ячейках', () => {
  const h = createSpatialHash(32);
  h.insert(1, { x: 0, y: 0, w: 100, h: 100 });
  h.insert(2, { x: 10, y: 10, w: 80, h: 80 });
  expect(h.query({ x: 0, y: 0, w: 100, h: 100 }).sort((a, b) => a - b)).toEqual([1, 2]);
});
it('пара в двух ячейках проверяется один раз', () => {
  const h = createSpatialHash(50);
  h.insert(0, { x: 45, y: 10, w: 10, h: 10 });
  h.insert(1, { x: 48, y: 12, w: 10, h: 10 });
  expect(h.pairs()).toEqual({ pairs: [[0, 1]], checks: 1 });
});
it('отрицательные координаты: объекты слева от нуля не смешиваются с правыми', () => {
  const h = createSpatialHash(32);
  h.insert(0, { x: -20, y: 0, w: 10, h: 10 });
  h.insert(1, { x: 5, y: 0, w: 10, h: 10 });
  expect(h.pairs().checks).toBe(0);
  expect(h.query({ x: -30, y: 0, w: 5, h: 5 })).toEqual([0]);
});
it('id больше индекса и в любом порядке: пары по возрастанию, i < j', () => {
  const h = createSpatialHash(40);
  h.insert(30, { x: 0, y: 0, w: 20, h: 20 });
  h.insert(4, { x: 10, y: 10, w: 20, h: 20 });
  h.insert(12, { x: 200, y: 0, w: 10, h: 10 });
  expect(h.pairs().pairs).toEqual([[4, 30]]);
});
it('clear убирает всё', () => {
  const h = createSpatialHash(32);
  h.insert(0, { x: 0, y: 0, w: 10, h: 10 });
  h.insert(1, { x: 5, y: 5, w: 10, h: 10 });
  h.clear();
  expect(h.query({ x: 0, y: 0, w: 50, h: 50 })).toEqual([]);
  expect(h.pairs()).toEqual({ pairs: [], checks: 0 });
});
it('500 случайных, ячейка 24: те же пары, что у перебора, проверок меньше 2 % от всех пар', () => {
  const boxes = refBoxes(500, 5);
  const h = createSpatialHash(24);
  boxes.forEach((b, i) => h.insert(i, b));
  const r = h.pairs();
  expect(r.pairs).toEqual(refPairs(boxes));
  expect(r.checks).toBeLessThan(0.02 * 500 * 499 / 2);
});
`,
  hints: [
    'Внутри — два Map: ячейка → массив id, и id → box (pairs должен знать прямоугольники).',
    'В query собирай id в Set и верни [...set]: объект из двух ячеек иначе попадёт дважды.',
    'В pairs пара из ячейки может уже встречаться в другой ячейке. Запоминай проверенные пары ключом min + "," + max и пропускай повторы до вызова overlaps.',
  ],
  walkthrough: {
    steps: [
      { title: 'Хранение', text: 'Map ячеек: ключ "cx,cy" → массив id. Ячейки, где никого нет, не хранятся вовсе — поэтому сетка «бесконечная» и не нужно знать размер мира. Это и есть spatial hash: сетка, у которой ячейки лежат в хеш-таблице, а не в двумерном массиве.' },
      { title: 'insert', text: 'Диапазон ячеек — как в задаче про ячейки: floor левого края … floor правого края. Объект 90…110 × 40…60 при size 50 попадёт в 4 ячейки: (1,0), (2,0), (1,1), (2,1). Без этого его не найдут из соседних ячеек — это баг следующей задачи.', code: `for (let cy = r.y0; cy <= r.y1; cy++)\n  for (let cx = r.x0; cx <= r.x1; cx++) {\n    const key = cx + ',' + cy;\n    let list = cells.get(key);\n    if (!list) cells.set(key, (list = []));\n    list.push(id);\n  }` },
      { title: 'pairs без повторов', text: 'Внутри каждой ячейки — все пары её объектов. Пара объектов, лежащих оба на стыке, встретится в двух (или четырёх) ячейках; ключ min,max в Set отсекает повтор до проверки — так checks считает только уникальные пары. На 500 объектах при ячейке 24 это сотни проверок вместо 124 750.' },
      { title: 'Как ещё', text: 'Числовой ключ вместо строки (cx * 73856093 ^ cy * 19349663 или cx * 65536 + cy при ограниченном мире) — быстрее, строки создают мусор. Без Set повторы можно отсечь правилом «опорной точки» — это задача ниже.' },
    ],
    mistakes: [
      'Класть объект только в ячейку его центра — пропадают пары через границу ячеек.',
      'Возвращать из query повторы — вызывающий код дважды обработает одно столкновение (двойной урон).',
      'Отсекать повторы после overlaps — проверки уже потрачены, checks больше нужного.',
      'Забыть очистить boxes в clear — в pairs попадут объекты прошлого кадра.',
    ],
  },
});

export const boundaryBug = exercise({
  id: 'game-bp-boundary-bug',
  title: '🐞 Объекты на границе ячеек не сталкиваются',
  kind: 'bug',
  level: 'M',
  env: 'game',
  starter: `
/**
 * findPairs(boxes, size) должна вернуть все пересекающиеся пары [i, j] (i < j, по возрастанию i, потом j),
 * проверяя только объекты в общих ячейках сетки size × size. Объекты бывают и больше ячейки (стены).
 * А в игре иногда два объекта влетают друг в друга и не сталкиваются — чаще всего у линий сетки. Найди ошибку.
 */
${HIT}
function findPairs(boxes, size) {
  const cells = new Map();
  boxes.forEach((b, i) => {
    const key = Math.floor((b.x + b.w / 2) / size) + ',' + Math.floor((b.y + b.h / 2) / size);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  });
  const pairs = [];
  for (const list of cells.values())
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++)
        if (overlaps(boxes[list[a]], boxes[list[b]])) pairs.push([list[a], list[b]]);
  return pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}
`,
  solution: `
${HIT}
function findPairs(boxes, size) {
  const cells = new Map();
  // Объект — во ВСЕ ячейки, которые накрывает, а не только в ячейку центра.
  boxes.forEach((b, i) => {
    for (let cy = Math.floor(b.y / size); cy <= Math.floor((b.y + b.h) / size); cy++)
      for (let cx = Math.floor(b.x / size); cx <= Math.floor((b.x + b.w) / size); cx++) {
        const key = cx + ',' + cy;
        if (!cells.has(key)) cells.set(key, []);
        cells.get(key).push(i);
      }
  });
  // Теперь пара может встретиться в нескольких ячейках — повторы отсекаем.
  const seen = new Set();
  const pairs = [];
  for (const list of cells.values())
    for (let a = 0; a < list.length; a++)
      for (let b = a + 1; b < list.length; b++) {
        const i = Math.min(list[a], list[b]), j = Math.max(list[a], list[b]);
        if (seen.has(i + ',' + j)) continue;
        seen.add(i + ',' + j);
        if (overlaps(boxes[i], boxes[j])) pairs.push([i, j]);
      }
  return pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}
`,
  demo: `${SCENE}
const demoBoxes = makeBoxes(260, 17, 10, 22);
const DS = 32;
let missed = [], found = 0, lostTotal = 0;
runGame({
  update(dt) {
    moveBoxes(demoBoxes, dt);
    const got = new Set((findPairs(demoBoxes, DS) || []).map((p) => p[0] + ',' + p[1]));
    found = got.size;
    missed = [];
    for (let i = 0; i < demoBoxes.length; i++)
      for (let j = i + 1; j < demoBoxes.length; j++)
        if (overlaps(demoBoxes[i], demoBoxes[j]) && !got.has(i + ',' + j)) missed.push([i, j]);
    lostTotal += missed.length;
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = '#1e293b';
    ctx.beginPath();
    for (let x = DS; x < width; x += DS) { ctx.moveTo(x + 0.5, 0); ctx.lineTo(x + 0.5, height); }
    for (let y = DS; y < height; y += DS) { ctx.moveTo(0, y + 0.5); ctx.lineTo(width, y + 0.5); }
    ctx.stroke();
    const lost = new Set();
    for (const [i, j] of missed) { lost.add(i); lost.add(j); }
    demoBoxes.forEach((b, i) => {
      ctx.fillStyle = lost.has(i) ? '#facc15' : '#64748b';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    ctx.fillStyle = 'rgba(16,19,26,0.85)';
    ctx.fillRect(0, 0, width, 22);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px sans-serif';
    ctx.fillText('найдено пар ' + found + ', пропущено сейчас ' + missed.length + ' (жёлтые), всего пропусков ' + lostTotal, 8, 15);
  },
});
`,
  tests: `${TESTLIB}
it('два прямоугольника по разные стороны линии сетки, перекрываются — пара найдена', () => {
  const boxes = [{ x: 20, y: 10, w: 10, h: 10 }, { x: 28, y: 12, w: 10, h: 10 }];
  expect(findPairs(boxes, 32)).toEqual([[0, 1]]);
});
it('стена больше ячейки находит объект у своего края', () => {
  const boxes = [{ x: 0, y: 100, w: 300, h: 20 }, { x: 280, y: 95, w: 10, h: 10 }, { x: 10, y: 115, w: 10, h: 10 }];
  expect(findPairs(boxes, 32)).toEqual([[0, 1], [0, 2]]);
});
it('пара на стыке четырёх ячеек — один раз, без повторов', () => {
  const boxes = [{ x: 28, y: 28, w: 8, h: 8 }, { x: 30, y: 30, w: 8, h: 8 }];
  expect(findPairs(boxes, 32)).toEqual([[0, 1]]);
});
it('300 случайных размером до 24 px, ячейка 32: те же пары, что у перебора', () => {
  for (const seed of [1, 2, 3]) {
    const boxes = refBoxes(300, seed, 10, 24);
    expect(findPairs(boxes, 32)).toEqual(refPairs(boxes));
  }
});
`,
  hints: [
    'В какой ячейке окажутся два перекрывающихся прямоугольника, если центр одного левее линии x = 32, а центр другого — правее?',
    'Объект должен лежать во всех ячейках, которые накрывает. Тогда одна пара может встретиться в двух ячейках — повторы надо убрать.',
  ],
  walkthrough: {
    steps: [
      { title: 'Что видно', text: 'Пары 20…30 и 28…38 по x перекрываются на 2 px. Центр первого — 25 (ячейка 0), второго — 33 (ячейка 1). Каждый лежит только в ячейке своего центра, общих ячеек нет — пару никто не проверил. Чем крупнее объекты относительно ячейки, тем чаще их центры по разные стороны линии: в демо пропуски у линий сетки видны каждый кадр.' },
      { title: 'Исправление', text: 'Класть объект во все ячейки, которые накрывает его прямоугольник. Стена 300 px при ячейке 32 займёт 10 колонок — и встретит объект у любого своего края.', code: `for (let cy = Math.floor(b.y / size); cy <= Math.floor((b.y + b.h) / size); cy++)\n  for (let cx = Math.floor(b.x / size); cx <= Math.floor((b.x + b.w) / size); cx++) { /* push в ячейку */ }` },
      { title: 'Новая забота — повторы', text: 'Пара на стыке теперь живёт в 2–4 общих ячейках и без защиты попала бы в ответ несколько раз (тест «на стыке четырёх ячеек»). Запоминаем проверенные пары в Set или пользуемся правилом опорной точки (следующая задача).' },
      { title: 'Как ещё', text: 'Можно оставить «ячейку центра», но при поиске смотреть 3×3 соседних ячейки — это работает, только если ни один объект не больше ячейки. Со стеной 300 px не сработает: её центр далеко от объекта у края. Поэтому в задаче стены, а в играх большие объекты часто держат в отдельном списке.' },
    ],
    mistakes: [
      'Увеличить ячейку, «чтобы реже попадать на границу» — пропусков меньше, но не ноль, а проверок больше.',
      'Положить объект во все ячейки и забыть про повторы — двойной урон и двойной звук удара.',
      'Соседи 3×3 при объектах больше ячейки.',
    ],
  },
});

export const dedupeTask = exercise({
  id: 'game-bp-dedupe',
  title: 'Повторы пар без Set: правило опорной точки',
  level: 'M',
  env: 'game',
  starter: `
/**
 * Пара пересекающихся a и b на стыке ячеек встречается в нескольких ячейках. Вместо Set «уже проверял»
 * договоримся: пару засчитывает только одна ячейка — та, где лежит точка (max(a.x, b.x), max(a.y, b.y)),
 * левый верхний угол их пересечения.
 *
 * owns(a, b, cx, cy, size) — true, если опорная точка пары лежит в ячейке (cx, cy) сетки size × size.
 * gridPairs(boxes, size)   — все пересекающиеся пары [i, j] (i < j, по возрастанию i, потом j) через сетку:
 *                            объект — во все ячейки, которые накрывает (floor левого … floor правого края);
 *                            без Set и других «уже видел»: повторы отсекает owns.
 */
${HIT}
function owns(a, b, cx, cy, size) {
  // твой код
}

function gridPairs(boxes, size) {
  // твой код
}
`,
  solution: `
${HIT}
function owns(a, b, cx, cy, size) {
  return Math.floor(Math.max(a.x, b.x) / size) === cx && Math.floor(Math.max(a.y, b.y) / size) === cy;
}

function gridPairs(boxes, size) {
  const cells = new Map();
  boxes.forEach((b, i) => {
    for (let cy = Math.floor(b.y / size); cy <= Math.floor((b.y + b.h) / size); cy++)
      for (let cx = Math.floor(b.x / size); cx <= Math.floor((b.x + b.w) / size); cx++) {
        const key = cx + ',' + cy;
        if (!cells.has(key)) cells.set(key, { cx, cy, ids: [] });
        cells.get(key).ids.push(i);
      }
  });
  const pairs = [];
  for (const { cx, cy, ids } of cells.values())
    for (let a = 0; a < ids.length; a++)
      for (let b = a + 1; b < ids.length; b++) {
        const A = boxes[ids[a]], B = boxes[ids[b]];
        if (overlaps(A, B) && owns(A, B, cx, cy, size)) pairs.push([Math.min(ids[a], ids[b]), Math.max(ids[a], ids[b])]);
      }
  return pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
}
`,
  demo: `
// Две пересекающиеся фигуры на стыке ячеек: B ездит за мышью. Зелёная — ячейка-«хозяин» пары.
const SZ = 60;
const A = { x: 150, y: 90, w: 70, h: 60 };
const B = { x: 0, y: 0, w: 50, h: 50 };
runGame({
  update() { B.x = mouse.x - 25; B.y = mouse.y - 25; },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    const hit = overlaps(A, B);
    for (let cy = 0; cy * SZ < height; cy++)
      for (let cx = 0; cx * SZ < width; cx++) {
        const inA = cx >= Math.floor(A.x / SZ) && cx <= Math.floor((A.x + A.w) / SZ) && cy >= Math.floor(A.y / SZ) && cy <= Math.floor((A.y + A.h) / SZ);
        const inB = cx >= Math.floor(B.x / SZ) && cx <= Math.floor((B.x + B.w) / SZ) && cy >= Math.floor(B.y / SZ) && cy <= Math.floor((B.y + B.h) / SZ);
        if (inA && inB) {
          ctx.fillStyle = hit && owns(A, B, cx, cy, SZ) ? 'rgba(34,197,94,0.45)' : 'rgba(148,163,184,0.18)';
          ctx.fillRect(cx * SZ, cy * SZ, SZ, SZ);
        }
        ctx.strokeStyle = '#1e293b';
        ctx.strokeRect(cx * SZ + 0.5, cy * SZ + 0.5, SZ, SZ);
      }
    ctx.fillStyle = 'rgba(59,130,246,0.7)';
    ctx.fillRect(A.x, A.y, A.w, A.h);
    ctx.fillStyle = 'rgba(168,85,247,0.7)';
    ctx.fillRect(B.x, B.y, B.w, B.h);
    if (hit) {
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.arc(Math.max(A.x, B.x), Math.max(A.y, B.y), 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '13px sans-serif';
    ctx.fillText(hit ? 'серые — общие ячейки, зелёная — та, что засчитывает пару (в ней опорная точка)' : 'наведи фиолетовый квадрат на синий', 8, height - 10);
  },
});
`,
  tests: `${TESTLIB}
it('owns: опорная точка (48, 12) при size 50 — ячейка (0, 0)', () => {
  const a = { x: 45, y: 10, w: 10, h: 10 }, b = { x: 48, y: 12, w: 10, h: 10 };
  expect(owns(a, b, 0, 0, 50)).toBe(true);
  expect(owns(a, b, 1, 0, 50)).toBe(false);
  expect(owns(b, a, 0, 0, 50)).toBe(true);
});
it('owns: точка ровно на линии сетки принадлежит правой/нижней ячейке', () => {
  const a = { x: 40, y: 50, w: 20, h: 20 }, b = { x: 50, y: 45, w: 20, h: 20 };
  expect(owns(a, b, 1, 1, 50)).toBe(true);
  expect(owns(a, b, 0, 0, 50)).toBe(false);
});
it('пара на стыке четырёх ячеек — ровно один раз', () => {
  expect(gridPairs([{ x: 28, y: 28, w: 8, h: 8 }, { x: 30, y: 30, w: 8, h: 8 }], 32)).toEqual([[0, 1]]);
});
it('работает без Set: те же пары, что у перебора, на 400 случайных', () => {
  const boxes = refBoxes(400, 8, 10, 40);
  const want = refPairs(boxes);
  const RealSet = globalThis.Set;
  let got;
  globalThis.Set = function () { throw new Error('в этой задаче без Set'); };
  try { got = gridPairs(boxes, 32); } finally { globalThis.Set = RealSet; }
  expect(got).toEqual(want);
});
it('отрицательные координаты', () => {
  const boxes = [{ x: -40, y: -40, w: 30, h: 30 }, { x: -20, y: -20, w: 30, h: 30 }, { x: 100, y: 0, w: 5, h: 5 }];
  expect(gridPairs(boxes, 16)).toEqual([[0, 1]]);
});
`,
  hints: [
    'Опорная точка — это max левых краёв и max верхних краёв. В какой она ячейке — Math.floor(px / size) и Math.floor(py / size).',
    'Почему её ячейка точно общая: точка лежит внутри пересечения, а пересечение — внутри обоих прямоугольников, значит, её ячейка есть в списках обоих.',
    'Чтобы знать (cx, cy) ячейки при обходе Map, храни их рядом со списком: { cx, cy, ids } — или разбери ключ.',
  ],
  walkthrough: {
    steps: [
      { title: 'Идея', text: 'Пересечение двух прямоугольников — тоже прямоугольник, его левый верхний угол — (max(a.x, b.x), max(a.y, b.y)). Эта точка одна, и она лежит ровно в одной ячейке. Засчитываем пару только там — остальные общие ячейки её пропускают. Ни памяти на Set, ни мусора от строк-ключей пар.' },
      { title: 'Почему ячейка точки — общая', text: 'Точка лежит в пересечении, а значит, внутри обоих прямоугольников: a.x ≤ px < a.x + a.w. Ячейки a идут от floor(a.x / size) до floor((a.x + a.w) / size) — floor(px / size) между ними. То же для b и для y. Значит, при обходе ячейки-хозяина оба объекта в её списке, и пару мы не потеряем.', code: `const owns = (a, b, cx, cy, size) =>\n  Math.floor(Math.max(a.x, b.x) / size) === cx &&\n  Math.floor(Math.max(a.y, b.y) / size) === cy;` },
      { title: 'Пример', text: 'a = 45…55, b = 48…58 по x, size 50: обе в ячейках 0 и 1. Опорная x = 48 → ячейка 0. В ячейке 1 пара проверяется, но не засчитывается. Если точка ровно на линии (x = 50), floor(50/50) = 1 — правая ячейка, и правая же есть у обоих.' },
      { title: 'Цена', text: 'overlaps всё равно вызывается в каждой общей ячейке — проверок столько же, сколько пар в ячейках с повторами («с повторами» в визуализации). Зато нет Set на каждую пару: на тысячах объектов это заметно меньше работы сборщику мусора (урок 18).' },
    ],
    mistakes: [
      'Брать min вместо max — точка (min, min) может лежать вне одного из прямоугольников, и её ячейки может не оказаться в общих: пара пропадёт.',
      'Сравнивать с центром пересечения через деление на 2 — тоже работает, но лишняя арифметика; угол проще.',
      'Проверять owns до overlaps — для непересекающихся пар «опорная точка» не лежит в пересечении (его нет), owns может ответить true, и пара попадёт в ответ без проверки.',
    ],
  },
});

export const quadtreeTask = exercise({
  id: 'game-bp-quadtree',
  title: 'Quadtree: деление узла и запрос по области',
  level: 'S',
  env: 'game',
  starter: `
/**
 * createQuadtree(bounds, capacity = 4, maxDepth = 6) → { root, insert(id, box), query(range) }
 *
 * Узел: { x, y, w, h, depth, items, kids }, items — массив { id, box }, kids — null или 4 узла в порядке:
 *   [левый верхний, правый верхний, левый нижний, правый нижний] (половины ширины и высоты).
 * root — узел с границами bounds, depth 0.
 *
 * insert(id, box):
 *   - у узла есть дети и box целиком помещается в одного из них (края можно касаться) — вставить в него;
 *   - не помещается ни в одного (лежит на границе) — оставить в этом узле;
 *   - у узла нет детей — положить в items; если items.length > capacity и depth < maxDepth — разделить узел на 4
 *     и разложить его объекты по тем же правилам (не поместившиеся остаются в узле).
 * query(range) — массив id объектов, которые пересекают range (касание — не пересечение), без повторов.
 *   Узлы, которые range не задевает, не обходить.
 */
${HIT}
function createQuadtree(bounds, capacity = 4, maxDepth = 6) {
  // твой код
}
`,
  solution: `
${HIT}
function createQuadtree(bounds, capacity = 4, maxDepth = 6) {
  const node = (x, y, w, h, depth) => ({ x, y, w, h, depth, items: [], kids: null });
  const root = node(bounds.x, bounds.y, bounds.w, bounds.h, 0);
  const fits = (n, b) => b.x >= n.x && b.y >= n.y && b.x + b.w <= n.x + n.w && b.y + b.h <= n.y + n.h;
  const childFor = (n, b) => n.kids.find((k) => fits(k, b)) || null;

  function insertInto(n, item) {
    if (n.kids) {
      const k = childFor(n, item.box);
      if (k) return insertInto(k, item);
      n.items.push(item);
      return;
    }
    n.items.push(item);
    if (n.items.length > capacity && n.depth < maxDepth) {
      const hw = n.w / 2, hh = n.h / 2, d = n.depth + 1;
      n.kids = [node(n.x, n.y, hw, hh, d), node(n.x + hw, n.y, hw, hh, d), node(n.x, n.y + hh, hw, hh, d), node(n.x + hw, n.y + hh, hw, hh, d)];
      const old = n.items;
      n.items = [];
      for (const it of old) {
        const k = childFor(n, it.box);
        if (k) insertInto(k, it);
        else n.items.push(it);
      }
    }
  }

  function collect(n, range, out) {
    // Узел, который range не задевает (даже краем), пропускаем целиком вместе с детьми.
    if (range.x > n.x + n.w || n.x > range.x + range.w || range.y > n.y + n.h || n.y > range.y + range.h) return;
    for (const it of n.items) if (overlaps(it.box, range)) out.push(it.id);
    if (n.kids) for (const k of n.kids) collect(k, range, out);
  }

  return {
    root,
    insert(id, box) { insertInto(root, { id, box }); },
    query(range) { const out = []; collect(root, range, out); return out; },
  };
}
`,
  demo: `${SCENE}
// Щелчок добавляет 10 объектов у мыши; дерево перестраивается каждый шаг. Голубая рамка — query у мыши.
let demoBoxes = makeBoxes(60, 19);
addEventListener('mousedown', (e) => {
  for (let i = 0; i < 10; i++) demoBoxes.push({ x: Math.max(0, Math.min(width - 10, e.x + (Math.random() - 0.5) * 40)), y: Math.max(0, Math.min(height - 10, e.y + (Math.random() - 0.5) * 40)), w: 8, h: 8, vx: (Math.random() - 0.5) * 20, vy: (Math.random() - 0.5) * 20 });
});
let demoTree = null;
runGame({
  update(dt) {
    moveBoxes(demoBoxes, dt);
    demoTree = createQuadtree({ x: 0, y: 0, w: width, h: height }, 4, 6);
    if (demoTree) demoBoxes.forEach((b, i) => demoTree.insert(i, b));
  },
  draw() {
    ctx.fillStyle = '#10131a';
    ctx.fillRect(0, 0, width, height);
    let nodes = 0;
    const walk = (n) => {
      if (!n) return;
      nodes++;
      ctx.strokeStyle = '#334155';
      ctx.strokeRect(n.x + 0.5, n.y + 0.5, n.w - 1, n.h - 1);
      if (n.kids) n.kids.forEach(walk);
    };
    walk(demoTree && demoTree.root);
    const range = { x: mouse.x - 30, y: mouse.y - 30, w: 60, h: 60 };
    const found = new Set((demoTree && demoTree.query(range)) || []);
    demoBoxes.forEach((b, i) => {
      ctx.fillStyle = found.has(i) ? '#38bdf8' : '#64748b';
      ctx.fillRect(b.x, b.y, b.w, b.h);
    });
    ctx.strokeStyle = '#38bdf8';
    ctx.strokeRect(range.x, range.y, range.w, range.h);
    ctx.fillStyle = 'rgba(16,19,26,0.85)';
    ctx.fillRect(0, 0, width, 22);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '12px sans-serif';
    ctx.fillText('объектов ' + demoBoxes.length + ', узлов ' + nodes + ', в рамке у мыши ' + found.size + '   (щелчок — ещё 10)', 8, 15);
  },
});
`,
  tests: `${TESTLIB}
const B128 = { x: 0, y: 0, w: 128, h: 128 };
it('пока объектов не больше capacity — один узел без детей', () => {
  const t = createQuadtree(B128, 2, 4);
  t.insert(0, { x: 10, y: 10, w: 5, h: 5 });
  t.insert(1, { x: 100, y: 10, w: 5, h: 5 });
  expect(t.root.kids).toBe(null);
  expect(t.root.items.map((it) => it.id)).toEqual([0, 1]);
});
it('третий объект при capacity 2 делит корень; объект на центре остаётся в корне', () => {
  const t = createQuadtree(B128, 2, 4);
  t.insert(0, { x: 10, y: 10, w: 5, h: 5 });
  t.insert(1, { x: 100, y: 10, w: 5, h: 5 });
  t.insert(2, { x: 60, y: 60, w: 10, h: 10 });
  expect(t.root.kids.length).toBe(4);
  expect(t.root.kids.map((k) => [k.x, k.y, k.w, k.h, k.depth])).toEqual([[0, 0, 64, 64, 1], [64, 0, 64, 64, 1], [0, 64, 64, 64, 1], [64, 64, 64, 64, 1]]);
  expect(t.root.items.map((it) => it.id)).toEqual([2]);
  expect(t.root.kids[0].items.map((it) => it.id)).toEqual([0]);
  expect(t.root.kids[1].items.map((it) => it.id)).toEqual([1]);
  t.insert(3, { x: 70, y: 70, w: 4, h: 4 });
  expect(t.root.kids[3].items.map((it) => it.id)).toEqual([3]);
});
it('объект, касающийся края ребёнка, помещается в него', () => {
  const t = createQuadtree(B128, 1, 4);
  t.insert(0, { x: 0, y: 0, w: 64, h: 64 });
  t.insert(1, { x: 64, y: 64, w: 64, h: 64 });
  expect(t.root.items).toEqual([]);
  expect(t.root.kids[0].items.map((it) => it.id)).toEqual([0]);
  expect(t.root.kids[3].items.map((it) => it.id)).toEqual([1]);
});
it('глубина не больше maxDepth, даже если все объекты в одной точке', () => {
  const t = createQuadtree(B128, 2, 3);
  for (let i = 0; i < 12; i++) t.insert(i, { x: 1, y: 1, w: 2, h: 2 });
  let deepest = 0;
  const walk = (n) => { deepest = Math.max(deepest, n.depth); if (n.kids) n.kids.forEach(walk); };
  walk(t.root);
  expect(deepest).toBe(3);
  expect(t.query({ x: 0, y: 0, w: 4, h: 4 }).length).toBe(12);
});
it('query: те же объекты, что прямой перебор, на 600 случайных и 50 областях', () => {
  const boxes = refBoxes(600, 31, 4, 30);
  const t = createQuadtree({ x: 0, y: 0, w: 480, h: 270 }, 4, 6);
  boxes.forEach((b, i) => t.insert(i, b));
  const ranges = refBoxes(50, 77, 10, 120);
  for (const r of ranges) {
    const want = boxes.map((b, i) => (refHit(b, r) ? i : -1)).filter((i) => i >= 0);
    expect(t.query(r).sort((a, b) => a - b)).toEqual(want);
  }
});
it('query не обходит далёкие узлы: маленькая область в углу читает малую часть объектов', () => {
  let reads = 0;
  const watch = (b) => new Proxy(b, { get(o, k) { reads++; return o[k]; } });
  const boxes = refBoxes(1000, 4, 4, 10).map(watch);
  const t = createQuadtree({ x: 0, y: 0, w: 480, h: 270 }, 4, 6);
  boxes.forEach((b, i) => t.insert(i, b));
  reads = 0;
  t.query({ x: 2, y: 2, w: 10, h: 10 });
  expect(reads).toBeLessThan(400);
});
`,
  hints: [
    '«Помещается целиком»: b.x >= k.x && b.y >= k.y && b.x + b.w <= k.x + k.w && b.y + b.h <= k.y + k.h. Ищи ребёнка через find; не нашёлся — объект остаётся в узле.',
    'При делении забери старые items в отдельный массив, обнули items и вставь каждый заново тем же правилом — часть вернётся в узел.',
    'В query сначала проверь, задевает ли range сам узел; если нет — return, детей не смотреть. Иначе — свои items через overlaps и рекурсия в детей.',
  ],
  walkthrough: {
    steps: [
      { title: 'Устройство', text: 'Узел — прямоугольник области и список объектов. Пока объектов мало — это лист. Переполнился — делится на 4 четверти, объекты переезжают в ту четверть, где помещаются целиком. Густо — дерево глубокое, пусто — один крупный лист: структура подстраивается под расстановку, сетке это недоступно.' },
      { title: 'Деление на числах', text: 'Корень 128×128, capacity 2. Вставили (10,10) и (100,10) — лист с двумя. Третий, 60…70 по обеим осям, — переполнение: делим на четверти по 64. Первый — в левую верхнюю, второй — в правую верхнюю, а третий накрывает центр (64, 64) и не помещается ни в одну — остаётся в корне.', code: `n.kids = [node(n.x, n.y, hw, hh, d), node(n.x + hw, n.y, hw, hh, d),\n          node(n.x, n.y + hh, hw, hh, d), node(n.x + hw, n.y + hh, hw, hh, d)];\nconst old = n.items; n.items = [];\nfor (const it of old) { const k = childFor(n, it.box); if (k) insertInto(k, it); else n.items.push(it); }` },
      { title: 'Запрос', text: 'query спускается только в узлы, которые область задевает. Маленькая область в углу проходит корень, одну четверть, одну её четверть… — 6–7 узлов из сотен. Объекты из узлов на пути (в том числе «застрявшие» на границах наверху) проверяются через overlaps.' },
      { title: 'Предел глубины', text: 'Двенадцать объектов в одной точке не разделить никаким делением — без maxDepth рекурсия ушла бы в бесконечность (размер узла стремится к нулю). На пределе лист просто хранит больше capacity.' },
      { title: 'Цена «остаётся в родителе»', text: 'Объект на центральной линии корня попадает в каждый запрос — его проверяют со всеми. В визуализации урока при 200 объектах это 1 922 проверки против 270 у варианта «во все листья». Альтернативы — класть во все листья (с повторами, как у сетки) или «рыхлое» дерево (loose quadtree), где у узла раздутые границы.' },
    ],
    mistakes: [
      'Делить узел и забыть разложить его старые объекты — они остаются в родителе, дерево не помогает.',
      'Класть объект на границе только в одного ребёнка (по центру) — query из соседней четверти его не найдёт: тот же баг, что у сетки.',
      'Без maxDepth — бесконечная рекурсия, когда объектов больше capacity в одной точке.',
      'В query не отсекать узлы — правильно, но это перебор всех объектов.',
    ],
  },
});

// ---------- Предсказание и квизы ----------

export const dupPredict = predict({
  id: 'game-bp-dup-predict',
  level: 'M',
  code: `
const size = 50;
const boxes = [
  { x: 45, y: 10, w: 10, h: 10 },
  { x: 48, y: 12, w: 10, h: 10 },
  { x: 140, y: 40, w: 20, h: 20 },
];
const cells = new Map();
boxes.forEach((b, i) => {
  for (let cx = Math.floor(b.x / size); cx <= Math.floor((b.x + b.w) / size); cx++)
    for (let cy = Math.floor(b.y / size); cy <= Math.floor((b.y + b.h) / size); cy++) {
      const k = cx + ',' + cy;
      if (!cells.has(k)) cells.set(k, []);
      cells.get(k).push(i);
    }
});
console.log('ячеек: ' + cells.size);
let found = 0;
for (const list of cells.values())
  for (let a = 0; a < list.length; a++)
    for (let b = a + 1; b < list.length; b++) found++;
console.log('пар найдено: ' + found);
`,
  expected: ['ячеек: 6', 'пар найдено: 2'],
});

export const contractQuiz = quiz({
  id: 'game-bp-contract-quiz',
  level: 'M',
  question: 'Широкая фаза вернула список пар-кандидатов, дальше их проверяет узкая фаза. Что верно?',
  options: [
    { text: 'Лишние пары (кандидаты, которые не пересекаются) допустимы — узкая фаза их отсеет', correct: true, explain: 'Лишний кандидат стоит одну проверку. Широкая фаза меняет «все пары» на «пары поблизости», а не на «точные столкновения».' },
    { text: 'Потерять пересекающуюся пару нельзя — это пропущенное столкновение', correct: true, explain: 'Узкая фаза видит только кандидатов. Если пары нет в списке, её не проверит никто — пуля пройдёт сквозь врага.' },
    { text: 'Кандидаты — это уже столкновения, узкую фазу можно не делать', explain: 'Нет: два объекта в одной ячейке могут быть в разных её углах. В визуализации урока у сетки 24 px — 255 проверок, а пересечений — 42.' },
    { text: 'Широкая фаза должна быть точнее узкой', explain: 'Наоборот: она грубая и дешёвая (обёртки, ячейки), а точная проверка — для немногих кандидатов.' },
  ],
});

export const cellQuiz = quiz({
  id: 'game-bp-cell-quiz',
  level: 'M',
  question: 'В игре 2000 объектов размером 8–16 px и десяток стен по 400 px. Как выбрать сетку?',
  options: [
    { text: 'Ячейка порядка 1–2 размеров типичного объекта, например 32 px; длинные стены — отдельно (своим списком или деревом)', correct: true, explain: 'Мелкие объекты займут 1–4 ячейки. Стена 400 px при ячейке 32 заняла бы 13+ ячеек и попадала бы в пары со всеми вокруг; статичные стены выгоднее держать в отдельной структуре.' },
    { text: 'Ячейка 4 px — чем мельче, тем меньше проверок', explain: 'Проверок пар меньше, но объект 16 px ляжет в 25 ячеек: записей в ячейки в разы больше, чем проверок сэкономлено. В визуализации урока при ячейке 8 «сумма работы» больше, чем при 24.' },
    { text: 'Ячейка 400 px — под самый большой объект', explain: 'На поле 480×270 это 2 ячейки: почти все объекты в одной, и способ вырождается в перебор.' },
    { text: 'Размер ячейки не важен, сетка всегда даёт линейное время', explain: 'Линейное — только когда в ячейке в среднем немного объектов. Все объекты в одной ячейке — снова n².' },
  ],
});

export const choiceQuiz = quiz({
  id: 'game-bp-choice-quiz',
  level: 'S',
  question: 'Что верно про выбор структуры для широкой фазы?',
  options: [
    { text: 'Sweep and prune вырождается, когда объекты выстроены столбом: тени на оси сортировки почти все перекрываются', correct: true, explain: 'В визуализации урока 200 объектов «столбом»: sweep and prune — 7 815 проверок из 19 900, сетка 24 px — 2 033. Лечат выбором оси с большим разбросом.' },
    { text: 'Quadtree подстраивается под скопления: где густо — глубже, где пусто — один лист', correct: true, explain: 'Сетка делит пространство одинаково, и в кучке её ячейки переполнены; дерево делит густое место мельче.' },
    { text: 'Spatial hash требует заранее знать размеры мира', explain: 'Нет: ячейки лежат в Map по ключу, пустые не хранятся. Размеры мира нужны сетке-массиву (cy · cols + cx).' },
    { text: 'Quadtree всегда быстрее сетки', explain: 'Нет: на равномерно разбросанных объектах одинакового размера сетка проще и обычно быстрее — нет рекурсии и деления, а у дерева объекты на границах наверху проверяются со многими.' },
  ],
});
